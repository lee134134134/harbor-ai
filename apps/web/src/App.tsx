import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import type { GameSession } from '@mist-harbor/shared';
import { GameCanvas } from './components/GameCanvas';
import { Hud } from './components/Hud';
import { TitleScreen } from './components/TitleScreen';
import { PauseMenu } from './components/PauseMenu';
import { ResultScreen } from './components/ResultScreen';
import { TouchControls } from './components/TouchControls';
import { createSession, submitScore } from './api/client';
import { createGameEngine, type GameSettings } from './game/engine';

type SubmitState = 'idle' | 'submitting' | 'ok' | 'error';

export default function App() {
  const scene = useMemo(() => new THREE.Scene(), []);
  const engine = useMemo(() => createGameEngine(scene), [scene]);
  useEffect(() => () => engine.dispose(), [engine]);

  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const [settings, setSettings] = useState<GameSettings>({ sensitivity: 1, quality: 'medium', sound: true });
  const [session, setSession] = useState<GameSession | null>(null);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [submitError, setSubmitError] = useState('');
  const submittedRef = useRef(false);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    engine.setSettings(patch);
    setSettings((previous) => ({ ...previous, ...patch }));
  }, [engine]);

  const handleStart = useCallback(async (name: string) => {
    submittedRef.current = false;
    setSubmitState('idle');
    setSubmitError('');
    try {
      setSession(await createSession(name));
    } catch {
      // 后端不可用时仍可离线游玩，仅战绩无法上传。
      setSession({ id: crypto.randomUUID(), playerName: name, createdAt: new Date().toISOString() });
    }
    engine.setSettings(settings);
    engine.start();
  }, [engine, settings]);

  useEffect(() => {
    if (snapshot.phase !== 'won' && snapshot.phase !== 'lost') return;
    if (!session || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitState('submitting');
    submitScore({ sessionId: session.id, playerName: session.playerName, ...engine.getResult() })
      .then(() => setSubmitState('ok'))
      .catch((error: unknown) => {
        setSubmitError(error instanceof Error ? error.message : '未知错误');
        setSubmitState('error');
      });
  }, [snapshot.phase, session, engine]);

  const handleRetry = useCallback(() => {
    submittedRef.current = false;
    setSubmitState('idle');
    setSubmitError('');
    engine.restart();
  }, [engine]);

  const handleQuit = useCallback(() => {
    submittedRef.current = false;
    setSubmitState('idle');
    engine.toTitle();
  }, [engine]);

  return (
    <div className="app">
      <GameCanvas engine={engine} />
      <div className="overlay">
        {snapshot.phase === 'title' && (
          <TitleScreen onStart={(name) => void handleStart(name)} settings={settings} onSettings={updateSettings} />
        )}
        {snapshot.phase === 'playing' && (
          <>
            <Hud snapshot={snapshot} />
            <TouchControls engine={engine} />
          </>
        )}
        {snapshot.phase === 'paused' && (
          <PauseMenu
            settings={settings}
            onSettings={updateSettings}
            onResume={() => engine.resume()}
            onRestart={handleRetry}
            onQuit={handleQuit}
          />
        )}
        {(snapshot.phase === 'won' || snapshot.phase === 'lost') && (
          <ResultScreen
            snapshot={snapshot}
            result={engine.getResult()}
            submitState={submitState}
            submitError={submitError}
            canContinue={snapshot.endReason === 'elimination'}
            onContinue={() => {
              submittedRef.current = false;
              setSubmitState('idle');
              setSubmitError('');
              engine.continueFromResult();
            }}
            onRetry={handleRetry}
            onQuit={handleQuit}
          />
        )}
      </div>
    </div>
  );
}
