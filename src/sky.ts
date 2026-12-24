import * as T from 'three'
import type { Env, Piece } from './shared'
import { height, water, walkingSurface, noise, random, mix } from './land'
import type { Resource } from './island'
const fragment = `
uniform float tm,day,rain,cloud,den;
uniform sampler2D grain;
uniform vec3 sun,horizon;
varying vec3 wp;
float n(vec2 p){return texture2D(grain,p).r;}
float starHash(vec2 p){
  vec3 q=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+17.19);
  return fract((q.x+q.y)*q.z);
}
vec3 night(vec3 d){
  // Stereographic projection keeps pinpoints round, including directly overhead.
  vec2 u=126.*d.xz/(1.+max(0.,d.y));
  vec2 cell=floor(u);
  float v=starHash(cell);
  vec2 shift=vec2(starHash(cell+53.7),starHash(cell+3.15));
  vec2 f=fract(u)-.18-.64*shift;
  float core=exp(-dot(f,f)*(460.-v*347.));
  float twinkle=.87+.13*sin(tm*2.3+shift.y*435.);
  vec3 hot=mix(vec3(.64,.78,1.),vec3(1.,.83,.6),shift.x);
  float band=dot(d,normalize(vec3(.86,.37,-.73)));
  float milk=exp(-19.*band*band)*n(u*.004)*n(u*.021);
  vec3 stars=hot*twinkle*core*smoothstep(.884,.981,v)*1.36;
  return (stars+milk*vec3(.058,.075,.144))*smoothstep(.021,.22,d.y)*(1.-smoothstep(.01,.45,day))*(1.-cloud);
}
vec3 heavens(vec3 d){
  float dotSun=max(0.,dot(d,sun));
  float h=max(0.,d.y);
  vec3 upper=mix(vec3(.008,.014,.045),vec3(.034,.204,.423),day);
  upper=mix(upper,horizon,cloud*.69);
  vec3 color=mix(horizon,upper,1.-exp(-h*3.2));
  float moon=dot(-sun,d);
  color+=vec3(.78,.86,1.)*(smoothstep(.99979,.99982,moon)*(.8+.6*n(d.xy*4.7))+.12*pow(max(0.,moon),164.));
  vec2 u=d.xz/(h+.085);
  if(day<.45&&d.y>.02)color+=night(d);
  color+=vec3(1.,.71,.39)*(.29*pow(dotSun,5.)+.52*pow(dotSun,25.)+1.4*pow(dotSun,244.)+6.*smoothstep(.99981,.99986,dotSun))*(1.-rain);
  vec2 q=.093*u+vec2(0.,tm*.0018);
  float cover=n(q)*.54+n(q*2.24)*.27+n(q*5.8)*.13+n(q*13.)*.06;
  float alpha=smoothstep(.508,.68,cover+cloud*.34)*smoothstep(.025,.22,h);
  vec3 lit=mix(horizon*1.04,vec3(1.6,1.49,1.35),day*.8*(1.-rain*.74));
  return mix(color,lit*(1.39-cover)+vec3(.72,.5,.26)*pow(dotSun,9.),alpha*.96);
}
`
export class Sky {
  sun = new T.DirectionalLight()
  hemi = new T.HemisphereLight()
  fog = new T.FogExp2(0xafd6eb, 0.009)
  group = new T.Group()
  grain: T.DataTexture
  sky: T.Mesh
  ground: T.MeshStandardMaterial
  ocean: T.ShaderMaterial
  droplets: T.LineSegments
  splashes: T.Points
  suspended: T.Points
  rainTop?: (x: number, z: number, y: number) => number
  private rainEnd = new Float32Array(900)
  private splashLife = new Float32Array(140)
  private impacts = new Float32Array(140 * 4)
  private indoor = false
  private center = new T.Vector2()
  private occlusion = new T.DataTexture(new Uint8Array(384 * 384), 384, 384, T.RedFormat)
  private ridge = new T.DataTexture(new Uint8Array(192 * 2), 192, 1, T.RGFormat)
  private ringIndex = 0
  u = {
    wakes: { value: Array.from({ length: 5 }, () => new T.Vector4(0, 0, -5, 0)) },
    wakeUntil: { value: -1 },
    tm: { value: 0 },
    day: { value: 1 },
    rain: { value: 0 },
    cloud: { value: 0 },
    den: { value: 0.01 },
    grain: { value: null as null | T.Texture },
    sun: { value: new T.Vector3() },
    horizon: { value: new T.Color() },
    ridge: { value: this.ridge },
  }
  constructor() {
    const a = new Uint8Array(512 * 512 * 4),
      rng = random(352)
    // 将噪声的四个平移副本混合成无缝纹理，避免岸边出现跨区块断线。
    function tile(u: number, v: number, f: number) {
      const x = u / f,
        z = v / f,
        t = 512 / f
      return mix(
        mix(noise(x, z), noise(x - t, z), u / 512),
        mix(noise(x, z - t), noise(x - t, z - t), u / 512),
        v / 512
      )
    }
    for (let i = 0; i < a.length; i += 4) {
      const u = (i / 4) % 512,
        v = i >> 11
      a[i] = Math.min(255, Math.max(0, 128 + 151 * tile(u, v, 26)))
      a[i + 1] = rng() * 255
      a[i + 2] = 128 + tile(u, v, 8) * 51 + tile(u, v, 3) * 33 + 68 * (rng() - 0.5)
      a[i + 3] = rng() * 255
    }
    this.grain = new T.DataTexture(a, 512, 512)
    Object.assign(this.grain, {
      generateMipmaps: true,
      minFilter: T.LinearMipMapLinearFilter,
      magFilter: T.LinearFilter,
      wrapS: T.RepeatWrapping,
      wrapT: T.RepeatWrapping,
    })
    this.grain.needsUpdate = true
    this.u.grain.value = this.grain
    this.occlusion.magFilter = T.LinearFilter
    this.occlusion.minFilter = T.LinearFilter
    this.ridge.magFilter = T.LinearFilter
    this.ridge.minFilter = T.LinearFilter
    this.ridge.wrapS = T.RepeatWrapping
    this.ground = new T.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: this.grain,
      bumpScale: 0.029,
      roughness: 0.94,
    })
    this.ground.onBeforeCompile = (s) => {
      s.uniforms.grain = this.u.grain
      s.uniforms.halo = { value: this.occlusion }
      s.uniforms.centerXZ = { value: this.center }
      s.uniforms.wetness = this.u.rain
      s.vertexShader =
        'varying vec3 rockCoord;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        rockCoord=vec3(position.y,position.x+position.z*.66,1.-smoothstep(.62,.94,normal.y));
      `
        )
      s.fragmentShader =
        'varying vec3 rockCoord;uniform sampler2D grain,halo;uniform vec2 centerXZ;uniform float wetness;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 uvG=vBumpMapUv;
        vec4 grit=texture2D(grain,uvG);
        vec4 mottling=texture2D(grain,uvG*.136);
        vec4 speck=texture2D(grain,mat2(.78,.63,-.63,.78)*uvG*2.7);
        float ao=texture2D(halo,(uvG/.28-centerXZ)/24.+.5).r;
        float ripples=sin((uvG.x*.91+uvG.y*.28)*118.+mottling.r*17.+grit.r*1.8);
        float nearLayer=1.-smoothstep(3.,14.,length(vViewPosition));
        float sand=smoothstep(.26,.58,diffuseColor.r);
        diffuseColor.rgb*=1.+(grit.b-.5)*.83+(speck.g-.5)*.55+(mottling.r-.5)*.32+(grit.r-.5)*.21+(speck.b-.5)*.48;
        diffuseColor.rgb*=1.+.052*ripples*nearLayer*sand;
        diffuseColor.rgb*=1.-.43*smoothstep(.87,1.,grit.b*.52+speck.g*.79);
        diffuseColor.rgb*=1.-.89*ao;
        diffuseColor.rgb*=1.-wetness*.24;
        if(rockCoord.z>.01){
          vec2 cliff=mat2(.975,.22,-.22,.975)*rockCoord.xy*vec2(.018,.01);
          cliff+=(mottling.rb-.5)*.062+(grit.rb-.5)*.008;
          vec3 strata=texture2D(grain,cliff).rgb;
          float seam=abs(.74*strata.r+.26*strata.b-.51);
          float fissure=.21*(1.-smoothstep(.01,.13,seam))+.16*(1.-smoothstep(.015,.027,abs(grit.r-.38)));
          diffuseColor.rgb*=1.+rockCoord.z*((strata.b-.5)*1.22+(strata.r-.5)*.51-fissure);
          diffuseColor.rgb+=rockCoord.z*vec3(.018,.011,.007)*smoothstep(.66,.82,strata.r);
        }
      `
        )
    }
    const vertexShader = `varying vec3 wp;varying float depthWater;
      void main(){wp=(modelMatrix*vec4(position,1.)).xyz;depthWater=uv.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`
    const finish = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
    this.sky = new T.Mesh(
      new T.SphereGeometry(1, 32, 24),
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader,
        fragmentShader:
          fragment +
          `
      void main(){gl_FragColor=vec4(heavens(normalize(wp-cameraPosition)),1.);
    ` +
          finish,
        side: T.BackSide,
        depthWrite: false,
      })
    )
    this.sky.renderOrder = 40
    this.ocean = new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader,
      side: T.DoubleSide,
      transparent: true,
      fragmentShader:
        fragment +
        `
      varying float depthWater;
      uniform sampler2D ridge;
      uniform vec4 wakes[5];
      uniform float wakeUntil;
      void main(){
        vec3 v=wp-cameraPosition,d=normalize(v);
        vec2 u=wp.xz*vec2(.042,.095);
        vec2 flow=mat2(.81,.59,-.59,.81)*u;
        float h=n(u+tm*.012)+n(flow*1.9-tm*.008)*.48;
        float l=n(flow*2.42+tm*.024)+n(u*4.51-tm*.027)*.47;
        float chop=texture2D(grain,u*3.21+tm*.025).b-.5;
        vec2 wave=vec2(h-.74,l-.74)+vec2(chop,texture2D(grain,flow*1.53+tm*.035).b-.5)*.88;
        if(rain>.015&&length(v)<26.){
          vec2 cell=wp.xz*3.8, point=fract(cell)-.5;
          float phase=fract(tm*2.37+texture2D(grain,(floor(cell)+.5)/512.).g);
          float radius=length(point);
          float impulse=sin((radius-phase*.41)*84.)*(1.-phase)*exp(-abs(radius-phase*.41)*33.);
          wave+=point*impulse*rain*2.5;
        }
        float bubbles=0.;
        if (tm < wakeUntil && dot(v,v)<130.) {
          for(int i=0; i<5;i++){
            vec4 hit=wakes[i];
            float age = tm-hit.z;
            if(age<0. || age>1.85)continue;
            vec2 delta=wp.xz-hit.xy;
            float r=length(delta);
            float offset=r-(.09+age*1.14);
            float fade=hit.w*(1.-smoothstep(.02,1.85,age));
            float peak=fade*exp(-abs(offset)*6.7);
            wave+=delta/(r+.045)*peak*sin(offset*27.)*1.62;
            bubbles+=peak*(.16+chop*.23)*smoothstep(.15,.94,cos(offset*27.));
          }
        }
        vec3 normal=normalize(vec3(wave.x,5.1-rain*1.9,wave.y));
        vec3 r=reflect(d,normal);
        float fresnel=.08+.92*pow(1.-abs(dot(normal,d)),4.);
        vec3 base=mix(vec3(.068,.35,.294),vec3(.009,.079,.118),smoothstep(0.,3.8,depthWater))*(day+.106);
        vec2 silhouette=texture2D(ridge,vec2(.5+atan(r.z,r.x)/6.283185,.5)).rg;
        float hillShade=1.-smoothstep(silhouette.r-.017,silhouette.r+.045,r.y);
        hillShade*=smoothstep(.01,.12,silhouette.r);
        vec3 reflected=mix(heavens(r),mix(vec3(.049,.12,.102)*(day+.16),horizon,.79*silhouette.g),hillShade);
        base=mix(base,reflected,fresnel*.7);
        base+=pow(max(0.,dot(sun,r)),860.)*vec3(2.9,1.9,1.1);
        float surge=.097*sin(tm*1.43+wp.z*.8+wp.x*.58)+chop*.24;
        float band=abs(depthWater-.14-surge);
        float foam=bubbles+(1.-smoothstep(.01,.2,band))*smoothstep(.37,.91,h+chop*1.5);
        foam+=.4*(1.-smoothstep(.015,.125,abs(depthWater-.54-surge)))*smoothstep(.74,.98,l+chop);
        float dist=den*length(v);
        float fade=smoothstep(.0,.15,depthWater);
        gl_FragColor=vec4(mix(base+foam*.64*(day+.23),horizon,1.-exp(-dist*dist)),fade*(.49+.51*smoothstep(0.,1.5,depthWater)+foam));
    ` +
        finish,
    })
    const g = new T.BufferGeometry(),
      pos = new Float32Array(900 * 6)
    for (let i = 0; i < pos.length; i += 6) {
      pos[i] = rng() * 18 - 9
      pos[i + 1] = rng() * 14 - 5
      pos[i + 2] = rng() * 18 - 9
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    this.droplets = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color: 0xc7e2ed, transparent: true, opacity: 0.32, depthWrite: false })
    )
    this.droplets.frustumCulled = false
    const splat = new T.BufferGeometry()
    splat.setAttribute('position', new T.BufferAttribute(new Float32Array(140 * 5 * 3), 3))
    splat.setAttribute('color', new T.BufferAttribute(new Float32Array(140 * 5 * 4), 4))
    const glints = new T.PointsMaterial({
      color: 0xe1f7ff,
      size: 0.016,
      transparent: true,
      vertexColors: true,
      opacity: 0.5,
      depthWrite: false,
    })
    glints.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        diffuseColor.a*=1.-smoothstep(.14,.51,length(gl_PointCoord-.5));
      `
      )
    }
    this.splashes = new T.Points(splat, glints)
    this.splashes.frustumCulled = false
    const waterDust = new T.BufferGeometry()
    waterDust.setAttribute(
      'position',
      new T.BufferAttribute(
        Float32Array.from({ length: 560 * 3 }, () => rng() * 14),
        3
      )
    )
    this.suspended = new T.Points(
      waterDust,
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float tm,day;varying float alpha;
        void main(){
          vec3 p=position-cameraPosition+vec3(.024*tm+sin(position.y+tm*.29)*.17,tm*(.054+.009*position.x),.05*tm);
          p=mod(p,14.)-7.;
          vec4 v=viewMatrix*vec4(p+cameraPosition,1.);
          gl_Position=projectionMatrix*v;
          gl_PointSize=clamp((3.9+position.y*.5)/max(.1,-v.z),1.,7.);
          alpha=(1.-smoothstep(3.5,7.,length(p)))*smoothstep(.24,1.65,length(p))*(.16+day*.4);
        }`,
        fragmentShader: `varying float alpha;
        void main(){
          float r=length(gl_PointCoord-.5)*2.;
          gl_FragColor=vec4(.73,.89,.87,alpha*(1.-smoothstep(.1,1.,r)));
        }`,
      })
    )
    this.suspended.frustumCulled = false
    this.group.add(this.suspended, this.droplets, this.splashes, this.sky, this.sun, this.sun.target, this.hemi)
    Object.assign(this.sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 0.1, far: 182 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.bias = -0.00009
    this.sun.shadow.normalBias = 0.026
  }
  // 按玩家所在位置烘焙近景接触阴影。采集、区块更新时刷新，不需要全屏后处理。
  contact(
    p: T.Vector3,
    nodes: (Resource & { scale: number; angle: number; r: number })[],
    buildings: Piece[] = []
  ) {
    const data = this.occlusion.image.data as Uint8Array
    data.fill(0)
    this.center.set(p.x, p.z)
    for (const r of nodes) {
      if (!r.hp) continue
      const stick = r.kind === 'branch',
        s = r.scale
      const x = (r.x - p.x) * 16 + 192,
        z = (r.z - p.z) * 16 + 192
      const width =
        (r.r ? Math.max(r.r * 1.28, 0.84) : stick ? 0.61 : r.kind === 'berry' ? 0.64 : 0.31) * s * 16
      const depth = stick ? 1.44 : width * 0.93
      const a = Math.cos(r.angle - 0.13),
        b = Math.sin(r.angle - 0.13)
      const radius = width * 1.48
      for (let j = Math.max(1, Math.floor(z - radius)); j <= Math.min(382, z + radius); j++) {
        for (let i = Math.max(1, Math.floor(x - radius)); i <= Math.min(382, x + radius); i++) {
          const u = ((i - x) * a - (j - z) * b) / width,
            v = ((i - x) * b + (j - z) * a) / depth
          const value = Math.max(0, 1 - (u * u + v * v) * 0.54)
          data[j * 384 + i] = Math.max(data[j * 384 + i], 238 * value * value)
        }
      }
    }
    for (const q of buildings) {
      if (Math.abs(q.x - p.x) > 15 || Math.abs(q.z - p.z) > 15) continue
      const base = q.kind === 'foundation' || q.kind === 'platform',
        round = q.kind === 'fire' || q.kind === 'furnace' || q.kind === 'pot'
      const dims = base
        ? [1.55, 1.55]
        : round
          ? [0.63, 0.63]
          : q.kind === 'farm'
            ? [0.94, 0.94]
            : q.kind === 'bench' || q.kind === 'bed'
              ? [0.92, 0.43]
              : q.kind === 'chest' || q.kind === 'cache'
                ? [0.58, 0.32]
                : q.kind === 'note'
                  ? [0.3, 0.29]
                  : null
      if (!dims || q.y > height(q.x, q.z) + 1.2) continue
      const side = Math.abs(Math.sin(q.rot)) > 0.5
      const w = dims[side ? 1 : 0] * 16,
        h = dims[side ? 0 : 1] * 16
      const x = (q.x - p.x) * 16 + 192,
        z = (q.z - p.z) * 16 + 192
      for (let j = Math.max(1, Math.floor(z - h - 10)); j <= Math.min(382, z + h + 10); j++)
        for (let i = Math.max(1, Math.floor(x - w - 10)); i <= Math.min(382, x + w + 10); i++) {
          const d = round ? Math.hypot(i - x, j - z) - w : Math.max(Math.abs(i - x) - w, Math.abs(j - z) - h)
          data[j * 384 + i] = Math.max(
            data[j * 384 + i],
            (base ? 219 : 175) * Math.exp(-Math.max(0, d + 1) * 0.44)
          )
        }
    }
    this.occlusion.needsUpdate = true
    // 以水面为基准在 192 个方向采样山脊，低频更新近似倒影，无需第二次渲染场景。
    const horizon = this.ridge.image.data as Uint8Array,
      surface = water(p.x, p.z)
    for (let i = 0; i < 192; i++) {
      const a = ((i + 0.5) / 192 - 0.5) * Math.PI * 2,
        x = Math.cos(a),
        z = Math.sin(a)
      let peak = 0,
        depth = 0
      for (let d = 10; d < 271; d *= 1.17) {
        const y = height(p.x + x * d, p.z + z * d) - surface
        const slope = y / d
        if (slope > peak) {
          peak = slope
          depth = d
        }
      }
      horizon[2 * i] = (255 * peak) / Math.sqrt(1 + peak * peak)
      horizon[2 * i + 1] = Math.min(255, depth * 1.36)
    }
    this.ridge.needsUpdate = true
  }
  release() {
    this.occlusion.dispose()
    this.ridge.dispose()
    this.suspended.geometry.dispose()
    ;(this.suspended.material as T.Material).dispose()
    this.splashes.geometry.dispose()
    ;(this.splashes.material as T.Material).dispose()
  }
  ripple(x: number, z: number, power: number) {
    const u = this.u
    u.wakes.value[this.ringIndex].set(x, z, u.tm.value, power)
    this.ringIndex = (this.ringIndex + 1) % u.wakes.value.length
    u.wakeUntil.value = u.tm.value + 1.85
  }
  update(dt: number, c: T.PerspectiveCamera, e: Env, range: number) {
    const p = c.position,
      a = (Math.PI * (e.hour - 6)) / 12,
      d = e.daylight
    const light = this.u.sun.value.set(Math.cos(a), Math.sin(a), -0.71).normalize()
    this.sky.scale.setScalar(c.far * 0.89)
    this.sky.position.copy(p)
    this.sun.target.position.copy(p)
    this.sun.position.copy(p).addScaledVector(light, light.y < 0 ? -88 : 88)
    this.sun.intensity = (0.29 + 3.84 * d) * (1 - e.cloud * 0.68) + e.flash * 3.6
    this.sun.color
      .set(light.y < 0 ? 0xabc6fc : 0xff9f61)
      .lerp(new T.Color(0xffefce), Math.max(0, Math.min(1, light.y * 1.69)))
    this.hemi.color.set(0xc2deff)
    this.hemi.groundColor.set(0xc0aa97)
    this.hemi.intensity = 0.48 + 1.21 * d + e.flash
    this.fog.color
      .set(0xb5d6e1)
      .lerp(new T.Color(0xbfbcb5), e.cloud)
      .lerp(new T.Color(0xffbd8c), Math.max(0, 1 - 1.68 * Math.abs(light.y)) * 0.79)
    this.fog.color.multiplyScalar(0.05 + d * 0.97 + e.flash)
    this.fog.density = (2.13 + e.fog * 10 + e.rain * 2) / range
    this.suspended.visible = e.underwater
    if (e.underwater) {
      const depth = Math.max(0, water(p.x, p.z) - p.y)
      this.fog.color.set(0x174f5e).multiplyScalar((0.18 + 0.9 * d) * Math.exp(-depth * 0.057))
      this.fog.density = 0.098 + Math.min(0.09, depth * 0.003)
    }
    const u = this.u
    u.tm.value = e.time
    u.day.value = d
    u.rain.value = e.rain
    u.cloud.value = e.cloud
    u.den.value = this.fog.density
    u.horizon.value.copy(this.fog.color)
    const rain = this.droplets
    const refresh = !!e.sheltered !== this.indoor || !rain.visible
    this.indoor = !!e.sheltered
    rain.visible = this.splashes.visible = e.rain > 0.015 && !e.underwater
    if (!rain.visible) return
    const pos = rain.geometry.getAttribute('position'),
      count = Math.floor(900 * e.rain)
    // World-space streaks terminate at terrain, water or the exterior face of a roof.
    const surface = (x: number, z: number) => {
      const y = Math.max(water(x, z), walkingSurface(x, z))
      return this.rainTop ? this.rainTop(x, z, y) : y
    }
    for (let i = 0; i < count; i++) {
      const j = i * 2
      let y = pos.getY(j) - dt * (14 + (i % 6)),
        x = pos.getX(j),
        z = pos.getZ(j)
      if (
        refresh ||
        y < this.rainEnd[i] ||
        y < p.y - 5 ||
        y > p.y + 11 ||
        Math.abs(x - p.x) > 9 ||
        Math.abs(z - p.z) > 9
      ) {
        x = p.x + Math.random() * 18 - 9
        z = p.z + Math.random() * 18 - 9
        const bottom = (this.rainEnd[i] = surface(x, z))
        y = Math.max(bottom, p.y - 5) + Math.random() * (p.y + 10 - Math.max(bottom, p.y - 5))
        if (!refresh && bottom < p.y + 6) y = Math.max(y, p.y + 4 + Math.random() * 5)
      }
      if (y < this.rainEnd[i]) y = this.rainEnd[i]
      pos.setXYZ(j, x, y, z)
      pos.setXYZ(j + 1, x - 0.026 - e.wind * 0.056, y + 0.18 + (i % 6) * 0.028, z + 0.019)
    }
    rain.geometry.setDrawRange(0, count * 2)
    pos.needsUpdate = true
    const drip = this.splashes.geometry.getAttribute('position'),
      col = this.splashes.geometry.getAttribute('color')
    const n = Math.floor(140 * e.rain),
      origin = this.impacts
    for (let i = 0; i < n; i++) {
      const o = i * 4
      if (refresh || (this.splashLife[i] -= dt) <= 0) {
        const x = (origin[o] = p.x + Math.random() * 13 - 6.5),
          z = (origin[o + 2] = p.z + Math.random() * 13 - 6.5)
        origin[o + 1] = surface(x, z) + 0.007
        const span = (origin[o + 3] = 0.094 + Math.random() * 0.14)
        this.splashLife[i] = refresh ? span * Math.random() : span
      }
      const t = 1 - this.splashLife[i] / origin[o + 3]
      for (let j = 0; j < 5; j++) {
        const ix = i * 5 + j,
          a = i * 0.738 + j * 2.39996,
          r = (0.025 + 0.012 * (ix % 8)) * t
        const lift = 4 * t * (1 - t) * (0.023 + 0.013 * (ix % 6))
        drip.setXYZ(ix, origin[o] + Math.cos(a) * r, origin[o + 1] + lift, origin[o + 2] + Math.sin(a) * r)
        col.setXYZW(ix, 1, 1, 1, 1 - t * t)
      }
    }
    this.splashes.geometry.setDrawRange(0, n * 5)
    drip.needsUpdate = col.needsUpdate = true
  }
}
