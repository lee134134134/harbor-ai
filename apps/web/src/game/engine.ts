import * as THREE from 'three';
import type { GameResult } from '@mist-harbor/shared';
import { BEACONS, EXTRACTION, PLAYER } from './constants';
import { buildWorld } from './world';
import { createEnemies, type Enemy } from './enemies';
import { createAK47, type AK47 } from './ak47';
import { createEffects } from './effects';
import { GameAudio } from './audio';
import type { EndReason, GameEngine, GameSettings, HudSnapshot, Phase, TouchInput } from './types';

export type { EndReason, GameEngine, GameSettings, HudSnapshot, Phase, TouchInput, Quality } from './types';

const clamp = THREE.MathUtils.clamp;

export function createGameEngine(
  scene: THREE.Scene,
  options: { settings?: Partial<GameSettings> } = {},
): GameEngine {
  const settings: GameSettings = {
    sensitivity: 1,
    quality: 'medium',
    sound: true,
    ...options.settings,
  };

  const root = new THREE.Group();
  root.name = 'harbor';
  scene.add(root);

  const world = buildWorld(root, scene);
  const effects = createEffects();
  root.add(effects.root);
  const enemies = createEnemies(root, world.colliders);
  const audio = new GameAudio();
  audio.enabled = settings.sound;
  world.setQuality(settings.quality);

  let weapon: AK47 | null = null;
  let camera: THREE.PerspectiveCamera | null = null;

  const keys = new Set<string>();
  const touch: TouchInput = {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    fire: false, ads: false, reload: false, jump: false, interact: false, light: false,
  };

  const state = {
    phase: 'title' as Phase,
    endReason: null as EndReason,
    clearFinishDone: false,
    pos: PLAYER.spawn.clone(),
    velocity: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    eyeOffset: PLAYER.eyeHeight as number,
    grounded: true,
    health: PLAYER.maxHealth as number,
    ammo: PLAYER.magSize as number,
    reserve: PLAYER.startingReserve as number,
    reloading: 0,
    fireCooldown: 0,
    recoil: 0,
    spread: 0,
    jumpBuffer: 0,
    elapsedMs: 0,
    lastCombat: 0,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    beaconsDisabled: 0,
    interactProgress: 0,
    interactTarget: '' as string,
    hitMarker: 0,
    damageFlash: 0,
    flashlight: false,
    ads: false,
    moving: false,
    sprint: false,
    message: null as string | null,
    messageUntil: 0,
    fps: 60,
    time: 0,
  };

  let snapshot: HudSnapshot = buildSnapshot();
  const listeners = new Set<() => void>();

  function buildSnapshot(): HudSnapshot {
    const base = state.ads ? 0.18 : 0.38;
    const move = state.moving ? (state.sprint ? 0.55 : 0.28) : 0;
    const fire = Math.min(0.55, state.recoil * 0.55 + state.spread * 6);
    const crosshairSpread = Math.min(1, base + move + fire);
    return {
      phase: state.phase,
      endReason: state.endReason,
      health: Math.round(state.health),
      ammo: state.ammo,
      reserve: state.reserve,
      reloading: state.reloading > 0,
      ads: state.ads,
      flashlight: state.flashlight,
      beaconsDisabled: state.beaconsDisabled,
      beaconStates: BEACONS.map((beacon, i) => ({
        label: beacon.label,
        disabled: world.beacons[i]?.disabled ?? false,
      })),
      inExtraction: isInExtraction(),
      canExtract: state.beaconsDisabled === BEACONS.length && isInExtraction(),
      interactProgress: state.interactProgress,
      elapsedMs: state.elapsedMs,
      kills: state.kills,
      shotsFired: state.shotsFired,
      shotsHit: state.shotsHit,
      accuracy: state.shotsFired > 0 ? state.shotsHit / state.shotsFired : 0,
      hitMarker: state.hitMarker,
      damageFlash: state.damageFlash,
      message: state.message,
      enemyCount: enemies.aliveCount(),
      fps: Math.round(state.fps),
      moving: state.moving,
      sprinting: state.sprint,
      crosshairSpread,
    };
  }

  function publish(): void {
    snapshot = buildSnapshot();
    listeners.forEach((listener) => listener());
  }

  function toast(message: string, duration = 2.4): void {
    state.message = message;
    state.messageUntil = state.time + duration;
    publish();
  }

  function isInExtraction(): boolean {
    const dx = state.pos.x - EXTRACTION.x;
    const dz = state.pos.z - EXTRACTION.z;
    return Math.hypot(dx, dz) < PLAYER.extractionRadius;
  }

  function resetState(): void {
    state.endReason = null;
    state.clearFinishDone = false;
    state.pos.copy(PLAYER.spawn);
    state.velocity.set(0, 0, 0);
    state.yaw = 0;
    state.pitch = 0;
    state.eyeOffset = PLAYER.eyeHeight;
    state.grounded = true;
    state.health = PLAYER.maxHealth;
    state.ammo = PLAYER.magSize;
    state.reserve = PLAYER.startingReserve;
    state.reloading = 0;
    state.fireCooldown = 0;
    state.recoil = 0;
    state.spread = 0;
    state.jumpBuffer = 0;
    state.elapsedMs = 0;
    state.lastCombat = 0;
    state.kills = 0;
    state.shotsFired = 0;
    state.shotsHit = 0;
    state.beaconsDisabled = 0;
    state.interactProgress = 0;
    state.interactTarget = '';
    state.hitMarker = 0;
    state.damageFlash = 0;
    state.flashlight = false;
    state.ads = false;
    state.moving = false;
    state.sprint = false;
    state.message = null;
    pendingLookX = 0;
    pendingLookY = 0;
    keys.clear();
    world.reset();
    enemies.reset();
    weapon?.setFlashlight(false);
    effects.muzzle(false);
  }

  function begin(): void {
    resetState();
    state.phase = 'playing';
    audio.resume();
    toast('任务开始 · 关闭 A / B / C 三座信标', 3);
    publish();
  }

  function finish(won: boolean, reason: EndReason): void {
    if (state.phase !== 'playing') return;
    state.phase = won ? 'won' : 'lost';
    state.endReason = reason;
    state.interactProgress = 0;
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
    if (won) audio.win();
    else audio.lose();
    publish();
  }

  function reload(): void {
    if (state.reloading > 0 || state.ammo >= PLAYER.magSize || state.reserve <= 0) return;
    state.reloading = 1.9;
    audio.reload();
    publish();
  }

  const raycaster = new THREE.Raycaster();
  const sightRay = new THREE.Raycaster();
  const muzzleWorld = new THREE.Vector3();
  const tempDirection = new THREE.Vector3();

  function shoot(): void {
    if (!camera || !weapon || state.phase !== 'playing') return;
    camera.updateMatrixWorld();
    weapon.group.updateMatrixWorld(true);
    weapon.muzzle.getWorldPosition(muzzleWorld);

    const direction = tempDirection.set(0, 0, -1).applyQuaternion(camera.quaternion).clone();
    const spread = 0.003 + state.spread;
    direction.x += (Math.random() - 0.5) * spread;
    direction.y += (Math.random() - 0.5) * spread;
    direction.z += (Math.random() - 0.5) * spread;
    direction.normalize();

    raycaster.set(camera.position, direction);
    raycaster.far = 140;
    const targets: THREE.Object3D[] = [
      ...world.solids,
      ...enemies.enemies.filter((enemy) => enemy.alive).flatMap((enemy) => enemy.hitMeshes),
    ];
    const hit = raycaster.intersectObjects(targets, false).find((entry) => entry.distance > 0.4);

    let end = camera.position.clone().addScaledVector(direction, 110);
    if (hit) {
      end = hit.point.clone();
      const enemy = hit.object.userData.enemy as Enemy | undefined;
      if (enemy && enemy.alive) {
        const weak = hit.object.userData.weak === true;
        const falloff = Math.max(0.6, 1 - hit.distance / 100);
        const killed = enemy.damage((weak ? 62 : 26) * falloff);
        state.shotsHit++;
        state.hitMarker = 1;
        audio.hit();
        effects.impact(hit.point, new THREE.Vector3(0, 1, 0), 'flesh');
        if (killed) {
          state.kills++;
          effects.burst(hit.point, true);
          audio.kill();
          toast('目标已摧毁');
        }
      } else {
        const normal = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
          : new THREE.Vector3(0, 1, 0);
        effects.impact(hit.point, normal, String(hit.object.userData.surface ?? 'concrete'));
      }
    }

    effects.tracer(muzzleWorld, end);
    effects.muzzle(true);
    const shellVelocity = new THREE.Vector3(0.6 + Math.random(), 1.4 + Math.random(), 0.3).applyQuaternion(camera.quaternion);
    effects.shell(muzzleWorld.clone().addScaledVector(shellVelocity, 0.02), shellVelocity);
    audio.shot();

    state.ammo--;
    state.shotsFired++;
    state.fireCooldown = 0.092;
    state.recoil = Math.min(1, state.recoil + 0.34);
    state.spread = Math.min(0.035, state.spread + 0.006);
    state.lastCombat = state.elapsedMs / 1000;
  }

  function damagePlayer(amount: number): void {
    if (state.phase !== 'playing') return;
    state.health = Math.max(0, state.health - amount);
    state.damageFlash = Math.min(1, state.damageFlash + 0.55);
    state.lastCombat = state.elapsedMs / 1000;
    audio.damage();
    if (state.health <= 0) finish(false, 'death');
  }

  function canSee(from: THREE.Vector3): boolean {
    const target = state.pos.clone().add(new THREE.Vector3(0, state.eyeOffset * 0.85, 0));
    const direction = target.clone().sub(from);
    const distance = direction.length();
    if (distance > 32) return false;
    sightRay.set(from, direction.normalize());
    sightRay.far = Math.max(0.5, distance - 0.7);
    return sightRay.intersectObjects(world.solids, false).length === 0;
  }

  function resolveCollisions(pos: THREE.Vector3, height: number, radius: number): void {
    for (let iteration = 0; iteration < 4; iteration++) {
      for (const collider of world.colliders) {
        if (pos.y + height <= collider.minY + 0.02 || pos.y >= collider.maxY - 0.02) continue;
        const cx = clamp(pos.x, collider.minX, collider.maxX);
        const cz = clamp(pos.z, collider.minZ, collider.maxZ);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq >= radius * radius) continue;

        if (collider.maxY > pos.y && collider.maxY - pos.y <= 0.45) {
          pos.y = collider.maxY;
          state.velocity.y = Math.max(0, state.velocity.y);
          state.grounded = true;
          continue;
        }

        if (distanceSq > 1e-8) {
          const distance = Math.sqrt(distanceSq);
          const push = radius - distance + 0.001;
          pos.x += (dx / distance) * push;
          pos.z += (dz / distance) * push;
        } else {
          const left = pos.x - collider.minX;
          const right = collider.maxX - pos.x;
          const near = pos.z - collider.minZ;
          const far = collider.maxZ - pos.z;
          const minimum = Math.min(left, right, near, far);
          if (minimum === left) pos.x = collider.minX - radius;
          else if (minimum === right) pos.x = collider.maxX + radius;
          else if (minimum === near) pos.z = collider.minZ - radius;
          else pos.z = collider.maxZ + radius;
        }
      }
    }
  }

  function updateMovement(dt: number): void {
    const forwardInput = clamp(
      (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + touch.moveY,
      -1, 1,
    );
    const sideInput = clamp(
      (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touch.moveX,
      -1, 1,
    );
    const crouching = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight');
    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.sprint = sprinting && forwardInput > 0 && !crouching && !state.ads;
    state.ads = keys.has('KeyQ') || touch.ads || mouseRight;

    const inputLength = Math.hypot(forwardInput, sideInput);
    state.moving = inputLength > 0.05;
    const speed = crouching ? PLAYER.crouchSpeed : state.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const sin = Math.sin(state.yaw);
    const cos = Math.cos(state.yaw);
    const desiredX = (-sin * forwardInput + cos * sideInput) * speed;
    const desiredZ = (-cos * forwardInput - sin * sideInput) * speed;
    const blend = 1 - Math.exp(-dt * 13);
    state.velocity.x += (desiredX - state.velocity.x) * blend;
    state.velocity.z += (desiredZ - state.velocity.z) * blend;

    state.eyeOffset += ((crouching ? PLAYER.crouchHeight : PLAYER.eyeHeight) - state.eyeOffset) * Math.min(1, dt * 10);

    if (state.jumpBuffer > 0 && state.grounded) {
      state.velocity.y = PLAYER.jumpSpeed;
      state.grounded = false;
      state.jumpBuffer = 0;
    }
    state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);
    state.velocity.y -= PLAYER.gravity * dt;

    state.pos.addScaledVector(state.velocity, dt);
    if (state.pos.y <= 0) {
      state.pos.y = 0;
      state.velocity.y = 0;
      state.grounded = true;
    }
    resolveCollisions(state.pos, crouching ? 1.25 : 1.8, PLAYER.radius);

    let standing = state.pos.y <= 0.001;
    const radius = PLAYER.radius;
    for (const collider of world.colliders) {
      if (
        Math.abs(collider.maxY - state.pos.y) < 0.07 &&
        state.pos.x > collider.minX - radius && state.pos.x < collider.maxX + radius &&
        state.pos.z > collider.minZ - radius && state.pos.z < collider.maxZ + radius
      ) {
        standing = true;
        break;
      }
    }
    if (standing && state.velocity.y <= 0) {
      state.grounded = true;
      state.velocity.y = 0;
    } else {
      state.grounded = false;
    }
  }

  function updateInteraction(dt: number): void {
    const holding = keys.has('KeyE') || touch.interact;
    let targetKey = '';
    let duration = 1.5;

    for (let i = 0; i < world.beacons.length; i++) {
      const beacon = world.beacons[i];
      if (beacon.disabled) continue;
      const distance = state.pos.distanceTo(beacon.position);
      if (distance < PLAYER.interactRadius) targetKey = `beacon-${i}`;
    }
    if (!targetKey && state.beaconsDisabled === BEACONS.length && isInExtraction()) {
      targetKey = 'extract';
      duration = 2.2;
    }

    for (let i = 0; i < world.supplies.length; i++) {
      const supply = world.supplies[i];
      if (supply.taken) continue;
      if (state.pos.distanceTo(supply.position) < 1.9) {
        world.setSupplyTaken(i);
        state.health = Math.min(PLAYER.maxHealth, state.health + 38);
        state.reserve = Math.min(240, state.reserve + 60);
        audio.pickup();
        toast('补给：生命 +38 · 弹药 +60');
      }
    }

    if (!targetKey) {
      state.interactProgress = 0;
      state.interactTarget = '';
      return;
    }
    if (state.interactTarget !== targetKey) {
      state.interactTarget = targetKey;
      state.interactProgress = 0;
    }
    if (holding) {
      if (state.beaconsDisabled < BEACONS.length && targetKey.startsWith('beacon-')) {
        toast('正在关闭信标…', 0.6);
      } else if (targetKey === 'extract') {
        toast('正在呼叫撤离艇…', 0.6);
      }
      state.interactProgress += dt / duration;
      if (state.interactProgress >= 1) {
        state.interactProgress = 0;
        state.interactTarget = '';
        if (targetKey.startsWith('beacon-')) {
          const index = Number(targetKey.split('-')[1]);
          world.setBeaconDisabled(index, true);
          state.beaconsDisabled++;
          audio.beacon();
          if (state.beaconsDisabled === BEACONS.length) {
            world.setExtractionActive(true);
            toast('全部信标已关闭 · 前往东侧蓝色撤离区', 4);
          } else {
            toast(`信标 ${BEACONS[index].label} 已关闭 · ${state.beaconsDisabled}/3`);
          }
        } else {
          finish(true, 'extraction');
        }
      }
    } else {
      state.interactProgress = Math.max(0, state.interactProgress - dt * 1.6);
    }
  }

  let mouseRight = false;
  let fireHeld = false;
  let publishAccumulator = 0;
  // 鼠标增量按帧汇总后在 update 中统一应用，避免高频事件造成视角抖动。
  let pendingLookX = 0;
  let pendingLookY = 0;

  function update(dt: number, activeCamera: THREE.PerspectiveCamera): void {
    dt = Math.min(dt, 0.05);
    camera = activeCamera;
    state.time += dt;
    if (dt > 0) state.fps = state.fps * 0.9 + (1 / dt) * 0.1;

    if (!weapon && camera) {
      // 必须把相机挂到实际渲染的场景（root 的父节点），否则挂在相机上的枪械不会显示。
      if (!camera.parent) (root.parent ?? scene).add(camera);
      weapon = createAK47(camera);
      // 把闪光直接挂在枪口节点上，后坐力、摆动、瞄准时都会跟随枪口。
      effects.flash.position.set(0, 0, 0);
      effects.flashLight.position.set(0, 0, 0);
      weapon.muzzle.add(effects.flash, effects.flashLight);
    }
    if (!weapon) return;

    world.update(dt, state.time);
    effects.update(dt, camera);

    if (state.phase === 'playing') {
      state.elapsedMs += dt * 1000;
      state.fireCooldown = Math.max(0, state.fireCooldown - dt);
      state.recoil = Math.max(0, state.recoil - dt * 3.2);
      state.spread = Math.max(0, state.spread - dt * 0.05);
      state.hitMarker = Math.max(0, state.hitMarker - dt * 4.5);
      state.damageFlash = Math.max(0, state.damageFlash - dt * 1.4);
      if (state.message && state.time > state.messageUntil) state.message = null;

      if (state.reloading > 0) {
        state.reloading = Math.max(0, state.reloading - dt);
        if (state.reloading === 0) {
          const needed = PLAYER.magSize - state.ammo;
          const loaded = Math.min(needed, state.reserve);
          state.ammo += loaded;
          state.reserve -= loaded;
          audio.reloadDone();
        }
      }

      if (touch.reload && !keys.has('KeyR')) reload();
      const firing = fireHeld || touch.fire || keys.has('Enter');
      if (firing && state.fireCooldown <= 0) {
        if (state.ammo > 0) shoot();
        else if (state.reloading <= 0) reload();
        else {
          audio.dryFire();
          state.fireCooldown = 0.3;
        }
      }
      if (keys.has('KeyR')) keys.delete('KeyR');
      if (touch.reload) touch.reload = false;

      const lookX = pendingLookX + touch.lookX * dt * 2.4;
      const lookY = pendingLookY + touch.lookY * dt * 2.4;
      pendingLookX = 0;
      pendingLookY = 0;
      state.yaw -= lookX * 0.0022 * settings.sensitivity;
      state.pitch = clamp(state.pitch - lookY * 0.0022 * settings.sensitivity, -1.42, 1.42);

      updateMovement(dt);
      updateInteraction(dt);

      enemies.update(
        dt, state.time, state.pos, canSee, damagePlayer,
        (from, to) => effects.tracer(from, to),
        () => audio.alert(),
      );

      // 清空全部猛兽即视为行动完成，弹出结算；clearFinishDone 防止继续游戏后重复触发。
      if (!state.clearFinishDone && enemies.aliveCount() === 0) {
        state.clearFinishDone = true;
        finish(true, 'elimination');
      }

      if (state.elapsedMs / 1000 - state.lastCombat > 7 && state.health < PLAYER.maxHealth) {
        state.health = Math.min(PLAYER.maxHealth, state.health + 7 * dt);
      }
    }

    camera.position.set(state.pos.x, state.pos.y + state.eyeOffset, state.pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');

    weapon.update(dt, {
      moving: state.moving,
      sprint: state.sprint,
      ads: state.ads,
      reloading: state.reloading > 0,
      reloadProgress: state.reloading > 0 ? 1 - state.reloading / 1.9 : 0,
      recoil: state.recoil,
      time: state.time,
    });
    weapon.setFlashlight(state.flashlight && state.phase === 'playing');

    publishAccumulator += dt;
    if (publishAccumulator >= 0.1) {
      publishAccumulator = 0;
      publish();
    }
  }

  const engine: GameEngine = {
    root,
    get phase() {
      return state.phase;
    },
    start: begin,
    pause() {
      if (state.phase !== 'playing') return;
      state.phase = 'paused';
      keys.clear();
      fireHeld = false;
      mouseRight = false;
      publish();
    },
    resume() {
      if (state.phase !== 'paused') return;
      state.phase = 'playing';
      audio.resume();
      publish();
    },
    restart: begin,
    continueFromResult() {
      if (state.phase !== 'won' || state.endReason !== 'elimination') return;
      state.phase = 'playing';
      state.endReason = null;
      state.lastCombat = state.elapsedMs / 1000;
      audio.resume();
      toast('继续行动 · 关闭信标并前往撤离区', 3.4);
      publish();
    },
    toTitle() {
      resetState();
      state.phase = 'title';
      publish();
    },
    setSettings(patch) {
      Object.assign(settings, patch);
      audio.enabled = settings.sound;
      world.setQuality(settings.quality);
      publish();
    },
    update,
    getSnapshot: () => snapshot,
    getResult(): GameResult {
      return {
        timeMs: Math.round(state.elapsedMs),
        beaconsDisabled: state.beaconsDisabled,
        kills: state.kills,
        shotsFired: state.shotsFired,
        shotsHit: state.shotsHit,
        accuracy: state.shotsFired > 0 ? state.shotsHit / state.shotsFired : 0,
        completed: state.phase === 'won',
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      listeners.clear();
      weapon?.dispose();
      effects.dispose();
      enemies.dispose();
      audio.dispose();
      scene.remove(root);
      if (camera?.parent) camera.parent.remove(camera);
    },
    handleKeyDown(code) {
      if (code === 'Escape' || code === 'KeyP') {
        if (state.phase === 'playing') engine.pause();
        else if (state.phase === 'paused') engine.resume();
        return;
      }
      if (state.phase !== 'playing') return;
      keys.add(code);
      if (code === 'KeyR') reload();
      if (code === 'KeyF') {
        state.flashlight = !state.flashlight;
        audio.reload();
        toast(state.flashlight ? '枪灯开启 · F 关闭' : '枪灯关闭', 1.4);
      }
      if (code === 'Space' && state.grounded) state.jumpBuffer = 0.14;
    },
    handleKeyUp(code) {
      keys.delete(code);
    },
    handleMouseMove(dx, dy) {
      if (state.phase !== 'playing') return;
      pendingLookX += dx;
      pendingLookY += dy;
    },
    handleMouseDown(button) {
      if (state.phase !== 'playing') return;
      if (button === 0) fireHeld = true;
      if (button === 2) mouseRight = true;
    },
    handleMouseUp(button) {
      if (button === 0) fireHeld = false;
      if (button === 2) mouseRight = false;
    },
    setTouchInput(patch) {
      if (patch.jump === true && state.phase === 'playing' && state.grounded) state.jumpBuffer = 0.14;
      Object.assign(touch, patch);
      if (patch.light === true && !state.flashlight) {
        state.flashlight = true;
        toast('枪灯开启', 1.2);
      } else if (patch.light === false && state.flashlight) {
        state.flashlight = false;
      }
    },
  };

  return engine;
}
