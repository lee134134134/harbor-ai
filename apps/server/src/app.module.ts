import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { SessionModule } from './session/session.module';

@Module({
  imports: [SessionModule, LeaderboardModule],
  controllers: [AppController],
})
export class AppModule {}
