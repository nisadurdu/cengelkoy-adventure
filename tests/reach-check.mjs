const ctx2d = new Proxy({}, { get: (t,k)=> k==="measureText"?(s)=>({width:String(s).length*20}):()=>{}, set:()=>true });
globalThis.document = { createElement: () => ({ width:0,height:0,getContext:()=>ctx2d,style:{} }) };
const THREE = await import("three");
const { loadTerrainElevation, getCoastlineX } = await import("../src/geo/terrainLoader.js");
const { loadOsmNeighborhood } = await import("../src/geo/osmLoader.js");
const { buildWorld } = await import("../src/world/worldBuilder.js");
const { LANDMARKS, CUCUMBER_COORDS } = await import("../src/data/worldConfig.js");
const { PIERS } = await import("../src/geo/layout.js");
const terr = await loadTerrainElevation(50); const osm = await loadOsmNeighborhood(200);
const world = buildWorld({ scene:new THREE.Scene(), sampleElevation: terr.sampleElevation, osmData: osm });
const R = parseFloat(process.argv[2]||"0.55"), cell = 0.5;
const minX=-260, maxX=290, minZ=-590, maxZ=520;
const nx=Math.ceil((maxX-minX)/cell), nz=Math.ceil((maxZ-minZ)/cell);
function free(x,z){
  if (x<minX||x>maxX||z<minZ||z>maxZ) return false;
  const minShore = getCoastlineX(z)+1.5+R;
  if (x<minShore){ const p=PIERS.find(p=>Math.abs(z-p.z)<=p.hw-R+0.05 && x>=getCoastlineX(p.z)-p.length+R); if(!p) return false; }
  for (const c of world.colliders){
    const dx=x-c.x, dz=z-c.z; if (dx*dx+dz*dz>(c.r+R)**2) continue;
    const lx=dx*c.cos-dz*c.sin, lz=dx*c.sin+dz*c.cos;
    const cx=Math.max(-c.hw,Math.min(c.hw,lx)), cz=Math.max(-c.hd,Math.min(c.hd,lz));
    if ((lx-cx)**2+(lz-cz)**2 < R*R) return false;
  }
  return true;
}
const idx=(i,j)=>j*nx+i;
const open=new Uint8Array(nx*nz);
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++) open[idx(i,j)] = free(minX+i*cell, minZ+j*cell)?1:0;
const s = process.argv[2] ? LANDMARKS.ispark.carSpawn : LANDMARKS.startPoint; let si=Math.round((s.x-minX)/cell), sj=Math.round((s.z-minZ)/cell);
const seen=new Uint8Array(nx*nz); const q=[idx(si,sj)]; seen[q[0]]=1; let h=0;
while(h<q.length){ const k=q[h++]; const i=k%nx, j=(k/nx)|0; for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){ const a=i+di,b=j+dj; if(a<0||b<0||a>=nx||b>=nz) continue; const kk=idx(a,b); if(open[kk]&&!seen[kk]){seen[kk]=1;q.push(kk);} } }
const reach=(x,z)=>{ const i=Math.round((x-minX)/cell), j=Math.round((z-minZ)/cell); return !!seen[idx(i,j)] };
console.log("start free:", open[idx(si,sj)]===1, " reachable cells:", q.length);
for (const [k,v] of Object.entries(LANDMARKS)) console.log(k.padEnd(10), "reachable:", reach(v.x,v.z));
console.log("carSpawn reachable:", reach(LANDMARKS.ispark.carSpawn.x, LANDMARKS.ispark.carSpawn.z), " bay:", reach(LANDMARKS.ispark.parkingBay.x, LANDMARKS.ispark.parkingBay.z));
CUCUMBER_COORDS.forEach(c=>console.log(c.id, "reachable:", reach(c.x,c.z)));
// ispark lot connected to the avenue for a CAR (radius 1.45)?
