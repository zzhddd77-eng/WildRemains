import * as T from 'three'
import type { Env } from './shared'

/** Optional HDR pass. Depth serves both contact shading and low-lying veil. */
export class Lens {
  private quad = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial())
  private pass = new T.Scene()
  private ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private res = new T.Vector2()
  private target?: T.WebGLRenderTarget
  private supported: boolean
  private quality = -1
  private uniforms = {
    image: { value: null as T.Texture | null },
    zBuffer: { value: null as T.DepthTexture | null },
    pixel: { value: new T.Vector2() },
    nearFar: { value: new T.Vector2() },
    proj: { value: new T.Matrix4() },
    world: { value: new T.Matrix4() },
    clockTime: { value: 0 },
    waterline: { value: 0 },
    haze: { value: 0 },
    dusk: { value: 0 },
    rain: { value: 0 },
    day: { value: 1 },
    contact: { value: 1 },
  }
  constructor(private renderer: T.WebGLRenderer) {
    this.supported = renderer.extensions.has('EXT_color_buffer_float')
    this.quad.geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    )
    this.quad.frustumCulled = false
    Object.assign(this.quad.material, {
      name: 'SeawardLens',
      depthTest: false,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: `varying vec2 vUv;
     void main(){vUv=.5*position.xy+.5;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D image,zBuffer;
    uniform mat4 proj,world;
    uniform vec2 pixel,nearFar;
    uniform float clockTime,haze,waterline,dusk,day,rain,contact;
    float depthAt(vec2 uv){
      float d=texture2D(zBuffer,uv).r;
      return nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x));
    }
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    // Paired neighbours cancel locally planar slopes. Reject large discontinuities.
    float occlude(vec2 at,vec2 delta,float z,float radius){
      float a=z-depthAt(at+delta),b=z-depthAt(at-delta);
      float curve=max(0.,a+b-.004*z);
      float edge=max(abs(a),abs(b));
      return clamp(curve/radius,0.,1.)*(1.-smoothstep(radius,radius*3.4,edge));
    }
    void main(){
      vec2 uv=vUv;
      float t=clockTime;
      if(waterline>.01){
        uv+=.0021*waterline*vec2(sin(t*1.54+uv.y*28.)+sin(uv.y*48.+t),cos(uv.x*24.-t*1.32));
      }
      float depth=depthAt(uv);
      vec3 rgb=texture2D(image,uv).rgb;
      vec4 v=proj*vec4(uv*2.-1.,1.,1.);
      vec3 p=(world*vec4(v.xyz*depth/(-v.z),1.)).xyz;
      if(depth>.47&&depth<20.&&contact>.5){
        float r=clamp(.049*depth,.072,.44);
        vec2 d=pixel*clamp(r*320./depth,2.,15.);
        float ao=occlude(uv,vec2(d.x,0.),depth,r)+occlude(uv,vec2(0.,d.y),depth,r)
         +occlude(uv,d*.38,depth,r*.62)+occlude(uv,vec2(-d.x,d.y)*.38,depth,r*.62);
        rgb*=1.-.077*ao*(1.-smoothstep(12.,20.,depth));
      }
      if(depth>5.&&depth<400.&&haze>0.){
        float low=exp(-.027*max(0.,p.y-12.));
        float vapour=noise(p.xz*.019+vec2(t*.009,0.))*.73+noise(p.xz*.051-vec2(0.,t*.004))*.27;
        float amount=low*smoothstep(5.,80.,depth)*(1.-smoothstep(155.,390.,depth))*haze*smoothstep(.17,.82,vapour);
        rgb=mix(rgb,mix(vec3(.45,.6,.62),vec3(.89,.62,.37),dusk)*(.12+day),amount);
      }
      if(waterline>.01){
        float sweep=sin(p.x*3.+sin(p.z*3.+t)+t*1.5)+cos(p.z*2.2-sin(p.x*1.8+t*1.15)+.9*t);
        float caustic=pow(clamp(1.-abs(sweep),0.,1.),8.);
        vec3 dir=normalize(p-world[3].xyz);
        float up=smoothstep(-.71,.88,dir.y);
        float waterDepth=smoothstep(1.4,10.,depth);
        float shafts=.68*noise(dir.xz*vec2(16.,.73)+vec2(t*.21,0.)+dir.y*3.5)+.32*noise(dir.xz*vec2(44.,1.3)+vec2(t*.37,0.)+dir.y*8.);
        vec3 deep=rgb*vec3(.38,.91,1.08)*(.61+.61*up);
        deep+=vec3(.007,.04,.067)*(.15+day)*(.22+up);
        deep+=vec3(.059,.19,.23)*smoothstep(.48,.93,shafts)*day*up*up*waterDepth;
        deep+=vec3(.04,.092,.083)*caustic*day*smoothstep(.8,2.,depth)*(1.-smoothstep(3.,11.,depth));
        rgb=mix(rgb,deep,waterline*smoothstep(.065,.86,depth));
      }
      gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
      #include <tonemapping_fragment>
      vec3 c=gl_FragColor.rgb;
      float lum=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(lum),c,1.-.09*rain);
      c*=mix(vec3(.94,1.014,1.028),vec3(1.018,1.,.967),smoothstep(.018,.81,lum));
      gl_FragColor.rgb=c;
      #include <colorspace_fragment>
    }`,
    })
    this.pass.add(this.quad)
  }
  configure(quality: number, enabled: boolean) {
    if (!enabled || !this.supported || quality === 0) quality = -1
    if (this.quality === quality) return
    this.quality = quality
    this.target?.dispose()
    this.target = undefined
    if (quality < 0) return
    this.renderer.getDrawingBufferSize(this.res)
    const depth = new T.DepthTexture(this.res.x, this.res.y, T.UnsignedIntType)
    const target = new T.WebGLRenderTarget(this.res.x, this.res.y, {
      type: T.HalfFloatType,
      depthTexture: depth,
      samples: quality === 2 ? Math.min(4, this.renderer.capabilities.maxSamples) : 0,
    })
    this.target = target
    this.uniforms.contact.value = quality === 2 ? 1 : 0
    this.uniforms.image.value = target.texture
    this.uniforms.zBuffer.value = depth
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera, e: Env) {
    const r = this.renderer,
      target = this.target
    if (!target) {
      r.render(scene, camera)
      return
    }
    r.getDrawingBufferSize(this.res)
    if (target.width !== this.res.x || target.height !== this.res.y) target.setSize(this.res.x, this.res.y)
    const u = this.uniforms
    u.pixel.value.set(1 / this.res.x, 1 / this.res.y)
    u.nearFar.value.set(camera.near, camera.far)
    u.proj.value.copy(camera.projectionMatrixInverse)
    u.clockTime.value = e.time
    u.day.value = e.daylight
    u.rain.value = e.rain
    u.waterline.value += (+e.underwater - u.waterline.value) * 0.21
    u.dusk.value = 1 - Math.min(1, Math.abs(e.daylight - 0.53) * 2)
    u.haze.value = e.underwater ? 0 : 0.069 + u.dusk.value * 0.26 + e.fog * 0.22
    r.setRenderTarget(target)
    r.render(scene, camera)
    u.world.value.copy(camera.matrixWorld)
    r.setRenderTarget(null)
    r.render(this.pass, this.ortho)
  }
}
