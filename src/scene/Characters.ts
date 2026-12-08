import * as THREE from 'three';

export type GolferAnimState = 'idle' | 'backswing' | 'swing' | 'celebrate';

export class GolfCharacters {
  public golferGroup = new THREE.Group();
  public caddieGroup = new THREE.Group();

  private hipPivot = new THREE.Group();
  private upperBody = new THREE.Group();
  private clubPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private twinTailL!: THREE.Group;
  private twinTailR!: THREE.Group;

  private animState: GolferAnimState = 'idle';
  private animTimer = 0;
  private backswingProgress = 0;

  constructor() {
    this.buildKoohGolfer();
    this.buildCaddie();
  }

  /**
   * Builds a stylized Kooh-inspired golfer matching the Pangya M reference image:
   * - Dark navy twin-tails with red eyes & bangs
   * - Dark indigo pirate-admiral coat with gold epaulets, crimson cuffs & white lace underskirt
   * - Tall brown boots with crimson folded cuffs, white sock trim & gold lacing
   * - Athletic forward-leaning golf address pose
   */
  private buildKoohGolfer() {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#ffe3d1', roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1b33', roughness: 0.42 });
    const hairHighlightMat = new THREE.MeshStandardMaterial({ color: '#33345e', roughness: 0.35 });
    const coatMat = new THREE.MeshStandardMaterial({ color: '#211d42', roughness: 0.58 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: '#a81c3e', roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2c44e',
      roughness: 0.32,
      metalness: 0.45,
    });
    const whiteLaceMat = new THREE.MeshStandardMaterial({ color: '#f9f8ff', roughness: 0.72 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#472517', roughness: 0.62 });
    const soleMat = new THREE.MeshStandardMaterial({ color: '#e6d8be', roughness: 0.7 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#c41e3a' });

    this.hipPivot.position.set(0, 0, 0);
    this.golferGroup.add(this.hipPivot);

    // Legs & Tall Pirate Boots (athletic stance wide along Z)
    for (const sz of [-0.16, 0.16]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 4, 10), skinMat);
      thigh.position.set(0.02, 0.68, sz);
      thigh.rotation.z = -0.08;
      this.hipPivot.add(thigh);

      const sockTop = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.06, 12), whiteLaceMat);
      sockTop.position.set(0.01, 0.56, sz);
      this.hipPivot.add(sockTop);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.11, 12), crimsonMat);
      cuff.position.set(0.01, 0.48, sz);
      this.hipPivot.add(cuff);

      const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.012, 6, 14), goldMat);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.set(0.01, 0.535, sz);
      this.hipPivot.add(cuffTrim);

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.36, 12), bootMat);
      bootShaft.position.set(0.0, 0.27, sz);
      this.hipPivot.add(bootShaft);

      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.3, 0.026), goldMat);
      lace.position.set(0.068, 0.27, sz);
      this.hipPivot.add(lace);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.14), bootMat);
      foot.position.set(0.05, 0.055, sz);
      this.hipPivot.add(foot);

      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), soleMat);
      toeCap.scale.set(1.15, 0.72, 0.96);
      toeCap.position.set(0.15, 0.055, sz);
      this.hipPivot.add(toeCap);
    }

    // White ruffled lace underskirt + flared navy admiral coat skirt
    const laceSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.33, 0.14, 16), whiteLaceMat);
    laceSkirt.position.set(0, 0.83, 0);
    this.hipPivot.add(laceSkirt);

    const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.31, 0.28, 16), coatMat);
    coatSkirt.position.set(0, 0.94, 0);
    this.hipPivot.add(coatSkirt);

    const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.014, 6, 20), crimsonMat);
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.set(0, 0.81, 0);
    this.hipPivot.add(skirtTrim);

    // Upper body (leaning slightly forward toward ball on +X)
    this.upperBody.position.set(0.02, 1.04, 0);
    this.upperBody.rotation.z = -0.26;
    this.hipPivot.add(this.upperBody);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.4, 12), coatMat);
    torso.position.y = 0.2;
    this.upperBody.add(torso);

    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.14), crimsonMat);
    lapel.position.set(0.13, 0.2, 0);
    this.upperBody.add(lapel);

    for (let b = 0; b < 3; b++) {
      for (const bz of [-0.045, 0.045]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), goldMat);
        btn.position.set(0.155, 0.1 + b * 0.09, bz);
        this.upperBody.add(btn);
      }
    }

    // Gold shoulder epaulets
    for (const sz of [-0.18, 0.18]) {
      const epPad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.11), goldMat);
      epPad.position.set(0, 0.39, sz);
      epPad.rotation.x = sz > 0 ? 0.2 : -0.2;
      this.upperBody.add(epPad);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 8), skinMat);
    neck.position.set(0, 0.43, 0);
    this.upperBody.add(neck);

    this.headGroup.position.set(0.02, 0.58, 0);
    this.headGroup.rotation.z = -0.22;
    this.upperBody.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), skinMat);
    this.headGroup.add(head);

    for (const ez of [-0.075, 0.075]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
      eye.scale.set(0.5, 1.25, 0.85);
      eye.position.set(0.18, -0.02, ez);
      this.headGroup.add(eye);
    }

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hairCap.rotation.z = 0.2;
    this.headGroup.add(hairCap);

    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 6), hairMat);
      bang.rotation.z = Math.PI + 0.35;
      bang.position.set(0.175, 0.06, i * 0.055);
      this.headGroup.add(bang);
    }

    const buildTwinTail = (sideSign: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(-0.08, 0.12, sideSign * 0.2);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 6, 10), hairHighlightMat);
      tie.rotation.y = Math.PI / 2;
      pivot.add(tie);

      const upperTail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.55, 8), hairMat);
      upperTail.position.set(-0.14, -0.24, sideSign * 0.08);
      upperTail.rotation.set(sideSign * 0.22, 0, -0.42);
      pivot.add(upperTail);

      const lowerTail = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.58, 8), hairHighlightMat);
      lowerTail.position.set(-0.29, -0.68, sideSign * 0.14);
      lowerTail.rotation.set(sideSign * 0.12, 0, -0.22);
      pivot.add(lowerTail);

      return pivot;
    };

    this.twinTailL = buildTwinTail(-1);
    this.twinTailR = buildTwinTail(1);
    this.headGroup.add(this.twinTailL);
    this.headGroup.add(this.twinTailR);

    this.clubPivot.position.set(0.14, 0.34, 0);
    this.upperBody.add(this.clubPivot);

    for (const sz of [-0.14, 0.14]) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 8), coatMat);
      sleeve.position.set(0.12, -0.14, sz * 0.6);
      sleeve.rotation.set(sz > 0 ? -0.35 : 0.35, 0, 0.42);
      this.clubPivot.add(sleeve);

      const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.06, 8), crimsonMat);
      sleeveCuff.position.set(0.2, -0.27, sz * 0.25);
      sleeveCuff.rotation.z = 0.42;
      this.clubPivot.add(sleeveCuff);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
      hand.position.set(0.23, -0.32, sz * 0.12);
      this.clubPivot.add(hand);
    }

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.016, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: '#e2ecf8', metalness: 0.65, roughness: 0.25 }),
    );
    shaft.position.set(0.38, -0.76, 0);
    shaft.rotation.z = 0.38;
    this.clubPivot.add(shaft);

    const clubHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#2b244d', roughness: 0.35, metalness: 0.4 }),
    );
    clubHead.scale.set(1.25, 0.72, 1.45);
    clubHead.position.set(0.58, -1.24, 0);
    this.clubPivot.add(clubHead);

    const faceGold = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.13), goldMat);
    faceGold.position.set(0.64, -1.24, 0);
    this.clubPivot.add(faceGold);
  }

  private buildCaddie() {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#ffe3d1', roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#c87cf5', roughness: 0.45 });
    const outfitMat = new THREE.MeshStandardMaterial({ color: '#ff6ba8', roughness: 0.58 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 4, 8), skinMat);
    body.position.y = 0.3;
    this.caddieGroup.add(body);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.24, 12), outfitMat);
    skirt.position.y = 0.15;
    this.caddieGroup.add(skirt);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 6, 14), whiteMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.04;
    this.caddieGroup.add(trim);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.18, 10), outfitMat);
    top.position.y = 0.37;
    this.caddieGroup.add(top);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), skinMat);
    head.position.y = 0.61;
    this.caddieGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      hairMat,
    );
    hair.position.y = 0.63;
    this.caddieGroup.add(hair);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), whiteMat);
    crown.position.set(0, 0.84, 0);
    this.caddieGroup.add(crown);
  }

  public setPositionAndAim(ballPos: THREE.Vector3, aimYawRad: number) {
    const fwdX = -Math.sin(aimYawRad);
    const fwdZ = -Math.cos(aimYawRad);
    const rightX = Math.cos(aimYawRad);
    const rightZ = -Math.sin(aimYawRad);

    this.golferGroup.position.set(
      ballPos.x - rightX * 0.78 - fwdX * 0.06,
      ballPos.y,
      ballPos.z - rightZ * 0.78 - fwdZ * 0.06,
    );
    this.golferGroup.rotation.y = aimYawRad;

    this.caddieGroup.position.set(
      ballPos.x + rightX * 1.95 + fwdX * 1.85,
      ballPos.y + 1.15,
      ballPos.z + rightZ * 1.95 + fwdZ * 1.85,
    );
    this.caddieGroup.rotation.y = aimYawRad - Math.PI * 0.75;
  }

  public setState(state: GolferAnimState) {
    this.animState = state;
    this.animTimer = 0;
  }

  public setBackswingProgress(p: number) {
    this.backswingProgress = Math.max(0, Math.min(1, p));
  }

  public update(elapsed: number, dt: number) {
    this.animTimer += dt;

    this.caddieGroup.position.y += Math.sin(elapsed * 2.4) * 0.0025;
    this.caddieGroup.rotation.z = Math.sin(elapsed * 1.7) * 0.06;

    this.twinTailL.rotation.z = Math.sin(elapsed * 2.4) * 0.05;
    this.twinTailR.rotation.z = Math.cos(elapsed * 2.4) * 0.05;

    if (this.animState === 'idle') {
      this.upperBody.rotation.y = Math.sin(elapsed * 1.8) * 0.025;
      this.clubPivot.rotation.set(0, 0, Math.sin(elapsed * 1.8) * 0.02);
    } else if (this.animState === 'backswing') {
      const a = this.backswingProgress;
      this.upperBody.rotation.y = -a * 0.62;
      this.clubPivot.rotation.set(a * 1.55, -a * 0.68, a * 0.32);
    } else if (this.animState === 'swing') {
      const t = Math.min(1, this.animTimer / 0.25);
      const ease = 1 - Math.pow(1 - t, 3);
      this.upperBody.rotation.y = -0.62 + ease * 1.48;
      this.clubPivot.rotation.set(1.55 - ease * 2.85, -0.68 + ease * 1.45, 0.32 - ease * 0.58);
    } else if (this.animState === 'celebrate') {
      this.upperBody.rotation.y = Math.sin(elapsed * 6) * 0.22;
      this.clubPivot.rotation.set(-1.6 + Math.sin(elapsed * 8) * 0.3, 0, 0);
    }
  }
}
