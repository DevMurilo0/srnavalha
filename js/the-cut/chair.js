import {Scene,Group,Mesh,WebGLRenderer,PerspectiveCamera,SpotLight,DirectionalLight,PlaneGeometry,ShadowMaterial,Box3,Vector3,PCFShadowMap,ACESFilmicToneMapping,PMREMGenerator,GLTFLoader,RoomEnvironment} from '../../assets/vendor/three/studio.js';

export async function mountChair(holder) {
 const renderer = new WebGLRenderer({antialias:true, alpha:true, powerPreference:'low-power'});
 let environment, model, floor, active = false, disposed = false;
 const scene = new Scene();
 const camera = new PerspectiveCamera(29,1,.05,30);
 const poster = holder.querySelector('img');
 const canvas = renderer.domElement;
 canvas.setAttribute('aria-hidden','true');
 renderer.shadowMap.enabled = true;
 renderer.shadowMap.type = PCFShadowMap;
 renderer.toneMapping = ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.12;
 function draw() {
  if (!active || disposed) return;
  const {clientWidth:w, clientHeight:h} = holder;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  const target = new Vector3(0,1.03,0);
  const distance = Math.max(4.85,4.15/camera.aspect);
  camera.position.set(.26,.11,1).normalize().multiplyScalar(distance).add(target);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 const resize = new ResizeObserver(draw);
 const visibility = new IntersectionObserver(([entry]) => {active=entry.isIntersecting;draw()});
 function dispose() {
  if (disposed) return;
  disposed=true;
  visibility.disconnect();resize.disconnect();
  canvas.remove();poster.style.opacity='';
  const textures = new Set();
  scene.traverse(node=>{
   node.geometry?.dispose();
   if (!node.material) return;
   for (const material of [].concat(node.material)) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
   }
  });
  textures.forEach(texture=>texture.dispose());
  environment?.dispose();renderer.dispose();
 }
 try {
  model=(await new GLTFLoader().loadAsync('assets/models/barber-chair.glb')).scene;
  const bounds=new Box3().setFromObject(model);
  const scale=2/bounds.getSize(new Vector3()).y;
  const center=bounds.getCenter(new Vector3());
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  const pedestal=new Group();pedestal.add(model);scene.add(pedestal);
  model.traverse(node=>{
   if (!node.isMesh) return;
   node.castShadow=true;node.receiveShadow=true;
   for (const material of [].concat(node.material||[])) {
    if (!material.isMeshStandardMaterial) continue;
    const name=material.name||'';
    if (/metal|chrome|steel|chrom/i.test(name)) {
     material.metalness=Math.max(material.metalness,.86);
     material.roughness=Math.min(material.roughness,.27);
     material.envMapIntensity=1.35;
    } else if (/leather|couro|fabric|upholster/i.test(name)) {
     material.roughness=Math.max(.43,Math.min(.64,material.roughness));
     material.envMapIntensity=.85;
    }
   }
  });
  const studio=new RoomEnvironment();
  const generator=new PMREMGenerator(renderer);
  environment=generator.fromScene(studio,.03);
  scene.environment=environment.texture;
  scene.environmentIntensity=1.05;
  generator.dispose();studio.dispose();
  const spot=new SpotLight(0xe8f3ff,125,16,Math.PI/5.7,.82);
  spot.position.set(0,5.5,1.05);spot.target.position.set(0,.65,0);spot.castShadow=true;
  spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-.00025;spot.shadow.normalBias=.015;
  scene.add(spot,spot.target);
  const fill=new DirectionalLight(0xaecce5,.45);fill.position.set(-3,1.8,4);scene.add(fill);
  const rim=new DirectionalLight(0xe0efff,.75);rim.position.set(2,2.6,-3);scene.add(rim);
  floor=new Mesh(new PlaneGeometry(24,24),new ShadowMaterial({opacity:.24}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.005;floor.receiveShadow=true;scene.add(floor);
  holder.append(canvas);active=true;draw();poster.style.opacity='0';
  canvas.addEventListener('webglcontextlost',dispose,{once:true});
  resize.observe(holder);visibility.observe(holder);
 } catch (error) {dispose();throw error}
}
