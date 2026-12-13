import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { createSampleStudentScores } from '../data/curriculum';
import type { ExamAnalysisKey, StudentScoreRow, TeacherConfig } from '../types';
import {
  computeExamAnalysis,
  exportAnalysisToCsv,
  exportAnalysisToXlsx,
} from '../utils/exportXlsx';

interface GradeAnalysisPanelProps {
  examKey: ExamAnalysisKey;
  examLabel: string;
  questionCount: number;
  rows: StudentScoreRow[];
  allAnalisis: Record<ExamAnalysisKey, StudentScoreRow[]>;
  config: TeacherConfig;
  onChangeRows: (next: StudentScoreRow[]) => void;
}

export const GradeAnalysisPanel: React.FC<GradeAnalysisPanelProps> = ({
  examKey,
  examLabel,
  questionCount,
  rows,
  allAnalisis,
  config,
  onChangeRows,
}) => {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [newName, setNewName] = useState('');
  const [newAbsen, setNewAbsen] = useState('');
  const [newScore, setNewScore] = useState('80');

  const stats = useMemo(
    () => computeExamAnalysis(rows, config.kkm),
    [rows, config.kkm],
  );

  const handleScoreChange = (id: string, val: string) => {
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    onChangeRows(
      rows.map((r) => {
        if (r.id !== id) return r;
        const targetCorrect = Math.round((num / 100) * questionCount);
        return {
          ...r,
          skor: num,
          butirBenar: Array.from({ length: questionCount }, (_, idx) =>
            idx < targetCorrect ? 1 : 0,
          ),
        };
      }),
    );
  };

  const handleNameChange = (id: string, nama: string) => {
    onChangeRows(rows.map((r) => (r.id === id ? { ...r, nama } : r)));
  };

  const handleAbsenChange = (id: string, absen: string) => {
    onChangeRows(rows.map((r) => (r.id === id ? { ...r, absen } : r)));
  };

  const handleDelete = (id: string) => {
    onChangeRows(rows.filter((r) => r.id !== id));
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const skor = Math.max(0, Math.min(100, Number(newScore) || 0));
    const targetCorrect = Math.round((skor / 100) * questionCount);
    onChangeRows([
      ...rows,
      {
        id: `std-${Date.now()}`,
        nama: newName.trim(),
        absen: newAbsen.trim() || String(rows.length + 1).padStart(2, '0'),
        skor,
        butirBenar: Array.from({ length: questionCount }, (_, idx) =>
          idx < targetCorrect ? 1 : 0,
        ),
      },
    ]);
    setNewName('');
    setNewAbsen('');
    setNewScore('80');
  };

  const handleImportPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: StudentScoreRow[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/\t|,|;/).map((p) => p.trim());
      if (parts.length >= 2) {
        const nama = parts[0];
        const skor = Math.max(0, Math.min(100, Number.parseFloat(parts[1]) || 0));
        const targetCorrect = Math.round((skor / 100) * questionCount);
        parsed.push({
          id: `imp-${Date.now()}-${idx}`,
          nama,
          skor,
          butirBenar: Array.from({ length: questionCount }, (_, q) =>
            q < targetCorrect ? 1 : 0,
          ),
        });
      }
    });
    if (parsed.length > 0) {
      onChangeRows(parsed);
      setPasteText('');
      setPasteOpen(false);
    }
  };

  return (
    <section className="mt-8 bg-white border border-slate-200 rounded-xl p-6 no-print">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            Analisis Nilai & Ketuntasan — {examLabel}
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            KKM / KKTP: <span className="font-mono-tabular font-semibold text-slate-900">{config.kkm}</span>
            <span className="mx-2 text-slate-300">·</span>
            Edit nilai langsung atau tempel daftar nilai dari Excel/CSV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Tempel Data Excel
          </button>
          <button
            type="button"
            onClick={() => onChangeRows(createSampleStudentScores(questionCount))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Data Contoh
          </button>
          <button
            type="button"
            onClick={() => exportAnalysisToCsv(rows, examLabel, config)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => exportAnalysisToXlsx(allAnalisis, config, examKey)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Unduh XLSX ({examLabel})
          </button>
          <button
            type="button"
            onClick={() => exportAnalysisToXlsx(allAnalisis, config)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Rekap Lengkap XLSX
          </button>
        </div>
      </div>

      {pasteOpen && (
        <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs font-medium text-slate-700 mb-2">
            Tempel baris data berformat: <span className="font-mono-tabular">Nama Siswa, Nilai</span> (pisahkan dengan koma, titik koma, atau Tab dari Excel)
          </p>
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Ahmad Fauzan, 88\nAisyah Nur, 92\nBagus Pratama, 68'}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleImportPaste}
              className="px-3 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
            >
              Terapkan Data
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Rata-Rata Kelas</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {stats.rataRata}
          </p>
        </div>
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Nilai Tertinggi / Terendah</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {stats.tertinggi} <span className="text-slate-400 text-base">/</span> {stats.terendah}
          </p>
        </div>
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Ketuntasan Klasikal</p>
          <p className="text-2xl font-semibold text-teal-700 font-mono-tabular mt-1">
            {stats.persentaseKetuntasan}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {stats.jumlahTuntas} dari {stats.totalSiswa} siswa
          </p>
        </div>
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs text-slate-500">Remedial / Pengayaan</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {stats.siswaRemedial.length} <span className="text-slate-400 text-base">/</span> {stats.siswaPengayaan.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Siswa perlu tindak lanjut</p>
        </div>
      </div>

      {/* Remedial & Enrichment Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-sm">
        <div className="p-4 border border-slate-200 rounded-lg">
          <p className="font-semibold text-slate-900 mb-1">Rekomendasi Remedial & Butir Soal</p>
          <p className="text-slate-600 text-xs leading-relaxed">
            <strong>Siswa Remedial (&lt; {config.kkm}):</strong>{' '}
            {stats.siswaRemedial.length > 0
              ? stats.siswaRemedial.map((s) => `${s.nama} (${s.skor})`).join(', ')
              : 'Semua siswa telah mencapai ketuntasan.'}
          </p>
          <p className="text-slate-600 text-xs leading-relaxed mt-1.5">
            <strong>Butir Soal Perlu Penguatan (&lt; 70% benar):</strong>{' '}
            {stats.butirPerluRemedial.length > 0
              ? stats.butirPerluRemedial
                  .slice(0, 8)
                  .map((b) => `Soal No. ${b.nomorSoal} (${b.persentaseBenar}%)`)
                  .join(', ')
              : 'Seluruh butir soal memiliki daya serap baik.'}
          </p>
        </div>
        <div className="p-4 border border-slate-200 rounded-lg">
          <p className="font-semibold text-slate-900 mb-1">Program Pengayaan</p>
          <p className="text-slate-600 text-xs leading-relaxed">
            <strong>Siswa Pengayaan (≥ {Math.min(95, config.kkm + 15)}):</strong>{' '}
            {stats.siswaPengayaan.length > 0
              ? stats.siswaPengayaan.map((s) => `${s.nama} (${s.skor})`).join(', ')
              : 'Belum ada siswa dalam kategori pengayaan lanjutan.'}
          </p>
          <p className="text-slate-600 text-xs leading-relaxed mt-1.5">
            <strong>Bentuk Tindak Lanjut:</strong> Pemberian soal HOTS/proyek pengayaan bagi siswa tuntas tinggi dan bimbingan tutor sebaya untuk kelompok remedial.
          </p>
        </div>
      </div>

      {/* Editable Student Table */}
      <div className="mt-5 overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100 text-slate-700 text-xs font-semibold">
            <tr>
              <th className="px-3 py-2.5 w-12 text-center">No</th>
              <th className="px-3 py-2.5 w-24 text-center">Absen</th>
              <th className="px-3 py-2.5">Nama Siswa</th>
              <th className="px-3 py-2.5 w-28 text-right">Nilai (0–100)</th>
              <th className="px-3 py-2.5 w-36">Status</th>
              <th className="px-3 py-2.5 w-40">Tindak Lanjut</th>
              <th className="px-3 py-2.5 w-14 text-center">Hapus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row, idx) => {
              const tuntas = row.skor >= config.kkm;
              const pengayaan = row.skor >= Math.min(95, config.kkm + 15);
              return (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 text-center font-mono-tabular text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="text"
                      value={row.absen ?? String(idx + 1).padStart(2, '0')}
                      onChange={(e) => handleAbsenChange(row.id, e.target.value)}
                      className="w-16 text-center font-mono-tabular bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-1 text-slate-800 focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={row.nama}
                      onChange={(e) => handleNameChange(row.id, e.target.value)}
                      className="w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-2 py-1 text-slate-900 focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={row.skor}
                      onChange={(e) => handleScoreChange(row.id, e.target.value)}
                      className="w-20 text-right font-mono-tabular border border-slate-300 rounded px-2 py-1 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </td>
                  <td className="px-3 py-2">
                    {tuntas ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Tuntas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Remedial
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {!tuntas ? 'Bimbingan Remedial' : pengayaan ? 'Pengayaan HOTS' : 'Tuntas Reguler'}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
                      aria-label={`Hapus ${row.nama}`}
                      className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Student Form */}
      <form onSubmit={handleAddStudent} className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newAbsen}
          onChange={(e) => setNewAbsen(e.target.value)}
          placeholder="No. Absen"
          className="w-24 font-mono-tabular border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tambah nama siswa baru..."
          className="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <input
          type="number"
          min={0}
          max={100}
          value={newScore}
          onChange={(e) => setNewScore(e.target.value)}
          className="w-24 font-mono-tabular border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Siswa
        </button>
      </form>
    </section>
  );
};
