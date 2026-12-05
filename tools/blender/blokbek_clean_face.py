# Blokbek portrait fix (4 Dec 2026): the old renders had a wide, toothy grin and a muddy, shadowed face.
# Run in Blender 5.x with public/models/raw/blokbek_hinged.blend APPENDED (not opened) into an empty scene,
# then tripo_portraits.setup(). It changes only this Blender session, never the .blend file.
#   1) mouth_rest gets a new 188x104 pixel texture: a calm closed smile (skin bg, dark-brown U), nearest filter.
#   2) every tutor material gets a Hue/Saturation node (saturation 1.35) between texture and BSDF: AgX MHC
#      made the skin pale and the hoodie grey; this brings back the warm skin of the original art.
#   3) default scene lights/camera removed (they brightened the face); the blend's own "sun" stays.
# Output: the 18 existing public/characters/blokbek_<pose>_<frame>.png (+ .webp, quality 82 / alpha 90)
# and the 8 public/ui/blokbek_*.webp, trimmed and scaled into the old files' boxes so layouts don't move.
# blokbek_board.webp (ui) and the sig_* files were not touched (board is unused; sig_* are the old voxel art).
# The live 3D lesson still uses public/models/tripo/blokbek.glb unchanged.
import bpy

SKIN = (0.973, 0.694, 0.412, 1.0)
INK = (0.243, 0.086, 0.047, 1.0)


def smile_texture(w=188, h=104):
    img = bpy.data.images.get("mouth_smile") or bpy.data.images.new("mouth_smile", w, h, alpha=True)
    px = [*SKIN] * (w * h)

    def box(x0, x1, y0, y1):
        for y in range(y0, y1):
            for x in range(x0, x1):
                i = (y * w + x) * 4
                px[i:i + 4] = INK
    box(44, 144, 30, 48)                      # bottom of the smile (y = 0 is the bottom row)
    box(26, 44, 48, 66); box(144, 162, 48, 66)  # raised corners
    img.pixels[:] = px; img.pack()
    return img


def apply(smile=True):
    """smile=False: keep the GLB's own mouth_rest (Blokbek v2, 5 Dec 2026: build_hinged already makes the closed smile
    in the new face's colours, P["blokbek"]["rest_smile"]); only the warm skin + light clean-up are applied."""
    for n in ("Light", "Camera", "Cube"):
        o = bpy.data.objects.get(n)
        if o: bpy.data.objects.remove(o)
    if smile:
        mat = bpy.data.objects["mouth_rest"].active_material
        tex = next(n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
        tex.image = smile_texture(); tex.interpolation = "Closest"
    mats = {s.material for o in bpy.data.objects if o.type == "MESH" and o.name != "low_src"
            for s in o.material_slots if s.material}
    for m in mats:
        nt = m.node_tree
        if nt.nodes.get("warm"): continue
        t = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None)
        b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not t or not b: continue
        hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.name = "warm"
        hs.inputs["Saturation"].default_value = 1.35
        for l in list(nt.links):
            if l.from_node == t and l.to_node == b: nt.links.remove(l)
        nt.links.new(t.outputs["Color"], hs.inputs["Color"]); nt.links.new(hs.outputs["Color"], b.inputs["Base Color"])
