/**
 * npm run vuela:modelos
 * Construye las mallas desde la grilla original (20 px por celda, 8 en las
 * mejoras). Sculta modela y colorea cada sólido. Al exportar reunimos los
 * materiales en una textura de paleta compartida y un draw call por pieza.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { Document, NodeIO } from '@gltf-transform/core';
import { Matrix3, Matrix4, Vector3 } from 'three';
import { exportMesh } from 'sculta-3d';

const output = new Document();
const scene = output.createScene('Vuelapelucas');
const buffer = output.createBuffer();
const texture = output.createTexture('Paleta').setMimeType('image/png');
const material = output.createMaterial('Esmalte').setMetallicFactor(0)
  .setRoughnessFactor(.76).setBaseColorTexture(texture);
material.getBaseColorTextureInfo().setMinFilter(9728).setMagFilter(9728);
const palette = new PNG({ width: 256, height: 1 });
const colors = new Map();
const buildDir = 'node_modules/.cache/vuela-sculta';
mkdirSync(buildDir, { recursive: true });

function profile(kind, rgb, u, v) {
  // Del frente hacia atrás. Separar nariz, pupilas, lentes y boca de la cara.
  if (kind === 'cara') {
    const front = rgb === 'ff074e' ? (u < .42 ? 13 : 8.4) :
      rgb === '000000' ? 10 : rgb === 'ffffff' ? 9.5 : 7;
    return [front, u < .16 || u > .88 ? 4 : 7];
  }
  if (kind === 'peluca') {
    // El pompón, el mástil y las franjas de la base tienen secciones distintas.
    const radius = v < .44 ? 3.6 : v < .55 ? 2 : Math.round(v * 9);
    return [radius + (rgb === 'fff0e7' ? .8 : 0), radius];
  }
  if (kind === 'policia') {
    const cab = v > .56;
    return [cab ? (rgb === '2cabfe' ? 8 : 9) : (rgb === 'ff76a6' ? 4 : 6), cab ? 8 : 5];
  }
  const shell = Math.round(2 + 4 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)));
  return [shell + (['ffffff', '000000'].includes(rgb) ? 1 : 0), shell];
}

function sculpt(file, step, kind) {
  const {width, height, data} = PNG.sync.read(readFileSync('public/vuela3000-2/img/' + file));
  const w = width / step, h = height / step;
  const blocks = [];
  let previous = new Map();
  // Unir tramos contiguos de igual color y perfil sin perder los huecos.
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      const offset = ((y + .5) * step * width + (x + .5) * step) * 4;
      if (data[offset + 3] < 128) continue;
      const rgb = data.toString('hex', offset, offset + 3);
      const [front, back] = profile(kind, rgb, (x + .5) / w, (y + .5) / h);
      const last = row.at(-1);
      if (last && last.x + last.w === x && last.rgb === rgb && last.front === front && last.back === back) last.w++;
      else row.push({ x, y, w: 1, h: 1, rgb, front, back });
    }
    const next = new Map();
    for (const b of row) {
      const key = [b.x, b.w, b.rgb, b.front, b.back].join('/');
      const block = previous.get(key);
      if (block) block.h++;
      else blocks.push(b);
      next.set(key, block || b);
    }
    previous = next;
  }
  return blocks.map(({x, y, w: sx, h: sy, rgb, front, back}, index) => {
    const color = [...Buffer.from(rgb, 'hex')].map(c => (c / 255).toFixed(6));
    const bevel = sx > 2 && sy > 2 ? ' | bevel(all,0.125)' : '';
    const at = [x + sx / 2 - w / 2, (back - front) / 2, h / 2 - y - sy / 2];
    return 'p' + index + ' = box(' + [sx, front + back, sy] + ',at=(' + at + '))' +
      bevel + ' | mat("t' + rgb + '",color=(' + color + '),roughness=0.76)';
  }).join('\n');
}

function accessor(type, array) {
  return output.createAccessor().setType(type).setArray(array).setBuffer(buffer);
}
async function add(id, file, kind, step = 20) {
  const source = sculpt(file, step, kind);
  writeFileSync(buildDir + '/' + id + '.sculta', source + '\n');
  const glb = Buffer.from(await exportMesh(source, 'glb', {scene: true, strict: true}));
  const info = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  if (info.nodes.some(n => !n.extras.sculta.watertight)) throw Error('Sólido abierto en ' + id);
  const model = await new NodeIO().readBinary(glb);
  const positions = [], normals = [], indices = [], uv = [];
  // Sculta instancia las cajas repetidas. Aplicar la matriz de CADA nodo
  // antes de combinar las piezas que comparten malla y material.
  for (const node of model.getRoot().listNodes()) {
    const mesh = node.getMesh();
    const tr = new Matrix4().fromArray(node.getWorldMatrix());
    const norm = new Matrix3().getNormalMatrix(tr);
    for (const part of mesh.listPrimitives()) {
      const rgb = part.getMaterial().getName().slice(1);
      if (!colors.has(rgb)) {
        if (colors.size >= 256) throw Error('Se agotó la paleta');
        palette.data.set([...Buffer.from(rgb, 'hex'), 255], 4 * colors.size);
        colors.set(rgb, colors.size);
      }
      const offset = positions.length / 3;
      for (const i of part.getIndices().getArray()) indices.push(i + offset);
      const pos = part.getAttribute('POSITION');
      const nrm = part.getAttribute('NORMAL');
      const v = new Vector3();
      for (let i = 0; i < pos.getCount(); i++) {
        positions.push(...v.fromArray(pos.getArray(), 3*i).applyMatrix4(tr).toArray());
        normals.push(...v.fromArray(nrm.getArray(), 3*i).applyNormalMatrix(norm).toArray());
        uv.push((colors.get(rgb) + .5) / 256, .5);
      }
    }
  }
  if (positions.length / 3 > 65535) throw Error('Demasiados vértices en ' + id);
  const primitive = output.createPrimitive().setMaterial(material)
    .setIndices(accessor('SCALAR', new Uint16Array(indices)))
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals)))
    .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uv)));
  scene.addChild(output.createNode(id).setMesh(output.createMesh(id).addPrimitive(primitive)));
}

for (let i = 0; i < 10; i++) await add('cara' + i, 'personajes/' + i + '.PNG', 'cara');
for (let i = 0; i < 12; i++) await add('peluca' + i, 'pelucas/' + i + '.PNG', 'peluca');
for (let i = 1; i <= 2; i++) await add('policia' + i, 'rati/' + i + '.PNG', 'policia');
for (const [kind, count] of Object.entries({ escudo: 12, vida: 3, slowmode: 4, iman: 3, bomba: 3 })) {
  for (let i = 1; i <= count; i++) await add(kind + i, 'mejoras/' + kind + '/' + i + '.png', kind, 8);
}
texture.setImage(PNG.sync.write(palette));
await new NodeIO().write('public/models/VuelaSculta.glb', output);
console.log(scene.listChildren().length, 'modelos de Sculta ·', colors.size, 'colores');
