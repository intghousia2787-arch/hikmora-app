export function generatePairingCode(): string {
  const digits = '0123456789';
  let suffix = '';
  const values = new Uint32Array(3);
  crypto.getRandomValues(values);
  for (let i = 0; i < 3; i++) {
    suffix += digits[values[i] % digits.length];
  }
  return `HIK-${suffix}`;
}

export async function hashPin(pin: string, familyCode: string): Promise<string> {
  const normalized = `${familyCode.trim().toUpperCase()}::${pin.trim()}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPin(
  pin: string,
  familyCode: string,
  expectedHash: string
): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  const computed = await hashPin(pin, familyCode);
  return computed === expectedHash;
}
