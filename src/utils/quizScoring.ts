import type { AssessmentQuestion } from '../types';

export type StudentAnswerValue = string | string[];

export interface GradedQuestionDetail {
  nomor: number;
  bentuk: AssessmentQuestion['bentuk'];
  pertanyaan: string;
  jawabanSiswa: string;
  kunciJawaban: string;
  poinDiperoleh: number;
  poinMaks: number;
  isBenar: boolean;
  catatan: string;
}

export interface GradedQuizResult {
  totalPoin: number;
  maksPoin: number;
  skorAkhir: number;
  jumlahBenar: number;
  totalSoal: number;
  butirBenar: number[];
  details: GradedQuestionDetail[];
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractOptionLetter(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([A-Ea-e])(?:[\s.)\-:]|$)/);
  if (match) return match[1].toUpperCase();
  if (/^[A-Ea-e]$/.test(trimmed)) return trimmed.toUpperCase();
  return '';
}

export function extractMultipleLetters(raw: string): string[] {
  const tokens = raw
    .toUpperCase()
    .replace(/\bDAN\b/g, ' ')
    .match(/\b[A-E]\b/g);
  if (!tokens) return [];
  return Array.from(new Set(tokens)).sort();
}

export function getQuestionMaxPoints(q: AssessmentQuestion): number {
  if (typeof q.skorMaks === 'number' && q.skorMaks > 0) return q.skorMaks;
  if (q.bentuk === 'PG') return 1;
  if (q.bentuk === 'PGK') return 2;
  if (q.bentuk === 'Isian') return 2;
  return 4;
}

export function gradeOnlineQuiz(
  soal: AssessmentQuestion[],
  answers: Record<number, StudentAnswerValue>,
): GradedQuizResult {
  let totalPoin = 0;
  let maksPoin = 0;
  let jumlahBenar = 0;
  const butirBenar: number[] = [];
  const details: GradedQuestionDetail[] = [];

  for (const q of soal) {
    const poinMaks = getQuestionMaxPoints(q);
    maksPoin += poinMaks;
    const rawAns = answers[q.nomor];

    let poinDiperoleh = 0;
    let isBenar = false;
    let jawabanDisplay = '-';
    let catatan = '';

    if (q.bentuk === 'PG') {
      const studentStr = typeof rawAns === 'string' ? rawAns : '';
      jawabanDisplay = studentStr || '(Belum dijawab)';
      const studentLetter = extractOptionLetter(studentStr);
      const keyLetter = extractOptionLetter(q.kunciJawaban);

      if (studentLetter && keyLetter) {
        isBenar = studentLetter === keyLetter;
      } else {
        isBenar =
          Boolean(studentStr) &&
          normalizeText(studentStr) === normalizeText(q.kunciJawaban);
      }

      if (isBenar) {
        poinDiperoleh = poinMaks;
        catatan = 'Jawaban tepat.';
      } else {
        catatan = `Kunci jawaban: ${q.kunciJawaban}`;
      }
    } else if (q.bentuk === 'PGK') {
      const studentArr = Array.isArray(rawAns)
        ? rawAns.map((x) => extractOptionLetter(x) || x).filter(Boolean)
        : typeof rawAns === 'string' && rawAns
          ? extractMultipleLetters(rawAns)
          : [];
      const uniqueStudent = Array.from(new Set(studentArr)).sort();
      jawabanDisplay = uniqueStudent.length > 0 ? uniqueStudent.join(', ') : '(Belum dijawab)';

      const keyLetters = extractMultipleLetters(q.kunciJawaban);
      if (keyLetters.length > 0) {
        const correctMatches = uniqueStudent.filter((l) => keyLetters.includes(l)).length;
        const wrongPicks = uniqueStudent.filter((l) => !keyLetters.includes(l)).length;

        if (correctMatches === keyLetters.length && wrongPicks === 0) {
          isBenar = true;
          poinDiperoleh = poinMaks;
          catatan = 'Seluruh pilihan tepat.';
        } else if (correctMatches > 0 && wrongPicks === 0) {
          poinDiperoleh = Math.round((correctMatches / keyLetters.length) * poinMaks * 10) / 10;
          catatan = `Sebagian tepat (${correctMatches}/${keyLetters.length} pilihan).`;
        } else {
          catatan = `Kunci jawaban: ${keyLetters.join(', ')}`;
        }
      }
    } else if (q.bentuk === 'Isian') {
      const studentStr = typeof rawAns === 'string' ? rawAns.trim() : '';
      jawabanDisplay = studentStr || '(Belum dijawab)';
      const normStudent = normalizeText(studentStr);
      const acceptable = q.kunciJawaban
        .split(/\/|;|\batau\b/i)
        .map((k) => normalizeText(k))
        .filter(Boolean);

      if (
        normStudent &&
        acceptable.some(
          (k) =>
            k === normStudent ||
            (k.length >= 4 && normStudent.includes(k)) ||
            (normStudent.length >= 4 && k.includes(normStudent)),
        )
      ) {
        isBenar = true;
        poinDiperoleh = poinMaks;
        catatan = 'Jawaban sesuai kunci.';
      } else {
        catatan = `Kunci jawaban: ${q.kunciJawaban}`;
      }
    } else {
      // Uraian: keyword-overlap scoring against kunciJawaban + pedomanPenskoran
      const studentStr = typeof rawAns === 'string' ? rawAns.trim() : '';
      jawabanDisplay = studentStr || '(Belum dijawab)';

      if (studentStr) {
        const refWords = normalizeText(`${q.kunciJawaban} ${q.pedomanPenskoran || ''}`)
          .split(' ')
          .filter((w) => w.length >= 4);
        const uniqueKeywords = Array.from(new Set(refWords));
        const normAns = normalizeText(studentStr);

        if (uniqueKeywords.length > 0) {
          const matched = uniqueKeywords.filter((kw) => normAns.includes(kw)).length;
          const ratio = Math.min(1, matched / Math.max(2, Math.min(6, uniqueKeywords.length * 0.5)));
          poinDiperoleh = Math.round(ratio * poinMaks * 10) / 10;
          if (poinDiperoleh === 0 && normAns.split(' ').length >= 5) {
            poinDiperoleh = Math.round(poinMaks * 0.25 * 10) / 10;
          }
          isBenar = poinDiperoleh >= poinMaks * 0.6;
          catatan = `Skor otomatis berbasis kesesuaian konsep (${poinDiperoleh}/${poinMaks}). Referensi kunci: ${q.kunciJawaban}`;
        } else {
          poinDiperoleh = poinMaks;
          isBenar = true;
          catatan = 'Jawaban tersimpan.';
        }
      } else {
        catatan = `Referensi jawaban: ${q.kunciJawaban}`;
      }
    }

    totalPoin += poinDiperoleh;
    if (isBenar) jumlahBenar += 1;
    butirBenar.push(isBenar ? 1 : 0);

    details.push({
      nomor: q.nomor,
      bentuk: q.bentuk,
      pertanyaan: q.pertanyaan,
      jawabanSiswa: jawabanDisplay,
      kunciJawaban: q.kunciJawaban,
      poinDiperoleh,
      poinMaks,
      isBenar,
      catatan,
    });
  }

  const skorAkhir =
    maksPoin > 0 ? Math.round((totalPoin / maksPoin) * 100) : 0;

  return {
    totalPoin: Math.round(totalPoin * 10) / 10,
    maksPoin,
    skorAkhir,
    jumlahBenar,
    totalSoal: soal.length,
    butirBenar,
    details,
  };
}
