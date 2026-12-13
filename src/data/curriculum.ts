import type {
  ExamAnalysisKey,
  Jenjang,
  KategoriRegulasi,
  StudentScoreRow,
  TeacherConfig,
} from '../types';

export const JENJANG_OPTIONS: Jenjang[] = ['SD', 'MI', 'SMP', 'MTs', 'SMA', 'MA'];

export const KELAS_BY_JENJANG: Record<Jenjang, string[]> = {
  SD: ['1', '2', '3', '4', '5', '6'],
  MI: ['1', '2', '3', '4', '5', '6'],
  SMP: ['7', '8', '9'],
  MTs: ['7', '8', '9'],
  SMA: ['10', '11', '12'],
  MA: ['10', '11', '12'],
};

export const MAPEL_BY_JENJANG: Record<Jenjang, string[]> = {
  SD: [
    'Pendidikan Agama dan Budi Pekerti (Islam)',
    'Pendidikan Agama dan Budi Pekerti (Kristen)',
    'Pendidikan Agama dan Budi Pekerti (Katolik)',
    'Pendidikan Agama dan Budi Pekerti (Hindu)',
    'Pendidikan Agama dan Budi Pekerti (Buddha)',
    'Pendidikan Agama dan Budi Pekerti (Khonghucu)',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'IPAS',
    'PJOK',
    'Seni Budaya',
    'Bahasa Inggris',
    'Koding dan Kecerdasan Artifisial',
    'Bahasa Daerah',
  ],
  MI: [
    "Al-Qur'an Hadis",
    'Akidah Akhlak',
    'Fikih',
    'Sejarah Kebudayaan Islam',
    'Bahasa Arab',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'IPAS',
    'PJOK',
    'Seni Budaya',
    'Bahasa Inggris',
    'Bahasa Daerah',
  ],
  SMP: [
    'Pendidikan Agama dan Budi Pekerti (Islam)',
    'Pendidikan Agama dan Budi Pekerti (Kristen)',
    'Pendidikan Agama dan Budi Pekerti (Katolik)',
    'Pendidikan Agama dan Budi Pekerti (Hindu)',
    'Pendidikan Agama dan Budi Pekerti (Buddha)',
    'Pendidikan Agama dan Budi Pekerti (Khonghucu)',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'IPA',
    'IPS',
    'PJOK',
    'Informatika',
    'Seni Budaya dan Prakarya',
    'Bahasa Inggris',
    'Koding dan Kecerdasan Artifisial',
    'Bahasa Daerah',
  ],
  MTs: [
    "Al-Qur'an Hadis",
    'Akidah Akhlak',
    'Fikih',
    'Sejarah Kebudayaan Islam (SKI)',
    'Bahasa Arab',
    'Pendidikan Agama dan Budi Pekerti (Islam)',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'IPA',
    'IPS',
    'PJOK',
    'Informatika',
    'Seni Budaya dan Prakarya',
    'Bahasa Inggris',
    'Koding dan Kecerdasan Artifisial',
    'Bahasa Daerah',
  ],
  SMA: [
    'Pendidikan Agama dan Budi Pekerti (Islam)',
    'Pendidikan Agama dan Budi Pekerti (Kristen)',
    'Pendidikan Agama dan Budi Pekerti (Katolik)',
    'Pendidikan Agama dan Budi Pekerti (Hindu)',
    'Pendidikan Agama dan Budi Pekerti (Buddha)',
    'Pendidikan Agama dan Budi Pekerti (Khonghucu)',
    'Pendidikan Pancasila',
    'Bahasa Indonesia (Wajib)',
    'Bahasa Indonesia (Lanjutan)',
    'Matematika (Wajib)',
    'Matematika (Lanjutan)',
    'Fisika (Wajib)',
    'Fisika (Lanjutan)',
    'Kimia (Wajib)',
    'Kimia (Lanjutan)',
    'Biologi (Wajib)',
    'Biologi (Lanjutan)',
    'Sosiologi (Wajib)',
    'Sosiologi (Lanjutan)',
    'Ekonomi (Wajib)',
    'Ekonomi (Lanjutan)',
    'Sejarah',
    'Geografi (Wajib)',
    'Geografi (Lanjutan)',
    'Antropologi (Wajib)',
    'Antropologi (Lanjutan)',
    'PJOK',
    'Informatika (Wajib)',
    'Informatika (Lanjutan)',
    'Seni Budaya dan Prakarya',
    'Bahasa Inggris (Wajib)',
    'Bahasa Inggris (Lanjutan)',
    'Bahasa Daerah',
    'Koding dan Kecerdasan Artifisial',
    'Bahasa Korea',
    'Bahasa Arab',
    'Bahasa Mandarin',
    'Bahasa Jepang',
    'Bahasa Jerman',
    'Bahasa Prancis',
    'Prakarya dan Kewirausahaan (Budi Daya)',
    'Prakarya dan Kewirausahaan (Kerajinan)',
    'Prakarya dan Kewirausahaan (Rekayasa)',
    'Prakarya dan Kewirausahaan (Pengolahan)',
  ],
  MA: [
    "Al-Qur'an Hadis",
    'Akidah Akhlak',
    'Fikih',
    'Sejarah Kebudayaan Islam (SKI)',
    'Bahasa Arab',
    'Pendidikan Agama dan Budi Pekerti (Islam)',
    'Pendidikan Pancasila',
    'Bahasa Indonesia (Wajib)',
    'Bahasa Indonesia (Lanjutan)',
    'Matematika (Wajib)',
    'Matematika (Lanjutan)',
    'Fisika (Wajib)',
    'Fisika (Lanjutan)',
    'Kimia (Wajib)',
    'Kimia (Lanjutan)',
    'Biologi (Wajib)',
    'Biologi (Lanjutan)',
    'Sosiologi (Wajib)',
    'Sosiologi (Lanjutan)',
    'Ekonomi (Wajib)',
    'Ekonomi (Lanjutan)',
    'Sejarah',
    'Geografi (Wajib)',
    'Geografi (Lanjutan)',
    'Antropologi (Wajib)',
    'Antropologi (Lanjutan)',
    'PJOK',
    'Informatika (Wajib)',
    'Informatika (Lanjutan)',
    'Seni Budaya dan Prakarya',
    'Bahasa Inggris (Wajib)',
    'Bahasa Inggris (Lanjutan)',
    'Bahasa Daerah',
    'Koding dan Kecerdasan Artifisial',
    'Bahasa Korea',
    'Bahasa Mandarin',
    'Bahasa Jepang',
    'Bahasa Jerman',
    'Bahasa Prancis',
    'Prakarya dan Kewirausahaan (Budi Daya)',
    'Prakarya dan Kewirausahaan (Kerajinan)',
    'Prakarya dan Kewirausahaan (Rekayasa)',
    'Prakarya dan Kewirausahaan (Pengolahan)',
  ],
};

export const KATEGORI_OPTIONS: Array<{ value: KategoriRegulasi; label: string }> = [
  { value: 'otomatis', label: 'Otomatis Deteksi Sesuai Mapel' },
  {
    value: 'bskap_2025',
    label: 'Mapel Umum — Keputusan Kepala BSKAP Nomor 04/H/KR/2025',
  },
  {
    value: 'pendis_9941_2025',
    label: 'Rumpun PAI & Bahasa Arab — Kepdirjen Pendis Nomor 9941 Tahun 2025',
  },
  {
    value: 'bkpdm_02_2026',
    label: 'Pendidikan Agama & Budi Pekerti — BKPDM 02 Tahun 2026',
  },
];

export const DELAPAN_DPL = [
  'Keimanan dan Ketakwaan terhadap Tuhan Yang Maha Esa',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
];

export const PANCACINTA = [
  'Cinta kepada Allah Swt. dan Rasul-Nya',
  'Cinta kepada Diri Sendiri dan Sesama',
  'Cinta kepada Ilmu Pengetahuan',
  'Cinta kepada Lingkungan Alam',
  'Cinta kepada Bangsa dan Negara',
];

export const PROVINSI_OPTIONS = [
  'Jawa Tengah',
  'Jawa Timur',
  'Jawa Barat',
  'DI Yogyakarta',
  'DKI Jakarta',
  'Banten',
  'Sumatera Utara',
  'Sumatera Barat',
  'Sulawesi Selatan',
  'Kalimantan Selatan',
  'Lainnya',
];

export function resolveFase(jenjang: Jenjang, kelas: string): string {
  const num = Number.parseInt(kelas, 10);
  if (jenjang === 'SD' || jenjang === 'MI') {
    if (num <= 2) return 'Fase A';
    if (num <= 4) return 'Fase B';
    return 'Fase C';
  }
  if (jenjang === 'SMP' || jenjang === 'MTs') {
    return 'Fase D';
  }
  if (num === 10) return 'Fase E';
  return 'Fase F';
}

export function resolveRegulasi(
  jenjang: Jenjang,
  mapel: string,
  kategori: KategoriRegulasi,
): { code: Exclude<KategoriRegulasi, 'otomatis'>; label: string } {
  if (kategori === 'pendis_9941_2025') {
    return {
      code: 'pendis_9941_2025',
      label: 'Keputusan Dirjen Pendis Nomor 9941 Tahun 2025',
    };
  }
  if (kategori === 'bkpdm_02_2026') {
    return {
      code: 'bkpdm_02_2026',
      label: 'BKPDM Nomor 02 Tahun 2026',
    };
  }
  if (kategori === 'bskap_2025') {
    return {
      code: 'bskap_2025',
      label: 'Keputusan Kepala BSKAP Kemdikbudristek Nomor 04/H/KR/2025',
    };
  }

  const lower = mapel.toLowerCase();
  const isPendisMapel =
    lower.includes("qur'an") ||
    lower.includes('akidah') ||
    lower.includes('fikih') ||
    lower.includes('sejarah kebudayaan islam') ||
    lower.includes('(ski)') ||
    (lower.includes('bahasa arab') && (jenjang === 'MI' || jenjang === 'MTs' || jenjang === 'MA'));

  if (isPendisMapel) {
    return {
      code: 'pendis_9941_2025',
      label: 'Keputusan Dirjen Pendis Nomor 9941 Tahun 2025',
    };
  }

  if (lower.includes('pendidikan agama dan budi pekerti')) {
    return {
      code: 'bkpdm_02_2026',
      label: 'BKPDM Nomor 02 Tahun 2026',
    };
  }

  return {
    code: 'bskap_2025',
    label: 'Keputusan Kepala BSKAP Kemdikbudristek Nomor 04/H/KR/2025',
  };
}

export function isMadrasah(jenjang: Jenjang): boolean {
  return jenjang === 'MI' || jenjang === 'MTs' || jenjang === 'MA';
}

export function isArabicOrPaiSubject(mapel: string): boolean {
  const lower = mapel.toLowerCase();
  return (
    lower.includes("qur'an") ||
    lower.includes('akidah') ||
    lower.includes('fikih') ||
    lower.includes('sejarah kebudayaan islam') ||
    lower.includes('bahasa arab') ||
    lower.includes('islam')
  );
}

export function needsKoperasiInsertion(provinsi: string, mapel: string): boolean {
  if (provinsi.toLowerCase() !== 'jawa tengah') return false;
  const lower = mapel.toLowerCase();
  return (
    lower.includes('ipas') ||
    lower.includes('pendidikan pancasila') ||
    lower.includes('bahasa indonesia') ||
    lower.includes('matematika') ||
    lower.includes('akidah')
  );
}

export function getAsasComposition(jenjang: Jenjang, kelas: string): {
  pg: number;
  pgk: number;
  isian: number;
  uraian: number;
  label: string;
} {
  const k = Number.parseInt(kelas, 10);
  const isLowerMiSd = (jenjang === 'SD' || jenjang === 'MI') && (k === 1 || k === 2);
  if (isLowerMiSd) {
    return {
      pg: 25,
      pgk: 5,
      isian: 10,
      uraian: 5,
      label: '25 PG, 5 PGK, 10 Isian Singkat, 5 Uraian (Kelas 1–2 SD/MI)',
    };
  }
  return {
    pg: 30,
    pgk: 5,
    isian: 10,
    uraian: 5,
    label: '30 PG, 5 PGK, 10 Isian Singkat, 5 Uraian',
  };
}

export function getDefaultOptionsCount(jenjang: Jenjang, kelas: string): number {
  const k = Number.parseInt(kelas, 10);
  if ((jenjang === 'SD' || jenjang === 'MI') && k <= 2) return 3;
  if (jenjang === 'SMA' || jenjang === 'MA') return 5;
  return 4;
}

export const DEFAULT_TEACHER_CONFIG: TeacherConfig = {
  jenjang: 'MI',
  kelas: '4',
  mapel: 'Akidah Akhlak',
  kategori: 'otomatis',
  catatanOpsional: '',
  provinsi: 'Jawa Tengah',
  kota: 'Kudus',
  tahunAjaran: '2025/2026',
  namaSekolah: 'MI NU Nahdlatus Shibyan',
  kepalaSekolah: 'Nurul Huda, S.Pd.I., M.Pd.I.',
  nipKepalaSekolah: '197812252005011002',
  namaGuru: 'Nurul Huda, S.Pd.I., M.Pd.I.',
  nipGuru: '197812252005011002',
  jamPerMinggu: 2,
  mingguEfektifSem1: 18,
  mingguEfektifSem2: 18,
  kkm: 75,
  utsConfig: {
    pg: 20,
    isian: 0,
    uraian: 0,
  },
  padukanBtuDrive: true,
  btuCatatanBab: '',
};

export const PROMES_MONTHS_GASAL = [
  { key: 'juli', label: 'Juli', weeks: [3, 4] },
  { key: 'agustus', label: 'Agustus', weeks: [1, 2, 3, 4] },
  { key: 'september', label: 'September', weeks: [1, 2, 3, 4] },
  { key: 'oktober', label: 'Oktober', weeks: [1, 2, 3, 4] },
  { key: 'november', label: 'November', weeks: [1, 2, 3, 4] },
  { key: 'desember', label: 'Desember', weeks: [1, 2] },
];

export const PROMES_MONTHS_GENAP = [
  { key: 'januari', label: 'Januari', weeks: [1, 2, 3, 4] },
  { key: 'februari', label: 'Februari', weeks: [1, 2, 3, 4] },
  { key: 'maret', label: 'Maret', weeks: [1, 2, 3, 4] },
  { key: 'april', label: 'April', weeks: [1, 2, 3, 4] },
  { key: 'mei', label: 'Mei', weeks: [1, 2, 3, 4] },
  { key: 'juni', label: 'Juni', weeks: [1, 2, 3, 4] },
];

export function createSampleStudentScores(questionCount = 10): StudentScoreRow[] {
  const names = [
    'Ahmad Fauzan',
    'Aisyah Nur Rahmah',
    'Bagus Pratama',
    'Citra Dewi Lestari',
    'Daffa Alfarizi',
    'Fathimah Az-Zahra',
    'Hafizh Maulana',
    'Nayla Putri Salsabila',
    'Rizky Ramadhan',
    'Zahra Khairunnisa',
  ];

  const baseScores = [88, 92, 70, 80, 65, 95, 76, 84, 60, 90];
  return names.map((nama, idx) => {
    const skor = baseScores[idx];
    const targetCorrect = Math.round((skor / 100) * questionCount);
    const butirBenar = Array.from({ length: questionCount }, (_, qIdx) =>
      qIdx < targetCorrect ? 1 : 0,
    );
    return {
      id: `std-${idx + 1}`,
      nama,
      skor,
      butirBenar,
    };
  });
}

export function createInitialAnalysisMap(): Record<ExamAnalysisKey, StudentScoreRow[]> {
  return {
    uh1: createSampleStudentScores(10),
    uh2: createSampleStudentScores(10),
    uh3: createSampleStudentScores(10),
    uh4: createSampleStudentScores(10),
    uh5: createSampleStudentScores(10),
    uts1: createSampleStudentScores(20),
    uts2: createSampleStudentScores(20),
    asas1: createSampleStudentScores(30),
    asas2: createSampleStudentScores(30),
  };
}
