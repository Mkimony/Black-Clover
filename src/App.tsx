import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  HelpCircle,
  Play,
  RotateCcw,
  Shield,
  Sword,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { createAstaGame } from './game/engine';
import { GameController, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  cine: false,
  locked: true,
  canSkip: false,
  chapter: 1,
  sceneLabel: 'Hage Village · Parish Church',
  phase: 0,
  hasSword: false,
  astaHp: 100,
  guardStamina: 100,
  isBlocking: false,
  isBound: false,
  bindProgress: 0,
  bindCanSwordBreak: false,
  comboCount: 0,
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
  flashColor: null,
  speedLines: false,
  sepia: false,
  bw: false,
  parryBanner: null,
};

/**
 * Crisp inline Five-Leaf Clover emblem (zero external assets).
 */
function CloverCrest({ className = 'w-6 h-6' }: { className?: string }) {
  const angles = [-90, -18, 54, 126, 198];
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
      <g transform="translate(32 32)">
        {angles.map((deg) => (
          <path
            key={deg}
            d="M0,-2 C-5,-10 -9,-19 0,-23 C9,-19 5,-10 0,-2 Z"
            fill="currentColor"
            transform={`rotate(${deg + 90})`}
          />
        ))}
        <circle cx="0" cy="0" r="3.5" fill="#07080e" />
      </g>
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameController | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showHelp, setShowHelp] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && hud.started && !hud.cine && !hud.locked) {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.started, hud.cine, hud.locked]);

  const isTouchDevice =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07080e] text-[#f5efe0]">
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

      {/* Cinematic Vignette, Speed Lines & Impact Flash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: hud.cine
            ? 'radial-gradient(ellipse at center, transparent 44%, rgba(5, 6, 12, 0.52) 100%)'
            : 'radial-gradient(ellipse at center, transparent 60%, rgba(5, 6, 12, 0.24) 100%)',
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
          opacity: hud.flashColor ? 0.65 : 0,
        }}
      />

      {/* Cinematic Letterbox Bars */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 bg-[#05060b] transition-[height] duration-500 ease-out ${
          hud.cine ? 'h-[8vh]' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-[#05060b] transition-[height] duration-500 ease-out ${
          hud.cine ? 'h-[8vh]' : 'h-0'
        }`}
      />

      {/* Top HUD Bar */}
      {hud.started && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 px-4 pt-3 sm:px-6 sm:pt-4">
          {/* Left: Asta Vitals Ledger */}
          <div
            className={`w-[34%] max-w-[300px] transition-opacity duration-300 ${
              hud.cine ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="bg-[#090a12]/92 border border-[#e4ba59]/25 rounded-md px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CloverCrest className="w-4 h-4 text-[#d92d44] shrink-0" />
                  <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#f5efe0] whitespace-nowrap">
                    Asta
                  </span>
                </div>
                <span className="font-mono-num text-xs text-[#e4ba59] whitespace-nowrap">
                  {hud.astaHp} / 100
                </span>
              </div>
              <div className="h-2 w-full bg-[#151824] rounded-xs overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#d92d44] via-[#ec6839] to-[#eab952] transition-[width] duration-150"
                  style={{ width: `${hud.astaHp}%` }}
                />
              </div>

              {hud.hasSword && (
                <div className="mt-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] text-[#b4bfd6] mb-1">
                    <span className="whitespace-nowrap">
                      {hud.isBlocking ? 'Anti-Magic Guard Active' : 'Sword Guard'}
                    </span>
                    <span className="font-mono-num">{hud.guardStamina}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#151824] rounded-xs overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.isBlocking ? 'bg-[#ff4764]' : 'bg-[#6dc8ff]'
                      }`}
                      style={{ width: `${hud.guardStamina}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center: Single-Line Scene & Utility Strip */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#090a12]/92 border border-white/15 rounded-md px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] shrink-0">
            <span className="text-xs font-medium text-[#e4dccb] whitespace-nowrap hidden md:inline">
              Chapter {hud.chapter}
            </span>
            <span className="text-white/25 hidden md:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-[#b4bfd6] whitespace-nowrap max-w-[180px] truncate">
              {hud.sceneLabel}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => gameRef.current?.toggleMute()}
              className="p-1.5 rounded hover:bg-white/10 text-[#e4ba59] transition-colors cursor-pointer"
              title={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="p-1.5 rounded hover:bg-white/10 text-[#9cd4ff] transition-colors cursor-pointer"
              title="Controls"
              aria-label="Controls"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {hud.canSkip && (
              <button
                type="button"
                onClick={() => gameRef.current?.skipScene()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#eab952] text-[#07080e] text-xs font-semibold hover:bg-[#f7d074] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Skip scene (Esc)"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Skip</span>
              </button>
            )}
          </div>

          {/* Right: Opponent Vitals Ledger */}
          <div
            className={`w-[34%] max-w-[300px] transition-opacity duration-300 ${
              hud.enemyVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="bg-[#090a12]/92 border border-[#a586ff]/30 rounded-md px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] text-right">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[11px] text-[#b4a8e6] whitespace-nowrap truncate">
                  {hud.enemyTitle}
                </span>
                <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#f5efe0] whitespace-nowrap truncate">
                  {hud.enemyName}
                </span>
              </div>
              <div className="h-2 w-full bg-[#151824] rounded-xs overflow-hidden border border-white/10">
                <div
                  className="h-full ml-auto bg-gradient-to-l from-[#7a5cff] via-[#a385ff] to-[#9fe4ff] transition-[width] duration-150"
                  style={{ width: `${hud.enemyHp}%` }}
                />
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Controls Modal */}
      {showHelp && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[min(460px,92vw)] bg-[#0a0b14] border border-[#e4ba59]/35 rounded-lg p-5 shadow-2xl">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-[#eab952]">Controls</h2>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-xs px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-[#f5efe0] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-[#e4dccb]">
            <span className="text-[#9aa7c4]">Move</span>
            <span>WASD or Arrow Keys</span>
            <span className="text-[#9aa7c4]">Sword Slash</span>
            <span>Enter, J, Z, or Left Click</span>
            <span className="text-[#9aa7c4]">Sword Block / Parry</span>
            <span>Hold F, K, X, or Right Click</span>
            <span className="text-[#9aa7c4]">Dodge Roll</span>
            <span>Space or Shift</span>
            <span className="text-[#9aa7c4]">Break Free (Chained)</span>
            <span>Slash with Sword (or Dodge)</span>
            <span className="text-[#9aa7c4]">Scene / Audio / Dock</span>
            <span>Esc Skip · M Mute · H Dock</span>
          </div>
        </div>
      )}

      {/* Parry / Chain Break Callout */}
      {(hud.parryBanner || hud.isBound) && !hud.cine && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex flex-col items-center gap-2 px-4">
          {hud.parryBanner && (
            <div className="bg-[#0a0b14]/95 border border-[#e4ba59]/60 rounded-md px-5 py-2 shadow-xl">
              <span className="font-display text-base sm:text-lg font-bold tracking-widest text-[#eab952]">
                {hud.parryBanner}
              </span>
            </div>
          )}
          {hud.isBound && (
            <div className="bg-[#230912]/95 border border-[#ff4d6d]/75 rounded-md px-5 py-2.5 shadow-xl text-center">
              <div className="font-display text-sm sm:text-base font-bold tracking-wide text-[#ff99ac]">
                {hud.bindCanSwordBreak
                  ? 'BOUND BY CHAINS — SLASH (ENTER / CLICK) TO CLEAVE FREE!'
                  : 'BOUND BY CHAINS — MASH DODGE (SPACE) TO BREAK FREE!'}
              </div>
              <div className="mt-1.5 h-1.5 w-52 mx-auto bg-black/60 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#eab952] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.bindProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Center Story Caption */}
      {hud.caption && (
        <div className="pointer-events-none absolute inset-x-0 top-[28%] z-30 px-6 flex flex-col items-center text-center">
          <div className="w-24 h-px bg-[#e4ba59]/60 mb-4" />
          <p className="font-display text-3xl sm:text-5xl font-bold text-[#f7f0de] drop-shadow-[0_4px_20px_rgba(0,0,0,0.92)] text-balance max-w-3xl">
            {hud.caption}
          </p>
          <div className="w-24 h-px bg-[#e4ba59]/60 mt-4" />
        </div>
      )}

      {/* Combat Hint Strip */}
      {hud.hint && !hud.cine && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <div className="bg-[#090a12]/92 border border-[#72c8ff]/30 rounded-md px-4 py-1.5 text-xs sm:text-sm text-[#c7e9ff] text-center shadow-lg">
            {hud.hint}
          </div>
        </div>
      )}

      {/* Grimoire Dialogue Strip */}
      {hud.dialogue && (
        <div
          onClick={() => gameRef.current?.advanceDialogue()}
          className={`absolute left-1/2 -translate-x-1/2 z-30 w-[min(760px,92vw)] cursor-pointer bg-[#090a12]/96 border border-[#e4ba59]/35 rounded-lg px-6 py-4 shadow-[0_14px_36px_rgba(0,0,0,0.65)] transition-all duration-200 ${
            hud.cine ? 'bottom-[calc(8vh+16px)]' : 'bottom-24'
          }`}
        >
          <div className="flex items-center justify-between gap-4 pb-1.5 mb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <CloverCrest className="w-4 h-4 text-[#eab952] shrink-0" />
              <span className="font-display text-base sm:text-lg font-bold text-[#eab952] tracking-wide">
                {hud.dialogue.who}
              </span>
            </div>
            <span className="text-[11px] text-[#9aa7c4] whitespace-nowrap">Click to continue</span>
          </div>
          <p className="text-sm sm:text-base text-[#f5efe0] leading-relaxed">{hud.dialogue.text}</p>
        </div>
      )}

      {/* Unified Collapsible Bottom Combat Dock */}
      {hud.started && !hud.cine && !hud.locked && !hud.choice && !hud.ending && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-4">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1 px-3 py-1 rounded-md bg-[#090a12]/90 border border-white/15 text-[11px] text-[#b4bfd6] hover:text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 max-w-[min(920px,95vw)] bg-[#090a12]/92 border border-[#e4ba59]/25 rounded-lg px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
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
                      className="w-10 h-10 rounded bg-white/10 active:bg-[#eab952] active:text-[#07080e] font-bold text-sm flex items-center justify-center"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2.5 pr-3 border-r border-white/10 text-xs text-[#b4bfd6] whitespace-nowrap">
                  <span>WASD / Arrows Move</span>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span>R-Click / F Block</span>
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
                      className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.isBound
                          ? 'bg-[#ff2e4d] hover:bg-[#ff4964] text-white ring-2 ring-[#eab952]'
                          : 'bg-[#d92d44] hover:bg-[#eb3f56] active:scale-95 text-white'
                      }`}
                    >
                      <Sword className="w-4 h-4" />
                      <span>{hud.isBound ? 'Break Free!' : 'Slash'}</span>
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
                      className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        hud.isBlocking
                          ? 'bg-[#eab952] text-[#07080e]'
                          : 'bg-[#172038] hover:bg-[#223052] text-[#dff1ff]'
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Block</span>
                      <span className="hidden md:inline text-[11px] opacity-80 font-mono-num">F</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    gameRef.current?.triggerDodge();
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#181d30] hover:bg-[#242c47] active:scale-95 text-[#f5efe0] text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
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

      {/* Timed / Story Choice Folio */}
      {hud.choice && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06070d]/78 px-4">
          <div className="w-[min(560px,94vw)] bg-[#0a0b14] border border-[#e4ba59]/40 rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-center gap-2 mb-4">
              <CloverCrest className="w-5 h-5 text-[#eab952]" />
              <h2 className="font-display text-2xl font-bold text-[#eab952] text-center">
                {hud.choice.title}
              </h2>
            </div>
            <div className="flex flex-col gap-2.5">
              {hud.choice.options.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => gameRef.current?.selectChoice(idx)}
                  className="flex items-center justify-between gap-4 w-full text-left px-4 py-3.5 rounded-md bg-[#131628] hover:bg-[#1d223c] border border-white/10 hover:border-[#e4ba59]/55 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-medium text-[#f5efe0]">
                    <span className="font-mono-num text-[#eab952] mr-2.5">{idx + 1}.</span>
                    {opt.label}
                  </span>
                  {opt.tag && (
                    <span className="text-xs text-[#9aa7c4] whitespace-nowrap shrink-0">{opt.tag}</span>
                  )}
                </button>
              ))}
            </div>
            {hud.choice.timed && (
              <div className="mt-4 h-1.5 w-full bg-[#151824] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#d92d44] to-[#eab952] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.choice.progress * 100)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chapter Complete Summary Folio */}
      {hud.ending && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06070d]/84 px-4">
          <div className="w-[min(520px,92vw)] bg-[#0a0b14] border border-[#e4ba59]/45 rounded-lg p-7 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-xs text-[#9aa7c4] mb-2">
              <CloverCrest className="w-4 h-4 text-[#eab952]" />
              <span>Chapter {hud.chapter} Complete</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#eab952] mb-5 text-balance">
              {hud.ending.title}
            </h2>
            <div className="space-y-2 text-sm sm:text-base text-[#e9e1cf] pb-5 mb-6 border-b border-white/10">
              {hud.ending.summaryLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {hud.ending.canContinueChapter2 && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.startChapter2()}
                  className="px-6 py-3 rounded-md bg-[#eab952] hover:bg-[#f7d074] text-[#07080e] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  Continue: Chapter 2
                </button>
              )}
              <button
                type="button"
                onClick={() => gameRef.current?.restart()}
                className="flex items-center gap-2 px-5 py-3 rounded-md bg-[#161a2e] hover:bg-[#202642] border border-white/15 text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remade Editorial Title Screen (Left-anchored to showcase live 3D Hage Village) */}
      {!hud.started && (
        <div className="absolute inset-0 z-40 flex items-center bg-gradient-to-r from-[#07080e]/92 via-[#07080e]/60 to-transparent px-6 sm:px-14 lg:px-20">
          <div className="max-w-xl">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#eab952] mb-4">
              <CloverCrest className="w-5 h-5 text-[#d92d44]" />
              <span>Clover Kingdom</span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="text-[#c9d2e6]">Interactive 3D Story</span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-wide text-[#f7f0de] leading-[1.04] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] text-balance">
              Asta’s Vow
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[#d5ccb8] leading-relaxed max-w-md">
              Begin at Hage Church, face Revchi’s tracking Chain Magic, shatter bindings with the Demon-Slayer Sword, and survive the Magic Knights Entrance Exam alongside Yuno and Captain Yami.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => gameRef.current?.startChapter1()}
                className="flex items-center gap-2.5 px-7 py-3.5 rounded-md bg-[#eab952] hover:bg-[#f7d074] text-[#07080e] font-bold text-base shadow-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Chapter 1: Grimoire Day</span>
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.startChapter2()}
                className="px-6 py-3.5 rounded-md bg-[#111424]/95 hover:bg-[#1a1f36] border border-[#e4ba59]/35 text-[#f5efe0] font-semibold text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Chapter 2: Entrance Exam
              </button>
            </div>

            <div className="mt-8 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#aeb9d1]">
              <span>WASD / Arrows Move</span>
              <span aria-hidden="true">·</span>
              <span>Enter / Click Slash &amp; Break Chains</span>
              <span aria-hidden="true">·</span>
              <span>F / R-Click Sword Block</span>
              <span aria-hidden="true">·</span>
              <span>Space Dodge</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
