import type { HudSnapshot } from '../game/engine';

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60).toString().padStart(2, '0');
  const seconds = (total % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function Hud({ snapshot }: { snapshot: HudSnapshot }) {
  const healthPercent = Math.max(0, Math.min(100, snapshot.health));
  const beaconText = snapshot.beaconStates.map((beacon) => beacon.disabled ? '●' : '○').join(' ');

  return (
    <div className="hud">
      <div
        className="crosshair"
        data-ads={snapshot.ads}
        data-moving={snapshot.moving}
        style={{ ['--spread' as string]: snapshot.crosshairSpread.toFixed(3) }}
      >
        <span className="crosshair-line crosshair-top" />
        <span className="crosshair-line crosshair-bottom" />
        <span className="crosshair-line crosshair-left" />
        <span className="crosshair-line crosshair-right" />
        <span className="crosshair-dot" />
      </div>
      {snapshot.hitMarker > 0 && (
        <div className="hitmarker" style={{ opacity: snapshot.hitMarker }}>✕</div>
      )}
      {snapshot.damageFlash > 0 && (
        <div className="damage-vignette" style={{ opacity: snapshot.damageFlash * 0.75 }} />
      )}

      <div className="hud-top-left">
        <div className="hud-label">任务 // 断电行动</div>
        <div className="hud-beacons">信标 {beaconText} <strong>{snapshot.beaconsDisabled}/3</strong></div>
        {snapshot.beaconsDisabled === 3 && (
          <div className="hud-objective">→ 东侧撤离区</div>
        )}
      </div>

      <div className="hud-top-right">
        <div className="hud-timer">{formatTime(snapshot.elapsedMs)}</div>
        <div className="hud-sub">击毁 {snapshot.kills} · 命中率 {Math.round(snapshot.accuracy * 100)}%</div>
        <div className="hud-sub dim">敌情 {snapshot.enemyCount} · {snapshot.fps} FPS</div>
      </div>

      {snapshot.message && (
        <div className="hud-toast">{snapshot.message}</div>
      )}

      {snapshot.interactProgress > 0 && (
        <div className="interaction">
          <div className="interaction-label">按住 E</div>
          <div className="interaction-track">
            <div className="interaction-fill" style={{ width: `${snapshot.interactProgress * 100}%` }} />
          </div>
        </div>
      )}

      <div className="hud-bottom-left">
        <div className="health-row">
          <span className="health-icon">✚</span>
          <div className="health-track">
            <div className="health-fill" style={{ width: `${healthPercent}%` }} />
          </div>
          <span className="health-value">{snapshot.health}</span>
        </div>
        {snapshot.health < 35 && <div className="health-warning">生命值偏低 · 脱离交火可恢复</div>}
      </div>

      <div className="hud-bottom-right">
        <div className="ammo-row">
          <span className="ammo-current">{snapshot.reloading ? '—' : snapshot.ammo.toString().padStart(2, '0')}</span>
          <span className="ammo-divider">/</span>
          <span className="ammo-reserve">{snapshot.reserve}</span>
        </div>
        <div className="ammo-label">
          AK-47 {snapshot.reloading ? '· 换弹中' : snapshot.flashlight ? '· 枪灯开启' : ''}
        </div>
      </div>
    </div>
  );
}
