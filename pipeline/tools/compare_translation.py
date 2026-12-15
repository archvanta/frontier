"""Offline comparison of free en→fa engines on real FRONTIER headlines (dev tool, not part of the pipeline).

Engines: the stored Argos output (what the site shows today), an OPUS-MT model and NLLB-200
distilled 600M, both run locally with Hugging Face `transformers` on CPU. No API is called;
models are downloaded once from the Hugging Face hub. NLLB-200 is CC-BY-NC-4.0 (non-commercial).

Usage: python tools/compare_translation.py ../public/data comparison.md [count]
"""
from __future__ import annotations

import glob
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from signal_pipeline.feeds import translation_ok  # noqa: E402

OPUS_CANDIDATES = [
    ("Helsinki-NLP/opus-mt-en-fa", ""),
    ("Helsinki-NLP/opus-mt-tc-big-en-fa", ""),
    ("Helsinki-NLP/opus-mt-en-iir", ">>pes<< "),
]
NLLB = "facebook/nllb-200-distilled-600M"


def headlines(data: Path, count: int) -> list[tuple[str, str]]:
    seen, out = set(), []
    for f in sorted(glob.glob(str(data / "days" / "*.json")), reverse=True):
        for a in json.load(open(f, encoding="utf-8"))["articles"]:
            fa = ((a.get("tr") or {}).get("fa") or {}).get("title")
            if a.get("lang") == "en" and fa and a["title"] not in seen:
                seen.add(a["title"])
                out.append((a["title"], fa))
                if len(out) == count:
                    return out
    return out


def run_marian(texts: list[str]) -> tuple[str, list[str], float]:
    from transformers import MarianMTModel, MarianTokenizer

    for name, prefix in OPUS_CANDIDATES:
        try:
            tok = MarianTokenizer.from_pretrained(name)
            model = MarianMTModel.from_pretrained(name)
        except Exception as e:  # noqa: BLE001 - try the next candidate
            print(f"skip {name}: {type(e).__name__}: {str(e)[:120]}")
            continue
        t0 = time.time()
        outs = []
        for i in range(0, len(texts), 10):
            batch = tok([prefix + t for t in texts[i : i + 10]], return_tensors="pt", padding=True, truncation=True)
            outs += tok.batch_decode(model.generate(**batch, num_beams=4, max_new_tokens=128), skip_special_tokens=True)
        return name, outs, time.time() - t0
    return "none available", ["" for _ in texts], 0.0


def run_nllb(texts: list[str]) -> tuple[str, list[str], float]:
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(NLLB, src_lang="eng_Latn")
    model = AutoModelForSeq2SeqLM.from_pretrained(NLLB)
    t0 = time.time()
    outs = []
    for i in range(0, len(texts), 10):
        batch = tok(texts[i : i + 10], return_tensors="pt", padding=True, truncation=True)
        gen = model.generate(**batch, forced_bos_token_id=tok.convert_tokens_to_ids("pes_Arab"), num_beams=4, max_new_tokens=128)
        outs += tok.batch_decode(gen, skip_special_tokens=True)
    return NLLB, outs, time.time() - t0


def main() -> None:
    data, out_path = Path(sys.argv[1]), Path(sys.argv[2])
    count = int(sys.argv[3]) if len(sys.argv) > 3 else 50
    rows = headlines(data, count)
    src = [r[0] for r in rows]
    opus_name, opus, opus_s = run_marian(src)
    nllb_name, nllb, nllb_s = run_nllb(src)
    argos = [r[1] for r in rows]

    def passed(outs: list[str]) -> int:
        return sum(translation_ok(s, o) for s, o in zip(src, outs))

    cell = lambda s: s.replace("|", "\\|").replace("\n", " ")  # noqa: E731
    lines = [
        f"# en→fa comparison on {len(src)} real FRONTIER headlines",
        "",
        "| Engine | Passes the quality guard | Time on CI CPU | Licence |",
        "|---|---|---|---|",
        f"| Argos en→fa 1.5 (stored, live today) | {passed(argos)}/{len(src)} | n/a (cached) | Argos Translate MIT; model licence per its package metadata |",
        f"| OPUS-MT `{opus_name}` | {passed(opus)}/{len(src)} | {opus_s:.0f} s | CC-BY-4.0 |",
        f"| NLLB-200 `{nllb_name}` | {passed(nllb)}/{len(src)} | {nllb_s:.0f} s | CC-BY-NC-4.0 (non-commercial) |",
        "",
        "| # | English | Argos | OPUS-MT | NLLB-200 |",
        "|---|---|---|---|---|",
    ]
    for i, (s, a, o, n) in enumerate(zip(src, argos, opus, nllb), 1):
        lines.append(f"| {i} | {cell(s)} | {cell(a)} | {cell(o)} | {cell(n)} |")
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
