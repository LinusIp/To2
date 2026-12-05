# To2 — run the tripo_* pipeline WITHOUT the Blender UI (cloud container / CI / a laptop that can't take GPU load).
#
# Needs Blender 5.x as a Python module (`pip install bpy==5.1.2`, Python 3.13) or a Blender binary:
#   python tools/blender/headless.py rebuild blokbek          # raw T-pose → hinged GLB (+ hinged .blend in public/models/raw)
#   python tools/blender/headless.py portraits blokbek        # needs the .blend from `rebuild`; 4 Dec look for blokbek
#   python tools/blender/headless.py stats blokbek            # tris / non-manifold edges / bytes of the shipping GLB
#   blender -b -P tools/blender/headless.py -- rebuild blokbek   (same, with a Blender binary)
# EEVEE needs an OpenGL context: on a headless Linux box install Mesa EGL (apt: libegl1 libegl-mesa0 libgl1-mesa-dri).
# Paths: TO2_ROOT / TO2_SRC default to this checkout here (the scripts' own defaults are the owner's Windows checkout).
import os, sys, json

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
os.environ.setdefault("TO2_ROOT", REPO)
os.environ.setdefault("TO2_SRC", REPO)
import bpy  # noqa: E402

fx = {}
exec(open(os.path.join(HERE, "tripo_fix.py"), encoding="utf-8").read(), fx)


def portraits(cid):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(REPO, "public", "models", "raw", f"{cid}_hinged_v2.blend"))
    if cid == "blokbek":  # the approved 4 Dec look: warm skin (saturation), no default lights; the smile is in the GLB
        cf = {}
        exec(open(os.path.join(HERE, "blokbek_clean_face.py"), encoding="utf-8").read(), cf)
        cf["apply"](smile=False)
    return fx["render_portraits"](cid)


def main(argv):
    cmd, cid = argv[0], argv[1]
    if cmd == "rebuild":
        res = fx["rebuild"](cid, portraits=False)
    elif cmd == "portraits":
        res = portraits(cid)
    elif cmd == "stats":
        res = fx["stats"](cid)
    else:
        raise SystemExit(f"unknown command {cmd}")
    print("RESULT " + json.dumps(res, default=str))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    main(args)
