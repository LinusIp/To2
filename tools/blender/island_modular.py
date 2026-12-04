# Modular voxel island for the Darslar unit path (4 Dec 2026).
# One long floating island built from three parts so ANY unit length looks like one island:
#   top    = temple plateau (unit test) + the first road period
#   tile   = one road period with 2 lesson stops; repeats seamlessly (geometry is periodic along the
#            road axis and the orthographic camera looks straight along that axis, so one period moves
#            the picture straight up by a whole number of pixels)
#   bottom = the last road period + the rounded underside of the island
# Run inside Blender 5.x (MCP or Scripting tab):  exec(open(this_file).read()); build(); render_parts()
# It works in its own scene "island_modular" and never saves the .blend.
import bpy, math, json, os, hashlib
from mathutils import Vector

R = math.radians
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else r"C:\Users\Progress service\Desktop\To2\tools\blender"

# ---- palette: sampled from public/ui/island.webp (display sRGB) --------------------------------
HEX = {
    "grass": "80d058", "grass2": "70c450", "grass3": "90e068",
    "sand": "f8f0c0", "sand2": "f0d8a0",
    "dirt": "906040", "dirt2": "684830", "stone": "8890a0", "stone2": "606878",
    "trunk": "6b4426", "leaf": "48a048", "leaf2": "3c8c3c", "leaf3": "5cb454",
    "flower": "f48fb1", "white": "f4f2ea", "column": "e4e2da", "roof": "5888f8", "roof2": "4a74e0",
    "gold": "f2b632", "plinth": "9aa0ae", "step": "d8d4c8",
}
MATS = list(HEX)
MI = {n: i for i, n in enumerate(MATS)}

# ---- lattice -----------------------------------------------------------------------------------
# road axis a = (-1, 2)/sqrt5 (camera looks along it); period P = (-5, 10) cells -> L = 5*sqrt5 = 11.18
PX, PY = -5, 10
S5 = math.sqrt(5)
AX, AY = -1 / S5, 2 / S5          # along (screen up)
CX, CY = 2 / S5, 1 / S5           # across (screen right)
L = abs(PX * AX + PY * AY)        # period length along a
N_PER = 5                         # periodic road periods in the render (top uses #1, tile #3, bottom #5)
S0 = 0.0                          # start of the periodic zone
S_END = S0 + N_PER * L
BOT_LEN = 9.0                     # bottom cap length (s < S0)
TOP_LEN = 13.0                    # top cap (plateau with the temple)
HALF_W = 9.4                      # island half width across (cells)
AMP = 4.3                         # road swing (cells) -> stops at t = +AMP / -AMP
ROAD_W = 1.55                     # road half width
BASE_Z = 6                        # surface height at S0 (cells)


EPS = 1e-6                        # cell centres can sit exactly on a terrace edge: round every period the same way


def h01(*k):
    return int(hashlib.md5(repr(k).encode()).hexdigest()[:8], 16) / 0xFFFFFFFF


def st(i, j):
    return i * AX + j * AY, i * CX + j * CY


def period_of(s):
    return math.floor((s - S0) / L + EPS)


def base_cell(i, j, s):
    k = min(max(period_of(s), 0), N_PER - 1) if S0 <= s < S_END else None
    if k is None:
        return None
    return (i - k * PX, j - k * PY)


def half_width(s):
    u = (s - S0) / L
    w = HALF_W + 0.9 * math.sin(2 * math.pi * u + 0.7) + 0.45 * math.sin(4 * math.pi * u + 2.1)
    if s < S0:  # bottom cap: round the near end
        d = (S0 - s) / BOT_LEN
        w = w * math.sqrt(max(0.0, 1 - d * d)) if d < 1 else -1
    if s >= S_END:  # top cap: plateau, then a rounded far end
        d = (s - S_END) / TOP_LEN
        w = (HALF_W + 0.6) * (math.sqrt(max(0.0, 1 - ((d - 0.35) / 0.65) ** 2)) if d > 0.35 else 1.0) if d < 1 else -1
    return w


def surface(s):
    """top height (cells) of the ground at s: one terrace step every half period, stops mid-terrace"""
    if s < S0:
        return BASE_Z - 1
    if s >= S_END:
        return BASE_Z + 2 * N_PER
    return BASE_Z + math.floor((s - S0) / (L / 2) + EPS)


def road_t(s):
    if s < S0:
        return 0.0
    if s >= S_END:
        return 0.0
    return AMP * math.sin(2 * math.pi * (s - S0) / L)


VK = 2   # the road period that becomes the repeating tile; variants change only its inner props


def in_win(s, lo, hi):
    """is s inside period VK, between lo and hi (s-units) from its start? Variant props live only here, so
    every variant has the same pixels along both cut lines (trees reach ~4.2 s-units up the screen)."""
    f = (s - S0) - VK * L
    return period_of(s) == VK and lo <= f <= hi


def build(variant=0):
    sc = bpy.data.scenes.get("island_modular") or bpy.data.scenes.new("island_modular")
    bpy.context.window.scene = sc
    for o in list(sc.collection.objects):
        bpy.data.objects.remove(o)
    vox = {}

    def put(i, j, k, m):
        vox[(i, j, k)] = MI[m]

    rng_i = range(-40, 40)
    rng_j = range(-30, 110)
    trees, flowers, tree_bases = [], [], {}
    var_trees, var_bushes, var_rocks = [], [], []
    for i in rng_i:
        for j in rng_j:
            s, t = st(i + 0.5, j + 0.5)
            w = half_width(s)
            if w <= 0 or abs(t) > w:
                continue
            top = surface(s)
            bc = base_cell(i, j, s) or (i, j)
            # ground material
            rt = road_t(s)
            on_road = abs(t - rt) <= ROAD_W and S0 - 1.5 <= s < S_END + 3.5
            if s >= S_END and abs(t) <= 1.6 and s < S_END + 4.5:
                on_road = True
            r = h01("g", bc, variant) if variant and in_win(s, 0.4, L - 0.4) else h01("g", bc)
            if on_road:
                m = "sand2" if r < 0.22 else "sand"
            else:
                m = "grass2" if r < 0.25 else ("grass3" if r > 0.88 else "grass")
            put(i, j, top, m)
            # strata below: 1 dirt, then stone; the underside hangs deeper toward the middle and the near end
            edge = 1 - abs(t) / max(w, 0.1)
            depth = 3 + int(5 * edge * edge) + (int(6 * (S0 - s) / BOT_LEN * edge) if s < S0 else 0)
            for k in range(top - 1, top - 1 - depth, -1):
                lay = top - k
                if lay <= 2:
                    mm = "dirt2" if h01("d", bc, lay) < 0.3 else "dirt"
                else:
                    mm = "stone2" if h01("s", bc, lay) < 0.35 else "stone"
                put(i, j, k, mm)
            # props, decided on the base cell so every period has the same ones
            if variant and not on_road and period_of(s) == VK:
                edge_band = abs(t) > w - 2.2 and abs(t) < w - 0.6
                away = abs(t - rt) > ROAD_W + 1.2
                if edge_band and in_win(s, 1.2, L - 6.6):
                    if h01("tree", bc, variant) < 0.16:
                        var_trees.append((i, j, top + 1, (bc, variant)))
                    continue
                if away and not edge_band and in_win(s, 0.8, L - 3.4) and h01("bush", bc, variant) < 0.05:
                    var_bushes.append((i, j, top + 1))
                    continue
                if away and in_win(s, 0.8, L - 3.4) and h01("rock", bc, variant) < 0.02:
                    var_rocks.append((i, j, top + 1))
                    continue
                if in_win(s, 0.5, L - 1.9):
                    if abs(t - rt) > ROAD_W + 0.8 and h01("fl", bc, variant) < 0.05:
                        flowers.append((i, j, top + 1))
                    continue
            if not on_road and not (s >= S_END - 0.5):
                edge_band = abs(t) > w - 2.2 and abs(t) < w - 0.6
                if edge_band and h01("tree", bc) < 0.11:
                    if S0 <= s < S_END:  # periodic zone: one candidate per base cell, z relative to period 0
                        tree_bases.setdefault(bc, top + 1 - 2 * period_of(s))
                    else:
                        trees.append((i, j, top + 1, bc))
                elif abs(t - rt) > ROAD_W + 0.8 and h01("fl", bc) < 0.035:
                    flowers.append((i, j, top + 1))
    # trees: trunk 2, leaves 3x3x2 + plus-shaped cap. Periodic-zone trees are thinned on the base period
    # (incl. its shifted neighbours) and then copied into every period, so the road tile repeats exactly.
    sel = []
    for bc in sorted(tree_bases):
        if any(abs(bc[0] - o[0] + n * PX) <= 2 and abs(bc[1] - o[1] + n * PY) <= 2 for o in sel for n in (-1, 0, 1)):
            continue
        sel.append(bc)
    def base_frac(bc):
        return st(bc[0] + 0.5, bc[1] + 0.5)[0] - S0
    placed = [(bc[0] + k * PX, bc[1] + k * PY, tree_bases[bc] + 2 * k, bc) for bc in sel for k in range(N_PER)
              if not (variant and k == VK and 1.2 <= base_frac(bc) <= L - 6.6)]
    used = {(i, j) for (i, j, z, bc) in placed}
    for (i, j, z, bc) in trees + sorted(var_trees):
        if any((i + di, j + dj) in used for di in range(-2, 3) for dj in range(-2, 3)):
            continue
        used.add((i, j)); placed.append((i, j, z, bc))
    for (i, j, z) in var_bushes:
        if any((i + di, j + dj) in used for di in range(-2, 3) for dj in range(-2, 3)):
            continue
        used.add((i, j))
        for di, dj in ((0, 0), (1, 0), (0, 1), (1, 1)):
            put(i + di, j + dj, z, "leaf3" if (di + dj) % 2 else "leaf")
        put(i, j, z + 1, "leaf3")
    for (i, j, z) in var_rocks:
        if (i, j) in used:
            continue
        put(i, j, z, "stone"); put(i + 1, j, z, "stone2")
        if h01("rk", i, j) < 0.5:
            put(i, j, z + 1, "stone")
    for (i, j, z, bc) in placed:
        put(i, j, z, "trunk"); put(i, j, z + 1, "trunk")
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for dz in (2, 3):
                    v = h01("lf", bc, di, dj, dz)
                    put(i + di, j + dj, z + dz, "leaf2" if v < 0.25 else ("leaf3" if v > 0.8 else "leaf"))
        for di, dj in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            put(i + di, j + dj, z + 4, "leaf3" if (di, dj) == (0, 0) else "leaf")
    for (i, j, z) in flowers:
        if (i, j, z) not in vox:
            put(i, j, z, "flower")
    # temple on the plateau (grid aligned, front faces the camera)
    zt = BASE_Z + 2 * N_PER + 1
    cs, ct = S_END + 7.5, 0.0
    ci = round(cs * AX + ct * CX); cj = round(cs * AY + ct * CY)
    for di in range(-4, 5):
        for dj in range(-3, 4):
            put(ci + di, cj + dj, zt, "plinth")
    for di in range(-3, 4):
        put(ci + di, cj - 4, zt, "step")
    for di in (-3, -1, 1, 3):
        for dz in range(1, 5):
            put(ci + di, cj - 2, zt + dz, "column")
    for di in range(-3, 4):
        for dj in range(-1, 3):
            for dz in range(1, 5):
                if di in (-3, 3) or dj == 2:
                    put(ci + di, cj + dj, zt + dz, "white")
    for di in range(-4, 5):
        for dj in range(-3, 4):
            put(ci + di, cj + dj, zt + 5, "roof2" if (di + dj) % 2 else "roof")
    for di in range(-3, 4):
        for dj in range(-2, 3):
            put(ci + di, cj + dj, zt + 6, "roof")
    for di in range(-1, 2):
        for dj in range(-1, 2):
            put(ci + di, cj + dj, zt + 7, "roof2")
    put(ci, cj, zt + 8, "gold")
    mesh_from_voxels(sc, vox)
    meta = {"temple_front": [ci, cj - 5, zt]}
    sc["island_meta"] = json.dumps(meta)
    return len(vox)


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name):
    m = bpy.data.materials.get("isl_" + name) or bpy.data.materials.new("isl_" + name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    h = HEX[name]
    rgb = [srgb_to_lin(int(h[k:k + 2], 16) / 255) for k in (0, 2, 4)]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = 0.9
    return m


DIRS = [((1, 0, 0), [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]),
        ((-1, 0, 0), [(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)]),
        ((0, 1, 0), [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)]),
        ((0, -1, 0), [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)]),
        ((0, 0, 1), [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]),
        ((0, 0, -1), [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)])]


def mesh_from_voxels(sc, vox):
    verts, faces, mats, vid = [], [], [], {}
    for (i, j, k), m in vox.items():
        for (dx, dy, dz), quad in DIRS:
            if (i + dx, j + dy, k + dz) in vox:
                continue
            f = []
            for (qx, qy, qz) in quad:
                key = (i + qx, j + qy, k + qz)
                if key not in vid:
                    vid[key] = len(verts); verts.append(key)
                f.append(vid[key])
            faces.append(f); mats.append(m)
    me = bpy.data.meshes.new("island_mesh")
    me.from_pydata(verts, [], faces)
    for n in MATS:
        me.materials.append(material(n))
    me.polygons.foreach_set("material_index", mats)
    me.update()
    o = bpy.data.objects.new("island", me)
    sc.collection.objects.link(o)
    return o


# ---- camera, light and the three parts -----------------------------------------------------------
ELEV = 50                    # camera elevation (deg); yaw follows the road axis so a period is a pure vertical shift
RES_X = 1200                 # render width (px); the app shows the island ~580 css px wide -> ~2x
SUN = dict(energy=2.2, rot=(40, 0, -35), angle=8)
WORLD = 0.45


def setup_render(sc):
    cam = bpy.data.cameras.get("isl_cam") or bpy.data.cameras.new("isl_cam")
    cam.type = "ORTHO"; cam.clip_end = 5000; cam.sensor_fit = "HORIZONTAL"
    co = bpy.data.objects.get("isl_cam") or bpy.data.objects.new("isl_cam", cam)
    if co.name not in sc.collection.objects:
        sc.collection.objects.link(co)
    co.rotation_euler = (R(90 - ELEV), 0, math.asin(1 / S5))
    sc.camera = co
    sun = bpy.data.objects.get("isl_sun")
    if not sun:
        sun = bpy.data.objects.new("isl_sun", bpy.data.lights.new("isl_sun", "SUN")); sc.collection.objects.link(sun)
    elif sun.name not in sc.collection.objects:
        sc.collection.objects.link(sun)
    sun.data.energy = SUN["energy"]; sun.data.angle = R(SUN["angle"]); sun.rotation_euler = tuple(R(a) for a in SUN["rot"])
    w = bpy.data.worlds.get("isl_world") or bpy.data.worlds.new("isl_world"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.85, 0.92, 1.0, 1); bg.inputs[1].default_value = WORLD
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in ids else "BLENDER_EEVEE_NEXT"
    sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    try:
        sc.eevee.taa_render_samples = 48
    except Exception:
        pass
    sc.render.filter_size = 0.8
    sc.render.resolution_percentage = 100
    return co


def render_parts(out_dir, frame=None):
    """Renders the whole long island once, then cuts top / tile / bottom PNGs and writes parts.json."""
    sc = bpy.data.scenes["island_modular"]
    co = setup_render(sc)
    o = bpy.data.objects["island"]
    bpy.context.view_layer.update()
    M = co.matrix_world.to_3x3()
    fwd, right, up = M @ Vector((0, 0, -1)), M @ Vector((1, 0, 0)), M @ Vector((0, 1, 0))
    pts = [o.matrix_world @ v.co for v in o.data.vertices]
    xs = [p.dot(right) for p in pts]; ys = [p.dot(up) for p in pts]
    if frame:  # variants reuse the base island's framing, so their tiles line up pixel for pixel
        xs, ys = frame["xs"], frame["ys"]
    wid = (max(xs) - min(xs)) * 1.04
    # one period in world: P cells along the ground + 2 cells of terrace rise
    per_world = Vector((PX, PY, 2)).dot(up)
    k = RES_X / wid
    per_px = round(per_world * k)
    k = per_px / per_world               # snap the scale so a period is a whole number of pixels
    wid = RES_X / k
    co.data.ortho_scale = wid
    hei = (max(ys) - min(ys)) * k + 8
    sc.render.resolution_x = RES_X
    sc.render.resolution_y = int(math.ceil(hei / 2) * 2)
    cx = (min(xs) + max(xs)) / 2; cy = (min(ys) + max(ys)) / 2
    co.location = right * cx + up * cy - fwd * 900
    bpy.context.view_layer.update()

    def px(p):
        v = Vector(p)
        x = (v.dot(right) - cx) * k + RES_X / 2
        y = sc.render.resolution_y / 2 - (v.dot(up) - cy) * k
        return x, y

    def cell_pt(s, t, z):
        i = s * AX + t * CX; j = s * AY + t * CY
        return (i, j, z)

    # boundary rows: s = S0 + n*L on the centre line at the matching terrace height (exactly one period apart)
    rows = [px(cell_pt(S0 + n * L, 0, BASE_Z + 2 * n))[1] for n in range(N_PER + 1)]
    base = round(rows[2]); off = base - rows[2]
    rows_i = [round(r + off) for r in rows]
    path = os.path.join(out_dir, "island_full.png")
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)

    def stops_in_period(n):
        out = []
        for frac, side in ((0.25, AMP), (0.75, -AMP)):
            s = S0 + (n + frac) * L
            z = surface(s) + 1
            x, y = px(cell_pt(s, side, z))
            out.append([round(x, 1), round(y + off, 1)])
        return out

    meta = json.loads(sc.get("island_meta", "{}"))
    ti = meta.get("temple_front")
    temple = None
    if ti:
        x, y = px((ti[0] + 0.5, ti[1] + 0.5, ti[2] + 1)); temple = [round(x, 1), round(y + off, 1)]
    top_end, tile_a, tile_b, bot_start = rows_i[N_PER - 1], rows_i[3], rows_i[2], rows_i[1]
    parts = {
        "width": RES_X, "period": per_px, "full_height": sc.render.resolution_y,
        "top": {"y0": 0, "y1": top_end, "stops": stops_in_period(N_PER - 1), "test": temple},
        "tile": {"y0": tile_a, "y1": tile_b, "stops": stops_in_period(2)},
        "bottom": {"y0": bot_start, "y1": sc.render.resolution_y, "stops": stops_in_period(0)},
        "boundary_rows": rows_i,
        "frame": {"xs": [min(xs), max(xs)], "ys": [min(ys), max(ys)]},
    }
    with open(os.path.join(out_dir, "parts.json"), "w") as f:
        json.dump(parts, f, indent=1)
    return parts
