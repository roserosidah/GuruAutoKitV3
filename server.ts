import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { gradeOnlineQuiz } from './src/utils/quizScoring.ts';
import { MAX_QUIZ_ATTEMPTS, normalizeStudentIdentity } from './src/utils/quizId.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

app.use('/api/quiz', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY belum dikonfigurasi pada environment server.'),
      { status: 500, code: 'API_KEY_MISSING' },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ParsedApiError {
  status: number;
  message: string;
  retryDelaySec?: number;
  quotaExceeded: boolean;
}

function parseGeminiError(err: unknown): ParsedApiError {
  const raw = err instanceof Error ? err.message : String(err);
  let status = 500;
  let message = raw;
  let retryDelaySec: number | undefined;
  let quotaExceeded = false;

  const statusObj = err as { status?: number; code?: number };
  if (typeof statusObj?.status === 'number') status = statusObj.status;
  if (typeof statusObj?.code === 'number') status = statusObj.code;

  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota')) {
    status = 429;
    quotaExceeded = true;
  } else if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    status = 403;
  } else if (raw.includes('400') || raw.includes('API_KEY_INVALID')) {
    status = 400;
  } else if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    status = 404;
  }

  const retryMatch = raw.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  if (retryMatch) {
    retryDelaySec = Number.parseInt(retryMatch[1], 10);
  }

  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      const parsed = JSON.parse(raw.slice(jsonStart));
      if (parsed?.error?.message) {
        message = parsed.error.message;
      }
      if (typeof parsed?.error?.code === 'number') {
        status = parsed.error.code;
      }
    }
  } catch {
    // Keep original message
  }

  return { status, message, retryDelaySec, quotaExceeded };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeJsonParse(rawText: string): unknown {
  const trimmed = rawText.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Respons JSON dari model tidak lengkap atau terpotong.');
  }
}

async function generateWithQuotaFallback(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  preferredThinking?: 'low' | 'medium';
}): Promise<{ data: unknown; modelUsed: string }> {
  const ai = getAiClient();
  const candidates: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
    {
      model: 'gemini-4-hydrogen',
      thinkingLevel:
        params.preferredThinking === 'medium'
          ? ThinkingLevel.MEDIUM
          : ThinkingLevel.LOW,
    },
    {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: ThinkingLevel.MINIMAL,
    },
  ];

  let lastError: ParsedApiError | null = null;

  for (const candidate of candidates) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema as never,
            ...(candidate.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: candidate.thinkingLevel } }
              : {}),
          },
        });

        const text = response.text;
        if (!text) {
          throw new Error('Model mengembalikan respons kosong.');
        }

        const parsed = safeJsonParse(text);
        return { data: parsed, modelUsed: candidate.model };
      } catch (err) {
        const parsedErr = parseGeminiError(err);
        lastError = parsedErr;

        // If daily quota exhausted (long retryDelay > 30s), immediately move to next fallback model
        if (parsedErr.quotaExceeded) {
          if (
            parsedErr.retryDelaySec !== undefined &&
            parsedErr.retryDelaySec <= 12 &&
            attempt < maxAttempts
          ) {
            await sleep((parsedErr.retryDelaySec + 1) * 1000);
            continue;
          }
          break; // Try next model in fallback chain
        }

        // Transient 5xx or malformed JSON: retry once with brief backoff
        if (attempt < maxAttempts) {
          await sleep(1500 * attempt);
          continue;
        }
      }
    }
  }

  const finalErr = lastError ?? {
    status: 500,
    message: 'Gagal memproses permintaan Gemini API.',
    quotaExceeded: false,
  };

  if (finalErr.quotaExceeded) {
    const waitHint =
      finalErr.retryDelaySec && finalErr.retryDelaySec > 60
        ? `Perkiraan reset kuota: sekitar ${Math.ceil(finalErr.retryDelaySec / 60)} menit lagi.`
        : 'Silakan coba lagi beberapa saat.';
    const error = Object.assign(
      new Error(
        `Kuota permintaan API Gemini (Free Tier) saat ini habis pada model yang dicoba. ${waitHint} Untuk kuota lebih tinggi tanpa batas harian 20 permintaan, Anda dapat memilih API key berbayar pada panel Settings > Secrets di AI Studio.`,
      ),
      {
        status: 429,
        code: 'RESOURCE_EXHAUSTED',
        retryDelaySec: finalErr.retryDelaySec,
      },
    );
    throw error;
  }

  if (finalErr.status === 403 || finalErr.status === 400) {
    throw Object.assign(
      new Error(
        'API key Gemini tidak valid atau belum memiliki izin. Periksa pengaturan API key di panel Settings > Secrets.',
      ),
      { status: finalErr.status, code: 'API_KEY_INVALID' },
    );
  }

  throw Object.assign(new Error(finalErr.message), { status: finalErr.status });
}

// Schemas built with @google/genai Type enum
const protaRppSchema = {
  type: Type.OBJECT,
  properties: {
    fase: { type: Type.STRING },
    regulasiRujukan: { type: Type.STRING },
    capaianPembelajaranUmum: { type: Type.STRING },
    materiList: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          semester: { type: Type.INTEGER },
          materiPokok: { type: Type.STRING },
          submateri: { type: Type.STRING },
          cp: { type: Type.STRING },
          tujuanPembelajaran: { type: Type.STRING },
          bulanKeterangan: { type: Type.STRING },
          bulanAwal: { type: Type.STRING },
          dimensiProfilLulusan: { type: Type.STRING },
          pancacinta: { type: Type.STRING },
          aspekTeologis: { type: Type.STRING },
          aspekEkologis: { type: Type.STRING },
          aksiSpiritual: { type: Type.STRING },
          insersiKoperasi: { type: Type.STRING },
          teksArab: {
            type: Type.OBJECT,
            properties: {
              arab: { type: Type.STRING },
              latin: { type: Type.STRING },
              arti: { type: Type.STRING },
            },
          },
          modelPembelajaran: { type: Type.STRING },
          prinsipBerkesadaran: { type: Type.STRING },
          prinsipBermakna: { type: Type.STRING },
          prinsipMenggembirakan: { type: Type.STRING },
          pengalamanMemahami: { type: Type.STRING },
          pengalamanMengaplikasikan: { type: Type.STRING },
          pengalamanMerefleksi: { type: Type.STRING },
          praktikPedagogik: { type: Type.STRING },
          lingkunganBelajarKemitraan: { type: Type.STRING },
          pemanfaatanDigital: { type: Type.STRING },
          asesmenLintasDisiplin: { type: Type.STRING },
          videoJudul: { type: Type.STRING },
          videoUrl: { type: Type.STRING },
          kegiatanPendahuluan: { type: Type.ARRAY, items: { type: Type.STRING } },
          kegiatanIntiSyntax: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tahap: { type: Type.STRING },
                aktivitasGuru: { type: Type.STRING },
                aktivitasMurid: { type: Type.STRING },
                lembarKerjaProyek: { type: Type.STRING },
              },
              required: ['tahap', 'aktivitasGuru', 'aktivitasMurid'],
            },
          },
          kegiatanPenutup: { type: Type.ARRAY, items: { type: Type.STRING } },
          asesmenAwal: { type: Type.STRING },
          asesmenProsesDeskripsi: { type: Type.STRING },
          asesmenAkhirBentuk: { type: Type.STRING },
          asesmenAkhirInstruksi: { type: Type.STRING },
          lembarRefleksiMurid: { type: Type.ARRAY, items: { type: Type.STRING } },
          lkpdJudul: { type: Type.STRING },
          lkpdPetunjuk: { type: Type.STRING },
          lkpdAktivitas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nomor: { type: Type.INTEGER },
                pertanyaan: { type: Type.STRING },
                petunjukJawaban: { type: Type.STRING },
              },
              required: ['nomor', 'pertanyaan', 'petunjukJawaban'],
            },
          },
        },
        required: [
          'semester',
          'materiPokok',
          'submateri',
          'cp',
          'tujuanPembelajaran',
          'bulanKeterangan',
          'bulanAwal',
          'dimensiProfilLulusan',
          'modelPembelajaran',
          'videoJudul',
          'videoUrl',
          'kegiatanPendahuluan',
          'kegiatanIntiSyntax',
          'kegiatanPenutup',
          'asesmenAwal',
          'asesmenProsesDeskripsi',
          'asesmenAkhirBentuk',
          'asesmenAkhirInstruksi',
          'lembarRefleksiMurid',
          'lkpdJudul',
          'lkpdPetunjuk',
          'lkpdAktivitas',
        ],
      },
    },
  },
  required: ['fase', 'regulasiRujukan', 'capaianPembelajaranUmum', 'materiList'],
};

const uhSchema = {
  type: Type.OBJECT,
  properties: {
    packages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          urutan: { type: Type.INTEGER },
          judul: { type: Type.STRING },
          semester: { type: Type.INTEGER },
          materiPokok: { type: Type.STRING },
          kisiKisi: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nomorSoal: { type: Type.INTEGER },
                bentukSoal: { type: Type.STRING },
                materi: { type: Type.STRING },
                indikatorCpTp: { type: Type.STRING },
                levelKognitif: { type: Type.STRING },
              },
              required: ['nomorSoal', 'bentukSoal', 'materi', 'indikatorCpTp', 'levelKognitif'],
            },
          },
          soal: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                nomor: { type: Type.INTEGER },
                pertanyaan: { type: Type.STRING },
                teksArab: { type: Type.STRING },
                opsi: { type: Type.ARRAY, items: { type: Type.STRING } },
                kunciJawaban: { type: Type.STRING },
                pembahasanSingkat: { type: Type.STRING },
              },
              required: ['nomor', 'pertanyaan', 'opsi', 'kunciJawaban'],
            },
          },
        },
        required: ['urutan', 'judul', 'semester', 'materiPokok', 'kisiKisi', 'soal'],
      },
    },
  },
  required: ['packages'],
};

const examPackageSchema = {
  type: Type.OBJECT,
  properties: {
    judul: { type: Type.STRING },
    cakupanBulan: { type: Type.STRING },
    cakupanMateri: { type: Type.ARRAY, items: { type: Type.STRING } },
    kisiKisi: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          nomorSoal: { type: Type.INTEGER },
          bentukSoal: { type: Type.STRING },
          materi: { type: Type.STRING },
          indikatorCpTp: { type: Type.STRING },
          levelKognitif: { type: Type.STRING },
        },
        required: ['nomorSoal', 'bentukSoal', 'materi', 'indikatorCpTp', 'levelKognitif'],
      },
    },
    soal: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          nomor: { type: Type.INTEGER },
          bentuk: { type: Type.STRING },
          pertanyaan: { type: Type.STRING },
          teksArab: { type: Type.STRING },
          opsi: { type: Type.ARRAY, items: { type: Type.STRING } },
          kunciJawaban: { type: Type.STRING },
          pedomanPenskoran: { type: Type.STRING },
          skorMaks: { type: Type.INTEGER },
        },
        required: ['nomor', 'bentuk', 'pertanyaan', 'kunciJawaban'],
      },
    },
    pedomanPenskoranUmum: { type: Type.STRING },
  },
  required: ['judul', 'cakupanBulan', 'cakupanMateri', 'kisiKisi', 'soal'],
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get('/api/btu-catalog', async (req, res) => {
  const folderId =
    typeof req.query.folderId === 'string' && /^[a-zA-Z0-9_-]+$/.test(req.query.folderId)
      ? req.query.folderId
      : '1im355GYZfrBz9S8JuU_FHComBGGddG22';

  try {
    const driveRes = await fetch(
      `https://drive.google.com/embeddedfolderview?id=${folderId}#list`,
    );
    if (!driveRes.ok) {
      return res.status(502).json({ error: 'Gagal mengakses katalog Google Drive BTU.' });
    }
    const html = await driveRes.text();
    const entries = html.split('id="entry-').slice(1).map((chunk) => {
      const id = chunk.split('"')[0];
      const titleMatch = chunk.match(/class="flip-entry-title">([^<]+)</);
      const isFolder = chunk.includes('/drive/folders/');
      return {
        id,
        title: titleMatch ? titleMatch[1] : id,
        type: isFolder ? 'folder' : 'file',
        url: isFolder
          ? `https://drive.google.com/drive/folders/${id}`
          : `https://drive.google.com/file/d/${id}/view`,
      };
    });

    return res.json({ folderId, count: entries.length, entries });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menyinkronkan folder Drive.',
    });
  }
});

// Online Quiz Store (in-memory + /tmp persistence for shareable student links)
interface StoredQuizRecord {
  quizId: string;
  teacherUid?: string;
  examKey: string;
  judul: string;
  subtitle: string;
  namaSekolah: string;
  mapel: string;
  kelas: string;
  tahunAjaran: string;
  kkm: number;
  soal: Array<{
    nomor: number;
    bentuk: 'PG' | 'PGK' | 'Isian' | 'Uraian';
    pertanyaan: string;
    teksArab?: string;
    opsi?: string[];
    kunciJawaban: string;
    pembahasanSingkat?: string;
    pedomanPenskoran?: string;
    skorMaks?: number;
  }>;
  submissions: Array<{
    id: string;
    nama: string;
    absen: string;
    skorAkhir: number;
    totalPoin: number;
    maksPoin: number;
    jumlahBenar: number;
    totalSoal: number;
    butirBenar: number[];
    submittedAt: string;
  }>;
}

const QUIZ_STORE_PATH = '/tmp/guruautokit_quizzes.json';
const quizStore = new Map<string, StoredQuizRecord>();

try {
  if (fs.existsSync(QUIZ_STORE_PATH)) {
    const raw = JSON.parse(fs.readFileSync(QUIZ_STORE_PATH, 'utf8')) as StoredQuizRecord[];
    for (const q of raw) {
      if (q?.quizId) quizStore.set(q.quizId, q);
    }
  }
} catch {
  // Ignore cache load error
}

function persistQuizStore() {
  try {
    fs.writeFileSync(QUIZ_STORE_PATH, JSON.stringify(Array.from(quizStore.values())));
  } catch {
    // Ignore write failure in read-only env
  }
}

app.post('/api/quiz/publish', (req, res) => {
  const body = req.body ?? {};
  if (!body.judul || !Array.isArray(body.soal) || body.soal.length === 0) {
    return res.status(400).json({ error: 'Data soal belum tersedia untuk dipublikasikan.' });
  }
  const quizId =
    typeof body.quizId === 'string' && /^[a-zA-Z0-9_-]{4,48}$/.test(body.quizId)
      ? body.quizId
      : `qz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const existing = quizStore.get(quizId);
  const teacherUid =
    typeof body.teacherUid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(body.teacherUid)
      ? body.teacherUid
      : existing?.teacherUid;
  const record: StoredQuizRecord = {
    quizId,
    ...(teacherUid ? { teacherUid } : {}),
    examKey: String(body.examKey || 'uh1'),
    judul: String(body.judul),
    subtitle: String(body.subtitle || ''),
    namaSekolah: String(body.namaSekolah || ''),
    mapel: String(body.mapel || ''),
    kelas: String(body.kelas || ''),
    tahunAjaran: String(body.tahunAjaran || ''),
    kkm: Number(body.kkm) || 75,
    soal: body.soal,
    submissions: existing?.submissions ?? [],
  };

  quizStore.set(quizId, record);
  persistQuizStore();

  return res.json({ quizId, count: record.soal.length });
});

app.get('/api/quiz/:id', (req, res) => {
  const quiz = quizStore.get(req.params.id);
  if (!quiz) {
    return res.status(404).json({
      error: 'Link soal online tidak ditemukan atau sudah kedaluwarsa. Minta guru membagikan ulang tautan soal.',
    });
  }

  // Strip kunciJawaban & pembahasan before sending to student
  const sanitizedSoal = quiz.soal.map((s) => ({
    nomor: s.nomor,
    bentuk: s.bentuk,
    pertanyaan: s.pertanyaan,
    teksArab: s.teksArab,
    opsi: s.opsi,
    skorMaks: s.skorMaks,
  }));

  return res.json({
    quizId: quiz.quizId,
    ...(quiz.teacherUid ? { teacherUid: quiz.teacherUid } : {}),
    examKey: quiz.examKey,
    judul: quiz.judul,
    subtitle: quiz.subtitle,
    namaSekolah: quiz.namaSekolah,
    mapel: quiz.mapel,
    kelas: quiz.kelas,
    tahunAjaran: quiz.tahunAjaran,
    kkm: quiz.kkm,
    soal: sanitizedSoal,
  });
});

app.get('/api/quiz/:id/attempts', (req, res) => {
  const quiz = quizStore.get(req.params.id);
  const nama = typeof req.query.nama === 'string' ? req.query.nama : '';
  const absen = typeof req.query.absen === 'string' ? req.query.absen : '';
  if (!quiz || !nama.trim() || !absen.trim()) {
    return res.json({ count: 0, maxAttempts: MAX_QUIZ_ATTEMPTS, remaining: MAX_QUIZ_ATTEMPTS });
  }
  const targetIdentity = normalizeStudentIdentity(nama, absen);
  const count = quiz.submissions.filter(
    (s) => normalizeStudentIdentity(s.nama, s.absen) === targetIdentity,
  ).length;
  return res.json({
    count,
    maxAttempts: MAX_QUIZ_ATTEMPTS,
    remaining: Math.max(0, MAX_QUIZ_ATTEMPTS - count),
  });
});

app.post('/api/quiz/:id/submit', (req, res) => {
  const quiz = quizStore.get(req.params.id);
  if (!quiz) {
    return res.status(404).json({ error: 'Sesi soal online tidak ditemukan.' });
  }
  const { nama, absen, answers } = req.body ?? {};
  if (typeof nama !== 'string' || !nama.trim() || typeof absen !== 'string' || !absen.trim()) {
    return res.status(400).json({ error: 'Nama siswa dan nomor absen wajib diisi.' });
  }

  const targetIdentity = normalizeStudentIdentity(nama, absen);
  const existingCount = quiz.submissions.filter(
    (s) => normalizeStudentIdentity(s.nama, s.absen) === targetIdentity,
  ).length;

  if (existingCount >= MAX_QUIZ_ATTEMPTS) {
    return res.status(403).json({
      error: `Batas maksimal pengisian soal online adalah ${MAX_QUIZ_ATTEMPTS} kali untuk setiap jenis soal. Siswa ini sudah mengerjakan ${existingCount} kali.`,
      attemptCount: existingCount,
      maxAttempts: MAX_QUIZ_ATTEMPTS,
    });
  }

  const graded = gradeOnlineQuiz(quiz.soal, answers ?? {});
  const submission = {
    id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    nama: nama.trim(),
    absen: absen.trim(),
    skorAkhir: graded.skorAkhir,
    totalPoin: graded.totalPoin,
    maksPoin: graded.maksPoin,
    jumlahBenar: graded.jumlahBenar,
    totalSoal: graded.totalSoal,
    butirBenar: graded.butirBenar,
    submittedAt: new Date().toISOString(),
  };

  quiz.submissions.push(submission);
  persistQuizStore();

  const attemptNumber = existingCount + 1;
  return res.json({
    submission,
    result: graded,
    attemptNumber,
    maxAttempts: MAX_QUIZ_ATTEMPTS,
    remainingAttempts: Math.max(0, MAX_QUIZ_ATTEMPTS - attemptNumber),
  });
});

app.get('/api/quiz/:id/submissions', (req, res) => {
  const quiz = quizStore.get(req.params.id);
  if (!quiz) {
    return res.json({ submissions: [] });
  }
  return res.json({ submissions: quiz.submissions });
});

app.post('/api/generate', async (req, res) => {
  try {
    const { moduleType, prompt, systemInstruction, preferredThinking } = req.body ?? {};

    if (!moduleType || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({
        error: 'Parameter moduleType dan prompt wajib diisi.',
      });
    }

    let responseSchema: Record<string, unknown>;
    if (moduleType === 'perangkat') {
      responseSchema = protaRppSchema;
    } else if (moduleType === 'uh') {
      responseSchema = uhSchema;
    } else if (
      moduleType === 'uts1' ||
      moduleType === 'uts2' ||
      moduleType === 'asas1' ||
      moduleType === 'asas2'
    ) {
      responseSchema = examPackageSchema;
    } else {
      return res.status(400).json({ error: `moduleType tidak dikenal: ${moduleType}` });
    }

    const result = await generateWithQuotaFallback({
      prompt,
      systemInstruction:
        typeof systemInstruction === 'string' && systemInstruction.trim()
          ? systemInstruction
          : 'Anda adalah pakar kurikulum Indonesia (BSKAP 04/H/KR/2025, Pendis 9941/2025, BKPDM 02/2026) dan penyusun perangkat pembelajaran Pembelajaran Mendalam. Jawab selalu dalam JSON valid sesuai skema.',
      responseSchema,
      preferredThinking: preferredThinking === 'medium' ? 'medium' : 'low',
    });

    return res.json({
      data: result.data,
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    const e = err as { status?: number; message?: string; code?: string; retryDelaySec?: number };
    const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
    return res.status(status).json({
      error: e.message || 'Terjadi kesalahan pada server saat memproses AI.',
      code: e.code || 'INTERNAL_ERROR',
      retryDelaySec: e.retryDelaySec,
    });
  }
});

async function startServer() {
  const PORT = Number.parseInt(process.env.PORT || '3000', 10);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GuruAutoKit server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
