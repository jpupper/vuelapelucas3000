export function galleryPlayer() {
  let current, playlist, first, elapsed=0;
  return (visual,dt)=>{
    const names=visual.favorites;
    if (!visual.gallery) {
      playlist=null;
      return visual.shader;
    }
    if (names!==playlist || first!==visual.shader) {
      playlist=names;
      first=visual.shader;
      current=names.includes(first)?first:names[0];
      elapsed=0;
    }
    elapsed+=dt;
    while (elapsed>=visual.intervalArt) {
      elapsed-=visual.intervalArt;
      current=names[(names.indexOf(current)+1)%names.length];
    }
    return current;
  };
}
