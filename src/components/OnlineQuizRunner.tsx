import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Send,
  UserCheck,
} from 'lucide-react';
import { saveSubmissionToFirestore } from '../services/firebaseQuizService';
import type { AssessmentQuestion, ExamAnalysisKey, OnlineQuizSubmission } from '../types';
import {
  MAX_QUIZ_ATTEMPTS,
  decodeAnswerKeyToken,
  normalizeStudentIdentity,
} from '../utils/quizId';
import {
  type GradedQuizResult,
  type StudentAnswerValue,
  extractOptionLetter,
  gradeOnlineQuiz,
} from '../utils/quizScoring';

function getAttemptStorageKey(scope: string): string {
  return `guruautokit_attempts_v1:${scope}`;
}

function getLocalAttemptCount(scope: string, nama: string, absen: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(getAttemptStorageKey(scope));
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    const identity = normalizeStudentIdentity(nama, absen);
    return Number(map[identity]) || 0;
  } catch {
    return 0;
  }
}

function setLocalAttemptCount(
  scope: string,
  nama: string,
  absen: string,
  count: number,
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getAttemptStorageKey(scope);
    const raw = localStorage.getItem(key);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const identity = normalizeStudentIdentity(nama, absen);
    map[identity] = count;
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

interface OnlineQuizRunnerProps {
  judul: string;
  subtitle: string;
  namaSekolah: string;
  mapel: string;
  kelas: string;
  tahunAjaran: string;
  kkm: number;
  soal: AssessmentQuestion[];
  /** If provided, submits to server endpoint instead of local grading */
  remoteQuizId?: string;
  teacherUid?: string;
  examKey?: ExamAnalysisKey;
  fallbackAnswerToken?: string;
  onSubmitted?: (submission: OnlineQuizSubmission) => void;
}

export const OnlineQuizRunner: React.FC<OnlineQuizRunnerProps> = ({
  judul,
  subtitle,
  namaSekolah,
  mapel,
  kelas,
  tahunAjaran,
  kkm,
  soal,
  remoteQuizId,
  teacherUid,
  examKey,
  fallbackAnswerToken,
  onSubmitted,
}) => {
  const [nama, setNama] = useState('');
  const [absen, setAbsen] = useState('');
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<Record<number, StudentAnswerValue>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isCheckingStart, setIsCheckingStart] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attemptNumber, setAttemptNumber] = useState<number>(1);
  const [submittedInfo, setSubmittedInfo] = useState<{
    nama: string;
    absen: string;
    attemptNumber: number;
    result: GradedQuizResult;
  } | null>(null);

  const attemptScope = remoteQuizId || `${examKey || 'quiz'}_${judul.slice(0, 40)}`;

  const answeredCount = useMemo(() => {
    return soal.filter((q) => {
      const val = answers[q.nomor];
      if (Array.isArray(val)) return val.length > 0;
      return typeof val === 'string' && val.trim().length > 0;
    }).length;
  }, [soal, answers]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !absen.trim()) {
      setFormError('Nama Siswa dan Nomor Absen wajib diisi sebelum mengerjakan.');
      return;
    }
    setFormError(null);
    setIsCheckingStart(true);

    try {
      let usedCount = getLocalAttemptCount(attemptScope, nama, absen);

      if (remoteQuizId) {
        try {
          const res = await fetch(
            `/api/quiz/${encodeURIComponent(remoteQuizId)}/attempts?nama=${encodeURIComponent(
              nama.trim(),
            )}&absen=${encodeURIComponent(absen.trim())}`,
          );
          if (res.ok) {
            const json = (await res.json()) as { count?: number };
            if (typeof json.count === 'number') {
              usedCount = Math.max(usedCount, json.count);
            }
          }
        } catch {
          // Non-fatal network check; fallback to local count
        }
      }

      if (usedCount >= MAX_QUIZ_ATTEMPTS) {
        setFormError(
          `Siswa atas nama ${nama.trim()} (Absen ${absen.trim()}) sudah mengisi soal ini sebanyak ${MAX_QUIZ_ATTEMPTS} kali. Batas maksimal pengisian adalah ${MAX_QUIZ_ATTEMPTS}x per jenis soal.`,
        );
        return;
      }

      setAttemptNumber(usedCount + 1);
      setStarted(true);
    } finally {
      setIsCheckingStart(false);
    }
  };

  const handleTogglePgk = (nomor: number, optionText: string) => {
    const letter = extractOptionLetter(optionText) || optionText;
    setAnswers((prev) => {
      const current = Array.isArray(prev[nomor]) ? (prev[nomor] as string[]) : [];
      const exists = current.includes(letter);
      return {
        ...prev,
        [nomor]: exists ? current.filter((x) => x !== letter) : [...current, letter],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!nama.trim() || !absen.trim()) {
      setFormError('Nama Siswa dan Nomor Absen wajib diisi.');
      return;
    }

    const localUsed = getLocalAttemptCount(attemptScope, nama, absen);
    if (localUsed >= MAX_QUIZ_ATTEMPTS) {
      setFormError(
        `Batas maksimal pengisian soal online adalah ${MAX_QUIZ_ATTEMPTS} kali untuk setiap jenis soal.`,
      );
      return;
    }

    if (remoteQuizId) {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/quiz/${encodeURIComponent(remoteQuizId)}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama: nama.trim(),
            absen: absen.trim(),
            answers,
          }),
        });

        let submission: OnlineQuizSubmission;
        let result: GradedQuizResult;
        let finalAttemptNum = localUsed + 1;

        if (res.ok) {
          const json = await res.json();
          submission = json.submission as OnlineQuizSubmission;
          result = json.result as GradedQuizResult;
          if (typeof json.attemptNumber === 'number') {
            finalAttemptNum = json.attemptNumber;
          }
        } else if (res.status === 404 && fallbackAnswerToken) {
          const hydratedSoal = decodeAnswerKeyToken(
            remoteQuizId,
            fallbackAnswerToken,
            soal,
          );
          if (!hydratedSoal) {
            throw new Error('Token kunci jawaban tidak valid. Scan ulang QR Barcode terbaru dari guru.');
          }
          result = gradeOnlineQuiz(hydratedSoal, answers);
          submission = {
            id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            nama: nama.trim(),
            absen: absen.trim(),
            skorAkhir: result.skorAkhir,
            totalPoin: result.totalPoin,
            maksPoin: result.maksPoin,
            jumlahBenar: result.jumlahBenar,
            totalSoal: result.totalSoal,
            butirBenar: result.butirBenar,
            submittedAt: new Date().toISOString(),
          };
        } else {
          const json = await res.json().catch(() => ({}));
          if (res.status === 403 && typeof json?.attemptCount === 'number') {
            setLocalAttemptCount(attemptScope, nama, absen, json.attemptCount);
          }
          throw new Error(json?.error || 'Gagal mengirim jawaban.');
        }

        setLocalAttemptCount(attemptScope, nama, absen, finalAttemptNum);

        if (teacherUid) {
          try {
            await saveSubmissionToFirestore(
              remoteQuizId,
              teacherUid,
              examKey || 'uh1',
              submission,
            );
          } catch {
            // Do not block student score view if Firestore write fails
          }
        }
        setSubmittedInfo({
          nama: nama.trim(),
          absen: absen.trim(),
          attemptNumber: finalAttemptNum,
          result,
        });
        onSubmitted?.(submission);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal mengirim jawaban.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const graded = gradeOnlineQuiz(soal, answers);
    const nextAttempt = localUsed + 1;
    setLocalAttemptCount(attemptScope, nama, absen, nextAttempt);

    const submission: OnlineQuizSubmission = {
      id: `local-${Date.now()}`,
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

    setSubmittedInfo({
      nama: nama.trim(),
      absen: absen.trim(),
      attemptNumber: nextAttempt,
      result: graded,
    });
    onSubmitted?.(submission);
  };

  const handleNextStudent = () => {
    setNama('');
    setAbsen('');
    setAnswers({});
    setSubmittedInfo(null);
    setStarted(false);
    setFormError(null);
  };

  // Result View: Skor Akhir Siswa
  if (submittedInfo) {
    const { result } = submittedInfo;
    const isTuntas = result.skorAkhir >= kkm;
    const remaining = Math.max(0, MAX_QUIZ_ATTEMPTS - submittedInfo.attemptNumber);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700 uppercase tracking-wide">
              Hasil Pengerjaan Soal Online
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">{judul}</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Nama Siswa: <strong className="text-slate-900">{submittedInfo.nama}</strong>
              <span className="mx-2 text-slate-300">·</span>
              No. Absen: <strong className="font-mono-tabular text-slate-900">{submittedInfo.absen}</strong>
              <span className="mx-2 text-slate-300">·</span>
              <span className="font-medium text-slate-700">
                Percobaan ke-{submittedInfo.attemptNumber} dari {MAX_QUIZ_ATTEMPTS}
              </span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {remaining > 0
                ? `Tersisa ${remaining} kali kesempatan mengerjakan lagi untuk jenis soal ini.`
                : 'Batas maksimal 2 kali pengisian untuk jenis soal ini telah tercapai.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleNextStudent}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Kerjakan Siswa Berikutnya
          </button>
        </div>

        {/* Score Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 bg-slate-900 text-white rounded-xl">
            <p className="text-xs text-slate-300">Skor Akhir</p>
            <p className="text-3xl font-bold font-mono-tabular mt-1 text-teal-300">
              {result.skorAkhir}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">Skala 0 – 100</p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <p className="text-xs text-slate-500">Perolehan Poin</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
              {result.totalPoin} <span className="text-sm text-slate-400">/ {result.maksPoin}</span>
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Total bobot soal</p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <p className="text-xs text-slate-500">Soal Benar</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
              {result.jumlahBenar} <span className="text-sm text-slate-400">/ {result.totalSoal}</span>
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Butir terjawab tepat</p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <p className="text-xs text-slate-500">Status (KKM {kkm})</p>
            <div className="mt-2 flex items-center gap-1.5">
              {isTuntas ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span className="text-base font-bold text-emerald-700">Tuntas</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-5 h-5 text-rose-700 shrink-0" />
                  <span className="text-base font-bold text-rose-700">Remedial</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Per-Question Feedback */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Rincian Jawaban & Pembahasan
          </h3>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
            {result.details.map((d) => (
              <div key={d.nomor} className="p-4 space-y-1.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-slate-900">
                    <span className="font-mono-tabular font-bold mr-1.5">{d.nomor}.</span>
                    <span className="text-xs font-semibold text-slate-500 mr-1.5">
                      [{d.bentuk}]
                    </span>
                    {d.pertanyaan}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      d.isBenar ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {d.isBenar ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    <span className="font-mono-tabular">
                      {d.poinDiperoleh}/{d.poinMaks}
                    </span>
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Jawaban Kamu:</strong> {d.jawabanSiswa}
                  <span className="mx-2 text-slate-300">·</span>
                  <strong>{d.catatan}</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Step 1: Student Identity Screen (Nama Siswa & No. Absen)
  if (!started) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-xl mx-auto">
        <div className="border-b border-slate-200 pb-4 mb-5">
          <div className="flex items-center gap-2 text-teal-700 text-xs font-semibold uppercase tracking-wide mb-1">
            <ClipboardCheck className="w-4 h-4" />
            <span>Ujian / Soal Online Interaktif</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">{judul}</h2>
          <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            {namaSekolah} · {mapel} · Kelas {kelas} · TA {tahunAjaran} · {soal.length} Soal
          </p>
        </div>

        <form onSubmit={handleStart} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Lengkap Siswa
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Masukkan nama lengkap siswa..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Absen
            </label>
            <input
              type="text"
              required
              value={absen}
              onChange={(e) => setAbsen(e.target.value)}
              placeholder="Contoh: 01 atau 14"
              className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700">
            Ketentuan: Setiap siswa hanya dapat mengerjakan soal ini maksimal{' '}
            <strong className="text-slate-900">{MAX_QUIZ_ATTEMPTS} kali</strong>.
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-medium">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={isCheckingStart}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            <UserCheck className="w-4 h-4" />
            {isCheckingStart
              ? 'Memeriksa Kesempatan...'
              : `Mulai Mengerjakan Soal (${soal.length} Butir)`}
          </button>
        </form>
      </div>
    );
  }

  // Step 2: Interactive Exam Runner
  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Student & Progress Header */}
      <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold">{judul}</h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Siswa: <strong className="text-white">{nama}</strong>
            <span className="mx-2 text-slate-500">·</span>
            Absen: <strong className="font-mono-tabular text-white">{absen}</strong>
            <span className="mx-2 text-slate-500">·</span>
            Percobaan <strong className="font-mono-tabular text-teal-300">{attemptNumber}/{MAX_QUIZ_ATTEMPTS}</strong>
            <span className="mx-2 text-slate-500">·</span>
            {mapel} Kelas {kelas}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-300">Terjawab</p>
          <p className="text-base font-bold font-mono-tabular text-teal-300">
            {answeredCount} / {soal.length} Soal
          </p>
        </div>
      </div>

      {/* Question Cards */}
      <div className="space-y-4">
        {soal.map((s) => {
          const val = answers[s.nomor];
          return (
            <div
              key={s.nomor}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <span className="font-mono-tabular font-bold text-slate-900 w-7 shrink-0 pt-0.5">
                  {s.nomor}.
                </span>
                <div className="flex-1 space-y-2">
                  <p className="text-sm text-slate-900 leading-relaxed">
                    <span className="text-xs font-semibold text-teal-800 mr-1.5">
                      [{s.bentuk === 'PGK' ? 'PG Kompleks — pilih lebih dari satu' : s.bentuk}]
                    </span>
                    {s.pertanyaan}
                  </p>

                  {s.teksArab && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-xl text-slate-900 text-right bg-slate-50 rounded-lg px-4 py-2"
                    >
                      {s.teksArab}
                    </p>
                  )}

                  {/* PG (Single choice) */}
                  {s.bentuk === 'PG' && s.opsi && s.opsi.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {s.opsi.map((opt, idx) => {
                        const letter = extractOptionLetter(opt) || opt;
                        const checked = val === letter;
                        return (
                          <label
                            key={idx}
                            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors text-sm ${
                              checked
                                ? 'bg-teal-50 border-teal-600 text-slate-900 font-medium'
                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`soal-${s.nomor}`}
                              value={letter}
                              checked={checked}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [s.nomor]: letter }))
                              }
                              className="mt-0.5 text-teal-700 focus:ring-teal-600"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* PGK (Multiple choice) */}
                  {s.bentuk === 'PGK' && s.opsi && s.opsi.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {s.opsi.map((opt, idx) => {
                        const letter = extractOptionLetter(opt) || opt;
                        const selectedArr = Array.isArray(val) ? val : [];
                        const checked = selectedArr.includes(letter);
                        return (
                          <label
                            key={idx}
                            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors text-sm ${
                              checked
                                ? 'bg-teal-50 border-teal-600 text-slate-900 font-medium'
                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleTogglePgk(s.nomor, opt)}
                              className="mt-0.5 rounded text-teal-700 focus:ring-teal-600"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Isian Singkat */}
                  {s.bentuk === 'Isian' && (
                    <input
                      type="text"
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [s.nomor]: e.target.value }))
                      }
                      placeholder="Ketik jawaban singkat di sini..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  )}

                  {/* Uraian */}
                  {s.bentuk === 'Uraian' && (
                    <textarea
                      rows={3}
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [s.nomor]: e.target.value }))
                      }
                      placeholder="Tulis jawaban uraian secara jelas dan lengkap..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {formError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
          {formError}
        </div>
      )}

      {/* Submit Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-600">
          Pastikan semua jawaban sudah diperiksa. Skor akhir akan langsung tampil setelah dikirim.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          {isSubmitting ? 'Menghitung Skor...' : 'Selesai & Lihat Skor Akhir'}
        </button>
      </div>
    </form>
  );
};
