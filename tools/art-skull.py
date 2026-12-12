"""Rebuild La Boca with Blender in background mode. Dimensions are game metres."""
import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1] / "public/models/la-boca.glb"
verts, faces, colors = [], [], []
iron, brass, steel, tooth, coal = "453c37", "996036", "b7a590", "d2b788", "15151b"
rand = random.Random(172)


def skin(tint, rings):
    start = len(verts)
    n = len(rings[0])
    for k, ring in enumerate(rings):
        for i, (x,y,z) in enumerate(ring):
            verts.append((x,-z,y))
            colors.append(tint if isinstance(tint, str) else tint[k])
            if k:
                j = start + k*n + i
                p = j+1 if i+1<n else j+1-n
                faces.append((j-n, p-n, p, j))
    faces.append(tuple(reversed(range(start,start+n))))
    faces.append(tuple(range(len(verts)-n,len(verts))))


def forge(tint, levels, sides=16, relief=False):
    rings = []
    for x,y,z,rx,rz in levels:
        ring = []
        for i in range(sides):
            a = math.tau*i/sides
            u, v = rx*math.sin(a), rz*math.cos(a)
            if relief and v>0:
                # Shape recessed sockets around the live Three.js eyes.
                d = ((abs(u)-3.15)/2.6)**2 + ((y-.32*(abs(u)-3.15))/1.75)**2
                v -= 2.45*math.exp(-d*d)
                v += .28*math.exp(-((d-1.4)/.36)**2)
            ring.append((x+u,y,z+v))
        rings.append(ring)
    skin(tint,rings)


def tube(tint, path, sides=10):
    rings = []
    for k,(x,y,z,r) in enumerate(path):
        a = Vector(path[max(0,k-1)][:3])
        b = Vector(path[min(k+1,len(path)-1)][:3])
        axis = (b-a).normalized()
        u = axis.cross(Vector((0,0,1))).normalized()
        v = axis.cross(u)
        rings.append([Vector((x,y,z))+r*(math.cos(i*math.tau/sides)*u+
                       math.sin(i*math.tau/sides)*v) for i in range(sides)])
    skin(tint,rings)


profile = [(-4.95,3.3,3.4),(-4.72,4.5,4.1),(-4.3,5,4.31),
           (-3.72,5.5,4.43),(-3.35,6.72,4.22),(-2.7,7.69,4.36),
           (-2.18,7.78,4.45),(-1.56,7.64,4.42),(-1,7.27,4.51),
           (-.57,7.25,4.55),(-.08,7.43,4.57),(.43,7.56,4.6),
           (.91,7.62,4.62),(1.37,7.68,4.61),(1.93,7.72,4.55),
           (2.46,7.73,4.52),(3,7.63,4.45),(3.62,7.57,4.35),
           (4.73,6.96,4.03),(5.75,5.83,3.49),(6.54,4.47,2.6),
           (7.2,2.74,1.78),(7.42,1.35,.86),(7.47,.19,.15)]
skull = []
for lower,upper in zip(profile,profile[1:]):
    y,w,r = lower
    skull.append((0,y,.91,w,r))
    if -2.2<y<2.2:
        skull.append((0,(y+upper[0])/2,.91,(w+upper[1])/2,(r+upper[2])/2))
skull.append((0,7.47,.91,.19,.15))
forge("a69989",skull,88,True)
forge(iron,[(0,-5.05,4.22,4.76,1.14),(0,-4.77,4.23,5.3,1.25),
            (0,-4.32,4.19,5.36,1.32),(0,-4.05,4.12,4.75,1.33)],32)
forge(coal,[(0,-3.98,5.2,1.26,.72),(0,-3.68,5.37,1.44,.84),
            (0,-2.84,5.52,.99,.71),(0,-1.32,5.68,.25,.31)],20)
for s in [-1,1]:
    def mirrored(tint, path, sides=10):
        tube(tint, [(s*x,y,z,r) for x,y,z,r in path], sides)

    mirrored(steel,[(.48,.86,5.08,.47),(.42,-.76,5.62,.45),(.73,-2,5.45,.4),
                    (1.48,-3.37,5.35,.34),(1.68,-3.76,5.25,.17)])
    # Gasket, cheek, cast brow and raised trim.
    mirrored(iron,[(.85,-.65,4.66,.25),(1.72,-1.78,4.95,.41),(3.07,-2.04,4.79,.53),
                   (4.79,-1.75,4.12,.46),(5.9,-.67,3.61,.43),(6.16,1.5,3.5,.33)])
    mirrored(steel,[(2.38,-2.84,4.68,.27),(4.55,-2.51,4.19,.77),(6.44,-2.2,3.29,.74),
                    (7.24,-1.07,2.58,.41)])
    mirrored(iron,[(.5,.15,5.54,.35),(2.41,1.21,5.43,.61),(4.67,2.45,4.77,.63),
                   (6.1,2.7,4.12,.49),(7.06,2.08,2.97,.3)],16)
    mirrored(steel,[(.41,.32,5.88,.14),(2.43,1.49,5.98,.19),(4.73,2.64,5.36,.18),
                    (6.17,2.84,4.49,.1)])
    mirrored(iron,[(.14,1,5.52,.059),(.14,3.62,5.24,.062),(.14,4.73,4.95,.061),
                   (.14,5.75,4.4,.066),(.14,6.54,3.51,.066),(.14,7.2,2.69,.066)],6)
    for k in range(8):
        x,y,z = .36,profile[15+k][0],.9+profile[15+k][2]
        forge(brass,[(s*x,y-.1,z,.04,.04),(s*x,y,z,.13,.13),(s*x,y+.1,z,.04,.04)],8)
    for k in range(5):
        x = .55 + k*1.09
        z = 5.17 - .066*x*x
        low = -6.64 + .063*k
        forge(["937052",tooth,tooth,"97785f",iron],
              [(s*x,low,z+.27,.33,.25),(s*x,low+.11,z+.29,.44,.34),
               (s*x,-5.29,z+.04,.52,.56),(s*x,-4.81,z,.54,.55),(s*x,-4.38,z,.34,.46)],12)
    mirrored([iron,steel,tooth,"957153"],[(5.98,-3.32,3.61,.86),(5.91,-4.86,4.09,.91),
                                         (5.63,-7.84,4.55,.47),(5.14,-9.51,4.37,.015)],18)
    # Curved, ridged horns. Three rings per segment form dark recessed welds.
    horn, hues = [], []
    for i in range(40):
        t = i/39
        x = 6.71 + 7.38*math.sin(t*2.77)
        y = 2.87 + 10.78*t*t
        r = (.016+2.12*(1-t)**.84) * [.935,1.036,1][i%3]
        horn.append((x,y,3.14+1.9*t,r))
        hues.append([coal,brass if i<5 else "866850",iron][i%3])
    mirrored(hues,horn,18)

mesh = bpy.data.meshes.new("LaBoca")
mesh.from_pydata(verts,[],faces)
paint = mesh.color_attributes.new(name="Fundicion",type="BYTE_COLOR",domain="POINT")
for i,tint in enumerate(colors):
    x,z,y = verts[i]
    shadow = max(.55,min(1,.68-z*.068)) * rand.uniform(.88,1.07)
    if tint=="a69989" and z<0:
        socket = ((abs(x)-3.15)/2.6)**2 + ((y-.32*(abs(x)-3.15))/1.75)**2
        shadow *= .16 + .84*min(1,socket**2)
    paint.data[i].color_srgb = (*[v*shadow/255 for v in bytes.fromhex(tint)],1)
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
for face in bm.faces:
    face.smooth = len(face.verts)==4
bm.to_mesh(mesh)
bm.free()
obj = bpy.data.objects.new(mesh.name,mesh)
bpy.context.collection.objects.link(obj)
mat = bpy.data.materials.new("Acero")
shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
shader.inputs["Base Color"].default_value = (1,1,1,1)
shader.inputs["Metallic"].default_value = .39
shader.inputs["Roughness"].default_value = .53
mesh.materials.append(mat)
mesh.calc_loop_triangles()
assert len(mesh.loop_triangles) < 14000
bpy.ops.export_scene.gltf(filepath=str(out),export_format="GLB",export_vertex_color="ACTIVE",
                          export_animations=False,export_yup=True)
print(mesh.name,len(mesh.loop_triangles),"triangles",out.stat().st_size,"bytes")
