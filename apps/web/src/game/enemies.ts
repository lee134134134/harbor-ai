import * as THREE from 'three';
import { ENEMY_SPAWNS, type Collider, type EnemyKind } from './constants';

type EnemyState = 'idle' | 'chase' | 'attack' | 'dead';

export interface Enemy {
  kind: EnemyKind;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  weak: THREE.Object3D | null;
  health: number;
  maxHealth: number;
  alive: boolean;
  state: EnemyState;
  spawn: THREE.Vector3;
  lastKnown: THREE.Vector3;
  alertTimer: number;
  sightTimer: number;
  seen: boolean;
  cooldown: number;
  phase: number;
  rotors: THREE.Object3D[]; // 兼容旧字段（猛兽不使用）
  legs: { hip: THREE.Group; knee: THREE.Group; phase: number }[];
  speed: number;
  vy: number;
  grounded: boolean;
  leaping: boolean;
  damage(amount: number): boolean;
}

export interface EnemyManager {
  enemies: Enemy[];
  aliveCount(): number;
  reset(): void;
  update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    canSee: (from: THREE.Vector3) => boolean,
    damagePlayer: (amount: number, from: THREE.Vector3) => void,
    onEnemyShot: (from: THREE.Vector3, to: THREE.Vector3) => void,
    onAlert: () => void,
  ): void;
  dispose(): void;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
  const object = new THREE.Mesh(geo, mat);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function makeMat(color: string, roughness = 0.8, metalness = 0.05): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createEagleModel(enemy: Enemy): void {
  const body = enemy.group;
  const dark = makeMat('#4a3f35', 0.9, 0.05);
  const brown = makeMat('#7a5a3a', 0.85, 0.05);
  const light = makeMat('#c9b08a', 0.9, 0.03);
  const beakMat = makeMat('#d8a23a', 0.45, 0.2);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#ffe08a', emissive: '#ffb020', emissiveIntensity: 2.8, roughness: 0.2,
  });

  // 身体
  mesh(new THREE.SphereGeometry(0.28, 10, 8), brown, body).scale.set(0.9, 0.8, 1.45);
  mesh(new THREE.SphereGeometry(0.2, 10, 8), light, body).position.set(0, -0.08, 0.05);
  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.1, 0.48);
  body.add(head);
  mesh(new THREE.SphereGeometry(0.16, 10, 8), light, head);
  // 喙
  const beak = mesh(new THREE.ConeGeometry(0.06, 0.22, 5), beakMat, head);
  beak.position.set(0, -0.02, 0.2);
  beak.rotation.x = Math.PI / 2;
  // 眼睛
  for (const x of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat, head);
    eye.position.set(x * 0.07, 0.04, 0.12);
    eye.userData.weak = true;
    if (!enemy.weak) enemy.weak = eye;
    enemy.hitMeshes.push(eye);
  }
  // 翅膀
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.18, 0.02, 0);
    body.add(wing);
    const wingMat = side === -1 ? brown : dark;
    const panel = mesh(new THREE.BoxGeometry(1.2, 0.05, 0.45), wingMat, wing);
    panel.position.set(side * 0.55, 0, -0.05);
    const tip = mesh(new THREE.BoxGeometry(0.45, 0.04, 0.32), dark, wing);
    tip.position.set(side * 1.25, -0.02, -0.12);
    // 羽毛尖
    for (let i = 0; i < 4; i++) {
      const feather = mesh(new THREE.BoxGeometry(0.08, 0.015, 0.28), dark, wing);
      feather.position.set(side * (0.95 + i * 0.14), -0.02, -0.28 - i * 0.02);
      feather.rotation.y = side * (0.15 + i * 0.08);
    }
    // 存 wing 用于扇动（复用 rotors 数组）
    enemy.rotors.push(wing);
  }
  // 尾羽
  for (const x of [-0.08, 0, 0.08]) {
    const tail = mesh(new THREE.BoxGeometry(0.1, 0.02, 0.45), dark, body);
    tail.position.set(x, -0.02, -0.52);
    tail.rotation.x = 0.15;
  }
  // 爪子
  for (const x of [-1, 1]) {
    const claw = mesh(new THREE.ConeGeometry(0.025, 0.14, 4), beakMat, body);
    claw.position.set(x * 0.08, -0.22, 0.12);
    claw.rotation.x = Math.PI;
  }
}

function createBeastModel(enemy: Enemy): void {
  const body = enemy.group;
  const isWolf = enemy.kind === 'wolf';
  const isBear = enemy.kind === 'bear';
  const isTiger = enemy.kind === 'tiger';

  const scale = isBear ? 1.35 : isTiger ? 1.1 : 0.95;
  const fur = makeMat(isBear ? '#5a3f2a' : isTiger ? '#c47a2c' : '#6b6f74', 0.95, 0.02);
  const furDark = makeMat(isBear ? '#3d2a1c' : isTiger ? '#8a4f1a' : '#45494f', 0.96, 0.02);
  const belly = makeMat(isBear ? '#8a6a52' : isTiger ? '#e6c89a' : '#9a9da2', 0.9, 0.02);
  const claw = makeMat('#d8d2c8', 0.35, 0.15);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isBear ? '#ffcc66' : isTiger ? '#ffe06a' : '#aee6ff',
    emissive: isBear ? '#ff8a1a' : isTiger ? '#ff9a10' : '#7fd0ff',
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });

  const torso = new THREE.Group();
  torso.position.y = (isBear ? 0.95 : 0.74) * scale;
  body.add(torso);

  // 躯干
  const torsoMesh = mesh(new THREE.BoxGeometry(0.72 * scale, 0.42 * scale, 1.28 * scale), fur, torso);
  torsoMesh.position.y = 0;
  mesh(new THREE.BoxGeometry(0.58 * scale, 0.2 * scale, 1.0 * scale), belly, torso).position.set(0, -0.12 * scale, 0);

  // 肩背隆起（熊/虎）
  if (isBear || isTiger) {
    mesh(new THREE.SphereGeometry((isBear ? 0.3 : 0.22) * scale, 8, 6), furDark, torso).position.set(0, 0.16 * scale, 0.18 * scale);
  }
  // 虎纹/狼背线
  if (isTiger) {
    for (let i = 0; i < 5; i++) {
      mesh(new THREE.BoxGeometry(0.5 * scale, 0.04 * scale, 0.06 * scale), furDark, torso).position.set(0, 0.22 * scale, -0.35 * scale + i * 0.18 * scale);
    }
  }

  // 臀部
  mesh(new THREE.SphereGeometry(0.28 * scale, 8, 6), fur, torso).position.set(0, -0.02 * scale, -0.56 * scale);

  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.12 * scale, 0.82 * scale);
  torso.add(head);
  mesh(new THREE.BoxGeometry(0.4 * scale, 0.34 * scale, 0.42 * scale), fur, head);
  mesh(new THREE.BoxGeometry(0.24 * scale, 0.16 * scale, 0.34 * scale), belly, head).position.set(0, -0.08 * scale, 0.18 * scale);
  // 鼻口
  mesh(new THREE.BoxGeometry(0.16 * scale, 0.1 * scale, 0.2 * scale), furDark, head).position.set(0, -0.1 * scale, 0.32 * scale);
  mesh(new THREE.BoxGeometry(0.08 * scale, 0.05 * scale, 0.04 * scale), makeMat('#1a1a1a', 0.6, 0.1), head).position.set(0, -0.06 * scale, 0.43 * scale);
  // 耳朵
  for (const x of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry((isBear ? 0.07 : 0.055) * scale, (isBear ? 0.14 : 0.18) * scale, 4), furDark, head);
    ear.position.set(x * 0.14 * scale, 0.24 * scale, -0.02 * scale);
    ear.rotation.z = x * 0.18;
    ear.rotation.x = -0.15;
  }
  // 眼睛（弱点）
  for (const x of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.045 * scale, 10, 8), eyeMat, head);
    eye.position.set(x * 0.1 * scale, 0.05 * scale, 0.22 * scale);
    eye.scale.z = 0.45;
    eye.userData.weak = true;
    if (!enemy.weak) enemy.weak = eye;
    enemy.hitMeshes.push(eye);
  }
  // 牙
  for (const x of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.02 * scale, 0.08 * scale, 4), claw, head).position.set(x * 0.05 * scale, -0.16 * scale, 0.28 * scale);
  }

  // 尾巴
  const tail = new THREE.Group();
  tail.position.set(0, 0.08 * scale, -0.72 * scale);
  torso.add(tail);
  const tailLen = isBear ? 0.18 : 0.55;
  mesh(new THREE.CylinderGeometry(0.04 * scale, 0.06 * scale, tailLen * scale, 6), furDark, tail).position.set(0, isBear ? -0.02 * scale : 0.1 * scale, -tailLen * scale * 0.35);
  if (!isBear) {
    tail.rotation.x = 0.55;
  }

  // 四肢
  const legY = (isBear ? 0.72 : 0.62) * scale;
  const hipW = (isBear ? 0.3 : 0.24) * scale;
  const hipZ = 0.42 * scale;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(x * hipW, legY, z * hipZ);
      body.add(hip);
      mesh(new THREE.SphereGeometry(0.1 * scale, 8, 6), furDark, hip);
      mesh(new THREE.BoxGeometry(0.13 * scale, 0.34 * scale, 0.15 * scale), fur, hip).position.y = -0.17 * scale;
      const knee = new THREE.Group();
      knee.position.y = -0.34 * scale;
      hip.add(knee);
      mesh(new THREE.SphereGeometry(0.075 * scale, 8, 6), furDark, knee);
      mesh(new THREE.BoxGeometry(0.1 * scale, 0.3 * scale, 0.11 * scale), furDark, knee).position.y = -0.16 * scale;
      // 爪掌
      const paw = mesh(new THREE.BoxGeometry(0.16 * scale, 0.06 * scale, 0.22 * scale), isBear ? furDark : claw, knee);
      paw.position.set(0, -0.34 * scale, 0.04 * scale);
      for (const cx of [-0.045, 0, 0.045]) {
        const c = mesh(new THREE.ConeGeometry(0.018 * scale, 0.08 * scale, 4), claw, knee);
        c.position.set(cx * scale, -0.35 * scale, 0.16 * scale);
        c.rotation.x = Math.PI / 2;
      }
      enemy.legs.push({ hip, knee, phase: (x === z ? 0 : Math.PI) + (z > 0 ? 0.2 : -0.2) });
    }
  }
}

function blocked(x: number, y: number, z: number, colliders: Collider[], radius: number, height: number): boolean {
  for (const c of colliders) {
    if (y + height <= c.minY || y >= c.maxY) continue;
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return true;
  }
  return false;
}

function groundTop(x: number, z: number, radius: number, colliders: Collider[], maxStep = 0.55): number {
  let top = 0;
  for (const c of colliders) {
    if (c.maxY > maxStep) continue;
    if (x + radius <= c.minX || x - radius >= c.maxX || z + radius <= c.minZ || z - radius >= c.maxZ) continue;
    if (c.maxY > top) top = c.maxY;
  }
  return top;
}

function clearanceY(x: number, z: number, colliders: Collider[], radius: number): number {
  let top = 0;
  for (const c of colliders) {
    if (x + radius <= c.minX || x - radius >= c.maxX || z + radius <= c.minZ || z - radius >= c.maxZ) continue;
    if (c.maxY > top) top = c.maxY;
  }
  return top;
}

function pushOutOfSolids(enemy: Enemy, colliders: Collider[], radius: number, height: number): void {
  const pos = enemy.group.position;
  for (let i = 0; i < 6; i++) {
    let moved = false;
    for (const c of colliders) {
      if (pos.y + height <= c.minY || pos.y >= c.maxY) continue;
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = radius - d + 0.01;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        const left = pos.x - c.minX;
        const right = c.maxX - pos.x;
        const near = pos.z - c.minZ;
        const far = c.maxZ - pos.z;
        const min = Math.min(left, right, near, far);
        if (min === left) pos.x = c.minX - radius - 0.01;
        else if (min === right) pos.x = c.maxX + radius + 0.01;
        else if (min === near) pos.z = c.minZ - radius - 0.01;
        else pos.z = c.maxZ + radius + 0.01;
      }
      moved = true;
    }
    if (!moved) break;
  }
}

function statsFor(kind: EnemyKind): { hp: number; speed: number; radius: number; height: number } {
  switch (kind) {
    case 'bear': return { hp: 170, speed: 4.1, radius: 0.72, height: 1.45 };
    case 'tiger': return { hp: 100, speed: 5.4, radius: 0.58, height: 1.1 };
    case 'eagle': return { hp: 68, speed: 5.8, radius: 0.55, height: 0.7 };
    case 'wolf': default: return { hp: 72, speed: 5.8, radius: 0.48, height: 0.95 };
  }
}

export function createEnemies(root: THREE.Group, colliders: Collider[]): EnemyManager {
  const enemies: Enemy[] = ENEMY_SPAWNS.map((spawn, index) => {
    const kind = spawn.kind;
    const s = statsFor(kind);
    const enemy: Enemy = {
      kind,
      group: new THREE.Group(),
      hitMeshes: [],
      weak: null,
      health: s.hp,
      maxHealth: s.hp,
      alive: true,
      state: 'idle',
      spawn: spawn.position.clone(),
      lastKnown: spawn.position.clone(),
      alertTimer: 0,
      sightTimer: Math.random() * 0.14,
      seen: false,
      cooldown: Math.random() * 0.6,
      phase: index * 1.7,
      rotors: [],
      legs: [],
      speed: s.speed,
      vy: 0,
      grounded: true,
      leaping: false,
      damage(amount: number) {
        if (!this.alive) return false;
        this.health -= amount;
        if (this.health <= 0) {
          this.alive = false;
          this.state = 'dead';
          this.group.visible = false;
          return true;
        }
        if (this.health < this.maxHealth * 0.5 && this.weak instanceof THREE.Mesh) {
          const mat = this.weak.material as THREE.MeshStandardMaterial;
          mat.color.set('#ff5a3c');
          mat.emissive.set('#ff2200');
        }
        return false;
      },
    };
    enemy.group.position.copy(spawn.position);
    if (kind === 'eagle') createEagleModel(enemy);
    else createBeastModel(enemy);

    enemy.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.userData.enemy = enemy;
        object.userData.weak = object.userData.weak === true;
        if (!enemy.hitMeshes.includes(object)) enemy.hitMeshes.push(object);
      }
    });
    root.add(enemy.group);

    if (kind === 'eagle') {
      const top = clearanceY(enemy.group.position.x, enemy.group.position.z, colliders, s.radius);
      enemy.group.position.y = Math.max(enemy.group.position.y, top + 3.2);
      enemy.grounded = false;
    } else {
      enemy.group.position.y = groundTop(enemy.group.position.x, enemy.group.position.z, s.radius, colliders);
      pushOutOfSolids(enemy, colliders, s.radius, s.height);
    }

    return enemy;
  });

  return {
    enemies,
    aliveCount: () => enemies.filter((enemy) => enemy.alive).length,
    reset() {
      enemies.forEach((enemy) => {
        const s = statsFor(enemy.kind);
        enemy.group.position.copy(enemy.spawn);
        enemy.group.rotation.set(0, 0, 0);
        enemy.group.visible = true;
        enemy.health = enemy.maxHealth;
        enemy.alive = true;
        enemy.state = 'idle';
        enemy.alertTimer = 0;
        enemy.sightTimer = Math.random() * 0.14;
        enemy.seen = false;
        enemy.cooldown = Math.random() * 0.6;
        enemy.vy = 0;
        enemy.leaping = false;
        if (enemy.kind === 'eagle') {
          const top = clearanceY(enemy.group.position.x, enemy.group.position.z, colliders, s.radius);
          enemy.group.position.y = Math.max(enemy.group.position.y, top + 3.2);
          enemy.grounded = false;
        } else {
          enemy.group.position.y = groundTop(enemy.group.position.x, enemy.group.position.z, s.radius, colliders);
          enemy.grounded = true;
          pushOutOfSolids(enemy, colliders, s.radius, s.height);
        }
        if (enemy.weak instanceof THREE.Mesh) {
          const mat = enemy.weak.material as THREE.MeshStandardMaterial;
          mat.color.set(enemy.kind === 'bear' ? '#ffcc66' : enemy.kind === 'tiger' ? '#ffe06a' : '#aee6ff');
          mat.emissive.set(enemy.kind === 'bear' ? '#ff8a1a' : enemy.kind === 'tiger' ? '#ff9a10' : '#7fd0ff');
          mat.emissiveIntensity = 2.8;
        }
      });
    },
    update(dt, time, playerPos, canSee, damagePlayer, onEnemyShot, onAlert) {
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const pos = enemy.group.position;
        const s = statsFor(enemy.kind);
        const { radius, height } = s;

        const eye = pos.clone().add(new THREE.Vector3(0, height * 0.75, 0));
        const distance = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
        enemy.sightTimer -= dt;
        if (enemy.sightTimer <= 0) {
          enemy.sightTimer = 0.14;
          enemy.seen = distance < 28 && canSee(eye);
        }
        const seen = enemy.seen;
        const desiredRange = enemy.kind === 'bear' ? 2.0 : 1.8;

        if (seen) {
          if (enemy.state === 'idle') onAlert();
          enemy.state = distance > desiredRange ? 'chase' : 'attack';
          enemy.lastKnown.copy(playerPos);
          enemy.alertTimer = 5;
        } else {
          enemy.alertTimer = Math.max(0, enemy.alertTimer - dt);
          enemy.state = enemy.alertTimer > 0 ? 'chase' : 'idle';
        }

        let target = enemy.lastKnown;
        if (enemy.state === 'idle') {
          target = enemy.spawn.clone().add(new THREE.Vector3(
            Math.sin(time * 0.35 + enemy.phase) * 4.5,
            0,
            Math.cos(time * 0.3 + enemy.phase) * 4.5,
          ));
        }

        const chaseBoost = enemy.kind === 'wolf' ? 1.1 : enemy.kind === 'tiger' ? 1.05 : 1.0;
        const moveSpeed = enemy.state === 'idle' ? enemy.speed * 0.25 : enemy.speed * chaseBoost;
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        const length = Math.hypot(dx, dz);

        if (length > 0.05) {
          const targetYaw = Math.atan2(dx, dz);
          let delta = targetYaw - enemy.group.rotation.y;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          enemy.group.rotation.y += delta * Math.min(1, dt * (enemy.kind === 'wolf' ? 7 : 5.5));
        }

        const shouldMove = length > (enemy.state === 'attack' ? desiredRange * 0.7 : 0.6);
        if (shouldMove) {
          const dirX = dx / length;
          const dirZ = dz / length;
          const step = moveSpeed * dt * (enemy.leaping ? 0.35 : 1);
          const tryMove = (mx: number, mz: number) => {
            const nx = pos.x + mx;
            const nz = pos.z + mz;
            if (!blocked(nx, pos.y, nz, colliders, radius, height)) {
              pos.x = nx;
              pos.z = nz;
              return true;
            }
            return false;
          };
          if (!tryMove(dirX * step, dirZ * step)) {
            if (!tryMove(-dirZ * step, dirX * step) && !tryMove(dirZ * step, -dirX * step)) {
              pushOutOfSolids(enemy, colliders, radius, height);
            }
          }
        }

        if (enemy.kind === 'eagle') {
          // 飞行：保持净空高度，盘旋/追击
          const top = clearanceY(pos.x, pos.z, colliders, radius);
          const hoverBase = Math.max(4.2, top + 2.6);
          const hover = hoverBase + Math.sin(time * 1.8 + enemy.phase) * 0.35;
          // 俯冲时降低高度
          const dive = (enemy.leaping && !enemy.grounded) ? Math.max(0.8, playerPos.y + 1.2) : hover;
          const targetY = enemy.leaping ? dive : hover;
          pos.y += (targetY - pos.y) * Math.min(1, dt * (enemy.leaping ? 4.5 : 2.8));

          // 翅膀扇动
          enemy.rotors.forEach((wing, i) => {
            const side = i === 0 ? -1 : 1;
            wing.rotation.z = side * (0.15 + Math.sin(time * 7.5 + enemy.phase) * 0.45);
            wing.rotation.y = side * Math.sin(time * 7.5 + enemy.phase) * 0.08;
          });

          // 俯冲攻击
          if (enemy.leaping) {
            enemy.alertTimer = Math.max(enemy.alertTimer, 0.5); // 俯冲期间保持追踪
            if (length > 0.1) {
              const dirX = dx / length;
              const dirZ = dz / length;
              const airStep = 9.5 * dt;
              const nx = pos.x + dirX * airStep;
              const nz = pos.z + dirZ * airStep;
              if (!blocked(nx, pos.y, nz, colliders, radius, height)) {
                pos.x = nx; pos.z = nz;
              }
            }
            if (distance < 2.4 && pos.y < playerPos.y + 2.2) {
              damagePlayer(16, eye.clone());
              enemy.cooldown = 1.6;
              enemy.leaping = false;
              enemy.vy = 0;
              enemy.grounded = false;
            }
            // 俯冲超时拉起
            if (enemy.cooldown <= -1.0) {
              enemy.leaping = false;
              enemy.cooldown = 0.8;
            }
          } else {
            enemy.grounded = false;
            if (seen && enemy.cooldown <= 0 && distance > 3 && distance < 16 && length > 0.1) {
              enemy.leaping = true;
              enemy.cooldown = 1.2; // 俯冲窗口计时（会递减到负数触发超时）
              onAlert();
            }
          }

          enemy.cooldown -= dt;
          // 鹰近身啄击
          if (!enemy.leaping && seen && distance < 2.4 && enemy.cooldown <= 0) {
            enemy.cooldown = 1.1;
            damagePlayer(10, eye.clone());
            onEnemyShot(eye.clone(), playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)));
          }
          // 防止卡住
          pushOutOfSolids(enemy, colliders, radius, height);
          continue;
        }

        // 重力
        enemy.vy -= 18 * dt;
        pos.y += enemy.vy * dt;
        const floor = groundTop(pos.x, pos.z, radius * 0.7, colliders);
        if (pos.y <= floor) {
          pos.y = floor;
          if (enemy.vy < -2) enemy.leaping = false;
          enemy.vy = 0;
          enemy.grounded = true;
        } else {
          enemy.grounded = false;
        }

        const moving = (enemy.state !== 'idle' && length > 0.6) || enemy.leaping;
        const gaitSpeed = enemy.kind === 'wolf' ? 11 : enemy.kind === 'tiger' ? 9.5 : 6.5;
        const gaitAmp = enemy.kind === 'bear' ? 0.28 : 0.48;
        enemy.legs.forEach((leg) => {
          const gait = moving
            ? Math.sin(time * gaitSpeed + leg.phase) * gaitAmp
            : Math.sin(time * 1.2 + leg.phase) * 0.04;
          leg.hip.rotation.x = gait;
          leg.knee.rotation.x = moving ? -0.2 + Math.abs(gait) * 0.7 : Math.abs(gait) * 0.4;
        });

        // 跳扑（狼/虎）
        if (enemy.kind !== 'bear') {
          if (enemy.leaping && enemy.grounded) enemy.leaping = false;
          const pounceMin = 2.2;
          const pounceMax = enemy.kind === 'tiger' ? 12 : 9;
          if (
            seen && enemy.grounded && !enemy.leaping && enemy.cooldown <= 0 &&
            distance > pounceMin && distance < pounceMax && length > 0.1
          ) {
            enemy.leaping = true;
            enemy.grounded = false;
            enemy.vy = enemy.kind === 'tiger' ? 7.4 : 6.4;
            enemy.lastKnown.copy(playerPos);
            enemy.cooldown = enemy.kind === 'tiger' ? 1.5 : 1.9;
            onAlert();
          }
          if (enemy.leaping && !enemy.grounded) {
            if (length > 0.1) {
              const dirX = dx / length;
              const dirZ = dz / length;
              const airStep = (enemy.kind === 'tiger' ? 8.2 : 7.0) * dt;
              const nx = pos.x + dirX * airStep;
              const nz = pos.z + dirZ * airStep;
              if (!blocked(nx, pos.y, nz, colliders, radius, height)) {
                pos.x = nx;
                pos.z = nz;
              }
            }
            if (distance < 2.2) {
              damagePlayer(enemy.kind === 'tiger' ? 20 : 14, eye.clone());
              enemy.cooldown = Math.max(enemy.cooldown, 0.8);
              enemy.leaping = false;
            }
          }
        }

        enemy.cooldown -= dt;
        if (enemy.state === 'attack' && seen && enemy.cooldown <= 0) {
          if (distance < (enemy.kind === 'bear' ? 2.8 : 2.3)) {
            const dmg = enemy.kind === 'bear' ? 24 : enemy.kind === 'tiger' ? 18 : 12;
            enemy.cooldown = enemy.kind === 'bear' ? 1.25 : enemy.kind === 'tiger' ? 0.95 : 0.85;
            damagePlayer(dmg, eye.clone());
            onEnemyShot(eye.clone(), playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)));
          } else {
            enemy.cooldown = 0.4;
          }
        }

        pushOutOfSolids(enemy, colliders, radius, height);
      }
    },
    dispose() {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    },
  };
}
