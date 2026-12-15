import xml.etree.ElementTree as ET

from signal_pipeline.feeds import build_feed, translation_ok


def _a(i, title, fa=None, excerpt="Short excerpt."):
    a = {
        "id": f"id{i}", "day": "2026-12-14", "url": f"https://example.com/{i}", "sourceName": "Example",
        "title": title, "excerpt": excerpt, "publishedAt": f"2026-12-14T1{i}:00:00Z", "category": "ai",
    }
    if fa:
        a["tr"] = {"fa": {"title": fa, "engine": "argos", "at": "2026-12-14T00:00:00Z"}}
    return a


def test_guard_matches_frontend_cases():
    assert translation_ok("Behind the scenes of Dear Upstairs Neighbors", "پشت صحنه های همسایه های عزیز")
    assert not translation_ok("Post-quantum SSH on the Hub", "Post-qutum SSH در Hub")
    assert not translation_ok("AI vultures devour remains of bankrupt companies", "AI vultures بلع باقی مانده از شرکت های ورشکسته")
    assert not translation_ok("Same text", "Same text")
    assert not translation_ok("Steve Way + Danny Kurtzman React to Skydive", "در سعی، + ডنی کرتصان را دراطراف GPT طابی")


def test_feeds_keep_attribution_and_fall_back_to_english():
    arts = [_a(2, "Behind the <scenes> of Dear Upstairs Neighbors", "پشت صحنه های همسایه های عزیز"), _a(1, "Post-quantum SSH on the Hub", "Post-qutum SSH در Hub")]
    en = ET.fromstring(build_feed(arts, fa=False))
    fa = ET.fromstring(build_feed(arts, fa=True))
    en_items, fa_items = en.findall("channel/item"), fa.findall("channel/item")
    assert [i.findtext("title") for i in en_items] == ["Behind the <scenes> of Dear Upstairs Neighbors", "Post-quantum SSH on the Hub"]
    assert fa_items[0].findtext("title") == "پشت صحنه های همسایه های عزیز"
    assert "تیتر اصلی: Behind the <scenes> of Dear Upstairs Neighbors" in fa_items[0].findtext("description")
    assert fa_items[1].findtext("title") == "Post-quantum SSH on the Hub"
    assert fa_items[1].find("source").get("url") == "https://example.com/1"
    assert en_items[0].findtext("link") == "https://archvanta.github.io/frontier/story/2026-12-14/id2/"
    assert fa_items[0].findtext("link") == "https://archvanta.github.io/frontier/fa/story/2026-12-14/id2/"
    assert en.findtext("channel/lastBuildDate").startswith("Mon, 14 Dec 2026 12:00:00")


def test_feed_is_stable_for_the_same_articles():
    arts = [_a(1, "One")]
    assert build_feed(arts, fa=True) == build_feed(arts, fa=True)
