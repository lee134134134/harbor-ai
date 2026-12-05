import { Injectable } from '@nestjs/common';
import {
  GameResult,
  LeaderboardEntry,
  LeaderboardQuery,
  LeaderboardResponse,
  SubmitScoreDto,
} from '@mist-harbor/shared';
import { randomUUID } from 'node:crypto';
import { SessionService } from '../session/session.service';

interface ScoreRecord extends GameResult {
  id: string;
  sessionId: string;
  playerName: string;
  createdAt: string;
}

type SortKey = LeaderboardQuery['sort'];

@Injectable()
export class LeaderboardService {
  private readonly scores: ScoreRecord[] = [];

  constructor(private readonly sessions: SessionService) {}

  submit(dto: SubmitScoreDto): LeaderboardEntry {
    this.sessions.require(dto.sessionId);
    const record: ScoreRecord = {
      id: randomUUID(),
      sessionId: dto.sessionId,
      playerName: dto.playerName,
      timeMs: dto.timeMs,
      beaconsDisabled: dto.beaconsDisabled,
      kills: dto.kills,
      shotsFired: dto.shotsFired,
      shotsHit: dto.shotsHit,
      accuracy: dto.accuracy,
      completed: dto.completed,
      createdAt: new Date().toISOString(),
    };
    this.scores.push(record);
    return this.toEntry(record, this.rankOf(record));
  }

  list(query: LeaderboardQuery): LeaderboardResponse {
    const ranked = this.ranked(query.sort);
    return {
      entries: ranked.slice(0, query.limit).map((record, index) => this.toEntry(record, index + 1)),
      total: ranked.length,
    };
  }

  private ranked(sort: SortKey): ScoreRecord[] {
    return this.scores
      .filter((record) => record.completed)
      .sort((a, b) => {
        if (sort === 'accuracy') return b.accuracy - a.accuracy || a.timeMs - b.timeMs;
        if (sort === 'kills') return b.kills - a.kills || a.timeMs - b.timeMs;
        return a.timeMs - b.timeMs;
      });
  }

  private rankOf(record: ScoreRecord): number {
    if (!record.completed) return this.ranked('time').length + 1;
    const index = this.ranked('time').findIndex((item) => item.id === record.id);
    return index >= 0 ? index + 1 : 1;
  }

  private toEntry(record: ScoreRecord, rank: number): LeaderboardEntry {
    return {
      id: record.id,
      rank,
      playerName: record.playerName,
      timeMs: record.timeMs,
      beaconsDisabled: record.beaconsDisabled,
      kills: record.kills,
      accuracy: record.accuracy,
      completed: record.completed,
      createdAt: record.createdAt,
    };
  }
}
