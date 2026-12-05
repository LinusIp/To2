# To2: Tripo T-pose model → hinged voxel tutor that drops into the makeChar rig (Blender 5.x).
#
# Input: an object named "low" (decimated + baked by tripo_pipeline.py: make_low + bake_colour).
# Output GLB (three.js, y-up, units = stage px like makeChar, faces +Z):
#   tutor
#   └─ body                       (pivot at origin, feet at y=0)
#      ├─ body_mesh
#      ├─ legL / legR             (hip hinges; legL = screen-left when facing the learner)
#      ├─ head                    (neck hinge) ── head_mesh, mouth_0..mouth_3, lids
#      ├─ shW ── shW_mesh, elW ── elW_mesh, chalkW   (writing arm, screen-left, holds the chalk)
#      └─ shP ── shP_mesh, elP ── elP_mesh           (pointing / waving arm, screen-right)
# Arms hang straight down at rest (rotation 0), exactly like makeChar.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Matrix, Vector as V

ROOT = os.environ.get("TO2_ROOT", r"C:\Users\Progress service\Desktop\To2")   # env override for Linux / cloud runs
OUT = os.path.join(ROOT, "public", "models", "tripo")
SCALE = 770.0
PLANES = []  # metres → stage px (matches makeChar proportions: shoulder ≈ 455, hips ≈ 232)

# Per-character measurements (Blender metres, T-pose, facing -Y). Measured from front/side renders.
P = {
    "lola": dict(sw=0.14, arm=(0.55, 0.68), crotch=0.24, neck=0.688, tip=0.468, hood_to_body=False, hair_to_head=True, hair_x=0.30, dark_is_hair=0.24, hair_zmin=0.445,
                 mouth=(-0.034, 0.033, 0.711, 0.744), eyes=(-0.085, 0.088, 0.764, 0.814)),
    "ziyo": dict(sw=0.14, arm=(0.54, 0.68), crotch=0.37, neck=0.668, tip=0.49, head_x=0.215, hood_to_body=False, hair_to_head=False,
                     mouth=(-0.036, 0.032, 0.712, 0.743), eyes=(-0.084, 0.084, 0.756, 0.803),
                     mouth_dark=(0.20, 0.10, 0.06), mouth_red=(0.80, 0.33, 0.28)),
    # Blokbek t4 (5 Dec 2026, NEW LOOK): tools/blender/sources/blokbek_t4.glb — red curly hair, black over-ear headphones,
    # light grey hoodie with the hood lying around the neck, dark cargo pants. 13,825 tris, own UVs + 4096 px texture.
    # Built by tripo_fix.rebuild_own_uv (Route C: no decimate, no new UVs, no re-bake). Measured (analysis_*_t4.png):
    # face block x -0.105..0.103, chin z 0.672, skin neck |x| < 0.045 down to 0.625; ear cups |x| 0.135..0.187,
    # z 0.706..0.87 (+ headband over the top) → above the arm band, so they stay with the head; hair up to |x| 0.157.
    # Sleeves z 0.536..0.660 (hands 0.597..0.641, to |x| 0.466); torso half-width 0.12..0.133; hood + dark lining
    # around the neck z 0.60..0.70, |x| <= 0.153; legs split below z 0.31. Painted mouth = a closed smile:
    # x -0.030..0.029, z 0.707..0.720 (used as mouth_rest as painted); eyes z 0.746..0.794 (white whites).
    #   hood_grey_top 0.71 = grey hood faces above the neck cut go to the body; below_chin 0.669 = under the chin only the
    #   skin neck stays with the head (the dark collar lining goes to the body); local_caps = cut caps take the colour
    #   of the faces next to them (own UVs: a nearby patch of the same colour), tex_export 2048 = 2048 px in the GLB.
    "blokbek": dict(sw=0.158, arm=(0.54, 0.66), arm_pad=0.01, crotch=0.31, neck=0.63, tip=0.46,
                    hood_to_body=False, hair_to_head=False, hood_grey_top=0.71, below_chin=0.669, plug_band=0.015,
                    mouth=(-0.034, 0.034, 0.703, 0.723), eyes=(-0.080, 0.080, 0.746, 0.794),
                    mouth_dark=(0.25, 0.11, 0.085), mouth_red=(0.78, 0.32, 0.26),
                    skin_cheeks=True, follow_face=True, local_fill=True, local_caps=True,
                    tex_export=2048, jpeg_q=(85, 80), max_bytes=1_300_000,
                    island_min=0.004, drop_walls=True, keep_orient=True, src_normals=True,
                    collar_sink=(0.62, 0.10)),  # t4's curls, pockets and laces are small separate blocks: keep all but specks
    # # Blokbek v2 (5 Dec 2026): new Tripo model tools/blender/sources/blokbek_t2.glb (19.3k tris, ~0.99 m, arm span 1.0 m).
    # # Measured with measure() + analysis_renders() (docs/plan/blokbek-v2/). Head block = x -0.108..0.115, chin z 0.695,
    # # hairline 0.846, top 0.99; skin neck 0.659..0.695 inside the hood (hood up to ~0.735 at the back); torso half-width
    # # 0.131..0.138; sleeves z 0.579..0.713, hands |x| 0.425..0.50; legs split below z 0.30.
    # #   neck 0.657 = collar line (the skin neck goes with the head, the cut + neck plug stay hidden in the hood);
    # #   plug_band 0.02 = only the neck cap is extruded, never the chin underside (that stretched a dark wall = "shadowy chin");
    # #   chin = repaint the head block's underside / bottom edge in skin (Tripo baked it hair-brown, reads as a beard);
    # #   rest_smile = calm closed smile instead of the painted open smile with tongue (the 4 Dec approved look);
    # #   lid_grey = the lids also cover the grey eye whites.
    # "blokbek": dict(sw=0.155, arm=(0.58, 0.71), arm_pad=0.015, crotch=0.30, neck=0.657, tip=0.495,
    #                 hood_to_body=True, hood_band=0.08, hair_to_head=False, plug_band=0.02,
    #                 mouth=(-0.040, 0.042, 0.720, 0.757), eyes=(-0.077, 0.079, 0.775, 0.820),
    #                 chin=dict(z=0.695, halfw=0.106), rest_smile=True, lid_grey=True, skin_cheeks=True, follow_face=True,
    #                 local_fill=True, back_clean=dict(z=(0.50, 0.64), halfw=0.10)),
    # Blokbek v1 (old model public/models/raw/blokbek_t.glb, until 5 Dec 2026):
    # "blokbek": dict(sw=0.152, arm=(0.56, 0.69), crotch=0.29, neck=0.685, hood_to_body=True, hair_to_head=False,
    #                 mouth=(-0.039, 0.039, 0.709, 0.745), eyes=(-0.078, 0.076, 0.762, 0.801)),
}


def _px_of(img):
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(H, W, 4)


def _face_colour(f, uvl, px):
    H, W = px.shape[:2]
    u = sum(l[uvl].uv.x for l in f.loops) / len(f.loops); v = sum(l[uvl].uv.y for l in f.loops) / len(f.loops)
    return px[min(H - 1, max(0, int(v * H))), min(W - 1, max(0, int(u * W))), :3]


def _is_hoodie_black(c):
    return c.max() < 0.16 and abs(c[0] - c[2]) < 0.035


def _is_grey(c):
    return (c.max() - c.min()) < 0.12 and c.mean() > 0.35


def _is_skin(c):
    return c[0] > 0.5 and c[0] > c[2] * 1.5


def _is_hair(c):
    return c.max() < 0.35 and c[0] > c[2] * 1.25 and c[0] > 0.06


def bisect(low, p):
    """Slice along the cut planes so every part boundary is a clean straight edge."""
    sw, (alo, ahi), crotch, neck = p["sw"], p["arm"], p["crotch"], p["neck"]
    xe = (sw + p.get("tip", 0.49)) / 2; pad = p.get("arm_pad", 0.025)
    planes = [((sw, 0, 0), (1, 0, 0)), ((-sw, 0, 0), (1, 0, 0)), ((xe, 0, 0), (1, 0, 0)), ((-xe, 0, 0), (1, 0, 0)),
              ((0, 0, neck), (0, 0, 1)), ((0, 0, crotch), (0, 0, 1)), ((0, 0, alo - pad), (0, 0, 1)), ((0, 0, ahi + pad), (0, 0, 1))]
    global PLANES
    PLANES = planes + [((0, 0, 0), (1, 0, 0))]
    bm = bmesh.new(); bm.from_mesh(low.data)
    for co, no in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V(co), plane_no=V(no), dist=0.0005)
    # legs split at x=0, only below the crotch
    legs = [f for f in bm.faces if f.calc_center_median().z < crotch + 0.01]
    gl = list({v for f in legs for v in f.verts}) + list({e for f in legs for e in f.edges}) + legs
    bmesh.ops.bisect_plane(bm, geom=gl, plane_co=V((0, 0, 0)), plane_no=V((1, 0, 0)), dist=0.0005)
    bm.to_mesh(low.data); bm.free(); low.data.update()


def classify(low, p):
    img = low.data.materials[0].node_tree.nodes["Image Texture"].image
    px = _px_of(img)
    bm = bmesh.new(); bm.from_mesh(low.data); uvl = bm.loops.layers.uv.active
    sw, (alo, ahi), crotch, neck = p["sw"], p["arm"], p["crotch"], p["neck"]
    xe = (sw + p.get("tip", 0.49)) / 2  # elbow halfway along the arm
    lab = {}
    for f in bm.faces:
        c = f.calc_center_median()
        col = None
        if p.get("hair_to_head") and c.z > p.get("hair_zmin", crotch) and abs(c.x) < p.get("hair_x", 0.3):
            col = _face_colour(f, uvl, px)
            if _is_hair(col) or (p.get("dark_is_hair") and col.mean() < p["dark_is_hair"]):
                lab[f.index] = "head"; continue
        if p.get("head_x") and c.z >= neck and abs(c.x) < p["head_x"]:
            lab[f.index] = "head"; continue
        pad = p.get("arm_pad", 0.025)
        if alo - pad < c.z < ahi + pad and abs(c.x) > sw:
            side = "W" if c.x < 0 else "P"
            part = ("sh" if abs(c.x) < xe else "el") + side
        elif c.z < crotch:
            part = "legL" if c.x < 0 else "legR"
        elif c.z >= neck:
            part = "head"
            if p.get("hood_grey_top") and c.z < p["hood_grey_top"]:
                col = _face_colour(f, uvl, px)
                if _is_grey(col): part = "body"
                elif p.get("below_chin") and c.z < p["below_chin"] and abs(c.x) < 0.12 and not _is_skin(col): part = "body"
            if p.get("hood_to_body") and c.z < neck + p.get("hood_band", 0.06):
                col = _face_colour(f, uvl, px)
                if _is_hoodie_black(col): part = "body"
                # below the chin only the skin neck belongs to the head (dark collar edges would turn with it)
                elif p.get("chin") and c.z < p["chin"]["z"] - 0.003 and abs(c.x) < 0.12 and not _is_skin(col): part = "body"
        else:
            part = "body"
        lab[f.index] = part
    bm.free()
    return lab, xe


def _on_plane(co, planes, tol=0.0015):
    for pc, pn in planes:
        if abs((co - V(pc)).dot(V(pn))) < tol: return True
    return False


def _best_uv(bm, px):
    """UV of a dark but real colour of this part (used to paint lids / plugs)."""
    uvl = bm.loops.layers.uv.active
    H, W = px.shape[:2]
    lums = []
    for f in bm.faces:
        u = sum(l[uvl].uv.x for l in f.loops) / len(f.loops); v = sum(l[uvl].uv.y for l in f.loops) / len(f.loops)
        c = px[min(H - 1, max(0, int(v * H))), min(W - 1, max(0, int(u * W))), :3]
        if c.max() > 0.02: lums.append((float(c.mean()), (u, v)))
    if not lums: return None
    lums.sort(key=lambda t: t[0])
    return lums[len(lums) // 8][1]


LOCAL_FILL = False  # set per character by build_hinged (P[...]["local_fill"])
LOCAL_CAPS = False  # P[...]["local_caps"]: the cut-plane caps too (else they get the part's dark colour)
ORIENT = None       # P[...]["keep_orient"]: (BVH, normals) of the source; recalc_face_normals guesses wrong on
                    # self-intersecting blocks (hair), so faces still on the source surface take the source's side
NORMALS = None      # P[...]["src_normals"]: (BVH, per-face corners) of the source: every part keeps the source's
                    # own split normals (its weld + Auto Smooth would smear them into diagonal shading on the hair)
DROP_WALLS = False  # P[...]["drop_walls"]: closed blocks that touch along an edge are split apart (_split_fins)
                    # before the fin cut, which would otherwise delete their outer faces (holes on the hair)


def _uv_centre(f, uvl):
    n = len(f.loops)
    return (sum(l[uvl].uv.x for l in f.loops) / n, sum(l[uvl].uv.y for l in f.loops) / n)


def _local_uvs(bm, new, uvl):
    """local_fill: give each new fill face the colour of a real face next to it (not the part's darkest colour),
    so a hole closed in the middle of the skin stays skin coloured."""
    new = set(new); todo = list(new); done = {}
    for _ in range(64):
        rest = []
        for f in todo:
            nb = [g for e in f.edges for g in e.link_faces if g is not f and (g not in new or g in done)]
            if nb: g = nb[0]; done[f] = done[g] if g in done else _uv_centre(g, uvl)
            else: rest.append(f)
        if not rest or len(rest) == len(todo): break
        todo = rest
    for f, uv in done.items():
        for l in f.loops: l[uvl].uv = uv
    return len(done)


def _cap(bm, px, planes=(), all_open=False):
    """Close openings with a lid in the part's own dark colour (solid block ends, no hollow tubes).
    all_open=False: only loops lying on the cut planes. all_open=True (M2): EVERY remaining boundary loop."""
    uvl = bm.loops.layers.uv.active
    best = _best_uv(bm, px)
    if all_open:
        bnd = [e for e in bm.edges if e.is_boundary]
    else:
        bnd = [e for e in bm.edges if e.is_boundary and _on_plane(e.verts[0].co, planes) and _on_plane(e.verts[1].co, planes)]
    if not bnd: return 0
    res = bmesh.ops.holes_fill(bm, edges=bnd, sides=0)
    new = res.get("faces", [])
    if new:
        tri = bmesh.ops.triangulate(bm, faces=new)
        new = tri.get("faces", new)
        if LOCAL_FILL and (all_open or LOCAL_CAPS):
            _local_uvs(bm, new, uvl)
        elif best:
            for f in new:
                for l in f.loops: l[uvl].uv = best
    return len(new)


# ---- 25 Nov fixes (M1, M2, M3): see docs/3d/reexport-steps.md -------------------------------------------
ISLAND_MIN = 0.03     # M1: drop loose islands whose bounding-box diagonal is under 3 cm (≈ 23 stage px)
WELD = 0.0001         # weld vertices closer than 0.1 mm (Tripo/glTF splits verts at old UV seams → fake holes)
NECK_PLUG = 0.015     # M3: head block reaches 1.5 cm down into the body, so turning never opens the collar
NECK_SHRINK = 0.94    #     …and is 6 % narrower than the neck cut, so it stays hidden inside the collar


def weld(bm, dist=WELD):
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=dist)
    bmesh.ops.dissolve_degenerate(bm, dist=dist * 0.1, edges=bm.edges[:])
    wire = [e for e in bm.edges if e.is_wire]
    if wire: bmesh.ops.delete(bm, geom=wire, context="EDGES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose: bmesh.ops.delete(bm, geom=loose, context="VERTS")


def islands(bm):
    seen = set(); out = []
    for f in bm.faces:
        if f in seen: continue
        seen.add(f); stack = [f]; isl = []
        while stack:
            g = stack.pop(); isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen: seen.add(h); stack.append(h)
        out.append(isl)
    return out


def drop_small_islands(bm, min_diag=ISLAND_MIN):
    """M1: delete floating slivers (select linked → delete), always keeping the biggest piece."""
    isl = islands(bm)
    if len(isl) < 2: return 0
    def diag(fs):
        vs = {v for f in fs for v in f.verts}
        lo = V((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
        hi = V((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
        return (hi - lo).length
    big = max(isl, key=len)
    kill = [f for fs in isl if fs is not big and diag(fs) < min_diag for f in fs]
    if kill: bmesh.ops.delete(bm, geom=kill, context="FACES")
    weld(bm)  # removes the verts the deleted faces leave behind
    return len(kill)


def nonmanifold(bm):
    """Edges that are not exactly 2-face (open boundary, wire, or >2 faces). Must be 0 before export (M2)."""
    return sum(1 for e in bm.edges if not e.is_manifold)


def neck_plug(bm, neck, depth=NECK_PLUG, shrink=NECK_SHRINK, band=0.07, halfw=0.13):
    """M3: extrude the head's bottom lid down into the body (hidden inside the collar)."""
    bm.normal_update()
    lid = []
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.z < -0.7 and neck - 0.005 < c.z < neck + band and abs(c.x) < halfw: lid.append(f)
    if not lid: return 0
    ret = bmesh.ops.extrude_face_region(bm, geom=lid)
    vs = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
    cx = sum(v.co.x for v in vs) / len(vs); cy = sum(v.co.y for v in vs) / len(vs)
    for v in vs:
        v.co.x = cx + (v.co.x - cx) * shrink; v.co.y = cy + (v.co.y - cy) * shrink; v.co.z -= depth
    bmesh.ops.delete(bm, geom=lid, context="FACES")
    return len(lid)


def _boundary_loops(bm):
    bnd = {e for e in bm.edges if e.is_boundary}; out = []
    while bnd:
        e = bnd.pop(); comp = [e]; stack = [e]
        while stack:
            x = stack.pop()
            for v in x.verts:
                for y in v.link_edges:
                    if y in bnd: bnd.remove(y); comp.append(y); stack.append(y)
        out.append(comp)
    return out


def sunk_fill(bm, px, zmin, dz, min_w=0.15):
    """Body collar (P["collar_sink"] = (zmin, dz)): the wide open loop around the neck (centre above zmin, wider
    than min_w) is closed with a fan to a point dz BELOW its centre, in the part's dark lid colour: it reads as the
    hood's dark lining, like the source's V under the chin. holes_fill would stretch a flat grey sheet across the
    collar opening, right in front of the neck."""
    uvl = bm.loops.layers.uv.active
    best = _best_uv(bm, px)
    n = 0
    for loop in _boundary_loops(bm):
        vs = {v for e in loop for v in e.verts}
        c = sum((v.co for v in vs), V()) / len(vs)
        xs = [v.co.x for v in vs]
        if c.z < zmin or max(xs) - min(xs) < min_w: continue
        cv = bm.verts.new(c - V((0, 0, dz)))
        for e in loop:
            l = e.link_loops[0]
            a, b = l.vert, l.link_loop_next.vert
            try:
                f = bm.faces.new((b, a, cv))
            except ValueError:
                continue
            if best:
                for fl in f.loops: fl[uvl].uv = best
            n += 1
    return n


def fan_fill(bm, px):
    """Close every open loop with a fan to its centre. Unlike holes_fill this never fails (twisted loops along
    colour-based cuts such as Lola's hair); the fan sits inside the part, where nobody sees it."""
    uvl = bm.loops.layers.uv.active
    best = _best_uv(bm, px)
    n = 0
    for loop in _boundary_loops(bm):
        vs = {v for e in loop for v in e.verts}
        c = bm.verts.new(sum((v.co for v in vs), V()) / len(vs))
        for e in loop:
            l = e.link_loops[0]  # the one face on this boundary edge: a → b
            a, b = l.vert, l.link_loop_next.vert
            try:
                f = bm.faces.new((b, a, c))
            except ValueError:
                continue
            if LOCAL_FILL:  # colour of the real face on this rim edge
                uv = _uv_centre(l.face, uvl)
                for fl in f.loops: fl[uvl].uv = uv
            elif best:
                for fl in f.loops: fl[uvl].uv = best
            n += 1
    return n


def _split_fins(bm):
    """Two closed blocks that touch along an edge (or a vertex) share it after the weld: the edge gets 4 faces and
    the fin cut would delete the blocks' big outer faces (holes). Instead give every solid its own copy: faces
    connected through ordinary (2-face) edges form one solid; each solid that touches a fin is split off."""
    fin = [e for e in bm.edges if len(e.link_faces) > 2]
    bow = [v for v in bm.verts if v.link_faces and not v.is_manifold and all(len(e.link_faces) <= 2 for e in v.link_edges)]
    if not fin and not bow: return 0
    bm.faces.index_update()
    comp, n = {}, 0
    for f0 in bm.faces:
        if f0 in comp: continue
        stack = [f0]; comp[f0] = n
        while stack:
            f = stack.pop()
            for e in f.edges:
                if len(e.link_faces) != 2: continue
                for g in e.link_faces:
                    if g not in comp: comp[g] = n; stack.append(g)
        n += 1
    touch = {comp[f] for e in fin for f in e.link_faces} | {comp[f] for v in bow for f in v.link_faces}
    groups = {}
    for f, c in comp.items():
        if c in touch: groups.setdefault(c, []).append(f)
    for c, fs in list(groups.items())[1:]:
        bmesh.ops.split(bm, geom=fs, use_only_faces=False)
    return len(groups)


def repair_manifold(bm, px, rounds=8):
    """M2: dedupe faces, cut away fins (edges with >2 faces) and bow-tie verts, then close every loop."""
    if DROP_WALLS: _split_fins(bm)
    for _ in range(rounds):
        bm.verts.index_update()
        seen = set(); dup = []
        for f in bm.faces:
            k = frozenset(v.index for v in f.verts)
            if k in seen: dup.append(f)
            else: seen.add(k)
        if dup: bmesh.ops.delete(bm, geom=dup, context="FACES")
        bm.verts.index_update()
        bad = set()
        for e in bm.edges:
            if len(e.link_faces) > 2: bad.update(e.link_faces)
        for v in bm.verts:
            if not v.link_faces: continue
            nb = sum(1 for e in v.link_edges if e.is_boundary)
            if nb not in (0, 2) or (nb == 0 and not v.is_manifold): bad.update(v.link_faces)
        if bad: bmesh.ops.delete(bm, geom=list(bad), context="FACES")
        weld(bm); _split_fins(bm) if DROP_WALLS else None
        if not any(e.is_boundary for e in bm.edges) and nonmanifold(bm) == 0: break
        _cap(bm, px, all_open=True)
        weld(bm); _split_fins(bm) if DROP_WALLS else None
        fan_fill(bm, px)
        if nonmanifold(bm) == 0: break
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def clean_part(bm, px, name, p=None):
    """Weld → drop slivers → cap the cut planes → close everything else → (head) neck plug → outward normals."""
    weld(bm)
    dropped = drop_small_islands(bm, (p or {}).get("island_min", ISLAND_MIN))
    _cap(bm, px, PLANES)
    sunk = 0
    if name == "body" and p and p.get("collar_sink"):
        sunk = sunk_fill(bm, px, *p["collar_sink"])
    repair_manifold(bm, px)
    plug = neck_plug(bm, p["neck"], band=p.get("plug_band", 0.07)) if (name == "head" and p and NECK_PLUG) else 0
    if plug: repair_manifold(bm, px)  # the extrude can touch a fan-filled loop → re-close
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    flipped = _orient(bm) if ORIENT else 0
    return {"dropped": dropped, "plug": plug, "nonmanifold": nonmanifold(bm), "flipped": flipped, "sunk": sunk}


def _orient(bm, tol=0.0005):
    tree, normals = ORIENT
    bm.normal_update(); n = 0
    for f in bm.faces:
        loc, _, i, d = tree.find_nearest(f.calc_center_median())
        if i is not None and d < tol and f.normal.dot(normals[i]) < -0.5:
            f.normal_flip(); n += 1
    bm.normal_update()
    return n


def _src_normals(ob, tol=0.0005):
    """Custom split normals from the source: a face on the source surface takes, per corner, the normal of the
    nearest corner of the nearest source face; faces added by the clean-up (caps, fills) stay flat."""
    tree, polys = NORMALS
    me, mw = ob.data, ob.matrix_world
    me.shade_smooth()
    out = [None] * len(me.loops); hit = 0
    for poly in me.polygons:
        loc, _, i, d = tree.find_nearest(mw @ poly.center)
        ok = i is not None and d < tol and polys[i][0].dot(poly.normal) > 0.5
        hit += ok
        for li in poly.loop_indices:
            if not ok: out[li] = poly.normal.copy(); continue
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            out[li] = min(polys[i][1], key=lambda c: (c[0] - co).length_squared)[1]
    me.normals_split_custom_set([tuple(n) for n in out])
    return hit


def _match_normals(quads, head_ob):
    """With src_normals the face under the mouth/lid quads is shaded by the source's own normals; a flat quad then
    reads as a lighter box. Each quad corner takes the head's corner normal nearest to it."""
    from mathutils.bvhtree import BVHTree
    me, mw = head_ob.data, head_ob.matrix_world
    tree = BVHTree.FromPolygons([mw @ v.co for v in me.vertices], [pl.vertices[:] for pl in me.polygons])
    cn = me.corner_normals; rot = mw.to_3x3().inverted().transposed()
    for q in quads:
        qm, qw = q.data, q.matrix_world; qrot = qw.to_3x3().transposed()  # world → quad local (rotation only)
        q.data.shade_smooth(); out = []
        for l in qm.loops:
            co = qw @ qm.vertices[l.vertex_index].co
            _, _, i, _ = tree.find_nearest(co)
            pl = me.polygons[i]
            li = min(pl.loop_indices, key=lambda k: (mw @ me.vertices[me.loops[k].vertex_index].co - co).length_squared)
            out.append(tuple((qrot @ (rot @ cn[li].vector)).normalized()))
        qm.normals_split_custom_set(out)


def harden(obs, angle=30.0):
    """M5: smooth inside a block, hard on edges sharper than `angle` (= Shade Auto Smooth, but baked into
    the mesh data so the glTF exporter writes split normals without needing a modifier)."""
    for ob in obs:
        me = ob.data
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
        me.update()


CLEAN = {}


def split_parts(low, lab, p=None):
    img = low.data.materials[0].node_tree.nodes["Image Texture"].image
    px = _px_of(img)
    parts = {}
    for name in sorted(set(lab.values())):
        ob = low.copy(); ob.data = low.data.copy(); ob.name = name + "_mesh"
        bpy.context.scene.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if lab[f.index] != name], context="FACES")
        CLEAN[name] = clean_part(bm, px, name, p)
        bm.to_mesh(ob.data); bm.free()
        if NORMALS: CLEAN[name]["src_normals"] = _src_normals(ob)
        parts[name] = ob
    bpy.data.objects.remove(low, do_unlink=True)
    return parts


def _centre_y(ob):
    ys = [v.co.y for v in ob.data.vertices]
    return (min(ys) + max(ys)) / 2


def hang_arms(parts, p, xe):
    """Rotate each T-pose arm down about its shoulder so it hangs; returns hinge points (metres)."""
    sw, (alo, ahi) = p["sw"], p["arm"]
    t = ahi - alo; zc = (alo + ahi) / 2
    hinges = {}
    for side, sgn in (("W", -1), ("P", 1)):
        up, lo = parts.get("sh" + side), parts.get("el" + side)
        yc = _centre_y(up)
        piv = V((sgn * (sw + t / 2), yc, zc))
        ang = math.radians(90 if sgn > 0 else -90)
        R = Matrix.Translation(piv) @ Matrix.Rotation(ang, 4, "Y") @ Matrix.Translation(-piv)
        for ob in (up, lo):
            ob.data.transform(R); ob.data.update()
        elbow = R @ V((sgn * xe, yc, zc))
        zs = [v.co.z for v in lo.data.vertices]
        tip = V((piv.x, yc, min(zs) + 0.015))
        hinges[side] = (piv, elbow, tip)
    return hinges


def _render_face(head_ob, p):
    """Flat-colour front render of the head → numpy (for mouth/eye frames). 2000 px per metre."""
    sc = bpy.context.scene
    keep = {o: o.hide_render for o in bpy.data.objects}
    for o in bpy.data.objects: o.hide_render = (o != head_ob)
    mat = head_ob.data.materials[0]; nt = mat.node_tree
    tex = nt.nodes["Image Texture"]; out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
    bsdf = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); nt.links.new(em.outputs[0], out.inputs["Surface"])
    cam = bpy.data.cameras.new("facecam"); cam.type = "ORTHO"; cam.ortho_scale = 0.5
    co = bpy.data.objects.new("facecam", cam); sc.collection.objects.link(co)
    zc = (p["eyes"][2] + p["mouth"][3]) / 2
    co.location = (0, -3, zc); co.rotation_euler = (math.radians(90), 0, 0)
    old = (sc.camera, sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath, sc.view_settings.view_transform, sc.render.film_transparent)
    sc.camera = co; sc.render.resolution_x = sc.render.resolution_y = 1000
    sc.view_settings.view_transform = "Standard"; sc.render.film_transparent = True
    path = os.path.join(OUT, "_face_tmp.png"); sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    sc.camera, sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath, sc.view_settings.view_transform, sc.render.film_transparent = old
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"]); nt.nodes.remove(em)
    bpy.data.objects.remove(co, do_unlink=True)
    for o, h in keep.items(): o.hide_render = h
    im = bpy.data.images.load(path, check_existing=False)
    a = _px_of(im)[::-1]  # top row first
    bpy.data.images.remove(im)
    def to_px(x, z): return int(round(500 + x * 2000)), int(round(500 - (z - zc) * 2000))
    return a, to_px


def _img_from(arr, name):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.pixels.foreach_set(np.ascontiguousarray(arr[::-1]).astype(np.float32).ravel())
    im.pack()
    return im


def _quad(name, x0, x1, z0, z1, y, img, parent_col, y1=None):
    """y = depth at the bottom edge (z0); y1 = depth at the top edge (default y: a vertical quad)."""
    y1 = y if y1 is None else y1
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x0, y, z0), (x1, y, z0), (x1, y1, z1), (x0, y1, z1)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UV")
    for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[i].uv = (u, v)
    mat = bpy.data.materials.new(name + "_mat"); mat.use_nodes = True
    nt = mat.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.85
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img; tn.interpolation = "Closest"
    nt.links.new(tn.outputs["Color"], b.inputs["Base Color"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); parent_col.objects.link(ob)
    return ob


def _surface_y(head_ob, x0, x1, z0, z1, n=9):
    """Depth of a plane that lies on the face skin over a rect, tilted with the face (it leans back toward the chin):
    rays from the front on an n×n grid → least-squares y = k·z + b → pushed forward until every hit is behind it.
    Returns (y at z0, y at z1)."""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromObject(head_ob, bpy.context.evaluated_depsgraph_get())
    zs, ys = [], []
    for x in np.linspace(x0, x1, n):
        for z in np.linspace(z0, z1, n):
            hit = bvh.ray_cast(V((x, -2.0, z)), V((0, 1, 0)))
            if hit[0] is not None: zs.append(z); ys.append(hit[0].y)
    if len(zs) < 3: y = min(ys) if ys else 0.0; return y, y
    zs, ys = np.array(zs), np.array(ys)
    k, b = np.polyfit(zs, ys, 1)
    b -= max(0.0, float((k * zs + b - ys).max()))   # every hit at or behind the plane
    return float(k * z0 + b), float(k * z1 + b)


def closed_smile(f, mw, u, ink):
    """Calm closed smile (the 4 Dec approved look, blokbek_clean_face.py): a flat dark U, centred, one line thick.
    f = skin-filled frame, mw = mouth width in px, u = one face pixel (~6 mm)."""
    h, w = f.shape[:2]; cx, cy = w // 2, h // 2
    t = max(2, int(round(u * 1.15)))            # line thickness ≈ the face's brow/eye lines
    half = int(mw * 0.36); c = max(2, t)        # bottom bar half width, corner width
    f[cy:cy + t, cx - half:cx + half, :3] = ink                       # bottom of the U
    f[cy - t:cy, cx - half - c:cx - half, :3] = ink                   # raised left corner
    f[cy - t:cy, cx + half:cx + half + c, :3] = ink                   # raised right corner
    return f


def fix_chin(low, p):
    """Repaint the head block's underside and its bottom edge in skin colour, in the baked texture (at the source).
    p["chin"] = {"z": chin height, "halfw": half width of the face block}. Faces facing down at the chin, in front of the
    back of the neck, are filled with skin; dark texels on the face's bottom rows (within 1 cm) become skin too."""
    ch = p["chin"]; z0, hw = ch["z"], ch["halfw"]
    me = low.data; img = me.materials[0].node_tree.nodes["Image Texture"].image
    W, H = img.size; a = _px_of(img).copy()
    bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active; bm.normal_update()
    # skin = median of the face front between the mouth and the chin
    mx0, mx1, mz0, _ = p["mouth"]
    neck_vs = [v.co for v in bm.verts if p["neck"] + 0.005 < v.co.z < z0 - 0.005 and abs(v.co.x) < 0.06]
    y_back = max(v.y for v in neck_vs) if neck_vs else 0.0
    fill_all, fill_dark = [], []
    for f in bm.faces:
        c = f.calc_center_median()
        if abs(c.x) > hw or c.y > y_back + 0.002: continue
        if f.normal.z < -0.6 and abs(c.z - z0) < 0.012: fill_all.append(f)
        elif f.normal.y < -0.6 and z0 - 0.003 < c.z < z0 + 0.012: fill_dark.append(f)
    def tri_px(fs):
        out = []
        for f in fs:
            uv = [np.array(l[uvl].uv) * (W, H) for l in f.loops]
            for k in range(1, len(uv) - 1):
                t = np.array([uv[0], uv[k], uv[k + 1]])
                x0, y0 = np.floor(t.min(0)).astype(int) - 1; x1, y1 = np.ceil(t.max(0)).astype(int) + 2
                x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
                if x1 <= x0 or y1 <= y0: continue
                xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
                (ax, ay), (bx, by), (cx, cy) = t
                d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(d) < 1e-9: continue
                l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
                l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
                e = 1.5 / max(1.0, math.sqrt(abs(d)))
                m = (l1 >= -e) & (l2 >= -e) & (1 - l1 - l2 >= -e)
                out.append((y0, y1, x0, x1, m))
        return out
    # skin sample: texels of front faces between mouth and chin
    sk = []
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.y < -0.6 and z0 + 0.012 < c.z < mz0 - 0.004 and mx0 < c.x < mx1: sk.append(_face_colour(f, uvl, a))
    skin = np.median(np.array(sk), axis=0) if sk else np.array([0.968, 0.678, 0.35])
    n_all = n_dark = 0
    for y0, y1, x0, x1, m in tri_px(fill_all):
        blk = a[y0:y1, x0:x1, :3]; blk[m] = skin; n_all += int(m.sum())
    for y0, y1, x0, x1, m in tri_px(fill_dark):
        blk = a[y0:y1, x0:x1, :3]; lum = blk.mean(2)
        dk = m & (lum < skin.mean() * 0.8); blk[dk] = skin; n_dark += int(dk.sum())
    bm.free()
    img.pixels.foreach_set(a.ravel()); img.update()
    if img.packed_file: img.pack()
    elif img.filepath_raw: img.save()  # file-backed (rebuild saved <cid>_tex.jpg): copies/exports reload from disk
    return {"under_faces": len(fill_all), "edge_faces": len(fill_dark), "px_under": n_all, "px_edge": n_dark,
            "skin": [round(float(x), 3) for x in skin]}


def paint_out_back(low, p):
    """p["back_clean"] = {"z": (lo, hi), "halfw": w}: bright texels on the faces that look backwards (+Y) in that band
    (Blokbek v2: a drawstring tip Tripo painted on the hoodie's back, z 0.54-0.58) become the band's median dark colour."""
    bc = p["back_clean"]; (z0, z1), hw = bc["z"], bc["halfw"]
    me = low.data; img = me.materials[0].node_tree.nodes["Image Texture"].image
    W, H = img.size; a = _px_of(img).copy()
    bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active; bm.normal_update()
    fs = [f for f in bm.faces if f.normal.y > 0.6 and z0 < f.calc_center_median().z < z1 and abs(f.calc_center_median().x) < hw]
    cols = np.array([_face_colour(f, uvl, a) for f in fs]) if fs else np.zeros((0, 3))
    dark = cols[cols.mean(1) < 0.3]
    base = np.median(dark, axis=0) if len(dark) else np.array([0.11, 0.09, 0.125])
    n = 0
    for f in fs:
        uv = [np.array(l[uvl].uv) * (W, H) for l in f.loops]
        for k in range(1, len(uv) - 1):
            t = np.array([uv[0], uv[k], uv[k + 1]])
            x0, y0 = np.floor(t.min(0)).astype(int) - 1; x1, y1 = np.ceil(t.max(0)).astype(int) + 2
            x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
            if x1 <= x0 or y1 <= y0: continue
            xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            (ax, ay), (bx, by), (cx, cy) = t
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-9: continue
            l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
            l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
            e = 1.5 / max(1.0, math.sqrt(abs(d)))
            m = (l1 >= -e) & (l2 >= -e) & (1 - l1 - l2 >= -e)
            blk = a[y0:y1, x0:x1, :3]; hit = m & (blk.mean(2) > 0.3) & (blk.max(2) - blk.min(2) < 0.15); blk[hit] = base; n += int(hit.sum())
    bm.free()
    img.pixels.foreach_set(a.ravel()); img.update()
    if img.packed_file: img.pack()
    elif img.filepath_raw: img.save()
    return {"faces": len(fs), "px": n, "colour": [round(float(x), 3) for x in base]}


def face_parts(head_ob, p):
    """mouth_0..3 (closed → wide open) and lids (blink), sitting 1.5 mm in front of the face."""
    a, to_px = _render_face(head_ob, p)
    mx0, mx1, mz0, mz1 = p["mouth"]; pad = 0.008
    X0, Z1 = to_px(mx0 - pad, mz1 + pad); X1, Z0 = to_px(mx1 + pad, mz0 - pad)
    crop = a[Z1:Z0, X0:X1].copy()
    h, w = crop.shape[:2]
    # skin: the band between the chin seam and the mouth, mouth-wide
    sx0, sz_top = to_px(mx0, mz0 - 0.003); sx1, sz_bot = to_px(mx1, p["neck"] + 0.005)
    skin_patch = a[sz_top:max(sz_top + 2, sz_bot), sx0:sx1, :3].reshape(-1, 3)
    skin_patch = skin_patch[skin_patch.mean(1) > 0.35]
    skin = np.median(skin_patch, axis=0)
    if p.get("skin_cheeks"):  # cheeks beside the mouth: same rows, same light as the mouth quad (the chin is darker)
        cz0, cz1 = to_px(0, mz1)[1], to_px(0, mz0)[1]
        cl = a[cz0:cz1, to_px(mx0 - pad - 0.03, 0)[0]:to_px(mx0 - pad - 0.004, 0)[0], :3].reshape(-1, 3)
        cr = a[cz0:cz1, to_px(mx1 + pad + 0.004, 0)[0]:to_px(mx1 + pad + 0.03, 0)[0], :3].reshape(-1, 3)
        ck = np.concatenate([cl, cr]); ck = ck[(ck.mean(1) > 0.35) & (ck[:, 0] > ck[:, 2] * 1.5)]
        if len(ck): skin = np.median(ck, axis=0)
    rgb = crop[:, :, :3].reshape(-1, 3); lum = rgb.mean(1)
    dark = rgb[np.argsort(lum)[: max(4, len(lum) // 50)]].mean(0)
    redness = rgb[:, 0] - rgb[:, 1]
    red = rgb[np.argsort(redness)[-max(4, len(lum) // 50):]].mean(0)
    white = rgb[np.argsort(lum)[-max(4, len(lum) // 50):]].mean(0)
    if white.mean() < 0.7: white = np.array([0.95, 0.95, 0.95])
    if p.get("mouth_dark"): dark = np.array(p["mouth_dark"])
    if p.get("mouth_red"): red = np.array(p["mouth_red"])

    def blank():
        f = np.ones((h, w, 4), dtype=np.float32); f[:, :, :3] = skin; return f
    u = max(2, int(round(0.006 * 2000)))  # one "voxel pixel" ≈ 6 mm
    cx, cy = w // 2, h // 2
    def rect(f, x0, y0, x1, y1, c): f[max(0, y0):max(0, y1), max(0, x0):max(0, x1), :3] = c
    mw = int((mx1 - mx0) * 2000)
    f0 = blank(); rect(f0, cx - int(mw * 0.32), cy - u // 2, cx + int(mw * 0.32), cy + u // 2 + 1, dark)
    f1 = blank(); rect(f1, cx - int(mw * 0.26), cy - u, cx + int(mw * 0.26), cy + u, dark)
    rect(f1, cx - int(mw * 0.26) + u // 2, cy - u // 2, cx + int(mw * 0.26) - u // 2, cy + u - u // 2, red)
    f2 = blank(); hh = int(h * 0.22)
    rect(f2, cx - int(mw * 0.36), cy - hh, cx + int(mw * 0.36), cy + hh, dark)
    rect(f2, cx - int(mw * 0.36) + u // 2, cy - hh + u // 2, cx + int(mw * 0.36) - u // 2, cy - hh + u, white)
    rect(f2, cx - int(mw * 0.36) + u // 2, cy - hh + u, cx + int(mw * 0.36) - u // 2, cy + hh - u // 2, red)
    hw = int(h * 0.34)
    f3 = blank()
    rect(f3, cx - int(mw * 0.42), cy - hw, cx + int(mw * 0.42), cy + hw, dark)
    rect(f3, cx - int(mw * 0.42) + u // 2, cy - hw + u // 2, cx + int(mw * 0.42) - u // 2, cy - hw + u, white)
    rect(f3, cx - int(mw * 0.42) + u // 2, cy - hw + u, cx + int(mw * 0.42) - u // 2, cy + hw - u // 2, red)
    rest = crop.copy(); rest[:, :, 3] = 1.0
    if p.get("rest_smile"):
        rest = closed_smile(blank(), mw, u, dark)
    ex0, ex1, ez0, ez1 = p["eyes"]
    y = min(v.co.y for v in head_ob.data.vertices if abs(v.co.x) < 0.05 and ez0 < v.co.z < ez1) - 0.0015
    col = head_ob.users_collection[0]
    obs = []
    for k, f in enumerate([f0, f1, f2, f3, rest]):
        nm = f"mouth_{k}" if k < 4 else "mouth_rest"
        if p.get("follow_face"):  # the face leans back toward the chin: tilt each quad to sit just on the skin
            qa, qb = _surface_y(head_ob, mx0 - pad, mx1 + pad, mz0 - pad, mz1 + pad)
            obs.append(_quad(nm, mx0 - pad, mx1 + pad, mz0 - pad, mz1 + pad, qa - 0.0015 - 0.0003 * (k + 1),
                             _img_from(f, nm + "_tex"), col, y1=qb - 0.0015 - 0.0003 * (k + 1)))
            continue
        obs.append(_quad(nm, mx0 - pad, mx1 + pad, mz0 - pad, mz1 + pad, y - 0.0003 * (k + 1), _img_from(f, nm + "_tex"), col))
    # eyelids: one tight quad per eye (dark blob), skin sampled just under that eye
    LX0, LZ1 = to_px(ex0, ez1); LX1, LZ0 = to_px(ex1, ez0)
    reg = a[LZ1:LZ0, LX0:LX1, :3]
    m_ = reg.mean(2); sat_ = reg.max(2) - reg.min(2)
    dk = (m_ < 0.3) | ((m_ > 0.8) & (sat_ < 0.12))  # pupils + eye whites
    if p.get("lid_grey"): dk |= (sat_ < 0.08) & (m_ < 0.8)  # grey eye whites (skin is always saturated)
    # one eye per half of the face (split at x = 0): two runs that touch, or a faint eye, still give 2 lids
    mid = to_px(0, ez0)[0] - LX0
    runs = []
    for lo, hi in ((0, mid), (mid, dk.shape[1])):
        cols = np.where(dk[:, lo:hi].any(0))[0] + lo
        rs = [r for r in (np.split(cols, np.where(np.diff(cols) > 3)[0] + 1) if len(cols) else []) if len(r) > 4]
        if rs: runs.append(max(rs, key=len))
    for i, r in enumerate(sorted(runs, key=lambda r: r[0])):
        rows = np.where(dk[:, r[0]:r[-1] + 1].any(1))[0]
        x0p, x1p = LX0 + r[0] - 2, LX0 + r[-1] + 3
        z0p, z1p = LZ1 + rows[0] - 2, LZ1 + rows[-1] + 3
        below = a[min(a.shape[0] - 1, z1p + 3):min(a.shape[0], z1p + 9), x0p:x1p, :3].reshape(-1, 3)
        below = below[below.mean(1) > 0.35]
        sk = np.median(below, axis=0) if len(below) else skin
        if p.get("skin_cheeks"): sk = skin  # same cheek skin as the mouth frames (no lighter square on a blink)
        lh, lw = z1p - z0p, x1p - x0p
        lid = np.ones((lh, lw, 4), dtype=np.float32); lid[:, :, :3] = sk
        ly = int(lh * 0.6); lid[max(0, ly - u // 2):ly + u // 2 + 1, 1:lw - 1, :3] = dark if not p.get("mouth_dark") else np.array(p["mouth_dark"])
        X = lambda px_: (px_ - 500) / 2000
        zc = (p["eyes"][2] + p["mouth"][3]) / 2
        Z = lambda py_: zc + (500 - py_) / 2000
        if p.get("follow_face"):
            qa, qb = _surface_y(head_ob, X(x0p), X(x1p), Z(z1p), Z(z0p))
            obs.append(_quad(f"lid_{'L' if i == 0 else 'R'}", X(x0p), X(x1p), Z(z1p), Z(z0p), qa - 0.0025, _img_from(lid, f"lid{i}_tex"), col, y1=qb - 0.0025))
            continue
        obs.append(_quad(f"lid_{'L' if i == 0 else 'R'}", X(x0p), X(x1p), Z(z1p), Z(z0p), y - 0.0025, _img_from(lid, f"lid{i}_tex"), col))
    return obs


def _empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.location = loc; e.empty_display_size = 20
    if parent: e.parent = parent
    return e


def _attach(ob, parent):
    mw = ob.matrix_world.copy(); ob.parent = parent; ob.matrix_world = mw


def assemble(parts, hinges, p, faces):
    S = SCALE
    Sm = Matrix.Scale(S, 4)
    for ob in list(parts.values()) + faces:
        ob.data.transform(Sm); ob.data.update()
    root = _empty("tutor", (0, 0, 0)); body = _empty("body", (0, 0, 0))
    def leg_c(ob):
        xs = [v.co.x for v in ob.data.vertices]; ys = [v.co.y for v in ob.data.vertices]
        return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
    E = {"body": body}
    for lg in ("legL", "legR"):
        x, y = leg_c(parts[lg]); E[lg] = _empty(lg, (x, y, p["crotch"] * S))
    E["head"] = _empty("head", (0, _centre_y(parts["head"]), p["neck"] * S))
    for side in ("W", "P"):
        piv, elb, tip = hinges[side]
        E["sh" + side] = _empty("sh" + side, tuple(piv * S))
        E["el" + side] = _empty("el" + side, tuple(elb * S))
    chalk = _empty("chalkW", tuple(hinges["W"][2] * S))
    bpy.context.view_layer.update()
    _attach(body, root)
    for k in ("legL", "legR", "head", "shW", "shP"): _attach(E[k], body)
    _attach(E["elW"], E["shW"]); _attach(E["elP"], E["shP"]); _attach(chalk, E["elW"])
    bpy.context.view_layer.update()
    for name, ob in parts.items(): _attach(ob, E[name])
    for ob in faces:
        _attach(ob, E["head"])
        if ob.name != "mouth_rest": ob.hide_render = True  # default face = as on the sheet, eyes open
    bpy.context.view_layer.update()
    return root, E


TEX_EXPORT = 1024  # M8: the web GLB gets a 1024 px body texture (2048 stays in the scene for the portraits)


def _resize_lanczos(img, size, name):
    """Downscale a Blender image with Pillow's Lanczos filter (Blender's image.scale smears tiny UV pieces together)."""
    from PIL import Image as PImage
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a)
    rgb = (np.clip(a.reshape(H, W, 4)[::-1, :, :3], 0, 1) * 255 + 0.5).astype(np.uint8)
    pim = PImage.fromarray(rgb, "RGB").resize((size, size), PImage.LANCZOS)
    out = np.ones((size, size, 4), dtype=np.float32); out[:, :, :3] = np.asarray(pim, dtype=np.float32)[::-1] / 255
    small = bpy.data.images.get(name) or bpy.data.images.new(name, size, size, alpha=False)
    if tuple(small.size) != (size, size): small.scale(size, size)
    small.pixels.foreach_set(out.ravel()); small.update(); small.pack()
    return small, pim


def export(cid, root, p=None):
    p = p or {}
    if p.get("tex_export"):
        return _export_sized(cid, root, p)
    sel = [root] + list(root.children_recursive)
    for o in bpy.data.objects: o.select_set(o in sel)
    out = os.path.join(OUT, f"{cid}.glb")
    swaps = []  # (node, original image) — body texture downscaled for the web only
    for o in sel:
        if o.type != "MESH" or not o.active_material or not o.active_material.node_tree: continue
        for n in o.active_material.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and n.image.size[0] > TEX_EXPORT:
                small = next((s for s in bpy.data.images if s.name == n.image.name + "_web"), None)
                if not small:
                    small = n.image.copy(); small.name = n.image.name + "_web"; small.scale(TEX_EXPORT, TEX_EXPORT)
                swaps.append((n, n.image)); n.image = small
    try:
        bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format="GLB", export_animations=False,
                                  export_image_format="JPEG", export_jpeg_quality=88, export_yup=True,
                                  export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                                  export_draco_position_quantization=14, export_draco_texcoord_quantization=12)
    finally:
        for n, im in swaps: n.image = im
    return out


def _export_sized(cid, root, p):
    """tex_export px body texture (Lanczos), JPEG quality p["jpeg_q"][0], then the next one while the GLB is over max_bytes."""
    sel = [root] + list(root.children_recursive)
    for o in bpy.data.objects: o.select_set(o in sel)
    out = os.path.join(OUT, f"{cid}.glb"); size = p["tex_export"]
    swaps = []
    for o in sel:
        if o.type != "MESH" or not o.active_material or not o.active_material.node_tree: continue
        for n in o.active_material.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and n.image.size[0] > size:
                nm = n.image.name + f"_web{size}"
                small = bpy.data.images.get(nm)
                if not small:
                    small, pim = _resize_lanczos(n.image, size, nm)
                    pim.save(os.path.join(OUT, f"{cid}_tex.jpg"), quality=90)  # reference copy of the shipped texture
                swaps.append((n, n.image)); n.image = small
    try:
        for q in p.get("jpeg_q", (85,)):
            bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format="GLB", export_animations=False,
                                      export_image_format="JPEG", export_jpeg_quality=q, export_yup=True,
                                      export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                                      export_draco_position_quantization=14, export_draco_texcoord_quantization=12)
            CLEAN["export"] = {"jpeg_q": q, "bytes": os.path.getsize(out), "tex": size}
            if os.path.getsize(out) <= p.get("max_bytes", 1 << 40): break
    finally:
        for n, im in swaps: n.image = im
    return out


def build_hinged(cid, p=None):
    p = p or P[cid]
    global LOCAL_FILL, LOCAL_CAPS, DROP_WALLS, ORIENT, NORMALS
    LOCAL_FILL = bool(p.get("local_fill")); LOCAL_CAPS = bool(p.get("local_caps")); DROP_WALLS = bool(p.get("drop_walls"))
    src = bpy.data.objects["low"]
    ORIENT = None
    if p.get("keep_orient"):
        from mathutils.bvhtree import BVHTree
        sb = bmesh.new(); sb.from_mesh(src.data); sb.transform(src.matrix_world); sb.normal_update()
        ORIENT = (BVHTree.FromBMesh(sb), [f.normal.copy() for f in sb.faces]); sb.free()
    NORMALS = None
    if p.get("src_normals"):
        from mathutils.bvhtree import BVHTree
        ref = bpy.data.objects.get("low_ref", src)  # tripo_fix.rebuild_own_uv keeps an unwelded copy
        me, mw = ref.data, ref.matrix_world
        rot = mw.to_3x3().inverted().transposed()
        cn = me.corner_normals
        polys = [((rot @ pl.normal).normalized(),
                  [(mw @ me.vertices[me.loops[li].vertex_index].co, (rot @ cn[li].vector).normalized()) for li in pl.loop_indices])
                 for pl in me.polygons]
        NORMALS = (BVHTree.FromPolygons([mw @ v.co for v in me.vertices], [pl.vertices[:] for pl in me.polygons]), polys)
    low = src.copy(); low.data = src.data.copy(); bpy.context.scene.collection.objects.link(low)
    src.hide_render = True; src.hide_viewport = True; src.name = "low_src"
    if p.get("chin"): CLEAN["chin_fix"] = fix_chin(src, p)
    if p.get("back_clean"): CLEAN["back_clean"] = paint_out_back(src, p)  # before the copy is split: parts share this texture
    bisect(low, p)
    lab, xe = classify(low, p)
    parts = split_parts(low, lab, p)
    hinges = hang_arms(parts, p, xe)
    faces = face_parts(parts["head"], p)
    if NORMALS: _match_normals(faces, parts["head"])
    need = {"mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R"}  # glbTutor.ts REQUIRED
    if need - {o.name for o in faces}:
        raise RuntimeError(f"{cid}: face nodes missing: {sorted(need - {o.name for o in faces})}")
    root, E = assemble(parts, hinges, p, faces)
    if not p.get("src_normals"): harden(parts.values(), p.get("smooth_angle", 30.0))  # M5 (face quads stay flat)
    bad = {k: v["nonmanifold"] for k, v in CLEAN.items() if v.get("nonmanifold")}
    if bad:
        raise RuntimeError(f"{cid}: parts still open (non-manifold edges) — fix by hand before export: {bad}")
    out = export(cid, root, p)
    tris = {k: sum(len(pl.vertices) - 2 for pl in v.data.polygons) for k, v in parts.items()}
    return {"glb": out, "bytes": os.path.getsize(out), "tris": sum(tris.values()), "parts": tris, "clean": dict(CLEAN)}



def measure(low):
    """Arm band, crotch and width profile of a T-pose model (to fill P for a new character)."""
    co = np.empty(len(low.data.vertices) * 3, dtype=np.float32); low.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    xmax = float(np.abs(co[:, 0]).max()); band = []; crotch = None; prof = []
    for z in np.arange(0, 1.0, 0.01):
        s = co[(co[:, 2] >= z) & (co[:, 2] < z + 0.01)]
        if not len(s): continue
        if np.abs(s[:, 0]).max() > 0.8 * xmax: band.append(round(float(z), 2))
        if crotch is None and (np.abs(s[:, 0]) < 0.012).any(): crotch = round(float(z), 2)
        prof.append([round(float(z), 2), round(float(np.abs(s[:, 0]).max()), 3)])
    return {"xmax": round(xmax, 3), "band": [band[0], band[-1] + 0.01] if band else None, "crotch": crotch, "prof": prof}


def analysis_renders(low, prefix, zc=0.75):
    """Flat-colour front + side close-ups of head/shoulders, and full front (2000 px/m for close-ups)."""
    sc = bpy.context.scene
    nt = low.data.materials[0].node_tree
    tex = nt.nodes["Image Texture"]; out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
    bsdf = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); nt.links.new(em.outputs[0], out.inputs["Surface"])
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in ids else "BLENDER_EEVEE_NEXT"
    sc.view_settings.view_transform = "Standard"; sc.render.film_transparent = True
    cam = bpy.data.cameras.new("acam"); cam.type = "ORTHO"; co = bpy.data.objects.new("acam", cam)
    sc.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x = sc.render.resolution_y = 1000
    paths = []
    for nm, loc, rz, sc_ in (("front", (0, -3, zc), 0, 0.5), ("side", (3, 0, zc), 90, 0.5), ("full", (0, -3, 0.5), 0, 1.05)):
        cam.ortho_scale = sc_; co.location = loc; co.rotation_euler = (math.radians(90), 0, math.radians(rz))
        p = os.path.join(ROOT, "public", "models", "raw", f"_{prefix}_{nm}.png"); sc.render.filepath = p
        bpy.ops.render.render(write_still=True); paths.append(p)
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"]); nt.nodes.remove(em)
    bpy.data.objects.remove(co, do_unlink=True)
    return paths
