import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { ExamAnalysisKey, TeacherRecapRow } from '../types';
import { pickHighestRecapRows } from '../utils/quizId';

const EXAM_LABEL_MAP: Record<ExamAnalysisKey, string> = {
  uh1: 'UH 1',
  uh2: 'UH 2',
  uh3: 'UH 3',
  uh4: 'UH 4',
  uh5: 'UH 5',
  uts1: 'UTS 1 (Gasal)',
  uts2: 'UTS 2 (Genap)',
  asas1: 'ASAS 1 (Gasal)',
  asas2: 'ASAS 2 (Genap)',
};

interface TeacherRecapPanelProps {
  teacherUser: User | null;
  authLoading: boolean;
  authError: string | null;
  recapRows: TeacherRecapRow[];
  recapLoading: boolean;
  recapError: string | null;
  lastSyncedAt: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshRecap: () => void;
}

export const TeacherRecapPanel: React.FC<TeacherRecapPanelProps> = ({
  teacherUser,
  authLoading,
  authError,
  recapRows,
  recapLoading,
  recapError,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onRefreshRecap,
}) => {
  const [filterExam, setFilterExam] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const highestRows = useMemo(() => pickHighestRecapRows(recapRows), [recapRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return highestRows.filter((row) => {
      if (filterExam !== 'all' && row.examKey !== filterExam) return false;
      if (!q) return true;
      return (
        row.nama.toLowerCase().includes(q) ||
        row.absen.toLowerCase().includes(q) ||
        row.mapel.toLowerCase().includes(q) ||
        row.judulUjian.toLowerCase().includes(q)
      );
    });
  }, [highestRows, filterExam, searchQuery]);

  const stats = useMemo(() => {
    const total = filteredRows.length;
    if (total === 0) {
      return { total: 0, rataRata: 0, tuntas: 0, persenTuntas: 0 };
    }
    const sum = filteredRows.reduce((acc, r) => acc + r.skorAkhir, 0);
    const tuntas = filteredRows.filter((r) => r.skorAkhir >= (r.kkm || 75)).length;
    return {
      total,
      rataRata: Math.round((sum / total) * 10) / 10,
      tuntas,
      persenTuntas: Math.round((tuntas / total) * 100),
    };
  }, [filteredRows]);

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const sheetRows = filteredRows.map((r, idx) => ({
      No: idx + 1,
      'Jenis Soal': EXAM_LABEL_MAP[r.examKey] || r.examKey.toUpperCase(),
      'Judul Ujian': r.judulUjian,
      'Mata Pelajaran': r.mapel,
      Kelas: r.kelas,
      'Nama Siswa': r.nama,
      'No. Absen': r.absen,
      'Nilai Tertinggi': r.skorAkhir,
      'Jumlah Benar': `${r.jumlahBenar}/${r.totalSoal}`,
      KKM: r.kkm,
      Status: r.skorAkhir >= (r.kkm || 75) ? 'Tuntas' : 'Remedial',
      'Email Guru': teacherUser?.email || '-',
      'Waktu Kirim': new Date(r.submittedAt).toLocaleString('id-ID'),
    }));

    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai Tertinggi');
    const safeEmail = (teacherUser?.email || 'guru').split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Rekap_Nilai_Tertinggi_${safeEmail}.xlsx`);
  };

  return (
    <section
      id="rekap-nilai-google-section"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            Rekap Nilai Siswa Online (Akun Google Guru)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Otomatis merekap nilai tertinggi dari setiap siswa per jenis ujian yang terikat pada alamat email Google guru.
          </p>
        </div>

        {teacherUser ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="font-medium truncate max-w-[230px]">
                {teacherUser.email}
              </span>
            </div>
            <button
              type="button"
              disabled={recapLoading}
              onClick={onRefreshRecap}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
            >
              {recapLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Muat Ulang Rekap
            </button>
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white rounded-lg whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh Excel (.XLSX)
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={authLoading}
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            {authLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            Masuk dengan Akun Google Guru
          </button>
        )}
      </div>

      {authError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
          {authError}
        </div>
      )}

      {!teacherUser ? (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 text-sm text-slate-700 space-y-2">
          <p className="font-semibold text-slate-900">
            Masuk dengan akun Google Anda (misal: roserosidah977@gmail.com)
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Setelah masuk, seluruh link dan QR barcode soal online yang Anda buat otomatis tersinkron ke akun Google tersebut. Setiap siswa yang memindai barcode dari HP dan mengirim jawaban akan langsung masuk ke tabel rekap nilai di bawah ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {recapError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              {recapError}
            </div>
          )}

          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <p className="text-xs text-slate-500">Total Jawaban Masuk</p>
              <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
                {stats.total}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <p className="text-xs text-slate-500">Rata-Rata Skor</p>
              <p className="text-2xl font-bold font-mono-tabular text-teal-800 mt-1">
                {stats.rataRata}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <p className="text-xs text-slate-500">Siswa Tuntas KKM</p>
              <p className="text-2xl font-bold font-mono-tabular text-emerald-700 mt-1">
                {stats.tuntas}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({stats.persenTuntas}%)
                </span>
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <p className="text-xs text-slate-500">Sinkron Akun Google</p>
              <p className="text-xs font-semibold text-slate-800 mt-2 truncate">
                {lastSyncedAt
                  ? `Terakhir: ${new Date(lastSyncedAt).toLocaleTimeString('id-ID')}`
                  : 'Tersinkron Otomatis'}
              </p>
            </div>
          </div>

          {/* Filter & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterExam}
                onChange={(e) => setFilterExam(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">Semua Jenis Soal ({highestRows.length})</option>
                {(Object.keys(EXAM_LABEL_MAP) as ExamAnalysisKey[]).map((key) => (
                  <option key={key} value={key}>
                    {EXAM_LABEL_MAP[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative min-w-[240px] flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, absen, atau mapel..."
                className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Student Score Table */}
          {filteredRows.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-lg p-8 text-center text-xs text-slate-500">
              {recapLoading
                ? 'Memuat data nilai siswa dari server...'
                : 'Belum ada siswa yang mengumpulkan nilai untuk filter ini. Bagikan link atau QR barcode soal kepada siswa untuk mulai merekam nilai.'}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 border-b border-slate-200">
                    <th className="px-3 py-2.5 text-center w-12">No</th>
                    <th className="px-3 py-2.5 text-left">Jenis Soal</th>
                    <th className="px-3 py-2.5 text-left">Mapel & Kelas</th>
                    <th className="px-3 py-2.5 text-left">Nama Siswa</th>
                    <th className="px-3 py-2.5 text-center">Absen</th>
                    <th className="px-3 py-2.5 text-center">Nilai Tertinggi</th>
                    <th className="px-3 py-2.5 text-center">Benar</th>
                    <th className="px-3 py-2.5 text-center">Status</th>
                    <th className="px-3 py-2.5 text-left">Waktu Kirim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRows.map((row, idx) => {
                    const isTuntas = row.skorAkhir >= (row.kkm || 75);
                    return (
                      <tr key={`${row.quizId}-${row.id}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 text-center font-mono-tabular text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                          {EXAM_LABEL_MAP[row.examKey] || row.examKey.toUpperCase()}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {row.mapel} · Kls {row.kelas}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nama}</td>
                        <td className="px-3 py-2.5 text-center font-mono-tabular text-slate-700">
                          {row.absen}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono-tabular font-bold text-slate-900">
                          {row.skorAkhir}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono-tabular text-slate-600">
                          {row.jumlahBenar}/{row.totalSoal}
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {isTuntas ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Tuntas
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Remedial
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono-tabular text-slate-500 whitespace-nowrap">
                          {new Date(row.submittedAt).toLocaleString('id-ID', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
