import crypto from 'node:crypto';

// Excludes 0, O, 1, I to avoid visual confusion
export const MATCH_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const MATCH_CODE_LENGTH = 6;

export function generateMatchCode(randomIntFn = crypto.randomInt) {
  let code = '';
  for (let i = 0; i < MATCH_CODE_LENGTH; i += 1) {
    const idx = randomIntFn(0, MATCH_CODE_ALPHABET.length);
    code += MATCH_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeMatchCode(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function isValidMatchCode(code) {
  const clean = normalizeMatchCode(code);
  if (clean.length !== MATCH_CODE_LENGTH) return false;
  for (const ch of clean) {
    if (!MATCH_CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}
