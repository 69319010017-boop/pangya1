import * as THREE from 'three';
import { getTerrainInfo } from './IceSpaCourse';

function createSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Classic Ice Spa twilight sky gradient (deep indigo -> purple -> soft pink -> warm horizon)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#101548');
  grad.addColorStop(0.28, '#2b2b7a');
  grad.addColorStop(0.48, '#6a52a8');
  grad.addColorStop(0.62, '#c89bd3');
  grad.addColorStop(0.74, '#f8dce8');
  grad.addColorStop(1.0, '#d6e3fb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft stylized clouds
  const drawCloud = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const cGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
    cGrad.addColorStop(0, `rgba(255, 250, 255, ${alpha})`);
    cGrad.addColorStop(1, 'rgba(255, 240, 252, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 24; i++) {
    const cx = ((i * 97) % w);
    const cy = h * (0.44 + ((i * 31) % 24) * 0.01);
    drawCloud(cx, cy, 70 + (i % 5) * 28, 22 + (i % 3) * 10, 0.35 + (i % 3) * 0.12);
  }

  // Faint twilight stars near zenith
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173 + 29) % w;
    const sy = (i * 53 + 11) % (h * 0.32);
    const r = (i % 3 === 0) ? 1.8 : 1.0;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIgloo(scale = 1): THREE.Group {
  const g = new THREE.Group();

  // Ice block dome
  const domeGeo = new THREE.SphereGeometry(4.8, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const domeMat = new THREE.MeshStandardMaterial({
    color: '#9ec8f5',
    roughness: 0.55,
    metalness: 0.08,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.scale.set(1.05, 0.92, 1.05);
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // Thick white snow cap roof
  const roofGeo = new THREE.SphereGeometry(5.0, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.32);
  const roofMat = new THREE.MeshStandardMaterial({ color: '#f7fbff', roughness: 0.85 });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.25;
  roof.scale.set(1.06, 0.94, 1.06);
  g.add(roof);

  // Entrance tunnel
  const tunnelGeo = new THREE.CylinderGeometry(1.45, 1.55, 2.5, 12, 1, false, 0, Math.PI);
  tunnelGeo.rotateZ(Math.PI / 2);
  tunnelGeo.rotateY(Math.PI / 2);
  const tunnel = new THREE.Mesh(tunnelGeo, domeMat);
  tunnel.position.set(0, 0.35, 4.4);
  g.add(tunnel);

  // Wooden door
  const doorGeo = new THREE.BoxGeometry(1.5, 1.9, 0.2);
  const doorMat = new THREE.MeshStandardMaterial({ color: '#7a4b2a', roughness: 0.8 });
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, 0.95, 5.4);
  g.add(door);

  // Warm glowing arched window
  const winGeo = new THREE.CircleGeometry(0.85, 16);
  const winMat = new THREE.MeshBasicMaterial({ color: '#ffcf6e' });
  const win = new THREE.Mesh(winGeo, winMat);
  win.position.set(0, 2.75, 4.55);
  g.add(win);

  const frameGeo = new THREE.RingGeometry(0.82, 0.98, 16);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#6b4226' });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.set(0, 2.75, 4.58);
  g.add(frame);

  g.scale.setScalar(scale);
  return g;
}

function createDuckSpa(): { group: THREE.Group; duck: THREE.Group } {
  const group = new THREE.Group();

  // Wooden/snow spa tub rim
  const rimGeo = new THREE.TorusGeometry(2.3, 0.36, 10, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: '#d7cabd', roughness: 0.75 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = 0.25;
  group.add(rim);

  const waterGeo = new THREE.CircleGeometry(2.2, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#5ec9ff',
    emissive: '#1b5f8f',
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.22;
  group.add(water);

  // Cute Yellow Rubber Duck
  const duck = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#ffdc2e', roughness: 0.38 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1d28', roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), yellowMat);
  body.scale.set(1.35, 0.85, 1.0);
  body.position.y = 0.72;
  duck.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.65, 10), yellowMat);
  tail.rotation.z = -0.9;
  tail.position.set(1.1, 0.95, 0);
  duck.add(tail);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), yellowMat);
  head.position.set(-0.75, 1.55, 0);
  duck.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 10), orangeMat);
  beak.rotation.z = Math.PI / 2;
  beak.scale.set(0.65, 1, 1.2);
  beak.position.set(-1.32, 1.48, 0);
  duck.add(beak);

  // Cool sunglasses (classic Pangya Ice Spa detail!)
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.72), darkMat);
  glass.position.set(-1.18, 1.66, 0);
  duck.add(glass);

  duck.rotation.y = 0.4;
  group.add(duck);

  return { group, duck };
}

function createPenguin(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({ color: '#1e2738', roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f5f8ff', roughness: 0.7 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#ff9624', roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.5, 6, 12), blackMat);
  body.position.y = 0.55;
  g.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 10), whiteMat);
  belly.scale.set(0.95, 1.35, 0.6);
  belly.position.set(0, 0.5, 0.16);
  g.add(belly);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 8), orangeMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.85, 0.34);
  g.add(beak);

  for (const sx of [-0.13, 0.13]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), orangeMat);
    foot.position.set(sx, 0.03, 0.1);
    g.add(foot);
  }

  g.scale.setScalar(scale);
  return g;
}

function createHotAirBalloon(): THREE.Group {
  const g = new THREE.Group();

  // Red balloon envelope
  const envGeo = new THREE.SphereGeometry(5.8, 18, 16);
  const envMat = new THREE.MeshStandardMaterial({ color: '#e6394c', roughness: 0.55 });
  const env = new THREE.Mesh(envGeo, envMat);
  env.scale.set(1, 1.2, 1);
  env.position.y = 5;
  g.add(env);

  // White Pangya emblem stripe
  const stripeGeo = new THREE.TorusGeometry(5.65, 0.42, 8, 24);
  stripeGeo.rotateX(Math.PI / 2);
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.y = 5.4;
  g.add(stripe);

  // Airship gondola underneath
  const hullGeo = new THREE.CapsuleGeometry(1.5, 4.2, 6, 12);
  hullGeo.rotateZ(Math.PI / 2);
  const hullMat = new THREE.MeshStandardMaterial({ color: '#586985', roughness: 0.5, metalness: 0.25 });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = -3.8;
  g.add(hull);

  // Ropes
  const ropeMat = new THREE.MeshBasicMaterial({ color: '#d9c6a5' });
  for (const [rx, rz] of [
    [-1.4, -0.9],
    [1.4, -0.9],
    [-1.4, 0.9],
    [1.4, 0.9],
  ]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5, 6), ropeMat);
    rope.position.set(rx, -1.2, rz);
    g.add(rope);
  }

  return g;
}

function createSnowPine(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: '#5b3f2b', roughness: 0.9 }),
  );
  trunk.position.y = 1.1;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: '#4c7596', roughness: 0.8 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f3f8ff', roughness: 0.85 });

  for (let i = 0; i < 3; i++) {
    const r = 2.1 - i * 0.45;
    const h = 2.5 - i * 0.25;
    const y = 2.6 + i * 1.45;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), foliageMat);
    cone.position.y = y;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.88, h * 0.55, 9), snowMat);
    cap.position.y = y + h * 0.25;
    g.add(cap);
  }

  g.scale.setScalar(scale);
  return g;
}

export interface PropsController {
  group: THREE.Group;
  update: (elapsed: number, dt: number) => void;
}

export function createIceSpaProps(): PropsController {
  const group = new THREE.Group();

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(520, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(),
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(0, 0, -100);
  group.add(skyDome);

  // 2. Distant Snowy Mountain Peaks
  const peakMat = new THREE.MeshStandardMaterial({
    color: '#d9e3ff',
    roughness: 0.85,
  });
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 310 + (i % 3) * 35;
    const px = Math.cos(angle) * dist;
    const pz = -110 + Math.sin(angle) * dist;
    const h = 42 + (i % 5) * 18;
    const r = 45 + (i % 4) * 14;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), peakMat);
    peak.position.set(px, h * 0.36 - 8, pz);
    peak.rotation.y = i * 0.7;
    group.add(peak);
  }

  // 3. Igloos flanking Tee Box + mid-course mini igloo
  const leftIgloo = createIgloo(1.15);
  leftIgloo.position.set(-19, getTerrainInfo(-19, -9).height - 0.1, -9);
  leftIgloo.rotation.y = 0.65;
  group.add(leftIgloo);

  const rightIgloo = createIgloo(1.05);
  rightIgloo.position.set(21, getTerrainInfo(21, -11).height - 0.1, -11);
  rightIgloo.rotation.y = -0.75;
  group.add(rightIgloo);

  const midIgloo = createIgloo(0.85);
  midIgloo.position.set(-12, getTerrainInfo(-12, -128).height - 0.1, -128);
  midIgloo.rotation.y = 0.4;
  group.add(midIgloo);

  // 4. Hot Spring Tub + Yellow Rubber Duck
  const { group: duckSpa, duck } = createDuckSpa();
  const duckX = 5.8;
  const duckZ = -11.5;
  duckSpa.position.set(duckX, getTerrainInfo(duckX, duckZ).height - 0.05, duckZ);
  group.add(duckSpa);

  // 5. Penguins around Tee, Mid-Island, and Green
  const penguins: { mesh: THREE.Group; phase: number; baseY: number }[] = [];
  const penguinCoords: [number, number, number][] = [
    [-7.5, -10.5, 0.5],
    [2.8, -12.5, -0.3],
    [8.8, -10.2, -0.8],
    [-4.5, -118, 0.2],
    [9.2, -114, -0.4],
    [-14.5, -214, 0.8],
    [15.2, -218, -0.6],
  ];
  penguinCoords.forEach(([px, pz, rot], idx) => {
    const p = createPenguin(0.95);
    const py = getTerrainInfo(px, pz).height;
    p.position.set(px, py, pz);
    p.rotation.y = rot;
    group.add(p);
    penguins.push({ mesh: p, phase: idx * 1.3, baseY: py });
  });

  // 6. Red Hot Air Balloon / Airship
  const balloon = createHotAirBalloon();
  balloon.position.set(-17, 25, -115);
  group.add(balloon);

  // 7. Snow Pine Trees on distant hills and flanks
  const pineCoords: [number, number, number][] = [
    [-34, -30, 1.3],
    [35, -28, 1.2],
    [-48, -95, 1.6],
    [48, -110, 1.5],
    [-45, -195, 1.4],
    [45, -205, 1.5],
    [-26, -245, 1.35],
    [25, -248, 1.25],
    [0, -256, 1.5],
  ];
  for (const [tx, tz, sc] of pineCoords) {
    const tree = createSnowPine(sc);
    tree.position.set(tx, getTerrainInfo(tx, tz).height - 0.2, tz);
    group.add(tree);
  }

  // 8. Snowfall Particle System
  const snowCount = 1200;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 140;
    snowPositions[i * 3 + 1] = Math.random() * 55;
    snowPositions[i * 3 + 2] = -260 + Math.random() * 290;
    snowSpeeds[i] = 2.0 + Math.random() * 2.5;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));

  const snowMat = new THREE.PointsMaterial({
    color: '#ffffff',
    size: 0.42,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  group.add(snowPoints);

  return {
    group,
    update(elapsed: number, dt: number) {
      // Bobbing rubber duck
      duck.position.y = Math.sin(elapsed * 2.1) * 0.06;
      duck.rotation.z = Math.sin(elapsed * 1.6) * 0.04;

      // Floating hot air balloon
      balloon.position.y = 25 + Math.sin(elapsed * 0.65) * 1.4;
      balloon.position.x = -17 + Math.sin(elapsed * 0.22) * 3.0;
      balloon.rotation.y = Math.sin(elapsed * 0.3) * 0.15;

      // Cute penguin waddle
      for (const p of penguins) {
        p.mesh.rotation.z = Math.sin(elapsed * 3.0 + p.phase) * 0.05;
        p.mesh.position.y = p.baseY + Math.abs(Math.sin(elapsed * 3.0 + p.phase)) * 0.03;
      }

      // Snowfall animation
      const pos = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let y = pos.getY(i) - snowSpeeds[i] * dt;
        let x = pos.getX(i) + Math.sin(elapsed + i) * 0.35 * dt;
        if (y < -4) {
          y = 50;
          x = (Math.random() - 0.5) * 140;
        }
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    },
  };
}
