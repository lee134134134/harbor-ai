import { z } from 'zod';

/** 玩家名：去除首尾空白，1-24 字符。 */
export const playerNameSchema = z.string().trim().min(1).max(24);

/** 创建会话请求体。 */
export const createSessionSchema = z.object({
  playerName: playerNameSchema,
});

/** 一次任务会话。 */
export const sessionSchema = z.object({
  id: z.string().uuid(),
  playerName: z.string(),
  createdAt: z.string(),
});

/** 任务结算数据（前后端共用）。 */
export const gameResultSchema = z.object({
  timeMs: z.number().int().nonnegative(),
  beaconsDisabled: z.number().int().min(0).max(3),
  kills: z.number().int().nonnegative(),
  shotsFired: z.number().int().nonnegative(),
  shotsHit: z.number().int().nonnegative(),
  accuracy: z.number().min(0).max(1),
  completed: z.boolean(),
});

/** 提交战绩请求体。 */
export const submitScoreSchema = gameResultSchema.extend({
  sessionId: z.string().uuid(),
  playerName: playerNameSchema,
});

/** 排行榜查询参数。 */
export const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(['time', 'accuracy', 'kills']).default('time'),
});

/** 单条排行榜记录。 */
export const leaderboardEntrySchema = z.object({
  id: z.string().uuid(),
  rank: z.number().int().positive(),
  playerName: z.string(),
  timeMs: z.number().int(),
  beaconsDisabled: z.number().int(),
  kills: z.number().int(),
  accuracy: z.number(),
  completed: z.boolean(),
  createdAt: z.string(),
});

/** 排行榜响应。 */
export const leaderboardResponseSchema = z.object({
  entries: z.array(leaderboardEntrySchema),
  total: z.number().int(),
});

/** 健康检查响应。 */
export const healthSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number(),
  timestamp: z.string(),
});
