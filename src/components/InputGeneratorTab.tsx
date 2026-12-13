import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileDown,
  Laptop,
  Loader2,
  Play,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  JENJANG_OPTIONS,
  KATEGORI_OPTIONS,
  KELAS_BY_JENJANG,
  MAPEL_BY_JENJANG,
  PROVINSI_OPTIONS,
  getAsasComposition,
  needsKoperasiInsertion,
  resolveFase,
  resolveRegulasi,
} from '../data/curriculum';
import { getBtuBookReference } from '../data/btuDriveReferences';
import type {
  CloudSyncState,
  ExamAnalysisKey,
  Jenjang,
  ModuleKey,
  ModuleStatus,
  TeacherConfig,
  TeacherRecapRow,
  WorkspaceState,
} from '../types';
import type { PublishedQuizSummary } from './AssessmentView';
import { BarcodeCollectionSheet } from './BarcodeCollectionSheet';
import { TeacherRecapPanel } from './TeacherRecapPanel';

interface InputGeneratorTabProps {
  config: TeacherConfig;
  workspace: WorkspaceState;
  statuses: Record<ModuleKey, ModuleStatus>;
  errors: Record<ModuleKey, string | null>;
  batchProgress: { active: boolean; currentStep: string; percent: number } | null;
  publishedQuizzes: Record<string, PublishedQuizSummary>;
  teacherUser: User | null;
  authLoading: boolean;
  authError: string | null;
  recapRows: TeacherRecapRow[];
  recapLoading: boolean;
  recapError: string | null;
  lastSyncedAt: string | null;
  customPublicOrigin: string;
  resolvedPublicOrigin: string;
  onUpdatePublicOrigin: (origin: string) => void;
  onUpdateConfig: (patch: Partial<TeacherConfig>) => void;
  onGenerateModule: (key: ModuleKey) => void;
  onGenerateAllSequential: () => void;
  onNavigateTab: (tab: 'prota' | 'uh' | 'uts' | 'asas') => void;
  onOpenOnlineQuiz: (tab: 'uh' | 'uts' | 'asas', examKey?: ExamAnalysisKey) => void;
  onExportFullDocx: () => void;
  onExportBarcodesDocx: () => void;
  onExportFullMarkdown: (fmt: 'md' | 'txt') => void;
  onResetWorkspace: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onRefreshRecap: () => void;
  cloudSyncState: CloudSyncState;
  onRetryCloudSync: () => void;
}

const STATUS_META: Record<
  ModuleStatus,
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  idle: {
    label: 'Belum Digenerate',
    colorClass: 'text-slate-500',
    Icon: Clock,
  },
  loading: {
    label: 'Sedang Memproses',
    colorClass: 'text-teal-700',
    Icon: Loader2,
  },
  done: {
    label: 'Selesai',
    colorClass: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  error: {
    label: 'Gagal — Coba Lagi',
    colorClass: 'text-rose-700',
    Icon: AlertTriangle,
  },
};

export const InputGeneratorTab: React.FC<InputGeneratorTabProps> = ({
  config,
  workspace,
  statuses,
  errors,
  batchProgress,
  publishedQuizzes,
  teacherUser,
  authLoading,
  authError,
  recapRows,
  recapLoading,
  recapError,
  lastSyncedAt,
  customPublicOrigin,
  resolvedPublicOrigin,
  onUpdatePublicOrigin,
  onUpdateConfig,
  onGenerateModule,
  onGenerateAllSequential,
  onNavigateTab,
  onOpenOnlineQuiz,
  onExportFullDocx,
  onExportBarcodesDocx,
  onExportFullMarkdown,
  onResetWorkspace,
  onGoogleSignIn,
  onGoogleSignOut,
  onRefreshRecap,
  cloudSyncState,
  onRetryCloudSync,
}) => {
  const kelasList = KELAS_BY_JENJANG[config.jenjang];
  const mapelList = MAPEL_BY_JENJANG[config.jenjang];
  const fase = resolveFase(config.jenjang, config.kelas);
  const regulasi = resolveRegulasi(config.jenjang, config.mapel, config.kategori);
  const koperasiActive = needsKoperasiInsertion(config.provinsi, config.mapel);
  const asasComp = getAsasComposition(config.jenjang, config.kelas);
  const btuRef = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
  const btuAutoActive = btuRef.isAutoIntegrated;

  const [driveSyncInfo, setDriveSyncInfo] = useState<{
    loading: boolean;
    message?: string;
  }>({ loading: false });
  const [copiedQuizKey, setCopiedQuizKey] = useState<string | null>(null);

  const onlineQuizList = Object.values(publishedQuizzes);

  const handleCopyQuizUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedQuizKey(key);
      setTimeout(() => setCopiedQuizKey(null), 2000);
    } catch {
      // Clipboard blocked in some browsers
    }
  };

  const handleCheckDriveCatalog = async () => {
    setDriveSyncInfo({ loading: true });
    try {
      const folderId = btuRef.subfolderUrl
        ? btuRef.subfolderUrl.split('/folders/')[1]
        : '1im355GYZfrBz9S8JuU_FHComBGGddG22';
      const res = await fetch(`/api/btu-catalog?folderId=${encodeURIComponent(folderId)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Gagal menyinkronkan Drive');
      setDriveSyncInfo({
        loading: false,
        message: `Terhubung ke Google Drive BTU (${json.count} file/folder ditemukan).`,
      });
    } catch (err) {
      setDriveSyncInfo({
        loading: false,
        message: err instanceof Error ? err.message : 'Gagal mengakses katalog Drive.',
      });
    }
  };

  const handleJenjangChange = (nextJenjang: Jenjang) => {
    const nextKelas = KELAS_BY_JENJANG[nextJenjang][0];
    const nextMapelList = MAPEL_BY_JENJANG[nextJenjang];
    const nextMapel = nextMapelList.includes(config.mapel)
      ? config.mapel
      : nextMapelList[0];
    onUpdateConfig({
      jenjang: nextJenjang,
      kelas: nextKelas,
      mapel: nextMapel,
    });
  };

  const modules: Array<{
    key: ModuleKey;
    title: string;
    subtitle: string;
    targetTab: 'prota' | 'uh' | 'uts' | 'asas';
    hasData: boolean;
  }> = [
    {
      key: 'perangkat',
      title: 'Generate Prota / Promes / RPP',
      subtitle: 'Prota otomatis, Promes Landscape Gasal & Genap, RPP Pembelajaran Mendalam + QR Video + LKPD',
      targetTab: 'prota',
      hasData: Boolean(workspace.perangkat),
    },
    {
      key: 'uh',
      title: 'Generate Asesmen UH 1–5',
      subtitle: '5 Paket Ulangan Harian (10 soal PG/paket), Kisi-Kisi Bloom Revisi, Kunci Jawaban',
      targetTab: 'uh',
      hasData: Boolean(workspace.uh),
    },
    {
      key: 'uts1',
      title: 'Generate UTS 1 (Gasal)',
      subtitle: `Materi Juli–September (${config.utsConfig.pg} PG, ${config.utsConfig.isian} Isian, ${config.utsConfig.uraian} Uraian) + Kisi-Kisi & Analisis`,
      targetTab: 'uts',
      hasData: Boolean(workspace.uts1),
    },
    {
      key: 'uts2',
      title: 'Generate UTS 2 (Genap)',
      subtitle: `Materi Januari–Maret (${config.utsConfig.pg} PG, ${config.utsConfig.isian} Isian, ${config.utsConfig.uraian} Uraian) + Kisi-Kisi & Analisis`,
      targetTab: 'uts',
      hasData: Boolean(workspace.uts2),
    },
    {
      key: 'asas1',
      title: 'Generate ASAS Sem 1 (Gasal)',
      subtitle: `Materi Juli–Desember (${asasComp.label}) + Kisi-Kisi & Pedoman Penskoran`,
      targetTab: 'asas',
      hasData: Boolean(workspace.asas1),
    },
    {
      key: 'asas2',
      title: 'Generate ASAS Sem 2 (Genap)',
      subtitle: `Materi Januari–Juni (${asasComp.label}) + Kisi-Kisi & Pedoman Penskoran`,
      targetTab: 'asas',
      hasData: Boolean(workspace.asas2),
    },
  ];

  const completedCount = modules.filter((m) => statuses[m.key] === 'done').length;
  const allModulesCompleted = completedCount === modules.length;

  return (
    <div className="space-y-6">
      {/* Main 2-column workspace: Quick Input Form (Left) + Module Generator Controls (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start no-print">
        {/* Left: Input Cepat & Identitas */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Input Cepat Perangkat Pembelajaran
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Cukup pilih Jenjang, Kelas, dan Mata Pelajaran. Sistem otomatis menyesuaikan Capaian Pembelajaran, regulasi acuan, dan komposisi asesmen.
            </p>
          </div>

          {/* Core 3+1 Quick Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jenjang Pendidikan
              </label>
              <select
                value={config.jenjang}
                onChange={(e) => handleJenjangChange(e.target.value as Jenjang)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {JENJANG_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kelas ({fase})
              </label>
              <select
                value={config.kelas}
                onChange={(e) => onUpdateConfig({ kelas: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {kelasList.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Provinsi
              </label>
              <select
                value={config.provinsi}
                onChange={(e) => onUpdateConfig({ provinsi: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {PROVINSI_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mata Pelajaran
              </label>
              <select
                value={config.mapel}
                onChange={(e) => onUpdateConfig({ mapel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {mapelList.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori / Rumpun Regulasi
              </label>
              <select
                value={config.kategori}
                onChange={(e) =>
                  onUpdateConfig({
                    kategori: e.target.value as TeacherConfig['kategori'],
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {KATEGORI_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active curriculum metadata line (unboxed, clean typographic separators) */}
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 space-y-1">
            <p>
              <span className="font-semibold text-slate-800">Rujukan Otomatis:</span>{' '}
              {regulasi.label}
              <span className="mx-2 text-slate-300">·</span>
              <span>{fase}</span>
              <span className="mx-2 text-slate-300">·</span>
              <span>Komposisi ASAS: {asasComp.label}</span>
            </p>
            {btuAutoActive && (
              <p className="text-teal-800 font-medium">
                Paduan BTU Google Drive Otomatis Aktif: {btuRef.pdfTitle || 'Buku Teks Utama Kemenag'} ({config.jenjang} Kelas {config.kelas}).
              </p>
            )}
            {koperasiActive && (
              <p className="text-teal-800 font-medium">
                Insersi Materi Koperasi aktif otomatis di dalam RPP (Provinsi Jawa Tengah — Mapel {config.mapel}).
              </p>
            )}
          </div>

          {/* BTU Kemenag Google Drive Automatic Integration (Al-Qur'an Hadis, Akidah Akhlak, Fikih, SKI, Bahasa Arab di MI, MTs, MA) */}
          {btuAutoActive && (
            <div className="border border-teal-200 rounded-lg p-4 bg-teal-50/40 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.padukanBtuDrive}
                    onChange={(e) =>
                      onUpdateConfig({ padukanBtuDrive: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <BookOpenCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    Otomatis Terpadukan dengan Buku Teks Utama (BTU) {config.mapel} {config.jenjang} — Google Drive
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {btuRef.pdfViewUrl && (
                    <a
                      href={btuRef.pdfViewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {btuRef.pdfTitle}
                    </a>
                  )}
                  <a
                    href={btuRef.rootFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Folder Utama BTU Drive
                  </a>
                  <button
                    type="button"
                    disabled={driveSyncInfo.loading}
                    onClick={handleCheckDriveCatalog}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium whitespace-nowrap"
                  >
                    {driveSyncInfo.loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Cek Katalog Drive
                  </button>
                </div>
              </div>

              {driveSyncInfo.message && (
                <p className="text-xs text-teal-700 font-medium">
                  {driveSyncInfo.message}
                </p>
              )}

              {config.padukanBtuDrive && btuRef.pdfTitle && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white border border-slate-200 rounded-lg p-3">
                  <div>
                    <p className="font-semibold text-slate-800 mb-1">
                      Bab Semester 1 Gasal ({btuRef.pdfTitle}):
                    </p>
                    <ol className="list-decimal pl-4 space-y-0.5 text-slate-600">
                      {btuRef.babGasal.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 mb-1">
                      Bab Semester 2 Genap ({btuRef.pdfTitle}):
                    </p>
                    <ol className="list-decimal pl-4 space-y-0.5 text-slate-600">
                      {btuRef.babGenap.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              {config.padukanBtuDrive && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Penyesuaian / Tambahan Bab dari Buku BTU Drive (Opsional)
                  </label>
                  <input
                    type="text"
                    value={config.btuCatatanBab}
                    onChange={(e) => onUpdateConfig({ btuCatatanBab: e.target.value })}
                    placeholder={`Misal: Fokuskan Bab 1–4 ${btuRef.pdfTitle || config.mapel} di Semester Gasal...`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}
            </div>
          )}

          {/* Schedule & UTS Config */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jam / Minggu (JP)
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={config.jamPerMinggu}
                onChange={(e) =>
                  onUpdateConfig({
                    jamPerMinggu: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Minggu Efektif Sem 1
              </label>
              <input
                type="number"
                min={8}
                max={24}
                value={config.mingguEfektifSem1}
                onChange={(e) =>
                  onUpdateConfig({
                    mingguEfektifSem1: Math.max(8, Number(e.target.value) || 18),
                  })
                }
                className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Minggu Efektif Sem 2
              </label>
              <input
                type="number"
                min={8}
                max={24}
                value={config.mingguEfektifSem2}
                onChange={(e) =>
                  onUpdateConfig({
                    mingguEfektifSem2: Math.max(8, Number(e.target.value) || 18),
                  })
                }
                className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                KKM / KKTP
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={config.kkm}
                onChange={(e) =>
                  onUpdateConfig({ kkm: Math.max(50, Math.min(100, Number(e.target.value) || 75)) })
                }
                className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Optional UTS question shape override */}
          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Pengaturan Bentuk & Jumlah Soal UTS (Standar: 20 PG)
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Jumlah PG</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={config.utsConfig.pg}
                  onChange={(e) =>
                    onUpdateConfig({
                      utsConfig: {
                        ...config.utsConfig,
                        pg: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Jumlah Isian</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={config.utsConfig.isian}
                  onChange={(e) =>
                    onUpdateConfig({
                      utsConfig: {
                        ...config.utsConfig,
                        isian: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Jumlah Uraian</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={config.utsConfig.uraian}
                  onChange={(e) =>
                    onUpdateConfig({
                      utsConfig: {
                        ...config.utsConfig,
                        uraian: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Institutional Default Data (editable) */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Identitas Satuan Pendidikan & Pengesahan (Tampil di Prota, Promes, & Setiap RPP)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  value={config.namaSekolah}
                  onChange={(e) => onUpdateConfig({ namaSekolah: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tahun Ajaran
                </label>
                <input
                  type="text"
                  value={config.tahunAjaran}
                  onChange={(e) => onUpdateConfig({ tahunAjaran: e.target.value })}
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kepala Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  value={config.kepalaSekolah}
                  onChange={(e) => onUpdateConfig({ kepalaSekolah: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  NIP Kepala Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  value={config.nipKepalaSekolah}
                  onChange={(e) => onUpdateConfig({ nipKepalaSekolah: e.target.value })}
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Guru Pengampu
                </label>
                <input
                  type="text"
                  value={config.namaGuru}
                  onChange={(e) => onUpdateConfig({ namaGuru: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  NIP Guru
                </label>
                <input
                  type="text"
                  value={config.nipGuru}
                  onChange={(e) => onUpdateConfig({ nipGuru: e.target.value })}
                  className="w-full font-mono-tabular rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kota / Kabupaten
                </label>
                <input
                  type="text"
                  value={config.kota}
                  onChange={(e) => onUpdateConfig({ kota: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan Tambahan Opsional (Fokus Materi / Konteks Lokal)
                </label>
                <input
                  type="text"
                  value={config.catatanOpsional}
                  onChange={(e) => onUpdateConfig({ catatanOpsional: e.target.value })}
                  placeholder="Misal: Penekanan praktik keseharian di lingkungan madrasah..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Modular Generator Panel */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-slate-900 text-white rounded-xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Panel Generator Per Modul
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Jalankan per modul agar cepat, stabil, dan hemat kuota API. Modul yang selesai otomatis tersimpan.
                </p>
              </div>
              <span className="font-mono-tabular text-sm font-semibold text-teal-300 whitespace-nowrap">
                {completedCount}/6 Selesai
              </span>
            </div>

            {batchProgress && (
              <div className="mt-4 bg-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between text-xs text-slate-200 mb-1.5">
                  <span>{batchProgress.currentStep}</span>
                  <span className="font-mono-tabular font-semibold">{batchProgress.percent}%</span>
                </div>
                <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-400 transition-all duration-300"
                    style={{ width: `${batchProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={Boolean(batchProgress?.active)}
                onClick={onGenerateAllSequential}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {batchProgress?.active ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Memproses Bertahap...
                  </>
                ) : (
                  <>
                    {allModulesCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      Generate Semua Bertahap
                      {allModulesCompleted ? ' — Selesai Semua' : ''}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onResetWorkspace}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Hasil
              </button>
            </div>
          </div>

          {/* Individual Module Buttons */}
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {modules.map((mod) => {
              const status = statuses[mod.key];
              const meta = STATUS_META[status];
              const StatusIcon = meta.Icon;
              const errMsg = errors[mod.key];

              return (
                <div key={mod.key} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium mb-0.5">
                        <StatusIcon
                          className={`w-3.5 h-3.5 shrink-0 ${meta.colorClass} ${
                            status === 'loading' ? 'animate-spin' : ''
                          }`}
                        />
                        <span className={meta.colorClass}>{meta.label}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{mod.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {mod.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={status === 'loading' || Boolean(batchProgress?.active)}
                        onClick={() => onGenerateModule(mod.key)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          mod.hasData
                            ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        } disabled:opacity-50`}
                      >
                        {status === 'loading'
                          ? 'Memproses...'
                          : mod.hasData
                            ? 'Generate Ulang'
                            : 'Generate'}
                      </button>

                      {mod.hasData && (
                        <div className="flex flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() => onNavigateTab(mod.targetTab)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                          >
                            Buka Hasil
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          {mod.targetTab !== 'prota' && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenOnlineQuiz(
                                  mod.targetTab as 'uh' | 'uts' | 'asas',
                                  mod.key === 'uh'
                                    ? 'uh1'
                                    : (mod.key as ExamAnalysisKey),
                                )
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-teal-700 whitespace-nowrap"
                            >
                              <Laptop className="w-3 h-3" />
                              Soal Online
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {errMsg && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                      {errMsg}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Complete Package Export Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Ekspor Paket Perangkat Lengkap
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-3">
              Menggabungkan semua modul yang sudah selesai ke format A4 (margin 2 cm, Promes Landscape).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={completedCount === 0}
                onClick={onExportFullDocx}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                Unduh Paket Lengkap (.DOCX)
              </button>
              <button
                type="button"
                disabled={completedCount === 0}
                onClick={() => onExportFullMarkdown('md')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Unduh .MD
              </button>
              <button
                type="button"
                disabled={completedCount === 0}
                onClick={() => onExportFullMarkdown('txt')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Unduh .TXT
              </button>
            </div>
          </div>

          {/* Ready-to-use Online Quizzes generated automatically from existing exams */}
          {onlineQuizList.length > 0 && (
            <div className="bg-white border border-teal-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <Laptop className="w-4 h-4 text-teal-700" />
                    Soal Online Siswa Siap Pakai ({onlineQuizList.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Otomatis dibuat dari seluruh soal UH, UTS, dan ASAS lengkap dengan QR Barcode cetak.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('kumpulan-barcode-section')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap shrink-0"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Lihat Semua Barcode
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    Domain Link & QR Barcode Siswa (Shared App URL Otomatis):
                  </span>
                  {customPublicOrigin && (
                    <button
                      type="button"
                      onClick={() => onUpdatePublicOrigin('')}
                      className="text-teal-700 hover:text-teal-800 font-medium"
                    >
                      Reset Otomatis
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={customPublicOrigin}
                  onChange={(e) => onUpdatePublicOrigin(e.target.value)}
                  placeholder={resolvedPublicOrigin}
                  className="w-full font-mono-tabular rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <p className="text-[11px] text-slate-600 leading-snug">
                  Barcode otomatis memakai URL Shared App (<span className="font-mono-tabular">{resolvedPublicOrigin}</span>) tanpa login/Drive untuk siswa (maksimal 2x pengisian per siswa per jenis soal). Agar siswa bisa langsung mengakses link dari HP tanpa hambatan, aktifkan tombol <strong>Share App</strong> di bilah atas Google AI Studio (pilih akses publik / siapa saja yang memiliki tautan).
                </p>
              </div>

              {cloudSyncState.status === 'needs-auth' && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="text-amber-900 space-y-0.5">
                    <p className="font-semibold">
                      Belum Sinkron Cloud — Agar QR Barcode Bisa Discan HP Siswa Tanpa Error
                    </p>
                    <p className="text-[11px] text-amber-800">
                      Masuk dengan Akun Google Guru agar seluruh link & barcode tersimpan permanen di Cloud Firestore dan tidak pernah kadaluarsa saat dibuka siswa.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onGoogleSignIn}
                    className="px-3 py-1.5 bg-amber-900 hover:bg-amber-950 disabled:opacity-50 text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    {authLoading ? 'Memproses...' : 'Masuk Google & Sinkronkan'}
                  </button>
                </div>
              )}

              {cloudSyncState.status === 'syncing' && (
                <div className="bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-xs text-teal-800 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Menyinkronkan soal & QR barcode ke Cloud Firestore...</span>
                </div>
              )}

              {cloudSyncState.status === 'synced' && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {cloudSyncState.syncedCount}/{cloudSyncState.totalCount} Paket Soal Tersinkron Permanen ke Cloud — Siap Discan HP Siswa
                  </span>
                  <button
                    type="button"
                    onClick={onRetryCloudSync}
                    className="text-emerald-900 hover:underline font-semibold"
                  >
                    Sinkronkan Ulang
                  </button>
                </div>
              )}

              {cloudSyncState.status === 'error' && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
                  <span>{cloudSyncState.error || 'Sebagian paket soal gagal tersinkron ke Cloud.'}</span>
                  <button
                    type="button"
                    onClick={onRetryCloudSync}
                    className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded whitespace-nowrap"
                  >
                    Coba Sinkron Lagi
                  </button>
                </div>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {onlineQuizList.map((qz) => (
                  <div
                    key={qz.examKey}
                    className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{qz.label}</p>
                      <p className="text-slate-500 font-mono-tabular">{qz.count} Soal</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenOnlineQuiz(qz.tab, qz.examKey)}
                        className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-medium whitespace-nowrap"
                      >
                        Kerjakan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyQuizUrl(qz.url, qz.examKey)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded font-medium whitespace-nowrap"
                      >
                        {copiedQuizKey === qz.examKey ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-700" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Salin Link
                          </>
                        )}
                      </button>
                      <a
                        href={qz.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded font-medium whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Link Siswa
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Teacher Google Account Student Score Recap */}
      <TeacherRecapPanel
        teacherUser={teacherUser}
        authLoading={authLoading}
        authError={authError}
        recapRows={recapRows}
        recapLoading={recapLoading}
        recapError={recapError}
        lastSyncedAt={lastSyncedAt}
        onSignIn={onGoogleSignIn}
        onSignOut={onGoogleSignOut}
        onRefreshRecap={onRefreshRecap}
      />

      {/* Final Printable Sheet: Collection of All Quiz QR Barcodes */}
      <BarcodeCollectionSheet
        config={config}
        quizzes={onlineQuizList}
        onExportBarcodesDocx={onExportBarcodesDocx}
        cloudSyncState={cloudSyncState}
        authLoading={authLoading}
        onGoogleSignIn={onGoogleSignIn}
        onRetryCloudSync={onRetryCloudSync}
      />
    </div>
  );
};
