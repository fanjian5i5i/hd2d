import * as THREE from 'three';
import {
  ANIMAL_BY_ID,
  computeFarmLevel,
  createEmptyProduceCounts,
  createStarterSeedCounts,
  FISH_CATALOG,
  VEGETABLE_BY_ID,
  VEGETABLE_CATALOG,
  type AnimalSpeciesId,
  type FishStockDef,
  type Gender,
  type VegetableId,
} from '../assets/FarmCatalog';
import { createPixelTextureKit, type PixelTextureKit } from '../assets/PixelTextures';
import { InputController } from '../core/InputController';
import { PostProcessing } from '../core/PostProcessing';
import { FarmAnimal } from '../entities/FarmAnimal';
import { Farmer } from '../entities/Farmer';
import { Tractor } from '../entities/Tractor';
import { CameraRig } from '../systems/CameraRig';
import { CollisionSystem } from '../systems/CollisionSystem';
import { FeedbackEffects } from '../systems/FeedbackEffects';
import { AuthOverlay, type AuthSuccessPayload } from '../systems/AuthOverlay';
import { Hud, TOOL_ORDER, type InventoryState } from '../systems/Hud';
import { Minimap } from '../systems/Minimap';
import { TireTrackSystem } from '../systems/TireTrackSystem';
import { WEATHER_CYCLE, WeatherSystem, type WeatherType } from '../systems/WeatherSystem';
import { logoutAccount, saveGameState } from '../services/FarmApi';
import type { SaveData, UserProfile } from './SaveState';
import { disposeObject3D } from '../utils/dispose';
import { createSeededRandom } from '../utils/random';
import { FarmWorld } from '../world/FarmWorld';
import { HouseInterior } from '../world/HouseInterior';

const DAY_DURATION_SECONDS = 65;
const MAX_WILD_ANIMALS = 18;
const BASE_FARM_HOME_X = -6.5;
const BASE_FARM_HOME_Z = -4.0;

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly postProcessing: PostProcessing;
  private readonly input: InputController;
  private readonly outdoorCollision: CollisionSystem;
  private readonly cameraRig: CameraRig;
  private readonly textures: PixelTextureKit;
  private readonly world: FarmWorld;
  private readonly interior: HouseInterior;
  private readonly farmer: Farmer;
  private readonly tractor: Tractor;
  private readonly animalsGroup = new THREE.Group();
  private readonly animals: FarmAnimal[];
  private readonly wildAnimalsGroup = new THREE.Group();
  private readonly wildAnimals = new Map<string, FarmAnimal>();
  private readonly tamedWildIds = new Set<string>();
  private readonly effects: FeedbackEffects;
  private readonly tireTracks: TireTrackSystem;
  private readonly weather: WeatherSystem;
  private readonly hud: Hud;
  private readonly minimap: Minimap;
  private readonly authOverlay: AuthOverlay;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly timer: THREE.Timer;

  private readonly tileHighlight: THREE.Mesh;
  private readonly tractorPlowHighlights: [THREE.Mesh, THREE.Mesh];
  private readonly fencePreview: THREE.Group;
  private readonly fencePreviewMat: THREE.MeshStandardMaterial;
  private readonly shedPreview: THREE.Group;
  private readonly shedPreviewMat: THREE.MeshStandardMaterial;
  private readonly paverPreview: THREE.Mesh;
  private readonly paverPreviewMat: THREE.MeshStandardMaterial;
  private readonly seatTemp = new THREE.Vector3();
  private readonly exhaustTemp = new THREE.Vector3();
  private readonly bucketTemp = new THREE.Vector3();
  private readonly handTemp = new THREE.Vector3();

  private readonly movementInput = new THREE.Vector2();
  private readonly savedOutdoorPos = new THREE.Vector3(-6.5, 0, -1.6);
  private readonly outdoorSkyColor = new THREE.Color(0xcce2f0);
  private readonly indoorSkyColor = new THREE.Color(0x261d17);
  private readonly outdoorFog = new THREE.FogExp2(0xd8e8dc, 0.012);
  private readonly indoorFog = new THREE.FogExp2(0x261d17, 0.02);

  private readonly rng = createSeededRandom(9001);
  private inHouse = false;
  private mountedAnimal: FarmAnimal | null = null;
  private dayTimer = 0;
  private autoSaveTimer = 0;
  private saveInFlight = false;
  private currentUser: UserProfile | null = null;
  private lastKnownLevel = 1;

  private readonly inventory: InventoryState = {
    gold: 140,
    wood: 10,
    stone: 0,
    fish: 0,
    fences: 2,
    sheds: 0,
    pavers: 0,
    waterLevel: 10,
    maxWater: 10,
    selectedSeed: 'turnip',
    seeds: createStarterSeedCounts(),
    produce: createEmptyProduceCounts(),
    farmXp: 0,
    day: 1,
    dailyProductionScore: 0,
    merchantHere: true,
  };

  private readonly onResize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.postProcessing.setSize(width, height);
  };

  private readonly animate = () => {
    this.timer.update();
    const delta = Math.min(this.timer.getDelta(), 0.05);
    const elapsed = this.timer.getElapsed();

    this.handleUiInputs();

    const authOpen = this.authOverlay.isOpen();
    const modalOpen = authOpen || this.hud.isModalOpen() || this.minimap.isExpanded();
    if (modalOpen) {
      this.movementInput.set(0, 0);
    } else {
      this.input.readMovement(this.movementInput);
    }

    const activeCollision = this.inHouse ? this.interior.collision : this.outdoorCollision;
    const ridingTractor = !this.inHouse && this.tractor.isMounted();
    const ridingAnimal = !this.inHouse && !ridingTractor && this.mountedAnimal !== null;

    if (ridingTractor) {
      // Sweep Front Loader Bucket BEFORE tractor collision update so boulders/bushes/trees clear smoothly ahead!
      if (this.tractor.bucketEngaged && this.movementInput.lengthSq() > 0.001) {
        this.tractor.getBucketWorldPosition(this.bucketTemp);
        const hits = this.world.harvestWithBucket(this.bucketTemp.x, this.bucketTemp.z, 1.2);
        if (hits.length > 0) {
          this.handleBucketHarvests(hits);
        }

        if (this.tractor.getSpeed() > 0.25) {
          const fwd = this.tractor.getForwardXZ();
          const bucketTiles = this.tractor.getBucketTiles();
          for (const t of bucketTiles) {
            const res = this.world.clearTerrainWithBucket(t.tileX, t.tileZ);
            if (!res.cleared) continue;
            if (res.kind === 'snow') {
              this.effects.spawnSnowSpray(t.tileX, res.y + 0.12, t.tileZ, fwd.x, fwd.z);
            } else if (res.kind === 'turf') {
              this.effects.spawnBurst(0x7c5634, t.tileX, res.y + 0.12, t.tileZ, 4);
            }
          }
        }
      }

      const { emitSmoke } = this.tractor.update(delta, this.movementInput, this.outdoorCollision);
      this.tractor.alignToTerrain((x, z) => this.world.getTerrainHeightAt(x, z), delta);
      this.tractor.getSeatWorldPosition(this.seatTemp);
      this.farmer.setSeatedPose(this.seatTemp, this.tractor.getFacingDirection());

      if (emitSmoke) {
        this.tractor.getExhaustWorldPosition(this.exhaustTemp);
        this.effects.spawnBurst(
          0xdde4ea,
          this.exhaustTemp.x,
          this.exhaustTemp.y,
          this.exhaustTemp.z,
          1,
        );
      }

      if (this.tractor.plowEngaged && this.tractor.getSpeed() > 0.35) {
        const plowTiles = this.tractor.getPlowTiles();
        for (const t of plowTiles) {
          if (this.world.tillTile(t.tileX, t.tileZ)) {
            const ty = this.world.getTerrainHeightAt(t.tileX, t.tileZ);
            this.effects.spawnBurst(0x7c4e2a, t.tileX, ty + 0.22, t.tileZ, 4);
          }
        }
      }

      if (this.tractor.getSpeed() > 0.15) {
        this.tireTracks.recordTractorMotion(
          this.tractor,
          this.world,
          this.weather.getWeather() === 'rainy',
        );
      }
    } else if (ridingAnimal && this.mountedAnimal) {
      this.mountedAnimal.updateMounted(delta, this.movementInput, this.outdoorCollision);
      this.mountedAnimal.group.position.y = this.world.getTerrainHeightAt(
        this.mountedAnimal.group.position.x,
        this.mountedAnimal.group.position.z,
      );
      this.mountedAnimal.getRiderSeatPosition(this.seatTemp);
      this.farmer.setSeatedPose(this.seatTemp, this.mountedAnimal.getFacingDirection());

      this.tractor.update(delta, new THREE.Vector2(0, 0), this.outdoorCollision);
      this.tractor.alignToTerrain((x, z) => this.world.getTerrainHeightAt(x, z), delta);
    } else {
      this.farmer.update(delta, this.movementInput, activeCollision);
      if (this.inHouse) {
        this.farmer.group.position.y = 0;
      } else {
        this.farmer.group.position.y = this.world.getTerrainHeightAt(
          this.farmer.group.position.x,
          this.farmer.group.position.z,
        );
        this.tractor.update(delta, new THREE.Vector2(0, 0), this.outdoorCollision);
        this.tractor.alignToTerrain((x, z) => this.world.getTerrainHeightAt(x, z), delta);
      }
    }

    // Advance day timer, auto-save & shed breeding when signed in
    if (!authOpen && this.currentUser) {
      this.dayTimer += delta;
      if (this.dayTimer >= DAY_DURATION_SECONDS) {
        this.advanceDay(false);
      }
      this.autoSaveTimer += delta;
      if (this.autoSaveTimer >= 45) {
        this.autoSaveTimer = 0;
        void this.saveToServer(true);
      }
      this.updateShedBreeding(delta);
    }

    const focusPos = ridingTractor
      ? this.tractor.group.position
      : ridingAnimal && this.mountedAnimal
        ? this.mountedAnimal.group.position
        : this.farmer.group.position;
    const weatherPreset = this.weather.getPreset();
    if (this.weather.getWeather() === 'rainy') {
      this.world.waterAllFarmland();
    }
    this.weather.update(delta, elapsed, focusPos, !this.inHouse);

    this.hud.setTractorTouchState(
      ridingTractor,
      this.tractor.bucketEngaged,
      this.tractor.plowEngaged,
    );

    if (this.inHouse) {
      this.interior.update(elapsed);
      this.tileHighlight.visible = false;
      this.tractorPlowHighlights[0].visible = false;
      this.tractorPlowHighlights[1].visible = false;
      this.fencePreview.visible = false;
      this.shedPreview.visible = false;
      this.paverPreview.visible = false;
      this.hud.setAnimalInfo(null);
      this.hud.setAnimalRideTouchState(false, false);
      this.updateIndoorPromptAndActions(modalOpen);
      this.cameraRig.update(delta, this.farmer.group.position, 0.14);
    } else {
      this.world.updateStreaming(focusPos.x, focusPos.z);
      this.syncWildAnimals();

      const playerSpeed = ridingTractor
        ? this.tractor.getSpeed()
        : ridingAnimal && this.mountedAnimal
          ? this.mountedAnimal.getSpeed()
          : this.farmer.getSpeed();
      for (const animal of this.animals) {
        animal.update(delta, this.outdoorCollision);
        animal.group.position.y = this.world.getTerrainHeightAt(
          animal.group.position.x,
          animal.group.position.z,
        );
      }
      for (const wild of this.wildAnimals.values()) {
        wild.update(delta, this.outdoorCollision, focusPos, playerSpeed);
        wild.group.position.y = this.world.getTerrainHeightAt(
          wild.group.position.x,
          wild.group.position.z,
        );
      }
      this.world.update(delta, elapsed, this.effects, weatherPreset.windStrength);
      if (ridingTractor) {
        this.hud.setAnimalRideTouchState(false, false);
        this.updateTractorPromptAndActions(modalOpen);
      } else if (ridingAnimal && this.mountedAnimal) {
        this.tractorPlowHighlights[0].visible = false;
        this.tractorPlowHighlights[1].visible = false;
        this.hud.setAnimalRideTouchState(true, true);
        this.updateMountedAnimalPromptAndActions(modalOpen);
      } else {
        this.tractorPlowHighlights[0].visible = false;
        this.tractorPlowHighlights[1].visible = false;
        this.updateOutdoorPromptAndActions(modalOpen);
      }
      this.updateAnimalInfoPopup(focusPos, modalOpen);
      this.cameraRig.update(delta, focusPos, ridingTractor || ridingAnimal ? 0.12 : 0.16);

      this.sunLight.position.set(focusPos.x + 14, focusPos.y + 22, focusPos.z + 12);
      this.sunLight.target.position.set(focusPos.x, focusPos.y, focusPos.z);
      this.sunLight.target.updateMatrixWorld();
    }

    this.minimap.setVisible(!authOpen && !this.inHouse);
    if (!authOpen && !this.inHouse) {
      this.minimap.update(delta, this.world, {
        playerX: focusPos.x,
        playerZ: focusPos.z,
        facing: this.farmer.getFacing(),
        tractorX: this.tractor.group.position.x,
        tractorZ: this.tractor.group.position.z,
        ridingTractor,
        ridingAnimal,
        tractorYaw: this.tractor.getYaw(),
        baseFarmX: BASE_FARM_HOME_X,
        baseFarmZ: BASE_FARM_HOME_Z,
        wildAnimals: Array.from(this.wildAnimals.values()).map((w) => ({
          x: w.group.position.x,
          z: w.group.position.z,
        })),
        farmAnimals: this.animals.map((a) => ({
          x: a.group.position.x,
          z: a.group.position.z,
        })),
      });
    }

    this.effects.update(delta);
    this.tireTracks.update(delta);
    this.hud.update(delta);
    this.postProcessing.render();
  };

  constructor(canvas: HTMLCanvasElement) {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = this.outdoorSkyColor;
    this.scene.fog = this.outdoorFog;

    this.camera = new THREE.PerspectiveCamera(32, width / Math.max(1, height), 0.1, 140);
    this.cameraRig = new CameraRig(this.camera, new THREE.Vector3(0, 10.5, 13.5));

    const lights = this.setupLighting();
    this.sunLight = lights.sun;
    this.hemiLight = lights.hemi;

    this.textures = createPixelTextureKit();
    this.outdoorCollision = new CollisionSystem();
    this.world = new FarmWorld(this.textures, this.outdoorCollision);
    this.scene.add(this.world.group);

    this.interior = new HouseInterior(this.textures);
    this.scene.add(this.interior.group);

    this.farmer = new Farmer(this.textures.farmerSheet, this.textures.tools);
    this.scene.add(this.farmer.group, this.farmer.fishingGroup);

    this.tractor = new Tractor(-2.8, -6.4);
    this.scene.add(this.tractor.group);
    this.outdoorCollision.addBox(
      this.tractor.group.position.x,
      this.tractor.group.position.z,
      1.85,
      1.85,
      this.tractor.colliderId,
    );

    this.animals = this.createStarterAnimals();
    for (const animal of this.animals) {
      this.animalsGroup.add(animal.group);
    }
    this.scene.add(this.animalsGroup, this.wildAnimalsGroup);

    this.effects = new FeedbackEffects();
    this.scene.add(this.effects.group);

    this.tireTracks = new TireTrackSystem();
    this.scene.add(this.tireTracks.group);

    this.weather = new WeatherSystem();
    this.scene.add(this.weather.group);

    this.tileHighlight = this.createTileHighlight();
    this.scene.add(this.tileHighlight);

    this.tractorPlowHighlights = [this.createTileHighlight(), this.createTileHighlight()];
    this.scene.add(this.tractorPlowHighlights[0], this.tractorPlowHighlights[1]);

    this.fencePreviewMat = new THREE.MeshStandardMaterial({
      color: 0x8ef08e,
      transparent: true,
      opacity: 0.58,
      roughness: 0.6,
    });
    this.fencePreview = this.createFencePreview(this.fencePreviewMat);
    this.scene.add(this.fencePreview);

    this.shedPreviewMat = new THREE.MeshStandardMaterial({
      color: 0x8ef08e,
      transparent: true,
      opacity: 0.5,
      roughness: 0.6,
    });
    this.shedPreview = this.createShedPreview(this.shedPreviewMat);
    this.scene.add(this.shedPreview);

    this.paverPreviewMat = new THREE.MeshStandardMaterial({
      color: 0x8ef08e,
      transparent: true,
      opacity: 0.56,
      roughness: 0.65,
    });
    this.paverPreview = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.05, 0.98),
      this.paverPreviewMat,
    );
    this.paverPreview.visible = false;
    this.scene.add(this.paverPreview);

    // Merchant visits on Day 1 and every odd day
    this.world.setMerchantPresent(true);

    this.hud = new Hud({
      onSelectTool: (index) => this.selectToolSlot(index),
      onSelectSeed: (vegId) => {
        this.inventory.selectedSeed = vegId;
        this.hud.setSelectedSlot(TOOL_ORDER.indexOf('seeds'));
        this.syncEquippedTool(true, true);
        this.hud.syncInventory(this.inventory);
        this.hud.showToast(`Selected ${VEGETABLE_BY_ID[vegId].name} Seeds`);
      },
      onCraftFence: (amount) => this.craftFences(amount),
      onCraftPaver: (amount) => this.craftPavers(amount),
      onCraftShed: () => this.craftShed(),
      onSelectFenceForBuild: () => {
        this.hud.setSelectedSlot(TOOL_ORDER.indexOf('fence'));
        this.syncEquippedTool(true);
        this.hud.showToast('Fence selected — press E or Click on an open tile to build');
      },
      onSelectShedForBuild: () => {
        this.hud.setSelectedSlot(TOOL_ORDER.indexOf('shed'));
        this.syncEquippedTool(true);
        this.hud.showToast('Animal Shed selected — place in an open pasture space');
      },
      onSelectPaverForBuild: () => {
        this.hud.setSelectedSlot(TOOL_ORDER.indexOf('paver'));
        this.syncEquippedTool(true);
        this.hud.showToast('Stone Paver selected — press E or Click on open ground to place');
      },
      onBuySeeds: (vegId) => this.buySeeds(vegId),
      onBuyAnimal: (speciesId, gender) => this.buyAnimal(speciesId, gender),
      onBuyFish: (fish) => this.buyFish(fish),
      onSellAllProduce: () => this.sellAllProduce(),
      onVirtualMove: (x, y) => this.input.setVirtualMovement(x, y),
      onTouchAct: () => this.input.triggerInteract(),
      onTouchToggleBucket: () => this.input.triggerBucketToggle(),
      onTouchTogglePlow: () => this.input.triggerPlowToggle(),
      onTouchRideToggle: () => this.input.triggerMountToggle(),
      onSaveGame: () => {
        void this.saveToServer(false);
      },
      onLogout: () => {
        void this.handleLogout();
      },
    });
    this.minimap = new Minimap();
    this.syncEquippedTool(false);
    this.hud.syncInventory(this.inventory);
    this.hud.setLocation('Meadowvale Farm');
    this.applyWeather('sunny');

    this.authOverlay = new AuthOverlay((payload) => this.handleAuthenticated(payload));
    void this.authOverlay.tryRestoreSession();

    this.cameraRig.snapTo(this.farmer.group.position);

    this.postProcessing = new PostProcessing(
      this.renderer,
      this.scene,
      this.camera,
      width,
      height,
    );

    this.input = new InputController(canvas);
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.animate);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.timer.dispose();
    this.effects.dispose();
    this.tireTracks.dispose();
    this.postProcessing.dispose();
    disposeObject3D(this.scene);
    this.renderer.dispose();
  }

  private addFarmXp(amount: number): void {
    this.inventory.farmXp += amount;
    const info = computeFarmLevel(this.inventory.farmXp);
    if (info.level > this.lastKnownLevel) {
      this.lastKnownLevel = info.level;
      this.effects.spawnFloatingIcon(
        this.textures.sparkleIcon,
        this.farmer.group.position.x,
        this.farmer.group.position.y + 1.8,
        this.farmer.group.position.z,
        1.3,
      );
      this.effects.spawnBurst(
        0xffe066,
        this.farmer.group.position.x,
        this.farmer.group.position.y + 0.9,
        this.farmer.group.position.z,
        12,
      );
      this.hud.showToast(
        `Farm reached Level ${info.level}! New animals, seeds & fish unlocked at the Merchant!`,
        4.0,
      );
    }
    this.hud.syncInventory(this.inventory);
  }

  private advanceDay(fromBed: boolean): void {
    this.dayTimer = 0;
    this.inventory.day += 1;

    // Calculate daily farm production from animals, active crops, breeding sheds, and pond fish
    let dailyGold = 0;
    let dailyXp = 0;

    for (const animal of this.animals) {
      const spec = ANIMAL_BY_ID[animal.speciesId];
      dailyGold += spec.dailyYieldGold;
      dailyXp += spec.dailyXp;
    }

    const activeCrops = this.world.getActiveCropCount();
    dailyXp += activeCrops * 2;

    const pondFishCount = this.world.getPondFishCount();
    dailyGold += pondFishCount * 5;
    dailyXp += pondFishCount * 3;

    dailyXp += this.world.sheds.length * 10;

    this.inventory.gold += dailyGold;
    this.inventory.dailyProductionScore = dailyXp;

    // Periodic Traveling Merchant visits on odd days (Day 1, 3, 5, ...)
    const merchantArrives = this.inventory.day % 2 === 1;
    this.inventory.merchantHere = merchantArrives;
    this.world.setMerchantPresent(merchantArrives);

    // Roll new weather for the new day
    const nextWeather = WEATHER_CYCLE[Math.floor(this.rng() * WEATHER_CYCLE.length)];
    this.applyWeather(nextWeather);

    this.addFarmXp(dailyXp);

    const rainNote = nextWeather === 'rainy' ? ' Rain watered all crops!' : '';
    const merchantNote = merchantArrives
      ? ' Traveling Merchant has arrived!'
      : '';
    this.hud.showToast(
      `Day ${this.inventory.day} (${this.weather.getPreset().label})${fromBed ? ' — rested' : ''}: +${dailyGold}G & +${dailyXp} XP.${rainNote}${merchantNote}`,
      4.5,
    );
    if (this.currentUser) {
      void this.saveToServer(true);
    }
  }

  private applyWeather(type: WeatherType): void {
    const preset = this.weather.setWeather(type);
    this.outdoorSkyColor.copy(preset.skyColor);
    this.outdoorFog.color.copy(preset.fogColor);
    this.outdoorFog.density = preset.fogDensity;
    this.sunLight.color.copy(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.hemiLight.intensity = preset.hemiIntensity;
    if (!this.inHouse) {
      this.scene.background = this.outdoorSkyColor;
      this.scene.fog = this.outdoorFog;
    }
    this.hud.setWeatherLabel(preset.label);
    if (type === 'rainy') {
      this.world.waterAllFarmland();
    }
  }

  private updateShedBreeding(delta: number): void {
    for (const shed of this.world.sheds) {
      if (!shed.speciesId) continue;
      const { females, males, total } = this.countSpeciesGenders(shed.speciesId);
      if (females < 1 || males < 1 || total >= 8) continue;

      shed.breedTimer += delta;
      if (shed.breedTimer >= shed.breedDuration) {
        shed.breedTimer = 0;
        const gender: Gender = this.rng() > 0.5 ? 'female' : 'male';
        const baby = this.spawnAnimal(
          shed.speciesId,
          gender,
          new THREE.Vector3(shed.x + (this.rng() - 0.5) * 1.2, 0, shed.z + 1.55),
          true,
        );
        this.effects.spawnFloatingIcon(this.textures.heartIcon, baby.group.position.x, 1.4, baby.group.position.z);
        this.effects.spawnFloatingIcon(this.textures.sparkleIcon, shed.x, 2.2, shed.z);
        this.addFarmXp(15);
        this.hud.showToast(
          `A ${baby.getRoleLabel()} named ${baby.name} was born at the ${ANIMAL_BY_ID[shed.speciesId].name} Shed!`,
          3.4,
        );
      }
    }
  }

  private countSpeciesGenders(speciesId: AnimalSpeciesId): {
    females: number;
    males: number;
    total: number;
  } {
    let females = 0;
    let males = 0;
    for (const animal of this.animals) {
      if (animal.speciesId !== speciesId) continue;
      if (animal.gender === 'female') females++;
      else males++;
    }
    return { females, males, total: females + males };
  }

  private spawnAnimal(
    speciesId: AnimalSpeciesId,
    gender: Gender,
    home: THREE.Vector3,
    isBaby = false,
  ): FarmAnimal {
    const spec = ANIMAL_BY_ID[speciesId];
    const pool = gender === 'female' ? spec.femaleNames : spec.maleNames;
    const name = pool[Math.floor(this.rng() * pool.length)];

    const animal = new FarmAnimal({
      name,
      speciesId,
      gender,
      texture: this.textures.animals[speciesId],
      home,
      roamRadius: 2.8,
      rand: this.rng,
      isBaby,
    });
    this.animals.push(animal);
    this.animalsGroup.add(animal.group);
    return animal;
  }

  private handleUiInputs(): void {
    if (this.authOverlay.isOpen()) return;
    if (this.input.consumeEscape()) {
      this.hud.closeAllModals();
      this.minimap.setExpanded(false);
    }
    if (this.input.consumeToggleMap() && !this.inHouse) {
      if (!this.minimap.isExpanded()) {
        this.hud.closeAllModals();
      }
      this.minimap.toggleExpanded();
    }
    if (this.input.consumeToggleBag()) {
      this.minimap.setExpanded(false);
      this.hud.toggleBag();
    }
    if (this.input.consumeToggleGuide()) {
      this.minimap.setExpanded(false);
      this.hud.toggleGuide();
    }

    const slot = this.input.consumeSlotSelection();
    if (slot !== null) {
      this.selectToolSlot(slot);
    }

    const wheel = this.input.consumeWheelStep();
    if (wheel !== 0 && !this.hud.isModalOpen()) {
      this.hud.setSelectedSlot(this.hud.getSelectedIndex() + wheel);
      this.syncEquippedTool(true);
    }
  }

  private selectToolSlot(index: number): void {
    const seedsIndex = TOOL_ORDER.indexOf('seeds');
    if (index === seedsIndex && this.hud.getSelectedIndex() === seedsIndex) {
      const curIdx = VEGETABLE_CATALOG.findIndex((v) => v.id === this.inventory.selectedSeed);
      const next = VEGETABLE_CATALOG[(curIdx + 1) % VEGETABLE_CATALOG.length];
      this.inventory.selectedSeed = next.id;
      this.syncEquippedTool(true, true);
      this.hud.syncInventory(this.inventory);
      this.hud.showToast(`Seeds: ${next.name} (${this.inventory.seeds[next.id] ?? 0} owned)`);
      return;
    }
    this.hud.setSelectedSlot(index);
    this.syncEquippedTool(true);
  }

  private syncEquippedTool(playAnim: boolean, forcePop = false): void {
    const tool = this.hud.getSelectedTool();
    const changed = this.farmer.getEquippedItem() !== tool;
    this.farmer.setEquippedItem(tool, playAnim);
    if (playAnim && forcePop && !changed) {
      this.farmer.triggerSwitchPop();
    }
    if (
      playAnim &&
      (changed || forcePop) &&
      !this.tractor.isMounted() &&
      !this.authOverlay?.isOpen()
    ) {
      this.farmer.getHandWorldPosition(this.handTemp);
      this.effects.spawnEquipSparkle(this.handTemp.x, this.handTemp.y, this.handTemp.z);
    }
  }

  private craftFences(amount: number): void {
    const woodCost = amount * 2;
    if (this.inventory.wood < woodCost) {
      this.hud.showToast(`Need ${woodCost} Wood to craft ${amount} Fence${amount > 1 ? 's' : ''}`);
      return;
    }
    this.inventory.wood -= woodCost;
    this.inventory.fences += amount;
    this.hud.syncInventory(this.inventory);
    this.hud.showToast(`Crafted ${amount} Wooden Fence${amount > 1 ? 's' : ''}!`);
  }

  private craftPavers(amount: number): void {
    const stoneCost = amount * 2;
    if (this.inventory.stone < stoneCost) {
      this.hud.showToast(
        `Need ${stoneCost} Stone to craft ${amount} Stone Paver${amount > 1 ? 's' : ''}`,
      );
      return;
    }
    this.inventory.stone -= stoneCost;
    this.inventory.pavers += amount;
    this.hud.syncInventory(this.inventory);
    this.hud.showToast(`Crafted ${amount} Stone Paver${amount > 1 ? 's' : ''}! Place with slot 8.`);
  }

  private craftShed(): void {
    if (this.inventory.wood < 8) {
      this.hud.showToast('Need 8 Wood to craft an Animal Breeding Shed');
      return;
    }
    this.inventory.wood -= 8;
    this.inventory.sheds += 1;
    this.hud.syncInventory(this.inventory);
    this.hud.showToast('Crafted 1 Animal Breeding Shed! Place it with slot 7.');
  }

  private buySeeds(vegId: VegetableId): void {
    const veg = VEGETABLE_BY_ID[vegId];
    const level = computeFarmLevel(this.inventory.farmXp).level;
    if (level < veg.unlockLevel) return;
    if (this.inventory.gold < veg.seedPackPrice) {
      this.hud.showToast(`Need ${veg.seedPackPrice}G for ${veg.name} seeds`);
      return;
    }
    this.inventory.gold -= veg.seedPackPrice;
    this.inventory.seeds[vegId] = (this.inventory.seeds[vegId] ?? 0) + veg.seedPackQty;
    this.inventory.selectedSeed = vegId;
    this.hud.syncInventory(this.inventory);
    this.hud.showToast(`Bought ${veg.seedPackQty} ${veg.name} Seeds!`);
  }

  private buyAnimal(speciesId: AnimalSpeciesId, gender: Gender): void {
    const spec = ANIMAL_BY_ID[speciesId];
    const level = computeFarmLevel(this.inventory.farmXp).level;
    if (level < spec.unlockLevel) return;
    if (this.inventory.gold < spec.price) {
      this.hud.showToast(`Need ${spec.price}G for a ${spec.name}`);
      return;
    }
    this.inventory.gold -= spec.price;
    const spawnPos = new THREE.Vector3(
      -5 + (this.rng() - 0.5) * 10,
      0,
      -12.5 + (this.rng() - 0.5) * 4,
    );
    const animal = this.spawnAnimal(speciesId, gender, spawnPos, false);
    this.effects.spawnFloatingIcon(this.textures.heartIcon, spawnPos.x, 1.5, spawnPos.z);
    this.addFarmXp(10);
    this.hud.showToast(`Welcome ${animal.name} (${animal.getRoleLabel()}) to the back pasture!`);
  }

  private buyFish(fish: FishStockDef): void {
    const level = computeFarmLevel(this.inventory.farmXp).level;
    if (level < fish.unlockLevel) return;
    if (this.inventory.gold < fish.price) {
      this.hud.showToast(`Need ${fish.price}G to stock ${fish.name}`);
      return;
    }
    this.inventory.gold -= fish.price;
    this.world.addPondFish(fish.color);
    this.addFarmXp(8);
    this.hud.showToast(`Stocked ${fish.name} into the fish pond!`);
  }

  private sellAllProduce(): void {
    let earned = 0;
    let soldItems = 0;
    for (const veg of VEGETABLE_CATALOG) {
      const qty = this.inventory.produce[veg.id] ?? 0;
      if (qty > 0) {
        earned += qty * veg.sellPrice;
        soldItems += qty;
        this.inventory.produce[veg.id] = 0;
      }
    }
    if (this.inventory.fish > 0) {
      earned += this.inventory.fish * 18;
      soldItems += this.inventory.fish;
      this.inventory.fish = 0;
    }
    if (soldItems === 0) {
      this.hud.showToast('No harvested crops or fish to sell yet!');
      return;
    }
    this.inventory.gold += earned;
    this.addFarmXp(Math.max(5, Math.floor(earned / 8)));
    this.hud.showToast(`Sold ${soldItems} items for +${earned}G!`);
  }

  private enterHouse(): void {
    if (this.mountedAnimal) {
      this.dismountAnimal(true);
    }
    this.minimap.setExpanded(false);
    this.farmer.cancelFishing();
    this.savedOutdoorPos.copy(this.farmer.group.position);
    this.inHouse = true;
    this.world.group.visible = false;
    this.animalsGroup.visible = false;
    this.wildAnimalsGroup.visible = false;
    this.tractor.group.visible = false;
    this.tireTracks.group.visible = false;
    this.interior.group.visible = true;
    this.scene.background = this.indoorSkyColor;
    this.scene.fog = this.indoorFog;
    this.farmer.group.position.copy(this.interior.spawnPoint);
    this.cameraRig.snapTo(this.farmer.group.position);
    const farmName = this.currentUser?.farmName ?? 'Meadowvale Farm';
    this.hud.setLocation(`${farmName} — House`);
    this.hud.showToast('Entered Farmhouse — use Workbench to Craft or Bed to Sleep');
  }

  private exitHouse(): void {
    this.hud.closeAllModals();
    this.inHouse = false;
    this.interior.group.visible = false;
    this.world.group.visible = true;
    this.animalsGroup.visible = true;
    this.wildAnimalsGroup.visible = true;
    this.tractor.group.visible = true;
    this.tireTracks.group.visible = true;
    this.scene.background = this.outdoorSkyColor;
    this.scene.fog = this.outdoorFog;
    this.farmer.group.position.copy(this.savedOutdoorPos);
    this.cameraRig.snapTo(this.farmer.group.position);
    this.hud.setLocation(this.currentUser?.farmName ?? 'Meadowvale Farm');
  }

  private handleAuthenticated(payload: AuthSuccessPayload): void {
    this.currentUser = payload.user;
    this.autoSaveTimer = 0;

    // Apply Male / Female farmer pixel-art sprite sheet
    const sheet =
      payload.user.gender === 'female'
        ? this.textures.farmerFemaleSheet
        : this.textures.farmerMaleSheet;
    this.farmer.setSpriteSheet(sheet);

    if (payload.save) {
      this.applySaveData(payload.save);
      this.hud.showToast(
        `Welcome back to ${payload.user.farmName} (Day ${this.inventory.day})!`,
        3.4,
      );
    } else {
      this.resetToFreshFarm();
      this.hud.setLocation(payload.user.farmName);
      this.hud.showToast(
        `Welcome to ${payload.user.farmName}, ${payload.user.username}!`,
        3.4,
      );
      void this.saveToServer(true);
    }
  }

  private replaceAnimals(nextAnimals: FarmAnimal[]): void {
    for (const animal of this.animals) {
      this.animalsGroup.remove(animal.group);
    }
    this.animals.length = 0;
    for (const animal of nextAnimals) {
      this.animals.push(animal);
      this.animalsGroup.add(animal.group);
    }
  }

  private clearWildAnimals(): void {
    for (const wild of this.wildAnimals.values()) {
      this.wildAnimalsGroup.remove(wild.group);
      wild.dispose();
    }
    this.wildAnimals.clear();
  }

  private syncWildAnimals(): void {
    const specs = this.world.getLoadedWildSpawns();
    const activeIds = new Set<string>();
    for (const spec of specs) {
      if (!this.tamedWildIds.has(spec.id)) {
        activeIds.add(spec.id);
      }
    }

    // Despawn wild animals whose chunk unloaded
    for (const [id, wild] of this.wildAnimals) {
      if (!activeIds.has(id)) {
        this.wildAnimalsGroup.remove(wild.group);
        wild.dispose();
        this.wildAnimals.delete(id);
      }
    }

    // Spawn wild animals in loaded outer chunks up to the cap
    for (const spec of specs) {
      if (this.wildAnimals.size >= MAX_WILD_ANIMALS) break;
      if (this.tamedWildIds.has(spec.id) || this.wildAnimals.has(spec.id)) continue;

      const animalSpec = ANIMAL_BY_ID[spec.speciesId];
      const pool = spec.gender === 'female' ? animalSpec.femaleNames : animalSpec.maleNames;
      let seed = this.world.worldSeed;
      for (let i = 0; i < spec.id.length; i++) {
        seed = Math.imul(seed ^ spec.id.charCodeAt(i), 2654435761) >>> 0;
      }
      const rand = createSeededRandom(seed);
      const name = pool[Math.floor(rand() * pool.length)];

      const wildY = this.world.getTerrainHeightAt(spec.x, spec.z);
      const wild = new FarmAnimal({
        name,
        speciesId: spec.speciesId,
        gender: spec.gender,
        texture: this.textures.animals[spec.speciesId],
        home: new THREE.Vector3(spec.x, wildY, spec.z),
        roamRadius: 3.2,
        rand,
        isWild: true,
        wildId: spec.id,
        wildBadgeTexture: this.textures.wildBadge,
        tameRequired: 3,
      });
      this.wildAnimals.set(spec.id, wild);
      this.wildAnimalsGroup.add(wild.group);
    }
  }

  private resetToFreshFarm(): void {
    if (this.mountedAnimal) {
      this.mountedAnimal.setMounted(false);
      this.mountedAnimal = null;
    }
    this.minimap.setExpanded(false);
    this.farmer.cancelFishing();
    this.hud.closeAllModals();
    if (this.inHouse) {
      this.inHouse = false;
      this.interior.group.visible = false;
      this.world.group.visible = true;
      this.animalsGroup.visible = true;
      this.wildAnimalsGroup.visible = true;
      this.tractor.group.visible = true;
      this.tireTracks.group.visible = true;
    }

    this.tamedWildIds.clear();
    this.clearWildAnimals();
    this.tireTracks.reset();

    this.inventory.gold = 140;
    this.inventory.wood = 10;
    this.inventory.stone = 0;
    this.inventory.fish = 0;
    this.inventory.fences = 2;
    this.inventory.sheds = 0;
    this.inventory.pavers = 0;
    this.inventory.waterLevel = 10;
    this.inventory.maxWater = 10;
    this.inventory.selectedSeed = 'turnip';
    this.inventory.seeds = createStarterSeedCounts();
    this.inventory.produce = createEmptyProduceCounts();
    this.inventory.farmXp = 0;
    this.inventory.day = 1;
    this.inventory.dailyProductionScore = 0;
    this.inventory.merchantHere = true;
    this.lastKnownLevel = 1;
    this.dayTimer = 0;

    this.world.resetToStarterWorld(0, 0.5);
    this.world.setMerchantPresent(true);
    this.applyWeather('sunny');

    this.tractor.setMounted(false);
    this.tractor.plowEngaged = true;
    this.tractor.bucketEngaged = true;
    this.tractor.setTransform(-2.8, -6.4, Math.PI * 0.5);
    this.outdoorCollision.removeBox(this.tractor.colliderId);
    this.outdoorCollision.addBox(-2.8, -6.4, 1.85, 1.85, this.tractor.colliderId);

    this.farmer.group.position.set(0, 0, 0.5);
    this.savedOutdoorPos.set(-6.5, 0, -1.6);
    this.replaceAnimals(this.createStarterAnimals());

    this.hud.syncInventory(this.inventory);
    this.hud.setLocation(this.currentUser?.farmName ?? 'Meadowvale Farm');
    this.cameraRig.snapTo(this.farmer.group.position);
  }

  private getSaveData(): SaveData {
    const worldState = this.world.exportWorldState();
    return {
      version: 1,
      worldSeed: worldState.worldSeed,
      day: this.inventory.day,
      dayTimer: this.dayTimer,
      weather: this.weather.getWeather(),
      inHouse: this.inHouse,
      playerPos: {
        x: this.farmer.group.position.x,
        z: this.farmer.group.position.z,
      },
      savedOutdoorPos: {
        x: this.savedOutdoorPos.x,
        z: this.savedOutdoorPos.z,
      },
      tractor: {
        x: this.tractor.group.position.x,
        z: this.tractor.group.position.z,
        yaw: this.tractor.getYaw(),
        mounted: this.tractor.isMounted(),
        plowEngaged: this.tractor.plowEngaged,
        bucketEngaged: this.tractor.bucketEngaged,
      },
      inventory: {
        ...this.inventory,
        seeds: { ...this.inventory.seeds },
        produce: { ...this.inventory.produce },
      },
      farmland: worldState.farmland,
      placedFences: worldState.placedFences,
      placedPavers: worldState.placedPavers,
      clearedTerrainTiles: worldState.clearedTerrainTiles,
      sheds: worldState.sheds,
      choppedTrees: worldState.choppedTrees,
      clearedProps: worldState.clearedProps,
      tamedWildIds: Array.from(this.tamedWildIds),
      animals: this.animals.map((a) => ({
        name: a.name,
        speciesId: a.speciesId,
        gender: a.gender,
        x: a.group.position.x,
        z: a.group.position.z,
        homeX: a.getHomePosition().x,
        homeZ: a.getHomePosition().z,
        isBaby: a.isBaby,
        babyTimer: a.getBabyGrowthTimer(),
        friendliness: a.friendliness,
      })),
      extraPondFish: worldState.extraPondFish,
    };
  }

  private applySaveData(save: SaveData): void {
    if (this.mountedAnimal) {
      this.mountedAnimal.setMounted(false);
      this.mountedAnimal = null;
    }
    this.minimap.setExpanded(false);
    this.hud.closeAllModals();

    // Restore inventory
    this.inventory.gold = save.inventory.gold;
    this.inventory.wood = save.inventory.wood;
    this.inventory.stone = save.inventory.stone ?? 0;
    this.inventory.fish = save.inventory.fish;
    this.inventory.fences = save.inventory.fences;
    this.inventory.sheds = save.inventory.sheds;
    this.inventory.pavers = save.inventory.pavers ?? 0;
    this.inventory.waterLevel = save.inventory.waterLevel;
    this.inventory.maxWater = save.inventory.maxWater;
    this.inventory.selectedSeed = save.inventory.selectedSeed;
    this.inventory.seeds = { ...createStarterSeedCounts(), ...save.inventory.seeds };
    this.inventory.produce = { ...createEmptyProduceCounts(), ...save.inventory.produce };
    this.inventory.farmXp = save.inventory.farmXp;
    this.inventory.day = save.day;
    this.inventory.dailyProductionScore = save.inventory.dailyProductionScore;
    this.inventory.merchantHere = save.inventory.merchantHere;
    this.lastKnownLevel = computeFarmLevel(this.inventory.farmXp).level;
    this.dayTimer = save.dayTimer;

    // Restore world & streaming chunks
    this.farmer.cancelFishing();
    this.tamedWildIds.clear();
    for (const id of save.tamedWildIds ?? []) {
      this.tamedWildIds.add(id);
    }
    this.clearWildAnimals();
    this.tireTracks.reset();

    const focusX = save.tractor.mounted ? save.tractor.x : save.playerPos.x;
    const focusZ = save.tractor.mounted ? save.tractor.z : save.playerPos.z;
    this.world.loadWorldState(
      {
        worldSeed: save.worldSeed,
        farmland: save.farmland,
        placedFences: save.placedFences,
        placedPavers: save.placedPavers,
        clearedTerrainTiles: save.clearedTerrainTiles,
        sheds: save.sheds,
        choppedTrees: save.choppedTrees,
        clearedProps: save.clearedProps,
        extraPondFish: save.extraPondFish,
      },
      focusX,
      focusZ,
    );
    this.world.setMerchantPresent(this.inventory.merchantHere);

    // Restore tractor state
    this.tractor.plowEngaged = save.tractor.plowEngaged;
    this.tractor.bucketEngaged = save.tractor.bucketEngaged;
    const tractorY = this.world.getTerrainHeightAt(save.tractor.x, save.tractor.z);
    this.tractor.setTransform(save.tractor.x, save.tractor.z, save.tractor.yaw, tractorY);
    this.outdoorCollision.removeBox(this.tractor.colliderId);
    if (save.tractor.mounted && !save.inHouse) {
      this.tractor.setMounted(true);
    } else {
      this.tractor.setMounted(false);
      this.outdoorCollision.addBox(
        save.tractor.x,
        save.tractor.z,
        1.85,
        1.85,
        this.tractor.colliderId,
      );
    }

    // Restore animals
    const rand = createSeededRandom(save.worldSeed ^ 7788);
    const loadedAnimals = save.animals.map((a) => {
      const animal = new FarmAnimal({
        name: a.name,
        speciesId: a.speciesId,
        gender: a.gender,
        texture: this.textures.animals[a.speciesId],
        home: new THREE.Vector3(a.homeX, 0, a.homeZ),
        roamRadius: 2.8,
        rand,
        isBaby: a.isBaby,
        friendliness: a.friendliness ?? 25,
      });
      animal.restorePositionAndGrowth(a.x, a.z, a.babyTimer);
      return animal;
    });
    this.replaceAnimals(loadedAnimals);

    // Restore indoor / outdoor view & weather
    this.savedOutdoorPos.set(save.savedOutdoorPos.x, 0, save.savedOutdoorPos.z);
    this.inHouse = save.inHouse;
    this.applyWeather(save.weather);

    const farmName = this.currentUser?.farmName ?? 'Meadowvale Farm';
    if (this.inHouse) {
      this.world.group.visible = false;
      this.animalsGroup.visible = false;
      this.wildAnimalsGroup.visible = false;
      this.tractor.group.visible = false;
      this.tireTracks.group.visible = false;
      this.interior.group.visible = true;
      this.scene.background = this.indoorSkyColor;
      this.scene.fog = this.indoorFog;
      this.farmer.group.position.set(save.playerPos.x, 0, save.playerPos.z);
      this.hud.setLocation(`${farmName} — House`);
    } else {
      this.interior.group.visible = false;
      this.world.group.visible = true;
      this.animalsGroup.visible = true;
      this.wildAnimalsGroup.visible = true;
      this.tractor.group.visible = true;
      this.tireTracks.group.visible = true;
      this.scene.background = this.outdoorSkyColor;
      this.scene.fog = this.outdoorFog;
      const playerY = this.world.getTerrainHeightAt(save.playerPos.x, save.playerPos.z);
      this.farmer.group.position.set(save.playerPos.x, playerY, save.playerPos.z);
      this.hud.setLocation(farmName);
      this.syncWildAnimals();
    }

    this.hud.syncInventory(this.inventory);
    const snapPos = this.tractor.isMounted()
      ? this.tractor.group.position
      : this.farmer.group.position;
    this.cameraRig.snapTo(snapPos);
  }

  private async saveToServer(silent: boolean): Promise<void> {
    if (!this.currentUser || this.saveInFlight) return;
    this.saveInFlight = true;
    try {
      await saveGameState(this.getSaveData());
      if (!silent) {
        this.hud.showToast(`Saved ${this.currentUser.farmName}!`, 2.4);
      }
    } catch (err) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : 'Save failed';
        this.hud.showToast(`Save error: ${msg}`, 3.0);
      }
    } finally {
      this.saveInFlight = false;
    }
  }

  private async handleLogout(): Promise<void> {
    if (this.currentUser) {
      await this.saveToServer(true);
    }
    await logoutAccount();
    this.currentUser = null;
    this.hud.closeAllModals();
    this.authOverlay.show('login');
  }

  private updateIndoorPromptAndActions(modalOpen: boolean): void {
    const pos = this.farmer.group.position;
    let prompt: string | null = null;

    if (this.interior.isNearWorkbench(pos)) {
      prompt = '[E] Open Crafting Workbench (Fences & Sheds)';
    } else if (this.interior.isNearBed(pos)) {
      prompt = '[E] Sleep Until Morning (Next Day & Daily Production)';
    } else if (this.interior.isNearExit(pos)) {
      prompt = '[E] Exit to Farm';
    }

    this.hud.setPrompt(modalOpen ? null : prompt);
    if (modalOpen || !this.input.consumeAction()) return;

    if (this.interior.isNearWorkbench(pos)) {
      this.hud.setCraftOpen(true);
    } else if (this.interior.isNearBed(pos)) {
      this.advanceDay(true);
    } else if (this.interior.isNearExit(pos)) {
      this.exitHouse();
    }
  }

  private handleBucketHarvests(
    hits: Array<{ kind: 'rock' | 'bush' | 'wildflower' | 'tree' | 'stump' | 'snowdrift'; x: number; z: number }>,
  ): void {
    this.tractor.triggerScoopJolt();

    let stoneGain = 0;
    let woodGain = 0;
    let seedGainName: string | null = null;
    let seedGainCount = 0;
    let xpGain = 0;
    const fwd = this.tractor.getForwardXZ();

    for (const hit of hits) {
      const hy = this.world.getTerrainHeightAt(hit.x, hit.z);
      if (hit.kind === 'rock') {
        stoneGain += 2;
        xpGain += 3;
        this.effects.spawnBurst(0x9aa2ab, hit.x, hy + 0.45, hit.z, 8);
      } else if (hit.kind === 'snowdrift') {
        xpGain += 1;
        this.effects.spawnSnowSpray(hit.x, hy + 0.2, hit.z, fwd.x, fwd.z);
      } else if (hit.kind === 'bush') {
        woodGain += 1;
        xpGain += 2;
        this.effects.spawnBurst(0x5ca642, hit.x, hy + 0.35, hit.z, 7);
        if (this.rng() < 0.45) {
          const veg = VEGETABLE_CATALOG[Math.floor(this.rng() * VEGETABLE_CATALOG.length)];
          this.inventory.seeds[veg.id] = (this.inventory.seeds[veg.id] ?? 0) + 1;
          seedGainName = veg.name;
          seedGainCount += 1;
        }
      } else if (hit.kind === 'wildflower') {
        xpGain += 1;
        this.effects.spawnBurst(0xffe066, hit.x, hy + 0.3, hit.z, 5);
        const veg = VEGETABLE_CATALOG[Math.floor(this.rng() * VEGETABLE_CATALOG.length)];
        this.inventory.seeds[veg.id] = (this.inventory.seeds[veg.id] ?? 0) + 1;
        seedGainName = veg.name;
        seedGainCount += 1;
      } else if (hit.kind === 'tree') {
        woodGain += 3;
        xpGain += 4;
        this.effects.spawnBurst(0x9c6c41, hit.x, hy + 0.9, hit.z, 10);
        if (this.rng() < 0.35) {
          const veg = VEGETABLE_CATALOG[Math.floor(this.rng() * VEGETABLE_CATALOG.length)];
          this.inventory.seeds[veg.id] = (this.inventory.seeds[veg.id] ?? 0) + 1;
          seedGainName = veg.name;
          seedGainCount += 1;
        }
      } else if (hit.kind === 'stump') {
        woodGain += 1;
        xpGain += 1;
        this.effects.spawnBurst(0x8c5b34, hit.x, hy + 0.25, hit.z, 5);
      }
      this.effects.spawnFloatingIcon(this.textures.sparkleIcon, hit.x, hy + 0.95, hit.z, 0.7);
    }

    this.inventory.stone += stoneGain;
    this.inventory.wood += woodGain;
    if (xpGain > 0) {
      this.addFarmXp(xpGain);
    } else {
      this.hud.syncInventory(this.inventory);
    }

    const parts: string[] = [];
    if (stoneGain > 0) parts.push(`+${stoneGain} Stone`);
    if (woodGain > 0) parts.push(`+${woodGain} Wood`);
    if (seedGainCount > 0 && seedGainName) {
      parts.push(`+${seedGainCount} ${seedGainName} Seed${seedGainCount > 1 ? 's' : ''}`);
    }
    if (parts.length > 0) {
      this.hud.showToast(`Bucket gathered: ${parts.join(', ')}`, 2.2);
    }
  }

  private mountTractor(): void {
    if (this.mountedAnimal) return;
    this.tractor.setMounted(true);
    this.outdoorCollision.removeBox(this.tractor.colliderId);
    this.tractor.getSeatWorldPosition(this.seatTemp);
    this.farmer.setSeatedPose(this.seatTemp, this.tractor.getFacingDirection());
    this.hud.showToast(
      'Driving Tractor! [Q] Front Bucket · [F / Space] 2-Row Plow · [E] Exit',
      3.8,
    );
  }

  private dismountTractor(): void {
    this.tractor.setMounted(false);
    const tx = this.tractor.group.position.x;
    const tz = this.tractor.group.position.z;
    this.outdoorCollision.addBox(tx, tz, 1.85, 1.85, this.tractor.colliderId);
    const exitPos = this.tractor.findDismountPosition(this.outdoorCollision);
    exitPos.y = this.world.getTerrainHeightAt(exitPos.x, exitPos.z);
    this.farmer.group.position.copy(exitPos);
    this.hud.showToast('Parked Tractor');
  }

  private mountAnimal(animal: FarmAnimal): void {
    if (this.tractor.isMounted() || this.mountedAnimal) return;
    if (!animal.canMount()) return;
    this.farmer.cancelFishing();
    this.mountedAnimal = animal;
    animal.setMounted(true);
    animal.getRiderSeatPosition(this.seatTemp);
    this.farmer.setSeatedPose(this.seatTemp, animal.getFacingDirection());
    this.effects.spawnFloatingIcon(
      this.textures.heartIcon,
      animal.group.position.x,
      animal.group.position.y + 1.65,
      animal.group.position.z,
    );
    this.hud.showToast(
      `Riding ${animal.name} (${animal.getRoleLabel()})! [F] or [E] to Dismount`,
      3.0,
    );
  }

  private dismountAnimal(silent = false): void {
    const animal = this.mountedAnimal;
    if (!animal) return;
    animal.setMounted(false);
    this.mountedAnimal = null;
    const exitPos = animal.findDismountPosition(this.outdoorCollision);
    exitPos.y = this.world.getTerrainHeightAt(exitPos.x, exitPos.z);
    this.farmer.group.position.copy(exitPos);
    if (!silent) {
      this.hud.showToast(`Dismounted ${animal.name}`);
    }
  }

  private updateMountedAnimalPromptAndActions(modalOpen: boolean): void {
    const animal = this.mountedAnimal;
    if (!animal) return;
    this.tileHighlight.visible = false;
    this.fencePreview.visible = false;
    this.shedPreview.visible = false;
    this.paverPreview.visible = false;

    const prompt = `Riding ${animal.name} (${animal.getRoleLabel()}) · [F] / [E] Dismount`;
    this.hud.setPrompt(modalOpen ? null : prompt);
    if (modalOpen) return;

    if (this.input.consumeMountToggle() || this.input.consumeInteract()) {
      this.dismountAnimal();
    }
  }

  private updateAnimalInfoPopup(focusPos: THREE.Vector3, modalOpen: boolean): void {
    if (modalOpen || this.inHouse || this.tractor.isMounted()) {
      this.hud.setAnimalInfo(null);
      return;
    }

    let target: FarmAnimal | null = this.mountedAnimal;
    if (!target) {
      let bestDist = 3.2;
      for (const a of this.animals) {
        const d = Math.hypot(
          a.group.position.x - focusPos.x,
          a.group.position.z - focusPos.z,
        );
        if (d < bestDist) {
          bestDist = d;
          target = a;
        }
      }
      for (const w of this.wildAnimals.values()) {
        const d = Math.hypot(
          w.group.position.x - focusPos.x,
          w.group.position.z - focusPos.z,
        );
        if (d < bestDist) {
          bestDist = d;
          target = w;
        }
      }
    }

    if (!target) {
      this.hud.setAnimalInfo(null);
      return;
    }

    const spec = ANIMAL_BY_ID[target.speciesId];
    const isMounted = target === this.mountedAnimal;
    const rideReady = target.canMount();
    let hint = 'Pet [E] (+15 ♥) · Feed Seeds [4] (+25 ♥)';
    if (isMounted) {
      hint = 'Riding! Press [F] to Dismount';
    } else if (target.isWild) {
      hint = 'Calm [E] with Hand [1] · Feed Seeds [4]';
    } else if (rideReady) {
      hint = 'Ready to Ride! Press [F]';
    } else if (target.isRideableSpecies() && target.isBaby) {
      hint = 'Rideable when grown (100 ♥) · Pet [E] / Feed [4]';
    } else if (target.isRideableSpecies()) {
      hint = 'Rideable at 100 Friendliness · Pet [E] / Feed [4]';
    }

    this.hud.setAnimalInfo({
      name: target.isWild ? `Wild ${spec.name}` : target.name,
      speciesName: spec.name,
      roleLabel: target.getRoleLabel(),
      stageLabel: target.isWild ? 'Wild' : target.isBaby ? 'Baby' : 'Adult',
      isWild: target.isWild,
      friendliness: target.friendliness,
      tameProgress: target.tameProgress,
      tameRequired: target.tameRequired,
      rideReady,
      isMounted,
      hint,
    });
  }

  private feedFarmAnimal(animal: FarmAnimal): boolean {
    // Prefer currently selected seed, else any owned seed, else any harvested produce
    const selected = this.inventory.selectedSeed;
    let fedLabel: string | null = null;
    let accentHex = 0xffe066;

    if ((this.inventory.seeds[selected] ?? 0) > 0) {
      this.inventory.seeds[selected] -= 1;
      const veg = VEGETABLE_BY_ID[selected];
      fedLabel = `${veg.name} Seed`;
      const parsed = parseInt(veg.accentColor.replace('#', ''), 16);
      if (Number.isFinite(parsed)) accentHex = parsed;
    } else {
      for (const veg of VEGETABLE_CATALOG) {
        if ((this.inventory.seeds[veg.id] ?? 0) > 0) {
          this.inventory.seeds[veg.id] -= 1;
          fedLabel = `${veg.name} Seed`;
          const parsed = parseInt(veg.accentColor.replace('#', ''), 16);
          if (Number.isFinite(parsed)) accentHex = parsed;
          break;
        }
      }
      if (!fedLabel) {
        for (const veg of VEGETABLE_CATALOG) {
          if ((this.inventory.produce[veg.id] ?? 0) > 0) {
            this.inventory.produce[veg.id] -= 1;
            fedLabel = veg.name;
            const parsed = parseInt(veg.accentColor.replace('#', ''), 16);
            if (Number.isFinite(parsed)) accentHex = parsed;
            break;
          }
        }
      }
    }

    if (!fedLabel) {
      this.hud.showToast('No Seeds or Produce to feed — buy Seeds from the Merchant!');
      return false;
    }

    this.hud.syncInventory(this.inventory);
    const res = animal.addFriendliness(25);
    const ay = animal.group.position.y;
    this.effects.spawnSeedScatter(
      animal.group.position.x,
      ay + 0.35,
      animal.group.position.z,
      accentHex,
    );
    this.effects.spawnFloatingIcon(
      this.textures.heartIcon,
      animal.group.position.x,
      ay + 1.5,
      animal.group.position.z,
    );

    if (res.justMaxed && animal.canMount()) {
      this.effects.spawnFloatingIcon(
        this.textures.sparkleIcon,
        animal.group.position.x,
        ay + 1.95,
        animal.group.position.z,
        1.2,
      );
      this.hud.showToast(
        `${animal.name} reached 100 Friendliness! Press [F] to ride!`,
        3.6,
      );
    } else if (res.gained > 0) {
      this.hud.showToast(
        `Fed ${fedLabel} to ${animal.name}! Friendliness ${res.value}/100 (+${res.gained} ♥)`,
      );
    } else {
      this.hud.showToast(
        `${animal.name} loved the ${fedLabel}! (Max Friendliness 100/100 ♥)`,
      );
    }
    return true;
  }

  private updateTractorPromptAndActions(modalOpen: boolean): void {
    this.tileHighlight.visible = false;
    this.fencePreview.visible = false;
    this.shedPreview.visible = false;
    this.paverPreview.visible = false;

    const plowTiles = this.tractor.getPlowTiles();
    for (let i = 0; i < 2; i++) {
      this.tractorPlowHighlights[i].visible = this.tractor.plowEngaged;
      const py = this.world.getTerrainHeightAt(plowTiles[i].tileX, plowTiles[i].tileZ);
      this.tractorPlowHighlights[i].position.set(plowTiles[i].tileX, py + 0.035, plowTiles[i].tileZ);
      this.world.alignObjectToSlope(
        this.tractorPlowHighlights[i],
        plowTiles[i].tileX,
        plowTiles[i].tileZ,
        0,
      );
    }

    const bucketState = this.tractor.bucketEngaged ? 'ON' : 'OFF';
    const plowState = this.tractor.plowEngaged ? 'ON' : 'OFF';
    const prompt = `[E] Exit · [Q] Front Bucket: ${bucketState} · [F / Space] 2-Row Plow: ${plowState}`;
    this.hud.setPrompt(modalOpen ? null : prompt);

    if (modalOpen) return;

    if (this.input.consumeInteract()) {
      this.dismountTractor();
      return;
    }

    if (this.input.consumeBucketToggle()) {
      this.tractor.bucketEngaged = !this.tractor.bucketEngaged;
      this.hud.showToast(
        this.tractor.bucketEngaged
          ? 'Front Loader Bucket: LOWERED (Scooping rocks, bushes, flowers & trees)'
          : 'Front Loader Bucket: RAISED (Stowed)',
      );
      return;
    }

    if (this.input.consumePlowToggle()) {
      this.tractor.plowEngaged = !this.tractor.plowEngaged;
      this.hud.showToast(
        this.tractor.plowEngaged
          ? 'Tractor 2-Row Plow: ENGAGED'
          : 'Tractor 2-Row Plow: RAISED (Driving only)',
      );
    }
  }

  private updateOutdoorPromptAndActions(modalOpen: boolean): void {
    const pos = this.farmer.group.position;
    const tool = this.hud.getSelectedTool();
    const { tileX, tileZ } = this.farmer.getTargetTile();
    const plot = this.world.getFarmlandAt(tileX, tileZ);
    const nearTractor = this.tractor.isNear(pos, 2.2);
    const nearAnimal = this.findNearestAnimal(pos, 1.75);
    const nearRideableAnimal =
      nearAnimal && nearAnimal.canMount()
        ? nearAnimal
        : (() => {
            const candidate = this.findNearestAnimal(pos, 2.25);
            return candidate && candidate.canMount() ? candidate : null;
          })();
    this.hud.setAnimalRideTouchState(Boolean(nearRideableAnimal), false);
    const nearWild = this.findNearestWildAnimal(pos, 2.15);
    const nearTree =
      this.world.findTreeNear(tileX, tileZ, 1.45) ?? this.world.findTreeNear(pos.x, pos.z, 1.65);
    const nearShed = this.world.findShedNear(pos, 2.3);
    const nearDoor = this.world.isNearFarmhouseDoor(pos);
    const nearMerchant = this.world.isNearMerchant(pos);
    const nearBin = this.world.isNearShippingBin(pos);
    const waterSource = this.world.isNearWaterSource(pos);

    const showTileBox =
      tool === 'shovel' ||
      tool === 'seeds' ||
      tool === 'water' ||
      tool === 'fence' ||
      tool === 'paver';
    const tileGroundY = this.world.getTerrainHeightAt(tileX, tileZ);
    this.tileHighlight.visible = showTileBox;
    this.tileHighlight.position.set(tileX, tileGroundY + 0.035, tileZ);
    this.world.alignObjectToSlope(this.tileHighlight, tileX, tileZ, 0);

    if (tool === 'fence') {
      const canBuild =
        this.inventory.fences > 0 && this.world.canPlaceFenceAt(tileX, tileZ, pos);
      this.fencePreview.visible = true;
      this.fencePreview.position.set(tileX, tileGroundY, tileZ);
      this.fencePreviewMat.color.setHex(canBuild ? 0x8ef08e : 0xf07878);
    } else {
      this.fencePreview.visible = false;
    }

    if (tool === 'shed') {
      const shedX = Math.round(tileX);
      const shedZ = Math.round(tileZ);
      const canBuild =
        this.inventory.sheds > 0 && this.world.canPlaceShedAt(shedX, shedZ, pos);
      this.shedPreview.visible = true;
      this.shedPreview.position.set(shedX, this.world.getTerrainHeightAt(shedX, shedZ), shedZ);
      this.shedPreviewMat.color.setHex(canBuild ? 0x8ef08e : 0xf07878);
    } else {
      this.shedPreview.visible = false;
    }

    if (tool === 'paver') {
      const canBuild =
        this.inventory.pavers > 0 && this.world.canPlacePaverAt(tileX, tileZ);
      this.paverPreview.visible = true;
      this.paverPreview.position.set(tileX, tileGroundY + 0.035, tileZ);
      this.world.alignObjectToSlope(this.paverPreview, tileX, tileZ, 0);
      this.paverPreviewMat.color.setHex(canBuild ? 0x8ef08e : 0xf07878);
    } else {
      this.paverPreview.visible = false;
    }

    let prompt: string | null = null;
    if (nearDoor) {
      prompt = '[E] Enter Farmhouse';
    } else if (nearTractor) {
      prompt = '[E] Drive Tractor (2-Row Plow)';
    } else if (nearMerchant && tool === 'hand') {
      prompt = '[E] Trade with Traveling Merchant';
    } else if (nearBin && tool === 'hand') {
      prompt = '[E] Shipping Bin — Sell Harvested Crops & Fish';
    } else if (nearShed && tool === 'hand') {
      if (nearShed.speciesId) {
        const counts = this.countSpeciesGenders(nearShed.speciesId);
        const pct = Math.round((nearShed.breedTimer / nearShed.breedDuration) * 100);
        const status =
          counts.females >= 1 && counts.males >= 1
            ? `Breeding ${pct}%`
            : `Needs ♀+♂ (${counts.females}♀ ${counts.males}♂)`;
        prompt = `[E] ${ANIMAL_BY_ID[nearShed.speciesId].name} Shed (${status}) — cycle species`;
      } else {
        prompt = '[E] Assign Animal Species to Shed';
      }
    } else if (tool === 'hand') {
      if (nearWild) {
        const spec = ANIMAL_BY_ID[nearWild.speciesId];
        prompt = `[E] Tame Wild ${spec.name} (${nearWild.getRoleLabel()}) — ${nearWild.tameProgress}/${nearWild.tameRequired}`;
      } else if (nearAnimal) {
        const rideHint = nearAnimal.canMount() ? ' · [F] Ride!' : '';
        prompt = `[E] Pet ${nearAnimal.name} (♥ ${nearAnimal.friendliness}/100)${rideHint}`;
      } else if (plot?.cropId) {
        const veg = VEGETABLE_BY_ID[plot.cropId];
        prompt =
          plot.stage >= 2
            ? `[E] Harvest ${veg.name}`
            : `[E] Inspect ${veg.name} (${plot.watered ? 'growing' : 'needs water'})`;
      } else if (waterSource === 'pond') {
        prompt = this.farmer.isFishing() ? 'Fishing...' : '[E] Cast Fishing Rod';
      }
    } else if (tool === 'axe') {
      if (nearTree) {
        prompt = `[E] Chop Tree (${nearTree.hp} hit${nearTree.hp > 1 ? 's' : ''} left)`;
      }
    } else if (tool === 'shovel') {
      if (this.world.canTillAt(tileX, tileZ)) {
        prompt = '[E] Shovel — Cultivate Land';
      }
    } else if (tool === 'seeds') {
      const seedId = this.inventory.selectedSeed;
      const seedName = VEGETABLE_BY_ID[seedId].name;
      const qty = this.inventory.seeds[seedId] ?? 0;
      if (nearWild) {
        const spec = ANIMAL_BY_ID[nearWild.speciesId];
        prompt =
          qty > 0
            ? `[E] Feed ${seedName} Seed to Wild ${spec.name} (${nearWild.tameProgress}/${nearWild.tameRequired})`
            : `[E] Calm Wild ${spec.name} (${nearWild.tameProgress}/${nearWild.tameRequired})`;
      } else if (nearAnimal) {
        const rideHint = nearAnimal.canMount() ? ' · [F] Ride!' : '';
        prompt = `[E] Feed ${nearAnimal.name} (+25 ♥ · ${nearAnimal.friendliness}/100)${rideHint}`;
      } else if (plot && !plot.cropId) {
        prompt =
          qty > 0
            ? `[E] Plant ${seedName} (${qty} left · Press 4 to cycle)`
            : `Out of ${seedName} seeds — buy from Merchant or press 4 to switch`;
      } else {
        prompt = `Seeds: ${seedName} (${qty} owned · Press 4 to cycle)`;
      }
    } else if (tool === 'water') {
      if (waterSource && this.inventory.waterLevel < this.inventory.maxWater) {
        prompt = `[E] Refill Watering Can at ${waterSource === 'pond' ? 'Pond' : 'Well'}`;
      } else if (plot && !plot.watered) {
        prompt =
          this.inventory.waterLevel > 0
            ? `[E] Water Soil (${this.inventory.waterLevel}/${this.inventory.maxWater})`
            : 'Watering Can empty — refill at Pond or Well!';
      } else if (waterSource) {
        prompt = '[E] Refill Watering Can';
      }
    } else if (tool === 'fence') {
      if (this.inventory.fences <= 0) {
        prompt = 'No Fences — craft inside Farmhouse (2 Wood -> 1 Fence)';
      } else if (this.world.canPlaceFenceAt(tileX, tileZ, pos)) {
        prompt = `[E] Place Fence (${this.inventory.fences} left)`;
      } else {
        prompt = 'Cannot place Fence here';
      }
    } else if (tool === 'shed') {
      const shedX = Math.round(tileX);
      const shedZ = Math.round(tileZ);
      if (this.inventory.sheds <= 0) {
        prompt = 'No Sheds — craft inside Farmhouse (8 Wood -> 1 Animal Shed)';
      } else if (this.world.canPlaceShedAt(shedX, shedZ, pos)) {
        prompt = `[E] Place Animal Breeding Shed (${this.inventory.sheds} left)`;
      } else {
        prompt = 'Need more open space for Shed';
      }
    } else if (tool === 'paver') {
      if (this.inventory.pavers <= 0) {
        prompt = 'No Stone Pavers — craft inside Farmhouse (2 Stone -> 1 Paver)';
      } else if (this.world.canPlacePaverAt(tileX, tileZ)) {
        prompt = `[E] Place Stone Paver (${this.inventory.pavers} left)`;
      } else {
        prompt = 'Cannot place Stone Paver here';
      }
    }

    this.hud.setPrompt(modalOpen ? null : prompt);
    if (modalOpen) return;

    if (this.input.consumeMountToggle()) {
      if (nearRideableAnimal) {
        this.mountAnimal(nearRideableAnimal);
        return;
      }
      if (nearAnimal && nearAnimal.isRideableSpecies() && !nearAnimal.isBaby) {
        this.hud.showToast(
          `${nearAnimal.name} needs 100 Friendliness to ride (currently ${nearAnimal.friendliness}/100 ♥)`,
        );
        return;
      }
    }

    if (!this.input.consumeAction()) return;

    if (nearDoor) {
      this.enterHouse();
      return;
    }

    if (nearTractor) {
      this.mountTractor();
      return;
    }

    if (nearMerchant && tool === 'hand') {
      this.hud.setMerchantOpen(true);
      return;
    }

    if (nearBin && tool === 'hand') {
      this.sellAllProduce();
      return;
    }

    if (nearShed && tool === 'hand') {
      const ownedSpecies = Array.from(new Set(this.animals.map((a) => a.speciesId)));
      if (ownedSpecies.length > 0) {
        const curIdx = nearShed.speciesId ? ownedSpecies.indexOf(nearShed.speciesId) : -1;
        nearShed.speciesId = ownedSpecies[(curIdx + 1) % ownedSpecies.length];
        nearShed.breedTimer = 0;
        const counts = this.countSpeciesGenders(nearShed.speciesId);
        this.hud.showToast(
          `Shed assigned to ${ANIMAL_BY_ID[nearShed.speciesId].name} (${counts.females}♀, ${counts.males}♂)`,
        );
      }
      return;
    }

    if (tool === 'hand') {
      if (nearWild) {
        this.farmer.triggerToolAction('hand', nearWild.group.position.x, nearWild.group.position.z);
        this.handleWildAnimalTame(nearWild, false);
        return;
      }
      if (nearAnimal) {
        this.farmer.triggerToolAction('hand', nearAnimal.group.position.x, nearAnimal.group.position.z);
        const res = nearAnimal.addFriendliness(15);
        this.effects.spawnFloatingIcon(
          this.textures.heartIcon,
          nearAnimal.group.position.x,
          nearAnimal.group.position.y + 1.45,
          nearAnimal.group.position.z,
        );
        if (res.justMaxed && nearAnimal.canMount()) {
          this.effects.spawnFloatingIcon(
            this.textures.sparkleIcon,
            nearAnimal.group.position.x,
            nearAnimal.group.position.y + 1.9,
            nearAnimal.group.position.z,
            1.2,
          );
          this.hud.showToast(
            `${nearAnimal.name} reached 100 Friendliness! Press [F] to ride!`,
            3.6,
          );
        } else if (res.gained > 0) {
          this.hud.showToast(
            `Petted ${nearAnimal.name}! Friendliness ${res.value}/100 (+${res.gained} ♥)`,
          );
        } else {
          this.hud.showToast(
            `Petted ${nearAnimal.name}! (Max Friendliness 100/100 ♥${nearAnimal.canMount() ? ' · [F] Ride!' : ''})`,
          );
        }
        return;
      }
      if (plot?.cropId) {
        this.farmer.triggerToolAction('hand', tileX, tileZ);
        const veg = VEGETABLE_BY_ID[plot.cropId];
        if (plot.stage >= 2) {
          const harvested = this.world.harvestCrop(tileX, tileZ);
          if (harvested) {
            this.inventory.produce[harvested] += 1;
            this.effects.spawnFloatingIcon(this.textures.sparkleIcon, tileX, tileGroundY + 0.9, tileZ);
            this.effects.spawnBurst(0xffe066, tileX, tileGroundY + 0.4, tileZ, 6);
            this.addFarmXp(veg.harvestXp);
            this.hud.showToast(`Harvested ${veg.name} (+1, +${veg.harvestXp} XP)`);
          }
        } else {
          this.hud.showToast(
            `${veg.name} is ${plot.watered ? 'growing nicely!' : 'thirsty — water it with slot 5!'}`,
          );
        }
        return;
      }
      if (waterSource === 'pond') {
        if (this.farmer.isFishing()) return;
        const caught = FISH_CATALOG[Math.floor(this.rng() * FISH_CATALOG.length)];
        const waterBody = this.world.findNearestWaterBody(pos);
        const rx = waterBody ? waterBody.x : this.world.pondCenter.x - 1.4;
        const rz = waterBody ? waterBody.z : this.world.pondCenter.z;
        const waterY = waterBody ? waterBody.waterY : 0;
        // Aim bobber partway toward water center so it visibly floats on the surface
        const bobX = THREE.MathUtils.lerp(pos.x, rx, 0.72);
        const bobZ = THREE.MathUtils.lerp(pos.z, rz, 0.72);
        this.farmer.startFishingCast(
          bobX,
          bobZ,
          (wx, wz) => {
            this.effects.spawnWaterRipple(wx, waterY - 0.02, wz);
            this.effects.spawnBurst(0x9ee6ff, wx, waterY + 0.08, wz, 4);
          },
          () => {
            this.inventory.fish += 1;
            this.effects.spawnWaterRipple(bobX, waterY - 0.02, bobZ);
            this.effects.spawnBurst(0x88dcff, bobX, waterY + 0.16, bobZ, 7);
            this.effects.spawnFloatingIcon(
              this.textures.fishIcon,
              this.farmer.group.position.x,
              this.farmer.group.position.y + 1.55,
              this.farmer.group.position.z,
            );
            this.addFarmXp(6);
            this.hud.showToast(
              `Caught a ${caught.name} at the ${waterBody?.isLake ? 'Lake' : 'Pond'} (+1 Fish, +6 XP)!`,
            );
          },
          waterY,
        );
        return;
      }
      this.farmer.triggerToolAction('hand');
    } else if (tool === 'axe') {
      this.farmer.triggerToolAction('chop', nearTree?.x, nearTree?.z);
      if (nearTree) {
        const res = this.world.chopTree(nearTree);
        const ty = this.world.getTerrainHeightAt(nearTree.x, nearTree.z);
        this.effects.spawnBurst(0x8c5b32, nearTree.x, ty + 0.9, nearTree.z, res.felled ? 12 : 7);
        if (res.felled) {
          this.inventory.wood += res.woodGained;
          this.hud.syncInventory(this.inventory);
          this.effects.spawnFloatingIcon(this.textures.sparkleIcon, nearTree.x, ty + 1.3, nearTree.z);
          this.hud.showToast(`Felled tree! (+${res.woodGained} Wood)`);
        } else {
          this.hud.showToast(`Chopped tree (${res.remainingHp} hit${res.remainingHp > 1 ? 's' : ''} left)`);
        }
      }
    } else if (tool === 'shovel') {
      this.farmer.triggerToolAction('dig', tileX, tileZ);
      if (this.world.tillTile(tileX, tileZ)) {
        this.effects.spawnBurst(0x704629, tileX, tileGroundY + 0.18, tileZ, 8);
        this.hud.showToast('Cultivated fresh farmland!');
      }
    } else if (tool === 'seeds') {
      if (nearWild) {
        this.farmer.triggerToolAction('plant', nearWild.group.position.x, nearWild.group.position.z);
        this.handleWildAnimalTame(nearWild, true);
        return;
      }
      if (nearAnimal) {
        this.farmer.triggerToolAction('plant', nearAnimal.group.position.x, nearAnimal.group.position.z);
        this.feedFarmAnimal(nearAnimal);
        return;
      }
      this.farmer.triggerToolAction('plant', tileX, tileZ);
      const seedId = this.inventory.selectedSeed;
      const veg = VEGETABLE_BY_ID[seedId];
      if ((this.inventory.seeds[seedId] ?? 0) <= 0) {
        this.hud.showToast(`Out of ${veg.name} seeds — buy more from the Traveling Merchant!`);
        return;
      }
      if (this.world.plantCrop(tileX, tileZ, seedId)) {
        this.inventory.seeds[seedId] -= 1;
        this.hud.syncInventory(this.inventory);
        const accentHex = parseInt(veg.accentColor.replace('#', ''), 16);
        this.effects.spawnSeedScatter(tileX, tileGroundY + 0.1, tileZ, Number.isFinite(accentHex) ? accentHex : 0x74cc58);
        this.hud.showToast(`Planted ${veg.name} — water with slot 5 to grow!`);
      } else if (!plot) {
        this.hud.showToast('Use the Shovel (3) to cultivate soil first!');
      }
    } else if (tool === 'water') {
      this.farmer.triggerToolAction('water', tileX, tileZ);
      if (waterSource) {
        this.inventory.waterLevel = this.inventory.maxWater;
        this.hud.syncInventory(this.inventory);
        this.effects.spawnFloatingIcon(this.textures.waterDropIcon, pos.x, pos.y + 1.5, pos.z);
        this.effects.spawnWaterPour(tileX, tileGroundY + 0.08, tileZ);
        this.hud.showToast(`Refilled Watering Can (${this.inventory.maxWater}/${this.inventory.maxWater})`);
        return;
      }
      if (plot) {
        if (this.inventory.waterLevel <= 0) {
          this.hud.showToast('Watering Can empty! Refill at the Pond or Stone Well.');
          return;
        }
        if (this.world.waterTile(tileX, tileZ)) {
          this.inventory.waterLevel -= 1;
          this.hud.syncInventory(this.inventory);
          this.effects.spawnFloatingIcon(this.textures.waterDropIcon, tileX, tileGroundY + 0.9, tileZ);
          this.effects.spawnWaterPour(tileX, tileGroundY + 0.12, tileZ);
          this.hud.showToast('Watered soil!');
        } else {
          this.hud.showToast('This soil is already watered.');
        }
      }
    } else if (tool === 'fence') {
      this.farmer.triggerToolAction('build', tileX, tileZ);
      if (this.inventory.fences <= 0) {
        this.hud.showToast('No Fences left — craft more inside the Farmhouse!');
        return;
      }
      if (this.world.placeFenceAt(tileX, tileZ, pos)) {
        this.inventory.fences -= 1;
        this.hud.syncInventory(this.inventory);
        this.effects.spawnBurst(0x9c6c41, tileX, tileGroundY + 0.45, tileZ, 6);
        this.hud.showToast('Placed Wooden Fence!');
      }
    } else if (tool === 'shed') {
      this.farmer.triggerToolAction('build', tileX, tileZ);
      if (this.inventory.sheds <= 0) {
        this.hud.showToast('No Sheds left — craft at the Farmhouse Workbench (8 Wood)!');
        return;
      }
      const shedX = Math.round(tileX);
      const shedZ = Math.round(tileZ);
      const placed = this.world.placeShedAt(shedX, shedZ, pos, 'chicken');
      if (placed) {
        this.inventory.sheds -= 1;
        this.hud.syncInventory(this.inventory);
        const sy = this.world.getTerrainHeightAt(shedX, shedZ);
        this.effects.spawnBurst(0x9c6c41, shedX, sy + 0.8, shedZ, 10);
        this.hud.showToast(
          'Built Animal Breeding Shed! Interact with Hand [1] to assign species.',
          3.2,
        );
      }
    } else if (tool === 'paver') {
      this.farmer.triggerToolAction('build', tileX, tileZ);
      if (this.inventory.pavers <= 0) {
        this.hud.showToast('No Stone Pavers left — craft at the Farmhouse Workbench (2 Stone)!');
        return;
      }
      if (this.world.placePaverAt(tileX, tileZ)) {
        this.inventory.pavers -= 1;
        this.hud.syncInventory(this.inventory);
        this.effects.spawnBurst(0xa9afb5, tileX, tileGroundY + 0.16, tileZ, 7);
        this.hud.showToast('Placed Stone Paver!');
      }
    }
  }

  private handleWildAnimalTame(wild: FarmAnimal, allowFeedSeed: boolean): void {
    const spec = ANIMAL_BY_ID[wild.speciesId];
    let stepAmount = 1;
    let fedLabel = '';

    const wy = wild.group.position.y;
    if (allowFeedSeed) {
      const seedId = this.inventory.selectedSeed;
      if ((this.inventory.seeds[seedId] ?? 0) > 0) {
        this.inventory.seeds[seedId] -= 1;
        this.hud.syncInventory(this.inventory);
        stepAmount = 2;
        fedLabel = VEGETABLE_BY_ID[seedId].name;
        this.effects.spawnSeedScatter(
          wild.group.position.x,
          wy + 0.35,
          wild.group.position.z,
          0xffe066,
        );
      }
    }

    const pastureHome = new THREE.Vector3(
      -5 + (this.rng() - 0.5) * 10,
      0,
      -12.5 + (this.rng() - 0.5) * 4,
    );
    const res = wild.advanceTame(stepAmount, pastureHome);

    this.effects.spawnFloatingIcon(
      this.textures.heartIcon,
      wild.group.position.x,
      wy + 1.55,
      wild.group.position.z,
    );

    if (res.tamed) {
      if (wild.wildId) {
        this.wildAnimals.delete(wild.wildId);
        this.tamedWildIds.add(wild.wildId);
      }
      this.wildAnimalsGroup.remove(wild.group);
      this.animals.push(wild);
      this.animalsGroup.add(wild.group);

      this.effects.spawnFloatingIcon(
        this.textures.sparkleIcon,
        wild.group.position.x,
        wy + 2.0,
        wild.group.position.z,
        1.25,
      );
      this.effects.spawnBurst(0xffe066, wild.group.position.x, wy + 0.9, wild.group.position.z, 10);
      this.addFarmXp(15);
      this.hud.showToast(
        `Tamed ${wild.name} (${wild.getRoleLabel()})! Heading to your farm pasture (+15 XP)!`,
        3.6,
      );
    } else if (fedLabel) {
      this.hud.showToast(
        `Fed ${fedLabel} Seed to Wild ${spec.name} (${res.progress}/${res.required}) — almost tamed!`,
        2.6,
      );
    } else {
      this.hud.showToast(
        `Calmed Wild ${spec.name} (${res.progress}/${res.required}) — pet again or feed Seeds [4]!`,
        2.6,
      );
    }
  }

  private findNearestWildAnimal(pos: THREE.Vector3, maxDist: number): FarmAnimal | null {
    let best: FarmAnimal | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const wild of this.wildAnimals.values()) {
      const dx = wild.group.position.x - pos.x;
      const dz = wild.group.position.z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = wild;
      }
    }
    return best;
  }

  private findNearestAnimal(pos: THREE.Vector3, maxDist: number): FarmAnimal | null {
    let best: FarmAnimal | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const animal of this.animals) {
      const dx = animal.group.position.x - pos.x;
      const dz = animal.group.position.z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = animal;
      }
    }
    return best;
  }

  private createStarterAnimals(): FarmAnimal[] {
    const rand = createSeededRandom(7788);
    const starters: Array<{
      name: string;
      speciesId: AnimalSpeciesId;
      gender: Gender;
      x: number;
      z: number;
    }> = [
      // Breeding pair of Chickens (Hen + Rooster) right in the yard
      { name: 'Penny', speciesId: 'chicken', gender: 'female', x: -4.2, z: 3.4 },
      { name: 'Cogburn', speciesId: 'chicken', gender: 'male', x: -6.8, z: 5.0 },
      // Duck by the pond
      { name: 'Quackers', speciesId: 'duck', gender: 'female', x: 2.6, z: 6.2 },
      // Spacious back pasture: diverse gendered animals ready to pair & breed!
      { name: 'Bessie', speciesId: 'cow', gender: 'female', x: -9.0, z: -12.2 },
      { name: 'Bruno', speciesId: 'cow', gender: 'male', x: -6.5, z: -13.6 },
      { name: 'Woolly', speciesId: 'sheep', gender: 'female', x: -4.2, z: -11.0 },
      { name: 'Ramsay', speciesId: 'sheep', gender: 'male', x: -2.0, z: -13.5 },
      { name: 'Pip', speciesId: 'pig', gender: 'female', x: 1.5, z: -12.0 },
      { name: 'Billy', speciesId: 'goat', gender: 'male', x: 4.8, z: -11.5 },
      { name: 'Bramble', speciesId: 'rabbit', gender: 'female', x: -0.8, z: -10.5 },
      { name: 'Chestnut', speciesId: 'horse', gender: 'male', x: 8.0, z: -13.2 },
      { name: 'Jenny', speciesId: 'donkey', gender: 'female', x: -11.0, z: -10.6 },
      { name: 'Gobbles', speciesId: 'turkey', gender: 'male', x: 3.4, z: -14.2 },
    ];

    return starters.map(
      (s) =>
        new FarmAnimal({
          name: s.name,
          speciesId: s.speciesId,
          gender: s.gender,
          texture: this.textures.animals[s.speciesId],
          home: new THREE.Vector3(s.x, 0, s.z),
          roamRadius: 2.8,
          rand,
        }),
    );
  }

  private createTileHighlight(): THREE.Mesh {
    const geo = new THREE.RingGeometry(0.42, 0.5, 4);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe48a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    return mesh;
  }

  private createFencePreview(mat: THREE.MeshStandardMaterial): THREE.Group {
    const group = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.18, 0.88, 0.18);
    const postL = new THREE.Mesh(postGeo, mat);
    postL.position.set(-0.38, 0.44, 0);
    const postR = new THREE.Mesh(postGeo, mat);
    postR.position.set(0.38, 0.44, 0);
    for (const ry of [0.3, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.12), mat);
      rail.position.set(0, ry, 0);
      group.add(rail);
    }
    group.add(postL, postR);
    group.visible = false;
    return group;
  }

  private createShedPreview(mat: THREE.MeshStandardMaterial): THREE.Group {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.65, 2.0), mat);
    body.position.y = 0.825;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.2, 2.35), mat);
    roof.position.y = 1.85;
    group.add(body, roof);
    group.visible = false;
    return group;
  }

  private setupLighting(): {
    sun: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  } {
    const sun = new THREE.DirectionalLight(0xfff0d4, 2.85);
    sun.position.set(14, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 68;
    sun.shadow.normalBias = 0.025;
    sun.shadow.bias = -0.0002;
    sun.shadow.intensity = 0.72;
    sun.target.position.set(0, 0, 0);
    this.scene.add(sun, sun.target);

    const hemi = new THREE.HemisphereLight(0xa3d8ff, 0x7c5a3c, 0.78);
    const ambient = new THREE.AmbientLight(0xffe9c8, 0.3);
    this.scene.add(hemi, ambient);
    return { sun, hemi };
  }
}
