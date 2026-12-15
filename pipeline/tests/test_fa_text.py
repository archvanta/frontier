from signal_pipeline.fa_text import ZWNJ, normalize_fa


def test_zwnj_after_mi_prefix():
    # Real Argos outputs seen on the live site (2026-12-15 review).
    assert normalize_fa("اوراکل بینی خود را در خرس های هوش مصنوعی می کند") == (
        f"اوراکل بینی خود را در خرس{ZWNJ}های هوش مصنوعی می{ZWNJ}کند"
    )
    assert normalize_fa("او نمی داند") == f"او نمی{ZWNJ}داند"
    assert normalize_fa("می گوید") == f"می{ZWNJ}گوید"


def test_plural_and_comparative_suffixes():
    assert normalize_fa("تراشه های جدید") == f"تراشه{ZWNJ}های جدید"
    assert normalize_fa("بزرگ ترین مدل") == f"بزرگ{ZWNJ}ترین مدل"
    assert normalize_fa("کتاب ها.") == f"کتاب{ZWNJ}ها."


def test_does_not_touch_words_that_only_start_alike():
    # «میز» and «هایدرا» are words, not a prefix or suffix.
    assert normalize_fa("میز جدید") == "میز جدید"
    assert normalize_fa("مدل هایدرا") == "مدل هایدرا"
    assert normalize_fa("مثل تراکتور") == "مثل تراکتور"


def test_arabic_letters_and_kashida():
    assert normalize_fa("كتاب علي") == "کتاب علی"
    assert normalize_fa("هـــوش") == "هوش"


def test_persian_punctuation_only_after_persian_letters():
    assert normalize_fa("گوگل , متا و اپل") == "گوگل، متا و اپل"
    assert normalize_fa("چه خبر است ?") == "چه خبر است؟"
    # Latin punctuation inside Latin runs and numbers stays.
    assert normalize_fa("مدل GPT-5, Claude و 1,000 توکن") == "مدل GPT-5, Claude و 1,000 توکن"


def test_spaces_and_idempotence():
    raw = "  هوش   مصنوعی ،  تراشه ها  "
    once = normalize_fa(raw)
    assert once == f"هوش مصنوعی، تراشه{ZWNJ}ها"
    assert normalize_fa(once) == once
    assert normalize_fa("") == ""


def test_translate_step_tidies_cached_translations():
    from datetime import datetime, timezone

    from signal_pipeline.translate import TranslateStep

    pool = [{"id": "a", "lang": "en", "title": "x", "publishedAt": "2026-12-15T00:00:00Z",
             "tr": {"fa": {"title": "مدل ها می آیند", "excerpt": "تراشه های تازه"}}}]
    TranslateStep(enabled=False)([], pool, None, datetime(2026, 12, 15, tzinfo=timezone.utc))
    assert pool[0]["tr"]["fa"]["title"] == f"مدل{ZWNJ}ها می{ZWNJ}آیند"
    assert pool[0]["tr"]["fa"]["excerpt"] == f"تراشه{ZWNJ}های تازه"
