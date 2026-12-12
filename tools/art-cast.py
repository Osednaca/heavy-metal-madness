"""Build the five layered, vertex-painted cast models in Blender 5.2."""
from pathlib import Path
from math import sin, cos, pi
from random import Random

import bpy
import numpy as np
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'cast'
OUT.mkdir(exist_ok=True, parents=True)

def skeleton(obj, weights, armored):
    """Use the same joint names and pivots as the animated fallback in actors.ts."""
    data = bpy.data.armatures.new('Cast')
    rig = bpy.data.objects.new('Cast', data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, parent, x, y, z=0):
        b = data.edit_bones.new(name)
        b.head = (x, -z, y)
        b.tail = (x, -z, y + .085)
        if parent:
            b.parent = data.edit_bones[parent]

    bone('hips', None, 0, .92)
    bone('spine', 'hips', 0, 1)
    bone('skull', 'spine', 0, 1.534)
    for side in (-1, 1):
        s = str(side)
        arm = .315 if armored else .255
        bone('thigh' + s, 'hips', side * .111, .91)
        bone('boot' + s, 'thigh' + s, side * .145, .52, -.026)
        bone('arm' + s, 'spine', side * arm, 1.441)
        bone('elbow' + s, 'arm' + s, side * (arm + .052), 1.162)
    bpy.ops.object.mode_set(mode='OBJECT')

    obj.vertex_groups.clear()
    for joint, values in weights.items():
        group = obj.vertex_groups.new(name=joint)
        for i in np.flatnonzero(values > 0):
            group.add([int(i)], float(values[i]), 'REPLACE')
    obj.parent = rig
    obj.modifiers.new('Cast weights', 'ARMATURE').object = rig


def paint(obj, colors):
    attr = obj.data.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    rgba = np.column_stack((np.clip(colors, 0, 255) / 255, np.ones(len(colors)))).astype('f')
    attr.data.foreach_set('color_srgb', rgba.ravel())
    obj.data.color_attributes.active_color = attr
    obj.data.update()


def export(name):
    file = OUT / (name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=str(file), export_format='GLB', export_yup=True,
        export_texcoords=False, export_normals=True, export_animations=False,
        export_materials='NONE', export_vertex_color='ACTIVE',
        export_active_vertex_color_when_no_material=True, export_skins=True,
    )
    print(name, file.stat().st_size, 'bytes')



SKIN, HIDE, BOOT, JEANS = 0xc88362, 0x2c2325, 0x1a1419, 0x30313e
STEEL, BONE, RUST, COAL = 0xb9a696, 0xffe5b4, 0x964121, 0x0f0c10
BLOOD, FIRE = 0xda1521, 0xff8523


class Shell:
    def __init__(self):
        self.points, self.faces, self.colors, self.parts = [], [], [], []
        self.bone = 'hips'
        self.rand = Random(511)

    def vertex(self, pos, color):
        x, y, z = pos
        self.points.append((x, -z, y))
        self.parts.append(self.bone)
        stain = .79 + self.rand.random() * .29
        self.colors.append([((color >> shift) & 255) * stain for shift in (16, 8, 0)])

    def loft(self, color, rows, n=12):
        # Stack elliptical profiles from the soles up.
        base = len(self.points)
        for i, (x, y, z, w, d) in enumerate(rows):
            for k in range(n):
                a = 2 * pi * k / n
                self.vertex((x + w * sin(a), y, z + d * cos(a)), color)
            if i:
                for k in range(n):
                    a = base + (i-1)*n + k
                    b = base + (i-1)*n + (k+1) % n
                    self.faces.append((a, b, b+n, a+n))
        self.faces.append(tuple(reversed(range(base, base+n))))
        self.faces.append(tuple(range(len(self.points)-n, len(self.points))))

    def line(self, color, a, b, r, tip=None, n=6):
        v = Vector(b) - Vector(a)
        x = v.orthogonal().normalized()
        z = x.cross(v).normalized()
        base = len(self.points)
        for p, radius in [(a,r), (b,r if tip is None else tip)]:
            for k in range(n):
                angle = 2*pi*k/n
                self.vertex(Vector(p) + radius*(x*sin(angle)+z*cos(angle)), color)
        for k in range(n):
            i, j = base+k, base+(k+1)%n
            self.faces.append((i,j,j+n,i+n))
        self.faces.append(tuple(reversed(range(base,base+n))))
        self.faces.append(tuple(range(base+n,base+n*2)))

    def export(self, name, armored):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=.79)
        paint(obj, np.array(self.colors))
        parts = np.array(self.parts)
        skeleton(obj, {key: (parts == key) for key in sorted(set(self.parts))}, armored)
        export(name)


def build(name):
    hero = name == 'hero'
    boss = name == 'boss'
    armored = name in ('tank', 'boss')
    skin = SKIN if hero else 0x998474
    coat = HIDE if hero else 0x344251
    width = .315 if armored else .255
    m = Shell()
    line, loft, rand = m.line, m.loft, m.rand.random
    loft(JEANS, [(0,.825,0,.195,.121),(0,.91,0,.22,.152),(0,.993,0,.175,.136)])
    loft(BOOT, [(0,.938,0,.207,.155),(0,1.012,0,.205,.153)])
    for i in range(21):
        a = i*2*pi/21
        line(STEEL,(.203*sin(a),.973,.154*cos(a)),(.212*sin(a),.973,.161*cos(a)),.01)
    for s in [-1,1]:
        x = .134*s
        m.bone = 'thigh'+str(s)
        loft(JEANS, [(x,.5,-.018,.078,.08),(x,.582,-.018,.091,.095),
                     (x,.634,-.019,.082,.091),(x,.71,-.016,.104,.118),
                     (.108*s,.836,0,.113,.135),(.107*s,.916,0,.108,.118)])
        for i in range(7):
            y = .56+i*.024
            line(0x51494b,(x-.072,y,-.08),(x+.054,y+.021,-.107),.009,.002)
            line(0x474456,(x-.075,y,.029),(x+.052,y+.023,.079),.005,.009)
        for i in range(11):
            a = pi*i/10
            line(STEEL,(s*(.205+.041*sin(a)),.95-.197*sin(a),.142*cos(a)),
                 (s*(.205+.041*sin(a)),.932-.197*sin(a),.142*cos(a+.154)),.009,.006,4)
        m.bone = 'boot'+str(s)
        loft(JEANS, [(x,.22,0,.068,.071),(x,.432,0,.089,.09),(x,.556,-.02,.082,.084)])
        loft(RUST if armored else HIDE, [(x,.054,-.051,.09,.167),(x,.113,-.049,.089,.163),
             (x,.156,0,.079,.087),(x,.281,0,.091,.093),(x,.34,0,.094,.097)])
        loft(BOOT, [(x,.002,-.058,.098,.18),(x,.067,-.058,.099,.18)])
        for y in [.168,.248,.331]:
            line(BOOT,(x,y,0),(x,y+.024,0),.102,n=10)
            line(STEEL,(x+s*.095,y+.012,0),(x+s*.107,y+.012,0),.023,n=4)
        line(RUST if armored else skin,(x,.525,-.081),(x,.525,-.119),.073,.06)
    m.bone = 'spine'
    loft(skin,[(0,.985,0,.166,.135),(0,1.19,0,.185,.159),
               (0,1.394,0,width,.164),(0,1.502,0,.117,.088),(0,1.587,0,.088,.079)])
    loft(coat,[(0,1.003,.094,.197,.075),(0,1.113,.09,.184,.069),
               (0,1.326,.092,width,.104),(0,1.465,.051,width+.023,.116),(0,1.535,.039,.146,.089)],20)
    line(BOOT,(0,1.47,.037),(0,1.56,.046),.129,.15,16)
    for s in [-1,1]:
        m.bone = 'spine'
        line(coat,(s*.136,1.04,-.099),(s*.159,1.428,-.102),.081,.112,10)
        line(BOOT,(s*.114,1.225,-.183),(s*.144,1.489,-.142),.034,.079,5)
        for i in range(8):
            y = 1.027+i*.059
            line(STEEL,(s*.086,y,-.173),(s*.087,y,-.19),.008)
            z = .142 + .033*sin(i*.48)
            line(STEEL,(s*.148,y,z-.024),(s*.148,y,z+.019),.009)
        line(RUST if armored else BOOT,(s*width,1.443,0),(s*width,1.524,0),.131,.117,12)
        for k in range(-2,3):
            line(STEEL,(s*width,1.518,k*.044),(s*(width+.057),1.622-abs(k)*.019,k*.064),.017,.001)
        line(STEEL,(s*.182,1.022,.083),(s*.218,1.453,.094),.005)
        for k in range(5):
            y = 1.08+k*.069
            if not hero:
                line(0xbba792,(s*.009,y+.024,-.204),(s*.141,y,-.13),.014,.024)
            else:
                line(skin,(s*.014,y,-.14),(s*.082,y,-.128),.037,.048)
        m.bone = 'arm'+str(s)
        x = s*(width+.052)
        loft(skin, [(x,1.135,0,.056,.058),(x,1.195,0,.067,.065),
             (x,1.281,-.016,.081,.099),(x,1.343,-.004,.083,.084),
             (s*width,1.411,0,.113,.109),(s*width,1.47,0,.097,.092)])
        line(BOOT,(x,1.261,-.01),(x,1.294,-.01),.099,.099,12)
        if hero:
            for k in range(7):
                u = -.07+k*.019
                line(0x482d2c,(x+.042*s,1.318,u),(x+.036*s,1.408-abs(k-3)*.019,u+.052),.009,.003,4)
        m.bone = 'elbow'+str(s)
        line(skin,(x,.903,0),(x,1.181,0),.061,.068,10)
        line(RUST if armored else HIDE,(x,.931,0),(x,1.067,0),.074,.096,10)
        for k in range(3):
            y = .951+k*.047
            line(iron,(x,y,0),(x,y+.013,0),.092)
            line(STEEL,(x+.081*s,y,0),(x+.131*s,y+.024,0),.018,.002)
        line(BOOT if hero else skin,(x,.82,0),(x,.941,0),.062,.073,9)
        for k in range(4):
            z = k*.029-.047
            line(skin,(x+.029*s,.874,z),(x-.012*s,.782 if hero else .727,z),.019,.013,5)
    m.bone = 'skull'
    loft(skin,[(0,1.539,-.059,.062,.073),(0,1.586,-.047,.086,.114),(0,1.632,-.042,.106,.119),
              (0,1.692,-.031,.122,.127),(0,1.763,-.011,.128,.148),(0,1.829,0,.105,.109),(0,1.856,0,.058,.071)],18)
    line(skin,(0,1.713,-.144),(0,1.637,-.192),.018,.033)
    if hero:
        line(COAL,(-.041,1.595,-.155),(.041,1.595,-.155),.008)
    else:
        line(COAL,(0,1.592,-.143),(0,1.6,-.167),.056)
    for s in [-1,1]:
        line(skin,(s*.09,1.66,-.014),(s*.139,1.681,-.008),.047,.034)
        line(STEEL,(s*.127,1.636,-.019),(s*.135,1.602,-.015),.008)
        line(COAL,(s*.051,1.688,-.117),(s*.054,1.688,-.165),.033 if hero else .051,.025 if hero else .038)
        line(skin,(s*.009,1.712,-.158),(s*.106,1.742,-.116),.024,.031)
        if hero:
            line(BONE,(s*.052,1.69,-.166),(s*.053,1.69,-.172),.011)
        else:
            for k in range(3):
                line(BONE,(s*(k+.5)*.015,1.632,-.17),(s*(k+.5)*.015,1.605,-.171),.009,.004)
    if hero:
        for i in range(114):
            angle = rand()*3.42-1.035
            r = .245+rand()*.103
            x = (rand()-.5)*.087
            line([BLOOD,0x8b0714,0xff3821][i%3],(x,1.718+.115*cos(angle),.091*sin(angle)),
                 (x*1.84,1.718+r*cos(angle),r*sin(angle)+.039),.021,.0005,5)
    else:
        for i in range(63 if boss else 37):
            a = rand()*4.41-2.205
            color = [0xbfaa90,0xe3dbc7,0x9b8c7e][i%3]
            p = (.154*sin(a),1.682,.176*cos(a))
            line(color,(.049*sin(a),1.863,-.029),p,.043,.037,5)
            line(color,p,((.191+rand()*.156)*sin(a),1.273+rand()*.177,.251*cos(a)+.124),.043,.001,5)
    m.export(name,armored)


iron = 0x5b5050
for role in ['hero','runner','amp','tank','boss']:
    build(role)
