export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

const SUPPORTED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function normalizeImageMime(rawMime: string): string {
  const clean = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (clean === 'image/jpg') return 'image/jpeg';
  if (SUPPORTED_IMAGE_MIMES.has(clean)) return clean;
  return '';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function decodeImageToJpeg(file: File): Promise<PreparedImage> {
  const maxEdge = 1600;
  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource | null = null;
  let bitmap: ImageBitmap | null = null;
  let objectUrl: string | null = null;

  try {
    objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image element decode failed'));
        el.src = objectUrl!;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
    } catch {
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(file);
        width = bitmap.width;
        height = bitmap.height;
        drawSource = bitmap;
      } else {
        throw new Error('Browser could not decode this image format.');
      }
    }

    if (!width || !height || !drawSource) {
      throw new Error('Selected image appears empty.');
    }

    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(drawSource, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) {
      throw new Error('Failed to encode image.');
    }

    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Resizes and compresses phone camera photos (up to 25 MB) into a crisp
 * JPEG (max 1600px on longest edge) so Gemini Vision reads handwriting reliably
 * without hitting HTTP payload limits.
 */
export async function prepareHomeworkImage(file: File): Promise<PreparedImage> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 25 MB.');
  }

  const isHeic =
    /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  const hasExplicitNonImageMime =
    Boolean(file.type) && !file.type.startsWith('image/');
  const hasExplicitNonImageExt =
    /\.[a-z0-9]{2,5}$/i.test(file.name) &&
    !/\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name);

  if (hasExplicitNonImageMime || hasExplicitNonImageExt) {
    throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
  }

  try {
    return await decodeImageToJpeg(file);
  } catch {
    if (isHeic) {
      throw new Error(
        'HEIC/HEIF photos cannot be decoded in this browser. Please select a JPG, PNG, or WebP photo, or add a topic note below.'
      );
    }
    const rawMime = normalizeImageMime(file.type);
    if (!rawMime) {
      throw new Error(
        'This image format is not supported directly. Please choose a JPG, PNG, or WebP image.'
      );
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new Error(
        'This image format could not be compressed automatically. Please choose a JPG or PNG under 8 MB.'
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) {
      throw new Error('Unable to read the selected image.');
    }
    return {
      dataUrl,
      base64,
      mimeType: rawMime,
    };
  }
}

/**
 * Unwraps nested JSON errors (including Firestore handleFirestoreError payloads)
 * into clean, user-friendly plain text.
 */
export function formatReadableError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw.trim()) return fallback;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: string | { message?: string };
        message?: string;
        operationType?: string;
      };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'Permission check failed while saving. Please make sure you are signed in with the Parent account that created this family.';
        }
        return parsed.error.trim();
      }
      if (typeof parsed.error === 'object' && parsed.error?.message) {
        return parsed.error.message;
      }
      if (parsed.message) return parsed.message;
    } catch {
      // Keep original string
    }
  }
  return raw;
}

/**
 * Safely parses JSON error payloads (including nested Gemini SDK JSON strings)
 * or HTML error pages into clean, user-friendly text.
 */
export async function parseApiJson<T>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const rawText = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    if (!res.ok) {
      if (res.status === 413) {
        throw new Error('The uploaded photo is too large. Please try a smaller image.');
      }
      throw new Error(fallbackError);
    }
    throw new Error('Received an unexpected server response. Please retry.');
  }

  if (!res.ok) {
    let errMsg =
      typeof parsed?.error === 'string' && parsed.error.trim()
        ? parsed.error.trim()
        : fallbackError;

    // Unwrap nested Gemini error JSON if present
    if (errMsg.startsWith('{')) {
      try {
        const inner = JSON.parse(errMsg) as {
          error?: { message?: string; code?: number };
          message?: string;
        };
        const nested = inner.error?.message || inner.message;
        if (nested) errMsg = nested;
      } catch {
        // Keep original string
      }
    }

    if (
      errMsg.includes('high demand') ||
      errMsg.includes('UNAVAILABLE') ||
      res.status === 503
    ) {
      throw new Error(
        'The AI service is momentarily busy. Please wait a few seconds and try again.'
      );
    }
    throw new Error(errMsg);
  }

  return parsed as T;
}
