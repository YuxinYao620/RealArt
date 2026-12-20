// Extracted from scripts/results_site/index.html; source preserved.
const PAL=[[78,121,167],[242,142,43],[225,87,89],[118,183,178],[89,161,79],[237,201,72],[176,122,161],[255,157,167],[156,117,95],
 [186,176,172],[27,158,119],[217,95,2],[117,112,179],[231,41,138],[102,166,30],[230,171,2],[166,118,29],[102,102,102]];
const BOX=new THREE.BoxGeometry(1/64*0.94,1/64*0.94,1/64*0.94);
function voxelGroup(v){const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));const xyz=b(v.vox),pt=v.part?b(v.part):new Uint8Array(xyz.length/3);
  const n=xyz.length/3,by={};for(let i=0;i<n;i++)(by[pt[i]]||(by[pt[i]]=[])).push(i);
  const g=new THREE.Group();g.userData.n=n;const m4=new THREE.Matrix4();
  const lo=[64,64,64],hi=[0,0,0];for(let i=0;i<3*n;i++){const a=i%3;if(xyz[i]<lo[a])lo[a]=xyz[i];if(xyz[i]>hi[a])hi[a]=xyz[i];}
  g.userData.bbox=new THREE.Box3(new THREE.Vector3(...lo.map(x=>x/64-.5)),new THREE.Vector3(...hi.map(x=>(x+1)/64-.5)));
  for(const k in by){const ids=by[k],c=v.part?PAL[k%PAL.length]:[150,150,150];
    const im=new THREE.InstancedMesh(BOX,new THREE.MeshLambertMaterial({color:new THREE.Color(c[0]/255,c[1]/255,c[2]/255)}),ids.length);
    ids.forEach((i,j)=>{m4.makeTranslation((xyz[3*i]+.5)/64-.5,(xyz[3*i+1]+.5)/64-.5,(xyz[3*i+2]+.5)/64-.5);im.setMatrixAt(j,m4);});
    const pg=new THREE.Group();pg.name='part_'+k;pg.add(im);g.add(pg);}
  return g;}
function pose(p,s){
  // chained like IP articulation_utils (transform[k] = transform[parent(k)] @ M_k, all joints in the rest frame):
  // a child follows its parent; a part with no joint of its own still rides on its parent's motion
  const J={},P=p.par||{},T={};for(const j of p.joints)J[j.p]=j;
  const M=k=>{if(T[k])return T[k];const j=J[k];let m=new THREE.Matrix4();
    if(j){const q=j.r[0]+(j.r[1]-j.r[0])*s,d=new THREE.Vector3(...j.d).normalize();
      if(j.t==='r'){const o=new THREE.Vector3(...j.o);m=new THREE.Matrix4().makeTranslation(o.x,o.y,o.z).multiply(new THREE.Matrix4().makeRotationAxis(d,q)).multiply(new THREE.Matrix4().makeTranslation(-o.x,-o.y,-o.z));}
      else m.makeTranslation(d.x*q,d.y*q,d.z*q);}
    T[k]=m;if(P[k]!=null&&+P[k]!==+k)T[k]=M(+P[k]).clone().multiply(m);return T[k];};
  // rest = the group's own transform before any posing (identity for voxel panels; GLB hosts may carry one)
  for(const k in p.parts){if(+k<0)continue;const g=p.parts[k];
    if(!g.userData.rest)g.userData.rest=new THREE.Matrix4().compose(g.position,g.quaternion,g.scale);
    M(+k).clone().multiply(g.userData.rest).decompose(g.position,g.quaternion,g.scale);}}
