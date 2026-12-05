import type { GameSettings } from '../game/engine';

interface Props {
  settings: GameSettings;
  onSettings(patch: Partial<GameSettings>): void;
  onResume(): void;
  onRestart(): void;
  onQuit(): void;
}

export function PauseMenu({ settings, onSettings, onResume, onRestart, onQuit }: Props) {
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="eyebrow">OPERATION PAUSED</div>
        <h2>行动暂停</h2>
        <div className="settings-grid compact">
          <label>
            <span>视角灵敏度 <b>{settings.sensitivity.toFixed(1)}</b></span>
            <input
              type="range" name="sensitivity" min="0.3" max="2.5" step="0.1"
              value={settings.sensitivity}
              onChange={(event) => onSettings({ sensitivity: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>画质</span>
            <select
              name="quality"
              value={settings.quality}
              onChange={(event) => onSettings({ quality: event.target.value as GameSettings['quality'] })}
            >
              <option value="low">流畅</option>
              <option value="medium">均衡</option>
              <option value="high">精细</option>
            </select>
          </label>
          <label className="toggle-row">
            <span>声音</span>
            <input type="checkbox" name="sound" checked={settings.sound} onChange={(event) => onSettings({ sound: event.target.checked })} />
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onResume}>继续行动</button>
          <button type="button" className="secondary-button" onClick={onRestart}>重新部署</button>
          <button type="button" className="ghost-button" onClick={onQuit}>返回主界面</button>
        </div>
      </div>
    </div>
  );
}
