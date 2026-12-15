"""RSS 2.0 feeds of the newest stories: `feed.xml` (English originals) and `feed.fa.xml` (Persian).

Each item keeps the attribution: original title (or a Persian machine translation that passed the
quality guard, marked as such), source name and URL in <source>, publication time and a short
excerpt only. Item links go to the FRONTIER story page, which links on to the publisher.
"""
from __future__ import annotations

import re
from datetime import datetime
from email.utils import format_datetime
from typing import Any
from xml.sax.saxutils import escape, quoteattr

SITE_URL = "https://archvanta.github.io/frontier/"
FEED_SIZE = 50

_STOP = set(
    "the of and to for with in on at by from how why what is are a an as its it this that into after over about new says will can".split()
)


def translation_ok(source: str, output: str) -> bool:
    """Same rules as `translationOk` in src/lib/article.ts (keep the two in step)."""
    out = output.strip()
    if not out or out == source.strip():
        return False
    if re.search(r"[\u0400-\u04FF\u0900-\u09FF\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]", out):
        return False
    ratio = len(out) / max(1, len(source))
    if ratio < 0.45 or ratio > 2.2:
        return False
    latin = len(re.findall(r"[A-Za-z]", out))
    arabic = len(re.findall(r"[؀-ۿ]", out))
    if latin / ((latin + arabic) or 1) > 0.5:
        return False
    words = re.findall(r"[A-Za-z]+", out)
    if any(w in _STOP or (re.fullmatch(r"[A-Z][a-z]+", w) and w.lower() in _STOP) for w in words):
        return False
    if any(re.fullmatch(r"[a-z]{3,}", w) for w in words):
        return False
    tokens = out.split()
    if len(tokens) >= 4 and max(tokens.count(w) for w in tokens) >= 3 and len(set(tokens)) < len(tokens) * 0.6:
        return False
    return True


def _story_url(a: dict[str, Any], fa: bool) -> str:
    return f"{SITE_URL}{'fa/' if fa else ''}story/{a['day']}/{a['id']}/"


def _rfc822(iso: str) -> str:
    return format_datetime(datetime.fromisoformat(iso.replace("Z", "+00:00")))


def build_feed(articles: list[dict[str, Any]], fa: bool) -> str:
    """`articles` newest first. lastBuildDate is the newest item's time, so an unchanged list writes nothing."""
    items = []
    for a in articles[:FEED_SIZE]:
        title, excerpt, machine = a["title"], a.get("excerpt", ""), False
        tr = (a.get("tr") or {}).get("fa") or {}
        if fa and tr.get("title") and translation_ok(a["title"], tr["title"]):
            title, machine = tr["title"], True
            if tr.get("excerpt") and translation_ok(excerpt, tr["excerpt"]):
                excerpt = tr["excerpt"]
        if machine:
            excerpt = f"{excerpt}\n\n(ترجمهٔ ماشینی؛ تیتر اصلی: {a['title']})".strip()
        items.append(
            "    <item>\n"
            f"      <title>{escape(title)}</title>\n"
            f"      <link>{escape(_story_url(a, fa))}</link>\n"
            f"      <guid isPermaLink=\"false\">frontier-{escape(a['id'])}</guid>\n"
            f"      <pubDate>{_rfc822(a['publishedAt'])}</pubDate>\n"
            f"      <source url={quoteattr(a['url'])}>{escape(a['sourceName'])}</source>\n"
            f"      <category>{escape(a.get('category', ''))}</category>\n"
            f"      <description>{escape(excerpt)}</description>\n"
            "    </item>"
        )
    home = f"{SITE_URL}{'fa/' if fa else ''}"
    name = "فرانتیر" if fa else "FRONTIER"
    desc = (
        "تازه‌ترین خبرهای فناوری از منابع اصلی، با تیتر و پیوند اصلی هر خبر."
        if fa
        else "The newest technology stories from their original sources, with each story's original title and link."
    )
    self_url = f"{SITE_URL}data/feed{'.fa' if fa else ''}.xml"
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        f"    <title>{name}</title>\n"
        f"    <link>{home}</link>\n"
        f"    <description>{escape(desc)}</description>\n"
        f"    <language>{'fa' if fa else 'en'}</language>\n"
        f"    <lastBuildDate>{_rfc822(articles[0]['publishedAt']) if articles else ''}</lastBuildDate>\n"
        f'    <atom:link href="{self_url}" rel="self" type="application/rss+xml"/>\n'
        + "\n".join(items)
        + "\n  </channel>\n</rss>\n"
    )
