import { describe, expect, it } from 'vitest';
import { pickRelated } from './related';
import type { SearchEntry } from './types';

const e = (id: string, ents: string[], c = 'ai', p = '2026-12-14T10:00:00Z'): SearchEntry =>
  ({ id, d: '2026-12-14', t: id, s: 's', sn: 'S', c, b: null, e: ents, x: '', p }) as SearchEntry;

describe('pickRelated', () => {
  const all = [e('self', ['OpenAI']), e('ev', []), e('a', ['OpenAI', 'Nvidia']), e('b', ['OpenAI'], 'chips'), e('c', ['OpenAI'], 'ai', '2026-12-14T09:00:00Z'), e('none', ['Google'])];
  it('puts same-event stories first, then the most shared entities, same category, newest', () => {
    expect(pickRelated(all, 'self', ['ev'], ['OpenAI', 'Nvidia'], 'ai').map((x) => x.id)).toEqual(['ev', 'a', 'c', 'b']);
  });
  it('never pads with unrelated stories or the story itself', () => {
    expect(pickRelated(all, 'self', [], [], 'ai')).toEqual([]);
    expect(pickRelated(all, 'self', ['self'], ['Google'], 'ai').map((x) => x.id)).toEqual(['none']);
  });
});
