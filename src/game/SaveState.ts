import type {
  AnimalSpeciesId,
  Gender,
  TractorAttachmentId,
  TractorTierId,
  VegetableId,
} from '../assets/FarmCatalog';
import type { InventoryState } from '../systems/Hud';
import type { WeatherType } from '../systems/WeatherSystem';

export type PlayerGender = 'male' | 'female';

export interface UserProfile {
  id: number;
  username: string;
  gender: PlayerGender;
  farmName: string;
}

export interface SavedFarmlandTile {
  tileX: number;
  tileZ: number;
  watered: boolean;
  cropId: VegetableId | null;
  stage: 0 | 1 | 2;
  growthTimer: number;
  fallowDays?: number;
}

export interface SavedFence {
  tileX: number;
  tileZ: number;
}

export interface SavedPaver {
  tileX: number;
  tileZ: number;
}

export interface SavedClearedTile {
  tileX: number;
  tileZ: number;
}

export interface SavedShed {
  x: number;
  z: number;
  speciesId: AnimalSpeciesId | null;
  breedTimer: number;
}

export interface SavedAnimal {
  name: string;
  speciesId: AnimalSpeciesId;
  gender: Gender;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  isBaby: boolean;
  babyTimer: number;
  friendliness?: number;
  following?: boolean;
}

export interface SavedTractorInstance {
  tierId: TractorTierId;
  x: number;
  z: number;
  yaw: number;
  mounted: boolean;
  plowEngaged: boolean;
  bucketEngaged: boolean;
  attachment: TractorAttachmentId;
}

export interface SaveData {
  version: 1;
  worldSeed: number;
  day: number;
  dayTimer: number;
  weather: WeatherType;
  inHouse: boolean;
  playerPos: { x: number; z: number };
  savedOutdoorPos: { x: number; z: number };
  tractor: {
    x: number;
    z: number;
    yaw: number;
    mounted: boolean;
    plowEngaged: boolean;
    bucketEngaged: boolean;
    activeTractorId?: TractorTierId;
    ownedTractors?: TractorTierId[];
  };
  tractors?: SavedTractorInstance[];
  ownedAttachments?: TractorAttachmentId[];
  inventory: InventoryState;
  farmland: SavedFarmlandTile[];
  placedFences: SavedFence[];
  placedPavers?: SavedPaver[];
  clearedTerrainTiles?: SavedClearedTile[];
  dugPondTiles?: SavedClearedTile[];
  sheds: SavedShed[];
  choppedTrees: string[];
  clearedProps: string[];
  tamedWildIds?: string[];
  animals: SavedAnimal[];
  extraPondFish: Array<'gold' | 'blue'>;
}
