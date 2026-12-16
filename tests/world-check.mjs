// minimal DOM stubs so canvas textures can be created in Node
const ctx2d = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 20 }) : k === "createLinearGradient" || k==="createRadialGradient" ? () => ({ addColorStop(){} }) : k==="getImageData" ? () => ({data:new Uint8ClampedArray(4)}) : () => {}, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style:{} }) };
globalThis.window = globalThis;
const THREE = await import("three");
const { loadTerrainElevation, getCoastlineX } = await import("/home/claude/proj/src/geo/terrainLoader.js");
const { loadOsmNeighborhood } = await import("/home/claude/proj/src/geo/osmLoader.js");
const { buildWorld } = await import("/home/claude/proj/src/world/worldBuilder.js");
const { LANDMARKS, CUCUMBER_COORDS, QUESTS } = await import("/home/claude/proj/src/data/worldConfig.js");
const { sampleVehiclePose } = await import("/home/claude/proj/src/geo/vehiclePose.js");

const terr = await loadTerrainElevation(50);
const osm = await loadOsmNeighborhood(300);
const scene = new THREE.Scene();
const t0 = Date.now();
const world = buildWorld({ scene, sampleElevation: terr.sampleElevation, osmData: osm });
console.log("world built in", Date.now()-t0, "ms; meshes:", (() => { let n=0; scene.traverse(o=>{ if(o.isMesh||o.isInstancedMesh) n++ }); return n })(), "colliders:", world.colliders.length);
const g = world.ground;
const f = (v)=>v.toFixed(2);

console.log("\n== LANDMARK GROUND (must be > 0, on land) ==");
const inland = (x,z)=> x - getCoastlineX(z);
for (const [k,v] of Object.entries(LANDMARKS)) console.log(k.padEnd(10), "h", f(g.height(v.x,v.z)), "inland", f(inland(v.x,v.z)));
console.log("carSpawn h", f(g.height(LANDMARKS.ispark.carSpawn.x, LANDMARKS.ispark.carSpawn.z)), "bay h", f(g.height(LANDMARKS.ispark.parkingBay.x, LANDMARKS.ispark.parkingBay.z)));

console.log("\n== CUCUMBERS (groundY + >=1.0 hover) ==");
for (const c of CUCUMBER_COORDS) console.log(c.id, f(g.height(c.x,c.z)), "inland", f(inland(c.x,c.z)), c.spot);

// 1. mesh vs analytic ground: raycast down onto the terrain mesh at random points
const terrain = scene.getObjectByName("terrain");
terrain.updateMatrixWorld(true);
const rc = new THREE.Raycaster();
let maxErr = 0, n = 0, worstAt = null;
let seed = 1; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;
for (let i=0;i<4000;i++){
  const x = -250 + rnd()*500, z = -560 + rnd()*1060;
  rc.set(new THREE.Vector3(x, 200, z), new THREE.Vector3(0,-1,0));
  const hit = rc.intersectObject(terrain, false)[0];
  if (!hit) continue;
  const err = Math.abs(hit.point.y - g.terrainHeight(x,z));
  n++; if (err>maxErr){maxErr=err; worstAt=[x,z];}
}
console.log("\n== terrainHeight vs real mesh raycast ==  samples", n, "max error", maxErr.toExponential(2), worstAt);

// 2. walk a long path (Çengelköy -> Kuleli along avenue) and check the car pose never goes under the road surface
const pose = {};
let minClear = 1e9, steepest = 0;
for (let z = 480; z > -540; z -= 1.5) {
  const x = (await import("/home/claude/proj/src/geo/layout.js")).avenueX(z);
  sampleVehiclePose(g.height, x, z, 0, 2.7, 2.1, pose);
  for (const [lx,lz] of [[-1.05,-1.35],[1.05,-1.35],[-1.05,1.35],[1.05,1.35]]) {
    // wheel contact point after pitch/roll about body origin: height of body at that corner minus ground there
    const bodyY = pose.y + (-lz*Math.sin(pose.pitch)*-1) * 0; // evaluated below via explicit rotation
    const e = new THREE.Euler(pose.pitch, 0, pose.roll, "YXZ");
    const v = new THREE.Vector3(lx,0,lz).applyEuler(e);
    const wheelBottom = pose.y + v.y;
    const gh = g.height(x+lx, z+lz);
    minClear = Math.min(minClear, wheelBottom - gh);
  }
  steepest = Math.max(steepest, Math.abs(pose.pitch), Math.abs(pose.roll));
}
console.log("\n== car along Çengelköy Cd. + Kuleli Cd. ==  min wheel clearance", f(minClear), "(>= -0.1 ok)  max tilt", f(steepest), "rad");

// 3. every collider must not contain landmark points or cucumbers; start/car spawn free
const inside = (c,x,z,r=0.5)=>{ const dx=x-c.x, dz=z-c.z; const lx=dx*c.cos-dz*c.sin, lz=dx*c.sin+dz*c.cos; return Math.abs(lx)<c.hw+r && Math.abs(lz)<c.hd+r; };
const check = (name,x,z,r=0.5)=>{ const hit = world.colliders.filter(c=>inside(c,x,z,r)); if (hit.length) console.log("  BLOCKED", name, hit.map(h=>h.tag).join(",")); };
console.log("\n== reachability ==");
check("start", LANDMARKS.startPoint.x, LANDMARKS.startPoint.z);
check("waffles", LANDMARKS.waffles.x, LANDMARKS.waffles.z);
check("cinaralti", LANDMARKS.cinaralti.x, LANDMARKS.cinaralti.z);
check("kuleli", LANDMARKS.kuleli.x, LANDMARKS.kuleli.z);
check("carSpawn", LANDMARKS.ispark.carSpawn.x, LANDMARKS.ispark.carSpawn.z, 1.5);
check("bay", LANDMARKS.ispark.parkingBay.x, LANDMARKS.ispark.parkingBay.z, 1.5);
CUCUMBER_COORDS.forEach(c=>check(c.id,c.x,c.z,0.6));
console.log("  (no BLOCKED lines above = all clear)");

// 4. overlap check between building colliders (excluding intentional ones)
let overl = 0;
const real = world.colliders.filter(c=>/shop|house|kuleli|ispark-booth|grannys|cremeria|manavi|heeps|asiyan|shell-store|balikla|cay-ocagi|hillside|guzeltepe|tahirpasa|osm|cinaralti-cafe/.test(c.tag));
for (let i=0;i<real.length;i++) for (let j=i+1;j<real.length;j++){
  const a=real[i], b=real[j];
  if (Math.hypot(a.x-b.x,a.z-b.z) > a.r+b.r) continue;
  // SAT approx: test corners of a inside b shrunk
  const corners=(c)=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([sx,sz])=>({x:c.x+sx*c.hw*c.cos+sz*c.hd*c.sin, z:c.z-sx*c.hw*c.sin+sz*c.hd*c.cos}));
  const inS=(c,p)=>{const dx=p.x-c.x,dz=p.z-c.z;const lx=dx*c.cos-dz*c.sin,lz=dx*c.sin+dz*c.cos;return Math.abs(lx)<c.hw-0.6&&Math.abs(lz)<c.hd-0.6;};
  if (corners(a).some(p=>inS(b,p))||corners(b).some(p=>inS(a,p))) { overl++; if (overl<=12) console.log("  OVERLAP", a.tag, "<->", b.tag, f(a.x), f(a.z)); }
}
console.log("building overlaps:", overl);

// 5. buildings must not be in water / on roads
let inWater=0, onRoad=0;
for (const c of real){ if (inland(c.x,c.z) < 8) { inWater++; console.log("  NEAR WATER", c.tag, f(inland(c.x,c.z))); } }
console.log("buildings near/in water:", inWater);

// 6. sign orientation: front (+Z face of sign mesh) must point away from its parent building centre or toward the street
let signs = 0, wrong = 0; const wp = new THREE.Vector3(), wd = new THREE.Vector3();
scene.updateMatrixWorld(true);
scene.traverse(o=>{
  if (o.isMesh && o.userData.texture && o.geometry.type==="BoxGeometry") {
    signs++;
    o.getWorldPosition(wp);
    wd.set(0,0,1).transformDirection(o.matrixWorld);
    // sign must face roughly toward the avenue / sea / lot: test that point 8m in front is not inside any collider and is closer to a street than the point behind
    const front = {x: wp.x+wd.x*6, z: wp.z+wd.z*6}, back={x: wp.x-wd.x*6, z: wp.z-wd.z*6};
    const hitF = world.colliders.some(c=>inside(c,front.x,front.z,0)), hitB = world.colliders.some(c=>inside(c,back.x,back.z,0));
    if (hitF && !hitB) { wrong++; console.log("  SIGN FACES A WALL:", o.parent?.name||"", f(wp.x), f(wp.y), f(wp.z)); }
  }
});
console.log("signs:", signs, "facing-a-wall:", wrong);

// 7. NaN scan
let nan=0; scene.traverse(o=>{ if(o.isMesh){ const p=o.geometry.attributes.position; if(p){ for(let i=0;i<p.array.length;i+=Math.max(1,Math.floor(p.array.length/300))) if(!Number.isFinite(p.array[i])) {nan++;break;} } } });
console.log("meshes with NaN positions:", nan);

// 8. hillside roads: car pose on Görgeç east leg / Tahirpaşa / Güzeltepe (tilted surfaces)
{
  const streetsAll = osm.roads;
  for (const id of ["osm-gorgec-sk","osm-tahirpasa-sk","osm-guzeltepe-cd"]) {
    const st = streetsAll.find(s=>s.id===id);
    let minC = 1e9, maxT = 0, maxSlope = 0;
    for (let i=0;i<st.pts.length-1;i++){
      const a=st.pts[i], b=st.pts[i+1];
      const yaw = Math.atan2(-(b.x-a.x), -(b.z-a.z)); // car forward = (-sin, -cos)
      for (let t=0;t<1;t+=0.1){
        const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
        sampleVehiclePose(g.height,x,z,yaw,2.7,2.1,pose);
        maxT=Math.max(maxT,Math.abs(pose.pitch),Math.abs(pose.roll));
        for (const [lx,lz] of [[-1.05,-1.35],[1.05,-1.35],[-1.05,1.35],[1.05,1.35]]) {
          const e = new THREE.Euler(pose.pitch, yaw, pose.roll, "YXZ");
          const v = new THREE.Vector3(lx,0,lz).applyEuler(e);
          minC = Math.min(minC, pose.y + v.y - g.height(x+v.x, z+v.z));
        }
      }
    }
    console.log(id.padEnd(18), "min wheel clearance", f(minC), " max tilt", f(maxT), "rad");
  }
}
// 9. pedestrian floor continuity: walking at sprint speed across the whole map never produces a jump > 0.5 m between 0.35 m steps
{
  let worst = 0, at=null;
  for (let z=480; z>-540; z-=40){
    let prev = g.height((await import("/home/claude/proj/src/geo/layout.js")).AVE.at(z, -60).x, z);
    for (let l=-60; l<=200; l+=0.35){
      const p=(await import("/home/claude/proj/src/geo/layout.js")).AVE.at(z,l);
      const h=g.height(p.x,p.z);
      if (Math.abs(h-prev)>worst){ worst=Math.abs(h-prev); at=[p.x,p.z]; }
      prev=h;
    }
  }
  console.log("max floor step between 0.35 m samples:", f(worst), at?.map(v=>v.toFixed(0)));
}
