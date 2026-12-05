import {
  healthSchema,
  leaderboardEntrySchema,
  leaderboardResponseSchema,
  sessionSchema,
  type HealthResponse,
  type LeaderboardEntry,
  type LeaderboardQuery,
  type LeaderboardResponse,
  type GameSession,
  type SubmitScoreDto,
} from '@mist-harbor/shared';
import { z } from 'zod';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<T>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError('无法连接后端服务，请确认 API 已启动。');
  }

  const text = await response.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `请求失败 (${response.status})`;
    throw new ApiError(message, response.status);
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError('后端返回的数据格式无效。');
  }
  return parsed.data;
}

export function createSession(playerName: string): Promise<GameSession> {
  return request('/sessions', { method: 'POST', body: JSON.stringify({ playerName }) }, sessionSchema);
}

export function submitScore(dto: SubmitScoreDto): Promise<LeaderboardEntry> {
  return request('/scores', { method: 'POST', body: JSON.stringify(dto) }, leaderboardEntrySchema);
}

export function getLeaderboard(query: Partial<LeaderboardQuery> = {}): Promise<LeaderboardResponse> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  if (query.sort !== undefined) params.set('sort', query.sort);
  // 避免浏览器缓存导致刚提交的战绩在排行榜中不可见。
  params.set('_', String(Date.now()));
  return request(
    `/leaderboard?${params.toString()}`,
    { method: 'GET', headers: { 'Cache-Control': 'no-cache' } },
    leaderboardResponseSchema,
  );
}

export function getHealth(): Promise<HealthResponse> {
  return request('/health', { method: 'GET' }, healthSchema);
}
