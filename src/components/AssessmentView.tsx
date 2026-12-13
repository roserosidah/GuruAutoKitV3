import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileDown,
  FileQuestion,
  Laptop,
  Link2,
  Printer,
  QrCode,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { syncQuizToFirestore } from '../services/firebaseQuizService';
import type {
  AssessmentQuestion,
  CloudSyncState,
  ExamAnalysisKey,
  KisiKisiRow,
  OnlineQuizSubmission,
  StudentScoreRow,
  TeacherConfig,
} from '../types';
import { generateQrDataUrl } from '../utils/qrHelper';
import {
  buildQuizUrl,
  encodeAnswerKeyToken,
  normalizeStudentIdentity,
  stableQuizId,
  toPublicAppOrigin,
} from '../utils/quizId';
import { GradeAnalysisPanel } from './GradeAnalysisPanel';
import { OnlineQuizRunner } from './OnlineQuizRunner';

export interface PublishedQuizSummary {
  quizId: string;
  url: string;
  label: string;
  examKey: ExamAnalysisKey;
  tab: 'uh' | 'uts' | 'asas';
  count: number;
}

interface AssessmentPackageViewModel {
  key: ExamAnalysisKey;
  label: string;
  judul: string;
  subtitle: string;
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
  pedomanUmum?: string;
  analisisRingkas?: Array<{
    level: string;
    jumlahSoal: number;
    persentase: string;
    keterangan: string;
  }>;
}

interface AssessmentViewProps {
  title: string;
  emptyTitle: string;
  emptyDescription: string;
  generateLabel: string;
  isGenerating: boolean;
  packages: AssessmentPackageViewModel[];
  config: TeacherConfig;
  allAnalisis: Record<ExamAnalysisKey, StudentScoreRow[]>;
  publishedQuizzes: Record<string, PublishedQuizSummary>;
  focusTarget?: { section: 'soal' | 'online'; examKey?: ExamAnalysisKey; nonce: number } | null;
  onQuizPublished?: (examKey: ExamAnalysisKey, info: { quizId: string; url: string }) => void;
  onOpenBarcodeSheet?: () => void;
  onGenerate: () => void;
  onUpdateAnalysisRows: (key: ExamAnalysisKey, rows: StudentScoreRow[]) => void;
  onExportDocx: () => void;
  teacherUser?: User | null;
  authLoading?: boolean;
  cloudSyncState?: CloudSyncState;
  onGoogleSignIn?: () => void;
  onRetryCloudSync?: () => void;
}

export const AssessmentView: React.FC<AssessmentViewProps> = ({
  title,
  emptyTitle,
  emptyDescription,
  generateLabel,
  isGenerating,
  packages,
  config,
  allAnalisis,
  publishedQuizzes,
  focusTarget,
  onQuizPublished,
  onOpenBarcodeSheet,
  onGenerate,
  onUpdateAnalysisRows,
  onExportDocx,
  teacherUser,
  authLoading,
  cloudSyncState,
  onGoogleSignIn,
  onRetryCloudSync,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [sectionView, setSectionView] = useState<'soal' | 'online' | 'kisi' | 'kunci'>('soal');
  const [publishLoading, setPublishLoading] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeQrDataUrl, setActiveQrDataUrl] = useState<string>('');

  const safePkg = packages.length > 0 ? packages[Math.min(selectedIdx, packages.length - 1)] : null;
  const fallbackQuizId = safePkg
    ? stableQuizId(
        safePkg.key,
        safePkg.judul,
        safePkg.soal[0]?.pertanyaan || '',
        safePkg.soal.length,
      )
    : '';
  const activeUrlForQr = safePkg
    ? publishedQuizzes[safePkg.key]?.url ||
      buildQuizUrl(fallbackQuizId, encodeAnswerKeyToken(fallbackQuizId, safePkg.soal))
    : '';

  useEffect(() => {
    let activeFlag = true;
    if (!activeUrlForQr) {
      setActiveQrDataUrl('');
      return;
    }
    generateQrDataUrl(activeUrlForQr).then((url) => {
      if (activeFlag) setActiveQrDataUrl(url);
    });
    return () => {
      activeFlag = false;
    };
  }, [activeUrlForQr]);

  useEffect(() => {
    if (!focusTarget) return;
    setSectionView(focusTarget.section);
    if (focusTarget.examKey) {
      const idx = packages.findIndex((p) => p.key === focusTarget.examKey);
      if (idx >= 0) setSelectedIdx(idx);
    }
  }, [focusTarget, packages]);

  if (packages.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto">
        <FileQuestion className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">{emptyTitle}</h2>
        <p className="text-sm text-slate-600 mt-1.5 mb-5">{emptyDescription}</p>
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerate}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {isGenerating ? 'Sedang Menyusun...' : generateLabel}
        </button>
      </div>
    );
  }

  const active = packages[Math.min(selectedIdx, packages.length - 1)];
  const publishedInfo = publishedQuizzes[active.key];

  const mergeOnlineSubmissions = (
    examKey: ExamAnalysisKey,
    submissions: OnlineQuizSubmission[],
  ) => {
    if (submissions.length === 0) return;
    const existing = allAnalisis[examKey] || [];
    const next = [...existing];
    for (const sub of submissions) {
      const targetId = normalizeStudentIdentity(sub.nama, sub.absen);
      const idx = next.findIndex(
        (r) =>
          r.id === sub.id ||
          normalizeStudentIdentity(r.nama, r.absen || '') === targetId,
      );
      const row: StudentScoreRow = {
        id: sub.id,
        nama: sub.nama,
        absen: sub.absen,
        skor: sub.skorAkhir,
        butirBenar: sub.butirBenar,
      };
      if (idx >= 0) {
        if (row.skor >= next[idx].skor) {
          next[idx] = row;
        }
      } else {
        next.push(row);
      }
    }
    onUpdateAnalysisRows(examKey, next);
  };

  const handlePublishOnlineQuiz = async () => {
    setPublishLoading(true);
    setSyncMessage(null);
    try {
      const targetId =
        publishedInfo?.quizId ||
        stableQuizId(
          active.key,
          active.judul,
          active.soal[0]?.pertanyaan || '',
          active.soal.length,
        );
      const payload = {
        quizId: targetId,
        teacherUid: teacherUser?.uid,
        examKey: active.key,
        judul: active.judul,
        subtitle: active.subtitle,
        namaSekolah: config.namaSekolah,
        mapel: config.mapel,
        kelas: config.kelas,
        tahunAjaran: config.tahunAjaran,
        kkm: config.kkm,
        soal: active.soal,
      };
      const res = await fetch('/api/quiz/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Gagal membuat tautan soal online.');
      const finalId = String(json.quizId || targetId);

      const publicOrigin = toPublicAppOrigin();
      const currentOrigin =
        typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : '';
      if (publicOrigin && currentOrigin && publicOrigin !== currentOrigin) {
        try {
          await fetch(`${publicOrigin}/api/quiz/publish`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch {
          // Non-fatal mirror
        }
      }

      if (teacherUser && teacherUser.emailVerified) {
        await syncQuizToFirestore(teacherUser, {
          quizId: finalId,
          examKey: active.key,
          judul: active.judul,
          subtitle: active.subtitle,
          namaSekolah: config.namaSekolah,
          mapel: config.mapel,
          kelas: config.kelas,
          tahunAjaran: config.tahunAjaran,
          kkm: config.kkm,
          quizUrl: buildQuizUrl(finalId),
          soal: active.soal,
        });
      }

      const shareUrl = buildQuizUrl(
        finalId,
        encodeAnswerKeyToken(finalId, active.soal),
      );
      onQuizPublished?.(active.key, { quizId: finalId, url: shareUrl });
      onRetryCloudSync?.();
      setSyncMessage(
        teacherUser && teacherUser.emailVerified
          ? 'Link soal online tersinkron permanen ke Cloud & siap discan siswa.'
          : 'Link lokal siap. Masuk Google agar barcode aktif permanen saat discan HP siswa.',
      );
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Gagal membuat link soal online.');
    } finally {
      setPublishLoading(false);
    }
  };

  const handleCopyLink = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked in some browsers; link stays selectable
    }
  };

  const handleSyncRemoteSubmissions = async () => {
    if (!publishedInfo) return;
    setPublishLoading(true);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(publishedInfo.quizId)}/submissions`);
      const json = await res.json();
      const subs = (json.submissions || []) as OnlineQuizSubmission[];
      mergeOnlineSubmissions(active.key, subs);
      setSyncMessage(
        subs.length > 0
          ? `${subs.length} hasil siswa online disinkronkan ke tabel Analisis Nilai.`
          : 'Belum ada siswa yang mengirim jawaban melalui link.',
      );
    } catch {
      setSyncMessage('Gagal mengambil data pengerjaan siswa.');
    } finally {
      setPublishLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {packages.length > 1 &&
            packages.map((pkg, idx) => (
              <button
                key={pkg.key}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  idx === selectedIdx
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {pkg.label}
              </button>
            ))}

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg ml-1">
            <button
              type="button"
              onClick={() => setSectionView('soal')}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                sectionView === 'soal'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Naskah Cetak ({active.soal.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionView('online')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 ${
                sectionView === 'online'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-teal-800 hover:text-slate-900'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              Soal Online Siswa
            </button>
            <button
              type="button"
              onClick={() => setSectionView('kisi')}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                sectionView === 'kisi'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kisi-Kisi ({active.kisiKisi.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionView('kunci')}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                sectionView === 'kunci'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kunci Jawaban & Skor
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenBarcodeSheet && (
            <button
              type="button"
              onClick={onOpenBarcodeSheet}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5 text-teal-700" />
              Kumpulan Barcode
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak A4
          </button>
          <button
            type="button"
            onClick={onExportDocx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh {title} (.DOCX)
          </button>
        </div>
      </div>

      {/* Automatic Soal Online Siswa Bar — always visible for every generated exam */}
      <div className="bg-teal-50/60 border border-teal-200 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
              <Laptop className="w-4 h-4 shrink-0" />
              <span>Soal Online Siswa Otomatis Tersedia — {active.label} ({active.soal.length} Soal)</span>
            </div>
            <p className="text-xs text-slate-600">
              Setiap naskah soal yang sudah jadi otomatis memiliki versi ujian online dengan input Nama Siswa, Nomor Absen, dan tampilan Skor Akhir langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sectionView !== 'online' && (
              <button
                type="button"
                onClick={() => setSectionView('online')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                <Laptop className="w-3.5 h-3.5" />
                Kerjakan Soal Online
              </button>
            )}

            {publishedInfo ? (
              <button
                type="button"
                disabled={publishLoading}
                onClick={handleSyncRemoteSubmissions}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sinkronkan Nilai Link
              </button>
            ) : (
              <button
                type="button"
                disabled={publishLoading}
                onClick={handlePublishOnlineQuiz}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                {publishLoading ? 'Menyiapkan Link...' : 'Siapkan Link Siswa'}
              </button>
            )}
          </div>
        </div>

        {publishedInfo && (
          <div className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="font-semibold text-slate-700 shrink-0">Link Siswa:</span>
              <input
                type="text"
                readOnly
                value={publishedInfo.url}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="flex-1 min-w-[200px] font-mono-tabular bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-slate-800"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyLink(publishedInfo.url, active.key)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded font-medium text-slate-800 whitespace-nowrap"
              >
                {copiedKey === active.key ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Link
                  </>
                )}
              </button>
              <a
                href={publishedInfo.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded font-medium whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka Halaman Siswa
              </a>
            </div>
          </div>
        )}

        {cloudSyncState?.status === 'needs-auth' && (
          <div className="bg-amber-50 border border-amber-300 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              <strong>Perlu Sinkron Cloud:</strong> Masuk dengan Akun Google Guru agar QR Barcode di atas bisa dibuka siswa dari HP tanpa pesan "Tautan Tidak Tersedia".
            </span>
            {onGoogleSignIn && (
              <button
                type="button"
                disabled={authLoading}
                onClick={onGoogleSignIn}
                className="px-3 py-1 bg-amber-900 hover:bg-amber-950 disabled:opacity-50 text-white font-semibold rounded whitespace-nowrap"
              >
                {authLoading ? 'Memproses...' : 'Masuk Google & Sinkronkan'}
              </button>
            )}
          </div>
        )}

        {syncMessage && (
          <p className="text-xs font-medium text-teal-800">{syncMessage}</p>
        )}
      </div>

      {/* SOAL ONLINE MODE */}
      {sectionView === 'online' ? (
        <div className="space-y-4 no-print">
          <OnlineQuizRunner
            judul={active.judul}
            subtitle={active.subtitle}
            namaSekolah={config.namaSekolah}
            mapel={config.mapel}
            kelas={config.kelas}
            tahunAjaran={config.tahunAjaran}
            kkm={config.kkm}
            soal={active.soal}
            examKey={active.key}
            onSubmitted={(sub) => mergeOnlineSubmissions(active.key, [sub])}
          />
        </div>
      ) : (
      /* Printable / Main Document Card */
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-doc-container space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-lg font-bold text-slate-900 uppercase">
              {active.judul}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{active.subtitle}</p>
            <p className="text-xs text-slate-500 mt-1">
              {config.namaSekolah} · {config.mapel} · Kelas {config.kelas} · Tahun Ajaran{' '}
              {config.tahunAjaran}
            </p>
          </div>

          {activeQrDataUrl && (
            <div className="flex items-center gap-3 border border-slate-300 rounded-lg px-3 py-2 bg-slate-50/70 shrink-0 print-avoid-break">
              <img
                src={activeQrDataUrl}
                alt={`QR Barcode Soal Online ${active.label}`}
                className="w-20 h-20 object-contain bg-white p-1 border border-slate-200 rounded"
              />
              <div className="text-left max-w-[170px]">
                <p className="text-[11px] font-bold text-slate-900 uppercase tracking-tight">
                  Barcode Soal Online
                </p>
                <p className="text-[11px] font-semibold text-teal-800">{active.label}</p>
                <p className="text-[10px] text-slate-600 leading-snug mt-0.5">
                  Scan kamera HP untuk mengerjakan soal online & lihat skor akhir.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Analisis Sebaran Level Kognitif (UTS/ASAS) */}
        {active.analisisRingkas && active.analisisRingkas.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wide mb-2">
              Analisis Sebaran Taksonomi Bloom Revisi
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              {active.analisisRingkas.map((a) => (
                <div
                  key={a.level}
                  className="bg-white border border-slate-200 rounded p-2.5"
                >
                  <p className="font-mono-tabular font-bold text-slate-900">
                    {a.level} ({a.jumlahSoal} Soal · {a.persentase})
                  </p>
                  <p className="text-slate-500 mt-0.5">{a.keterangan}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Kisi-Kisi */}
        {sectionView === 'kisi' && (
          <div className="overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              KISI-KISI SOAL (TAKSONOMI BLOOM REVISI)
            </h3>
            <table className="w-full text-xs sm:text-sm border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-14">No</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-20">
                    Bentuk
                  </th>
                  <th className="border border-slate-400 px-3 py-2 text-left w-1/4">
                    Materi Pokok
                  </th>
                  <th className="border border-slate-400 px-3 py-2 text-left">
                    Indikator Soal / CP & Tujuan Pembelajaran
                  </th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-24">
                    Level
                  </th>
                </tr>
              </thead>
              <tbody>
                {active.kisiKisi.map((k) => (
                  <tr key={k.nomorSoal} className="align-top">
                    <td className="border border-slate-400 px-2.5 py-2 text-center font-mono-tabular">
                      {k.nomorSoal}
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-center font-medium">
                      {k.bentukSoal}
                    </td>
                    <td className="border border-slate-400 px-3 py-2 text-slate-800">
                      {k.materi}
                    </td>
                    <td className="border border-slate-400 px-3 py-2 text-slate-700 text-justify">
                      {k.indikatorCpTp}
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-center font-mono-tabular font-semibold">
                      {k.levelKognitif}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Naskah Soal (Opsi tersusun vertikal ke bawah) */}
        {sectionView === 'soal' && (
          <div className="space-y-5">
            <h3 className="text-sm font-bold text-slate-900">NASKAH SOAL</h3>
            <ol className="space-y-4">
              {active.soal.map((s) => (
                <li
                  key={s.nomor}
                  className="pb-4 border-b border-slate-100 last:border-b-0 space-y-2 text-sm text-slate-900"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-tabular font-semibold w-7 shrink-0">
                      {s.nomor}.
                    </span>
                    <div className="flex-1 space-y-2">
                      <p className="leading-relaxed text-left">
                        <span className="text-xs font-semibold text-slate-500 mr-1.5">
                          [{s.bentuk}]
                        </span>
                        {s.pertanyaan}
                      </p>

                      {s.teksArab && (
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl text-slate-900 text-right bg-slate-50 rounded px-3 py-2"
                        >
                          {s.teksArab}
                        </p>
                      )}

                      {s.opsi && s.opsi.length > 0 && (
                        <div className="pl-2 space-y-1 text-slate-800">
                          {s.opsi.map((opt, oIdx) => (
                            <div key={oIdx} className="leading-snug">
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Kunci Jawaban & Pedoman Penskoran (disusun berurutan ke bawah) */}
        {sectionView === 'kunci' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              KUNCI JAWABAN & PEDOMAN PENSKORAN
            </h3>
            {active.pedomanUmum && (
              <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                {active.pedomanUmum}
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-auto min-w-[540px] max-w-full text-xs sm:text-sm border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-400 px-3 py-2 text-center w-14">No</th>
                    <th className="border border-slate-400 px-3 py-2 text-center w-20">
                      Bentuk
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-left whitespace-nowrap">
                      Kunci Jawaban
                    </th>
                    <th className="border border-slate-400 px-3 py-2 text-left">
                      Pembahasan / Pedoman Penskoran
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {active.soal.map((s) => (
                    <tr key={s.nomor} className="align-top">
                      <td className="border border-slate-400 px-3 py-2 text-center font-mono-tabular">
                        {s.nomor}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-center">
                        {s.bentuk}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 font-semibold text-slate-900 whitespace-pre-wrap">
                        {s.kunciJawaban}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-slate-700">
                        {s.pedomanPenskoran ||
                          s.pembahasanSingkat ||
                          (s.skorMaks ? `Skor maksimal: ${s.skorMaks}` : '-')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Integrated Grade & Item Analysis */}
      <GradeAnalysisPanel
        examKey={active.key}
        examLabel={active.label}
        questionCount={Math.max(10, active.soal.length)}
        rows={allAnalisis[active.key] || []}
        allAnalisis={allAnalisis}
        config={config}
        onChangeRows={(rows) => onUpdateAnalysisRows(active.key, rows)}
      />
    </div>
  );
};
