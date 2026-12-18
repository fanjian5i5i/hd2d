import {
  ANIMAL_CATALOG,
  ATTACHMENT_CATALOG,
  computeFarmLevel,
  computeSellXp,
  FISH_CATALOG,
  FISH_SELL_PRICE,
  TRACTOR_CATALOG,
  VEGETABLE_CATALOG,
  type AnimalSpeciesId,
  type FishStockDef,
  type Gender,
  type TractorAttachmentId,
  type TractorTierId,
  type VegetableId,
} from '../assets/FarmCatalog';
import {
  applyDomTranslations,
  getLang,
  onLangChange,
  t,
  tAnimalGenderLabel,
  tAnimalSpecies,
  tAttachmentName,
  tFish,
  tTractorName,
  tVeg,
  toggleLang,
} from '../i18n/translations';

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
  onBuyOrEquipTractor: (tierId: TractorTierId) => void;
  onBuyAttachment: (attachmentId: TractorAttachmentId) => void;
  onSellAllProduce: () => void;
  onSellProduceItem: (kind: 'veg' | 'fish', vegId?: VegetableId) => void;
  onVirtualMove: (x: number, y: number) => void;
  onTouchAct: () => void;
  onTouchToggleBucket: () => void;
  onTouchTogglePlow: () => void;
  onTouchCycleAttachment: () => void;
  onTouchRideToggle: () => void;
  onAnimalPickupToggle: () => void;
  onAnimalFollowToggle: () => void;
  onToggleAutoFence: () => void;
  onSaveGame: () => void;
  onLogout: () => void;
}

export interface AnimalInfoSnapshot {
  name: string;
  speciesName: string;
  roleLabel: string;
  stageKind: 'adult' | 'baby' | 'wild';
  isWild: boolean;
  friendliness: number;
  tameProgress: number;
  tameRequired: number;
  rideReady: boolean;
  isMounted: boolean;
  canPickUp: boolean;
  isCarried: boolean;
  canFollow: boolean;
  isFollowing: boolean;
  hint: string;
}

type MerchantTab = 'sell' | 'seeds' | 'animals' | 'fish' | 'tractors';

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
  private readonly touchAttachBtn: HTMLButtonElement;
  private readonly touchBucketBtn: HTMLButtonElement;
  private readonly touchPlowBtn: HTMLButtonElement;
  private readonly touchRideBtn: HTMLButtonElement;
  private readonly touchActBtn: HTMLButtonElement;
  private readonly drillSeedPicker: HTMLElement;
  private readonly drillSeedList: HTMLElement;
  private readonly autoFenceBtn: HTMLButtonElement;
  private drillPickerVisible = false;
  private lastDrillSeedSig = '';
  private readonly animalInfoCard: HTMLElement;
  private readonly animalInfoName: HTMLElement;
  private readonly animalInfoStage: HTMLElement;
  private readonly animalInfoFollowBadge: HTMLElement;
  private readonly animalInfoMeta: HTMLElement;
  private readonly animalInfoBarLabel: HTMLElement;
  private readonly animalInfoBarValue: HTMLElement;
  private readonly animalInfoBarFill: HTMLElement;
  private readonly animalInfoHint: HTMLElement;
  private readonly animalPickupBtn: HTMLButtonElement;
  private readonly animalFollowBtn: HTMLButtonElement;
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
    { card: HTMLButtonElement; nameEl: HTMLElement; countEl: HTMLElement; seedEl: HTMLElement }
  >();
  private ownedTractors: TractorTierId[] = [];
  private ownedAttachments: TractorAttachmentId[] = ['plow'];

  private toastTimer = 0;
  private selectedIndex = 0;
  private bagOpen = false;
  private craftOpen = false;
  private merchantOpen = false;
  private guideOpen = false;
  private merchantTab: MerchantTab = 'sell';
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
    this.touchAttachBtn = this.requireEl('touch-attach-btn') as HTMLButtonElement;
    this.touchBucketBtn = this.requireEl('touch-bucket-btn') as HTMLButtonElement;
    this.touchPlowBtn = this.requireEl('touch-plow-btn') as HTMLButtonElement;
    this.touchRideBtn = this.requireEl('touch-ride-btn') as HTMLButtonElement;
    this.touchActBtn = this.requireEl('touch-act-btn') as HTMLButtonElement;
    this.drillSeedPicker = this.requireEl('drill-seed-picker');
    this.drillSeedList = this.requireEl('drill-seed-list');
    this.autoFenceBtn = this.requireEl('auto-fence-btn') as HTMLButtonElement;
    this.autoFenceBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onToggleAutoFence();
    });
    this.animalInfoCard = this.requireEl('animal-info-card');
    this.animalInfoName = this.requireEl('animal-info-name');
    this.animalInfoStage = this.requireEl('animal-info-stage');
    this.animalInfoFollowBadge = this.requireEl('animal-info-follow-badge');
    this.animalInfoMeta = this.requireEl('animal-info-meta');
    this.animalInfoBarLabel = this.requireEl('animal-info-bar-label');
    this.animalInfoBarValue = this.requireEl('animal-info-bar-value');
    this.animalInfoBarFill = this.requireEl('animal-info-bar-fill');
    this.animalInfoHint = this.requireEl('animal-info-hint');
    this.animalPickupBtn = this.requireEl('animal-pickup-btn') as HTMLButtonElement;
    this.animalFollowBtn = this.requireEl('animal-follow-btn') as HTMLButtonElement;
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
    this.requireEl('hud-lang-btn').addEventListener('click', (event) => {
      event.stopPropagation();
      toggleLang();
    });
    this.animalPickupBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onAnimalPickupToggle();
    });
    this.animalFollowBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onAnimalFollowToggle();
    });
    onLangChange(() => {
      if (this.lastInventory) {
        this.syncInventory(this.lastInventory);
      }
    });
    applyDomTranslations();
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
      card.className = 'bag-cell bag-veg-cell';
      card.title = t('bag.vegTooltip', {
        name: tVeg(veg.id),
        seeds: 0,
        crops: 0,
        lv: veg.unlockLevel,
      });

      const countEl = document.createElement('span');
      countEl.className = 'bag-cell-badge bag-badge-crop is-zero';
      countEl.textContent = '0';

      const seedEl = document.createElement('span');
      seedEl.className = 'bag-cell-badge bag-badge-seed is-zero';
      seedEl.textContent = '0';

      const icon = document.createElement('span');
      icon.className = 'bag-cell-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML =
        `<svg viewBox="0 0 16 16" shape-rendering="crispEdges">` +
        `<rect x="4" y="1" width="3" height="3" fill="#3d1d0c"/><rect x="9" y="1" width="3" height="3" fill="#3d1d0c"/><rect x="6" y="3" width="4" height="2" fill="#3d1d0c"/>` +
        `<rect x="5" y="2" width="2" height="2" fill="#63c74d"/><rect x="9" y="2" width="2" height="2" fill="#63c74d"/><rect x="7" y="3" width="2" height="2" fill="#3e8948"/>` +
        `<rect x="4" y="5" width="8" height="1" fill="#3d1d0c"/><rect x="3" y="6" width="10" height="6" fill="#3d1d0c"/><rect x="4" y="12" width="8" height="2" fill="#3d1d0c"/><rect x="6" y="14" width="4" height="1" fill="#3d1d0c"/>` +
        `<rect x="4" y="6" width="8" height="6" fill="${veg.accentColor}"/><rect x="5" y="12" width="6" height="1" fill="${veg.accentColor}"/>` +
        `<rect x="5" y="7" width="2" height="2" fill="rgba(255,255,255,0.48)"/>` +
        `<rect x="9" y="10" width="2" height="2" fill="rgba(0,0,0,0.2)"/>` +
        `</svg>`;

      const name = document.createElement('span');
      name.className = 'bag-cell-label';
      name.textContent = tVeg(veg.id);

      card.append(countEl, seedEl, icon, name);
      card.addEventListener('click', (event) => {
        event.stopPropagation();
        this.callbacks.onSelectSeed(veg.id);
      });

      this.bagProduceGrid.appendChild(card);
      this.produceCardMap.set(veg.id, { card, nameEl: name, countEl, seedEl });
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

  setTractorTouchState(
    riding: boolean,
    bucketOn: boolean,
    plowOn: boolean,
    attachment: TractorAttachmentId = 'plow',
  ): void {
    this.touchTractorBtns.classList.toggle('visible', riding);
    this.touchActBtn.textContent = riding ? t('touch.exit') : t('touch.act');
    this.touchAttachBtn.textContent = t('touch.attach', { name: tAttachmentName(attachment) });
    this.touchBucketBtn.textContent = bucketOn ? t('touch.bucketOn') : t('touch.bucketOff');
    this.touchBucketBtn.classList.toggle('on', bucketOn);
    if (attachment === 'backhoe') {
      this.touchPlowBtn.textContent = t('touch.digPond');
      this.touchPlowBtn.classList.add('on');
    } else {
      this.touchPlowBtn.textContent = plowOn ? t('touch.plowOn') : t('touch.plowOff');
      this.touchPlowBtn.classList.toggle('on', plowOn);
    }

    const showDrillPicker = riding && attachment === 'seeder';
    if (showDrillPicker !== this.drillPickerVisible) {
      this.drillPickerVisible = showDrillPicker;
      this.drillSeedPicker.classList.toggle('visible', showDrillPicker);
      if (showDrillPicker && this.lastInventory) {
        this.renderDrillSeedPicker(this.lastInventory, true);
      }
    }
  }

  private renderDrillSeedPicker(inv: InventoryState, force = false): void {
    if (!this.drillPickerVisible) return;
    const owned = VEGETABLE_CATALOG.filter((veg) => (inv.seeds[veg.id] ?? 0) > 0);
    const sig =
      `${getLang()}|${inv.selectedSeed}|` +
      owned.map((v) => `${v.id}:${inv.seeds[v.id] ?? 0}`).join(',');
    if (!force && sig === this.lastDrillSeedSig) return;
    this.lastDrillSeedSig = sig;

    this.drillSeedList.innerHTML = '';
    if (owned.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'drill-seed-empty';
      empty.textContent = t('hud.drillNoSeeds');
      this.drillSeedList.appendChild(empty);
      return;
    }

    for (const veg of owned) {
      const count = inv.seeds[veg.id] ?? 0;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `drill-seed-chip${veg.id === inv.selectedSeed ? ' active' : ''}`;
      chip.innerHTML =
        `<span class="drill-seed-swatch" style="background:${veg.accentColor}"></span>` +
        `<span>${tVeg(veg.id)}</span>` +
        `<span class="drill-seed-count">${count}</span>`;
      chip.addEventListener('click', (event) => {
        event.stopPropagation();
        this.callbacks.onSelectSeed(veg.id);
      });
      this.drillSeedList.appendChild(chip);
    }
  }

  setAutoFenceState(visible: boolean, active: boolean): void {
    this.autoFenceBtn.classList.toggle('visible', visible);
    this.autoFenceBtn.classList.toggle('active', active);
    this.autoFenceBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    this.autoFenceBtn.textContent = active ? t('hud.autoFenceOn') : t('hud.autoFenceOff');
  }

  setAnimalRideTouchState(showRide: boolean, isRiding: boolean): void {
    this.touchRideBtn.classList.toggle('visible', showRide || isRiding);
    this.touchRideBtn.classList.toggle('dismount', isRiding);
    this.touchRideBtn.textContent = isRiding ? t('touch.dismount') : t('touch.ride');
  }

  setTractorOwnership(owned: TractorTierId[], attachments: TractorAttachmentId[]): void {
    this.ownedTractors = [...owned];
    this.ownedAttachments = [...attachments];
    if (this.merchantOpen && this.lastInventory) {
      this.renderMerchantList(this.lastInventory);
    }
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
    this.animalInfoFollowBadge.textContent = t('animal.followingBadge');
    this.animalInfoFollowBadge.classList.toggle('hidden', !info.isFollowing);
    this.animalInfoStage.textContent =
      info.stageKind === 'wild'
        ? t('animal.stageWild')
        : info.stageKind === 'baby'
          ? t('animal.stageBaby')
          : t('animal.stageAdult');
    this.animalInfoStage.className =
      info.stageKind === 'wild'
        ? 'pill-tag gold'
        : info.stageKind === 'baby'
          ? 'pill-tag emerald'
          : 'pill-tag';
    this.animalInfoMeta.textContent = `${info.speciesName} · ${info.roleLabel}`;

    if (info.isWild) {
      this.animalInfoBarLabel.textContent = t('animal.taming');
      this.animalInfoBarValue.textContent = `${info.tameProgress} / ${info.tameRequired}`;
      const pct = Math.max(0, Math.min(100, (info.tameProgress / Math.max(1, info.tameRequired)) * 100));
      this.animalInfoBarFill.style.width = `${pct}%`;
    } else {
      this.animalInfoBarLabel.textContent = t('animal.friendliness');
      this.animalInfoBarValue.textContent = `${info.friendliness} / 100`;
      const pct = Math.max(0, Math.min(100, info.friendliness));
      this.animalInfoBarFill.style.width = `${pct}%`;
    }

    this.animalInfoHint.textContent = info.hint;

    const showCarry = info.isCarried || info.canPickUp;
    this.animalPickupBtn.classList.toggle('hidden', !showCarry);
    this.animalPickupBtn.classList.toggle('active', info.isCarried);
    this.animalPickupBtn.textContent = info.isCarried
      ? t('animal.btnDrop')
      : t('animal.btnPickup');

    const showFollow = !info.isCarried && (info.isFollowing || info.canFollow);
    this.animalFollowBtn.classList.toggle('hidden', !showFollow);
    this.animalFollowBtn.classList.toggle('active', info.isFollowing);
    this.animalFollowBtn.textContent = info.isFollowing
      ? t('animal.btnStay')
      : t('animal.btnFollow');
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

    this.touchAttachBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onTouchCycleAttachment();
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
        const vegLabel = tVeg(veg.id);
        entry.nameEl.textContent = vegLabel;
        entry.countEl.textContent = String(count);
        entry.countEl.classList.toggle('is-zero', count <= 0);
        entry.seedEl.textContent = String(seedCount);
        entry.seedEl.classList.toggle('is-zero', seedCount <= 0);
        entry.card.classList.toggle('selected', veg.id === inv.selectedSeed);
        entry.card.classList.toggle('is-empty', count <= 0 && seedCount <= 0);
        entry.card.title = t('bag.vegTooltip', {
          name: vegLabel,
          seeds: seedCount,
          crops: count,
          lv: veg.unlockLevel,
        });
      }
    }

    this.dayBadge.textContent = t('hud.day', { day: inv.day });
    this.levelBadge.textContent = `Lv.${lvl.level}`;
    this.xpFill.style.width = `${Math.round(lvl.progress * 100)}%`;
    this.merchantBadge.classList.toggle('visible', inv.merchantHere);

    this.goldEl.textContent = `${inv.gold}G`;
    this.woodEl.textContent = String(inv.wood);
    this.stoneEl.textContent = String(inv.stone);
    this.cropsEl.textContent = String(totalCrops);
    this.fishEl.textContent = String(inv.fish);

    this.hotbarSeedLabel.textContent = tVeg(inv.selectedSeed);
    this.hotbarSeedCount.textContent = String(inv.seeds[inv.selectedSeed] ?? 0);
    this.renderDrillSeedPicker(inv);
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

    this.bagGoldEl.closest('.bag-cell')?.classList.toggle('is-empty', inv.gold <= 0);
    this.bagWoodEl.closest('.bag-cell')?.classList.toggle('is-empty', inv.wood <= 0);
    this.bagStoneEl.closest('.bag-cell')?.classList.toggle('is-empty', inv.stone <= 0);
    this.bagFishEl.closest('.bag-cell')?.classList.toggle('is-empty', inv.fish <= 0);
    this.bagPlaceFenceBtn.classList.toggle('is-empty', inv.fences <= 0);
    this.bagPlaceShedBtn.classList.toggle('is-empty', inv.sheds <= 0);
    this.bagPlacePaverBtn.classList.toggle('is-empty', inv.pavers <= 0);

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
    this.merchantLevelEl.textContent = t('merchant.farmLv', { lv: lvl.level });
    let sellTotalGold = inv.fish * FISH_SELL_PRICE;
    for (const veg of VEGETABLE_CATALOG) {
      sellTotalGold += (inv.produce[veg.id] ?? 0) * veg.sellPrice;
    }
    const sellTotalXp = computeSellXp(sellTotalGold);
    this.sellProduceBtn.disabled = sellTotalGold === 0;
    this.sellProduceBtn.textContent =
      sellTotalGold > 0
        ? t('merchant.sellAllWithTotals', { gold: sellTotalGold, xp: sellTotalXp })
        : t('merchant.sellAll');

    if (this.merchantOpen) {
      this.renderMerchantList(inv);
    }
  }

  private renderMerchantList(inv: InventoryState): void {
    const farmLevel = computeFarmLevel(inv.farmXp).level;
    this.merchantListEl.innerHTML = '';

    if (this.merchantTab === 'sell') {
      let hasItems = false;
      for (const veg of VEGETABLE_CATALOG) {
        const qty = inv.produce[veg.id] ?? 0;
        if (qty <= 0) continue;
        hasItems = true;
        const totalGold = qty * veg.sellPrice;
        const totalXp = computeSellXp(totalGold);

        const row = document.createElement('div');
        row.className = 'shop-row';

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${tVeg(veg.id)}</strong><span>${t('merchant.sellRowMeta', { qty, unit: veg.sellPrice, gold: totalGold, xp: totalXp })}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        btn.textContent = t('merchant.sellBtn', { gold: totalGold });
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onSellProduceItem('veg', veg.id);
        });

        row.append(info, btn);
        this.merchantListEl.appendChild(row);
      }

      if (inv.fish > 0) {
        hasItems = true;
        const totalGold = inv.fish * FISH_SELL_PRICE;
        const totalXp = computeSellXp(totalGold);

        const row = document.createElement('div');
        row.className = 'shop-row';

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${t('merchant.fishName')}</strong><span>${t('merchant.sellRowMeta', { qty: inv.fish, unit: FISH_SELL_PRICE, gold: totalGold, xp: totalXp })}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        btn.textContent = t('merchant.sellBtn', { gold: totalGold });
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onSellProduceItem('fish');
        });

        row.append(info, btn);
        this.merchantListEl.appendChild(row);
      }

      if (!hasItems) {
        const empty = document.createElement('div');
        empty.className = 'shop-row locked';
        empty.innerHTML = `<div class="shop-info"><span>${t('merchant.sellEmpty')}</span></div>`;
        this.merchantListEl.appendChild(empty);
      }
      return;
    }

    if (this.merchantTab === 'seeds') {
      for (const veg of VEGETABLE_CATALOG) {
        const locked = farmLevel < veg.unlockLevel;
        const row = document.createElement('div');
        row.className = `shop-row${locked ? ' locked' : ''}`;

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${t('merchant.seedsRowTitle', { veg: tVeg(veg.id), qty: veg.seedPackQty })}</strong><span>${t('merchant.seedsRowMeta', { owned: inv.seeds[veg.id] ?? 0, price: veg.sellPrice })}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        if (locked) {
          btn.textContent = t('merchant.requiresLv', { lv: veg.unlockLevel });
          btn.disabled = true;
        } else {
          btn.textContent = t('merchant.buy', { price: veg.seedPackPrice });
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
        info.innerHTML = `<strong>${tAnimalSpecies(spec.id)}</strong><span>${t('merchant.animalRowMeta', { gold: spec.dailyYieldGold, female: tAnimalGenderLabel(spec.id, 'female'), male: tAnimalGenderLabel(spec.id, 'male') })}</span>`;

        const actions = document.createElement('div');
        actions.className = 'recipe-actions';

        if (locked) {
          const lockBtn = document.createElement('button');
          lockBtn.type = 'button';
          lockBtn.className = 'action-btn';
          lockBtn.textContent = t('merchant.requiresLv', { lv: spec.unlockLevel });
          lockBtn.disabled = true;
          actions.appendChild(lockBtn);
        } else {
          const btnF = document.createElement('button');
          btnF.type = 'button';
          btnF.className = 'action-btn';
          btnF.textContent = t('merchant.buyFemale', { price: spec.price });
          btnF.disabled = inv.gold < spec.price;
          btnF.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuyAnimal(spec.id, 'female');
          });

          const btnM = document.createElement('button');
          btnM.type = 'button';
          btnM.className = 'action-btn';
          btnM.textContent = t('merchant.buyMale', { price: spec.price });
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

    if (this.merchantTab === 'tractors') {
      for (const tier of TRACTOR_CATALOG) {
        const owned = this.ownedTractors.includes(tier.id);
        const locked = !owned && farmLevel < tier.unlockLevel;
        const row = document.createElement('div');
        row.className = `shop-row${locked ? ' locked' : ''}`;

        const power = tier.canFellTrees
          ? t('merchant.tractorPower3')
          : tier.canCrushRocks
            ? t('merchant.tractorPower2')
            : t('merchant.tractorPower1');

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${tTractorName(tier.id)}</strong><span>${t('merchant.tractorMeta', { tier: tier.tier, speed: tier.maxSpeed.toFixed(1), rows: tier.plowRows, power })}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        if (owned) {
          btn.textContent = t('merchant.tractorOwned');
          btn.disabled = true;
        } else if (locked) {
          btn.textContent = t('merchant.requiresLv', { lv: tier.unlockLevel });
          btn.disabled = true;
        } else {
          btn.textContent = t('merchant.buy', { price: tier.price });
          btn.disabled = inv.gold < tier.price;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuyOrEquipTractor(tier.id);
          });
        }

        row.append(info, btn);
        this.merchantListEl.appendChild(row);
      }

      const divider = document.createElement('div');
      divider.className = 'shop-section-divider';
      divider.textContent = t('merchant.attachmentsHeader');
      this.merchantListEl.appendChild(divider);

      for (const attach of ATTACHMENT_CATALOG) {
        const owned = this.ownedAttachments.includes(attach.id);
        const locked = !owned && farmLevel < attach.unlockLevel;
        const row = document.createElement('div');
        row.className = `shop-row${locked ? ' locked' : ''}`;

        const info = document.createElement('div');
        info.className = 'shop-info';
        info.innerHTML = `<strong>${tAttachmentName(attach.id)}</strong><span>${t(`merchant.attachDesc.${attach.id}`)}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-btn';
        if (owned) {
          btn.textContent = t('merchant.attachOwned');
          btn.disabled = true;
        } else if (locked) {
          btn.textContent = t('merchant.requiresLv', { lv: attach.unlockLevel });
          btn.disabled = true;
        } else {
          btn.textContent = t('merchant.buy', { price: attach.price });
          btn.disabled = inv.gold < attach.price;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callbacks.onBuyAttachment(attach.id);
          });
        }

        row.append(info, btn);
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
      info.innerHTML = `<strong>${tFish(fish.id)}</strong><span>${t('merchant.fishRowMeta', { gold: fish.dailyYieldGold })}</span>`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn';
      if (locked) {
        btn.textContent = t('merchant.requiresLv', { lv: fish.unlockLevel });
        btn.disabled = true;
      } else {
        btn.textContent = t('merchant.stock', { price: fish.price });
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
