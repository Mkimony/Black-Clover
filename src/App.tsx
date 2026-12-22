import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FastForward,
  Flame,
  HelpCircle,
  Pause,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { createAstaGame } from './game/engine';
import { ProgressButton, ProgressPanel, ProgressToasts } from './ProgressPanel';
import { ExportableAssetId, GameController, HudSnapshot, RoamPlace } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  cine: false,
  locked: true,
  canSkip: false,
  chapter: 1,
  sceneLabel: 'Hage Village · Parish Church',
  phase: 0,
  hasSword: false,
  equippedSword: 'slayer',
  demonDwellerUnlocked: false,
  astaHp: 100,
  guardStamina: 100,
  sprintStamina: 100,
  isSprinting: false,
  isBlocking: false,
  isBound: false,
  bindProgress: 0,
  bindCanSwordBreak: false,
  comboCount: 0,
  antiMagic: 35,
  surgeActive: false,
  hitStreak: 0,
  dashCooldown: 0,
  waveCooldown: 0,
  enemyName: 'REVCHI SALIK',
  enemyTitle: 'Chain Magic',
  enemyHp: 100,
  enemyVisible: false,
  dialogue: null,
  caption: null,
  hint: null,
  choice: null,
  ending: null,
  muted: false,
  volume: 80,
  paused: false,
  camWide: false,
  reducedShake: false,
  objective: null,
  contextLost: false,
  flashColor: null,
  speedLines: false,
  sepia: false,
  bw: false,
  parryBanner: null,
  spellShout: null,
  minimapVisible: false,
  talkTarget: null,
  capitalRep: null,
  savedGame: null,
  saveNotice: null,
  titleLocationLabel: 'Hage Village · Parish Church & Demon Skull',
  titleLocationIndex: 0,
  titleLocationCount: 8,
  titleLocationFade: false,
};

interface ChapterMeta {
  num: 1 | 2 | 3 | 4;
  index: string;
  title: string;
  subtitle: string;
}

const CHAPTERS: ChapterMeta[] = [
  { num: 1, index: '01', title: 'Grimoire Day', subtitle: 'Hage Village · Revchi’s Chain Magic' },
  { num: 2, index: '02', title: 'Entrance Exam', subtitle: 'Royal Capital · Sekke & Captain Yami' },
  { num: 3, index: '03', title: 'Black Bulls', subtitle: 'Hideout Baptism · Saussy Village Mist' },
  { num: 4, index: '04', title: 'The Dungeon', subtitle: 'Lotus & Mars · Demon-Dweller Sword' },
];

const ROAM_PLACES: Array<{ id: RoamPlace; label: string }> = [
  { id: 'hage', label: 'Hage Village' },
  { id: 'capital', label: 'Royal Capital' },
  { id: 'bulls', label: 'Bulls Courtyard' },
  { id: 'bullsHall', label: 'Bulls Great Hall' },
  { id: 'saussy', label: 'Saussy Village' },
  { id: 'dungeon', label: 'Border Dungeon' },
];

/**
 * Sharp gothic Five-Leaf Devil Clover seal inspired by the Five-Leaf Grimoire.
 */
function CloverCrest({ className = 'w-5 h-5' }: { className?: string }) {
  const angles = [-90, -18, 54, 126, 198];
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Barbed outer sigil ring */}
      <circle cx="32" cy="32" r="29" stroke="#8f1325" strokeOpacity="0.65" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="25" stroke="#ffcf3f" strokeOpacity="0.32" strokeWidth="0.9" strokeDasharray="3 3" />
      {/* Five sharp gothic demon-clover leaves */}
      <g transform="translate(32 32)">
        {angles.map((deg) => (
          <g key={deg} transform={`rotate(${deg + 90})`}>
            <path
              d="M0,-2 C-4,-8 -10.5,-13.5 -6.8,-19.8 C-4.4,-23.2 -1.2,-20.6 0,-18.2 C1.2,-20.6 4.4,-23.2 6.8,-19.8 C10.5,-13.5 4,-8 0,-2 Z"
              fill="#171115"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M0,-4 L0,-15.5" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
          </g>
        ))}
        <polygon points="0,-3.8 3.2,0 0,3.8 -3.2,0" fill="#070408" stroke="#ffcf3f" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

/**
 * Custom Anti-Magic Demon-Slayer greatsword silhouette icon.
 */
function DemonBladeIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M18.5 3.5L19.8 4.8L10.6 15.8L7.2 12.4L18.5 3.5Z" fill="#231c21" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="miter" />
      <path d="M5.5 11.2L12.8 18.5" stroke="#ffcf3f" strokeWidth="1.8" strokeLinecap="square" />
      <path d="M8.8 15.2L5.2 18.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
      <rect x="3.5" y="18.2" width="2.5" height="2.5" transform="rotate(45 4.75 19.45)" fill="#ffcf3f" />
    </svg>
  );
}

/**
 * Tapered devil-magic hairline divider with forged diamond seal.
 */
function DevilRuneRule({ className = 'my-2.5 max-w-md' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`} aria-hidden="true">
      <span className="h-px w-8 bg-gradient-to-r from-[#8f1325] to-[#ffcf3f]/70" />
      <svg viewBox="0 0 18 18" className="w-3 h-3 text-[#ffcf3f] shrink-0" fill="none">
        <polygon points="9,1 17,9 9,17 1,9" fill="#12090d" stroke="currentColor" strokeWidth="1.2" />
        <polygon points="9,4.5 13.5,9 9,13.5 4.5,9" fill="#8f1325" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-[#8f1325]/85 via-[#ffcf3f]/35 to-transparent" />
    </div>
  );
}

/**
 * Riveted forged-iron & antique-bronze corner clasps matching Asta's Five-Leaf Grimoire.
 */
function CornerTicks(_props: { size?: string; color?: string }) {
  return null;
}

function starPoints(spikes: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / spikes;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}
const BURST_POINTS = starPoints(18, 96, 58);

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapFrameRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameController | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showHelp, setShowHelp] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('asta_vow_dock_collapsed');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('asta_vow_dock_collapsed', dockCollapsed ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [dockCollapsed]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = createAstaGame(el, (snap) => {
      setHud(snap);
    });
    gameRef.current = ctrl;
    return () => {
      ctrl.dispose();
      gameRef.current = null;
    };
  }, []);

  const [showProgress, setShowProgress] = useState(false);
  const [showExports, setShowExports] = useState(false);
  const [exportingId, setExportingId] = useState<ExportableAssetId | null>(null);
  const handleExportGlb = async (id: ExportableAssetId) => {
    if (!gameRef.current || exportingId) return;
    setExportingId(id);
    try {
      await gameRef.current.exportGlbAsset(id);
    } finally {
      setExportingId(null);
    }
  };
  const pausedBeforeProgress = useRef(false);
  const openProgress = () => {
    pausedBeforeProgress.current = hud.paused;
    if (!hud.paused) gameRef.current?.setPaused(true);
    setShowProgress(true);
  };
  const closeProgress = () => {
    setShowProgress(false);
    if (!pausedBeforeProgress.current) gameRef.current?.setPaused(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'j' && hud.started && !hud.cine && !hud.locked && !showProgress && !hud.ending) {
        openProgress();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.started, hud.cine, hud.locked, hud.paused, hud.ending, showProgress]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && hud.started && !hud.cine && !hud.locked && !hud.paused) {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.started, hud.cine, hud.locked, hud.paused]);

  const startChapter = (ch: 1 | 2 | 3 | 4) => {
    const ctrl = gameRef.current;
    if (!ctrl) return;
    if (ch === 1) ctrl.startChapter1();
    else if (ch === 2) ctrl.startChapter2();
    else if (ch === 3) ctrl.startChapter3();
    else ctrl.startChapter4();
  };

  const showMinimap = hud.minimapVisible && !hud.dialogue;

  useEffect(() => {
    const ctrl = gameRef.current;
    if (!ctrl) return;
    const syncBounds = () => {
      const frame = minimapFrameRef.current;
      const mount = mountRef.current;
      if (!showMinimap || !frame || !mount) {
        ctrl.setMinimapRect(null);
        return;
      }
      const f = frame.getBoundingClientRect();
      const m = mount.getBoundingClientRect();
      ctrl.setMinimapRect({
        x: f.left - m.left,
        y: f.top - m.top,
        width: f.width,
        height: f.height,
      });
    };
    syncBounds();
    const ro = new ResizeObserver(syncBounds);
    if (minimapFrameRef.current) ro.observe(minimapFrameRef.current);
    if (mountRef.current) ro.observe(mountRef.current);
    window.addEventListener('resize', syncBounds);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, [showMinimap, dockCollapsed]);

  const isTouchDevice =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#050408] text-[#f5efe0]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full transition-[filter] duration-150"
        style={{
          filter: hud.bw
            ? 'grayscale(1) contrast(1.45) brightness(1.12)'
            : hud.sepia
              ? 'sepia(0.95) brightness(1.06)'
              : 'contrast(1.03) saturate(1.08)',
        }}
      />

      {/* Measured Vignette, Impact Flash & Anime Speed Lines */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: hud.cine
            ? 'radial-gradient(ellipse at center, transparent 42%, rgba(5, 4, 8, 0.62) 100%)'
            : 'radial-gradient(ellipse at center, transparent 62%, rgba(5, 4, 8, 0.32) 100%)',
        }}
      />
      <div
        className={`speed-lines pointer-events-none absolute inset-0 transition-opacity duration-100 ${
          hud.speedLines ? 'opacity-75' : 'opacity-0'
        }`}
      />
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-150"
        style={{
          backgroundColor: hud.flashColor ?? '#ffffff',
          opacity: hud.flashColor ? 0.62 : 0,
        }}
      />

      {/* Cinematic Letterbox Bars */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 bg-[#050408] transition-[height] duration-500 ease-out ${
          hud.cine ? 'h-[7.5vh]' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-[#050408] transition-[height] duration-500 ease-out ${
          hud.cine ? 'h-[7.5vh]' : 'h-0'
        }`}
      />

      {hud.started && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 anime-vignette" />}

      {/* ===== TOP HUD BAR ===== */}
      {hud.started && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 px-4 pt-3 sm:px-6 sm:pt-4">
          {/* Left: Asta Vitals Ledger */}
          <div
            className={`w-[30%] max-w-[236px] transition-opacity duration-200 ${
              hud.cine ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="relative folio-panel rounded-sm px-3.5 py-2.5">
              <CornerTicks size="w-2 h-2" color="border-[#ffcf3f]/60" />
              <div className="flex items-end justify-between gap-2 mb-2 -mt-4">
                <span className="name-tag text-xs sm:text-sm">
                  <CloverCrest className="w-3.5 h-3.5 shrink-0" />
                  Asta
                </span>
                <span className="font-mono-num text-2xl sm:text-3xl leading-none text-[#ffcf3f] whitespace-nowrap">
                  {hud.astaHp}
                  <span className="text-xs text-white/60"> / 100</span>
                </span>
              </div>
              <div className="h-[12px] w-full overflow-hidden anime-bar">
                <div
                  className="h-full bg-gradient-to-r from-[#e5173f] via-[#ff5a3c] to-[#ffcf3f] transition-[width] duration-150"
                  style={{ width: `${hud.astaHp}%` }}
                />
              </div>

              {(hud.isSprinting || hud.sprintStamina < 100) && (
                <div className="mt-1.5">
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className={hud.isSprinting ? 'text-[#72e9ff] font-semibold' : 'text-[#a89a87]'}>
                      {hud.isSprinting ? 'Sprinting' : 'Sprint'}
                    </span>
                    <span className="font-mono-num text-[#cfc3ae]">{hud.sprintStamina}%</span>
                  </div>
                  <div className="h-[3px] w-full overflow-hidden anime-bar">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.isSprinting ? 'bg-[#3de2ff]' : 'bg-[#67c78e]/85'
                      }`}
                      style={{ width: `${hud.sprintStamina}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.hasSword && (
                <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[10px] tracking-wide">
                    <span className="text-[#a89a87]">Blade</span>
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        hud.demonDwellerUnlocked && hud.equippedSword === 'dweller'
                          ? 'text-[#66e8ff]'
                          : 'text-[#ffcf3f]'
                      }`}
                    >
                      {hud.demonDwellerUnlocked && hud.equippedSword === 'dweller'
                        ? 'Demon-Dweller'
                        : 'Demon-Slayer'}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#cfc3ae] mb-1">
                      <span className="whitespace-nowrap">
                        {hud.isBlocking
                          ? 'Guard Active'
                          : hud.comboCount > 0
                            ? `Combo ${hud.comboCount + 1} / 3`
                            : 'Anti-Magic Guard'}
                      </span>
                      <span className="font-mono-num text-[#ffcf3f]">{hud.guardStamina}%</span>
                    </div>
                    <div className="h-[5px] w-full overflow-hidden anime-bar">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.isBlocking ? 'bg-[#ff425f]' : 'bg-[#c81e36]'
                        }`}
                        style={{ width: `${hud.guardStamina}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span
                        className={`whitespace-nowrap font-semibold ${
                          hud.surgeActive
                            ? 'text-[#ff4c6d]'
                            : hud.antiMagic >= 100
                              ? 'text-[#ffcf3f]'
                              : 'text-[#cfc3ae]'
                        }`}
                      >
                        {hud.surgeActive
                          ? 'Black Surge Active'
                          : hud.antiMagic >= 100
                            ? 'Surge Ready (Q)'
                            : hud.hitStreak >= 2
                              ? `Anti-Magic · ×${hud.hitStreak}`
                              : 'Anti-Magic'}
                      </span>
                      <span className="font-mono-num text-[#ffcf3f]">
                        {hud.surgeActive ? 'MAX' : `${hud.antiMagic}%`}
                      </span>
                    </div>
                    <div className="h-[5px] w-full overflow-hidden anime-bar">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.surgeActive
                            ? 'bg-gradient-to-r from-[#ff1e42] via-[#ff6b7d] to-[#ffcf3f]'
                            : hud.antiMagic >= 100
                              ? 'bg-gradient-to-r from-[#e62e49] to-[#ffcf3f]'
                            : hud.antiMagic >= (hud.demonDwellerUnlocked && hud.equippedSword === 'dweller' ? 20 : 25)
                              ? hud.demonDwellerUnlocked && hud.equippedSword === 'dweller'
                                ? 'bg-[#3de2ff]'
                                : 'bg-[#ffcf3f]'
                              : 'bg-[#6e5a3b]'
                        }`}
                        style={{ width: `${hud.surgeActive ? 100 : hud.antiMagic}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center: Clean Single-Line Scene Strip + Objective */}
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <div className="pointer-events-auto relative folio-panel rounded-sm flex items-center gap-2 sm:gap-2.5 px-3 sm:px-3.5 py-1.5 shrink-0">
              <span className="font-display text-[11px] sm:text-xs font-semibold tracking-wider text-[#ffcf3f] whitespace-nowrap hidden md:inline">
                Ch. {hud.chapter}
              </span>
              <span className="text-white/20 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#e8dfce] whitespace-nowrap max-w-[175px] truncate">
                {hud.sceneLabel}
              </span>
              <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleCameraMode()}
                  className={`p-1.5 rounded-xs hover:bg-white/10 transition-colors cursor-pointer ${
                    hud.camWide ? 'text-[#ffcf3f]' : 'text-[#cfc3ae]'
                  }`}
                  title={hud.camWide ? 'Camera: Wide Tactical (C)' : 'Camera: Standard (C)'}
                  aria-label="Toggle camera distance"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleMute()}
                  className="p-1.5 rounded-xs hover:bg-white/10 text-[#ffcf3f] transition-colors cursor-pointer"
                  title={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                {!hud.cine && <ProgressButton onClick={openProgress} />}
                <button
                  type="button"
                  onClick={() => setShowHelp((v) => !v)}
                  className="p-1.5 rounded-xs hover:bg-white/10 text-[#e62e49] transition-colors cursor-pointer"
                  title="Controls"
                  aria-label="Controls"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
                {!hud.ending && (
                  <button
                    type="button"
                    onClick={() => gameRef.current?.togglePause()}
                    className="p-1.5 rounded-xs hover:bg-white/10 text-[#f5efe0] transition-colors cursor-pointer"
                    title="Pause & Settings (P)"
                    aria-label="Pause game"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {hud.canSkip && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.skipScene()}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#c81e36] hover:bg-[#e62e49] text-[#f5efe0] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Skip scene (Esc)"
                >
                  <FastForward className="w-3 h-3" />
                  <span>Skip</span>
                </button>
              )}
            </div>

            {hud.objective && !hud.paused && (
              <div className="folio-panel rounded-xs px-3 py-1 text-[11px] sm:text-xs text-[#e8dfce] whitespace-nowrap">
                {hud.objective}
              </div>
            )}
          </div>

          {/* Right: Opponent Vitals Ledger OR Royal Capital Public Perception */}
          <div className="w-[30%] max-w-[244px] flex justify-end">
            {hud.enemyVisible ? (
              <div className="relative folio-panel rounded-sm px-3.5 py-2.5 w-full text-right">
                <CornerTicks size="w-2 h-2" color="border-[#ffcf3f]/60" />
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <span className="text-[11px] text-[#ffcf3f] whitespace-nowrap truncate">
                    {hud.enemyTitle}
                  </span>
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#f5efe0] whitespace-nowrap truncate">
                    {hud.enemyName}
                  </span>
                </div>
                <div className="h-[12px] w-full overflow-hidden anime-bar">
                  <div
                    className="h-full ml-auto bg-gradient-to-l from-[#541432] via-[#b81f48] to-[#ffcf3f] transition-[width] duration-150"
                    style={{ width: `${hud.enemyHp}%` }}
                  />
                </div>
              </div>
            ) : hud.capitalRep ? (
              <div className="relative folio-panel rounded-sm px-3.5 py-2 inline-flex items-center gap-2 ml-auto text-xs">
                <span className="text-[#b8aa98]">Reputation</span>
                <span aria-hidden="true" className="text-white/20">
                  ·
                </span>
                <span className="font-display font-bold tracking-wide" style={{ color: hud.capitalRep.color }}>
                  {hud.capitalRep.tier}
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: hud.capitalRep.color }}>
                  {hud.capitalRep.score >= 0 ? `+${hud.capitalRep.score}` : hud.capitalRep.score}
                </span>
              </div>
            ) : null}
          </div>
        </header>
      )}

      {/* ===== CONTROLS MODAL ===== */}
      {showHelp && (
        <div className="folio-enter absolute top-16 left-1/2 -translate-x-1/2 z-50 w-[min(470px,92vw)] folio-panel-strong rounded-sm p-6">
          <CornerTicks size="w-3 h-3" />
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
            <h2 className="font-display text-lg font-bold tracking-wide text-[#ffcf3f]">Controls</h2>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-xs px-3 py-1 rounded-xs border border-white/15 hover:border-[#ffcf3f]/50 text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-[#e4dccb]">
            <span className="text-[#b8aa98]">Move / Steer</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">WASD / Arrows</span>
            <span className="text-[#b8aa98]">Talk to Townsfolk</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">E (when nearby)</span>
            <span className="text-[#b8aa98]">Sword Slash / Reflect</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Enter / J / Click</span>
            <span className="text-[#b8aa98]">Block / Parry Reflect</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Hold F / K / R-Click</span>
            <span className="text-[#b8aa98]">Bull Thrust Dash-Strike</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">R</span>
            <span className="text-[#b8aa98]">Slash Wave / Black Surge</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Q (20-25% / 100%)</span>
            <span className="text-[#b8aa98]">Switch Sword</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">V / Tab</span>
            <span className="text-[#b8aa98]">Dodge Roll</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Space</span>
            <span className="text-[#b8aa98]">Sprint</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Hold Shift</span>
            <span className="text-[#b8aa98]">Break Free</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Slash or Dodge</span>
            <span className="text-[#b8aa98]">Advance Story</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">Click / Space · Esc Skip</span>
            <span className="text-[#b8aa98]">Utilities</span>
            <span className="font-mono-num text-xs text-[#f5efe0]">C Cam · M Audio · P Pause · H Dock</span>
          </div>
        </div>
      )}

      {/* ===== PAUSE & SETTINGS FOLIO ===== */}
      {hud.paused && hud.started && !hud.ending && !showProgress && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050408]/84 px-4">
          <div className="folio-enter relative w-[min(472px,92vw)] max-h-[88vh] overflow-y-auto folio-panel-strong rounded-sm p-7">
            <CornerTicks size="w-3.5 h-3.5" />
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <CloverCrest className="w-5 h-5 text-[#e62e49]" />
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#ffcf3f]">Paused</h2>
              </div>
              <span className="text-xs text-[#b8aa98]">Chapter {hud.chapter} of 4</span>
            </div>

            <div className="space-y-4 pb-5 mb-5 border-b border-white/10">
              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-[#e4dccb]">Master Volume</span>
                  <span className="font-mono-num text-xs text-[#ffcf3f]">
                    {hud.muted ? 'Muted' : `${hud.volume}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => gameRef.current?.toggleMute()}
                    className="p-2 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-white/10 text-[#ffcf3f] transition-colors cursor-pointer shrink-0"
                    aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  >
                    {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={hud.muted ? 0 : hud.volume}
                    onChange={(e) => gameRef.current?.setVolume(Number(e.target.value))}
                    className="grimoire-range w-full cursor-pointer"
                    aria-label="Master volume"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#e4dccb]">Combat Camera (C)</span>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleCameraMode()}
                  className="px-3.5 py-1.5 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-[#ffcf3f]/28 text-xs font-semibold text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {hud.camWide ? 'Wide Tactical' : 'Standard'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#e4dccb]">Impact Screen Shake</span>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleReducedShake()}
                  className="px-3.5 py-1.5 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-[#ffcf3f]/28 text-xs font-semibold text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {hud.reducedShake ? 'Reduced' : 'Normal'}
                </button>
              </div>

              {hud.hasSword && hud.demonDwellerUnlocked && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-[#e4dccb]">Equipped Blade (V)</span>
                  <button
                    type="button"
                    onClick={() => gameRef.current?.switchSword()}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xs border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      hud.equippedSword === 'dweller'
                        ? 'bg-[#0d222c] hover:bg-[#133240] border-[#3de2ff]/60 text-[#72e9ff]'
                        : 'bg-[#221518] hover:bg-[#331e24] border-[#ffcf3f]/45 text-[#ffcf3f]'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{hud.equippedSword === 'dweller' ? 'Demon-Dweller' : 'Demon-Slayer'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => gameRef.current?.setPaused(false)}
                className="w-full py-2.5 rounded-xs bg-[#c81e36] hover:bg-[#e62e49] text-[#f5efe0] font-semibold text-sm transition-colors cursor-pointer"
              >
                Resume Game (P)
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.saveGame()}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-[#ffcf3f]/40 text-[#ffcf3f] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{hud.saveNotice ?? 'Save Progress'}</span>
              </button>
              {hud.canSkip && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.skipScene()}
                  className="w-full py-2 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-[#ffcf3f]/30 text-[#ffcf3f] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Skip Current Scene
                </button>
              )}
              <button
                type="button"
                onClick={() => gameRef.current?.restart()}
                className="w-full py-2 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-white/12 text-[#f5efe0] font-medium text-sm transition-colors cursor-pointer"
              >
                Restart Chapter {hud.chapter}
              </button>

              <div className="pt-1">
                <div className="text-[11px] text-[#b8aa98] mb-2">Jump to Chapter</div>
                <div className="grid grid-cols-4 gap-2">
                  {CHAPTERS.map((ch) => (
                    <button
                      key={ch.num}
                      type="button"
                      onClick={() => startChapter(ch.num)}
                      className={`py-2 rounded-xs border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        hud.chapter === ch.num
                          ? 'bg-[#c81e36]/30 border-[#ffcf3f]/65 text-[#ffcf3f]'
                          : 'bg-[#14101c] hover:bg-[#211724] border-white/12 text-[#cfc3ae]'
                      }`}
                    >
                      Ch. {ch.num}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <div className="text-[11px] text-[#b8aa98] mb-2">Free Roam Places</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ROAM_PLACES.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => gameRef.current?.startRoam(pl.id)}
                      className="py-1.5 px-2 rounded-xs border border-white/12 bg-[#14101c] hover:bg-[#211724] hover:border-[#ffcf3f]/45 text-[11px] text-[#cfc3ae] hover:text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap truncate"
                    >
                      {pl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1 border-t border-white/10 mt-1">
                <button
                  type="button"
                  onClick={() => setShowExports((v) => !v)}
                  className="w-full flex items-center justify-between py-2 text-xs font-semibold text-[#8ed8ff] hover:text-[#c4ecff] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    Export 3D Models (.glb) for Godot 4.8
                  </span>
                  {showExports ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {showExports && (
                  <div className="mt-2 space-y-2 pb-1">
                    <div className="text-[11px] text-[#b8aa98]">
                      Drop exported files into <span className="text-[#f5efe0] font-mono-num">godot/assets/models/</span>
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9aa8b8]">Characters</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['asta', 'Asta'],
                          ['yuno', 'Yuno'],
                          ['magna', 'Magna'],
                          ['noelle', 'Noelle'],
                          ['sekke', 'Sekke'],
                          ['yami', 'Yami'],
                          ['heath', 'Heath'],
                          ['lotus', 'Lotus'],
                          ['mars', 'Mars'],
                          ['revchi', 'Revchi'],
                          ['lily', 'Sister Lily'],
                          ['orsi', 'Father Orsi'],
                          ['klaus', 'Klaus'],
                          ['mimosa', 'Mimosa'],
                          ['luck', 'Luck'],
                          ['vanessa', 'Vanessa'],
                          ['finral', 'Finral'],
                        ] as [ExportableAssetId, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={exportingId !== null}
                          onClick={() => void handleExportGlb(id)}
                          className="py-1.5 px-2 rounded-xs border border-[#478cbf]/35 bg-[#101824] hover:bg-[#182638] text-[11px] text-[#cfe8ff] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap truncate"
                        >
                          {exportingId === id ? 'Exporting…' : label}
                        </button>
                      ))}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9aa8b8] pt-1">Environments</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['saussy_village', 'Saussy Village'],
                          ['colosseum', 'Colosseum'],
                          ['hage', 'Hage Village'],
                          ['capital', 'Royal Capital'],
                          ['bulls_hall', 'Black Bulls Hall'],
                          ['bulls_ext', 'Black Bulls Base'],
                          ['dungeon', 'Border Dungeon'],
                        ] as [ExportableAssetId, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={exportingId !== null}
                          onClick={() => void handleExportGlb(id)}
                          className="py-1.5 px-2 rounded-xs border border-[#ffcf3f]/30 bg-[#18141c] hover:bg-[#241e2a] text-[11px] text-[#ffdfa0] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap truncate"
                        >
                          {exportingId === id ? 'Exporting…' : label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="w-full py-2 mt-1 rounded-xs bg-transparent hover:bg-white/5 border border-white/10 text-[#b8aa98] hover:text-[#f5efe0] font-medium text-sm transition-colors cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== WEBGL CONTEXT LOST ===== */}
      {hud.contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#050408]/92 px-4">
          <div className="relative max-w-sm folio-panel-strong rounded-sm p-6 text-center">
            <CornerTicks />
            <h2 className="font-display text-xl font-bold text-[#ffcf3f] mb-2">Restoring 3D View</h2>
            <p className="text-sm text-[#d5ccb8]">
              Graphics context paused by the browser. Waiting for automatic recovery, or reload if needed.
            </p>
          </div>
        </div>
      )}

      {hud.started && !hud.cine && <ProgressToasts />}
      {showProgress && <ProgressPanel onClose={closeProgress} />}

      {/* ===== SPELL SHOUT / PARRY / SAVE / CHAIN BREAK CALLOUT ===== */}
      {(hud.spellShout || hud.parryBanner || hud.saveNotice || hud.isBound) && !hud.cine && (
        <div className="pointer-events-none absolute inset-x-0 top-[70px] sm:top-[68px] z-30 flex flex-col items-center gap-1.5 px-4">
          {hud.saveNotice && !hud.paused && (
            <div className="folio-enter folio-panel rounded-xs px-4 py-1 border-[#ffcf3f]/45 flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5 text-[#ffcf3f]" />
              <span className="text-xs font-semibold tracking-wider text-[#efe6d4]">{hud.saveNotice}</span>
            </div>
          )}
          {hud.spellShout && !hud.paused && (
            <div
              key={hud.spellShout.id}
              className={`spell-shout fixed top-[82px] sm:top-[84px] z-30 max-w-[248px] sm:max-w-[292px] ${
                hud.spellShout.isPlayer ? 'left-3 sm:left-5' : 'right-3 sm:right-5'
              }`}
            >
              <div
                className={`relative flex items-center gap-2.5 px-3 py-1.5 bg-[#0b0c16]/90 border shadow-[0_8px_20px_rgba(0,0,0,0.65)] -skew-x-10 ${
                  hud.spellShout.isPlayer ? 'border-l-[4px]' : 'border-r-[4px] flex-row-reverse text-right'
                }`}
                style={{
                  borderColor: 'rgba(255,255,255,0.16)',
                  borderLeftColor: hud.spellShout.isPlayer ? hud.spellShout.color : undefined,
                  borderRightColor: !hud.spellShout.isPlayer ? hud.spellShout.color : undefined,
                }}
              >
                <svg
                  aria-hidden="true"
                  viewBox="-100 -100 200 200"
                  className="spell-burst w-7 h-7 sm:w-8 sm:h-8 shrink-0"
                >
                  <polygon
                    points={BURST_POINTS}
                    fill={hud.spellShout.color}
                    fillOpacity="0.95"
                    stroke="#0b0c16"
                    strokeWidth="12"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="min-w-0 skew-x-10">
                  <div
                    className="text-[10px] font-semibold tracking-wider uppercase truncate"
                    style={{ color: hud.spellShout.color }}
                  >
                    {hud.spellShout.caster} · {hud.spellShout.attribute}
                  </div>
                  <div className="font-display text-xs sm:text-sm leading-tight text-[#fff7e6] truncate">
                    {hud.spellShout.spellName}
                  </div>
                </div>
              </div>
            </div>
          )}
          {hud.parryBanner && (
            <div className="folio-enter folio-panel-strong rounded-xs px-5 py-1.5 border-[#ffcf3f]/55">
              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.14em] text-[#ffcf3f]">
                {hud.parryBanner}
              </span>
            </div>
          )}
          {hud.isBound && (
            <div className="bg-[#1e070e]/96 border border-[#e62e49]/75 rounded-xs px-5 py-2.5 shadow-xl text-center">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#ff99ac]">
                {hud.bindCanSwordBreak
                  ? 'Bound by Chains — Slash (Enter / Click) to Cleave Free'
                  : 'Bound by Chains — Mash Dodge (Space) to Break Free'}
              </div>
              <div className="mt-2 h-1.5 w-52 mx-auto bg-black/60 overflow-hidden">
                <div
                  className="h-full bg-[#ffcf3f] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.bindProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== CENTER STORY CAPTION ===== */}
      {hud.caption && (
        <div className="pointer-events-none absolute inset-x-0 top-[25%] z-30 px-6 flex flex-col items-center text-center folio-enter">
          <div className="w-40 h-px bg-gradient-to-r from-transparent via-[#c81e36] to-transparent mb-4" />
          <p className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#fff7e6] text-balance max-w-3xl -skew-x-6" style={{ WebkitTextStroke: '2px #0b0c16', paintOrder: 'stroke fill', textShadow: '4px 4px 0 #e5173f, 7px 7px 0 #0b0c16' }}>
            {hud.caption}
          </p>
          <div className="w-40 h-px bg-gradient-to-r from-transparent via-[#ffcf3f] to-transparent mt-4" />
        </div>
      )}

      {/* ===== COMBAT / EXPLORATION HINT ===== */}
      {hud.hint && !hud.cine && !hud.talkTarget && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <div className="folio-panel rounded-xs px-4 py-1.5 text-xs sm:text-sm text-[#f5efe0] text-center">
            {hud.hint}
          </div>
        </div>
      )}

      {/* ===== NEARBY NPC TALK PROMPT (Clean Rectangular Ledger Tag) ===== */}
      {hud.talkTarget && !hud.dialogue && !hud.choice && !hud.cine && !hud.paused && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => gameRef.current?.talkToNearby()}
            className="pointer-events-auto relative folio-panel-strong rounded-xs flex items-center gap-2.5 px-4 py-2 text-xs text-[#f7f0de] transition-colors cursor-pointer"
          >
            <span className="font-mono-num px-1.5 py-0.5 rounded-xs bg-[#c81e36] text-white text-[11px] font-bold leading-none">
              E
            </span>
            <span className="font-display font-bold tracking-wide text-[#ffcf3f]">
              {hud.talkTarget.name}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span className="font-medium" style={{ color: hud.talkTarget.perceptionColor }}>
              {hud.talkTarget.perceptionTier}
            </span>
          </button>
        </div>
      )}

      {/* ===== DIALOGUE (visual-novel plate with name tag) ===== */}
      {hud.dialogue && (
        <div
          onClick={() => gameRef.current?.advanceDialogue()}
          className={`folio-enter folio-panel-strong rounded-sm absolute left-1/2 -translate-x-1/2 z-30 w-[min(780px,92vw)] cursor-pointer px-7 pt-6 pb-3 transition-all duration-200 ${
            hud.cine ? 'bottom-[calc(7.5vh+16px)]' : 'bottom-24'
          }`}
        >
          <div className="absolute -top-5 left-6 flex items-center gap-2.5">
            <span className="name-tag text-sm sm:text-base">
              <CloverCrest className="w-4 h-4 shrink-0" />
              {hud.dialogue.who}
            </span>
            {hud.dialogue.role && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 bg-[#ffcf3f] text-[#0b0c16] -skew-x-12">
                {hud.dialogue.role}
              </span>
            )}
            {hud.dialogue.perceptionTier && (
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 bg-[#0b0c16] border border-white/50 -skew-x-12"
                style={{ color: hud.dialogue.perceptionColor || '#ffcf3f' }}
              >
                {hud.dialogue.perceptionTier}
                {hud.dialogue.perceptionDelta ? ` ${hud.dialogue.perceptionDelta}` : ''}
              </span>
            )}
          </div>
          <p className="text-base sm:text-lg font-bold text-[#fff7e6] leading-relaxed">{hud.dialogue.text}</p>
          <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] font-bold text-[#ffcf3f]">
            <span className="font-mono-num tracking-wider">SPACE</span>
            <span className="next-blink" aria-hidden="true">
              ▼
            </span>
          </div>
        </div>
      )}

      {/* ===== 3D TILTED MINIMAP RADAR FRAME (Bottom-Left) ===== */}
      {showMinimap && (
        <div
          ref={minimapFrameRef}
          aria-label="3D Radar Minimap"
          className={`pointer-events-none fixed left-3 sm:left-5 z-20 rounded-xs border border-[#ffcf3f]/55 shadow-[0_12px_28px_rgba(0,0,0,0.75),inset_0_0_16px_rgba(5,4,8,0.7)] overflow-hidden ${
            isTouchDevice && !dockCollapsed
              ? 'bottom-28 w-[124px] h-[82px] sm:w-[176px] sm:h-[114px]'
              : 'bottom-4 w-[134px] h-[88px] sm:w-[196px] sm:h-[124px] md:w-[220px] md:h-[136px]'
          }`}
        >
          <CornerTicks size="w-2.5 h-2.5" color="border-[#ffcf3f]" />

          <div className="absolute top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-[#0a0810]/90 font-mono-num text-[10px] font-bold leading-none text-[#ffcf3f]">
            {hud.objective?.includes('Explore') ? '▲' : 'N'}
          </div>

          <div className="absolute bottom-1 inset-x-1.5 flex items-center justify-between text-[10px] text-[#e4dccb]">
            <span className="px-1.5 py-0.5 bg-[#0a0810]/88 font-display tracking-wider text-[9px] text-[#ffcf3f]">
              Radar
            </span>
            <div className="flex items-center gap-2 px-1.5 py-0.5 bg-[#0a0810]/88">
              <span className="flex items-center gap-1">
                <span className="inline-block w-1.5 h-1.5 bg-[#ffcf3f]" />
                <span>You</span>
              </span>
              {hud.enemyVisible && (
                <span className="flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 bg-[#e62e49]" />
                  <span>Foe</span>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== COLLAPSIBLE UNIFIED BOTTOM COMBAT DOCK ===== */}
      {hud.started && !hud.cine && !hud.locked && !hud.choice && !hud.ending && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-4">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded-xs folio-panel text-[11px] text-[#cfc3ae] hover:text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto folio-enter folio-panel-strong rounded-xs flex flex-wrap items-center justify-center gap-3 max-w-[min(920px,95vw)] px-3.5 py-2">
              {isTouchDevice ? (
                <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
                  {[
                    { k: 'arrowleft', label: '◀' },
                    { k: 'arrowup', label: '▲' },
                    { k: 'arrowdown', label: '▼' },
                    { k: 'arrowright', label: '▶' },
                  ].map((btn) => (
                    <button
                      key={btn.k}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        gameRef.current?.pressKey(btn.k);
                      }}
                      onPointerUp={() => gameRef.current?.releaseKey(btn.k)}
                      onPointerLeave={() => gameRef.current?.releaseKey(btn.k)}
                      className="w-11 h-11 rounded-xs bg-white/10 active:bg-[#c81e36] font-bold text-sm flex items-center justify-center"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2.5 pr-3 border-r border-white/10 text-xs text-[#cfc3ae] whitespace-nowrap">
                  <span>WASD Move</span>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span>{hud.objective?.includes('Explore') ? 'E Talk' : 'F / R-Click Block'}</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                {hud.hasSword && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        gameRef.current?.triggerAttack();
                      }}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xs text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.isBound
                          ? 'bg-[#e62e49] hover:bg-[#ff3b56] text-white ring-1 ring-[#ffcf3f]'
                          : 'bg-[#c81e36] hover:bg-[#e62e49] active:scale-95 text-white'
                      }`}
                    >
                      <DemonBladeIcon className="w-4 h-4" />
                      <span>{hud.isBound ? 'Break Free' : 'Slash'}</span>
                      <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">Enter</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        gameRef.current?.setBlocking(true);
                      }}
                      onPointerUp={() => gameRef.current?.setBlocking(false)}
                      onPointerLeave={() => gameRef.current?.setBlocking(false)}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xs text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.isBlocking
                          ? 'bg-[#ffcf3f] text-[#050408]'
                          : 'bg-[#17121f] hover:bg-[#241a2d] border border-[#ffcf3f]/25 text-[#f5efe0]'
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Block</span>
                      <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">F</span>
                    </button>
                    <button
                      type="button"
                      disabled={hud.dashCooldown > 0}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        gameRef.current?.triggerDashStrike();
                      }}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xs text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                        hud.dashCooldown > 0
                          ? 'bg-[#120e18] border border-white/8 text-[#7d7268] cursor-not-allowed'
                          : 'bg-[#1c1322] hover:bg-[#2a192e] border border-[#ffcf3f]/35 text-[#ffcf3f] cursor-pointer active:scale-95'
                      }`}
                    >
                      <Zap className="w-4 h-4" />
                      <span>Dash</span>
                      <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">R</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        hud.waveCooldown > 0 ||
                        (hud.antiMagic < (hud.demonDwellerUnlocked && hud.equippedSword === 'dweller' ? 20 : 25) &&
                          !hud.surgeActive)
                      }
                      onPointerDown={(e) => {
                        e.preventDefault();
                        gameRef.current?.triggerWave();
                      }}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xs text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                        hud.antiMagic >= 100 && !hud.surgeActive
                          ? 'bg-[#e62e49] hover:bg-[#ff3e5a] border border-[#ffcf3f] text-white cursor-pointer active:scale-95'
                          : hud.waveCooldown > 0 ||
                              (hud.antiMagic < (hud.demonDwellerUnlocked && hud.equippedSword === 'dweller' ? 20 : 25) &&
                                !hud.surgeActive)
                            ? 'bg-[#120e18] border border-white/8 text-[#7d7268] cursor-not-allowed'
                            : 'bg-[#2a1019] hover:bg-[#3f1624] border border-[#e62e49]/55 text-[#ff93a6] cursor-pointer active:scale-95'
                      }`}
                    >
                      <Flame className="w-4 h-4" />
                      <span>{hud.antiMagic >= 100 && !hud.surgeActive ? 'Black Surge' : 'Wave'}</span>
                      <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">Q</span>
                    </button>
                    {hud.demonDwellerUnlocked && (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          gameRef.current?.switchSword();
                        }}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xs border text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 active:scale-95 ${
                          hud.equippedSword === 'dweller'
                            ? 'bg-[#0e222b] hover:bg-[#143240] border-[#3de2ff]/60 text-[#7aeaff]'
                            : 'bg-[#1d1419] hover:bg-[#2c1c23] border-[#ffcf3f]/45 text-[#ffcf3f]'
                        }`}
                        title="Switch Sword (V / Tab)"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>{hud.equippedSword === 'dweller' ? 'Slayer' : 'Dweller'}</span>
                        <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">V</span>
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    gameRef.current?.setSprinting(true);
                  }}
                  onPointerUp={() => gameRef.current?.setSprinting(false)}
                  onPointerLeave={() => gameRef.current?.setSprinting(false)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xs border text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.isSprinting
                      ? 'bg-[#0e222b] border-[#3de2ff]/70 text-[#7aeaff]'
                      : 'bg-[#17121f] hover:bg-[#241a2d] border-white/12 text-[#f5efe0]'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>Sprint</span>
                  <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">Shift</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    gameRef.current?.triggerDodge();
                  }}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xs bg-[#17121f] hover:bg-[#241a2d] border border-white/12 active:scale-95 text-[#f5efe0] text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Wind className="w-4 h-4" />
                  <span>{hud.isBound && !hud.hasSword ? 'Struggle' : 'Dodge'}</span>
                  <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">Space</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== STORY CHOICE FOLIO ===== */}
      {hud.choice && (
        <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#050408]/80 px-4 py-4">
          <div className="folio-enter my-auto relative w-[min(560px,94vw)] folio-panel-strong rounded-sm p-5 sm:p-7">
            <CornerTicks size="w-3.5 h-3.5" />
            <div className="flex flex-col items-center gap-1.5 mb-5">
              <CloverCrest className="w-5 h-5 text-[#e62e49]" />
              <h2 className="font-display text-2xl font-bold text-[#ffcf3f] text-center text-balance">
                {hud.choice.title}
              </h2>
              {hud.choice.subtitle && (
                <p className="text-xs text-[#b8aa98] text-center">{hud.choice.subtitle}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {hud.choice.options.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => gameRef.current?.selectChoice(idx)}
                  className="group flex items-center justify-between gap-4 w-full text-left px-4 py-3.5 rounded-xs bg-[#14101b] hover:bg-[#231420] border border-white/10 hover:border-[#ffcf3f]/60 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-medium text-[#f5efe0]">
                    <span className="font-mono-num text-[#ffcf3f] mr-3">{idx + 1}.</span>
                    {opt.label}
                  </span>
                  {opt.tag && (
                    <span className="text-xs text-[#b8aa98] group-hover:text-[#ffcf3f] transition-colors whitespace-nowrap shrink-0">
                      {opt.tag}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {hud.choice.timed && (
              <div className="mt-5 h-1.5 w-full bg-[#17121e] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#c81e36] to-[#ffcf3f] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.choice.progress * 100)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== CHAPTER COMPLETE SUMMARY FOLIO ===== */}
      {hud.ending && (
        <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#050408]/86 px-4 py-4">
          <div className="folio-enter my-auto relative w-[min(540px,92vw)] folio-panel-strong rounded-sm p-6 sm:p-8 text-center">
            <CornerTicks size="w-4 h-4" />
            <div className="flex items-center justify-center gap-2 text-xs text-[#b8aa98] mb-2">
              <CloverCrest className="w-4 h-4 text-[#e62e49]" />
              <span>Chapter {hud.chapter} Complete</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#ffcf3f] mb-2 text-balance">
              {hud.ending.title}
            </h2>
            <DevilRuneRule className="mx-auto my-3 max-w-[260px]" />
            <div className="space-y-2 text-sm sm:text-base text-[#e9e1cf] pb-6 mb-6 border-b border-white/10">
              {hud.ending.summaryLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {hud.ending.canContinueChapter2 && (
                <button
                  type="button"
                  onClick={() => startChapter(2)}
                  className="flex items-center gap-2 px-6 py-3 rounded-xs bg-[#c81e36] hover:bg-[#e62e49] text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Continue: Chapter 2</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {hud.ending.canContinueChapter3 && (
                <button
                  type="button"
                  onClick={() => startChapter(3)}
                  className="flex items-center gap-2 px-6 py-3 rounded-xs bg-[#c81e36] hover:bg-[#e62e49] text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Continue: Chapter 3</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {hud.ending.canContinueChapter4 && (
                <button
                  type="button"
                  onClick={() => startChapter(4)}
                  className="flex items-center gap-2 px-6 py-3 rounded-xs bg-[#c81e36] hover:bg-[#e62e49] text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Continue: Chapter 4</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => gameRef.current?.restart()}
                className="flex items-center gap-2 px-5 py-3 rounded-xs bg-[#16121d] hover:bg-[#241825] border border-[#ffcf3f]/28 text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="px-5 py-3 rounded-xs bg-transparent hover:bg-white/10 border border-white/14 text-[#cfc3ae] hover:text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== REVAMPED EDITORIAL TITLE SCREEN ===== */}
      {!hud.started && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 bg-[#050408] transition-opacity duration-300"
            style={{ opacity: hud.titleLocationFade ? 0.92 : 0 }}
          />
          <div className="absolute inset-0 z-40 flex overflow-y-auto bg-gradient-to-r from-[#05060d]/95 via-[#05060d]/35 to-transparent px-5 sm:px-10 lg:px-14 py-3 sm:py-4">
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[-8%] w-[58%] -skew-x-[10deg] bg-[#0b0c16]/90 border-r-[6px] border-[#e5173f]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[49%] w-[2.5%] -skew-x-[10deg] bg-[#ffcf3f]/90" />
            <div aria-hidden="true" className="pointer-events-none absolute left-3 top-3 w-44 h-44 halftone opacity-25" />
            <div aria-hidden="true" className="pointer-events-none absolute right-6 top-6 font-display text-[6rem] leading-none text-white/[0.07] [writing-mode:vertical-rl] hidden md:block">ブロッククラフト</div>
            <div className="relative z-10 my-auto w-full max-w-[490px] folio-enter">
            <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#ffcf3f] mb-1.5 sm:mb-2 tracking-wide">
              <CloverCrest className="w-4 h-4 text-[#a91c30]" />
              <span className="font-display uppercase text-[10px] sm:text-[11px] tracking-[0.16em]">
                Five-Leaf Grimoire
              </span>
              <span aria-hidden="true" className="text-[#8f1325]">
                ◆
              </span>
              <span className="text-[#b8a792]">Devil-Magic Action RPG</span>
            </div>

            <h1
              aria-label="Block Craft"
              className="font-display text-4xl sm:text-[2.75rem] xl:text-6xl tracking-wide text-[#fff7e6] leading-[1.0] whitespace-nowrap -skew-x-6"
              style={{ WebkitTextStroke: '2px #0b0c16', paintOrder: 'stroke fill', textShadow: '4px 4px 0 #e5173f, 7px 7px 0 #0b0c16' }}
            >
              <span>Bl</span>
              <span
                aria-hidden="true"
                className="relative inline-flex items-center justify-center w-[0.82em] h-[0.82em] align-[-0.08em] mx-[0.02em]"
                style={{
                  filter: 'drop-shadow(4px 4px 0 #e5173f) drop-shadow(3px 3px 0 #0b0c16)',
                }}
              >
                <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible" fill="none">
                  {/* Top face */}
                  <polygon
                    points="32,5 57,19 32,33 7,19"
                    fill="#fff7e6"
                    stroke="#0b0c16"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />
                  {/* Left face */}
                  <polygon
                    points="7,19 32,33 32,59 7,45"
                    fill="#e7d9c1"
                    stroke="#0b0c16"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />
                  {/* Right face */}
                  <polygon
                    points="57,19 57,45 32,59 32,33"
                    fill="#c1b096"
                    stroke="#0b0c16"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />
                  {/* Subtle top inset highlight for a crisp carved block look */}
                  <polygon
                    points="32,12 45,19 32,26 19,19"
                    fill="#ffffff"
                    fillOpacity="0.55"
                    stroke="#0b0c16"
                    strokeWidth="1.6"
                    strokeOpacity="0.22"
                    strokeLinejoin="round"
                  />
                  {/* Stepped voxel rim bands on left and right faces */}
                  <polygon
                    points="7,19 32,33 32,39.5 26,36.2 26,38.5 20,35.2 20,32.5 13,28.7 13,31 7,27.7"
                    fill="#fff7e6"
                    fillOpacity="0.45"
                  />
                  <polygon
                    points="57,19 32,33 32,39.5 38,36.2 38,38.5 44,35.2 44,32.5 51,28.7 51,31 57,27.7"
                    fill="#e7d9c1"
                    fillOpacity="0.35"
                  />
                  {/* Crisp center ridge highlights */}
                  <path
                    d="M32,33 L32,59 M7,19 L32,33 L57,19"
                    stroke="#0b0c16"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="sr-only">o</span>
              <span>ck Craft</span>
            </h1>

            <DevilRuneRule className="mt-2.5 mb-2.5 max-w-[290px]" />

            <p className="text-xs sm:text-[13px] text-[#cbbca8] leading-snug max-w-md">
              Unseal the forbidden Five-Leaf Grimoire, claim your place in the Black Bulls, shatter the curse over Saussy Village, and awaken the Demon-Dweller blade.
            </p>

            {/* Primary Start & Continue Saved Game Actions */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              {hud.savedGame && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.continueSavedGame()}
                  className="demon-btn-primary flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xs font-display tracking-wider font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <DemonBladeIcon className="w-3.5 h-3.5 text-[#efe6d4]" />
                  <span>
                    Continue{' '}
                    {hud.savedGame.roamPlace
                      ? ROAM_PLACES.find((r) => r.id === hud.savedGame?.roamPlace)?.label ?? 'Roam'
                      : `Ch. ${hud.savedGame.chapter}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startChapter(1)}
                className={`flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xs font-display tracking-wider font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  hud.savedGame ? 'demon-btn-secondary' : 'demon-btn-primary'
                }`}
              >
                {!hud.savedGame && <DemonBladeIcon className="w-3.5 h-3.5 text-[#efe6d4]" />}
                <span>{hud.savedGame ? 'New Pact' : 'Begin Pact'}</span>
              </button>
            </div>
            {hud.savedGame && (
              <div className="mt-1.5 flex items-center gap-2.5 text-[11px] text-[#a69684] max-w-md">
                <DemonBladeIcon className="w-3 h-3 text-[#8f1325] shrink-0" />
                <span>
                  {hud.savedGame.demonDwellerUnlocked ? 'Demon-Dweller Unsealed' : 'Demon-Slayer Wielded'}
                </span>
                <span aria-hidden="true" className="text-white/20">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => gameRef.current?.clearSave()}
                  className="text-[#998977] hover:text-[#d94b60] underline underline-offset-2 cursor-pointer transition-colors"
                >
                  Clear Save
                </button>
              </div>
            )}

            {/* Dark Grimoire Chapter Select Ledger */}
            <div className="mt-3 border-t border-[#8f1325]/45 divide-y divide-[#ffcf3f]/12 max-w-md">
              {CHAPTERS.map((ch) => {
                const isDone = hud.savedGame?.completedChapters.includes(ch.num) ?? false;
                return (
                  <button
                    key={ch.num}
                    type="button"
                    onClick={() => startChapter(ch.num)}
                    className="group flex items-center justify-between gap-3 w-full py-1.5 text-left hover:pl-1.5 hover:bg-[#8f1325]/12 transition-all duration-150 cursor-pointer"
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="font-mono-num text-[11px] text-[#a91c30] group-hover:text-[#ffcf3f] transition-colors shrink-0">
                        {ch.index}
                      </span>
                      <div className="min-w-0 truncate">
                        <span className="font-display text-[13px] sm:text-sm font-bold text-[#efe6d4] group-hover:text-[#ffcf3f] transition-colors">
                          {ch.title}
                        </span>
                        <span className="text-[11px] text-[#9b8c7a] ml-2 hidden sm:inline">
                          {ch.subtitle}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDone && <Check className="w-3.5 h-3.5 text-[#ffcf3f]" aria-label="Completed" />}
                      <ArrowRight className="w-3.5 h-3.5 text-[#8f1325] group-hover:text-[#ffcf3f] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#ffcf3f]/18 max-w-md">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#a69684] mb-1.5">
                <CloverCrest className="w-3 h-3 text-[#8f1325]" />
                <span>Realms · Free Roam</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {ROAM_PLACES.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => gameRef.current?.startRoam(pl.id)}
                    className="demon-btn-secondary px-2 py-1.5 rounded-xs text-[11px] transition-colors cursor-pointer whitespace-nowrap truncate text-left"
                  >
                    {pl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] text-[#968674] max-w-md">
              <span>WASD Move</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>Shift Sprint</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>Space Dodge</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>Click Slash</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>F Parry</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>R Dash</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>Q Wave/Surge</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>V Sword</span>
              <span aria-hidden="true" className="text-[#8f1325]">◆</span>
              <span>E Talk</span>
            </div>
            </div>
          </div>

          {/* Discreet Multi-Location Showcase Switcher */}
          <div className="hidden md:flex items-center gap-2.5 absolute bottom-4 right-5 z-50 folio-panel rounded-xs px-3 py-1.5">
            <button
              type="button"
              onClick={() => gameRef.current?.cycleTitleLocation(-1)}
              aria-label="Previous location"
              className="p-0.5 text-[#cfc3ae] hover:text-[#ffcf3f] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="flex flex-col items-end gap-1 min-w-[170px]">
              <span className="text-[11px] font-medium text-[#f0e8d6] whitespace-nowrap">
                {hud.titleLocationLabel}
              </span>
              <div className="flex items-center gap-1" role="tablist" aria-label="Title screen locations">
                {Array.from({ length: hud.titleLocationCount }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={idx === hud.titleLocationIndex}
                    aria-label={`Show location ${idx + 1}`}
                    onClick={() => gameRef.current?.selectTitleLocation(idx)}
                    className={`h-1 rounded-full transition-all cursor-pointer ${
                      idx === hud.titleLocationIndex
                        ? 'w-4 bg-[#ffcf3f]'
                        : 'w-1.5 bg-white/25 hover:bg-white/55'
                    }`}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => gameRef.current?.cycleTitleLocation(1)}
              aria-label="Next location"
              className="p-0.5 text-[#cfc3ae] hover:text-[#ffcf3f] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
