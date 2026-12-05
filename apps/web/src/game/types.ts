import type * as THREE from 'three';
import type { GameResult } from '@mist-harbor/shared';
import type { Collider } from './constants';

export type Phase = 'title' | 'playing' | 'paused' | 'won' | 'lost';

export type Quality = 'low' | 'medium' | 'high';

export interface GameSettings {
  sensitivity: number;
  quality: Quality;
  sound: boolean;
}

export interface TouchInput {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  fire: boolean;
  ads: boolean;
  reload: boolean;
  jump: boolean;
  interact: boolean;
  light: boolean;
}

export type EndReason = 'extraction' | 'elimination' | 'death' | null;

export interface HudSnapshot {
  phase: Phase;
  endReason: EndReason;
  health: number;
  ammo: number;
  reserve: number;
  reloading: boolean;
  ads: boolean;
  flashlight: boolean;
  beaconsDisabled: number;
  beaconStates: { label: string; disabled: boolean }[];
  inExtraction: boolean;
  canExtract: boolean;
  interactProgress: number;
  elapsedMs: number;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  accuracy: number;
  hitMarker: number;
  damageFlash: number;
  message: string | null;
  enemyCount: number;
  fps: number;
  moving: boolean;
  sprinting: boolean;
  crosshairSpread: number;
}

export interface GameContext {
  root: THREE.Group;
  scene: THREE.Scene;
  colliders: Collider[];
  solids: THREE.Object3D[];
  settings: GameSettings;
}

export interface GameEngine {
  readonly root: THREE.Group;
  phase: Phase;
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  /** 敌人清空结算后返回战场，继续完成信标与撤离。 */
  continueFromResult(): void;
  toTitle(): void;
  continueFromResult(): void;
  setSettings(patch: Partial<GameSettings>): void;
  update(dt: number, camera: THREE.PerspectiveCamera): void;
  getSnapshot(): HudSnapshot;
  getResult(): GameResult;
  subscribe(listener: () => void): () => void;
  dispose(): void;
  handleKeyDown(code: string): void;
  handleKeyUp(code: string): void;
  handleMouseMove(dx: number, dy: number): void;
  handleMouseDown(button: number): void;
  handleMouseUp(button: number): void;
  setTouchInput(patch: Partial<TouchInput>): void;
}
