# To2 / Buddy: the English "speaking" boy (id speaking-buddy), REBUILT from clean blocks (v2).
#
#   python3.13 tools/blender/speaking_buddy_v2.py            # → public/models/speaking-buddy.glb (+ build log JSON)
#   python3.13 tools/blender/speaking_buddy_v2.py --blend    # also save public/models/raw/speaking-buddy_rig.blend
#                                                            #   (the pose / portrait scripts open that file)
#
# Blender 5.x as the `bpy` module (pip install bpy==5.1.2, Python 3.13), headless. Report:
# docs/plan/speaking/model-v2-report.md. The Tripo source (tools/blender/sources/speaking_buddy_t1.glb) was only used to
# MEASURE proportions and pick colours: no source mesh or texture is used here.
#
# What it builds (Blender metres while building, z-up, he faces -Y; exported in stage px, 770 px per metre):
#   * ~150 clean blocks: closed boxes / extruded U-profiles with a single chamfer on every edge (no slivers, no
#     coplanar overlaps: blocks that overlap differ by ≥ 0.5 mm on every face). Each block is weighted 100 % to one
#     bone (rigid). Joints are covered by overlapping, slightly smaller child blocks (+ an elbow cube), so a bend shows
#     a voxel "corner", never a hole or stretched texture.
#   * One 1024 px atlas, painted here (numpy): each block face gets its own tile, painted in WORLD coordinates (flat
#     colour per face, quantised puff / AO gradients, quilting stitches, pockets, laces, the face). Chamfers project onto
#     the edge texels of their face's tile. glTF sampler: NEAREST magnification (crisp pixel art), mipmapped minification.
#   * The same skeleton as v1 (52 bones, same names, same joint positions; only the thumb's Thumb2/Thumb3/tip moved to
#     give it real segments), the same face nodes (mouth_rest, mouth_0..3, lid_L, lid_R under Head) and chalk +
#     chalkTip under RightHand, at the same places. Root node `speaking-buddy`, T-pose rest.
import bpy, bmesh, math, os, sys, json, struct, io
import numpy as np
from mathutils import Matrix, Vector as V

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "public", "models", "speaking-buddy.glb")
RAW = os.path.join(REPO, "public", "models", "raw")
S = 770.0                     # metres → stage px (as v1 and the other tutors)
ATLAS = 2048
PAD = 3                       # texels of edge colour around every tile (mip bleeding)
FACE_TEXEL = 0.00045          # m per texel on the face (front of the head)
MAX_BYTES = 1_300_000
LOG = {}

# ------------------------------------------------------------------ skeleton landmarks (= v1, metres)
L = dict(
    hips=(0.0, 0.020, 0.360), spine=0.420, spine1=0.500, spine2=0.580, neck=0.680, head=0.705, top=0.974,
    clav=(0.035, 0.025, 0.655), sh=(0.160, 0.028, 0.627), el=(0.272, 0.028, 0.627), wr=(0.386, 0.028, 0.627),
    knuckle=0.420, finger_zc=0.652, finger_yc=(-0.00925, 0.01625, 0.04175, 0.06725),
    finger_tip=(0.473, 0.497, 0.497, 0.481),
    # v1: Thumb1/2/3 heads 0.405 / 0.430 / 0.437, tip 0.443 (2nd/3rd segment 7 / 6 mm). v2: real segments.
    thumb=dict(y=-0.012, z=0.599, joints=(0.405, 0.424, 0.440, 0.456)),
    hip=(0.075, 0.020, 0.335), knee=(0.075, 0.015, 0.200), ankle=(0.075, 0.020, 0.085),
    ball=(0.075, -0.055, 0.030), toe=(0.075, -0.120, 0.030),
)
FINGERS = ("Index", "Middle", "Ring", "Pinky")


def finger_joints(k):
    a, t = L["knuckle"], L["finger_tip"][k]
    n = t - a
    return a, a + 0.42 * n, a + 0.74 * n, t


def bone_table():
    """name → (head, tail, parent) in metres (identical to v1 except the thumb)."""
    hx, hy, hz = L["hips"]
    T = {
        "Hips": ((0, hy, hz), (0, hy, L["spine"]), None),
        "Spine": ((0, hy, L["spine"]), (0, hy, L["spine1"]), "Hips"),
        "Spine1": ((0, hy, L["spine1"]), (0, hy, L["spine2"]), "Spine"),
        "Spine2": ((0, hy, L["spine2"]), (0, hy, L["neck"]), "Spine1"),
        "Neck": ((0, hy, L["neck"]), (0, hy, L["head"]), "Spine2"),
        "Head": ((0, hy, L["head"]), (0, hy, L["top"]), "Neck"),
    }
    for side, sg in (("Left", 1), ("Right", -1)):
        m = lambda p: (sg * p[0], p[1], p[2])
        T[side + "Shoulder"] = (m(L["clav"]), m(L["sh"]), "Spine2")
        T[side + "Arm"] = (m(L["sh"]), m(L["el"]), side + "Shoulder")
        T[side + "ForeArm"] = (m(L["el"]), m(L["wr"]), side + "Arm")
        T[side + "Hand"] = (m(L["wr"]), m((L["knuckle"], L["wr"][1], L["wr"][2] + 0.016)), side + "ForeArm")
        zc = L["finger_zc"]
        for k, nm in enumerate(FINGERS):
            js = finger_joints(k); yc = L["finger_yc"][k]
            for i in range(3):
                T[f"{side}Hand{nm}{i + 1}"] = (m((js[i], yc, zc)), m((js[i + 1], yc, zc)),
                                               f"{side}Hand{nm}{i}" if i else side + "Hand")
        th = L["thumb"]; tj = th["joints"]
        for i in range(3):
            T[f"{side}HandThumb{i + 1}"] = (m((tj[i], th["y"], th["z"])), m((tj[i + 1], th["y"], th["z"])),
                                            f"{side}HandThumb{i}" if i else side + "Hand")
        T[side + "UpLeg"] = (m(L["hip"]), m(L["knee"]), "Hips")
        T[side + "Leg"] = (m(L["knee"]), m(L["ankle"]), side + "UpLeg")
        T[side + "Foot"] = (m(L["ankle"]), m(L["ball"]), side + "Leg")
        T[side + "ToeBase"] = (m(L["ball"]), m(L["toe"]), side + "Foot")
    return T


# ------------------------------------------------------------------ palette (sRGB 0..255, picked from the source)
C = dict(
    jacket=(27, 44, 96), jacket_hi=(40, 60, 120), trim=(58, 74, 120), lining=(13, 19, 42), cuff=(20, 32, 72),
    cap=(33, 35, 72), cap_dk=(24, 25, 54), logo=(232, 228, 238),
    skin=(240, 150, 88), skin_dk=(214, 126, 72), nail=(250, 184, 136),
    hair=(32, 20, 20), hair_hi=(54, 36, 33),
    eye=(24, 15, 17), iris=(78, 46, 34), white=(250, 246, 250),
    shirt=(226, 229, 240), shirt_dk=(184, 188, 208), button=(160, 166, 190),
    trousers=(33, 29, 50), trousers_dk=(22, 19, 34), belt=(17, 15, 22), buckle=(160, 164, 180),
    shoe=(23, 38, 82), shoe_dk=(15, 25, 58), sole=(212, 208, 226), sole_dk=(150, 148, 170), lace=(196, 200, 218),
)
col = lambda k: np.array(C[k], dtype=np.float32) / 255.0

# ------------------------------------------------------------------ blocks
BLOCKS = []


def box(name, bone, kind, x, y, z, bevel=0.004, notch=None, dens=None, **kw):
    """Axis-aligned block x=(x0,x1) y=(y0,y1) z=(z0,z1). notch=(half_width, depth): an open front (U profile),
    used by the jacket bands and the cap brim cut-outs."""
    lo = np.array((x[0], y[0], z[0]), float); hi = np.array((x[1], y[1], z[1]), float)
    assert (hi - lo).min() > 0.002, name
    BLOCKS.append(dict(name=name, bone=bone, kind=kind, lo=lo, hi=hi, bevel=min(bevel, 0.22 * (hi - lo).min()),
                       notch=notch, dens=dens, kw=kw))


def X(s, a, b):
    """x range on side s (+1 = his left, -1 = his right)."""
    return (a, b) if s > 0 else (-b, -a)


def build_blocks():
    # ---------------- torso: four quilted jacket bands (open front), cores, shirt, waist
    bands = [("Hips", 0.330, 0.420, 0.142, -0.066, 0.100), ("Spine", 0.420, 0.500, 0.138, -0.062, 0.098),
             ("Spine1", 0.500, 0.580, 0.138, -0.062, 0.098), ("Spine2", 0.580, 0.668, 0.138, -0.062, 0.098)]
    for i, (bone, z0, z1, w, y0, y1) in enumerate(bands):
        box(f"band{i}", bone, "jacket", (-w, w), (y0, y1), (z0, z1), bevel=0.007, notch=(0.034, -0.042), band=(z0, z1))
        a = i % 2 == 0
        cw, cy0, cy1 = (0.126, -0.038, 0.086) if a else (0.129, -0.036, 0.089)
        box(f"core{i}", bone, "lining", (-cw, cw), (cy0, cy1), (z0 - 0.012 if i else z0 + 0.004, min(z1 + 0.012, 0.662)), bevel=0.002)
    box("shirt", "Spine1", "shirt", (-0.052, 0.052), (-0.046, 0.000), (0.428, 0.676), bevel=0.003)
    box("waist", "Hips", "waist", (-0.130, 0.130), (-0.048, 0.084), (0.300, 0.436), bevel=0.004)
    for s in (1, -1):   # pocket flaps on the hem band
        box(f"pocket{'LR'[s < 0]}", "Hips", "flap", X(s, 0.058, 0.122), (-0.074, -0.060), (0.383, 0.405), bevel=0.003)
    # collar + hood
    for s in (1, -1):
        box(f"collar{'LR'[s < 0]}", "Spine2", "jacket", X(s, 0.040, 0.118), (-0.058, 0.094), (0.655, 0.716),
            bevel=0.006, band=(0.655, 0.716))
    box("hood", "Spine2", "hood", (-0.100, 0.100), (0.070, 0.190), (0.560, 0.712), bevel=0.010, band=(0.560, 0.716))
    box("neck", "Neck", "neck", (-0.046, 0.046), (-0.020, 0.062), (0.650, 0.712), bevel=0.002)

    # ---------------- head
    box("head", "Head", "head", (-0.104, 0.104), (-0.077, 0.140), (0.700, 0.860), bevel=0.004, dens=FACE_TEXEL)
    for s in (1, -1):
        sd = "LR"[s < 0]
        box(f"ear{sd}", "Head", "skin", X(s, 0.100, 0.113), (0.006, 0.040), (0.746, 0.786), bevel=0.002)
        box(f"hairside{sd}", "Head", "hair", X(s, 0.098, 0.121), (-0.040, 0.064), (0.786, 0.854), bevel=0.004)
        box(f"sideburn{sd}", "Head", "hair", X(s, 0.094, 0.111), (-0.082, -0.028), (0.776, 0.842), bevel=0.003)
    box("hairback", "Head", "hair", (-0.122, 0.122), (0.030, 0.168), (0.722, 0.858), bevel=0.006)
    for i, (x0, x1, zb) in enumerate(((-0.118, -0.052, 0.707), (-0.040, 0.030, 0.712), (0.042, 0.112, 0.709))):
        box(f"hairtip{i}", "Head", "hair", (x0, x1), (0.098, 0.162), (zb, 0.730), bevel=0.003)
    box("fringe", "Head", "hair", (-0.110, 0.110), (-0.086, -0.040), (0.829, 0.856), bevel=0.004)
    for i, (x0, x1, zb) in enumerate(((-0.106, -0.072, 0.823), (-0.022, 0.020, 0.821), (0.062, 0.100, 0.824))):
        box(f"fringetip{i}", "Head", "hair", (x0, x1), (-0.084, -0.046), (zb, 0.832), bevel=0.002)
    # cap: crown + band + brim + raised logo
    box("crown", "Head", "cap", (-0.128, 0.128), (-0.092, 0.166), (0.856, 0.974), bevel=0.010)
    box("capband", "Head", "capband", (-0.136, 0.136), (-0.098, 0.172), (0.836, 0.870), bevel=0.006)
    box("brim", "Head", "brim", (-0.122, 0.122), (-0.198, -0.090), (0.838, 0.856), bevel=0.004)
    box("logo", "Head", "logo", (-0.034, 0.034), (-0.099, -0.088), (0.890, 0.942), bevel=0.002)

    # ---------------- arms + hands
    for s, sd in ((1, "Left"), (-1, "Right")):
        box(f"shoulder{sd}", sd + "Shoulder", "jacket", X(s, 0.104, 0.172), (-0.050, 0.104), (0.574, 0.684),
            bevel=0.010, band=(0.574, 0.684))
        for i, (a, b) in enumerate(((0.150, 0.212), (0.212, 0.276))):
            box(f"upper{sd}{i}", sd + "Arm", "sleeve", X(s, a, b), (-0.033, 0.091), (0.579, 0.675), bevel=0.008,
                band=(a, b))
        box(f"elbow{sd}", sd + "ForeArm", "lining_j", X(s, 0.246, 0.292), (-0.025, 0.083), (0.586, 0.668), bevel=0.006)
        for i, (a, b) in enumerate(((0.266, 0.318), (0.318, 0.364))):
            box(f"fore{sd}{i}", sd + "ForeArm", "sleeve", X(s, a, b), (-0.030, 0.088), (0.581, 0.673), bevel=0.008,
                band=(a, b))
        box(f"cuff{sd}", sd + "ForeArm", "cuff", X(s, 0.360, 0.390), (-0.036, 0.094), (0.575, 0.679), bevel=0.006)
        # hand: palm + 4 fingers × 3 + thumb × 3 (each phalanx overlaps its parent; children taper 0.5 mm a side)
        box(f"palm{sd}", sd + "Hand", "palm", X(s, 0.378, 0.426), (-0.024, 0.081), (0.633, 0.671), bevel=0.004)
        zc = L["finger_zc"]
        for k, f in enumerate(FINGERS):
            js = finger_joints(k); yc = L["finger_yc"][k]
            for i in range(3):
                w = 0.0215 - 0.001 * i; t = 0.0230 - 0.0012 * i
                a = js[i] - (0.010 if i == 0 else 0.006)
                b = js[i + 1] + (0.005 if i < 2 else 0.0)
                box(f"{sd}{f}{i + 1}", f"{sd}Hand{f}{i + 1}", "finger", X(s, a, b), (yc - w / 2, yc + w / 2),
                    (zc - t / 2, zc + t / 2), bevel=0.0022, tip=(i == 2), x_tip=js[3])
        th = L["thumb"]; tj = th["joints"]; ty, tz = th["y"], th["z"]
        box(f"{sd}Thumb1", sd + "HandThumb1", "finger", X(s, 0.392, 0.428), (ty - 0.014, ty + 0.014), (tz - 0.014, 0.640),
            bevel=0.003)
        box(f"{sd}Thumb2", sd + "HandThumb2", "finger", X(s, tj[1] - 0.008, tj[2] + 0.004), (ty - 0.0105, ty + 0.0105),
            (tz - 0.011, tz + 0.011), bevel=0.0022)
        box(f"{sd}Thumb3", sd + "HandThumb3", "finger", X(s, tj[2] - 0.006, tj[3]), (ty - 0.0095, ty + 0.0095),
            (tz - 0.010, tz + 0.010), bevel=0.0022, tip=True, x_tip=tj[3], thumb=True)

    # ---------------- legs + sneakers
    for s, sd in ((1, "Left"), (-1, "Right")):
        box(f"thigh{sd}", sd + "UpLeg", "trousers", X(s, 0.016, 0.134), (-0.036, 0.076), (0.186, 0.330), bevel=0.005)
        box(f"cargo{sd}", sd + "UpLeg", "cargo", X(s, 0.133, 0.145), (-0.012, 0.052), (0.206, 0.272), bevel=0.003)
        box(f"shin{sd}", sd + "Leg", "trousers", X(s, 0.021, 0.129), (-0.031, 0.071), (0.098, 0.206), bevel=0.005)
        box(f"collarS{sd}", sd + "Foot", "shoecollar", X(s, 0.017, 0.133), (-0.030, 0.092), (0.060, 0.122), bevel=0.006)
        box(f"upper{sd}", sd + "Foot", "shoe", X(s, 0.012, 0.146), (-0.058, 0.097), (0.020, 0.090), bevel=0.007)
        box(f"toe{sd}", sd + "ToeBase", "toe", X(s, 0.0135, 0.1445), (-0.118, -0.050), (0.022, 0.068), bevel=0.008)
        box(f"soleH{sd}", sd + "Foot", "sole", X(s, 0.008, 0.150), (-0.056, 0.103), (0.000, 0.026), bevel=0.004)
        box(f"soleT{sd}", sd + "ToeBase", "sole", X(s, 0.008, 0.150), (-0.125, -0.056), (0.000, 0.026), bevel=0.004)


# ------------------------------------------------------------------ geometry
def block_mesh(b):
    """Closed bmesh of one block: box (or U profile extruded along z), every edge chamfered once."""
    bm = bmesh.new()
    (x0, y0, z0), (x1, y1, z1) = b["lo"], b["hi"]
    if b["notch"]:
        nw, nd = b["notch"]               # open front: |x| < nw for y < nd
        prof = [(x0, y0), (-nw, y0), (-nw, nd), (nw, nd), (nw, y0), (x1, y0), (x1, y1), (x0, y1)]
    else:
        prof = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    bot = [bm.verts.new((px, py, z0)) for px, py in prof]
    top = [bm.verts.new((px, py, z1)) for px, py in prof]
    n = len(prof)
    bm.faces.new(bot[::-1]); bm.faces.new(top)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=b["bevel"], offset_type="OFFSET", segments=1,
                    profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


DIRS = {  # dir: (normal axis, sign, U axis, U sign, V axis, V sign)
    "-Y": (1, -1, 0, 1, 2, 1), "+Y": (1, 1, 0, -1, 2, 1),
    "+X": (0, 1, 1, 1, 2, 1), "-X": (0, -1, 1, -1, 2, 1),
    "+Z": (2, 1, 0, 1, 1, 1), "-Z": (2, -1, 0, 1, 1, -1),
}


def face_dir(n):
    a = int(np.argmax(np.abs(n)))
    return ("+" if n[a] > 0 else "-") + "XYZ"[a]


# ------------------------------------------------------------------ atlas: tiles
class Tile:
    __slots__ = ("b", "d", "w", "h", "x", "y", "t", "u0", "v0")


def plan_tiles(texel):
    tiles = []
    for b in BLOCKS:
        t = b["dens"] or texel
        if b["kind"] in ("finger", "palm"): t = min(t, 0.0011)
        if b["kind"] in ("lining", "lining_j"): t = t * 3          # inner blocks: only seen through a bent joint
        ext = b["hi"] - b["lo"]
        for d, (na, sg, ua, us, va, vs) in DIRS.items():
            if b["kind"] == "head" and d != "-Y": t_ = texel
            else: t_ = t
            tl = Tile(); tl.b = b; tl.d = d; tl.t = t_
            tl.w = max(2, int(math.ceil(ext[ua] / t_))); tl.h = max(2, int(math.ceil(ext[va] / t_)))
            tiles.append(tl)
    return tiles


def pack(tiles):
    """Shelf packing, tallest first. Returns True when everything fits in ATLAS×ATLAS."""
    order = sorted(tiles, key=lambda t: -t.h)
    x = y = sh = 0
    for t in order:
        W, H = t.w + 2 * PAD, t.h + 2 * PAD
        if x + W > ATLAS:
            x = 0; y += sh; sh = 0
        if y + H > ATLAS: return False
        t.x, t.y = x + PAD, y + PAD
        x += W; sh = max(sh, H)
    return True


# ------------------------------------------------------------------ atlas: painting (in world coordinates)
def qz(f, step=0.035):
    """quantise a shading factor: flat pixel-art steps instead of a smooth ramp"""
    return np.round(f / step) * step


def world_grid(tl):
    """World coordinates (x, y, z arrays of shape h×w) of the texel centres of a tile, row 0 = low V."""
    b = tl.b; na, sg, ua, us, va, vs = DIRS[tl.d]
    lo, hi = b["lo"], b["hi"]
    u = np.linspace(0, 1, tl.w); v = np.linspace(0, 1, tl.h)    # = the UV mapping in assemble()
    U, Vv = np.meshgrid(u, v)
    P = [None, None, None]
    P[ua] = lo[ua] + (U if us > 0 else 1 - U) * (hi[ua] - lo[ua])
    P[va] = lo[va] + (Vv if vs > 0 else 1 - Vv) * (hi[va] - lo[va])
    P[na] = np.full_like(U, hi[na] if sg > 0 else lo[na])
    return P


def rect(img, P, x=None, y=None, z=None, c=None, ax=None):
    """paint colour c where the world coordinates fall in the given ranges"""
    m = np.ones(P[0].shape, bool)
    for a, r in ((0, x), (1, y), (2, z)):
        if r is not None: m &= (P[a] >= r[0]) & (P[a] < r[1])
    if ax is not None: m &= ax
    img[m] = c
    return m


def edge_px(tl, n=1):
    """mask of the outer n texels of a tile (the chamfer lands there)"""
    m = np.zeros((tl.h, tl.w), bool)
    m[:n, :] = m[-n:, :] = True; m[:, :n] = m[:, -n:] = True
    return m


def paint(tl):
    b, d = tl.b, tl.d
    k = b["kind"]; kw = b["kw"]
    P = world_grid(tl)
    x, y, z = P
    h, w = tl.h, tl.w
    img = np.zeros((h, w, 3), np.float32)
    side = d in ("+X", "-X", "+Y", "-Y")
    lo, hi = b["lo"], b["hi"]
    tz = (z - lo[2]) / max(1e-6, hi[2] - lo[2])          # 0 at the bottom of the block, 1 at the top
    ao = np.where(d == "-Z", 0.78, np.where(d == "+Z", 1.04, 1.0))

    def base(c, grad=0.08):
        img[:] = col(c)
        f = ao * (1 - grad + grad * tz) if side else np.full((h, w), float(ao))
        img[:] *= qz(f)[..., None]

    if k in ("jacket", "hood"):
        base("jacket", 0.0)
        z0, z1 = kw["band"]
        t = np.clip((z - z0) / (z1 - z0), 0, 1)
        puff = 1.0 - 0.30 * (2 * t - 1) ** 2                 # puffed in the middle of the band, tucked at the seams
        if side: img *= qz(puff * 1.04)[..., None]
        elif d == "-Z": img *= 0.75
        if side:
            st = (z - z0 < 0.0024) | (z1 - z < 0.0024)        # stitch line at each seam
            img[st] = col("jacket") * 0.55
        if k == "jacket" and b["notch"] and d == "-Y":
            nw = b["notch"][0]
            rect(img, P, x=(-nw, nw), c=col("lining"))
            for s in (1, -1):                                  # zip tape along the open front
                rect(img, P, x=(nw, nw + 0.007) if s > 0 else (-nw - 0.007, -nw), c=col("trim") * 0.95)
        if k == "hood" and d == "+Z":
            rect(img, P, x=(-0.080, 0.080), y=(0.080, 0.170), c=col("lining"))
        if k == "hood" and d in ("+Y", "+Z"):
            rect(img, P, x=(-0.0012, 0.0012), c=col("jacket") * 0.5)                  # centre seam
    elif k == "sleeve":
        base("jacket", 0.0)
        a, bb = kw["band"]
        ax_ = np.abs(x)
        t = np.clip((ax_ - a) / (bb - a), 0, 1)
        if d in ("+X", "-X"):
            img *= 0.62                                       # band ends: only seen as the groove
        else:
            puff = 1.0 - 0.30 * (2 * t - 1) ** 2
            img *= qz(puff * (1.04 if d != "-Z" else 0.80) * (1.0 if d != "+Z" else 1.05))[..., None]
            st = (ax_ - a < 0.0024) | (bb - ax_ < 0.0024)
            img[st] = col("jacket") * 0.55
    elif k == "cuff":
        base("cuff", 0.0)
        if d in ("+X", "-X"):
            img[:] = col("cuff") * 0.9
            inner = (np.abs(y - 0.029) < 0.050) & (np.abs(z - 0.627) < 0.043)
            img[inner] = col("lining")
        else:
            other = z if d in ("-Y", "+Y") else y              # ribs run along the arm
            rib = (np.floor(other / 0.006) % 2) == 0
            img[rib] *= 0.78
            if d == "-Z": img *= 0.8
    elif k in ("lining", "lining_j"):
        base("lining" if k == "lining" else "jacket", 0.0)
        if k == "lining_j": img *= 0.7
    elif k == "shirt":
        base("shirt", 0.10)
        if d == "-Y":
            for zz in (0.470, 0.525, 0.580, 0.635):
                rect(img, P, x=(-0.0022, 0.0022), z=(zz, zz + 0.0045), c=col("button"))
            sh_ = (np.abs(x) > 0.026)                         # the jacket's shadow at the open edges
            img[sh_] *= 0.82
            img[np.abs(x) > 0.031] *= 0.85
            rect(img, P, x=(-0.0007, 0.0007), z=(0.43, 0.676), c=col("shirt_dk"))   # placket line
    elif k == "waist":
        base("trousers", 0.0)
        if side:
            rect(img, P, z=(0.404, 0.426), c=col("belt"))
            if d == "-Y":
                rect(img, P, x=(-0.013, 0.013), z=(0.402, 0.428), c=col("buckle"))
                rect(img, P, x=(-0.008, 0.008), z=(0.408, 0.422), c=col("belt"))
                rect(img, P, x=(-0.0012, 0.0012), z=(0.300, 0.402), c=col("trousers_dk"))   # fly seam
    elif k == "flap":
        base("jacket", 0.0)
        img *= 0.92
        if d == "-Y":
            img[edge_px(tl, 1)] = col("jacket") * 0.55
    elif k in ("trousers", "cargo"):
        base("trousers", 0.10)
        if k == "trousers" and d in ("+X", "-X"):
            rect(img, P, y=(0.019, 0.021), c=col("trousers_dk"))                     # side seam
        if k == "trousers" and d == "-Y" and b["bone"].endswith("Leg") and not b["bone"].endswith("UpLeg"):
            rect(img, P, z=(0.098, 0.106), c=col("trousers_dk"))                     # hem fold
        if k == "cargo":
            img[:] = col("trousers") * 1.18 * ao
            if d in ("+X", "-X"):
                rect(img, P, z=(0.256, 0.259), c=col("trousers_dk"))                 # flap edge
                rect(img, P, y=(0.016, 0.024), z=(0.247, 0.255), c=col("button"))     # snap
                img[edge_px(tl, 1)] = col("trousers_dk")
    elif k == "neck":
        base("skin_dk", 0.0)
        img *= 0.82                                            # always in the collar's shadow
    elif k in ("skin", "palm", "finger", "head"):
        base("skin", 0.0)
        if k != "head" and d == "-Z": img[:] = col("skin") * 0.96      # palm side a touch lighter than shading
        if k == "finger" and kw.get("tip"):          # nail: back of the hand is up (+Z), the thumb's nail faces front
            thumb = kw.get("thumb", False)
            if d == ("-Y" if thumb else "+Z"):
                near_tip = np.abs(np.abs(x) - (abs(kw["x_tip"]) - 0.0065)) < 0.0045
                a_ = 2 if thumb else 1
                mid = np.abs(P[a_] - (lo[a_] + hi[a_]) / 2) < (hi[a_] - lo[a_]) * 0.28
                img[near_tip & mid] = col("nail")
        if k == "head" and d == "-Y":
            paint_face(img, P)
        if k == "head" and d in ("+X", "-X"):
            rect(img, P, z=(0.826, 0.860), c=col("skin_dk"))                         # under the hair
    elif k == "hair":
        base("hair", 0.0)
        if side:
            hi_ = (np.floor((x if d in ("-Y", "+Y") else y) / 0.009) % 3 == 0) & (z > lo[2] + 0.4 * (hi[2] - lo[2]))
            img[hi_] = col("hair_hi")                          # a few lighter strands (regular, not noise)
        if d == "+Z": img[:] = col("hair_hi")
    elif k in ("cap", "capband", "brim"):
        base("cap", 0.06)
        if k == "capband" and side: img[:] = col("cap_dk") * qz(0.92 + 0.12 * tz)[..., None]
        if k == "brim":
            img[:] = col("cap_dk") * (1.05 if d == "+Z" else 0.7 if d == "-Z" else 0.9)
            if d == "+Z":
                rect(img, P, y=(-0.193, -0.190), c=col("cap") * 1.15)                # stitched brim edge
        if k == "cap" and d == "+Z":
            rect(img, P, x=(-0.0007, 0.0007), c=col("cap_dk"))
            rect(img, P, y=(0.036, 0.038), c=col("cap_dk"))
            rect(img, P, x=(-0.008, 0.008), y=(0.029, 0.045), c=col("cap_dk") * 0.8)   # button
        if k == "cap" and d == "+Y":
            rect(img, P, x=(-0.030, 0.030), z=(0.856, 0.880), c=col("lining"))      # snapback opening
            rect(img, P, x=(-0.034, 0.034), z=(0.858, 0.864), c=col("cap_dk"))      # strap
            rect(img, P, x=(-0.005, 0.005), z=(0.857, 0.865), c=col("buckle"))
    elif k == "logo":
        img[:] = col("logo") * (0.85 if d != "-Y" else 1.0)
        if d == "-Y":
            rect(img, P, x=(-0.016, 0.016), z=(0.907, 0.925), c=col("cap_dk"))
    elif k in ("shoe", "toe", "shoecollar"):
        base("shoe", 0.10)
        if k == "shoe" and side:
            if d in ("+X", "-X"):
                rect(img, P, y=(0.050, 0.080), z=(0.034, 0.066), c=col("sole") * 0.95)   # side patch
                rect(img, P, y=(0.080, 0.097), z=(0.020, 0.090), c=col("shoe_dk"))      # heel tab
            if d == "+Y": rect(img, P, x=((lo[0] + hi[0]) / 2 - 0.012, (lo[0] + hi[0]) / 2 + 0.012), c=col("shoe_dk"))
        if k == "shoe" and d == "+Z":
            for yy in np.arange(-0.056, -0.030, 0.008):
                rect(img, P, x=(lo[0] + 0.030, hi[0] - 0.030), y=(yy, yy + 0.004), c=col("lace"))
        if k == "toe":
            if d == "+Z":
                for yy in np.arange(-0.066, -0.048, 0.008):
                    rect(img, P, x=(lo[0] + 0.032, hi[0] - 0.032), y=(yy, yy + 0.004), c=col("lace"))
                rect(img, P, y=(-0.118, -0.090), c=col("shoe") * 1.15)                # toe cap
            if side: rect(img, P, z=(0.022, 0.040), c=col("sole") * 0.95)              # toe-cap foxing
        if k == "shoecollar":
            if d == "+Z":
                img[:] = col("lining")
                img[edge_px(tl, 2)] = col("shoe_dk")
            elif side:
                rect(img, P, z=(0.112, 0.122), c=col("shoe_dk"))
                if d == "-Y": rect(img, P, x=((lo[0] + hi[0]) / 2 - 0.022, (lo[0] + hi[0]) / 2 + 0.022), c=col("lace") * 0.9)  # tongue
    elif k == "sole":
        base("sole", 0.0)
        if side:
            rect(img, P, z=(0.0, 0.006), c=col("sole_dk"))
            rect(img, P, z=(0.022, 0.026), c=col("sole") * 0.85)
        if d == "-Z": img[:] = col("sole_dk") * 0.8
    else:
        raise ValueError(k)
    return np.clip(img, 0, 1)


EYE = dict(white=(0.057, 0.073), pupil=(0.032, 0.057), z=(0.764, 0.806), brow=(0.813, 0.821))


def paint_face(img, P):
    """Pixel-art face on the front of the head block (world coords). Mirror-symmetric eyes: white on the outer side,
    dark pupil with a lighter iris row and a white highlight, brows. No seam, no noise; the mouth is a separate quad."""
    x, y, z = P
    ax_ = np.abs(x)
    rect(img, P, z=(0.700, 0.706), c=col("skin") * 0.9)            # under the jaw (collar shadow)
    rect(img, P, z=(0.826, 0.860), c=col("skin_dk"))                # shadow under the fringe
    zz = EYE["z"]
    rect(img, P, z=zz, ax=(ax_ >= EYE["white"][0]) & (ax_ < EYE["white"][1]), c=col("white"))
    rect(img, P, z=zz, ax=(ax_ >= EYE["pupil"][0]) & (ax_ < EYE["pupil"][1]), c=col("eye"))
    rect(img, P, z=(zz[0], zz[0] + 0.010), ax=(ax_ >= EYE["pupil"][0]) & (ax_ < EYE["pupil"][1]), c=col("iris"))
    rect(img, P, z=(0.793, 0.801), ax=(ax_ >= 0.047) & (ax_ < 0.054), c=col("white"))       # highlight
    rect(img, P, z=(0.783, 0.787), ax=(ax_ >= 0.037) & (ax_ < 0.041), c=col("white") * 0.9)  # small second glint
    b0, b1 = EYE["brow"]
    rect(img, P, z=(b0, b1), ax=(ax_ >= 0.030) & (ax_ < 0.075), c=col("hair"))
    rect(img, P, z=(b0 - 0.003, b0), ax=(ax_ >= 0.062) & (ax_ < 0.075), c=col("hair"))       # outer end a step down


def build_atlas():
    area = sum(2 * ((b["hi"] - b["lo"])[0] * (b["hi"] - b["lo"])[1] + (b["hi"] - b["lo"])[1] * (b["hi"] - b["lo"])[2]
                    + (b["hi"] - b["lo"])[0] * (b["hi"] - b["lo"])[2]) for b in BLOCKS)
    texel = 0.0009
    while True:
        tiles = plan_tiles(texel)
        if pack(tiles): break
        texel *= 1.04
    LOG["atlas"] = {"px": ATLAS, "texel_mm": round(texel * 1000, 3), "face_texel_mm": FACE_TEXEL * 1000,
                    "tiles": len(tiles), "surface_m2": round(area, 3)}
    A = np.zeros((ATLAS, ATLAS, 3), np.float32)
    A[:] = col("jacket") * 0.5
    for tl in tiles:
        im = paint(tl)
        # edge-extend into the padding (no mip bleeding from neighbours)
        imp = np.pad(im, ((PAD, PAD), (PAD, PAD), (0, 0)), mode="edge")
        A[tl.y - PAD:tl.y + tl.h + PAD, tl.x - PAD:tl.x + tl.w + PAD] = imp
    return tiles, A


# ------------------------------------------------------------------ mesh assembly
def assemble(tiles):
    by = {(id(t.b), t.d): t for t in tiles}
    me = bpy.data.meshes.new("buddy")
    big = bmesh.new()
    uvl = big.loops.layers.uv.new("UV")
    bones = sorted({b["bone"] for b in BLOCKS})
    dl = big.verts.layers.deform.verify()
    gidx = {n: i for i, n in enumerate(bones)}
    for b in BLOCKS:
        bm = block_mesh(b)
        vmap = {}
        for v in bm.verts:
            nv = big.verts.new(v.co); nv[dl][gidx[b["bone"]]] = 1.0; vmap[v] = nv
        for f in bm.faces:
            nf = big.faces.new([vmap[v] for v in f.verts])
            d = face_dir(np.array(f.normal))
            tl = by[(id(b), d)]
            na, sg, ua, us, va, vs = DIRS[d]
            lo, hi = b["lo"], b["hi"]
            for lp, ol in zip(nf.loops, f.loops):
                p = ol.vert.co
                fu = (p[ua] - lo[ua]) / (hi[ua] - lo[ua]); fv = (p[va] - lo[va]) / (hi[va] - lo[va])
                if us < 0: fu = 1 - fu
                if vs < 0: fv = 1 - fv
                fu = min(max(fu, 0.0), 1.0); fv = min(max(fv, 0.0), 1.0)
                # keep half a texel inside the tile (chamfers sample the edge texels exactly)
                tu = tl.x + 0.5 + fu * (tl.w - 1); tv = tl.y + 0.5 + fv * (tl.h - 1)
                lp[uvl].uv = (tu / ATLAS, tv / ATLAS)
        bm.free()
    big.to_mesh(me); big.free()
    for p in me.polygons: p.use_smooth = False
    ob = bpy.data.objects.new("buddy", me)
    bpy.context.scene.collection.objects.link(ob)
    for n in bones: ob.vertex_groups.new(name=n)
    return ob


def atlas_image(A):
    img = bpy.data.images.new("buddy_atlas", ATLAS, ATLAS, alpha=False)
    rgba = np.ones((ATLAS, ATLAS, 4), np.float32); rgba[..., :3] = A
    img.pixels.foreach_set(rgba.ravel()); img.update()
    img.file_format = "PNG"
    from PIL import Image as PImage
    pim = PImage.fromarray((A[::-1] * 255 + 0.5).astype(np.uint8), "RGB")
    os.makedirs(RAW, exist_ok=True)
    pim.save(os.path.join(RAW, "speaking-buddy_v2_atlas.png"))
    buf = io.BytesIO()
    pim.quantize(colors=256, method=PImage.Quantize.MEDIANCUT, dither=PImage.Dither.NONE).save(buf, "PNG", optimize=True)
    LOG["atlas"]["png_bytes"] = len(buf.getvalue())
    PNG["buddy_atlas"] = buf.getvalue()
    img.pack()
    return img


def material(name, img, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; t.interpolation = "Closest"
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if name.startswith("mouth_"): nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough
    return m


# ------------------------------------------------------------------ face parts + chalk
PNG = {}   # image name → PNG bytes written into the GLB by finalize_glb


def _tex(name, arr):
    """arr: h×w×4 float, row 0 = TOP (as drawn)"""
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(arr[::-1].ravel()); img.update(); img.pack()
    from PIL import Image as PImage
    buf = io.BytesIO(); PImage.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(buf, "PNG", optimize=True)
    PNG[name] = buf.getvalue()
    return img


MOUTH = dict(x=(-0.032, 0.032), z=(0.716, 0.748))   # quad (m); frames are drawn at 1 mm per pixel → 64 × 32


def mouth_frames():
    W, H = 64, 32
    ink = (*col("eye"), 1.0); white = (*col("white"), 1.0); deep = (0.33, 0.08, 0.10, 1.0)
    tongue = (0.86, 0.42, 0.42, 1.0); lip = (0.90, 0.48, 0.42, 1.0)

    def blank(): return np.zeros((H, W, 4), np.float32)

    def R(f, x0, x1, z0, z1, c):
        """x in mm from the centre, z in mm from the quad bottom (716 mm)"""
        f[H - z1:H - z0, 32 + x0:32 + x1] = c

    rest = blank()   # the friendly grin (like the source): ink outline, white teeth, pink lip under it
    R(rest, -20, 20, 15, 18, ink); R(rest, -20, 20, 21, 23, ink)
    for s in (1, -1):
        a, b = (20, 25) if s > 0 else (-25, -20); R(rest, a, b, 18, 24, ink)
        a, b = (25, 29) if s > 0 else (-29, -25); R(rest, a, b, 22, 26, ink)
    R(rest, -20, 20, 18, 21, white)
    R(rest, -10, 10, 12, 15, lip)
    f0 = blank(); R(f0, -17, 17, 17, 20, ink); R(f0, 17, 21, 19, 22, ink); R(f0, -21, -17, 19, 22, ink)
    f1 = blank(); R(f1, -14, 14, 12, 23, ink); R(f1, -12, 12, 14, 21, deep); R(f1, -12, 12, 19, 21, white)
    def open_(hw, z0, z1):
        f = blank(); R(f, -hw, hw, z0, z1, ink); R(f, -hw + 2, hw - 2, z0 + 2, z1 - 2, deep)
        R(f, -hw + 2, hw - 2, z1 - 5, z1 - 2, white); R(f, -hw + 4, hw - 4, z0 + 2, z0 + 5, tongue)
        return f
    f2 = open_(17, 8, 25); f3 = open_(21, 4, 28)
    return [f0, f1, f2, f3, rest]


def _quad(name, x0, x1, z0, z1, y, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UV")
    for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[i].uv = (u, v)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def _box(name, bx, mat):
    """box x0,x1,y0,y1,z0,z1 (y0 = front): the front shows the whole texture, the other faces one skin texel"""
    x0, x1, y0, y1, z0, z1 = bx
    vs = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
    fs = [(0, 1, 2, 3), (5, 4, 7, 6), (4, 0, 3, 7), (1, 5, 6, 2), (3, 2, 6, 7), (4, 5, 1, 0)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs)
    uv = me.uv_layers.new(name="UV")
    for pl in me.polygons:
        for k, li in enumerate(pl.loop_indices):
            uv.data[li].uv = [(0, 0), (1, 0), (1, 1), (0, 1)][k] if pl.index == 0 else (0.03, 0.03)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def face_parts():
    y_face = BLOCK["head"]["lo"][1]
    obs = []
    for k, f in enumerate(mouth_frames()):
        nm = f"mouth_{k}" if k < 4 else "mouth_rest"
        yq = y_face - 0.0008 - 0.0002 * (k + 1)
        obs.append(_quad(nm, *MOUTH["x"], *MOUTH["z"], yq, material(nm + "_mat", _tex(nm + "_tex", f), 0.9)))
    lid = np.ones((16, 16, 4), np.float32); lid[..., :3] = col("skin")
    lid[9:11, 1:15, :3] = col("eye")                     # the closed-eye line (60 % down, like the other tutors)
    limg = _tex("lid_tex", lid)
    for side, sg in (("L", -1), ("R", 1)):
        # lid_L = screen-left when he faces the learner = the character's RIGHT eye (x < 0), as in v1
        x0, x1 = (EYE["pupil"][0] - 0.0025, EYE["white"][1] + 0.0025)
        xs = (x0, x1) if sg > 0 else (-x1, -x0)
        bx = (xs[0], xs[1], y_face - 0.0025, y_face + 0.003, EYE["z"][0] - 0.0025, EYE["z"][1] + 0.0025)
        obs.append(_box(f"lid_{side}", bx, material(f"lid_{side}_mat", limg, 0.9)))
    return obs


def chalk_piece():
    """= v1: a stick of chalk pinched between the right thumb and index; chalkTip at its writing end."""
    r, ln = 0.0078, 0.047
    x0 = -(0.443 - 0.018); x1 = x0 - ln
    y, z = -0.010, 0.6245
    me = bpy.data.meshes.new("chalk"); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r, radius2=r, depth=ln)
    bm.transform(Matrix.Translation(V(((x0 + x1) / 2, y, z))) @ Matrix.Rotation(math.radians(90), 4, "Y"))
    bm.to_mesh(me); bm.free()
    mat = bpy.data.materials.new("chalk_mat"); mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.90, 0.88, 0.82, 1)
    b.inputs["Roughness"].default_value = 0.95
    me.materials.append(mat)
    ob = bpy.data.objects.new("chalk", me); bpy.context.scene.collection.objects.link(ob)
    tip = bpy.data.objects.new("chalkTip", None); bpy.context.scene.collection.objects.link(tip)
    tip.location = (x1, y, z)
    return ob, tip


# ------------------------------------------------------------------ armature
def make_armature():
    arm = bpy.data.armatures.new("rig"); ao = bpy.data.objects.new("speaking-buddy", arm)
    bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao; ao.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    T = bone_table(); eb = {}
    for nm, (h, t, par) in T.items():
        b = arm.edit_bones.new(nm); b.head = V(h) * S; b.tail = V(t) * S; eb[nm] = b
    for nm, (h, t, par) in T.items():
        b = eb[nm]
        if par: b.parent = eb[par]; b.use_connect = False
        d = (b.tail - b.head).normalized()
        b.align_roll(V((0, 0, 1)) if abs(d.y) > 0.7 else V((0, -1, 0)))
    bpy.ops.object.mode_set(mode="OBJECT")
    return ao, T


# ------------------------------------------------------------------ checks
def check_blocks():
    """Every block closed + manifold; no two overlapping blocks with coplanar parallel faces (z-fighting)."""
    bad = []
    for b in BLOCKS:
        bm = block_mesh(b)
        if any(not e.is_manifold for e in bm.edges): bad.append(("non-manifold", b["name"]))
        if any(f.calc_area() < 1e-9 for f in bm.faces): bad.append(("sliver", b["name"]))
        bm.free()
    zf = []
    tol = 0.00035
    for i, a in enumerate(BLOCKS):
        for b in BLOCKS[i + 1:]:
            ov = np.minimum(a["hi"], b["hi"]) - np.maximum(a["lo"], b["lo"])
            for ax in range(3):
                o = [k for k in range(3) if k != ax]
                if ov[o[0]] <= 0.001 or ov[o[1]] <= 0.001: continue
                for pa in (a["lo"][ax], a["hi"][ax]):
                    for pb in (b["lo"][ax], b["hi"][ax]):
                        # same-facing faces in one plane = z-fight; opposite-facing touching faces are hidden inside
                        facing_same = (pa == a["lo"][ax]) == (pb == b["lo"][ax])
                        if abs(pa - pb) < tol and facing_same:
                            zf.append((a["name"], b["name"], "xyz"[ax], round(pa, 4)))
    return bad, zf


# ------------------------------------------------------------------ export
def export(ao, objs):
    sel = [ao] + objs
    for o in bpy.data.objects: o.select_set(o in sel)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format="GLB", export_animations=False,
                              export_image_format="AUTO", export_yup=True,
                              export_skins=True, export_all_influences=False, export_def_bones=False,
                              export_rest_position_armature=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=14, export_draco_texcoord_quantization=14,
                              export_draco_normal_quantization=10, export_draco_generic_quantization=12)
    return OUT


def finalize_glb(path):
    """Put the 256-colour atlas and the pixel-art frames in as PNG, NEAREST magnification everywhere (pixel art),
    mipmapped minification for the atlas, alphaMode MASK on the mouth frames. Rebuilds the BIN chunk."""
    b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + jl])
    o = 20 + jl; bl = struct.unpack("<I", b[o:o + 4])[0]; binc = b[o + 8:o + 8 + bl]
    views = [binc[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]] for v in j["bufferViews"]]
    done = []
    for im in j["images"]:
        if im.get("name") in PNG:
            views[im["bufferView"]] = PNG[im["name"]]; im["mimeType"] = "image/png"; done.append(im["name"])
    j["samplers"] = [{"magFilter": 9728, "minFilter": 9987},                                   # atlas
                     {"magFilter": 9728, "minFilter": 9728, "wrapS": 33071, "wrapT": 33071}]   # face frames
    for m in j["materials"]:
        bc = m.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if bc is not None:
            j["textures"][bc["index"]]["sampler"] = 1 if m["name"].startswith(("mouth_", "lid_")) else 0
        if m["name"].startswith("mouth_"):
            m["alphaMode"] = "MASK"; m["alphaCutoff"] = 0.5
        else:
            m.pop("alphaMode", None); m.pop("alphaCutoff", None)
    out = bytearray()
    for v, data in zip(j["bufferViews"], views):
        while len(out) % 4: out.append(0)
        v["byteOffset"] = len(out); v["byteLength"] = len(data); out += data
    while len(out) % 4: out.append(0)
    j["buffers"][0]["byteLength"] = len(out)
    js = json.dumps(j, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    total = 12 + 8 + len(js) + 8 + len(out)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<4sII", b"glTF", 2, total))
        fh.write(struct.pack("<I4s", len(js), b"JSON")); fh.write(js)
        fh.write(struct.pack("<I4s", len(out), b"BIN\x00")); fh.write(out)
    return {"png_images": done}


# ------------------------------------------------------------------ main
BLOCK = {}


def build(save_blend=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_blocks()
    BLOCK.update({b["name"]: b for b in BLOCKS})
    bad, zf = check_blocks()
    LOG["blocks"] = len(BLOCKS)
    LOG["check"] = {"bad_blocks": bad, "coplanar_overlaps": zf}
    if bad or zf:
        print("CHECK " + json.dumps(LOG["check"]))
        raise RuntimeError("block check failed")
    tiles, A = build_atlas()
    ob = assemble(tiles)
    img = atlas_image(A)
    ob.data.materials.append(material("buddy_mat", img))
    faces = face_parts()
    chalk, tip = chalk_piece()
    for o in [ob, chalk] + faces:
        o.data.transform(Matrix.Scale(S, 4)); o.data.update()
    tip.location = tip.location * S
    ao, T = make_armature()
    ob.parent = ao
    mod = ob.modifiers.new("rig", "ARMATURE"); mod.object = ao
    for o, bone in [(f, "Head") for f in faces] + [(chalk, "RightHand")]:
        mw = o.matrix_world.copy(); o.parent = ao; o.parent_type = "BONE"; o.parent_bone = bone; o.matrix_world = mw
    tmw = tip.matrix_world.copy(); tip.parent = chalk; tip.matrix_world = tmw
    for f in faces:
        if f.name != "mouth_rest": f.hide_render = True
    bpy.context.view_layer.update()
    me = ob.data
    me.calc_loop_triangles()
    LOG["triangles"] = {"body": len(me.loop_triangles),
                        "face_parts_chalk": sum(len(o.data.polygons) * 2 for o in faces) + 2 * len(chalk.data.polygons)}
    LOG["vertices_body"] = len(me.vertices)
    LOG["bones"] = {n: {"head_px": [round(c * S, 1) for c in h], "len_px": round((V(t) - V(h)).length * S, 1), "parent": p}
                    for n, (h, t, p) in T.items()}
    if save_blend:
        os.makedirs(RAW, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAW, "speaking-buddy_rig.blend"), copy=True)
    out = export(ao, [ob, chalk, tip] + faces)
    LOG["finalize"] = finalize_glb(out)
    LOG["bytes"] = os.path.getsize(out)
    if LOG["bytes"] > MAX_BYTES: raise RuntimeError(f"GLB too big: {LOG['bytes']}")
    with open(os.path.join(RAW, "speaking-buddy_build.json"), "w") as fh:
        json.dump(LOG, fh, indent=1, default=str)
    return LOG


if __name__ == "__main__":
    res = build(save_blend="--blend" in sys.argv)
    print("RESULT " + json.dumps({k: v for k, v in res.items() if k != "bones"}, default=str))
