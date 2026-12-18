import * as THREE from 'three';

const MOVEMENT_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const DIGIT_SLOTS: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Digit7: 6,
  Digit8: 7,
};

export class InputController {
  private readonly keys = new Set<string>();
  private actionQueued = false;
  private interactQueued = false;
  private plowToggleQueued = false;
  private bucketToggleQueued = false;
  private mountToggleQueued = false;
  private attachmentCycleQueued = false;
  private pickupToggleQueued = false;
  private followToggleQueued = false;
  private autoFenceToggleQueued = false;
  private slotQueued: number | null = null;
  private wheelDelta = 0;
  private toggleBagQueued = false;
  private toggleGuideQueued = false;
  private toggleMapQueued = false;
  private escapeQueued = false;
  private readonly virtualMove = new THREE.Vector2();

  private readonly onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (MOVEMENT_CODES.has(event.code)) {
      event.preventDefault();
      this.keys.add(event.code);
      return;
    }

    if (event.code === 'KeyE') {
      event.preventDefault();
      if (!event.repeat) {
        this.actionQueued = true;
        this.interactQueued = true;
      }
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) {
        this.actionQueued = true;
        this.plowToggleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyF') {
      event.preventDefault();
      if (!event.repeat) {
        this.plowToggleQueued = true;
        this.mountToggleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyQ') {
      event.preventDefault();
      if (!event.repeat) {
        this.bucketToggleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyT') {
      event.preventDefault();
      if (!event.repeat) {
        this.attachmentCycleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyG') {
      event.preventDefault();
      if (!event.repeat) {
        this.pickupToggleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyV') {
      event.preventDefault();
      if (!event.repeat) {
        this.followToggleQueued = true;
      }
      return;
    }

    if (event.code === 'KeyC') {
      event.preventDefault();
      if (!event.repeat) {
        this.autoFenceToggleQueued = true;
      }
      return;
    }

    if (event.code in DIGIT_SLOTS) {
      event.preventDefault();
      this.slotQueued = DIGIT_SLOTS[event.code];
      return;
    }

    if ((event.code === 'KeyB' || event.code === 'KeyI') && !event.repeat) {
      event.preventDefault();
      this.toggleBagQueued = true;
      return;
    }

    if ((event.code === 'KeyH' || (event.code === 'Slash' && event.shiftKey)) && !event.repeat) {
      event.preventDefault();
      this.toggleGuideQueued = true;
      return;
    }

    if (event.code === 'KeyM' && !event.repeat) {
      event.preventDefault();
      this.toggleMapQueued = true;
      return;
    }

    if (event.code === 'Escape' && !event.repeat) {
      event.preventDefault();
      this.escapeQueued = true;
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private readonly onBlur = () => {
    this.keys.clear();
  };

  private readonly onCanvasPointerDown = (event: PointerEvent) => {
    if (event.button === 0) {
      this.actionQueued = true;
      this.plowToggleQueued = true;
    }
  };

  private readonly onWheel = (event: WheelEvent) => {
    if (Math.abs(event.deltaY) > 4) {
      this.wheelDelta += event.deltaY > 0 ? 1 : -1;
    }
  };

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('wheel', this.onWheel, { passive: true });
  }

  setVirtualMovement(x: number, y: number): void {
    this.virtualMove.set(x, y);
    if (this.virtualMove.lengthSq() > 1) {
      this.virtualMove.normalize();
    }
  }

  triggerInteract(): void {
    this.actionQueued = true;
    this.interactQueued = true;
  }

  triggerPlowToggle(): void {
    this.plowToggleQueued = true;
  }

  triggerBucketToggle(): void {
    this.bucketToggleQueued = true;
  }

  triggerMountToggle(): void {
    this.mountToggleQueued = true;
  }

  triggerAttachmentCycle(): void {
    this.attachmentCycleQueued = true;
  }

  triggerPickupToggle(): void {
    this.pickupToggleQueued = true;
  }

  triggerFollowToggle(): void {
    this.followToggleQueued = true;
  }

  readMovement(target: THREE.Vector2): THREE.Vector2 {
    let x = this.virtualMove.x;
    let y = this.virtualMove.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    target.set(x, y);
    if (target.lengthSq() > 1) {
      target.normalize();
    }
    return target;
  }

  consumeAction(): boolean {
    if (!this.actionQueued) return false;
    this.actionQueued = false;
    this.interactQueued = false;
    this.plowToggleQueued = false;
    return true;
  }

  consumeInteract(): boolean {
    if (!this.interactQueued) return false;
    this.interactQueued = false;
    this.actionQueued = false;
    return true;
  }

  consumePlowToggle(): boolean {
    if (!this.plowToggleQueued) return false;
    this.plowToggleQueued = false;
    this.actionQueued = false;
    return true;
  }

  consumeBucketToggle(): boolean {
    if (!this.bucketToggleQueued) return false;
    this.bucketToggleQueued = false;
    return true;
  }

  consumeMountToggle(): boolean {
    if (!this.mountToggleQueued) return false;
    this.mountToggleQueued = false;
    this.plowToggleQueued = false;
    return true;
  }

  consumeAttachmentCycle(): boolean {
    if (!this.attachmentCycleQueued) return false;
    this.attachmentCycleQueued = false;
    return true;
  }

  consumePickupToggle(): boolean {
    if (!this.pickupToggleQueued) return false;
    this.pickupToggleQueued = false;
    return true;
  }

  consumeFollowToggle(): boolean {
    if (!this.followToggleQueued) return false;
    this.followToggleQueued = false;
    return true;
  }

  triggerAutoFenceToggle(): void {
    this.autoFenceToggleQueued = true;
  }

  consumeAutoFenceToggle(): boolean {
    if (!this.autoFenceToggleQueued) return false;
    this.autoFenceToggleQueued = false;
    return true;
  }

  consumeSlotSelection(): number | null {
    const slot = this.slotQueued;
    this.slotQueued = null;
    return slot;
  }

  consumeWheelStep(): number {
    const delta = this.wheelDelta;
    this.wheelDelta = 0;
    return delta;
  }

  consumeToggleBag(): boolean {
    if (!this.toggleBagQueued) return false;
    this.toggleBagQueued = false;
    return true;
  }

  consumeToggleGuide(): boolean {
    if (!this.toggleGuideQueued) return false;
    this.toggleGuideQueued = false;
    return true;
  }

  consumeToggleMap(): boolean {
    if (!this.toggleMapQueued) return false;
    this.toggleMapQueued = false;
    return true;
  }

  consumeEscape(): boolean {
    if (!this.escapeQueued) return false;
    this.escapeQueued = false;
    return true;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('wheel', this.onWheel);
    this.keys.clear();
  }
}
