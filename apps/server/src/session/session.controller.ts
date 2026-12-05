import { Body, Controller, Get, NotFoundException, Param, Post, UsePipes } from '@nestjs/common';
import { CreateSessionDto, createSessionSchema, GameSession } from '@mist-harbor/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SessionService } from './session.service';

@Controller('sessions')
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createSessionSchema))
  create(@Body() body: CreateSessionDto): GameSession {
    return this.sessions.create(body);
  }

  @Get(':id')
  findOne(@Param('id') id: string): GameSession {
    const session = this.sessions.get(id);
    if (!session) throw new NotFoundException(`会话不存在: ${id}`);
    return session;
  }
}
