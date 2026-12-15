"""Offline Persian clean-up for machine-translated text (no network, no dependencies).

The Argos en→fa model writes Arabic letter forms, plain spaces where Persian uses a
zero-width non-joiner (ZWNJ, «نیم‌فاصله») and Latin punctuation. `normalize_fa` fixes the
mechanical part only; it never changes words, so it cannot invent meaning.
"""
from __future__ import annotations

import re

ZWNJ = "‌"
_FA = "ء-غف-يپچژکگیۀ"  # Persian/Arabic letters
_LETTER = f"[{_FA}]"

_CHAR_MAP = str.maketrans({
    "ي": "ی",  # ي → ی
    "ى": "ی",  # ى → ی
    "ك": "ک",  # ك → ک
    "ـ": None,  # kashida
})

# «می کند» → «می‌کند», «نمی دانم» → «نمی‌دانم»; only when می/نمی is a word on its own.
_PREFIX = re.compile(rf"(?:(?<=\s)|^)(ن?می)[  ]+(?={_LETTER})")
# «تراشه های» → «تراشه‌های», «بزرگ ترین» → «بزرگ‌ترین».
_SUFFIX = re.compile(
    rf"(?<={_LETTER})[  ]+(هایی|هایم|هایت|هایش|هایمان|هایتان|هایشان|های|ها|ترین|تری|تر)(?=$|[\s.,!?:;()«»\"'،؛؟…])"
)
_PUNCT_AFTER_FA = re.compile(rf"(?<={_LETTER})[  ]*([,;?])")
_PERSIAN_PUNCT = {",": "،", ";": "؛", "?": "؟"}
_SPACE_BEFORE_PUNCT = re.compile(r"[  ]+([،؛؟.!:])")
_MULTI_SPACE = re.compile(r"[  ]{2,}")
_ZWNJ_NEAR_SPACE = re.compile(rf"[ ]*{ZWNJ}+[ ]+|[ ]+{ZWNJ}+[ ]*")
_ZWNJ_RUN = re.compile(rf"{ZWNJ}{{2,}}")


def normalize_fa(text: str) -> str:
    """Return `text` with Persian letter forms, ZWNJ and punctuation fixed. Idempotent."""
    if not text:
        return text
    s = text.translate(_CHAR_MAP)
    s = _PREFIX.sub(lambda m: m.group(1) + ZWNJ, s)
    s = _SUFFIX.sub(lambda m: ZWNJ + m.group(1), s)
    s = _PUNCT_AFTER_FA.sub(lambda m: _PERSIAN_PUNCT[m.group(1)], s)
    s = _SPACE_BEFORE_PUNCT.sub(r"\1", s)
    s = _ZWNJ_NEAR_SPACE.sub(" ", s)
    s = _ZWNJ_RUN.sub(ZWNJ, s)
    s = _MULTI_SPACE.sub(" ", s)
    return s.strip()
