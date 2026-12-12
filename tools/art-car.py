"""Blender 5.2, run in background with factory settings. No external inputs."""
import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/models/wreck.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new("Scorched paint")
shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
shader.inputs["Base Color"].default_value = (1, 1, 1, 1)
shader.inputs["Metallic"].default_value = .33
shader.inputs["Roughness"].default_value = .47
mat.use_backface_culling = True
body, paint, tyre, steel = "895034", "c8ad8e", "1b1718", "999089"
coal, glass, rust, brown = "31272a", "22212b", "a9532c", "563229"


def surface(color, points):
    start = len(verts)
    verts.extend(points)
    faces.append(tuple(range(start, start + len(points))))
    colors.append(color)


def loft(color, sections):
    surface(color, sections[0][::-1])
    for a, b in zip(sections, sections[1:]):
        for i in range(len(a)):
            surface(color, [a[i-1], a[i], b[i], b[i-1]])
    surface(color, sections[-1])


def panel(color, x, y, z, w, d, h):
    loft(color, [[(u, y + dy*d/2, z + dz*h/2) for dy, dz in
                  [(-1, -1), (1, -1), (1, 1), (-1, 1)]] for u in [x-w/2, x+w/2]])


def rod(color, a, b, radius, n=5):
    axis = Vector(b)-Vector(a)
    u = axis.orthogonal().normalized()*radius
    v = axis.normalized().cross(u)
    angles = [2*math.pi*i/n for i in range(n)]
    loft(color, [[Vector(p)+u*math.cos(t)+v*math.sin(t) for t in angles] for p in [a, b]])


def tyre_profile(x, side):
    # Sidewall, rolled shoulder, tread and recessed seat in a single profile.
    rings = []
    for radius, depth in [(.393,.754), (.393,.933), (.375,.976),
                          (.315,.997), (.264,.996), (.235,.987)]:
        rings.append([(x + radius*math.cos(i*math.tau/20), side*depth,
                       .393 + radius*math.sin(i*math.tau/20)) for i in range(20)])
    loft(tyre, rings)


def build(near):
    # x along the chassis, +x points to the grille. Floor at z=0 in Blender.
    panel(coal, 0, 0, .41, 3.91, 1.54, .24)
    shell = []
    for x, width, z in [(-2.05, .81, .88), (-1.75, .94, .965), (-.9, .92, .883),
                        (.55, .914, .85), (1.36, .972, .932), (2.06, .854, .81)]:
        shell.append([(x, width*y, h) for y, h in
                      [(-.91, .336), (.91, .336), (1, .62), (.956, z-.06),
                       (.82, z), (-.82, z), (-.956, z-.06), (-1, .62)]])
    loft(paint, shell)
    loft(glass, [[(x, -.832, .79), (x, .832, .79), (x, .69, z), (x, -.69, z)]
                 for x, z in [(-1.57, .936), (-.743, 1.361), (.196, 1.338), (.89, .87)]])
    panel(paint, -.278, 0, 1.345, .998, 1.463, .074)
    panel(coal, 2.062, 0, .636, .057, 1.61, .247)
    panel(coal, -2.061, 0, .683, .048, 1.57, .256)
    for side in [-1, 1]:
        s = side
        panel(steel, 2.094*s, 0, .36, .082, 1.814, .119)
        for x in [-1.354, 1.345]:
            def hub(y):
                return (x, s*y, .393)
            if near:
                tyre_profile(x, s)
            else:
                rod(tyre, hub(.689), hub(.989), .393, 10)
            rod(steel if near else iron, hub(.991), hub(.998), .245, 16 if near else 8)
            if not near:
                # Keep a spoke motif visible at range without closed rods.
                for i in range(5):
                    t = math.tau*i/5
                    surface(steel, [hub(1), *[(x+.22*math.cos(t+a), s,
                                    .393+.22*math.sin(t+a)) for a in [.28*s, -.28*s]]])
                continue
            rod(coal, hub(.999), hub(1), .201, 12)
            rod(body, hub(.999), hub(1.008), .104, 8)
            for i in range(5):
                t = i*math.tau/5
                rod(steel, hub(1), (x+.214*math.cos(t),s*1.001,.393+.214*math.sin(t)), .029, 4)
            arch = []
            for i in range(13):
                t = math.pi*i/12
                arch.append([(x+r*math.cos(t), s*y,.393+r*math.sin(t))
                             for r,y in [(.413,.943),(.446,.941),(.437,.993),(.414,.987)]])
            loft(brown, arch)
        if not near:
            for x, dx in [(-.728, -.843), (-.481, -.106), (.194, .681)]:
                surface(paint, [(x+d+offset,s*y,z) for d,y,z,offset in
                        [(0,.717,1.358,-.054),(0,.717,1.358,.054),
                         (dx,.859,.866,.054),(dx,.859,.866,-.054)]][::s])
            for a in [-1,1]:
                surface("942916" if a<0 else "ddcba4",
                        [(2.096*a, s*y, z) for y,z in [(.38,.57),(.76,.57),(.76,.74),(.38,.74)]][::a*s])
            continue
        for x, dx in [(-.728, -.843), (-.481, -.106), (.194, .681)]:
            rod(paint, (x, s*.704, 1.353), (x+dx, s*.832, .869), .046)
        for y in [.469, .697]:
            rod(steel, (2.079, s*y, .643), (2.114, s*y, .643), .11, 9)
            rod("ddcba4" if s > 0 else coal, (2.113,s*y,.643), (2.118,s*y,.643),.08,8)
        panel("942916", -2.089, s*.539, .687, .017, .429, .141)
        for i in range(5):
            panel(steel, 2.097, s*(i+.45)*.078, .636, .021, .017, .22)
        for z in [.382, .459]:
            rod(brown, (-1.015, s*.969,z), (.792, s*.969,z), .051)
            rod(steel, (-.906, s*.969,z), (-.697, s*.969,z), .055)
        panel(steel, -.461, s*.924, .741, .154, .052, .043)
        rod(iron, (-.639, s*.887,.374), (-.675,s*.916,.858), .012, 4)
        rod(iron, (.665, s*.887,.374), (.696,s*.925,.838), .012, 4)
        for i in range(3):
            x = .942+i*.139
            rod(brown, (x, s*.42, .847), (x-.069,s*.536,1.139-i*.032), .062, 7)
            rod(tyre, (x-.069,s*.536,1.139-i*.032), (x-.072,s*.542,1.144-i*.032), .046, 7)
        # Fastback slats and a bent rear spoiler.
        rod(body, (-1.81, s*.57,.904), (-1.935, s*.57,1.062), .03)
    if near:
        for i in range(5):
            panel(iron, -1.5+i*.154, 0, 1.014+i*.075,.094,1.481,.041)
        panel(body, -1.941, 0, 1.076, .195, 1.723, .055)
        panel(iron, 1.276, 0, .94, .648, .577, .155)
        panel(coal, 1.603, 0, .953, .017, .487, .09)


iron = "484146"
for near in (True, False):
    rng = random.Random(233)
    verts, faces, colors = [], [], []
    build(near)
    name = "wreck_near" if near else "wreck_far"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    attr = mesh.color_attributes.new(name="Patina", type="BYTE_COLOR", domain="CORNER")
    uv = mesh.uv_layers.new(name="Scratches")
    for poly, color in zip(mesh.polygons, colors):
        rgb = bytes.fromhex(color)
        shade = rng.uniform(.96, 1.02)
        for i in poly.loop_indices:
            p = mesh.vertices[mesh.loops[i].vertex_index].co
            k = shade * (.64+.42*min(1,p.z*1.62)) * rng.uniform(.96,1.04)
            attr.data[i].color_srgb = (*[min(1,c*k/255) for c in rgb], 1)
            if color == glass:
                glow = max(0, (p.z-.85)*1.7)
                attr.data[i].color_srgb = (.09+.29*glow,.09+.23*glow,.14+.17*glow,1)
            uv.data[i].uv = (p.x*.47 + p.y*.29, p.z*.71 + p.y*.33)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if near:
        # Only round the big pressed panels. Keep grille fins and vents lightweight.
        edges = [e for e in bm.edges if e.is_manifold and e.calc_length() > .36
                 and min(f.calc_area() for f in e.link_faces) > .041 and e.calc_face_angle() > .58]
        bmesh.ops.bevel(bm, geom=edges, offset=.031, segments=2, clamp_overlap=True,
                        profile=.55, affect='EDGES')
        bm.normal_update()
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.is_manifold and edge.calc_face_angle() < .99
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.calc_loop_triangles()
    print(name, tuple(obj.dimensions), len(mesh.loop_triangles))
    assert len(mesh.loop_triangles) < (4450 if near else 500)

bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_vertex_color="ACTIVE",
                          export_animations=False, export_yup=True, export_texcoords=True)
