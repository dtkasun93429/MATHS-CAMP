import React from 'react';
import { BookOpen, X } from 'lucide-react';
import type { Language } from '../data/questions';

interface FormulaScrollModalProps {
  lang: Language;
  onClose: () => void;
}

export const FormulaScrollModal: React.FC<FormulaScrollModalProps> = ({ lang, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070a10]/85"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl max-h-[88vh] overflow-y-auto castle-scroll rounded-2xl border border-slate-700 bg-[#111724] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-slate-100">
              {lang === 'si' ? 'පරිමිතිය සූත්‍ර සටහන (Grade 10)' : 'Perimeter Formula Scroll (Grade 10)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-slate-200">
          <div className="p-4 rounded-xl border border-slate-800 bg-[#0b101b]">
            <div className="text-xs text-amber-400 font-semibold mb-1">
              {lang === 'si' ? '01. වෘත්තයක පරිධිය (Circumference)' : '01. Circle Circumference'}
            </div>
            <p className="font-mono-tabular text-base font-bold text-white">
              C = 2πr &nbsp;&nbsp;|&nbsp;&nbsp; C = πd &nbsp;&nbsp;(π = 22/7)
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'si'
                ? 'r = අරය (radius), d = විෂ්කම්භය (diameter = 2r)'
                : 'r = radius, d = diameter = 2r'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-800 bg-[#0b101b]">
            <div className="text-xs text-sky-400 font-semibold mb-1">
              {lang === 'si' ? '02. කේන්ද්‍රික ඛණ්ඩයක චාප දිග (Arc Length)' : '02. Sector Arc Length'}
            </div>
            <p className="font-mono-tabular text-base font-bold text-white">
              {lang === 'si' ? 'චාප දිග = 2πr × (θ / 360°)' : 'Arc Length = 2πr × (θ / 360°)'}
            </p>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center font-mono-tabular text-xs">
              <div className="p-2 rounded-lg border border-slate-800 bg-[#111724]">
                <div className="text-amber-300 font-bold">180°</div>
                <div className="text-slate-400">2πr × 1/2</div>
              </div>
              <div className="p-2 rounded-lg border border-slate-800 bg-[#111724]">
                <div className="text-amber-300 font-bold">90°</div>
                <div className="text-slate-400">2πr × 1/4</div>
              </div>
              <div className="p-2 rounded-lg border border-slate-800 bg-[#111724]">
                <div className="text-amber-300 font-bold">45°</div>
                <div className="text-slate-400">2πr × 1/8</div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-800 bg-[#0b101b]">
            <div className="text-xs text-emerald-400 font-semibold mb-1">
              {lang === 'si' ? '03. කේන්ද්‍රික ඛණ්ඩයක පරිමිතිය (Sector Perimeter)' : '03. Sector Perimeter'}
            </div>
            <p className="font-mono-tabular text-base font-bold text-white">
              {lang === 'si' ? 'පරිමිතිය = චාප දිග + 2r' : 'Perimeter = Arc Length + 2r'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'si'
                ? 'සංයුක්ත රූප වලදී බාහිර මායිම පමණක් එකතු කරන්න (ඇතුළත කඩ ඉරි අතහරින්න).'
                : 'For composite figures, only sum the outer boundary edges (ignore inner dashed lines).'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
