import { describe, expect, it } from 'vitest';
import { displayTitle, translationOk } from './article';

// Real Argos outputs from public/data (2026-12-14/15).
describe('translationOk', () => {
  it('keeps a full Persian translation with product names', () => {
    expect(translationOk('Perplexity raises at $35B valuation with participation from Nvidia', 'Perplexity با ارزش گذاری 35B با مشارکت Nvidia افزایش می یابد')).toBe(true);
    expect(translationOk('Behind the scenes of Dear Upstairs Neighbors', 'پشت صحنه های همسایه های عزیز')).toBe(true);
  });
  it('rejects untranslated English words, mostly-Latin output and copies', () => {
    expect(translationOk('AI vultures devour remains of bankrupt companies', 'AI vultures بلع باقی مانده از شرکت های ورشکسته')).toBe(false);
    expect(translationOk('Post-quantum SSH on the Hub', 'Post-qutum SSH در Hub')).toBe(false);
    expect(translationOk('How Leave a Nest’s CIO caught an outdated slide', "How Leave a Nest's CIO یک اسلاید قدیمی")).toBe(false);
    expect(translationOk('Same text', 'Same text')).toBe(false);
    expect(translationOk('A long headline about a new model release today', 'مدل')).toBe(false);
  });
  it('rejects letters from other scripts (real OPUS-MT en-iir output)', () => {
    expect(translationOk('Steve Way + Danny Kurtzman React to Skydive in ChatGPT', 'در سعی، + ডنی کرتصان را دراطراف GPT طابی باوی دست ريضش کرد.')).toBe(false);
    expect(translationOk('OpenAI launches Skydive to let ChatGPT control computers', 'و حقن کوفته شده، ас асکی کوفته می‌سازد')).toBe(false);
  });
  it('rejects runaway repetition', () => {
    expect(translationOk('The new data center opens', 'مرکز مرکز مرکز مرکز داده')).toBe(false);
  });
  it('falls back to the original English title when the translation is rejected', () => {
    const a = { title: 'Post-quantum SSH on the Hub', lang: 'en', tr: { fa: { title: 'Post-qutum SSH در Hub', engine: 'argos', at: '' } } };
    expect(displayTitle(a, 'fa')).toEqual({ text: 'Post-quantum SSH on the Hub', translated: false, lang: 'en' });
  });
});
