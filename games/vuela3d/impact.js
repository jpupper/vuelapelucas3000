import * as T from 'three';

const palette={escudo:0x39dfff,vida:0xff347e,slowmode:0x89ffdc,iman:0xd578ff,
  bomba:0xff8636,policia:0xff552e,peluca:0xffde43};

// Un plano aditivo por impacto. Los anillos, el núcleo y los rayos se dibujan
// juntos y se reciclan cuando hay muchas explosiones al usar la bomba.
export function impacts(parent) {
  const quad=new T.PlaneGeometry(2,2);
  const template=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{t:{value:0},tint:{value:new T.Color()},rays:{value:12}},
    vertexShader:'varying vec2 v; void main(){v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 v;
    uniform vec3 tint;
    uniform float rays,t;
    float ring(float r,float phase){
      return exp(-abs(r-.85*(1.-pow(1.-phase,3.)))*86.)*(1.-phase);
    }
    void main(){
      float r=length(v), a=atan(v.y,v.x), fade=1.-t;
      float beams=pow(max(0.,cos(a*rays+t*3.)),12.);
      float pulse=ring(r,t)+ring(r,max(0.,t-.13))*.6;
      float halo=exp(-5.*r)*fade;
      float corona=beams*smoothstep(.06,.16,r)*(1.-smoothstep(.19,.43+t*.45,r));
      vec3 c=tint*(halo*1.6+pulse+corona*fade*2.);
      c+=vec3(1.,.94,.76)*(exp(-11.*r)*3.*fade+1.2*pulse);
      gl_FragColor=vec4(c,fade*(1.-smoothstep(.86,1.,r)));
    }`
  });
  let index=0;
  const pool=Array.from({length:24},()=>{
    const mesh=new T.Mesh(quad,template.clone());
    mesh.visible=false;
    parent.add(mesh);
    return mesh;
  });
  return {
    clear(){for(const m of pool) m.visible=false;},
    flash(pos,kind,scale=1) {
      const m=pool[index++%pool.length], u=m.material.uniforms;
      m.visible=true;
      m.position.copy(pos);
      m.position.z+=.5;
      m.scale.setScalar((kind==='peluca'?2.45:4.5)*scale);
      m.rotation.z=Math.random()*6;
      m.userData.duration=kind==='peluca'?.52:.86;
      u.t.value=0;
      u.tint.value.setHex(palette[kind] ?? 0xffde43);
      u.rays.value=kind==='policia'?14:kind==='vida'?6:10;
    },
    step(dt) {
      for(const m of pool) if (m.visible) {
        m.material.uniforms.t.value+=dt/m.userData.duration;
        if (m.material.uniforms.t.value>=1) m.visible=false;
      }
    }
  };
}
