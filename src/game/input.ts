// ============================================================================
// MODULE: INPUT — Unified Touch Joystick, Drag-Aim, Edge Triggers & Keyboard
// ============================================================================

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  sprintHeld: boolean;
  actionHeld: boolean;
  actionJustPressed: boolean;
  attackJustPressed: boolean;
  attackAimActive: boolean;
  attackAimAngle: number;
  attackAimReleased: boolean;
  attackAimReleaseAngle: number;
  superJustPressed: boolean;
  hoverboardJustPressed: boolean;
  pauseJustPressed: boolean;
  mapJustPressed: boolean;
  backpackJustPressed: boolean;
  emoteIndex: number; // -1 if none, 0..5 for Digit1..Digit6
}

class InputController {
  private keys = new Set<string>();
  private justPressedKeys = new Set<string>();

  // Virtual joystick vector (-1..1)
  private joyX = 0;
  private joyY = 0;

  // Virtual touch buttons
  private touchSprint = false;
  private touchActionHeld = false;
  private touchActionEdge = false;
  private touchAttackTap = false;
  private touchSuperEdge = false;
  private touchHoverEdge = false;

  // Drag-to-aim & mouse aim state for Attack button
  private aimDragging = false;
  private aimAngle = 0;
  private aimReleased = false;
  private aimReleaseAngle = 0;

  private bound = false;

  public bind(): void {
    if (this.bound || typeof window === 'undefined') return;
    this.bound = true;

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearAll);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public unbind(): void {
    if (!this.bound || typeof window === 'undefined') return;
    this.bound = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearAll);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  public clearAll = (): void => {
    this.keys.clear();
    this.justPressedKeys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
    this.touchActionHeld = false;
    this.touchActionEdge = false;
    this.touchAttackTap = false;
    this.touchSuperEdge = false;
    this.touchHoverEdge = false;
    this.aimDragging = false;
    this.aimReleased = false;
  };

  // Virtual controls API invoked by React touch overlays
  public setJoystick(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.joyX = dx / mag;
      this.joyY = dy / mag;
    } else {
      this.joyX = dx;
      this.joyY = dy;
    }
  }

  public setTouchSprint(held: boolean): void {
    this.touchSprint = held;
  }

  public setTouchAction(held: boolean): void {
    if (held && !this.touchActionHeld) {
      this.touchActionEdge = true;
    }
    this.touchActionHeld = held;
  }

  public triggerAttackTap(): void {
    this.touchAttackTap = true;
  }

  public setManualAim(dragging: boolean, angle: number): void {
    this.aimDragging = dragging;
    this.aimAngle = angle;
  }

  public releaseManualAim(angle: number): void {
    this.aimDragging = false;
    this.aimReleased = true;
    this.aimReleaseAngle = angle;
  }

  /** PC Mouse Left-Click fire directly toward cursor angle */
  public triggerMouseAttack(angle: number): void {
    this.aimDragging = false;
    this.aimReleased = true;
    this.aimReleaseAngle = angle;
  }

  /** PC Mouse Right-Click SUPER activation aimed toward cursor */
  public triggerMouseSuper(angle: number): void {
    this.aimAngle = angle;
    this.touchSuperEdge = true;
  }

  public triggerSuper(): void {
    this.touchSuperEdge = true;
  }

  public triggerHoverboard(): void {
    this.touchHoverEdge = true;
  }

  /** Consume frame snapshot and clear single-frame edge flags */
  public sample(): InputSnapshot {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 && ky !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      ky *= inv;
    }

    const moveX = Math.abs(this.joyX) > 0.08 || Math.abs(this.joyY) > 0.08 ? this.joyX : kx;
    const moveY = Math.abs(this.joyX) > 0.08 || Math.abs(this.joyY) > 0.08 ? this.joyY : ky;

    let emoteIndex = -1;
    for (let i = 0; i < 6; i++) {
      if (this.justPressedKeys.has(`Digit${i + 1}`)) {
        emoteIndex = i;
        break;
      }
    }

    const snap: InputSnapshot = {
      moveX,
      moveY,
      sprintHeld: this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      actionHeld: this.touchActionHeld || this.keys.has('KeyE'),
      actionJustPressed: this.touchActionEdge || this.justPressedKeys.has('KeyE'),
      attackJustPressed: this.touchAttackTap || this.justPressedKeys.has('Space'),
      attackAimActive: this.aimDragging,
      attackAimAngle: this.aimAngle,
      attackAimReleased: this.aimReleased,
      attackAimReleaseAngle: this.aimReleaseAngle,
      superJustPressed: this.touchSuperEdge || this.justPressedKeys.has('KeyQ'),
      hoverboardJustPressed: this.touchHoverEdge || this.justPressedKeys.has('KeyF'),
      pauseJustPressed: this.justPressedKeys.has('Escape') || this.justPressedKeys.has('KeyP'),
      mapJustPressed: this.justPressedKeys.has('KeyM'),
      backpackJustPressed: this.justPressedKeys.has('KeyB'),
      emoteIndex,
    };

    // Clear one-shot edge triggers
    this.justPressedKeys.clear();
    this.touchActionEdge = false;
    this.touchAttackTap = false;
    this.touchSuperEdge = false;
    this.touchHoverEdge = false;
    this.aimReleased = false;

    return snap;
  }
}

export const INPUT = new InputController();
