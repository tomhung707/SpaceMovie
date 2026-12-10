import json
import subprocess
from pathlib import Path

ROOT = Path(r"D:\animation-studio")
OUT_MP4 = ROOT / "out" / "review" / "phase12e-creative-abc-comparison.mp4"
OUT_SHEET = ROOT / "out" / "phase12e" / "contact-sheets" / "abc-comparison-contact-sheet.webp"
TMP_DIR = ROOT / "out" / "phase12e" / "tmp-abc"
TMP_DIR.mkdir(parents=True, exist_ok=True)
OUT_MP4.parent.mkdir(parents=True, exist_ok=True)
OUT_SHEET.parent.mkdir(parents=True, exist_ok=True)

VIDEO_A = ROOT / "out" / "review" / "phase12cd-universe-regression-preview.mp4"
VIDEO_B = ROOT / "out" / "review" / "phase12-C-hybrid-preview.mp4"
VIDEO_C = ROOT / "out" / "cosmic-phase12e-universe-recovery" / "preview.mp4"


def run(cmd):
    subprocess.run(cmd, check=True)


def main():
    # Match Hook + Sunlight (0..13.0s) plus Payoff (last 7.8s) across A, B, C (20.8s total)
    filter_complex = ";".join([
        # Stream 0 (A): [0..13.0] + [36.2..44.03]
        "[0:v]trim=start=0:end=13.0,setpts=PTS-STARTPTS[a0]",
        "[0:v]trim=start=36.2:end=44.03,setpts=PTS-STARTPTS[a1]",
        "[a0][a1]concat=n=2:v=1:a=0,fps=30,scale=360:640,pad=360:684:0:44:#07111E,"
        "drawtext=text='A - 12C Declarative':x=(w-text_w)/2:y=12:fontsize=20:fontcolor=#9CB6CC[va]",

        # Stream 1 (B): [0..13.0] + [38.1..45.93]
        "[1:v]trim=start=0:end=13.0,setpts=PTS-STARTPTS[b0]",
        "[1:v]trim=start=38.1:end=45.93,setpts=PTS-STARTPTS[b1]",
        "[b0][b1]concat=n=2:v=1:a=0,fps=30,scale=360:640,pad=360:684:0:44:#07111E,"
        "drawtext=text='B - 12B Hybrid C Ref':x=(w-text_w)/2:y=12:fontsize=20:fontcolor=#6DE3F1[vb]",

        # Stream 2 (C): full 20.83s
        "[2:v]trim=start=0:end=20.83,setpts=PTS-STARTPTS,fps=30,scale=360:640,pad=360:684:0:44:#07111E,"
        "drawtext=text='C - 12E Recovered':x=(w-text_w)/2:y=12:fontsize=20:fontcolor=#FFD42A[vc]",

        "[va][vb][vc]hstack=inputs=3[vout]",
    ])

    run([
        "ffmpeg", "-y",
        "-i", str(VIDEO_A),
        "-i", str(VIDEO_B),
        "-i", str(VIDEO_C),
        "-filter_complex", filter_complex,
        "-map", "[vout]",
        "-map", "2:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-shortest",
        str(OUT_MP4),
    ])

    # Extract 3 key timestamps: Hook (2.8s), Sunlight (9.2s), Payoff (16.8s) vertically stacked into contact sheet
    stills = []
    for idx, ts in enumerate(["2.8", "9.2", "16.8"]):
        out_png = TMP_DIR / f"beat_{idx}.png"
        run(["ffmpeg", "-y", "-ss", ts, "-i", str(OUT_MP4), "-frames:v", "1", str(out_png)])
        stills.append(str(out_png))

    run([
        "ffmpeg", "-y",
        "-i", stills[0], "-i", stills[1], "-i", stills[2],
        "-filter_complex", "[0:v][1:v][2:v]vstack=inputs=3[grid]",
        "-map", "[grid]",
        "-c:v", "libwebp", "-quality", "88",
        str(OUT_SHEET),
    ])

    for p in TMP_DIR.glob("*"):
        p.unlink(missing_ok=True)
    TMP_DIR.rmdir()

    print(json.dumps({
        "mp4": str(OUT_MP4.relative_to(ROOT)).replace("\\", "/"),
        "mp4Bytes": OUT_MP4.stat().st_size,
        "sheet": str(OUT_SHEET.relative_to(ROOT)).replace("\\", "/"),
        "sheetBytes": OUT_SHEET.stat().st_size,
    }, indent=2))


if __name__ == "__main__":
    main()
