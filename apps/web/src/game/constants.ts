import * as THREE from 'three';

export type MaterialKey =
  | 'containerOrange'
  | 'containerBlue'
  | 'containerRust'
  | 'crate'
  | 'concrete'
  | 'steel'
  | 'dark';

export interface BoxSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  material: MaterialKey;
  collide?: boolean;
}

export interface Collider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const PLAYER = {
  eyeHeight: 1.7,
  crouchHeight: 1.05,
  radius: 0.36,
  spawn: new THREE.Vector3(0, 0, 20),
  walkSpeed: 5.6,
  sprintSpeed: 9.2,
  crouchSpeed: 2.7,
  jumpSpeed: 6.1,
  gravity: 19,
  maxHealth: 100,
  magSize: 30,
  startingReserve: 150,
  interactRadius: 2.8,
  extractionRadius: 5,
} as const;

export const BEACONS = [
  { label: 'A', position: new THREE.Vector3(-22, 0, -14) },
  { label: 'B', position: new THREE.Vector3(14, 0, -28) },
  { label: 'C', position: new THREE.Vector3(32, 0, 4) },
] as const;

export const EXTRACTION = new THREE.Vector3(38, 0, 30);

export const SUPPLIES = [
  new THREE.Vector3(-10, 0, 2),
  new THREE.Vector3(22, 0, -14),
  new THREE.Vector3(6, 0, 27),
];

export type EnemyKind = 'wolf' | 'bear' | 'tiger' | 'eagle';

export interface EnemySpawn {
  kind: EnemyKind;
  position: THREE.Vector3;
}

export const ENEMY_SPAWNS: EnemySpawn[] = [
  { kind: 'wolf', position: new THREE.Vector3(-8, 0, -6) },
  { kind: 'wolf', position: new THREE.Vector3(18, 0, -28) },
  { kind: 'tiger', position: new THREE.Vector3(26, 0, 8) },
  { kind: 'wolf', position: new THREE.Vector3(-17, 0, -24) },
  { kind: 'tiger', position: new THREE.Vector3(33, 0, -4) },
  { kind: 'bear', position: new THREE.Vector3(4, 0, -12) },
  { kind: 'bear', position: new THREE.Vector3(2, 0, -30) },
  { kind: 'wolf', position: new THREE.Vector3(-25, 0, 5) },
  { kind: 'bear', position: new THREE.Vector3(30, 0, 18) },
  { kind: 'tiger', position: new THREE.Vector3(-6, 0, -18) },
  { kind: 'tiger', position: new THREE.Vector3(20, 0, 2) },
  { kind: 'wolf', position: new THREE.Vector3(-30, 0, -10) },
  { kind: 'eagle', position: new THREE.Vector3(-12, 6, -10) },
  { kind: 'eagle', position: new THREE.Vector3(24, 6.5, -18) },
  { kind: 'eagle', position: new THREE.Vector3(10, 6, 16) },
];

/** 程序化港区：集装箱堆垛、检修棚、吊机与围墙。 */
export function buildBoxSpecs(): BoxSpec[] {
  const boxes: BoxSpec[] = [];
  const add = (
    x: number, y: number, z: number, w: number, h: number, d: number,
    material: MaterialKey, collide = true,
  ) => boxes.push({ x, y, z, w, h, d, material, collide });

  // 码头围墙
  add(0, 1, -42, 84, 2, 1.2, 'concrete');
  add(-43, 1, 0, 1.2, 2, 84, 'concrete');
  add(43, 1, 0, 1.2, 2, 84, 'concrete');
  add(0, 1, 44, 84, 2, 1.2, 'concrete');

  // 集装箱堆垛（长边沿 x）
  const stack = (x: number, z: number, count: number, material: MaterialKey, rotate = false) => {
    for (let i = 0; i < count; i++) {
      const level = Math.floor(i / 2);
      const offset = (i % 2) * 2.5 - 1.25;
      if (rotate) add(x + level * 1.2, 1.3 + level * 2.6, z + offset, 2.4, 2.6, 6.1, material);
      else add(x + offset, 1.3 + level * 2.6, z + level * 1.2, 6.1, 2.6, 2.4, material);
    }
  };
  stack(-18, -10, 6, 'containerOrange');
  stack(-30, -16, 4, 'containerBlue', true);
  stack(10, -20, 6, 'containerRust');
  stack(26, -6, 4, 'containerBlue', true);
  stack(-28, 12, 4, 'containerRust');
  stack(14, 12, 6, 'containerOrange');
  stack(28, 22, 4, 'containerBlue');

  // 散落木箱
  const crates: [number, number, number][] = [
    [-6, -2, 1.1], [-4, -3, 0.9], [7, 6, 1.2], [9, 6, 0.8],
    [20, 2, 1], [-14, 20, 1.1], [-12, 22, 0.8], [34, -26, 1.2],
    [-34, -2, 1], [2, -28, 1.1], [40, 8, 0.9], [-2, 14, 1],
  ];
  crates.forEach(([x, z, s]) => add(x, s / 2, z, s, s, s, 'crate'));

  // 检修棚（棚顶 + 四根支柱）
  add(-19.5, 2.2, 20.5, 0.45, 4.4, 0.45, 'steel');
  add(-13.5, 2.2, 20.5, 0.45, 4.4, 0.45, 'steel');
  add(-19.5, 2.2, 26.5, 0.45, 4.4, 0.45, 'steel');
  add(-13.5, 2.2, 26.5, 0.45, 4.4, 0.45, 'steel');
  add(-16.5, 4.45, 23.5, 7.4, 0.3, 7.4, 'dark');

  // 吊机桁架
  add(27, 6, -32, 0.7, 12, 0.7, 'steel');
  add(37, 6, -32, 0.7, 12, 0.7, 'steel');
  add(32, 12.2, -32, 12, 0.7, 0.7, 'steel');
  add(32, 13.1, -32, 9, 0.35, 0.35, 'dark', false);
  add(24, 9.6, -32, 5, 0.25, 0.25, 'steel', false);

  // 低矮掩体
  add(-4, 0.6, 8, 3.2, 1.2, 1.2, 'concrete');
  add(18, 0.6, -8, 3.2, 1.2, 1.2, 'concrete');
  add(34, 0.6, 12, 1.2, 1.2, 3.2, 'concrete');

  return boxes;
}

export function boxToCollider(box: BoxSpec): Collider {
  return {
    minX: box.x - box.w / 2,
    maxX: box.x + box.w / 2,
    minY: box.y - box.h / 2,
    maxY: box.y + box.h / 2,
    minZ: box.z - box.d / 2,
    maxZ: box.z + box.d / 2,
  };
}
