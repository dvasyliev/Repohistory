import { cacheDay } from "@/lib/cache-day";

type KeyArg = string | number;

const CACHE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://repohistory.internal";

// Cloudflare's per-datacenter cache. It is missing in `next dev` and tests, and does nothing on workers.dev.
function edgeCache(): Cache | undefined {
  const storage = (globalThis as { caches?: { default?: Cache } }).caches;
  return storage?.default;
}

async function readCache<T>(cache: Cache, key: Request): Promise<T | null> {
  try {
    const hit = await cache.match(key);
    return hit ? ((await hit.json()) as T) : null;
  } catch (error) {
    console.error("edge cache read error", key.url, error);
    return null;
  }
}

async function writeCache(cache: Cache, key: Request, value: unknown) {
  try {
    await cache.put(
      key,
      new Response(JSON.stringify(value), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "max-age=86400",
        },
      }),
    );
  } catch (error) {
    console.error("edge cache write error", key.url, error);
  }
}

function cacheKey(name: string, args: KeyArg[]): Request {
  const path = [name, cacheDay(), ...args]
    .map((part) => encodeURIComponent(String(part)))
    .join("/");
  return new Request(`${CACHE_ORIGIN}/__daily-cache/${path}`);
}

type DailyCached<Args extends KeyArg[], Result> = ((
  ...args: Args
) => Promise<Result>) & { forget: (...args: Args) => Promise<void> };

export function dailyCache<Args extends KeyArg[], Result>(
  name: string,
  fn: (...args: Args) => Promise<Result>,
): DailyCached<Args, Result> {
  const cached = async (...args: Args) => {
    const cache = edgeCache();
    if (!cache) return fn(...args);

    const key = cacheKey(name, args);
    const hit = await readCache<Result>(cache, key);
    if (hit !== null) return hit;

    const value = await fn(...args);
    await writeCache(cache, key, value);
    return value;
  };

  const forget = async (...args: Args) => {
    const cache = edgeCache();
    if (!cache) return;
    try {
      await cache.delete(cacheKey(name, args));
    } catch (error) {
      console.error("edge cache delete error", name, error);
    }
  };

  return Object.assign(cached, { forget });
}
