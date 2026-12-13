import {
  DELAPAN_DPL,
  PANCACINTA,
  PROMES_MONTHS_GASAL,
  PROMES_MONTHS_GENAP,
  getAsasComposition,
  getDefaultOptionsCount,
  isArabicOrPaiSubject,
  isMadrasah,
  needsKoperasiInsertion,
  resolveFase,
  resolveRegulasi,
} from '../data/curriculum';
import { getBtuBookReference } from '../data/btuDriveReferences';
import type {
  AsasPackage,
  AssessmentQuestion,
  KisiKisiRow,
  PerangkatModule,
  PromesData,
  PromesRow,
  ProtaData,
  ProtaItem,
  RppItem,
  TeacherConfig,
  UhModule,
  UhPackage,
  UtsPackage,
} from '../types';

interface ApiGenerateResponse<T> {
  data: T;
  modelUsed: string;
}

async function callGenerateApi<T>(payload: {
  moduleType: 'perangkat' | 'uh' | 'uts1' | 'uts2' | 'asas1' | 'asas2';
  prompt: string;
  systemInstruction?: string;
  preferredThinking?: 'low' | 'medium';
}): Promise<ApiGenerateResponse<T>> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || `Permintaan gagal (HTTP ${res.status})`);
  }
  return json as ApiGenerateResponse<T>;
}

function distributeWeeks(
  totalUnits: number,
  weights: number[],
): number[] {
  if (weights.length === 0) return [];
  const raw = weights.map((w) => Math.max(1, Math.floor((w / weights.reduce((a, b) => a + b, 0)) * totalUnits)));
  let diff = totalUnits - raw.reduce((a, b) => a + b, 0);
  let idx = 0;
  while (diff > 0) {
    raw[idx % raw.length] += 1;
    diff -= 1;
    idx += 1;
  }
  while (diff < 0) {
    const pos = idx % raw.length;
    if (raw[pos] > 1) {
      raw[pos] -= 1;
      diff += 1;
    }
    idx += 1;
    if (idx > 200) break;
  }
  return raw;
}

export function buildPromesRows(
  protaItems: ProtaItem[],
  config: TeacherConfig,
): PromesData {
  const jpPerWeek = Math.max(1, config.jamPerMinggu);

  const buildSemesterRows = (
    semester: 1 | 2,
    months: Array<{ key: string; label: string; weeks: number[] }>,
  ): PromesRow[] => {
    const items = protaItems.filter((item) => item.semester === semester);
    const allSlots: string[] = [];
    for (const m of months) {
      for (const w of m.weeks) {
        allSlots.push(`${m.key}_w${w}`);
      }
    }

    const totalEffectiveWeeks =
      semester === 1 ? config.mingguEfektifSem1 : config.mingguEfektifSem2;
    const activeSlots = allSlots.slice(0, Math.min(allSlots.length, totalEffectiveWeeks));

    let slotCursor = 0;
    const rows: PromesRow[] = [];

    items.forEach((item) => {
      const weeksNeeded = Math.max(1, Math.round(item.alokasiJp / jpPerWeek));
      const distribusiMinggu: Record<string, number> = {};
      let assignedJp = 0;

      for (let i = 0; i < weeksNeeded && slotCursor < activeSlots.length; i++) {
        const slot = activeSlots[slotCursor];
        const jpHere = Math.min(jpPerWeek, Math.max(1, item.alokasiJp - assignedJp));
        distribusiMinggu[slot] = jpHere;
        assignedJp += jpHere;
        slotCursor += 1;
      }

      rows.push({
        id: `promes-s${semester}-${item.id}`,
        semester,
        jenis: item.jenis === 'uts' ? 'uts' : item.jenis === 'asas' ? 'asas' : 'materi',
        materiPokok: item.materiPokok,
        alokasiJp: item.alokasiJp,
        distribusiMinggu,
        keterangan: item.bulanKeterangan,
      });

      // Add UH row after materi pokok if slots remain
      if (item.jenis === 'materi') {
        rows.push({
          id: `promes-uh-s${semester}-${item.id}`,
          semester,
          jenis: 'uh',
          materiPokok: `Ulangan Harian & Pengayaan/Remedial: ${item.materiPokok}`,
          alokasiJp: Math.min(2, jpPerWeek),
          distribusiMinggu: {},
          keterangan: 'Terintegrasi akhir bab',
        });
      }
    });

    return rows;
  };

  return {
    gasal: buildSemesterRows(1, PROMES_MONTHS_GASAL),
    genap: buildSemesterRows(2, PROMES_MONTHS_GENAP),
  };
}

export function recalculateProtaAndPromes(
  prota: ProtaData,
  rppList: RppItem[],
  config: TeacherConfig,
): { prota: ProtaData; promes: PromesData; rppList: RppItem[] } {
  const jpPerWeek = Math.max(1, config.jamPerMinggu);

  const recalcSemester = (semester: 1 | 2, mingguEfektif: number): ProtaItem[] => {
    const semItems = prota.items.filter((i) => i.semester === semester);
    const materiItems = semItems.filter((i) => i.jenis === 'materi');
    const totalWeeks = Math.max(materiItems.length + 2, mingguEfektif);
    const materiWeeks = Math.max(materiItems.length, totalWeeks - 2);
    const weeksAllocation = distributeWeeks(
      materiWeeks,
      materiItems.map(() => 1),
    );

    const updatedMateri = materiItems.map((item, idx) => {
      const w = weeksAllocation[idx] ?? 2;
      const jp = w * jpPerWeek;
      return {
        ...item,
        alokasiJp: jp,
        alokasiPertemuan: w,
      };
    });

    const utsItem: ProtaItem = semItems.find((i) => i.jenis === 'uts') ?? {
      id: `uts-s${semester}`,
      semester,
      jenis: 'uts',
      materiPokok:
        semester === 1
          ? 'Ulangan Tengah Semester (UTS) Gasal'
          : 'Ulangan Tengah Semester (UTS) Genap',
      submateri: 'Evaluasi Tengah Semester',
      cp: 'Evaluasi ketercapaian TP paruh semester',
      tujuanPembelajaran: 'Mengukur pencapaian kompetensi peserta didik paruh semester.',
      alokasiJp: jpPerWeek,
      alokasiPertemuan: 1,
      bulanKeterangan: semester === 1 ? 'September' : 'Maret',
    };

    const asasItem: ProtaItem = semItems.find((i) => i.jenis === 'asas') ?? {
      id: `asas-s${semester}`,
      semester,
      jenis: 'asas',
      materiPokok:
        semester === 1
          ? 'Asesmen Sumatif Akhir Semester (ASAS) Gasal'
          : 'Asesmen Sumatif Akhir Semester (ASAS) Genap',
      submateri: 'Evaluasi Akhir Semester',
      cp: 'Evaluasi ketercapaian CP seluruh materi semester',
      tujuanPembelajaran: 'Mengukur pencapaian kompetensi peserta didik akhir semester.',
      alokasiJp: jpPerWeek,
      alokasiPertemuan: 1,
      bulanKeterangan: semester === 1 ? 'Desember' : 'Juni',
    };

    const midIndex = Math.ceil(updatedMateri.length / 2);
    return [
      ...updatedMateri.slice(0, midIndex),
      { ...utsItem, alokasiJp: jpPerWeek, alokasiPertemuan: 1 },
      ...updatedMateri.slice(midIndex),
      { ...asasItem, alokasiJp: jpPerWeek, alokasiPertemuan: 1 },
    ];
  };

  const nextItems = [
    ...recalcSemester(1, config.mingguEfektifSem1),
    ...recalcSemester(2, config.mingguEfektifSem2),
  ];

  const nextProta: ProtaData = {
    ...prota,
    items: nextItems,
  };

  const nextPromes = buildPromesRows(nextItems, config);

  const nextRppList = rppList.map((rpp) => {
    const matching = nextItems.find((p) => p.id === rpp.protaItemId);
    if (!matching) return rpp;
    return {
      ...rpp,
      materiPokok: matching.materiPokok,
      submateri: matching.submateri,
      capaianPembelajaran: matching.cp,
      tujuanPembelajaran: matching.tujuanPembelajaran,
      alokasiJp: matching.alokasiJp,
      alokasiPertemuan: matching.alokasiPertemuan,
    };
  });

  return { prota: nextProta, promes: nextPromes, rppList: nextRppList };
}

interface RawGeneratedMateri {
  semester: number;
  materiPokok: string;
  submateri: string;
  cp: string;
  tujuanPembelajaran: string;
  bulanKeterangan: string;
  bulanAwal: string;
  dimensiProfilLulusan: string;
  pancacinta?: string;
  aspekTeologis?: string;
  aspekEkologis?: string;
  aksiSpiritual?: string;
  insersiKoperasi?: string;
  teksArab?: { arab?: string; latin?: string; arti?: string };
  modelPembelajaran: string;
  prinsipBerkesadaran?: string;
  prinsipBermakna?: string;
  prinsipMenggembirakan?: string;
  pengalamanMemahami?: string;
  pengalamanMengaplikasikan?: string;
  pengalamanMerefleksi?: string;
  praktikPedagogik?: string;
  lingkunganBelajarKemitraan?: string;
  pemanfaatanDigital?: string;
  asesmenLintasDisiplin?: string;
  videoJudul: string;
  videoUrl: string;
  kegiatanPendahuluan: string[];
  kegiatanIntiSyntax: Array<{
    tahap: string;
    aktivitasGuru: string;
    aktivitasMurid: string;
    lembarKerjaProyek?: string;
  }>;
  kegiatanPenutup: string[];
  asesmenAwal: string;
  asesmenProsesDeskripsi: string;
  asesmenAkhirBentuk: string;
  asesmenAkhirInstruksi: string;
  lembarRefleksiMurid: string[];
  lkpdJudul: string;
  lkpdPetunjuk: string;
  lkpdAktivitas: Array<{
    nomor: number;
    pertanyaan: string;
    petunjukJawaban: string;
  }>;
}

interface RawPerangkatResponse {
  fase: string;
  regulasiRujukan: string;
  capaianPembelajaranUmum: string;
  materiList: RawGeneratedMateri[];
}

export async function generatePerangkatModule(
  config: TeacherConfig,
): Promise<PerangkatModule> {
  const fase = resolveFase(config.jenjang, config.kelas);
  const regulasi = resolveRegulasi(config.jenjang, config.mapel, config.kategori);
  const madrasah = isMadrasah(config.jenjang);
  const arabic = isArabicOrPaiSubject(config.mapel);
  const koperasi = needsKoperasiInsertion(config.provinsi, config.mapel);
  const btuRef = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
  const btuActive = btuRef.isAutoIntegrated && (config.padukanBtuDrive !== false);

  const btuInstruction =
    btuActive && btuRef.pdfTitle
      ? `
PADUAN OTOMATIS BUKU TEKS UTAMA (BTU) KEMENAG GOOGLE DRIVE:
- Sumber Resmi: ${btuRef.pdfTitle} (${btuRef.pdfViewUrl}) dari Folder BTU PAI & Bahasa Arab (${btuRef.rootFolderUrl})
- Daftar Bab Semester 1 (Gasal) pada BTU:
  ${btuRef.babGasal.map((b, i) => `  ${i + 1}. ${b}`).join('\n')}
- Daftar Bab Semester 2 (Genap) pada BTU:
  ${btuRef.babGenap.map((b, i) => `  ${i + 1}. ${b}`).join('\n')}
${config.btuCatatanBab.trim() ? `- Tambahan/Penyesuaian Bab Guru: ${config.btuCatatanBab.trim()}` : ''}
- WAJIB PADUKAN materi pokok dan submateri Prota/Promes/RPP dengan urutan bab BTU di atas serta regulasi ${regulasi.label}. Kelompokkan bab-bab BTU Semester 1 menjadi 3-4 Materi Pokok Semester 1 (Gasal) dan bab-bab BTU Semester 2 menjadi 3-4 Materi Pokok Semester 2 (Genap) sehingga seluruh bab BTU terakomodasi rapi.`
      : '';

  const prompt = `Susun perangkat pembelajaran lengkap (Prota, acuan Promes, dan RPP Pembelajaran Mendalam) untuk 1 tahun ajaran:
- Jenjang: ${config.jenjang}
- Kelas: ${config.kelas} (${fase})
- Mata Pelajaran: ${config.mapel}
- Regulasi Rujukan Utama: ${regulasi.label}
- Provinsi: ${config.provinsi}
- Jam per Minggu: ${config.jamPerMinggu} JP
- Minggu Efektif Semester 1 (Gasal): ${config.mingguEfektifSem1} minggu
- Minggu Efektif Semester 2 (Genap): ${config.mingguEfektifSem2} minggu
${config.catatanOpsional ? `- Catatan Khusus Guru: ${config.catatanOpsional}` : ''}
${btuInstruction}

ATURAN WAJIB:
1. Buat Materi Pokok utama (minimal 6 materi pokok: 3-4 materi Semester 1 Gasal rentang Juli–Desember, dan 3-4 materi Semester 2 Genap rentang Januari–Juni) yang terstruktur sesuai ${regulasi.label} ${btuActive && btuRef.pdfTitle ? `dan otomatis dipadukan dengan ${btuRef.pdfTitle}` : ''} untuk ${config.mapel} Kelas ${config.kelas}:
   - Contoh bulanKeterangan: "Juli - Agustus", "September", "Oktober - November", "Januari - Februari", "Maret", "April - Mei".
   - Pastikan field "bulanAwal" berisi nama bulan awal saja (misal: "Juli", "September", "Oktober", "Januari", "Maret", "April").
   - Jangan masukkan materi Koperasi sebagai materi pokok tersendiri.
2. ${
    madrasah
      ? `WAJIB untuk jenjang ${config.jenjang}: Setiap kalimat "tujuanPembelajaran" HARUS berupa 1 kalimat utuh yang memadukan salah satu dari 8 Dimensi Profil Lulusan (${DELAPAN_DPL.join(', ')}) DAN salah satu dari Pancacinta (${PANCACINTA.join(', ')}) sesuai materi pokok. Selain itu isi lengkap aspekTeologis, aspekEkologis, dan aksiSpiritual sesuai materi pokok.`
      : `WAJIB untuk jenjang ${config.jenjang}: Setiap kalimat "tujuanPembelajaran" memadukan salah satu dari 8 Dimensi Profil Lulusan (${DELAPAN_DPL.join(', ')}) yang paling relevan dengan materi pokok.`
  }
3. ${
    koperasi
      ? `INSERSI MATERI KOPERASI (Provinsi Jawa Tengah): Karena provinsi Jawa Tengah dan mapel ${config.mapel}, isi field "insersiKoperasi" di setiap RPP dengan integrasi nilai/materi perkoperasian (gotong royong ekonomi, kejujuran usaha bersama, simpan pinjam/koperasi sekolah) secara kontekstual.`
      : `Field "insersiKoperasi" boleh dikosongkan string kosong "".`
  }
4. ${
    arabic
      ? `TEKS ARAB BERHARAKAT: Mapel ${config.mapel} berkaitan dengan PAI/Bahasa Arab. Wajib isi objek "teksArab" (arab, latin, arti) dengan ayat Al-Qur'an, hadis, doa, atau kosakata Arab berharakat lengkap dan benar (contoh: بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ) yang relevan dengan tiap materi pokok.`
      : `Field "teksArab" boleh dikosongkan.`
  }
5. Setiap materi pokok menghasilkan data RPP Pembelajaran Mendalam lengkap:
   - modelPembelajaran: pilih salah satu yang paling cocok dari [Project Based Learning, Inquiry Based Learning, Problem Based Learning, LOK-R, Discovery Learning].
   - kegiatanIntiSyntax: berikan langkah-langkah sintaks sesuai model terpilih (minimal 4 tahap) dan isi "lembarKerjaProyek" konkret pada tahap aplikasi.
   - Prinsip 3M: prinsipBerkesadaran (Mindful), prinsipBermakna (Meaningful), prinsipMenggembirakan (Joyful).
   - Pengalaman belajar: pengalamanMemahami, pengalamanMengaplikasikan, pengalamanMerefleksi.
   - Kerangka pembelajaran: praktikPedagogik, lingkunganBelajarKemitraan, pemanfaatanDigital.
   - asesmenLintasDisiplin: keterkaitan lintas mata pelajaran.
   - videoJudul & videoUrl: berikan link video pembelajaran gratis yang valid dan dapat diakses (gunakan format URL pencarian YouTube edukatif seperti "https://www.youtube.com/results?search_query=..." sesuai materi pokok dan kelas agar pasti aktif dan relevan).
   - Asesmen Awal, Asesmen Proses (pengamatan aktivitas & kerja sama kelompok), Asesmen Akhir (bentuk tugas/produk/presentasi lisan konkret).
   - lembarRefleksiMurid (3–4 pertanyaan refleksi).
   - lkpdJudul, lkpdPetunjuk, lkpdAktivitas (3 tugas LKPD interaktif yang menantang).`;

  const { data, modelUsed } = await callGenerateApi<RawPerangkatResponse>({
    moduleType: 'perangkat',
    prompt,
    preferredThinking: 'low',
  });

  const rawList = Array.isArray(data.materiList) ? data.materiList : [];

  const protaMateriItems: ProtaItem[] = rawList.map((m, idx) => ({
    id: `materi-${idx + 1}`,
    semester: m.semester === 2 ? 2 : 1,
    jenis: 'materi',
    materiPokok: m.materiPokok,
    submateri: m.submateri,
    cp: m.cp,
    tujuanPembelajaran: m.tujuanPembelajaran,
    alokasiJp: config.jamPerMinggu * 4,
    alokasiPertemuan: 4,
    bulanKeterangan: m.bulanKeterangan || (m.semester === 2 ? 'Januari - Februari' : 'Juli - Agustus'),
  }));

  const defaultRubric = (aspekList: string[]) =>
    aspekList.map((aspek) => ({
      aspek,
      sangatBaik: 'Menunjukkan penguasaan penuh, mandiri, dan konsisten dengan sangat tepat.',
      baik: 'Menunjukkan penguasaan baik dengan sedikit bimbingan guru.',
      cukup: 'Mulai memahami konsep dasar namun masih memerlukan pendampingan.',
      perluBimbingan: 'Belum menguasai indikator utama dan perlu bimbingan intensif.',
    }));

  const initialRppList: RppItem[] = rawList.map((m, idx) => {
    const sem: 1 | 2 = m.semester === 2 ? 2 : 1;
    const protaItemId = `materi-${idx + 1}`;
    const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${config.mapel} kelas ${config.kelas} ${m.materiPokok}`,
    )}`;

    return {
      id: `rpp-${idx + 1}`,
      protaItemId,
      semester: sem,
      urutan: idx + 1,
      materiPokok: m.materiPokok,
      submateri: m.submateri,
      alokasiJp: config.jamPerMinggu * 4,
      alokasiPertemuan: 4,
      bulanPembuatan: m.bulanAwal || (sem === 1 ? 'Juli' : 'Januari'),
      capaianPembelajaran: m.cp,
      tujuanPembelajaran: m.tujuanPembelajaran,
      dimensiProfilLulusan: m.dimensiProfilLulusan || DELAPAN_DPL[idx % DELAPAN_DPL.length],
      pancacinta: madrasah ? m.pancacinta || PANCACINTA[idx % PANCACINTA.length] : undefined,
      elemenTeologi: madrasah
        ? {
            aspekTeologis: m.aspekTeologis || 'Menyadari kebesaran Allah Swt. melalui pemahaman materi.',
            aspekEkologis: m.aspekEkologis || 'Menjaga kelestarian lingkungan sebagai amanah khalifah.',
            aksiSpiritual: m.aksiSpiritual || 'Membiasakan doa, syukur, dan akhlak mulia dalam keseharian.',
          }
        : undefined,
      insersiKoperasi: koperasi
        ? m.insersiKoperasi ||
          `Integrasi nilai koperasi: kerja sama, kejujuran usaha bersama, dan kemandirian ekonomi dalam konteks ${m.materiPokok}.`
        : undefined,
      teksArab:
        arabic && m.teksArab?.arab
          ? {
              arab: m.teksArab.arab,
              latin: m.teksArab.latin || '',
              arti: m.teksArab.arti || '',
            }
          : undefined,
      modelPembelajaran: m.modelPembelajaran || 'Problem Based Learning',
      prinsipPembelajaran: {
        berkesadaran:
          m.prinsipBerkesadaran || 'Murid diajak menyadari makna dan tujuan belajar dengan penuh perhatian.',
        bermakna:
          m.prinsipBermakna || 'Materi dikaitkan langsung dengan pengalaman nyata kehidupan murid.',
        menggembirakan:
          m.prinsipMenggembirakan || 'Pembelajaran interaktif melalui diskusi aktif, eksplorasi, dan apresiasi.',
      },
      pengalamanBelajar: {
        memahami:
          m.pengalamanMemahami || 'Mengkonstruksi konsep inti melalui pengamatan, tanya jawab, dan sumber belajar.',
        mengaplikasikan:
          m.pengalamanMengaplikasikan || 'Menerapkan konsep dalam studi kasus dan lembar kerja proyek kelompok.',
        merefleksi:
          m.pengalamanMerefleksi || 'Mengevaluasi pemahaman diri serta menerima umpan balik konstruktif.',
      },
      kerangkaPembelajaran: {
        praktikPedagogik:
          m.praktikPedagogik || `Implementasi sintaks ${m.modelPembelajaran || 'Problem Based Learning'} berbasis proyek.`,
        lingkunganBelajarKemitraan:
          m.lingkunganBelajarKemitraan || 'Kolaborasi kelompok di kelas, pelibatan orang tua, dan lingkungan sekolah.',
        pemanfaatanDigital:
          m.pemanfaatanDigital ||
          (btuActive && btuRef.pdfViewUrl
            ? `Pemanfaatan Buku Teks Utama (${btuRef.pdfTitle}: ${btuRef.pdfViewUrl}) dan QR barcode video pembelajaran.`
            : 'Pemanfaatan video pembelajaran digital dan QR barcode akses cepat.'),
      },
      asesmenLintasDisiplin:
        m.asesmenLintasDisiplin || 'Kolaborasi literasi Bahasa Indonesia dan penguatan karakter Pendidikan Pancasila.',
      videoPembelajaran: {
        judul: m.videoJudul || `Video Pembelajaran: ${m.materiPokok}`,
        url: m.videoUrl && m.videoUrl.startsWith('http') ? m.videoUrl : fallbackUrl,
      },
      kegiatanPendahuluan:
        m.kegiatanPendahuluan?.length > 0
          ? m.kegiatanPendahuluan
          : [
              'Guru membuka pelajaran dengan salam, doa bersama, dan mengecek kehadiran murid dengan hangat (Mindful).',
              'Guru melakukan apersepsi dengan mengaitkan pengalaman sehari-hari murid terhadap materi.',
              'Guru menyampaikan tujuan pembelajaran dan aktivitas belajar yang akan dilakukan.',
            ],
      kegiatanIntiSyntax:
        m.kegiatanIntiSyntax?.length > 0
          ? m.kegiatanIntiSyntax
          : [
              {
                tahap: '1. Memahami Konsep & Orientasi Masalah',
                aktivitasGuru: 'Menampilkan stimulus/video dan memantik pertanyaan esensial.',
                aktivitasMurid: 'Mengamati tayangan, membaca teks, dan mengidentifikasi pokok persoalan.',
              },
              {
                tahap: '2. Mengaplikasikan melalui Proyek/Diskusi (3M)',
                aktivitasGuru: 'Membimbing kelompok mengerjakan proyek konkret sesuai lembar kerja.',
                aktivitasMurid: 'Berdiskusi aktif menyusun solusi dan mengisi lembar kerja proyek.',
                lembarKerjaProyek: `Proyek Mini: Buat peta konsep/produk penerapan ${m.materiPokok} dalam kehidupan nyata.`,
              },
              {
                tahap: '3. Presentasi & Merefleksi Umpan Balik',
                aktivitasGuru: 'Memfasilitasi presentasi kelompok dan memberikan umpan balik penguatan.',
                aktivitasMurid: 'Mempresentasikan hasil kerja dan merefleksikan perbaikan bersama.',
              },
            ],
      kegiatanPenutup:
        m.kegiatanPenutup?.length > 0
          ? m.kegiatanPenutup
          : [
              'Murid bersama guru menyimpulkan poin inti pembelajaran hari ini.',
              'Murid mengisi lembar refleksi singkat mengenai pemahaman dan perasaan belajar.',
              'Guru menyampaikan rencana materi pertemuan berikutnya dan menutup dengan doa.',
            ],
      asesmenAwal:
        m.asesmenAwal ||
        `Pertanyaan pemantik lisan/diagnostik awal tentang pengetahuan dasar murid mengenai ${m.materiPokok}.`,
      asesmenProses: {
        deskripsi:
          m.asesmenProsesDeskripsi ||
          'Observasi keaktifan murid selama diskusi kelompok, tanggung jawab peran, dan ketepatan langkah kerja.',
        rubrikKelompok: defaultRubric([
          'Partisipasi Aktif Diskusi',
          'Kerja Sama & Tanggung Jawab Tim',
          'Ketepatan Konsep Saat Proses',
        ]),
      },
      asesmenAkhir: {
        bentukTugas: m.asesmenAkhirBentuk || 'Tugas Produk & Presentasi Lisan',
        instruksiTugas:
          m.asesmenAkhirInstruksi ||
          `Sajikan hasil analisis atau produk sederhana terkait ${m.materiPokok} beserta contoh penerapannya di lingkungan sekolah/rumah.`,
        rubrikPenilaian: defaultRubric([
          'Ketepatan Penguasaan Materi',
          'Kreativitas & Kerapian Produk/Tugas',
          'Kejelasan Penyampaian / Argumentasi',
        ]),
      },
      lembarRefleksiMurid:
        m.lembarRefleksiMurid?.length > 0
          ? m.lembarRefleksiMurid
          : [
              'Apa hal paling bermakna yang kamu pelajari hari ini?',
              'Bagian materi mana yang masih perlu kamu pahami lebih dalam?',
              'Langkah nyata apa yang akan kamu lakukan setelah mempelajari materi ini?',
            ],
      lkpdInteraktif: {
        judul: m.lkpdJudul || `LKPD Interaktif: ${m.materiPokok}`,
        petunjuk:
          m.lkpdPetunjuk ||
          'Kerjakan aktivitas berikut secara mandiri atau berpasangan dengan cermat dan jujur.',
        aktivitas:
          m.lkpdAktivitas?.length > 0
            ? m.lkpdAktivitas
            : [
                {
                  nomor: 1,
                  pertanyaan: `Jelaskan konsep utama dari ${m.materiPokok} dengan bahasamu sendiri.`,
                  petunjukJawaban: 'Fokus pada definisi inti dan contoh terdekat di keseharian.',
                },
                {
                  nomor: 2,
                  pertanyaan: `Berikan 2 contoh penerapan nyata ${m.materiPokok} di lingkungan sekolah atau rumah.`,
                  petunjukJawaban: 'Sertakan situasi nyata dan alasan mengapa perilaku tersebut tepat.',
                },
              ],
      },
    };
  });

  const initialProta: ProtaData = {
    fase: data.fase || fase,
    regulasiRujukan: data.regulasiRujukan || regulasi.label,
    sumberBtuDrive:
      btuActive
        ? btuRef.pdfTitle
          ? `BTU Kemenag (${btuRef.pdfTitle}): ${btuRef.pdfViewUrl} — Folder BTU: ${btuRef.rootFolderUrl}`
          : `Folder BTU Kemenag MI/MTs/MA: ${btuRef.rootFolderUrl}`
        : undefined,
    capaianPembelajaranUmum:
      data.capaianPembelajaranUmum ||
      `Capaian Pembelajaran ${config.mapel} ${fase} sesuai ${regulasi.label}.`,
    items: protaMateriItems,
  };

  const recalced = recalculateProtaAndPromes(initialProta, initialRppList, config);

  return {
    prota: recalced.prota,
    promes: recalced.promes,
    rppList: recalced.rppList,
    generatedAt: new Date().toISOString(),
    modelUsed,
  };
}

interface RawUhResponse {
  packages: Array<{
    urutan: number;
    judul: string;
    semester: number;
    materiPokok: string;
    kisiKisi: KisiKisiRow[];
    soal: Array<{
      nomor: number;
      pertanyaan: string;
      teksArab?: string;
      opsi: string[];
      kunciJawaban: string;
      pembahasanSingkat?: string;
    }>;
  }>;
}

export async function generateUhModule(
  config: TeacherConfig,
  prota: ProtaData | null,
): Promise<UhModule> {
  const materiItems = prota?.items.filter((i) => i.jenis === 'materi') ?? [];
  const materiContext =
    materiItems.length > 0
      ? materiItems
          .slice(0, 5)
          .map(
            (m, i) =>
              `UH ${i + 1} (Sem ${m.semester}): ${m.materiPokok} — TP: ${m.tujuanPembelajaran}`,
          )
          .join('\n')
      : `Susun 5 materi pokok berurutan (UH 1–3 Semester 1, UH 4–5 Semester 2) sesuai CP ${config.mapel} Kelas ${config.kelas}.`;

  const opsiCount = getDefaultOptionsCount(config.jenjang, config.kelas);
  const arabic = isArabicOrPaiSubject(config.mapel);
  const btuRef = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
  const btuHint =
    btuRef.isAutoIntegrated && config.padukanBtuDrive !== false && btuRef.pdfTitle
      ? `\nRujukan Otomatis BTU Google Drive (${btuRef.pdfTitle} — ${btuRef.rootFolderUrl}): Gasal [${btuRef.babGasal.join('; ')}] | Genap [${btuRef.babGenap.join('; ')}]`
      : '';

  const prompt = `Buat tepat 5 paket Ulangan Harian (UH 1, UH 2, UH 3, UH 4, UH 5) untuk:
- Jenjang/Kelas: ${config.jenjang} Kelas ${config.kelas}
- Mapel: ${config.mapel}
- Jumlah Opsi PG: ${opsiCount} pilihan (${opsiCount === 3 ? 'A, B, C' : opsiCount === 5 ? 'A, B, C, D, E' : 'A, B, C, D'})
${btuHint}

Daftar Materi Pokok dari Prota:
${materiContext}

ATURAN WAJIB:
1. Setiap paket UH (UH 1 s.d. UH 5) HARUS berisi tepat 10 soal Pilihan Ganda (nomor 1–10).
2. Setiap paket UH dilengkapi Kisi-Kisi (10 baris) memadukan level kognitif Taksonomi Bloom Revisi (C1–C6) yang sesuai jenjang ${config.jenjang} kelas ${config.kelas}.
3. Setiap soal PG memiliki array "opsi" sejumlah ${opsiCount} item diawali huruf (mis. "A. ...", "B. ..."), dan "kunciJawaban" berisi huruf jawaban yang tepat (mis. "A", "B", "C", dst) plus "pembahasanSingkat".
4. ${arabic ? 'Sertakan "teksArab" berharakat lengkap untuk soal yang memuat ayat/hadis/kosakata Arab.' : 'Pertanyaan jelas dan sesuai konteks peserta didik.'}`;

  const { data, modelUsed } = await callGenerateApi<RawUhResponse>({
    moduleType: 'uh',
    prompt,
    preferredThinking: 'low',
  });

  const packages: UhPackage[] = (data.packages || []).slice(0, 5).map((pkg, idx) => ({
    id: `uh-${idx + 1}`,
    urutan: pkg.urutan || idx + 1,
    judul: pkg.judul || `Ulangan Harian ${idx + 1}`,
    semester: pkg.semester === 2 ? 2 : 1,
    materiPokok: pkg.materiPokok,
    kisiKisi: (pkg.kisiKisi || []).map((k, kIdx) => ({
      ...k,
      nomorSoal: k.nomorSoal || kIdx + 1,
      bentukSoal: 'PG',
    })),
    soal: (pkg.soal || []).map((s, sIdx) => ({
      nomor: s.nomor || sIdx + 1,
      bentuk: 'PG',
      pertanyaan: s.pertanyaan,
      teksArab: s.teksArab,
      opsi: s.opsi,
      kunciJawaban: s.kunciJawaban,
      pembahasanSingkat: s.pembahasanSingkat,
    })),
  }));

  return {
    packages,
    generatedAt: new Date().toISOString(),
    modelUsed,
  };
}

interface RawExamResponse {
  judul: string;
  cakupanBulan: string;
  cakupanMateri: string[];
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
  pedomanPenskoranUmum?: string;
}

function summarizeBloom(kisiKisi: KisiKisiRow[]) {
  const counts: Record<string, number> = {};
  for (const row of kisiKisi) {
    const lvl = (row.levelKognitif || 'C2').toUpperCase().slice(0, 2);
    counts[lvl] = (counts[lvl] || 0) + 1;
  }
  const total = Math.max(1, kisiKisi.length);
  return Object.entries(counts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([level, jumlahSoal]) => ({
      level,
      jumlahSoal,
      persentase: `${Math.round((jumlahSoal / total) * 100)}%`,
      keterangan:
        level === 'C1'
          ? 'Mengingat (Pengetahuan Dasar)'
          : level === 'C2'
            ? 'Memahami Konsep'
            : level === 'C3'
              ? 'Menerapkan (Aplikasi)'
              : level === 'C4'
                ? 'Menganalisis (HOTS)'
                : level === 'C5'
                  ? 'Mengevaluasi (HOTS)'
                  : 'Mencipta (HOTS)',
    }));
}

export async function generateUtsModule(
  semester: 1 | 2,
  config: TeacherConfig,
  prota: ProtaData | null,
): Promise<UtsPackage> {
  const materiSem =
    prota?.items
      .filter((i) => i.semester === semester && i.jenis === 'materi')
      .slice(0, 2)
      .map((m) => `${m.materiPokok} (${m.submateri}) — ${m.bulanKeterangan}`) ?? [];

  const cakupanBulan = semester === 1 ? 'Juli – September' : 'Januari – Maret';
  const opsiCount = getDefaultOptionsCount(config.jenjang, config.kelas);
  const arabic = isArabicOrPaiSubject(config.mapel);
  const { pg, isian, uraian } = config.utsConfig;
  const totalSoal = Math.max(5, pg + isian + uraian);
  const btuRef = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
  const btuMateri =
    btuRef.isAutoIntegrated && config.padukanBtuDrive !== false && btuRef.pdfTitle
      ? `\n- Acuan Otomatis BTU Google Drive (${btuRef.pdfTitle} — ${btuRef.rootFolderUrl}): ${(semester === 1 ? btuRef.babGasal : btuRef.babGenap).slice(0, 3).join('; ')}`
      : '';

  const prompt = `Buat paket Ulangan Tengah Semester (UTS) ${semester === 1 ? 'Gasal (Semester 1)' : 'Genap (Semester 2)'} lengkap:
- Jenjang/Kelas: ${config.jenjang} Kelas ${config.kelas}
- Mapel: ${config.mapel}
- Cakupan Bulan: ${cakupanBulan}
- Materi Pokok: ${materiSem.length > 0 ? materiSem.join('; ') : `Materi ${cakupanBulan} sesuai CP ${config.mapel} Kelas ${config.kelas}`}${btuMateri}
- Komposisi Soal: ${pg} Soal PG (${opsiCount} opsi: ${opsiCount === 3 ? 'A-C' : opsiCount === 5 ? 'A-E' : 'A-D'}), ${isian} Soal Isian Singkat, ${uraian} Soal Uraian (Total ${totalSoal} soal).

ATURAN WAJIB:
1. Hasilkan tepat ${totalSoal} soal berurutan dari nomor 1 sampai ${totalSoal} dengan field "bentuk" = "PG" / "Isian" / "Uraian".
2. Untuk soal "PG", isi "opsi" sejumlah ${opsiCount} pilihan ("A. ...", "B. ...", dst) dan "kunciJawaban" huruf saja ("A", "B", dst).
3. Untuk soal "Isian" atau "Uraian", "opsi" dikosongkan [] dan isi "kunciJawaban" serta "pedomanPenskoran".
4. Sertakan Kisi-Kisi lengkap (${totalSoal} baris) dengan Taksonomi Bloom Revisi (C1–C6) sesuai jenjang & kelas.
5. ${arabic ? 'Sertakan "teksArab" berharakat lengkap jika soal mengutip ayat/hadis/teks Arab.' : ''}`;

  const { data, modelUsed } = await callGenerateApi<RawExamResponse>({
    moduleType: semester === 1 ? 'uts1' : 'uts2',
    prompt,
    preferredThinking: 'low',
  });

  const kisiKisi: KisiKisiRow[] = (data.kisiKisi || []).map((k, idx) => ({
    ...k,
    nomorSoal: k.nomorSoal || idx + 1,
    bentukSoal: (k.bentukSoal as KisiKisiRow['bentukSoal']) || 'PG',
  }));

  const soal: AssessmentQuestion[] = (data.soal || []).map((s, idx) => ({
    ...s,
    nomor: s.nomor || idx + 1,
    bentuk: (s.bentuk as AssessmentQuestion['bentuk']) || 'PG',
  }));

  return {
    semester,
    judul:
      data.judul ||
      `Ulangan Tengah Semester (UTS) ${semester === 1 ? 'Gasal' : 'Genap'}`,
    cakupanBulan: data.cakupanBulan || cakupanBulan,
    cakupanMateri: data.cakupanMateri?.length ? data.cakupanMateri : materiSem,
    kisiKisi,
    soal,
    analisisSoalRingkas: summarizeBloom(kisiKisi),
    generatedAt: new Date().toISOString(),
    modelUsed,
  };
}

export async function generateAsasModule(
  semester: 1 | 2,
  config: TeacherConfig,
  prota: ProtaData | null,
): Promise<AsasPackage> {
  const materiSem =
    prota?.items
      .filter((i) => i.semester === semester && i.jenis === 'materi')
      .map((m) => `${m.materiPokok} (${m.submateri})`) ?? [];

  const cakupanBulan = semester === 1 ? 'Juli – Desember' : 'Januari – Juni';
  const comp = getAsasComposition(config.jenjang, config.kelas);
  const opsiCount = getDefaultOptionsCount(config.jenjang, config.kelas);
  const arabic = isArabicOrPaiSubject(config.mapel);
  const totalSoal = comp.pg + comp.pgk + comp.isian + comp.uraian;
  const btuRef = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
  const btuMateri =
    btuRef.isAutoIntegrated && config.padukanBtuDrive !== false && btuRef.pdfTitle
      ? `\n- Padukan otomatis dengan BTU Google Drive (${btuRef.pdfTitle} — ${btuRef.rootFolderUrl}): ${(semester === 1 ? btuRef.babGasal : btuRef.babGenap).join('; ')}`
      : '';

  const prompt = `Buat paket Asesmen Sumatif Akhir Semester (ASAS) ${semester === 1 ? 'Gasal (Semester 1)' : 'Genap (Semester 2)'} lengkap:
- Jenjang/Kelas: ${config.jenjang} Kelas ${config.kelas}
- Mapel: ${config.mapel}
- Cakupan Bulan: ${cakupanBulan}
- Materi Pokok Prota: ${materiSem.length > 0 ? materiSem.join('; ') : `Seluruh materi Semester ${semester} sesuai CP ${config.mapel} Kelas ${config.kelas}`}${btuMateri}
- Komposisi WAJIB (Total ${totalSoal} soal berurutan):
  1) Nomor 1–${comp.pg}: Pilihan Ganda (bentuk="PG", ${opsiCount} opsi)
  2) Nomor ${comp.pg + 1}–${comp.pg + comp.pgk}: Pilihan Ganda Kompleks / lebih dari 1 jawaban benar (bentuk="PGK", ${opsiCount} opsi, kunciJawaban mis. "A dan C")
  3) Nomor ${comp.pg + comp.pgk + 1}–${comp.pg + comp.pgk + comp.isian}: Isian Singkat (bentuk="Isian")
  4) Nomor ${comp.pg + comp.pgk + comp.isian + 1}–${totalSoal}: Uraian (bentuk="Uraian")

ATURAN WAJIB:
1. Hasilkan kisi-kisi lengkap mencakup keempat bentuk soal (PG, PGK, Isian, Uraian) dengan level kognitif Taksonomi Bloom Revisi (C1–C6) sesuai jenjang ${config.jenjang} kelas ${config.kelas}.
2. Buat kalimat soal dan opsi jawaban ringkas, padat, bermutu, tidak bertele-tele agar seluruh ${totalSoal} soal dan kisi-kisi termuat lengkap tanpa terpotong.
3. Isi "kunciJawaban" untuk setiap soal serta "pedomanPenskoran" dan "skorMaks" (PG=1, PGK=2, Isian=2, Uraian=4) serta "pedomanPenskoranUmum".
4. ${arabic ? 'Sertakan "teksArab" berharakat jelas bila mengutip ayat/hadis/kosakata Arab.' : ''}`;

  const { data, modelUsed } = await callGenerateApi<RawExamResponse>({
    moduleType: semester === 1 ? 'asas1' : 'asas2',
    prompt,
    preferredThinking: 'low',
  });

  const kisiKisi: KisiKisiRow[] = (data.kisiKisi || []).map((k, idx) => ({
    ...k,
    nomorSoal: k.nomorSoal || idx + 1,
    bentukSoal: (k.bentukSoal as KisiKisiRow['bentukSoal']) || 'PG',
  }));

  const soal: AssessmentQuestion[] = (data.soal || []).map((s, idx) => ({
    ...s,
    nomor: s.nomor || idx + 1,
    bentuk: (s.bentuk as AssessmentQuestion['bentuk']) || 'PG',
  }));

  return {
    semester,
    judul:
      data.judul ||
      `Asesmen Sumatif Akhir Semester (ASAS) ${semester === 1 ? 'Gasal' : 'Genap'}`,
    cakupanBulan: data.cakupanBulan || cakupanBulan,
    cakupanMateri: data.cakupanMateri?.length ? data.cakupanMateri : materiSem,
    komposisiLabel: comp.label,
    kisiKisi,
    soal,
    pedomanPenskoranUmum:
      data.pedomanPenskoranUmum ||
      `Skor Akhir = (Total Skor Perolehan / Skor Maksimal) × 100. PG = 1, PGK = 2, Isian Singkat = 2, Uraian = 4.`,
    generatedAt: new Date().toISOString(),
    modelUsed,
  };
}
