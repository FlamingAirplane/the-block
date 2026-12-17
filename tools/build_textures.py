"""Rebuild js/tex-d.js and js/tex-p.js from the screenshots in shots/."""
import base64, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
IDS = ["golden-edge", "cut-and-pride", "sparkles", "red-eye", "unlimited-auto", "humble-nation", "jays"]
for s in "dp":
    body = ",".join(
        f'"{i}":"data:image/webp;base64,{base64.b64encode((ROOT / "shots" / f"{i}-{s}.webp").read_bytes()).decode()}"'
        for i in IDS)
    (ROOT / f"js/tex-{s}.js").write_text(f"window.BLOCK_TEX=window.BLOCK_TEX||{{}};BLOCK_TEX.{s}={{{body}}};\n")
print("textures rebuilt")
