import { build } from 'esbuild';
import { readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

// Un atlas con margen por celda evita que se mezclen los bordes al generar
// mipmaps. El panel 3D recupera las proporciones del flyer sin recortarlo.
const src = 'public/vuela3000-2/';
const out = 'public/vuela3000-3d/';
const {flyers} = JSON.parse(readFileSync(src + 'img/vuelapelucas/manifest.json'));
const cols = Math.ceil(Math.sqrt(flyers.length));
const size = Math.min(336, Math.floor(2048 / cols));
const border = 4;
const side = size - border * 2;
const aspects = [], layers = [];
for (const [i,file] of flyers.entries()) {
  const source = sharp(src + file);
  const {width, height} = await source.metadata();
  aspects.push(Number((width/height).toFixed(5)));
  const input = await source.resize(side,side,{fit:'fill'})
    .extend({top:border,left:border,right:border,bottom:border,extendWith:'copy'})
    .png().toBuffer();
  layers.push({input, left:i%cols*size, top:Math.floor(i/cols)*size});
}
const atlas = await sharp({create:{width:cols*size, height:cols*size, channels:3, background:'#110822'}})
  .composite(layers).webp({quality:80}).toFile(out+'flyers.webp');
console.log(flyers.length, 'flyers ·', Math.round(atlas.size/1024), 'KiB');
const shaders = 'games/vuela3d/kali/';
const kali = Object.fromEntries(readdirSync(shaders).filter(f=>f.endsWith('.frag'))
  .map(f=>[f.slice(0,-5),readFileSync(shaders+f,'utf8').replace(/\r\n/g,'\n')]));
await build({
  entryPoints:['games/vuela3d/main.js'], bundle:true, minify:true,
  loader:{'.frag':'text'}, outfile:out+'game.js',
  define:{__KALI_SOURCES__:JSON.stringify(kali), __FLYER_ATLAS__:JSON.stringify({cols,aspects,padding:border/size})}
});
