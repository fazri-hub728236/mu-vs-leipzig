"""Build the captions sub-composition and the audio mix block from captions.json.

    python tools/build_captions_audio.py

Writes:
  compositions/captions.html   caption groups (1–3 words), each word pops in on its own start
  index.html                   the block between <!-- audio:begin --> and <!-- audio:end -->:
                               narration, ducked music, the looping crowd bed, and every SFX

Source files (naskah.txt, audio/narasi.wav) are only read, never changed.
"""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DUR = 152.0
CAP = json.loads((ROOT / "captions.json").read_text(encoding="utf-8"))
SCENES = {s["id"]: s for s in json.loads((ROOT / "scenes.json").read_text(encoding="utf-8"))["scenes"]}
WORDS = [w for w in CAP["words"] if w["text"].strip()]

# ---------------------------------------------------------------------------------------------
# captions

BOX = {  # keyword (letters only, upper case) -> css class
    "MU": "k-mu",
    "BANTENG": "k-bull", "LEIPZIG": "k-bull", "SAPI": "k-bull",
    "AYAM": "k-ayam",
}


def clean(text):
    """Display form: upper case, drop quotes, commas, full stops and ellipses; keep ! and ?."""
    t = text.replace("“", "").replace("”", "").replace('"', "")
    t = re.sub(r"[.,:;]+", "", t)
    return t.upper()


def key(text):
    return re.sub(r"[^A-Z]", "", text.upper())


def groups(words, max_words=3, gap=0.15):
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        end_sentence = re.search(r"[.!?:…]|\.\.\.", w["text"]) is not None
        pause = nxt is not None and nxt["start"] - w["end"] >= gap
        if len(cur) >= max_words or end_sentence or pause or nxt is None or (nxt and nxt["scene"] != w["scene"]):
            out.append(cur)
            cur = []
    return out


def build_captions():
    gs = groups(WORDS)
    items, tweens = [], []
    for gi, g in enumerate(gs):
        start = max(0.15, g[0]["start"] - 0.06)
        nxt = gs[gi + 1][0]["start"] - 0.06 if gi + 1 < len(gs) else DUR
        end = min(g[-1]["end"] + 0.45, nxt, DUR)
        gid = f"cap-{gi:03d}"
        spans = []
        for wi, w in enumerate(g):
            cls = BOX.get(key(w["text"]))
            wid = f"{gid}-w{wi}"
            spans.append(f'<span id="{wid}" class="w{" " + cls if cls else ""}">{clean(w["text"])}</span>')
            # pop: from small and transparent, overshoot, settle
            t = max(start, w["start"] - 0.03)
            tweens.append(f'tl.fromTo("#{wid}", {{ scale: 0.55, opacity: 0, y: 18 }}, {{ scale: 1, opacity: 1, y: 0, duration: 0.22, ease: "back.out(2.6)" }}, {t:.3f});')
        # the clip hides itself at its end; the exit fade runs on an inner wrapper, never the clip
        # one line: shrink long groups to fit ~900 px (Inter Black caps ≈ 0.66 em per char, boxes add ~0.5 em)
        chars = sum(len(clean(w["text"])) for w in g) + len(g) - 1 + 0.5 * sum(1 for w in g if BOX.get(key(w["text"])))
        size = max(52, min(82, int(900 / (0.66 * chars))))
        items.append(f'    <div id="{gid}" class="cg clip" style="font-size: {size}px" data-start="{start:.3f}" data-duration="{end - start:.3f}"><div id="{gid}-in" class="cgi">{" ".join(spans)}</div></div>')
        tweens.append(f'tl.fromTo("#{gid}-in", {{ opacity: 1 }}, {{ opacity: 0, duration: 0.1, ease: "power2.in" }}, {end - 0.1:.3f});')

    html = f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      pointer-events: none;
    }}
    /* lower third: one line of 1–3 words, centred on y ~1330 (style zone y 1100–1450) */
    #root .cg {{
      position: absolute;
      left: 0;
      right: 0;
      top: 1282px;
      text-align: center;
      overflow: visible;
      font-family: Inter, Arial, sans-serif;
      font-weight: 900;
      font-size: 82px;
      line-height: 1.1;
      letter-spacing: 0.01em;
      color: #ffffff;
      padding: 0 60px;
      white-space: nowrap;
    }}
    #root .w {{
      display: inline-block;
      margin: 0 0.08em;
      transform-origin: 50% 70%;
      text-shadow: 0 4px 18px rgba(0, 0, 0, 0.55), 0 2px 3px rgba(0, 0, 0, 0.7);
    }}
    #root .k-mu,
    #root .k-bull,
    #root .k-ayam {{
      padding: 0.04em 0.24em 0;
      border-radius: 14px;
      text-shadow: none;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
    }}
    #root .k-mu {{ background: #e11d2e; color: #ffffff; }}
    #root .k-bull {{ background: #ffffff; color: #e11d2e; }}
    #root .k-ayam {{ background: #f6c21c; color: #0a0a0b; }}
  </style>
  <div id="root" data-composition-id="captions" data-start="0" data-duration="{DUR}" data-width="1080" data-height="1920">
{chr(10).join(items)}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    {(chr(10) + "    ").join(tweens)}
    tl.to({{}}, {{ duration: {DUR} }}, 0);
    window.__timelines["captions"] = tl;
  </script>
</template>
"""
    (ROOT / "compositions" / "captions.html").write_text(html, encoding="utf-8")
    return len(gs)


# ---------------------------------------------------------------------------------------------
# audio


def dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(ROOT / path)], capture_output=True, text=True)
    return float(out.stdout.strip())


def speech_spans(pad_in=0.18, pad_out=0.35, merge=0.6):
    spans = []
    for w in WORDS:
        a, b = w["start"] - pad_in, w["end"] + pad_out
        if spans and a - spans[-1][1] < merge:
            spans[-1][1] = max(spans[-1][1], b)
        else:
            spans.append([a, b])
    return spans


SPANS = speech_spans()


def duck_lane(clip_start, clip_dur, level, ducked, ramp=0.25, level_at=None):
    """Volume points (clip-local) that dip to `ducked` × level while the narrator speaks."""
    lv = level_at or (lambda t: level)
    pts = [(0.0, lv(clip_start))]
    for a, b in SPANS:
        a0, b0 = a - clip_start, b - clip_start
        if b0 < 0 or a0 > clip_dur:
            continue
        for t, v in ((a0 - ramp, 1.0), (a0, ducked), (b0, ducked), (b0 + ramp, 1.0)):
            if 0 <= t <= clip_dur:
                pts.append((t, lv(clip_start + t) * v))
    pts.append((clip_dur, pts[-1][1] if len(pts) > 1 else lv(clip_start + clip_dur)))
    pts.sort()
    # keep it tidy, and under the 512-point limit
    out = []
    for t, v in pts:
        if out and abs(out[-1][0] - t) < 1e-3:
            out[-1] = (t, v)
        else:
            out.append((t, v))
    assert len(out) <= 512, len(out)
    return json.dumps({"version": 1, "lanes": [{"target": "volume", "points": [{"t": round(t, 3), "v": round(v, 4)} for t, v in out]}]}).replace('"', "&quot;")


def word_time(scene, needle, nth=0, at="start"):
    hits = [w for w in WORDS if w["scene"] == scene and needle.lower() in w["text"].lower()]
    return hits[nth][at]


def build_audio():
    lines = ['      <!-- audio:begin (generated by tools/build_captions_audio.py — edit there) -->']
    lines.append(f'      <audio id="narasi" src="audio/narasi.wav" data-start="0" data-duration="{DUR}" data-track-index="2" data-volume="1" data-audio-group="voiceover"></audio>')

    # music: from 0, cut to the film, 2 s fade-out, 40 %, ducked under the voice
    lines.append(
        f'      <audio id="musik" src="audio/musik.mp3" data-start="0" data-duration="{DUR}" data-track-index="4" data-volume="1" data-fade-out="2" data-audio-group="music" '
        f'data-automation="{duck_lane(0, DUR, 0.40, 0.32)}"></audio>'
    )

    # crowd bed: loops from scene 2 to the end of scene 14; 20 %, 10 % from scene 10; ducked
    c0, c1, drop = SCENES[2]["start"], SCENES[14]["end"], SCENES[10]["start"]
    clen = dur("sfx/penonton_ramai.mp3")
    level = lambda t: 0.20 if t < drop else 0.10
    t, i = c0, 0
    while t < c1 - 0.05:
        d = min(clen, c1 - t)
        fi = 0.6 if i == 0 else 0.25
        fo = 1.0 if t + d >= c1 - 0.05 else 0.25
        start = t if i == 0 else t - 0.25  # tiny overlap to hide the seam
        dd = d + (0 if i == 0 else 0.25)
        lines.append(
            f'      <audio id="penonton-{i}" src="sfx/penonton_ramai.mp3" data-start="{start:.3f}" data-duration="{dd:.3f}" data-track-index="{5 + (i % 2)}" data-volume="1" '
            f'data-fade-in="{fi}" data-fade-out="{fo}" data-audio-group="music" data-automation="{duck_lane(start, dd, 0.20, 0.45, level_at=level)}"></audio>'
        )
        t += d
        i += 1

    # sound effects
    W = word_time
    cues = [
        ("klakson-truk-1", "klakson_truk", W(2, "truk"), 0.65),
        ("dengus", "banteng_dengus", W(3, "serius"), 0.65),
        ("kotek-1", "ayam_kotek", W(4, "membantai"), 0.65),
        ("kickoff", "peluit_kickoff", W(5, "kick-off"), 0.7),
        ("mengamuk", "banteng_mengamuk", W(5, "menyeruduk"), 0.65),
        ("seruduk-1", "seruduk", 40.75, 0.65),  # the MU pack starts to flee (scene 5, shot 5B)
        ("boing-pantat", "boing", 48.12, 0.7),  # the ball pings off the backside (scene 6)
        ("sorak-gol", "sorakan_gol", W(6, "gol"), 0.4),
        *[(f"offside-{k + 1}", "peluit_pendek", t, 0.5) for k, t in enumerate([56.25, 57.05, 57.85, 58.65])],  # each flag
        *[(f"kartu-{k + 1}", "peluit_pendek", t, 0.65) for k, t in enumerate([75.0, 76.1])],  # each yellow card
        ("huuu", "penonton_huuu", W(9, "pingsan"), 0.65),
        ("trombone-1", "trombone_sedih", W(9, "akting", at="end") + 0.1, 0.65),
        ("derek", "derek_bus", W(10, "diderek"), 0.65),
        ("trombone-2", "trombone_sedih", W(10, "duluan", at="end") + 0.1, 0.65),
        ("klakson-truk-2", "klakson_truk", W(11, "kendaraan"), 0.5),
        *[(f"boing-blok-{k + 1}", "boing", t, 0.65) for k, t in enumerate([106.4, 107.28, 107.98])],  # each block
        ("seruduk-2", "seruduk", W(13, "muka"), 0.65),
        ("peluit-akhir", "peluit_akhir", W(14, "peluit"), 0.7),
        ("sorak-pesta", "sorakan_gol", W(14, "berpesta"), 0.65),
        ("trombone-3", "trombone_sedih", W(14, "got"), 0.65),
        ("kotek-2", "ayam_kotek", W(15, "geleng"), 0.65),
    ]
    cues.sort(key=lambda c: c[2])
    lane_end = [0.0, 0.0, 0.0]
    for cid, name, t, vol in cues:
        d = min(dur(f"sfx/{name}.mp3"), DUR - t)
        lane = next(k for k, e in enumerate(lane_end) if e <= t)  # lowest sfx lane free at t
        lane_end[lane] = t + d
        lines.append(f'      <audio id="sfx-{cid}" src="sfx/{name}.mp3" data-start="{t:.3f}" data-duration="{d:.3f}" data-track-index="{7 + lane}" data-volume="{vol}" data-audio-group="sfx"></audio>')
    lines.append("      <!-- audio:end -->")

    idx = (ROOT / "index.html").read_text(encoding="utf-8")
    block = "\n".join(lines)
    if "<!-- audio:begin" in idx:
        idx = re.sub(r"      <!-- audio:begin.*?<!-- audio:end -->", lambda m: block, idx, flags=re.S)
    else:
        idx = re.sub(r"      <!-- narration \(source file, read only\) -->\n      <audio id=\"narasi\"[^\n]*</audio>", lambda m: block, idx)
    (ROOT / "index.html").write_text(idx, encoding="utf-8")
    return len(cues)


if __name__ == "__main__":
    n = build_captions()
    k = build_audio()
    print(f"captions: {n} groups · sfx: {k} cues · speech spans: {len(SPANS)}")
