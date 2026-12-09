"""Materialize the Phase 6B sounds and audit all registered SFX, ambience and music."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from time import perf_counter
import wave

import numpy as np

from make_cinematic_assets import (
    RATE, REGISTRY, ROOT, TAU, acoustic_field, band_noise, clock, edges,
    envelope, footstep, layer, oscillator, seal_loop, stereo,
)

PUBLIC = ROOT / "public"
LIBRARY = PUBLIC / "audio/phase6b"
OUT = ROOT / "out/phase6b"
GROUPS = ("sfx", "ambience", "bgm")


def compass(state):
    """Shared brass double tick and D5–A5 motif, with a detuned response on anomaly."""
    durations = {"click": 0.24, "activate": 1.38, "anomaly": 2.44}
    t = clock(durations[state])
    output = np.zeros((len(t), 2))
    rng = np.random.default_rng(6641)
    for start, weight in ((0.012, 1.0), (0.059, 0.63)):
        tick = clock(0.14)
        brass = oscillator(tick, 1380) + 0.45 * oscillator(tick, 2413)
        spring = band_noise(rng, len(tick), 1250, 6600)
        layer(output, stereo(weight * (0.17 * brass + 0.11 * spring)
                             * envelope(tick, 0.002, 0.024)), start)
    if state != "click":
        for start, hz, pan in ((0.14, 587.33, -0.13), (0.32, 880.0, 0.13)):
            ring = clock(1.03)
            brass = oscillator(ring, hz) + 0.24 * oscillator(ring, hz * 2.013)
            brass += 0.15 * oscillator(ring, hz * 3.86) * np.exp(-ring / 0.13)
            layer(output, stereo(0.18 * brass * envelope(ring, 0.01, 0.28)
                                 * edges(ring, 0.012, 0.16), pan), start)
    if state == "anomaly":
        after = clock(1.8)
        phase = 0.77 * oscillator(after, 3.7)
        needle = np.sin(TAU * 440 * after + phase) + 0.65 * oscillator(after, 427)
        body = oscillator(after, 110) + 0.35 * oscillator(after, 223)
        layer(output, stereo((0.12 * needle + 0.10 * body) * edges(after, 0.27, 0.82),
                             -0.20), 0.53)
    return output * edges(t, 0.008, 0.03)[:, None]


def rain_eaves(rng):
    t = clock(24)
    bed = acoustic_field(t, rng, 350, 3900, 0.046, True)
    gusts = 0.68 + 0.17 * oscillator(t, 2 / 24) + 0.08 * oscillator(t, 5 / 24)
    bed *= gusts[:, None]
    for start in rng.uniform(0, 24, 80):
        drop = clock(0.075)
        hz = rng.uniform(610, 1050)
        tap = oscillator(drop, hz) + 0.45 * band_noise(rng, len(drop), 1350, 5400)
        layer(bed, stereo(rng.uniform(0.025, 0.064) * tap * envelope(drop, 0.002, 0.014),
                          rng.uniform(-0.72, 0.72)), start, True)
    seal_loop(bed)
    return bed


def synthesize(entry):
    asset_id = entry["id"]
    seed = int.from_bytes(hashlib.sha256(asset_id.encode()).digest()[:8], "big")
    rng = np.random.default_rng(seed)
    if asset_id.startswith("tomhung-compass-"):
        return compass(asset_id.removeprefix("tomhung-compass-"))
    if entry.get("surface") and asset_id.startswith("footstep-"):
        return footstep(entry["surface"], rng)
    if asset_id == "rain-eaves-ambience":
        return rain_eaves(rng)
    if asset_id == "cinematic-threshold-whoosh":
        t = clock(1.3)
        wind = acoustic_field(t, rng, 130, 2950, 0.17)
        low = stereo(0.15 * np.sin(TAU * (147 * t - 40 * t**2)))
        shape = np.exp(-((t - 0.74) / 0.27)**2) * edges(t, 0.11, 0.24)
        return (wind + low) * shape[:, None]
    raise ValueError(f"No synthesis recipe for {asset_id}")


def under(root, relative):
    resolved = (root / relative).resolve()
    if not resolved.is_relative_to(root.resolve()):
        raise ValueError(f"Path goes outside {root}: {relative}")
    return resolved


def decode(path, sample_format):
    codec = "pcm_" + sample_format + "le"
    return subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-map", "0:a:0",
         "-ac", "2", "-ar", str(RATE), "-c:a", codec, "-f", sample_format + "le", "pipe:1"],
        capture_output=True, check=True,
    ).stdout


def write_normalized(destination, audio, peak_db):
    peak = np.max(np.abs(audio), initial=0.0)
    if peak <= 0 or not np.isfinite(peak):
        raise ValueError(f"Empty or invalid audio for {destination.name}")
    scale = 32767 * 10**(peak_db / 20) / peak
    data = np.rint(audio * scale).astype("<i2")
    with wave.open(str(destination), "wb") as handle:
        handle.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        handle.writeframes(data.tobytes())


def audit(group_entries, staged):
    seen = {}
    rows = []
    for group, entry in group_entries:
        asset_id = entry["id"]
        registered_path = under(PUBLIC, entry["path"])
        path = staged.get(asset_id, registered_path)
        managed = registered_path.is_relative_to(LIBRARY)
        if not all(entry.get(field) for field in
                   ("source", "author", "license", "attribution", "libraryGroup", "tags")):
            raise ValueError(f"{asset_id} is missing provenance or semantic metadata")
        with wave.open(str(path), "rb") as handle:
            frames = handle.getnframes()
            rate = handle.getframerate()
            channels = handle.getnchannels()
            width = handle.getsampwidth()
            standard = (rate, channels, width) == (RATE, 2, 2)
            if managed and not standard:
                raise ValueError(f"{asset_id} must be stereo 48 kHz PCM16")
            if standard:
                samples = handle.readframes(frames)
            else:
                samples = decode(path, "s16")
        digest = hashlib.sha256(samples).hexdigest()
        if digest in seen:
            raise ValueError(f"Duplicate normalized PCM: {seen[digest]} and {asset_id} ({digest})")
        seen[digest] = asset_id
        peak = int(np.max(np.abs(np.frombuffer(samples, dtype="<i2").astype(np.int32)), initial=0))
        duration_ms = 1000 * frames / rate
        if managed and (1000 * frames + rate - 1) // rate != entry["durationMs"]:
            raise ValueError(f"{asset_id} duration mismatch: measured {duration_ms:.3f} ms")
        if managed and entry.get("loopable") and samples[:4] != samples[-4:]:
            raise ValueError(f"{asset_id} has discontinuous loop endpoints")
        evidence = {key: entry[key] for key in ("licenseUrl", "sourceDownloadUrl", "sourceSha256") if key in entry}
        rows.append(dict(id=asset_id, group=group, libraryGroup=entry["libraryGroup"],
                         path=entry["path"], durationMs=round(duration_ms, 3),
                         registeredDurationMs=entry["durationMs"], bytes=path.stat().st_size,
                         sampleRate=rate, channels=channels, bits=width * 8, peakPcm16=peak,
                         pcmSha256=digest, source=entry["source"], author=entry["author"],
                         license=entry["license"], attribution=entry["attribution"], **evidence))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("build", "audit"))
    parser.add_argument("--source-dir", type=Path, default=OUT / "sources",
                        help="Local copies of the source files named in the registry")
    args = parser.parse_args()
    started = perf_counter()
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    entries = [(group, entry) for group in GROUPS for entry in registry[group]]
    for key in ("id", "path"):
        if len({entry[key] for _, entry in entries}) != len(entries):
            raise ValueError(f"Duplicate registry {key}")
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUT) as temporary:
        staged = {}
        if args.command == "build":
            for _, entry in entries:
                path = under(PUBLIC, entry["path"])
                if not path.is_relative_to(LIBRARY):
                    continue
                if entry.get("sourceFile"):
                    source = under(args.source_dir, entry["sourceFile"])
                    source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
                    if source_hash != entry["sourceSha256"]:
                        raise ValueError(f"Source hash mismatch for {entry['id']}: {source.name}")
                    audio = np.frombuffer(decode(source, "f32"), dtype="<f4").reshape(-1, 2)
                else:
                    audio = synthesize(entry)
                destination = Path(temporary) / f"{len(staged)}.wav"
                write_normalized(destination, audio, -9 if entry.get("loopable") else -6)
                staged[entry["id"]] = destination
        rows = audit(entries, staged)
        for _, entry in entries:
            if entry["id"] in staged:
                path = under(PUBLIC, entry["path"])
                path.parent.mkdir(parents=True, exist_ok=True)
                staged[entry["id"]].replace(path)
    totals = dict(assets=len(rows), bytes=sum(row["bytes"] for row in rows),
                  groups=dict(Counter(row["libraryGroup"] for row in rows)),
                  licenses=dict(Counter(row["license"] for row in rows)),
                  normalizedPcmDuplicates=0, elapsedSeconds=round(perf_counter() - started, 3))
    (OUT / "library-audit.json").write_text(
        json.dumps(dict(totals=totals, assets=rows), indent=2) + "\n", encoding="utf-8")
    print(json.dumps(totals, indent=2))


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        raise SystemExit(error.stderr.decode(errors="replace").strip()) from error
    except (OSError, ValueError, wave.Error) as error:
        raise SystemExit(str(error)) from error
