import axios from "axios";
import * as cheerio from "cheerio";

export interface DetailMeta {
  description?: string;
  imageUrl?: string;
}

/**
 * Small helper for sources whose listings carry everything except the lead
 * image. Detail pages are fetched once per unique URL by the callers.
 */
export async function fetchDetailMeta(url: string, userAgent: string): Promise<DetailMeta> {
  const { data } = await axios.get(url, {
    headers: { "User-Agent": userAgent },
    timeout: 15000,
  });
  const $ = cheerio.load(data);

  const ogImage = $('meta[property="og:image"]').attr("content")?.trim();
  const description =
    $('meta[property="og:description"]').attr("content")?.trim() ||
    $('meta[name="description"]').attr("content")?.trim();

  return {
    imageUrl: ogImage || undefined,
    description: description || undefined,
  };
}

export function absoluteUrl(origin: string, value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `${origin}${value.startsWith("/") ? "" : "/"}${value}`;
}

/** Run async work with a small concurrency cap so venue servers stay happy. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  });

  await Promise.all(workers);
  return results;
}
