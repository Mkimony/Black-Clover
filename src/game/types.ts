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

export type SceneName = 'hage' | 'wild' | 'capital' | 'colo';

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

export interface HudSnapshot {
  started: boolean;
  cine: boolean;
  locked: boolean;
  canSkip: boolean;
  chapter: 1 | 2;
  sceneLabel: string;
  phase: number;
  hasSword: boolean;
  astaHp: number;
  guardStamina: number;
  isBlocking: boolean;
  isBound: boolean;
  bindProgress: number;
  bindCanSwordBreak: boolean;
  comboCount: number;
  enemyName: string;
  enemyTitle: string;
  enemyHp: number;
  enemyVisible: boolean;
  dialogue: { who: string; text: string } | null;
  caption: string | null;
  hint: string | null;
  choice: {
    title: string;
    options: ChoiceOption[];
    timed: boolean;
    progress: number;
  } | null;
  ending: {
    title: string;
    summaryLines: string[];
    canContinueChapter2: boolean;
  } | null;
  muted: boolean;
  flashColor: string | null;
  speedLines: boolean;
  sepia: boolean;
  bw: boolean;
  parryBanner: string | null;
}

export interface GameController {
  startChapter1: () => void;
  startChapter2: () => void;
  restart: () => void;
  skipScene: () => void;
  advanceDialogue: () => void;
  selectChoice: (index: number) => void;
  toggleMute: () => void;
  pressKey: (key: string) => void;
  releaseKey: (key: string) => void;
  triggerAttack: () => void;
  setBlocking: (active: boolean) => void;
  triggerDodge: () => void;
  dispose: () => void;
}
