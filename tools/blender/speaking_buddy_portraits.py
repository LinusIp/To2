# UI portraits of the skinned speaking-buddy, with the same names, sizes, lights and camera as the other tutors
# (tripo_portraits.py): public/characters/speaking-buddy_<pose>_{full 600x800, half 600x600, face 240x240}.png
# plus board_full, think1_half, think2_half. Needs public/models/raw/speaking-buddy_rig.blend
# (python3.13 tools/blender/speaking_buddy.py --blend).
#
#   python3.13 tools/blender/speaking_buddy_portraits.py [--out DIR] [--preview] [--poses idle,wave,...]
#
# --preview: Workbench, into --out (default: the scratch dir is up to you), for quick pose checks.
# He is NOT in the tutor picker: TutorPortrait only looks these files up by id. The WebP twins are made by
# `node scripts/characters-manifest.mjs` (part of `pnpm build`).
import bpy, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
os.environ.setdefault("TO2_ROOT", REPO)
R = math.radians
TP = {"__file__": os.path.join(HERE, "tripo_portraits.py")}
exec(open(TP["__file__"]).read(), TP)            # setup(), FRAMES, lights (no bpy side effects at import)
SP = {"__name__": "lib", "__file__": os.path.join(HERE, "speaking_buddy_poses.py")}
exec(open(SP["__file__"]).read(), SP)            # apply(), curl(), thumb(), spread(), arms_down(), merge()
curl, thumb, spread, arms_down, merge, apply = (SP[k] for k in ("curl", "thumb", "spread", "arms_down", "merge", "apply"))

CID = "speaking-buddy"
REL = lambda sd: curl(sd, 8, 10, 8)
IDLE = merge(arms_down(78), REL("Left"), REL("Right"))
DOWN_R = merge(arms_down(78, "Right"), REL("Right"))
DOWN_L = merge(arms_down(78, "Left"), REL("Left"))
OPEN_L = merge(spread("Left", 9), thumb("Left", -30, 0, 0))
OPEN_R = merge(spread("Right", 9), thumb("Right", -30, 0, 0))
# His LEFT arm (viewer's right) gestures; the right hand holds the chalk (shown only on the board pose).
POSES = {   # name: (bone rotations as in speaking_buddy_poses.py, mouth frame, frames)
    "idle":   (merge(IDLE, {"Head": [("Z", 4)]}), "rest", ("full", "half", "face")),
    "wave":   (merge(DOWN_R, {"LeftArm": [("Y", 5)], "LeftForeArm": [("Y", -115)], "LeftHand": [("X", -90)]}, OPEN_L,
                     {"Head": [("Z", 6), ("Y", -4)]}), "rest", ("full", "half", "face")),
    "thumbs": (merge(DOWN_R, {"LeftArm": [("Y", 75)], "LeftForeArm": [("Z", -90)], "LeftHand": [("X", -15)]},
                     curl("Left", 85, 95, 75), thumb("Left", -75, 0, 0), {"Head": [("Z", 5)]}), "rest", ("full", "half", "face")),
    "cheer":  (merge({"LeftArm": [("Y", -50)], "LeftForeArm": [("Y", -25)], "RightArm": [("Y", 50)], "RightForeArm": [("Y", 25)]},
                     OPEN_L, OPEN_R, {"Head": [("X", -6)]}), "rest", ("full", "half", "face")),
    "point":  (merge(DOWN_R, {"LeftArm": [("Z", -70), ("Y", -8)], "LeftForeArm": [("Z", -5)]},
                     curl("Left", 85, 95, 75, which=("Middle", "Ring", "Pinky")), thumb("Left", 25, 45, 35, out=20),
                     {"Head": [("Z", 4)]}), "rest", ("full", "half", "face")),
    # chalk hand up toward the board on his right, head turned to it
    "board":  (merge(DOWN_L, {"RightArm": [("Y", -25), ("Z", -15)], "RightForeArm": [("Z", 20)], "RightHand": [("X", 10)]},
                     curl("Right", 55, 65, 45, which=("Middle", "Ring", "Pinky")), curl("Right", 20, 25, 10, which=("Index",)),
                     thumb("Right", 10, 10, 5), {"Head": [("Z", -16)]}), "rest", ("full",)),
    # hand under the chin (arm angles solved for the hand centre ~2.5 cm below the chin, in front of the face)
    "think1": (merge(DOWN_R, {"LeftArm": [("Y", -10), ("Z", -90)], "LeftForeArm": [("Z", -70), ("Y", -30)], "LeftHand": [("Y", -20)]},
                     curl("Left", 60, 70, 50), thumb("Left", 10, 20, 10), {"Head": [("Y", 6), ("X", -5)]}), "rest", ("half",)),
    # scratching the head
    "think2": (merge(DOWN_R, {"LeftArm": [("Y", -40), ("Z", -20)], "LeftForeArm": [("Y", -130)], "LeftHand": [("X", -40)]},
                     curl("Left", 40, 50, 30), {"Head": [("Y", -7), ("Z", -6)]}), "rest", ("half",)),
}


def main(argv):
    preview = "--preview" in argv
    out = argv[argv.index("--out") + 1] if "--out" in argv else os.path.join(REPO, "public", "characters")
    names = argv[argv.index("--poses") + 1].split(",") if "--poses" in argv else list(POSES)
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(REPO, "public", "models", "raw", "speaking-buddy_rig.blend"))
    ao = bpy.data.objects[CID]
    co = TP["setup"](); sc = bpy.context.scene
    if preview:
        sc.render.engine = "BLENDER_WORKBENCH"
        sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"; sh.show_backface_culling = True
        sc.view_settings.view_transform = "Standard"
    elif hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 32
    ao.rotation_euler = (0, 0, R(-18))                      # same three-quarter turn as tripo_portraits
    chalk = bpy.data.objects.get("chalk")
    written = []
    for nm in names:
        rots, mouth, frames = POSES[nm]
        apply(ao, rots)
        for o in bpy.data.objects:
            if o.type != "MESH": continue
            if o.name.startswith("mouth_"): o.hide_render = o.name != f"mouth_{mouth}"
            elif o.name.startswith("lid_"): o.hide_render = True
        if chalk: chalk.hide_render = nm != "board"
        bpy.context.view_layer.update()
        head_z = (ao.matrix_world @ ao.pose.bones["Head"].head).z
        for fr in frames:
            (w, h), scale, cz = TP["FRAMES"][fr]
            sc.render.resolution_x, sc.render.resolution_y = w, h
            co.data.ortho_scale = scale
            z = cz if cz is not None else head_z + 95
            co.location = (0, -4000, z); co.rotation_euler = (R(90), 0, 0)
            p = os.path.join(out, f"{CID}_{nm}_{fr}.png")
            sc.render.filepath = p; bpy.ops.render.render(write_still=True); written.append(p)
    print("WROTE", len(written))


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
