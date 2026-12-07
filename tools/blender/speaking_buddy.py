# To2 / Buddy: the English "speaking" boy (id speaking-buddy) as ONE skinned mesh with a full skeleton and finger bones.
#
#   python3.13 tools/blender/speaking_buddy.py            # → public/models/speaking-buddy.glb (+ build log JSON)
#   python3.13 tools/blender/speaking_buddy.py --blend    # also save public/models/raw/speaking-buddy_rig.blend
#
# Blender 5.x as the `bpy` module (pip install bpy==5.1.2, Python 3.13), headless. Report: docs/plan/speaking/model-report.md
#
# Unlike the other tutors (tripo_hinged.py: rigid hinged parts), this one is skinned: the animation agent drives a
# Mixamo-style skeleton (Hips … Head, Left/Right Shoulder/Arm/ForeArm/Hand, 5 fingers × 3, UpLeg/Leg/Foot/ToeBase).
# Steps (source: tools/blender/sources/speaking_buddy_t1.glb, Tripo, T-pose facing -Y, feet at z 0, 0.974 m tall):
#   1 clean   weld, drop Tripo's coincident duplicate shells (both hands, temples, cap logo, …), split blocks that share
#             an edge, close every hole with caps in the colour of the face next to them, drop specks (<4 mm)
#   2 texture Route C (t4-report.md): the source's OWN UVs and 4096 px texture; fill the UV gaps (nearest island
#             colour), sharpen (unsharp mask), stronger on the face, then Lanczos to 2048 px for the GLB
#   3 fingers the four fingers are one fused slab in the source: cut it into four closed fingers past the knuckles
#             (side caps inside, so nothing opens when one finger bends), and add edge loops at every joint
#   4 skeleton bones from measured landmarks; weights computed per body region (rigid blocks, linear blend only
#             across each joint), max 4 influences, normalised; identical positions get identical weights (no tearing)
#   5 face    mouth_rest (painted smile), mouth_0..3 (closed → wide), lid_L/lid_R (skin boxes over the block eyes),
#             all parented to the Head bone; `chalk` (+ `chalkTip` at its writing end) parented to RightHand
#   6 export  units = stage px (770 per metre, like the other tutors), glTF y-up, he faces +Z, feet at y 0;
#             Draco, JPEG 2048 px, ≤ 1.3 MB. Rest/bind pose = the source's T-pose.
import bpy, bmesh, math, os, sys, json
import numpy as np
from mathutils import Matrix, Vector as V, Quaternion
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(HERE, "sources", "speaking_buddy_t1.glb")
OUT = os.path.join(REPO, "public", "models", "speaking-buddy.glb")
S = 770.0                      # metres → stage px
TEX_EXPORT = 2048
JPEG_Q = (85, 80, 75)
MAX_BYTES = 1_300_000
LOG = {}


def _ns(name):
    os.environ.setdefault("TO2_ROOT", REPO)
    ns = {}
    exec(open(os.path.join(HERE, name), encoding="utf-8").read(), ns)
    return ns


HG = _ns("tripo_hinged.py")    # weld, islands, _split_fins, repair_manifold, _cap, fan_fill, nonmanifold, …
FX = _ns("tripo_fix.py")       # uv_mask, fill_gaps

# ------------------------------------------------------------------ landmarks (metres, Blender z-up, faces -Y)
# Measured on the source (flat front/side renders on a 5 cm grid + ray casts through the hand, see the report).
# Left = the character's left = +X. Everything is mirror-symmetric in x.
L = dict(
    hips=(0.0, 0.020, 0.360), spine=0.420, spine1=0.500, spine2=0.580, neck=0.680, head=0.705, top=0.974,
    clav=(0.035, 0.025, 0.655),          # LeftShoulder head (base of the neck)
    sh=(0.160, 0.028, 0.627),            # LeftArm head  (shoulder joint)
    el=(0.272, 0.028, 0.627),            # LeftForeArm head (elbow)
    wr=(0.386, 0.028, 0.627),            # LeftHand head (wrist = end of the cuff)
    knuckle=0.420,                       # |x| where the fingers leave the palm
    finger_z=(0.636, 0.668),             # finger slab (fused fingers) z range; the thumb is below it
    finger_y=(-0.022, 0.080),            # finger slab y range at the knuckles (index at -y, next to the thumb)
    finger_tip=(0.473, 0.497, 0.497, 0.481),   # |x| of the tips: index, middle, ring, pinky
    thumb=dict(y=(-0.030, 0.006), z=(0.584, 0.614), root=0.398, tip=0.443),
    hip=(0.075, 0.020, 0.335),           # LeftUpLeg head
    knee=(0.075, 0.015, 0.200),
    ankle=(0.075, 0.020, 0.085),
    ball=(0.075, -0.055, 0.030),
    toe=(0.075, -0.120, 0.030),
)
FINGERS = ("Index", "Middle", "Ring", "Pinky")


def finger_strips():
    y0, y1 = L["finger_y"]; w = (y1 - y0) / 4
    return [(y0 + k * w, y0 + (k + 1) * w) for k in range(4)]


def finger_joints(k):
    """|x| of knuckle, joint 1, joint 2, tip for finger k (phalanx ratio 0.42 : 0.32 : 0.26)."""
    a, t = L["knuckle"], L["finger_tip"][k]
    n = t - a
    return a, a + 0.42 * n, a + 0.74 * n, t


def thumb_joints():
    """Bone heads Thumb1/2/3 + tip (|x|). Thumb1 pivots inside the palm (like a real thumb's base); the visible thumb
    starts at the palm wall (THUMB_ROOT) and is weighted Thumb1 → Thumb2 → Thumb3 from there."""
    th = L["thumb"]
    return 0.405, 0.430, 0.437, th["tip"]


THUMB_ROOT = 0.418   # palm wall: the hand's weight ends here


# ------------------------------------------------------------------ 1 load + clean
def load():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
    ob.name = "buddy"
    ref = ob.copy(); ref.data = ob.data.copy(); ref.name = "src_ref"      # untouched: its own split normals
    bpy.context.scene.collection.objects.link(ref); ref.hide_render = True
    mat = ob.data.materials[0]; nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = next(l.from_node for l in nt.links if l.to_node == bsdf and l.to_socket.name == "Base Color")
    tex.name = "Image Texture"
    for l in list(nt.links):          # base colour only (no volume / alpha)
        if l.to_node == bsdf and l.to_socket.name != "Base Color": nt.links.remove(l)
    bsdf.inputs["Roughness"].default_value = 0.85; bsdf.inputs["Metallic"].default_value = 0.0
    mat.use_backface_culling = True   # the source is doubleSided; closed solids don't need it
    return ob, ref, tex.image


def _bbox(fs):
    vs = np.array([v.co[:] for v in {v for f in fs for v in f.verts}])
    return vs.min(0), vs.max(0)


def drop_duplicate_shells(bm, tol=0.003):
    """Tripo ships some blocks twice, one copy a hair inside the other (both hands, the temples, the cap logo, …).
    An island whose box lies inside another island's box (±tol) and matches it to 80 % in every axis is the hidden
    copy: delete it. The eye whites and pupils, buttons etc. don't match any other box, so they stay."""
    isl = HG["islands"](bm)
    boxes = [_bbox(fs) for fs in isl]
    drop = set()
    for i, (lo, hi) in enumerate(boxes):
        di = hi - lo
        for j, (lo2, hi2) in enumerate(boxes):
            if i == j or j in drop: continue
            dj = hi2 - lo2
            if (lo >= lo2 - tol).all() and (hi <= hi2 + tol).all() and (di >= 0.8 * dj).all():
                vi, vj = np.prod(di + 1e-6), np.prod(dj + 1e-6)
                if vi < vj or (abs(vi - vj) < 1e-12 and i > j):
                    drop.add(i); break
    kill = [f for i in drop for f in isl[i]]
    LOG["duplicate_shells"] = [{"faces": len(isl[i]), "min": boxes[i][0].round(3).tolist(), "max": boxes[i][1].round(3).tolist()} for i in sorted(drop)]
    if kill: bmesh.ops.delete(bm, geom=kill, context="FACES")
    HG["weld"](bm)
    return len(kill)


def topo(bm):
    return {"verts": len(bm.verts), "tris": sum(len(f.verts) - 2 for f in bm.faces),
            "open_edges": sum(1 for e in bm.edges if e.is_boundary),
            "fin_edges": sum(1 for e in bm.edges if len(e.link_faces) > 2),
            "nonmanifold_edges": HG["nonmanifold"](bm), "islands": len(HG["islands"](bm))}


def clean(ob, img):
    px = HG["_px_of"](img)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    HG["weld"](bm)
    LOG["source_welded"] = topo(bm)
    LOG["duplicate_faces_dropped"] = drop_duplicate_shells(bm)
    HG["LOCAL_FILL"] = True; HG["LOCAL_CAPS"] = True; HG["DROP_WALLS"] = True
    HG["repair_manifold"](bm, px)
    LOG["specks_dropped"] = HG["drop_small_islands"](bm, 0.004)
    HG["repair_manifold"](bm, px)
    LOG["cleaned"] = topo(bm)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def restore_lost(ob, ref, gap=0.002, min_area=1e-4, thick=0.001):
    """repair_manifold deletes one-sided sheets that hang off the body on fin edges (the back vent flap, a few shoe
    and cap pieces) and caps the hole with a colour from the light lining behind them. Put every SOURCE face that is
    now > gap from the cleaned surface and still visible from outside back, as a thin closed sheet (1 mm solidify,
    own UVs). Clusters under min_area (m²) are left out. No weld afterwards: the sheet stays its own island."""
    bm = bmesh.new(); bm.from_mesh(ob.data); tnew = BVHTree.FromBMesh(bm); bm.free()
    sb = bmesh.new(); sb.from_mesh(ref.data); sb.transform(ref.matrix_world); sb.normal_update()
    tsrc = BVHTree.FromBMesh(sb)
    lost = set()
    for f in sb.faces:
        c = f.calc_center_median()
        if tnew.find_nearest(c)[3] < gap: continue
        if tsrc.ray_cast(c + f.normal * 1e-4, f.normal, 2.0)[0] is None: lost.add(f.index)
    sb.faces.ensure_lookup_table()
    seen, groups = set(), []
    for i in lost:
        if i in seen: continue
        st, grp = [sb.faces[i]], []; seen.add(i)
        while st:
            g = st.pop(); grp.append(g.index)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index in lost and h.index not in seen: seen.add(h.index); st.append(h)
        groups.append(grp)
    tmp = bpy.data.meshes.new("restored"); acc = bmesh.new(); clusters, skipped = [], []
    for grp in groups:
        one = sb.copy(); one.faces.ensure_lookup_table()
        ks = set(grp)
        a = sum(one.faces[i].calc_area() for i in grp)
        cs = np.array([one.faces[i].calc_center_median()[:] for i in grp])
        info = {"faces": len(grp), "area_cm2": round(a * 1e4, 1), "centre": cs.mean(0).round(3).tolist()}
        if a < min_area: one.free(); continue
        bmesh.ops.delete(one, geom=[f for f in one.faces if f.index not in ks], context="FACES")
        bmesh.ops.solidify(one, geom=one.faces[:], thickness=thick)
        t = topo(one)
        if t["open_edges"] or t["nonmanifold_edges"]:
            skipped.append(info); one.free(); continue
        one.to_mesh(tmp); one.free(); acc.from_mesh(tmp); clusters.append(info)
    sb.free()
    if not clusters: acc.free(); bpy.data.meshes.remove(tmp); return {"clusters": [], "skipped": skipped}
    acc.to_mesh(tmp); acc.free()
    nf = len(ob.data.polygons)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.from_mesh(tmp)       # from_mesh appends
    lay = bm.faces.layers.int.get("sheet") or bm.faces.layers.int.new("sheet")
    bm.faces.ensure_lookup_table()
    for f in bm.faces[nf:]: f[lay] = 1          # joint_loops leaves these alone (rigid fabric)
    t = topo(bm)
    bm.to_mesh(ob.data); bm.free(); ob.data.update(); bpy.data.meshes.remove(tmp)
    return {"clusters": clusters, "skipped": skipped, "topology_after": t}


CAP_UVS = []   # UV points of one-colour faces (zero UV area): texture() keeps a small disk of texels around each


def project_caps(ob, ref, tol=0.0005, density=1226.0):
    """Every face the clean-up added (caps, fills: not on the source surface) takes the texture of the NEAREST point of
    the source surface, per corner (barycentric UV of the nearest source triangle). If its corners land in different
    UV pieces (their UVs are much farther apart than the face is big at the source's ~1226 texels/m), the whole face
    takes the UV of its centre's nearest point (one colour, the right one) instead of a smear across the atlas.
    tripo_hinged's local fill used one texel of a neighbouring face: a grey panel over the back vent, a skin
    triangle on the back of a leg."""
    from mathutils.geometry import barycentric_transform
    me = ref.data; mw = ref.matrix_world; uvd = me.uv_layers.active.data
    vs = [mw @ v.co for v in me.vertices]
    tree = BVHTree.FromPolygons(vs, [pl.vertices[:] for pl in me.polygons])
    tri = [(pl.vertices[:], [V((*uvd[li].uv, 0)) for li in pl.loop_indices]) for pl in me.polygons]
    def uv_at(p):
        loc, _, i, d = tree.find_nearest(p)
        (a, b, c), (ua, ub, uc) = tri[i]
        u = barycentric_transform(loc, vs[a], vs[b], vs[c], ua, ub, uc)
        if not (math.isfinite(u.x) and math.isfinite(u.y)):     # degenerate source triangle: its first corner
            u = ua
        return min(max(u.x, 0.0), 1.0), min(max(u.y, 0.0), 1.0)
    # a one-colour face has zero UV area, so fill_gaps (which only keeps texels under some face) would paint over its
    # texel: point it at the UV centre of a nearby source triangle that is wide in texels (inradius >= 2.5), which the
    # UV mask covers and the 2048 down-sample can't bleed into
    def inradius(uv):
        a, b, c = (np.array(u[:2]) * 4096 for u in uv)
        per = np.linalg.norm(b - a) + np.linalg.norm(c - b) + np.linalg.norm(a - c)
        return abs((b - a)[0] * (c - a)[1] - (b - a)[1] * (c - a)[0]) / per if per > 0 else 0.0
    wide = [inradius(uv) >= 2.5 for _, uv in tri]
    def solid_uv(p):
        for loc, _, i, d in sorted(tree.find_nearest_range(p, 0.012), key=lambda h: h[3]):
            if wide[i]:
                u = sum((np.array(x[:2]) for x in tri[i][1]), np.zeros(2)) / 3
                return np.clip(u, 0, 1)
        return np.array(uv_at(p))
    bm = bmesh.new(); bm.from_mesh(ob.data); uvl = bm.loops.layers.uv.active
    n = whole = 0
    for f in bm.faces:
        c = f.calc_center_median()
        if tree.find_nearest(c)[3] < tol: continue
        uc = np.array(uv_at(c)); n += 1
        us = [np.array(uv_at(l.vert.co)) for l in f.loops]
        far = max(np.linalg.norm(u - uc) * 4096 - (l.vert.co - c).length * density * 1.5 for u, l in zip(us, f.loops))
        if far > 4:
            us = [solid_uv(c)] * len(us); whole += 1; CAP_UVS.append(tuple(us[0]))
        for u, l in zip(us, f.loops): l[uvl].uv = tuple(u)
    bm.to_mesh(ob.data); bm.free()
    return {"faces": n, "one_colour": whole}


def match_cap_colours(ob, ref, img, tol=0.0005, thresh=0.15):
    """A cap whose nearest source point lies on a light interior texel (the inside of the back vent, the inner side of a
    trouser slit) shows as a grey patch. Per connected region of added faces: collect the colours of the source faces
    around it; a face whose own colour is far from all of them (sqrt-linear RGB distance > thresh) takes the UV centre
    of the bordering source face closest to their median colour."""
    px = HG["_px_of"](img)
    me = ref.data; mw = ref.matrix_world
    tree = BVHTree.FromPolygons([mw @ v.co for v in me.vertices], [pl.vertices[:] for pl in me.polygons])
    bm = bmesh.new(); bm.from_mesh(ob.data); uvl = bm.loops.layers.uv.active
    bm.faces.ensure_lookup_table()
    off = {f.index for f in bm.faces if tree.find_nearest(f.calc_center_median())[3] >= tol}
    col = lambda f: np.sqrt(np.clip(HG["_face_colour"](f, uvl, px), 0, 1))
    seen, regions, fixed = set(), 0, 0
    for i in off:
        if i in seen: continue
        reg, stack, border = [], [bm.faces[i]], {}
        seen.add(i)
        while stack:
            f = stack.pop(); reg.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index in off:
                        if g.index not in seen: seen.add(g.index); stack.append(g)
                    elif g.index not in border: border[g.index] = g
        regions += 1
        if not border: continue
        bc = {k: col(g) for k, g in border.items()}
        cs = np.array(list(bc.values())); med = np.median(cs, axis=0)
        def uv_in(g):
            a, b, c = (np.array(l[uvl].uv[:]) * img.size[0] for l in g.loops[:3])
            per = np.linalg.norm(b - a) + np.linalg.norm(c - b) + np.linalg.norm(a - c)
            return abs((b - a)[0] * (c - a)[1] - (b - a)[1] * (c - a)[0]) / per if per > 0 else 0.0
        near = [k for k in bc if np.linalg.norm(bc[k] - med) < thresh] or list(bc)
        best = border[max(near, key=lambda k: (uv_in(border[k]) >= 2.5, -np.linalg.norm(bc[k] - med)))]
        uv = (sum(l[uvl].uv.x for l in best.loops) / len(best.loops), sum(l[uvl].uv.y for l in best.loops) / len(best.loops))
        for f in reg:
            if np.linalg.norm(cs - col(f), axis=1).min() > thresh:
                for l in f.loops: l[uvl].uv = uv
                fixed += 1; CAP_UVS.append(tuple(uv))
    bm.to_mesh(ob.data); bm.free()
    return {"regions": regions, "faces_recoloured": fixed}


# ------------------------------------------------------------------ 2 texture (Route C)
def texture(ob, img, r=4):
    from PIL import Image as PImage, ImageFilter
    # one-colour caps have zero UV area, so uv_mask misses their texel (often in a source triangle the clean-up dropped):
    # keep a disk of r texels around each, or fill_gaps paints it with the nearest island's colour (grey patches)
    W, H = img.size
    mask = FX["uv_mask"]([ob], W, H)
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; disk = yy ** 2 + xx ** 2 <= r * r
    for u, v in set(CAP_UVS):
        cx, cy = int(u * W), int(v * H)
        ys, xs = cy + yy[disk], cx + xx[disk]; ok = (ys >= 0) & (ys < H) & (xs >= 0) & (xs < W)
        mask[ys[ok], xs[ok]] = True
    gaps = FX["fill_gaps"](img, mask)
    LOG["filled_texels"] = gaps
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a)
    rgb = (np.clip(a.reshape(H, W, 4)[::-1, :, :3], 0, 1) * 255 + 0.5).astype(np.uint8)
    pim = PImage.fromarray(rgb, "RGB")
    sharp = pim.filter(ImageFilter.UnsharpMask(radius=2.0, percent=50, threshold=3))
    # stronger on the face (eyes, brows, mouth) and on the eye blocks: they must read at phone size
    m = np.zeros((H, W), dtype=bool)
    for box in face_texel_boxes(ob, W, H):
        x0, y0, x1, y1 = box; m[y0:y1, x0:x1] = True
    face = pim.filter(ImageFilter.UnsharpMask(radius=1.5, percent=90, threshold=3))
    out = np.where(m[..., None], np.asarray(face), np.asarray(sharp))
    LOG["face_texels"] = int(m.sum())
    pim = PImage.fromarray(out.astype(np.uint8), "RGB")
    arr = np.ones((H, W, 4), dtype=np.float32); arr[..., :3] = np.asarray(pim, dtype=np.float32)[::-1] / 255
    img.pixels.foreach_set(arr.ravel()); img.update(); img.pack()
    return pim


def face_texel_boxes(ob, W, H):
    """Texel boxes (top-left origin) of the faces on the front of the head (face skin, eyes, mouth, brows)."""
    me = ob.data; uvl = me.uv_layers.active.data
    boxes = []
    for pl in me.polygons:
        c = pl.center
        if 0.70 < c.z < 0.86 and abs(c.x) < 0.11 and c.y < -0.04 and pl.normal.y < -0.5:
            uv = np.array([uvl[li].uv[:] for li in pl.loop_indices])
            x0, y0 = np.floor(uv.min(0) * (W, H)).astype(int) - 2; x1, y1 = np.ceil(uv.max(0) * (W, H)).astype(int) + 2
            boxes.append((max(0, x0), max(0, H - y1), min(W, x1), min(H, H - y0)))
    return boxes


# ------------------------------------------------------------------ 3 joint loops + separate fingers
def _bisect(bm, co, no, sel):
    sh = bm.faces.layers.int.get("sheet")
    fs = [f for f in bm.faces if sel(f.calc_center_median()) and not (sh and f[sh])]
    if not fs: return 0
    geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=V(co), plane_no=V(no), dist=0.0002)
    return len(r["geom_cut"])


def joint_loops(bm):
    n = 0
    for sg in (1, -1):
        X = lambda c: c.x * sg
        for x, cond in ((0.145, lambda c: X(c) > 0.10 and c.z > 0.55), (0.185, lambda c: X(c) > 0.10 and c.z > 0.55),
                        (L["el"][0] - 0.014, lambda c: X(c) > 0.2), (L["el"][0] + 0.014, lambda c: X(c) > 0.2),
                        (L["wr"][0] - 0.004, lambda c: X(c) > 0.33), (L["wr"][0] + 0.004, lambda c: X(c) > 0.33)):
            n += _bisect(bm, (sg * x, 0, 0), (1, 0, 0), cond)
        n += _bisect(bm, (sg * L["knuckle"], 0, 0), (1, 0, 0), lambda c: X(c) > 0.40 and c.z > L["finger_z"][0] - 0.01)
        th = L["thumb"]; tj = thumb_joints()
        for x in (THUMB_ROOT,) + tj[1:3]:
            n += _bisect(bm, (sg * x, 0, 0), (1, 0, 0),
                         lambda c: X(c) > 0.39 and c.z < th["z"][1] + 0.004 and c.y < th["y"][1] + 0.004)
    for z, cond in ((0.30, lambda c: abs(c.x) < 0.2), (0.35, lambda c: abs(c.x) < 0.2),
                    (L["knee"][2] - 0.016, lambda c: abs(c.x) < 0.2), (L["knee"][2] + 0.016, lambda c: abs(c.x) < 0.2),
                    (0.40, lambda c: abs(c.x) < 0.18), (0.44, lambda c: abs(c.x) < 0.18), (0.48, lambda c: abs(c.x) < 0.18),
                    (0.52, lambda c: abs(c.x) < 0.18), (0.56, lambda c: abs(c.x) < 0.15), (0.60, lambda c: abs(c.x) < 0.13),
                    (0.69, lambda c: abs(c.x) < 0.13), (0.712, lambda c: abs(c.x) < 0.13)):
        n += _bisect(bm, (0, 0, z), (0, 0, 1), cond)
    return n


def _fill(bm, edges, uvl, grp, tag):
    """Close the boundary loops in `edges` (planar cuts) and give the caps the colour of the face next to them."""
    if not edges: return []
    r = bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    fs = r.get("faces", [])
    if fs: fs = bmesh.ops.triangulate(bm, faces=fs).get("faces", fs)
    for f in fs: f[grp] = tag
    HG["_local_uvs"](bm, fs, uvl)
    return fs


def _faces(bm, grp, tag):
    return [f for f in bm.faces if f[grp] == tag]


def _boundary(fs):
    return list({e for f in fs for e in f.edges if e.is_boundary})


def split_fingers(bm, img):
    """The four fingers are ONE fused slab in the source. Cut them apart past the knuckles so each finger is its own
    closed block on the palm (no webbing stretches and no hole opens when one finger bends):
      copy the slab (faces past the knuckle plane, above the thumb) → delete the original → close the palm and the
      copy at the knuckle plane → for each finger: copy the closed slab, cut it to the finger's strip (y planes), close
      the cuts → finger joint loops. Each finger's faces carry the face attribute grp = 10 + k (k = 0 index … 3 pinky),
      left hand 20 + k, so the weights know which finger a vertex belongs to. Caps sit inside the hand."""
    uvl = bm.loops.layers.uv.active
    grp = bm.faces.layers.int.get("grp") or bm.faces.layers.int.new("grp")
    strips = finger_strips()
    z0, z1 = L["finger_z"]; kn = L["knuckle"]
    n_caps = 0
    for sg, base in ((-1, 10), (1, 20)):
        F = [f for f in bm.faces if f.calc_center_median().x * sg > kn and z0 - 0.006 < f.calc_center_median().z < z1 + 0.012]
        for f in F: f[grp] = 1
        geom = list({v for f in F for v in f.verts}) + list({e for f in F for e in f.edges}) + F
        bmesh.ops.duplicate(bm, geom=geom)                       # copies keep grp = 1
        bmesh.ops.delete(bm, geom=F, context="FACES")            # (the originals: the first len(F) faces tagged 1)
        slab = _faces(bm, grp, 1)
        palm_open = [e for e in bm.edges if e.is_boundary and e.link_faces[0][grp] != 1 and e.verts[0].co.x * sg > 0.36]
        n_caps += len(_fill(bm, palm_open, uvl, grp, 0))
        n_caps += len(_fill(bm, _boundary(slab), uvl, grp, 1))
        for k, (ya, yb) in enumerate(strips):
            slab = _faces(bm, grp, 1)
            g = list({v for f in slab for v in f.verts}) + list({e for f in slab for e in f.edges}) + slab
            d = bmesh.ops.duplicate(bm, geom=g)
            for f in (x for x in d["geom"] if isinstance(x, bmesh.types.BMFace)): f[grp] = base + k
            for co, no, inner in (((0, ya, 0), (0, 1, 0), True), ((0, yb, 0), (0, 1, 0), False)):
                if (inner and k == 0) or (not inner and k == 3): continue
                fs = _faces(bm, grp, base + k)
                gg = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=gg, plane_co=V(co), plane_no=V(no), dist=0.00005,
                                       clear_inner=inner, clear_outer=not inner)
            n_caps += len(_fill(bm, _boundary(_faces(bm, grp, base + k)), uvl, grp, base + k))
            for x in finger_joints(k)[1:3]:                      # joint loops of this finger
                fs = _faces(bm, grp, base + k)
                gg = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=gg, plane_co=V((sg * x, 0, 0)), plane_no=V((1, 0, 0)), dist=0.00005)
        bmesh.ops.delete(bm, geom=_faces(bm, grp, 1), context="FACES")
    return n_caps


def _paths(edges):
    """Order a set of edges into vertex paths (open or closed)."""
    adj = {}
    for e in edges:
        a, b = e.verts
        adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    seen = set(); out = []
    starts = [v for v, n in adj.items() if len(n) == 1] + list(adj)
    for s in starts:
        if s in seen: continue
        path = [s]; seen.add(s); cur = s
        while True:
            nx = [w for w in adj[cur] if w not in seen]
            if not nx: break
            cur = nx[0]; seen.add(cur); path.append(cur)
        out.append(path)
    return out


# ------------------------------------------------------------------ 4 skeleton
def bone_table():
    """name → (head, tail, parent) in metres."""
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
        zc = sum(L["finger_z"]) / 2
        for k, (nm, (ya, yb)) in enumerate(zip(FINGERS, finger_strips())):
            js = finger_joints(k); yc = (ya + yb) / 2
            for i in range(3):
                T[f"{side}Hand{nm}{i + 1}"] = (m((js[i], yc, zc)), m((js[i + 1], yc, zc)),
                                               f"{side}Hand{nm}{i}" if i else side + "Hand")
        th = L["thumb"]; tj = thumb_joints(); ty = sum(th["y"]) / 2; tz = sum(th["z"]) / 2
        for i in range(3):
            T[f"{side}HandThumb{i + 1}"] = (m((tj[i], ty, tz)), m((tj[i + 1], ty, tz)),
                                            f"{side}HandThumb{i}" if i else side + "Hand")
        T[side + "UpLeg"] = (m(L["hip"]), m(L["knee"]), "Hips")
        T[side + "Leg"] = (m(L["knee"]), m(L["ankle"]), side + "UpLeg")
        T[side + "Foot"] = (m(L["ankle"]), m(L["ball"]), side + "Leg")
        T[side + "ToeBase"] = (m(L["ball"]), m(L["toe"]), side + "Foot")
    return T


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
        # roll: local Z toward the character's front (-Y) for every bone that isn't itself pointing forward;
        # the toes point forward, so their Z goes up.
        d = (b.tail - b.head).normalized()
        b.align_roll(V((0, 0, 1)) if abs(d.y) > 0.7 else V((0, -1, 0)))
    bpy.ops.object.mode_set(mode="OBJECT")
    return ao, T


# ------------------------------------------------------------------ 4b weights
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def chain(t, joints, names, widths):
    """Weights along one axis: names[i] owns [joints[i], joints[i+1]); blend linearly (smoothstep) over ±width at
    each inner joint. Returns {name: weight array}."""
    W = {n: np.zeros_like(t) for n in names}
    acc = np.ones_like(t)
    for i in range(len(names) - 1):
        j, w = joints[i + 1], widths[i]
        nxt = smooth(j - w, j + w, t)
        W[names[i]] += acc * (1 - nxt)
        acc = acc * nxt
    W[names[-1]] += acc
    return W


def vertex_colours(me, img):
    """Mean texture colour per vertex (sampled at the face UV centres around it)."""
    px = HG["_px_of"](img); Hh, Ww = px.shape[:2]
    uvl = me.uv_layers.active.data
    acc = np.zeros((len(me.vertices), 3)); cnt = np.zeros(len(me.vertices))
    for pl in me.polygons:
        uv = np.mean([uvl[li].uv[:] for li in pl.loop_indices], 0)
        c = px[min(Hh - 1, max(0, int(uv[1] * Hh))), min(Ww - 1, max(0, int(uv[0] * Ww))), :3]
        for vi in pl.vertices: acc[vi] += c; cnt[vi] += 1
    return acc / np.maximum(cnt, 1)[:, None]


def weights(ob, img, T):
    me = ob.data
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    ax = np.abs(x); left = x > 0
    col = vertex_colours(me, img)
    skin = (col[:, 0] > 0.45) & (col[:, 0] > col[:, 2] * 1.4)
    navy = (col[:, 2] > col[:, 0] * 1.3) & (col[:, 2] > 0.12) & (col.mean(1) < 0.4)
    # per-vertex island (shoes are separate closed blocks: they go to the foot whole)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    shoe = np.zeros(len(co), dtype=bool)
    for fs in HG["islands"](bm):
        vi = np.array(sorted({v.index for f in fs for v in f.verts}))
        if co[vi, 2].max() < 0.15 and co[vi, 2].min() < 0.02 or (co[vi, 2].max() < 0.12 and co[vi, 1].min() > 0.05):
            shoe[vi] = True
    # finger of each vertex: the face attribute grp written by split_fingers (10 + k right hand, 20 + k left)
    gattr = me.attributes.get("grp")
    gf = np.zeros(len(me.polygons), dtype=np.int32)
    if gattr: gattr.data.foreach_get("value", gf)
    vf = np.full(len(co), -1)
    for pl in me.polygons:
        g = gf[pl.index]
        if g >= 10:
            for vi in pl.vertices: vf[vi] = g
    bm.free()
    nV = len(co); W = {}

    def add(name, w, mask):
        if name not in W: W[name] = np.zeros(nV)
        W[name] += np.where(mask, w, 0.0)

    # --- regions (each vertex in exactly one)
    leg = z < 0.355
    arm = (ax > 0.118) & (z > 0.555) & (z < 0.705) & ~leg
    head = (z >= 0.690) & ~arm & ~((z < 0.73) & navy & ~skin)                               # collar stays on Spine2
    torso = ~leg & ~arm & ~head

    # torso: Hips → Spine → Spine1 → Spine2 (→ Neck/Head for the neck skin)
    tw = chain(z, [0, L["spine"], L["spine1"], L["spine2"], 9], ["Hips", "Spine", "Spine1", "Spine2"], [0.03, 0.03, 0.03])
    for n, w in tw.items(): add(n, w, torso)
    hw = chain(z, [0, L["neck"], L["head"], 9], ["Spine2", "Neck", "Head"], [0.008, 0.007])
    for n, w in hw.items(): add(n, w, head)

    for side, sg in (("Left", 1), ("Right", -1)):
        me_side = left if sg > 0 else ~left
        # arm chain along |x|
        R = arm & me_side
        hand_lo = L["wr"][0]
        aw = chain(ax, [0, 0.125, L["sh"][0], L["el"][0], L["wr"][0], 9],
                   ["Spine2", side + "Shoulder", side + "Arm", side + "ForeArm", side + "Hand"], [0.012, 0.022, 0.014, 0.004])
        # the hand's own children: fingers + thumb
        th = L["thumb"]
        thumb = R & (ax > th["root"] - 0.004) & (z < th["z"][1] + 0.006) & (y < th["y"][1] + 0.003) & (ax < 0.47)
        base = 20 if sg > 0 else 10
        fing = R & (vf >= base) & (vf < base + 4)
        thumb &= ~fing
        rest = R & ~thumb & ~fing
        # wrist: the cuff (sleeve colour) is all ForeArm, only the skin is Hand, so a hand roll never twists a flap
        # out of the cuff's last ring
        wrist = rest & (ax > L["wr"][0] - 0.02) & (ax < L["wr"][0] + 0.02)
        cuff = wrist & ~skin
        hand_skin = wrist & skin & (ax > L["wr"][0] - 0.012)
        for n, w in aw.items(): add(n, w, rest & ~cuff & ~hand_skin)
        add(side + "ForeArm", 1.0, cuff); add(side + "Hand", 1.0, hand_skin)
        # palm verts of the knuckle zone that are not fingers: hand; thumb chain along |x|
        tj = thumb_joints()
        tw_ = chain(ax, [0, THUMB_ROOT, tj[1], tj[2], 9], [side + "Hand", f"{side}HandThumb1", f"{side}HandThumb2", f"{side}HandThumb3"],
                    [0.0025, 0.002, 0.002])
        for n, w in tw_.items(): add(n, w, thumb)
        strips = finger_strips()
        k_of = vf - base
        for k, nm in enumerate(FINGERS):
            js = finger_joints(k)
            fw = chain(ax, [0, js[0] + 0.0025, js[1], js[2], 9], [side + "Hand"] + [f"{side}Hand{nm}{i}" for i in (1, 2, 3)],
                       [0.0025, 0.002, 0.002])
            for n, w in fw.items(): add(n, w, fing & (k_of == k))
        # legs along z, feet along -y
        G = leg & me_side
        lw = chain(z, [0, L["ankle"][2], L["knee"][2], L["hip"][2], 9],
                   [side + "Foot", side + "Leg", side + "UpLeg", "Hips"], [0.012, 0.016, 0.03])
        foot = G & shoe
        for n, w in lw.items(): add(n, w, G & ~foot)
        fw = chain(-y, [-9, -L["ball"][1], 9], [side + "Foot", side + "ToeBase"], [0.012])
        for n, w in fw.items(): add(n, w, foot)
    # the crotch seam (x ≈ 0) belongs half to each leg: blend L/R legs + hips near x = 0
    # → handled by the hips blend above (z near the hip joint); below it both sides meet only inside the legs.

    # normalise, keep the 4 biggest
    names = list(W); M = np.stack([W[n] for n in names], 1)
    if (M.sum(1) < 1e-6).any():
        raise RuntimeError(f"{int((M.sum(1) < 1e-6).sum())} vertices have no weight")
    idx = np.argsort(-M, 1)[:, 4:]
    np.put_along_axis(M, idx, 0, 1)
    M /= M.sum(1, keepdims=True)
    for k, n in enumerate(names):
        vg = ob.vertex_groups.new(name=n)
        nz = np.nonzero(M[:, k] > 1e-4)[0]
        for vi in nz: vg.add([int(vi)], float(M[vi, k]), "REPLACE")
    LOG["weights"] = {"groups": len(names), "max_influences": int((M > 1e-4).sum(1).max()),
                      "per_region_verts": {"leg": int(leg.sum()), "arm": int(arm.sum()), "head": int(head.sum()), "torso": int(torso.sum())}}
    missing = set(T) - set(names)
    for n in missing: ob.vertex_groups.new(name=n)     # every bone has a group (empty for none)


# ------------------------------------------------------------------ 5 face frames, lids, chalk
def flat_render(zc, scale=0.30, res=1200):
    """Unlit texture-colour front render of the head (Workbench), numpy RGBA top row first. Returns (array, to_px)."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading; sh.light = "FLAT"; sh.color_type = "TEXTURE"
    sc.view_settings.view_transform = "Standard"; sc.render.film_transparent = True
    cam = bpy.data.cameras.new("fcam"); cam.type = "ORTHO"; cam.ortho_scale = scale
    co = bpy.data.objects.new("fcam", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, -3, zc); co.rotation_euler = (math.radians(90), 0, 0)
    sc.render.resolution_x = sc.render.resolution_y = res
    path = os.path.join(REPO, "public", "models", "raw", "_buddy_face.png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co, do_unlink=True)
    from PIL import Image as PImage
    a = np.asarray(PImage.open(path).convert("RGBA"), dtype=np.float32) / 255
    ppm = res / scale
    to_px = lambda X, Z: (int(round(res / 2 + X * ppm)), int(round(res / 2 - (Z - zc) * ppm)))
    return a, to_px, ppm


def _tex(name, arr):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    rgba = np.ones((h, w, 4), dtype=np.float32); rgba[..., :arr.shape[2]] = arr
    im.pixels.foreach_set(np.ascontiguousarray(rgba[::-1]).ravel()); im.pack()
    return im


def _mat(name, img, alpha=False):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nt = mat.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.85
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img; tn.interpolation = "Closest"
    nt.links.new(tn.outputs["Color"], b.inputs["Base Color"])
    if alpha:   # alpha clip (glTF alphaMode MASK): Image alpha → Math Round → BSDF alpha
        r = nt.nodes.new("ShaderNodeMath"); r.operation = "ROUND"
        nt.links.new(tn.outputs["Alpha"], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Alpha"])
    mat.use_backface_culling = True
    return mat


def face_y(bvh, x, z):
    hit = bvh.ray_cast(V((x, -2.0, z)), V((0, 1, 0)))
    return hit[0].y if hit[0] is not None else None


def paint_out_mouth(ob, img, rect):
    """Remove the painted smile from the body texture (rect = x0, x1, z0, z1 on the face front, metres): every texel of
    a front-facing face whose 3D point falls in the rect is filled from the skin around it (iterative 4-neighbour
    diffusion = a smooth membrane, so the skin's own light gradient carries on). The mouth frames draw the mouth."""
    x0, x1, z0, z1 = rect
    me = ob.data; me.calc_loop_triangles(); uvd = me.uv_layers.active.data
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(H, W, 4)
    mask = np.zeros((H, W), dtype=bool)
    for lt in me.loop_triangles:
        P = [me.vertices[v].co for v in lt.vertices]
        if lt.normal.y > -0.5 or min(p.x for p in P) > x1 or max(p.x for p in P) < x0 or min(p.z for p in P) > z1 \
                or max(p.z for p in P) < z0 or max(p.y for p in P) > -0.04: continue
        T = np.array([uvd[li].uv[:] for li in lt.loops]) * (W, H)
        bx0, by0 = np.floor(T.min(0)).astype(int); bx1, by1 = np.ceil(T.max(0)).astype(int) + 1
        xs, ys = np.meshgrid(np.arange(max(0, bx0), min(W, bx1)) + 0.5, np.arange(max(0, by0), min(H, by1)) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = T
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9: continue
        l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
        l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
        l3 = 1 - l1 - l2
        inside = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
        X = l1 * P[0].x + l2 * P[1].x + l3 * P[2].x; Z = l1 * P[0].z + l2 * P[1].z + l3 * P[2].z
        m = inside & (X > x0) & (X < x1) & (Z > z0) & (Z < z1)
        yy, xx = (ys - 0.5).astype(int), (xs - 0.5).astype(int)
        mask[yy[m], xx[m]] = True
    if not mask.any(): return 0
    for _ in range(2):    # + 2 texels: the seam texels between the two face halves belong to neither triangle test
        mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    ys, xs = np.nonzero(mask)
    Y0, Y1, X0, X1 = max(0, ys.min() - 3), min(H, ys.max() + 4), max(0, xs.min() - 3), min(W, xs.max() + 4)
    c = a[Y0:Y1, X0:X1, :3].copy(); m = mask[Y0:Y1, X0:X1]
    c[m] = c[~m].mean(0)
    for _ in range(600):
        nb = (np.roll(c, 1, 0) + np.roll(c, -1, 0) + np.roll(c, 1, 1) + np.roll(c, -1, 1)) / 4
        c[m] = nb[m]
    a[Y0:Y1, X0:X1, :3] = c
    img.pixels.foreach_set(a.ravel()); img.update(); img.pack()
    return int(mask.sum())


FRAME_PNG = {}   # image name → RGBA uint8 (written into the GLB as PNG by finalize_glb: JPEG has no alpha)


def face_parts(ob, img):
    """mouth_rest + mouth_0..3: cut-out pixel-art frames (alpha MASK) just in front of the face; the painted smile is
    removed from the body texture, so no box ever shows around the mouth. lid_L / lid_R: skin boxes over the block eyes
    (they stand out of the face). All are parented to the Head bone by build()."""
    bvh = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
    zc = 0.765
    a, to_px, ppm = flat_render(zc)
    # the painted mouth: dark pixels on the lower face, centre band
    x0p, z0p = to_px(-0.06, 0.755); x1p, z1p = to_px(0.06, 0.705)
    reg = a[z0p:z1p, x0p:x1p, :3]; lum = reg.mean(2)
    skin_px = reg[(reg[..., 0] > 0.45) & (reg[..., 0] > reg[..., 2] * 1.4)]
    skin = np.median(skin_px, axis=0)
    dark = lum < skin.mean() * 0.55
    ys, xs = np.nonzero(dark)
    mx0 = (x0p + xs.min() - 600) / ppm; mx1 = (x0p + xs.max() + 1 - 600) / ppm
    mz1 = zc + (600 - (z0p + ys.min())) / ppm; mz0 = zc + (600 - (z0p + ys.max() + 1)) / ppm
    mz0 -= 0.005                                  # + the pink lip under the line
    LOG["mouth_m"] = [round(v, 4) for v in (mx0, mx1, mz0, mz1)]
    pad = 0.006
    X0, Z1 = to_px(mx0 - pad, mz1 + pad); X1, Z0 = to_px(mx1 + pad, mz0 - pad)
    crop = a[Z1:Z0, X0:X1, :3].copy(); h, w = crop.shape[:2]
    rgb = crop.reshape(-1, 3); l_ = rgb.mean(1)
    ink = rgb[np.argsort(l_)[: max(4, len(l_) // 40)]].mean(0)
    white = np.array([0.96, 0.95, 0.93]); pink = np.array([0.86, 0.50, 0.46])
    red = np.array([0.80, 0.40, 0.38]); deep = np.array([0.32, 0.09, 0.09])
    # rest = the painted smile, each pixel snapped to skin / ink / teeth / lip; skin → transparent
    pal = np.array([skin, ink, white, pink])
    cls = ((crop[:, :, None, :] - pal[None, None]) ** 2).sum(-1).argmin(-1)
    rest = np.zeros((h, w, 4), dtype=np.float32); rest[..., :3] = pal[cls]; rest[..., 3] = (cls > 0)
    LOG["mouth_painted_out_texels"] = paint_out_mouth(ob, img, (mx0 - 0.003, mx1 + 0.003, mz0 - 0.002, mz1 + 0.003))

    def blank(): return np.zeros((h, w, 4), dtype=np.float32)
    u = max(2, int(round(0.004 * ppm)))           # one "voxel pixel" of the painted line ≈ 4 mm
    cx, cy = w // 2, h // 2; mw = int((mx1 - mx0) * ppm)
    def rect(f, x0, y0, x1, y1, c): f[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = (*c, 1.0)
    f0 = blank(); rect(f0, cx - int(mw * 0.36), cy - u // 2, cx + int(mw * 0.36), cy + u // 2 + 1, ink)
    f1 = blank(); rect(f1, cx - int(mw * 0.30), cy - u, cx + int(mw * 0.30), cy + u, ink)
    rect(f1, cx - int(mw * 0.30) + u // 2, cy - u // 2, cx + int(mw * 0.30) - u // 2, cy + u - u // 2, deep)
    def open_(hh, ww):
        f = blank()
        rect(f, cx - ww, cy - hh, cx + ww, cy + hh, ink)
        rect(f, cx - ww + u // 2, cy - hh + u // 2, cx + ww - u // 2, cy + hh - u // 2, deep)
        rect(f, cx - ww + u // 2, cy - hh + u // 2, cx + ww - u // 2, cy - hh + u + u // 2, white)    # top teeth
        rect(f, cx - ww + u, cy + hh - u - u // 2, cx + ww - u, cy + hh - u // 2, red)              # tongue
        return f
    f2 = open_(int(h * 0.22), int(mw * 0.36)); f3 = open_(int(h * 0.36), int(mw * 0.42))
    col = bpy.context.scene.collection
    obs = []
    ys_ = [face_y(bvh, xx, zz) for xx in np.linspace(mx0 - pad, mx1 + pad, 7) for zz in np.linspace(mz0 - pad, mz1 + pad, 5)]
    y_face = min(v for v in ys_ if v is not None)
    for k, f in enumerate([f0, f1, f2, f3, rest]):
        nm = f"mouth_{k}" if k < 4 else "mouth_rest"
        FRAME_PNG[nm + "_tex"] = (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8)
        yq = y_face - 0.0008 - 0.0002 * (k + 1)
        obs.append(_quad(nm, mx0 - pad, mx1 + pad, mz0 - pad, mz1 + pad, yq, _mat(nm + "_mat", _tex(nm + "_tex", f), alpha=True), col))
    LOG["mouth_quad"] = [round(v, 4) for v in (mx0 - pad, mx1 + pad, mz0 - pad, mz1 + pad, yq)]
    # lids: one skin box around each eye block (the eyes are blocks that stand out of the face)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    eye = []
    for fs in HG["islands"](bm):
        lo, hi = _bbox(fs)
        if 0.75 < lo[2] and hi[2] < 0.82 and 0.02 < min(abs(lo[0]), abs(hi[0])) and max(abs(lo[0]), abs(hi[0])) < 0.085 \
                and hi[1] < -0.04 and np.linalg.norm(hi - lo) < 0.07:
            eye += [lo, hi]
    bm.free()
    eye = np.array(eye)
    if len(eye) < 4: raise RuntimeError("eye blocks not found")
    lid = np.ones((16, 16, 4), dtype=np.float32); lid[..., :3] = skin
    lid[9:11, 1:15, :3] = ink                       # the closed-eye line (60 % down, like the other tutors)
    limg = _tex("lid_tex", lid)
    LOG["eyes"] = {}
    for side, sg in (("L", 1), ("R", -1)):
        # lid_L = screen-left when he faces the learner = the character's RIGHT eye (x < 0), as in the other tutors
        e = eye[(eye[:, 0] * sg) < 0]
        lo, hi = e.min(0), e.max(0)
        xc = (lo[0] + hi[0]) / 2
        back = face_y(bvh, xc, lo[2] - 0.006)       # the face skin just under the eye
        back = (back if back is not None else hi[1]) + 0.004
        bx = (lo[0] - 0.0025, hi[0] + 0.0025, lo[1] - 0.0018, back, lo[2] - 0.0025, hi[2] + 0.0025)
        obs.append(_box(f"lid_{side}", bx, _mat(f"lid_{side}_mat", limg), col))
        LOG["eyes"][side] = {"min": lo.round(4).tolist(), "max": hi.round(4).tolist()}
    return obs, skin


def _quad(name, x0, x1, z0, z1, y, mat, col):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UV")
    for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[i].uv = (u, v)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    return ob


def _box(name, b, mat, col):
    """Box x0,x1,y0,y1,z0,z1 (y0 = front). Front face shows the whole texture, the others one skin texel."""
    x0, x1, y0, y1, z0, z1 = b
    vs = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
    fs = [(0, 1, 2, 3), (5, 4, 7, 6), (4, 0, 3, 7), (1, 5, 6, 2), (3, 2, 6, 7), (4, 5, 1, 0)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs)
    uv = me.uv_layers.new(name="UV")
    for pl in me.polygons:
        for k, li in enumerate(pl.loop_indices):
            uv.data[li].uv = [(0, 0), (1, 0), (1, 1), (0, 1)][k] if pl.index == 0 else (0.06, 0.06)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    return ob


def chalk_piece():
    """A stick of chalk pinched between the right thumb and index (T-pose: along -x, in the gap between them).
    `chalkTip` = its writing end (for IK: shoulder RightArm → elbow RightForeArm → wrist RightHand → chalkTip)."""
    r, ln = 0.0078, 0.047                       # = glbTutor.ts chalk (radius 6 px, 36 px long)
    x0 = -(L["thumb"]["tip"] - 0.018); x1 = x0 - ln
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


# ------------------------------------------------------------------ normals
def src_normals(ob, ref):
    """Each face that still lies on the source surface takes the source's own corner normals (Tripo ships good split
    normals; a weld + auto smooth smears them). Caps and fills stay flat. Same idea as tripo_hinged._src_normals."""
    me, mw = ref.data, ref.matrix_world
    rot = mw.to_3x3().inverted().transposed(); cn = me.corner_normals
    polys = [((rot @ pl.normal).normalized(),
              [(mw @ me.vertices[me.loops[li].vertex_index].co, (rot @ cn[li].vector).normalized()) for li in pl.loop_indices])
             for pl in me.polygons]
    HG["NORMALS"] = (BVHTree.FromPolygons([mw @ v.co for v in me.vertices], [pl.vertices[:] for pl in me.polygons]), polys)
    return HG["_src_normals"](ob)


def orient(ob, ref):
    """Faces still on the source surface take the source's side (recalc_face_normals guesses wrong on overlapping
    blocks)."""
    sb = bmesh.new(); sb.from_mesh(ref.data); sb.transform(ref.matrix_world); sb.normal_update()
    HG["ORIENT"] = (BVHTree.FromBMesh(sb), [f.normal.copy() for f in sb.faces]); sb.free()
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    n = HG["_orient"](bm)
    bm.to_mesh(ob.data); bm.free()
    return n


# ------------------------------------------------------------------ 6 export
def _resize_lanczos(img, size, name):
    return HG["_resize_lanczos"](img, size, name)


def export(ao, objs):
    from PIL import ImageFilter
    sel = [ao] + objs
    for o in bpy.data.objects: o.select_set(o in sel)
    bpy.context.view_layer.objects.active = ao
    body = next(o for o in objs if o.name == "buddy")
    n = body.data.materials[0].node_tree.nodes["Image Texture"]
    big = n.image
    small, pim = _resize_lanczos(big, TEX_EXPORT, big.name + "_web")
    pim = pim.filter(ImageFilter.UnsharpMask(radius=1.0, percent=50, threshold=2))   # mild: keeps the 2048 crisp
    arr = np.ones((TEX_EXPORT, TEX_EXPORT, 4), dtype=np.float32); arr[..., :3] = np.asarray(pim, dtype=np.float32)[::-1] / 255
    small.pixels.foreach_set(arr.ravel()); small.update(); small.pack()
    pim.save(os.path.join(REPO, "public", "models", "raw", "speaking-buddy_tex.jpg"), quality=92)
    n.image = small
    try:
        for q in JPEG_Q:
            bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format="GLB", export_animations=False,
                                      export_image_format="JPEG", export_jpeg_quality=q, export_yup=True,
                                      export_skins=True, export_all_influences=False, export_def_bones=False,
                                      export_rest_position_armature=True,
                                      export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                                      export_draco_position_quantization=14, export_draco_texcoord_quantization=12,
                                      export_draco_normal_quantization=10, export_draco_generic_quantization=12)
            LOG["export"] = {"jpeg_q": q, "bytes": os.path.getsize(OUT), "tex": TEX_EXPORT}
            if os.path.getsize(OUT) <= MAX_BYTES: break
    finally:
        n.image = big
    return OUT


def finalize_glb(path):
    """Post-export fix-up (Blender exports every image as JPEG here, which has no alpha): put the mouth frames in as
    PNG, mark their materials alphaMode MASK (cutoff 0.5) and give every mouth_/lid_ texture a NEAREST sampler (pixel
    art). Rebuilds the BIN chunk with the new bytes, re-aligned to 4 bytes."""
    import struct, io
    from PIL import Image as PImage
    b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + jl])
    o = 20 + jl; bl = struct.unpack("<I", b[o:o + 4])[0]; binc = b[o + 8:o + 8 + bl]
    views = [binc[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]] for v in j["bufferViews"]]
    done = []
    for im in j["images"]:
        if im.get("name") in FRAME_PNG:
            buf = io.BytesIO(); PImage.fromarray(FRAME_PNG[im["name"]], "RGBA").save(buf, "PNG", optimize=True)
            views[im["bufferView"]] = buf.getvalue(); im["mimeType"] = "image/png"; done.append(im["name"])
    j.setdefault("samplers", []).append({"magFilter": 9728, "minFilter": 9728, "wrapS": 33071, "wrapT": 33071})
    near = len(j["samplers"]) - 1
    for m in j["materials"]:
        if m["name"].startswith(("mouth_", "lid_")):
            ti = m["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            j["textures"][ti]["sampler"] = near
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
    return {"png_frames": done}


# ------------------------------------------------------------------ main
def _scale_obj(o):
    if o.type == "MESH":
        o.data.transform(Matrix.Scale(S, 4)); o.data.update()
    else:
        o.location = o.location * S


def build(save_blend=False):
    ob, ref, img = load()
    clean(ob, img)
    LOG["restored_sheets"] = restore_lost(ob, ref)
    LOG["orient_flipped"] = orient(ob, ref)
    LOG["caps_projected"] = project_caps(ob, ref)
    LOG["caps_matched"] = match_cap_colours(ob, ref, img)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    LOG["joint_cuts"] = joint_loops(bm)
    LOG["after_joint_loops"] = topo(bm)
    LOG["finger_caps"] = split_fingers(bm, img)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    LOG["final_topology"] = topo(bm)
    if LOG["final_topology"]["nonmanifold_edges"]:
        print("LOG " + json.dumps({k: v for k, v in LOG.items() if k != "duplicate_shells"}, default=str))
        raise RuntimeError(f"still non-manifold: {LOG['final_topology']}")
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
    texture(ob, img)
    LOG["src_normals_faces"] = src_normals(ob, ref)
    faces, skin = face_parts(ob, img)
    if HG["NORMALS"]: HG["_match_normals"](faces[:5], ob)
    chalk, tip = chalk_piece()
    bpy.data.objects.remove(ref, do_unlink=True)
    for o in bpy.data.objects:
        if o.type in ("MESH", "EMPTY") and o.name not in ("speaking-buddy",): _scale_obj(o)
    ao, T = make_armature()
    # weights need metres: scale back temporarily
    ob.data.transform(Matrix.Scale(1 / S, 4)); weights(ob, img, T); ob.data.transform(Matrix.Scale(S, 4)); ob.data.update()
    ob.parent = ao
    mod = ob.modifiers.new("rig", "ARMATURE"); mod.object = ao
    for o, bone in [(f, "Head") for f in faces] + [(chalk, "RightHand")]:
        mw = o.matrix_world.copy(); o.parent = ao; o.parent_type = "BONE"; o.parent_bone = bone; o.matrix_world = mw
    tmw = tip.matrix_world.copy(); tip.parent = chalk; tip.matrix_world = tmw
    for f in faces:
        if f.name != "mouth_rest": f.hide_render = True
    bpy.context.view_layer.update()
    LOG["bones"] = {n: {"head_px": [round(c * S, 1) for c in h], "len_px": round((V(t) - V(h)).length * S, 1), "parent": p}
                    for n, (h, t, p) in T.items()}
    ob.data.name = "buddy"            # glTF mesh name (the import called it "meshes[0]")
    if save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(REPO, "public", "models", "raw", "speaking-buddy_rig.blend"), copy=True)
    out = export(ao, [ob, chalk, tip] + faces)
    LOG["finalize"] = finalize_glb(out)
    LOG["export"]["bytes"] = os.path.getsize(out)
    LOG["glb"] = os.path.relpath(out, REPO)
    with open(os.path.join(REPO, "public", "models", "raw", "speaking-buddy_build.json"), "w") as fh:
        json.dump(LOG, fh, indent=1, default=str)
    return LOG


if __name__ == "__main__":
    res = build(save_blend="--blend" in sys.argv)
    print("RESULT " + json.dumps({k: v for k, v in res.items() if k not in ("bones", "duplicate_shells")}, default=str))
