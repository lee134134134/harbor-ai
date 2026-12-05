import type { GameResult } from '@mist-harbor/shared';
import type { HudSnapshot } from '../game/engine';
import { LeaderboardPanel } from './LeaderboardPanel';

interface Props {
  snapshot: HudSnapshot;
  result: GameResult;
  submitState: 'idle' | 'submitting' | 'ok' | 'error';
  submitError: string;
  canContinue: boolean;
  onContinue(): void;
  onRetry(): void;
  onQuit(): void;
}

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60).toString().padStart(2, '0')}:${(total % 60).toString().padStart(2, '0')}.${Math.floor((ms % 1000) / 10).toString().padStart(2, '0')}`;
}

export function ResultScreen({ snapshot, result, submitState, submitError, canContinue, onContinue, onRetry, onQuit }: Props) {
  const won = snapshot.phase === 'won';
  return (
    <div className="screen result-screen">
      <div className="result-main">
        <div className="eyebrow">{won ? 'MISSION COMPLETE' : 'MISSION FAILED'}</div>
        <h2 className={won ? 'result-title win' : 'result-title lose'}>
          {canContinue ? '猛兽肃清' : won ? '撤离成功' : '行动失败'}
        </h2>
        <p className="result-note">
          {canContinue
            ? '猛兽已全部肃清，行动数据已归档。可返回战场继续关闭信标并完成撤离。'
            : won ? '撤离艇已接到信标信号，任务数据已归档。' : '生命体征消失，行动记录已上传。'}
        </p>
        <div className="stat-grid">
          <div><span>用时</span><strong>{formatTime(result.timeMs)}</strong></div>
          <div><span>信标</span><strong>{result.beaconsDisabled}/3</strong></div>
          <div><span>击毁</span><strong>{result.kills}</strong></div>
          <div><span>命中率</span><strong>{Math.round(result.accuracy * 100)}%</strong></div>
          <div><span>射击</span><strong>{result.shotsHit}/{result.shotsFired}</strong></div>
          <div><span>状态</span><strong>{won ? '完成' : '失败'}</strong></div>
        </div>
        <div className="submit-status">
          {submitState === 'submitting' && '正在上传战绩…'}
          {submitState === 'ok' && '✓ 战绩已上传至排行榜'}
          {submitState === 'error' && `⚠ 战绩上传失败：${submitError}`}
        </div>
        <div className="modal-actions">
          {canContinue && (
            <button type="button" className="primary-button" onClick={onContinue}>返回游戏继续行动</button>
          )}
          <button type="button" className={canContinue ? 'secondary-button' : 'primary-button'} onClick={onRetry}>重新部署</button>
          <button type="button" className="ghost-button" onClick={onQuit}>返回主界面</button>
        </div>
      </div>
      <div className="result-side"><LeaderboardPanel /></div>
    </div>
  );
}
