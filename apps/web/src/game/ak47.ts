import * as THREE from 'three';

export interface WeaponPose {
  moving: boolean;
  sprint: boolean;
  ads: boolean;
  reloading: boolean;
  reloadProgress: number;
  recoil: number;
  time: number;
}

export interface AK47 {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  setFlashlight(on: boolean): void;
  update(dt: number, pose: WeaponPose): void;
  dispose(): void;
}

function woodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6b4728';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 128;
      ctx.strokeStyle = `rgba(${30 + Math.random() * 40},${18 + Math.random() * 22},8,${0.08 + Math.random() * 0.18})`;
      ctx.lineWidth = 0.5 + Math.random() * 1.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(42, y + (Math.random() - 0.5) * 12, 86, y + (Math.random() - 0.5) * 12, 128, y + (Math.random() - 0.5) * 8);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const woodMap = typeof document === 'undefined' ? null : woodTexture();
const wood = new THREE.MeshStandardMaterial({
  color: '#a8784a', map: woodMap, roughness: 0.74, metalness: 0.02,
});
const woodDark = new THREE.MeshStandardMaterial({ color: '#4b321e', roughness: 0.78, metalness: 0.02 });
const blued = new THREE.MeshStandardMaterial({ color: '#30383a', roughness: 0.42, metalness: 0.88 });
const bluedEdge = new THREE.MeshStandardMaterial({ color: '#667174', roughness: 0.3, metalness: 0.92 });
const bakelite = new THREE.MeshStandardMaterial({ color: '#3d2b22', roughness: 0.72, metalness: 0.04 });
const black = new THREE.MeshStandardMaterial({ color: '#1d2426', roughness: 0.78, metalness: 0.1 });
const glove = new THREE.MeshStandardMaterial({ color: '#343c3b', roughness: 0.92 });
const sleeve = new THREE.MeshStandardMaterial({ color: '#46515a', roughness: 0.96 });

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const object = new THREE.Mesh(geo, mat);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

/** AK-47 视角模型：木质护木与枪托、弯弹匣、导气管、准星与枪口制退器。 */
export function createAK47(camera: THREE.PerspectiveCamera): AK47 {
  const group = new THREE.Group();
  group.name = 'viewmodel-ak47';
  camera.add(group);

  // 机匣与防尘盖
  part(group, new THREE.BoxGeometry(0.078, 0.105, 0.32), blued, 0, 0, -0.16);
  part(group, new THREE.BoxGeometry(0.082, 0.018, 0.26), bluedEdge, 0, 0.06, -0.16);
  part(group, new THREE.BoxGeometry(0.084, 0.012, 0.1), woodDark, 0, -0.055, -0.04);

  // 木质护木 + 散热纹
  const handguard = part(group, new THREE.BoxGeometry(0.072, 0.076, 0.23), wood, 0, 0.005, -0.44);
  for (let i = 0; i < 6; i++) {
    part(handguard, new THREE.BoxGeometry(0.074, 0.006, 0.01), woodDark, 0, 0.038 - (i % 2) * 0.076, -0.095 + i * 0.037);
  }

  // 枪管、导气管、准星
  const barrel = part(group, new THREE.CylinderGeometry(0.013, 0.013, 0.24, 12), blued, 0, 0.012, -0.59);
  barrel.rotation.x = Math.PI / 2;
  const gasTube = part(group, new THREE.CylinderGeometry(0.011, 0.011, 0.21, 10), bluedEdge, 0, 0.045, -0.55);
  gasTube.rotation.x = Math.PI / 2;
  part(group, new THREE.BoxGeometry(0.05, 0.012, 0.05), blued, 0, 0.023, -0.7);
  part(group, new THREE.BoxGeometry(0.012, 0.052, 0.012), bluedEdge, 0, 0.073, -0.67);
  part(group, new THREE.BoxGeometry(0.036, 0.03, 0.012), blued, 0, 0.083, -0.67);
  part(group, new THREE.BoxGeometry(0.05, 0.02, 0.016), bluedEdge, 0, 0.072, -0.05);

  // 枪口制退器
  const brake = part(group, new THREE.CylinderGeometry(0.022, 0.022, 0.075, 12), blued, 0, 0.012, -0.755);
  brake.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    part(brake, new THREE.BoxGeometry(0.046, 0.004, 0.012), black, 0, 0.021 - i * 0.006, -0.02 + i * 0.02);
  }

  // 弧形弹匣（分段递进模拟 AK 的月牙形弹匣）
  const magazine = new THREE.Group();
  group.add(magazine);
  for (let i = 0; i < 5; i++) {
    const segment = part(
      magazine,
      new THREE.BoxGeometry(0.052, 0.042, 0.072),
      i % 2 === 0 ? bakelite : black,
      0,
      -0.095 - i * 0.034,
      -0.19 - i * 0.011,
    );
    segment.rotation.x = -0.1 - i * 0.075;
  }

  // 握把、扳机护圈
  const grip = part(group, new THREE.BoxGeometry(0.05, 0.13, 0.062), bakelite, 0, -0.105, -0.015);
  grip.rotation.x = -0.34;
  part(group, new THREE.BoxGeometry(0.055, 0.008, 0.075), bluedEdge, 0, -0.06, -0.08);
  part(group, new THREE.BoxGeometry(0.008, 0.045, 0.075), bluedEdge, -0.026, -0.082, -0.08);

  // 木质固定枪托
  const stock = part(group, new THREE.BoxGeometry(0.07, 0.095, 0.16), wood, 0, -0.012, 0.095);
  stock.rotation.x = 0.04;
  part(group, new THREE.BoxGeometry(0.076, 0.115, 0.018), woodDark, 0, -0.012, 0.175);
  part(group, new THREE.BoxGeometry(0.055, 0.07, 0.07), wood, 0, 0.03, 0.045);

  // 双手与袖口
  const leftHand = part(group, new THREE.BoxGeometry(0.072, 0.085, 0.12), glove, 0.056, -0.078, -0.42);
  leftHand.rotation.z = 0.25;
  part(group, new THREE.BoxGeometry(0.092, 0.13, 0.16), sleeve, 0.1, -0.16, -0.47).rotation.z = 0.28;
  const rightHand = part(group, new THREE.BoxGeometry(0.07, 0.09, 0.1), glove, -0.05, -0.09, -0.04);
  rightHand.rotation.z = -0.2;
  part(group, new THREE.BoxGeometry(0.1, 0.14, 0.17), sleeve, -0.1, -0.17, -0.005).rotation.z = -0.24;

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.8);
  group.add(muzzle);

  const lamp = new THREE.SpotLight('#e4ebdf', 0, 38, 0.32, 0.62, 1.4);
  lamp.position.set(0.09, -0.03, -0.36);
  const lampTarget = new THREE.Object3D();
  lampTarget.position.set(0, 0, -20);
  camera.add(lamp, lampTarget);
  lamp.target = lampTarget;

  group.scale.setScalar(0.78);
  const base = new THREE.Vector3(0.23, -0.29, -0.62);
  const adsBase = new THREE.Vector3(0, -0.145, -0.46);
  const current = base.clone();

  return {
    group,
    muzzle,
    setFlashlight(on) {
      lamp.intensity = on ? 34 : 0;
    },
    update(dt, pose) {
      const target = pose.ads ? adsBase : base;
      const lerp = 1 - Math.exp(-dt * 16);
      current.lerp(target, lerp);
      const bob = pose.moving && !pose.ads ? Math.sin(pose.time * (pose.sprint ? 13 : 9)) * (pose.sprint ? 0.014 : 0.008) : 0;
      const swayX = pose.moving && !pose.ads ? Math.cos(pose.time * 4.5) * 0.006 : 0;
      group.position.set(
        current.x + swayX,
        current.y + bob - (pose.sprint ? 0.05 : 0),
        current.z + pose.recoil * 0.16,
      );
      const reloadDrop = pose.reloading ? Math.sin(pose.reloadProgress * Math.PI) * 0.34 : 0;
      group.rotation.set(
        -pose.recoil * 0.45 - reloadDrop * 0.5,
        pose.reloading ? Math.sin(pose.reloadProgress * Math.PI) * 0.3 : (pose.ads ? 0 : -0.05),
        reloadDrop * 0.6 + (pose.sprint ? -0.14 : 0),
      );
      magazine.position.y = -reloadDrop * 0.9;
    },
    dispose() {
      camera.remove(group, lamp, lampTarget);
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    },
  };
}
