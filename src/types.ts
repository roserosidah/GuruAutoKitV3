export type Jenjang = 'SD' | 'MI' | 'SMP' | 'MTs' | 'SMA' | 'MA';

export type KategoriRegulasi =
  | 'otomatis'
  | 'bskap_2025'
  | 'pendis_9941_2025'
  | 'bkpdm_02_2026';

export type ModuleKey =
  | 'perangkat'
  | 'uh'
  | 'uts1'
  | 'uts2'
  | 'asas1'
  | 'asas2';

export type ModuleStatus = 'idle' | 'loading' | 'done' | 'error';

export type QuestionFormat = 'PG' | 'PGK' | 'Isian' | 'Uraian';

export interface UtsQuestionConfig {
  pg: number;
  isian: number;
  uraian: number;
}

export interface TeacherConfig {
  jenjang: Jenjang;
  kelas: string;
  mapel: string;
  kategori: KategoriRegulasi;
  catatanOpsional: string;
  provinsi: string;
  kota: string;
  tahunAjaran: string;
  namaSekolah: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  namaGuru: string;
  nipGuru: string;
  jamPerMinggu: number;
  mingguEfektifSem1: number;
  mingguEfektifSem2: number;
  kkm: number;
  utsConfig: UtsQuestionConfig;
  padukanBtuDrive: boolean;
  btuCatatanBab: string;
}

export interface ProtaItem {
  id: string;
  semester: 1 | 2;
  jenis: 'materi' | 'uts' | 'asas';
  materiPokok: string;
  submateri: string;
  cp: string;
  tujuanPembelajaran: string;
  alokasiJp: number;
  alokasiPertemuan: number;
  bulanKeterangan: string;
}

export interface ProtaData {
  fase: string;
  regulasiRujukan: string;
  sumberBtuDrive?: string;
  capaianPembelajaranUmum: string;
  items: ProtaItem[];
}

export interface PromesRow {
  id: string;
  semester: 1 | 2;
  jenis: 'materi' | 'uh' | 'uts' | 'asas' | 'remedial';
  materiPokok: string;
  alokasiJp: number;
  /** Map of key `${monthKey}_w${weekNum}` -> JP count */
  distribusiMinggu: Record<string, number>;
  keterangan: string;
}

export interface PromesData {
  gasal: PromesRow[];
  genap: PromesRow[];
}

export interface RppModelSyntaxStep {
  tahap: string;
  aktivitasGuru: string;
  aktivitasMurid: string;
  lembarKerjaProyek?: string;
}

export interface RppRubricRow {
  aspek: string;
  sangatBaik: string;
  baik: string;
  cukup: string;
  perluBimbingan: string;
}

export interface RppItem {
  id: string;
  protaItemId: string;
  semester: 1 | 2;
  urutan: number;
  materiPokok: string;
  submateri: string;
  alokasiJp: number;
  alokasiPertemuan: number;
  bulanPembuatan: string;
  capaianPembelajaran: string;
  tujuanPembelajaran: string;
  dimensiProfilLulusan: string;
  pancacinta?: string;
  elemenTeologi?: {
    aspekTeologis: string;
    aspekEkologis: string;
    aksiSpiritual: string;
  };
  insersiKoperasi?: string;
  teksArab?: {
    arab: string;
    latin: string;
    arti: string;
  };
  modelPembelajaran: string;
  prinsipPembelajaran: {
    berkesadaran: string;
    bermakna: string;
    menggembirakan: string;
  };
  pengalamanBelajar: {
    memahami: string;
    mengaplikasikan: string;
    merefleksi: string;
  };
  kerangkaPembelajaran: {
    praktikPedagogik: string;
    lingkunganBelajarKemitraan: string;
    pemanfaatanDigital: string;
  };
  asesmenLintasDisiplin: string;
  videoPembelajaran: {
    judul: string;
    url: string;
  };
  kegiatanPendahuluan: string[];
  kegiatanIntiSyntax: RppModelSyntaxStep[];
  kegiatanPenutup: string[];
  asesmenAwal: string;
  asesmenProses: {
    deskripsi: string;
    rubrikKelompok: RppRubricRow[];
  };
  asesmenAkhir: {
    bentukTugas: string;
    instruksiTugas: string;
    rubrikPenilaian: RppRubricRow[];
  };
  lembarRefleksiMurid: string[];
  lkpdInteraktif: {
    judul: string;
    petunjuk: string;
    aktivitas: Array<{
      nomor: number;
      pertanyaan: string;
      petunjukJawaban: string;
    }>;
  };
}

export interface PerangkatModule {
  prota: ProtaData;
  promes: PromesData;
  rppList: RppItem[];
  generatedAt: string;
  modelUsed?: string;
}

export interface KisiKisiRow {
  nomorSoal: number;
  bentukSoal: QuestionFormat;
  materi: string;
  indikatorCpTp: string;
  levelKognitif: string;
}

export interface AssessmentQuestion {
  nomor: number;
  bentuk: QuestionFormat;
  pertanyaan: string;
  teksArab?: string;
  opsi?: string[];
  kunciJawaban: string;
  pembahasanSingkat?: string;
  pedomanPenskoran?: string;
  skorMaks?: number;
}

export interface UhPackage {
  id: string;
  urutan: number;
  judul: string;
  semester: 1 | 2;
  materiPokok: string;
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
}

export interface UhModule {
  packages: UhPackage[];
  generatedAt: string;
  modelUsed?: string;
}

export interface UtsPackage {
  semester: 1 | 2;
  judul: string;
  cakupanBulan: string;
  cakupanMateri: string[];
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
  analisisSoalRingkas: Array<{
    level: string;
    jumlahSoal: number;
    persentase: string;
    keterangan: string;
  }>;
  generatedAt: string;
  modelUsed?: string;
}

export interface AsasPackage {
  semester: 1 | 2;
  judul: string;
  cakupanBulan: string;
  cakupanMateri: string[];
  komposisiLabel: string;
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
  pedomanPenskoranUmum: string;
  generatedAt: string;
  modelUsed?: string;
}

export interface StudentScoreRow {
  id: string;
  nama: string;
  absen?: string;
  skor: number;
  /** Optional per-question correctness (1 = correct, 0 = wrong) */
  butirBenar?: number[];
}

export interface OnlineQuizSubmission {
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
}

export interface PublishedQuizData {
  quizId: string;
  teacherUid?: string;
  examKey: ExamAnalysisKey;
  judul: string;
  subtitle: string;
  namaSekolah: string;
  mapel: string;
  kelas: string;
  tahunAjaran: string;
  kkm: number;
  soal: AssessmentQuestion[];
}

export interface TeacherRecapRow extends OnlineQuizSubmission {
  quizId: string;
  examKey: ExamAnalysisKey;
  judulUjian: string;
  mapel: string;
  kelas: string;
  kkm: number;
  attemptCount?: number;
}

export interface CloudSyncState {
  status: 'idle' | 'syncing' | 'synced' | 'needs-auth' | 'error';
  syncedCount: number;
  totalCount: number;
  error?: string;
}

export type ExamAnalysisKey =
  | 'uh1'
  | 'uh2'
  | 'uh3'
  | 'uh4'
  | 'uh5'
  | 'uts1'
  | 'uts2'
  | 'asas1'
  | 'asas2';

export interface WorkspaceState {
  config: TeacherConfig;
  perangkat: PerangkatModule | null;
  uh: UhModule | null;
  uts1: UtsPackage | null;
  uts2: UtsPackage | null;
  asas1: AsasPackage | null;
  asas2: AsasPackage | null;
  analisisNilai: Record<ExamAnalysisKey, StudentScoreRow[]>;
  hasDownloaded?: boolean;
}
