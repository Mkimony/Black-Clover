import { useEffect, useState, useSyncExternalStore } from 'react';
import { BookOpen, Check, Lock, ScrollText, Trophy, X } from 'lucide-react';
import * as progression from './game/progression';
import {
  GRIMOIRE_ARTS,
  MAX_LEVEL,
  MISSIONS,
  RANKS,
  xpForNextLevel,
  type ProgressEvent,
} from './game/progression';

export function useProgress() {
  return useSyncExternalStore(progression.subscribe, progression.getSnapshot);
}

/** Short pop-up for XP, level-ups, mission and rank events. */
export function ProgressToasts() {
  const [toasts, setToasts] = useState<(ProgressEvent & { id: number })[]>([]);
  useEffect(() => {
    let seq = 0;
    return progression.onProgressEvent((e) => {
      const id = ++seq + Date.now();
      setToasts((t) => [...t.slice(-3), { ...e, id }]);
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), e.type === 'xp' ? 1800 : 3200);
    });
  }, []);
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-24 z-40 flex flex-col items-center gap-1.5 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="folio-enter folio-panel-strong rounded-xs px-4 py-1.5 text-xs sm:text-sm font-semibold tracking-wide"
          style={{
            color: t.type === 'xp' ? '#efe6d4' : '#ffcf3f',
            borderColor: t.type === 'xp' ? undefined : '#ffcf3f88',
          }}
          role="status"
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function ProgressButton({ onClick }: { onClick: () => void }) {
  const s = useProgress();
  const ready = progression.claimableCount(s);
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative p-1.5 rounded-xs hover:bg-white/10 text-[#ffcf3f] transition-colors cursor-pointer"
      title="Grimoire & Mission Board (J)"
      aria-label="Open Grimoire and Mission Board"
    >
      <BookOpen className="w-3.5 h-3.5" />
      {ready > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-3.5 h-3.5 px-0.5 rounded-full bg-[#e62e49] text-[9px] leading-[14px] text-white text-center">
          {ready}
        </span>
      )}
    </button>
  );
}

export function ProgressPanel({ onClose }: { onClose: () => void }) {
  const s = useProgress();
  const [tab, setTab] = useState<'grimoire' | 'board'>('grimoire');
  const rankIdx = progression.getRankIndex(s.rankPoints);
  const nextRank = RANKS[rankIdx + 1];
  const need = xpForNextLevel(s.level);
  const maxed = s.level >= MAX_LEVEL;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'j') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const tabBtn = (id: 'grimoire' | 'board', label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold tracking-wider rounded-xs cursor-pointer ${
        tab === id ? 'bg-[#ffcf3f] text-[#0b0c16]' : 'text-[#efe6d4] hover:bg-white/10'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Grimoire and Mission Board"
    >
      <div className="folio-panel-strong rounded-xs w-full max-w-xl max-h-[88vh] flex flex-col text-[#efe6d4]">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10">
          <div className="flex gap-1.5">
            {tabBtn('grimoire', 'Grimoire', <BookOpen className="w-3.5 h-3.5" />)}
            {tabBtn('board', 'Mission Board', <ScrollText className="w-3.5 h-3.5" />)}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs hover:bg-white/10 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-display text-base font-bold text-[#ffcf3f]">
              {tab === 'grimoire' ? `Grimoire Level ${s.level}` : RANKS[rankIdx].name}
            </div>
            <div className="text-[11px] text-[#efe6d4]/70">
              {tab === 'grimoire'
                ? maxed
                  ? 'Max level'
                  : `${s.xp} / ${need} XP`
                : nextRank
                  ? `${s.rankPoints} / ${nextRank.points} rank pts`
                  : `${s.rankPoints} rank pts · top rank`}
            </div>
          </div>
          <div className="mt-1.5 h-1.5 bg-black/60 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-[#ffcf3f]"
              style={{
                width: `${
                  tab === 'grimoire'
                    ? maxed
                      ? 100
                      : (s.xp / need) * 100
                    : nextRank
                      ? ((s.rankPoints - RANKS[rankIdx].points) / (nextRank.points - RANKS[rankIdx].points)) * 100
                      : 100
                }%`,
              }}
            />
          </div>
        </div>

        <div className="overflow-y-auto px-4 pb-4 pt-2 flex flex-col gap-2">
          {tab === 'grimoire' &&
            GRIMOIRE_ARTS.map((a) => {
              const unlocked = s.level >= a.level;
              return (
                <div
                  key={a.level}
                  className={`flex items-start gap-3 rounded-xs border px-3 py-2 ${
                    unlocked ? 'border-[#ffcf3f]/50 bg-white/5' : 'border-white/10 opacity-60'
                  }`}
                >
                  <div className="shrink-0 mt-0.5">
                    {unlocked ? <Check className="w-4 h-4 text-[#ffcf3f]" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {a.name} <span className="text-[11px] font-normal text-[#efe6d4]/60">Lv.{a.level}</span>
                    </div>
                    <div className="text-xs text-[#efe6d4]/80">{a.desc}</div>
                  </div>
                </div>
              );
            })}
          {tab === 'grimoire' && (
            <p className="text-[11px] text-[#efe6d4]/60 pt-1">
              Win fights to earn XP (bonus for a fight with no hits taken). Completing missions on the board also pays XP.
            </p>
          )}

          {tab === 'board' &&
            MISSIONS.map((d) => {
              const status = progression.missionStatus(d, s);
              const prog = progression.missionProgress(d, s);
              if (status === 'locked') {
                return (
                  <div key={d.id} className="flex items-center gap-3 rounded-xs border border-white/10 px-3 py-2 opacity-50">
                    <Lock className="w-4 h-4 shrink-0" />
                    <div className="text-xs">Requires rank: {RANKS[d.rankReq].name}</div>
                  </div>
                );
              }
              return (
                <div
                  key={d.id}
                  className={`rounded-xs border px-3 py-2 ${
                    status === 'ready' ? 'border-[#ffcf3f] bg-[#ffcf3f]/10' : 'border-white/10 bg-white/5'
                  } ${status === 'claimed' ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold flex items-center gap-1.5">
                      {d.kind === 'exam' && <Trophy className="w-3.5 h-3.5 text-[#ffcf3f]" aria-label="Exam" />}
                      {d.title}
                    </div>
                    <div className="text-[11px] text-[#efe6d4]/70 shrink-0">
                      +{d.xp} XP · +{d.rankPoints} rank
                    </div>
                  </div>
                  <div className="text-xs text-[#efe6d4]/80">{d.desc}</div>
                  <div className="mt-2 flex items-center gap-3">
                    {(status === 'active' || status === 'ready') && (
                      <div className="flex-1 h-1.5 bg-black/60 overflow-hidden" aria-hidden="true">
                        <div className="h-full bg-[#e62e49]" style={{ width: `${(prog / d.target) * 100}%` }} />
                      </div>
                    )}
                    {(status === 'active' || status === 'ready') && (
                      <span className="text-[11px] tabular-nums">
                        {prog}/{d.target}
                      </span>
                    )}
                    {status === 'available' && (
                      <button
                        type="button"
                        onClick={() => progression.acceptMission(d.id)}
                        className="ml-auto px-3 py-1 text-xs font-semibold bg-[#c81e36] hover:bg-[#e62e49] rounded-xs cursor-pointer"
                      >
                        Accept
                      </button>
                    )}
                    {status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => progression.claimMission(d.id)}
                        className="px-3 py-1 text-xs font-semibold bg-[#ffcf3f] text-[#0b0c16] rounded-xs cursor-pointer"
                      >
                        Claim
                      </button>
                    )}
                    {status === 'claimed' && <span className="ml-auto text-[11px]">Completed</span>}
                  </div>
                </div>
              );
            })}
          {tab === 'board' && (
            <p className="text-[11px] text-[#efe6d4]/60 pt-1">
              Accept a mission first; only progress made after accepting counts. Higher ranks unlock Magic Exams.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
