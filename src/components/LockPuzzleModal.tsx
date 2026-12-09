import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Delete,
  HelpCircle,
  KeyRound,
  Lock,
  X,
} from 'lucide-react';
import type { ChamberConfig, Language, MathQuestion } from '../data/questions';
import { GeometryDiagram } from './GeometryDiagram';
import { castleAudio } from '../three/audio';

interface LockPuzzleModalProps {
  chamber: ChamberConfig;
  questions: MathQuestion[];
  solvedCount: number;
  timeRemaining: number;
  lang: Language;
  onSolveQuestion: (usedHint: boolean) => void;
  onWrongAttempt: () => void;
  onClose: () => void;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LockPuzzleModal: React.FC<LockPuzzleModalProps> = ({
  chamber,
  questions,
  solvedCount,
  timeRemaining,
  lang,
  onSolveQuestion,
  onWrongAttempt,
  onClose,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [shake, setShake] = useState(false);

  const currentQuestion = questions[Math.min(solvedCount, questions.length - 1)];

  // Reset input whenever advancing to next seal
  useEffect(() => {
    setInputValue('');
    setShowHint(false);
    setFeedback(null);
  }, [solvedCount, chamber.index]);

  const handleSubmit = () => {
    if (!currentQuestion) return;
    const parsed = parseFloat(inputValue.trim());
    if (Number.isNaN(parsed)) {
      setFeedback({
        type: 'error',
        text: lang === 'si' ? 'කරුණාකර සංඛ්‍යාත්මක පිළිතුරක් ඇතුළත් කරන්න.' : 'Please enter a numeric answer.',
      });
      triggerShake();
      return;
    }

    if (Math.abs(parsed - currentQuestion.answer) <= 0.05) {
      castleAudio.playSealSolved(solvedCount);
      setFeedback({
        type: 'success',
        text:
          lang === 'si'
            ? 'නිවැරදියි! මුද්‍රාව විවෘත විය.'
            : 'Correct! Lock seal unlocked.',
      });
      onSolveQuestion(showHint);
    } else {
      castleAudio.playWrongAnswer();
      onWrongAttempt();
      triggerShake();

      if (
        currentQuestion.commonMistake &&
        Math.abs(parsed - currentQuestion.commonMistake.value) <= 0.05
      ) {
        setFeedback({
          type: 'error',
          text:
            lang === 'si'
              ? currentQuestion.commonMistake.messageSi
              : currentQuestion.commonMistake.messageEn,
        });
      } else {
        setFeedback({
          type: 'error',
          text:
            lang === 'si'
              ? 'වැරදි පිළිතුරකි. ගණනය නැවත පරීක්ෂා කරන්න (π = 22/7).'
              : 'Incorrect value. Double-check your calculation (π = 22/7).',
        });
      }
    }
  };

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 360);
  };

  const appendChar = (ch: string) => {
    castleAudio.playKeyClick();
    if (ch === '.' && inputValue.includes('.')) return;
    if (inputValue.length >= 8) return;
    setInputValue((prev) => prev + ch);
    setFeedback(null);
  };

  const handleBackspace = () => {
    castleAudio.playKeyClick();
    setInputValue((prev) => prev.slice(0, -1));
    setFeedback(null);
  };

  const handleClear = () => {
    castleAudio.playKeyClick();
    setInputValue('');
    setFeedback(null);
  };

  // Physical keyboard support inside modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        appendChar(e.key);
      } else if (e.key === '.') {
        appendChar('.');
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentQuestion) return null;

  const isLowTime = timeRemaining <= 30;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/85"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'si' ? chamber.lockTitleSi : chamber.lockTitleEn}
    >
      <div
        className={`w-full max-w-3xl max-h-[92vh] overflow-y-auto castle-scroll rounded-2xl border border-slate-700 bg-[#111724] shadow-2xl ${
          shake ? 'animate-lock-shake' : ''
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{lang === 'si' ? chamber.nameSi : chamber.nameEn}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.pdfRef}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-100 truncate mt-0.5">
              {lang === 'si' ? chamber.lockTitleSi : chamber.lockTitleEn}
            </h2>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono-tabular text-sm font-bold ${
                isLowTime
                  ? 'border-rose-500/70 bg-rose-950/70 text-rose-200'
                  : 'border-amber-500/50 bg-amber-950/40 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatTimer(timeRemaining)}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          {/* Left Column: Seals, Blueprint Diagram & Hint */}
          <div className="flex flex-col gap-4">
            {/* 3 Lock Seals Progress */}
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-800 bg-[#0b101b]">
              <span className="text-xs font-medium text-slate-300">
                {lang === 'si' ? 'අගුළු මුද්‍රා (Seals)' : 'Lock Seals'}
              </span>
              <div className="flex items-center gap-3">
                {[0, 1, 2].map((idx) => {
                  const solved = idx < solvedCount;
                  const active = idx === solvedCount;
                  return (
                    <div key={idx} className="flex items-center gap-1 text-xs font-mono-tabular">
                      {solved ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Lock
                          className={`w-4 h-4 ${
                            active ? 'text-amber-400' : 'text-slate-600'
                          }`}
                        />
                      )}
                      <span className={solved ? 'text-emerald-300' : active ? 'text-amber-300' : 'text-slate-500'}>
                        {idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Geometric Diagram */}
            <GeometryDiagram
              spec={currentQuestion.diagram}
              lang={lang}
              accentColor={chamber.accentColor}
            />

            {/* Hint Toggle */}
            <div>
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="flex items-center gap-2 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
                <span>
                  {showHint
                    ? lang === 'si'
                      ? 'සූත්‍ර උදව්ව සඟවන්න'
                      : 'Hide Formula Hint'
                    : lang === 'si'
                    ? 'සූත්‍ර උදව්ව පෙන්වන්න (π = 22/7)'
                    : 'Show Formula Hint (π = 22/7)'}
                </span>
              </button>

              {showHint && (
                <div className="mt-2 p-3 rounded-xl border border-amber-500/30 bg-amber-950/25 text-xs text-amber-100 leading-relaxed font-mono-tabular">
                  {lang === 'si' ? currentQuestion.hintSi : currentQuestion.hintEn}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Question Prompt + Runic Keypad */}
          <div className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-base sm:text-[17px] font-medium text-slate-100 leading-relaxed">
                {lang === 'si' ? currentQuestion.promptSi : currentQuestion.promptEn}
              </p>

              {/* Answer Display Field */}
              <div className="mt-4 flex items-center justify-between px-4 py-3 rounded-xl border border-slate-700 bg-[#0a0f18]">
                <span className="font-mono-tabular text-2xl font-bold tracking-wider text-amber-300 min-h-[2rem]">
                  {inputValue || <span className="text-slate-600">0</span>}
                </span>
                <span className="text-sm font-medium text-slate-400 whitespace-nowrap shrink-0">
                  {lang === 'si' ? currentQuestion.unitSi : currentQuestion.unitEn}
                </span>
              </div>

              {/* Validation Feedback */}
              {feedback && (
                <div
                  className={`mt-3 px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed ${
                    feedback.type === 'error'
                      ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                      : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>

            {/* Numeric Runic Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => appendChar(key)}
                  className="py-3 rounded-xl border border-slate-700/80 bg-[#1a2234] hover:bg-[#232d44] active:scale-[0.97] font-mono-tabular text-lg font-bold text-slate-100 transition-all"
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBackspace}
                className="flex items-center justify-center py-3 rounded-xl border border-slate-700/80 bg-[#1a2234] hover:bg-[#232d44] active:scale-[0.97] text-slate-300 transition-all"
                aria-label="Backspace"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-3 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'si' ? 'මකන්න' : 'Clear'}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-4 h-4" />
                <span>{lang === 'si' ? 'අගුළු අරින්න' : 'Unlock Seal'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
