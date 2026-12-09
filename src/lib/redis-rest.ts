/** Minimal server-side client for Upstash's Redis REST command endpoint. */
function getRedisConfig() {
  // Prefer explicit Upstash configuration; Vercel Marketplace uses KV_* names.
  if (process.env.UPSTASH_REDIS_REST_URL || process.env.UPSTASH_REDIS_REST_TOKEN) {
    return {
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    };
  }
  return { url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN };
}

export function hasSharedRedis(): boolean {
  const { url, token } = getRedisConfig();
  return Boolean(url && token);
}

export async function redisCommand<T>(...command: Array<string | number>): Promise<T> {
  const { url, token } = getRedisConfig();
  if (!url || !token) throw new Error('Shared Redis is not configured');
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data: { result?: T; error?: string } = await response.json();
    if (data.error) throw new Error(data.error);
    return data.result as T;
  } catch (error) {
    throw new Error('Shared Redis unavailable', { cause: error });
  }
}
