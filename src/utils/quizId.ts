import type { AssessmentQuestion, ExamAnalysisKey, TeacherRecapRow } from '../types';

export const PUBLIC_ORIGIN_STORAGE_KEY = 'guruautokit_public_origin_v1';
export const MAX_QUIZ_ATTEMPTS = 2;

export function normalizeStudentIdentity(nama: string, absen: string): string {
  const cleanNama = String(nama || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  const cleanAbsen = String(absen || '')
    .trim()
    .replace(/^0+(?=\d)/, '')
    .toLowerCase();
  return `${cleanNama}::${cleanAbsen}`;
}

/**
 * Keeps only the highest score per student per quiz/exam for the teacher recap.
 */
export function pickHighestRecapRows(rows: TeacherRecapRow[]): TeacherRecapRow[] {
  const bestByStudentQuiz = new Map<string, TeacherRecapRow>();
  const countByStudentQuiz = new Map<string, number>();

  for (const row of rows) {
    const key = `${row.quizId}::${normalizeStudentIdentity(row.nama, row.absen)}`;
    countByStudentQuiz.set(key, (countByStudentQuiz.get(key) ?? 0) + 1);
    const existing = bestByStudentQuiz.get(key);
    if (!existing) {
      bestByStudentQuiz.set(key, row);
      continue;
    }

    const isHigher =
      row.skorAkhir > existing.skorAkhir ||
      (row.skorAkhir === existing.skorAkhir && row.jumlahBenar > existing.jumlahBenar) ||
      (row.skorAkhir === existing.skorAkhir &&
        row.jumlahBenar === existing.jumlahBenar &&
        row.submittedAt > existing.submittedAt);

    if (isHigher) {
      bestByStudentQuiz.set(key, row);
    }
  }

  return Array.from(bestByStudentQuiz.entries())
    .map(([key, row]) => ({
      ...row,
      attemptCount: countByStudentQuiz.get(key) ?? 1,
    }))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export const WORKSPACE_SCOPE_STORAGE_KEY = 'guruautokit_workspace_scope_v1';

export function getOrCreateWorkspaceScopeId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = localStorage.getItem(WORKSPACE_SCOPE_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,32}$/.test(existing)) {
      return existing;
    }
    const generated = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(WORKSPACE_SCOPE_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'local';
  }
}

export function stableQuizId(
  examKey: ExamAnalysisKey,
  judul: string,
  firstPrompt: string,
  count: number,
  scope: string = getOrCreateWorkspaceScopeId(),
): string {
  const seed = `${scope}|${examKey}|${judul}|${firstPrompt}|${count}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `gk_${examKey}_${(hash >>> 0).toString(36)}`;
}

export function getSavedPublicOrigin(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(PUBLIC_ORIGIN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedPublicOrigin(origin: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = origin.trim().replace(/\/+$/, '');
    if (clean) {
      localStorage.setItem(PUBLIC_ORIGIN_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(PUBLIC_ORIGIN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Automatically converts private AI Studio developer preview URL (`https://ais-dev-...`)
 * into the Shared App URL (`https://ais-pre-...`) so students scanning the QR barcode
 * are not prompted with the developer "Allow drive access" screen.
 */
export function toPublicAppOrigin(rawOrigin?: string): string {
  const saved = getSavedPublicOrigin();
  if (saved && /^https?:\/\//i.test(saved)) {
    return saved.replace(/\/+$/, '').replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
  }

  const base =
    (rawOrigin && rawOrigin.trim()) ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://guruautokit.app');

  return base.replace(/\/+$/, '').replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padLen = (4 - (str.length % 4)) % 4;
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function xorBytes(data: Uint8Array, secret: string): Uint8Array {
  const key = new TextEncoder().encode(secret || 'gk_key');
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ key[i % key.length];
  }
  return out;
}

/**
 * Produces a compact UTF-8 scrambled token of answer keys so cross-container student
 * sessions on the Shared App URL (`ais-pre-...`) can still grade when the dev server
 * cache (`ais-dev-...`) is not shared with it. Keeps keys out of public Firestore.
 */
export function encodeAnswerKeyToken(
  quizId: string,
  soal: AssessmentQuestion[],
): string {
  if (!Array.isArray(soal) || soal.length === 0) return '';
  try {
    const tiers = [
      { pg: 12, text: 36 },
      { pg: 8, text: 22 },
      { pg: 6, text: 14 },
    ];
    for (const tier of tiers) {
      const compact = soal.map((q) => {
        const limit = q.bentuk === 'PG' || q.bentuk === 'PGK' ? tier.pg : tier.text;
        return String(q.kunciJawaban || '').slice(0, limit);
      });
      const raw = new TextEncoder().encode(JSON.stringify(compact));
      const scrambled = xorBytes(raw, quizId);
      const token = bytesToBase64Url(scrambled);
      if (token.length <= 1600) {
        return token;
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function decodeAnswerKeyToken(
  quizId: string,
  token: string,
  soal: AssessmentQuestion[],
): AssessmentQuestion[] | null {
  if (!token || !Array.isArray(soal) || soal.length === 0) return null;
  try {
    const scrambled = base64UrlToBytes(token);
    const raw = xorBytes(scrambled, quizId);
    const parsed = JSON.parse(new TextDecoder().decode(raw)) as string[];
    if (!Array.isArray(parsed)) return null;
    return soal.map((q, idx) => ({
      ...q,
      kunciJawaban: typeof parsed[idx] === 'string' ? parsed[idx] : q.kunciJawaban || '',
    }));
  } catch {
    return null;
  }
}

export function buildQuizUrl(quizId: string, answerToken?: string): string {
  const origin = toPublicAppOrigin();
  const base = `${origin}/?quiz=${encodeURIComponent(quizId)}`;
  return answerToken ? `${base}&ak=${encodeURIComponent(answerToken)}` : base;
}
