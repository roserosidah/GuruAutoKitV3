import type { WorkspaceState } from '../types';

export function exportWorkspaceToMarkdown(
  state: WorkspaceState,
  format: 'md' | 'txt',
): void {
  const { config, perangkat, uh, uts1, uts2, asas1, asas2 } = state;
  const parts: string[] = [];

  parts.push(`# PERANGKAT PEMBELAJARAN — ${config.mapel.toUpperCase()}`);
  parts.push(`Satuan Pendidikan: ${config.namaSekolah}`);
  parts.push(`Jenjang/Kelas: ${config.jenjang} Kelas ${config.kelas} | Tahun Ajaran: ${config.tahunAjaran}`);
  parts.push(`Kepala Sekolah: ${config.kepalaSekolah} (NIP. ${config.nipKepalaSekolah})`);
  parts.push(`Guru Pengampu: ${config.namaGuru} (NIP. ${config.nipGuru})`);
  parts.push('');

  if (perangkat) {
    parts.push('## 1. PROGRAM TAHUNAN (PROTA)');
    parts.push(`Fase: ${perangkat.prota.fase} | Regulasi: ${perangkat.prota.regulasiRujukan}`);
    if (perangkat.prota.sumberBtuDrive) {
      parts.push(`Sumber Buku Teks (BTU): ${perangkat.prota.sumberBtuDrive}`);
    }
    perangkat.prota.items.forEach((item, idx) => {
      parts.push(
        `${idx + 1}. [Sem ${item.semester}] ${item.materiPokok} (${item.alokasiJp} JP / ${item.alokasiPertemuan}x) — ${item.bulanKeterangan}`,
      );
      parts.push(`   CP/TP: ${item.cp} | ${item.tujuanPembelajaran}`);
    });
    parts.push('');

    parts.push('## 2. RENCANA PELAKSANAAN PEMBELAJARAN (RPP)');
    perangkat.rppList.forEach((rpp) => {
      parts.push(`### RPP ${rpp.urutan}: ${rpp.materiPokok} (${rpp.alokasiJp} JP)`);
      parts.push(`Tujuan Pembelajaran: ${rpp.tujuanPembelajaran}`);
      parts.push(`Model: ${rpp.modelPembelajaran} | Video: ${rpp.videoPembelajaran.url}`);
      parts.push(`Pendahuluan: ${rpp.kegiatanPendahuluan.join(' | ')}`);
      parts.push(`Penutup: ${rpp.kegiatanPenutup.join(' | ')}`);
      parts.push('');
    });
  }

  if (uh) {
    parts.push('## 3. ULANGAN HARIAN (UH 1–5)');
    uh.packages.forEach((pkg) => {
      parts.push(`### ${pkg.judul} — ${pkg.materiPokok}`);
      pkg.soal.forEach((s) => {
        parts.push(`${s.nomor}. ${s.pertanyaan}`);
        (s.opsi || []).forEach((o) => parts.push(`   ${o}`));
        parts.push(`   Kunci: ${s.kunciJawaban}`);
      });
      parts.push('');
    });
  }

  [uts1, uts2].forEach((uts) => {
    if (!uts) return;
    parts.push(`## ${uts.judul.toUpperCase()} (${uts.cakupanBulan})`);
    uts.soal.forEach((s) => {
      parts.push(`${s.nomor}. [${s.bentuk}] ${s.pertanyaan}`);
      (s.opsi || []).forEach((o) => parts.push(`   ${o}`));
      parts.push(`   Kunci: ${s.kunciJawaban}`);
    });
    parts.push('');
  });

  [asas1, asas2].forEach((asas) => {
    if (!asas) return;
    parts.push(`## ${asas.judul.toUpperCase()} (${asas.cakupanBulan})`);
    asas.soal.forEach((s) => {
      parts.push(`${s.nomor}. [${s.bentuk}] ${s.pertanyaan}`);
      (s.opsi || []).forEach((o) => parts.push(`   ${o}`));
      parts.push(`   Kunci: ${s.kunciJawaban}`);
    });
    parts.push('');
  });

  const blob = new Blob([parts.join('\n')], {
    type: format === 'md' ? 'text/markdown;charset=utf-8;' : 'text/plain;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `GuruAutoKit_${config.mapel.replace(/[^a-zA-Z0-9]+/g, '_')}_Kelas${config.kelas}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
