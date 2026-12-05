import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameEngine } from '../game/engine';

export function TouchControls({ engine }: { engine: GameEngine }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef({ x: 0, y: 0 });
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  const handleStickDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    origin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    event.currentTarget.setPointerCapture(event.pointerId);
    handleStickMove(event);
  };

  const handleStickMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const dx = event.clientX - origin.current.x;
    const dy = event.clientY - origin.current.y;
    const radius = 52;
    const length = Math.max(radius, Math.hypot(dx, dy));
    const nx = Math.max(-1, Math.min(1, dx / length));
    const ny = Math.max(-1, Math.min(1, dy / length));
    setKnob({ x: nx * radius * 0.55, y: ny * radius * 0.55 });
    engine.setTouchInput({ moveX: nx, moveY: -ny });
  };

  const handleStickUp = () => {
    setKnob({ x: 0, y: 0 });
    engine.setTouchInput({ moveX: 0, moveY: 0 });
  };

  const handleLookDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    lookLast.current = { x: event.clientX, y: event.clientY };
  };

  const handleLookMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!lookLast.current) return;
    const dx = event.clientX - lookLast.current.x;
    const dy = event.clientY - lookLast.current.y;
    lookLast.current = { x: event.clientX, y: event.clientY };
    engine.handleMouseMove(dx * 1.6, dy * 1.6);
  };

  const handleLookUp = () => {
    lookLast.current = null;
  };

  const button = (label: string, key: 'fire' | 'ads' | 'reload' | 'jump' | 'interact' | 'light') => (
    <button
      type="button"
      className={`touch-button touch-${key}`}
      onPointerDown={(event) => {
        event.preventDefault();
        if (key === 'light') engine.setTouchInput({ light: true });
        else engine.setTouchInput({ [key]: true });
      }}
      onPointerUp={() => {
        if (key === 'light') engine.setTouchInput({ light: false });
        else engine.setTouchInput({ [key]: false });
      }}
      onPointerCancel={() => engine.setTouchInput({ [key]: false })}
    >
      {label}
    </button>
  );

  return (
    <div className="touch-controls">
      <div
        className="touch-stick"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
      >
        <div className="touch-stick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div
        className="touch-look"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />
      <div className="touch-buttons">
        {button('火', 'fire')}
        {button('瞄', 'ads')}
        {button('弹', 'reload')}
        {button('跳', 'jump')}
        {button('用', 'interact')}
        {button('灯', 'light')}
      </div>
    </div>
  );
}
