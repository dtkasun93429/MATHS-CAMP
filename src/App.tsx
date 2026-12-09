import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHAMBERS,
  selectChamberQuestions,
  type Language,
  type MathQuestion,
} from './data/questions';
import { CastleViewport, type VirtualMoveInput } from './components/CastleViewport';
import { LockPuzzleModal, formatTimer } from './components/LockPuzzleModal';
import { FormulaScrollModal } from './components/FormulaScrollModal';
import { castleAudio } from './three/audio';

type GamePhase = 'briefing' | 'playing' | 'timeout' | 'victory';

interface BestRecord {
  bestTimeSeconds: number;
  accuracyPercent: number;
}

const STORAGE_KEY = 'perimeter_fortress_best_v1';

function loadBestRecord(): BestRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BestRecord) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('si');
  const [phase, setPhase] = useState<GamePhase>('briefing');
  const [muted, setMuted] = useState(false);

  // Chamber & Lock progression
  const [activeChamber, setActiveChamber] = useState(0);
  const [unlockedChambers, setUnlockedChambers] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [chamberSeals, setChamberSeals] = useState<number[]>([0, 0, 0, 0, 0]);
  const [chamberQuestions, setChamberQuestions] = useState<MathQuestion[][]>(() =>
    CHAMBERS.map((c) => selectChamberQuestions(c.index, 3))
  );

  // 3-minute (180s) timer for the current lock + total run elapsed time
  const [lockTimer, setLockTimer] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [totalElapsed, setTotalElapsed] = useState(0);

  // Accuracy & hint tracking
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [bestRecord, setBestRecord] = useState<BestRecord | null>(() => loadBestRecord());

  // Modals & HUD state
  const [openLockChamber, setOpenLockChamber] = useState<number | null>(null);
  const [showFormulas, setShowFormulas] = useState(false);
  const [nearGate, setNearGate] = useState<number | null>(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [gateBanner, setGateBanner] = useState<string | null>(null);

  // Viewport action triggers
  const [resetTrigger, setResetTrigger] = useState(0);
  const [snapToChamberTrigger, setSnapToChamberTrigger] = useState(0);
  const moveInputRef = useRef<VirtualMoveInput>({ forward: 0, strafe: 0, turn: 0 });

  // Sync mute state
  useEffect(() => {
    castleAudio.muted = muted;
  }, [muted]);

  // Next locked chamber index
  const nextLockedChamber = useMemo(() => {
    const idx = unlockedChambers.findIndex((u) => !u);
    return idx === -1 ? 4 : idx;
  }, [unlockedChambers]);

  // Countdown tick effect (1 second interval)
  useEffect(() => {
    if (phase !== 'playing') return;

    const id = window.setInterval(() => {
      setTotalElapsed((t) => t + 1);

      if (timerRunning && !unlockedChambers[nextLockedChamber]) {
        setLockTimer((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            setOpenLockChamber(null);
            setPhase('timeout');
            castleAudio.playWrongAnswer();
            return 0;
          }
          if (prev <= 11) {
            castleAudio.playTimerTick();
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [phase, timerRunning, unlockedChambers, nextLockedChamber]);

  const startNewEscape = () => {
    setUnlockedChambers([false, false, false, false, false]);
    setChamberSeals([0, 0, 0, 0, 0]);
    setChamberQuestions(CHAMBERS.map((c) => selectChamberQuestions(c.index, 3)));
    setActiveChamber(0);
    setLockTimer(180);
    setTimerRunning(true);
    setTotalElapsed(0);
    setTotalAttempts(0);
    setCorrectAttempts(0);
    setOpenLockChamber(null);
    setGateBanner(null);
    setResetTrigger((n) => n + 1);
    setPhase('playing');
  };

  const retryCurrentChamberLock = () => {
    const targetIdx = nextLockedChamber;
    setChamberSeals((prev) => {
      const next = [...prev];
      next[targetIdx] = 0;
      return next;
    });
    setChamberQuestions((prev) => {
      const next = [...prev];
      next[targetIdx] = selectChamberQuestions(targetIdx, 3);
      return next;
    });
    setLockTimer(180);
    setTimerRunning(true);
    setPhase('playing');
    setOpenLockChamber(targetIdx);
  };

  const handleOpenGateLock = useCallback(
    (chamberIndex: number) => {
      if (phase !== 'playing') return;
      if (unlockedChambers[chamberIndex]) return;
      // Only allow unlocking the current sequential gate
      if (chamberIndex !== nextLockedChamber) return;
      setOpenLockChamber(chamberIndex);
      if (!timerRunning) {
        setTimerRunning(true);
      }
    },
    [phase, unlockedChambers, nextLockedChamber, timerRunning]
  );

  const handleEnterChamber = useCallback(
    (chamberIndex: number) => {
      setActiveChamber(chamberIndex);
      if (
        phase === 'playing' &&
        chamberIndex === nextLockedChamber &&
        !unlockedChambers[chamberIndex] &&
        !timerRunning
      ) {
        setLockTimer(180);
        setTimerRunning(true);
      }
    },
    [phase, nextLockedChamber, unlockedChambers, timerRunning]
  );

  const handleSolveQuestion = (_usedHint: boolean) => {
    if (openLockChamber === null) return;
    const idx = openLockChamber;

    setTotalAttempts((a) => a + 1);
    setCorrectAttempts((c) => c + 1);

    const newSealCount = (chamberSeals[idx] || 0) + 1;
    setChamberSeals((prev) => {
      const next = [...prev];
      next[idx] = newSealCount;
      return next;
    });

    if (newSealCount >= 3) {
      // Unlock this gate!
      castleAudio.playGateOpen();
      setUnlockedChambers((prev) => {
        const next = [...prev];
        next[idx] = true;
        return next;
      });
      setTimerRunning(false);
      setOpenLockChamber(null);

      const isFinalGate = idx === 4;
      setGateBanner(
        isFinalGate
          ? lang === 'si'
            ? 'රාජකීය දොරටුව විවෘතයි! නිදහස් මළුවට ඉදිරියට ඇවිද යන්න!'
            : 'Final Drawbridge Open! Walk forward into the Moonlit Courtyard!'
          : lang === 'si'
          ? `දොරටුව ${idx + 1} විවෘතයි! ඊළඟ කුටියට ඉදිරියට යන්න.`
          : `Gate ${idx + 1} Unlocked! Walk forward into the next chamber.`
      );
      window.setTimeout(() => setGateBanner(null), 5000);
    }
  };

  const handleWrongAttempt = () => {
    setTotalAttempts((a) => a + 1);
  };

  const handleReachFreedom = useCallback(() => {
    setTimerRunning(false);
    setPhase('victory');
    castleAudio.playVictoryFanfare();

    const accuracy =
      totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;
    const prev = loadBestRecord();
    const updated: BestRecord = {
      bestTimeSeconds:
        prev && prev.bestTimeSeconds < totalElapsed ? prev.bestTimeSeconds : totalElapsed,
      accuracyPercent:
        prev && prev.accuracyPercent > accuracy ? prev.accuracyPercent : accuracy,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
    setBestRecord(updated);
  }, [totalAttempts, correctAttempts, totalElapsed]);

  const setVirtualMove = (key: keyof VirtualMoveInput, value: number) => {
    moveInputRef.current[key] = value;
  };

  const currentChamberConfig = CHAMBERS[nextLockedChamber];
  const unlockedCount = unlockedChambers.filter(Boolean).length;
  const allGatesOpen = unlockedCount === 5;
  const isLowTime = lockTimer <= 30 && timerRunning;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] text-slate-100">
      {/* 3D WebGL Castle World */}
      <CastleViewport
        activeChamber={nextLockedChamber}
        unlockedChambers={unlockedChambers}
        chamberSeals={chamberSeals}
        isModalOpen={openLockChamber !== null || showFormulas || phase !== 'playing'}
        resetTrigger={resetTrigger}
        moveInputRef={moveInputRef}
        snapToChamberTrigger={snapToChamberTrigger}
        onNearGateChange={setNearGate}
        onEnterChamber={handleEnterChamber}
        onOpenGateLock={handleOpenGateLock}
        onReachFreedom={handleReachFreedom}
      />

      {/* TOP HUD BAR (Zero backdrop-blur, 3 clean zones) */}
      <header className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-[#0b0f19]/92 border-b border-slate-800/90">
        {/* Zone 1: Chamber Title & Gate Progress */}
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-amber-400 truncate">
              {lang === 'si' ? 'පරිමිතිය බලකොටුව' : 'Perimeter Fortress'}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-300 truncate">
              <span className="truncate">
                {lang === 'si'
                  ? CHAMBERS[activeChamber].nameSi
                  : CHAMBERS[activeChamber].nameEn}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {lang === 'si' ? `දොරටු ${unlockedCount}/5` : `Gates ${unlockedCount}/5`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular whitespace-nowrap shrink-0">
                {lang === 'si'
                  ? `මුද්‍රා ${chamberSeals[nextLockedChamber]}/3`
                  : `Seals ${chamberSeals[nextLockedChamber]}/3`}
              </span>
            </div>
          </div>
        </div>

        {/* Zone 2: 3-Minute Lock Countdown */}
        {phase === 'playing' && (
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border font-mono-tabular text-sm sm:text-base font-bold whitespace-nowrap shrink-0 ${
              allGatesOpen
                ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300'
                : isLowTime
                ? 'border-rose-500/70 bg-rose-950/80 text-rose-200'
                : 'border-amber-500/50 bg-[#151b2b] text-amber-300'
            }`}
          >
            {allGatesOpen ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 shrink-0" />
            )}
            <span>{allGatesOpen ? '00:00' : formatTimer(lockTimer)}</span>
            <span className="text-[11px] font-sans font-semibold uppercase tracking-wide">
              {allGatesOpen
                ? lang === 'si'
                  ? 'විවෘතයි'
                  : 'ESCAPING'
                : isLowTime
                ? lang === 'si'
                  ? 'ඉක්මන් කරන්න'
                  : 'TIME LOW'
                : lang === 'si'
                ? 'අගුළු කාලය'
                : 'LOCK TIMER'}
            </span>
          </div>
        )}

        {/* Zone 3: Functional Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFormulas(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#151c2c] hover:bg-[#1e273d] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">
              {lang === 'si' ? 'සූත්‍ර' : 'Formulas'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLang((l) => (l === 'si' ? 'en' : 'si'))}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#151c2c] hover:bg-[#1e273d] text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'si' ? 'EN' : 'සිංහල'}
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg border border-slate-700 bg-[#151c2c] hover:bg-[#1e273d] text-slate-200 transition-colors"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </header>

      {/* Gate Unlocked Floating Banner */}
      {gateBanner && phase === 'playing' && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 px-5 py-2.5 rounded-xl border border-emerald-500/60 bg-emerald-950/92 text-emerald-200 text-sm font-semibold shadow-lg whitespace-nowrap">
          {gateBanner}
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK */}
      {phase === 'playing' && openLockChamber === null && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94vw]">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0d1320]/95 text-[11px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {dockCollapsed
                ? lang === 'si'
                  ? 'පාලන පුවරුව පෙන්වන්න'
                  : 'Show Controls'
                : lang === 'si'
                ? 'පාලන පුවරුව සඟවන්න'
                : 'Hide Controls'}
            </span>
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-slate-700/90 bg-[#0d1320]/95 shadow-2xl">
              {/* Touch / Mouse Walk Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onPointerDown={() => setVirtualMove('turn', -1)}
                  onPointerUp={() => setVirtualMove('turn', 0)}
                  onPointerLeave={() => setVirtualMove('turn', 0)}
                  className="p-2 rounded-lg border border-slate-700 bg-[#172033] hover:bg-[#212e47] active:bg-amber-500/20 text-slate-200"
                  aria-label="Turn Left"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => setVirtualMove('forward', 1)}
                  onPointerUp={() => setVirtualMove('forward', 0)}
                  onPointerLeave={() => setVirtualMove('forward', 0)}
                  className="p-2 rounded-lg border border-slate-700 bg-[#172033] hover:bg-[#212e47] active:bg-amber-500/20 text-slate-200"
                  aria-label="Move Forward"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => setVirtualMove('forward', -1)}
                  onPointerUp={() => setVirtualMove('forward', 0)}
                  onPointerLeave={() => setVirtualMove('forward', 0)}
                  className="p-2 rounded-lg border border-slate-700 bg-[#172033] hover:bg-[#212e47] active:bg-amber-500/20 text-slate-200"
                  aria-label="Move Backward"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => setVirtualMove('turn', 1)}
                  onPointerUp={() => setVirtualMove('turn', 0)}
                  onPointerLeave={() => setVirtualMove('turn', 0)}
                  className="p-2 rounded-lg border border-slate-700 bg-[#172033] hover:bg-[#212e47] active:bg-amber-500/20 text-slate-200"
                  aria-label="Turn Right"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
                {lang === 'si'
                  ? 'WASD ඇවිදින්න · Drag බලන්න · E අගුළු අරින්න'
                  : 'WASD Move · Drag Look · E Open Lock'}
              </span>

              {/* Primary Contextual Gate Action */}
              {!allGatesOpen ? (
                <div className="flex items-center gap-2">
                  {nearGate === null && (
                    <button
                      type="button"
                      onClick={() => setSnapToChamberTrigger((n) => n + 1)}
                      className="px-3.5 py-2 rounded-lg border border-slate-600 bg-[#182235] hover:bg-[#22304a] text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      {lang === 'si' ? 'දොරටුව ළඟට යන්න' : 'Walk to Gate'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenGateLock(nextLockedChamber)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {lang === 'si'
                        ? `දොරටුව ${nextLockedChamber + 1} අගුළු අරින්න`
                        : `Unlock Gate ${nextLockedChamber + 1}`}
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSnapToChamberTrigger((n) => n + 1);
                    setVirtualMove('forward', 1);
                    window.setTimeout(() => setVirtualMove('forward', 0), 1500);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {lang === 'si' ? 'නිදහස් මළුවට යන්න' : 'Enter Courtyard'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* LOCK PUZZLE MODAL */}
      {phase === 'playing' && openLockChamber !== null && (
        <LockPuzzleModal
          chamber={CHAMBERS[openLockChamber]}
          questions={chamberQuestions[openLockChamber]}
          solvedCount={chamberSeals[openLockChamber]}
          timeRemaining={lockTimer}
          lang={lang}
          onSolveQuestion={handleSolveQuestion}
          onWrongAttempt={handleWrongAttempt}
          onClose={() => setOpenLockChamber(null)}
        />
      )}

      {/* FORMULA SCROLL MODAL */}
      {showFormulas && (
        <FormulaScrollModal lang={lang} onClose={() => setShowFormulas(false)} />
      )}

      {/* BRIEFING / START SCREEN */}
      {phase === 'briefing' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#070a10]/82">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#101624] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="text-xs font-medium text-amber-400">
                {lang === 'si'
                  ? '10 ශ්‍රේණිය ගණිතය · පරිමිතිය (3D Escape Game)'
                  : 'Grade 10 Mathematics · Perimeter 3D Escape'}
              </div>
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'si' ? 'en' : 'si'))}
                className="px-3 py-1 rounded-lg border border-slate-700 bg-[#182135] text-xs font-semibold text-slate-200 hover:bg-[#202c46] whitespace-nowrap shrink-0"
              >
                {lang === 'si' ? 'Switch to English' : 'සිංහලට මාරු කරන්න'}
              </button>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {lang === 'si'
                ? 'පරිමිතිය බලකොටුවෙන් පැන යන්න!'
                : 'Escape the Perimeter Fortress!'}
            </h2>

            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {lang === 'si'
                ? 'ඔබ බලකොටුවේ අගුළු දැමූ කුටි 5ක් තුළ සිරවී සිටී. සෑම යකඩ දොරටුවක්ම විවෘත කිරීමට මිනිත්තු 3:00 ක් ඇතුළත ගණිත මුද්‍රා 3ක් විසඳිය යුතුය.'
                : 'You are trapped inside 5 locked chambers of the ancient fortress. Solve 3 PDF geometry seals within 3:00 minutes to raise each portcullis gate and reach freedom.'}
            </p>

            {/* 5 Chambers Preview */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CHAMBERS.map((c) => (
                <div
                  key={c.index}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-800 bg-[#0b101b]"
                >
                  <Lock className="w-4 h-4 shrink-0" style={{ color: c.accentColor }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {lang === 'si' ? c.nameSi : c.nameEn}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {lang === 'si' ? c.subtitleSi : c.subtitleEn}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {bestRecord && (
              <div className="mt-4 flex items-center gap-3 text-xs text-slate-400 font-mono-tabular">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  {lang === 'si'
                    ? `හොඳම කාලය: ${formatTimer(bestRecord.bestTimeSeconds)} · නිරවද්‍යතාව: ${bestRecord.accuracyPercent}%`
                    : `Best Escape: ${formatTimer(bestRecord.bestTimeSeconds)} · Accuracy: ${bestRecord.accuracyPercent}%`}
                </span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNewEscape}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {lang === 'si'
                    ? 'බලකොටු ගමන අරඹන්න (3:00 / අගුළු)'
                    : 'Start Castle Escape (3:00 / Lock)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowFormulas(true)}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-700 bg-[#161e30] hover:bg-[#1f2940] text-slate-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>{lang === 'si' ? 'සූත්‍ර පරීක්ෂා කරන්න' : 'View Formulas'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TIMEOUT MODAL */}
      {phase === 'timeout' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/88">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[#121622] p-6 text-center shadow-2xl">
            <Clock className="w-10 h-10 text-rose-400 mx-auto mb-3" />
            <h2 className="font-display text-2xl font-bold text-white">
              {lang === 'si' ? 'කාලය අවසන්!' : 'Lock Time Expired!'}
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              {lang === 'si'
                ? `${currentChamberConfig.nameSi} අගුළු මුද්‍රා මිනිත්තු 3:00 තුළ විවෘත කිරීමට නොහැකි විය. නව ප්‍රශ්න සමඟ නැවත උත්සාහ කරන්න!`
                : `The 3:00 minute timer for ${currentChamberConfig.nameEn} ran out and the iron seal reset. Try again with fresh PDF puzzles!`}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={retryCurrentChamberLock}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {lang === 'si' ? 'නැවත උත්සාහ කරන්න (3:00)' : 'Retry Lock (3:00)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY ESCAPE SCREEN */}
      {phase === 'victory' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/85">
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/60 bg-[#101726] p-7 text-center shadow-2xl">
            <Award className="w-12 h-12 text-amber-400 mx-auto mb-3" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {lang === 'si'
                ? 'ඔබ බලකොටුවෙන් ජයග්‍රාහීව පැන ගියා!'
                : 'You Escaped the Fortress!'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {lang === 'si'
                ? 'පරිමිතිය කුටි 5හිම අගුළු සාර්ථකව විවෘත කර රාජකීය මළුවට ළඟා විය.'
                : 'All 5 Grade 10 Perimeter Chamber Locks conquered!'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0b101b]">
                <div className="text-xs text-slate-400">
                  {lang === 'si' ? 'මුළු කාලය' : 'Total Time'}
                </div>
                <div className="font-mono-tabular text-xl font-bold text-amber-300 mt-0.5">
                  {formatTimer(totalElapsed)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-800 bg-[#0b101b]">
                <div className="text-xs text-slate-400">
                  {lang === 'si' ? 'නිරවද්‍යතාව' : 'Accuracy'}
                </div>
                <div className="font-mono-tabular text-xl font-bold text-emerald-300 mt-0.5">
                  {totalAttempts > 0
                    ? `${Math.round((correctAttempts / totalAttempts) * 100)}%`
                    : '100%'}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={startNewEscape}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {lang === 'si' ? 'නව ප්‍රශ්න සමඟ නැවත ක්‍රීඩා කරන්න' : 'Play Again (New Questions)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
