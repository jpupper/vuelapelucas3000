import * as T from 'three';

export const groups = {
  'Vuela': ['Túnel original'],
  'Kali · Túneles': ['Falling Colors','Pointless Structures','Inversion Machine','Tech Twister','Heliks'],
  'Kali · Recorridos': ['Fractal Land','The Infinite Road to Fractal Madness','Neon Dance',
    'Once and Future Cities','Urban Agony','Nickel Camera','Keep It Rollin','Last Trip'],
  'Kali · Vórtices': ['Spiral Riders','Trypta','Dreams of Synthetic Elves','Light and Matter']
};
export const backgrounds = Object.values(groups).flat();
const sources = __KALI_SOURCES__;
const vertexShader = `in vec3 position;
out vec2 vTexCoord;
void main() {
  vTexCoord=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const prefix = `precision highp float;
precision highp int;
#define varying in
out vec4 vuelaColor;
#define gl_FragColor vuelaColor
`;

// El shader se calcula en una textura aparte. La órbita, la nave y las colisiones
// siempre se actualizan a la frecuencia del juego, también con el fondo en baja.
export function kaliLayer(renderer, camera, visual, output) {
  const scene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2,2), null);
  quad.frustumCulled = false;
  scene.add(quad);
  const target = new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const size = new T.Vector2();
  const values = {
    resolution:size, u_resolution:size, mouse:new T.Vector2(.5,.5), u_mouse:new T.Vector2(),
    time:0, u_time:0, frame:0, adv:0, fxrand:.375, post:1, fScale:1.77, colorOffset:.7,
    colorOffset2:.3, lights:1, density:.88, colorScale:1.4, fogforce:.004, colorvariation:.82,
    fov:.78, colorSky:new T.Vector3(.39,.23,.85), roof:.45, buildscale:.9,
    brightness:.78, height:7, polar:true, r:.32,g:.22,b:.77,p0:.4,p1:.7,p2:.3,p3:.34,
    p4:.47,p5:.73,p6:.2,p7:.48,p8:.7,p9:.65
  };
  const uniforms = Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  let selected, time=5, pending=0, failed=false;
  const onError=renderer.debug.onShaderError;
  return function draw(dt, width, height, pace, budget) {
    const name=visual.shader;
    output.useKali.value=false;
    if (selected!==name) {
      selected=name;
      quad.material?.dispose();
      quad.material=null;
      failed=false;
      pending=1;
      const source=sources[name.toLowerCase().replaceAll(' ','-')];
      if (source) quad.material=new T.RawShaderMaterial({
        uniforms, vertexShader, glslVersion:T.GLSL3, fragmentShader:prefix+source,
        depthWrite:false, depthTest:false
      });
    }
    if (!quad.material || failed) return;
    time+=dt*pace*visual.rate;
    pending+=dt;
    const scale=Math.min(1,Math.sqrt(visual.quality*1000/(width*height)) * budget);
    const w=Math.max(2,Math.floor(width*scale)), h=Math.max(2,Math.floor(height*scale));
    if (pending>=1/30 || size.x!==w || size.y!==h) {
      pending%=1/30;
      target.setSize(w,h);
      size.set(w,h);
      uniforms.u_mouse.value.set(w/2,h/2);
      uniforms.time.value=uniforms.u_time.value=time;
      uniforms.frame.value=23+time*1.7;
      uniforms.adv.value=time*.46;
      renderer.debug.onShaderError=(gl,program,vs,fs)=>{
        failed=true;
        console.error(name,gl.getShaderInfoLog(fs),gl.getProgramInfoLog(program));
      };
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
      } finally {
        renderer.setRenderTarget(null);
        renderer.debug.onShaderError=onError;
      }
    }
    output.useKali.value=!failed;
    output.kali.value=target.texture;
  };
}
