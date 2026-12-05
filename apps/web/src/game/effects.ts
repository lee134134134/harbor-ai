import * as THREE from 'three';

interface Particle {
  life: number;
  max: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size: number;
  shell: boolean;
}

export interface Effects {
  root: THREE.Group;
  /** 枪口闪光与光源由引擎挂到武器枪口节点，保证跟随枪械运动。 */
  flash: THREE.Sprite;
  flashLight: THREE.PointLight;
  tracer(from: THREE.Vector3, to: THREE.Vector3): void;
  impact(point: THREE.Vector3, normal: THREE.Vector3, surface: string): void;
  muzzle(visible: boolean): void;
  shell(position: THREE.Vector3, velocity: THREE.Vector3): void;
  burst(position: THREE.Vector3, big?: boolean): void;
  update(dt: number, camera: THREE.Camera): void;
  dispose(): void;
}

export function createEffects(): Effects {
  const root = new THREE.Group();
  root.name = 'effects';
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 0, 1);

  const sparkMat = new THREE.MeshBasicMaterial({ color: '#ffd08a' });
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), sparkMat, 200);
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparks.frustumCulled = false;
  sparks.count = 0;

  const shellMat = new THREE.MeshStandardMaterial({ color: '#bfa05e', metalness: 0.85, roughness: 0.32 });
  const shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.009, 0.037, 7), shellMat, 64);
  shells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shells.frustumCulled = false;
  shells.count = 0;

  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = decalCanvas.height = 64;
  const dctx = decalCanvas.getContext('2d');
  if (dctx) {
    const gradient = dctx.createRadialGradient(32, 32, 1, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(6,8,8,0.95)');
    gradient.addColorStop(0.3, 'rgba(20,26,26,0.7)');
    gradient.addColorStop(1, 'rgba(20,26,26,0)');
    dctx.fillStyle = gradient;
    dctx.fillRect(0, 0, 64, 64);
  }
  const decalMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(decalCanvas), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3,
  });
  const decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), decalMat, 80);
  decals.frustumCulled = false;
  decals.count = 0;
  let decalCursor = 0;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < 80; i++) decals.setMatrixAt(i, zero);

  const linePositions = new Float32Array(80 * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ color: '#ffcf88', transparent: true, opacity: 0.8, depthWrite: false }),
  );
  lines.frustumCulled = false;
  interface Trace { from: THREE.Vector3; to: THREE.Vector3; life: number }
  const traces: Trace[] = [];

  // 枪口火焰使用柔光贴片（Sprite）而非锥体网格，避免出现硬边三角形；
  // additive 混合 + 关闭色调映射可防止高亮区域被渲染成白色三角块。
  const flashCanvas = document.createElement('canvas');
  flashCanvas.width = flashCanvas.height = 64;
  const fctx = flashCanvas.getContext('2d');
  if (fctx) {
    const gradient = fctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,246,214,1)');
    gradient.addColorStop(0.28, 'rgba(255,196,104,0.9)');
    gradient.addColorStop(0.62, 'rgba(255,140,54,0.32)');
    gradient.addColorStop(1, 'rgba(255,120,40,0)');
    fctx.fillStyle = gradient;
    fctx.fillRect(0, 0, 64, 64);
  }
  const flashTexture = new THREE.CanvasTexture(flashCanvas);
  const flashMat = new THREE.SpriteMaterial({
    map: flashTexture,
    color: '#ffcf88',
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const flash = new THREE.Sprite(flashMat);
  flash.scale.set(0.22, 0.22, 1);
  flash.visible = false;
  const flashLight = new THREE.PointLight('#ffb66a', 0, 7, 2);
  let flashLife = 0;
  root.add(sparks, shells, decals, lines, flash, flashLight);

  const particles: Particle[] = Array.from({ length: 264 }, () => ({
    life: 0, max: 1, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 1, shell: false,
  }));
  let cursor = 0;

  function particle(shell: boolean, pos: THREE.Vector3, vel: THREE.Vector3, life: number, size: number): void {
    const p = particles[cursor++ % particles.length];
    p.shell = shell;
    p.life = life;
    p.max = life;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.size = size;
  }

  return {
    root,
    flash,
    flashLight,
    tracer(from, to) {
      if (traces.length < 80) traces.push({ from: from.clone(), to: to.clone(), life: 0.07 });
    },
    impact(point, normal, surface) {
      const metal = surface === 'containerOrange' || surface === 'containerBlue' || surface === 'containerRust' || surface === 'steel';
      const count = metal ? 12 : 6;
      for (let i = 0; i < count; i++) {
        const vel = new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          Math.random() * 3,
          (Math.random() - 0.5) * 4,
        ).addScaledVector(normal, 2);
        particle(false, point, vel, 0.16 + Math.random() * 0.3, metal ? 0.012 : 0.02);
      }
      dummy.position.copy(point).addScaledVector(normal, 0.012);
      dummy.quaternion.setFromUnitVectors(up, normal);
      dummy.rotateZ(Math.random() * 6);
      dummy.scale.setScalar(metal ? 0.11 : 0.18);
      dummy.updateMatrix();
      decals.setMatrixAt(decalCursor++ % 80, dummy.matrix);
      decals.count = Math.min(80, decalCursor);
      decals.instanceMatrix.needsUpdate = true;
    },
    muzzle(visible) {
      flash.visible = visible;
      if (visible) {
        flashLife = 0.06;
        flashMat.opacity = 1;
        const size = 0.24 + Math.random() * 0.06;
        flash.scale.set(size, size, 1);
        flashLight.intensity = 10;
      } else {
        flashLife = 0;
        flashMat.opacity = 0;
        flashLight.intensity = 0;
      }
    },
    shell(position, velocity) {
      particle(true, position, velocity, 0.9 + Math.random(), 1);
    },
    burst(position, big = false) {
      const count = big ? 22 : 12;
      for (let i = 0; i < count; i++) {
        particle(false, position, new THREE.Vector3(
          (Math.random() - 0.5) * (big ? 9 : 5),
          Math.random() * (big ? 7 : 4),
          (Math.random() - 0.5) * (big ? 9 : 5),
        ), 0.25 + Math.random() * 0.5, 0.015 + Math.random() * 0.025);
      }
    },
    update(dt, camera) {
      let ns = 0;
      let nc = 0;
      for (const p of particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vel.y -= dt * (p.shell ? 9.8 : 8);
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < 0.03) {
          p.pos.y = 0.03;
          p.vel.y = Math.abs(p.vel.y) * 0.3;
          p.vel.x *= 0.7;
          p.vel.z *= 0.7;
        }
        dummy.position.copy(p.pos);
        dummy.rotation.set(p.life * 9, p.life * 7, p.life * 11);
        const fade = Math.min(1, p.life / 0.14);
        if (p.shell) {
          dummy.scale.setScalar(fade);
          dummy.updateMatrix();
          shells.setMatrixAt(nc++, dummy.matrix);
        } else {
          dummy.scale.set(p.size * fade, p.size * 4 * fade, p.size * fade);
          dummy.updateMatrix();
          sparks.setMatrixAt(ns++, dummy.matrix);
        }
      }
      sparks.count = ns;
      shells.count = nc;
      if (ns) sparks.instanceMatrix.needsUpdate = true;
      if (nc) shells.instanceMatrix.needsUpdate = true;

      let j = 0;
      for (let i = traces.length - 1; i >= 0; i--) {
        const trace = traces[i];
        trace.life -= dt;
        if (trace.life <= 0) {
          traces.splice(i, 1);
          continue;
        }
        trace.from.toArray(linePositions, j * 6);
        trace.to.toArray(linePositions, j * 6 + 3);
        j++;
      }
      lineGeo.setDrawRange(0, j * 2);
      if (j) lineGeo.attributes.position.needsUpdate = true;

      if (flashLife > 0) {
        flashLife -= dt;
        flashMat.opacity = Math.max(0, flashLife / 0.06);
        flashLight.intensity = Math.max(0, flashLight.intensity * 0.55);
        if (flashLife <= 0) {
          flash.visible = false;
          flashLight.intensity = 0;
        }
      }
    },
    dispose() {
      flashMat.dispose();
      flashTexture.dispose();
      root.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          object.geometry.dispose();
          const mat = object.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
    },
  };
}
