import * as THREE from 'three';
import { SoundManager } from './audio/SoundManager';
import { GameController } from './gameplay/GameController';
import { GolfCharacters } from './scene/Characters';
import { createIceSpaCourse } from './scene/IceSpaCourse';
import { createIceSpaProps } from './scene/IceSpaProps';
import { PuttingGrid } from './scene/PuttingGrid';
import './style.css';

const app = document.querySelector<HTMLElement>('#app')!;

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
app.appendChild(renderer.domElement);

// Scene & Twilight Fog
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#9d90cc', 0.0018);

// Camera
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 1200);

// Lighting (cool sky + warm twilight sun)
const hemiLight = new THREE.HemisphereLight('#d6d9ff', '#5e76b8', 1.15);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight('#ffe4f0', 1.55);
dirLight.position.set(45, 75, 35);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 350;
dirLight.shadow.camera.left = -90;
dirLight.shadow.camera.right = 90;
dirLight.shadow.camera.top = 90;
dirLight.shadow.camera.bottom = -250;
scene.add(dirLight);

// Course, Props, Characters, Putting Grid
const course = createIceSpaCourse();
scene.add(course.group);

const props = createIceSpaProps();
scene.add(props.group);

const characters = new GolfCharacters();
scene.add(characters.golferGroup);
scene.add(characters.caddieGroup);

const puttingGrid = new PuttingGrid();
scene.add(puttingGrid.group);

const sound = new SoundManager();

const controller = new GameController({
  scene,
  camera,
  hudRoot: app,
  characters,
  puttingGrid,
  sound,
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  course.update(elapsed);
  props.update(elapsed, dt);
  controller.update(elapsed, dt);

  renderer.render(scene, camera);
}

animate();
