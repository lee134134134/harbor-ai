import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type * as THREE from 'three';
import type { GameEngine } from '../game/engine';

function SceneDriver({ engine }: { engine: GameEngine }) {
  const { scene, camera, gl } = useThree();

  useEffect(() => {
    scene.add(engine.root);
    return () => {
      scene.remove(engine.root);
    };
  }, [scene, engine]);

  useEffect(() => {
    const isUiEvent = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('.overlay'));

    const onKeyDown = (event: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) {
        event.preventDefault();
      }
      if (isUiEvent(event.target)) return;
      engine.handleKeyDown(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => engine.handleKeyUp(event.code);
    let draggingLook = false;
    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement === gl.domElement || draggingLook) {
        engine.handleMouseMove(event.movementX, event.movementY);
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      if (isUiEvent(event.target)) return;
      // 指针锁定失败时提供“按住鼠标拖动”的后备视角操作。
      if (document.pointerLockElement !== gl.domElement) draggingLook = true;
      engine.handleMouseDown(event.button);
    };
    const onMouseUp = (event: MouseEvent) => {
      draggingLook = false;
      engine.handleMouseUp(event.button);
    };
    const onCanvasClick = () => {
      if (engine.phase === 'playing' && document.pointerLockElement !== gl.domElement) {
        void gl.domElement.requestPointerLock();
      }
    };
    const preventContext = (event: Event) => event.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    gl.domElement.addEventListener('click', onCanvasClick);
    gl.domElement.addEventListener('contextmenu', preventContext);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      gl.domElement.removeEventListener('click', onCanvasClick);
      gl.domElement.removeEventListener('contextmenu', preventContext);
    };
  }, [engine, gl]);

  useFrame((_, dt) => engine.update(dt, camera as THREE.PerspectiveCamera));
  return null;
}

export function GameCanvas({ engine }: { engine: GameEngine }) {
  return (
    <Canvas
      className="game-canvas"
      shadows
      dpr={[1, 1.25]}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: 74, near: 0.08, far: 1200, position: [0, 1.7, 20] }}
    >
      <SceneDriver engine={engine} />
    </Canvas>
  );
}
