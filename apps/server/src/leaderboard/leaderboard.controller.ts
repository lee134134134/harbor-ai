import { Body, Controller, Get, Post, Query, UsePipes } from '@nestjs/common';
import {
  LeaderboardEntry,
  LeaderboardQuery,
  LeaderboardResponse,
  leaderboardQuerySchema,
  SubmitScoreDto,
  submitScoreSchema,
} from '@mist-harbor/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LeaderboardService } from './leaderboard.service';

@Controller()
export class LeaderboardController {
  constructor(private readonly leaderboard: LeaderboardService) {}

  @Post('scores')
  @UsePipes(new ZodValidationPipe(submitScoreSchema))
  submit(@Body() body: SubmitScoreDto): LeaderboardEntry {
    return this.leaderboard.submit(body);
  }

  @Get('leaderboard')
  @UsePipes(new ZodValidationPipe(leaderboardQuerySchema))
  findAll(@Query() query: LeaderboardQuery): LeaderboardResponse {
    return this.leaderboard.list(query);
  }
}
