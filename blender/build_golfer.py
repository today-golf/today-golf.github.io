# 오늘도 골프 — 골퍼 캐릭터 생성 (Blender 5.3 + MPFB2, CC0 MakeHuman 베이스)
# 실행: python3 build_golfer.py  → golfer.glb, golfer.blend, 미리보기 PNG
import sys, math, bpy, bmesh, addon_utils, importlib
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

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
    ('Cap', '#2f8a4a', .7), ('Brow', '#2a1f18', .9),
    ('Lace', '#c9cdd2', .8), ('ShoeTrim', '#2b3448', .6), ('Button', '#e6e6e2', .35), ('Buckle', '#c9ccd0', .3)]}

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
    if d in TORSO: return z > waist_z - 0.035
    if d == 'pelvis': return z > waist_z - 0.035
    if d in ('upperarm_l', 'upperarm_r'): return sleeve_ok(v.co, d[-1])
    if d == 'neck_01': return z < neck_z + 0.03
    return False
def is_pants(v, dl):
    d = dominant(v, dl); z = v.co.z
    return (d in LEGS or d in ('spine_01', 'spine_02')) and ankle_z + 0.005 < z < waist_z + 0.045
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

# ── 주름: 천이 접히는 방향으로 늘인 잡음만큼 표면을 밀고 당긴다
def fold(p, sx, sy, sz, seed=0.0):
    q = Vector((p.x * sx + seed, p.y * sy, p.z * sz))
    w = noise.noise(q * 0.45 + Vector((3.1, 7.7, seed)))
    n = noise.noise(q + Vector((w, -w, w)) * 1.4)
    return (1 - abs(n) * 2.0) - 0.45          # 날이 선 접힘
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
def refine(bm, amp):                            # 촘촘하게 나눈 뒤 주름 넣기
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True, smooth=0.6)
    bm.normal_update()
    mv = {v: v.normal * amp(v.co) for v in bm.verts}
    for v, d in mv.items(): v.co += d

chest_z = bpos('spine_03').z
def shirt_off(v):
    z = v.co.z
    return 0.004 + 0.012 * sstep(waist_z - 0.01, waist_z + 0.07, z) + 0.008 * sstep(waist_z + 0.02, waist_z + 0.07, z) * (1 - sstep(waist_z + 0.1, chest_z + 0.05, z))
def shirt_amp(p):
    low = 1 - sstep(waist_z + 0.03, chest_z, p.z)
    arm = sstep(0.13, 0.2, abs(p.x))
    tuck = sstep(waist_z - 0.02, waist_z + 0.03, p.z)
    return tuck * (fold(p, 15, 15, 7, 1.0) * (0.0025 + 0.006 * low) + fold(p, 22, 12, 12, 5.0) * (0.0015 + 0.003 * arm))
shirt = clone_region('Shirt', R_SHIRT, M['Shirt'], shirt_off, smooth=8, solid=0.004, post=lambda bm: refine(bm, shirt_amp))

# 바지: 다리 굴곡을 펴고 무릎 아래로 통을 넓힌 면바지
hem_z = ankle_z + 0.005
knee_z = bpos('calf_l').z
def leg_axis(side, z):
    a, b = bpos('calf_' + side), bpos('foot_' + side); t = (a.z - z) / (a.z - b.z)
    return a.lerp(b, max(0.0, min(1.1, t)))
def pants_post(bm):
    crotch = bpos('thigh_l').z - 0.09
    for v in bm.verts:
        z = v.co.z
        if z > crotch: continue
        s = 'l' if v.co.x > 0 else 'r'
        if z > knee_z:
            a, b = bpos('thigh_' + s), bpos('calf_' + s); c = a.lerp(b, (a.z - z) / (a.z - b.z))
        else: c = leg_axis(s, z)
        d = Vector((v.co.x - c.x, v.co.y - c.y, 0)); r = d.length
        if r < 1e-4: continue
        want = 0.078 - 0.010 * sstep(knee_z, hem_z, z) if z < knee_z else 0.078 + 0.022 * (z - knee_z) / max(.01, crotch - knee_z)
        k = sstep(crotch, crotch - 0.12, z) * 0.8
        nr = r + max(0.0, want - r) * k
        v.co.x, v.co.y = c.x + d.x / r * nr, c.y + d.y / r * nr
    def amp(p):
        hem = 1 - sstep(hem_z + 0.01, hem_z + 0.13, p.z)
        kn = max(0.0, 1 - abs(p.z - knee_z) / 0.13)
        hip = max(0.0, 1 - abs(p.z - crotch) / 0.1)
        top = 1 - sstep(waist_z - 0.06, waist_z, p.z)
        return top * (fold(p, 9, 9, 26, 2.0) * (0.0012 + 0.006 * hem + 0.0045 * kn + 0.004 * hip) + fold(p, 14, 14, 5, 8.0) * 0.0022)
    refine(bm, amp)
pants = clone_region('Pants', R_PANTS, M['Pants'], lambda v: 0.012 - 0.004 * sstep(waist_z - 0.03, waist_z + 0.02, v.co.z), smooth=12, solid=0.004, post=pants_post)
glove = clone_region('Glove', R_GLOVE, M['Glove'], 0.0035, smooth=0)
hair = clone_region('Hair', R_HAIR, M['Hair'], 0.006, smooth=1)

# ── 4-1. 새로 만드는 부품 도우미
def new_part(name, build, mats, probe=None):
    """build(bm, W) 가 도형을 만든다. W[정점] = {뼈: 가중치}"""
    bm = bmesh.new(); W = {}; build(bm, W)
    bm.verts.index_update(); ws = {v.index: w for v, w in W.items()}
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.faces.ensure_lookup_table()
    if probe:                                    # 열린 도형은 안팎이 뒤집힐 수 있어 바깥 방향을 확인
        p, d = probe; hit = BVHTree.FromBMesh(bm).ray_cast(p, d)
        if hit[0] and hit[1].dot(d) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    me_ = bpy.data.meshes.new(name); bm.to_mesh(me_); bm.free()
    ob = bpy.data.objects.new(name, me_); bpy.context.collection.objects.link(ob)
    for m in mats: me_.materials.append(m)
    for i, w in ws.items():
        for b, x in w.items():
            (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([i], x, 'REPLACE')
    for p in me_.polygons: p.use_smooth = True
    return ob
def join(dst, src):
    with ctx(dst, [dst, src]): bpy.ops.object.join()
def grid(bm, rows, close=True, mat_=0):
    n = len(rows[0]); fs = []
    for j in range(len(rows) - 1):
        for i in range(n if close else n - 1):
            f = bm.faces.new((rows[j][i], rows[j][(i + 1) % n], rows[j + 1][(i + 1) % n], rows[j + 1][i]))
            f.material_index = mat_(j, i) if callable(mat_) else mat_; fs.append(f)
    return fs
def tree_of(ob): return BVHTree.FromPolygons([v.co.copy() for v in ob.data.vertices], [tuple(p.vertices) for p in ob.data.polygons])
def near_weights(ob):
    kd = KDTree(len(ob.data.vertices))
    for v in ob.data.vertices: kd.insert(v.co, v.index)
    kd.balance(); names = {g.index: g.name for g in ob.vertex_groups}
    return lambda co: {names[e.group]: e.weight for e in ob.data.vertices[kd.find(co)[1]].groups if names[e.group] in bones and e.weight > 0.01}

# 골프화: 밑창에서 발목까지 고리를 쌓아 올린다. 위로 갈수록 앞부분이 발등 쪽으로 물러난다
def shoe(side):
    vs = [v.co for v in h.data.vertices if any(g.group in (vg['foot_' + side], vg['ball_' + side]) and g.weight > .4 for g in v.groups) and v.co.z < ankle_z]
    ys = sorted(vs, key=lambda v: v.y); n_ = max(6, len(ys) // 10); ax = sum(ys[:n_], Vector()) / n_ - sum(ys[-n_:], Vector()) / n_; ax.z = 0; ax.normalize(); lat = Vector((-ax.y, ax.x, 0))
    o = bpos('foot_' + side); o = Vector((o.x, o.y, 0))
    t0 = min((v - o).dot(ax) for v in vs) - 0.012; t1 = max((v - o).dot(ax) for v in vs) + 0.016; L = t1 - t0
    mid = [((v - o).dot(ax) - t0, (v - o).dot(lat)) for v in vs]
    fr = [s for t, s in mid if t > L * .6]; c1 = (max(fr) + min(fr)) / 2
    hl = [s for t, s in mid if t < L * .3]; c0 = (max(hl) + min(hl)) / 2
    fz = min(v.z for v in vs) - 0.004; top = ankle_z + 0.028 - fz
    def width(u): return 0.036 + 0.014 * sstep(.3, .68, u) - 0.004 * sstep(.75, 1, u)
    prof = [(0.020, 0.020, 1.0, 1.0), (0.034, 0.034, 1.0, 1.02), (0.047, 0.05, .985, 1.0), (0.058, 0.064, .94, .95), (0.067, 0.075, .86, .88), (0.077, 0.083, .75, .82), (0.09, 0.09, .64, .80), (0.103, 0.097, .55, .82), (top, top - 0.012, .485, .86)]
    N = 40
    def ring(bm, zf, zb, f, w, grow=0.0):
        r = []
        for i in range(N):
            a = i / N * math.tau; u = f * (.5 - .5 * math.cos(a)); s = math.copysign(abs(math.sin(a)) ** .72, math.sin(a)) * (width(u) * w + grow)
            g = grow * -math.cos(a); k = u / f
            p = o + ax * (t0 + u * L + g) + lat * (c0 + (c1 - c0) * sstep(0, .7, u) + s)
            r.append(bm.verts.new((p.x, p.y, fz + zb + (zf - zb) * k)))
        return r
    def build(bm, W):
        rows = []
        P = []
        for a, b in zip(prof, prof[1:]):
            for k in range(2): P.append([x + (y - x) * k / 2 for x, y in zip(a, b)])
        P.append(list(prof[-1]))
        for zf, zb, f, w in P: rows.append(ring(bm, zf, zb, f, w))
        rows.append(ring(bm, prof[-1][0] - .004, prof[-1][1] - .004, .455, .72)); rows.append(ring(bm, prof[-1][0] - .035, prof[-1][1] - .035, .44, .68))
        fr = N // 2
        def m(j, i):
            d = abs(i + .5 - fr)
            if 7 <= j <= 15 and d < 4: return 2 if j % 2 else 0      # 끈
            if j >= 11 and min(i + .5, N - i - .5) < 4: return 3      # 뒤꿈치 덧댐
            return 3 if j >= 16 else 0
        grid(bm, rows, True, m)
        so = [ring(bm, z, z, 1.0, 1.0, g) for z, g in [(0.024, 0.001), (0.022, 0.0045), (0.006, 0.0045), (0.0, 0.001)]]
        # 앞코를 살짝 들고 가운데 바닥 막기
        grid(bm, so, True, 1); f = bm.faces.new(so[-1]); f.material_index = 1
        for v in bm.verts:
            u = ((v.co - o).dot(ax) - t0) / L
            v.co.z += 0.010 * sstep(.78, 1.0, u)
            b = sstep(.6, .78, u); W[v] = {'foot_' + side: 1 - b, 'ball_' + side: b}
    return new_part('Shoe_' + side, build, [M['Shoe'], M['Sole'], M['Lace'], M['ShoeTrim']], (o + ax * (t0 + L * .8) + Vector((0, 0, 1)), Vector((0, 0, -1))))
shoes = shoe('l'); join(shoes, shoe('r')); shoes.name = 'Shoes'

# 벨트: 허리 둘레를 재서 띠로 두른다
pz = max(v.co.z for v in pants.data.vertices) - 0.024
def belt_build(bm, W):
    T = [tree_of(pants), tree_of(shirt)]; near = near_weights(pants); N = 56
    ring_ = [v.co for v in pants.data.vertices if abs(v.co.z - pz) < 0.02]
    c = Vector((0, (max(v.y for v in ring_) + min(v.y for v in ring_)) / 2, pz)); R = []
    for i in range(N):
        a = i / N * math.tau; d = Vector((math.cos(a), math.sin(a), 0)); best = 0.09
        for t in T:
            for dz in (-.016, 0, .016):
                hit = t.ray_cast(c + d * 0.5 + Vector((0, 0, dz)), -d)
                if hit[0]: best = max(best, 0.5 - hit[3])
        R.append(best)
    for _ in range(6): R = [max(R[i], (R[i - 1] + R[i] + R[(i + 1) % N]) / 3) for i in range(N)]
    rows = []
    for dz, g in [(-.0185, -.004), (-.0185, .003), (-.016, .0045), (.016, .0045), (.0185, .003), (.0185, -.004)]:
        row = []
        for i in range(N):
            a = i / N * math.tau; v = bm.verts.new((c.x + math.cos(a) * (R[i] + g), c.y + math.sin(a) * (R[i] + g), pz + dz)); W[v] = near(v.co); row.append(v)
        rows.append(row)
    grid(bm, rows)
    fy = c.y - R[N * 3 // 4] - 0.006                # 버클
    w0 = W[rows[2][N * 3 // 4]]
    for x0, x1, z0, z1 in [(-.024, .024, .013, .02), (-.024, .024, -.02, -.013), (-.024, -.017, -.013, .013), (.017, .024, -.013, .013), (-.002, .017, -.002, .002)]:
        r = bmesh.ops.create_cube(bm, size=1)
        for v in r['verts']:
            v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), fy + v.co.y * .006, pz + (z0 + z1) / 2 + v.co.z * (z1 - z0))); W[v] = w0
            for f in v.link_faces: f.material_index = 1
belt = new_part('Belt', belt_build, [M['Belt'], M['Buckle']])

# 폴로 칼라 + 단추 앞단
def collar_build(bm, W):
    body = tree_of(h); near = near_weights(shirt); N = 48
    b0, b1 = bpos('neck_01'), bpos('head'); z0 = neck_z + 0.012
    def cen(z): t = (z - b0.z) / (b1.z - b0.z); return Vector((0, b0.y + (b1.y - b0.y) * t, z))
    R = []
    for i in range(N):
        a = i / N * math.tau; d = Vector((math.cos(a), math.sin(a), 0)); hit = body.ray_cast(cen(z0), d); R.append(min(.085, hit[3] if hit[0] else .06))
    for _ in range(10): R = [(R[i - 1] + R[i] * 2 + R[(i + 1) % N]) / 4 for i in range(N)]
    rows = []
    for j, (dz, g) in enumerate([(-.03, .006), (-.004, .006), (.022, .007), (.027, .010), (.022, .014), (.002, .019), (-.016, .029)]):
        row = []
        for i in range(N + 1):
            # 앞(-y)에 틈을 두고 양쪽 깃이 벌어진다
            k = i / N; gap = .10 + (.16 if j < 4 else .13 + .05 * (j - 4)); a = -math.pi / 2 + gap + k * (math.tau - 2 * gap)
            fr = max(0.0, -math.sin(a)) ** 2; q = (a % math.tau) / math.tau * N; r = R[int(q) % N] * (1 - q % 1) + R[(int(q) + 1) % N] * (q % 1)
            z = z0 + dz - .024 * fr - (.016 * fr if j >= 5 else 0); c = cen(z0 + dz)
            v = bm.verts.new((c.x + math.cos(a) * (r + g), c.y + math.sin(a) * (r + g) - .006 * fr, z + .012 * max(0.0, math.sin(a)))); W[v] = {'spine_03': .75, 'neck_01': .25}; row.append(v)
        rows.append(row)
    grid(bm, rows, False)
    st = tree_of(shirt); rows = []
    for j in range(13):                              # 앞단
        z = neck_z - .035 - j * .0125; row = []
        for x, g in [(-.016, -.001), (-.0145, .0022), (0, .0026), (.0145, .0022), (.016, -.001)]:
            hit = st.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
            if not hit[0]: break
            v = bm.verts.new((x, hit[0].y - g, z)); W[v] = near(v.co); row.append(v)
        if len(row) == 5: rows.append(row)
    if len(rows) > 1: grid(bm, rows, False)
    for j in (1, 5, 9):
        if j >= len(rows): continue
        c = rows[j][2].co.copy(); r = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=.0052)
        for v in r['verts']:
            v.co = c + Vector((v.co.x, v.co.y * .35 - .001, v.co.z)); W[v] = W[rows[j][2]]
            for f in v.link_faces: f.material_index = 1
collar = new_part('Collar', collar_build, [M['Shirt'], M['Button']])
m_ = collar.modifiers.new('solid', 'SOLIDIFY'); m_.thickness = .0022; m_.offset = 0
with ctx(collar): bpy.ops.object.modifier_apply(modifier='solid')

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

# ── 6-1. 정점 색: 옷 틈·모자챙 아래 그늘 + 얼굴 혈색·눈썹. 게임에서 재질 색에 곱해진다
def bake_colors(objs):
    vs, fs = [], []
    for ob in objs:
        n = len(vs); vs += [v.co.copy() for v in ob.data.vertices]; fs += [tuple(i + n for i in p.vertices) for p in ob.data.polygons]
    T = BVHTree.FromPolygons(vs, fs); G = math.pi * (3 - math.sqrt(5)); D = []
    for i in range(28):
        z = 1 - (i + .5) / 28; r = math.sqrt(1 - z * z); D.append(Vector((math.cos(i * G) * r, math.sin(i * G) * r, z)))
    for ob in objs:
        me_ = ob.data; at = me_.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); up = Vector((0, 0, 1)); skin = ob is h
        for v in me_.vertices:
            q = up.rotation_difference(v.normal); occ = 0.0
            for d in D:
                hit = T.ray_cast(v.co + v.normal * .003, q @ d, .22)
                if hit[0]: occ += (1 - hit[3] / .22) * d.z
            ao = 1 - .75 * min(1.0, occ / 14.0 * 1.25); c = [ao, ao, ao]
            if skin:
                c = [1 - (1 - ao) * .92, ao, ao]
                for e, r in eye_c.values():
                    dx, dz = abs(v.co.x) - abs(e.x), v.co.z - e.z
                    if v.co.y < e.y + .02:
                        arc = r * 1.35 - .25 * dx - abs(dx) * .12; b = math.exp(-((dz - arc) / .0042) ** 2) * (1 - sstep(.017, .027, abs(dx))) * .72
                        ck = math.exp(-((dx - .012) ** 2 + (dz + .038) ** 2) / .0005) * .10
                        c = [c[0] * (1 - b), c[1] * (1 - b) * (1 - ck), c[2] * (1 - b) * (1 - ck)]
            at.data[v.index].color = (*[max(0.0, x) for x in c], 1)
        me_.color_attributes.active_color = at

# ── 7. 정리: 비변형 그룹 제거, 감량, 내보내기
objs = [h, shirt, pants, shoes, belt, collar, glove, hair, cap]
for ob in objs:
    for g in ob.vertex_groups[:]:
        if g.name not in bones: ob.vertex_groups.remove(g)
    if ob.name in ('Body', 'Shirt', 'Pants', 'Glove'):
        d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = {'Body': .8, 'Glove': .5, 'Shirt': .3, 'Pants': .3}[ob.name]
        ob.modifiers.move(len(ob.modifiers) - 1, 0)
        with ctx(ob): bpy.ops.object.modifier_apply(modifier='dec')
    if not any(m.type == 'ARMATURE' for m in ob.modifiers):
        a = ob.modifiers.new('arm', 'ARMATURE'); a.object = rig
    ob.parent = rig
bake_colors(objs)
print('tris', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
print('verts', {o.name: len(o.data.vertices) for o in objs})

bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/golfer.blend')
for o in bpy.context.scene.objects: o.select_set(o in objs or o == rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=f'{OUT}/golfer.glb', export_format='GLB', use_selection=True,
                          export_skins=True, export_animations=False, export_morph=False,
                          export_apply=True, export_yup=True, export_texcoords=False,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True)
print('EXPORTED')
