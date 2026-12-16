const ctx2d = new Proxy({}, { get: (t,k)=> k==="measureText"?(s)=>({width:String(s).length*20}):()=>{}, set:()=>true });
globalThis.document = { createElement: () => ({ width:0,height:0,getContext:()=>ctx2d,style:{} }) };
const THREE = await import("three");
const { loadTerrainElevation } = await import("../src/geo/terrainLoader.js");
const { loadOsmNeighborhood } = await import("../src/geo/osmLoader.js");
const { buildWorld } = await import("../src/world/worldBuilder.js");
const terr = await loadTerrainElevation(50); const osm = await loadOsmNeighborhood(200);
const world = buildWorld({ scene:new THREE.Scene(), sampleElevation: terr.sampleElevation, osmData: osm });
const g = world.ground;
for (let x=-92; x<=-60; x+=1) { console.log(x, "z=70:", g.height(x,70).toFixed(2), " z=60:", g.height(x,60).toFixed(2), " z=55:", g.height(x,55).toFixed(2)); }
