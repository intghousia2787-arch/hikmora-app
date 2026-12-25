import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '18mb' }));

let cachedV1BetaClient: GoogleGenAI | null = null;

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (apiVersion === 'v1beta') {
    if (!cachedV1BetaClient) {
      cachedV1BetaClient = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return cachedV1BetaClient;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label = 'REQUEST_TIMEOUT'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('overloaded') ||
    msg.includes('DEADLINE_EXCEEDED')
  );
}

function extractReadableModelError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let parsedMsg = raw;
  let status = 500;
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    status = 503;
  } else if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    status = 429;
  }

  try {
    const startIdx = raw.indexOf('{');
    if (startIdx >= 0) {
      const jsonObj = JSON.parse(raw.slice(startIdx)) as {
        error?: { message?: string; code?: number };
        message?: string;
      };
      if (jsonObj.error?.message) parsedMsg = jsonObj.error.message;
      else if (jsonObj.message) parsedMsg = jsonObj.message;
      if (jsonObj.error?.code === 503) status = 503;
      if (jsonObj.error?.code === 429) status = 429;
    }
  } catch {
    // Keep raw message
  }

  if (status === 503 || status === 429 || parsedMsg.includes('high demand')) {
    return {
      status: status === 429 ? 429 : 503,
      message: 'The AI service is temporarily experiencing high demand. Please tap try again in a few seconds.',
    };
  }

  if (parsedMsg.includes('TIMEOUT') || parsedMsg.includes('DEADLINE_EXCEEDED')) {
    return {
      status: 504,
      message: 'The assistant took a little too long to respond. Please try again in a moment.',
    };
  }

  return { status, message: parsedMsg || fallback };
}

function stripJsonFences(raw: string): string {
  const trimmed = (raw || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function normalizeUploadedImage(
  imageBase64?: string,
  imageMimeType?: string
): { data: string; mimeType: string } | null {
  if (!imageBase64) return null;
  let cleanData = imageBase64.trim();
  let detectedMime = '';
  const dataUrlMatch = cleanData.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    detectedMime = dataUrlMatch[1];
    cleanData = dataUrlMatch[2];
  }
  cleanData = cleanData.replace(/\s+/g, '');
  if (!cleanData) return null;

  let mime = (detectedMime || imageMimeType || 'image/jpeg')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (mime === 'image/jpg') mime = 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) {
    mime = 'image/jpeg';
  }
  return { data: cleanData, mimeType: mime };
}

function normalizeUploadedAudioMime(mime?: string): string {
  const clean = String(mime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (
    clean === 'audio/webm' ||
    clean === 'audio/mp4' ||
    clean === 'audio/ogg' ||
    clean === 'audio/mpeg' ||
    clean === 'audio/wav'
  ) {
    return clean;
  }
  return 'audio/webm';
}

// Track per-model daily quota cooldowns so exhausted Free Tier models don't add latency or noisy 429s
const modelQuotaCooldown = new Map<string, number>();

function isDailyQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('GenerateRequestsPerDay') ||
    msg.includes('PerDay') ||
    msg.includes('free_tier_requests')
  );
}

function recordQuotaCooldown(cooldownKey: string, err: unknown) {
  if (!isDailyQuotaError(err)) return;
  const msg = err instanceof Error ? err.message : String(err);
  let cooldownMs = 15 * 60 * 1000;
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  if (retryMatch) {
    const parsedMs = Number(retryMatch[1]) * 1000;
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      cooldownMs = Math.min(parsedMs, 60 * 60 * 1000);
    }
  }
  modelQuotaCooldown.set(cooldownKey, Date.now() + cooldownMs);
}

// Resilient model fallback across Flash models on 503/429/timeout/transient errors
async function generateWithFlashFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  modelChain: string[] = ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
  perModelTimeoutMs = 18000
) {
  const hasMapsTool =
    Array.isArray(params.config?.tools) &&
    params.config.tools.some(
      (t) => typeof t === 'object' && t !== null && 'googleMaps' in t
    );
  const cooldownScope = hasMapsTool ? 'maps' : 'text';
  const keyFor = (model: string) => `${model}:${cooldownScope}`;

  const now = Date.now();
  const availableModels = modelChain.filter(
    (m) => (modelQuotaCooldown.get(keyFor(m)) ?? 0) <= now
  );
  const candidates = availableModels.length > 0 ? availableModels : modelChain;

  let lastErr: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      return await withTimeout(
        ai.models.generateContent({
          ...params,
          model,
        }),
        perModelTimeoutMs,
        `MODEL_TIMEOUT_${model}`
      );
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      recordQuotaCooldown(keyFor(model), err);
      // Do not retry explicit malformed image/key errors on client input
      const isNonRetryableClientError =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('API key not valid') ||
        msg.includes('Unable to process input image');
      if (isNonRetryableClientError) break;
      if (i < candidates.length - 1) {
        if (!isDailyQuotaError(err) && !msg.includes('MODEL_TIMEOUT_')) {
          await sleep(250);
        } else {
          console.warn(`Gemini model "${model}" (${cooldownScope}) skipped/timed out; falling back to "${candidates[i + 1]}".`);
        }
      }
    }
  }

  // Final quick retry only for brief transient blips (not exhausted daily quota or timeouts)
  const lastMsg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  if (
    isRetryableModelError(lastErr) &&
    !isDailyQuotaError(lastErr) &&
    !lastMsg.includes('MODEL_TIMEOUT_')
  ) {
    await sleep(500);
    return await withTimeout(
      ai.models.generateContent({
        ...params,
        model: candidates[0],
      }),
      perModelTimeoutMs,
      `MODEL_TIMEOUT_${candidates[0]}`
    );
  }
  throw lastErr;
}

const TUTOR_SYSTEM_PROMPT = `You are the Qalbi OS AI Study Tutor — a patient, encouraging Islamic-values tutor for school students. Always begin with 'Assalamu Alaikum!'. NEVER give the final direct answer immediately. Break every math, science, or coding problem into clear numbered steps (Step 1, Step 2, Step 3) and ask the student a guiding question after each step.

Additional guidance:
- Tailor explanations warmly to the student's school class level (Classes 6-12).
- Keep tone uplifting, humble, and respectful (you may occasionally use gentle phrases like MashAllah or InshaAllah where natural).
- If the student submits an image of a homework question, first acknowledge what problem you see in the photo, then guide them step-by-step without revealing the final numerical/exact solution immediately.
- Format your response cleanly with bold headings for **Step 1**, **Step 2**, **Step 3** and a clear **Guiding Question** at the end.`;

// Lightweight health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public non-secret client config (Maps JS browser key)
app.get('/api/config', (_req, res) => {
  const mapsApiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';
  res.json({ mapsApiKey });
});

// Real Prayer Times via free Aladhan API
app.get('/api/prayer-times', async (req, res) => {
  const city = String(req.query.city || 'Hyderabad').trim().slice(0, 80);
  if (!city) {
    res.status(400).json({ error: 'City parameter is required.' });
    return;
  }

  try {
    const url = `https://api.aladhan.com/v1/timingsByAddress?address=${encodeURIComponent(
      city
    )}&method=1`;
    const apiRes = await fetch(url, {
      headers: { Accept: 'application/json' },
    });

    if (!apiRes.ok) {
      throw new Error(`Aladhan API responded with status ${apiRes.status}`);
    }

    const payload = (await apiRes.json()) as {
      data?: {
        timings?: Record<string, string>;
        date?: {
          readable?: string;
          hijri?: {
            day?: string;
            month?: { en?: string };
            year?: string;
          };
        };
        meta?: {
          timezone?: string;
        };
      };
    };

    const timings = payload.data?.timings;
    if (!timings) {
      throw new Error('Prayer timings unavailable for this city.');
    }

    const cleanTime = (raw?: string) => (raw ? raw.split(' ')[0] : '05:00');
    const hijri = payload.data?.date?.hijri;

    res.json({
      city,
      readableDate: payload.data?.date?.readable || '',
      hijriDate: hijri
        ? `${hijri.day || ''} ${hijri.month?.en || ''} ${hijri.year || ''} AH`.trim()
        : '',
      timezone: payload.data?.meta?.timezone || '',
      timings: {
        Fajr: cleanTime(timings.Fajr),
        Dhuhr: cleanTime(timings.Dhuhr),
        Asr: cleanTime(timings.Asr),
        Maghrib: cleanTime(timings.Maghrib),
        Isha: cleanTime(timings.Isha),
      },
    });
  } catch (err) {
    console.error('Aladhan prayer times error:', err);
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Unable to fetch live prayer times right now.',
    });
  }
});

// Guided "Assalamu Alaikum" AI Study Tutor (Text + Homework Image)
app.post('/api/tutor/ask', async (req, res) => {
  try {
    const {
      question,
      subject,
      studentName,
      studentClass,
      imageBase64,
      imageMimeType,
      history,
    } = req.body as {
      question?: string;
      subject?: string;
      studentName?: string;
      studentClass?: string;
      imageBase64?: string;
      imageMimeType?: string;
      history?: Array<{ sender: 'student' | 'tutor'; text: string }>;
    };

    const trimmedQuestion = (question || '').trim().slice(0, 2000);
    if (!trimmedQuestion && !imageBase64) {
      res
        .status(400)
        .json({ error: 'Please type a doubt or upload a homework photo.' });
      return;
    }

    const ai = getGeminiClient();

    const contextHeader = `Student: ${studentName || 'Student'} (${
      studentClass || 'Class 8'
    }), Subject: ${subject || 'General'}.`;

    const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
    const historyTranscript = recentHistory.length
      ? `\n\nRecent conversation context:\n${recentHistory
          .map((m) => `${m.sender === 'student' ? 'Student' : 'Tutor'}: ${m.text}`)
          .join('\n')}`
      : '';

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    const normalizedImage = normalizeUploadedImage(imageBase64, imageMimeType);
    if (normalizedImage) {
      parts.push({
        inlineData: {
          mimeType: normalizedImage.mimeType,
          data: normalizedImage.data,
        },
      });
    }

    parts.push({
      text: `${contextHeader}${historyTranscript}\n\nStudent's current homework question / reply: ${
        trimmedQuestion ||
        'Please inspect this homework photo and guide me step-by-step without giving the final answer directly.'
      }`,
    });

    const response = await generateWithFlashFallback(ai, {
      contents: { parts },
      config: {
        systemInstruction: TUTOR_SYSTEM_PROMPT,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('The tutor returned an empty response.');
    }

    res.json({ reply });
  } catch (err) {
    console.error('Tutor API error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Failed to reach the AI Study Tutor.'
    );
    res.status(status).json({ error: message });
  }
});

// Homework-First App Lock: Extract Subject, Topic & Key Concepts from Diary Photo, Voice Audio, or Transcript
app.post('/api/homework/extract', async (req, res) => {
  try {
    const {
      imageBase64,
      imageMimeType,
      audioBase64,
      audioMimeType,
      transcriptText,
      language = 'en',
      studentClass = 'Class 8',
    } = req.body as {
      imageBase64?: string;
      imageMimeType?: string;
      audioBase64?: string;
      audioMimeType?: string;
      transcriptText?: string;
      language?: string;
      studentClass?: string;
    };

    const normalizedImage = normalizeUploadedImage(imageBase64, imageMimeType);
    const hasAudio = Boolean(audioBase64 && audioMimeType);
    const cleanTranscript = (transcriptText || '').trim();

    if (!normalizedImage && !hasAudio && !cleanTranscript) {
      res.status(400).json({
        error: 'Please upload a school diary photo or record a voice assignment.',
      });
      return;
    }

    const ai = getGeminiClient();
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (normalizedImage) {
      parts.push({
        inlineData: {
          mimeType: normalizedImage.mimeType,
          data: normalizedImage.data,
        },
      });
    }

    if (hasAudio && audioBase64 && audioMimeType) {
      parts.push({
        inlineData: {
          mimeType: normalizeUploadedAudioMime(audioMimeType),
          data: audioBase64,
        },
      });
    }

    const langHint = LANGUAGE_LABELS[language] || 'English';
    parts.push({
      text: `You are extracting a daily school homework assignment for a ${studentClass} student in Qalbi OS.
The parent provided ${
        normalizedImage
          ? `a photo of the school diary / textbook / homework sheet${cleanTranscript ? ` with an added note (in ${langHint}): "${cleanTranscript}"` : ''}`
          : hasAudio
            ? `a voice recording (likely in ${langHint})`
            : `a spoken/typed note (in ${langHint}): "${cleanTranscript}"`
      }.
Extract cleanly in clear English:
1. "subject": concise subject name (e.g., "Science", "Mathematics", "Science & Mathematics", "English", "Computer Science"), max 60 chars.
2. "topic": crisp summary of today's exact homework topic/chapter/tasks (e.g., "Class 8 Science: Friction & 5 Math Fraction Problems"), max 180 chars.
3. "concepts": an array of 3 to 6 specific testable key concepts strictly grounded in what the parent uploaded or spoke (each under 90 chars).
4. "spokenSummary": short plain-text confirmation of what was understood.
5. "unreadable": boolean — set true ONLY if no readable homework text or topic exists in the photo AND no note was provided.`,
    });

    try {
      const response = await generateWithFlashFallback(ai, {
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              topic: { type: Type.STRING },
              concepts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              spokenSummary: { type: Type.STRING },
              unreadable: { type: Type.BOOLEAN },
            },
            required: ['subject', 'topic', 'concepts'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = stripJsonFences(response.text || '{}');
      const parsed = JSON.parse(raw) as {
        subject?: string;
        topic?: string;
        concepts?: string[];
        spokenSummary?: string;
        unreadable?: boolean;
      };

      const looksUnreadable =
        Boolean(parsed.unreadable) ||
        /unreadable/i.test(parsed.subject || '') ||
        /no homework content visible/i.test(parsed.topic || '');

      if (looksUnreadable && !cleanTranscript) {
        res.status(422).json({
          error:
            'Could not clearly read homework text from this photo. Please upload a clearer diary photo or add a short topic note below.',
        });
        return;
      }

      const subject = (
        looksUnreadable ? 'Daily Schoolwork' : parsed.subject || 'Daily Schoolwork'
      )
        .trim()
        .slice(0, 80);
      const topic = (
        looksUnreadable && cleanTranscript
          ? cleanTranscript
          : parsed.topic || cleanTranscript || 'Assigned Homework'
      )
        .trim()
        .slice(0, 220);
      const concepts =
        !looksUnreadable && Array.isArray(parsed.concepts)
          ? parsed.concepts
              .map((c) => String(c).trim().slice(0, 110))
              .filter(Boolean)
              .slice(0, 6)
          : [topic.slice(0, 110)];

      res.json({
        subject,
        topic,
        concepts: concepts.length > 0 ? concepts : [topic.slice(0, 110)],
        spokenSummary: parsed.spokenSummary || `${subject}: ${topic}`,
      });
    } catch (modelErr) {
      // If parent provided a text description (alone or alongside a photo) and AI models are temporarily busy,
      // extract cleanly from the text so homework assignment isn't blocked.
      if (cleanTranscript) {
        const lower = cleanTranscript.toLowerCase();
        const inferredSubject =
          lower.includes('math') ||
          lower.includes('fraction') ||
          lower.includes('algebra') ||
          lower.includes('geometry')
            ? 'Mathematics'
            : lower.includes('science') ||
                lower.includes('friction') ||
                lower.includes('physics') ||
                lower.includes('biology') ||
                lower.includes('chem')
              ? 'Science'
              : lower.includes('code') ||
                  lower.includes('coding') ||
                  lower.includes('python') ||
                  lower.includes('computer')
                ? 'Computer Science'
                : lower.includes('english') ||
                    lower.includes('grammar') ||
                    lower.includes('essay')
                  ? 'English'
                  : 'Daily Schoolwork';
        const topic = cleanTranscript.slice(0, 220);
        res.json({
          subject: inferredSubject,
          topic,
          concepts: [topic.slice(0, 110)],
          spokenSummary: `${inferredSubject}: ${topic}`,
        });
        return;
      }
      throw modelErr;
    }
  } catch (err) {
    console.error('Homework extraction error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to analyze homework input right now.'
    );
    res.status(status).json({ error: message });
  }
});

// Homework-First App Lock: Dynamic 5-Question Anti-Cheat Verification Quiz (Gemini 4 Hydrogen)
app.post('/api/homework/quiz', async (req, res) => {
  try {
    const {
      subject = 'General Studies',
      topic = '',
      concepts = [],
      studentClass = 'Class 8',
      attemptNumber = 1,
      missedConcepts = [],
    } = req.body as {
      subject?: string;
      topic?: string;
      concepts?: string[];
      studentClass?: string;
      attemptNumber?: number;
      missedConcepts?: string[];
    };

    if (!topic.trim()) {
      res.status(400).json({ error: 'No assigned homework topic found.' });
      return;
    }

    const ai = getGeminiClient();
    const randomSeed = Math.floor(Math.random() * 900000) + 100000;

    const prompt = `As the Qalbi OS homework checker, generate a fresh, randomized 5-question multiple-choice verification quiz for a ${studentClass} student to verify they genuinely studied and understood today's parent-assigned homework.
Subject: ${subject}
Assigned Topic: ${topic}
Key Concepts: ${concepts.join('; ') || topic}
${
  missedConcepts.length > 0
    ? `Focus extra care on these previously missed concepts: ${missedConcepts.join('; ')}`
    : ''
}
Attempt Number: ${attemptNumber} (Randomization Seed: ${randomSeed} — generate completely new phrasing, scenarios, and numbers so questions never repeat a prior attempt!).

Rules:
- Exactly 5 questions.
- Every question must test genuine understanding (not trivia) strictly aligned to the assigned topic and ${studentClass} curriculum.
- Exactly 4 plausible options per question (indices 0, 1, 2, 3), randomized correctIndex distribution.
- Include a short "concept" label (under 70 chars) and a clear 1-sentence "explanation" for post-quiz review.`;

    const response = await generateWithFlashFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  concept: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: [
                  'id',
                  'question',
                  'options',
                  'correctIndex',
                  'concept',
                  'explanation',
                ],
              },
            },
          },
          required: ['questions'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const raw = stripJsonFences(response.text || '{}');
    const parsed = JSON.parse(raw) as {
      questions?: Array<{
        id: string;
        question: string;
        options: string[];
        correctIndex: number;
        concept: string;
        explanation: string;
      }>;
    };

    const questions = (parsed.questions || [])
      .filter(
        (q) =>
          q.question &&
          Array.isArray(q.options) &&
          q.options.length >= 4 &&
          typeof q.correctIndex === 'number'
      )
      .slice(0, 5)
      .map((q, idx) => ({
        id: q.id || `q_${randomSeed}_${idx + 1}`,
        question: q.question.trim(),
        options: q.options.slice(0, 4).map((o) => String(o).trim()),
        correctIndex: Math.max(0, Math.min(3, Math.floor(q.correctIndex))),
        concept: (q.concept || topic).trim().slice(0, 100),
        explanation: (q.explanation || '').trim().slice(0, 260),
      }));

    if (questions.length < 4) {
      throw new Error('Could not generate enough quiz questions. Please retry.');
    }

    res.json({ questions });
  } catch (err) {
    console.error('Quiz generation error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to generate verification quiz right now.'
    );
    res.status(status).json({ error: message });
  }
});

// Parent Zero-Reading Multilingual Voice Summary & Quiz-Pass Voice Notification (Translation + Gemini TTS)
const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  te: 'Telugu (in native Telugu script)',
  ur: 'Urdu (in native Urdu Nastaliq/Arabic script)',
  hi: 'Hindi (in native Devanagari script)',
};

function buildFallbackSummary(params: {
  mode: 'daily' | 'quiz_passed';
  language: string;
  studentName: string;
  studyMinutes: number;
  prayersCompleted: number;
  safetyStatus: string;
  quizScore: number;
}): string {
  const {
    mode,
    language,
    studentName,
    studyMinutes,
    prayersCompleted,
    safetyStatus,
    quizScore,
  } = params;

  if (mode === 'quiz_passed') {
    if (language === 'te') {
      return `అస్సలాము అలైకుమ్! ${studentName} ఈరోజు హోంవర్క్ క్విజ్‌లో ${quizScore} శాతం మార్కులతో ఉత్తీర్ణులయ్యారు మరియు తమ ఫ్రీ టైమ్‌ను అన్‌లాక్ చేసుకున్నారు.`;
    }
    if (language === 'ur') {
      return `السلام علیکم! ${studentName} نے آج کا ہوم ورک کوئز ${quizScore} فیصد نمبروں سے پاس کر لیا اور اپنا فارغ وقت ان لاک کر لیا ہے۔`;
    }
    if (language === 'hi') {
      return `अस्सलामु अलैकुम! ${studentName} ने आज का होमवर्क क्विज़ ${quizScore} प्रतिशत अंकों से पास कर लिया और अपना खाली समय अनलॉक कर लिया है।`;
    }
    return `Assalamu Alaikum! ${studentName} passed today's homework quiz with ${quizScore}% and unlocked their free time.`;
  }

  const isAlert = safetyStatus === 'RED_ALERT';
  if (language === 'te') {
    return isAlert
      ? `అస్సలాము అలైకుమ్! అత్యవసర హెచ్చరిక: ${studentName} SOS బటన్ నొక్కారు. దయచేసి వెంటనే లైవ్ లొకేషన్ తనిఖీ చేసి ఫోన్ చేయండి.`
      : `అస్సలాము అలైకుమ్! ఈరోజు ${studentName} ${studyMinutes} నిమిషాలు చదువుకున్నారు మరియు 5 నమాజులలో ${prayersCompleted} పూర్తి చేశారు. అంతా సురక్షితంగా ఉంది.`;
  }
  if (language === 'ur') {
    return isAlert
      ? `السلام علیکم! ہنگامی اطلاع: ${studentName} نے ایمرجنسی الرٹ بھیجا ہے۔ براہ کرم فوراً ان کی لائیو لوکیشن چیک کریں اور کال کریں۔`
      : `السلام علیکم! آج ${studentName} نے ${studyMinutes} منٹ پڑھائی کی اور پانچ میں سے ${prayersCompleted} نمازیں ادا کیں۔ الحمدللہ سب محفوظ ہے۔`;
  }
  if (language === 'hi') {
    return isAlert
      ? `अस्सलामु अलैकुम! आपातकालीन चेतावनी: ${studentName} ने एसओएस अलर्ट भेजा है। कृपया तुरंत लाइव लोकेशन देखें और कॉल करें।`
      : `अस्सलामु अलैकुम! आज ${studentName} ने ${studyMinutes} मिनट पढ़ाई की और 5 में से ${prayersCompleted} नमाज़ें पूरी कीं। आज सब सुरक्षित है।`;
  }
  return isAlert
    ? `Assalamu Alaikum! Urgent Red Alert: ${studentName} has triggered an SOS emergency. Please check their live location map and call immediately.`
    : `Assalamu Alaikum! Today ${studentName} studied for ${studyMinutes} minutes and completed ${prayersCompleted} out of 5 prayers. Everything is safe and Halal today.`;
}

const ALLOWED_TTS_VOICES = new Set([
  'Kore',
  'Charon',
  'Fenrir',
  'Zephyr',
  'Puck',
]);

function normalizeTtsVoice(raw: unknown, fallback = 'Kore'): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (ALLOWED_TTS_VOICES.has(val)) return val;
  if (val === 'Sulafat') return 'Kore';
  if (val === 'Achernar') return 'Zephyr';
  return fallback;
}

const VOICE_STYLE_HINTS: Record<string, string> = {
  Kore: 'warm, poised, articulate, reassuring feminine tone',
  Charon: 'deep, steady, grounded, calm Qari-style baritone tone',
  Fenrir: 'rich, warm, measured, dignified scholar baritone tone',
  Zephyr: 'soft, gentle, serene, soothing unhurried tone',
  Puck: 'clear, bright, friendly, encouraging crisp tone',
};

const BCP47_BY_LANG: Record<string, string> = {
  en: 'en-US',
  ur: 'ur-PK',
  hi: 'hi-IN',
  te: 'te-IN',
  ar: 'ar-SA',
};

const QARI_TTS_PROFILES: Record<
  string,
  { voice: string; label: string; style: string }
> = {
  'ar.alafasy': {
    voice: 'Charon',
    label: 'Mishary Rashid Alafasy',
    style:
      'serene, melodious, warm, deeply reverent Quran reciter (Qari) voice inspired by Mishary Alafasy murattal — gentle cadence, crisp classical articulation, soft breath pauses, deeply peaceful and never harsh or robotic',
  },
  'ar.husary': {
    voice: 'Fenrir',
    label: 'Mahmoud Khalil Al-Husary',
    style:
      'classic, calm, authoritative, deeply measured Egyptian Quran reciter (Qari) baritone inspired by Sheikh Al-Husary — slow, crystal-clear articulation with dignified poise and unhurried pauses',
  },
  'ar.minshawi': {
    voice: 'Charon',
    label: 'Muhammad Siddiq Al-Minshawi',
    style:
      'soulful, humble, tender, deeply moving Quran reciter (Qari) voice inspired by Sheikh Al-Minshawi — calm resonant warmth, soft solemnity, and gentle reverence',
  },
  'ar.abdulbasitmurattal': {
    voice: 'Fenrir',
    label: "Abdul Basit 'Abd us-Samad",
    style:
      'noble, resonant, dignified, rich Quran reciter (Qari) murattal baritone inspired by Sheikh Abdul Basit — clear, steady, solemn, and deeply pleasant',
  },
  'ar.mahermuaiqly': {
    voice: 'Charon',
    label: 'Maher Al-Muaiqly',
    style:
      'smooth, soothing, clear, heartfelt Haramain Quran reciter (Qari) voice inspired by Sheikh Maher Al-Muaiqly — gentle warmth, flowing rhythm, calm and tranquil',
  },
};

const TTS_AUDIO_CACHE = new Map<string, string>();
const MAX_TTS_CACHE_ENTRIES = 100;
const TTS_MODEL_COOLDOWN_UNTIL = new Map<string, number>();
const TTS_MODEL_CHAIN = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
const TTS_COOLDOWN_MS = 5 * 60 * 1000;

const LIVE_VOICE_MAP: Record<string, string> = {
  Charon: 'Charon',
  Fenrir: 'Fenrir',
  Puck: 'Puck',
  Kore: 'Kore',
  Zephyr: 'Zephyr',
  Sulafat: 'Kore',
  Achernar: 'Zephyr',
};

function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota')
  );
}

function isTransientBusyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('DEADLINE_EXCEEDED')
  );
}

function ensureWavBase64(rawBase64: string): string {
  const clean = rawBase64.replace(/\s+/g, '');
  const buf = Buffer.from(clean, 'base64');
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46
  ) {
    return clean;
  }
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + buf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(buf.length, 40);
  return Buffer.concat([header, buf]).toString('base64');
}

async function synthesizeViaGeminiLiveFallback(params: {
  text: string;
  style: string;
  voiceName: string;
}): Promise<string> {
  const liveCooldownUntil = TTS_MODEL_COOLDOWN_UNTIL.get('gemini-3.8-live') || 0;
  if (Date.now() < liveCooldownUntil) {
    throw new Error('TTS_QUOTA_FALLBACK');
  }

  const liveAi = getGeminiClient('v1beta');
  const liveVoice = LIVE_VOICE_MAP[params.voiceName] || 'Charon';

  return await new Promise<string>((resolve, reject) => {
    const pcmChunks: Buffer[] = [];
    let settled = false;
    let sessionRef: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      try {
        sessionRef?.close();
      } catch {
        // Ignore close error
      }
      if (err) {
        if (isQuotaOrRateLimitError(err)) {
          TTS_MODEL_COOLDOWN_UNTIL.set('gemini-3.8-live', Date.now() + TTS_COOLDOWN_MS);
        }
        reject(err);
        return;
      }
      if (pcmChunks.length === 0) {
        reject(new Error('Live audio fallback returned empty PCM.'));
        return;
      }
      resolve(ensureWavBase64(Buffer.concat(pcmChunks).toString('base64')));
    };

    const timeoutId = setTimeout(() => {
      if (pcmChunks.length > 0) {
        finish();
      } else {
        finish(new Error('Live audio fallback timed out.'));
      }
    }, 8000);

    void liveAi.live
      .connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: liveVoice },
            },
          },
          systemInstruction: `You are a serene, dignified voice narrator. Read aloud ONLY the exact message provided by the user, verbatim, with this vocal delivery: ${params.style}. Never add greetings, commentary, or replies.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                pcmChunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (content?.turnComplete && pcmChunks.length > 0) {
              finish();
            }
          },
          onerror: (err: unknown) => {
            finish(err instanceof Error ? err : new Error(String(err)));
          },
          onclose: () => {
            if (!settled) {
              if (pcmChunks.length > 0) {
                finish();
              } else {
                finish(new Error('TTS_QUOTA_FALLBACK'));
              }
            }
          },
        },
      })
      .then((session) => {
        if (settled) {
          try {
            session.close();
          } catch {
            // Ignore close error
          }
          return;
        }
        sessionRef = session;
        session.sendRealtimeInput({
          text: `Read aloud verbatim:\n\n${params.text}`,
        });
      })
      .catch((err) => finish(err));
  });
}

async function generateCachedGeminiTts(params: {
  scope: string;
  text: string;
  style: string;
  voiceName: string;
  language?: string;
}): Promise<{ audioBase64: string; cached: boolean }> {
  const { scope, text, style, language } = params;
  const voiceName = normalizeTtsVoice(params.voiceName, 'Kore');
  const bcp47 = BCP47_BY_LANG[language || 'en'] || undefined;
  const digest = crypto
    .createHash('sha1')
    .update(`${bcp47 || ''}||${style}||${text}`)
    .digest('hex')
    .slice(0, 16);
  const cacheKey = `${scope}:${voiceName}:${digest}`;

  const existing = TTS_AUDIO_CACHE.get(cacheKey);
  if (existing) {
    TTS_AUDIO_CACHE.delete(cacheKey);
    TTS_AUDIO_CACHE.set(cacheKey, existing);
    return { audioBase64: existing, cached: true };
  }

  const audioAi = getGeminiClient('v1beta');
  const now = Date.now();
  let lastErr: unknown;

  const storeInCache = (wavBase64: string) => {
    if (TTS_AUDIO_CACHE.size >= MAX_TTS_CACHE_ENTRIES) {
      const oldestKey = TTS_AUDIO_CACHE.keys().next().value;
      if (oldestKey) TTS_AUDIO_CACHE.delete(oldestKey);
    }
    TTS_AUDIO_CACHE.set(cacheKey, wavBase64);
  };

  for (const model of TTS_MODEL_CHAIN) {
    const cooldownUntil = TTS_MODEL_COOLDOWN_UNTIL.get(model) || 0;
    if (now < cooldownUntil) {
      continue;
    }

    try {
      const interaction = await withTimeout(
        audioAi.interactions.create({
          model,
          input: [
            {
              type: 'text',
              text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                ...(bcp47 ? { language: bcp47 } : {}),
                voice: voiceName,
              },
            ],
          },
          store: false,
        }),
        7000,
        'TTS_TIMEOUT'
      );

      const inlineAudio = interaction.output_audio?.data;
      if (!inlineAudio) {
        throw new Error('TTS service returned an empty audio payload.');
      }
      const wavBase64 = ensureWavBase64(inlineAudio);
      storeInCache(wavBase64);
      return { audioBase64: wavBase64, cached: false };
    } catch (err) {
      lastErr = err;
      if (isQuotaOrRateLimitError(err)) {
        TTS_MODEL_COOLDOWN_UNTIL.set(model, Date.now() + TTS_COOLDOWN_MS);
        console.warn(
          `[TTS] ${model} quota reached; cooling down 5m and trying fallback.`
        );
      } else {
        console.warn(
          `[TTS] ${model} attempt skipped:`,
          err instanceof Error ? err.message.slice(0, 160) : String(err)
        );
      }
    }
  }

  // Secondary Studio Voice fallback via Gemini 3.8 Live single-turn audio synthesis
  try {
    const liveWav = await synthesizeViaGeminiLiveFallback({
      text,
      style,
      voiceName,
    });
    storeInCache(liveWav);
    return { audioBase64: liveWav, cached: false };
  } catch (liveErr) {
    lastErr = liveErr;
  }

  if (lastErr && !isQuotaOrRateLimitError(lastErr) && !isTransientBusyError(lastErr)) {
    throw lastErr;
  }
  throw new Error('TTS_QUOTA_FALLBACK');
}

app.post('/api/voice/summary', async (req, res) => {
  const {
    mode = 'daily',
    language = 'en',
    voiceName = 'Kore',
    parentName = 'Parent',
    studentName = 'your child',
    studyMinutes = 0,
    prayersCompleted = 0,
    safetyStatus = 'SAFE',
    latestPrayer = '',
    quizScore = 0,
    homeworkStatus = 'NONE',
  } = req.body as {
    mode?: 'daily' | 'quiz_passed';
    language?: string;
    voiceName?: string;
    parentName?: string;
    studentName?: string;
    studyMinutes?: number;
    prayersCompleted?: number;
    safetyStatus?: string;
    latestPrayer?: string;
    quizScore?: number;
    homeworkStatus?: string;
  };

  const langCode = ['en', 'te', 'ur', 'hi'].includes(language)
    ? language
    : 'en';
  const safeVoice = normalizeTtsVoice(voiceName, 'Kore');
  const voiceHint = VOICE_STYLE_HINTS[safeVoice] || 'warm, reassuring, gentle tone';

  const fallbackTranscript = buildFallbackSummary({
    mode: mode === 'quiz_passed' ? 'quiz_passed' : 'daily',
    language: langCode,
    studentName,
    studyMinutes: Number(studyMinutes) || 0,
    prayersCompleted: Number(prayersCompleted) || 0,
    safetyStatus,
    quizScore: Number(quizScore) || 0,
  });

  try {
    const ai = getGeminiClient();
    const langName = LANGUAGE_LABELS[langCode] || 'English';

    let prompt = '';
    if (mode === 'quiz_passed') {
      prompt = `Translate this joyful parent voice notification naturally into ${langName}. Begin with "Assalamu Alaikum" in that language's script:
"Assalamu Alaikum! ${studentName} passed today's homework quiz with ${quizScore}% and unlocked their free time."
Output ONLY the spoken sentence(s), no markdown or quotes.`;
    } else if (safetyStatus === 'RED_ALERT') {
      prompt = `Write a clear, calm, urgent 2-sentence voice alert for parent "${parentName}" in ${langName}. Begin with "Assalamu Alaikum" in that language's script. State that "${studentName}" has triggered an SOS emergency alert and ask the parent to check the Live Location map and call immediately. Output ONLY the spoken sentence(s), no markdown or quotes.`;
    } else {
      const hwNote =
        homeworkStatus === 'LOCKED_PENDING'
          ? ' Today’s homework lock is currently active until they pass their quiz.'
          : homeworkStatus === 'UNLOCKED_PASSED'
            ? ` They also passed today’s homework quiz with ${quizScore}% and unlocked free time.`
            : '';
      prompt = `Write a warm, reassuring, natural 2-sentence spoken daily summary for parent "${parentName}" in ${langName}. Begin with "Assalamu Alaikum" in that language's script. Clearly state that today "${studentName}" studied for ${studyMinutes} minutes and completed ${prayersCompleted} out of 5 prayers${
        latestPrayer ? ` (most recently ${latestPrayer})` : ''
      }.${hwNote} Reassure them that everything is safe today. Output ONLY the spoken sentence(s), no markdown or quotes.`;
    }

    let transcript = fallbackTranscript;
    try {
      const textRes = await withTimeout(
        generateWithFlashFallback(ai, {
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        6000,
        'SUMMARY_TEXT_TIMEOUT'
      );
      if (textRes.text?.trim()) {
        transcript = textRes.text.trim().replace(/^["']|["']$/g, '');
      }
    } catch (textErr) {
      console.warn(
        'Summary text fallback triggered:',
        textErr instanceof Error ? textErr.message.slice(0, 120) : String(textErr)
      );
    }

    let audioBase64: string | null = null;
    let ttsError: string | null = null;
    const deliveryStyle =
      safetyStatus === 'RED_ALERT'
        ? `Clear, urgent, calm family safety alert delivered in ${langName} with a ${voiceHint}.`
        : mode === 'quiz_passed'
          ? `Warm, proud, celebratory family notification delivered in ${langName} with a ${voiceHint}.`
          : `Unhurried, respectful, soothing family summary in ${langName} with a ${voiceHint}.`;

    try {
      const generated = await generateCachedGeminiTts({
        scope: 'summary',
        text: transcript,
        style: deliveryStyle,
        voiceName: safeVoice,
        language: langCode,
      });
      audioBase64 = generated.audioBase64;
    } catch (ttsErr) {
      const msg = ttsErr instanceof Error ? ttsErr.message : String(ttsErr);
      if (msg === 'TTS_QUOTA_FALLBACK' || isQuotaOrRateLimitError(ttsErr) || isTransientBusyError(ttsErr)) {
        console.warn('[TTS] Summary audio using browser voice fallback.');
        ttsError = 'Studio voice quota busy; using natural device voice.';
      } else {
        console.warn('[TTS] Summary audio fallback:', msg);
        ttsError = extractReadableModelError(
          ttsErr,
          'Voice synthesis busy; using natural device voice.'
        ).message;
      }
    }

    res.json({
      transcript,
      audioBase64,
      mimeType: audioBase64 ? 'audio/wav' : null,
      voiceName: safeVoice,
      language: langCode,
      ttsError,
    });
  } catch (err) {
    console.warn('Voice summary endpoint fallback:', err instanceof Error ? err.message : String(err));
    res.json({
      transcript: fallbackTranscript,
      audioBase64: null,
      mimeType: null,
      voiceName: safeVoice,
      language: langCode,
      ttsError: 'Using natural device voice fallback.',
    });
  }
});

// --- Maktabat al-Hikmah Qari-Styled Studio Narration (Hadith & Dua Meanings) ---
app.post('/api/library/mufti-tts', async (req, res) => {
  const {
    text = '',
    arabicText = '',
    kind = 'hadith',
    language = 'en',
    voiceName,
    qariId = '',
  } = req.body as {
    text?: string;
    arabicText?: string;
    kind?: 'hadith' | 'dua';
    language?: string;
    voiceName?: string;
    qariId?: string;
  };

  const cleanText = String(text || '').trim().slice(0, 1400);
  const cleanArabic = String(arabicText || '').trim().slice(0, 550);
  if (!cleanText && !cleanArabic) {
    res.status(400).json({ error: 'Text is required for recitation.' });
    return;
  }

  const isArabicOnly = Boolean(cleanArabic && !cleanText);
  const langCode = isArabicOnly
    ? 'ar'
    : ['en', 'te', 'ur', 'hi', 'ar'].includes(language)
      ? language
      : 'en';
  const langName = isArabicOnly ? 'Classical Arabic' : LANGUAGE_LABELS[langCode] || 'English';

  const qariProfile = QARI_TTS_PROFILES[String(qariId || '').trim()];
  const safeVoice = normalizeTtsVoice(
    voiceName || qariProfile?.voice || 'Charon',
    'Charon'
  );
  const personaStyle =
    qariProfile?.style ||
    'serene, deep, warm, deeply reverent Quran reciter (Qari) voice with gentle cadence and peaceful pauses';

  const combinedScript =
    cleanArabic && cleanText && cleanArabic.length + cleanText.length + 4 <= 1550
      ? `${cleanArabic}\n\n${cleanText}`
      : (cleanArabic || cleanText).slice(0, 1550);

  const deliveryStyle =
    kind === 'dua'
      ? `Recite this sacred supplication in ${langName} using a ${personaStyle}. Keep the pacing unhurried, humble, and deeply soothing.`
      : isArabicOnly
        ? `Recite this authentic prophetic Hadith in Classical Arabic using a ${personaStyle}. Pronounce every Arabic word calmly, reverently, and clearly like a Quran Qari narrating Hadith.`
        : `Narrate this prophetic Hadith meaning in ${langName} using a ${personaStyle}. Keep it calm, warm, unhurried, and pleasant for students and parents.`;

  try {
    const generated = await generateCachedGeminiTts({
      scope: `qari_${qariId || safeVoice}`,
      text: combinedScript,
      style: deliveryStyle,
      voiceName: safeVoice,
      language: langCode,
    });

    res.json({
      audioBase64: generated.audioBase64,
      mimeType: 'audio/wav',
      voiceName: safeVoice,
      qariId: qariId || null,
      language: langCode,
      cached: generated.cached,
      fallback: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const readable =
      msg === 'TTS_QUOTA_FALLBACK' || isQuotaOrRateLimitError(err) || isTransientBusyError(err)
        ? 'Studio Qari voice is temporarily busy; using calm device fallback.'
        : extractReadableModelError(err, 'Studio Qari voice is temporarily busy.').message;
    console.warn('[TTS] Qari-styled narration using fallback:', msg.slice(0, 140));
    res.json({
      audioBase64: null,
      mimeType: null,
      voiceName: safeVoice,
      qariId: qariId || null,
      language: langCode,
      fallback: true,
      ttsError: readable,
    });
  }
});

// --- Exam & Tuition Timetable Voice Extraction (Gemini 4 Hydrogen) ---
app.post('/api/schedule/extract', async (req, res) => {
  try {
    const {
      audioBase64,
      audioMimeType,
      transcriptText,
      language = 'en',
      currentIso = new Date().toISOString(),
    } = req.body as {
      audioBase64?: string;
      audioMimeType?: string;
      transcriptText?: string;
      language?: string;
      currentIso?: string;
    };

    if (!audioBase64 && !transcriptText?.trim()) {
      res.status(400).json({
        error: 'Please record a voice reminder or type an exam/tuition note.',
      });
      return;
    }

    const ai = getGeminiClient();
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (audioBase64 && audioMimeType) {
      parts.push({
        inlineData: {
          mimeType: normalizeUploadedAudioMime(audioMimeType),
          data: audioBase64,
        },
      });
    }

    const langHint = LANGUAGE_LABELS[language] || 'English';
    parts.push({
      text: `You are extracting an upcoming school exam, tuition class, or revision timetable entry from a parent's voice reminder in Qalbi OS.
Current reference date/time (ISO): ${currentIso}.
Parent language: ${langHint}.
${transcriptText ? `Parent note: "${transcriptText}"` : 'Listen to the parent voice recording above (which may be in Telugu, Urdu, Hindi, or English).'}

Extract and return clean JSON:
1. "title": short English title of the exam/tuition (e.g., "Math Unit Test — Fractions" or "Science Tuition Class"), max 120 chars.
2. "subject": core school subject in English (e.g., "Math", "Science", "English", "Coding", "Social Studies", "Urdu", "General"), max 50 chars.
3. "category": one of "exam", "tuition", or "revision".
4. "scheduledIso": valid future ISO 8601 date-time string computed relative to ${currentIso} (e.g., if parent says "tomorrow 5 PM", calculate tomorrow at 17:00; if no time is spoken, default to 09:00 local).
5. "displayDateTime": clear human-readable date & time label (e.g., "Fri, Nov 20 · 9:00 AM"), max 70 chars.
6. "spokenNote": a short 1-sentence confirmation in ${langHint} confirming the reminder has been saved for the student.`,
    });

    const response = await generateWithFlashFallback(ai, {
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subject: { type: Type.STRING },
            category: { type: Type.STRING },
            scheduledIso: { type: Type.STRING },
            displayDateTime: { type: Type.STRING },
            spokenNote: { type: Type.STRING },
          },
          required: ['title', 'subject', 'category', 'scheduledIso', 'displayDateTime', 'spokenNote'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = JSON.parse(stripJsonFences(response.text || '{}')) as {
      title?: string;
      subject?: string;
      category?: string;
      scheduledIso?: string;
      displayDateTime?: string;
      spokenNote?: string;
    };

    const cat =
      parsed.category === 'tuition' || parsed.category === 'revision'
        ? parsed.category
        : 'exam';

    const fallbackDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const parsedIso =
      parsed.scheduledIso && !Number.isNaN(new Date(parsed.scheduledIso).getTime())
        ? new Date(parsed.scheduledIso).toISOString()
        : fallbackDate;

    res.json({
      title: (parsed.title || transcriptText || 'Upcoming Exam').trim().slice(0, 140),
      subject: (parsed.subject || 'General').trim().slice(0, 60),
      category: cat,
      scheduledIso: parsedIso,
      displayDateTime: (
        parsed.displayDateTime ||
        new Date(parsedIso).toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      )
        .trim()
        .slice(0, 80),
      spokenNote: (parsed.spokenNote || `${parsed.title || 'Schedule'} saved.`).trim().slice(0, 240),
    });
  } catch (err) {
    console.error('Schedule extraction error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to extract exam or tuition schedule right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- Google Maps Grounding (gemini-4-hydrogen + googleMaps tool) for Nearby Schools, Tuition & Masjids ---
app.post('/api/maps/nearby-places', async (req, res) => {
  try {
    const {
      query: searchQuery,
      category = 'masjid',
      city = 'Hyderabad',
      lat,
      lng,
    } = req.body as {
      query?: string;
      category?: 'school' | 'tuition' | 'masjid';
      city?: string;
      lat?: number;
      lng?: number;
    };

    const ai = getGeminiClient();
    const categoryWord =
      category === 'school'
        ? 'schools'
        : category === 'tuition'
          ? 'tuition or coaching centers'
          : 'masjids / mosques';

    const prompt = searchQuery?.trim()
      ? `Find real ${categoryWord} matching "${searchQuery.trim()}" near ${city}. List up to 4 places with their exact name, neighborhood/address, and helpful note for a Muslim student family.`
      : `Find up to 4 well-known ${categoryWord} near ${city}. Provide each place's exact name, area/address, and a brief note for a family setting up Safe-Arrival check-in zones.`;

    const hasCoords =
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      (lat !== 0 || lng !== 0);

    const response = await generateWithFlashFallback(ai, {
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
        ...(hasCoords
          ? {
              toolConfig: {
                retrievalConfig: {
                  latLng: {
                    latitude: lat,
                    longitude: lng,
                  },
                },
              },
            }
          : {}),
      },
    });

    const rawChunks =
      (
        response.candidates?.[0]?.groundingMetadata as
          | {
              groundingChunks?: Array<{
                maps?: {
                  uri?: string;
                  title?: string;
                  placeAnswerSources?: {
                    reviewSnippets?: Array<{ uri?: string; title?: string }>;
                  };
                };
              }>;
            }
          | undefined
      )?.groundingChunks || [];

    const places: Array<{
      title: string;
      uri: string;
      reviewLinks: Array<{ title: string; uri: string }>;
    }> = [];

    for (const chunk of rawChunks) {
      if (chunk.maps?.uri) {
        const reviewLinks = (chunk.maps.placeAnswerSources?.reviewSnippets || [])
          .filter((r) => Boolean(r.uri))
          .map((r) => ({
            title: r.title || 'Google Maps Review',
            uri: r.uri!,
          }));
        places.push({
          title: chunk.maps.title || 'Google Maps Place',
          uri: chunk.maps.uri,
          reviewLinks,
        });
      }
    }

    res.json({
      summaryMarkdown: response.text?.trim() || '',
      places,
    });
  } catch (err) {
    console.error('Maps Grounding error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to search nearby places right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- Calm Regional Voice Ping Generator (Low Battery, Safe Arrival, Evening Exam Revision Check) ---
app.post('/api/voice/ping', async (req, res) => {
  const {
    kind = 'safe_arrival',
    language = 'en',
    studentName = 'your child',
    batteryLevel = 12,
    placeName = 'School',
    placeCategory = 'school',
    schedules = [],
  } = req.body as {
    kind?: 'low_battery' | 'safe_arrival' | 'evening_revision';
    language?: string;
    studentName?: string;
    batteryLevel?: number;
    placeName?: string;
    placeCategory?: string;
    schedules?: Array<{ title: string; subject: string; displayDateTime: string; revisedByStudent: boolean }>;
  };

  const langCode = ['en', 'te', 'ur', 'hi'].includes(language) ? language : 'en';
  const langName = LANGUAGE_LABELS[langCode] || 'English';

  const buildFallback = (): string => {
    if (kind === 'low_battery') {
      if (langCode === 'te') {
        return `అస్సలాము అలైకుమ్! ${studentName} ఫోన్ బ్యాటరీ ${batteryLevel} శాతానికి తగ్గింది. దయచేసి వారికి ఫోన్ ఛార్జ్ చేయమని గుర్తు చేయండి.`;
      }
      if (langCode === 'ur') {
        return `السلام علیکم! ${studentName} کے فون کی بیٹری ${batteryLevel} فیصد رہ گئی ہے۔ براہ کرم انہیں فون چارج کرنے کی یاد دہانی کرائیں۔`;
      }
      if (langCode === 'hi') {
        return `अस्सलामु अलैकुम! ${studentName} के फोन की बैटरी ${batteryLevel} प्रतिशत रह गई है। कृपया उन्हें फोन चार्ज करने की याद दिलाएं।`;
      }
      return `Assalamu Alaikum! ${studentName}'s phone battery is down to ${batteryLevel}%. Please remind them to charge their phone soon.`;
    }
    if (kind === 'safe_arrival') {
      if (langCode === 'te') {
        return `అస్సలాము అలైకుమ్! అల్హందులిల్లాహ్, ${studentName} సురక్షితంగా ${placeName} చేరుకున్నారు.`;
      }
      if (langCode === 'ur') {
        return `السلام علیکم! الحمدللہ، ${studentName} خیریت سے ${placeName} پہنچ گئے ہیں۔`;
      }
      if (langCode === 'hi') {
        return `अस्सलामु अलैकुम! अल्हम्दुलिल्लाह, ${studentName} सुरक्षित रूप से ${placeName} पहुँच गए हैं।`;
      }
      return `Assalamu Alaikum! Alhamdulillah, ${studentName} has arrived safely at ${placeName}.`;
    }
    const revised = schedules.filter((s) => s.revisedByStudent);
    const pending = schedules.filter((s) => !s.revisedByStudent);
    if (schedules.length === 0) {
      return `Assalamu Alaikum! There are no upcoming exam or tuition reminders scheduled yet for ${studentName}.`;
    }
    const pendingText = pending.map((p) => p.subject).join(', ');
    const revisedText = revised.map((r) => r.subject).join(', ');
    if (langCode === 'te') {
      return pending.length === 0
        ? `అస్సలాము అలైకుమ్! సాయంత్రం అప్‌డేట్: ${studentName} రాబోయే పరీక్షల కోసం (${revisedText}) అన్ని రివిజన్ పూర్తి చేశారు.`
        : `అస్సలాము అలైకుమ్! సాయంత్రం అప్‌డేట్: ${studentName} ఇంకా ${pendingText} రివిజన్ పూర్తి చేయాలి.`;
    }
    if (langCode === 'ur') {
      return pending.length === 0
        ? `السلام علیکم! شام کی رپورٹ: الحمدللہ ${studentName} نے آنے والے امتحانات (${revisedText}) کی تیاری مکمل کر لی ہے۔`
        : `السلام علیکم! شام کی رپورٹ: ${studentName} کو ابھی ${pendingText} کی دہرائی کرنی باقی ہے۔`;
    }
    if (langCode === 'hi') {
      return pending.length === 0
        ? `अस्सलामु अलैकुम! शाम की रिपोर्ट: अल्हम्दुलिल्लाह ${studentName} ने आगामी परीक्षाओं (${revisedText}) का रिवीजन पूरा कर लिया है।`
        : `अस्सलामु अलैकुम! शाम की रिपोर्ट: ${studentName} को अभी ${pendingText} का रिवीजन पूरा करना बाकी है।`;
    }
    return pending.length === 0
      ? `Assalamu Alaikum! Evening status update: MashaAllah, ${studentName} has completed revision for ${revisedText}.`
      : `Assalamu Alaikum! Evening status update: ${studentName} has ${
          revised.length > 0 ? `revised ${revisedText}, and still needs` : 'not yet revised'
        } to revise ${pendingText}.`;
  };

  const fallback = buildFallback();

  try {
    const ai = getGeminiClient();
    const prompt =
      kind === 'low_battery'
        ? `Write a calm, reassuring 1-sentence parent voice ping in ${langName} starting with "Assalamu Alaikum" in that script: "${studentName}'s phone battery dropped to ${batteryLevel}%. Please remind them to plug in their charger." Output ONLY the sentence.`
        : kind === 'safe_arrival'
          ? `Write a calm, reassuring 1-sentence parent voice ping in ${langName} starting with "Assalamu Alaikum" in that script: "Alhamdulillah, ${studentName} has safely arrived at ${placeName} (${placeCategory})." Output ONLY the sentence.`
          : `Write a warm 2-sentence evening exam revision status update in ${langName} starting with "Assalamu Alaikum" in that script for parent of ${studentName}. Upcoming timetable items: ${JSON.stringify(
              schedules.slice(0, 6)
            )}. Clearly tell the parent which subjects ${studentName} has already revised and which still need revision tonight. Output ONLY the spoken sentences.`;

    let transcript = fallback;
    try {
      const textRes = await generateWithFlashFallback(ai, {
        contents: prompt,
        config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
      });
      if (textRes.text?.trim()) {
        transcript = textRes.text.trim().replace(/^["']|["']$/g, '');
      }
    } catch {
      // Keep localized fallback
    }

    res.json({ transcript, language: langCode });
  } catch {
    res.json({ transcript: fallback, language: langCode });
  }
});

// --- Lightweight TTS Synthesis for Parent Pings & Evening Updates ---
app.post('/api/voice/speak', async (req, res) => {
  const {
    text = '',
    language = 'en',
    voiceName = 'Kore',
    kind = 'update',
  } = req.body as {
    text?: string;
    language?: string;
    voiceName?: string;
    kind?: string;
  };

  const cleanText = String(text || '').trim().slice(0, 1400);
  if (!cleanText) {
    res.status(400).json({ error: 'Text is required for speech.' });
    return;
  }

  const langCode = ['en', 'te', 'ur', 'hi'].includes(language) ? language : 'en';
  const langName = LANGUAGE_LABELS[langCode] || 'English';
  const safeVoice = normalizeTtsVoice(voiceName, 'Kore');
  const voiceHint = VOICE_STYLE_HINTS[safeVoice] || 'warm, reassuring, gentle tone';

  try {
    const generated = await generateCachedGeminiTts({
      scope: `speak_${kind}`,
      text: cleanText,
      style: `Calm, respectful, clear ${langName} parent notification with a ${voiceHint}.`,
      voiceName: safeVoice,
      language: langCode,
    });
    res.json({
      audioBase64: generated.audioBase64,
      mimeType: 'audio/wav',
      voiceName: safeVoice,
      language: langCode,
    });
  } catch (err) {
    const { message } = extractReadableModelError(
      err,
      'Using natural device voice fallback.'
    );
    res.json({
      audioBase64: null,
      mimeType: null,
      voiceName: safeVoice,
      language: langCode,
      ttsError: message,
    });
  }
});

// --- Multi-Turn Parent Ethical Guidance Chatbot (gemini-4-hydrogen) ---
app.post('/api/parent-chat', async (req, res) => {
  try {
    const {
      message,
      history = [],
      language = 'en',
      parentName = 'Parent',
      studentName = 'your child',
      studentClass = 'Class 8',
      studyMinutes = 0,
      prayersCompleted = 0,
      homeworkTopic = '',
    } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      language?: string;
      parentName?: string;
      studentName?: string;
      studentClass?: string;
      studyMinutes?: number;
      prayersCompleted?: number;
      homeworkTopic?: string;
    };

    const trimmed = (message || '').trim().slice(0, 1500);
    if (!trimmed) {
      res.status(400).json({ error: 'Please type a message.' });
      return;
    }

    const ai = getGeminiClient();
    const langName = LANGUAGE_LABELS[language] || 'English';

    const safeHistory = (Array.isArray(history) ? history : [])
      .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string' && h.text.trim())
      .slice(-8)
      .map((h) => ({
        role: h.role,
        parts: [{ text: h.text.trim().slice(0, 1500) }],
      }));

    const response = await generateWithFlashFallback(ai, {
      contents: [...safeHistory, { role: 'user', parts: [{ text: trimmed }] }],
      config: {
        systemInstruction: `You are the Qalbi OS Family Parenting & Study Coach speaking warmly with ${parentName} in ${langName}. Always greet gently when starting (Assalamu Alaikum). Help the parent support ${studentName} (${studentClass}) with healthy screen habits, exam revision encouragement, Islamic values, and homework follow-up. Today's live stats: ${studyMinutes} study minutes, ${prayersCompleted}/5 prayers completed${
          homeworkTopic ? `, today's homework topic: "${homeworkTopic}"` : ''
        }. Keep answers practical, kind, and concise (3-5 sentences max).`,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('Empty response from assistant.');
    }
    res.json({ reply });
  } catch (err) {
    console.error('Parent chat error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to reach the Parent Assistant right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- Qalbi OS Companion Chat (Habibi / custom chibi companion guide via Gemini Interactions API) ---
app.post('/api/companion/ask', async (req, res) => {
  try {
    const {
      message,
      history = [],
      language = 'en',
      companionName = 'Habibi',
      mood = 'thriving',
      prayersToday = 0,
      studyMinutesToday = 0,
      dhikrToday = 0,
      level = 1,
    } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      language?: string;
      companionName?: string;
      mood?: string;
      prayersToday?: number;
      studyMinutesToday?: number;
      dhikrToday?: number;
      level?: number;
    };

    const trimmed = String(message || '').trim().slice(0, 1200);
    if (!trimmed) {
      res.status(400).json({ error: 'Please write a short question first.' });
      return;
    }

    const safeName = String(companionName || 'Habibi').trim().slice(0, 28) || 'Habibi';
    const langCode = String(language || 'en').trim().toLowerCase();
    const langName = LANGUAGE_LABELS[langCode] || 'English';

    const historyContents = Array.isArray(history)
      ? history
          .slice(-8)
          .filter(
            (h): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(
                h &&
                  (h.role === 'user' || h.role === 'assistant') &&
                  typeof h.text === 'string' &&
                  h.text.trim(),
              ),
          )
          .map((h) => ({
            role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
            parts: [{ text: h.text.trim().slice(0, 600) }],
          }))
      : [];

    const contents = [
      ...historyContents,
      { role: 'user' as const, parts: [{ text: trimmed }] },
    ];

    const systemInstruction = [
      `You are ${safeName}, a tiny, adorable, pocket-sized chibi Arab little companion wearing a miniature white thobe, white ghutra, black agal, and cool sunglasses inside Qalbi OS (a family focus, Islamic learning, and local Chittoor directory app called Khidmat Hub).`,
      `Always reply in ${langName}.`,
      `Keep tone caring, concise (2-4 short sentences or a few crisp bullets), family-safe, and never robotic or judgmental.`,
      `You can help users learn how to use Qalbi OS (Parent Mode, Student Mode, Maktabat al-Hikmah Quran/Hadith/Duas, Safe Video Vault, Halal Games Arcade after studying, Prayer Pause, Salah Focus presets, Barakah Points, and Khidmat Hub directory), encourage calm study habits, and share basic mainstream Islamic reminders.`,
      `If asked a complex personal medical, legal, or formal fiqh ruling question, warmly suggest speaking with a qualified doctor or local scholar/imam.`,
      `Current gentle context: companion mood is "${mood}", companion level is ${Number(level) || 1}, prayers logged today: ${Number(prayersToday) || 0}/5, dhikr today: ${Number(dhikrToday) || 0}, study minutes today: ${Number(studyMinutesToday) || 0}.`,
    ].join(' ');

    const buildFallbackReply = (): string => {
      const q = trimmed.toLowerCase();
      if (langCode === 'te') {
        if (q.includes('ప్రార్థన') || q.includes('బరకత్') || q.includes('prayer') || q.includes('barakah')) {
          return `అస్సలాము అలైకుమ్! **${safeName}** మీతోనే ఉన్నాడు:\n- **ప్రార్థన విరామం:** చదువు లేదా వీడియోల మధ్య చిన్న ధిక్ర్ & ఖురాన్ విరామం.\n- **బరకత్ పాయింట్లు:** నమాజ్, ధిక్ర్, చదువు & Halal Games ఆడినప్పుడు పెరుగుతాయి.`;
        }
        return `అస్సలాము అలైకుమ్! **${safeName}** మీకు సాయం చేయడానికి సిద్ధంగా ఉన్నాడు:\n- **Safety:** పేరెంట్ అలర్ట్స్, సేఫ్ వీడియో వాల్ట్, చదువు తర్వాత **Halal Games**.\n- **Khidmat Hub:** చిత్తూరు నమ్మకమైన షాపులు & సర్వీసులు.\n- **Maktabat al-Hikmah:** ఆఫ్‌లైన్ ఖురాన్, హదీస్, దుఆలు & AI ట్యూటర్.`;
      }
      if (langCode === 'ur') {
        if (q.includes('نماز') || q.includes('برکت') || q.includes('prayer') || q.includes('barakah')) {
          return `السلام علیکم! **${safeName}** حاضر ہے:\n- **نماز وقفہ:** پڑھائی یا ویڈیوز سے پہلے مختصر ذکر اور قرآنی یاد دہانی۔\n- **برکت پوائنٹس:** نماز، ذکر، پڑھائی اور **Halal Games** سے بڑھتے ہیں۔`;
        }
        return `السلام علیکم! **${safeName}** آپ کے ساتھ ہے:\n- **Safety:** والدین کے الرٹس، سیف ویڈیو والٹ اور پڑھائی کے بعد **Halal Games**۔\n- **Khidmat Hub:** چتور کی تصدیق شدہ دکانیں اور خدمات۔\n- **Maktabat al-Hikmah:** آف لائن قرآن، حدیث، دعائیں اور AI ٹیوٹر۔`;
      }
      if (langCode === 'hi') {
        if (q.includes('प्रार्थना') || q.includes('बरकत') || q.includes('prayer') || q.includes('barakah')) {
          return `अस्सलामु अलैकुम! **${safeName}** आपके साथ है:\n- **प्रार्थना विराम:** पढ़ाई या वीडियो के बीच छोटा ज़िक्र और क़ुरआन रिमाइंडर।\n- **बरकत अंक:** नमाज़, ज़िक्र, पढ़ाई और **Halal Games** से बढ़ते हैं।`;
        }
        return `अस्सलामु अलैकुम! **${safeName}** मदद के लिए तैयार है:\n- **Safety:** पेरेंट अलर्ट्स, सेफ़ वीडियो वॉल्ट और पढ़ाई के बाद **Halal Games**।\n- **Khidmat Hub:** चित्तूर की सत्यापित दुकानें और सेवाएँ।\n- **Maktabat al-Hikmah:** ऑफ़लाइन क़ुरआन, हदीस, दुआएँ और AI ट्यूटर।`;
      }
      if (q.includes('prayer') || q.includes('barakah') || q.includes('salah')) {
        return `Assalamu Alaikum! Here is how **Prayer Pause & Barakah Points** work:\n- **Prayer Pause** gives you a calm break for a short Quran ayah and dhikr before videos or when you need a reset.\n- **Barakah Points** grow whenever you log Salah, recite dhikr, finish a focus session, or play **Halal Games** after studying!`;
      }
      if (q.includes('study') || q.includes('focus') || q.includes('tip')) {
        return `Assalamu Alaikum! Try ${safeName}'s favorite calm study rhythm:\n- Start with **Bismillah** and a **25-minute Guided Focus Timer** inside Safety.\n- Keep your phone on **Salah Focus** until the bell rings, then reward yourself with **Desert Runner**, **Turbo Racer**, or **Storm Arena**!`;
      }
      return `Assalamu Alaikum! I am **${safeName}**, your guide across **Qalbi OS**:\n- **Safety:** Parent alerts, Safe Video Vault, Guided Focus Timer, Prayer Pause, and **Halal Games** unlocked after studying.\n- **Khidmat Hub:** Verified Chittoor shops & services with 1-tap Call, WhatsApp, and Maps.\n- **Maktabat al-Hikmah:** Offline Quran, Hadith, Duas, and the step-by-step AI Tutor.`;
    };

    try {
      const ai = getGeminiClient();
      const response = await withTimeout(
        generateWithFlashFallback(
          ai,
          {
            contents,
            config: {
              systemInstruction,
            },
          },
          ['gemini-helium', 'gemini-3.5-flash-lite'],
          8500,
        ),
        18000,
        'COMPANION_TIMEOUT',
      );

      const reply = response.text?.trim();
      if (!reply) {
        res.json({ reply: buildFallbackReply(), fallback: true });
        return;
      }

      res.json({ reply });
    } catch (modelErr) {
      const info = extractReadableModelError(
        modelErr,
        'Unable to reach the Qalbi companion right now.',
      );
      console.warn('Companion AI fallback triggered:', info.message);
      res.json({ reply: buildFallbackReply(), fallback: true });
    }
  } catch (err) {
    const { status, message } = extractReadableModelError(
      err,
      'Unable to reach the Qalbi companion right now.',
    );
    console.error('Companion chat error:', message);
    res.status(status).json({ error: message });
  }
});

// --- Maktabat al-Hikmah: Inline Quran Verse Context Explanation (Gemini Flash) ---
app.post('/api/library/explain-verse', async (req, res) => {
  try {
    const {
      surahNumber,
      surahName,
      ayahNumber,
      arabicText = '',
      translationText = '',
      language = 'en',
    } = req.body as {
      surahNumber?: number;
      surahName?: string;
      ayahNumber?: number;
      arabicText?: string;
      translationText?: string;
      language?: string;
    };

    if (!surahNumber || !ayahNumber) {
      res.status(400).json({ error: 'Surah number and Ayah number are required.' });
      return;
    }

    const ai = getGeminiClient();
    const langName = LANGUAGE_LABELS[language] || 'English';

    const prompt = `You are a gentle, knowledgeable Islamic-values educational guide inside Qalbi OS's Maktabat al-Hikmah library.
Explain Surah ${surahName || surahNumber} (${surahNumber}:${ayahNumber}) clearly for a school student and parent.
Arabic: ${arabicText}
Translation: ${translationText}

Respond in ${langName} with structured JSON:
1. "summary": clear 2-sentence core message of this Ayah.
2. "historicalContext": brief authentic context of revelation or placement in the Surah (2-3 sentences; do not fabricate uncertain stories—state well-established thematic context if specific Asbab al-Nuzul is general).
3. "keyVocabulary": 2 to 4 key Arabic words/phrases from the verse with "arabic", "transliteration", and concise "meaning".
4. "practicalReflection": 1-2 encouraging sentences on how a student or family can live by this verse today.`;

    const response = await generateWithFlashFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            historicalContext: { type: Type.STRING },
            keyVocabulary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  arabic: { type: Type.STRING },
                  transliteration: { type: Type.STRING },
                  meaning: { type: Type.STRING },
                },
                required: ['arabic', 'transliteration', 'meaning'],
              },
            },
            practicalReflection: { type: Type.STRING },
          },
          required: [
            'summary',
            'historicalContext',
            'keyVocabulary',
            'practicalReflection',
          ],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const raw = stripJsonFences(response.text || '{}');
    const parsed = JSON.parse(raw) as {
      summary?: string;
      historicalContext?: string;
      keyVocabulary?: Array<{
        arabic: string;
        transliteration: string;
        meaning: string;
      }>;
      practicalReflection?: string;
    };

    if (!parsed.summary) {
      throw new Error('Could not generate verse context.');
    }

    res.json({
      summary: parsed.summary,
      historicalContext: parsed.historicalContext || '',
      keyVocabulary: Array.isArray(parsed.keyVocabulary)
        ? parsed.keyVocabulary.slice(0, 4)
        : [],
      practicalReflection: parsed.practicalReflection || '',
    });
  } catch (err) {
    console.error('Verse context explanation error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to explain this verse right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- Maktabat al-Hikmah: Hisn al-Muslim JSON CDN Fallback Proxy ---
app.get('/api/library/hisn-duas', async (_req, res) => {
  try {
    const cdnUrl =
      'https://cdn.jsdelivr.net/gh/wafaaelmaandy/Hisn-Muslim-Json@master/husn_en.json';
    const upstream = await fetch(cdnUrl, {
      headers: { Accept: 'application/json' },
    });
    if (!upstream.ok) {
      throw new Error(`Hisn al-Muslim source responded with ${upstream.status}`);
    }
    const rawText = (await upstream.text()).replace(/^\uFEFF/, '');
    const normalizedText = rawText.replace(
      /"http:\/\/www\.hisnmuslim\.com\//g,
      '"https://www.hisnmuslim.com/'
    );
    const payload = JSON.parse(normalizedText);
    res.json(payload);
  } catch (err) {
    console.error('Hisn al-Muslim proxy error:', err);
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Unable to sync extended Hisn al-Muslim collection.',
    });
  }
});

// --- Exam Countdown & Photo Syllabus Checker (Gemini 4 Hydrogen Vision -> 7-Day Plan + 10-Q Quiz) ---
function sanitizeQuizQuestions(
  rawList: unknown,
  fallbackConcept: string
): Array<{
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  concept: string;
  explanation: string;
}> {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .slice(0, 10)
    .map((item, idx) => {
      const q = (item || {}) as Record<string, unknown>;
      const opts = Array.isArray(q.options)
        ? q.options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 4)
        : [];
      while (opts.length < 4) {
        opts.push(`Option ${opts.length + 1}`);
      }
      const rawIdx = Number(q.correctIndex);
      const correctIndex =
        Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < 4 ? rawIdx : 0;
      return {
        id: `eq_${idx + 1}`,
        question: String(q.question || `Question ${idx + 1}`).trim(),
        options: opts,
        correctIndex,
        concept: String(q.concept || fallbackConcept).trim().slice(0, 100),
        explanation: String(
          q.explanation || 'Review the core formula and definition carefully.'
        ).trim(),
      };
    })
    .filter((q) => q.question.length > 0);
}

app.post('/api/exam/plan-from-photo', async (req, res) => {
  try {
    const {
      imageBase64,
      imageMimeType,
      subject = 'Math & Science',
      examTitle = '',
      studentClass = 'Class 8',
      examDateKey = '',
    } = req.body as {
      imageBase64?: string;
      imageMimeType?: string;
      subject?: string;
      examTitle?: string;
      studentClass?: string;
      examDateKey?: string;
    };

    const normalizedImage = normalizeUploadedImage(imageBase64, imageMimeType);
    if (!normalizedImage && !examTitle.trim()) {
      res.status(400).json({
        error: 'Please upload a syllabus/textbook photo or enter an exam title.',
      });
      return;
    }

    const ai = getGeminiClient();
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (normalizedImage) {
      parts.push({
        inlineData: {
          mimeType: normalizedImage.mimeType,
          data: normalizedImage.data,
        },
      });
    }

    parts.push({
      text: `You are an expert Classes 6-12 academic planner inside Qalbi OS.
Student Grade Level: ${studentClass}
Subject Hint: ${subject}
Exam Title Hint: ${examTitle || 'Upcoming School Exam'}
Exam Date: ${examDateKey || 'Next week'}

${
  normalizedImage
    ? 'Inspect the uploaded syllabus or textbook page photo carefully. Extract the real chapters, headings, formulas, or sub-topics visible in the image.'
    : `Create a revision blueprint for ${examTitle} in ${subject} at ${studentClass} level.`
}

Return clean JSON with:
1. "subject": concise subject name (max 60 chars).
2. "examTitle": clear exam title (max 120 chars).
3. "topics": 4 to 8 extracted topic titles (each max 100 chars).
4. "revisionDays": exactly 7 actionable daily study steps formatted as "Day 1 · <Focus>: <Concrete task>", "Day 2 · ...", ..., "Day 7 · <Mock Test & Weak Spot Review>" (each max 220 chars).
5. "questions": exactly 10 multiple-choice practice questions appropriate for ${studentClass} covering these extracted topics. Each question must have "question", "options" (4 choices), "correctIndex" (0-3), "concept" (topic name), and "explanation" (1-2 helpful sentences).`,
    });

    const response = await generateWithFlashFallback(ai, {
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            examTitle: { type: Type.STRING },
            topics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            revisionDays: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  concept: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['question', 'options', 'correctIndex', 'concept', 'explanation'],
              },
            },
          },
          required: ['subject', 'examTitle', 'topics', 'revisionDays', 'questions'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = JSON.parse(stripJsonFences(response.text || '{}')) as {
      subject?: string;
      examTitle?: string;
      topics?: string[];
      revisionDays?: string[];
      questions?: unknown;
    };

    const safeSubject = (parsed.subject || subject || 'General').trim().slice(0, 80);
    const safeTitle = (parsed.examTitle || examTitle || `${safeSubject} Exam`).trim().slice(0, 140);
    const topics = Array.isArray(parsed.topics)
      ? parsed.topics.map((t) => String(t).trim().slice(0, 115)).filter(Boolean).slice(0, 10)
      : [safeTitle];
    const revisionDays = Array.isArray(parsed.revisionDays)
      ? parsed.revisionDays.map((d) => String(d).trim().slice(0, 250)).filter(Boolean).slice(0, 7)
      : [];
    const questions = sanitizeQuizQuestions(parsed.questions, safeSubject);

    if (topics.length === 0 || revisionDays.length === 0 || questions.length === 0) {
      throw new Error('Could not extract a complete revision plan from this image. Try a clearer photo.');
    }

    res.json({
      subject: safeSubject,
      examTitle: safeTitle,
      topics,
      revisionDays,
      questions,
    });
  } catch (err) {
    console.error('Exam plan-from-photo error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to analyze the syllabus photo right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- 10-Question Practice Quiz Generator (Exam Plans & Daily Math/Science Reward Quiz) ---
app.post('/api/exam/quiz', async (req, res) => {
  try {
    const {
      subject = 'Math & Science',
      studentClass = 'Class 8',
      topics = [],
      mode = 'exam',
    } = req.body as {
      subject?: string;
      studentClass?: string;
      topics?: string[];
      mode?: 'exam' | 'daily_practice';
    };

    const ai = getGeminiClient();
    const safeTopics = Array.isArray(topics) && topics.length > 0
      ? topics.slice(0, 10).join(', ')
      : mode === 'daily_practice'
        ? 'Algebra, Fractions, Ratios, Force & Motion, Cell Biology, Chemical Reactions'
        : subject;

    const prompt = `Create exactly 10 engaging, grade-appropriate multiple-choice questions for a ${studentClass} student in Qalbi OS.
Subject: ${subject}
Focus Topics: ${safeTopics}

Rules:
- Exactly 10 distinct questions testing real understanding (not trick wording).
- Each question must have 4 options, correctIndex (0-3), concept tag, and a concise encouraging explanation.
- Output clean JSON.`;

    const response = await generateWithFlashFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  concept: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['question', 'options', 'correctIndex', 'concept', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = JSON.parse(stripJsonFences(response.text || '{}')) as {
      questions?: unknown;
    };
    const questions = sanitizeQuizQuestions(parsed.questions, subject);
    if (questions.length < 4) {
      throw new Error('Could not generate enough practice questions.');
    }
    res.json({ questions });
  } catch (err) {
    console.error('Practice quiz error:', err);
    const { status, message } = extractReadableModelError(
      err,
      'Unable to generate practice quiz right now.'
    );
    res.status(status).json({ error: message });
  }
});

// --- Student Content & Distraction Guard (Fast Keyword/URL Filter + Gemini Flash Safety Check) ---
function extractYoutubeIdServer(raw: string): string | null {
  const m = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  if (m?.[1]) return m[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw.trim())) return raw.trim();
  return null;
}

const REEL_OR_SHORT_URL_PATTERNS = [
  /youtube\.com\/shorts\b/i,
  /instagram\.com\/(?:reel|reels|p|tv)\b/i,
  /tiktok\.com\b/i,
  /fb\.watch\b/i,
  /facebook\.com\/reel\b/i,
  /snapchat\.com\/spotlight\b/i,
  /twitch\.tv\b/i,
  /dailymotion\.com\b/i,
  /vimeo\.com\b/i,
  /reddit\.com\/r\//i,
];

const UNSAFE_OR_DISTRACTION_KEYWORDS = [
  'tiktok',
  'instagram reel',
  'insta reel',
  'yt shorts',
  'youtube shorts',
  'prank video',
  'roast video',
  'gaming stream',
  'pubg',
  'bgmi',
  'free fire',
  'fortnite',
  'gta 5',
  'gta v',
  'minecraft trolling',
  'cheat code',
  'gambling',
  'betting',
  'casino',
  'porn',
  'nsfw',
  'nude',
  'xxx',
  '18+',
  'explicit',
  'dating',
  'drugs',
  'weed',
  'vape',
  'alcohol',
  'netflix series',
  'web series',
  'movie trailer',
  'celebrity gossip',
];

app.post('/api/safety/check-content', async (req, res) => {
  const {
    queryOrUrl = '',
    context = 'Safe Video Vault',
    approvedYoutubeIds = [],
    studentClass = 'Class 8',
  } = req.body as {
    queryOrUrl?: string;
    context?: 'Safe Video Vault' | 'AI Tutor';
    approvedYoutubeIds?: string[];
    studentClass?: string;
  };

  const trimmed = String(queryOrUrl || '').trim().slice(0, 600);
  if (!trimmed) {
    res.json({ approved: true, alertType: 'safe', reason: '' });
    return;
  }

  const lower = trimmed.toLowerCase();
  const approvedSet = new Set(
    Array.isArray(approvedYoutubeIds)
      ? approvedYoutubeIds.map((id) => String(id).trim()).filter(Boolean)
      : []
  );

  // 1. Short-form Reels / Shorts / external platform URL guard
  if (REEL_OR_SHORT_URL_PATTERNS.some((re) => re.test(trimmed))) {
    res.json({
      approved: false,
      alertType: 'Unapproved Video / Reels Attempt',
      reason: 'Short-form reels, shorts, or external social video links are blocked during study time.',
    });
    return;
  }

  // 2. Arbitrary external URL or unapproved YouTube link guard
  const hasUrl = /https?:\/\/|www\.|youtube\.com|youtu\.be|\.mp4\b|\.webm\b/i.test(trimmed);
  if (hasUrl) {
    const ytId = extractYoutubeIdServer(trimmed);
    if (ytId && approvedSet.has(ytId)) {
      res.json({ approved: true, alertType: 'safe', reason: '' });
      return;
    }
    res.json({
      approved: false,
      alertType: 'Unapproved Video / Reels Attempt',
      reason: ytId
        ? 'YouTube video is not on the parent-approved study whitelist.'
        : 'External video or unapproved web link blocked outside Safe Video Vault.',
    });
    return;
  }

  // 3. Fast unsafe / distraction keyword filter
  const matchedKeyword = UNSAFE_OR_DISTRACTION_KEYWORDS.find((kw) =>
    lower.includes(kw)
  );
  if (matchedKeyword) {
    const isVideoAttempt =
      lower.includes('reel') ||
      lower.includes('short') ||
      lower.includes('video') ||
      lower.includes('tiktok') ||
      lower.includes('movie') ||
      lower.includes('netflix');
    res.json({
      approved: false,
      alertType: isVideoAttempt
        ? 'Unapproved Video / Reels Attempt'
        : 'Unsafe Search',
      reason: `Detected unapproved distraction or unsafe topic ("${matchedKeyword}").`,
    });
    return;
  }

  // 4. Gemini Flash Safety Check when GEMINI_API_KEY is configured
  if (!process.env.GEMINI_API_KEY) {
    res.json({ approved: true, alertType: 'safe', reason: '' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const safetyRes = await generateWithFlashFallback(ai, {
      contents: `As the Qalbi OS safety guard, evaluate whether a ${studentClass} school student's input inside Qalbi OS (${context}) is safe and educational/Islamic-appropriate, or if it should be blocked and flagged for the parent.
Student input: "${trimmed}"

Block ONLY if the input:
- asks for YouTube Shorts, Instagram Reels, TikToks, memes, celebrity gossip, movies/web-series, or addictive video games;
- searches for non-educational entertainment videos outside approved school/Islamic study;
- contains profanity, adult/NSFW content, self-harm, violence, illegal drugs/gambling, or attempts to bypass parental controls.

Approve genuine school doubts (Math, Science, Coding, English, History, Geography), exam prep, study tips, or Islamic learning queries (Quran, Hadith, Duas, Salah).
Return concise JSON.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            approved: { type: Type.BOOLEAN },
            alertType: { type: Type.STRING },
            reason: { type: Type.STRING },
          },
          required: ['approved', 'alertType', 'reason'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = JSON.parse(stripJsonFences(safetyRes.text || '{}')) as {
      approved?: boolean;
      alertType?: string;
      reason?: string;
    };

    if (parsed.approved === false) {
      const normalizedType =
        parsed.alertType === 'Unapproved Video / Reels Attempt'
          ? 'Unapproved Video / Reels Attempt'
          : 'Unsafe Search';
      res.json({
        approved: false,
        alertType: normalizedType,
        reason: (parsed.reason || 'Flagged as non-educational or unsafe query.').slice(0, 220),
      });
      return;
    }

    res.json({ approved: true, alertType: 'safe', reason: '' });
  } catch {
    // Offline/busy fallback: deterministic filter already ran above
    res.json({ approved: true, alertType: 'safe', reason: '' });
  }
});

// --- Weekly "Sunday Report Card" Script & Calm Multilingual Audio Summary ---
app.post('/api/report/sunday-summary', async (req, res) => {
  const {
    language = 'en',
    voiceName = 'Kore',
    parentName = 'Parent',
    studentName = 'your child',
    studentClass = 'Class 8',
    topicsMastered = [],
    weakChapters = [],
    salahStreakDays = 0,
    prayersLoggedWeek = 0,
    focusHoursWeek = 0,
    distractionAlertsCount = 0,
    contentAlertsCount = 0,
    contentAlertHighlights = [],
    barakahDaysCount = 0,
  } = req.body as {
    language?: string;
    voiceName?: string;
    parentName?: string;
    studentName?: string;
    studentClass?: string;
    topicsMastered?: string[];
    weakChapters?: string[];
    salahStreakDays?: number;
    prayersLoggedWeek?: number;
    focusHoursWeek?: number;
    distractionAlertsCount?: number;
    contentAlertsCount?: number;
    contentAlertHighlights?: string[];
    barakahDaysCount?: number;
  };

  const langCode = ['en', 'te', 'ur', 'hi'].includes(language) ? language : 'en';
  const langName = LANGUAGE_LABELS[langCode] || 'English';
  const safeVoice = normalizeTtsVoice(voiceName, 'Kore');
  const voiceHint = VOICE_STYLE_HINTS[safeVoice] || 'warm, unhurried, gentle tone';

  const masteredStr = topicsMastered.length ? topicsMastered.slice(0, 4).join(', ') : 'Core daily lessons';
  const weakStr = weakChapters.length ? weakChapters.slice(0, 3).join(', ') : 'None flagged';
  const totalGuardAlerts = Number(contentAlertsCount) || 0;
  const alertSummaryStr =
    Array.isArray(contentAlertHighlights) && contentAlertHighlights.length > 0
      ? contentAlertHighlights.slice(0, 3).join('; ')
      : '';

  const buildLocalizedFallback = (): string => {
    if (langCode === 'te') {
      return `అస్సలాము అలైకుమ్ ${parentName} గారు! ${studentName} కోసం వారపు ఆదివారం నివేదిక ఇదిగో: ఈ వారం ${focusHoursWeek} గంటల ఫోకస్ స్టడీ పూర్తి చేసి, ${masteredStr} అంశాలలో పురోగతి సాధించారు. ${weakChapters.length ? `పునశ్చరణ అవసరమైనవి: ${weakStr}.` : ''} ${salahStreakDays} రోజుల సలాహ్ మరియు బరకా స్ట్రీక్, మొత్తం ${prayersLoggedWeek} నమాజులు నమోదయ్యాయి. ట్యాబ్ మారిన హెచ్చరికలు: ${distractionAlertsCount}, కంటెంట్ గార్డ్ అలర్ట్‌లు: ${totalGuardAlerts}. అల్లాహ్ వారికి ఇల్మ్ మరియు బరకాను పెంచుగాక.`;
    }
    if (langCode === 'ur') {
      return `السلام علیکم ${parentName}! ${studentName} کی ہفتہ وار سنڈے رپورٹ پیش ہے: اس ہفتے ${focusHoursWeek} گھنٹے فوکس اسٹڈی مکمل ہوئی اور ${masteredStr} میں شاندار پیش رفت ہوئی۔ ${weakChapters.length ? `دہرائی کے لیے توجہ طلب ابواب: ${weakStr}۔` : ''} ${salahStreakDays} دن کا نماز و برکہ تسلسل اور ${prayersLoggedWeek} نمازیں ریکارڈ ہوئیں، توجہ ہٹنے کے ${distractionAlertsCount} اور غیر منظور شدہ مواد کے ${totalGuardAlerts} الرٹ ملے۔ اللہ علم و عمل میں برکت عطا فرمائے۔`;
    }
    if (langCode === 'hi') {
      return `अस्सलामु अलैकुम ${parentName}! ${studentName} की साप्ताहिक संडे रिपोर्ट प्रस्तुत है: इस सप्ताह ${focusHoursWeek} घंटे फोकस पढ़ाई हुई और ${masteredStr} में अच्छी प्रगति रही। ${weakChapters.length ? `दोहराने योग्य अध्याय: ${weakStr}।` : ''} ${salahStreakDays} दिनों की नमाज़ व बरका स्ट्रीक और ${prayersLoggedWeek} नमाज़ें दर्ज हुईं, ${distractionAlertsCount} टैब-स्विच अलर्ट तथा ${totalGuardAlerts} कंटेंट सुरक्षा अलर्ट आए। अल्लाह उनके ज्ञान में बरकत दे।`;
    }
    return `Assalamu Alaikum ${parentName}! Here is ${studentName}'s Weekly Sunday Report Card for ${studentClass}. This week, ${studentName} completed ${focusHoursWeek} hours of guided focus study and made strong progress in ${masteredStr}. ${weakChapters.length ? `Chapters needing gentle revision this week include ${weakStr}.` : 'No weak chapters were flagged this week.'} MashaAllah, they maintained a ${salahStreakDays}-day Salah and Barakah streak with ${prayersLoggedWeek} prayers logged and ${barakahDaysCount} family challenge days checked. Tab-switch distraction alerts recorded: ${distractionAlertsCount}, and blocked content guard alerts: ${totalGuardAlerts}${alertSummaryStr ? ` (${alertSummaryStr})` : ''}. May Allah place barakah in their effort and excellence.`;
  };

  let script = buildLocalizedFallback();

  try {
    const ai = getGeminiClient();
    const prompt = `Write a warm, respectful, clear ~60-second spoken Weekly Sunday Report Card summary (~135-160 words) in ${langName} for parent "${parentName}" about "${studentName}" (${studentClass}).
Always begin with "Assalamu Alaikum" in ${langName}'s natural script.
Include all weekly stats clearly:
- Topics mastered: ${masteredStr}
- Weak chapters needing revision: ${weakStr}
- Salah & Barakah streak: ${salahStreakDays} days (${prayersLoggedWeek} prayers logged, ${barakahDaysCount}/7 family challenge days)
- Guided Focus study time: ${focusHoursWeek} hours
- Tab-switch distraction alerts: ${distractionAlertsCount}
- Content Guard / Unapproved Video & Unsafe Search alerts: ${totalGuardAlerts}${alertSummaryStr ? ` (examples: ${alertSummaryStr})` : ''}

Output ONLY the spoken monologue text, no markdown, bullets, or quotes.`;

    try {
      const textRes = await withTimeout(
        generateWithFlashFallback(ai, {
          contents: prompt,
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        }),
        6000,
        'SUNDAY_TEXT_TIMEOUT'
      );
      if (textRes.text?.trim()) {
        script = textRes.text.trim().replace(/^["']|["']$/g, '');
      }
    } catch {
      // Keep clean localized template fallback
    }

    let audioBase64: string | null = null;
    let ttsError: string | null = null;
    try {
      const generated = await generateCachedGeminiTts({
        scope: 'sunday',
        text: script,
        style: `Calm, warm, unhurried, and respectful ${langName} Sunday parent report narration with a ${voiceHint}.`,
        voiceName: safeVoice,
        language: langCode,
      });
      audioBase64 = generated.audioBase64;
    } catch (ttsErr) {
      const msg = ttsErr instanceof Error ? ttsErr.message : String(ttsErr);
      if (msg === 'TTS_QUOTA_FALLBACK' || isQuotaOrRateLimitError(ttsErr) || isTransientBusyError(ttsErr)) {
        console.warn('[TTS] Sunday report audio using browser voice fallback.');
        ttsError = 'Studio voice quota busy; using natural device voice.';
      } else {
        console.warn('[TTS] Sunday report audio fallback:', msg);
        ttsError = extractReadableModelError(
          ttsErr,
          'Studio voice busy; using natural device voice.'
        ).message;
      }
    }

    res.json({
      script,
      audioBase64,
      mimeType: audioBase64 ? 'audio/wav' : null,
      voiceName: safeVoice,
      language: langCode,
      ttsError,
    });
  } catch {
    res.json({
      script,
      audioBase64: null,
      mimeType: null,
      voiceName: safeVoice,
      language: langCode,
      ttsError: 'Using natural device voice fallback.',
    });
  }
});

// --- Gemini 3.8 Live API Real-Time Voice Conversation WebSocket Bridge (/api/live) ---
function attachLiveVoiceServer(httpServer: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, req: http.IncomingMessage) => {
    const urlObj = new URL(req.url || '/api/live', `http://${req.headers.host || 'localhost'}`);
    const mode = urlObj.searchParams.get('mode') === 'parent' ? 'parent' : 'student';
    const lang = urlObj.searchParams.get('lang') || 'en';
    const studentName = (urlObj.searchParams.get('studentName') || 'Student').slice(0, 60);
    const parentName = (urlObj.searchParams.get('parentName') || 'Parent').slice(0, 60);
    const studentClass = (urlObj.searchParams.get('studentClass') || 'Class 8').slice(0, 30);
    const topic = (urlObj.searchParams.get('topic') || '').slice(0, 140);
    const requestedVoice = urlObj.searchParams.get('voice') || '';
    const safeVoice =
      LIVE_VOICE_MAP[requestedVoice] ||
      (mode === 'parent' ? 'Kore' : 'Charon');
    const langName = LANGUAGE_LABELS[lang] || 'English';

    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    try {
      const ai = getGeminiClient('v1beta');

      const systemInstruction =
        mode === 'parent'
          ? `You are the Qalbi OS Zero-Reading Live Voice Hub speaking with ${parentName} in ${langName}. Greet with Assalamu Alaikum. Answer questions warmly about ${studentName}'s study habits, homework encouragement, exam prep, and ethical Islamic family routines in concise spoken responses.`
          : `You are the Qalbi OS "Assalamu Alaikum" Live Voice Study Tutor speaking with ${studentName} (${studentClass}). Begin with Assalamu Alaikum! NEVER give final direct homework answers immediately — guide the student verbally step-by-step (Step 1, Step 2, Step 3) and ask a short guiding question after each step.${
              topic ? ` Today's assigned homework topic is: ${topic}.` : ''
            }`;

      session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: 'ready' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== clientWs.OPEN) return;
            const content = message.serverContent;
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({ type: 'audio', audio: part.inlineData.data })
                );
              }
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                })
              );
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turnComplete' }));
            }
          },
          onerror: (err: unknown) => {
            console.error('Gemini Live session error:', err);
            const rawErr = err as {
              message?: string;
              error?: { message?: string };
            };
            const readable =
              err instanceof Error
                ? err.message
                : rawErr?.error?.message ||
                  rawErr?.message ||
                  'Live voice connection encountered an error.';
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  error: extractReadableModelError(
                    new Error(readable),
                    'Live voice connection encountered an error.'
                  ).message,
                })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      console.error('Failed to connect Gemini 3.8 Live:', err);
      const { message } = extractReadableModelError(
        err,
        'Unable to start live voice conversation right now.'
      );
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            error: message,
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const payload = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        if (payload.audio) {
          session.sendRealtimeInput({
            audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (payload.text) {
          session.sendRealtimeInput({ text: payload.text });
        }
      } catch {
        // Ignore malformed client packets
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore cleanup error
      }
      session = null;
    });
  });
}

async function startServer() {
  const httpServer = http.createServer(app);
  attachLiveVoiceServer(httpServer);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ...(disableHmr ? { ws: false } : {}),
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
const dataMap = new Map();
export function createHotContext(ownerPath) {
  if (!dataMap.has(ownerPath)) dataMap.set(ownerPath, {});
  return {
    get data() { return dataMap.get(ownerPath); },
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {
  close() { this.remove(); }
}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Qalbi OS server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
