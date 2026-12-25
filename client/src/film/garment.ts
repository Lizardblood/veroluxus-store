/** The hoodie as a real object you can turn. One mesh, one small shader, no 3D library.
 *  Every print is the original artwork file laid onto the cloth flat, straight on, exactly as a press does it. It is never redrawn, bent or recolored. */
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { printsOf, type Prints } from "@shared/prints";

export const ANGLE = { front: 0, sleeve: -64, back: 180 } as const;
export type View = keyof typeof ANGLE;
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec2 a; layout(location=2) in vec3 n; layout(location=3) in vec2 s;
uniform mat4 mvp; uniform mat3 rot; out vec3 P,N,M; out vec2 sl; out float ao; flat out int part;
void main(){ P=p*${(1.05 * 32767 / 32000).toFixed(6)}; M=n; N=rot*n; sl=s*1.023969; ao=a.x; part=int(a.y*255.+.5); gl_Position=mvp*vec4(P,1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 P,N,M; in vec2 sl; in float ao; flat in int part; out vec4 o;
uniform vec3 cloth; uniform sampler2D knit,tf,tb,tl,tr; uniform vec4 has; uniform float asp,rasp; uniform mat3 rot;
vec4 put(sampler2D t, vec2 uv){ vec4 c=texture(t,uv); vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.)); return c*e.x*e.y; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){
  vec3 m=normalize(M), n=normalize(N); if(!gl_FrontFacing){ n=-n; }
  vec3 w=pow(abs(m),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=P*7.5;
  vec3 k=texture(knit,q.zy).rgb*w.x+texture(knit,q.xz).rgb*w.y+texture(knit,q.xy).rgb*w.z;
  vec4 ink=vec4(0.);
  if(gl_FrontFacing){
    if(part==3&&has.x>.5&&m.z>0.) ink=put(tf,vec2((P.x-.036)/.37+.5,(.215-P.y)/(.37*.68156)));
    if(part==4&&has.y>.5&&m.z<0.) ink=put(tb,vec2((.036-P.x)/.62+.5,(.32-P.y)/(.62*asp)));
    // Sleeves carry their own flat pattern, unrolled from the cloth, so the art wraps the arm without stretching.
    if(part==1&&has.z>.5) ink=put(tl,vec2(sl.x/.283+.5,.5-sl.y/.85));
    if(part==2&&has.w>.5) ink=put(tr,vec2(sl.x/.283+.5,.5-sl.y/(.283*rasp)));
  }
  vec3 bump=(k-.5)*(1.-ink.a*.75); n=normalize(n+vec3(bump.xy,0.)*.5); float rib=0.;
  if(part>=7){ vec2 c0=part==8?vec2(.03,0.):vec2(P.x>0.?.69:-.665,P.x>0.?.255:.17); vec2 e=P.xz-c0; float t=atan(e.y,e.x)*(part==8?150.:40.), aa=clamp(1.6-fwidth(t)*.55,0.,1.); rib=cos(t)*aa; vec3 tg=rot*normalize(vec3(-e.y,0.,e.x)); n=normalize(n+tg*sin(t)*aa*.42); }
  vec3 v=vec3(0.,0.,1.); float nv=clamp(dot(n,v),0.,1.);
  vec3 L1=normalize(vec3(-.55,.62,.72)), L2=normalize(vec3(.95,.12,.42)), L3=normalize(vec3(.75,.45,-.62)), L4=normalize(vec3(-.9,.25,-.5));
  float d1=clamp((dot(n,L1)+.18)/1.18,0.,1.), d2=clamp((dot(n,L2)+.3)/1.3,0.,1.), sky=.5+.5*n.y;
  float occ=clamp(ao*1.25,0.,1.); occ=mix(occ*occ,occ,.45); float inside=gl_FrontFacing?1.:.32;
  vec3 light=(vec3(1.,.955,.88)*d1*d1*1.12+vec3(.86,.8,1.)*d2*.2+mix(vec3(.10,.075,.13),vec3(.34,.31,.36),sky)*.62)*mix(.2,1.,occ)*inside;
  vec3 base=lin(cloth)*(.88+k.z*.24+rib*.07); vec3 inkc=ink.a>.001?lin(ink.rgb/ink.a):vec3(0.);
  vec3 c=mix(base,inkc,ink.a)*light;
  float fuzz=pow(1.-nv,3.2); vec3 tone=mix(vec3(.5),lin(cloth)/(max(max(lin(cloth).r,lin(cloth).g),lin(cloth).b)+.001),.55);
  float rim=clamp(dot(n,L3)+.25,0.,1.)*1.5+clamp(dot(n,L4)+.25,0.,1.)*.8;
  c+=(1.-ink.a)*tone*(fuzz*rim*.30+.012*d1+.010*sky)*mix(.25,1.,occ)*inside;
  c+=ink.a*vec3(1.,.86,.55)*pow(clamp(dot(n,normalize(L1+v)),0.,1.),26.)*.10*occ;
  c=c/(1.+max(max(c.r,c.g),c.b)*.12); o=vec4(pow(c,vec3(1./2.2)),1.);
}`;
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
let mesh: Promise<{ v: Uint8Array; i: Uint32Array }> | null = null;
const loadMesh = () => (mesh ||= (async () => {
  const [r] = await Promise.all([fetch("/film/3d/hoodie.bin"), MeshoptDecoder.ready]); if (!r.ok) throw new Error("mesh"); const b = await r.arrayBuffer(), [n, c, a, z] = Array.from(new Uint32Array(b, 0, 4)), v = new Uint8Array(n * 16), i = new Uint8Array(c * 4);
  MeshoptDecoder.decodeVertexBuffer(v, n, 16, new Uint8Array(b, 16, a)); MeshoptDecoder.decodeIndexBuffer(i, c, 4, new Uint8Array(b, 16 + a, z)); return { v, i: new Uint32Array(i.buffer) };
})().catch((e) => { mesh = null; throw e; }));
const art = new Map<string, Promise<HTMLImageElement>>();
const loadArt = (n: string) => { let p = art.get(n); if (!p) { p = new Promise<HTMLImageElement>((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => { art.delete(n); no(new Error(n)); }; m.src = `/film/3d/${n}.webp`; }); art.set(n, p); } return p; };
/** A small tile of brushed fleece: slope in red and green, shade in blue. */
function knit() {
  const S = 256, h = new Float32Array(S * S); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 5200; k++) { let x = rnd() * S, y = rnd() * S, t = rnd() * 6.283; const g = rnd() * .9 + .2; for (let j = 0; j < 11; j++) { h[((y | 0) & 255) * S + ((x | 0) & 255)] += g; x += Math.cos(t); y += Math.sin(t); t += (rnd() - .5) * .7; } }
  const at = (x: number, y: number) => (h[((y + S) & 255) * S + ((x + S) & 255)] * 2 + h[((y + S) & 255) * S + ((x + 1) & 255)] + h[((y + 1) & 255) * S + ((x + S) & 255)]) / 4, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, c = (v: number) => Math.max(0, Math.min(255, v)); d[i] = c(128 + (at(x - 1, y) - at(x + 1, y)) * 46); d[i + 1] = c(128 + (at(x, y - 1) - at(x, y + 1)) * 46); d[i + 2] = c(at(x, y) * 88); d[i + 3] = 255; }
  return d;
}

export type Garment = { dress: (id: number, hex: string) => Promise<void>; turn: (deg: number, now?: boolean) => void; grab: () => void; drag: (dx: number, dy: number) => void; drop: () => void; nudge: (deg: number) => void; angle: () => number; stop: () => void };
/** `onAngle` hears where it is facing, so the buttons can say so. */
export async function garment(c: HTMLCanvasElement, onAngle?: (deg: number) => void, still = false): Promise<Garment> {
  const gl = c.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!gl) throw new Error("no 3d");
  const { v, i } = await loadMesh();
  const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x) || "shader"); return x; };
  const g = gl.createProgram()!; gl.attachShader(g, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(g, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw new Error("link"); gl.useProgram(g);
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
  [[3, gl.SHORT, 0], [2, gl.UNSIGNED_BYTE, 6], [3, gl.BYTE, 8], [2, gl.SHORT, 12]].forEach(([n, t, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, t, true, 16, o); });
  const U = (n: string) => gl.getUniformLocation(g, n), ani = gl.getExtension("EXT_texture_filter_anisotropic");
  const tex = (unit: number, src: HTMLImageElement | Uint8Array | null, size = 1) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); const im = src instanceof HTMLImageElement; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, im); if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, src || new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D); const w = im ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (ani && im) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ani.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
  tex(0, knit(), 256); ["knit", "tf", "tb", "tl", "tr"].forEach((n, k) => { gl.uniform1i(U(n), k); if (k) tex(k, null); });
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  const on: (string | undefined)[] = [], live: (WebGLTexture | null)[] = [], mvp = U("mvp"), rot = U("rot");
  let yaw = 0, goal = 0, pitch = 0, speed = 0, held = false, raf = 0, dead = false, seen = true, ready = false, last = 0, want = 0, said = NaN;
  // Full sharpness whenever it is still. Only a phone that cannot keep up gets lighter frames, and only while it is turning.
  let q = 1, late = 0, drawn = "", since = 0, ran = false;
  const paint = (k = 1) => {
    const r = Math.min(devicePixelRatio || 1, 3) * k, W = Math.max(1, Math.round(c.clientWidth * r)), H = Math.max(1, Math.round(c.clientHeight * r)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), c2 = Math.cos(b), s2 = Math.sin(b), R = [C, S * s2, -S * c2, 0, c2, s2, S, -C * s2, C * c2];
    const D = 7.2, fit = Math.min(H, W / .9), f = (D / 1.06) * (fit / H), n = 3, z = 12, A = (z + n) / (n - z), B = (2 * z * n) / (n - z), px = (f * H) / W;
    gl.uniformMatrix3fv(rot, false, R); gl.uniformMatrix4fv(mvp, false, [px * R[0], f * R[1], A * R[2], -R[2], px * R[3], f * R[4], A * R[5], -R[5], px * R[6], f * R[7], A * R[8], -R[8], 0, 0, B - A * D, D]);
    gl.drawElements(gl.TRIANGLES, i.length, gl.UNSIGNED_INT, 0); if (yaw !== said) { said = yaw; onAngle?.(yaw); }
  };
  const step = (t: number) => { raf = 0; if (dead || !seen || !ready) return; const gap = t - last, dt = Math.min(.05, gap / 1000 || .016); last = t; let more = held;
    if (!held) { if (still) { yaw = goal; pitch = 0; } else { if (Math.abs(speed) > 4) { goal += speed * dt; speed *= Math.exp(-dt * 3.4); more = true; } const e = goal - yaw; yaw = Math.abs(e) < .03 ? goal : yaw + e * (1 - Math.exp(-dt * 4.6)); pitch = Math.abs(pitch) < .03 ? 0 : pitch * Math.exp(-dt * 3); more ||= yaw !== goal || pitch !== 0; } }
    const pose = `${yaw}|${pitch}`, same = pose === drawn; if (!same) since = t; drawn = pose;
    if (ran && !same && gap > 30 && q > .45) { if (++late > 3) { q *= .75; late = 0; } } else if (gap < 22) late = 0;
    paint(more && t - since < 140 ? q : 1); ran = more; if (more) wake(); };
  const wake = () => { if (!raf && !dead && seen) raf = requestAnimationFrame(step); };
  const ro = new ResizeObserver(wake); ro.observe(c); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); io.observe(c); const lost = (e: Event) => { e.preventDefault(); c.dispatchEvent(new Event("vx:lost")); }; c.addEventListener("webglcontextlost", lost);
  return {
    async dress(id, hex) {
      const p: Prints | undefined = printsOf(id); if (!p) throw new Error("no artwork"); const my = ++want, names = [p.front, p.back, p.left, p.right], ims = await Promise.all(names.map((n) => (n ? loadArt(n) : null))); if (dead || my !== want) return;
      ims.forEach((m, k) => { if (on[k] === names[k]) return; gl.deleteTexture(live[k] || null); live[k] = tex(k + 1, m); on[k] = names[k]; });
      gl.uniform4f(U("has"), +!!p.front, +!!p.back, +!!p.left, +!!p.right); gl.uniform1f(U("rasp"), ims[3] ? ims[3].naturalHeight / ims[3].naturalWidth : 3); gl.uniform1f(U("asp"), ims[1] ? ims[1].naturalHeight / ims[1].naturalWidth : 1); gl.uniform3fv(U("cloth"), hexRgb(hex)); ready = true; paint(); wake();
    },
    turn(deg, now) { speed = 0; const near = goal + (((deg - goal) % 360) + 540) % 360 - 180; goal = near; if (now) yaw = near; wake(); },
    grab() { held = true; speed = 0; goal = yaw; last = performance.now(); wake(); },
    drag(dx, dy) { const t = performance.now(), d = dx * (300 / Math.max(280, Math.min(620, c.clientWidth))) * .8; yaw += d; goal = yaw; pitch = Math.max(-14, Math.min(14, pitch + dy * .08)); const s = d / Math.max(.008, (t - moved) / 1000); speed = speed * .6 + Math.max(-420, Math.min(420, s)) * .4; moved = t; wake(); },
    drop() { held = false; if (still || performance.now() - moved > 90) speed = 0; wake(); },
    nudge(d) { speed = 0; goal += d; wake(); },
    angle: () => yaw,
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); c.removeEventListener("webglcontextlost", lost); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
let moved = 0;
