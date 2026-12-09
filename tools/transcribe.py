"""audio/narasi.wav -> tools/whisper_raw.json (word timestamps, faster-whisper small, id)."""
import json
from pathlib import Path
import subprocess
import numpy as np
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parent.parent
script = (ROOT / "naskah.txt").read_text(encoding="utf-8")
model = WhisperModel("small", device="cpu", compute_type="int8")
# decode with ffmpeg (the installed PyAV is too old for faster-whisper's own decoder)
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(ROOT / "audio" / "narasi.wav"), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
segs, info = model.transcribe(
    audio,
    language="id",
    word_timestamps=True,
    vad_filter=False,
    beam_size=5,
    initial_prompt="MU, Leipzig, Teater Impian, Liga Champions, offside, Brentford, Como, kick-off.",
)
words = []
for s in segs:
    for w in s.words:
        words.append({"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3), "p": round(w.probability, 3)})
(ROOT / "tools" / "whisper_raw.json").write_text(json.dumps({"duration": info.duration, "words": words}, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(words), "words, audio", info.duration)
