import * as XLSX from 'xlsx';
import type { ExamAnalysisKey, StudentScoreRow, TeacherConfig } from '../types';

const EXAM_LABELS: Record<ExamAnalysisKey, string> = {
  uh1: 'UH 1',
  uh2: 'UH 2',
  uh3: 'UH 3',
  uh4: 'UH 4',
  uh5: 'UH 5',
  uts1: 'UTS 1 Gasal',
  uts2: 'UTS 2 Genap',
  asas1: 'ASAS 1 Gasal',
  asas2: 'ASAS 2 Genap',
};

export interface ComputedAnalysisStats {
  totalSiswa: number;
  rataRata: number;
  tertinggi: number;
  terendah: number;
  jumlahTuntas: number;
  persentaseKetuntasan: number;
  siswaRemedial: StudentScoreRow[];
  siswaPengayaan: StudentScoreRow[];
  butirPerluRemedial: Array<{ nomorSoal: number; persentaseBenar: number }>;
}

export function computeExamAnalysis(
  rows: StudentScoreRow[],
  kkm: number,
): ComputedAnalysisStats {
  if (rows.length === 0) {
    return {
      totalSiswa: 0,
      rataRata: 0,
      tertinggi: 0,
      terendah: 0,
      jumlahTuntas: 0,
      persentaseKetuntasan: 0,
      siswaRemedial: [],
      siswaPengayaan: [],
      butirPerluRemedial: [],
    };
  }

  const scores = rows.map((r) => Number(r.skor) || 0);
  const sum = scores.reduce((a, b) => a + b, 0);
  const rataRata = Math.round((sum / rows.length) * 10) / 10;
  const tertinggi = Math.max(...scores);
  const terendah = Math.min(...scores);
  const siswaTuntas = rows.filter((r) => r.skor >= kkm);
  const siswaRemedial = rows.filter((r) => r.skor < kkm);
  const siswaPengayaan = rows.filter((r) => r.skor >= Math.min(95, kkm + 15));

  const maxItems = Math.max(...rows.map((r) => r.butirBenar?.length ?? 0), 0);
  const butirPerluRemedial: Array<{ nomorSoal: number; persentaseBenar: number }> = [];

  for (let i = 0; i < maxItems; i++) {
    let correctCount = 0;
    let counted = 0;
    for (const row of rows) {
      if (row.butirBenar && i < row.butirBenar.length) {
        counted += 1;
        if (row.butirBenar[i] > 0) correctCount += 1;
      }
    }
    if (counted > 0) {
      const pct = Math.round((correctCount / counted) * 100);
      if (pct < 70) {
        butirPerluRemedial.push({ nomorSoal: i + 1, persentaseBenar: pct });
      }
    }
  }

  return {
    totalSiswa: rows.length,
    rataRata,
    tertinggi,
    terendah,
    jumlahTuntas: siswaTuntas.length,
    persentaseKetuntasan: Math.round((siswaTuntas.length / rows.length) * 1000) / 10,
    siswaRemedial,
    siswaPengayaan,
    butirPerluRemedial,
  };
}

export function exportAnalysisToXlsx(
  analisisNilai: Record<ExamAnalysisKey, StudentScoreRow[]>,
  config: TeacherConfig,
  onlyKey?: ExamAnalysisKey,
): void {
  const wb = XLSX.utils.book_new();
  const keys: ExamAnalysisKey[] = onlyKey
    ? [onlyKey]
    : ['uh1', 'uh2', 'uh3', 'uh4', 'uh5', 'uts1', 'uts2', 'asas1', 'asas2'];

  const summaryRows: Array<Record<string, string | number>> = [];

  for (const key of keys) {
    const rows = analisisNilai[key] || [];
    const stats = computeExamAnalysis(rows, config.kkm);

    summaryRows.push({
      Penilaian: EXAM_LABELS[key],
      'Jumlah Siswa': stats.totalSiswa,
      'KKM / KKTP': config.kkm,
      'Rata-Rata Kelas': stats.rataRata,
      'Nilai Tertinggi': stats.tertinggi,
      'Nilai Terendah': stats.terendah,
      'Siswa Tuntas': stats.jumlahTuntas,
      'Ketuntasan (%)': `${stats.persentaseKetuntasan}%`,
      'Perlu Remedial': stats.siswaRemedial.map((s) => s.nama).join(', ') || '-',
      'Soal Perlu Remedial (<70%)':
        stats.butirPerluRemedial.map((b) => `No.${b.nomorSoal} (${b.persentaseBenar}%)`).join(', ') || '-',
    });

    const sheetData = rows.map((r, idx) => ({
      No: idx + 1,
      'No. Absen': r.absen || String(idx + 1).padStart(2, '0'),
      'Nama Siswa': r.nama,
      Nilai: r.skor,
      Status: r.skor >= config.kkm ? 'Tuntas' : 'Remedial',
      'Tindak Lanjut':
        r.skor < config.kkm
          ? 'Remedial'
          : r.skor >= Math.min(95, config.kkm + 15)
            ? 'Pengayaan'
            : 'Tuntas Reguler',
    }));

    const ws = XLSX.utils.json_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, EXAM_LABELS[key]);
  }

  if (!onlyKey) {
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Nilai');
  }

  const safeMapel = config.mapel.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `Analisis_Nilai_${onlyKey ? EXAM_LABELS[onlyKey].replace(/\s+/g, '_') : 'Lengkap'}_${safeMapel}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportAnalysisToCsv(
  rows: StudentScoreRow[],
  examLabel: string,
  config: TeacherConfig,
): void {
  const header = ['No', 'No. Absen', 'Nama Siswa', 'Nilai', 'KKM', 'Status'];
  const lines = [
    header.join(','),
    ...rows.map((r, idx) =>
      [
        idx + 1,
        `"${(r.absen || String(idx + 1).padStart(2, '0')).replace(/"/g, '""')}"`,
        `"${r.nama.replace(/"/g, '""')}"`,
        r.skor,
        config.kkm,
        r.skor >= config.kkm ? 'Tuntas' : 'Remedial',
      ].join(','),
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Analisis_${examLabel.replace(/\s+/g, '_')}_${config.mapel.replace(/[^a-zA-Z0-9]+/g, '_')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
