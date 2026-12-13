import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, FileDown, Loader2, Printer, QrCode } from 'lucide-react';
import type { CloudSyncState, TeacherConfig } from '../types';
import { generateQrDataUrl } from '../utils/qrHelper';
import type { PublishedQuizSummary } from './AssessmentView';

interface BarcodeCollectionSheetProps {
  config: TeacherConfig;
  quizzes: PublishedQuizSummary[];
  onExportBarcodesDocx: () => void;
  cloudSyncState?: CloudSyncState;
  authLoading?: boolean;
  onGoogleSignIn?: () => void;
  onRetryCloudSync?: () => void;
}

export const BarcodeCollectionSheet: React.FC<BarcodeCollectionSheetProps> = ({
  config,
  quizzes,
  onExportBarcodesDocx,
  cloudSyncState,
  authLoading,
  onGoogleSignIn,
  onRetryCloudSync,
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    if (quizzes.length === 0) {
      setQrMap({});
      return;
    }

    (async () => {
      const entries = await Promise.all(
        quizzes.map(async (qz) => {
          const dataUrl = await generateQrDataUrl(qz.url);
          return [qz.examKey, dataUrl] as const;
        }),
      );
      if (active) {
        const next: Record<string, string> = {};
        for (const [k, v] of entries) {
          if (v) next[k] = v;
        }
        setQrMap(next);
      }
    })();

    return () => {
      active = false;
    };
  }, [quizzes]);

  if (quizzes.length === 0) {
    return null;
  }

  return (
    <section
      id="kumpulan-barcode-section"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-doc-container space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-teal-800 text-xs font-semibold uppercase tracking-wide no-print">
            <QrCode className="w-4 h-4" />
            <span>Lembar Cetak Akhir Semua Barcode Soal</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 uppercase mt-0.5">
            Kumpulan QR Barcode Link Soal Online Siswa
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {config.namaSekolah} · {config.mapel} · {config.jenjang} Kelas {config.kelas} · TA{' '}
            {config.tahunAjaran} · Guru: {config.namaGuru}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Kumpulan Barcode (A4)
          </button>
          <button
            type="button"
            onClick={onExportBarcodesDocx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh Barcode (.DOCX)
          </button>
        </div>
      </div>

      {cloudSyncState?.status === 'needs-auth' && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs no-print">
          <div className="flex items-start gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Barcode belum tersinkron ke Cloud — Masuk Akun Google Guru terlebih dahulu
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Tanpa sinkronisasi Cloud, link pada QR Barcode hanya tersimpan di server sementara dan dapat menampilkan pesan "Tautan Soal Tidak Tersedia" saat discan dari HP siswa.
              </p>
            </div>
          </div>
          {onGoogleSignIn && (
            <button
              type="button"
              disabled={authLoading}
              onClick={onGoogleSignIn}
              className="px-3.5 py-2 bg-amber-900 hover:bg-amber-950 disabled:opacity-50 text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              {authLoading ? 'Memproses...' : 'Masuk Google & Sinkronkan'}
            </button>
          )}
        </div>
      )}

      {cloudSyncState?.status === 'syncing' && (
        <div className="bg-teal-50 border border-teal-200 rounded-lg px-3.5 py-2.5 text-xs text-teal-800 flex items-center gap-2 no-print">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Sedang menyinkronkan QR Barcode ke Cloud Firestore...</span>
        </div>
      )}

      {cloudSyncState?.status === 'synced' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-2 no-print">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Semua Barcode ({cloudSyncState.syncedCount}/{cloudSyncState.totalCount}) Tersinkron Permanen ke Cloud — Siap Cetak & Scan HP Siswa
          </span>
          {onRetryCloudSync && (
            <button
              type="button"
              onClick={onRetryCloudSync}
              className="text-emerald-900 hover:underline font-semibold"
            >
              Sinkronkan Ulang
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {quizzes.map((qz) => {
          const qrSrc = qrMap[qz.examKey];
          return (
            <div
              key={qz.examKey}
              className="border border-slate-300 rounded-lg p-4 flex items-center gap-3.5 bg-white print-avoid-break"
            >
              {qrSrc ? (
                <img
                  src={qrSrc}
                  alt={`QR Barcode ${qz.label}`}
                  className="w-24 h-24 shrink-0 bg-white border border-slate-200 rounded p-1"
                />
              ) : (
                <div className="w-24 h-24 shrink-0 bg-slate-100 border border-slate-200 rounded flex items-center justify-center text-[10px] text-slate-400">
                  QR...
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-slate-900 uppercase">{qz.label}</p>
                <p className="text-xs font-mono-tabular text-slate-600">{qz.count} Soal Online</p>
                <a
                  href={qz.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 no-print pt-0.5"
                >
                  <ExternalLink className="w-3 h-3" />
                  Buka Soal
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
