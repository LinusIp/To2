# Test poses for the skinned speaking-buddy rig (needs public/models/raw/speaking-buddy_rig.blend from
#   python3.13 tools/blender/speaking_buddy.py --blend).
#
#   python3.13 tools/blender/speaking_buddy_poses.py <outdir> [--eevee] [--res 900] [--poses tpose,arms_down,...]
#
# Every pose is written as rotations about WORLD axes in the rest (T-pose) frame, in degrees, per bone:
#   +X = his left, -Y = his front, +Z = up (Blender). A child's rotation is applied in its parent's posed frame
#   (the usual local-rotation convention), so the same "curl" value on each finger joint rolls the finger up.
# POSES is also the reference table for the animation agent (docs/plan/speaking/model-report.md).
import bpy, math, os, sys
from mathutils import Matrix, Vector as V, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
R = math.radians
FING = ("Index", "Middle", "Ring", "Pinky")


def curl(side, c1, c2, c3, which=FING):
    """Fingers roll toward the palm (the palm faces down in the T-pose): right hand about -Y, left about +Y."""
    s = 1 if side == "Left" else -1
    out = {}
    for f in which:
        out[f"{side}Hand{f}1"] = [("Y", s * c1)]
        out[f"{side}Hand{f}2"] = [("Y", s * c2)]
        out[f"{side}Hand{f}3"] = [("Y", s * c3)]
    return out


def spread(side, deg):
    """Fan the fingers in the palm plane (about Z): index toward the front, pinky toward the back."""
    s = 1 if side == "Left" else -1
    return {f"{side}Hand{f}1": [("Z", -s * deg * k)] for f, k in zip(FING, (1.0, 0.3, -0.3, -1.0))}


def thumb(side, t1, t2, t3, out=0.0):
    """Thumb folds across under the palm (about Z, toward the pinky side); `out` swings Thumb1 down / away."""
    s = 1 if side == "Left" else -1
    return {f"{side}HandThumb1": [("Z", s * t1), ("Y", s * out)], f"{side}HandThumb2": [("Z", s * t2)],
            f"{side}HandThumb3": [("Z", s * t3)]}


def arms_down(deg=75, side=None):
    d = {}
    for sd, s in (("Left", 1), ("Right", -1)):
        if side and sd != side: continue
        d[f"{sd}Arm"] = [("Y", s * deg)]
        d[f"{sd}ForeArm"] = [("Y", s * 4)]
        d[f"{sd}Hand"] = [("Y", s * 6)]
    return d


def merge(*ds):
    out = {}
    for d in ds:
        for k, v in d.items(): out.setdefault(k, []).extend(v)
    return out


FIST = lambda sd: merge(curl(sd, 85, 95, 75), thumb(sd, 25, 45, 35, out=20))
# right forearm raised beside the shoulder, palm to the learner (the hand-close-up base)
RAISED = {"RightArm": [("Y", -30)], "RightForeArm": [("Y", 110)], "RightHand": [("X", -90)]}
RELAXED_L = merge(arms_down(side="Left"), curl("Left", 8, 10, 8))
POSES = {
    "tpose": {},
    "arms_down": merge(arms_down(), curl("Left", 8, 10, 8), curl("Right", 8, 10, 8)),
    "open_hand": merge(RELAXED_L, RAISED, spread("Right", 9), thumb("Right", -30, 0, 0)),
    "fist": merge(RELAXED_L, RAISED, FIST("Right")),
    "point": merge(RELAXED_L, {"RightArm": [("Z", 80), ("Y", 12)], "RightForeArm": [("Z", 5)]},
                   curl("Right", 85, 95, 75, which=("Middle", "Ring", "Pinky")), thumb("Right", 25, 45, 35, out=20)),
    # thumb radial (Thumb1 Z -75 on the right hand), elbow 90° forward, hand roll -15°: thumb tip points 0.97 up
    "thumbs_up": merge(RELAXED_L, {"RightArm": [("Y", -75)], "RightForeArm": [("Z", 90)], "RightHand": [("X", -15)]},
                       curl("Right", 85, 95, 75), thumb("Right", -75, 0, 0)),
    # writing on the board (he faces the board = +Y, so seen from the back; chalk hand up and forward)
    "write": merge(RELAXED_L, {"RightArm": [("Z", -70), ("Y", 35)], "RightForeArm": [("Z", -35)], "RightHand": [("X", 10)]},
                   curl("Right", 55, 65, 45, which=("Middle", "Ring", "Pinky")), curl("Right", 20, 25, 10, which=("Index",)),
                   thumb("Right", 10, 10, 5)),
}
CHALK = {"write", "tpose"}   # poses that show the chalk (the others hide it so the fingers can be seen)


def apply(ao, pose):
    for pb in ao.pose.bones:
        pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = Quaternion()
    for name, rots in pose.items():
        pb = ao.pose.bones[name]
        B = pb.bone.matrix_local.to_3x3()
        W = Matrix.Identity(3)
        for ax, deg in rots: W = Matrix.Rotation(R(deg), 3, ax) @ W
        pb.rotation_quaternion = (B.inverted() @ W @ B).to_quaternion()
    bpy.context.view_layer.update()


def setup(eevee):
    sc = bpy.context.scene
    sc.render.film_transparent = True
    if eevee:
        ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
        sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in ids else "BLENDER_EEVEE_NEXT"
        sc.eevee.taa_render_samples = 16
        try:
            sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
        except TypeError:
            pass
        sc.view_settings.exposure = 0.2
        w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
        w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
        for n, e, rot, ang in (("key", 2.6, (R(50), 0, R(-35)), R(30)), ("fill", 0.9, (R(75), 0, R(25)), R(60)),
                               ("rim", 1.2, (R(60), 0, R(150)), R(10))):
            l = bpy.data.lights.new(n, "SUN"); l.energy = e; l.angle = ang
            o = bpy.data.objects.new(n, l); sc.collection.objects.link(o); o.rotation_euler = rot
    else:
        sc.render.engine = "BLENDER_WORKBENCH"
        sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"; sh.show_backface_culling = True
        sc.view_settings.view_transform = "Standard"
    cam = bpy.data.cameras.new("pc"); cam.type = "ORTHO"; cam.clip_end = 20000
    co = bpy.data.objects.new("pc", cam); sc.collection.objects.link(co); sc.camera = co
    return co


VIEWS = {  # name: (yaw of the camera around the model, target z px, ortho scale px)
    "front": (0, 390, 860), "q34": (35, 390, 860), "side": (90, 390, 860), "back": (180, 390, 860),
    "handR": (-15, None, 210), "handR2": (-60, None, 210), "face": (0, 615, 190), "face34": (30, 615, 190),
}


def render(co, path, view, res, target=None):
    sc = bpy.context.scene
    yaw, z, scale = VIEWS[view]
    if target is not None:
        t = V(target)
    else:
        t = V((0, 0, z))
    d = V((math.sin(R(yaw)), -math.cos(R(yaw)), 0))
    co.location = t + d * 4000
    co.rotation_euler = (R(90), 0, R(yaw))
    co.data.ortho_scale = scale
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main(argv):
    out = argv[0]; os.makedirs(out, exist_ok=True)
    eevee = "--eevee" in argv
    res = int(argv[argv.index("--res") + 1]) if "--res" in argv else 700
    names = argv[argv.index("--poses") + 1].split(",") if "--poses" in argv else list(POSES)
    views = argv[argv.index("--views") + 1].split(",") if "--views" in argv else ["front", "q34", "handR"]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(REPO, "public", "models", "raw", "speaking-buddy_rig.blend"))
    ao = bpy.data.objects["speaking-buddy"]
    co = setup(eevee)
    chalk = bpy.data.objects.get("chalk")
    for nm in names:
        apply(ao, POSES[nm])
        if chalk: chalk.hide_render = nm not in CHALK
        for v in views:
            tgt = None
            if v.startswith("handR"):
                pb = ao.pose.bones["RightHand"]
                tgt = ao.matrix_world @ ((pb.head + ao.pose.bones["RightHandMiddle1"].tail) / 2)
            render(co, os.path.join(out, f"pose_{nm}_{v}.png"), v, res, tgt)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    main(a)
