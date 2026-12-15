import type { Article, Locale } from './types';

/** Only http(s) links are ever rendered; anything else (javascript:, data:) is dropped. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface DisplayText {
  text: string;
  /** True when the text is an offline machine translation. */
  translated: boolean;
  /** BCP-47 language of the text actually shown. */
  lang: string;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
// A run of digits that is not part of a Latin or Greek token, so "68 میلیارد" changes but GPT-6, i14, 3D and τ2-bench stay.
const STANDALONE_NUMBER = /(?<![\p{Script=Latin}\p{Script=Greek}\d.\-_/])\d+(?:[.,]\d+)*(?![\p{Script=Latin}\p{Script=Greek}\d\-_/])/gu;

/** Persian digits for numbers that stand on their own in machine-translated Persian text; product and model names keep theirs. */
export function persianDigits(text: string): string {
  return text.replace(STANDALONE_NUMBER, (n) => n.replace(/\d/g, (d) => FA_DIGITS.charAt(Number(d))));
}

const localDigits = (text: string, locale: Locale) => (locale === 'fa' ? persianDigits(text) : text);

const EN_STOPWORDS = new Set('the of and to for with in on at by from how why what is are a an as its it this that into after over about new says will can'.split(' '));

/**
 * Quality guard for an offline machine translation: rejects output that is empty or copied, far
 * shorter or longer than the source, mostly Latin script, or still holds plain English words
 * (function words, or any all-lowercase Latin word: names and products keep their capitals or
 * digits), or degenerates into repetition. A rejected translation is not shown: the original
 * English text is, so nothing is ever rewritten or invented.
 */
export function translationOk(source: string, output: string): boolean {
  const out = output.trim();
  if (!out || out === source.trim()) return false;
  // Letters from another script (Cyrillic, Devanagari, Bengali, Urdu-only) mean a broken model output.
  if (/[\p{Script=Cyrillic}\p{Script=Devanagari}\p{Script=Bengali}\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]/u.test(out)) return false;
  const ratio = out.length / Math.max(1, source.length);
  if (ratio < 0.45 || ratio > 2.2) return false;
  const latin = (out.match(/[A-Za-z]/g) ?? []).length;
  const arabic = (out.match(/[\u0600-\u06FF]/g) ?? []).length;
  if (latin / (latin + arabic || 1) > 0.5) return false;
  const words = out.match(/[A-Za-z]+/g) ?? [];
  if (words.some((w) => EN_STOPWORDS.has(w) || (/^[A-Z][a-z]+$/.test(w) && EN_STOPWORDS.has(w.toLowerCase())))) return false;
  if (words.some((w) => /^[a-z]{3,}$/.test(w))) return false;
  const tokens = out.split(/\s+/);
  const most = Math.max(...tokens.map((w) => tokens.filter((x) => x === w).length));
  if (tokens.length >= 4 && most >= 3 && new Set(tokens).size < tokens.length * 0.6) return false;
  return true;
}

export function displayTitle(a: Pick<Article, 'title' | 'lang' | 'tr'>, locale: Locale): DisplayText {
  const tr = locale !== a.lang ? a.tr?.[locale] : undefined;
  return tr?.title && translationOk(a.title, tr.title) ? { text: localDigits(tr.title, locale), translated: true, lang: locale } : { text: a.title, translated: false, lang: a.lang };
}

export function displayExcerpt(a: Pick<Article, 'excerpt' | 'lang' | 'tr'>, locale: Locale): DisplayText {
  const tr = locale !== a.lang ? a.tr?.[locale] : undefined;
  return tr?.excerpt && translationOk(a.excerpt, tr.excerpt) ? { text: localDigits(tr.excerpt, locale), translated: true, lang: locale } : { text: a.excerpt, translated: false, lang: a.lang };
}

export function storyPath(a: Pick<Article, 'day' | 'id'>): string {
  return `/story/${a.day}/${a.id}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
