import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AlertTriangle, FileDown, Loader2, LogIn, RefreshCw, UserCheck, X } from 'lucide-react';
import {
  AssessmentView,
  type PublishedQuizSummary,
} from './components/AssessmentView';
import { InputGeneratorTab } from './components/InputGeneratorTab';
import { OnlineQuizRunner } from './components/OnlineQuizRunner';
import { PerangkatTab } from './components/PerangkatTab';
import {
  DEFAULT_TEACHER_CONFIG,
  createInitialAnalysisMap,
} from './data/curriculum';
import { isBtuAutoIntegrated } from './data/btuDriveReferences';
import { auth, googleProvider } from './firebase';
import {
  fetchQuizFromFirestore,
  loadTeacherRecap,
  syncQuizToFirestore,
  upsertTeacherProfile,
} from './services/firebaseQuizService';
import {
  generateAsasModule,
  generatePerangkatModule,
  generateUhModule,
  generateUtsModule,
  recalculateProtaAndPromes,
} from './services/generatorService';
import type {
  CloudSyncState,
  ExamAnalysisKey,
  ModuleKey,
  ModuleStatus,
  OnlineQuizSubmission,
  ProtaItem,
  PublishedQuizData,
  RppItem,
  StudentScoreRow,
  TeacherConfig,
  TeacherRecapRow,
  WorkspaceState,
} from './types';
import { type DocxExportTarget, exportWorkspaceToDocx } from './utils/exportDocx';
import { exportWorkspaceToMarkdown } from './utils/exportText';
import {
  buildQuizUrl,
  encodeAnswerKeyToken,
  getSavedPublicOrigin,
  pickHighestRecapRows,
  setSavedPublicOrigin,
  stableQuizId,
  toPublicAppOrigin,
} from './utils/quizId';

const STORAGE_KEY = 'guruautokit_workspace_v1';

type MainTab = 'input' | 'prota' | 'uh' | 'uts' | 'asas';

function loadInitialWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
      const mergedJenjang = parsed.config?.jenjang ?? DEFAULT_TEACHER_CONFIG.jenjang;
      const mergedMapel = parsed.config?.mapel ?? DEFAULT_TEACHER_CONFIG.mapel;
      return {
        config: {
          ...DEFAULT_TEACHER_CONFIG,
          ...(parsed.config ?? {}),
          padukanBtuDrive: isBtuAutoIntegrated(mergedJenjang, mergedMapel)
            ? (parsed.config?.padukanBtuDrive ?? true)
            : false,
          btuCatatanBab: parsed.config?.btuCatatanBab ?? '',
          utsConfig: {
            ...DEFAULT_TEACHER_CONFIG.utsConfig,
            ...(parsed.config?.utsConfig ?? {}),
          },
        },
        perangkat: parsed.perangkat ?? null,
        uh: parsed.uh ?? null,
        uts1: parsed.uts1 ?? null,
        uts2: parsed.uts2 ?? null,
        asas1: parsed.asas1 ?? null,
        asas2: parsed.asas2 ?? null,
        analisisNilai: {
          ...createInitialAnalysisMap(),
          ...(parsed.analisisNilai ?? {}),
        },
        hasDownloaded: Boolean(parsed.hasDownloaded),
      };
    }
  } catch {
    // Fallback to clean defaults
  }

  return {
    config: DEFAULT_TEACHER_CONFIG,
    perangkat: null,
    uh: null,
    uts1: null,
    uts2: null,
    asas1: null,
    asas2: null,
    analisisNilai: createInitialAnalysisMap(),
    hasDownloaded: false,
  };
}

export default function App() {
  const [quizIdParam] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('quiz');
    return q && q.trim() ? q.trim() : null;
  });
  const [answerTokenParam] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const ak = params.get('ak');
    return ak && ak.trim() ? ak.trim() : null;
  });
  const [customPublicOrigin, setCustomPublicOrigin] = useState<string>(getSavedPublicOrigin);
  const [remoteQuiz, setRemoteQuiz] = useState<PublishedQuizData | null>(null);
  const [remoteQuizLoading, setRemoteQuizLoading] = useState<boolean>(Boolean(quizIdParam));
  const [remoteQuizError, setRemoteQuizError] = useState<string | null>(null);
  const [quizRetryNonce, setQuizRetryNonce] = useState<number>(0);

  const [workspace, setWorkspace] = useState<WorkspaceState>(loadInitialWorkspace);
  const workspaceRef = useRef<WorkspaceState>(workspace);
  workspaceRef.current = workspace;
  const [activeTab, setActiveTab] = useState<MainTab>('input');
  const [loadingMap, setLoadingMap] = useState<Record<ModuleKey, boolean>>({
    perangkat: false,
    uh: false,
    uts1: false,
    uts2: false,
    asas1: false,
    asas2: false,
  });
  const [errors, setErrors] = useState<Record<ModuleKey, string | null>>({
    perangkat: null,
    uh: null,
    uts1: null,
    uts2: null,
    asas1: null,
    asas2: null,
  });
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    active: boolean;
    currentStep: string;
    percent: number;
  } | null>(null);
  const [publishedQuizzes, setPublishedQuizzes] = useState<
    Record<string, PublishedQuizSummary>
  >({});
  const [focusTarget, setFocusTarget] = useState<{
    section: 'soal' | 'online';
    examKey?: ExamAnalysisKey;
    nonce: number;
  } | null>(null);

  // Firebase Google Auth & Teacher Recap state
  const [teacherUser, setTeacherUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [recapRows, setRecapRows] = useState<TeacherRecapRow[]>([]);
  const [recapLoading, setRecapLoading] = useState<boolean>(false);
  const [recapError, setRecapError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>({
    status: 'idle',
    syncedCount: 0,
    totalCount: 0,
  });
  const [syncNonce, setSyncNonce] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setTeacherUser(user);
      if (!user) {
        setRecapRows([]);
        setRecapError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!quizIdParam) return;
    let active = true;
    setRemoteQuizLoading(true);
    setRemoteQuizError(null);
    (async () => {
      try {
        let loadedQuiz: PublishedQuizData | null = null;

        try {
          const res = await fetch(`/api/quiz/${encodeURIComponent(quizIdParam)}`);
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const json = (await res.json()) as Partial<PublishedQuizData>;
            if (json && Array.isArray(json.soal) && json.soal.length > 0) {
              loadedQuiz = json as PublishedQuizData;
            }
          }
        } catch {
          // Non-fatal: always continue to Firestore fallback
        }

        if (!loadedQuiz) {
          loadedQuiz = await fetchQuizFromFirestore(quizIdParam);
        }

        if (loadedQuiz && active) {
          setRemoteQuiz(loadedQuiz);
          return;
        }

        throw new Error(
          'Link soal online belum tersedia di server atau belum tersinkron ke Cloud. Pastikan guru sudah klik "Masuk Google" di GuruAutoKit agar barcode tersinkron permanen ke Cloud dan mengaktifkan Share App, lalu klik Coba Muat Ulang.',
        );
      } catch (err) {
        if (active) {
          const rawMsg = err instanceof Error ? err.message : 'Gagal memuat soal online.';
          setRemoteQuizError(
            rawMsg.startsWith('{')
              ? 'Gagal terhubung ke basis data soal online. Periksa koneksi internet Anda lalu klik Coba Muat Ulang.'
              : rawMsg,
          );
        }
      } finally {
        if (active) {
          setRemoteQuizLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [quizIdParam, quizRetryNonce]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota warnings
    }
  }, [workspace]);

  const statuses: Record<ModuleKey, ModuleStatus> = useMemo(
    () => ({
      perangkat: loadingMap.perangkat
        ? 'loading'
        : errors.perangkat
          ? 'error'
          : workspace.perangkat
            ? 'done'
            : 'idle',
      uh: loadingMap.uh
        ? 'loading'
        : errors.uh
          ? 'error'
          : workspace.uh
            ? 'done'
            : 'idle',
      uts1: loadingMap.uts1
        ? 'loading'
        : errors.uts1
          ? 'error'
          : workspace.uts1
            ? 'done'
            : 'idle',
      uts2: loadingMap.uts2
        ? 'loading'
        : errors.uts2
          ? 'error'
          : workspace.uts2
            ? 'done'
            : 'idle',
      asas1: loadingMap.asas1
        ? 'loading'
        : errors.asas1
          ? 'error'
          : workspace.asas1
            ? 'done'
            : 'idle',
      asas2: loadingMap.asas2
        ? 'loading'
        : errors.asas2
          ? 'error'
          : workspace.asas2
            ? 'done'
            : 'idle',
    }),
    [loadingMap, errors, workspace],
  );

  const handleUpdateConfig = useCallback((patch: Partial<TeacherConfig>) => {
    const current = workspaceRef.current;
    const nextKelas = patch.kelas ?? current.config.kelas;
    const nextMapel = patch.mapel ?? current.config.mapel;
    const nextJenjang = patch.jenjang ?? current.config.jenjang;
    const classOrSubjectChanged =
      nextKelas !== current.config.kelas ||
      nextMapel !== current.config.mapel ||
      nextJenjang !== current.config.jenjang;
    const hasGeneratedAny = Boolean(
      current.perangkat ||
        current.uh ||
        current.uts1 ||
        current.uts2 ||
        current.asas1 ||
        current.asas2,
    );
    const shouldAutoReset = Boolean(
      current.hasDownloaded && classOrSubjectChanged && hasGeneratedAny,
    );

    if (shouldAutoReset) {
      setErrors({
        perangkat: null,
        uh: null,
        uts1: null,
        uts2: null,
        asas1: null,
        asas2: null,
      });
      setPublishedQuizzes({});
      setGlobalNotice(
        `Hasil perangkat sebelumnya sudah diunduh, sehingga modul otomatis direset untuk ${nextJenjang} Kelas ${nextKelas} — ${nextMapel}.`,
      );
    }

    setWorkspace((prev) => {
      const nextConfig: TeacherConfig = { ...prev.config, ...patch };
      if (
        (patch.jenjang !== undefined || patch.mapel !== undefined) &&
        patch.padukanBtuDrive === undefined
      ) {
        nextConfig.padukanBtuDrive = isBtuAutoIntegrated(
          nextConfig.jenjang,
          nextConfig.mapel,
        );
      }

      if (shouldAutoReset) {
        return {
          config: nextConfig,
          perangkat: null,
          uh: null,
          uts1: null,
          uts2: null,
          asas1: null,
          asas2: null,
          analisisNilai: createInitialAnalysisMap(),
          hasDownloaded: false,
        };
      }

      let nextPerangkat = prev.perangkat;

      const scheduleChanged =
        patch.jamPerMinggu !== undefined ||
        patch.mingguEfektifSem1 !== undefined ||
        patch.mingguEfektifSem2 !== undefined;

      if (scheduleChanged && prev.perangkat) {
        const recalc = recalculateProtaAndPromes(
          prev.perangkat.prota,
          prev.perangkat.rppList,
          nextConfig,
        );
        nextPerangkat = {
          ...prev.perangkat,
          prota: recalc.prota,
          promes: recalc.promes,
          rppList: recalc.rppList,
        };
      }

      return {
        ...prev,
        config: nextConfig,
        perangkat: nextPerangkat,
      };
    });
  }, []);

  const handleUpdateProtaItem = useCallback(
    (id: string, patch: Partial<ProtaItem>) => {
      setWorkspace((prev) => {
        if (!prev.perangkat) return prev;
        const updatedItems = prev.perangkat.prota.items.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        );
        const recalc = recalculateProtaAndPromes(
          { ...prev.perangkat.prota, items: updatedItems },
          prev.perangkat.rppList,
          prev.config,
        );
        return {
          ...prev,
          perangkat: {
            ...prev.perangkat,
            prota: recalc.prota,
            promes: recalc.promes,
            rppList: recalc.rppList,
          },
        };
      });
    },
    [],
  );

  const handleUpdateRppItem = useCallback((id: string, patch: Partial<RppItem>) => {
    setWorkspace((prev) => {
      if (!prev.perangkat) return prev;
      return {
        ...prev,
        perangkat: {
          ...prev.perangkat,
          rppList: prev.perangkat.rppList.map((r) =>
            r.id === id ? { ...r, ...patch } : r,
          ),
        },
      };
    });
  }, []);

  const handleUpdateAnalysisRows = useCallback(
    (key: ExamAnalysisKey, rows: StudentScoreRow[]) => {
      setWorkspace((prev) => ({
        ...prev,
        analisisNilai: {
          ...prev.analisisNilai,
          [key]: rows,
        },
      }));
    },
    [],
  );

  const runModuleGeneration = useCallback(
    async (
      key: ModuleKey,
      overridePerangkat?: WorkspaceState['perangkat'],
    ): Promise<WorkspaceState['perangkat'] | null> => {
      setLoadingMap((prev) => ({ ...prev, [key]: true }));
      setErrors((prev) => ({ ...prev, [key]: null }));
      setGlobalNotice(null);

      try {
        const cfg = workspace.config;
        const currentProta = (overridePerangkat ?? workspace.perangkat)?.prota ?? null;

        if (key === 'perangkat') {
          const result = await generatePerangkatModule(cfg);
          setWorkspace((prev) => ({ ...prev, perangkat: result, hasDownloaded: false }));
          return result;
        }
        if (key === 'uh') {
          const result = await generateUhModule(cfg, currentProta);
          setWorkspace((prev) => ({ ...prev, uh: result, hasDownloaded: false }));
          return overridePerangkat ?? workspace.perangkat;
        }
        if (key === 'uts1') {
          const result = await generateUtsModule(1, cfg, currentProta);
          setWorkspace((prev) => ({ ...prev, uts1: result, hasDownloaded: false }));
          return overridePerangkat ?? workspace.perangkat;
        }
        if (key === 'uts2') {
          const result = await generateUtsModule(2, cfg, currentProta);
          setWorkspace((prev) => ({ ...prev, uts2: result, hasDownloaded: false }));
          return overridePerangkat ?? workspace.perangkat;
        }
        if (key === 'asas1') {
          const result = await generateAsasModule(1, cfg, currentProta);
          setWorkspace((prev) => ({ ...prev, asas1: result, hasDownloaded: false }));
          return overridePerangkat ?? workspace.perangkat;
        }
        if (key === 'asas2') {
          const result = await generateAsasModule(2, cfg, currentProta);
          setWorkspace((prev) => ({ ...prev, asas2: result, hasDownloaded: false }));
          return overridePerangkat ?? workspace.perangkat;
        }
        return null;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat generate modul.';
        setErrors((prev) => ({ ...prev, [key]: msg }));
        throw err;
      } finally {
        setLoadingMap((prev) => ({ ...prev, [key]: false }));
      }
    },
    [workspace.config, workspace.perangkat],
  );

  const handleGenerateModule = useCallback(
    async (key: ModuleKey) => {
      try {
        await runModuleGeneration(key);
      } catch {
        // Error captured in errors[key]
      }
    },
    [runModuleGeneration],
  );

  const handleGenerateAllSequential = useCallback(async () => {
    const order: Array<{ key: ModuleKey; label: string; isDone: boolean }> = [
      { key: 'perangkat', label: 'Prota, Promes & RPP', isDone: Boolean(workspace.perangkat) },
      { key: 'uh', label: 'Ulangan Harian 1–5', isDone: Boolean(workspace.uh) },
      { key: 'uts1', label: 'UTS 1 (Gasal)', isDone: Boolean(workspace.uts1) },
      { key: 'uts2', label: 'UTS 2 (Genap)', isDone: Boolean(workspace.uts2) },
      { key: 'asas1', label: 'ASAS Sem 1 (Gasal)', isDone: Boolean(workspace.asas1) },
      { key: 'asas2', label: 'ASAS Sem 2 (Genap)', isDone: Boolean(workspace.asas2) },
    ];

    const pending = order.filter((o) => !o.isDone);
    if (pending.length === 0) {
      setGlobalNotice('Seluruh 6 modul sudah selesai digenerate dan tersimpan.');
      return;
    }

    let latestPerangkat = workspace.perangkat;
    for (let i = 0; i < pending.length; i++) {
      const step = pending[i];
      const pct = Math.round((i / pending.length) * 100);
      setBatchProgress({
        active: true,
        currentStep: `Memproses ${step.label} (${i + 1}/${pending.length})...`,
        percent: pct,
      });

      try {
        latestPerangkat = await runModuleGeneration(step.key, latestPerangkat);
        if (i < pending.length - 1) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      } catch {
        setBatchProgress(null);
        return;
      }
    }

    setBatchProgress({
      active: false,
      currentStep: 'Seluruh modul selesai (100%)',
      percent: 100,
    });
    setTimeout(() => setBatchProgress(null), 3500);
  }, [workspace, runModuleGeneration]);

  const handleExportDocx = useCallback(
    async (target: DocxExportTarget) => {
      try {
        setGlobalNotice(null);
        const quizLinks: Record<string, string> = {};
        for (const [k, v] of Object.entries(publishedQuizzes)) {
          quizLinks[k] = v.url;
        }
        await exportWorkspaceToDocx(workspace, target, quizLinks);
        setWorkspace((prev) => ({ ...prev, hasDownloaded: true }));
      } catch (err) {
        setGlobalNotice(
          err instanceof Error ? err.message : 'Gagal mengekspor dokumen DOCX.',
        );
      }
    },
    [workspace, publishedQuizzes],
  );

  const handleExportMarkdown = useCallback(
    (fmt: 'md' | 'txt') => {
      try {
        setGlobalNotice(null);
        exportWorkspaceToMarkdown(workspace, fmt);
        setWorkspace((prev) => ({ ...prev, hasDownloaded: true }));
      } catch (err) {
        setGlobalNotice(
          err instanceof Error ? err.message : 'Gagal mengekspor file teks.',
        );
      }
    },
    [workspace],
  );

  const handleResetWorkspace = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      perangkat: null,
      uh: null,
      uts1: null,
      uts2: null,
      asas1: null,
      asas2: null,
      hasDownloaded: false,
    }));
    setErrors({
      perangkat: null,
      uh: null,
      uts1: null,
      uts2: null,
      asas1: null,
      asas2: null,
    });
    setPublishedQuizzes({});
    setGlobalNotice(null);
  }, []);

  const handleOpenOnlineQuiz = useCallback(
    (tab: 'uh' | 'uts' | 'asas', examKey?: ExamAnalysisKey) => {
      setFocusTarget({ section: 'online', examKey, nonce: Date.now() });
      setActiveTab(tab);
    },
    [],
  );

  const handleOpenBarcodeSheet = useCallback(() => {
    setActiveTab('input');
    setTimeout(() => {
      document
        .getElementById('kumpulan-barcode-section')
        ?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  }, []);

  const handleJumpToRecap = useCallback(() => {
    setActiveTab('input');
    setTimeout(() => {
      document
        .getElementById('rekap-nilai-google-section')
        ?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        await upsertTeacherProfile(cred.user, workspace.config.namaSekolah);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.',
      );
    } finally {
      setAuthLoading(false);
    }
  }, [workspace.config.namaSekolah]);

  const handleGoogleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign out failures
    }
  }, []);

  const handleQuizPublishedManual = useCallback(
    (
      tab: 'uh' | 'uts' | 'asas',
      label: string,
      count: number,
      examKey: ExamAnalysisKey,
      info: { quizId: string; url: string },
    ) => {
      setPublishedQuizzes((prev) => ({
        ...prev,
        [examKey]: {
          quizId: info.quizId,
          url: info.url,
          label,
          examKey,
          tab,
          count,
        },
      }));
    },
    [],
  );

  const hasAnyModule = Boolean(
    workspace.perangkat ||
      workspace.uh ||
      workspace.uts1 ||
      workspace.uts2 ||
      workspace.asas1 ||
      workspace.asas2,
  );

  const navItems: Array<{ id: MainTab; label: string }> = [
    { id: 'input', label: 'Input & Generator' },
    { id: 'prota', label: 'Prota, Promes, RPP' },
    { id: 'uh', label: 'Ulangan Harian' },
    { id: 'uts', label: 'UTS (Gasal & Genap)' },
    { id: 'asas', label: 'ASAS (Gasal & Genap)' },
  ];

  const uhViewModels = useMemo(() => {
    if (!workspace.uh) return [];
    const keys: ExamAnalysisKey[] = ['uh1', 'uh2', 'uh3', 'uh4', 'uh5'];
    return workspace.uh.packages.map((pkg, idx) => ({
      key: keys[idx] ?? 'uh1',
      label: `UH ${pkg.urutan}`,
      judul: pkg.judul,
      subtitle: `Semester ${pkg.semester === 1 ? 'Gasal' : 'Genap'} — ${pkg.materiPokok}`,
      kisiKisi: pkg.kisiKisi,
      soal: pkg.soal,
    }));
  }, [workspace.uh]);

  const utsViewModels = useMemo(() => {
    const list = [];
    if (workspace.uts1) {
      list.push({
        key: 'uts1' as ExamAnalysisKey,
        label: 'UTS 1 (Gasal)',
        judul: workspace.uts1.judul,
        subtitle: `Cakupan Bulan: ${workspace.uts1.cakupanBulan}`,
        kisiKisi: workspace.uts1.kisiKisi,
        soal: workspace.uts1.soal,
        analisisRingkas: workspace.uts1.analisisSoalRingkas,
      });
    }
    if (workspace.uts2) {
      list.push({
        key: 'uts2' as ExamAnalysisKey,
        label: 'UTS 2 (Genap)',
        judul: workspace.uts2.judul,
        subtitle: `Cakupan Bulan: ${workspace.uts2.cakupanBulan}`,
        kisiKisi: workspace.uts2.kisiKisi,
        soal: workspace.uts2.soal,
        analisisRingkas: workspace.uts2.analisisSoalRingkas,
      });
    }
    return list;
  }, [workspace.uts1, workspace.uts2]);

  const asasViewModels = useMemo(() => {
    const list = [];
    if (workspace.asas1) {
      list.push({
        key: 'asas1' as ExamAnalysisKey,
        label: 'ASAS 1 (Gasal)',
        judul: workspace.asas1.judul,
        subtitle: `Cakupan: ${workspace.asas1.cakupanBulan} · ${workspace.asas1.komposisiLabel}`,
        kisiKisi: workspace.asas1.kisiKisi,
        soal: workspace.asas1.soal,
        pedomanUmum: workspace.asas1.pedomanPenskoranUmum,
      });
    }
    if (workspace.asas2) {
      list.push({
        key: 'asas2' as ExamAnalysisKey,
        label: 'ASAS 2 (Genap)',
        judul: workspace.asas2.judul,
        subtitle: `Cakupan: ${workspace.asas2.cakupanBulan} · ${workspace.asas2.komposisiLabel}`,
        kisiKisi: workspace.asas2.kisiKisi,
        soal: workspace.asas2.soal,
        pedomanUmum: workspace.asas2.pedomanPenskoranUmum,
      });
    }
    return list;
  }, [workspace.asas1, workspace.asas2]);

  // Auto-publish all generated assessment packages so Soal Online Siswa links & QR barcodes are always ready
  useEffect(() => {
    if (quizIdParam) return;
    const allTargets: Array<{
      tab: 'uh' | 'uts' | 'asas';
      key: ExamAnalysisKey;
      label: string;
      judul: string;
      subtitle: string;
      soal: NonNullable<WorkspaceState['uts1']>['soal'];
    }> = [
      ...uhViewModels.map((p) => ({
        tab: 'uh' as const,
        key: p.key,
        label: p.label,
        judul: p.judul,
        subtitle: p.subtitle,
        soal: p.soal,
      })),
      ...utsViewModels.map((p) => ({
        tab: 'uts' as const,
        key: p.key,
        label: p.label,
        judul: p.judul,
        subtitle: p.subtitle,
        soal: p.soal,
      })),
      ...asasViewModels.map((p) => ({
        tab: 'asas' as const,
        key: p.key,
        label: p.label,
        judul: p.judul,
        subtitle: p.subtitle,
        soal: p.soal,
      })),
    ];

    if (allTargets.length === 0) {
      setPublishedQuizzes({});
      setCloudSyncState({ status: 'idle', syncedCount: 0, totalCount: 0 });
      return;
    }

    let cancelled = false;
    const isVerifiedTeacher = Boolean(teacherUser && teacherUser.emailVerified);
    const publicOrigin = toPublicAppOrigin();
    const currentOrigin =
      typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : '';
    const shouldMirrorToPublic = Boolean(
      publicOrigin && currentOrigin && publicOrigin !== currentOrigin && /^https?:\/\//i.test(publicOrigin),
    );

    if (isVerifiedTeacher) {
      setCloudSyncState({
        status: 'syncing',
        syncedCount: 0,
        totalCount: allTargets.length,
      });
    } else {
      setCloudSyncState({
        status: 'needs-auth',
        syncedCount: 0,
        totalCount: allTargets.length,
      });
    }

    (async () => {
      const nextMap: Record<string, PublishedQuizSummary> = {};
      let syncedCount = 0;
      let firstSyncError: string | undefined;

      await Promise.all(
        allTargets.map(async (item) => {
          if (!item.soal || item.soal.length === 0) return;
          const quizId = stableQuizId(
            item.key,
            item.judul,
            item.soal[0]?.pertanyaan || '',
            item.soal.length,
          );
          const quizUrlClean = buildQuizUrl(quizId);
          const payload = {
            quizId,
            teacherUid: teacherUser?.uid,
            examKey: item.key,
            judul: item.judul,
            subtitle: item.subtitle,
            namaSekolah: workspace.config.namaSekolah,
            mapel: workspace.config.mapel,
            kelas: workspace.config.kelas,
            tahunAjaran: workspace.config.tahunAjaran,
            kkm: workspace.config.kkm,
            soal: item.soal,
          };

          const token = encodeAnswerKeyToken(quizId, item.soal);
          nextMap[item.key] = {
            quizId,
            url: buildQuizUrl(quizId, token),
            label: item.label,
            examKey: item.key,
            tab: item.tab,
            count: item.soal.length,
          };

          try {
            const res = await fetch('/api/quiz/publish', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            if (res.ok) {
              const json = await res.json();
              const finalId = String(json.quizId || quizId);
              const finalToken = encodeAnswerKeyToken(finalId, item.soal);
              nextMap[item.key] = {
                quizId: finalId,
                url: buildQuizUrl(finalId, finalToken),
                label: item.label,
                examKey: item.key,
                tab: item.tab,
                count: item.soal.length,
              };
            }
          } catch {
            // Non-fatal: Firestore & public mirror still run
          }

          if (shouldMirrorToPublic) {
            try {
              await fetch(`${publicOrigin}/api/quiz/publish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
            } catch {
              // Non-fatal if Shared App origin is not publicly open yet
            }
          }

          if (isVerifiedTeacher && teacherUser) {
            try {
              await syncQuizToFirestore(teacherUser, {
                quizId,
                examKey: item.key,
                judul: item.judul,
                subtitle: item.subtitle,
                namaSekolah: workspace.config.namaSekolah,
                mapel: workspace.config.mapel,
                kelas: workspace.config.kelas,
                tahunAjaran: workspace.config.tahunAjaran,
                kkm: workspace.config.kkm,
                quizUrl: quizUrlClean,
                soal: item.soal,
              });
              syncedCount += 1;
            } catch (err) {
              if (!firstSyncError) {
                firstSyncError =
                  err instanceof Error ? err.message : 'Gagal menyinkronkan soal ke Cloud Firestore.';
              }
            }
          }
        }),
      );
      if (!cancelled) {
        const ordered: Record<string, PublishedQuizSummary> = {};
        for (const item of allTargets) {
          if (nextMap[item.key]) ordered[item.key] = nextMap[item.key];
        }
        setPublishedQuizzes(ordered);
        if (isVerifiedTeacher) {
          setCloudSyncState(
            firstSyncError || syncedCount < allTargets.length
              ? {
                  status: 'error',
                  syncedCount,
                  totalCount: allTargets.length,
                  error:
                    firstSyncError ||
                    `Baru ${syncedCount} dari ${allTargets.length} soal tersinkron ke Cloud.`,
                }
              : {
                  status: 'synced',
                  syncedCount,
                  totalCount: allTargets.length,
                },
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    quizIdParam,
    customPublicOrigin,
    teacherUser,
    syncNonce,
    uhViewModels,
    utsViewModels,
    asasViewModels,
    workspace.config.namaSekolah,
    workspace.config.mapel,
    workspace.config.kelas,
    workspace.config.tahunAjaran,
    workspace.config.kkm,
  ]);

  const handleRefreshRecap = useCallback(async () => {
    if (!teacherUser) return;
    setRecapLoading(true);
    setRecapError(null);
    try {
      await upsertTeacherProfile(teacherUser, workspace.config.namaSekolah);
      const fsRows = await loadTeacherRecap(teacherUser.uid);
      const mergedMap = new Map<string, TeacherRecapRow>();
      for (const r of fsRows) {
        mergedMap.set(`${r.quizId}:${r.id}`, r);
      }

      // Also merge any live Express submissions for currently published workspace exams
      await Promise.all(
        Object.values(publishedQuizzes).map(async (qz) => {
          try {
            const res = await fetch(`/api/quiz/${encodeURIComponent(qz.quizId)}/submissions`);
            if (!res.ok) return;
            const json = await res.json();
            const subs = (json.submissions || []) as OnlineQuizSubmission[];
            for (const sub of subs) {
              const key = `${qz.quizId}:${sub.id}`;
              if (!mergedMap.has(key)) {
                mergedMap.set(key, {
                  ...sub,
                  quizId: qz.quizId,
                  examKey: qz.examKey,
                  judulUjian: qz.label,
                  mapel: workspace.config.mapel,
                  kelas: workspace.config.kelas,
                  kkm: workspace.config.kkm,
                });
              }
            }
          } catch {
            // Ignore transient Express read error
          }
        }),
      );

      const combined = pickHighestRecapRows(Array.from(mergedMap.values()));
      setRecapRows(combined);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setRecapError(
        err instanceof Error ? err.message : 'Gagal memuat rekap nilai siswa.',
      );
    } finally {
      setRecapLoading(false);
    }
  }, [
    teacherUser,
    publishedQuizzes,
    workspace.config.namaSekolah,
    workspace.config.mapel,
    workspace.config.kelas,
    workspace.config.kkm,
  ]);

  useEffect(() => {
    if (quizIdParam || !teacherUser || !teacherUser.emailVerified) return;
    void handleRefreshRecap();
  }, [quizIdParam, teacherUser, handleRefreshRecap]);

  if (quizIdParam) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="bg-slate-900 text-white border-b border-slate-800">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">
                {remoteQuiz ? remoteQuiz.namaSekolah : 'Soal Online Siswa'}
              </p>
              {remoteQuiz && (
                <p className="text-xs text-slate-300 truncate">
                  {remoteQuiz.mapel} · Kelas {remoteQuiz.kelas} · TA {remoteQuiz.tahunAjaran}
                </p>
              )}
            </div>
            <a
              href="/"
              className="text-xs font-medium text-teal-300 hover:text-teal-200 whitespace-nowrap shrink-0"
            >
              Portal Guru
            </a>
          </div>
        </header>

        <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8">
          {remoteQuizLoading && (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-md mx-auto space-y-3">
              <Loader2 className="w-7 h-7 text-teal-700 animate-spin mx-auto" />
              <p className="text-sm font-medium text-slate-700">Memuat paket soal online...</p>
            </div>
          )}

          {!remoteQuizLoading && remoteQuizError && (
            <div className="bg-white border border-rose-200 rounded-xl p-8 text-center max-w-lg mx-auto space-y-4">
              <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto" />
              <div className="space-y-1.5">
                <h1 className="text-base font-bold text-slate-900">Tautan Soal Tidak Tersedia</h1>
                <p className="text-sm text-slate-600 leading-relaxed">{remoteQuizError}</p>
              </div>
              <button
                type="button"
                onClick={() => setQuizRetryNonce((n) => n + 1)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Coba Muat Ulang Soal
              </button>
            </div>
          )}

          {!remoteQuizLoading && !remoteQuizError && remoteQuiz && (
            <OnlineQuizRunner
              judul={remoteQuiz.judul}
              subtitle={remoteQuiz.subtitle}
              namaSekolah={remoteQuiz.namaSekolah}
              mapel={remoteQuiz.mapel}
              kelas={remoteQuiz.kelas}
              tahunAjaran={remoteQuiz.tahunAjaran}
              kkm={remoteQuiz.kkm}
              soal={remoteQuiz.soal}
              remoteQuizId={remoteQuiz.quizId}
              teacherUid={remoteQuiz.teacherUid}
              examKey={remoteQuiz.examKey}
              fallbackAnswerToken={answerTokenParam ?? undefined}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: [Brand title] — [5 single-line nav tabs] — [1 primary action] */}
      <header className="bg-slate-900 text-white border-b border-slate-800 no-print">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            GuruAutoKit
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'text-teal-300 border-teal-400'
                    : 'text-slate-300 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={!hasAnyModule}
              onClick={() => handleExportDocx('all')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Unduh Paket DOCX
            </button>
          </div>
        </div>

        {/* Tablet/Mobile Tab Bar */}
        <div className="lg:hidden border-t border-slate-800 px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-xs font-medium py-1 whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === item.id
                  ? 'text-teal-300 border-teal-400'
                  : 'text-slate-300 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Quiet Institutional Context Line (Zero-pill unboxed metadata) */}
      <div className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <p className="truncate">
            <span className="font-semibold text-slate-900">{workspace.config.namaSekolah}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>
              {workspace.config.jenjang} Kelas {workspace.config.kelas}
            </span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-medium text-slate-800">{workspace.config.mapel}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-mono-tabular">TA {workspace.config.tahunAjaran}</span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-500 whitespace-nowrap">
              Guru: {workspace.config.namaGuru}
            </span>
            <span className="text-slate-300">·</span>
            {teacherUser ? (
              <button
                type="button"
                onClick={handleJumpToRecap}
                className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-900 whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {teacherUser.email} (Lihat Rekap Nilai)
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Google (Sinkron Barcode & Rekap)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Global Notice / Error */}
      {globalNotice && (
        <div className="max-w-[1400px] mx-auto w-full px-4 sm:px-6 pt-4 no-print">
          <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-4 py-3 text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{globalNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalNotice(null)}
              className="p-1 text-amber-700 hover:text-amber-950"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Viewport */}
      <main className="flex-1 max-w-[1400px] mx-auto w-full px-4 sm:px-6 py-6">
        {activeTab === 'input' && (
          <InputGeneratorTab
            config={workspace.config}
            workspace={workspace}
            statuses={statuses}
            errors={errors}
            batchProgress={batchProgress}
            publishedQuizzes={publishedQuizzes}
            teacherUser={teacherUser}
            authLoading={authLoading}
            authError={authError}
            recapRows={recapRows}
            recapLoading={recapLoading}
            recapError={recapError}
            lastSyncedAt={lastSyncedAt}
            customPublicOrigin={customPublicOrigin}
            resolvedPublicOrigin={toPublicAppOrigin()}
            onUpdatePublicOrigin={(origin) => {
              setSavedPublicOrigin(origin);
              setCustomPublicOrigin(getSavedPublicOrigin());
            }}
            onUpdateConfig={handleUpdateConfig}
            onGenerateModule={handleGenerateModule}
            onGenerateAllSequential={handleGenerateAllSequential}
            onNavigateTab={(tab) => {
              setFocusTarget(null);
              setActiveTab(tab);
            }}
            onOpenOnlineQuiz={handleOpenOnlineQuiz}
            onExportFullDocx={() => handleExportDocx('all')}
            onExportBarcodesDocx={() => handleExportDocx('barcodes')}
            onExportFullMarkdown={handleExportMarkdown}
            onResetWorkspace={handleResetWorkspace}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onRefreshRecap={handleRefreshRecap}
            cloudSyncState={cloudSyncState}
            onRetryCloudSync={() => setSyncNonce((n) => n + 1)}
          />
        )}

        {activeTab === 'prota' && (
          <PerangkatTab
            perangkat={workspace.perangkat}
            config={workspace.config}
            isGenerating={loadingMap.perangkat}
            onGeneratePerangkat={() => handleGenerateModule('perangkat')}
            onUpdateConfig={handleUpdateConfig}
            onUpdateProtaItem={handleUpdateProtaItem}
            onUpdateRppItem={handleUpdateRppItem}
            onExportDocx={handleExportDocx}
          />
        )}

        {activeTab === 'uh' && (
          <AssessmentView
            title="Ulangan Harian 1–5"
            emptyTitle="Paket Ulangan Harian (UH 1–5) Belum Dibuat"
            emptyDescription={`Generate 5 paket Ulangan Harian (10 soal PG per paket) lengkap dengan kisi-kisi Bloom Revisi, kunci jawaban, dan analisis nilai siswa untuk ${workspace.config.mapel} Kelas ${workspace.config.kelas}.`}
            generateLabel="Generate UH 1–5"
            isGenerating={loadingMap.uh}
            packages={uhViewModels}
            config={workspace.config}
            allAnalisis={workspace.analisisNilai}
            publishedQuizzes={publishedQuizzes}
            focusTarget={focusTarget}
            onQuizPublished={(examKey, info) => {
              const pkg = uhViewModels.find((p) => p.key === examKey);
              handleQuizPublishedManual(
                'uh',
                pkg?.label || examKey.toUpperCase(),
                pkg?.soal.length || 0,
                examKey,
                info,
              );
            }}
            onOpenBarcodeSheet={handleOpenBarcodeSheet}
            onGenerate={() => handleGenerateModule('uh')}
            onUpdateAnalysisRows={handleUpdateAnalysisRows}
            onExportDocx={() => handleExportDocx('uh')}
            teacherUser={teacherUser}
            authLoading={authLoading}
            cloudSyncState={cloudSyncState}
            onGoogleSignIn={handleGoogleSignIn}
            onRetryCloudSync={() => setSyncNonce((n) => n + 1)}
          />
        )}

        {activeTab === 'uts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                disabled={loadingMap.uts1}
                onClick={() => handleGenerateModule('uts1')}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                {loadingMap.uts1
                  ? 'Memproses UTS 1...'
                  : workspace.uts1
                    ? 'Generate Ulang UTS 1 (Gasal)'
                    : 'Generate UTS 1 (Gasal)'}
              </button>
              <button
                type="button"
                disabled={loadingMap.uts2}
                onClick={() => handleGenerateModule('uts2')}
                className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                {loadingMap.uts2
                  ? 'Memproses UTS 2...'
                  : workspace.uts2
                    ? 'Generate Ulang UTS 2 (Genap)'
                    : 'Generate UTS 2 (Genap)'}
              </button>
            </div>

            {(errors.uts1 || errors.uts2) && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {errors.uts1 || errors.uts2}
              </div>
            )}

            <AssessmentView
              title="UTS Gasal & Genap"
              emptyTitle="Paket UTS Gasal / Genap Belum Dibuat"
              emptyDescription="Klik tombol Generate UTS 1 (Gasal) atau Generate UTS 2 (Genap) di atas untuk menyusun naskah soal, kisi-kisi Bloom Revisi, kunci jawaban, dan analisis soal."
              generateLabel="Generate UTS 1 (Gasal)"
              isGenerating={loadingMap.uts1 || loadingMap.uts2}
              packages={utsViewModels}
              config={workspace.config}
              allAnalisis={workspace.analisisNilai}
              publishedQuizzes={publishedQuizzes}
              focusTarget={focusTarget}
              onQuizPublished={(examKey, info) => {
                const pkg = utsViewModels.find((p) => p.key === examKey);
                handleQuizPublishedManual(
                  'uts',
                  pkg?.label || examKey.toUpperCase(),
                  pkg?.soal.length || 0,
                  examKey,
                  info,
                );
              }}
              onOpenBarcodeSheet={handleOpenBarcodeSheet}
              onGenerate={() => handleGenerateModule('uts1')}
              onUpdateAnalysisRows={handleUpdateAnalysisRows}
              onExportDocx={() => handleExportDocx('uts')}
              teacherUser={teacherUser}
              authLoading={authLoading}
              cloudSyncState={cloudSyncState}
              onGoogleSignIn={handleGoogleSignIn}
              onRetryCloudSync={() => setSyncNonce((n) => n + 1)}
            />
          </div>
        )}

        {activeTab === 'asas' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                disabled={loadingMap.asas1}
                onClick={() => handleGenerateModule('asas1')}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                {loadingMap.asas1
                  ? 'Memproses ASAS 1...'
                  : workspace.asas1
                    ? 'Generate Ulang ASAS Sem 1 (Gasal)'
                    : 'Generate ASAS Sem 1 (Gasal)'}
              </button>
              <button
                type="button"
                disabled={loadingMap.asas2}
                onClick={() => handleGenerateModule('asas2')}
                className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                {loadingMap.asas2
                  ? 'Memproses ASAS 2...'
                  : workspace.asas2
                    ? 'Generate Ulang ASAS Sem 2 (Genap)'
                    : 'Generate ASAS Sem 2 (Genap)'}
              </button>
            </div>

            {(errors.asas1 || errors.asas2) && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {errors.asas1 || errors.asas2}
              </div>
            )}

            <AssessmentView
              title="ASAS Gasal & Genap"
              emptyTitle="Paket ASAS Gasal / Genap Belum Dibuat"
              emptyDescription="Klik tombol Generate ASAS Sem 1 (Gasal) atau Generate ASAS Sem 2 (Genap) untuk menyusun naskah lengkap (PG, PGK, Isian Singkat, Uraian), kisi-kisi, kunci jawaban, dan pedoman penskoran."
              generateLabel="Generate ASAS Sem 1 (Gasal)"
              isGenerating={loadingMap.asas1 || loadingMap.asas2}
              packages={asasViewModels}
              config={workspace.config}
              allAnalisis={workspace.analisisNilai}
              publishedQuizzes={publishedQuizzes}
              focusTarget={focusTarget}
              onQuizPublished={(examKey, info) => {
                const pkg = asasViewModels.find((p) => p.key === examKey);
                handleQuizPublishedManual(
                  'asas',
                  pkg?.label || examKey.toUpperCase(),
                  pkg?.soal.length || 0,
                  examKey,
                  info,
                );
              }}
              onOpenBarcodeSheet={handleOpenBarcodeSheet}
              onGenerate={() => handleGenerateModule('asas1')}
              onUpdateAnalysisRows={handleUpdateAnalysisRows}
              onExportDocx={() => handleExportDocx('asas')}
              teacherUser={teacherUser}
              authLoading={authLoading}
              cloudSyncState={cloudSyncState}
              onGoogleSignIn={handleGoogleSignIn}
              onRetryCloudSync={() => setSyncNonce((n) => n + 1)}
            />
          </div>
        )}
      </main>
    </div>
  );
}
