/**
 * Grimoire leveling + Black Bulls rank board.
 * Pure data/logic with localStorage persistence; the engine reports events,
 * the UI reads state through subscribe/getSnapshot.
 */

export type StatKey = 'nullified' | 'perfectParries' | 'waves' | 'dashes' | 'cleaveBreaks' | 'fightsWon' | 'flawless';

export interface GrimoireArt {
  level: number;
  name: string;
  desc: string;
}

/** Arts unlocked as the grimoire levels up. Each one has a real gameplay effect (see getPerks). */
export const GRIMOIRE_ARTS: GrimoireArt[] = [
  { level: 1, name: 'Black Slash', desc: 'Basic Anti-Magic sword slash.' },
  { level: 2, name: 'Bull Thrust Mastery', desc: 'Dash-strike cooldown reduced from 2.0s to 1.6s.' },
  { level: 3, name: 'Iron Guard', desc: 'Guard stamina recovers 20% faster.' },
  { level: 4, name: 'Demon-Slayer Tempering', desc: 'Sword damage +8%.' },
  { level: 5, name: 'Twin Wave', desc: 'New spell: the Anti-Magic Wave releases a second echo wave.' },
  { level: 6, name: 'Hardened Spirit', desc: 'Damage taken reduced.' },
  { level: 7, name: 'Cleave Mastery', desc: 'Anti-Magic charges 20% faster.' },
  { level: 8, name: 'Black Asta Edge', desc: 'Sword damage +8% more.' },
  { level: 9, name: 'Wave Mastery', desc: 'Anti-Magic Wave cooldown -15%.' },
  { level: 10, name: 'Black Asta: Awakening', desc: 'Sword damage +9% more, damage taken reduced again.' },
];

export const MAX_LEVEL = 10;

export interface Perks {
  dashCd: number;
  waveCdMult: number;
  dmgMult: number;
  hurtDmg: number;
  antiGain: number;
  guardRegen: number;
  twinWave: boolean;
}

export function getPerksForLevel(level: number): Perks {
  const p: Perks = { dashCd: 2.0, waveCdMult: 1, dmgMult: 1, hurtDmg: 14, antiGain: 1, guardRegen: 1, twinWave: false };
  if (level >= 2) p.dashCd = 1.6;
  if (level >= 3) p.guardRegen = 1.2;
  if (level >= 4) p.dmgMult *= 1.08;
  if (level >= 5) p.twinWave = true;
  if (level >= 6) p.hurtDmg = 12;
  if (level >= 7) p.antiGain = 1.2;
  if (level >= 8) p.dmgMult *= 1.08;
  if (level >= 9) p.waveCdMult = 0.85;
  if (level >= 10) {
    p.dmgMult *= 1.09;
    p.hurtDmg = 10;
  }
  return p;
}

/** XP needed to go from `level` to `level + 1`. */
export function xpForNextLevel(level: number): number {
  return 60 + 40 * (level - 1);
}

export const RANKS = [
  { name: 'Black Bulls Recruit', points: 0 },
  { name: 'Bull Squad Member', points: 40 },
  { name: 'Elite Bull', points: 120 },
  { name: 'Vice-Captain Candidate', points: 260 },
  { name: 'Captain-class Knight', points: 450 },
];

export interface MissionDef {
  id: string;
  title: string;
  desc: string;
  kind: 'errand' | 'exam';
  stat: StatKey;
  target: number;
  xp: number;
  rankPoints: number;
  /** Minimum rank index to see/accept */
  rankReq: number;
}

export const MISSIONS: MissionDef[] = [
  { id: 'e_nullify10', title: 'Spell Breaker', desc: 'Nullify 10 enemy spells with your sword or guard.', kind: 'errand', stat: 'nullified', target: 10, xp: 40, rankPoints: 12, rankReq: 0 },
  { id: 'e_parry5', title: 'Hold the Line', desc: 'Land 5 perfect Anti-Magic parries.', kind: 'errand', stat: 'perfectParries', target: 5, xp: 50, rankPoints: 14, rankReq: 0 },
  { id: 'e_wave8', title: 'Wave Practice', desc: 'Fire the Anti-Magic Wave 8 times.', kind: 'errand', stat: 'waves', target: 8, xp: 40, rankPoints: 12, rankReq: 0 },
  { id: 'e_dash6', title: 'Bull Thrust Drills', desc: 'Perform 6 Bull Thrust dash-strikes.', kind: 'errand', stat: 'dashes', target: 6, xp: 40, rankPoints: 12, rankReq: 0 },
  { id: 'e_win2', title: 'Prove Your Worth', desc: 'Win 2 fights.', kind: 'errand', stat: 'fightsWon', target: 2, xp: 80, rankPoints: 22, rankReq: 1 },
  { id: 'e_cleave3', title: 'Cleave Free', desc: 'Cleave free from chains 3 times.', kind: 'errand', stat: 'cleaveBreaks', target: 3, xp: 70, rankPoints: 20, rankReq: 1 },
  { id: 'e_nullify30', title: 'Anti-Magic Wall', desc: 'Nullify 30 enemy spells.', kind: 'errand', stat: 'nullified', target: 30, xp: 90, rankPoints: 24, rankReq: 1 },
  { id: 'x_flawless1', title: 'Magic Exam: Untouched', desc: 'Win a fight without being hit.', kind: 'exam', stat: 'flawless', target: 1, xp: 120, rankPoints: 40, rankReq: 2 },
  { id: 'x_parry20', title: 'Magic Exam: Perfect Guard', desc: 'Land 20 perfect parries.', kind: 'exam', stat: 'perfectParries', target: 20, xp: 130, rankPoints: 40, rankReq: 2 },
  { id: 'x_win5', title: 'Magic Exam: Veteran', desc: 'Win 5 fights.', kind: 'exam', stat: 'fightsWon', target: 5, xp: 150, rankPoints: 45, rankReq: 2 },
  { id: 'x_flawless3', title: 'Captain’s Trial: Flawless', desc: 'Win 3 fights without being hit.', kind: 'exam', stat: 'flawless', target: 3, xp: 220, rankPoints: 70, rankReq: 3 },
  { id: 'x_nullify80', title: 'Captain’s Trial: Spell Eater', desc: 'Nullify 80 enemy spells.', kind: 'exam', stat: 'nullified', target: 80, xp: 220, rankPoints: 70, rankReq: 3 },
];

export interface MissionProgress {
  /** value of the stat when the mission was accepted */
  start: number;
  claimed: boolean;
}

export interface ProgressState {
  xp: number;
  level: number;
  rankPoints: number;
  stats: Record<StatKey, number>;
  missions: Record<string, MissionProgress>;
}

export interface ProgressEvent {
  type: 'xp' | 'levelup' | 'mission' | 'rank';
  text: string;
}

const KEY = 'asta_vow_progress_v1';

const ZERO_STATS: Record<StatKey, number> = {
  nullified: 0,
  perfectParries: 0,
  waves: 0,
  dashes: 0,
  cleaveBreaks: 0,
  fightsWon: 0,
  flawless: 0,
};

function freshState(): ProgressState {
  return { xp: 0, level: 1, rankPoints: 0, stats: { ...ZERO_STATS }, missions: {} };
}

function load(): ProgressState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return freshState();
    const p = JSON.parse(raw) as Partial<ProgressState>;
    const base = freshState();
    const level = typeof p.level === 'number' ? Math.min(MAX_LEVEL, Math.max(1, Math.floor(p.level))) : 1;
    const missions: Record<string, MissionProgress> = {};
    if (p.missions && typeof p.missions === 'object') {
      for (const [id, m] of Object.entries(p.missions)) {
        if (m && typeof m.start === 'number') missions[id] = { start: m.start, claimed: Boolean(m.claimed) };
      }
    }
    return {
      xp: typeof p.xp === 'number' ? Math.max(0, p.xp) : 0,
      level,
      rankPoints: typeof p.rankPoints === 'number' ? Math.max(0, p.rankPoints) : 0,
      stats: { ...base.stats, ...(p.stats ?? {}) },
      missions,
    };
  } catch {
    return freshState();
  }
}

let state: ProgressState = typeof window === 'undefined' ? freshState() : load();
let hitsThisFight = 0;
const listeners = new Set<() => void>();
const eventListeners = new Set<(e: ProgressEvent) => void>();

function commit(next: ProgressState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
  listeners.forEach((l) => l());
}

function emit(e: ProgressEvent) {
  eventListeners.forEach((l) => l(e));
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function onProgressEvent(cb: (e: ProgressEvent) => void): () => void {
  eventListeners.add(cb);
  return () => eventListeners.delete(cb);
}

export function getSnapshot(): ProgressState {
  return state;
}

export function getPerks(): Perks {
  return getPerksForLevel(state.level);
}

export function getRankIndex(rankPoints = state.rankPoints): number {
  let idx = 0;
  RANKS.forEach((r, i) => {
    if (rankPoints >= r.points) idx = i;
  });
  return idx;
}

export function missionProgress(def: MissionDef, s: ProgressState = state): number {
  const m = s.missions[def.id];
  if (!m) return 0;
  return Math.min(def.target, Math.max(0, s.stats[def.stat] - m.start));
}

export function missionStatus(def: MissionDef, s: ProgressState = state): 'locked' | 'available' | 'active' | 'ready' | 'claimed' {
  const m = s.missions[def.id];
  if (m?.claimed) return 'claimed';
  if (m) return missionProgress(def, s) >= def.target ? 'ready' : 'active';
  return getRankIndex(s.rankPoints) >= def.rankReq ? 'available' : 'locked';
}

/** Missions that are done and waiting to be claimed. */
export function claimableCount(s: ProgressState = state): number {
  return MISSIONS.filter((d) => missionStatus(d, s) === 'ready').length;
}

function grantXp(amount: number) {
  let { xp, level } = state;
  const startLevel = level;
  xp += amount;
  while (level < MAX_LEVEL && xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
  }
  if (level >= MAX_LEVEL) xp = 0;
  commit({ ...state, xp, level });
  emit({ type: 'xp', text: `+${amount} Grimoire XP` });
  for (let l = startLevel + 1; l <= level; l++) {
    const art = GRIMOIRE_ARTS.find((a) => a.level === l);
    emit({ type: 'levelup', text: `Grimoire Lv.${l}${art ? ` · Unlocked: ${art.name}` : ''}` });
  }
}

export function record(stat: StatKey, n = 1) {
  commit({ ...state, stats: { ...state.stats, [stat]: state.stats[stat] + n } });
}

export function recordHit() {
  hitsThisFight += 1;
}

/** Call when an enemy is defeated. Awards XP, counts flawless wins. */
export function recordFightWon() {
  const flawless = hitsThisFight === 0;
  hitsThisFight = 0;
  record('fightsWon');
  if (flawless) record('flawless');
  grantXp(45 + (flawless ? 25 : 0));
}

export function acceptMission(id: string) {
  const def = MISSIONS.find((m) => m.id === id);
  if (!def || missionStatus(def) !== 'available') return;
  commit({ ...state, missions: { ...state.missions, [id]: { start: state.stats[def.stat], claimed: false } } });
}

export function claimMission(id: string) {
  const def = MISSIONS.find((m) => m.id === id);
  if (!def || missionStatus(def) !== 'ready') return;
  const prevRank = getRankIndex();
  const rankPoints = state.rankPoints + def.rankPoints;
  commit({
    ...state,
    rankPoints,
    missions: { ...state.missions, [id]: { ...state.missions[id], claimed: true } },
  });
  emit({ type: 'mission', text: `Mission complete: ${def.title}` });
  const newRank = getRankIndex(rankPoints);
  if (newRank > prevRank) emit({ type: 'rank', text: `Rank up: ${RANKS[newRank].name}` });
  grantXp(def.xp);
}

export function resetProgress() {
  hitsThisFight = 0;
  commit(freshState());
}
