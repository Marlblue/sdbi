# Sumber gambar public/lebaran/ (ketupat, hilal, bokeh), dimodelkan seluruhnya lewat kode
# supaya bisa dirender ulang tahun depan tanpa berkas .blend.
#
# Perlu Blender 5.x. <objek>: ketupat1, ketupat2, ketupat3, hilal, bokeh, tepi. Yang terpasang
# sekarang dirender selebar 900, 700, 700, 1000, 1920, 1504 dengan 72 sampel, lalu warnanya
# dihangatkan sedikit dan disimpan sebagai WebP (hilal diperkecil ke 828). Sesudahnya: `pnpm images:variants`.
#
#   blender -b --factory-startup -P scripts/lebaran-render.py -- <objek> <keluaran.png> <lebar> <sampel>
import bpy, sys, math, random
from mathutils import Vector, Matrix
apa, keluar, lebar, sampel = sys.argv[sys.argv.index('--')+1:][:4]
lebar, sampel = int(lebar), int(sampel)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
N, T, n = 6, 0.50, 2.5

def mat(nama): 
    m = bpy.data.materials.new(nama); m.use_nodes = True
    return m, m.node_tree, next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')

def janur(terang, gelap, nama):
    m, t, b = mat(nama); N_ = t.nodes.new; L = t.links.new
    uv = N_('ShaderNodeUVMap'); uv.uv_map = 'uv'
    mp = N_('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 34, 1); L(uv.outputs[0], mp.inputs[0])
    ns = N_('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 2.2; ns.inputs['Detail'].default_value = 5; L(mp.outputs[0], ns.inputs['Vector'])
    ramp = N_('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .3; ramp.color_ramp.elements[1].position = .72
    ramp.color_ramp.elements[0].color = (*gelap, 1); ramp.color_ramp.elements[1].color = (*terang, 1); L(ns.outputs[0], ramp.inputs[0])
    at = N_('ShaderNodeAttribute'); at.attribute_name = 'rona'
    hs = N_('ShaderNodeHueSaturation'); L(ramp.outputs[0], hs.inputs['Color']); L(at.outputs['Fac'], hs.inputs['Value'])
    L(hs.outputs[0], b.inputs['Base Color'])
    bp = N_('ShaderNodeBump'); bp.inputs['Strength'].default_value = .28; bp.inputs['Distance'].default_value = .02
    L(ns.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .36
    b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .25
    tr = N_('ShaderNodeBsdfTranslucent'); L(hs.outputs[0], tr.inputs[0])
    mx = N_('ShaderNodeMixShader'); mx.inputs[0].default_value = .22
    out = next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL')
    L(b.outputs[0], mx.inputs[1]); L(tr.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    return m

def emas():
    m, t, b = mat('emas'); b.inputs['Base Color'].default_value = (1.0, .56, .16, 1)
    b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .2; b.inputs['Emission Color'].default_value = (1, .45, .08, 1); b.inputs['Emission Strength'].default_value = .10
    return m

def pita(nama, grid, bahan, rona, tebal=.012):
    """grid[i][j] = titik; i sepanjang janur, j melintang."""
    a, c = len(grid), len(grid[0])
    me = bpy.data.meshes.new(nama)
    me.from_pydata([p for r in grid for p in r], [], [(i*c+j, i*c+j+1, (i+1)*c+j+1, (i+1)*c+j) for i in range(a-1) for j in range(c-1)])
    uv = me.uv_layers.new(name='uv'); seed = random.random()*9
    for l in me.loops:
        i, j = divmod(l.vertex_index, c); uv.data[l.index].uv = (i/12+seed, j/(c-1)+seed)
    at = me.attributes.new('rona', 'FLOAT', 'POINT')
    for v in at.data: v.value = rona
    me.shade_smooth()
    o = bpy.data.objects.new(nama, me); sc.collection.objects.link(o); me.materials.append(bahan)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = tebal; s.offset = 0
    return o

def titik(u, v, depan, off):
    f = lambda q: max(0, 1-abs(q)**n)**(1/n)
    d = T*f(u)*f(v)
    nr = Vector((math.copysign(abs(u)**(n+2), u), -depan*(d/T+.02), math.copysign(abs(v)**(n+2), v))).normalized()
    return Vector((u, -depan*d, v)) + nr*off

def ketupat(benih):
    random.seed(benih); induk = bpy.data.objects.new('ketupat', None); sc.collection.objects.link(induk)
    muda = janur((.93, .84, .26), (.68, .68, .11), 'muda'); tua = janur((.46, .62, .07), (.21, .40, .03), 'tua')
    h, p = .034, 2/N; bagian = []
    for arah in (0, 1):
        for k in range(N):
            pusat = -1+p*(k+.5); g = []; M = 2*N*12
            for i in range(M+1):
                a = -math.pi/2 + 2*math.pi*i/M; s, c = math.sin(a), math.cos(a)
                u = math.copysign(abs(s)**.86, s); depan = 1 if c >= 0 else -1
                gel = math.cos(math.pi*((u+1)/2*N-.5))*(-1)**k*(1 if arah == 0 else -1)
                gel = math.tanh(2*gel)/math.tanh(2); r = []
                for j in range(9):
                    w = -1+2*j/8; v = pusat + w*p/2*.93
                    off = h*gel - .016*w*w - .009*math.exp(-(w/.12)**2)
                    q = titik(u, v, depan, off) if arah == 0 else titik(v, u, depan, off)
                    r.append(q)
                g.append(r)
            bagian.append(pita('anyam', g, muda if arah == 0 else tua, random.uniform(.86, 1.14)))
    # isi gelap, supaya celah anyaman tidak tembus pandang
    isi, _, b = mat('isi'); b.inputs['Base Color'].default_value = (.05, .07, .01, 1); b.inputs['Roughness'].default_value = .9
    for depan in (1, -1):
        g = [[titik(-1+2*i/30, -1+2*j/30, depan, -.045) for j in range(31)] for i in range(31)]
        bagian.append(pita('isi', g, isi, 1, .002))
    for o in bagian: o.matrix_world = Matrix.Rotation(math.radians(45), 4, 'Y')
    # ekor janur
    for k in range(7):
        x, z, y = 0, -1.36, random.uniform(-.05, .05); a = (k-3)*.115+random.uniform(-.04, .04); arah = 1 if k >= 3 else -1
        pj = random.uniform(1.9, 2.75); pl = random.uniform(-.25, .75)*arah; L_ = 90; lw = random.uniform(.10, .15); tw = random.uniform(-.5, .5); lil = random.uniform(-1.5, 1.5); g = []
        for i in range(L_+1):
            t = i/L_; ang = a + .25*math.sin(t*3+k)*arah *(1-t) - a*.55*t + pl*t**4*1.5
            x += math.sin(ang)*pj/L_; z -= math.cos(ang)*pj/L_; y -= .12*math.cos(t*4+k)*pj/L_
            tg = Vector((math.sin(ang), 0, -math.cos(ang))); sisi = Vector((math.cos(ang), 0, math.sin(ang)))
            put = tw+lil*t; ws = sisi*math.cos(put)+Vector((0, 1, 0))*math.sin(put); nm = ws.cross(tg)
            wd = lw*min(1, .35+t*5)*(1-t**2.6)**.8+.002
            g.append([Vector((x, y, z))+ws*wd*(-1+j/3)+nm*wd*.35*abs(-1+j/3) for j in range(7)])
        bagian.append(pita('ekor', g, muda if k % 2 else tua, random.uniform(.85, 1.15)))
    em = emas()
    def bola(z, r):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(0, 0, z)); o = bpy.context.object
        bpy.ops.object.shade_smooth(); o.data.materials.append(em); bagian.append(o)
    bola(1.50, .13); bola(1.67, .075); bola(-1.45, .11)
    for f in (0, math.pi):
        cu = bpy.data.curves.new('tali', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .021; sp = cu.splines.new('POLY'); K = 1100; sp.points.add(K)
        for i in range(K+1):
            a = i*.32+f; sp.points[i].co = (.018*math.cos(a), .018*math.sin(a), 1.68+i*7/K, 1)
        o = bpy.data.objects.new('tali', cu); sc.collection.objects.link(o); cu.materials.append(em); bagian.append(o)
    for o in bagian: o.parent = induk
    return induk

def hilal():
    em = emas(); R, r, gx, gz = 2.0, 1.66, .30, .22
    dalam = lambda x, z, m=0: math.hypot(x, z) < R-m and math.hypot(x-gx, z-gz) > r+m
    def garis(pts, tb, tutup=False):
        cu = bpy.data.curves.new('g', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = tb; cu.bevel_resolution = 5
        sp = cu.splines.new('POLY'); sp.points.add(len(pts)-1); sp.use_cyclic_u = tutup
        L = len(pts)
        if L > 200 and not tutup:
            for i, q in enumerate(sp.points): q.radius = min(1, .12+min(i, L-1-i)/(L*.16))
        for q, (x, y, z) in zip(sp.points, pts): q.co = (x, y, z, 1)
        o = bpy.data.objects.new('g', cu); sc.collection.objects.link(o); cu.materials.append(em); o.parent = induk
    induk = bpy.data.objects.new('hilal', None); sc.collection.objects.link(induk)
    K = 1440; A = [(R*math.cos(2*math.pi*i/K), R*math.sin(2*math.pi*i/K)) for i in range(K)]; B = [(gx+r*math.cos(2*math.pi*i/K), gz+r*math.sin(2*math.pi*i/K)) for i in range(K)]
    def busur(P, uji, tb):
        ok = [uji(*q) for q in P]
        s = next(i for i in range(K) if ok[i] and not ok[i-1]) if not all(ok) else 0; pts = []
        for i in range(K):
            if not ok[(s+i) % K]: break
            x, z = P[(s+i) % K]; pts.append((x, 0, z))
        garis(pts, tb, all(ok))
    busur(A, lambda x, z: math.hypot(x-gx, z-gz) > r-.001, .05); busur(B, lambda x, z: math.hypot(x, z) < R+.001, .05)
    # kerawang: kisi wajik yang sama dengan anyaman ketupat, dua lapis berselang
    jar = .15
    for s in (1, -1):
        for k in range(-40, 41):
            run = []
            for i in range(-600, 601):
                t = i/200; x = t/math.sqrt(2)+k*jar/math.sqrt(2); z = s*(t/math.sqrt(2)-k*jar/math.sqrt(2))
                if dalam(x, z): run.append((x, .018*s*math.cos(math.pi*t/jar+math.pi*k), z))
                else:
                    if len(run) > 3: garis(run, .0135)
                    run = []
    return induk

def tepi():
    """Pita anyaman bertepi zigzag, bersambung mulus ke samping tiap 12 periode."""
    muda = janur((.93, .84, .26), (.68, .68, .11), 'muda'); tua = janur((.46, .62, .07), (.21, .40, .03), 'tua')
    c = math.sqrt(.5)
    for baris in range(4):
        for kol in range(-14, 15):
            # Benih diulang tiap 12 kolom, supaya ujung kiri dan kanan gambar cocok.
            random.seed(baris*100 + kol % 12); rona = random.uniform(.85, 1.15); g = []
            px, pz = (2*kol + baris % 2)*c, (baris+1)*c; arah = 1 if baris % 2 else -1
            for i in range(13):
                t = -1+i/6; r = []
                for j in range(9):
                    w_ = -1+j/4; naik = .16*math.cos(t*1.35) - .05*w_*w_ - .02*math.exp(-(w_/.12)**2)
                    a_, b_ = t*.58, w_*.505
                    r.append(Vector((px+(a_-b_*arah)*c, -naik, pz+(a_*arah+b_)*c)))
                g.append(r)
            pita('tepi', g, muda if baris % 2 else tua, rona)

def lampu(lok, ke, daya, warna, uk):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = daya; l.color = warna; l.size = uk
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = lok
    o.rotation_euler = (Vector(ke)-Vector(lok)).to_track_quat('-Z', 'Y').to_euler()

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (.03, .06, .16, 1); bg.inputs[1].default_value = .7
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = sampel; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Punchy'
except TypeError as e: print(e)
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = keluar

if apa == 'bokeh':
    random.seed(4); sc.render.resolution_x, sc.render.resolution_y = lebar, round(lebar*.5)
    bg.inputs[0].default_value = (.0030, .0105, .040, 1); bg.inputs[1].default_value = 1
    cam.lens = 50; co.location = (0, -10, 0); co.rotation_euler = (math.pi/2, 0, 0)
    cam.dof.use_dof = True; cam.dof.focus_distance = 2.6; cam.dof.aperture_fstop = .62
    warna = [(1, .42, .09), (1, .55, .18), (1, .30, .05), (1, .68, .34)]
    ms = []
    for c in warna:
        for e in (28, 70):
            m, t, b = mat('p'); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e; b.inputs['Base Color'].default_value = (0, 0, 0, 1); ms.append(m)
    # untaian lampu yang melengkung, menumpuk di kanan dan bawah; kiri dibiarkan tenang untuk teks
    for u in range(9):
        y = random.uniform(0, 16); sk = (y+10)/10; z0 = random.uniform(-.6, 3.2)*sk; x0 = random.uniform(-1, 2)*sk; x1 = x0+random.uniform(3, 6)*sk; q = random.randint(9, 14)
        for i in range(q):
            t = i/(q-1); bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=random.uniform(.03, .055), location=(x0+(x1-x0)*t, y, z0-1.5*sk*4*t*(1-t)))
            bpy.context.object.data.materials.append(random.choice(ms))
    for i in range(26):
        y = random.uniform(2, 18); sk = (y+10)/10
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=random.uniform(.03, .06), location=(random.uniform(-3.8, 3.8)*sk, y, random.uniform(-2.1, -1.3)*sk)); bpy.context.object.data.materials.append(random.choice(ms))
else:
    sc.render.film_transparent = True; sc.view_settings.exposure = .55
    # pantulan untuk emas: langit hangat di atas, gelap di bawah
    if apa == 'hilal':
        t = w.node_tree; tc = t.nodes.new('ShaderNodeTexCoord'); wv = t.nodes.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 2.4
        cr = t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .42; cr.color_ramp.elements[1].position = .62
        cr.color_ramp.elements[0].color = (.10, .06, .05, 1); cr.color_ramp.elements[1].color = (1.0, .80, .52, 1)
        t.links.new(tc.outputs['Generated'], wv.inputs['Vector']); t.links.new(wv.outputs[0], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.5
    cam.type = 'PERSP'; cam.lens = 85
    if apa == 'hilal':
        o = hilal(); o.rotation_euler = (0, math.radians(8), math.radians(-16)); sc.render.resolution_x = sc.render.resolution_y = lebar
        co.location = (0, -11.6, 0); co.rotation_euler = (math.pi/2, 0, 0)
    elif apa == 'tepi':
        tepi(); sc.render.resolution_x, sc.render.resolution_y = lebar, round(lebar*96/752)
        cam.type = 'ORTHO'; cam.ortho_scale = 12*math.sqrt(2); tinggi = cam.ortho_scale*96/752
        co.location = (0, -10, tinggi/2-.04); co.rotation_euler = (math.pi/2, 0, 0)
        # Matahari, bukan lampu area: terangnya harus rata supaya sambungannya tidak terlihat.
        m = bpy.data.lights.new('m', 'SUN'); m.energy = 3.4; m.color = (1, .86, .66); m.angle = .2
        mo = bpy.data.objects.new('m', m); sc.collection.objects.link(mo); mo.rotation_euler = (math.radians(38), 0, math.radians(28))
    else:
        benih = int(apa[-1]); o = ketupat(benih); o.rotation_euler = (0, 0, math.radians({1: 24, 2: -30, 3: 38}[benih]))
        sc.render.resolution_x, sc.render.resolution_y = lebar, lebar*2
        cam.sensor_fit = 'HORIZONTAL'; co.location = (0, -12, .3); co.rotation_euler = (math.pi/2, 0, 0); cam.lens = 36*12/4.6
    if apa != 'tepi':
      lampu((4.2, -5, 4.2), (0, 0, 0), 620, (1, .80, .54), 2.2)
      lampu((-4.5, 3.2, 1.5), (0, 0, 0), 900, (1, .42, .12), 2)
      lampu((-4.5, -5, -.5), (0, 0, 0), 130, (.35, .55, 1), 4)
      lampu((2.5, 4, -3.5), (0, 0, -.5), 420, (1, .55, .2), 2)
bpy.ops.render.render(write_still=True)
