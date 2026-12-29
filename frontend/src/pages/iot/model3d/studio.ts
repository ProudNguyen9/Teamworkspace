// Bộ dựng ảnh: khi đang thao tác thì vẽ nhanh một lượt; đứng yên thì cộng dồn nhiều lượt sáng
// (mặt trời có bề rộng, ánh trời từ mọi hướng, ống kính có khẩu độ) như máy ảnh phơi sáng thật.
import * as THREE from 'three'

/** Bộ đèn của cảnh, do `Lights` gắn vào `scene.userData.rig`. */
export interface Rig {
  sun: THREE.DirectionalLight; sky: THREE.DirectionalLight; hemi: THREE.HemisphereLight
  /** hướng nắng, cường độ nắng, ánh trời (rọi từ một mặt ngang) và phản chiếu môi trường */
  dir: THREE.Vector3; sunI: number; skyI: number; skyC: THREE.Color; envI: number
}
/** Khói, khí: lưới nồng độ 3D (kênh R = khói, G = ga) phủ hộp `o`..`o+size`. */
export interface Haze { tex: THREE.Data3DTexture; o: THREE.Vector3; size: THREE.Vector3; fire: THREE.Vector4; sun: number; t: number }
const FAR = 110
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (frag: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `precision highp float; varying vec2 vUv;\n${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra })

const AO = `uniform sampler2D tD; uniform vec2 px; uniform mat4 inv; uniform float R, pr;
vec3 at(vec2 u){ vec4 p = inv * vec4(vec3(u, texture2D(tD, u).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  float z = texture2D(tD, vUv).x; if (z > 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = at(vUv), r = at(vUv + vec2(px.x, 0.0)) - p, l = p - at(vUv - vec2(px.x, 0.0)), t = at(vUv + vec2(0.0, px.y)) - p, b = p - at(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, s = 0.0, rad = min(0.35, R * pr / -p.z);
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0, a = a0 + float(i) * 2.39996;
    vec3 v = at(vUv + vec2(cos(a), sin(a) ) * vec2(px.x / px.y, 1.0) * sqrt(k) * rad) - p; float d = dot(v, v);
    s += max(0.0, dot(v, n) - 0.012 * -p.z * 0.1) / (d + 0.12) * max(0.0, 1.0 - d / (R * R));
  }
  gl_FragColor = vec4(clamp(1.0 - s * 0.34, 0.0, 1.0), -p.z, 0.0, 1.0);
}`
const SMOKE = `uniform sampler2D tD; uniform mat4 inv, cam; uniform highp sampler3D vol; uniform vec3 o, size, eye; uniform vec4 fire; uniform float t, sun;
float hs(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec4 q = inv * vec4(vec3(vUv, texture2D(tD, vUv).x) * 2.0 - 1.0, 1.0); vec3 e = (cam * vec4(q.xyz / q.w, 1.0)).xyz, d = e - eye; float far = length(d); d /= far;
  vec3 a = (o - eye) / d, b = (o + size - eye) / d, lo = min(a, b), hi = max(a, b);
  float t0 = max(0.0, max(lo.x, max(lo.y, lo.z))), t1 = min(far, min(hi.x, min(hi.y, hi.z)));
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); if (t1 <= t0) return;
  ivec3 dim = textureSize(vol, 0); float st = (t1 - t0) / 44.0, T = 1.0, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 L = vec3(0.0);
  for (int i = 0; i < 44; i++) {
    vec3 p = eye + d * (t0 + (float(i) + jit) * st), u = ((p - o) / size).xzy;
    // ô trống hẳn (tường, bên kia tường) thì không vẽ, tránh khói lem qua vách
    vec2 raw = texelFetch(vol, clamp(ivec3(u * vec3(dim)), ivec3(0), dim - 1), 0).rg, c = texture(vol, u).rg * step(0.004, raw);
    if (c.r + c.g < 0.004) continue;
    float n = ns(p * 0.42 - vec3(0.0, t * 1.5, t * 0.3)) * 0.6 + ns(p * 1.05 - vec3(t * 0.4, t * 2.4, 0.0)) * 0.4, k = smoothstep(0.12, 0.95, n + c.r * 0.35);
    float s = c.r / (c.r + 0.35), dens = s * k * 0.95 + c.g / (c.g + 0.5) * (0.3 + 0.7 * k) * 0.11; if (dens <= 0.0) continue;
    vec3 v = p - fire.xyz; float glow = fire.w / (1.0 + dot(v, v) * 0.03);
    vec3 col = mix(vec3(0.72, 0.86, 0.8) * (0.1 + sun * 0.9), mix(vec3(0.2, 0.195, 0.19), vec3(0.055), c.r * 0.7) * (0.08 + sun * 0.95) + vec3(1.0, 0.34, 0.08) * glow * 0.9, clamp(c.r * 14.0, 0.0, 1.0));
    float A = 1.0 - exp(-dens * st); L += T * A * col; T *= 1.0 - A; if (T < 0.02) break;
  }
  gl_FragColor = vec4(L, T);
}`
const AOBLUR = `uniform sampler2D tA; uniform vec2 px;
void main(){ vec2 c = texture2D(tA, vUv).xy; float s = 0.0, w = 0.0;
  for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 q = texture2D(tA, vUv + (vec2(float(i), float(j)) + 0.5) * px).xy; float k = exp(-abs(q.y - c.y) * 1.6); s += q.x * k; w += k; }
  gl_FragColor = vec4(w > 0.001 ? s / w : c.x, c.y, 0.0, 1.0); }`
const BRIGHT = `uniform sampler2D tA; uniform vec2 px;
void main(){ vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(tA, vUv + (vec2(float(i % 2), float(i / 2)) - 0.5) * px).rgb, vec3(12.0)); float l = max(c.r, max(c.g, c.b)); s += c * max(0.0, l - 1.5) / max(l, 0.001); }
  gl_FragColor = vec4(s * 0.25, 1.0); }`
const GAUSS = `uniform sampler2D tA; uniform vec2 dir;
void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 22.0); s += texture2D(tA, vUv + dir * float(i)).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`
const FINAL = `uniform sampler2D tA, tB, tO, tG, tS; uniform float hz; uniform float k, ao, expo; uniform vec2 res;
vec3 agx(vec3 v){
  const mat3 A = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
  const mat3 B = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
  const mat3 S = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956), T = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
  v = clamp((log2(max(A * (S * v), 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = l + (pow(max(v, 0.0), vec3(1.22)) * 1.06 - l) * 1.24;
  return clamp(T * pow(max(B * v, 0.0), vec3(2.2)), 0.0, 1.0);
}
void main(){
  vec4 a = texture2D(tA, vUv); a.rgb *= mix(vec3(1.0), pow(vec3(texture2D(tO, vUv).x), vec3(0.92, 1.0, 1.08)), ao);
  if (hz > 0.5) { vec4 s = texture2D(tS, vUv); a.rgb = a.rgb * s.a + s.rgb; }
  vec3 c = mix(a.rgb, texture2D(tB, vUv).rgb, k) + texture2D(tG, vUv).rgb * 0.2;
  vec2 q = (vUv - 0.5) * vec2(min(1.6, res.x / res.y), 1.0); c *= expo * (1.0 - 0.32 * smoothstep(0.2, 1.1, dot(q, q) * 1.6));
  c = agx(c); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012, 1.0);
}`
/** Dãy số rải đều (Halton) để mỗi lượt lấy một hướng khác nhau. */
const hal = (i: number, b: number) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b) } return r }

export class Studio {
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private stage = new THREE.Scene()
  private w = 0; private h = 0; private n = 0; private shade = 0
  private live: THREE.WebGLRenderTarget; private one: THREE.WebGLRenderTarget; private sum: THREE.WebGLRenderTarget
  private half: THREE.WebGLRenderTarget[]; private glow: THREE.WebGLRenderTarget[]
  private ao = pass(AO, { tD: { value: null }, px: { value: new THREE.Vector2() }, inv: { value: new THREE.Matrix4() }, R: { value: 3.4 }, pr: { value: 1 } })
  private blur = pass(AOBLUR, { tA: { value: null }, px: { value: new THREE.Vector2() } })
  private smoke = pass(SMOKE, { tD: { value: null }, inv: { value: new THREE.Matrix4() }, cam: { value: new THREE.Matrix4() }, vol: { value: null }, o: { value: new THREE.Vector3() }, size: { value: new THREE.Vector3() }, eye: { value: new THREE.Vector3() }, fire: { value: new THREE.Vector4() }, t: { value: 0 }, sun: { value: 1 } })
  private bright = pass(BRIGHT, { tA: { value: null }, px: { value: new THREE.Vector2() } })
  private gauss = pass(GAUSS, { tA: { value: null }, dir: { value: new THREE.Vector2() } })
  private add = pass('uniform sampler2D tA; uniform float a; void main(){ gl_FragColor = vec4(min(texture2D(tA, vUv).rgb, vec3(24.0)), a); }', { tA: { value: null }, a: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  private final = pass(FINAL, { tA: { value: null }, tB: { value: null }, tO: { value: null }, tG: { value: null }, tS: { value: null }, hz: { value: 0 }, k: { value: 0 }, ao: { value: 1 }, expo: { value: 1.18 }, res: { value: new THREE.Vector2(1, 1) } })
  private fog: THREE.WebGLRenderTarget | null = null
  private gl: THREE.WebGLRenderer
  constructor(gl: THREE.WebGLRenderer) {
    this.gl = gl
    this.quad.frustumCulled = false; this.stage.add(this.quad)
    const rt = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o })
    this.live = rt({ depthBuffer: true, samples: 2, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }); this.one = rt({ depthBuffer: true }); this.sum = rt()
    this.half = [rt(), rt()]; this.glow = [rt(), rt()]
  }
  private fit() {
    const s = this.gl.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, s.x), h = Math.max(2, s.y)
    if (w === this.w && h === this.h) return
    this.w = w; this.h = h
    for (const t of [this.live, this.one, this.sum]) t.setSize(w, h)
    for (const t of this.half) t.setSize(w >> 1, h >> 1)
    for (const t of this.glow) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2))
    this.final.uniforms.res.value.set(w, h)
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    const { gl } = this, auto = gl.autoClear
    this.quad.material = m; gl.autoClear = false; gl.setRenderTarget(to); gl.render(this.stage, this.cam0); gl.autoClear = auto
  }
  private show(src: THREE.WebGLRenderTarget, k: number, out: THREE.WebGLRenderTarget | null = null) {
    const [g0, g1] = this.glow, b = this.bright.uniforms, g = this.gauss.uniforms, f = this.final.uniforms
    b.tA.value = src.texture; b.px.value.set(2 / this.w, 2 / this.h); this.run(this.bright, g0)
    for (const s of [1, 2.6]) { g.tA.value = g0.texture; g.dir.value.set(s / g0.width, 0); this.run(this.gauss, g1); g.tA.value = g1.texture; g.dir.value.set(0, s / g0.height); this.run(this.gauss, g0) }
    f.tA.value = this.live.texture; f.tB.value = this.sum.texture; f.tO.value = this.half[1].texture; f.tG.value = g0.texture; f.k.value = k
    this.run(this.final, out)
  }
  /** Vẽ nhanh một lượt: bóng đơn + bóng khe góc tính từ chiều sâu. */
  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.fit(); this.n = 0
    this.final.uniforms.expo.value = 1.18 * (scene.userData.expo ?? 1)   // mắt người tự quen với phòng tối
    const rig = scene.userData.rig as Rig | undefined, { gl } = this
    if (rig) {
      rig.sun.position.copy(rig.dir).multiplyScalar(FAR); rig.sun.intensity = rig.sunI
      rig.sky.intensity = 0; rig.sky.shadow.autoUpdate = false
      // vận hành / đi bộ: bóng nắng chỉ vẽ lại vài lần mỗi giây để giữ khung hình mượt
      const t = performance.now(), fresh = !(scene.userData.walk || scene.userData.operate) || t - this.shade > 180
      rig.sun.shadow.autoUpdate = fresh
      if (fresh) this.shade = t
      rig.hemi.intensity = rig.skyI; scene.environmentIntensity = rig.envI
    }
    gl.setRenderTarget(this.live); gl.render(scene, camera)
    const a = this.ao.uniforms, b = this.blur.uniforms
    a.tD.value = this.live.depthTexture; a.px.value.set(1 / (this.w >> 1), 1 / (this.h >> 1)); a.inv.value.copy(camera.projectionMatrixInverse); a.pr.value = camera.projectionMatrix.elements[5] / 2
    this.run(this.ao, this.half[0])
    b.tA.value = this.half[0].texture; b.px.value.copy(a.px.value); this.run(this.blur, this.half[1])
    const hz = scene.userData.haze as Haze | undefined, f = this.final.uniforms
    f.hz.value = hz ? 1 : 0
    if (hz) {
      const u = this.smoke.uniforms
      this.fog ??= new THREE.WebGLRenderTarget(this.w >> 1, this.h >> 1, { type: THREE.HalfFloatType, depthBuffer: false }); this.fog.setSize(this.w >> 1, this.h >> 1)
      u.tD.value = this.live.depthTexture; u.inv.value.copy(camera.projectionMatrixInverse); u.cam.value.copy(camera.matrixWorld); u.eye.value.setFromMatrixPosition(camera.matrixWorld)
      u.vol.value = hz.tex; u.o.value.copy(hz.o); u.size.value.copy(hz.size); u.fire.value.copy(hz.fire); u.t.value = hz.t; u.sun.value = hz.sun
      this.run(this.smoke, this.fog); f.tS.value = this.fog.texture
    }
    this.show(this.live, 0); gl.setRenderTarget(null)
  }
  /** Thêm một lượt phơi sáng; `focus` = điểm lấy nét, `total` = số lượt dự kiến. */
  expose(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: THREE.Vector3, total: number, show = true) {
    const rig = scene.userData.rig as Rig | undefined, { gl } = this, i = this.n++
    if (!rig) return
    rig.sun.shadow.autoUpdate = true; this.shade = 0
    const r = Math.sqrt(hal(i, 2)), a = hal(i, 3) * Math.PI * 2, right = new THREE.Vector3(0, 1, 0).cross(rig.dir).normalize(), up = rig.dir.clone().cross(right)
    rig.sun.position.copy(rig.dir).addScaledVector(right, Math.cos(a) * r * 0.034).addScaledVector(up, Math.sin(a) * r * 0.034).multiplyScalar(FAR)
    const y = 0.05 + 0.95 * hal(i, 5), q = Math.sqrt(1 - y * y), b = hal(i, 7) * Math.PI * 2
    rig.sky.position.set(Math.cos(b) * q, y, Math.sin(b) * q).multiplyScalar(FAR)
    // một nửa ánh sáng môi trường chuyển thành ánh trời có bóng, phần còn lại là sáng dội
    rig.sky.color.copy(rig.skyC); rig.sky.intensity = rig.skyI * 1.3 + rig.envI * 1.5; rig.sky.castShadow = true; rig.sky.shadow.autoUpdate = true
    rig.hemi.intensity = rig.skyI * 0.3; scene.environmentIntensity = rig.envI * 0.5
    const c = camera.clone(), dist = camera.position.distanceTo(focus), lens = Math.sqrt(hal(i, 11)) * dist * 0.0026, t = hal(i, 13) * Math.PI * 2
    c.position.add(new THREE.Vector3(Math.cos(t) * lens, Math.sin(t) * lens, 0).applyQuaternion(camera.quaternion)); c.lookAt(focus)
    c.setViewOffset(this.w, this.h, hal(i, 2) - 0.5, hal(i, 3) - 0.5, this.w, this.h); c.updateMatrixWorld()
    gl.setRenderTarget(this.one); gl.render(scene, c)
    this.add.uniforms.tA.value = this.one.texture; this.add.uniforms.a.value = 1 / (i + 1); this.run(this.add, this.sum)
    if (show) { const k = Math.min(1, this.n / Math.min(total, 14)); this.show(this.sum, k * k * (3 - 2 * k)) }
    gl.setRenderTarget(null)
    // trả đèn về trạng thái thường để lượt vẽ khác không bị ảnh hưởng
    rig.sky.intensity = 0; rig.sky.castShadow = false; rig.hemi.intensity = rig.skyI; scene.environmentIntensity = rig.envI; rig.sun.position.copy(rig.dir).multiplyScalar(FAR)
  }
  /** Ảnh tĩnh phơi đủ `total` lượt trong một lần gọi. */
  still(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: THREE.Vector3, total: number) {
    this.draw(scene, camera)
    for (let i = 0; i < total; i++) this.expose(scene, camera, focus, 1, i === total - 1)
  }
  get count() { return this.n }
  dispose() { for (const t of [this.live, this.one, this.sum, ...this.half, ...this.glow]) t.dispose(); for (const m of [this.ao, this.blur, this.bright, this.gauss, this.add, this.final, this.smoke]) m.dispose(); this.fog?.dispose(); this.live.depthTexture?.dispose(); this.quad.geometry.dispose() }
}
