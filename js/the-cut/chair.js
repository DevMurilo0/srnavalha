import {Scene,Group,Mesh,WebGLRenderer,PerspectiveCamera,SpotLight,PlaneGeometry,ShadowMaterial,Box3,Vector3,PCFShadowMap,ACESFilmicToneMapping,PMREMGenerator,GLTFLoader,RoomEnvironment} from '../../assets/vendor/three/studio.js';

export async function mountChair(holder) {
 const renderer = new WebGLRenderer({antialias:true, alpha:true, powerPreference:'low-power'});
 let environment, model, floor, active = false, disposed = false;
 const scene = new Scene();
 const camera = new PerspectiveCamera(30,1,.05,30);
 const poster = holder.querySelector('img');
 const canvas = renderer.domElement;
 canvas.setAttribute('aria-hidden','true');
 renderer.shadowMap.enabled = true;
 renderer.shadowMap.type = PCFShadowMap;
 renderer.toneMapping = ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.05;
 function draw() {
  if (!active || disposed) return;
  const {clientWidth:w, clientHeight:h} = holder;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.position.set(1.52,1.6,3.25).sub(new Vector3(0,1,0)).normalize().multiplyScalar(Math.max(5.45,3.8/camera.aspect)).add(new Vector3(0,1,0));
  camera.lookAt(0,1,0);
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
  model.traverse(node=>{if (node.isMesh) {node.castShadow=true;node.receiveShadow=true}});
  const studio=new RoomEnvironment();
  const generator=new PMREMGenerator(renderer);
  environment=generator.fromScene(studio,.03);
  scene.environment=environment.texture;
  scene.environmentIntensity=.85;
  generator.dispose();studio.dispose();
  const spot=new SpotLight(0xf2f5ff,115,16,Math.PI/6,.65);
  spot.position.set(0,5.5,.5);spot.target.position.set(0,.6,0);spot.castShadow=true;
  spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-.0004;
  scene.add(spot,spot.target);
  floor=new Mesh(new PlaneGeometry(24,24),new ShadowMaterial({opacity:.19}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.005;floor.receiveShadow=true;scene.add(floor);
  holder.append(canvas);active=true;draw();poster.style.opacity='0';
  canvas.addEventListener('webglcontextlost',dispose,{once:true});
  resize.observe(holder);visibility.observe(holder);
 } catch (error) {dispose();throw error}
}
