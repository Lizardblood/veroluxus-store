/** The only file that loads three.js. Fetched after the page is already usable, and only on the homepage. */
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, Shape, SRGBColorSpace, TextureLoader, WebGLRenderer, type Texture,
} from "three";
import { VL_L, VL_V } from "./vl";
import profiles from "./profiles.json";

function renderer(canvas: HTMLCanvasElement) {
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  r.outputColorSpace = SRGBColorSpace; r.setClearColor(0, 0);
  return r;
}
/** Matches the drawing buffer to the canvas, lowers detail if the phone can't hold its frame rate, and reports "slow" when even that isn't enough so the page can switch to its flat version. */
function fitter(r: WebGLRenderer, cam: PerspectiveCamera) {
  let w = 0, h = 0, cap = Math.min(devicePixelRatio || 1, 2), slow = 0, last = 0, seen = 0;
  return (moving = true): boolean | "slow" => {
    const c = r.domElement, t = performance.now(), dt = t - last; last = t;
    if (moving && ++seen > 20) { if (dt > 23 && dt < 400) slow += dt > 45 ? 2 : 1; else if (dt <= 23) slow = Math.max(0, slow - .5); } // the first frames are still compiling
    if (slow > 24) { if (cap <= 1) return "slow"; cap = Math.max(1, cap - .5); slow = 0; w = 0; }
    if (c.clientWidth !== w || c.clientHeight !== h) { w = c.clientWidth; h = c.clientHeight; if (!w || !h) return false; r.setPixelRatio(cap); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    return true;
  };
}

/** Reads the artwork's own path commands (M H V L C Z) into a solid. */
function shape(d: string) {
  const s = new Shape(); let x = 0, y = 0;
  for (const [, c, a] of d.matchAll(/([MHVLCZ])([^MHVLCZ]*)/g)) {
    const n = (a.match(/-?[\d.]+/g) || []).map(Number);
    if (c === "M") { [x, y] = n; s.moveTo(x, -y); }
    else if (c === "H") s.lineTo((x = n[0]), -y);
    else if (c === "V") s.lineTo(x, -(y = n[0]));
    else if (c === "L") for (let i = 0; i < n.length; i += 2) { x = n[i]; y = n[i + 1]; s.lineTo(x, -y); }
    else if (c === "C") for (let i = 0; i < n.length; i += 6) { s.bezierCurveTo(n[i], -n[i + 1], n[i + 2], -n[i + 3], n[i + 4], -n[i + 5]); x = n[i + 4]; y = n[i + 5]; }
  }
  s.closePath(); return s;
}

/** A small dark studio with gold and ivory strip lights: what the metal reflects. */
function studio(r: WebGLRenderer) {
  const s = new Scene(); s.background = new Color("#120626");
  const box = (w: number, h: number, x: number, y: number, z: number, c: string, k: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(3, 9, -6, 2, 4, "#F5F0E6", 7); box(1.2, 10, 5, 1, 5, "#F0D278", 9); box(9, 2, 0, 7, 1, "#F5F0E6", 5); box(8, 3, 1, -6, 3, "#2B1055", 5); box(2, 7, 7, -1, -3, "#D4AF37", 5); box(.5, 9, -1.5, 0, 8, "#F5F0E6", 5);
  const p = new PMREMGenerator(r), t = p.fromScene(s, .025).texture; p.dispose();
  s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
  return t;
}

export type MarkState = { turn: number; tilt: number; lift: number };
export function markScene(canvas: HTMLCanvasElement) {
  const r = renderer(canvas), scene = new Scene(), cam = new PerspectiveCamera(24, 1, .1, 100), fit = fitter(r, cam);
  r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
  scene.environment = studio(r);
  const metal = new MeshStandardMaterial({ color: "#D4AF37", metalness: 1, roughness: .2, envMapIntensity: 1.12 });
  const opt = { depth: 13, bevelEnabled: true, bevelThickness: 1.7, bevelSize: .8, bevelOffset: -.8, bevelSegments: 4, curveSegments: 14 };
  const g = new Group(), inner = new Group();
  for (const d of [VL_V, VL_L]) { const geo = new ExtrudeGeometry(shape(d), opt); inner.add(new Mesh(geo, metal)); }
  inner.position.set(-80.7, 55, -6.5); g.add(inner); g.scale.setScalar(1 / 161.4); scene.add(g);
  const key = new DirectionalLight("#F0D278", 2.2); scene.add(key);
  return {
    /** False means this phone is better off with the flat mark. */
    draw(s: MarkState, t: number, moving: boolean) {
      const f = fit(moving); if (f === "slow") return false; if (!f) return true;
      cam.position.z = 1.1 / (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect); // the mark spans the canvas width, exactly where the flat one sat
      g.rotation.set(s.tilt, s.turn + Math.sin(t * .00042) * .2, 0); g.position.y = s.lift;
      key.position.set(Math.sin(t * .0005) * 3, 1.5, 3);
      r.render(scene, cam); return true;
    },
    dispose() { scene.environment?.dispose(); inner.children.forEach((m) => (m as Mesh).geometry.dispose()); metal.dispose(); r.dispose(); },
  };
}

type Prof = { t: number; b: number; l: number[]; r: number[] };
const NU = 56, NV = 71;
/** One side of the hoodie: the real photo laid over a rounded body whose outline follows the garment row by row. `aO` is the same row on the other side, so both faces share one edge while it turns. */
function side(own: Prof, other: Prof, back: boolean) {
  const n = (NU + 1) * (NV + 1), pos = new Float32Array(n * 3), alt = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3), idx: number[] = [];
  const put = (arr: Float32Array, i: number, p: Prof, u: number, v: number) => {
    const row = Math.min(71, Math.round(v * 71)), l = p.l[row], rr = p.r[row], hw = (rr - l) / 2, cx = (l + rr) / 2, y = p.t + (p.b - p.t) * v;
    const torso = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u) / .8, 2.4))) * .125, arm = v > .2 ? Math.sqrt(Math.max(0, 1 - ((Math.abs(u) - .8) / .2) ** 2)) * .062 * Math.min(1, (v - .2) / .15) : 0;
    const round = Math.sqrt(Math.max(0, 1 - u * u)), z = v < .2 ? round * (.095 + v * .15) : Math.max(torso * Math.min(1, .6 + v), arm, round * .05);
    const cap = Math.sqrt(Math.min(1, v / .07)); // closes the top of the hood
    arr[i * 3] = (cx - .5 + u * hw) * (back ? -1 : 1); arr[i * 3 + 1] = .5 - y; arr[i * 3 + 2] = z * (.35 + .65 * cap) * (back ? -1 : 1);
    return [cx + u * hw, 1 - y];
  };
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const k = j * (NU + 1) + i, u = Math.sin(((i / NU) * 2 - 1) * Math.PI / 2), v = j / NV;
    const [a, b] = put(pos, k, own, u, v); uv[k * 2] = a; uv[k * 2 + 1] = b;
    // Smooth, body-shaped normals: both faces point straight sideways where they meet, so the light never breaks at the seam.
    const nz = Math.sqrt(Math.max(0, 1 - u * u)); nor[k * 3] = u * (back ? -1 : 1); nor[k * 3 + 1] = Math.max(0, .35 - v) * .9; nor[k * 3 + 2] = nz * (back ? -1 : 1);
    // The other face is mirrored, so its left edge meets this one's right edge.
    const m: Prof = { ...other, l: other.r.map((x) => 1 - x), r: other.l.map((x) => 1 - x) }; put(alt, k, m, u, v);
    if (i < NU && j < NV) idx.push(k, k + NU + 1, k + 1, k + 1, k + NU + 1, k + NU + 2);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("aO", new BufferAttribute(alt, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("normal", new BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
const VS = `attribute vec3 aO; uniform float uMix; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vUv=uv; vec3 p=mix(position,aO,uMix); vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(p,1.); vP=m.xyz; gl_Position=projectionMatrix*m; }`;
const EVEN: Record<string, number> = { "900010": .33, "900011": .48, "900012": .28 };
const FS = `uniform sampler2D map; uniform float uSolid; uniform float uLight; uniform float uEven; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vec2 q=vUv; vec4 c=texture2D(map,q);
 // Past three-quarter view, the edge of the photo is closed up from the cloth just inside it.
 if(uSolid>.5){ float s=q.x<.5?1.:-1.; for(int i=0;i<14;i++){ if(c.a>.96) break; q.x+=s*.006; if(i>8) q.y+=(.5-q.y)*.03; c=texture2D(map,q); } }
 if(c.a<.5) discard; c.rgb*=exp(uEven*(1.-2.*smoothstep(.08,.92,vUv.x))); // evens out the studio light, so the two photos match where they meet
 vec3 n=normalize(vN), e=normalize(-vP);
 vec3 L=normalize(vec3(uLight,.5,.85)); float d=max(dot(n,L),0.), rim=pow(1.-max(dot(n,e),0.),3.);
 vec3 lin=c.rgb*(.62+.40*d); float gold=smoothstep(.12,.42,c.r-c.b)*step(c.b,.45); vec3 h=normalize(L+e); lin+=gold*pow(max(dot(n,h),0.),26.)*vec3(.94,.78,.42)*.5;
 lin+=rim*vec3(.83,.66,.24)*.12; gl_FragColor=vec4(lin,1.);
 #include <colorspace_fragment>
}`;
export function hoodieScene(canvas: HTMLCanvasElement) {
  const r = renderer(canvas), scene = new Scene(), cam = new PerspectiveCamera(22, 1, .1, 50), fit = fitter(r, cam), body = new Group(), load = new TextureLoader();
  scene.add(body);
  const cache = new Map<string, Promise<Group>>(); let shown: Group | null = null, uni: any[] = [];
  const tex = (u: string) => new Promise<Texture>((ok, no) => load.load(u, (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; ok(t); }, undefined, no));
  const make = async (id: string) => {
    const [f, b] = await Promise.all([tex(`/film/${id}-front.webp`), tex(`/film/${id}-back.webp`)]), P = profiles as Record<string, Prof>, g = new Group();
    [[f, P[id + 0], P[id + 1], false], [b, P[id + 1], P[id + 0], true]].forEach(([t, own, other, back]: any) => {
      const geo = side(own, other, back), m = new ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: FrontSide, uniforms: { map: { value: t }, uMix: { value: 0 }, uSolid: { value: 0 }, uEven: { value: 0 }, uLight: { value: 0 } } });
      m.userData.back = back; m.userData.even = EVEN[id] || .3; g.add(new Mesh(geo, m));
    });
    return g;
  };
  const get = (id: string) => { if (!cache.has(id)) cache.set(id, make(id)); return cache.get(id)!; };
  return {
    async show(id: string) { const g = await get(id); if (shown) body.remove(shown); body.add((shown = g)); uni = g.children.map((m) => (m as Mesh).material as ShaderMaterial); r.compile(scene, cam); },
    preload: (id: string) => { void get(id).catch(() => cache.delete(id)); },
    draw(angle: number, tilt: number) {
      if (!shown) return true; const ok = fit(); if (ok === "slow") return false; if (!ok) return true;
      cam.position.set(0, -.09, Math.max(.86 / cam.aspect, .9) / (2 * Math.tan((cam.fov * Math.PI) / 360)) + .12);
      const f = (1 - Math.cos(angle)) / 2, k = f * f * (3 - 2 * f); // 0 facing you, 1 facing away
      for (const m of uni) { m.uniforms.uMix.value = m.userData.back ? 1 - k : k; m.uniforms.uEven.value = m.userData.even * Math.sin(angle) ** 2; m.uniforms.uSolid.value = Math.abs(Math.sin(angle)) > .62 ? 1 : 0; m.uniforms.uLight.value = -.35 + Math.sin(angle) * .5; }
      body.rotation.set(tilt, angle, 0); r.render(scene, cam); return true;
    },
    dispose() { cache.forEach((p) => p.then((g) => g.children.forEach((m) => { const x = (m as Mesh).material as ShaderMaterial; x.uniforms.map.value.dispose(); x.dispose(); (m as Mesh).geometry.dispose(); })).catch(() => {})); r.dispose(); },
  };
}
