import * as THREE from 'three';
import { BALL_RADIUS, CUP_RADIUS, PIN_POS, WATER_LEVEL, getTerrainInfo } from '../scene/IceSpaCourse';
import { ClubDef, SpecialShotType, SpinInput, SurfaceType, WindState } from '../types/golf';

const GRAVITY = 9.81;
const AIR_DRAG = 0.0042;

export interface BallSimEvents {
  onBounce?: (surface: SurfaceType, speed: number) => void;
  onWaterHazard?: () => void;
  onHoleOut?: () => void;
  onSettled?: (pos: THREE.Vector3, surface: SurfaceType) => void;
  onPinHit?: () => void;
}

export class BallPhysics {
  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public active = false;
  public inAir = false;
  public currentSurface: SurfaceType = 'tee';

  private spin: SpinInput = { x: 0, y: 0 };
  private specialShot: SpecialShotType = 'none';
  private windDamp = 1.0;
  private wind: WindState = { speedMs: 1, angleRad: 0 };
  private flightTime = 0;
  private hasBounced = false;
  private pinHitCooldown = 0;
  private events: BallSimEvents = {};

  public setEvents(events: BallSimEvents) {
    this.events = events;
  }

  public launch(params: {
    startPos: THREE.Vector3;
    aimYawRad: number; // 0 = -Z
    club: ClubDef;
    powerPct: number; // 0.05..1.05
    impactError: number; // -1..1 (0 = Pangya!)
    isPangya: boolean;
    spin: SpinInput;
    wind: WindState;
    specialShot: SpecialShotType;
    windDamp?: number;
    startSurface: SurfaceType;
  }) {
    const {
      startPos,
      aimYawRad,
      club,
      powerPct,
      impactError,
      isPangya,
      spin,
      wind,
      specialShot,
      windDamp = 1.0,
      startSurface,
    } = params;

    this.position.copy(startPos);
    this.spin = { ...spin };
    this.wind = { ...wind };
    this.specialShot = specialShot;
    this.windDamp = windDamp;
    this.flightTime = 0;
    this.hasBounced = false;
    this.pinHitCooldown = 0;
    this.active = true;

    // Surface lie penalty
    let lieFactor = 1.0;
    if (startSurface === 'rough') lieFactor = club.roughPenalty;
    else if (startSurface === 'bunker') lieFactor = club.bunkerPenalty;

    // Miss penalty when missing Pangya zone
    const missPenalty = isPangya ? 1.0 : 1.0 - Math.abs(impactError) * 0.14;
    const effectivePower = Math.max(0.06, powerPct * lieFactor * missPenalty);

    // Aim deviation from missed impact
    const yawDeviation = isPangya ? 0 : impactError * (club.isPutter ? 0.08 : 0.16);
    const totalYaw = aimYawRad + yawDeviation;
    const dirX = -Math.sin(totalYaw);
    const dirZ = -Math.cos(totalYaw);

    if (club.isPutter) {
      // Putting stays on ground
      this.inAir = false;
      const puttSpeed = effectivePower * 9.8; // 100% ~= 35m on flat green
      this.velocity.set(dirX * puttSpeed, 0, dirZ * puttSpeed);
      return;
    }

    // Calibrated launch speed for realistic + Pangya carry distances
    // Flat range calibrated so 100% power matches club.maxYards * 0.9144 meters
    const targetMeters = club.maxYards * 0.9144;
    let loftRad = THREE.MathUtils.degToRad(club.loftDeg);

    // Adjust loft slightly by topspin/backspin
    if (spin.y < 0) loftRad += Math.abs(spin.y) * 0.07; // backspin flies higher
    if (spin.y > 0) loftRad -= spin.y * 0.05; // topspin flies lower

    if (specialShot === 'tomahawk') {
      loftRad = Math.max(loftRad, THREE.MathUtils.degToRad(34));
    } else if (specialShot === 'cobra') {
      loftRad = THREE.MathUtils.degToRad(8.5);
    } else if (specialShot === 'spike') {
      loftRad = Math.max(THREE.MathUtils.degToRad(11), loftRad * 0.78);
    }

    // Empirical calibration against AIR_DRAG = 0.0042
    const sin2 = Math.max(0.28, Math.sin(2 * loftRad));
    const baseSpeed = Math.sqrt((targetMeters * GRAVITY) / sin2) * 1.115;
    const spikeBoost = specialShot === 'spike' ? 1.08 : 1.0;
    const speed = baseSpeed * effectivePower * spikeBoost;

    const horiz = Math.cos(loftRad) * speed;
    const vert = Math.sin(loftRad) * speed;

    this.velocity.set(dirX * horiz, vert, dirZ * horiz);
    this.position.y += 0.04;
    this.inAir = true;
  }

  public step(dt: number) {
    if (!this.active) return;

    const subSteps = 4;
    const h = dt / subSteps;

    for (let i = 0; i < subSteps; i++) {
      if (!this.active) break;
      this.subStep(h);
    }
  }

  private subStep(dt: number) {
    this.flightTime += dt;
    if (this.pinHitCooldown > 0) this.pinHitCooldown -= dt;

    const terrain = getTerrainInfo(this.position.x, this.position.z);
    this.currentSurface = terrain.surface;

    // 1. Check cup capture!
    const dxPin = this.position.x - PIN_POS.x;
    const dzPin = this.position.z - PIN_POS.z;
    const distPin = Math.hypot(dxPin, dzPin);

    if (distPin < CUP_RADIUS && this.position.y <= PIN_POS.y + 0.25) {
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed < 8.5) {
        this.position.set(PIN_POS.x, PIN_POS.y - 0.05, PIN_POS.z);
        this.velocity.set(0, 0, 0);
        this.active = false;
        this.events.onHoleOut?.();
        return;
      }
    }

    // Flagpole collision check
    if (
      this.pinHitCooldown <= 0 &&
      distPin < 0.14 &&
      this.position.y >= PIN_POS.y &&
      this.position.y <= PIN_POS.y + 3.5
    ) {
      this.pinHitCooldown = 0.25;
      this.velocity.x *= -0.35;
      this.velocity.z *= -0.35;
      this.velocity.y *= 0.4;
      this.events.onPinHit?.();
    }

    if (this.inAir) {
      // Wind vector (angleRad: 0 = blowing toward -Z)
      const windVx = -Math.sin(this.wind.angleRad) * this.wind.speedMs;
      const windVz = -Math.cos(this.wind.angleRad) * this.wind.speedMs;
      const windFactor = (this.specialShot === 'cobra' ? 0.12 : 0.38) * this.windDamp;

      const speed = this.velocity.length();
      const dragAccX = -AIR_DRAG * this.velocity.x * speed;
      const dragAccY = -AIR_DRAG * this.velocity.y * speed;
      const dragAccZ = -AIR_DRAG * this.velocity.z * speed;

      // Side curve from spin.x
      const horizLen = Math.hypot(this.velocity.x, this.velocity.z) || 1;
      const rightX = -this.velocity.z / horizLen;
      const rightZ = this.velocity.x / horizLen;
      const curveAccel = this.spin.x * 3.4;

      // Cobra mid-flight lift boost
      let extraLift = 0;
      if (this.specialShot === 'cobra' && this.flightTime > 0.35 && this.flightTime < 1.3) {
        extraLift = 6.2;
      }
      // Backspin hang lift
      if (this.spin.y < 0) {
        extraLift += Math.abs(this.spin.y) * 1.4;
      }

      this.velocity.x += (dragAccX + windVx * windFactor + rightX * curveAccel) * dt;
      this.velocity.y += (dragAccY - GRAVITY + extraLift) * dt;
      this.velocity.z += (dragAccZ + windVz * windFactor + rightZ * curveAccel) * dt;

      this.position.addScaledVector(this.velocity, dt);

      // Ground impact check
      const afterTerrain = getTerrainInfo(this.position.x, this.position.z);
      if (this.position.y <= afterTerrain.height + BALL_RADIUS) {
        if (afterTerrain.surface === 'water') {
          this.position.y = WATER_LEVEL - 0.15;
          this.velocity.set(0, 0, 0);
          this.active = false;
          this.events.onWaterHazard?.();
          return;
        }

        this.position.y = afterTerrain.height + BALL_RADIUS;
        this.handleBounce(afterTerrain);
      }
    } else {
      // Ground rolling physics
      const groundTerrain = getTerrainInfo(this.position.x, this.position.z);
      if (groundTerrain.surface === 'water') {
        this.position.y = WATER_LEVEL - 0.15;
        this.velocity.set(0, 0, 0);
        this.active = false;
        this.events.onWaterHazard?.();
        return;
      }

      this.position.y = groundTerrain.height + BALL_RADIUS;

      // Slope gravity acceleration along surface gradient
      const slopeAccelX = groundTerrain.normalX * GRAVITY * 0.9;
      const slopeAccelZ = groundTerrain.normalZ * GRAVITY * 0.9;

      this.velocity.x += slopeAccelX * dt;
      this.velocity.z += slopeAccelZ * dt;

      // Surface rolling friction
      const friction = this.getRollingFriction(groundTerrain.surface);
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 0.001) {
        const drop = Math.min(horizSpeed, friction * dt);
        const scale = (horizSpeed - drop) / horizSpeed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;
      }

      this.position.x += this.velocity.x * dt;
      this.position.z += this.velocity.z * dt;

      // Re-snap height after moving
      const nextTerrain = getTerrainInfo(this.position.x, this.position.z);
      this.position.y = nextTerrain.height + BALL_RADIUS;
      this.currentSurface = nextTerrain.surface;

      if (nextTerrain.surface === 'water') {
        this.position.y = WATER_LEVEL - 0.15;
        this.velocity.set(0, 0, 0);
        this.active = false;
        this.events.onWaterHazard?.();
        return;
      }

      // Stop threshold
      const finalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const slopeMag = Math.hypot(nextTerrain.normalX, nextTerrain.normalZ);
      if (finalSpeed < 0.12 && slopeMag < 0.18) {
        this.velocity.set(0, 0, 0);
        this.active = false;
        this.events.onSettled?.(this.position.clone(), nextTerrain.surface);
      }
    }
  }

  private handleBounce(terrain: ReturnType<typeof getTerrainInfo>) {
    const impactSpeed = Math.abs(this.velocity.y);
    this.events.onBounce?.(terrain.surface, impactSpeed);

    // Tomahawk sticks on first bounce!
    if (this.specialShot === 'tomahawk' && !this.hasBounced) {
      this.hasBounced = true;
      this.velocity.multiplyScalar(0.06);
      this.velocity.y = 0;
      this.inAir = false;
      return;
    }

    this.hasBounced = true;

    const restitutionMap: Record<SurfaceType, number> = {
      tee: 0.42,
      fairway: 0.42,
      ice: 0.58,
      rough: 0.18,
      bunker: 0.07,
      green: 0.34,
      water: 0,
      oob: 0.3,
    };

    const e = restitutionMap[terrain.surface] ?? 0.35;
    const normal = new THREE.Vector3(terrain.normalX, terrain.normalY, terrain.normalZ);
    const vn = this.velocity.dot(normal);

    if (vn < 0) {
      this.velocity.addScaledVector(normal, -(1 + e) * vn);
    }

    // Backspin / Topspin effect on first bounce
    const horizLen = Math.hypot(this.velocity.x, this.velocity.z) || 1;
    const fwdX = this.velocity.x / horizLen;
    const fwdZ = this.velocity.z / horizLen;

    if (this.spin.y < 0) {
      // Backspin checks or pulls ball backward slightly
      const checkFactor = Math.abs(this.spin.y) * 0.48;
      this.velocity.x -= fwdX * horizLen * checkFactor;
      this.velocity.z -= fwdZ * horizLen * checkFactor;
      this.spin.y *= 0.25;
    } else if (this.spin.y > 0) {
      // Topspin kicks forward
      this.velocity.x += fwdX * this.spin.y * 2.8;
      this.velocity.z += fwdZ * this.spin.y * 2.8;
      this.spin.y *= 0.35;
    }

    // Damping on bounce
    if (terrain.surface === 'bunker') {
      this.velocity.x *= 0.32;
      this.velocity.z *= 0.32;
    } else if (terrain.surface === 'rough') {
      this.velocity.x *= 0.52;
      this.velocity.z *= 0.52;
    } else if (terrain.surface === 'ice') {
      this.velocity.x *= 0.94;
      this.velocity.z *= 0.94;
    } else {
      this.velocity.x *= 0.78;
      this.velocity.z *= 0.78;
    }

    if (this.velocity.y < 1.35) {
      this.velocity.y = 0;
      this.inAir = false;
    }
  }

  private getRollingFriction(surface: SurfaceType): number {
    switch (surface) {
      case 'ice':
        return 0.42;
      case 'green':
        return 1.25;
      case 'fairway':
      case 'tee':
        return 2.6;
      case 'rough':
        return 6.8;
      case 'bunker':
        return 11.5;
      default:
        return 3.5;
    }
  }
}
