import type { SearchEntry } from './types';

/**
 * Related stories for a story page: the pipeline's same-event ids first, then stories that share
 * at least one named entity (most shared first; ties: same category, then newest). Never pads
 * with unrelated stories.
 */
export function pickRelated(entries: SearchEntry[], selfId: string, ids: string[], entities: string[], category: string, max = 4): SearchEntry[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const out = ids.map((id) => byId.get(id)).filter((e): e is SearchEntry => Boolean(e) && e!.id !== selfId);
  if (out.length >= max || entities.length === 0) return out.slice(0, max);
  const taken = new Set([selfId, ...out.map((e) => e.id)]);
  const want = new Set(entities);
  const scored = entries
    .filter((e) => !taken.has(e.id))
    .map((e) => ({ e, n: e.e.filter((x) => want.has(x)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || Number(b.e.c === category) - Number(a.e.c === category) || b.e.p.localeCompare(a.e.p));
  return [...out, ...scored.map((x) => x.e)].slice(0, max);
}
