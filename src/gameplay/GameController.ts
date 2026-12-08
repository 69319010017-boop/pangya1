import * as THREE from 'three';
import { SoundManager } from '../audio/SoundManager';
import { BallPhysics } from '../physics/BallPhysics';
import { CLUBS, selectRecommendedClub } from '../physics/Clubs';
import { GolfCharacters } from '../scene/Characters';
import {
  BALL_RADIUS,
  PIN_POS,
  TEE_POS,
  getTerrainInfo,
} from '../scene/IceSpaCourse';
import { PuttingGrid } from '../scene/PuttingGrid';
import { GamePhase, SpecialShotType, SpinInput, SurfaceType, WindState } from '../types/golf';
import { HUD } from '../ui/HUD';
import { GaugeResult } from '../ui/SwingGauge';
import { CameraController } from './CameraController';

export class GameController {
  public ballMesh: THREE.Mesh;
  public aimLineMesh: THREE.Line;
  public trailLine: THREE.Line;

  private ballAimArrowGroup = new THREE.Group();
  private arrowMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private turnHighlightTimer = 0;

  private physics = new BallPhysics();
  private camCtrl: CameraController;
  private characters: GolfCharacters;
  private puttingGrid: PuttingGrid;
  private hud: HUD;
  private sound: SoundManager;

  private phase: GamePhase = 'aiming';
  private shotNumber = 1;
  private pangCoins = 0;
  private specialEnergy = 50; // Start with 50% SP so skills can be used immediately
  private clubIndex = 1; // 2W default
  private aimYawRad = 0;
  private uiAimDir: -1 | 0 | 1 = 0;
  private fineAimToggle = false;
  private spin: SpinInput = { x: 0, y: 0 };
  private activeSpecial: SpecialShotType = 'none';
  private focusActive = false;
  private wind: WindState = { speedMs: 2, angleRad: Math.PI * 0.25 };
  private lastSafePos = TEE_POS.clone();
  private currentSurface: SurfaceType = 'tee';
  private previewActive = false;
  private keysPressed = new Set<string>();
  private trailPoints: THREE.Vector3[] = [];
  private swingPauseTimer = 0;
  private pendingGaugeResult: GaugeResult | null = null;
  private currentShotIsPangya = false;

  constructor(params: {
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    hudRoot: HTMLElement;
    characters: GolfCharacters;
    puttingGrid: PuttingGrid;
    sound: SoundManager;
  }) {
    this.camCtrl = new CameraController(params.camera);
    this.characters = params.characters;
    this.puttingGrid = params.puttingGrid;
    this.sound = params.sound;

    // Golf ball mesh
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 16, 12);
    const ballMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.25,
      emissive: '#a8d8ff',
      emissiveIntensity: 0.12,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    params.scene.add(this.ballMesh);

    // 3D Ground Aim Arrow right underneath the golf ball!
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#4ef5ff',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo = new THREE.RingGeometry(0.2, 0.26, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    this.ballAimArrowGroup.add(ringMesh);

    this.arrowMat = new THREE.MeshBasicMaterial({
      color: '#54f6ff',
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Arrow shape pointing toward -Z right beneath & in front of the golf ball
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.07, 0.24);
    arrowShape.lineTo(0.07, 0.24);
    arrowShape.lineTo(0.07, 0.88);
    arrowShape.lineTo(0.22, 0.88);
    arrowShape.lineTo(0, 1.32);
    arrowShape.lineTo(-0.22, 0.88);
    arrowShape.lineTo(-0.07, 0.88);
    arrowShape.closePath();

    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    // Shape XY (+Y = forward) rotated -PI/2 around X -> +Y maps to -Z!
    arrowGeo.rotateX(-Math.PI / 2);
    const arrowMesh = new THREE.Mesh(arrowGeo, this.arrowMat);
    this.ballAimArrowGroup.add(arrowMesh);

    // Small rear tail indicator under ball so direction is unmistakable
    const tailGeo = new THREE.PlaneGeometry(0.09, 0.34);
    tailGeo.rotateX(-Math.PI / 2);
    const tailMesh = new THREE.Mesh(tailGeo, this.arrowMat);
    tailMesh.position.set(0, 0, 0.05);
    this.ballAimArrowGroup.add(tailMesh);

    params.scene.add(this.ballAimArrowGroup);

    // Dotted Aim Direction Guide Line on Ground
    const aimGeo = new THREE.BufferGeometry();
    aimGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -1], 3));
    const aimMat = new THREE.LineDashedMaterial({
      color: '#66f7ff',
      dashSize: 0.8,
      gapSize: 0.5,
      transparent: true,
      opacity: 0.82,
    });
    this.aimLineMesh = new THREE.Line(aimGeo, aimMat);
    params.scene.add(this.aimLineMesh);

    // Ball Flight Trail
    const trailGeo = new THREE.BufferGeometry();
    const trailMat = new THREE.LineBasicMaterial({
      color: '#ff96e6',
      transparent: true,
      opacity: 0.85,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    params.scene.add(this.trailLine);

    this.hud = new HUD(params.hudRoot, {
      onGaugeAction: () => this.handleGaugeAction(),
      onClubStep: (delta) => this.stepClub(delta),
      onSpinChange: (s) => {
        this.spin = s;
      },
      onTogglePreview: () => this.togglePreview(),
      onToggleSound: () => {
        this.sound.muted = !this.sound.muted;
        this.refreshHUD();
      },
      onRestart: () => this.resetHole(),
      onSelectSpecial: (type) => this.toggleSpecial(type),
      onToggleFocusSkill: () => this.toggleFocusSkill(),
      onAimHoldChange: (dir) => {
        this.uiAimDir = dir;
        if (dir !== 0) {
          this.turnHighlightTimer = 0.25;
        }
      },
      onAimCenterPin: () => {
        if (this.phase !== 'aiming') return;
        this.sound.playClick(720);
        this.aimTowardPin();
        this.turnHighlightTimer = 0.35;
        this.refreshHUD();
      },
      onToggleFineAim: () => {
        this.sound.playClick(660);
        this.fineAimToggle = !this.fineAimToggle;
        this.refreshHUD();
      },
    });

    this.physics.setEvents({
      onBounce: (surface, speed) => {
        this.sound.playBounce(surface, speed);
      },
      onPinHit: () => {
        this.sound.playPinHit();
      },
      onWaterHazard: () => this.handleWaterHazard(),
      onHoleOut: () => this.handleHoleOut(),
      onSettled: (pos, surface) => this.handleBallSettled(pos, surface),
    });

    this.bindKeyboard();
    this.resetHole();
  }

  private bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return; // Prevent holding Spacebar from auto-firing step 2 & 3!
        this.handleGaugeAction();
      } else if (e.code === 'Escape') {
        if (this.phase === 'gauge_power') {
          this.phase = 'aiming';
          this.hud.gauge.reset();
          this.characters.setState('idle');
          this.sound.playClick(420);
        }
      } else if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.togglePreview();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        this.stepClub(-1);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.stepClub(1);
      } else {
        this.keysPressed.add(e.code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysPressed.delete(e.code);
    });
  }

  public resetHole() {
    this.phase = 'aiming';
    this.shotNumber = 1;
    this.pangCoins = 0;
    this.specialEnergy = 50;
    this.spin = { x: 0, y: 0 };
    this.activeSpecial = 'none';
    this.focusActive = false;
    this.uiAimDir = 0;
    this.previewActive = false;
    this.hud.setSpinDot(this.spin);
    this.hud.gauge.reset();
    this.hud.gauge.setEnabled(true);

    const startPos = TEE_POS.clone();
    startPos.y = getTerrainInfo(startPos.x, startPos.z).height + BALL_RADIUS;
    this.physics.position.copy(startPos);
    this.physics.active = false;
    this.lastSafePos.copy(startPos);
    this.currentSurface = 'tee';

    this.trailPoints = [];
    this.updateTrailGeometry();

    this.rollNewWind();
    this.aimTowardPin();
    this.clubIndex = selectRecommendedClub(this.getYardsToPin(), 'tee');
    this.characters.setState('idle');
    this.characters.golferGroup.visible = true;
    this.characters.caddieGroup.visible = true;
    this.puttingGrid.setVisible(false);

    this.camCtrl.mode = 'address';
    this.camCtrl.snapToAddress(this.physics.position, this.aimYawRad);
    this.refreshHUD();
  }

  private rollNewWind() {
    this.wind = {
      speedMs: 1 + Math.floor(Math.random() * 7),
      angleRad: Math.random() * Math.PI * 2,
    };
  }

  private aimTowardPin() {
    const dx = PIN_POS.x - this.physics.position.x;
    const dz = PIN_POS.z - this.physics.position.z;
    this.aimYawRad = Math.atan2(-dx, -dz);
  }

  private getYardsToPin(): number {
    const dx = PIN_POS.x - this.physics.position.x;
    const dz = PIN_POS.z - this.physics.position.z;
    return Math.hypot(dx, dz) / 0.9144;
  }

  private stepClub(delta: number) {
    if (this.phase !== 'aiming') return;
    this.sound.playClick(760);
    if (this.currentSurface === 'green') {
      this.clubIndex = CLUBS.findIndex((c) => c.isPutter);
      this.refreshHUD();
      return;
    }
    const maxNonPutter = CLUBS.length - 2;
    this.clubIndex = Math.max(0, Math.min(maxNonPutter, this.clubIndex + delta));
    this.refreshHUD();
  }

  private togglePreview() {
    if (this.phase !== 'aiming') return;
    this.sound.playClick(620);
    this.previewActive = !this.previewActive;
    this.camCtrl.mode = this.previewActive ? 'preview' : 'address';
    this.puttingGrid.setVisible(this.previewActive || this.currentSurface === 'green');
    this.refreshHUD();
  }

  private toggleSpecial(type: SpecialShotType) {
    const cost = type === 'spike' ? 30 : 50;
    if (this.phase !== 'aiming' || this.specialEnergy < cost || CLUBS[this.clubIndex].isPutter) {
      return;
    }
    this.sound.playClick(840);
    this.activeSpecial = this.activeSpecial === type ? 'none' : type;
    this.refreshHUD();
  }

  private toggleFocusSkill() {
    if (this.phase !== 'aiming') return;
    if (!this.focusActive && this.specialEnergy < 25) return;
    this.sound.playClick(920);
    this.focusActive = !this.focusActive;
    this.refreshHUD();
  }

  private handleGaugeAction() {
    if (this.phase === 'aiming') {
      this.previewActive = false;
      this.uiAimDir = 0;
      this.camCtrl.mode = 'address';
      this.phase = 'gauge_power';
      this.hud.gauge.startPower();
      this.characters.setState('backswing');
      this.sound.playClick(640);
    } else if (this.phase === 'gauge_power') {
      this.phase = 'gauge_impact';
      this.hud.gauge.lockPower();
      this.sound.playClick(780);
    } else if (this.phase === 'gauge_impact') {
      const res = this.hud.gauge.lockImpact();
      this.beginSwing(res);
    }
  }

  private beginSwing(res: GaugeResult) {
    this.phase = 'swinging';
    this.pendingGaugeResult = res;
    this.swingPauseTimer = 0.22;
    this.hud.gauge.setEnabled(false);
    this.characters.setState('swing');
  }

  private executeShot(res: GaugeResult) {
    const club = CLUBS[this.clubIndex];
    this.currentShotIsPangya = res.isPangya;

    let specialUsed: SpecialShotType = 'none';
    const cost = this.activeSpecial === 'spike' ? 30 : 50;
    if (this.activeSpecial !== 'none' && this.specialEnergy >= cost && !club.isPutter) {
      specialUsed = this.activeSpecial;
      this.specialEnergy = Math.max(0, this.specialEnergy - cost);
    }
    this.activeSpecial = 'none';

    let windDamp = 1.0;
    if (this.focusActive && this.specialEnergy >= 25) {
      this.specialEnergy = Math.max(0, this.specialEnergy - 25);
      windDamp = 0.5;
    }
    this.focusActive = false;

    if (res.isPangya) {
      const bonus = 25 + Math.round(res.powerPct * 20);
      this.pangCoins += bonus;
      this.specialEnergy = Math.min(100, this.specialEnergy + 35);
      const label =
        specialUsed === 'tomahawk'
          ? '🔥 โทมาฮอว์ก ปังย่า!!'
          : specialUsed === 'cobra'
            ? '⚡ คอบร้า ปังย่า!!'
            : specialUsed === 'spike'
              ? '🌀 สไปก์ ปังย่า!!'
              : '✨ ปังย่า!!';
      this.hud.showBanner(label, 'pangya');
    } else if (Math.abs(res.impactError) < 0.35 && res.powerPct > 0.45) {
      this.pangCoins += 10;
      this.specialEnergy = Math.min(100, this.specialEnergy + 15);
      this.hud.showBanner('ตีเยี่ยม!', 'good', 1300);
    }

    this.sound.playSwing(res.isPangya, Boolean(club.isPutter));

    this.trailPoints = [this.physics.position.clone()];
    (this.trailLine.material as THREE.LineBasicMaterial).color.set(
      res.isPangya ? '#59f0ff' : '#ffb8ec',
    );

    this.physics.launch({
      startPos: this.physics.position.clone(),
      aimYawRad: this.aimYawRad,
      club,
      powerPct: res.powerPct,
      impactError: res.impactError,
      isPangya: res.isPangya,
      spin: { ...this.spin },
      wind: { ...this.wind },
      specialShot: specialUsed,
      windDamp,
      startSurface: this.currentSurface,
    });

    this.phase = 'flight';
    this.camCtrl.mode = club.isPutter ? 'green' : 'follow';
    this.aimLineMesh.visible = false;
    this.ballAimArrowGroup.visible = false;
    this.refreshHUD();
  }

  private handleBallSettled(pos: THREE.Vector3, surface: SurfaceType) {
    this.currentSurface = surface;
    this.lastSafePos.copy(pos);
    this.shotNumber += 1;
    this.phase = 'aiming';
    this.spin = { x: 0, y: 0 };
    this.hud.setSpinDot(this.spin);
    this.hud.gauge.reset();
    this.hud.gauge.setEnabled(true);

    if (surface === 'green') {
      this.hud.showBanner('⛳ ขึ้นกรีน!', 'good', 1600);
      this.puttingGrid.setVisible(true);
    } else {
      this.puttingGrid.setVisible(false);
    }

    this.rollNewWind();
    this.aimTowardPin();
    this.clubIndex = selectRecommendedClub(this.getYardsToPin(), surface);
    this.characters.setState('idle');
    this.camCtrl.mode = 'address';
    this.aimLineMesh.visible = true;
    this.ballAimArrowGroup.visible = true;
    this.refreshHUD();
  }

  private handleWaterHazard() {
    this.sound.playWaterSplash();
    this.hud.showBanner('💧 ตกน้ำ! (+1 ช็อต)', 'warn', 2100);
    this.phase = 'water_penalty';

    window.setTimeout(() => {
      if (this.phase !== 'water_penalty') return;
      this.shotNumber += 2;
      this.physics.position.copy(this.lastSafePos);
      this.physics.active = false;
      this.currentSurface = getTerrainInfo(this.lastSafePos.x, this.lastSafePos.z).surface;
      this.phase = 'aiming';
      this.hud.gauge.reset();
      this.hud.gauge.setEnabled(true);
      this.aimTowardPin();
      this.clubIndex = selectRecommendedClub(this.getYardsToPin(), this.currentSurface);
      this.characters.setState('idle');
      this.camCtrl.mode = 'address';
      this.aimLineMesh.visible = true;
      this.ballAimArrowGroup.visible = true;
      this.trailPoints = [];
      this.updateTrailGeometry();
      this.refreshHUD();
    }, 1500);
  }

  private handleHoleOut() {
    this.phase = 'hole_out';
    this.sound.playCupDrop();
    this.sound.playCelebration();
    this.characters.setState('celebrate');
    this.aimLineMesh.visible = false;
    this.ballAimArrowGroup.visible = false;
    this.puttingGrid.setVisible(false);

    const bonus = this.shotNumber === 1 ? 300 : this.shotNumber === 2 ? 120 : 50;
    this.pangCoins += bonus + (this.currentShotIsPangya ? 40 : 0);

    const bannerText =
      this.shotNumber === 1
        ? '🌟 โฮลอินวัน!!'
        : this.shotNumber === 2
          ? '🐦 เบอร์ดี้!!'
          : this.shotNumber === 3
            ? '⛳ พาร์!'
            : 'ลงหลุม!';
    this.hud.showBanner(bannerText, 'pangya', 2200);

    this.refreshHUD();
    window.setTimeout(() => {
      this.hud.showSummary(this.shotNumber, this.pangCoins);
    }, 1700);
  }

  private updateAimIndicators(elapsed: number, isTurning: boolean) {
    const showAim =
      this.phase === 'aiming' || this.phase === 'gauge_power' || this.phase === 'gauge_impact';
    this.aimLineMesh.visible = showAim;
    this.ballAimArrowGroup.visible = showAim;
    if (!showAim) return;

    // Position and rotate the 3D arrow directly under the golf ball!
    const groundY = getTerrainInfo(this.physics.position.x, this.physics.position.z).height;
    this.ballAimArrowGroup.position.set(
      this.physics.position.x,
      groundY + 0.035,
      this.physics.position.z,
    );
    this.ballAimArrowGroup.rotation.y = this.aimYawRad;

    const highlighted = isTurning || this.turnHighlightTimer > 0;
    this.arrowMat.color.set(highlighted ? '#ffe347' : '#54f6ff');
    this.ringMat.color.set(highlighted ? '#ffe347' : '#4ef5ff');
    const pulse = highlighted
      ? 1.12 + 0.08 * Math.sin(elapsed * 16)
      : 1.0 + 0.03 * Math.sin(elapsed * 4);
    this.ballAimArrowGroup.scale.set(pulse, 1, pulse);

    // Dotted forward aim line
    const club = CLUBS[this.clubIndex];
    const previewDist = club.isPutter ? Math.min(18, this.getYardsToPin() + 2) : 26;
    const dirX = -Math.sin(this.aimYawRad);
    const dirZ = -Math.cos(this.aimYawRad);

    const start = this.physics.position.clone().add(new THREE.Vector3(0, 0.05, 0));
    const endX = start.x + dirX * previewDist;
    const endZ = start.z + dirZ * previewDist;
    const endY = club.isPutter
      ? getTerrainInfo(endX, endZ).height + 0.08
      : start.y + 0.05;

    const attr = this.aimLineMesh.geometry.attributes.position as THREE.BufferAttribute;
    attr.setXYZ(0, start.x, start.y, start.z);
    attr.setXYZ(1, endX, endY, endZ);
    attr.needsUpdate = true;
    this.aimLineMesh.computeLineDistances();
  }

  private updateTrailGeometry() {
    if (this.trailPoints.length < 2) {
      this.trailLine.visible = false;
      return;
    }
    this.trailLine.visible = true;
    this.trailLine.geometry.setFromPoints(this.trailPoints);
  }

  public update(elapsed: number, dt: number) {
    if (this.turnHighlightTimer > 0) {
      this.turnHighlightTimer = Math.max(0, this.turnHighlightTimer - dt);
    }

    let isTurning = false;
    if (this.phase === 'aiming') {
      const fine =
        this.fineAimToggle ||
        this.keysPressed.has('ShiftLeft') ||
        this.keysPressed.has('ShiftRight');
      const turnSpeed = fine ? 0.32 : 1.05;

      let dirDelta = this.uiAimDir;
      if (this.keysPressed.has('ArrowLeft') || this.keysPressed.has('KeyA')) dirDelta += 1;
      if (this.keysPressed.has('ArrowRight') || this.keysPressed.has('KeyD')) dirDelta -= 1;

      if (dirDelta !== 0) {
        this.aimYawRad += Math.sign(dirDelta) * turnSpeed * dt;
        isTurning = true;
        this.refreshHUD();
      }
    }

    this.hud.gauge.update(dt, {
      onAutoLockPower: () => {
        if (this.phase === 'gauge_power') {
          this.phase = 'gauge_impact';
          this.sound.playClick(780);
        }
      },
      onAutoMiss: (missedRes) => {
        if (this.phase === 'gauge_impact') {
          this.beginSwing(missedRes);
        }
      },
    });

    if (this.phase === 'gauge_power') {
      const pct = (this.hud.gauge.cursor - 0.14) / (1 - 0.14);
      this.characters.setBackswingProgress(pct);
    }

    if (this.phase === 'swinging') {
      this.swingPauseTimer -= dt;
      if (this.swingPauseTimer <= 0 && this.pendingGaugeResult) {
        const res = this.pendingGaugeResult;
        this.pendingGaugeResult = null;
        this.executeShot(res);
      }
    }

    if (this.phase === 'flight') {
      this.physics.step(dt);
      const lastPt = this.trailPoints[this.trailPoints.length - 1];
      if (!lastPt || lastPt.distanceTo(this.physics.position) > 0.65) {
        this.trailPoints.push(this.physics.position.clone());
        if (this.trailPoints.length > 140) this.trailPoints.shift();
        this.updateTrailGeometry();
      }
    }

    this.ballMesh.position.copy(this.physics.position);
    if (this.phase === 'aiming' || this.phase === 'gauge_power' || this.phase === 'gauge_impact') {
      this.characters.setPositionAndAim(this.physics.position, this.aimYawRad);
    }
    this.characters.update(elapsed, dt);

    this.updateAimIndicators(elapsed, isTurning);
    this.puttingGrid.update(elapsed);

    this.camCtrl.update(dt, {
      ballPos: this.physics.position,
      aimYawRad: this.aimYawRad,
      isPutting: this.currentSurface === 'green',
    });
  }

  private refreshHUD() {
    const elevDelta = PIN_POS.y - (this.physics.position.y - BALL_RADIUS);
    this.hud.updateStats({
      shot: this.shotNumber,
      scoreDelta: this.shotNumber - 3,
      pang: this.pangCoins,
      specialEnergy: this.specialEnergy,
      yardsToPin: this.getYardsToPin(),
      elevationDeltaM: elevDelta,
      surface: this.currentSurface,
      club: CLUBS[this.clubIndex],
      wind: this.wind,
      aimYawRad: this.aimYawRad,
      activeSpecial: this.activeSpecial,
      focusActive: this.focusActive,
      fineAim: this.fineAimToggle,
      isPreview: this.previewActive,
      muted: this.sound.muted,
    });
  }
}
