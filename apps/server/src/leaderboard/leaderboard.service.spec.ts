import { BadRequestException } from '@nestjs/common';
import { submitScoreSchema } from '@mist-harbor/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SessionService } from '../session/session.service';
import { LeaderboardService } from './leaderboard.service';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(submitScoreSchema);
  const valid = {
    sessionId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    playerName: '  幽灵  ',
    timeMs: 90000,
    beaconsDisabled: 3,
    kills: 12,
    shotsFired: 60,
    shotsHit: 30,
    accuracy: 0.5,
    completed: true,
  };
  const meta = { type: 'body', metatype: Object } as never;

  it('解析并转换合法数据', () => {
    const result = pipe.transform(valid, meta) as Record<string, unknown>;
    expect(result.playerName).toBe('幽灵');
    expect(result.kills).toBe(12);
  });

  it('拒绝非法数据', () => {
    expect(() => pipe.transform({ ...valid, beaconsDisabled: 9 }, meta)).toThrow(BadRequestException);
  });
});

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let sessionId: string;

  beforeEach(() => {
    const sessions = new SessionService();
    sessionId = sessions.create({ playerName: '测试员' }).id;
    service = new LeaderboardService(sessions);
  });

  it('按用时升序排行且只包含完成的任务', () => {
    service.submit({ sessionId, playerName: '甲', timeMs: 120000, beaconsDisabled: 3, kills: 5, shotsFired: 40, shotsHit: 20, accuracy: 0.5, completed: true });
    service.submit({ sessionId, playerName: '乙', timeMs: 80000, beaconsDisabled: 3, kills: 9, shotsFired: 50, shotsHit: 40, accuracy: 0.8, completed: true });
    service.submit({ sessionId, playerName: '丙', timeMs: 10000, beaconsDisabled: 1, kills: 1, shotsFired: 5, shotsHit: 1, accuracy: 0.2, completed: false });

    const list = service.list({ limit: 20, sort: 'time' });
    expect(list.total).toBe(2);
    expect(list.entries.map((e) => e.playerName)).toEqual(['乙', '甲']);
    expect(list.entries[0].rank).toBe(1);
  });
});
