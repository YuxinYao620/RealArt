// Reused from scripts/results_site/index.html: only function name and UI visibility binding adapted.
function addMethodAxes(p){for(const a of p.axes)p.sc.remove(a);p.axes=[];
  for(const j of p.joints){const d=new THREE.Vector3(...j.d).normalize(),o=new THREE.Vector3(...j.o);
    // revolute: axis line through the origin; prismatic: arrow along the direction (motion sense), from the origin
    const ln=j.t==='r'?new THREE.Line(new THREE.BufferGeometry().setFromPoints([o.clone().addScaledVector(d,-.6),o.clone().addScaledVector(d,.6)]),new THREE.LineBasicMaterial({color:0xff3b30}))
                      :new THREE.ArrowHelper(d,o,.45,0x00a0ff,.08,.045);
    ln.visible=true;p.sc.add(ln);p.axes.push(ln);}}
