import * as THREE from 'three';

export type AstaActionState =
  | 'idle'
  | 'run'
  | 'slash'
  | 'block'
  | 'breakfree'
  | 'dodge'
  | 'hurt'
  | 'bound'
  | 'kneel'
  | 'reach'
  | 'rise';

export type EnemyState = 'idle' | 'hurt' | 'down' | 'cast';

export type SceneName = 'hage' | 'wild' | 'capital' | 'colo' | 'bulls' | 'saussy' | 'dungeon';

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  head: THREE.Group;
  hair: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  fL: THREE.Group;
  fR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  sL: THREE.Group;
  sR: THREE.Group;
  sw: THREE.Group;
  aura?: THREE.Mesh;
}

export interface ChoiceOption {
  label: string;
  tag?: string;
}

export type SwordId = 'slayer' | 'dweller';

export type RoamPlace = 'hage' | 'capital' | 'bulls' | 'bullsHall' | 'saussy' | 'dungeon';

export interface PersistedNpcRecord {
  id: number;
  archetype: string;
  trust: number;
  timesTalked: number;
  lastTone?: 'bold' | 'humble' | 'curious' | 'defiant';
}

export interface PersistedPerception {
  globalReputation: number;
  records: PersistedNpcRecord[];
}

export interface SavedGameSummary {
  chapter: 1 | 2 | 3 | 4;
  highestChapter: 1 | 2 | 3 | 4;
  completedChapters: number[];
  roamPlace: RoamPlace | null;
  demonDwellerUnlocked: boolean;
  equippedSword: SwordId;
  storyFlags?: Record<string, string>;
  perception?: PersistedPerception;
  updatedAt: number;
}

export interface SpellShout {
  caster: string;
  attribute: string;
  spellName: string;
  color: string;
  isPlayer: boolean;
  id: number;
}

export interface HudSnapshot {
  started: boolean;
  cine: boolean;
  locked: boolean;
  canSkip: boolean;
  chapter: 1 | 2 | 3 | 4;
  sceneLabel: string;
  phase: number;
  hasSword: boolean;
  equippedSword: SwordId;
  demonDwellerUnlocked: boolean;
  astaHp: number;
  guardStamina: number;
  sprintStamina: number;
  isSprinting: boolean;
  isBlocking: boolean;
  isBound: boolean;
  bindProgress: number;
  bindCanSwordBreak: boolean;
  comboCount: number;
  antiMagic: number;
  surgeActive: boolean;
  hitStreak: number;
  dashCooldown: number;
  waveCooldown: number;
  enemyName: string;
  enemyTitle: string;
  enemyHp: number;
  enemyVisible: boolean;
  dialogue: {
    who: string;
    text: string;
    role?: string;
    perceptionTier?: string;
    perceptionColor?: string;
    perceptionDelta?: string;
  } | null;
  caption: string | null;
  hint: string | null;
  choice: {
    title: string;
    subtitle?: string;
    options: ChoiceOption[];
    timed: boolean;
    progress: number;
  } | null;
  ending: {
    title: string;
    summaryLines: string[];
    canContinueChapter2: boolean;
    canContinueChapter3?: boolean;
    canContinueChapter4?: boolean;
  } | null;
  muted: boolean;
  volume: number;
  paused: boolean;
  camWide: boolean;
  reducedShake: boolean;
  objective: string | null;
  contextLost: boolean;
  flashColor: string | null;
  speedLines: boolean;
  sepia: boolean;
  bw: boolean;
  parryBanner: string | null;
  spellShout: SpellShout | null;
  minimapVisible: boolean;
  talkTarget: {
    name: string;
    role: string;
    perceptionTier: string;
    perceptionColor: string;
  } | null;
  capitalRep: {
    score: number;
    tier: string;
    color: string;
  } | null;
  savedGame: SavedGameSummary | null;
  saveNotice: string | null;
  titleLocationLabel: string;
  titleLocationIndex: number;
  titleLocationCount: number;
  titleLocationFade: boolean;
}

export type ExportableAssetId =
  | 'asta'
  | 'yuno'
  | 'lily'
  | 'orsi'
  | 'magna'
  | 'sekke'
  | 'noelle'
  | 'yami'
  | 'heath'
  | 'lotus'
  | 'mars'
  | 'revchi'
  | 'klaus'
  | 'mimosa'
  | 'luck'
  | 'vanessa'
  | 'finral'
  | 'saussy_village'
  | 'colosseum'
  | 'hage'
  | 'capital'
  | 'bulls_hall'
  | 'bulls_ext'
  | 'dungeon';

export interface GameController {
  startChapter1: () => void;
  startChapter2: () => void;
  startChapter3: () => void;
  startChapter4: () => void;
  startRoam: (place: RoamPlace) => void;
  continueSavedGame: () => void;
  saveGame: () => void;
  clearSave: () => void;
  switchSword: (sword?: SwordId) => void;
  restart: () => void;
  returnToTitle: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  skipScene: () => void;
  advanceDialogue: () => void;
  selectChoice: (index: number) => void;
  talkToNearby: () => void;
  toggleMute: () => void;
  setVolume: (percent: number) => void;
  toggleCameraMode: () => void;
  toggleReducedShake: () => void;
  setMinimapRect: (rect: { x: number; y: number; width: number; height: number } | null) => void;
  exportGlbAsset: (assetId: ExportableAssetId) => Promise<void>;
  pressKey: (key: string) => void;
  releaseKey: (key: string) => void;
  triggerAttack: () => void;
  setBlocking: (active: boolean) => void;
  setSprinting: (active: boolean) => void;
  triggerDodge: () => void;
  triggerWave: () => void;
  triggerDashStrike: () => void;
  selectTitleLocation: (index: number) => void;
  cycleTitleLocation: (dir: 1 | -1) => void;
  dispose: () => void;
}
