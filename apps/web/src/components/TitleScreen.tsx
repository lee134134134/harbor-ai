import { useState } from 'react';
import type { GameSettings } from '../game/engine';
import { LeaderboardPanel } from './LeaderboardPanel';

interface Props {
  onStart(name: string): void;
  settings: GameSettings;
  onSettings(patch: Partial<GameSettings>): void;
}

export function TitleScreen({ onStart, settings, onSettings }: Props) {
  const [name, setName] = useState('幽灵-07');
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="screen title-screen title-screen-cf">
      <div className="title-hero">
        <div className="title-topline">
          <span className="title-topline-brand">HARBOR COMMAND // TACTICAL FPS</span>
          <span className="title-topline-ver">BUILD 1.0.0</span>
        </div>

        <div className="title-brand-block">
          <div className="eyebrow">OPERATION BLACKOUT</div>
          <div className="title-kicker">MIST HARBOR</div>
          <h1 className="title-logo">
            <span className="title-logo-main">雾港</span>
            <span className="title-logo-sub">断电行动</span>
          </h1>
          <p className="title-slogan">潜入 · 破坏 · 撤离</p>
        </div>

        <p className="briefing title-briefing">
          雨夜港区已被凶猛野兽盘踞。关闭 <strong>A / B / C</strong> 三座信标，突围至东侧撤离区。
        </p>

        <div className="title-actions">
          <div className="name-field title-name-field">
            <label htmlFor="player-name">特工代号 / CALLSIGN</label>
            <input
              id="player-name"
              name="playerName"
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
              placeholder="输入代号"
            />
          </div>

          <button
            type="button"
            className="primary-button title-start-btn"
            disabled={!name.trim()}
            onClick={() => onStart(name.trim())}
          >
            <span className="title-start-btn-main">开始行动</span>
            <span className="title-start-btn-sub">DEPLOY</span>
          </button>

          <div className="title-menu-links">
            <button type="button" className={`menu-link ${showSettings ? 'active' : ''}`} onClick={() => setShowSettings((v) => !v)}>
              <span className="menu-link-index">01</span>
              <span className="menu-link-text">战前设置</span>
              <span className="menu-link-line" />
            </button>
          </div>

          {showSettings && (
            <div className="settings-grid title-settings-grid">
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
                <input
                  type="checkbox" name="sound" checked={settings.sound}
                  onChange={(event) => onSettings({ sound: event.target.checked })}
                />
              </label>
            </div>
          )}
        </div>

        <div className="title-footer">
          <div className="controls-grid title-controls-grid">
            <div><kbd>WASD</kbd> 移动</div>
            <div><kbd>鼠标</kbd> 视角 / 开火</div>
            <div><kbd>R</kbd> 换弹</div>
            <div><kbd>F</kbd> 枪灯</div>
            <div><kbd>E</kbd> 交互 / 撤离</div>
            <div><kbd>Esc</kbd> 暂停</div>
          </div>
          <p className="hint title-hint">点击“开始行动”后锁定鼠标 · 建议佩戴耳机</p>
        </div>
      </div>

      <div className="title-side title-side-cf">
        <div className="title-side-tag">COMBAT RECORD</div>
        <LeaderboardPanel />
        <div className="title-side-note">
          <span className="title-side-note-dot" />
          <span>在线战绩榜 / 本地内存存储</span>
        </div>
      </div>
    </div>
  );
}
