import { describe, expect, it } from 'vitest';
import { translate } from './i18n';
import { composeTitle, routeTitle } from './pageTitle';
import { parseHash } from './router';

const tEn = (k: Parameters<typeof translate>[1]) => translate('en', k);
const tFa = (k: Parameters<typeof translate>[1]) => translate('fa', k);

describe('page titles', () => {
  it('uses the bare site name on the home page', () => {
    expect(routeTitle(parseHash('#/'), 'en', tEn)).toBe('FRONTIER');
    expect(routeTitle(parseHash('#/'), 'fa', tFa)).toBe('فرانتیر');
  });

  it('names sections, picks and categories', () => {
    expect(routeTitle(parseHash('#/picks/weekly'), 'en', tEn)).toBe('Weekly Picks · FRONTIER');
    expect(routeTitle(parseHash('#/ai-games'), 'en', tEn)).toBe('AI Games · FRONTIER');
    expect(routeTitle(parseHash('#/archive'), 'fa', tFa)).toBe('آرشیو · فرانتیر');
    expect(routeTitle(parseHash('#/explore?c=research'), 'en', tEn)).toMatch(/ · FRONTIER$/);
  });

  it('leaves story titles to the story page', () => {
    expect(routeTitle(parseHash('#/story/2026-10-19/abcdef0123456789'), 'en', tEn)).toBeNull();
    expect(composeTitle('en', 'A headline')).toBe('A headline · FRONTIER');
  });
});
