import { Logger } from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { createHash, randomUUID } from 'node:crypto';


const ttlMs = 60_000;
const redisTimeoutMs = 300;
const logger = new Logger('CatalogCache');

export const categoriesKey = 'categories:all';
export const boxesKey = 'boxes:all';
export const grandmaOfMonthKey = 'grandma-of-month:current';
export const catalogKeys = [categoriesKey, boxesKey, grandmaOfMonthKey];

function withTimeout<T>(operation: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Redis timeout')), redisTimeoutMs);
  });
  return Promise.race([operation, timeout]).finally(() => clearTimeout(timer));
}

export async function catalogCache<T>(
  cache: Cache,
  key: string,
  filters: object,
  load: () => Promise<T>,
): Promise<T> {
  let resultKey: string;
  try {
    let generation = await withTimeout(cache.get<string>(key));
    if (!generation) {
      generation = randomUUID();
      await withTimeout(cache.set(key, generation, ttlMs));
    }
    const hash = createHash('sha256').update(JSON.stringify(filters)).digest('hex');
    resultKey = `${key}:${generation}:${hash}`;
    const cached = await withTimeout(cache.get<T>(resultKey));
    if (cached != null) return cached;
  } catch {
    logger.warn(`Catalog cache read failed for ${key}`);
    return load();
  }

  const result = await load();
  try {
    await withTimeout(cache.set(resultKey, result, ttlMs));
  } catch {
    logger.warn(`Catalog cache write failed for ${key}`);
  }
  return result;
}

export async function invalidateCatalog(cache: Cache, keys: readonly string[]): Promise<void> {
  await Promise.all(keys.map(async (key) => {
    try {
      await withTimeout(cache.del(key));
    } catch {
      logger.warn(`Catalog cache invalidation failed for ${key}`);
    }
  }));
}