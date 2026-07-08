import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

// Global in-memory cache to persist across Next.js dev reloads
const globalForMemoryCache = globalThis as unknown as {
  memoryCache: Map<string, { value: any; expiresAt: number }> | undefined;
};

const localMemoryCache = globalForMemoryCache.memoryCache ?? new Map<string, { value: any; expiresAt: number }>();
if (process.env.NODE_ENV !== "production") {
  globalForMemoryCache.memoryCache = localMemoryCache;
}

// Resilient Redis instance loader
export const redis =
  globalForRedis.redis ??
  (process.env.REDIS_URL
    ? new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: 1,
        showFriendlyErrorStack: true,
        connectTimeout: 2000,
      })
    : undefined);

if (process.env.NODE_ENV !== "production" && redis) {
  globalForRedis.redis = redis;
}

if (redis) {
  redis.on("error", (err) => {
    // Suppress noise if Redis is offline during local dev
    console.warn("Redis connection warning:", err.message);
  });
}

/**
 * Retrieves data from Redis or in-memory cache fallback.
 */
export async function getCachedData(key: string): Promise<any | null> {
  // 1. Try Redis
  if (redis) {
    try {
      const val = await redis.get(key);
      if (val) {
        return JSON.parse(val);
      }
    } catch (e: any) {
      console.warn("Redis GET failed, trying memory fallback:", e.message);
    }
  }

  // 2. Try In-Memory Cache
  const cached = localMemoryCache.get(key);
  if (cached) {
    if (Date.now() < cached.expiresAt) {
      return cached.value;
    } else {
      localMemoryCache.delete(key);
    }
  }

  return null;
}

/**
 * Saves data to Redis and/or in-memory cache fallback.
 * @param key The cache key
 * @param value The value to cache
 * @param ttlSeconds Time to live in seconds (default: 3600 = 1 hour)
 */
export async function setCachedData(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
  // 1. Try Redis
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (e: any) {
      console.warn("Redis SET failed, using memory fallback:", e.message);
    }
  }

  // 2. Try In-Memory Cache
  localMemoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}
