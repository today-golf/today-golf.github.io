# 오늘도 골프 — 골퍼 캐릭터 생성 (Blender 5.3 + MPFB2, CC0 MakeHuman 베이스)
# 실행: python3 build_golfer.py  → golfer.glb, golfer.blend, 미리보기 PNG
import sys, math, bpy, bmesh, addon_utils, importlib
from mathutils import Vector

OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/golf/blender'
bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
imp = lambda p, k: getattr(importlib.import_module("bl_ext.user_default.mpfb." + p), k)
HumanService = imp("services.humanservice", "HumanService")
HOP = imp("entities.objectproperties", "HumanObjectProperties")
TS = imp("services.targetservice", "TargetService")

def ctx(obj, sel=None):
    return bpy.context.temp_override(object=obj, active_object=obj, selected_objects=sel or [obj], selected_editable_objects=sel or [obj])

# ── 1. 인체 생성 (성인 남성, 약간 근육형)
h = HumanService.create_human()
for k, v in dict(gender=1.0, age=0.5, muscle=0.62, weight=0.52, height=0.55, proportions=0.6,
                 african=0.05, asian=0.65, caucasian=0.30).items():
    HOP.set_value(k, v, entity_reference=h)
TS.reapply_macro_details(h)
rig = HumanService.add_builtin_rig(h, "game_engine")
rig.name = "GolferRig"; h.name = "Body"

# 형태키 확정 + 마스크 제거
for m in list(h.modifiers):
    if m.type == 'MASK':
        h.modifiers.remove(m)
if h.data.shape_keys:
    with ctx(h):
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)

vg = {g.name: g.index for g in h.vertex_groups}
bones = [b.name for b in rig.data.bones]
bone_idx = {vg[b]: b for b in bones if b in vg}

def weights(v, dl):
    return {bone_idx[g]: w for g, w in v[dl].items() if g in bone_idx and w > 0}

def dominant(v, dl):
    w = weights(v, dl)
    return max(w, key=w.get) if w else None

def in_group(v, dl, name):
    return vg.get(name) in v[dl] and v[dl][vg[name]] > 0.3

# ── 2. 보조 지오메트리 삭제 (눈 프록시는 남겨서 눈알로 사용)
bm = bmesh.new(); bm.from_mesh(h.data); dl = bm.verts.layers.deform.active
eye_groups = ('helper-l-eye', 'helper-r-eye')
kill = [v for v in bm.verts if (in_group(v, dl, 'HelperGeometry') or in_group(v, dl, 'JointCubes') or in_group(v, dl, 'genitals'))
        and not any(in_group(v, dl, e) for e in eye_groups)]
bmesh.ops.delete(bm, geom=kill, context='VERTS')
head_g = vg['head']
for v in bm.verts:
    if any(in_group(v, dl, e) for e in eye_groups):
        d = v[dl]
        for g in list(d.keys()):
            if g in bone_idx: del d[g]
        d[head_g] = 1.0
bm.to_mesh(h.data); bm.free()

# 기준 위치
def bpos(name, tail=False):
    b = rig.data.bones[name]; return rig.matrix_world @ (b.tail_local if tail else b.head_local)
ankle_z = bpos('foot_l').z
neck_z = bpos('neck_01').z
waist_z = bpos('spine_01').z + 0.03
sh_l = bpos('upperarm_l'); sh_r = bpos('upperarm_r')
head_c = (bpos('head') + bpos('head', True)) / 2
eye_z = None

# ── 3. 재질
def mat(name, rgb, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*rgb, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*rgb, 1); m.roughness = rough
    return m
srgb = lambda hx: tuple(((int(hx[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5))
M = {k: mat(k, srgb(c), r) for k, c, r in [
    ('Skin', '#e2b08c', .62), ('Lips', '#c27f6e', .55), ('Nails', '#efc9b4', .4), ('EyeWhite', '#f2efe9', .25),
    ('Iris', '#2b1c14', .2), ('Hair', '#1f1813', .85), ('Shirt', '#ffffff', .8), ('Pants', '#2b3448', .85),
    ('Belt', '#18191c', .45), ('Shoe', '#f4f4f4', .45), ('Sole', '#2c3036', .8), ('Glove', '#fafafa', .65),
    ('Cap', '#2f8a4a', .7), ('Brow', '#2a1f18', .9)]}

# ── 4. 옷 영역 정의 (몸의 뼈 가중치 + 높이로 판정)
TORSO = {'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'}
LEGS = {'pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'}
FEET = {'foot_l', 'foot_r', 'ball_l', 'ball_r'}
LHAND = {b for b in bones if b.endswith('_l') and (b == 'hand_l' or b.split('_')[0] in ('thumb', 'index', 'middle', 'ring', 'pinky'))}
SLEEVE = 0.17

def sleeve_ok(co, side):
    s = sh_l if side == 'l' else sh_r
    return (co - s).length < SLEEVE + 0.03 and abs(co.x) < abs(s.x) + SLEEVE * 0.75

def region(pred):
    bm = bmesh.new(); bm.from_mesh(h.data); dl = bm.verts.layers.deform.active
    ok = {v.index for v in bm.verts if pred(v, dl)}
    faces = {f.index for f in bm.faces if all(v.index in ok for v in f.verts)}
    bm.free(); return faces

def is_shirt(v, dl):
    d = dominant(v, dl); z = v.co.z
    if d is None or in_group(v, dl, 'scalp'): return False
    if d in TORSO: return z > waist_z - 0.11
    if d == 'pelvis': return z > waist_z - 0.11
    if d in ('upperarm_l', 'upperarm_r'): return sleeve_ok(v.co, d[-1])
    if d == 'neck_01': return z < neck_z + 0.015 and v.co.y > -0.02 + bpos('neck_01').y - 0.2 and False
    return False
def is_pants(v, dl):
    d = dominant(v, dl); z = v.co.z
    return (d in LEGS or d in ('spine_01', 'spine_02')) and ankle_z + 0.075 < z < waist_z + 0.045
def is_shoe(v, dl):
    d = dominant(v, dl); z = v.co.z
    return (d in FEET) or (d in ('calf_l', 'calf_r') and z <= ankle_z + 0.085)
def is_glove(v, dl):
    d = dominant(v, dl); return d in LHAND and (d != 'hand_l' or v.co.z < bpos('hand_l').z + 0.02)
def is_scalp(v, dl):
    return in_group(v, dl, 'scalp') or (dominant(v, dl) == 'head' and v.co.z > head_c.z + 0.02 and v.co.y > bpos('head').y - 0.035)

R_SHIRT, R_PANTS, R_SHOE, R_GLOVE, R_HAIR = region(is_shirt), region(is_pants), region(is_shoe), region(is_glove), region(is_scalp)

def clone_region(name, faces, material, offset, smooth=0, solid=0.0, post=None):
    me = h.data.copy(); ob = h.copy(); ob.data = me; ob.name = name
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in faces], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(4):
        new = {}
        for v in bm.verts:
            if not v.is_boundary: continue
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2: new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
        for v, c in new.items(): v.co = c
    inner = [v for v in bm.verts if not v.is_boundary]
    for _ in range(smooth):
        bmesh.ops.smooth_vert(bm, verts=inner, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * (offset(v) if callable(offset) else offset)
    if post: post(bm)
    bm.normal_update()
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(material)
    for p in me.polygons: p.material_index = 0
    if solid:
        m = ob.modifiers.new('solid', 'SOLIDIFY'); m.thickness = solid; m.offset = -1; m.use_rim = True
        ob.modifiers.move(len(ob.modifiers) - 1, 0)
        with ctx(ob): bpy.ops.object.modifier_apply(modifier='solid')
    for p in ob.data.polygons: p.use_smooth = True
    return ob

# 셔츠: 몸 굴곡을 펴고 1.3cm 띄움, 목 칼라 세우기
def collar(bm):
    ring = [v for v in bm.verts if v.is_boundary and v.co.z > neck_z - 0.07]
    if not ring: return
    c = sum((v.co for v in ring), Vector()) / len(ring)
    rx = max(abs(v.co.x - c.x) for v in ring) * 0.98; ry = max(abs(v.co.y - c.y) for v in ring) * 0.98
    dl = bm.verts.layers.deform.active
    src = min(ring, key=lambda v: abs(v.co.x - c.x))
    N = 36; rows = []
    for j, (dz, grow) in enumerate([(-0.01, 0.0), (0.008, 0.004), (0.02, 0.011)]):
        row = []
        for i in range(N):
            a = i / N * math.tau
            nv = bm.verts.new((c.x + math.cos(a) * (rx + grow), c.y + math.sin(a) * (ry + grow), c.z + dz))
            nv[dl][vg['spine_03']] = 1.0
            row.append(nv)
        rows.append(row)
    for j in range(len(rows) - 1):
        for i in range(N):
            bm.faces.new((rows[j][i], rows[j][(i + 1) % N], rows[j + 1][(i + 1) % N], rows[j + 1][i]))
def shirt_off(v):
    z = v.co.z
    t = max(0, min(1, (z - waist_z - 0.05) / 0.06))
    return 0.004 + t * (0.009 + 0.006 * max(0, min(1, (waist_z + 0.18 - z) / 0.1)))
shirt = clone_region('Shirt', R_SHIRT, M['Shirt'], shirt_off, smooth=5, solid=0.006, post=None)
pants = clone_region('Pants', R_PANTS, M['Pants'], 0.012, smooth=4, solid=0.006)
shoes = clone_region('Shoes', R_SHOE, M['Shoe'], lambda v: 0.019 if v.co.z > 0.03 else 0.013, smooth=12, solid=0.004)
glove = clone_region('Glove', R_GLOVE, M['Glove'], 0.0035, smooth=0)
hair = clone_region('Hair', R_HAIR, M['Hair'], 0.006, smooth=1)

# 바지 위 벨트, 신발 밑창
def band(ob, test, m):
    me = ob.data; me.materials.append(m); idx = len(me.materials) - 1
    for p in me.polygons:
        c = sum((me.vertices[i].co for i in p.vertices), Vector()) / len(p.vertices)
        if test(c): p.material_index = idx
pz = max(v.co.z for v in pants.data.vertices)
band(pants, lambda c: c.z > pz - 0.035, M['Belt'])
band(shoes, lambda c: c.z < 0.022, M['Sole'])

# ── 5. 몸에서 옷 아래로 가려지는 면 지우기 (가장자리 한 줄은 남김)
covered = R_SHIRT | R_PANTS | R_SHOE | R_GLOVE
bm = bmesh.new(); bm.from_mesh(h.data); bm.faces.ensure_lookup_table()
edge_verts = {v.index for f in bm.faces if f.index in covered for v in f.verts if any(lf.index not in covered for lf in v.link_faces)}
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index in covered and not any(v.index in edge_verts for v in f.verts)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bm.to_mesh(h.data); bm.free()

# 몸 재질: 피부·입술·손톱·눈
me = h.data; me.materials.clear()
for k in ('Skin', 'Lips', 'Nails', 'EyeWhite', 'Iris', 'Brow'): me.materials.append(M[k])
mi = {k: i for i, k in enumerate(('Skin', 'Lips', 'Nails', 'EyeWhite', 'Iris', 'Brow'))}
vgi = {g.name: g.index for g in h.vertex_groups}
def grp(vi, name):
    g = vgi.get(name);
    if g is None: return False
    for e in me.vertices[vi].groups:
        if e.group == g and e.weight > .3: return True
    return False
eye_c = {}
for side in ('l', 'r'):
    vs = [v for v in me.vertices if grp(v.index, f'helper-{side}-eye')]
    if vs: eye_c[side] = (sum((v.co for v in vs), Vector()) / len(vs), max((v.co - sum((w.co for w in vs), Vector()) / len(vs)).length for v in vs))
for p in me.polygons:
    vs = list(p.vertices)
    if all(grp(i, 'lips') for i in vs): p.material_index = mi['Lips']
    elif all(grp(i, 'fingernails') or grp(i, 'toenails') for i in vs): p.material_index = mi['Nails']
    elif any(all(grp(i, f'helper-{s}-eye') for i in vs) for s in ('l', 'r')):
        s = 'l' if all(grp(i, 'helper-l-eye') for i in vs) else 'r'
        c, r = eye_c[s]
        pc = sum((me.vertices[i].co for i in vs), Vector()) / len(vs)
        p.material_index = mi['Iris'] if (pc - c).y < -r * 0.72 else mi['EyeWhite']
    else: p.material_index = mi['Skin']
# 눈썹: 눈 바로 위 피부 띠
if False:
    for p in me.polygons:
        if p.material_index != mi['Skin']: continue
        pc = p.center
        for s, (c, r) in eye_c.items():
            dx, dz = abs(pc.x - c.x), pc.z - c.z
            if dx < r * 1.55 and r * 1.25 < dz < r * 1.9 + 0.12 * dx and pc.y < c.y + 0.004:
                p.material_index = mi['Brow']
for p in me.polygons: p.use_smooth = True

# ── 6. 모자 (두피 위쪽을 떠서 크라운 + 앞챙)
def make_cap():
    hv = [v.co for v in me.vertices if any(e.group == vgi['head'] and e.weight > .5 for e in v.groups)]
    ez = eye_c['l'][0].z if eye_c else bpos('head').z + 0.06
    top = max(v.z for v in hv)
    upper = [v for v in hv if v.z > ez + 0.02]
    cx = sum(v.x for v in upper) / len(upper); cy = (max(v.y for v in upper) + min(v.y for v in upper)) / 2
    rx = max(abs(v.x - cx) for v in upper) + 0.012; ry = (max(v.y for v in upper) - min(v.y for v in upper)) / 2 + 0.014
    base_z = ez + 0.04; hz = top - base_z + 0.014
    bm = bmesh.new(); dl = bm.verts.layers.deform.verify()
    N, Rr = 40, 10; grid = []
    for j in range(Rr + 1):
        t = j / Rr; el = t * math.pi / 2; row = []
        for i in range(N):
            a = i / N * math.tau; sx, sy = math.cos(a), math.sin(a)
            back = max(0.0, sy)
            z0 = base_z - 0.045 * back ** 1.5
            rr = math.cos(el)
            row.append(bm.verts.new((cx + sx * rx * rr, cy + sy * ry * rr, z0 + (top + 0.014 - z0) * math.sin(el))))
        grid.append(row)
    for j in range(Rr):
        for i in range(N):
            bm.faces.new((grid[j][i], grid[j][(i + 1) % N], grid[j + 1][(i + 1) % N], grid[j + 1][i]))
    tipv = bm.verts.new((cx, cy, top + 0.014))
    for i in range(N): bm.faces.new((grid[Rr][i], grid[Rr][(i + 1) % N], tipv))
    # 앞챙: 앞쪽 절반 테두리에서 밖으로
    brim = []
    for i in range(N):
        a = i / N * math.tau; sx, sy = math.cos(a), math.sin(a)
        k = max(0.0, -sy) ** 0.7
        base = grid[0][i].co
        brim.append(bm.verts.new((base.x + sx * 0.035 * k, base.y + sy * 0.085 * k, base.z - 0.014 * k)))
    for i in range(N):
        a = i / N * math.tau
        if math.sin(a) < -0.05 or math.sin((i + 1) / N * math.tau) < -0.05:
            bm.faces.new((grid[0][(i + 1) % N], grid[0][i], brim[i], brim[(i + 1) % N]))
    bmesh.ops.delete(bm, geom=[v for v in brim if not v.link_faces], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    btn = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.009)
    for v in btn['verts']: v.co += Vector((cx, cy, top + 0.016))
    me2 = bpy.data.meshes.new('Cap'); bm.to_mesh(me2); bm.free()
    cap = bpy.data.objects.new('Cap', me2); bpy.context.collection.objects.link(cap)
    me2.materials.append(M['Cap'])
    g = cap.vertex_groups.new(name='head'); g.add(list(range(len(me2.vertices))), 1.0, 'REPLACE')
    m = cap.modifiers.new('solid', 'SOLIDIFY'); m.thickness = 0.005; m.offset = 1
    with ctx(cap): bpy.ops.object.modifier_apply(modifier='solid')
    for p in me2.polygons: p.use_smooth = True
    return cap
cap = make_cap()

# ── 7. 정리: 비변형 그룹 제거, 감량, 내보내기
objs = [h, shirt, pants, shoes, glove, hair, cap]
for ob in objs:
    for g in ob.vertex_groups[:]:
        if g.name not in bones: ob.vertex_groups.remove(g)
    if ob.name in ('Body', 'Shirt', 'Pants', 'Shoes', 'Glove'):
        d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = {'Shoes': .25, 'Glove': .5}.get(ob.name, .55)
        ob.modifiers.move(len(ob.modifiers) - 1, 0)
        with ctx(ob): bpy.ops.object.modifier_apply(modifier='dec')
    if not any(m.type == 'ARMATURE' for m in ob.modifiers):
        a = ob.modifiers.new('arm', 'ARMATURE'); a.object = rig
    ob.parent = rig
print('verts', {o.name: len(o.data.vertices) for o in objs})

bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/golfer.blend')
for o in bpy.context.scene.objects: o.select_set(o in objs or o == rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=f'{OUT}/golfer.glb', export_format='GLB', use_selection=True,
                          export_skins=True, export_animations=False, export_morph=False,
                          export_apply=True, export_yup=True, export_texcoords=False)
print('EXPORTED')
