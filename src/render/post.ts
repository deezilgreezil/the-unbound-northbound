import * as T from 'three';
/** Small bespoke post chain: HDR target (MSAA) -> half/quarter bloom -> filmic grade, vignette, grain, state effects. */
const VS = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  scene = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad: T.Mesh;
  main!: T.WebGLRenderTarget;
  b: T.WebGLRenderTarget[] = [];
  bright: T.ShaderMaterial;
  blur: T.ShaderMaterial;
  grade: T.ShaderMaterial;
  bloom = true;
  samples = 4;
  type: T.TextureDataType = T.HalfFloatType;
  constructor(public r: T.WebGLRenderer) {
    const gl = r.getContext();
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
      this.type = T.UnsignedByteType;
    const mk = (fs: string, u: any) =>
      new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = mk(
      `varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.); c+=min(texture2D(t,v+o*px).rgb,vec3(14.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,2.2,l),1.); }`,
      { t: { value: null }, px: { value: new T.Vector2() } },
    );
    this.blur = mk(
      `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, d: { value: new T.Vector2() } },
    );
    this.grade = mk(
      `varying vec2 v; uniform sampler2D t,b0,b1; uniform float time,exposure,bloom,hurt,hunted,fade,desat,contrast,aim,warm; uniform vec2 res; uniform vec3 fadeCol;
 float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
 vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(o*x,0.,1.); }
 void main(){ vec2 q=v-.5; float r2=dot(q,q); vec2 uv=v; vec3 c=texture2D(t,uv).rgb; if(hurt>.01||hunted>.01){ float s=(hurt*.010+hunted*.003)*r2*2.; c.r=texture2D(t,uv+q*s).r; c.b=texture2D(t,uv-q*s).b; }
 if(bloom>0.) c+=(texture2D(b0,v).rgb*.55+texture2D(b1,v).rgb*.8)*bloom; c*=exposure;
 c=aces(c*1.12); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,desat*(1.-hurt*.55)); // cold shadows, warm lights
 c=mix(c,c*vec3(.93,1.,1.06)+vec3(-.002,.001,.006),1.-smoothstep(0.,.5,l)); c=mix(c,c*vec3(1.05,1.0,.93),smoothstep(.25,.9,l)*warm);
 float vg=smoothstep(.75,.12,r2*(1.35+.3*aim+.5*hunted)); c*=mix(.32,1.,vg); c=mix(c,vec3(l*.55+.05,.0,.0),hurt*smoothstep(.10,.5,r2)*.85);
 c=pow(max(c,0.),vec3(1./2.2)); c=mix(vec3(.5),c,contrast); c+=(h(v*res+fract(time)*71.)-.5)*.032*(1.-l*.6); c=mix(fadeCol,c,fade); gl_FragColor=vec4(c,1.); }`,
      {
        t: { value: null },
        b0: { value: null },
        b1: { value: null },
        time: { value: 0 },
        exposure: { value: 1 },
        bloom: { value: 1 },
        hurt: { value: 0 },
        hunted: { value: 0 },
        fade: { value: 1 },
        desat: { value: 0.86 },
        contrast: { value: 1.04 },
        aim: { value: 0 },
        warm: { value: 1 },
        res: { value: new T.Vector2() },
        fadeCol: { value: new T.Color(0, 0, 0) },
      },
    );
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.grade);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  size(w: number, h: number) {
    this.main?.dispose();
    this.b.forEach((x) => x.dispose());
    this.main = new T.WebGLRenderTarget(w, h, { type: this.type, samples: this.samples, depthBuffer: true });
    this.main.texture.generateMipmaps = false;
    const t = (k: number) =>
      new T.WebGLRenderTarget(Math.max(2, w >> k), Math.max(2, h >> k), { type: this.type, depthBuffer: false });
    this.b = [t(2), t(2), t(4), t(4)];
    this.grade.uniforms.res.value.set(w, h);
  }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  render(scene: T.Scene, cam: T.Camera) {
    const r = this.r;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, cam);
    const g = this.grade.uniforms;
    if (this.bloom) {
      const [a, b, c, d] = this.b;
      this.bright.uniforms.t.value = this.main.texture;
      this.bright.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height);
      this.pass(this.bright, a);
      const bl = (s: T.WebGLRenderTarget, o: T.WebGLRenderTarget, x: number, y: number) => {
        this.blur.uniforms.t.value = s.texture;
        this.blur.uniforms.d.value.set(x / o.width, y / o.height);
        this.pass(this.blur, o);
      };
      bl(a, b, 1, 0);
      bl(b, a, 0, 1);
      bl(a, c, 1, 0);
      bl(c, d, 0, 1);
      bl(d, c, 1.8, 0);
      bl(c, d, 0, 1.8);
      g.b0.value = a.texture;
      g.b1.value = d.texture;
      g.bloom.value = 0.55;
    } else g.bloom.value = 0;
    g.t.value = this.main.texture;
    this.pass(this.grade, null);
  }
}
