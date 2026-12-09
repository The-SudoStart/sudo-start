import { test, expect } from '@playwright/test';
import { hasSharedRedis, redisCommand } from '../src/lib/redis-rest';

const keys = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN'] as const;
let originalEnv: Array<string | undefined>;
let originalFetch: typeof fetch;

test.beforeEach(() => {
  originalEnv = keys.map(key => process.env[key]);
  originalFetch = globalThis.fetch;
  keys.forEach(key => delete process.env[key]);
});

test.afterEach(() => {
  keys.forEach((key, index) => {
    if (originalEnv[index] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[index];
  });
  globalThis.fetch = originalFetch;
});

test('Vercel Marketplace credentials configure authenticated Redis commands', async () => {
  process.env.KV_REST_API_URL = 'https://marketplace.example.test';
  process.env.KV_REST_API_TOKEN = 'marketplace-test-token';
  globalThis.fetch = async (input, init) => {
    expect(input).toBe('https://marketplace.example.test');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer marketplace-test-token' });
    expect(JSON.parse(String(init?.body))).toEqual(['PING']);
    return Response.json({ result: 'PONG' });
  };
  expect(hasSharedRedis()).toBe(true);
  expect(await redisCommand('PING')).toBe('PONG');
});

test('explicit Upstash credentials take priority over Marketplace credentials', async () => {
  process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'upstash-test-token';
  process.env.KV_REST_API_URL = 'https://marketplace.example.test';
  process.env.KV_REST_API_TOKEN = 'marketplace-test-token';
  globalThis.fetch = async (input, init) => {
    expect(input).toBe('https://upstash.example.test');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer upstash-test-token' });
    return Response.json({ result: 'PONG' });
  };
  expect(await redisCommand('PING')).toBe('PONG');
});

test('incomplete explicit credentials cannot mix with another database configuration', async () => {
  process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.example.test';
  process.env.KV_REST_API_URL = 'https://marketplace.example.test';
  process.env.KV_REST_API_TOKEN = 'marketplace-test-token';
  expect(hasSharedRedis()).toBe(false);
  await expect(redisCommand('PING')).rejects.toThrow('Shared Redis is not configured');
});
