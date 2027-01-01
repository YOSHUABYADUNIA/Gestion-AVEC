const STORAGE_KEY = 'gestion-avec.pin';
const DEFAULT_ITERATIONS = 120000;

interface PinRecord {
  salt: string;
  hash: string;
  iterations: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function validatePin(pin: string) {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('Le code PIN doit contenir entre 4 et 6 chiffres.');
  }
}

async function derivePin(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API est indisponible. Ouvrez l’application en HTTPS ou sur localhost.');
  }
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function readRecord(): PinRecord | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PinRecord;
  } catch {
    return null;
  }
}

export function hasPin(): boolean {
  return readRecord() !== null;
}

export async function createPin(pin: string): Promise<void> {
  validatePin(pin);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = DEFAULT_ITERATIONS;
  const hash = await derivePin(pin, salt, iterations);
  const record: PinRecord = { salt: bytesToBase64(salt), hash, iterations };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const record = readRecord();
  if (!record) return false;
  const hash = await derivePin(pin, base64ToBytes(record.salt), record.iterations);
  return hash === record.hash;
}

export async function changePin(currentPin: string, newPin: string): Promise<void> {
  if (!(await verifyPin(currentPin))) {
    throw new Error('Le code PIN actuel est incorrect.');
  }
  await createPin(newPin);
}

export function clearPin() {
  localStorage.removeItem(STORAGE_KEY);
}
