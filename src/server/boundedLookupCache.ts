/** Bounded cache for anonymous metadata reads, including misses and in-flight work. */
export class BoundedLookupCache<T> {
  private cache = new Map<string, { value: T | null; expires: number }>();
  private pending = new Map<string, Promise<T | null>>();
  constructor(private options: {
    maxEntries: number; maxConcurrent: number; ttlMs: number; missTtlMs: number;
    now?: () => number;
  }) {}
  async get(key: string, load: () => Promise<T | null>): Promise<T | null> {
    const now = this.options.now?.() ?? Date.now();
    const hit = this.cache.get(key);
    if (hit && hit.expires > now) return hit.value;
    this.cache.delete(key);
    const running = this.pending.get(key);
    if (running) return running;
    if (this.pending.size >= this.options.maxConcurrent) return null;
    const request = Promise.resolve().then(load).then((value) => {
      // Bound memory even when attackers request unique slugs.
      while (this.cache.size >= this.options.maxEntries) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, {
        value,
        expires: (this.options.now?.() ?? Date.now()) + (value === null ? this.options.missTtlMs : this.options.ttlMs),
      });
      return value;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}
