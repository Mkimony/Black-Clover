import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FastForward,
  HelpCircle,
  MessageSquare,
  Pause,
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
  minimapVisible: false,
  talkTarget: null,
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
        <circle cx="0" cy="0" r="3.5" fill="#07060b" />
      </g>
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapFrameRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameController | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showHelp, setShowHelp] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('asta_vow_dock_collapsed') === '1';
    } catch {
      return false;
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && hud.started && !hud.cine && !hud.locked && !hud.paused) {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.started, hud.cine, hud.locked, hud.paused]);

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
    <div className="relative w-screen h-screen overflow-hidden bg-[#07060b] text-[#f5efe0]">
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
            ? 'radial-gradient(ellipse at center, transparent 44%, rgba(7, 5, 11, 0.58) 100%)'
            : 'radial-gradient(ellipse at center, transparent 60%, rgba(7, 5, 11, 0.28) 100%)',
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
        className={`pointer-events-none absolute inset-x-0 top-0 bg-[#050408] transition-[height] duration-500 ease-out ${
          hud.cine ? 'h-[8vh]' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-[#050408] transition-[height] duration-500 ease-out ${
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
            <div className="bg-[#0b0910]/94 border border-[#c81e36]/45 rounded-md px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.58)]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CloverCrest className="w-4 h-4 text-[#e62e49] shrink-0" />
                  <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#f5efe0] whitespace-nowrap">
                    Asta
                  </span>
                </div>
                <span className="font-mono-num text-xs text-[#e4ba59] whitespace-nowrap">
                  {hud.astaHp} / 100
                </span>
              </div>
              <div className="h-2 w-full bg-[#17121e] rounded-xs overflow-hidden border border-[#e4ba59]/20">
                <div
                  className="h-full bg-gradient-to-r from-[#a8182e] via-[#e62e49] to-[#e4ba59] transition-[width] duration-150"
                  style={{ width: `${hud.astaHp}%` }}
                />
              </div>

              {hud.hasSword && (
                <div className="mt-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] text-[#cfc3ae] mb-1">
                    <span className="whitespace-nowrap">
                      {hud.isBlocking
                        ? 'Anti-Magic Guard Active'
                        : hud.comboCount > 0
                          ? `Combo Step ${hud.comboCount + 1} / 3`
                          : 'Anti-Magic Guard'}
                    </span>
                    <span className="font-mono-num text-[#e4ba59]">{hud.guardStamina}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#17121e] rounded-xs overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.isBlocking ? 'bg-[#ff3b56]' : 'bg-[#c81e36]'
                      }`}
                      style={{ width: `${hud.guardStamina}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center: Single-Line Scene & Utility Strip + Live Combat Objective */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 bg-[#0b0910]/94 border border-[#e4ba59]/30 rounded-md px-2.5 sm:px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.58)] shrink-0">
              <span className="text-xs font-medium text-[#e4ba59] whitespace-nowrap hidden md:inline">
                Chapter {hud.chapter}
              </span>
              <span className="text-white/25 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#cfc3ae] whitespace-nowrap max-w-[165px] truncate">
                {hud.sceneLabel}
              </span>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => gameRef.current?.toggleCameraMode()}
                className={`p-1.5 rounded hover:bg-[#c81e36]/20 transition-colors cursor-pointer ${
                  hud.camWide ? 'text-[#e4ba59]' : 'text-[#cfc3ae]'
                }`}
                title={hud.camWide ? 'Camera: Wide Tactical (C)' : 'Camera: Standard (C)'}
                aria-label="Toggle camera distance"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.toggleMute()}
                className="p-1.5 rounded hover:bg-[#c81e36]/20 text-[#e4ba59] transition-colors cursor-pointer"
                title={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="p-1.5 rounded hover:bg-[#c81e36]/20 text-[#e62e49] transition-colors cursor-pointer"
                title="Controls"
                aria-label="Controls"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              {!hud.ending && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.togglePause()}
                  className="p-1.5 rounded hover:bg-[#c81e36]/20 text-[#f5efe0] transition-colors cursor-pointer"
                  title="Pause & Settings (P)"
                  aria-label="Pause game"
                >
                  <Pause className="w-4 h-4" />
                </button>
              )}
              {hud.canSkip && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.skipScene()}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#c81e36] text-[#f5efe0] text-xs font-semibold hover:bg-[#e62e49] border border-[#e4ba59]/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Skip scene (Esc)"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
              )}
            </div>

            {hud.objective && !hud.paused && (
              <div className="bg-[#0b0910]/92 border border-[#c81e36]/45 rounded px-3 py-1 text-xs text-[#f5efe0] shadow-md whitespace-nowrap">
                {hud.objective}
              </div>
            )}
          </div>

          {/* Right: Opponent Vitals Ledger */}
          <div
            className={`w-[34%] max-w-[300px] transition-opacity duration-300 ${
              hud.enemyVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="bg-[#0b0910]/94 border border-[#e4ba59]/40 rounded-md px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.58)] text-right">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[11px] text-[#e4ba59] whitespace-nowrap truncate">
                  {hud.enemyTitle}
                </span>
                <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#f5efe0] whitespace-nowrap truncate">
                  {hud.enemyName}
                </span>
              </div>
              <div className="h-2 w-full bg-[#17121e] rounded-xs overflow-hidden border border-[#e4ba59]/20">
                <div
                  className="h-full ml-auto bg-gradient-to-l from-[#5c1638] via-[#b81f48] to-[#e4ba59] transition-[width] duration-150"
                  style={{ width: `${hud.enemyHp}%` }}
                />
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Controls Modal */}
      {showHelp && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 w-[min(470px,92vw)] bg-[#0b0910] border border-[#c81e36]/55 rounded-lg p-5 shadow-2xl">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-[#e4ba59]">Controls</h2>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-xs px-3 py-1 rounded bg-[#c81e36]/25 hover:bg-[#c81e36]/45 border border-[#c81e36]/40 text-[#f5efe0] cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-[#e4dccb]">
            <span className="text-[#b8aa98]">Move / Steer Streets</span>
            <span>WASD, Arrows, or Drag</span>
            <span className="text-[#b8aa98]">Talk to Townsfolk</span>
            <span>E (when nearby)</span>
            <span className="text-[#b8aa98]">Sword Slash</span>
            <span>Enter, J, Z, or Left Click</span>
            <span className="text-[#b8aa98]">Sword Block / Parry</span>
            <span>Hold F, K, X, or Right Click</span>
            <span className="text-[#b8aa98]">Dodge Roll</span>
            <span>Space or Shift</span>
            <span className="text-[#b8aa98]">Break Free (Chained)</span>
            <span>Slash with Sword (or Dodge)</span>
            <span className="text-[#b8aa98]">Dialogue / Scene</span>
            <span>Click or Space / E Next · Esc Skip</span>
            <span className="text-[#b8aa98]">View / Audio / Pause</span>
            <span>C Camera · M Mute · P Pause · H Dock</span>
          </div>
        </div>
      )}

      {/* Pause & Settings Overlay */}
      {hud.paused && hud.started && !hud.ending && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060509]/85 px-4">
          <div className="w-[min(460px,92vw)] bg-[#0b0910] border border-[#c81e36]/55 rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <CloverCrest className="w-5 h-5 text-[#e62e49]" />
                <h2 className="font-display text-2xl font-bold text-[#e4ba59]">Paused</h2>
              </div>
              <span className="text-xs text-[#b8aa98]">
                Chapter {hud.chapter}
              </span>
            </div>

            <div className="space-y-4 pb-5 mb-5 border-b border-white/10">
              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="text-[#e4dccb]">Master Volume</span>
                  <span className="font-mono-num text-xs text-[#e4ba59]">
                    {hud.muted ? 'Muted' : `${hud.volume}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => gameRef.current?.toggleMute()}
                    className="p-2 rounded bg-[#16121d] hover:bg-[#241825] border border-[#c81e36]/35 text-[#e4ba59] cursor-pointer shrink-0"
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
                    className="w-full accent-[#e62e49] cursor-pointer"
                    aria-label="Master volume"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#e4dccb]">Combat Camera (C)</span>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleCameraMode()}
                  className="px-3 py-1.5 rounded bg-[#16121d] hover:bg-[#241825] border border-[#e4ba59]/25 text-xs font-semibold text-[#f5efe0] cursor-pointer whitespace-nowrap"
                >
                  {hud.camWide ? 'Wide Tactical' : 'Standard'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#e4dccb]">Impact Screen Shake</span>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleReducedShake()}
                  className="px-3 py-1.5 rounded bg-[#16121d] hover:bg-[#241825] border border-[#e4ba59]/25 text-xs font-semibold text-[#f5efe0] cursor-pointer whitespace-nowrap"
                >
                  {hud.reducedShake ? 'Reduced' : 'Normal'}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => gameRef.current?.setPaused(false)}
                className="w-full py-2.5 rounded-md bg-[#c81e36] hover:bg-[#e62e49] border border-[#e4ba59]/35 text-[#f5efe0] font-bold text-sm transition-colors cursor-pointer"
              >
                Resume Game (P)
              </button>
              {hud.canSkip && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.skipScene()}
                  className="w-full py-2 rounded-md bg-[#16121d] hover:bg-[#241825] border border-[#e4ba59]/30 text-[#e4ba59] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Skip Current Scene
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => gameRef.current?.restart()}
                  className="py-2 rounded-md bg-[#16121d] hover:bg-[#241825] border border-white/15 text-[#f5efe0] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Restart Chapter {hud.chapter}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    hud.chapter === 1 ? gameRef.current?.startChapter2() : gameRef.current?.startChapter1()
                  }
                  className="py-2 rounded-md bg-[#16121d] hover:bg-[#241825] border border-white/15 text-[#f5efe0] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Switch to Chapter {hud.chapter === 1 ? 2 : 1}
                </button>
              </div>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="w-full py-2 rounded-md bg-transparent hover:bg-white/5 border border-white/10 text-[#b8aa98] hover:text-[#f5efe0] font-medium text-sm transition-colors cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WebGL Context Lost Notice */}
      {hud.contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060509]/92 px-4">
          <div className="max-w-sm bg-[#0b0910] border border-[#c81e36]/55 rounded-lg p-6 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-[#e4ba59] mb-2">Restoring 3D View</h2>
            <p className="text-sm text-[#d5ccb8]">
              Graphics context paused by the browser. Waiting for automatic recovery, or reload if needed.
            </p>
          </div>
        </div>
      )}

      {/* Parry / Chain Break Callout */}
      {(hud.parryBanner || hud.isBound) && !hud.cine && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex flex-col items-center gap-2 px-4">
          {hud.parryBanner && (
            <div className="bg-[#0b0910]/96 border border-[#c81e36]/75 rounded-md px-5 py-2 shadow-xl">
              <span className="font-display text-base sm:text-lg font-bold tracking-widest text-[#e4ba59]">
                {hud.parryBanner}
              </span>
            </div>
          )}
          {hud.isBound && (
            <div className="bg-[#210710]/96 border border-[#e62e49]/80 rounded-md px-5 py-2.5 shadow-xl text-center">
              <div className="font-display text-sm sm:text-base font-bold tracking-wide text-[#ff99ac]">
                {hud.bindCanSwordBreak
                  ? 'BOUND BY CHAINS — SLASH (ENTER / CLICK) TO CLEAVE FREE!'
                  : 'BOUND BY CHAINS — MASH DODGE (SPACE) TO BREAK FREE!'}
              </div>
              <div className="mt-1.5 h-1.5 w-52 mx-auto bg-black/60 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-[#e4ba59] transition-[width] duration-75"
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
          <div className="w-24 h-px bg-[#c81e36]/80 mb-4" />
          <p className="font-display text-3xl sm:text-5xl font-bold text-[#f7f0de] drop-shadow-[0_4px_20px_rgba(0,0,0,0.92)] text-balance max-w-3xl">
            {hud.caption}
          </p>
          <div className="w-24 h-px bg-[#e4ba59]/75 mt-4" />
        </div>
      )}

      {/* Combat / Exploration Hint Strip */}
      {hud.hint && !hud.cine && !hud.talkTarget && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <div className="bg-[#0b0910]/94 border border-[#c81e36]/55 rounded-md px-4 py-1.5 text-xs sm:text-sm text-[#f5efe0] text-center shadow-lg">
            {hud.hint}
          </div>
        </div>
      )}

      {/* Nearby Townsperson Talk Prompt */}
      {hud.talkTarget && !hud.dialogue && !hud.cine && !hud.paused && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => gameRef.current?.talkToNearby()}
            className="pointer-events-auto flex items-center gap-2.5 bg-[#0b0910]/96 hover:bg-[#1c101b] border border-[#e4ba59]/75 rounded-md px-4 py-2 text-xs sm:text-sm text-[#f7f0de] shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-[#e62e49] shrink-0" />
            <span className="font-mono-num px-1.5 py-0.5 rounded-xs bg-[#c81e36] text-white text-[11px] font-bold">
              E
            </span>
            <span>
              Talk to <strong className="text-[#e4ba59]">{hud.talkTarget.name}</strong>
              <span className="text-[#b8aa98]"> · {hud.talkTarget.role}</span>
            </span>
          </button>
        </div>
      )}

      {/* Grimoire Dialogue Strip */}
      {hud.dialogue && (
        <div
          onClick={() => gameRef.current?.advanceDialogue()}
          className={`absolute left-1/2 -translate-x-1/2 z-30 w-[min(760px,92vw)] cursor-pointer bg-[#0b0910]/96 border border-[#c81e36]/50 rounded-lg px-6 py-4 shadow-[0_14px_36px_rgba(0,0,0,0.7)] transition-all duration-200 ${
            hud.cine ? 'bottom-[calc(8vh+16px)]' : 'bottom-24'
          }`}
        >
          <div className="flex items-center justify-between gap-4 pb-1.5 mb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <CloverCrest className="w-4 h-4 text-[#e62e49] shrink-0" />
              <span className="font-display text-base sm:text-lg font-bold text-[#e4ba59] tracking-wide">
                {hud.dialogue.who}
              </span>
            </div>
            <span className="text-[11px] text-[#b8aa98] whitespace-nowrap">Click or Space to continue</span>
          </div>
          <p className="text-sm sm:text-base text-[#f5efe0] leading-relaxed">{hud.dialogue.text}</p>
        </div>
      )}

      {/* GTA 6-Style 3D Tilted Minimap HUD Bezel (Bottom-Left) */}
      {showMinimap && (
        <div
          ref={minimapFrameRef}
          aria-label="3D Radar Minimap"
          className={`pointer-events-none fixed left-3 sm:left-4 z-20 rounded-md border-2 border-[#c81e36]/75 shadow-[0_10px_28px_rgba(0,0,0,0.72),inset_0_0_16px_rgba(7,6,11,0.7)] overflow-hidden ${
            isTouchDevice && !dockCollapsed
              ? 'bottom-28 w-[124px] h-[82px] sm:w-[176px] sm:h-[114px]'
              : 'bottom-4 w-[132px] h-[88px] sm:w-[196px] sm:h-[126px] md:w-[218px] md:h-[138px]'
          }`}
        >
          {/* Corner Accent Ticks */}
          <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#e4ba59]" />
          <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-[#e4ba59]" />
          <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-[#e4ba59]" />
          <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-[#e4ba59]" />

          {/* Compass / Heading Marker */}
          <div className="absolute top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-xs bg-[#0b0910]/92 border border-[#e4ba59]/45 font-mono-num text-[10px] font-bold leading-none text-[#e4ba59]">
            {hud.objective?.includes('Explore') ? '▲' : 'N'}
          </div>

          {/* Compact Radar Key */}
          <div className="absolute bottom-1 inset-x-1.5 flex items-center justify-between text-[10px] font-medium text-[#e4dccb]">
            <span className="px-1.5 py-0.5 rounded-xs bg-[#0b0910]/90 border border-[#c81e36]/45 tracking-wider uppercase text-[9px] text-[#e4ba59]">
              3D Map
            </span>
            <div className="flex items-center gap-2 px-1.5 py-0.5 rounded-xs bg-[#0b0910]/90 border border-white/10">
              <span className="flex items-center gap-1">
                <span className="inline-block w-1.5 h-1.5 bg-[#e4ba59]" />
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

      {/* Unified Collapsible Bottom Combat Dock */}
      {hud.started && !hud.cine && !hud.locked && !hud.choice && !hud.ending && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-4">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1 px-3 py-1 rounded-md bg-[#0b0910]/92 border border-[#c81e36]/40 text-[11px] text-[#cfc3ae] hover:text-[#f5efe0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 max-w-[min(920px,95vw)] bg-[#0b0910]/94 border border-[#c81e36]/45 rounded-lg px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.6)]">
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
                      className="w-10 h-10 rounded bg-white/10 active:bg-[#c81e36] active:text-[#f5efe0] font-bold text-sm flex items-center justify-center"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2.5 pr-3 border-r border-white/10 text-xs text-[#cfc3ae] whitespace-nowrap">
                  <span>WASD / Arrows Move</span>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span>{hud.objective?.includes('Explore') ? 'E Talk' : 'R-Click / F Block'}</span>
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
                          ? 'bg-[#e62e49] hover:bg-[#ff3b56] text-white ring-2 ring-[#e4ba59]'
                          : 'bg-[#c81e36] hover:bg-[#e62e49] active:scale-95 text-white border border-[#e4ba59]/25'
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
                          ? 'bg-[#e4ba59] text-[#07060b]'
                          : 'bg-[#191322] hover:bg-[#261a2e] border border-[#e4ba59]/25 text-[#f5efe0]'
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
                  className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#191322] hover:bg-[#261a2e] border border-white/10 active:scale-95 text-[#f5efe0] text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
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
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060509]/80 px-4">
          <div className="w-[min(560px,94vw)] bg-[#0b0910] border border-[#c81e36]/60 rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-center gap-2 mb-4">
              <CloverCrest className="w-5 h-5 text-[#e62e49]" />
              <h2 className="font-display text-2xl font-bold text-[#e4ba59] text-center">
                {hud.choice.title}
              </h2>
            </div>
            <div className="flex flex-col gap-2.5">
              {hud.choice.options.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => gameRef.current?.selectChoice(idx)}
                  className="flex items-center justify-between gap-4 w-full text-left px-4 py-3.5 rounded-md bg-[#15111c] hover:bg-[#231420] border border-white/10 hover:border-[#c81e36]/75 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-medium text-[#f5efe0]">
                    <span className="font-mono-num text-[#e4ba59] mr-2.5">{idx + 1}.</span>
                    {opt.label}
                  </span>
                  {opt.tag && (
                    <span className="text-xs text-[#b8aa98] whitespace-nowrap shrink-0">{opt.tag}</span>
                  )}
                </button>
              ))}
            </div>
            {hud.choice.timed && (
              <div className="mt-4 h-1.5 w-full bg-[#17121e] rounded-xs overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#c81e36] to-[#e4ba59] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.choice.progress * 100)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chapter Complete Summary Folio */}
      {hud.ending && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060509]/86 px-4">
          <div className="w-[min(520px,92vw)] bg-[#0b0910] border border-[#c81e36]/60 rounded-lg p-7 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-xs text-[#b8aa98] mb-2">
              <CloverCrest className="w-4 h-4 text-[#e62e49]" />
              <span>Chapter {hud.chapter} Complete</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e4ba59] mb-5 text-balance">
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
                  className="px-6 py-3 rounded-md bg-[#c81e36] hover:bg-[#e62e49] border border-[#e4ba59]/35 text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  Continue: Chapter 2
                </button>
              )}
              <button
                type="button"
                onClick={() => gameRef.current?.restart()}
                className="flex items-center gap-2 px-5 py-3 rounded-md bg-[#16121d] hover:bg-[#241825] border border-[#e4ba59]/30 text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="px-5 py-3 rounded-md bg-transparent hover:bg-white/10 border border-white/15 text-[#cfc3ae] hover:text-[#f5efe0] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remade Editorial Title Screen (Left-anchored in Black Clover Crimson, Obsidian & Gold) */}
      {!hud.started && (
        <div className="absolute inset-0 z-40 flex items-center bg-gradient-to-r from-[#07060b]/94 via-[#14070d]/68 to-transparent px-6 sm:px-14 lg:px-20">
          <div className="max-w-xl">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#e4ba59] mb-4">
              <CloverCrest className="w-5 h-5 text-[#e62e49]" />
              <span>Clover Kingdom</span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="text-[#cfc3ae]">Five-Leaf Anti-Magic Edition</span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-wide text-[#f7f0de] leading-[1.04] drop-shadow-[0_6px_24px_rgba(0,0,0,0.88)] text-balance">
              Asta’s Vow
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[#d6cbb8] leading-relaxed max-w-md">
              Awaken the Five-Leaf Grimoire in Hage Village, cleave Revchi’s Chain Magic with the Demon-Slayer Sword, spar with Yuno, and earn your Black Bulls robe from Captain Yami.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => gameRef.current?.startChapter1()}
                className="flex items-center gap-2.5 px-7 py-3.5 rounded-md bg-[#c81e36] hover:bg-[#e62e49] border border-[#e4ba59]/45 text-[#f7f0de] font-bold text-base shadow-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Chapter 1: Grimoire Day</span>
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.startChapter2()}
                className="px-6 py-3.5 rounded-md bg-[#120e19]/95 hover:bg-[#1f131d] border border-[#e4ba59]/45 text-[#e4ba59] font-semibold text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Chapter 2: Entrance Exam
              </button>
            </div>

            <div className="mt-8 pt-4 border-t border-[#c81e36]/30 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#b8aa98]">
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
