import * as T from 'three';

// La costura queda fija a la nave. Cada franja recibe el giro con el retardo
// del viento y conserva su distancia a la anterior incluso al cambiar de lado.
export function makeFlag(model) {
  const original=model.getObjectByName('Bandera');
  const geo=original.geometry.clone();
  const pos=geo.attributes.position;
  const rest=pos.array.slice();
  const flag=new T.Mesh(geo,new T.MeshStandardMaterial({
    map:original.material.map, side:T.DoubleSide, roughness:.85,
    emissiveMap:original.material.map, emissive:0x999999
  }));
  original.visible=false;
  original.parent.add(flag);
  model.updateMatrixWorld(true);
  model.getObjectByName('nave').attach(flag);
  flag.frustumCulled=false;
  pos.setUsage(T.DynamicDrawUsage);
  const count=48, length=14.5;
  const segments=Array.from({length:count+1},()=>new T.Vector3());
  const wind=new Float32Array(count+1);
  const cross=new T.Vector3(), point=new T.Vector3();
  let phase=0;
  return function update(dt,velocity,speed) {
    phase+=dt*(5.7+speed*1.6);
    const carry=1-Math.exp(-dt*(64+speed*32));
    for (let i=count;i>0;i--) wind[i]+=(wind[i-1]-wind[i])*carry;
    wind[0]=Math.tanh(velocity*.8);
    for (let i=1;i<=count;i++) {
      const u=i/count;
      const yaw=.62*wind[i]+(.18+.58*u)*Math.sin(phase-8*u)+.16*Math.sin(phase*1.85-14*u);
      const pitch=.22*Math.cos(phase*.83-6*u)+.12*Math.sin(phase-13*u);
      segments[i].set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
        .multiplyScalar(length/count).add(segments[i-1]);
    }
    for (let i=0;i<pos.count;i++) {
      const u=T.MathUtils.clamp((-5.3-rest[i*3+2])/length,0,1);
      const j=Math.min(count-1,Math.floor(u*count));
      point.lerpVectors(segments[j],segments[j+1],u*count-j);
      const twist=u*(.63*Math.sin(phase-9*u)+.42*wind[j]);
      cross.set(Math.sin(twist),Math.cos(twist),0);
      point.addScaledVector(cross,rest[i*3+1]-1.91);
      pos.setXYZ(i,rest[i*3]+point.x,point.y+1.91,point.z-5.3);
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
  };
}
