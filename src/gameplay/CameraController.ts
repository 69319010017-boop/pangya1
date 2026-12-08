import * as THREE from 'three';
import { PIN_POS, getTerrainInfo } from '../scene/IceSpaCourse';
import { CameraMode } from '../types/golf';

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private initialized = false;

  public mode: CameraMode = 'address';

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public snapToAddress(ballPos: THREE.Vector3, aimYawRad: number) {
    const dirX = -Math.sin(aimYawRad);
    const dirZ = -Math.cos(aimYawRad);
    this.currentPos.set(
      ballPos.x - dirX * 5.2,
      ballPos.y + 2.15,
      ballPos.z - dirZ * 5.2,
    );
    this.currentLook.set(ballPos.x + dirX * 26, ballPos.y + 0.6, ballPos.z + dirZ * 26);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  public update(dt: number, params: {
    ballPos: THREE.Vector3;
    aimYawRad: number;
    isPutting: boolean;
    landingPreviewPos?: THREE.Vector3;
  }) {
    const { ballPos, aimYawRad, isPutting } = params;
    const dirX = -Math.sin(aimYawRad);
    const dirZ = -Math.cos(aimYawRad);

    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (this.mode === 'address') {
      if (isPutting) {
        targetPos.set(ballPos.x - dirX * 4.4, ballPos.y + 2.2, ballPos.z - dirZ * 4.4);
        targetLook.set(PIN_POS.x, PIN_POS.y + 0.4, PIN_POS.z);
      } else {
        targetPos.set(ballPos.x - dirX * 5.2, ballPos.y + 2.15, ballPos.z - dirZ * 5.2);
        targetLook.set(ballPos.x + dirX * 28, ballPos.y + 0.65, ballPos.z + dirZ * 28);
      }
    } else if (this.mode === 'preview') {
      // Hover near green looking back slightly or overhead pin view
      targetPos.set(PIN_POS.x + 8, PIN_POS.y + 18, PIN_POS.z + 24);
      targetLook.set(PIN_POS.x, PIN_POS.y + 0.5, PIN_POS.z);
    } else if (this.mode === 'follow') {
      const groundH = getTerrainInfo(ballPos.x, ballPos.z).height;
      const camY = Math.max(groundH + 2.4, ballPos.y + 2.8);
      targetPos.set(ballPos.x - dirX * 8.5, camY, ballPos.z - dirZ * 8.5);
      targetLook.copy(ballPos);
    } else if (this.mode === 'green') {
      targetPos.set(PIN_POS.x + 4.5, PIN_POS.y + 3.6, PIN_POS.z + 6.5);
      targetLook.copy(ballPos);
    }

    if (!this.initialized) {
      this.currentPos.copy(targetPos);
      this.currentLook.copy(targetLook);
      this.initialized = true;
    } else {
      const lerpFactor = 1 - Math.exp(-6.5 * dt);
      this.currentPos.lerp(targetPos, lerpFactor);
      this.currentLook.lerp(targetLook, lerpFactor);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
