import React from 'react';
import { isMadrasah } from '../data/curriculum';
import type { TeacherConfig } from '../types';

interface SignatureFooterProps {
  config: TeacherConfig;
  dateLine: string;
}

export const SignatureFooter: React.FC<SignatureFooterProps> = ({ config, dateLine }) => {
  const headTitle = isMadrasah(config.jenjang) ? 'Kepala Madrasah' : 'Kepala Sekolah';

  return (
    <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-8 text-sm text-slate-800 print-avoid-break">
      <div>
        <p>Mengetahui,</p>
        <p className="font-medium">{headTitle}</p>
        <div className="h-16" aria-hidden="true" />
        <p className="font-semibold underline underline-offset-4 text-slate-900">
          {config.kepalaSekolah}
        </p>
        <p className="font-mono-tabular text-xs text-slate-600 mt-0.5">
          NIP. {config.nipKepalaSekolah}
        </p>
      </div>
      <div className="sm:pl-12">
        <p>{dateLine}</p>
        <p className="font-medium">Guru Pengampu</p>
        <div className="h-16" aria-hidden="true" />
        <p className="font-semibold underline underline-offset-4 text-slate-900">
          {config.namaGuru}
        </p>
        <p className="font-mono-tabular text-xs text-slate-600 mt-0.5">
          NIP. {config.nipGuru}
        </p>
      </div>
    </div>
  );
};
