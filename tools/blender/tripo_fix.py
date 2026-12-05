# To2 — 25 Nov 3D fixes (M1–M5, M8, M7) for the 3 real tutors. Run INSIDE Blender 5.x (Scripting tab).
# Step-by-step guide: docs/3d/reexport-steps.md
#
#   exec(open(r"<repo>\tools\blender\tripo_fix.py", encoding="utf-8").read())
#   stats("blokbek")            # before/after numbers of a GLB: triangles, non-manifold edges, bytes
#   rebuild("blokbek")          # Route A (preferred): raw T-pose → 30k tris → bake (24 px Extend margin) →
#                               #   cut + clean + neck plug + auto smooth → GLB → portraits (AgX)
#   fix_glb("blokbek")          # Route B (fallback, no raw needed): clean the SHIPPING GLB in place
#
# Paths: SRC = where the raw Tripo files live (git-ignored, only in the main checkout).
#        DST = the checkout of branch fix/3d-reexport (GLBs + portraits are written there).
import bpy, bmesh, math, os
import numpy as np

# Env overrides (Linux / cloud runs): TO2_SRC, TO2_ROOT. Defaults = the owner's Windows checkout.
SRC = os.environ.get("TO2_SRC", r"C:\Users\Progress service\Desktop\To2")
DST = os.environ.get("TO2_ROOT", r"C:\Users\Progress service\Desktop\To2")   # ← set to your fix/3d-reexport checkout
TOOLS = os.path.join(DST, "tools", "blender")
SCALE = 770.0            # metres → stage px (tripo_hinged.SCALE)
TARGET = 30000           # M8
NECK_PLUG_FOR = {"blokbek"}  # M3 was reported for Blokbek only
# T-pose sources: tools/blender/sources/<name>.glb (committed) or public/models/raw/<name>.glb (git-ignored).
# 5 Dec 2026 (later): Blokbek's NEW LOOK = tools/blender/sources/blokbek_t4.glb (red curly hair, headphones, light grey
# hoodie; 13.8k tris, 4096 px). Earlier: v2 "blokbek_t2_4k" (fallback "blokbek_t2"), v1 "blokbek_t".
# blokbek_t3_segmented.glb is NOT used (its rig is broken).
RAW = {"blokbek": "blokbek_t4", "lola": "lola_t", "ziyo": "ziyo_t"}
RAW_FALLBACK = {}


def _ns(name):
    ns = {}
    exec(open(os.path.join(TOOLS, name), encoding="utf-8").read(), ns)
    return ns


def _paths(*nss):
    for ns in nss:
        if "RAW" in ns: ns["RAW"] = os.path.join(SRC, "public", "models", "raw")
        if "OUT" in ns: ns["OUT"] = os.path.join(DST, "public", "models", "tripo")
        if "ROOT" in ns: ns["ROOT"] = DST


# ---------------------------------------------------------------- texture dilation (M4, belt and braces)
def _tex_node(ob):
    for n in ob.active_material.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image: return n
    return None


def uv_mask(obs, W, H):
    """Pixels covered by any UV triangle of these objects (row 0 = bottom, like Image.pixels)."""
    mask = np.zeros((H, W), dtype=bool)
    for ob in obs:
        me = ob.data; me.calc_loop_triangles()
        uv = np.empty(len(me.uv_layers.active.data) * 2, dtype=np.float32)
        me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
        lt = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
        me.loop_triangles.foreach_get("loops", lt)
        for t in uv[lt.reshape(-1, 3)] * np.array([W, H], dtype=np.float32):
            x0, y0 = np.floor(t.min(0)).astype(int); x1, y1 = np.ceil(t.max(0)).astype(int)
            x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1 + 1), min(H, y1 + 1)
            if x1 <= x0 or y1 <= y0: continue
            xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            (ax, ay), (bx, by), (cx, cy) = t
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-9: continue
            l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
            l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
            e = 0.6 / max(1.0, math.sqrt(abs(d)))  # ~half a pixel of slack
            mask[y0:y1, x0:x1] |= (l1 >= -e) & (l2 >= -e) & (1 - l1 - l2 >= -e)
    return mask


def dilate(img, mask, px=24, erode=1):
    """Grow every UV island's edge colour outward by `px` pixels (after shaving `erode` mixed edge pixels)."""
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(H, W, 4)
    m = mask.copy()
    for _ in range(erode):
        m &= np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    nb = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)]
    for _ in range(px + erode):
        acc = np.zeros((H, W, 3), dtype=np.float32); cnt = np.zeros((H, W), dtype=np.float32)
        for dy, dx in nb:
            sm = np.roll(m, (dy, dx), (0, 1)); acc += np.roll(a[..., :3], (dy, dx), (0, 1)) * sm[..., None]; cnt += sm
        grow = (~m) & (cnt > 0)
        if not grow.any(): break
        a[grow, :3] = acc[grow] / cnt[grow, None]; m |= grow
    img.pixels.foreach_set(a.ravel()); img.update()
    if img.packed_file: img.pack()
    return img


# ---------------------------------------------------------------- numbers for REPORT.md
def stats(cid, path=None):
    """Import a GLB into an empty scene and count triangles / open edges per part."""
    path = path or os.path.join(DST, "public", "models", "tripo", f"{cid}.glb")
    _clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    hg = _ns("tripo_hinged.py")
    parts = {}
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.endswith("_mesh"): continue
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.05)  # glTF splits verts at UV/normal seams
        parts[o.name] = {"tris": sum(len(f.verts) - 2 for f in bm.faces), "nonmanifold": hg["nonmanifold"](bm),
                         "islands": len(hg["islands"](bm))}
        bm.free()
    return {"glb": path, "bytes": os.path.getsize(path), "tris": sum(p["tris"] for p in parts.values()),
            "nonmanifold": sum(p["nonmanifold"] for p in parts.values()), "parts": parts}


# ---------------------------------------------------------------- Route A: rebuild from the raw T-pose
def rebuild(cid, portraits=True):
    if ROUTE.get(cid) == "own_uv": return rebuild_own_uv(cid, portraits)
    pl = _ns("tripo_pipeline.py"); hg = _ns("tripo_hinged.py"); _paths(pl, hg)
    try:
        raw = pl["load_raw"](RAW[cid])
    except Exception as e:  # e.g. a 4K source the importer can't read → same mesh at a lower texture size
        if cid not in RAW_FALLBACK: raise
        print(f"{cid}: {RAW[cid]} failed to load ({e}); using {RAW_FALLBACK[cid]}")
        raw = pl["load_raw"](RAW_FALLBACK[cid])
    low = pl["make_low"](raw, target_tris=int(TARGET * 0.8))         # M8 (+ weld); caps/fills add ~25 %
    img = pl["bake_colour"](raw, low, cid)                           # M4: 24 px Extend margin
    dilate(img, uv_mask([low], *img.size)); img.save()               # M4: extra dilation, re-save the JPEG
    bpy.data.objects.remove(raw, do_unlink=True)
    low.name = "low"
    res = hg["build_hinged"](cid)                                    # M1 M2 M3 M5 inside; raises if a part is open
    os.makedirs(os.path.join(DST, "public", "models", "raw"), exist_ok=True)   # git-ignored; never write into SRC
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(DST, "public", "models", "raw", f"{cid}_hinged_v2.blend"), copy=True)
    if portraits: res["portraits"] = render_portraits(cid)
    return res


# ---------------------------------------------------------------- Route C: the source's OWN UVs and texture (t4)
ROUTE = {"blokbek": "own_uv"}   # 5 Dec 2026: t4 is only 13.8k tris with a 4096 px texture split into thousands of tiny
                                # UV pieces; fresh UVs + a re-bake + a 1024 px web copy smeared them (flat orange hair)


def fill_gaps(img, mask, erode=1):
    """Fill every texel outside the UV pieces with the colour of the nearest texel inside one (in the texture itself,
    like Route B's dilate, but in one pass: scipy's distance transform), after shaving `erode` mixed edge texels."""
    from scipy import ndimage
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(H, W, 4)
    m = ndimage.binary_erosion(mask, iterations=erode) if erode else mask
    _, (iy, ix) = ndimage.distance_transform_edt(~m, return_indices=True)
    out = a[iy, ix]; out[..., 3] = 1.0
    img.pixels.foreach_set(out.ravel()); img.update(); img.pack()
    return int((~m).sum())


def rebuild_own_uv(cid, portraits=True):
    """Route C: raw → weld (UVs are per loop, so they survive) → keep its UVs + texture → fill the texture's gaps →
    build_hinged (cut parts keep the UVs; caps take a neighbouring face's UV) → GLB with P[cid]["tex_export"] px."""
    pl = _ns("tripo_pipeline.py"); hg = _ns("tripo_hinged.py"); _paths(pl, hg)
    low = pl["load_raw"](RAW[cid])
    ref = low.copy(); ref.data = low.data.copy(); ref.name = "low_ref"  # untouched: its own split normals
    bpy.context.scene.collection.objects.link(ref); ref.hide_render = True; ref.hide_viewport = True
    bm = bmesh.new(); bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0001)
    bm.to_mesh(low.data); bm.free()
    while len(low.data.materials) > 1: low.data.materials.pop()
    mat = low.data.materials[0]; nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = next(l.from_node for l in nt.links if l.to_node == bsdf and l.to_socket.name == "Base Color")
    tex.name = "Image Texture"                      # what classify / _render_face look up
    for l in list(nt.links):                          # base colour only (the web material is a colour map)
        if l.to_node == bsdf and l.to_socket.name != "Base Color": nt.links.remove(l)
    bsdf.inputs["Roughness"].default_value = 0.85; bsdf.inputs["Metallic"].default_value = 0.0
    img = tex.image
    gaps = fill_gaps(img, uv_mask([low], *img.size))
    low.name = "low"
    res = hg["build_hinged"](cid)
    res["route"] = "own_uv"; res["texture"] = list(img.size); res["filled_texels"] = gaps
    os.makedirs(os.path.join(DST, "public", "models", "raw"), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(DST, "public", "models", "raw", f"{cid}_hinged_v2.blend"), copy=True)
    if portraits: res["portraits"] = render_portraits(cid)
    return res


def run_async(fn, *args, **kw):
    """Run a long job (bake, portraits) on a Blender timer so a remote caller (MCP) doesn't time out.
    Poll bpy.app.driver_namespace["_job"] for {"state": "running" | "done" | "error", ...}."""
    import time, traceback
    job = bpy.app.driver_namespace["_job"] = {"state": "running", "fn": fn.__name__, "args": args, "t0": time.time()}
    def go():
        try:
            job["result"] = fn(*args, **kw); job["state"] = "done"
        except Exception:
            job["error"] = traceback.format_exc()[-3000:]; job["state"] = "error"
        job["sec"] = round(time.time() - job["t0"])
        try:  # status file for a watcher outside Blender (public/models/raw is git-ignored)
            os.makedirs(os.path.join(DST, "public", "models", "raw"), exist_ok=True)
            with open(os.path.join(DST, "public", "models", "raw", "_job.txt"), "w", encoding="utf-8") as fh:
                fh.write(f"{job['state']} {job['fn']} {job['args']} {job['sec']}s\n{job.get('error', '')}")
        except Exception:
            pass
        return None
    bpy.app.timers.register(go, first_interval=0.2)
    return job


# ---------------------------------------------------------------- Route B: clean the shipping GLB in place
def _apply_decimate(ob, ratio):
    m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = ratio; m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); old = ob.data; ob.data = me
    if old.users == 0: bpy.data.meshes.remove(old)


def _clear_scene():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for d in list(coll):
            if d.users == 0: coll.remove(d)


def fix_glb(cid, target=TARGET, src=None):
    """src: the GLB to clean (default: the shipping one in DST). Output always goes to DST."""
    hg = _ns("tripo_hinged.py"); _paths(hg)
    S = SCALE
    _clear_scene()
    bpy.ops.import_scene.gltf(filepath=src or os.path.join(DST, "public", "models", "tripo", f"{cid}.glb"), merge_vertices=True)
    root = bpy.data.objects["tutor"]
    parts = [o for o in bpy.data.objects if o.type == "MESH" and o.name.endswith("_mesh")]
    neck_z = bpy.data.objects["head"].matrix_world.translation.z
    px = hg["_px_of"](_tex_node(parts[0]).image)
    hg["PLANES"][:] = []  # cut planes are unknown after export: close every open loop instead

    def clean(ob, plug):
        mw = ob.matrix_world.copy()
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.transform(mw)
        hg["weld"](bm, 0.0001 * S)
        dropped = hg["drop_small_islands"](bm, 0.03 * S)                            # M1
        hg["repair_manifold"](bm, px)                                              # M2
        if plug:                                                                   # M3
            hg["neck_plug"](bm, neck_z, depth=0.015 * S, band=0.07 * S, halfw=0.13 * S)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        nm = hg["nonmanifold"](bm)
        bm.transform(mw.inverted()); bm.to_mesh(ob.data); bm.free(); ob.data.update()
        return {"dropped": dropped, "nonmanifold": nm}

    # M3 neck plug only where a closed collar hides it (Blokbek's hoodie). Lola's open jacket shows the neck:
    # a plug there reads as a dark wedge under the chin.
    report = {o.name: clean(o, o.name == "head_mesh" and cid in NECK_PLUG_FOR) for o in parts}
    tris = sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons)
    if tris > target:                                                              # M8
        for o in parts: _apply_decimate(o, target / tris)
        report = {o.name: clean(o, False) for o in parts}                          # re-close after collapse
    hg["harden"](parts)                                                            # M5
    img = _tex_node(parts[0]).image
    dilate(img, uv_mask(parts, *img.size))                                         # M4 (no re-bake on this route)
    bad = {k: v["nonmanifold"] for k, v in report.items() if v["nonmanifold"]}
    if bad: raise RuntimeError(f"{cid}: still open after cleaning: {bad} — see docs/3d/reexport-steps.md §M2 by hand")
    out = hg["export"](cid, root)
    return {"glb": out, "bytes": os.path.getsize(out), "tris": sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons), "parts": report}


# ---------------------------------------------------------------- M7: portraits (needs the hinged scene open)
def render_portraits(cid):
    pt = _ns("tripo_portraits.py"); _paths(pt)
    main = {k: v for k, v in pt["POSES"].items() if k != "board"}
    out = pt["render_all"](cid, main)                                   # idle wave thumbs cheer point × full/half/face
    out += pt["render_all"](cid, {"board": pt["POSES"]["board"]}, frames=("full",))
    out += pt["render_all"](cid, pt["THINK"], frames=("half",))         # think1 / think2 (quiz)
    return out
