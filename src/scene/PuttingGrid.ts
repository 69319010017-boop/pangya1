import * as THREE from 'three';
import { PIN_POS, getTerrainInfo } from '../scene/IceSpaCourse';

interface SlopeDot {
  x: number;
  z: number;
  nx: number;
  nz: number;
  phase: number;
}

export class PuttingGrid {
  public group = new THREE.Group();
  private dotsMesh: THREE.Points;
  private dots: SlopeDot[] = [];
  private dotPositions: Float32Array;

  constructor() {
    this.group.visible = false;

    const halfSize = 13;
    const step = 2.0;

    // 1. Grid lines conforming to green height
    const linePoints: number[] = [];
    for (let x = -halfSize; x <= halfSize; x += step) {
      for (let z = -halfSize; z < halfSize; z += 0.8) {
        const wx = PIN_POS.x + x;
        const wz1 = PIN_POS.z + z;
        const wz2 = PIN_POS.z + z + 0.8;
        const t1 = getTerrainInfo(wx, wz1);
        const t2 = getTerrainInfo(wx, wz2);
        if (t1.surface === 'green' && t2.surface === 'green') {
          linePoints.push(wx, t1.height + 0.04, wz1, wx, t2.height + 0.04, wz2);
        }
      }
    }
    for (let z = -halfSize; z <= halfSize; z += step) {
      for (let x = -halfSize; x < halfSize; x += 0.8) {
        const wz = PIN_POS.z + z;
        const wx1 = PIN_POS.x + x;
        const wx2 = PIN_POS.x + x + 0.8;
        const t1 = getTerrainInfo(wx1, wz);
        const t2 = getTerrainInfo(wx2, wz);
        if (t1.surface === 'green' && t2.surface === 'green') {
          linePoints.push(wx1, t1.height + 0.04, wz, wx2, t2.height + 0.04, wz);
        }
      }
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: '#d8fffa',
      transparent: true,
      opacity: 0.42,
    });
    this.group.add(new THREE.LineSegments(lineGeo, lineMat));

    // 2. Moving slope dots inside green cells (authentic Pangya style)
    for (let x = -halfSize + 1; x <= halfSize - 1; x += step) {
      for (let z = -halfSize + 1; z <= halfSize - 1; z += step) {
        const wx = PIN_POS.x + x;
        const wz = PIN_POS.z + z;
        const t = getTerrainInfo(wx, wz);
        if (t.surface === 'green') {
          this.dots.push({
            x: wx,
            z: wz,
            nx: t.normalX,
            nz: t.normalZ,
            phase: Math.random(),
          });
        }
      }
    }

    this.dotPositions = new Float32Array(this.dots.length * 3);
    const dotsGeo = new THREE.BufferGeometry();
    dotsGeo.setAttribute('position', new THREE.BufferAttribute(this.dotPositions, 3));
    const dotsMat = new THREE.PointsMaterial({
      color: '#ffef6e',
      size: 0.34,
      transparent: true,
      opacity: 0.92,
    });
    this.dotsMesh = new THREE.Points(dotsGeo, dotsMat);
    this.group.add(this.dotsMesh);
  }

  public setVisible(v: boolean) {
    this.group.visible = v;
  }

  public update(elapsed: number) {
    if (!this.group.visible) return;

    const attr = this.dotsMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];
      const slopeMag = Math.hypot(d.nx, d.nz);
      const speed = 0.25 + slopeMag * 3.8;
      const t = ((elapsed * speed + d.phase) % 1) - 0.5;
      const px = d.x + d.nx * 5.0 * t;
      const pz = d.z + d.nz * 5.0 * t;
      const py = getTerrainInfo(px, pz).height + 0.09;
      attr.setXYZ(i, px, py, pz);
    }
    attr.needsUpdate = true;
  }
}
