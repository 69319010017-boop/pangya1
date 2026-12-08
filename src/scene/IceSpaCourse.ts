import * as THREE from 'three';
import { SurfaceType, TerrainSample } from '../types/golf';

export const TEE_POS = new THREE.Vector3(0, 7.54, 0);
export const PIN_POS = new THREE.Vector3(0, 0, -215.8); // 236 yards, -7.54m elevation
export const WATER_LEVEL = -1.8;
export const CUP_RADIUS = 0.24;
export const BALL_RADIUS = 0.095;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes deterministic terrain height and surface type at any (x, z) world coordinate.
 * Shared between 3D mesh generation and ball physics for 100% alignment.
 */
export function sampleTerrainRaw(x: number, z: number): { height: number; surface: SurfaceType } {
  // Base lake bed height
  let height = -2.8;
  let surface: SurfaceType = 'water';

  // 1. Tee Box Island & Snowy Village Shoulder (centered around x=0, z=0)
  const teeCircleR = Math.hypot(x, z);
  const teeShoulderR = Math.hypot(x / 30, (z + 2) / 22);
  if (teeShoulderR < 1.35) {
    const blend = 1 - smoothstep(0.82, 1.35, teeShoulderR);
    const teeHeight = 7.54 - smoothstep(10, 26, teeCircleR) * 0.6;
    height = mix(height, teeHeight, blend);
    if (teeCircleR <= 10.5) {
      surface = 'tee';
    } else if (height > WATER_LEVEL + 0.05) {
      surface = 'rough';
    }
  }

  // 2. Mid-course Frozen Ice Sheet & Snow Bank (z ~ -112)
  const midDx = (x - 2) / 25;
  const midDz = (z + 112) / 34;
  const midEll = Math.hypot(midDx, midDz);
  if (midEll < 1.25) {
    const blend = 1 - smoothstep(0.75, 1.25, midEll);
    const midY = mix(-2.8, -0.95, blend);
    if (midY > height) {
      height = midY;
      const iceCore = Math.hypot((x - 2) / 17, (z + 112) / 22);
      if (height > WATER_LEVEL + 0.05) {
        surface = iceCore < 0.92 ? 'ice' : 'fairway';
      }
    }
  }

  // 3. Green Island (centered at PIN_POS: x=0, z=-215.8)
  const gx = x - PIN_POS.x;
  const gz = z - PIN_POS.z;
  const angle = Math.atan2(gz, gx);
  const organicFactor = 1 + 0.07 * Math.sin(angle * 3 + 0.5) + 0.04 * Math.cos(angle * 5);
  const greenIslandDist = Math.hypot(gx / (29 * organicFactor), gz / (27 * organicFactor));

  if (greenIslandDist < 1.3) {
    const islandBlend = 1 - smoothstep(0.8, 1.3, greenIslandDist);
    // Gentle green undulations (0 at exact pin position)
    const greenSlope =
      0.28 * Math.sin(gx * 0.14) +
      0.16 * (gz / 16) +
      0.08 * Math.cos(gx * 0.22 + gz * 0.18) -
      0.08;
    const islandY = mix(-2.8, greenSlope, islandBlend);

    if (islandY > height) {
      height = islandY;
      const greenRadiusDist = Math.hypot(gx / (16 * organicFactor), gz / (14.5 * organicFactor));

      // Two snow bunkers guarding front-left and front-right of green
      const bunkerLeft = Math.hypot((gx + 12) / 5.2, (gz - 14) / 3.8);
      const bunkerRight = Math.hypot((gx - 11.5) / 5.2, (gz - 12.5) / 3.8);

      if (bunkerLeft < 1.0 || bunkerRight < 1.0) {
        const bDist = Math.min(bunkerLeft, bunkerRight);
        height -= (1 - smoothstep(0.2, 1.0, bDist)) * 0.45;
        surface = 'bunker';
      } else if (greenRadiusDist <= 1.0 && height > WATER_LEVEL + 0.2) {
        surface = 'green';
      } else if (height > WATER_LEVEL + 0.05) {
        surface = 'rough';
      }
    }
  }

  // 4. Outer perimeter snow ridges (left/right & behind green) for scenic framing
  const sideDist = Math.abs(x);
  if (sideDist > 42 || z < -252 || z > 24) {
    const edgeFactor = Math.max(
      smoothstep(42, 90, sideDist),
      smoothstep(-252, -295, z),
      smoothstep(24, 48, z),
    );
    const hillWave =
      Math.sin(x * 0.06) * 2.2 +
      Math.cos(z * 0.05) * 2.0 +
      Math.sin((x + z) * 0.09) * 1.1;
    const ridgeHeight = -2.2 + edgeFactor * (14 + hillWave);
    if (ridgeHeight > height) {
      height = ridgeHeight;
      if (height > WATER_LEVEL + 0.05) {
        surface = 'oob';
      }
    }
  }

  if (height <= WATER_LEVEL + 0.03) {
    surface = 'water';
  }

  return { height, surface };
}

export function getTerrainInfo(x: number, z: number): TerrainSample {
  const center = sampleTerrainRaw(x, z);
  const eps = 0.25;
  const hL = sampleTerrainRaw(x - eps, z).height;
  const hR = sampleTerrainRaw(x + eps, z).height;
  const hD = sampleTerrainRaw(x, z - eps).height;
  const hU = sampleTerrainRaw(x, z + eps).height;

  const normal = new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
  return {
    height: center.height,
    surface: center.surface,
    normalX: normal.x,
    normalY: normal.y,
    normalZ: normal.z,
  };
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Soft radial ice glow
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(215, 245, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(135, 200, 255, 0.32)');
  grad.addColorStop(1, 'rgba(100, 175, 245, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Draw 6-branch snowflake pattern matching Ice Spa tee box
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(240, 252, 255, 0.85)';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(160, 225, 255, 0.9)';
  ctx.shadowBlur = 10;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main spoke
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -195);
    ctx.stroke();

    // Inner & outer V-branches
    for (const [dist, len] of [
      [58, 36],
      [108, 54],
      [152, 34],
    ]) {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -dist);
      ctx.lineTo(-len * 0.72, -dist - len * 0.72);
      ctx.moveTo(0, -dist);
      ctx.lineTo(len * 0.72, -dist - len * 0.72);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Center hexagon ring
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * 32;
    const py = Math.sin(a) * 32;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CourseVisuals {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  flagMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  update: (elapsed: number) => void;
}

export function createIceSpaCourse(): CourseVisuals {
  const group = new THREE.Group();

  // 1. High-resolution vertex-colored terrain mesh
  const minX = -105;
  const maxX = 105;
  const minZ = -285;
  const maxZ = 45;
  const segX = 150;
  const segZ = 240;

  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);

  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const colorMap: Record<SurfaceType, THREE.Color> = {
    tee: new THREE.Color('#77b9f2'),
    fairway: new THREE.Color('#dceeff'),
    ice: new THREE.Color('#8cd7ff'),
    rough: new THREE.Color('#c8d9f8'),
    bunker: new THREE.Color('#e9eef7'),
    green: new THREE.Color('#79d9c7'),
    water: new THREE.Color('#3b73b8'),
    oob: new THREE.Color('#d9e4fb'),
  };

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const sample = sampleTerrainRaw(vx, vz);
    posAttr.setY(i, sample.height);

    const c = colorMap[sample.surface].clone();
    // Subtle organic variation
    const shade = 0.96 + 0.04 * Math.sin(vx * 0.25) * Math.cos(vz * 0.25);
    c.multiplyScalar(shade);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.06,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Glowing Snowflake Tee Box Decal
  const snowflakeGeo = new THREE.CircleGeometry(10.2, 48);
  snowflakeGeo.rotateX(-Math.PI / 2);
  const snowflakeMat = new THREE.MeshBasicMaterial({
    map: createSnowflakeTexture(),
    transparent: true,
    depthWrite: false,
  });
  const snowflakeMesh = new THREE.Mesh(snowflakeGeo, snowflakeMat);
  snowflakeMesh.position.set(TEE_POS.x, TEE_POS.y + 0.03, TEE_POS.z);
  group.add(snowflakeMesh);

  // 3. Frozen Lake / Hot Spring Water Surface
  const waterGeo = new THREE.PlaneGeometry(260, 360, 32, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#4ea7e8',
    emissive: '#1e4a7a',
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, -120);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 4. Cup (Hole) + Flagpole + Flag + Pin Laser Beacon
  const cupGeo = new THREE.CylinderGeometry(CUP_RADIUS, CUP_RADIUS, 0.06, 24);
  const cupMat = new THREE.MeshBasicMaterial({ color: '#101824' });
  const cupMesh = new THREE.Mesh(cupGeo, cupMat);
  cupMesh.position.set(PIN_POS.x, PIN_POS.y + 0.005, PIN_POS.z);
  group.add(cupMesh);

  const cupRimGeo = new THREE.RingGeometry(CUP_RADIUS, CUP_RADIUS + 0.05, 24);
  cupRimGeo.rotateX(-Math.PI / 2);
  const cupRimMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const cupRim = new THREE.Mesh(cupRimGeo, cupRimMat);
  cupRim.position.set(PIN_POS.x, PIN_POS.y + 0.015, PIN_POS.z);
  group.add(cupRim);

  // Flagpole
  const poleGeo = new THREE.CylinderGeometry(0.035, 0.045, 3.6, 12);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#f3f7ff', roughness: 0.3 });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(PIN_POS.x, PIN_POS.y + 1.8, PIN_POS.z);
  pole.castShadow = true;
  group.add(pole);

  // Flag (bright cyan/mint like Pangya Ice Spa)
  const flagGeo = new THREE.PlaneGeometry(1.15, 0.65, 8, 2);
  const flagMat = new THREE.MeshStandardMaterial({
    color: '#2de2d6',
    emissive: '#0c5e5a',
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(PIN_POS.x + 0.58, PIN_POS.y + 3.2, PIN_POS.z);
  group.add(flagMesh);

  // Tall translucent cyan-green vertical Pin Beacon
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.18, 52, 12, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#4ef5d6',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.position.set(PIN_POS.x, PIN_POS.y + 26, PIN_POS.z);
  group.add(beaconMesh);

  return {
    group,
    waterMesh,
    flagMesh,
    beaconMesh,
    update(elapsed: number) {
      waterMesh.position.y = WATER_LEVEL + Math.sin(elapsed * 1.4) * 0.03;
      flagMesh.rotation.y = Math.sin(elapsed * 4.2) * 0.16;
      (beaconMesh.material as THREE.MeshBasicMaterial).opacity =
        0.28 + 0.1 * Math.sin(elapsed * 2.5);
    },
  };
}
