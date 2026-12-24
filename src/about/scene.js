// The About page's 3D scenes. Loaded only by that page, because three.js is large.
import * as THREE from 'three'
import { HIT, OPENING, RALLY, TOUCHES, passed } from './cues.js'

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a, b, t) => a + (b - a) * t
const smooth = t => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
const out = t => 1 - (1 - clamp(t)) ** 3

const canvas = (w, h, f) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  f(c.getContext('2d'), w, h)
  return c
}
const tex = (c, color = true) => {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function view(box, alpha) {
  const el = document.createElement('canvas')
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
  const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha })
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  r.toneMapping = THREE.LinearToneMapping
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x06183a)
  for (const [x, y, z, w, h, c, k] of [
    [0, 6, 0, 5, 5, 0xffffff, 9],
    [-7, 3, 3, 1, 5, 0xbfd8ff, 8],
    [7, 3, 3, 1, 5, 0xffffff, 8],
    [0, 2, 8, 6, 1, 0xffffff, 5],
    [0, 1, -8, 8, 2, 0x3f7dff, 4],
    [4, -4, 4, 5, 1, 0xffc940, 2]
  ]) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, w),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })
    )
    m.position.set(x, y, z)
    room.add(m)
  }
  const g = new THREE.PMREMGenerator(r),
    s = new THREE.Scene()
  s.environment = g.fromScene(room, 0.03).texture
  box.append(el)
  const close = () => {
    s.traverse(o => {
      o.geometry?.dispose()
      for (const m of [o.material || []].flat()) {
        m.map?.dispose()
        m.bumpMap?.dispose()
        m.dispose()
      }
    })
    s.environment.dispose()
    g.dispose()
    r.dispose()
    r.forceContextLoss()
    el.remove()
  }
  return [r, s, el, close]
}
function fit(r, cam, el) {
  const w = el.clientWidth,
    h = el.clientHeight,
    p = r.getPixelRatio()
  if (el.width != Math.floor(w * p) || el.height != Math.floor(h * p)) {
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
}

/** The court, net, gem and ball. `parts` holds the hero and story elements, whose scroll positions drive the camera. `onCue` hears each moment that has a sound. */
export function createArena(box, parts, { still, onStep, onCue }) {
  let t0 = performance.now(),
    step = 0,
    lastT = null,
    lastQ = null
  const [r, s, el, close] = view(box, false),
    cam = new THREE.PerspectiveCamera(40, 1, 0.1, 120)
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  s.background = new THREE.Color(0x001a40)
  s.fog = new THREE.Fog(0x001a40, 14, 42)
  s.add(new THREE.HemisphereLight(0x9dbfff, 0x0a1c40, 0.55))
  const lamp = (x, y, z, tx, k, cast) => {
    const l = new THREE.SpotLight(0xffffff, k, 0, 0.62, 0.7, 0)
    l.position.set(x, y, z)
    l.target.position.set(tx, 0, 0)
    if (cast) {
      l.castShadow = true
      l.shadow.mapSize.set(1024, 1024)
      l.shadow.bias = -0.0004
      l.shadow.radius = 5
      l.shadow.camera.near = 3
      l.shadow.camera.far = 30
    }
    s.add(l, l.target)
  }
  lamp(-6, 13, 3, -4.5, 2.1, true)
  lamp(6, 13, 3, 4.5, 1.7)
  // Court: 18 x 9 m, x runs along the court
  const court = tex(
    canvas(2048, 1280, (c, w, h) => {
      const m = w / 28,
        X = v => w / 2 + v * m,
        Y = v => h / 2 + v * m
      c.fillStyle = '#05265c'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#0b52c2'
      c.fillRect(X(-9), Y(-4.5), 18 * m, 9 * m)
      for (let i = 0; i < 60000; i++) {
        c.fillStyle = Math.random() < 0.5 ? '#ffffff0b' : '#0000000d'
        c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 1.5)
      }
      c.strokeStyle = '#fff'
      c.lineWidth = 5
      c.strokeRect(X(-9), Y(-4.5), 18 * m, 9 * m)
      for (const v of [-3, 0, 3]) {
        c.beginPath()
        c.moveTo(X(v), Y(-4.5))
        c.lineTo(X(v), Y(4.5))
        c.stroke()
      }
    })
  )
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 17.5),
    new THREE.MeshStandardMaterial({ map: court, roughness: 0.42, envMapIntensity: 0.22 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  s.add(floor)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x04183c, roughness: 0.7, envMapIntensity: 0.3 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  s.add(ground)
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f5f8, roughness: 0.7 }),
    steel = new THREE.MeshStandardMaterial({ color: 0xb9c4d4, metalness: 0.85, roughness: 0.3 })
  const mesh = tex(
    canvas(128, 128, c => {
      c.strokeStyle = '#e9eefa'
      c.lineWidth = 9
      c.strokeRect(0, 0, 128, 128)
    })
  )
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping
  mesh.repeat.set(76, 8)
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 1),
    new THREE.MeshStandardMaterial({
      map: mesh,
      transparent: true,
      side: 2,
      roughness: 0.9,
      depthWrite: false
    })
  )
  net.rotation.y = Math.PI / 2
  net.position.y = 1.93
  s.add(net)
  const bar = (w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    b.position.set(x, y, z)
    b.castShadow = true
    s.add(b)
  }
  bar(0.035, 0.08, 9.5, 0, 2.42, 0, white)
  bar(0.03, 0.05, 9.5, 0, 1.43, 0, white)
  for (const z of [-5, 5]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 20), steel)
    p.position.set(0, 1.275, z)
    p.castShadow = true
    s.add(p)
    for (let i = 0; i < 8; i++) {
      const a = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.225, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xd31f2c })
      )
      a.position.set(0, 1.55 + i * 0.225, Math.sign(z) * 4.5)
      s.add(a)
    }
  }
  const dot = tex(
      canvas(64, 64, c => {
        const g = c.createRadialGradient(32, 32, 8, 32, 32, 32)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.6, '#ffffff88')
        g.addColorStop(1, '#fff0')
        c.fillStyle = g
        c.fillRect(0, 0, 64, 64)
      })
    ),
    pos = [],
    col = [],
    pal = [0x86aef5, 0xffffff, 0xffcf4a, 0x3a72d8].map(c => new THREE.Color(c))
  for (let i = 0; i < 2200; i++) {
    const a = Math.random() * Math.PI * 2,
      h = Math.floor(Math.random() * 15) / 14,
      R = 24 + h * 9
    pos.push(Math.cos(a) * R * 1.2, 1.8 + h * 8, Math.sin(a) * R)
    const c = pal[[0, 0, 0, 1, 1, 2, 3, 3, 3, 3][Math.floor(Math.random() * 10)]],
      k = 0.06 + Math.random() ** 4 * 0.9
    col.push(c.r * k, c.g * k, c.b * k)
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  s.add(
    new THREE.Points(
      pg,
      new THREE.PointsMaterial({
        map: dot,
        size: 0.42,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      })
    )
  )
  const beam = tex(
    canvas(4, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#fff')
      g.addColorStop(1, '#000')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    })
  )
  for (const [x, z, a] of [
    [3, -7, 0.3],
    [3, 7, -0.3],
    [8, -3, 0.12],
    [8, 3, -0.12]
  ]) {
    const b = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 13, 40, 1, true),
      new THREE.MeshBasicMaterial({
        map: beam,
        color: 0x5c93ff,
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: 2,
        fog: false
      })
    )
    b.position.set(x, 6.5, z)
    b.rotation.x = a
    s.add(b)
  }
  const W = 1024,
    H = 512,
    cc = document.createElement('canvas'),
    bc = document.createElement('canvas')
  cc.width = bc.width = W
  cc.height = bc.height = H
  const ci = cc.getContext('2d').createImageData(W, H),
    bi = bc.getContext('2d').createImageData(W, H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const th = (y / H) * Math.PI,
        ph = (x / W) * 2 * Math.PI,
        d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)],
        a = d.map(Math.abs),
        f = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2,
        q = v => (Math.atan(v / a[f]) * 4) / Math.PI,
        u = q(d[(f + 1) % 3]),
        v = q(d[(f + 2) % 3]),
        k = (u + 1) * 1.5,
        i = Math.min(2, Math.floor(k)),
        e = Math.min(1 - Math.abs(v), Math.abs(k - Math.round(k)) / 1.5),
        seam = smooth(e / 0.035),
        grain = Math.random() - 0.5,
        c = i == 1 ? [14, 70, 172] : [255, 205, 36],
        o = (y * W + x) * 4
      for (let j = 0; j < 3; j++) {
        ci.data[o + j] = c[j] * mix(0.35, 1, seam) + grain * 8
        bi.data[o + j] = seam * 215 + grain * 26
      }
      ci.data[o + 3] = bi.data[o + 3] = 255
    }
  cc.getContext('2d').putImageData(ci, 0, 0)
  bc.getContext('2d').putImageData(bi, 0, 0)
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 64, 48),
    new THREE.MeshPhysicalMaterial({
      map: tex(cc),
      bumpMap: tex(bc, false),
      bumpScale: 1.2,
      roughness: 0.5,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.4
    })
  )
  ball.castShadow = true
  s.add(ball)
  const gem = new THREE.Group()
  s.add(gem)
  const ring = (R, y, o) =>
      [...Array(8)].map(
        (_, i) =>
          new THREE.Vector3(
            Math.cos(((i + o) * Math.PI) / 4) * R,
            y,
            Math.sin(((i + o) * Math.PI) / 4) * R
          )
      ),
    T = ring(0.66, 0.62, 0),
    G = ring(1.12, 0.24, 0.5),
    P = new THREE.Vector3(0, -1.12, 0),
    tri = []
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    tri.push([T[i], T[j], G[i]], [G[i], T[j], G[j]], [G[i], G[j], P])
  }
  tri.push(T)
  const blue = [0x0047ab, 0x1a6bea, 0x003a94, 0x2f80ff]
  const facets = tri.map((p, i) => {
    const mid = p.reduce((a, b) => a.clone().add(b)).divideScalar(p.length),
      v = []
    for (let k = 1; k < p.length - 1; k++)
      for (const q of [p[0], p[k], p[k + 1]]) v.push(q.x - mid.x, q.y - mid.y, q.z - mid.z)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(
      g,
      new THREE.MeshPhysicalMaterial({
        color: blue[i % 4],
        metalness: 0.35,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 0.8,
        emissive: 0x0a3fb0,
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.9,
        side: 2
      })
    )
    m.castShadow = true
    const lp = p.map(q => q.clone().sub(mid))
    m.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(lp),
        new THREE.LineBasicMaterial({ color: 0xffd766, transparent: true, opacity: 0.75 })
      )
    )
    gem.add(m)
    const a = i * 2.4
    return {
      m,
      mid,
      from: new THREE.Vector3(Math.cos(a) * 5, Math.sin(i * 1.7) * 3.5, Math.sin(a) * 5),
      r: i % 2 ? 4 : -4
    }
  })
  const flash = new THREE.PointLight(0xfff0c0, 0, 9, 1)
  s.add(flash)
  const K = [
      [-7.6, 4.6],
      [-6.6, 0.75],
      [-3.2, 2.3],
      [-1, 3.4],
      [5.6, 0.3]
    ],
    Q = [0, ...TOUCHES, 1],
    A = [0, 1.9, 1.5, 0]
  class Rally extends THREE.Curve {
    getPoint(q) {
      let i = 0
      while (i < 3 && q > Q[i + 1]) i++
      const k = clamp((q - Q[i]) / (Q[i + 1] - Q[i])),
        a = K[i],
        b = K[i + 1]
      return new THREE.Vector3(mix(a[0], b[0], k), mix(a[1], b[1], k) + 4 * A[i] * k * (1 - k), 0)
    }
    getPointAt(q) {
      return this.getPoint(q)
    }
  }
  const path = new Rally(),
    SEG = 260,
    ribbon = () => {
      const v = [],
        ix = []
      for (let i = 0; i <= SEG; i++) {
        const c = path.getPoint(i / SEG),
          a = path.getPoint(Math.max(0, i - 0.5) / SEG),
          d = path
            .getPoint(Math.min(SEG, i + 0.5) / SEG)
            .sub(a)
            .normalize()
        for (let j = 0; j < 8; j++) {
          const w = (j * Math.PI) / 4,
            k = Math.cos(w) * 0.035
          v.push(c.x - d.y * k, c.y + d.x * k, Math.sin(w) * 0.035)
          if (i < SEG) {
            const m = i * 8 + j,
              n = i * 8 + ((j + 1) % 8)
            ix.push(m, n, m + 8, n, n + 8, m + 8)
          }
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      g.setIndex(ix)
      return g
    },
    trail = new THREE.Mesh(
      ribbon(),
      new THREE.MeshBasicMaterial({ color: 0xffd02e, transparent: true, opacity: 0.85 })
    )
  s.add(trail)
  const look = new THREE.Vector3(),
    v1 = new THREE.Vector3()
  const frame = now => {
    const st = parts.story.getBoundingClientRect(),
      hh = parts.hero.offsetHeight,
      vh = innerHeight
    if (st.bottom <= 0) return
    fit(r, cam, el)
    const t = still ? 99 : (now - t0) / 1000,
      b = smooth(1 - st.top / hh),
      q = still ? 1 : clamp((-st.top - vh * 0.05) / (st.height - vh * 1.35)),
      tall = cam.aspect < 0.95
    const hit = HIT,
      gx = -6.5,
      gz = tall ? 0 : 1.45,
      gy = tall ? 2.62 : 2
    facets.forEach((f, i) => {
      const k = out((t - i * 0.022) / 1.05)
      f.m.position.lerpVectors(f.from, f.mid, k)
      f.m.rotation.set((1 - k) * f.r, (1 - k) * f.r, 0)
      f.m.material.opacity = 0.9 * k
    })
    const since = t - hit,
      kick = since > 0 ? Math.exp(-since * 3.2) : 0
    gem.scale.setScalar(tall ? 0.5 : 1)
    gem.position.set(
      gx + kick * Math.sin(since * 11) * 0.35,
      gy + (still ? 0 : Math.sin(now / 1100) * 0.05) + b * 7,
      gz
    )
    gem.rotation.set(
      0,
      (still ? 0.3 : now / 5200) + (since > 0 ? (1 - Math.exp(-since * 2)) * 4 : 0),
      -0.2
    )
    gem.visible = b < 0.98
    flash.position.set(gx - 1.2, gy, gz)
    flash.intensity = since > 0 ? 28 * Math.exp(-since * 6) * (1 - b) : 0
    const bk = clamp((t - 1.12) / 0.38),
      home = v1.set(gx - 1.3, gy - (tall ? 0.36 : 0.5), gz - (tall ? 0.2 : 0.45)),
      rebound = since > 0 ? Math.abs(Math.sin(since * 5)) * Math.exp(-since * 2.2) * 0.55 : 0
    const sx = mix(-11.6, home.x - rebound, bk),
      sy = mix(5, home.y + rebound * 0.5, bk),
      sz = mix(-3.4, home.z - rebound * 0.5, bk),
      p = path.getPoint(q)
    ball.position.set(mix(sx, p.x, b), mix(sy, p.y, b), mix(sz, p.z, b))
    ball.visible = t > 1.1
    ball.scale.setScalar(mix(tall ? 0.62 : 1, 1, b))
    ball.rotation.set(q * 9 + t * 0.35, t * 0.5, -q * 26 - bk * 8)
    trail.visible = b > 0.97
    trail.geometry.setDrawRange(0, Math.floor(q * SEG) * 48)
    const dist = tall ? 13.5 : 11.5,
      cx = mix(-4.6, 0.6, smooth(q * 1.05)),
      fx = tall ? p.x + 0.3 : cx
    cam.position.set(
      mix(-11.5, fx, b),
      mix(1.75, 3, b),
      mix(0, dist, b) + Math.sin(b * Math.PI) * 2
    )
    look.set(mix(-6.5, fx, b), mix(tall ? 1.75 : 1.85, tall ? 1.35 : 1.5, b), 0)
    cam.lookAt(look)
    if (!still) {
      for (const cue of [...(b < 0.5 ? passed(OPENING, lastT, t) : []), ...passed(RALLY, lastQ, q)])
        onCue(cue)
      lastT = t
      lastQ = q
    }
    const n = q < 0.4 ? 0 : q < 0.74 ? 1 : 2
    if (n !== step) {
      step = n
      onStep(n)
    }
    r.render(s, cam)
  }
  return {
    frame,
    replay: () => {
      t0 = performance.now()
      lastT = 0
      onCue('whoosh')
    },
    dispose: close
  }
}

export function createJersey(box, { still, onDrag }) {
  let spin = 0,
    vel = 0,
    enter = 0,
    drag = false,
    px = 0
  const [r, s, el, close] = view(box, true),
    cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  cam.position.set(0, 0.75, 5.9)
  cam.lookAt(0, 0.56, 0)
  r.toneMappingExposure = 1.05
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(-3, 4, 4)
  const rim = new THREE.DirectionalLight(0x79a8ff, 2)
  rim.position.set(3, 2.5, -3)
  s.add(key, rim)
  const g = new THREE.Group()
  s.add(g)
  const prof = new THREE.CatmullRomCurve3(
    [
      [0.84, -0.62, 0.45],
      [0.82, -0.1, 0.43],
      [0.83, 0.45, 0.44],
      [0.88, 0.9, 0.46],
      [0.92, 1.15, 0.45],
      [0.91, 1.36, 0.4],
      [0.8, 1.53, 0.33],
      [0.58, 1.66, 0.28],
      [0.35, 1.75, 0.25]
    ].map(a => new THREE.Vector3(...a))
  )
  const surf = (nu, nv, f) => {
    const p = [],
      uv = [],
      ix = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const a = f(i / nu, j / nv)
        p.push(a[0], a[1], a[2])
        uv.push(a[3], a[4])
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i,
          b = a + 1,
          c = a + nu + 1,
          d = c + 1
        ix.push(a, b, c, b, d, c)
      }
    const m = new THREE.BufferGeometry()
    m.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    m.setIndex(ix)
    m.computeVertexNormals()
    const n = m.attributes.normal
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1),
        b = a + nu,
        x = n.getX(a) + n.getX(b),
        y = n.getY(a) + n.getY(b),
        z = n.getZ(a) + n.getZ(b),
        l = Math.hypot(x, y, z) || 1
      n.setXYZ(a, x / l, y / l, z / l)
      n.setXYZ(b, x / l, y / l, z / l)
    }
    return m
  }
  const ell = (th, w, d) => [
    Math.sin(th) * w,
    Math.sign(Math.cos(th)) * Math.abs(Math.cos(th)) ** 0.8 * d
  ]
  const fold = (th, y) => {
    const side = Math.abs(Math.sin(th)),
      low = 1 - smooth((y + 0.6) / 1.6)
    return (
      0.02 * low * Math.sin(th * 7 + y * 2.2 + Math.sin(th * 2)) +
      0.013 * low * Math.sin(th * 13 - y * 5) +
      0.009 * side * Math.sin(y * 11 + th * 3) * smooth((y - 0.1) / 0.5) * smooth((1.5 - y) / 0.3) +
      0.008 * Math.sin((y * 1.2 + side * 1.9) * 9) * Math.exp(-(((y - 1.12) / 0.22) ** 2)) * side
    )
  }
  const body = surf(180, 90, (u, v) => {
    const q = prof.getPoint(v),
      th = (u - 0.5) * 2 * Math.PI,
      k = 1 + fold(th, q.y) / 0.5,
      [x, z] = ell(th, q.x * k, q.z * k),
      dip = smooth((q.y - 1.4) / 0.35) * Math.max(0, Math.cos(th)) * 0.17
    return [x, q.y - dip, z, u, (q.y + 0.62) / 2.37]
  })
  const knit = tex(
    canvas(64, 64, c => {
      c.fillStyle = '#888'
      c.fillRect(0, 0, 64, 64)
      for (let y = 0; y < 64; y += 8)
        for (let x = 0; x < 64; x += 8) {
          c.fillStyle = '#555'
          c.beginPath()
          c.arc(x + (y % 16 ? 4 : 0) + 2, y + 4, 1.9, 0, 7)
          c.fill()
        }
    }),
    false
  )
  knit.wrapS = knit.wrapT = THREE.RepeatWrapping
  knit.repeat.set(60, 18)
  const cloth = o =>
    new THREE.MeshPhysicalMaterial({
      roughness: 0.72,
      sheen: 0.25,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x88aaff),
      bumpMap: knit,
      bumpScale: 0.6,
      envMapIntensity: 0.3,
      side: 2,
      ...o
    })
  const W = 4096,
    H = 1400,
    cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const map = tex(cv),
    bodyM = cloth({ map }),
    slM = cloth({}),
    trim = cloth({})
  g.add(new THREE.Mesh(body, bodyM))
  for (const d of [-1, 1]) {
    const tube = (a, b, grow) =>
      surf(64, 24, (u, v) => {
        const t = mix(a, b, v),
          th = u * 2 * Math.PI * d,
          rr = mix(0.29, 0.265, t) + grow + 0.012 * Math.sin(t * 17 + th * 2) * (1 - t * 0.5),
          zr = mix(0.33, 0.29, t) + grow,
          cx = mix(0.52, 1.26, t),
          cy = mix(1.33, 0.86, t),
          o = Math.cos(th) * rr
        return [d * (cx + o * 0.53), cy + o * 0.848, Math.sin(th) * zr, u, v * 0.4]
      })
    g.add(new THREE.Mesh(tube(0, 1, 0), slM), new THREE.Mesh(tube(0.88, 1.01, 0.006), trim))
  }
  const neck = []
  for (let i = 0; i < 80; i++) {
    const th = (i / 80) * 2 * Math.PI,
      [x, z] = ell(th, 0.36, 0.25)
    neck.push(new THREE.Vector3(x, 1.75 - Math.max(0, Math.cos(th)) * 0.17, z))
  }
  g.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(neck, true), 120, 0.032, 10, true),
      trim
    )
  )
  g.position.y = 0
  const wear = m => {
    enter = performance.now()
    spin = vel = 0
    const L = m.role === 'Libero',
      base = L ? '#f6c31c' : '#0a49b0',
      deep = L ? '#e0a90c' : '#06307c',
      ink = L ? '#001a40' : '#ffffff',
      acc = L ? '#0a49b0' : '#ffce2b',
      c = cv.getContext('2d')
    c.fillStyle = base
    c.fillRect(0, 0, W, H)
    for (const x of [W * 0.25, W * 0.75]) {
      c.fillStyle = deep
      c.fillRect(x - 190, 0, 380, H)
      c.fillStyle = acc
      c.fillRect(x - 204, 0, 16, H)
      c.fillRect(x + 188, 0, 16, H)
    }
    c.globalAlpha = 0.16
    c.fillStyle = deep
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 36; x++) {
        const X = x * 114 + (y % 2) * 57,
          Y = y * 128
        c.beginPath()
        c.moveTo(X, Y - 50)
        c.lineTo(X + 42, Y)
        c.lineTo(X, Y + 50)
        c.lineTo(X - 42, Y)
        c.fill()
      }
    c.globalAlpha = 1
    const put = (txt, x, y, size, col) => {
      c.font = `italic 900 ${size}px "Barlow Semi Condensed",Impact`
      c.textAlign = 'center'
      c.lineJoin = 'round'
      c.lineWidth = size * 0.09
      c.strokeStyle = L ? '#fff' : '#001a40'
      c.strokeText(txt, x, y)
      c.fillStyle = col
      c.fillText(txt, x, y)
    }
    const mark = (x, y, size) => {
      if (m.number != null) return put(m.number, x, y + size * 0.36, size, ink)
      const k = size / 2
      c.fillStyle = acc
      c.beginPath()
      c.moveTo(x - k * 0.5, y - k * 0.55)
      c.lineTo(x + k * 0.5, y - k * 0.55)
      c.lineTo(x + k * 0.8, y - k * 0.15)
      c.lineTo(x, y + k * 0.75)
      c.lineTo(x - k * 0.8, y - k * 0.15)
      c.closePath()
      c.fill()
      c.strokeStyle = base
      c.lineWidth = size * 0.03
      c.beginPath()
      c.moveTo(x - k * 0.8, y - k * 0.15)
      c.lineTo(x + k * 0.8, y - k * 0.15)
      c.moveTo(x - k * 0.5, y - k * 0.55)
      c.lineTo(x - k * 0.28, y - k * 0.15)
      c.lineTo(x, y + k * 0.75)
      c.lineTo(x + k * 0.28, y - k * 0.15)
      c.lineTo(x + k * 0.5, y - k * 0.55)
      c.stroke()
    }
    put('DIAMOND HITTERS', W / 2, 455, 112, acc)
    mark(W / 2, 706, 400)
    for (const x of [0, W]) {
      put((m.name || 'Diamond Hitters').toUpperCase(), x, 330, 118, acc)
      mark(x, 660, 560)
    }
    map.needsUpdate = true
    slM.color.set(base)
    trim.color.set(acc)
  }
  const frame = now => {
    const b = el.getBoundingClientRect()
    if (b.bottom < 0 || b.top > innerHeight) return
    fit(r, cam, el)
    cam.position.z = Math.max(5.9, 5.1 / cam.aspect)
    if (!drag) {
      spin += vel
      vel *= 0.94
      spin *= 0.985
    }
    const k = still ? 1 : out((now - enter) / 1500)
    g.rotation.y = mix(-3.4, -0.22, k) + spin + (still ? 0 : Math.sin(now / 1700) * 0.13 * k)
    g.scale.setScalar(mix(0.93, 1, k))
    r.render(s, cam)
  }
  const down = e => {
      drag = true
      px = e.clientX
      el.setPointerCapture(e.pointerId)
      onDrag(true)
    },
    turn = e => {
      if (drag) {
        vel = (e.clientX - px) * 0.011
        spin += vel
        px = e.clientX
      }
    },
    up = () => {
      if (drag) {
        drag = false
        onDrag(false)
      }
    }
  el.style.touchAction = 'pan-y'
  el.style.cursor = 'grab'
  el.onpointerdown = down
  el.onpointermove = turn
  el.onpointerup = el.onpointercancel = up
  return { frame, wear, dispose: close }
}
