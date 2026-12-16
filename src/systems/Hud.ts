import {
  ANIMAL_CATALOG,
  computeFarmLevel,
  FISH_CATALOG,
  VEGETABLE_BY_ID,
  VEGETABLE_CATALOG,
  type AnimalSpeciesId,
  type FishStockDef,
  type Gender,
  type VegetableId,
} from '../assets/FarmCatalog';

export type ToolId = 'hand' | 'axe' | 'shovel' | 'seeds' | 'water' | 'fence' | 'shed' | 'paver';

export interface InventoryState {
  gold: number;
  wood: number;
  stone: number;
  fish: number;
  fences: number;
  sheds: number;
  pavers: number;
  waterLevel: number;
  maxWater: number;
  selectedSeed: VegetableId;
  seeds: Record<VegetableId, number>;
  produce: Record<VegetableId, number>;
  farmXp: number;
  day: number;
  dailyProductionScore: number;
  merchantHere: boolean;
}

export const TOOL_ORDER: ToolId[] = [
  'hand',
  'axe',
  'shovel',
  'seeds',
  'water',
  'fence',
  'shed',
  'paver',
];

export interface HudCallbacks {
  onSelectTool: (index: number) => void;
  onSelectSeed: (vegId: VegetableId) => void;
  onCraftFence: (amount: number) => void;
  onCraftPaver: (amount: number) => void;
  onCraftShed: () => void;
  onSelectFenceForBuild: () => void;
  onSelectShedForBuild: () => void;
  onSelectPaverForBuild: () => void;
  onBuySeeds: (vegId: VegetableId) => void;
  onBuyAnimal: (speciesId: AnimalSpeciesId, gender: Gender) => void;
  onBuyFish: (fish: FishStockDef) => void;
  onSellAllProduce: () => void;
  onVirtualMove: (x: number, y: number) => void;
  onTouchAct: () => void;
  onTouchToggleBucket: () => void;
  onTouchTogglePlow: () => void;
  onTouchRideToggle: () => void;
  onSaveGame: () => void;
  onLogout: () => void;
}

export interface AnimalInfoSnapshot {
  name: string;
  speciesName: string;
  roleLabel: string;
  stageLabel: 'Adult' | 'Baby' | 'Wild';
  isWild: boolean;
  friendliness: number;
  tameProgress: number;
  tameRequired: number;
  rideReady: boolean;
  isMounted: boolean;
  hint: string;
}

type MerchantTab = 'seeds' | 'animals' | 'fish';

export class Hud {
  private readonly slotButtons: HTMLButtonElement[] = [];
  private readonly dayBadge: HTMLElement;
  private readonly weatherBadge: HTMLElement;
  private readonly levelBadge: HTMLElement;
  private readonly xpFill: HTMLElement;
  private readonly merchantBadge: HTMLElement;
  private readonly goldEl: HTMLElement;
  private readonly woodEl: HTMLElement;
  private readonly stoneEl: HTMLElement;
  private readonly cropsEl: HTMLElement;
  private readonly fishEl: HTMLElement;
  private readonly hotbarSeedLabel: HTMLElement;
  private readonly hotbarSeedCount: HTMLElement;
  private readonly hotbarWaterBadge: HTMLElement;
  private readonly hotbarFenceBadge: HTMLElement;
  private readonly hotbarShedBadge: HTMLElement;
  private readonly hotbarPaverBadge: HTMLElement;
  private readonly bagGoldEl: HTMLElement;
  private readonly bagWoodEl: HTMLElement;
  private readonly bagStoneEl: HTMLElement;
  private readonly bagFishEl: HTMLElement;
  private readonly bagFencesEl: HTMLElement;
  private readonly bagShedsEl: HTMLElement;
  private readonly bagPaversEl: HTMLElement;
  private readonly bagProduceGrid: HTMLElement;
  private readonly craftWoodEl: HTMLElement;
  private readonly craftStoneEl: HTMLElement;
  private readonly craftFencesEl: HTMLElement;
  private readonly craftShedsEl: HTMLElement;
  private readonly craftPaversEl: HTMLElement;
  private readonly craftOneBtn: HTMLButtonElement;
  private readonly craftFiveBtn: HTMLButtonElement;
  private readonly craftPaverOneBtn: HTMLButtonElement;
  private readonly craftPaverFiveBtn: HTMLButtonElement;
  private readonly craftShedBtn: HTMLButtonElement;
  private readonly bagPlaceFenceBtn: HTMLButtonElement;
  private readonly bagPlaceShedBtn: HTMLButtonElement;
  private readonly bagPlacePaverBtn: HTMLButtonElement;
  private readonly bagPanel: HTMLElement;
  private readonly craftPanel: HTMLElement;
  private readonly merchantPanel: HTMLElement;
  private readonly guidePanel: HTMLElement;
  private readonly touchTractorBtns: HTMLElement;
  private readonly touchBucketBtn: HTMLButtonElement;
  private readonly touchPlowBtn: HTMLButtonElement;
  private readonly touchRideBtn: HTMLButtonElement;
  private readonly touchActBtn: HTMLButtonElement;
  private readonly animalInfoCard: HTMLElement;
  private readonly animalInfoName: HTMLElement;
  private readonly animalInfoStage: HTMLElement;
  private readonly animalInfoMeta: HTMLElement;
  private readonly animalInfoBarLabel: HTMLElement;
  private readonly animalInfoBarValue: HTMLElement;
  private readonly animalInfoBarFill: HTMLElement;
  private readonly animalInfoHint: HTMLElement;
  private readonly merchantGoldEl: HTMLElement;
  private readonly merchantLevelEl: HTMLElement;
  private readonly merchantListEl: HTMLElement;
  private readonly sellProduceBtn: HTMLButtonElement;
  private readonly merchantTabButtons: HTMLButtonElement[] = [];
  private readonly locationBadge: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly toastEl: HTMLElement;

  private readonly produceCardMap = new Map<
    VegetableId,
    { card: HTMLButtonElement; countEl: HTMLElement; seedEl: HTMLElement }
  >();

  private toastTimer = 0;
  private selectedIndex = 0;
  private bagOpen = false;
  private craftOpen = false;
  private merchantOpen = false;
  private guideOpen = false;
  private merchantTab: MerchantTab = 'seeds';
  private lastInventory: InventoryState | null = null;

  constructor(private readonly callbacks: HudCallbacks) {
    this.dayBadge = this.requireEl('day-badge');
    this.weatherBadge = this.requireEl('weather-badge');
    this.levelBadge = this.requireEl('level-badge');
    this.xpFill = this.requireEl('xp-bar-fill');
    this.merchantBadge = this.requireEl('merchant-badge');
    this.goldEl = this.requireEl('count-gold');
    this.woodEl = this.requireEl('count-wood');
    this.stoneEl = this.requireEl('count-stone');
    this.cropsEl = this.requireEl('count-crops');
    this.fishEl = this.requireEl('count-fish');
    this.hotbarSeedLabel = this.requireEl('hotbar-seed-name');
    this.hotbarSeedCount = this.requireEl('hotbar-seed-count');
    this.hotbarWaterBadge = this.requireEl('hotbar-water-count');
    this.hotbarFenceBadge = this.requireEl('hotbar-fence-count');
    this.hotbarShedBadge = this.requireEl('hotbar-shed-count');
    this.hotbarPaverBadge = this.requireEl('hotbar-paver-count');
    this.bagGoldEl = this.requireEl('bag-gold');
    this.bagWoodEl = this.requireEl('bag-wood');
    this.bagStoneEl = this.requireEl('bag-stone');
    this.bagFishEl = this.requireEl('bag-fish');
    this.bagFencesEl = this.requireEl('bag-fences');
    this.bagShedsEl = this.requireEl('bag-sheds');
    this.bagPaversEl = this.requireEl('bag-pavers');
    this.bagProduceGrid = this.requireEl('bag-produce-grid');
    this.craftWoodEl = this.requireEl('craft-wood');
    this.craftStoneEl = this.requireEl('craft-stone');
    this.craftFencesEl = this.requireEl('craft-fences');
    this.craftShedsEl = this.requireEl('craft-sheds');
    this.craftPaversEl = this.requireEl('craft-pavers');
    this.craftOneBtn = this.requireEl('craft-fence-1') as HTMLButtonElement;
    this.craftFiveBtn = this.requireEl('craft-fence-5') as HTMLButtonElement;
    this.craftPaverOneBtn = this.requireEl('craft-paver-1') as HTMLButtonElement;
    this.craftPaverFiveBtn = this.requireEl('craft-paver-5') as HTMLButtonElement;
    this.craftShedBtn = this.requireEl('craft-shed-1') as HTMLButtonElement;
    this.bagPlaceFenceBtn = this.requireEl('bag-place-fence') as HTMLButtonElement;
    this.bagPlaceShedBtn = this.requireEl('bag-place-shed') as HTMLButtonElement;
    this.bagPlacePaverBtn = this.requireEl('bag-place-paver') as HTMLButtonElement;
    this.bagPanel = this.requireEl('bag-panel');
    this.craftPanel = this.requireEl('craft-panel');
    this.merchantPanel = this.requireEl('merchant-panel');
    this.guidePanel = this.requireEl('guide-panel');
    this.touchTractorBtns = this.requireEl('touch-tractor-btns');
    this.touchBucketBtn = this.requireEl('touch-bucket-btn') as HTMLButtonElement;
    this.touchPlowBtn = this.requireEl('touch-plow-btn') as HTMLButtonElement;
    this.touchRideBtn = this.requireEl('touch-ride-btn') as HTMLButtonElement;
    this.touchActBtn = this.requireEl('touch-act-btn') as HTMLButtonElement;
    this.animalInfoCard = this.requireEl('animal-info-card');
    this.animalInfoName = this.requireEl('animal-info-name');
    this.animalInfoStage = this.requireEl('animal-info-stage');
    this.animalInfoMeta = this.requireEl('animal-info-meta');
    this.animalInfoBarLabel = this.requireEl('animal-info-bar-label');
    this.animalInfoBarValue = this.requireEl('animal-info-bar-value');
    this.animalInfoBarFill = this.requireEl('animal-info-bar-fill');
    this.animalInfoHint = this.requireEl('animal-info-hint');
    this.merchantGoldEl = this.requireEl('merchant-gold');
    this.merchantLevelEl = this.requireEl('merchant-level');
    this.merchantListEl = this.requireEl('merchant-list');
    this.sellProduceBtn = this.requireEl('merchant-sell-btn') as HTMLButtonElement;
    this.locationBadge = this.requireEl('location-badge');
    this.promptEl = this.requireEl('action-prompt');
    this.toastEl = this.requireEl('toast');

    this.buildProduceGrid();

    const buttons = document.querySelectorAll<HTMLButtonElement>('#hotbar .hotbar-slot');
    buttons.forEach((button, index) => {
      this.slotButtons.push(button);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        this.callbacks.onSelectTool(index);
      });
    });

    document
      .querySelectorAll<HTMLButtonElement>('#merchant-tabs .tab-btn')
      .forEach((btn) => {
        this.merchantTabButtons.push(btn);
        btn.addEventListener('click', (event) => {
          event.stopPropagation();
          const tab = btn.dataset.tab as MerchantTab;
          this.merchantTab = tab;
          this.merchantTabButtons.forEach((b) => b.classList.toggle('active', b === btn));
          if (this.lastInventory) this.renderMerchantList(this.lastInventory);
        });
      });

    this.requireEl('bag-toggle-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleBag();
    });
    this.requireEl('bag-close-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.setBagOpen(false);
    });
    this.requireEl('craft-close-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.setCraftOpen(false);
    });
    this.requireEl('merchant-close-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.setMerchantOpen(false);
    });
    this.requireEl('guide-toggle-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleGuide();
    });
    this.requireEl('guide-close-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.setGuideOpen(false);
    });
    this.requireEl('save-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onSaveGame();
    });
    this.requireEl('logout-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onLogout();
    });

    this.setupTouchControls();

    this.craftOneBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onCraftFence(1);
    });
    this.craftFiveBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onCraftFence(5);
    });
    this.craftPaverOneBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onCraftPaver(1);
    });
    this.craftPaverFiveBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onCraftPaver(5);
    });
    this.craftShedBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onCraftShed();
    });

    this.bagPlaceFenceBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setBagOpen(false);
      this.callbacks.onSelectFenceForBuild();
    });
    this.bagPlaceShedBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setBagOpen(false);
      this.callbacks.onSelectShedForBuild();
    });
    this.bagPlacePaverBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setBagOpen(false);
      this.callbacks.onSelectPaverForBuild();
    });
    this.sellProduceBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onSellAllProduce();
    });

    this.setSelectedSlot(0);
  }

  private buildProduceGrid(): void {
    this.bagProduceGrid.innerHTML = '';
    for (const veg of VEGETABLE_CATALOG) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bag-veg-card';
      card.title = `Select ${veg.name} seeds (Unlocks Lv.${veg.unlockLevel})`;

      const dot = document.createElement('span');
      dot.className = 'veg-dot';
      dot.style.background = veg.accentColor;

      const name = document.createElement('span');
      name.className = 'veg-name';
      name.textContent = veg.name;

      const seedEl = document.createElement('span');
      seedEl.className = 'veg-seed';
      seedEl.textContent = 's:0';

      const countEl = document.createElement('strong');
      countEl.className = 'veg-count';
      countEl.textContent = '0';

      card.append(dot, name, seedEl, countEl);
      card.addEventListener('click', (event) => {
        event.stopPropagation();
        this.callbacks.onSelectSeed(veg.id);
      });

      this.bagProduceGrid.appendChild(card);
      this.produceCardMap.set(veg.id, { card, countEl, seedEl });
    }
  }

  isModalOpen(): boolean {
    return this.bagOpen || this.craftOpen || this.merchantOpen || this.guideOpen;
  }

  toggleBag(): void {
    this.setBagOpen(!this.bagOpen);
  }

  toggleGuide(): void {
    this.setGuideOpen(!this.guideOpen);
  }

  setBagOpen(open: boolean): void {
    this.bagOpen = open;
    if (open) {
      this.craftOpen = false;
      this.merchantOpen = false;
      this.guideOpen = false;
      this.craftPanel.classList.remove('visible');
      this.merchantPanel.classList.remove('visible');
      this.guidePanel.classList.remove('visible');
    }
    this.bagPanel.classList.toggle('visible', open);
  }

  setCraftOpen(open: boolean): void {
    this.craftOpen = open;
    if (open) {
      this.bagOpen = false;
      this.merchantOpen = false;
      this.guideOpen = false;
      this.bagPanel.classList.remove('visible');
      this.merchantPanel.classList.remove('visible');
      this.guidePanel.classList.remove('visible');
    }
    this.craftPanel.classList.toggle('visible', open);
  }

  setMerchantOpen(open: boolean): void {
    this.merchantOpen = open;
    if (open) {
      this.bagOpen = false;
      this.craftOpen = false;
      this.guideOpen = false;
      this.bagPanel.classList.remove('visible');
      this.craftPanel.classList.remove('visible');
      this.guidePanel.classList.remove('visible');
      if (this.lastInventory) this.renderMerchantList(this.lastInventory);
    }
    this.merchantPanel.classList.toggle('visible', open);
  }

  setGuideOpen(open: boolean): void {
    this.guideOpen = open;
    if (open) {
      this.bagOpen = false;
      this.craftOpen = false;
      this.merchantOpen = false;
      this.bagPanel.classList.remove('visible');
      this.craftPanel.classList.remove('visible');
      this.merchantPanel.classList.remove('visible');
    }
    this.guidePanel.classList.toggle('visible', open);
  }

  closeAllModals(): void {
    this.setBagOpen(false);
    this.setCraftOpen(false);
    this.setMerchantOpen(false);
    this.setGuideOpen(false);
  }

  setTractorTouchState(riding: boolean, bucketOn: boolean, plowOn: boolean): void {
    this.touchTractorBtns.classList.toggle('visible', riding);
    this.touchActBtn.textContent = riding ? 'EXIT' : 'ACT';
    this.touchBucketBtn.textContent = bucketOn ? 'Bucket ON' : 'Bucket OFF';
    this.touchBucketBtn.classList.toggle('on', bucketOn);
    this.touchPlowBtn.textContent = plowOn ? 'Plow ON' : 'Plow OFF';
    this.touchPlowBtn.classList.toggle('on', plowOn);
  }

  setAnimalRideTouchState(showRide: boolean, isRiding: boolean): void {
    this.touchRideBtn.classList.toggle('visible', showRide || isRiding);
    this.touchRideBtn.classList.toggle('dismount', isRiding);
    this.touchRideBtn.textContent = isRiding ? 'DISMOUNT' : 'RIDE';
  }

  setAnimalInfo(info: AnimalInfoSnapshot | null): void {
    if (!info) {
      this.animalInfoCard.classList.remove('visible');
      return;
    }
    this.animalInfoCard.classList.add('visible');
    this.animalInfoCard.classList.toggle('wild', info.isWild);
    this.animalInfoCard.classList.toggle('ride-ready', info.rideReady || info.isMounted);

    this.animalInfoName.textContent = info.name;
    this.animalInfoStage.textContent = info.stageLabel;
    this.animalInfoStage.className =
      info.stageLabel === 'Wild'
        ? 'pill-tag gold'
        : info.stageLabel === 'Baby'
          ? 'pill-tag emerald'
          : 'pill-tag';
    this.animalInfoMeta.textContent = `${info.speciesName} · ${info.roleLabel}`;

    if (info.isWild) {
      this.animalInfoBarLabel.textContent = 'Taming';
      this.animalInfoBarValue.textContent = `${info.tameProgress} / ${info.tameRequired}`;
      const pct = Math.max(0, Math.min(100, (info.tameProgress / Math.max(1, info.tameRequired)) * 100));
      this.animalInfoBarFill.style.width = `${pct}%`;
    } else {
      this.animalInfoBarLabel.textContent = '♥ Friendliness';
      this.animalInfoBarValue.textContent = `${info.friendliness} / 100`;
      const pct = Math.max(0, Math.min(100, info.friendliness));
      this.animalInfoBarFill.style.width = `${pct}%`;
    }

    this.animalInfoHint.textContent = info.hint;
  }

  private setupTouchControls(): void {
    const joy = this.requireEl('touch-joystick');
    const knob = this.requireEl('joystick-knob');
    const maxRadius = 34;
    let activePointerId: number | null = null;

    const updateStick = (clientX: number, clientY: number) => {
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.callbacks.onVirtualMove(dx / maxRadius, dy / maxRadius);
    };

    const resetStick = () => {
      activePointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.callbacks.onVirtualMove(0, 0);
    };

    joy.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      activePointerId = event.pointerId;
      joy.setPointerCapture(event.pointerId);
      updateStick(event.clientX, event.clientY);
    });

    joy.addEventListener('pointermove', (event) => {
      if (event.pointerId !== activePointerId) return;
      event.preventDefault();
      updateStick(event.clientX, event.clientY);
    });

    joy.addEventListener('pointerup', (event) => {
      if (event.pointerId !== activePointerId) return;
      event.preventDefault();
      resetStick();
    });

    joy.addEventListener('pointercancel', (event) => {
      if (event.pointerId !== activePointerId) return;
      resetStick();
    });

    this.touchActBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onTouchAct();
    });

    this.touchBucketBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onTouchToggleBucket();
    });

    this.touchPlowBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onTouchTogglePlow();
    });

    this.touchRideBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onTouchRideToggle();
    });
  }

  setLocation(name: string): void {
    this.locationBadge.textContent = name;
  }

  setWeatherLabel(label: string): void {
    this.weatherBadge.textContent = label;
  }

  setSelectedSlot(index: number): void {
    this.selectedIndex = ((index % TOOL_ORDER.length) + TOOL_ORDER.length) % TOOL_ORDER.length;
    this.slotButtons.forEach((btn, i) => {
      btn.classList.toggle('active', i === this.selectedIndex);
      btn.setAttribute('aria-pressed', i === this.selectedIndex ? 'true' : 'false');
    });
  }

  getSelectedTool(): ToolId {
    return TOOL_ORDER[this.selectedIndex];
  }

  getSelectedIndex(): number {
    return this.selectedIndex;
  }

  syncInventory(inv: InventoryState): void {
    this.lastInventory = inv;
    const lvl = computeFarmLevel(inv.farmXp);

    let totalCrops = 0;
    for (const veg of VEGETABLE_CATALOG) {
      const count = inv.produce[veg.id] ?? 0;
      const seedCount = inv.seeds[veg.id] ?? 0;
      totalCrops += count;
      const entry = this.produceCardMap.get(veg.id);
      if (entry) {
        entry.countEl.textContent = String(count);
        entry.seedEl.textContent = `s:${seedCount}`;
        entry.card.classList.toggle('selected', veg.id === inv.selectedSeed);
      }
    }

    this.dayBadge.textContent = `Day ${inv.day}`;
    this.levelBadge.textContent = `Lv.${lvl.level}`;
    this.xpFill.style.width = `${Math.round(lvl.progress * 100)}%`;
    this.merchantBadge.classList.toggle('visible', inv.merchantHere);

    this.goldEl.textContent = `${inv.gold}G`;
    this.woodEl.textContent = String(inv.wood);
    this.stoneEl.textContent = String(inv.stone);
    this.cropsEl.textContent = String(totalCrops);
    this.fishEl.textContent = String(inv.fish);

    this.hotbarSeedLabel.textContent = VEGETABLE_BY_ID[inv.selectedSeed].name;
    this.hotbarSeedCount.textContent = String(inv.seeds[inv.selectedSeed] ?? 0);
    this.hotbarWaterBadge.textContent = `${inv.waterLevel}/${inv.maxWater}`;
    this.hotbarFenceBadge.textContent = String(inv.fences);
    this.hotbarShedBadge.textContent = String(inv.sheds);
    this.hotbarPaverBadge.textContent = String(inv.pavers);

    this.bagGoldEl.textContent = `${inv.gold}G`;
    this.bagWoodEl.textContent = String(inv.wood);
    this.bagStoneEl.textContent = String(inv.stone);
    this.bagFishEl.textContent = String(inv.fish);
    this.bagFencesEl.textContent = String(inv.fences);
    this.bagShedsEl.textContent = String(inv.sheds);
    this.bagPaversEl.textContent = String(inv.pavers);

    this.craftWoodEl.textContent = String(inv.wood);
    this.craftStoneEl.textContent = String(inv.stone);
    this.craftFencesEl.textContent = String(inv.fences);
    this.craftShedsEl.textContent = String(inv.sheds);
    this.craftPaversEl.textContent = String(inv.pavers);
    this.craftOneBtn.disabled = inv.wood < 2;
    this.craftFiveBtn.disabled = inv.wood < 10;
    this.craftPaverOneBtn.disabled = inv.stone < 2;
    this.craftPaverFiveBtn.disabled = inv.stone < 10;
    this.craftShedBtn.disabled = inv.wood < 8;

    this.bagPlaceFenceBtn.disabled = inv.fences <= 0;
    this.bagPlaceShedBtn.disabled = inv.sheds <= 0;
    this.bagPlacePaverBtn.disabled = inv.pavers <= 0;

    this.merchantGoldEl.textContent = `${inv.gold}G`;
    this.merchantLevelEl.textContent = `Farm Lv.${lvl.level}`;
    this.sellProduceBtn.disabled = totalCrops === 0 && inv.fish === 0;

    if (this.merchantOpen) {
      this.renderMerchantList(inv);
    }
  }

  private renderMerchantList(inv: InventoryState): void {
    const farmLevel = computeFarmLevel(inv.farmXp).level;
    this.merchantListEl.innerHTML = '';

    if (this.merchantTab === 'seeds') {
      for (const veg of VEGETABLE_CATALOG) {
        const locked = farmLevel < veg.unlockLevel;
        const row = document.createElement('div');
        row.className = `shop-row${locked ? ' locked' : ''}`;

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${veg.name} Seeds (&times;${veg.seedPackQty})</strong><span>Owned: ${inv.seeds[veg.id] ?? 0} &middot; Sells for ${veg.sellPrice}G/crop</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        if (locked) {
          btn.textContent = `Lv.${veg.unlockLevel}`;
          btn.disabled = true;
        } else {
          btn.textContent = `Buy ${veg.seedPackPrice}G`;
          btn.disabled = inv.gold < veg.seedPackPrice;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuySeeds(veg.id);
          });
        }

        row.append(info, btn);
        this.merchantListEl.appendChild(row);
      }
      return;
    }

    if (this.merchantTab === 'animals') {
      for (const spec of ANIMAL_CATALOG) {
        const locked = farmLevel < spec.unlockLevel;
        const row = document.createElement('div');
        row.className = `shop-row${locked ? ' locked' : ''}`;

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${spec.name}</strong><span>+${spec.dailyYieldGold}G/day &middot; ${spec.femaleLabel} ♀ / ${spec.maleLabel} ♂</span>`;

        const actions = document.createElement('div');
        actions.className = 'recipe-actions';

        if (locked) {
          const lockBtn = document.createElement('button');
          lockBtn.type = 'button';
          lockBtn.className = 'action-btn';
          lockBtn.textContent = `Unlocks Lv.${spec.unlockLevel}`;
          lockBtn.disabled = true;
          actions.appendChild(lockBtn);
        } else {
          const btnF = document.createElement('button');
          btnF.type = 'button';
          btnF.className = 'action-btn';
          btnF.textContent = `♀ ${spec.price}G`;
          btnF.title = `Buy ${spec.femaleLabel} (Female)`;
          btnF.disabled = inv.gold < spec.price;
          btnF.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuyAnimal(spec.id, 'female');
          });

          const btnM = document.createElement('button');
          btnM.type = 'button';
          btnM.className = 'action-btn';
          btnM.textContent = `♂ ${spec.price}G`;
          btnM.title = `Buy ${spec.maleLabel} (Male)`;
          btnM.disabled = inv.gold < spec.price;
          btnM.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuyAnimal(spec.id, 'male');
          });

          actions.append(btnF, btnM);
        }

        row.append(info, actions);
        this.merchantListEl.appendChild(row);
      }
      return;
    }

    for (const fish of FISH_CATALOG) {
      const locked = farmLevel < fish.unlockLevel;
      const row = document.createElement('div');
      row.className = `shop-row${locked ? ' locked' : ''}`;

      const info = document.createElement('div');
      info.className = 'shop-info';
      info.innerHTML = `<strong>${fish.name} (Pond Stock)</strong><span>Adds swimming fish to pond &middot; +${fish.dailyYieldGold}G/day</span>`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn';
      if (locked) {
        btn.textContent = `Lv.${fish.unlockLevel}`;
        btn.disabled = true;
      } else {
        btn.textContent = `Stock ${fish.price}G`;
        btn.disabled = inv.gold < fish.price;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onBuyFish(fish);
        });
      }

      row.append(info, btn);
      this.merchantListEl.appendChild(row);
    }
  }

  setPrompt(text: string | null): void {
    if (!text) {
      this.promptEl.classList.remove('visible');
      return;
    }
    this.promptEl.textContent = text;
    this.promptEl.classList.add('visible');
  }

  showToast(message: string, duration = 2.6): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    this.toastTimer = duration;
  }

  update(delta: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= delta;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }
  }

  private requireEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing HUD element #${id}`);
    return el;
  }
}
