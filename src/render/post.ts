import * as T from 'three';
import { EDGE, INK, hullSize } from './ink';
/** Small bespoke post chain: HDR target (MSAA) -> half/quarter bloom -> filmic grade, vignette, grain, state effects. */
const VS = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
/** the drawn picture: ink first, then a little glow, then a plain filmic shoulder so paint stays paint */
const INKGRADE = `varying vec2 v; uniform sampler2D t,b0,b1; uniform float time,exposure,bloom,hurt,hunted,fade,desat,contrast,aim,warm,sense,root,ao; uniform vec2 res; uniform vec3 fadeCol,tS,tH; uniform vec4 dof,hz;
 ${EDGE}
 float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
 float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y); }
 float zat(float d){ float n=nf.x,f=nf.y,A=f/(f-n),B=f*n/(f-n); return B/max(A-d,1e-6); }
 // where things meet it is darker: raw depth is a straight line across anything flat, so only a hollow bends it
 float hollow(){ float n=nf.x,f=nf.y,A=f/(f-n),B=f*n/(f-n),d=dd(vec2(0.)),z=B/max(A-d,1e-6); if(z>26.) return 0.; float R=clamp(.34/(z*ang),5.,70.),o=0.; float j=hs(v*res)*.5+.75;
 for(int i=0;i<4;i++){ float a=float(i)*.785+j; vec2 k=vec2(cos(a),sin(a))*R*(i<2?1.:.55)*j; float x=dd(k),y=dd(-k); float e=(2.*d-x-y)/B*z*z; o+=smoothstep(.02,.22,e)*smoothstep(.9,.45,max(d-x,d-y)/B*z*z); } return o*.25*(1.-smoothstep(14.,26.,z)); }
 void main(){ vec2 q=v-.5; float r2=dot(q,q); vec2 vv=v; if(hz.w>.01){ vec2 hq=(v-hz.xy)/vec2(hz.z*.4,hz.z*.85); float hk=hz.w*smoothstep(1.,.35,length(hq))*smoothstep(-1.,-.3,hq.y); vv.x+=hk*hz.z*.0035*sin(v.y/hz.z*26.-time*7.+2.*sin(v.y/hz.z*9.+time*2.)); } vec4 c4=texture2D(t,vv); float soft=0.;
 if(dof.x>.01){ float z=zat(dd(vec2(0.))); soft=dof.x*clamp(z>dof.y?(z-dof.y-dof.z)/(dof.w+z*.35):(dof.y*.62-z)/(dof.y*.5),0.,1.); if(soft>.04){ float R=soft*res.y*.0075; vec3 s=c4.rgb; float w=1.; for(int i=0;i<10;i++){ float a=float(i)*2.4,r=sqrt((float(i)+.5)/10.); vec2 o=vec2(cos(a),sin(a))*r*R; float zz=zat(dd(o)); float k=zz<dof.y+dof.z&&z>dof.y?.04:1.; s+=min(texture2D(t,v+o*px).rgb,vec3(6.))*k; w+=k; } c4.rgb=s/w; } }
 vec3 c=c4.rgb*exposure*.62; if(ao>.01) c*=1.-ao*hollow()*smoothstep(.6,.9,c4.a); c=mix(c,vec3(.010,.008,.014),edge()*.93*smoothstep(.72,.9,c4.a)*(1.-soft*.85));
 c+=(texture2D(b0,v).rgb*.5+texture2D(b1,v).rgb*1.1)*bloom*exposure*.6;
 c=c*(1.+c*.12)/(1.+c*.42); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.14*(1.-hurt*.6)); c*=mix(tS,tH,smoothstep(.03,.42,l));
 c*=mix(.5,1.,smoothstep(.62,.16,r2*(1.15+.3*aim+.4*hunted))); c=mix(c,vec3(l*.6+.06,.0,.01),hurt*smoothstep(.12,.42,r2)*.9);
 if(sense>.01){ float lo=dot(c,vec3(.3,.59,.11)),hot=smoothstep(.06,.34,c.r-max(c.g*1.15,c.b)); vec3 s=vec3(.16,.25,.40)*(lo*1.5+.03); c=mix(c,mix(s,c*1.25,hot),sense*.86); c*=1.-sense*.35*smoothstep(.05,.35,r2); }
 // what it has of him comes in from the corners
 if(root>.02){ vec2 w=q*vec2(9.,6.); float a=atan(q.y,q.x),n=abs(vn(w*1.3+time*.06)-.5)+.5*abs(vn(w*3.1-time*.05)-.5); float g=smoothstep(.62-.40*root,.9,length(q)*1.42+(vn(vec2(a*5.,time*.1))-.5)*.16); float v1=smoothstep(.075,.0,n)*g; c=mix(c,vec3(.02,.004,.008),v1*.95*smoothstep(.02,.3,root)); c=mix(c,vec3(.30,.03,.01),smoothstep(.13,.05,n)*g*.55*root); c*=1.-g*.35*root; }
 c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(fadeCol,c,fade); gl_FragColor=vec4(c,1.); }`;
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
      INK ? INKGRADE : `varying vec2 v; uniform sampler2D t,b0,b1; uniform float time,exposure,bloom,hurt,hunted,fade,desat,contrast,aim,warm; uniform vec2 res; uniform vec3 fadeCol;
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
        sense: { value: 0 },
        root: { value: 0 },
        ao: { value: 0 },
        dof: { value: new T.Vector4(0, 4, 1.5, 3) },
        hz: { value: new T.Vector4(0, 0, 0.2, 0) },
        tS: { value: new T.Color(1, 1, 1) },
        tH: { value: new T.Color(1, 1, 1) },
        res: { value: new T.Vector2() },
        fadeCol: { value: new T.Color(0, 0, 0) },
        dT: { value: null },
        nf: { value: new T.Vector2(0.06, 420) },
        px: { value: new T.Vector2() },
        ang: { value: 0.001 },
        wid: { value: 1 },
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
    if (INK) {
      this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
      const g = this.grade.uniforms;
      g.dT.value = this.main.depthTexture;
      g.px.value.set(1 / w, 1 / h);
      g.wid.value = Math.max(1, Math.min(w, h) / 620);
      hullSize(w, h);
    }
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
    if (INK) {
      const c = cam as T.PerspectiveCamera;
      g.nf.value.set(c.near, c.far);
      g.ang.value = (Math.tan((c.fov * Math.PI) / 360) * 2) / this.main.height;
    }
    g.t.value = this.main.texture;
    this.pass(this.grade, null);
  }
}
