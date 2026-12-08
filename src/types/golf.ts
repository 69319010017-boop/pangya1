export type SurfaceType =
  | 'tee'
  | 'fairway'
  | 'ice'
  | 'rough'
  | 'bunker'
  | 'green'
  | 'water'
  | 'oob';

export type SpecialShotType = 'none' | 'tomahawk' | 'cobra' | 'spike';

export type GamePhase =
  | 'aiming'
  | 'gauge_power'
  | 'gauge_impact'
  | 'swinging'
  | 'flight'
  | 'settling'
  | 'water_penalty'
  | 'hole_out';

export type CameraMode = 'address' | 'preview' | 'follow' | 'green';

export interface ClubDef {
  id: string;
  nameTh: string;
  shortName: string;
  maxYards: number;
  loftDeg: number;
  baseSpin: number; // backspin factor
  isPutter?: boolean;
  roughPenalty: number; // 1.0 = no penalty, 0.7 = 70% power
  bunkerPenalty: number;
}

export interface WindState {
  speedMs: number; // 1 - 9 m/s
  angleRad: number; // 0 = +Z (tailwind if hitting -Z? Wait: let's define 0 = blowing toward -Z, PI/2 = +X)
}

export interface SpinInput {
  x: number; // -1 (left curve) to +1 (right curve)
  y: number; // -1 (backspin) to +1 (topspin)
}

export interface TerrainSample {
  height: number;
  surface: SurfaceType;
  normalX: number;
  normalY: number;
  normalZ: number;
}

export interface ShotResultSummary {
  isPangya: boolean;
  powerPct: number;
  impactError: number; // -1..1
  pangEarned: number;
  specialShot: SpecialShotType;
}
