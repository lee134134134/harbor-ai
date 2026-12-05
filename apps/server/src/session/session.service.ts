import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSessionDto, GameSession } from '@mist-harbor/shared';
import { randomUUID } from 'node:crypto';

@Injectable()
export class SessionService {
  private readonly sessions = new Map<string, GameSession>();

  create(dto: CreateSessionDto): GameSession {
    const session: GameSession = {
      id: randomUUID(),
      playerName: dto.playerName,
      createdAt: new Date().toISOString(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  get(id: string): GameSession | undefined {
    return this.sessions.get(id);
  }

  require(id: string): GameSession {
    const session = this.get(id);
    if (!session) throw new NotFoundException(`会话不存在: ${id}`);
    return session;
  }
}
