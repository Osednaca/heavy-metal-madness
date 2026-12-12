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



SKIN, HIDE, BOOT, JEANS = 0xc77b59, 0x352932, 0x1b151d, 0x343345
STEEL, BONE, RUST, COAL = 0xb9a696, 0xffe5b4, 0x964121, 0x100e14
BLOOD, IRON = 0xda1521, 0x594f54


class Shell:
    """Local axes are Three's. All strips wind outwards, including mirrored ones."""

    def __init__(self):
        self.points, self.faces, self.colors, self.parts = [], [], [], []
        self.bone = 'hips'
        self.rand = Random(511)

    def vertex(self, pos, color, tone=1):
        x, y, z = pos
        self.points.append((x, -z, y))
        self.parts.append(self.bone)
        # Soft gradients under hems and on the underside of muscles.
        stain = (.923 + self.rand.random() * .113) * tone
        self.colors.append([((color >> shift) & 255) * stain for shift in (16, 8, 0)])

    def join(self, base, n, caps):
        end = len(self.points) - n
        for row in range(base, end, n):
            for k in range(n):
                a, b = row + k, row + (k + 1) % n
                self.faces.append((a, b, b+n, a+n))
        if caps:
            self.faces.append(tuple(reversed(range(base,base+n))))
            self.faces.append(tuple(range(end,end+n)))

    def loft(self, color, rows, n=14, caps=True):
        base = len(self.points)
        for i, (x, y, z, w, d) in enumerate(rows):
            for k in range(n):
                a = 2 * pi * k / n
                self.vertex((x + w * sin(a), y, z + d * cos(a)), color, .81 if i==0 else 1)
        self.join(base, n, caps)

    def oval(self, color, center, size, n=10, steps=5, tilt=0):
        x, y, z = center
        w, h, d = size
        base = len(self.points)
        for j in range(steps+1):
            b = (j/steps - .5)*3.04
            for k in range(n):
                a = 2*pi*k/n
                dx, dy = w*cos(b)*sin(a), h*sin(b)
                self.vertex((x+dx*cos(tilt)-dy*sin(tilt), y+dx*sin(tilt)+dy*cos(tilt),
                             z+d*cos(b)*cos(a)), color, .87+.16*sin(b))
        self.join(base, n, True)

    def sweep(self, color, path, n=7, caps=True):
        # Transport each section along the bend instead of chaining cut pipes.
        base = len(self.points)
        positions = [Vector(p[:3]) for p in path]
        for i, (p, row) in enumerate(zip(positions, path)):
            axis = (positions[min(i+1,len(path)-1)] - positions[max(0,i-1)]).normalized()
            tangent = axis.orthogonal().normalized() if not i else axis.cross(normal).normalized()
            normal = tangent.cross(axis).normalized()
            for k in range(n):
                a = 2*pi*k/n
                self.vertex(p + row[3]*(tangent*sin(a)+normal*cos(a)), color)
        self.join(base, n, caps)

    def line(self, color, a, b, r, tip=None, n=7):
        self.sweep(color,[(*a,r),(*b,r if tip is None else tip)],n)

    def export(self, name, armored):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        # Keep the faces of buckles and separated trim crisp. Smooth even low-sided
        # curved profiles across their ribs, including the tips of the hair.
        bpy.ops.object.shade_smooth()
        for poly in mesh.polygons:
            if len(poly.vertices)>4:
                poly.use_smooth = False
        paint(obj, np.array(self.colors))
        parts = np.array(self.parts)
        weights = {key:(parts == key).astype(float) for key in sorted(set(self.parts))}
        heights = np.array(self.points)[:,2]
        for s in ('-1','1'):
            for upper, lower, pivot, radius in [('arm','elbow',1.162,.055),('thigh','boot',.52,.044)]:
                a, b = weights[upper+s], weights[lower+s]
                mask = (a + b > 0) & (abs(heights - pivot) < radius)
                a[mask] = .5 + .5*(heights[mask]-pivot)/radius
                b[mask] = 1-a[mask]
        skeleton(obj, weights, armored)
        mesh.calc_loop_triangles()
        print(name, len(mesh.loop_triangles),'triangles')
        export(name)


def legs(m, armored):
    loft, line, oval = m.loft, m.line, m.oval
    loft(JEANS, [(0,.825,0,.194,.117),(0,.87,0,.207,.144),(0,.925,0,.209,.15),(0,.993,0,.175,.136)])
    loft(BOOT, [(0,.938,0,.197,.146),(0,.946,0,.207,.155),(0,1.001,0,.205,.153),(0,1.009,0,.198,.145)],18)
    oval(IRON,(0,.979,-.157),(.081,.052,.018))
    oval(STEEL,(0,.979,-.166),(.066,.041,.018))
    for i in range(18):
        a = i*2*pi/18
        line(STEEL,(.201*sin(a),.973,.15*cos(a)),(.211*sin(a),.973,.159*cos(a)),.011,.007,5)
    for s in [-1,1]:
        x = .134*s
        m.bone = 'thigh'+str(s)
        loft(JEANS, [(x,.485,-.016,.075,.082),(x,.526,-.022,.086,.094),
                     (x,.562,-.017,.091,.095),(x,.597,-.018,.088,.093),
                     (x,.644,-.019,.104,.105),(x,.711,-.016,.109,.121),
                     (.121*s,.782,-.01,.114,.134),(.108*s,.84,0,.117,.135),(.107*s,.916,0,.108,.118)])
        for i in range(3):
            y = .59+i*.058
            m.sweep(0x605666,[(x-.072,y,-.081,.003),(x,y+.008,-.129,.008),(x+.071,y+.03,-.093,.002)],5)
        m.sweep(IRON,[(s*(.199+.059*sin(i*pi/12)),.964-.21*sin(i*pi/12),.122*cos(i*pi/12),.008)
                      for i in range(13)],5)
        for i in range(8):
            a = pi*i/8
            oval(STEEL,(s*(.203+.058*sin(a)),.963-.209*sin(a),.121*cos(a)),(.012,.015,.012),5,2)
        m.bone = 'boot'+str(s)
        loft(JEANS,[(x,.22,0,.068,.071),(x,.39,0,.093,.094),(x,.458,-.011,.083,.082),(x,.55,-.021,.078,.08)])
        oval(RUST if armored else HIDE,(x,.524,-.091),(.087,.092,.042))
        loft(RUST if armored else HIDE, [(x,.051,-.051,.093,.165),(x,.091,-.055,.095,.163),
            (x,.111,-.046,.09,.151),(x,.125,-.019,.087,.117),(x,.15,0,.081,.091),
            (x,.24,0,.093,.091),(x,.34,0,.094,.097)])
        loft(BOOT,[(x,.002,-.054,.091,.17),(x,.011,-.056,.099,.18),
                   (x,.05,-.058,.101,.181),(x,.059,-.054,.096,.174)],16)
        for y in [.172,.245,.321]:
            line(BOOT,(x,y,0),(x,y+.025,0),.1,n=12)
            line(STEEL,(x+s*.092,y+.012,0),(x+s*.107,y+.012,0),.021,n=5)


def torso(m, hero, armored, width, skin, coat):
    m.bone = 'spine'
    loft, line, oval = m.loft, m.line, m.oval
    loft(skin,[(0,.985,0,.166,.135),(0,1.107,0,.166,.148),(0,1.23,0,.193,.156),
               (0,1.36,0,width,.159),(0,1.418,0,width*.96,.164),(0,1.461,0,width*.87,.122),
               (0,1.486,0,.121,.094),(0,1.516,0,.092,.079),(0,1.582,0,.083,.084)],18)
    # Tailor one continuous vest around the torso. Leave a V in the front.
    rows = [(1.002,.201,.155,.32),(1.026,.211,.162,.35),(1.105,.194,.156,.35),
            (1.229,width*.891,.176,.384),(1.329,width,.191,.49),
            (1.401,width*1.058,.175,.518),(1.465,width*.974,.124,.474),(1.515,.15,.101,.28)]
    base = len(m.points)
    for j,(y,rx,rz,gap) in enumerate(rows):
        for k in range(25):
            a = (k/12-1)*(pi-gap)
            tone = .73 if j in [0,7] else .88+.12*cos(a*6)
            m.vertex((rx*sin(a),y,rz*cos(a)+.006),coat,tone)
        if j:
            for k in range(24):
                v = base+(j-1)*25+k
                m.faces.append((v,v+1,v+26,v+25))
    loft(BOOT,[(0,1.47,.013,.153,.124),(0,1.49,.033,.163,.135),
               (0,1.547,.037,.156,.133),(0,1.56,.039,.137,.116)],18)
    for s in [-1,1]:
        edge=[(s*rx*sin(gap),y,-rz*cos(gap)+.006,.011) for y,rx,rz,gap in rows]
        m.sweep(BOOT,edge)
        m.sweep(coat,[(s*.114,1.19,-.153,.016),(s*.142,1.32,-.15,.056),
                      (s*.162,1.407,-.129,.062),(s*.147,1.46,-.102,.038),
                      (s*.118,1.497,-.072,.013)],9)
        m.sweep(BOOT,[(s*rx*.68,y,rz*.74+.009,.009) for y,rx,rz,gap in rows],6)
        for i in range(1,7):
            y,rx,rz,gap=rows[i]
            z = rz*.74
            line(STEEL,(s*rx*.68,y,z),(s*rx*.68,y,z+.022),.012,.008,6)
            line(STEEL,(s*rx*sin(gap),y,-rz*cos(gap)),(s*rx*sin(gap),y,-rz*cos(gap)-.019),.009,n=5)
        if not hero:
            for k in range(5):
                y = 1.09+k*.062
                m.sweep(0xbba792,[(s*.004,y+.014,-.177,.012),(s*.066,y+.01,-.177,.016),
                                   (s*.125,y,-.14,.012)],6)
        else:
            oval(skin,(s*.077,1.348,-.137),(.097,.075,.055),12,5,s*.085)
            for k in range(3):
                oval(skin,(s*.042,1.069+k*.075,-.137),(.038,.045,.027),9,4,s*.09)
        # Rounded articulated shoulder caps with rolled edges.
        loft(RUST if armored else BOOT,[(s*width,1.409,0,.092,.117),
              (s*width,1.429,0,.132,.145),(s*width,1.441,0,.131,.145),
              (s*width,1.488,0,.111,.131),(s*width,1.52,0,.082,.1),(s*width,1.531,0,.038,.06)],16)
        for k in range(-2,3):
            line(STEEL,(s*width,1.504,k*.046),(s*(width+.065),1.622-abs(k)*.019,k*.069),.018,.001)
            a=k*.64
            line(IRON,(s*(width+.118*cos(a)),1.448,.129*sin(a)),
                 (s*(width+.136*cos(a)),1.448,.153*sin(a)),.011,.009)

def arms(m, hero, armored, width, skin):
    for s in [-1,1]:
        m.bone = 'arm'+str(s)
        x = s*(width+.052)
        m.loft(skin,[(x,1.12,0,.055,.059),(x,1.158,0,.065,.067),
             (x,1.193,-.009,.068,.07),(x,1.247,-.013,.079,.094),
             (x,1.283,-.015,.082,.101),(x,1.326,-.004,.085,.094),
             (s*(width+.041),1.374,0,.107,.107),(s*(width+.033),1.403,0,.111,.111),
             (s*(width+.022),1.437,0,.106,.105),(s*width,1.47,0,.087,.092)])
        m.loft(BOOT,[(x,1.266,-.01,.086,.106),(x,1.271,-.01,.091,.109),
                      (x,1.299,-.01,.091,.108),(x,1.305,-.01,.084,.102)])
        if hero:
            # Chevron ink follows the outside of the deltoid.
            for k in range(3):
                y=1.325+k*.022
                m.sweep(0x493336,[(x+s*.062,y+.024,-.074,.004),(x+s*.087,y+.01,-.047,.009),
                                  (x+s*.091,y,0,.007),(x+s*.084,y+.014,.054,.004)],6)
        m.bone = 'elbow'+str(s)
        m.loft(skin,[(x,.909,0,.051,.054),(x,1.023,0,.071,.078),
               (x,1.084,0,.076,.081),(x,1.14,0,.071,.07),(x,1.18,0,.057,.062)])
        m.loft(RUST if armored else HIDE,[(x,.929,0,.069,.071),(x,.947,0,.082,.081),
               (x,1.053,0,.099,.094),(x,1.074,0,.083,.081)],12)
        for k in range(3):
            y = .942+k*.052
            m.line(IRON,(x,y,0),(x,y+.013,0),.085+.009*k,n=12)
            m.line(STEEL,(x+.081*s,y,0),(x+.139*s,y+.024,0),.018,.002)
        m.loft(BOOT if hero else skin,[(x,.823,0,.034,.054),(x,.844,0,.054,.079),
                (x,.883,0,.056,.078),(x,.925,0,.052,.054),(x,.957,0,.048,.049)],10)
        for k in range(4):
            z = k*.034-.053
            y = (.803 if hero else .751)+.006*(k-1)**2
            m.sweep(skin,[(x+s*.024,.86,z,.021),(x+s*.019,y+.021,z,.019),
                         (x-s*.011,y,z,.015),(x-s*.032,y+.022,z,.007)],6)
        m.sweep(skin,[(x-s*.013,.904,-.041,.024),(x-s*.041,.865,-.063,.022),
                      (x-s*.043,.836,-.061,.012)],7)


def head(m, hero, boss, skin):
    m.bone = 'skull'
    line, oval = m.line, m.oval
    m.loft(skin,[(0,1.53,-.084,.037,.048),(0,1.547,-.063,.067,.096),
                (0,1.565,-.047,.088,.11),(0,1.596,-.036,.096,.124),
                (0,1.628,-.032,.109,.126),(0,1.663,-.035,.119,.134),
                (0,1.689,-.026,.121,.126),(0,1.722,-.019,.129,.142),
                (0,1.761,-.011,.129,.148),(0,1.804,0,.117,.129),
                (0,1.842,0,.079,.089),(0,1.856,0,.03,.055)],22)
    m.loft(skin,[(0,1.64,-.168,.019,.019),(0,1.652,-.174,.027,.024),
                (0,1.664,-.172,.022,.029),(0,1.716,-.147,.015,.019)],10)
    if hero:
        m.sweep(COAL,[(-.047,1.591,-.144,.003),(0,1.597,-.163,.005),(.047,1.591,-.144,.003)],6)
        oval(0x573032,(0,1.562,-.145),(.043,.024,.019))
    else:
        oval(COAL,(0,1.602,-.158),(.061,.051,.027))
    for s in [-1,1]:
        oval(skin,(s*.12,1.67,-.004),(.021,.047,.026),8)
        line(STEEL,(s*.127,1.636,-.019),(s*.135,1.603,-.015),.008)
        oval(skin,(s*.065,1.647,-.114),(.046,.023,.021),9,4,s*.29)
        if hero:
            oval(COAL,(s*.051,1.691,-.15),(.041,.016,.014),10,4,s*.18)
            oval(BONE,(s*.049,1.691,-.159),(.023,.009,.009),8,4,s*.15)
            oval(COAL,(s*.048,1.692,-.167),(.008,.009,.006),8,3)
            m.sweep(0x46262a,[(s*.012,1.697,-.164,.008),(s*.067,1.716,-.154,.012),
                              (s*.094,1.714,-.114,.005)],6)
        else:
            oval(COAL,(s*.051,1.689,-.142),(.051,.04,.043),10,4,s*.2)
            for k in range(3):
                x=s*(k+.5)*.015
                line(BONE,(x,1.632,-.18),(x,1.6,-.184),.009,.004,5)
                line(BONE,(x,1.571,-.177),(x,1.588,-.182),.008,.003,5)
        m.sweep(skin,[(s*.006,1.711,-.151,.015),(s*.055,1.731,-.148,.019),
                      (s*.102,1.735,-.106,.014)],8)
    if hero:
        for i in range(53):
            a = -1.01 + 3.5*i/53
            height = .265+m.rand.random()*.108
            x = (m.rand.random()-.5)*.091
            m.sweep([BLOOD,0x8b0714,0xff3821][i%3],
                    [(x,1.718+.114*cos(a),.086*sin(a)-.02,.023),
                     (.93*x,1.718+.176*cos(a),.146*sin(a),.025),
                     (x*1.21,1.718+height*.86*cos(a),height*.88*sin(a)+.02,.01),
                     (x*1.58,1.718+height*cos(a),height*sin(a)+.066,.0008)],6,False)
    else:
        count = 42 if boss else 31
        for i in range(count):
            a = i/(count-1)*4.52-2.26
            s,c=sin(a),cos(a)
            color = [0xbfaa90,0xe3dbc7,0x9b8c7e][i%3]
            m.sweep(color,[(.044*s,1.852,.034*c,.04),
                           (.123*s,1.8,.141*c,.047),
                           (.16*s,1.687,.178*c,.039),
                           (.195*s,1.551,.18*c+.045,.032),
                           (.205*s+.027*c,1.474,.174*c+.127,.024),
                           ((.183+m.rand.random()*.11)*s,1.231+m.rand.random()*.19,.23*c+.147,.001)],6,False)


def gear(m, name):
    m.bone = 'spine'
    for side in (-1, 1):
        if name == 'tank':
            m.oval(RUST, (side*.297, 1.472, 0), (.157, .12, .161), 16, 8)
        if name not in ('amp', 'boss'):
            continue
        x, h = side*.415, 1.501
        size = .369 if name == 'boss' else .283
        # Rounded speaker shell with rolled bands and inset cones.
        base = len(m.points)
        for y, r in [(-.59,.87), (-.55,.99), (-.50,1), (.50,1), (.55,.99), (.59,.87)]:
            for k in range(20):
                a = 2*pi*k/20
                u = np.sign(sin(a))*abs(sin(a))**.4
                v = np.sign(cos(a))*abs(cos(a))**.4
                m.vertex((x+size*r*.5*u, h+size*y, size*r*.36*v), RUST if abs(y)>.5 else HIDE)
        m.join(base, 20, True)
        for u, v, radius, n in [(0,-.13,.38,16), (-.2,.33,.14,9), (.2,.33,.14,9)]:
            def center(d):
                return x+size*u, h+size*v, -size*d
            r = size*radius
            m.line(STEEL, center(.322), center(.39), r, r, n)
            m.line(COAL, center(.39), center(.402), r*.92, r*.87, n)
            m.line(IRON, center(.402), center(.444), r*.7, r*.3, n)
            m.oval(COAL, center(.444), (r*.23, r*.23, r*.15), 7, 3)


def build(name):
    hero = name == 'hero'
    boss = name == 'boss'
    armored = name in ('tank','boss')
    skin = SKIN if hero else 0x998474
    width = .315 if armored else .255
    coat = HIDE if hero else 0x344251
    m = Shell()
    legs(m, armored)
    torso(m, hero, armored, width, skin, coat)
    arms(m, hero, armored, width, skin)
    head(m, hero, boss, skin)
    gear(m, name)
    m.export(name,armored)


for role in ['hero','runner','amp','tank','boss']:
    build(role)
