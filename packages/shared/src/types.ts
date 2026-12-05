import { z } from 'zod';
import {
  createSessionSchema,
  gameResultSchema,
  healthSchema,
  leaderboardEntrySchema,
  leaderboardQuerySchema,
  leaderboardResponseSchema,
  sessionSchema,
  submitScoreSchema,
} from './schemas';

export type CreateSessionDto = z.infer<typeof createSessionSchema>;
export type GameSession = z.infer<typeof sessionSchema>;
export type GameResult = z.infer<typeof gameResultSchema>;
export type SubmitScoreDto = z.infer<typeof submitScoreSchema>;
export type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;
export type LeaderboardResponse = z.infer<typeof leaderboardResponseSchema>;
export type HealthResponse = z.infer<typeof healthSchema>;
