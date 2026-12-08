import { ClubDef, SpecialShotType, SpinInput, SurfaceType, WindState } from '../types/golf';
import { SwingGauge } from './SwingGauge';
import logoUrl from '../../logo.png';

const SURFACE_LABEL_TH: Record<SurfaceType, string> = {
  tee: 'แท่นที',
  fairway: 'ทางวิ่งหิมะ',
  ice: 'ลานน้ำแข็ง (ลื่น)',
  rough: 'หิมะหนา (รัฟ)',
  bunker: 'หลุมหิมะนุ่ม',
  green: 'บนกรีน',
  water: 'บ่อน้ำ',
  oob: 'นอกสนาม',
};

export interface HUDCallbacks {
  onGaugeAction: () => void;
  onClubStep: (delta: number) => void;
  onSpinChange: (spin: SpinInput) => void;
  onTogglePreview: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
  onSelectSpecial: (type: SpecialShotType) => void;
  onToggleFocusSkill: () => void;
  onAimHoldChange: (dir: -1 | 0 | 1) => void;
  onAimCenterPin: () => void;
  onToggleFineAim: () => void;
}

export class HUD {
  public gauge: SwingGauge;

  private shotEl: HTMLElement;
  private scoreEl: HTMLElement;
  private specialFillEl: HTMLElement;
  private spTextEl: HTMLElement;
  private elevEl: HTMLElement;
  private distEl: HTMLElement;
  private clubShortEl: HTMLElement;
  private clubNameEl: HTMLElement;
  private spinDotEl: HTMLElement;
  private spinPadEl: HTMLElement;
  private pangEl: HTMLElement;
  private windArrowEl: HTMLElement;
  private windSpeedEl: HTMLElement;
  private surfaceEl: HTMLElement;
  private bannerEl: HTMLElement;
  private previewBtn: HTMLButtonElement;
  private soundBtn: HTMLButtonElement;
  private tomaBtn: HTMLButtonElement;
  private cobraBtn: HTMLButtonElement;
  private spikeBtn: HTMLButtonElement;
  private focusBtn: HTMLButtonElement;
  private fineAimBtn: HTMLButtonElement;
  private helpModal: HTMLElement;
  private summaryModal: HTMLElement;
  private summaryTitleEl: HTMLElement;
  private summaryShotsEl: HTMLElement;
  private summaryParEl: HTMLElement;
  private summaryPangEl: HTMLElement;
  private bannerTimer: number | null = null;

  constructor(container: HTMLElement, callbacks: HUDCallbacks) {
    const layer = document.createElement('div');
    layer.className = 'hud-layer';
    layer.innerHTML = `
      <!-- Top Bar -->
      <div class="hud-top-bar">
        <div class="top-left-group">
          <div class="brand-logo-card">
            <img src="${logoUrl}" alt="RYTC Rayong Technical College" class="brand-logo-img" />
          </div>
          <div class="course-badge">
            <span class="course-name">❄️ ไอซ์สปา</span>
            <span>หลุม 1 / พาร์ 3</span>
          </div>
          <div class="player-card">
            <div class="avatar-circle">🎀</div>
            <div class="player-stats">
              <div class="player-name">คู (น้องปังย่า)</div>
              <div class="player-row">
                <span id="hud-shot">ช็อตที่ 1</span>
                <span id="hud-score">คะแนน 0</span>
              </div>
              <div class="player-row">
                <span style="font-size:11px; color:#9be8ff;">พลังสกิล (SP)</span>
                <span id="hud-sp-text" style="font-size:11px; color:#ffdf5e;">50%</span>
              </div>
              <div class="special-bar-wrap" title="เกจพลังสกิลพิเศษปังย่า">
                <div class="special-bar-fill" id="hud-special-fill"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="pin-info-center">
          <div class="pin-elevation" id="hud-elev">-7.54 ม.</div>
          <div class="pin-distance" id="hud-dist">236 หลา</div>
        </div>

        <div class="top-right-tools">
          <button class="tool-btn" id="btn-preview">🔭 ส่องเป้า (Tab)</button>
          <button class="tool-btn" id="btn-sound">🔊 เสียง: เปิด</button>
          <button class="tool-btn" id="btn-help">❓ วิธีเล่น</button>
          <button class="tool-btn" id="btn-restart">🔄 เริ่มใหม่</button>
        </div>
      </div>

      <!-- Center Arcade Banner -->
      <div class="center-banner-wrap">
        <div class="arcade-banner" id="hud-banner">ปังย่า!!</div>
      </div>

      <!-- Bottom Bar -->
      <div class="hud-bottom-bar">
        <div class="bottom-left-controls">
          <div class="club-spin-cluster">
            <div class="club-card interactive">
              <div class="club-arrows">
                <button class="club-step-btn" id="btn-club-prev" title="ไม้ยาวขึ้น (↑)">▲</button>
                <button class="club-step-btn" id="btn-club-next" title="ไม้สั้นลง (↓)">▼</button>
              </div>
              <div class="club-short" id="hud-club-short">2W</div>
              <div class="club-name-th" id="hud-club-name">หัวไม้ 2</div>
            </div>

            <div>
              <div class="ball-spin-pad interactive" id="spin-pad" title="คลิกเพื่อปรับสปิน / ตีโค้ง">
                <div class="ball-spin-cross-h"></div>
                <div class="ball-spin-cross-v"></div>
                <div class="ball-spin-dot" id="spin-dot"></div>
              </div>
              <div class="spin-caption">จุดกระทบลูก</div>
            </div>
          </div>

          <div class="gauge-area-stack">
            <div class="special-shots-row interactive">
              <div class="skill-dock">
                <span class="skill-dock-label">สกิล:</span>
                <button class="special-btn" id="btn-toma" title="ลูกพุ่งโด่งแล้วดิ่งหยุดสนิทบนกรีน (SP 50)">🔥 โทมาฮอว์ก (50)</button>
                <button class="special-btn" id="btn-cobra" title="ลูกพุ่งเลียดต่ำเร็วทะลุลม (SP 50)">⚡ คอบร้า (50)</button>
                <button class="special-btn" id="btn-spike" title="ตีแรงขึ้น +8% พุ่งตรงเฉียบคม (SP 30)">🌀 สไปก์ (30)</button>
                <button class="special-btn" id="btn-focus" title="ขยายโซนปังย่า 2 เท่า + ลดลม 50% (SP 25)">🎯 โฟกัส (25)</button>
              </div>

              <div class="aim-controls-bar" title="บังคับทิศทางการตี (หรือกดลูกศร ← →)">
                <button class="aim-btn" id="btn-aim-left">◀ ซ้าย</button>
                <button class="aim-btn" id="btn-aim-pin" title="หันทิศเล็งกลับไปที่ธงตรงๆ">🎯 ตรงธง</button>
                <button class="aim-btn" id="btn-aim-fine" title="สลับความเร็วการหมุนละเอียด">ละเอียด</button>
                <button class="aim-btn" id="btn-aim-right">ขวา ▶</button>
              </div>
            </div>
            <div id="gauge-mount" class="interactive"></div>
          </div>
        </div>

        <div class="bottom-right-status">
          <div class="pang-counter" id="hud-pang">ปัง : 0</div>
          <div class="wind-surface-row">
            <div class="surface-pill" id="hud-surface">พื้น: แท่นที</div>
            <div class="wind-compass" title="ทิศทางและความแรงลม">
              <div class="wind-arrow" id="hud-wind-arrow"></div>
              <div class="wind-speed-badge" id="hud-wind-speed">1 ม.</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Help Modal -->
      <div class="modal-backdrop" id="modal-help">
        <div class="modal-card">
          <h2>⛳ วิธีเล่นปังย่า (ไอซ์สปา)</h2>
          <ul>
            <li><b>เล็งทิศทาง:</b> กดปุ่ม <code>◀ ซ้าย</code> / <code>ขวา ▶</code> บนหน้าจอ หรือลูกศร <code>←</code> / <code>→</code> (ลูกศรใต้ลูกกอล์ฟจะหมุนตามทันที)</li>
            <li><b>เปลี่ยนไม้กอล์ฟ:</b> กด <code>↑</code> / <code>↓</code> หรือคลิกปุ่ม ▲ ▼</li>
            <li><b>ใช้สกิล:</b> กดเลือกสกิลที่แผงสกิลก่อนตี (<b>โทมาฮอว์ก</b>, <b>คอบร้า</b>, <b>สไปก์</b>, <b>โฟกัสปังย่า</b>)</li>
            <li><b>ส่องหลุมธง:</b> กด <code>Tab</code> หรือปุ่ม "ส่องเป้า" เพื่อดูแนวกรีนล่วงหน้า</li>
            <li><b>ตีลูก 3 จังหวะ:</b> กด <code>Space</code> (หรือปุ่ม "เริ่มตี") 3 ครั้ง:
              <br/>1) เริ่มวิ่งเกจ → 2) ล็อกความแรง → 3) กดให้ตรงกลางแถบสีชมพู <b>"ปังย่า"</b>!</li>
          </ul>
          <button class="primary-btn" id="btn-close-help">เข้าใจแล้ว ลุยเลย!</button>
        </div>
      </div>

      <!-- Summary Modal -->
      <div class="modal-backdrop" id="modal-summary">
        <div class="modal-card">
          <h2 id="sum-title">🎉 จบหลุมแล้ว!</h2>
          <div class="modal-summary-grid">
            <div class="summary-box">
              <div class="label">จำนวนช็อต</div>
              <div class="val" id="sum-shots">3</div>
            </div>
            <div class="summary-box">
              <div class="label">เทียบพาร์ (พาร์ 3)</div>
              <div class="val" id="sum-par">E (พาร์)</div>
            </div>
            <div class="summary-box" style="grid-column: span 2;">
              <div class="label">เหรียญปังสะสม</div>
              <div class="val" id="sum-pang" style="color: #ffdf5e;">0 ปัง</div>
            </div>
          </div>
          <button class="primary-btn" id="btn-play-again">เล่นหลุมนี้อีกครั้ง</button>
        </div>
      </div>
    `;

    container.appendChild(layer);

    this.shotEl = layer.querySelector('#hud-shot')!;
    this.scoreEl = layer.querySelector('#hud-score')!;
    this.specialFillEl = layer.querySelector('#hud-special-fill')!;
    this.spTextEl = layer.querySelector('#hud-sp-text')!;
    this.elevEl = layer.querySelector('#hud-elev')!;
    this.distEl = layer.querySelector('#hud-dist')!;
    this.clubShortEl = layer.querySelector('#hud-club-short')!;
    this.clubNameEl = layer.querySelector('#hud-club-name')!;
    this.spinDotEl = layer.querySelector('#spin-dot')!;
    this.spinPadEl = layer.querySelector('#spin-pad')!;
    this.pangEl = layer.querySelector('#hud-pang')!;
    this.windArrowEl = layer.querySelector('#hud-wind-arrow')!;
    this.windSpeedEl = layer.querySelector('#hud-wind-speed')!;
    this.surfaceEl = layer.querySelector('#hud-surface')!;
    this.bannerEl = layer.querySelector('#hud-banner')!;
    this.previewBtn = layer.querySelector('#btn-preview')!;
    this.soundBtn = layer.querySelector('#btn-sound')!;
    this.tomaBtn = layer.querySelector('#btn-toma')!;
    this.cobraBtn = layer.querySelector('#btn-cobra')!;
    this.spikeBtn = layer.querySelector('#btn-spike')!;
    this.focusBtn = layer.querySelector('#btn-focus')!;
    this.fineAimBtn = layer.querySelector('#btn-aim-fine')!;
    this.helpModal = layer.querySelector('#modal-help')!;
    this.summaryModal = layer.querySelector('#modal-summary')!;
    this.summaryTitleEl = layer.querySelector('#sum-title')!;
    this.summaryShotsEl = layer.querySelector('#sum-shots')!;
    this.summaryParEl = layer.querySelector('#sum-par')!;
    this.summaryPangEl = layer.querySelector('#sum-pang')!;

    this.gauge = new SwingGauge(layer.querySelector('#gauge-mount')!, callbacks.onGaugeAction);

    // Ensure Spacebar never re-clicks focused buttons
    layer.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => btn.blur());
    });

    layer.querySelector('#btn-club-prev')!.addEventListener('click', () => callbacks.onClubStep(-1));
    layer.querySelector('#btn-club-next')!.addEventListener('click', () => callbacks.onClubStep(1));
    this.previewBtn.addEventListener('click', callbacks.onTogglePreview);
    this.soundBtn.addEventListener('click', callbacks.onToggleSound);
    layer.querySelector('#btn-restart')!.addEventListener('click', callbacks.onRestart);
    layer.querySelector('#btn-help')!.addEventListener('click', () => {
      this.helpModal.classList.add('open');
    });
    layer.querySelector('#btn-close-help')!.addEventListener('click', () => {
      this.helpModal.classList.remove('open');
    });
    layer.querySelector('#btn-play-again')!.addEventListener('click', () => {
      this.summaryModal.classList.remove('open');
      callbacks.onRestart();
    });

    this.tomaBtn.addEventListener('click', () => callbacks.onSelectSpecial('tomahawk'));
    this.cobraBtn.addEventListener('click', () => callbacks.onSelectSpecial('cobra'));
    this.spikeBtn.addEventListener('click', () => callbacks.onSelectSpecial('spike'));
    this.focusBtn.addEventListener('click', callbacks.onToggleFocusSkill);

    // Hold-to-turn on-screen direction buttons (left = +1 yaw, right = -1 yaw)
    const aimLeftBtn = layer.querySelector<HTMLButtonElement>('#btn-aim-left')!;
    const aimRightBtn = layer.querySelector<HTMLButtonElement>('#btn-aim-right')!;
    const bindAimHold = (btn: HTMLButtonElement, dir: 1 | -1) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        callbacks.onAimHoldChange(dir);
      });
      const stop = () => callbacks.onAimHoldChange(0);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    };
    bindAimHold(aimLeftBtn, 1);
    bindAimHold(aimRightBtn, -1);

    layer.querySelector('#btn-aim-pin')!.addEventListener('click', callbacks.onAimCenterPin);
    this.fineAimBtn.addEventListener('click', callbacks.onToggleFineAim);

    // Interactive spin pad
    let dragging = false;
    const updateSpinFromPointer = (ev: PointerEvent) => {
      const rect = this.spinPadEl.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
      const len = Math.hypot(nx, ny);
      const clampedX = len > 1 ? nx / len : nx;
      const clampedY = len > 1 ? ny / len : ny;
      callbacks.onSpinChange({ x: clampedX, y: -clampedY });
      this.setSpinDot({ x: clampedX, y: -clampedY });
    };

    this.spinPadEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      this.spinPadEl.setPointerCapture(e.pointerId);
      updateSpinFromPointer(e);
    });
    this.spinPadEl.addEventListener('pointermove', (e) => {
      if (dragging) updateSpinFromPointer(e);
    });
    this.spinPadEl.addEventListener('pointerup', () => {
      dragging = false;
    });
    this.spinPadEl.addEventListener('dblclick', () => {
      callbacks.onSpinChange({ x: 0, y: 0 });
      this.setSpinDot({ x: 0, y: 0 });
    });
  }

  public setSpinDot(spin: SpinInput) {
    this.spinDotEl.style.left = `${(spin.x * 0.4 + 0.5) * 100}%`;
    this.spinDotEl.style.top = `${(-spin.y * 0.4 + 0.5) * 100}%`;
  }

  public updateStats(params: {
    shot: number;
    scoreDelta: number;
    pang: number;
    specialEnergy: number; // 0..100
    yardsToPin: number;
    elevationDeltaM: number;
    surface: SurfaceType;
    club: ClubDef;
    wind: WindState;
    aimYawRad: number;
    activeSpecial: SpecialShotType;
    focusActive: boolean;
    fineAim: boolean;
    isPreview: boolean;
    muted: boolean;
  }) {
    this.shotEl.textContent = `ช็อตที่ ${params.shot}`;
    const scoreStr =
      params.scoreDelta === 0
        ? '0 (E)'
        : params.scoreDelta > 0
          ? `+${params.scoreDelta}`
          : `${params.scoreDelta}`;
    this.scoreEl.textContent = `คะแนน ${scoreStr}`;
    this.specialFillEl.style.width = `${Math.min(100, params.specialEnergy)}%`;
    this.spTextEl.textContent = `${Math.round(params.specialEnergy)}%`;
    this.pangEl.textContent = `ปัง : ${params.pang}`;

    const sign = params.elevationDeltaM >= 0 ? '+' : '';
    this.elevEl.textContent = `${sign}${params.elevationDeltaM.toFixed(2)} ม.`;
    this.distEl.textContent =
      params.yardsToPin < 15
        ? `${(params.yardsToPin * 0.9144).toFixed(1)} ม.`
        : `${Math.round(params.yardsToPin)} หลา`;

    this.clubShortEl.textContent = params.club.shortName;
    this.clubNameEl.textContent = params.club.nameTh;
    this.gauge.setClubYards(params.club.maxYards);
    this.gauge.setFocusBuff(params.focusActive);

    this.surfaceEl.textContent = `พื้น: ${SURFACE_LABEL_TH[params.surface]}`;

    const relWindDeg = ((params.wind.angleRad - params.aimYawRad) * 180) / Math.PI;
    this.windArrowEl.style.transform = `rotate(${relWindDeg}deg)`;
    this.windSpeedEl.textContent = `${params.wind.speedMs} ม.`;

    this.previewBtn.classList.toggle('active', params.isPreview);
    this.soundBtn.textContent = params.muted ? '🔇 เสียง: ปิด' : '🔊 เสียง: เปิด';
    this.fineAimBtn.classList.toggle('active', params.fineAim);
    this.fineAimBtn.textContent = params.fineAim ? 'ละเอียด: เปิด' : 'ละเอียด';

    const nonPutter = !params.club.isPutter;
    const can50 = params.specialEnergy >= 50 && nonPutter;
    const can30 = params.specialEnergy >= 30 && nonPutter;
    const can25 = params.specialEnergy >= 25;

    this.tomaBtn.disabled = !can50;
    this.cobraBtn.disabled = !can50;
    this.spikeBtn.disabled = !can30;
    this.focusBtn.disabled = !can25 && !params.focusActive;

    this.tomaBtn.classList.toggle('ready', can50);
    this.cobraBtn.classList.toggle('ready', can50);
    this.spikeBtn.classList.toggle('ready', can30);
    this.focusBtn.classList.toggle('ready', can25);

    this.tomaBtn.classList.toggle('active', params.activeSpecial === 'tomahawk');
    this.cobraBtn.classList.toggle('active', params.activeSpecial === 'cobra');
    this.spikeBtn.classList.toggle('active', params.activeSpecial === 'spike');
    this.focusBtn.classList.toggle('focus-active', params.focusActive);
  }

  public showBanner(text: string, variant: 'pangya' | 'good' | 'warn', durationMs = 1900) {
    if (this.bannerTimer !== null) {
      window.clearTimeout(this.bannerTimer);
    }
    this.bannerEl.textContent = text;
    this.bannerEl.className = `arcade-banner show ${variant}`;
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
    }, durationMs);
  }

  public showSummary(shots: number, pang: number) {
    const diff = shots - 3;
    let title = '🎉 จบหลุมแล้ว!';
    let parText = 'E (พาร์)';
    if (shots === 1) {
      title = '🌟 โฮลอินวัน!!';
      parText = '-2 (โฮลอินวัน)';
    } else if (diff === -1) {
      title = '🐦 เบอร์ดี้!!';
      parText = '-1 (เบอร์ดี้)';
    } else if (diff === 0) {
      title = '⛳ พาร์!';
      parText = 'E (พาร์)';
    } else if (diff === 1) {
      title = 'โบกี้';
      parText = '+1 (โบกี้)';
    } else {
      title = 'จบหลุม!';
      parText = `+${diff}`;
    }

    this.summaryTitleEl.textContent = title;
    this.summaryShotsEl.textContent = `${shots}`;
    this.summaryParEl.textContent = parText;
    this.summaryPangEl.textContent = `${pang} ปัง`;
    this.summaryModal.classList.add('open');
  }
}
