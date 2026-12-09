"""tools/whisper_raw.json + naskah.txt -> captions.json (+ scenes.json).

Words and spelling come from naskah.txt; times come from faster-whisper.
Both are flattened to letters only, whisper numbers are spelled out in
Indonesian, and the two letter strings are aligned. Each script word takes
the time of its first and last matched letter.
Re-run:  python tools/build_captions_json.py
"""
import difflib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAIL = 2.0  # scene 15 ends 2 s after the narration

# scene starts, as the first words of each scene in naskah.txt
SCENES = [
    "Hari ini kita", "Selamat datang", "Di lorong", "Sebelas ayam kampung", "Kick-off",
    "Menit tiga puluh tiga", "Empat kali offside", "Turun minum", "Dua kartu kuning",
    "Busnya diderek", "Pelatih panik", "Dua puluh empat tembakan", "Tendangan bebas terakhir",
    "Peluit panjang", "Tapi wajar",
]

ONES = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"]


def spell(n):
    n = int(n)
    if n < 10:
        return ONES[n]
    if n == 10:
        return "sepuluh"
    if n == 11:
        return "sebelas"
    if n < 20:
        return ONES[n - 10] + " belas"
    t, o = divmod(n, 10)
    return ONES[t] + " puluh" + (" " + ONES[o] if o else "")


def letters(s):
    return re.sub(r"[^a-z]", "", s.lower())


def silences(wav, dur):
    """Pauses in the voice (-38 dB for 0.15 s or more), as (start, end) pairs."""
    import subprocess
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(wav), "-af", "silencedetect=n=-38dB:d=0.15", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    en += [dur] * (len(st) - len(en))
    return list(zip(st, en))


def main():
    raw = json.loads((ROOT / "tools" / "whisper_raw.json").read_text(encoding="utf-8"))
    dur = raw["duration"]

    # whisper letters with a time per letter
    wl, wt = [], []
    for w in raw["words"]:
        txt = re.sub(r"\d+", lambda m: " " + spell(m.group()) + " ", w["text"])
        s = letters(txt)
        for i, ch in enumerate(s):
            wl.append(ch)
            wt.append(w["start"] + (w["end"] - w["start"]) * (i + 0.5) / len(s))

    # script words
    text = (ROOT / "naskah.txt").read_text(encoding="utf-8")
    sw = text.split()
    sl, owner = [], []
    for k, t in enumerate(sw):
        for ch in letters(t):
            sl.append(ch)
            owner.append(k)

    sm = difflib.SequenceMatcher(None, sl, wl, autojunk=False)
    hit = [None] * len(sl)
    for a, b, n in sm.get_matching_blocks():
        for i in range(n):
            hit[a + i] = wt[b + i]

    times = [[] for _ in sw]
    for i, t in enumerate(hit):
        if t is not None:
            times[owner[i]].append(t)

    words = []
    for k, t in enumerate(sw):
        words.append({"text": t, "start": min(times[k]) if times[k] else None, "end": max(times[k]) if times[k] else None})

    # words with no matched letter: share the gap between their neighbours
    k = 0
    while k < len(words):
        if words[k]["start"] is None:
            j = k
            while j < len(words) and words[j]["start"] is None:
                j += 1
            a = words[k - 1]["end"] if k else 0.0
            b = words[j]["start"] if j < len(words) else dur
            step = (b - a) / (j - k)
            for m in range(k, j):
                words[m]["start"], words[m]["end"] = a + step * (m - k), a + step * (m - k + 1)
            k = j
        k += 1

    # letter times are letter centres: widen each word to its neighbours' edges, keep order
    for k, w in enumerate(words):
        w["start"] = round(max(0.0, w["start"] - 0.04), 3)
        w["end"] = round(w["end"] + 0.04, 3)
    for k in range(1, len(words)):
        if words[k]["start"] < words[k - 1]["end"]:
            mid = round((words[k]["start"] + words[k - 1]["end"]) / 2, 3)
            words[k - 1]["end"] = words[k]["start"] = mid

    # snap to the real pauses in the voice: no word starts or ends inside a silence
    sil = silences(ROOT / "audio" / "narasi.wav", dur)
    for w in words:
        for a, b in sil:
            if a < w["start"] < b:
                w["start"] = round(b, 3)
            if a < w["end"] < b and a > w["start"]:
                w["end"] = round(a, 3)
        if w["end"] <= w["start"]:
            w["end"] = round(w["start"] + 0.08, 3)

    # scenes
    norm = [letters(w["text"]) for w in words]
    starts = []
    for s in SCENES:
        key = [letters(x) for x in s.split()]
        idx = next(i for i in range(len(norm)) if norm[i:i + len(key)] == key and (not starts or i > starts[-1]))
        starts.append(idx)
    # the voice ends at the first pause (under -28 dB) after whisper's last word ends
    import subprocess
    log = subprocess.run(["ffmpeg", "-hide_banner", "-ss", str(dur - 3), "-i", str(ROOT / "audio" / "narasi.wav"),
                          "-af", "silencedetect=n=-28dB:d=0.25", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) + dur - 3 for x in re.findall(r"silence_start: ([\d.]+)", log)]
    after = [t for t in st if t >= words[-1]["end"] - 0.2]
    narr_end = round(after[0] if after else words[-1]["end"], 3)
    words[-1]["end"] = narr_end
    scenes = []
    for n, i in enumerate(starts):
        t0 = 0.0 if n == 0 else words[i]["start"]
        last = starts[n + 1] if n + 1 < len(starts) else len(words)
        scenes.append({"id": n + 1, "start": round(t0, 2), "first_word": i, "last_word": last - 1})
    for n, s in enumerate(scenes):
        s["end"] = scenes[n + 1]["start"] if n + 1 < len(scenes) else round(narr_end + TAIL, 2)
        s["duration"] = round(s["end"] - s["start"], 2)
        s["text"] = " ".join(w["text"] for w in words[s["first_word"]:s["last_word"] + 1])
        for w in words[s["first_word"]:s["last_word"] + 1]:
            w["scene"] = s["id"]

    out = {"source": "audio/narasi.wav", "model": "faster-whisper small (id)", "spelling": "naskah.txt",
           "audio_duration": round(dur, 3), "narration_end": narr_end, "words": words}
    (ROOT / "captions.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    sj = {"fps": 30, "width": 1080, "height": 1920, "duration": scenes[-1]["end"],
          "scenes": [{k: s[k] for k in ("id", "start", "end", "duration", "text")} for s in scenes]}
    (ROOT / "scenes.json").write_text(json.dumps(sj, ensure_ascii=False, indent=1), encoding="utf-8")

    unmatched = [w["text"] for k, w in enumerate(words) if not times[k]]
    print(len(words), "words; unmatched:", unmatched)
    print("narration ends", narr_end, "film", sj["duration"])
    for s in scenes:
        print(f'{s["id"]:2d} {s["start"]:7.2f} {s["end"]:7.2f}  {s["text"][:60]}')


if __name__ == "__main__":
    main()
