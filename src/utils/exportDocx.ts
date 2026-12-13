import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PROMES_MONTHS_GASAL, PROMES_MONTHS_GENAP } from '../data/curriculum';
import type {
  AsasPackage,
  AssessmentQuestion,
  ExamAnalysisKey,
  KisiKisiRow,
  PerangkatModule,
  PromesRow,
  RppItem,
  RppRubricRow,
  TeacherConfig,
  UhModule,
  UtsPackage,
  WorkspaceState,
} from '../types';
import { dataUrlToUint8Array, generateQrDataUrl } from './qrHelper';
import { buildQuizUrl, encodeAnswerKeyToken, stableQuizId } from './quizId';

// A4 dimensions & 2cm margin in twips (1 cm = 567 twips)
const A4_PORTRAIT_W = 11906;
const A4_PORTRAIT_H = 16838;
const MARGIN_2CM = 1134;

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: '334155',
};

const TABLE_BORDERS = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
  insideHorizontal: BORDER_THIN,
  insideVertical: BORDER_THIN,
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function pTitle(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24, // 12pt
        font: 'Calibri',
        color: '0F172A',
      }),
    ],
  });
}

function pSubHeading(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 140, after: 60 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 22, // 11pt
        font: 'Calibri',
        color: '0F172A',
      }),
    ],
  });
}

function pBody(
  text: string,
  options?: { bold?: boolean; indentLeft?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] },
): Paragraph {
  return new Paragraph({
    alignment: options?.align ?? AlignmentType.JUSTIFIED,
    indent: options?.indentLeft ? { left: options.indentLeft } : undefined,
    spacing: { before: 30, after: 50, line: 276 },
    children: [
      new TextRun({
        text,
        bold: options?.bold,
        size: 20, // 10pt minimum enforced
        font: 'Calibri',
        color: '1E293B',
      }),
    ],
  });
}

function pArabic(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.RIGHT,
    bidirectional: true,
    spacing: { before: 60, after: 60 },
    children: [
      new TextRun({
        text,
        size: 26, // 13pt for readable harakat
        font: 'Traditional Arabic',
        rightToLeft: true,
        color: '0F172A',
      }),
    ],
  });
}

function cell(
  text: string,
  opts?: {
    bold?: boolean;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    widthPct?: number;
    colSpan?: number;
    rowSpan?: number;
    color?: string;
    rtl?: boolean;
  },
): TableCell {
  return new TableCell({
    columnSpan: opts?.colSpan,
    rowSpan: opts?.rowSpan,
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts?.fill ? { fill: opts.fill } : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: [
      new Paragraph({
        alignment: opts?.align ?? AlignmentType.LEFT,
        bidirectional: opts?.rtl,
        children: [
          new TextRun({
            text,
            bold: opts?.bold,
            size: 20, // 10pt minimum
            font: opts?.rtl ? 'Traditional Arabic' : 'Calibri',
            rightToLeft: opts?.rtl,
            color: opts?.color ?? '0F172A',
          }),
        ],
      }),
    ],
  });
}

function buildIdentityTable(rows: Array<[string, string]>): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: rows.map(
      ([label, val]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 20, left: 0, right: 40 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: label, size: 20, font: 'Calibri', bold: true })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 3, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 20, left: 0, right: 20 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: ':', size: 20, font: 'Calibri', bold: true })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 69, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 20, left: 20, right: 0 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: val, size: 20, font: 'Calibri' })],
                }),
              ],
            }),
          ],
        }),
    ),
  });
}

function buildSignatureBlock(config: TeacherConfig, dateLine: string): Table {
  const isMadrasahLabel =
    config.jenjang === 'MI' || config.jenjang === 'MTs' || config.jenjang === 'MA';
  const headLabel = isMadrasahLabel ? 'Kepala Madrasah' : 'Kepala Sekolah';

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            margins: { top: 120, bottom: 20, left: 40, right: 40 },
            children: [
              new Paragraph({ children: [new TextRun({ text: 'Mengetahui,', size: 20, font: 'Calibri' })] }),
              new Paragraph({ children: [new TextRun({ text: headLabel, size: 20, font: 'Calibri' })] }),
              new Paragraph({ spacing: { before: 480 }, children: [new TextRun({ text: config.kepalaSekolah, bold: true, underline: {}, size: 20, font: 'Calibri' })] }),
              new Paragraph({ children: [new TextRun({ text: `NIP. ${config.nipKepalaSekolah}`, size: 20, font: 'Calibri' })] }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            margins: { top: 120, bottom: 20, left: 40, right: 40 },
            children: [
              new Paragraph({ children: [new TextRun({ text: dateLine, size: 20, font: 'Calibri' })] }),
              new Paragraph({ children: [new TextRun({ text: 'Guru Pengampu', size: 20, font: 'Calibri' })] }),
              new Paragraph({ spacing: { before: 480 }, children: [new TextRun({ text: config.namaGuru, bold: true, underline: {}, size: 20, font: 'Calibri' })] }),
              new Paragraph({ children: [new TextRun({ text: `NIP. ${config.nipGuru}`, size: 20, font: 'Calibri' })] }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildProtaSectionChildren(
  perangkat: PerangkatModule,
  config: TeacherConfig,
): Array<Paragraph | Table> {
  const { prota } = perangkat;
  const totalSem1 = prota.items
    .filter((i) => i.semester === 1)
    .reduce((sum, i) => sum + i.alokasiJp, 0);
  const totalSem2 = prota.items
    .filter((i) => i.semester === 2)
    .reduce((sum, i) => sum + i.alokasiJp, 0);

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        cell('No', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 5 }),
        cell('Smt', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 6 }),
        cell('Materi Pokok / Submateri', { bold: true, fill: 'E2E8F0', widthPct: 26 }),
        cell('Fase / CP & Tujuan Pembelajaran', { bold: true, fill: 'E2E8F0', widthPct: 37 }),
        cell('JP / Pert.', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 11 }),
        cell('Keterangan / Bulan', { bold: true, fill: 'E2E8F0', widthPct: 15 }),
      ],
    }),
    ...prota.items.map(
      (item, idx) =>
        new TableRow({
          children: [
            cell(String(idx + 1), { align: AlignmentType.CENTER }),
            cell(item.semester === 1 ? 'Gasal' : 'Genap', { align: AlignmentType.CENTER }),
            cell(`${item.materiPokok}\n${item.submateri ? `(${item.submateri})` : ''}`, {
              bold: item.jenis !== 'materi',
              fill: item.jenis !== 'materi' ? 'F8FAFC' : undefined,
            }),
            cell(`${item.cp}\nTP: ${item.tujuanPembelajaran}`),
            cell(`${item.alokasiJp} JP (${item.alokasiPertemuan}x)`, { align: AlignmentType.CENTER }),
            cell(item.bulanKeterangan),
          ],
        }),
    ),
    new TableRow({
      children: [
        cell('Total JP Semester 1 (Gasal) / Semester 2 (Genap) / Total Tahunan', {
          bold: true,
          fill: 'F1F5F9',
          colSpan: 4,
          align: AlignmentType.RIGHT,
        }),
        cell(`${totalSem1} / ${totalSem2} / ${totalSem1 + totalSem2} JP`, {
          bold: true,
          fill: 'F1F5F9',
          colSpan: 2,
          align: AlignmentType.CENTER,
        }),
      ],
    }),
  ];

  const todayStr = `${config.kota},     ${new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date())}`;

  return [
    pTitle('PROGRAM TAHUNAN (PROTA)'),
    buildIdentityTable([
      ['Satuan Pendidikan', config.namaSekolah],
      ['Mata Pelajaran', config.mapel],
      ['Kelas / Fase', `${config.kelas} / ${prota.fase}`],
      ['Tahun Ajaran', config.tahunAjaran],
      ['Regulasi Acuan', prota.regulasiRujukan],
      ...(prota.sumberBtuDrive
        ? [['Sumber Buku Teks', prota.sumberBtuDrive] as [string, string]]
        : []),
      ['Jam per Minggu', `${config.jamPerMinggu} JP`],
      ['Minggu Efektif Sem 1', `${config.mingguEfektifSem1} Minggu (${config.jamPerMinggu * config.mingguEfektifSem1} JP)`],
      ['Minggu Efektif Sem 2', `${config.mingguEfektifSem2} Minggu (${config.jamPerMinggu * config.mingguEfektifSem2} JP)`],
    ]),
    new Paragraph({ spacing: { before: 80, after: 60 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: tableRows,
    }),
    new Paragraph({ spacing: { before: 120 } }),
    buildSignatureBlock(config, todayStr),
  ];
}

function buildPromesSectionChildren(
  semester: 1 | 2,
  rows: PromesRow[],
  config: TeacherConfig,
  fase: string,
): Array<Paragraph | Table> {
  const months = semester === 1 ? PROMES_MONTHS_GASAL : PROMES_MONTHS_GENAP;
  const totalWeekCols = months.reduce((sum, m) => sum + m.weeks.length, 0);

  const headerRow1 = new TableRow({
    tableHeader: true,
    children: [
      cell('No', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, rowSpan: 2, widthPct: 4 }),
      cell('Materi Pokok / Kegiatan', { bold: true, fill: 'E2E8F0', rowSpan: 2, widthPct: 30 }),
      cell('JP', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, rowSpan: 2, widthPct: 5 }),
      ...months.map((m) =>
        cell(m.label, {
          bold: true,
          fill: 'E2E8F0',
          align: AlignmentType.CENTER,
          colSpan: m.weeks.length,
        }),
      ),
      cell('Ket.', { bold: true, fill: 'E2E8F0', rowSpan: 2, widthPct: 11 }),
    ],
  });

  const headerRow2 = new TableRow({
    tableHeader: true,
    children: months.flatMap((m) =>
      m.weeks.map((w) =>
        cell(String(w), {
          bold: true,
          fill: 'F1F5F9',
          align: AlignmentType.CENTER,
        }),
      ),
    ),
  });

  const bodyRows = rows.map((row, idx) => {
    const weekCells = months.flatMap((m) =>
      m.weeks.map((w) => {
        const key = `${m.key}_w${w}`;
        const val = row.distribusiMinggu[key];
        return cell(val ? String(val) : '', {
          align: AlignmentType.CENTER,
          fill: row.jenis === 'uts' || row.jenis === 'asas' ? 'FEF3C7' : undefined,
        });
      }),
    );

    return new TableRow({
      children: [
        cell(String(idx + 1), { align: AlignmentType.CENTER }),
        cell(row.materiPokok, { bold: row.jenis !== 'materi' }),
        cell(String(row.alokasiJp), { align: AlignmentType.CENTER }),
        ...weekCells,
        cell(row.keterangan),
      ],
    });
  });

  const dateLine = `${config.kota},     ${semester === 1 ? 'Juli' : 'Januari'} ${config.tahunAjaran.split('/')[semester === 1 ? 0 : 1] || ''}`;

  return [
    pTitle(`PROGRAM SEMESTER (PROMES) ${semester === 1 ? 'GASAL' : 'GENAP'}`),
    buildIdentityTable([
      ['Satuan Pendidikan', config.namaSekolah],
      ['Kelas / Fase', `${config.kelas} / ${fase} (${config.mapel})`],
      ['Semester', semester === 1 ? '1 (Gasal / Juli – Desember)' : '2 (Genap / Januari – Juni)'],
      ['Tahun Ajaran', config.tahunAjaran],
    ]),
    new Paragraph({ spacing: { before: 60, after: 40 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [headerRow1, headerRow2, ...bodyRows],
    }),
    new Paragraph({ spacing: { before: 60 } }),
    ...(totalWeekCols > 0 ? [buildSignatureBlock(config, dateLine)] : []),
  ];
}

function buildRubricTable(rows: RppRubricRow[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          cell('Aspek Penilaian', { bold: true, fill: 'E2E8F0', widthPct: 20 }),
          cell('Sangat Baik (4)', { bold: true, fill: 'E2E8F0', widthPct: 20 }),
          cell('Baik (3)', { bold: true, fill: 'E2E8F0', widthPct: 20 }),
          cell('Cukup (2)', { bold: true, fill: 'E2E8F0', widthPct: 20 }),
          cell('Perlu Bimbingan (1)', { bold: true, fill: 'E2E8F0', widthPct: 20 }),
        ],
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: [
              cell(r.aspek, { bold: true }),
              cell(r.sangatBaik),
              cell(r.baik),
              cell(r.cukup),
              cell(r.perluBimbingan),
            ],
          }),
      ),
    ],
  });
}

async function buildRppChildren(
  rpp: RppItem,
  config: TeacherConfig,
  protaFase: string,
  numberingInstanceRef: string,
): Promise<Array<Paragraph | Table>> {
  const qrDataUrl = await generateQrDataUrl(rpp.videoPembelajaran.url);
  const children: Array<Paragraph | Table> = [];

  children.push(pTitle(`RENCANA PELAKSANAAN PEMBELAJARAN (RPP ${rpp.urutan})`));
  children.push(
    buildIdentityTable([
      ['Satuan Pendidikan', config.namaSekolah],
      ['Mata Pelajaran', config.mapel],
      ['Kelas / Fase / Smt', `${config.kelas} / ${protaFase} / ${rpp.semester === 1 ? 'Gasal' : 'Genap'}`],
      ['Materi Pokok', `${rpp.materiPokok} (${rpp.submateri})`],
      ['Alokasi Waktu', `${rpp.alokasiJp} JP (${rpp.alokasiPertemuan} Pertemuan)`],
      ['Model Pembelajaran', rpp.modelPembelajaran],
    ]),
  );

  children.push(pSubHeading('I. CAPAIAN & TUJUAN PEMBELAJARAN'));
  children.push(pBody(`Capaian Pembelajaran: ${rpp.capaianPembelajaran}`, { indentLeft: 360 }));
  children.push(pBody(`Tujuan Pembelajaran: ${rpp.tujuanPembelajaran}`, { indentLeft: 360 }));
  children.push(pBody(`Dimensi Profil Lulusan: ${rpp.dimensiProfilLulusan}`, { indentLeft: 360 }));

  if (rpp.pancacinta) {
    children.push(pBody(`Pancacinta: ${rpp.pancacinta}`, { indentLeft: 360 }));
  }

  if (rpp.elemenTeologi) {
    children.push(pSubHeading('II. ELEMEN TEOLOGI & KARAKTER'));
    children.push(pBody(`Aspek Teologis: ${rpp.elemenTeologi.aspekTeologis}`, { indentLeft: 360 }));
    children.push(pBody(`Aspek Ekologis: ${rpp.elemenTeologi.aspekEkologis}`, { indentLeft: 360 }));
    children.push(pBody(`Aksi Spiritual: ${rpp.elemenTeologi.aksiSpiritual}`, { indentLeft: 360 }));
  }

  if (rpp.insersiKoperasi) {
    children.push(pBody(`Insersi Materi Koperasi (Jawa Tengah): ${rpp.insersiKoperasi}`, { indentLeft: 360, bold: true }));
  }

  if (rpp.teksArab?.arab) {
    children.push(pSubHeading('Teks / Dalil / Kosakata Arab'));
    children.push(pArabic(rpp.teksArab.arab));
    if (rpp.teksArab.latin) children.push(pBody(`Latin: ${rpp.teksArab.latin}`, { indentLeft: 360 }));
    if (rpp.teksArab.arti) children.push(pBody(`Arti: ${rpp.teksArab.arti}`, { indentLeft: 360 }));
  }

  children.push(pSubHeading('III. KERANGKA PEMBELAJARAN MENDALAM'));
  children.push(
    pBody(
      `Prinsip: (1) Berkesadaran: ${rpp.prinsipPembelajaran.berkesadaran} (2) Bermakna: ${rpp.prinsipPembelajaran.bermakna} (3) Menggembirakan: ${rpp.prinsipPembelajaran.menggembirakan}`,
      { indentLeft: 360 },
    ),
  );
  children.push(
    pBody(
      `Pengalaman Belajar: Memahami (${rpp.pengalamanBelajar.memahami}); Mengaplikasikan (${rpp.pengalamanBelajar.mengaplikasikan}); Merefleksi (${rpp.pengalamanBelajar.merefleksi})`,
      { indentLeft: 360 },
    ),
  );
  children.push(
    pBody(
      `Kerangka: Praktik Pedagogik (${rpp.kerangkaPembelajaran.praktikPedagogik}); Lingkungan & Kemitraan (${rpp.kerangkaPembelajaran.lingkunganBelajarKemitraan}); Pemanfaatan Digital (${rpp.kerangkaPembelajaran.pemanfaatanDigital})`,
      { indentLeft: 360 },
    ),
  );
  children.push(pBody(`Asesmen Lintas Disiplin Ilmu: ${rpp.asesmenLintasDisiplin}`, { indentLeft: 360 }));
  children.push(
    pBody(
      `Video Pembelajaran (${rpp.videoPembelajaran.judul}): ${rpp.videoPembelajaran.url}`,
      { indentLeft: 360 },
    ),
  );

  if (qrDataUrl) {
    const imgBytes = dataUrlToUint8Array(qrDataUrl);
    children.push(
      new Paragraph({
        indent: { left: 360 },
        spacing: { before: 40, after: 80 },
        children: [
          new ImageRun({
            data: imgBytes,
            transformation: { width: 90, height: 90 },
            type: 'png',
          }),
        ],
      }),
    );
  }

  children.push(pSubHeading('IV. LANGKAH-LANGKAH PEMBELAJARAN MENDALAM'));
  children.push(pBody('A. Kegiatan Pendahuluan (Mindful):', { bold: true }));
  rpp.kegiatanPendahuluan.forEach((step) => {
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        numbering: { reference: numberingInstanceRef, level: 0 },
        spacing: { before: 20, after: 40 },
        children: [new TextRun({ text: step, size: 20, font: 'Calibri' })],
      }),
    );
  });

  children.push(pBody(`B. Kegiatan Inti (3M — ${rpp.modelPembelajaran}):`, { bold: true }));
  rpp.kegiatanIntiSyntax.forEach((step, sIdx) => {
    children.push(pBody(`${sIdx + 1}. ${step.tahap}`, { bold: true, indentLeft: 360 }));
    children.push(pBody(`Guru: ${step.aktivitasGuru}`, { indentLeft: 540 }));
    children.push(pBody(`Murid: ${step.aktivitasMurid}`, { indentLeft: 540 }));
    if (step.lembarKerjaProyek) {
      children.push(pBody(`Lembar Kerja Proyek Konkret: ${step.lembarKerjaProyek}`, { indentLeft: 540, bold: true }));
    }
  });

  children.push(pBody('C. Kegiatan Penutup:', { bold: true }));
  rpp.kegiatanPenutup.forEach((step, idx) => {
    children.push(pBody(`${idx + 1}. ${step}`, { indentLeft: 360 }));
  });

  children.push(pSubHeading('V. ASESMEN & LEMBAR REFLEKSI MURID'));
  children.push(pBody(`1. Asesmen Awal: ${rpp.asesmenAwal}`, { indentLeft: 360 }));
  children.push(pBody(`2. Asesmen Proses: ${rpp.asesmenProses.deskripsi}`, { indentLeft: 360 }));
  children.push(buildRubricTable(rpp.asesmenProses.rubrikKelompok));
  children.push(
    pBody(
      `3. Asesmen Akhir (${rpp.asesmenAkhir.bentukTugas}): ${rpp.asesmenAkhir.instruksiTugas}`,
      { indentLeft: 360 },
    ),
  );
  children.push(buildRubricTable(rpp.asesmenAkhir.rubrikPenilaian));

  children.push(pSubHeading('VI. LEMBAR REFLEKSI MURID'));
  rpp.lembarRefleksiMurid.forEach((q, idx) => {
    children.push(pBody(`${idx + 1}. ${q}`, { indentLeft: 360 }));
  });

  children.push(pSubHeading(`VII. ${rpp.lkpdInteraktif.judul.toUpperCase()}`));
  children.push(pBody(`Petunjuk: ${rpp.lkpdInteraktif.petunjuk}`, { indentLeft: 360 }));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            cell('No', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 7 }),
            cell('Aktivitas / Tugas LKPD Interaktif', { bold: true, fill: 'E2E8F0', widthPct: 58 }),
            cell('Petunjuk / Area Jawaban', { bold: true, fill: 'E2E8F0', widthPct: 35 }),
          ],
        }),
        ...rpp.lkpdInteraktif.aktivitas.map((act) =>
          new TableRow({
            children: [
              cell(String(act.nomor), { align: AlignmentType.CENTER }),
              cell(act.pertanyaan),
              cell(act.petunjukJawaban),
            ],
          }),
        ),
      ],
    }),
  );

  const dateLine = `${config.kota},     ${rpp.bulanPembuatan}`;
  children.push(new Paragraph({ spacing: { before: 120 } }));
  children.push(buildSignatureBlock(config, dateLine));

  return children;
}

async function buildAssessmentChildren(params: {
  examLabel: string;
  quizUrl?: string;
  title: string;
  subtitle: string;
  kisiKisi: KisiKisiRow[];
  soal: AssessmentQuestion[];
  pedomanUmum?: string;
  config: TeacherConfig;
}): Promise<Array<Paragraph | Table>> {
  const qrDataUrl = params.quizUrl ? await generateQrDataUrl(params.quizUrl) : '';

  const children: Array<Paragraph | Table> = [
    pTitle(params.title),
    pBody(params.subtitle, { align: AlignmentType.CENTER, bold: true }),
    buildIdentityTable([
      ['Satuan Pendidikan', params.config.namaSekolah],
      ['Mata Pelajaran', params.config.mapel],
      ['Kelas / Tahun Ajaran', `${params.config.kelas} / ${params.config.tahunAjaran}`],
    ]),
  ];

  if (qrDataUrl && params.quizUrl) {
    const imgBytes = dataUrlToUint8Array(qrDataUrl);
    children.push(new Paragraph({ spacing: { before: 60 } }));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                margins: { top: 80, bottom: 80, left: 80, right: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new ImageRun({
                        data: imgBytes,
                        transformation: { width: 88, height: 88 },
                        type: 'png',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 78, type: WidthType.PERCENTAGE },
                margins: { top: 80, bottom: 80, left: 120, right: 100 },
                shading: { fill: 'F8FAFC' },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `QR BARCODE SOAL ONLINE SISWA — ${params.examLabel.toUpperCase()}`,
                        bold: true,
                        size: 20,
                        font: 'Calibri',
                        color: '0F172A',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 40, after: 40 },
                    children: [
                      new TextRun({
                        text: 'Siswa dapat memindai (scan) QR Barcode di samping untuk mengerjakan soal online melalui HP, mengisi Nama & Nomor Absen, serta melihat skor akhir secara otomatis.',
                        size: 20,
                        font: 'Calibri',
                        color: '334155',
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `Link Soal Online: ${params.quizUrl}`,
                        size: 20,
                        font: 'Calibri',
                        color: '0F766E',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    );
  }

  children.push(
    pSubHeading('A. KISI-KISI SOAL (TAKSONOMI BLOOM REVISI)'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            cell('No', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 6 }),
            cell('Bentuk', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 10 }),
            cell('Materi Pokok', { bold: true, fill: 'E2E8F0', widthPct: 26 }),
            cell('Indikator / CP & Tujuan Pembelajaran', { bold: true, fill: 'E2E8F0', widthPct: 44 }),
            cell('Level', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 14 }),
          ],
        }),
        ...params.kisiKisi.map(
          (k) =>
            new TableRow({
              children: [
                cell(String(k.nomorSoal), { align: AlignmentType.CENTER }),
                cell(k.bentukSoal, { align: AlignmentType.CENTER }),
                cell(k.materi),
                cell(k.indikatorCpTp),
                cell(k.levelKognitif, { align: AlignmentType.CENTER }),
              ],
            }),
        ),
      ],
    }),
    pSubHeading('B. NASKAH SOAL'),
  );

  params.soal.forEach((s) => {
    children.push(
      pBody(`${s.nomor}. [${s.bentuk}] ${s.pertanyaan}`, {
        align: AlignmentType.LEFT,
      }),
    );
    if (s.teksArab) {
      children.push(pArabic(s.teksArab));
    }
    if (s.opsi && s.opsi.length > 0) {
      s.opsi.forEach((opt) => {
        children.push(pBody(opt, { indentLeft: 420, align: AlignmentType.LEFT }));
      });
    }
  });

  children.push(pSubHeading('C. KUNCI JAWABAN & PEDOMAN PENSKORAN'));
  if (params.pedomanUmum) {
    children.push(pBody(params.pedomanUmum, { bold: true }));
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            cell('No', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 8 }),
            cell('Bentuk', { bold: true, fill: 'E2E8F0', align: AlignmentType.CENTER, widthPct: 12 }),
            cell('Kunci Jawaban', { bold: true, fill: 'E2E8F0', widthPct: 40 }),
            cell('Pembahasan / Penskoran', { bold: true, fill: 'E2E8F0', widthPct: 40 }),
          ],
        }),
        ...params.soal.map(
          (s) =>
            new TableRow({
              children: [
                cell(String(s.nomor), { align: AlignmentType.CENTER }),
                cell(s.bentuk, { align: AlignmentType.CENTER }),
                cell(s.kunciJawaban),
                cell(s.pedomanPenskoran || s.pembahasanSingkat || (s.skorMaks ? `Skor Maks: ${s.skorMaks}` : '-')),
              ],
            }),
        ),
      ],
    }),
  );

  return children;
}

async function buildBarcodeCollectionSectionChildren(
  items: Array<{
    examKey: ExamAnalysisKey;
    label: string;
    judul: string;
    count: number;
    url: string;
  }>,
  config: TeacherConfig,
): Promise<Array<Paragraph | Table>> {
  const rows: TableRow[] = [];

  for (let i = 0; i < items.length; i += 2) {
    const pair = [items[i], items[i + 1] ?? null];
    const rowCells: TableCell[] = [];

    for (const item of pair) {
      if (!item) {
        rowCells.push(
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [new Paragraph({ children: [] })],
          }),
        );
        continue;
      }

      const qrDataUrl = await generateQrDataUrl(item.url);
      const cellChildren: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: `${item.label.toUpperCase()} (${item.count} Soal)`,
              bold: true,
              size: 22,
              font: 'Calibri',
              color: '0F172A',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: item.judul,
              size: 20,
              font: 'Calibri',
              color: '334155',
            }),
          ],
        }),
      ];

      if (qrDataUrl) {
        cellChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 60 },
            children: [
              new ImageRun({
                data: dataUrlToUint8Array(qrDataUrl),
                transformation: { width: 115, height: 115 },
                type: 'png',
              }),
            ],
          }),
        );
      }

      rowCells.push(
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          margins: { top: 100, bottom: 100, left: 100, right: 100 },
          children: cellChildren,
        }),
      );
    }

    rows.push(new TableRow({ children: rowCells }));
  }

  return [
    pTitle('KUMPULAN QR BARCODE LINK SOAL ONLINE SISWA'),
    buildIdentityTable([
      ['Satuan Pendidikan', config.namaSekolah],
      ['Mata Pelajaran', config.mapel],
      ['Kelas / Tahun Ajaran', `${config.kelas} / ${config.tahunAjaran}`],
      ['Guru Pengampu', config.namaGuru],
    ]),
    new Paragraph({ spacing: { before: 80, after: 60 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows,
    }),
  ];
}

export type DocxExportTarget =
  | 'all'
  | 'prota'
  | 'promes'
  | 'rpp'
  | 'uh'
  | 'uts'
  | 'uts1'
  | 'uts2'
  | 'asas'
  | 'asas1'
  | 'asas2'
  | 'barcodes';

export async function exportWorkspaceToDocx(
  state: WorkspaceState,
  target: DocxExportTarget,
  quizLinks?: Record<string, string>,
): Promise<void> {
  const { config, perangkat, uh, uts1, uts2, asas1, asas2 } = state;

  const sections: Array<{
    properties: Record<string, unknown>;
    children: Array<Paragraph | Table>;
  }> = [];

  const portraitProps = {
    page: {
      size: { width: A4_PORTRAIT_W, height: A4_PORTRAIT_H, orientation: PageOrientation.PORTRAIT },
      margin: { top: MARGIN_2CM, bottom: MARGIN_2CM, left: MARGIN_2CM, right: MARGIN_2CM },
    },
  };

  const landscapeProps = {
    page: {
      size: { width: A4_PORTRAIT_W, height: A4_PORTRAIT_H, orientation: PageOrientation.LANDSCAPE },
      margin: { top: MARGIN_2CM, bottom: MARGIN_2CM, left: MARGIN_2CM, right: MARGIN_2CM },
    },
  };

  const numberingConfig: Array<{
    reference: string;
    levels: Array<{
      level: number;
      format: (typeof LevelFormat)[keyof typeof LevelFormat];
      text: string;
      alignment: (typeof AlignmentType)[keyof typeof AlignmentType];
      style: { paragraph: { indent: { left: number; hanging: number } } };
    }>;
  }> = [];

  if (perangkat && (target === 'all' || target === 'prota')) {
    sections.push({
      properties: portraitProps,
      children: buildProtaSectionChildren(perangkat, config),
    });
  }

  if (perangkat && (target === 'all' || target === 'promes')) {
    sections.push({
      properties: landscapeProps,
      children: buildPromesSectionChildren(1, perangkat.promes.gasal, config, perangkat.prota.fase),
    });
    sections.push({
      properties: landscapeProps,
      children: buildPromesSectionChildren(2, perangkat.promes.genap, config, perangkat.prota.fase),
    });
  }

  if (perangkat && (target === 'all' || target === 'rpp')) {
    for (let i = 0; i < perangkat.rppList.length; i++) {
      const rpp = perangkat.rppList[i];
      const refName = `rpp-num-${i + 1}`;
      numberingConfig.push({
        reference: refName,
        levels: [
          {
            level: 0,
            format: LevelFormat.DECIMAL,
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
        ],
      });
      const rppChildren = await buildRppChildren(rpp, config, perangkat.prota.fase, refName);
      sections.push({
        properties: portraitProps,
        children: rppChildren,
      });
    }
  }

  const resolveExamUrl = (
    examKey: ExamAnalysisKey,
    judul: string,
    soal: AssessmentQuestion[],
  ): string => {
    if (quizLinks?.[examKey]) return quizLinks[examKey];
    const id = stableQuizId(examKey, judul, soal[0]?.pertanyaan || '', soal.length);
    return buildQuizUrl(id, encodeAnswerKeyToken(id, soal));
  };

  const barcodeCollectionItems: Array<{
    examKey: ExamAnalysisKey;
    label: string;
    judul: string;
    count: number;
    url: string;
  }> = [];

  if (uh) {
    const uhKeys: ExamAnalysisKey[] = ['uh1', 'uh2', 'uh3', 'uh4', 'uh5'];
    for (let idx = 0; idx < uh.packages.length; idx++) {
      const pkg = uh.packages[idx];
      const examKey = uhKeys[idx] ?? 'uh1';
      const label = `Ulangan Harian ${pkg.urutan}`;
      const url = resolveExamUrl(examKey, pkg.judul, pkg.soal);
      barcodeCollectionItems.push({
        examKey,
        label,
        judul: pkg.judul,
        count: pkg.soal.length,
        url,
      });
      if (target === 'all' || target === 'uh') {
        const children = await buildAssessmentChildren({
          examLabel: label,
          quizUrl: url,
          title: pkg.judul.toUpperCase(),
          subtitle: `Semester ${pkg.semester === 1 ? 'Gasal' : 'Genap'} — Materi: ${pkg.materiPokok}`,
          kisiKisi: pkg.kisiKisi,
          soal: pkg.soal,
          config,
        });
        sections.push({
          properties: portraitProps,
          children,
        });
      }
    }
  }

  const pushUts = async (pkg: UtsPackage | null, examKey: ExamAnalysisKey, label: string) => {
    if (!pkg) return;
    const url = resolveExamUrl(examKey, pkg.judul, pkg.soal);
    barcodeCollectionItems.push({
      examKey,
      label,
      judul: pkg.judul,
      count: pkg.soal.length,
      url,
    });
    if (
      target === 'all' ||
      target === 'uts' ||
      (examKey === 'uts1' && target === 'uts1') ||
      (examKey === 'uts2' && target === 'uts2')
    ) {
      const children = await buildAssessmentChildren({
        examLabel: label,
        quizUrl: url,
        title: pkg.judul.toUpperCase(),
        subtitle: `Cakupan Bulan: ${pkg.cakupanBulan}`,
        kisiKisi: pkg.kisiKisi,
        soal: pkg.soal,
        config,
      });
      sections.push({
        properties: portraitProps,
        children,
      });
    }
  };

  await pushUts(uts1, 'uts1', 'UTS 1 (Gasal)');
  await pushUts(uts2, 'uts2', 'UTS 2 (Genap)');

  const pushAsas = async (pkg: AsasPackage | null, examKey: ExamAnalysisKey, label: string) => {
    if (!pkg) return;
    const url = resolveExamUrl(examKey, pkg.judul, pkg.soal);
    barcodeCollectionItems.push({
      examKey,
      label,
      judul: pkg.judul,
      count: pkg.soal.length,
      url,
    });
    if (
      target === 'all' ||
      target === 'asas' ||
      (examKey === 'asas1' && target === 'asas1') ||
      (examKey === 'asas2' && target === 'asas2')
    ) {
      const children = await buildAssessmentChildren({
        examLabel: label,
        quizUrl: url,
        title: pkg.judul.toUpperCase(),
        subtitle: `Cakupan: ${pkg.cakupanBulan} · ${pkg.komposisiLabel}`,
        kisiKisi: pkg.kisiKisi,
        soal: pkg.soal,
        pedomanUmum: pkg.pedomanPenskoranUmum,
        config,
      });
      sections.push({
        properties: portraitProps,
        children,
      });
    }
  };

  await pushAsas(asas1, 'asas1', 'ASAS 1 (Gasal)');
  await pushAsas(asas2, 'asas2', 'ASAS 2 (Genap)');

  if (barcodeCollectionItems.length > 0 && (target === 'all' || target === 'barcodes')) {
    const barcodeChildren = await buildBarcodeCollectionSectionChildren(
      barcodeCollectionItems,
      config,
    );
    sections.push({
      properties: portraitProps,
      children: barcodeChildren,
    });
  }

  if (sections.length === 0) {
    throw new Error('Belum ada dokumen yang selesai di-generate untuk diekspor ke DOCX.');
  }

  const doc = new Document({
    numbering: { config: numberingConfig },
    sections,
  });

  const blob = await Packer.toBlob(doc);
  const safeMapel = config.mapel.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `GuruAutoKit_${target}_${safeMapel}_Kelas${config.kelas}.docx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Keep unused PageBreak import tree-shakable if needed later
void PageBreak;
