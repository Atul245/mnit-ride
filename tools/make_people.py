"""Turns Microsoft Rocketbox avatars and motion clips (MIT licence) into one compact file, public/data/people.json,
and one texture sheet per person. Needs: bpy, numpy, pillow. Usage: python make_people.py <folder with src/ tex/ anim/>
App space: x right, y up, z back; people face -z. Blender space here: x left, z up, facing -y."""
import bpy, sys, os, json, base64, numpy as np
from mathutils import Matrix
from PIL import Image, ImageFilter
IN = sys.argv[1]; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], float)  # blender -> app
P = 'Bip01 '
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger1', 'Finger11', 'Finger0', 'Thigh', 'Calf', 'Foot', 'Toe0')]
PAR = {'Pelvis': None, 'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in 'LR':
    PAR.update({f'{s} Clavicle': 'Neck', f'{s} UpperArm': f'{s} Clavicle', f'{s} Forearm': f'{s} UpperArm', f'{s} Hand': f'{s} Forearm', f'{s} Finger1': f'{s} Hand', f'{s} Finger11': f'{s} Finger1', f'{s} Finger0': f'{s} Hand', f'{s} Thigh': 'Spine', f'{s} Calf': f'{s} Thigh', f'{s} Foot': f'{s} Calf', f'{s} Toe0': f'{s} Foot'})
IDX = {b: i for i, b in enumerate(BONES)}
def reduced(n):  # original bone name -> kept bone
    n = n.replace(P, '')
    if n in IDX: return IDX[n]
    if n[:1] in 'LR' and 'Finger' in n:
        s, f = n[0], n.split('Finger')[1]
        if f[0] == '0': return IDX[f'{s} Finger0']
        return IDX[f'{s} Finger1'] if len(f) == 1 else IDX[f'{s} Finger11']
    return IDX['Head']  # jaw, eyes, lips
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    (bpy.ops.wm.fbx_import if 'fbx_import' in dir(bpy.ops.wm) else bpy.ops.import_scene.fbx)(filepath=f)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
def quat(M):  # rotation matrices (n,3,3) -> xyzw
    out = np.zeros((len(M), 4))
    for i, m in enumerate(M):
        q = Matrix(m.tolist()).to_quaternion(); out[i] = [q.x, q.y, q.z, q.w]
    return out
def ortho(m): u, _, v = np.linalg.svd(m); return u @ v
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

PEOPLE = [  # id, file, texture prefix, near triangles, far triangles
    ('rider', 'Male_Adult_17', 'm022', 7084, 0), ('guard', 'Police_Male_01', 'm220', 6400, 1000),
    ('m1', 'Male_Adult_09', 'm017', 5200, 900), ('m2', 'Male_Adult_08', 'm014', 5200, 900), ('m3', 'Male_Adult_13', 'm010', 5200, 900), ('m4', 'Male_Adult_10', 'm024', 5200, 900),
    ('f1', 'Female_Adult_03', 'f003', 5600, 950), ('f2', 'Female_Adult_08', 'f008', 5600, 950), ('f3', 'Female_Adult_05', 'f005', 5600, 950)]
SKIN = {'m022': (.93, .88, .84), 'm220': (.95, .92, .9), 'm017': (.70, .60, .50), 'm014': (.68, .58, .50), 'm010': (.72, .62, .54), 'm024': (.76, .68, .60), 'f003': (.80, .72, .64), 'f008': (.76, .67, .58), 'f005': (.72, .63, .55)}

def sheet(px, pid):  # body | head | hair strips, side by side; alpha: 255 tintable cloth, 214 fixed colour, 184 skin, <128 cut out
    S = 2048 if pid == 'rider' else 1024
    cells = []
    for part in ('body', 'head'):
        a = np.asarray(Image.open(f'{IN}/tex/{px}_{part}_color.tga').convert('RGB').resize((S, S), Image.LANCZOS)).astype(float) / 255
        r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx, mn = a.max(-1), a.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-3)
        skin = (r > g) & (g > b) & (sat > .16) & (sat < .78) & (mx > .34) & ((r - g) < .32) & ((g - b) > .02)
        if part == 'body':  # skin only shows on hands and forearms; keep brown shoes and belts out of it
            skin &= (sat > .2) & (mx > .5)
        m = np.asarray(Image.fromarray((skin * 255).astype('uint8')).filter(ImageFilter.MedianFilter(9 if S < 2000 else 15)).filter(ImageFilter.GaussianBlur(S / 340))).astype(float)[..., None] / 255
        a = a * (1 - m) + np.clip(a * np.array(SKIN[px]), 0, 1) * m
        if part == 'head' and pid not in ('guard', 'rider'): h = ((a @ np.array([.3, .59, .11]) < .42)[..., None] * (1 - m)); a = a * (1 - h * .5)   # darker hair
        al = np.full((S, S), 214.)
        if part == 'body' and pid not in ('rider', 'guard'):
            yy, xx = np.mgrid[0:S, 0:S] / S; lum = a @ np.array([.3, .59, .11])
            torso = (xx > .27) & (xx < .73) if pid[0] == 'm' else (xx > .22) & (xx < .78) & (yy < .84)
            sleeves = (yy > .40) & (yy < .80) if pid[0] == 'm' else (yy > .26) & (yy < .54)
            cloth = (torso | sleeves) & (m[..., 0] < .3)
            if pid == 'm4': cloth &= (sat > .35) & (r > g * 1.3)     # red jacket, keep the white stripes
            if pid == 'f1': cloth &= (b > g * 1.12) & (r > g * 1.1)
            if pid in ('m1', 'f1', 'm4'): cloth &= lum > .015
            if pid == 'f3': cloth[:] = False
            if pid == 'm3': cloth &= (xx < .3) | (xx > .7) | (yy < .45)
            k = np.asarray(Image.fromarray((cloth * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
            mean = lum[cloth].mean() if cloth.any() else .5; ln = np.clip(.72 * (lum / mean) ** .75, 0, 1)[..., None]
            a = a * (1 - k[..., None]) + ln * k[..., None]; al = np.where(k > .5, 255., 214.)
        if pid == 'guard':  # generic guard uniform: sky-blue shirt, navy trousers and cap, no real badges
            blue = (b > r * 1.12) & (b > .16); yy, xx = np.mgrid[0:S, 0:S] / S; lum = a @ np.array([.3, .59, .11])
            legs = (part == 'body') & (yy < .43) & ((xx < .31) | (xx > .69))
            if part == 'body':
                for x0, x1, y0, y1 in ((.10, .19, .49, .555), (.81, .89, .49, .565), (.38, .47, .355, .40), (.54, .63, .355, .40)):
                    i0, i1, j0, j1 = int(y0 * S), int(y1 * S), int(x0 * S), int(x1 * S); a[i0:i1, j0:j1] = np.median(a[max(0, i0 - 8):i0, j0:j1], axis=0)[None]
                lum = a @ np.array([.3, .59, .11]); blue = (a[..., 2] > a[..., 0] * 1.12) & (a[..., 2] > .16)
            navy = blue & (legs | (part == 'head')); shirt = blue & ~navy
            a[navy] = (lum[navy] / .42)[:, None] * np.array([.085, .11, .19]); a[shirt] = np.clip((lum[shirt] / .42)[:, None] * np.array([.50, .66, .82]), 0, 1)
            al[:] = 214
        al = np.where((m[..., 0] > .5) & (al < 250), 184., al)
        cells.append(np.dstack([a * 255, al]))
    extra = f'{IN}/tex/{px}_opacity_color.tga'; eq = f'{IN}/tex/{px}_equipment_color.tga'
    if os.path.exists(extra):
        a = np.asarray(Image.open(extra).convert('RGBA').resize((S, S), Image.LANCZOS)).astype(float); a[..., 3] = np.clip(a[..., 3] * 1.5, 0, 214); a[..., :3] *= .8; cells.append(a)
    elif os.path.exists(eq):
        a = np.asarray(Image.open(eq).convert('RGB').resize((S, S), Image.LANCZOS)).astype(float); cells.append(np.dstack([a, np.full((S, S), 214.)]))
    im = Image.fromarray(np.clip(np.hstack(cells), 0, 255).astype('uint8'), 'RGBA'); im.save(f'{R}/public/tex/p_{pid}.webp', quality=84, method=6, exact=True)
    im.resize((im.width * 512 // S, 512), Image.LANCZOS).save(f'{R}/public/tex/p_{pid}_s.webp', quality=84, method=6, exact=True)   # half size for phones
    o = Image.new('RGB', (S * len(cells), S), (128, 128, 255))                                 # folds and seams; heads without a map stay flat
    for i, q in enumerate(('body', 'head')):
        f = f'{IN}/tex/{px}_{q}_normal.tga'
        if os.path.exists(f): o.paste(Image.open(f).convert('RGB').resize((S, S), Image.LANCZOS), (S * i, 0))
    o.save(f'{R}/public/tex/p_{pid}_n.webp', quality=82, method=6)
    return len(cells)

def mesh_arrays(ob, target, cells, px):
    me0 = ob.data
    ob2 = ob.copy(); ob2.data = me0.copy(); bpy.context.collection.objects.link(ob2)
    ob2.modifiers.clear(); bpy.context.view_layer.objects.active = ob2
    mats = [m.name for m in ob2.data.materials]
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob2.data)
    drop = [i for i, n in enumerate(mats) if 'pistol' in n]
    if drop: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in drop], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(ob2.data); bm.free()
    n = len(ob2.data.polygons)
    if target < n * .97:
        m = ob2.modifiers.new('d', 'DECIMATE'); m.ratio = target / n; m.use_collapse_triangulate = True
        ob2.select_set(True); bpy.ops.object.modifier_apply(modifier='d')
    me = ob2.data; W = np.array(ob.matrix_world); uvl = me.uv_layers.active.data; gn = [reduced(g.name) for g in ob2.vertex_groups]
    nm3 = np.linalg.inv(W[:3, :3]).T; cn = me.corner_normals
    V = {}; out = []; idx = []
    for poly in me.polygons:
        nme = mats[poly.material_index]; cell = 0 if nme.endswith('body') else 1 if nme.endswith('head') else 2
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; uv = uvl[li].uv; nn = cn[li].vector
            u = ((uv[0] % 1.0 if not 0 <= uv[0] <= 1 else uv[0]) + cell) / cells; v = uv[1] % 1.0 if not 0 <= uv[1] <= 1 else uv[1]
            key = (vi, round(u * 4096), round(v * 4096), round(nn[0], 1), round(nn[1], 1), round(nn[2], 1))
            if key not in V:
                p = C @ (W @ np.array([*me.vertices[vi].co, 1]))[:3]; q = C @ (nm3 @ np.array(nn)); q /= np.linalg.norm(q) or 1
                w = {}
                for g in me.vertices[vi].groups: w[gn[g.group]] = w.get(gn[g.group], 0) + g.weight
                w = sorted(w.items(), key=lambda t: -t[1])[:4] or [(0, 1)]; t = sum(x for _, x in w); w += [(0, 0)] * (4 - len(w))
                V[key] = len(out); out.append((p, q, (u, v), [a for a, _ in w], [x / t for _, x in w]))
            idx.append(V[key])
    P_ = np.array([o[0] for o in out]); N_ = np.array([o[1] for o in out]); U_ = np.array([o[2] for o in out]); J = np.array([o[3] for o in out], 'uint8'); Wt = np.array([o[4] for o in out])
    q = np.floor(Wt * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    bpy.data.objects.remove(ob2)
    return dict(n=len(out), t=len(idx) // 3, p=b64(np.round(P_ * 10000).astype('<i2')), nr=b64(np.round(N_ * 127).astype('i1')), uv=b64(np.round(np.clip(U_, 0, 1) * 65535).astype('<u2')), j=b64(J), w=b64(q.astype('uint8')), i=b64(np.array(idx, '<u2')))

OUT = dict(bones=BONES, parent=[-1 if PAR[b] is None else IDX[PAR[b]] for b in BONES], people={}, clips={}, credit='Microsoft Rocketbox Avatar Library, MIT Licence, (c) Microsoft Corporation')
for pid, f, px, near, far in PEOPLE:
    arm = load(f'{IN}/src/{f}.fbx'); ob = next(o for o in bpy.data.objects if o.type == 'MESH'); W = np.array(arm.matrix_world); cells = sheet(px, pid)
    rp, rm = [], []
    for b in BONES:
        m = W @ np.array(arm.data.bones[P + b].matrix_local); rp.append(C @ m[:3, 3]); rm.append(C @ ortho(m[:3, :3]))
    L = [mesh_arrays(ob, near, cells, px)] + ([mesh_arrays(ob, far, cells, px)] if far else [])
    OUT['people'][pid] = dict(cells=cells, pos=np.round(np.array(rp), 4).tolist(), quat=np.round(quat(rm), 5).tolist(), lod=L)
    print(pid, [(l['n'], l['t']) for l in L], 'height', round(max(p[1] for p in rp), 2))

CLIPS = {'walk': ('m_walk_neutral_01', 1), 'walkf': ('f_walk_neutral_01', 1), 'run': ('m_run_neutral_01', 1), 'stroll': ('m_walk_stroll_01', 1), 'idle': ('m_idle_breathe_01', 3), 'look': ('m_idle_look_around_01', 3), 'wave': ('m_wave_01', 2), 'talk': ('m_gestic_talk_neutral_01', 3), 'talkf': ('f_gestic_talk_neutral_01', 3), 'idlef': ('f_idle_breathe_01', 3), 'phone': ('m_cell_phone_talk_01', 4), 'sit': ('m_sit_chair_breathe_01', 5)}
sc = bpy.context.scene
for name, (f, stepf) in CLIPS.items():
    arm = load(f'{IN}/anim/{f}.fbx'); sc = bpy.context.scene; a = arm.animation_data.action; f0, f1 = map(int, a.frame_range)
    f1 = min(f1, f0 + 30 * 9); Q, H = [], []
    for fr in range(f0, f1 + 1, stepf if name not in ('walk', 'walkf', 'run', 'stroll') else 2):
        sc.frame_set(fr); W = np.array(arm.matrix_world); r = []
        for b in BONES:
            m = W @ np.array(arm.pose.bones[P + b].matrix); r.append(C @ ortho(m[:3, :3]))
            if b == 'Pelvis': H.append(C @ m[:3, 3])
        Q.append(quat(r))
    H = np.array(H); Q = np.array(Q); n = len(H); trend = (H[-1] - H[0]) / max(1, n - 1); travel = float(np.hypot(trend[0], trend[2]) * (n - 1))
    H0 = H - np.outer(np.arange(n), trend * np.array([1, 0, 1])); H0[:, [0, 2]] -= H0[:, [0, 2]].mean(0)
    for i in range(1, n): s = (Q[i] * Q[i - 1]).sum(-1) < 0; Q[i][s] *= -1
    loop = name in ('walk', 'walkf', 'run', 'stroll')
    if loop: Q, H0, n = Q[:-1], H0[:-1], n - 1   # last frame repeats the first
    OUT['clips'][name] = dict(n=n, fps=round(30 / (2 if loop else stepf), 3), travel=round(travel, 3), q=b64(np.round(Q * 32767).astype('<i2')), h=b64(np.round(H0 * 10000).astype('<i2')))
    print(name, 'frames', n, 'range', f0, f1, 'travel', round(travel, 2), 'pelvis y', round(H[:, 1].min(), 3), round(H[:, 1].max(), 3))
json.dump(OUT, open(f'{R}/public/data/people.json', 'w'), separators=(',', ':')); print('KB', os.path.getsize(f'{R}/public/data/people.json') // 1024)
