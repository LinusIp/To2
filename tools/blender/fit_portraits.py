# To2 — fit freshly rendered tutor portraits into the OLD files' boxes, so no layout moves (plain Python + Pillow).
#
#   python tools/blender/fit_portraits.py blokbek [--ref <git rev>]     (default ref: HEAD)
#
# 1) public/characters/<id>_<pose>_<frame>.png (rendered by tripo_portraits / headless.py portraits): the new figure
#    (alpha bounding box) is scaled to the height of the old file's figure and placed with the same top edge and the
#    same horizontal centre, on the old canvas size. The old PNG is read from git (<ref>), so re-running is safe.
# 2) public/ui/<id>_*.webp: the same pose, trimmed, fitted the same way into the old UI file's box,
#    saved as WebP quality 82 / alpha quality 90 (= scripts/characters-manifest.mjs).
# The characters/*.webp twins are remade by `node scripts/characters-manifest.mjs` (also part of `pnpm build`).
# Not touched: <id>_sig_* (old voxel art) and ui/<id>_board.webp (unused).
import io, os, subprocess, sys
from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
POSES = [f"{p}_{f}" for p in ("idle", "wave", "thumbs", "cheer", "point") for f in ("full", "half", "face")] + \
        ["board_full", "think1_half", "think2_half"]
UI = {"cheer_half": "cheer_half", "idle_face": "idle_face", "idle_half": "idle_half", "point_full": "point_full",
      "think1": "think1_half", "think2": "think2_half", "thumbs_half": "thumbs_half", "wave_half": "wave_half"}


def old(ref, rel):
    return Image.open(io.BytesIO(subprocess.check_output(["git", "-C", REPO, "show", f"{ref}:{rel}"]))).convert("RGBA")


def bbox(im):
    return im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()


def fit(new, ref_im):
    """new figure → ref_im's canvas, scaled to ref's figure height, same top edge and horizontal centre."""
    nb, rb = bbox(new), bbox(ref_im)
    fig = new.crop(nb)
    s = (rb[3] - rb[1]) / fig.height
    fig = fig.resize((max(1, round(fig.width * s)), rb[3] - rb[1]), Image.LANCZOS)
    out = Image.new("RGBA", ref_im.size, (0, 0, 0, 0))
    x = round((rb[0] + rb[2]) / 2 - fig.width / 2)
    out.alpha_composite(fig, (x, rb[1])) if x >= 0 and x + fig.width <= out.width else out.paste(fig, (x, rb[1]), fig)
    return out, s


def main(cid, ref="HEAD"):
    done = {}
    for pose in POSES:
        rel = f"public/characters/{cid}_{pose}.png"
        path = os.path.join(REPO, rel)
        im, s = fit(Image.open(path).convert("RGBA"), old(ref, rel))
        im.save(path, optimize=True)
        done[pose] = im
        print(f"{rel}: scale {s:.3f}")
    for ui, pose in UI.items():
        rel = f"public/ui/{cid}_{ui}.webp"
        src = done[pose]
        im, s = fit(src.crop(bbox(src)), old(ref, rel))
        im.save(os.path.join(REPO, rel), "WEBP", quality=82, alpha_quality=90, method=6)
        print(f"{rel}: scale {s:.3f}")


if __name__ == "__main__":
    a = sys.argv[1:]
    main(a[0], a[a.index("--ref") + 1] if "--ref" in a else "HEAD")
