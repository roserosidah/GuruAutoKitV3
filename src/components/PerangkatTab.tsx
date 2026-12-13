import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileDown,
  Printer,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { PROMES_MONTHS_GASAL, PROMES_MONTHS_GENAP } from '../data/curriculum';
import { getBtuBookReference } from '../data/btuDriveReferences';
import type {
  PerangkatModule,
  PromesRow,
  ProtaItem,
  RppItem,
  RppRubricRow,
  TeacherConfig,
} from '../types';
import type { DocxExportTarget } from '../utils/exportDocx';
import { generateQrDataUrl } from '../utils/qrHelper';
import { SignatureFooter } from './SignatureFooter';

interface PerangkatTabProps {
  perangkat: PerangkatModule | null;
  config: TeacherConfig;
  isGenerating: boolean;
  onGeneratePerangkat: () => void;
  onUpdateConfig: (patch: Partial<TeacherConfig>) => void;
  onUpdateProtaItem: (id: string, patch: Partial<ProtaItem>) => void;
  onUpdateRppItem: (id: string, patch: Partial<RppItem>) => void;
  onExportDocx: (target: DocxExportTarget) => void;
}

const RubricTableView: React.FC<{ rows: RppRubricRow[]; title: string }> = ({
  rows,
  title,
}) => (
  <div className="mt-3 overflow-x-auto">
    <p className="text-xs font-semibold text-slate-700 mb-1.5">{title}</p>
    <table className="w-full text-xs border-collapse border border-slate-400">
      <thead>
        <tr className="bg-slate-100 text-slate-900">
          <th className="border border-slate-400 px-2.5 py-2 text-left w-1/5">Aspek</th>
          <th className="border border-slate-400 px-2.5 py-2 text-left w-1/5">Sangat Baik (4)</th>
          <th className="border border-slate-400 px-2.5 py-2 text-left w-1/5">Baik (3)</th>
          <th className="border border-slate-400 px-2.5 py-2 text-left w-1/5">Cukup (2)</th>
          <th className="border border-slate-400 px-2.5 py-2 text-left w-1/5">Perlu Bimbingan (1)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, idx) => (
          <tr key={idx} className="align-top">
            <td className="border border-slate-400 px-2.5 py-2 font-semibold text-slate-900">
              {r.aspek}
            </td>
            <td className="border border-slate-400 px-2.5 py-2 text-slate-700">{r.sangatBaik}</td>
            <td className="border border-slate-400 px-2.5 py-2 text-slate-700">{r.baik}</td>
            <td className="border border-slate-400 px-2.5 py-2 text-slate-700">{r.cukup}</td>
            <td className="border border-slate-400 px-2.5 py-2 text-slate-700">
              {r.perluBimbingan}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const PerangkatTab: React.FC<PerangkatTabProps> = ({
  perangkat,
  config,
  isGenerating,
  onGeneratePerangkat,
  onUpdateConfig,
  onUpdateProtaItem,
  onUpdateRppItem,
  onExportDocx,
}) => {
  const [subTab, setSubTab] = useState<'prota' | 'promes' | 'rpp'>('prota');
  const [selectedRppIdx, setSelectedRppIdx] = useState(0);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [lkpdAnswers, setLkpdAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!perangkat?.rppList?.length) return;
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const rpp of perangkat.rppList) {
        next[rpp.id] = await generateQrDataUrl(rpp.videoPembelajaran.url);
      }
      if (!cancelled) setQrMap(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [perangkat?.rppList]);

  if (!perangkat) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto">
        <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">
          Perangkat Prota, Promes & RPP Belum Dibuat
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 mb-5">
          Klik tombol di bawah untuk menyusun Program Tahunan, Program Semester (Landscape), dan RPP Pembelajaran Mendalam lengkap untuk {config.mapel} Kelas {config.kelas}.
        </p>
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGeneratePerangkat}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {isGenerating ? 'Sedang Menyusun Perangkat...' : 'Generate Prota / Promes / RPP'}
        </button>
      </div>
    );
  }

  const { prota, promes, rppList } = perangkat;
  const totalSem1 = prota.items
    .filter((i) => i.semester === 1)
    .reduce((sum, i) => sum + i.alokasiJp, 0);
  const totalSem2 = prota.items
    .filter((i) => i.semester === 2)
    .reduce((sum, i) => sum + i.alokasiJp, 0);

  const activeRpp = rppList[Math.min(selectedRppIdx, Math.max(0, rppList.length - 1))];

  const renderPromesTable = (semester: 1 | 2, rows: PromesRow[]) => {
    const months = semester === 1 ? PROMES_MONTHS_GASAL : PROMES_MONTHS_GENAP;
    const dateLine = `${config.kota},     ${semester === 1 ? 'Juli' : 'Januari'} ${
      config.tahunAjaran.split('/')[semester === 1 ? 0 : 1] || ''
    }`;

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 print-doc-container print-landscape">
        <h3 className="text-base font-bold text-center text-slate-900 uppercase tracking-tight">
          PROGRAM SEMESTER (PROMES) {semester === 1 ? 'GASAL' : 'GENAP'}
        </h3>

        <div className="mt-4 grid grid-cols-[180px_12px_1fr] gap-y-1 text-xs sm:text-sm text-slate-800 max-w-2xl">
          <span className="font-semibold">Satuan Pendidikan</span>
          <span className="font-semibold">:</span>
          <span>{config.namaSekolah}</span>
          <span className="font-semibold">Kelas / Fase</span>
          <span className="font-semibold">:</span>
          <span>
            {config.kelas} / {prota.fase} ({config.mapel})
          </span>
          <span className="font-semibold">Semester</span>
          <span className="font-semibold">:</span>
          <span>{semester === 1 ? '1 (Gasal / Juli – Desember)' : '2 (Genap / Januari – Juni)'}</span>
          <span className="font-semibold">Tahun Ajaran</span>
          <span className="font-semibold">:</span>
          <span className="font-mono-tabular">{config.tahunAjaran}</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse border border-slate-400 min-w-[920px]">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th rowSpan={2} className="border border-slate-400 px-2 py-2 text-center w-9">
                  No
                </th>
                <th rowSpan={2} className="border border-slate-400 px-2.5 py-2 text-left min-w-[260px]">
                  Materi Pokok / Kegiatan
                </th>
                <th rowSpan={2} className="border border-slate-400 px-2 py-2 text-center w-12">
                  JP
                </th>
                {months.map((m) => (
                  <th
                    key={m.key}
                    colSpan={m.weeks.length}
                    className="border border-slate-400 px-1.5 py-1.5 text-center"
                  >
                    {m.label}
                  </th>
                ))}
                <th rowSpan={2} className="border border-slate-400 px-2 py-2 text-left min-w-[110px]">
                  Keterangan
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-700">
                {months.flatMap((m) =>
                  m.weeks.map((w) => (
                    <th
                      key={`${m.key}-${w}`}
                      className="border border-slate-400 px-1 py-1 text-center font-mono-tabular w-7"
                    >
                      {w}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={
                    row.jenis === 'uts' || row.jenis === 'asas'
                      ? 'bg-amber-50/70 font-semibold'
                      : row.jenis === 'uh'
                        ? 'bg-slate-50/60'
                        : ''
                  }
                >
                  <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-tabular">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-400 px-2.5 py-1.5 text-slate-900">
                    {row.materiPokok}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-tabular">
                    {row.alokasiJp}
                  </td>
                  {months.flatMap((m) =>
                    m.weeks.map((w) => {
                      const val = row.distribusiMinggu[`${m.key}_w${w}`];
                      return (
                        <td
                          key={`${row.id}-${m.key}-${w}`}
                          className="border border-slate-400 px-1 py-1.5 text-center font-mono-tabular text-slate-800"
                        >
                          {val || ''}
                        </td>
                      );
                    }),
                  )}
                  <td className="border border-slate-400 px-2 py-1.5 text-slate-600">
                    {row.keterangan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <SignatureFooter config={config} dateLine={dateLine} />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('prota')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'prota'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Program Tahunan (Prota)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('promes')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'promes'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Program Semester (Landscape)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rpp')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'rpp'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            RPP Mendalam ({rppList.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak A4
          </button>
          <button
            type="button"
            onClick={() => onExportDocx(subTab)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh {subTab.toUpperCase()} (.DOCX)
          </button>
        </div>
      </div>

      {/* PROTA VIEW */}
      {subTab === 'prota' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-doc-container">
          <h2 className="text-lg font-bold text-center text-slate-900 uppercase">
            PROGRAM TAHUNAN (PROTA)
          </h2>

          {/* Aligned Colons & Quick Schedule Controls */}
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="grid grid-cols-[180px_12px_1fr] gap-y-1.5 text-sm text-slate-800">
              <span className="font-semibold">Satuan Pendidikan</span>
              <span className="font-semibold">:</span>
              <span>{config.namaSekolah}</span>
              <span className="font-semibold">Mata Pelajaran</span>
              <span className="font-semibold">:</span>
              <span>{config.mapel}</span>
              <span className="font-semibold">Kelas / Fase</span>
              <span className="font-semibold">:</span>
              <span>
                {config.kelas} / {prota.fase}
              </span>
              <span className="font-semibold">Tahun Ajaran</span>
              <span className="font-semibold">:</span>
              <span className="font-mono-tabular">{config.tahunAjaran}</span>
              <span className="font-semibold">Regulasi Rujukan</span>
              <span className="font-semibold">:</span>
              <span>{prota.regulasiRujukan}</span>
              {(prota.sumberBtuDrive || getBtuBookReference(config.jenjang, config.kelas, config.mapel).isAutoIntegrated) && (() => {
                const btu = getBtuBookReference(config.jenjang, config.kelas, config.mapel);
                return (
                  <>
                    <span className="font-semibold">Sumber Buku Teks</span>
                    <span className="font-semibold">:</span>
                    <span className="break-words">
                      {btu.isAutoIntegrated && btu.pdfViewUrl ? (
                        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <a
                            href={btu.pdfViewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-teal-700 hover:underline font-medium inline-flex items-center gap-1"
                          >
                            {btu.pdfTitle}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <span className="text-slate-400">·</span>
                          <a
                            href={btu.rootFolderUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-600 hover:text-slate-900 hover:underline inline-flex items-center gap-1"
                          >
                            Folder BTU Kemenag Drive
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </span>
                      ) : (
                        prota.sumberBtuDrive
                      )}
                    </span>
                  </>
                );
              })()}
            </div>

            <div className="grid grid-cols-[180px_12px_1fr] gap-y-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <span className="font-semibold self-center">Jam per Minggu</span>
              <span className="font-semibold self-center">:</span>
              <div className="flex items-center gap-2">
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
                  className="w-20 font-mono-tabular border border-slate-300 bg-white rounded px-2 py-1 text-sm no-print"
                />
                <span className="font-mono-tabular text-xs text-slate-600">
                  {config.jamPerMinggu} JP / minggu
                </span>
              </div>

              <span className="font-semibold self-center">Minggu Efektif Sem 1</span>
              <span className="font-semibold self-center">:</span>
              <div className="flex items-center gap-2">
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
                  className="w-20 font-mono-tabular border border-slate-300 bg-white rounded px-2 py-1 text-sm no-print"
                />
                <span className="font-mono-tabular text-xs text-slate-600">
                  {config.mingguEfektifSem1} minggu ({config.jamPerMinggu * config.mingguEfektifSem1} JP)
                </span>
              </div>

              <span className="font-semibold self-center">Minggu Efektif Sem 2</span>
              <span className="font-semibold self-center">:</span>
              <div className="flex items-center gap-2">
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
                  className="w-20 font-mono-tabular border border-slate-300 bg-white rounded px-2 py-1 text-sm no-print"
                />
                <span className="font-mono-tabular text-xs text-slate-600">
                  {config.mingguEfektifSem2} minggu ({config.jamPerMinggu * config.mingguEfektifSem2} JP)
                </span>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500 no-print">
            Catatan: Anda dapat mengedit langsung Materi Pokok, CP, Tujuan Pembelajaran, maupun Bulan/Keterangan di tabel bawah. Mengubah Jam/Minggu atau Minggu Efektif otomatis menghitung ulang Alokasi JP Prota, Promes, dan RPP.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-10">No</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-20">Semester</th>
                  <th className="border border-slate-400 px-3 py-2 text-left min-w-[220px]">
                    Materi Pokok / Submateri
                  </th>
                  <th className="border border-slate-400 px-3 py-2 text-left min-w-[280px]">
                    Fase / CP & Tujuan Pembelajaran
                  </th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-28">
                    Alokasi Waktu
                  </th>
                  <th className="border border-slate-400 px-3 py-2 text-left w-36">
                    Bulan / Ket.
                  </th>
                </tr>
              </thead>
              <tbody>
                {prota.items.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`align-top ${
                      item.jenis !== 'materi' ? 'bg-amber-50/60 font-medium' : ''
                    }`}
                  >
                    <td className="border border-slate-400 px-2.5 py-2 text-center font-mono-tabular">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-center">
                      {item.semester === 1 ? 'Gasal' : 'Genap'}
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 space-y-1">
                      <input
                        type="text"
                        value={item.materiPokok}
                        onChange={(e) =>
                          onUpdateProtaItem(item.id, { materiPokok: e.target.value })
                        }
                        className="w-full font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.submateri}
                        onChange={(e) =>
                          onUpdateProtaItem(item.id, { submateri: e.target.value })
                        }
                        className="w-full text-xs text-slate-600 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none"
                      />
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 space-y-1 text-justify">
                      <textarea
                        rows={2}
                        value={item.cp}
                        onChange={(e) => onUpdateProtaItem(item.id, { cp: e.target.value })}
                        className="w-full text-xs text-slate-700 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none resize-y"
                      />
                      <textarea
                        rows={2}
                        value={item.tujuanPembelajaran}
                        onChange={(e) =>
                          onUpdateProtaItem(item.id, {
                            tujuanPembelajaran: e.target.value,
                          })
                        }
                        className="w-full text-xs text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none resize-y"
                      />
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-center font-mono-tabular">
                      <div className="font-semibold text-slate-900">{item.alokasiJp} JP</div>
                      <div className="text-xs text-slate-500">
                        ({item.alokasiPertemuan} Pert.)
                      </div>
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2">
                      <input
                        type="text"
                        value={item.bulanKeterangan}
                        onChange={(e) =>
                          onUpdateProtaItem(item.id, {
                            bulanKeterangan: e.target.value,
                          })
                        }
                        className="w-full text-xs text-slate-800 bg-transparent border border-transparent hover:border-slate-300 focus:border-teal-600 focus:bg-white rounded px-1.5 py-0.5 focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}

                <tr className="bg-slate-100 font-semibold text-slate-900">
                  <td colSpan={4} className="border border-slate-400 px-3 py-2.5 text-right">
                    Jumlah JP Semester 1 (Gasal) / Semester 2 (Genap) / Total Tahunan
                  </td>
                  <td
                    colSpan={2}
                    className="border border-slate-400 px-3 py-2.5 text-center font-mono-tabular"
                  >
                    {totalSem1} JP + {totalSem2} JP = {totalSem1 + totalSem2} JP
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <SignatureFooter
            config={config}
            dateLine={`${config.kota},     ${new Intl.DateTimeFormat('id-ID', {
              month: 'long',
              year: 'numeric',
            }).format(new Date())}`}
          />
        </div>
      )}

      {/* PROMES VIEW (Landscape) */}
      {subTab === 'promes' && (
        <div className="space-y-6">
          {renderPromesTable(1, promes.gasal)}
          <div className="print-page-break" />
          {renderPromesTable(2, promes.genap)}
        </div>
      )}

      {/* RPP PEMBELAJARAN MENDALAM VIEW */}
      {subTab === 'rpp' && activeRpp && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-3 no-print">
            <span className="text-xs font-semibold text-slate-600 px-2">Pilih RPP:</span>
            {rppList.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRppIdx(idx)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  idx === selectedRppIdx
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                RPP {r.urutan}: {r.materiPokok.slice(0, 26)}
                {r.materiPokok.length > 26 ? '…' : ''}
              </button>
            ))}
          </div>

          <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 print-doc-container text-sm text-slate-800">
            <header className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-bold text-center text-slate-900 uppercase">
                RENCANA PELAKSANAAN PEMBELAJARAN (RPP {activeRpp.urutan})
              </h2>
              <p className="text-xs text-center text-slate-500 mt-0.5">
                Pendekatan Pembelajaran Mendalam (Deep Learning)
              </p>

              <div className="mt-4 grid grid-cols-[170px_12px_1fr] gap-y-1 text-sm">
                <span className="font-semibold">Satuan Pendidikan</span>
                <span className="font-semibold">:</span>
                <span>{config.namaSekolah}</span>
                <span className="font-semibold">Mata Pelajaran</span>
                <span className="font-semibold">:</span>
                <span>{config.mapel}</span>
                <span className="font-semibold">Kelas / Fase / Smt</span>
                <span className="font-semibold">:</span>
                <span>
                  {config.kelas} / {prota.fase} /{' '}
                  {activeRpp.semester === 1 ? 'Gasal' : 'Genap'}
                </span>
                <span className="font-semibold">Materi Pokok</span>
                <span className="font-semibold">:</span>
                <span className="font-medium text-slate-900">
                  {activeRpp.materiPokok} ({activeRpp.submateri})
                </span>
                <span className="font-semibold">Alokasi Waktu</span>
                <span className="font-semibold">:</span>
                <span className="font-mono-tabular">
                  {activeRpp.alokasiJp} JP ({activeRpp.alokasiPertemuan} Pertemuan)
                </span>
                <span className="font-semibold">Model Pembelajaran</span>
                <span className="font-semibold">:</span>
                <span className="font-semibold text-teal-800">
                  {activeRpp.modelPembelajaran}
                </span>
              </div>
            </header>

            {/* I. CP & Tujuan Pembelajaran */}
            <section className="space-y-2.5">
              <h3 className="font-bold text-slate-900">
                I. CAPAIAN & TUJUAN PEMBELAJARAN
              </h3>
              <div className="pl-4 space-y-2 text-justify">
                <div>
                  <span className="font-semibold">Capaian Pembelajaran: </span>
                  <span>{activeRpp.capaianPembelajaran}</span>
                </div>
                <div>
                  <label className="block font-semibold text-xs text-slate-600 mb-1">
                    Tujuan Pembelajaran (Dapat diedit langsung):
                  </label>
                  <textarea
                    rows={2}
                    value={activeRpp.tujuanPembelajaran}
                    onChange={(e) =>
                      onUpdateRppItem(activeRpp.id, {
                        tujuanPembelajaran: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <p>
                  <span className="font-semibold">Dimensi Profil Lulusan (8 DPL): </span>
                  {activeRpp.dimensiProfilLulusan}
                  {activeRpp.pancacinta && (
                    <>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="font-semibold">Pancacinta: </span>
                      {activeRpp.pancacinta}
                    </>
                  )}
                </p>
              </div>
            </section>

            {/* Elemen Teologi (Madrasah) */}
            {activeRpp.elemenTeologi && (
              <section className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <h3 className="font-bold text-slate-900">
                  II. ELEMEN TEOLOGI & KARAKTER MADRASAH
                </h3>
                <ul className="pl-4 space-y-1 text-justify">
                  <li>
                    <strong>Aspek Teologis:</strong> {activeRpp.elemenTeologi.aspekTeologis}
                  </li>
                  <li>
                    <strong>Aspek Ekologis:</strong> {activeRpp.elemenTeologi.aspekEkologis}
                  </li>
                  <li>
                    <strong>Aksi Spiritual:</strong> {activeRpp.elemenTeologi.aksiSpiritual}
                  </li>
                </ul>
              </section>
            )}

            {/* Insersi Koperasi Jawa Tengah */}
            {activeRpp.insersiKoperasi && (
              <section className="bg-teal-50/70 border border-teal-200 rounded-lg p-4">
                <h3 className="font-bold text-teal-900 text-xs uppercase tracking-wide mb-1">
                  Insersi Materi Perkoperasian (Muatan Provinsi Jawa Tengah)
                </h3>
                <p className="text-slate-800 text-justify">{activeRpp.insersiKoperasi}</p>
              </section>
            )}

            {/* Arabic RTL Section */}
            {activeRpp.teksArab?.arab && (
              <section className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-semibold text-slate-600 mb-2">
                  Dalil / Teks Arab Terkait Materi
                </p>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-2xl text-slate-900 text-right leading-loose"
                >
                  {activeRpp.teksArab.arab}
                </p>
                {activeRpp.teksArab.latin && (
                  <p className="text-xs italic text-slate-600 mt-2">
                    {activeRpp.teksArab.latin}
                  </p>
                )}
                {activeRpp.teksArab.arti && (
                  <p className="text-sm text-slate-800 mt-1">
                    Artinya: &ldquo;{activeRpp.teksArab.arti}&rdquo;
                  </p>
                )}
              </section>
            )}

            {/* Kerangka Pembelajaran Mendalam & Video Barcode */}
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900">
                III. PRINSIP, PENGALAMAN & KERANGKA PEMBELAJARAN MENDALAM
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">3 Prinsip Pembelajaran</p>
                  <p>
                    <strong>Berkesadaran (Mindful):</strong>{' '}
                    {activeRpp.prinsipPembelajaran.berkesadaran}
                  </p>
                  <p>
                    <strong>Bermakna (Meaningful):</strong>{' '}
                    {activeRpp.prinsipPembelajaran.bermakna}
                  </p>
                  <p>
                    <strong>Menggembirakan (Joyful):</strong>{' '}
                    {activeRpp.prinsipPembelajaran.menggembirakan}
                  </p>
                </div>
                <div className="p-3.5 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">3 Pengalaman Belajar</p>
                  <p>
                    <strong>Memahami:</strong> {activeRpp.pengalamanBelajar.memahami}
                  </p>
                  <p>
                    <strong>Mengaplikasikan:</strong>{' '}
                    {activeRpp.pengalamanBelajar.mengaplikasikan}
                  </p>
                  <p>
                    <strong>Merefleksi:</strong> {activeRpp.pengalamanBelajar.merefleksi}
                  </p>
                </div>
                <div className="p-3.5 border border-slate-200 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">Kerangka Pembelajaran</p>
                  <p>
                    <strong>Praktik Pedagogik:</strong>{' '}
                    {activeRpp.kerangkaPembelajaran.praktikPedagogik}
                  </p>
                  <p>
                    <strong>Lingkungan & Kemitraan:</strong>{' '}
                    {activeRpp.kerangkaPembelajaran.lingkunganBelajarKemitraan}
                  </p>
                  <p>
                    <strong>Pemanfaatan Digital:</strong>{' '}
                    {activeRpp.kerangkaPembelajaran.pemanfaatanDigital}
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-700">
                    Asesmen Lintas Disiplin Ilmu & Media Video Gratis
                  </p>
                  <p className="text-xs text-slate-600">{activeRpp.asesmenLintasDisiplin}</p>
                  <a
                    href={activeRpp.videoPembelajaran.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    {activeRpp.videoPembelajaran.judul}
                  </a>
                </div>

                <div className="flex items-center gap-3 shrink-0 bg-slate-50 border border-slate-200 rounded-lg p-2">
                  {qrMap[activeRpp.id] ? (
                    <img
                      src={qrMap[activeRpp.id]}
                      alt={`QR Video ${activeRpp.materiPokok}`}
                      className="w-20 h-20"
                    />
                  ) : (
                    <QrCode className="w-16 h-16 text-slate-400" />
                  )}
                  <span className="text-[11px] text-slate-600 max-w-[90px]">
                    Pindai barcode untuk akses video materi
                  </span>
                </div>
              </div>
            </section>

            {/* IV. Langkah-Langkah Pembelajaran */}
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900">
                IV. LANGKAH-LANGKAH PEMBELAJARAN MENDALAM
              </h3>

              <div className="space-y-1.5">
                <p className="font-semibold text-slate-900">
                  A. Kegiatan Pendahuluan (Mindful):
                </p>
                <ol className="list-decimal pl-8 space-y-1 text-justify">
                  {activeRpp.kegiatanPendahuluan.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-slate-900">
                  B. Kegiatan Inti (3M — {activeRpp.modelPembelajaran}):
                </p>
                <ol className="list-decimal pl-8 space-y-2.5 text-justify">
                  {activeRpp.kegiatanIntiSyntax.map((s, i) => (
                    <li key={i}>
                      <p className="font-semibold text-slate-900">{s.tahap}</p>
                      <p className="text-slate-700 mt-0.5">
                        <strong>Aktivitas Guru:</strong> {s.aktivitasGuru}
                      </p>
                      <p className="text-slate-700">
                        <strong>Aktivitas Murid:</strong> {s.aktivitasMurid}
                      </p>
                      {s.lembarKerjaProyek && (
                        <div className="mt-1.5 p-2.5 bg-slate-50 border border-slate-300 rounded text-xs">
                          <strong>Contoh Lembar Kerja Proyek Konkret:</strong>{' '}
                          {s.lembarKerjaProyek}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-slate-900">C. Kegiatan Penutup:</p>
                <ol className="list-decimal pl-8 space-y-1 text-justify">
                  {activeRpp.kegiatanPenutup.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </section>

            {/* V. Asesmen & Lembar Refleksi */}
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900">
                V. ASESMEN & LEMBAR REFLEKSI MURID
              </h3>
              <div className="pl-4 space-y-3 text-justify">
                <div>
                  <p className="font-semibold text-slate-900">1. Asesmen Awal:</p>
                  <p className="text-slate-700">{activeRpp.asesmenAwal}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">2. Asesmen Proses:</p>
                  <p className="text-slate-700">{activeRpp.asesmenProses.deskripsi}</p>
                  <RubricTableView
                    title="Rubrik Pengamatan Aktivitas & Kerja Sama Kelompok"
                    rows={activeRpp.asesmenProses.rubrikKelompok}
                  />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    3. Asesmen Akhir ({activeRpp.asesmenAkhir.bentukTugas}):
                  </p>
                  <p className="text-slate-700">{activeRpp.asesmenAkhir.instruksiTugas}</p>
                  <RubricTableView
                    title="Rubrik Penilaian Asesmen Akhir"
                    rows={activeRpp.asesmenAkhir.rubrikPenilaian}
                  />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Lembar Refleksi Murid:</p>
                  <ol className="list-decimal pl-6 space-y-1 mt-1">
                    {activeRpp.lembarRefleksiMurid.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>

            {/* VI. LKPD Interaktif */}
            <section className="space-y-3 border border-slate-300 rounded-xl p-5 bg-slate-50/70">
              <h3 className="font-bold text-slate-900">
                VI. {activeRpp.lkpdInteraktif.judul.toUpperCase()}
              </h3>
              <p className="text-xs text-slate-600">{activeRpp.lkpdInteraktif.petunjuk}</p>
              <div className="space-y-3">
                {activeRpp.lkpdInteraktif.aktivitas.map((act) => {
                  const key = `${activeRpp.id}-act-${act.nomor}`;
                  return (
                    <div
                      key={act.nomor}
                      className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2"
                    >
                      <p className="font-semibold text-slate-900">
                        {act.nomor}. {act.pertanyaan}
                      </p>
                      <p className="text-xs text-slate-500">
                        Petunjuk: {act.petunjukJawaban}
                      </p>
                      <textarea
                        rows={2}
                        value={lkpdAnswers[key] || ''}
                        onChange={(e) =>
                          setLkpdAnswers((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        placeholder="Area uji coba jawaban murid (opsional)..."
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 no-print"
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <SignatureFooter
              config={config}
              dateLine={`${config.kota},     ${activeRpp.bulanPembuatan}`}
            />
          </article>
        </div>
      )}
    </div>
  );
};
