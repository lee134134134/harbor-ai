import { useCallback, useEffect, useState } from 'react';
import { getLeaderboard } from '../api/client';
import type { LeaderboardEntry, LeaderboardQuery } from '@mist-harbor/shared';

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60).toString().padStart(2, '0')}:${(total % 60).toString().padStart(2, '0')}`;
}

export function LeaderboardPanel({ sort = 'time' }: { sort?: LeaderboardQuery['sort'] }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const response = await getLeaderboard({ limit: 10, sort });
      setEntries(response.entries);
      setStatus('ready');
      setError('');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : '读取排行榜失败');
    }
  }, [sort]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="panel leaderboard">
      <header className="panel-header">
        <h3>行动排行榜</h3>
        <button type="button" className="text-button" onClick={() => void load()}>刷新 ↻</button>
      </header>
      {status === 'loading' && <p className="panel-empty">正在读取战绩…</p>}
      {status === 'error' && <p className="panel-empty error">{error}</p>}
      {status === 'ready' && entries.length === 0 && <p className="panel-empty">暂无记录，成为第一个撤离成功的特工。</p>}
      {status === 'ready' && entries.length > 0 && (
        <ol className="leaderboard-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span className="rank">{entry.rank.toString().padStart(2, '0')}</span>
              <span className="name">{entry.playerName}</span>
              <span className="metric">{formatTime(entry.timeMs)}</span>
              <span className="metric dim">{Math.round(entry.accuracy * 100)}%</span>
              <span className="metric dim">×{entry.kills}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
