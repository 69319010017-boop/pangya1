export type GaugeState = 'idle' | 'power' | 'impact';

export interface GaugeResult {
  powerPct: number;
  impactError: number; // -1..1 (0 = dead center)
  isPangya: boolean;
}

export class SwingGauge {
  public static readonly IMPACT_CENTER = 0.14;
  public static readonly BASE_PANGYA_HALF_WIDTH = 0.024;

  public state: GaugeState = 'idle';
  public cursor = SwingGauge.IMPACT_CENTER;
  public lockedPowerPos = 0;
  private focusActive = false;

  private needleEl: HTMLElement;
  private powerFillEl: HTMLElement;
  private lockMarkEl: HTMLElement;
  private pangyaZoneEl: HTMLElement;
  private startBtnEl: HTMLButtonElement;
  private startBtnTextEl: HTMLElement;
  private midYardEl: HTMLElement;
  private maxYardEl: HTMLElement;

  constructor(root: HTMLElement, onAction: () => void) {
    root.innerHTML = `
      <div class="gauge-wrap">
        <button class="gauge-start-btn" id="btn-gauge-start" title="กดหรือกด Spacebar เพื่อตี (กด 3 จังหวะ)">
          <span class="play-tri">▶</span>
          <span id="gauge-btn-text">เริ่มตี</span>
        </button>
        <div class="gauge-track">
          <div class="gauge-pangya-zone" id="gauge-pangya-zone">
            <span class="pangya-label">ปังย่า</span>
            <div class="pangya-core"></div>
          </div>
          <div class="gauge-power-fill" id="gauge-power-fill"></div>
          <div class="gauge-lock-mark" id="gauge-lock-mark"></div>
          <div class="gauge-ticks">
            <span class="tick-mid" id="gauge-mid-yard">110 หลา</span>
            <span class="tick-max" id="gauge-max-yard">220 หลา</span>
          </div>
          <div class="gauge-needle" id="gauge-needle"></div>
        </div>
      </div>
    `;

    this.needleEl = root.querySelector('#gauge-needle')!;
    this.powerFillEl = root.querySelector('#gauge-power-fill')!;
    this.lockMarkEl = root.querySelector('#gauge-lock-mark')!;
    this.pangyaZoneEl = root.querySelector('#gauge-pangya-zone')!;
    this.startBtnEl = root.querySelector('#btn-gauge-start')!;
    this.startBtnTextEl = root.querySelector('#gauge-btn-text')!;
    this.midYardEl = root.querySelector('#gauge-mid-yard')!;
    this.maxYardEl = root.querySelector('#gauge-max-yard')!;

    this.startBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startBtnEl.blur();
      onAction();
    });

    this.reset();
  }

  public setClubYards(maxYards: number) {
    this.midYardEl.textContent = `${Math.round(maxYards * 0.5)} หลา`;
    this.maxYardEl.textContent = `${maxYards} หลา`;
  }

  public setEnabled(enabled: boolean) {
    this.startBtnEl.disabled = !enabled;
  }

  public reset() {
    this.state = 'idle';
    this.cursor = SwingGauge.IMPACT_CENTER;
    this.lockedPowerPos = SwingGauge.IMPACT_CENTER;
    this.lockMarkEl.style.opacity = '0';
    this.powerFillEl.style.width = '0%';
    this.startBtnTextEl.textContent = 'เริ่มตี';
    this.renderCursor();
  }

  public startPower() {
    this.state = 'power';
    this.cursor = SwingGauge.IMPACT_CENTER;
    this.lockMarkEl.style.opacity = '0';
    this.startBtnTextEl.textContent = 'ล็อกแรง!';
    this.renderCursor();
  }

  public lockPower(): number {
    this.lockedPowerPos = Math.max(SwingGauge.IMPACT_CENTER + 0.04, this.cursor);
    this.state = 'impact';
    this.lockMarkEl.style.left = `${this.lockedPowerPos * 100}%`;
    this.lockMarkEl.style.opacity = '1';
    this.startBtnTextEl.textContent = 'ปังย่า!';
    return this.getPowerPct();
  }

  public setFocusBuff(active: boolean) {
    this.focusActive = active;
    if (active) {
      this.pangyaZoneEl.style.left = '5%';
      this.pangyaZoneEl.style.width = '18%';
      this.pangyaZoneEl.classList.add('boosted');
    } else {
      this.pangyaZoneEl.style.left = '9.5%';
      this.pangyaZoneEl.style.width = '9%';
      this.pangyaZoneEl.classList.remove('boosted');
    }
  }

  public lockImpact(): GaugeResult {
    const dist = this.cursor - SwingGauge.IMPACT_CENTER;
    const halfW = this.focusActive
      ? SwingGauge.BASE_PANGYA_HALF_WIDTH * 2.2
      : SwingGauge.BASE_PANGYA_HALF_WIDTH;
    const isPangya = Math.abs(dist) <= halfW;
    const impactError = Math.max(-1, Math.min(1, dist / 0.11));
    const powerPct = this.getPowerPct();
    this.state = 'idle';
    return { powerPct, impactError, isPangya };
  }

  public getPowerPct(): number {
    return Math.max(
      0.06,
      Math.min(
        1.02,
        (this.lockedPowerPos - SwingGauge.IMPACT_CENTER) / (1 - SwingGauge.IMPACT_CENTER),
      ),
    );
  }

  public update(
    dt: number,
    callbacks: {
      onAutoLockPower: () => void;
      onAutoMiss: (res: GaugeResult) => void;
    },
  ) {
    if (this.state === 'idle') return;

    if (this.state === 'power') {
      this.cursor += dt * 0.56;
      if (this.cursor >= 1.0) {
        this.cursor = 1.0;
        this.lockPower();
        callbacks.onAutoLockPower();
      }
    } else if (this.state === 'impact') {
      this.cursor -= dt * 0.66;
      if (this.cursor <= 0.0) {
        this.cursor = 0.0;
        const res = this.lockImpact();
        callbacks.onAutoMiss(res);
      }
    }

    this.renderCursor();
  }

  private renderCursor() {
    this.needleEl.style.left = `${this.cursor * 100}%`;
    if (this.state === 'power') {
      const pct = Math.max(0, this.cursor - SwingGauge.IMPACT_CENTER) * 100;
      this.powerFillEl.style.left = `${SwingGauge.IMPACT_CENTER * 100}%`;
      this.powerFillEl.style.width = `${pct}%`;
    } else if (this.state === 'impact') {
      const pct = Math.max(0, this.lockedPowerPos - SwingGauge.IMPACT_CENTER) * 100;
      this.powerFillEl.style.left = `${SwingGauge.IMPACT_CENTER * 100}%`;
      this.powerFillEl.style.width = `${pct}%`;
    }
  }
}
