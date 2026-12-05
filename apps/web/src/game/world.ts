import * as THREE from 'three';
import {
  BEACONS,
  EXTRACTION,
  SUPPLIES,
  boxToCollider,
  buildBoxSpecs,
  type Collider,
  type MaterialKey,
} from './constants';
import type { Quality } from './types';

export interface BeaconObject {
  label: string;
  position: THREE.Vector3;
  group: THREE.Group;
  lamp: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  light: THREE.PointLight;
  disabled: boolean;
}

export interface SupplyObject {
  position: THREE.Vector3;
  group: THREE.Group;
  taken: boolean;
}

export interface WorldBuild {
  colliders: Collider[];
  solids: THREE.Object3D[];
  beacons: BeaconObject[];
  supplies: SupplyObject[];
  setBeaconDisabled(index: number, disabled: boolean): void;
  setSupplyTaken(index: number): void;
  setExtractionActive(active: boolean): void;
  reset(): void;
  setQuality(quality: Quality): void;
  update(dt: number, time: number): void;
}

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function containerTexture(base: string, ridge: string): THREE.CanvasTexture {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? ridge : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, 0, 2, size);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, 0, size, 3);
  });
}

function concreteTexture(): THREE.CanvasTexture {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = '#9aa2a0';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const v = 110 + Math.floor(Math.random() * 70);
      ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    ctx.strokeStyle = 'rgba(30,40,42,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  });
}

function crateTexture(): THREE.CanvasTexture {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = '#7d6a4f';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(40,30,18,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, size - 14, size - 14);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(size - 10, size - 10);
    ctx.moveTo(size - 10, 10);
    ctx.lineTo(10, size - 10);
    ctx.stroke();
  });
}

export function buildWorld(root: THREE.Group, scene: THREE.Scene): WorldBuild {
  const colliders: Collider[] = [];
  const solids: THREE.Object3D[] = [];

  scene.background = new THREE.Color('#5d7080');
  scene.fog = new THREE.FogExp2('#5d7080', 0.011);

  // 天空穹顶
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        void main(){
          float h = normalize(vDir).y;
          vec3 low = vec3(0.42, 0.49, 0.53);
          vec3 mid = vec3(0.30, 0.39, 0.46);
          vec3 high = vec3(0.055, 0.10, 0.16);
          vec3 col = mix(low, mid, smoothstep(-0.12, 0.24, h));
          col = mix(col, high, smoothstep(0.18, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  root.add(sky);

  // 海面与地面
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({ color: '#1a3a46', roughness: 0.28, metalness: 0.35 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.55;
  root.add(water);

  const groundMap = concreteTexture();
  groundMap.repeat.set(28, 28);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 150),
    new THREE.MeshStandardMaterial({ map: groundMap, color: '#919b99', roughness: 0.86, metalness: 0.02 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#2d3d42', roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.55,
  });
  const puddles: [number, number, number][] = [
    [-12, 6, 3], [8, -18, 4], [24, 10, 3.5], [-26, -8, 2.5], [16, 26, 4],
  ];
  puddles.forEach(([x, z, r]) => {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 20), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(x, 0.012, z);
    root.add(puddle);
  });

  // 野生植物（装饰性，不参与碰撞）
  const plantRoot = new THREE.Group();
  plantRoot.name = 'plants';
  root.add(plantRoot);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a4638', roughness: 0.95, metalness: 0.02 });
  const deadBranchMat = new THREE.MeshStandardMaterial({ color: '#6a5a4a', roughness: 0.95, metalness: 0.02 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: '#516a43', roughness: 1, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#6b7f4a', roughness: 1, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#3f5a3a', roughness: 1, metalness: 0.0 }),
  ];
  const grassMats = [
    new THREE.MeshStandardMaterial({ color: '#6f8a4a', roughness: 1, metalness: 0.0, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#7a9254', roughness: 1, metalness: 0.0, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#556f3f', roughness: 1, metalness: 0.0, side: THREE.DoubleSide }),
  ];
  const bushMats = [
    new THREE.MeshStandardMaterial({ color: '#4f6a3f', roughness: 1, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#6a7a45', roughness: 1, metalness: 0.0 }),
  ];

  type PlantSwing = { obj: THREE.Object3D; baseRotZ: number; baseRotX: number; phase: number; amp: number; speed: number };
  const plantSwings: PlantSwing[] = [];

  const addGrassTuft = (x: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    const blades = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < blades; i++) {
      const h = (0.35 + Math.random() * 0.45) * scale;
      const w = (0.06 + Math.random() * 0.04) * scale;
      const geo = new THREE.ConeGeometry(w, h, 4);
      const m = grassMats[i % grassMats.length];
      const blade = new THREE.Mesh(geo, m);
      blade.position.set((Math.random() - 0.5) * 0.25 * scale, h / 2, (Math.random() - 0.5) * 0.25 * scale);
      blade.rotation.x = (Math.random() - 0.5) * 0.5;
      blade.rotation.z = (Math.random() - 0.5) * 0.7;
      blade.castShadow = false;
      blade.receiveShadow = true;
      g.add(blade);
    }
    plantRoot.add(g);
    plantSwings.push({ obj: g, baseRotZ: g.rotation.z, baseRotX: g.rotation.x, phase: Math.random() * Math.PI * 2, amp: 0.04, speed: 1.4 + Math.random() * 0.8 });
  };

  const addBush = (x: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    const mat = bushMats[Math.floor(Math.random() * bushMats.length)];
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 * scale, 0), mat);
    main.position.y = 0.42 * scale;
    main.scale.set(1, 0.78, 1);
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);
    for (let i = 0; i < 3; i++) {
      const s = (0.28 + Math.random() * 0.2) * scale;
      const part = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), leafMats[i % leafMats.length]);
      part.position.set((Math.random() - 0.5) * 0.6 * scale, 0.28 * scale + Math.random() * 0.2 * scale, (Math.random() - 0.5) * 0.6 * scale);
      part.castShadow = true;
      part.receiveShadow = true;
      g.add(part);
    }
    // 小枝条
    for (let i = 0; i < 4; i++) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * scale, 0.02 * scale, 0.5 * scale, 5), deadBranchMat);
      twig.position.set((Math.random() - 0.5) * 0.3 * scale, 0.35 * scale, (Math.random() - 0.5) * 0.3 * scale);
      twig.rotation.z = (Math.random() - 0.5) * 1.1;
      twig.rotation.x = (Math.random() - 0.5) * 1.1;
      g.add(twig);
    }
    plantRoot.add(g);
    plantSwings.push({ obj: g, baseRotZ: g.rotation.z, baseRotX: g.rotation.x, phase: Math.random() * Math.PI * 2, amp: 0.018, speed: 1.1 + Math.random() * 0.5 });
  };

  const addPineTree = (x: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    const trunkH = (1.4 + Math.random() * 0.6) * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, trunkH, 7), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);
    const levels = 3;
    for (let i = 0; i < levels; i++) {
      const r = (0.95 - i * 0.22) * scale;
      const h = (0.95 - i * 0.12) * scale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), leafMats[i % leafMats.length]);
      cone.position.y = trunkH * 0.55 + i * (0.55 * scale);
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
    plantRoot.add(g);
    plantSwings.push({ obj: g, baseRotZ: g.rotation.z, baseRotX: g.rotation.x, phase: Math.random() * Math.PI * 2, amp: 0.01, speed: 0.8 + Math.random() * 0.4 });
  };

  const addDeadTree = (x: number, z: number, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    const trunkH = (2.0 + Math.random() * 1.0) * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.18 * scale, trunkH, 6), deadBranchMat);
    trunk.position.y = trunkH / 2;
    trunk.rotation.z = (Math.random() - 0.5) * 0.12;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);
    for (let i = 0; i < 4; i++) {
      const len = (0.55 + Math.random() * 0.5) * scale;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale, 0.05 * scale, len, 5), deadBranchMat);
      branch.position.set((i % 2 === 0 ? 1 : -1) * 0.15 * scale, trunkH * (0.45 + i * 0.13), 0);
      branch.rotation.z = (i % 2 === 0 ? -1 : 1) * (0.7 + Math.random() * 0.5);
      branch.rotation.x = (Math.random() - 0.5) * 0.6;
      branch.castShadow = true;
      g.add(branch);
    }
    plantRoot.add(g);
    plantSwings.push({ obj: g, baseRotZ: g.rotation.z, baseRotX: g.rotation.x, phase: Math.random() * Math.PI * 2, amp: 0.008, speed: 0.9 + Math.random() * 0.4 });
  };

  // 布置植物（避开出生点/主通道/关键目标附近）
  const grassSpots: [number, number, number?][] = [
    [-38, -30], [-36, -18], [-38, 8], [-35, 28], [-30, 36], [-18, 38], [8, 38], [24, 38], [38, 36],
    [38, -10], [38, -24], [30, -38], [14, -38], [-6, -38], [-24, -36], [-10, -30], [6, -34],
    [-20, 30], [-8, 34], [10, 30], [30, 32], [36, 18], [-34, -6], [-38, 22], [18, 38],
    [-14, -8], [0, -6], [16, 4], [-32, 26], [6, 16], [-2, -24], [24, -34],
  ];
  grassSpots.forEach(([x, z, s]) => addGrassTuft(x, z, (s ?? 0.8 + Math.random() * 0.6) * 1.9));

  const bushSpots: [number, number, number?][] = [
    [-36, -34, 1.1], [-28, 34, 1.0], [36, -18, 1.2], [12, 36, 0.9], [-10, 36, 1.0],
    [36, 30, 1.1], [-36, 14, 0.9], [2, -36, 1.2], [34, -36, 1.0], [-18, -36, 1.0],
    [-4, 10, 0.8], [18, 18, 0.9], [-34, -26, 1.1],
  ];
  bushSpots.forEach(([x, z, s]) => addBush(x, z, (s ?? 1) * 1.7));

  const pineSpots: [number, number, number?][] = [
    [-38, -38, 1.2], [-34, 38, 1.0], [38, 38, 1.3], [38, -36, 1.1], [-20, -38, 1.0],
    [16, 36, 0.9], [-38, 0, 1.1], [0, 38, 1.0],
  ];
  pineSpots.forEach(([x, z, s]) => addPineTree(x, z, (s ?? 1) * 1.8));

  const deadTreeSpots: [number, number, number?][] = [
    [-36, 34, 1.0], [34, -8, 1.1], [-6, -36, 0.9], [36, 14, 1.0], [-26, -34, 1.2],
  ];
  deadTreeSpots.forEach(([x, z, s]) => addDeadTree(x, z, (s ?? 1) * 1.7));

  // 程序化材质
  const containerMaps: Record<string, THREE.CanvasTexture> = {
    containerOrange: containerTexture('#b86b32', 'rgba(60,30,10,0.35)'),
    containerBlue: containerTexture('#3b6b78', 'rgba(10,30,40,0.4)'),
    containerRust: containerTexture('#7c6250', 'rgba(40,25,15,0.4)'),
  };
  const crateMap = crateTexture();
  const materials: Record<MaterialKey, THREE.MeshStandardMaterial> = {
    containerOrange: new THREE.MeshStandardMaterial({ map: containerMaps.containerOrange, roughness: 0.68, metalness: 0.35 }),
    containerBlue: new THREE.MeshStandardMaterial({ map: containerMaps.containerBlue, roughness: 0.7, metalness: 0.35 }),
    containerRust: new THREE.MeshStandardMaterial({ map: containerMaps.containerRust, roughness: 0.82, metalness: 0.28 }),
    crate: new THREE.MeshStandardMaterial({ map: crateMap, roughness: 0.9, metalness: 0.02 }),
    concrete: new THREE.MeshStandardMaterial({ map: groundMap, color: '#a7afab', roughness: 0.94, metalness: 0.02 }),
    steel: new THREE.MeshStandardMaterial({ color: '#4b5c60', roughness: 0.55, metalness: 0.75 }),
    dark: new THREE.MeshStandardMaterial({ color: '#26363a', roughness: 0.72, metalness: 0.45 }),
  };

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  buildBoxSpecs().forEach((spec) => {
    const mesh = new THREE.Mesh(unitBox, materials[spec.material]);
    mesh.scale.set(spec.w, spec.h, spec.d);
    mesh.position.set(spec.x, spec.y, spec.z);
    mesh.castShadow = spec.y > 1;
    mesh.receiveShadow = true;
    mesh.userData.surface = spec.material;
    root.add(mesh);
    if (spec.collide) {
      colliders.push(boxToCollider(spec));
      solids.push(mesh);
    }
  });

  // 灯光
  const hemi = new THREE.HemisphereLight('#a8c8dd', '#2a353c', 1.05);
  root.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd6a5', 2.6);
  sun.position.set(-30, 46, -50);
  sun.target.position.set(0, 0, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.left = -55;
  sun.shadow.camera.right = 55;
  sun.shadow.camera.top = 55;
  sun.shadow.camera.bottom = -55;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  root.add(sun, sun.target);

  // 雨线（固定容量对象池）
  const rainCount = 320;
  const rainPositions = new Float32Array(rainCount * 6);
  const drops: { x: number; y: number; z: number; speed: number }[] = [];
  for (let i = 0; i < rainCount; i++) {
    const drop = {
      x: (Math.random() - 0.5) * 130,
      y: Math.random() * 34,
      z: (Math.random() - 0.5) * 130,
      speed: 22 + Math.random() * 16,
    };
    drops.push(drop);
    rainPositions.set([drop.x, drop.y, drop.z, drop.x + 0.12, drop.y - 0.7, drop.z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: '#9fc4d4', transparent: true, opacity: 0.32, depthWrite: false }),
  );
  rain.frustumCulled = false;
  root.add(rain);

  // 信标
  const beacons: BeaconObject[] = BEACONS.map(({ label, position }) => {
    const group = new THREE.Group();
    group.position.copy(position);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.7, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: '#384549', roughness: 0.7, metalness: 0.6 }),
    );
    base.position.y = 0.12;
    base.castShadow = true;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 2.1, 10),
      new THREE.MeshStandardMaterial({ color: '#273238', roughness: 0.6, metalness: 0.7 }),
    );
    pole.position.y = 1.2;
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#ffb066', emissive: '#ff7b26', emissiveIntensity: 2.5, roughness: 0.25,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), lampMat);
    lamp.position.y = 2.35;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.035, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#ff9440', transparent: true, opacity: 0.75 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.35;
    const light = new THREE.PointLight('#ff8a36', 9, 14, 2);
    light.position.y = 2.35;
    group.add(base, pole, lamp, ring, light);
    root.add(group);
    return { label, position: position.clone(), group, lamp, light, disabled: false };
  });

  // 补给箱
  const supplies: SupplyObject[] = SUPPLIES.map((position) => {
    const group = new THREE.Group();
    group.position.copy(position);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.7, 0.85),
      new THREE.MeshStandardMaterial({ color: '#2f6b4a', emissive: '#1e8a54', emissiveIntensity: 0.55, roughness: 0.6 }),
    );
    box.position.y = 0.35;
    box.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.12, 0.16),
      new THREE.MeshStandardMaterial({ color: '#b9f5c9', emissive: '#57e39b', emissiveIntensity: 1.1 }),
    );
    stripe.position.y = 0.72;
    group.add(box, stripe);
    root.add(group);
    return { position: position.clone(), group, taken: false };
  });

  // 撤离区
  const extractionGroup = new THREE.Group();
  extractionGroup.position.copy(EXTRACTION);
  const padMat = new THREE.MeshStandardMaterial({
    color: '#1c4a52', emissive: '#1f9aa0', emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.4,
  });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.08, 40), padMat);
  pad.position.y = 0.04;
  const ringMat = new THREE.MeshBasicMaterial({ color: '#40dccc', transparent: true, opacity: 0.45 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.08, 8, 48), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  const extractLight = new THREE.PointLight('#40dccc', 2, 14, 2);
  extractLight.position.y = 1.5;
  extractionGroup.add(pad, ring, extractLight);
  root.add(extractionGroup);

  let extractionActive = false;
  let currentQuality: Quality = 'medium';

  return {
    colliders,
    solids,
    beacons,
    supplies,
    setBeaconDisabled(index, disabled) {
      const beacon = beacons[index];
      if (!beacon) return;
      beacon.disabled = disabled;
      beacon.lamp.material.color.set(disabled ? '#7ce7d2' : '#ffb066');
      beacon.lamp.material.emissive.set(disabled ? '#40dccc' : '#ff7b26');
      beacon.lamp.material.emissiveIntensity = disabled ? 1.1 : 2.5;
      beacon.light.color.set(disabled ? '#40dccc' : '#ff8a36');
      beacon.light.intensity = disabled ? 2 : 9;
      const ring = beacon.group.children.find((child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.TorusGeometry);
      if (ring instanceof THREE.Mesh && ring.material instanceof THREE.MeshBasicMaterial) {
        ring.material.color.set(disabled ? '#40dccc' : '#ff9440');
      }
    },
    setSupplyTaken(index) {
      const supply = supplies[index];
      if (!supply || supply.taken) return;
      supply.taken = true;
      supply.group.visible = false;
    },
    setExtractionActive(active) {
      extractionActive = active;
      padMat.emissiveIntensity = active ? 1.5 : 0.35;
      ringMat.opacity = active ? 0.95 : 0.45;
      extractLight.intensity = active ? 11 : 2;
    },
    reset() {
      beacons.forEach((beacon, i) => {
        beacon.disabled = false;
        beacon.lamp.material.color.set('#ffb066');
        beacon.lamp.material.emissive.set('#ff7b26');
        beacon.lamp.material.emissiveIntensity = 2.5;
        beacon.light.color.set('#ff8a36');
        beacon.light.intensity = 9;
        const ring = beacon.group.children.find((child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.TorusGeometry);
        if (ring instanceof THREE.Mesh && ring.material instanceof THREE.MeshBasicMaterial) ring.material.color.set('#ff9440');
      });
      supplies.forEach((supply) => {
        supply.taken = false;
        supply.group.visible = true;
      });
      extractionActive = false;
      padMat.emissiveIntensity = 0.35;
      ringMat.opacity = 0.45;
      extractLight.intensity = 2;
    },
    setQuality(quality) {
      currentQuality = quality;
      sun.castShadow = quality !== 'low';
      rain.visible = quality !== 'low';
    },
    update(dt, time) {
      beacons.forEach((beacon, i) => {
        if (beacon.disabled) return;
        const pulse = 1 + Math.sin(time * 3 + i) * 0.09;
        beacon.lamp.scale.setScalar(pulse);
        beacon.light.intensity = 8 + Math.sin(time * 3 + i) * 1.5;
      });
      supplies.forEach((supply) => {
        if (supply.taken) return;
        supply.group.rotation.y += dt * 0.6;
      });
      if (extractionActive) {
        ring.rotation.z += dt * 0.4;
        ring.scale.setScalar(1 + Math.sin(time * 2) * 0.015);
      }
      // 野生植物轻微摇摆（风感）
      for (const p of plantSwings) {
        p.obj.rotation.z = p.baseRotZ + Math.sin(time * p.speed + p.phase) * p.amp;
        p.obj.rotation.x = p.baseRotX + Math.cos(time * p.speed * 0.8 + p.phase) * p.amp * 0.6;
      }
      if (currentQuality !== 'low') {
        const array = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < drops.length; i++) {
          const drop = drops[i];
          drop.y -= drop.speed * dt * (currentQuality === 'high' ? 1 : 0.55);
          if (drop.y < 0) drop.y += 34;
          const o = i * 6;
          array[o + 1] = drop.y;
          array[o + 4] = drop.y - 0.7;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
