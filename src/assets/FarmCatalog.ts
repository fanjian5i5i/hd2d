export type AnimalSpeciesId =
  | 'chicken'
  | 'cow'
  | 'sheep'
  | 'pig'
  | 'goat'
  | 'duck'
  | 'rabbit'
  | 'horse'
  | 'donkey'
  | 'turkey';

export type Gender = 'female' | 'male';

export interface AnimalSpeciesDef {
  id: AnimalSpeciesId;
  name: string;
  femaleLabel: string;
  maleLabel: string;
  unlockLevel: number;
  price: number;
  dailyYieldGold: number;
  dailyXp: number;
  width: number;
  height: number;
  radius: number;
  speed: number;
  rideable?: boolean;
  rideSpeed?: number;
  saddleHeight?: number;
  femaleNames: string[];
  maleNames: string[];
}

export const ANIMAL_CATALOG: AnimalSpeciesDef[] = [
  {
    id: 'chicken',
    name: 'Chicken',
    femaleLabel: 'Hen',
    maleLabel: 'Rooster',
    unlockLevel: 1,
    price: 35,
    dailyYieldGold: 10,
    dailyXp: 8,
    width: 0.72,
    height: 0.72,
    radius: 0.28,
    speed: 1.35,
    femaleNames: ['Penny', 'Cluckie', 'Maple', 'Sunny', 'Hazel'],
    maleNames: ['Cogburn', 'Rusty', 'Pippin', 'Gale', 'Bantam'],
  },
  {
    id: 'duck',
    name: 'Duck',
    femaleLabel: 'Duck Hen',
    maleLabel: 'Drake',
    unlockLevel: 1,
    price: 45,
    dailyYieldGold: 12,
    dailyXp: 9,
    width: 0.74,
    height: 0.74,
    radius: 0.28,
    speed: 1.3,
    femaleNames: ['Quackers', 'Puddle', 'Daffy', 'Willow'],
    maleNames: ['Mallard', 'Reed', 'Brook', 'Pebble'],
  },
  {
    id: 'rabbit',
    name: 'Rabbit',
    femaleLabel: 'Doe',
    maleLabel: 'Buck',
    unlockLevel: 1,
    price: 55,
    dailyYieldGold: 15,
    dailyXp: 11,
    width: 0.68,
    height: 0.68,
    radius: 0.24,
    speed: 1.65,
    femaleNames: ['Clover', 'Cotton', 'Mochi', 'Daisy'],
    maleNames: ['Bramble', 'Thumper', 'Hopper', 'Acorn'],
  },
  {
    id: 'sheep',
    name: 'Sheep',
    femaleLabel: 'Ewe',
    maleLabel: 'Ram',
    unlockLevel: 2,
    price: 75,
    dailyYieldGold: 20,
    dailyXp: 14,
    width: 1.14,
    height: 1.0,
    radius: 0.4,
    speed: 1.0,
    femaleNames: ['Woolly', 'Cloud', 'Fleece', 'Pearl'],
    maleNames: ['Baa-rnaby', 'Ramsay', 'Flint', 'Cedar'],
  },
  {
    id: 'pig',
    name: 'Pig',
    femaleLabel: 'Sow',
    maleLabel: 'Boar',
    unlockLevel: 2,
    price: 95,
    dailyYieldGold: 26,
    dailyXp: 16,
    width: 1.12,
    height: 0.98,
    radius: 0.4,
    speed: 1.05,
    femaleNames: ['Pip', 'Truffle', 'Rosie', 'Petunia'],
    maleNames: ['Wilbur', 'Bramble', 'Pudge', 'Otis'],
  },
  {
    id: 'goat',
    name: 'Goat',
    femaleLabel: 'Nanny',
    maleLabel: 'Billy',
    unlockLevel: 2,
    price: 90,
    dailyYieldGold: 24,
    dailyXp: 16,
    width: 1.12,
    height: 1.04,
    radius: 0.38,
    speed: 1.2,
    femaleNames: ['Nanny', 'Ginger', 'Meadow', 'Sage'],
    maleNames: ['Billy', 'Gruff', 'Bramble', 'Summit'],
  },
  {
    id: 'cow',
    name: 'Cattle',
    femaleLabel: 'Cow',
    maleLabel: 'Bull',
    unlockLevel: 3,
    price: 130,
    dailyYieldGold: 35,
    dailyXp: 22,
    width: 1.55,
    height: 1.28,
    radius: 0.52,
    speed: 0.85,
    rideable: true,
    rideSpeed: 5.5,
    saddleHeight: 0.78,
    femaleNames: ['Bessie', 'Buttercup', 'Mooana', 'Cream'],
    maleNames: ['Bruno', 'Ferdinand', 'Titan', 'Angus'],
  },
  {
    id: 'turkey',
    name: 'Turkey',
    femaleLabel: 'Turkey Hen',
    maleLabel: 'Tom',
    unlockLevel: 4,
    price: 110,
    dailyYieldGold: 28,
    dailyXp: 18,
    width: 0.98,
    height: 0.9,
    radius: 0.34,
    speed: 1.15,
    femaleNames: ['Autumn', 'Cinnamon', 'Nutmeg', 'Amber'],
    maleNames: ['Gobbles', 'Tom', 'Copper', 'Plume'],
  },
  {
    id: 'donkey',
    name: 'Donkey',
    femaleLabel: 'Jenny',
    maleLabel: 'Jack',
    unlockLevel: 3,
    price: 155,
    dailyYieldGold: 38,
    dailyXp: 24,
    width: 1.48,
    height: 1.28,
    radius: 0.48,
    speed: 1.0,
    rideable: true,
    rideSpeed: 6.2,
    saddleHeight: 0.78,
    femaleNames: ['Jenny', 'Misty', 'Slate', 'Pebbles'],
    maleNames: ['Dusty', 'Jack', 'Jasper', 'Granite'],
  },
  {
    id: 'horse',
    name: 'Horse',
    femaleLabel: 'Mare',
    maleLabel: 'Stallion',
    unlockLevel: 5,
    price: 180,
    dailyYieldGold: 45,
    dailyXp: 28,
    width: 1.75,
    height: 1.48,
    radius: 0.55,
    speed: 1.35,
    rideable: true,
    rideSpeed: 7.4,
    saddleHeight: 0.9,
    femaleNames: ['Bella', 'Starlight', 'Cinnamon', 'Autumn'],
    maleNames: ['Chestnut', 'Thunder', 'Comet', 'Duke'],
  },
];

export const ANIMAL_BY_ID: Record<AnimalSpeciesId, AnimalSpeciesDef> = Object.fromEntries(
  ANIMAL_CATALOG.map((a) => [a.id, a]),
) as Record<AnimalSpeciesId, AnimalSpeciesDef>;

export type VegetableId =
  | 'turnip'
  | 'carrot'
  | 'potato'
  | 'tomato'
  | 'pumpkin'
  | 'corn'
  | 'cabbage'
  | 'radish'
  | 'eggplant'
  | 'pepper'
  | 'onion'
  | 'lettuce';

export interface VegetableDef {
  id: VegetableId;
  name: string;
  accentColor: string;
  stageSeconds: number;
  height: number;
  unlockLevel: number;
  seedPackPrice: number;
  seedPackQty: number;
  sellPrice: number;
  harvestXp: number;
}

export const VEGETABLE_CATALOG: VegetableDef[] = [
  { id: 'turnip', name: 'Turnip', accentColor: '#c76bc2', stageSeconds: 5.0, height: 0.72, unlockLevel: 1, seedPackPrice: 12, seedPackQty: 4, sellPrice: 10, harvestXp: 8 },
  { id: 'carrot', name: 'Carrot', accentColor: '#f2852c', stageSeconds: 5.0, height: 0.76, unlockLevel: 1, seedPackPrice: 14, seedPackQty: 4, sellPrice: 12, harvestXp: 9 },
  { id: 'radish', name: 'Radish', accentColor: '#db3753', stageSeconds: 4.5, height: 0.7, unlockLevel: 1, seedPackPrice: 10, seedPackQty: 4, sellPrice: 9, harvestXp: 7 },
  { id: 'lettuce', name: 'Lettuce', accentColor: '#74cc58', stageSeconds: 4.5, height: 0.68, unlockLevel: 1, seedPackPrice: 12, seedPackQty: 4, sellPrice: 11, harvestXp: 8 },
  { id: 'potato', name: 'Potato', accentColor: '#cfa063', stageSeconds: 5.5, height: 0.72, unlockLevel: 2, seedPackPrice: 18, seedPackQty: 4, sellPrice: 16, harvestXp: 12 },
  { id: 'onion', name: 'Onion', accentColor: '#e3bd64', stageSeconds: 5.5, height: 0.78, unlockLevel: 2, seedPackPrice: 18, seedPackQty: 4, sellPrice: 15, harvestXp: 11 },
  { id: 'cabbage', name: 'Cabbage', accentColor: '#5cb85c', stageSeconds: 6.0, height: 0.7, unlockLevel: 2, seedPackPrice: 20, seedPackQty: 4, sellPrice: 18, harvestXp: 13 },
  { id: 'tomato', name: 'Tomato', accentColor: '#e04238', stageSeconds: 6.0, height: 0.92, unlockLevel: 3, seedPackPrice: 26, seedPackQty: 4, sellPrice: 24, harvestXp: 16 },
  { id: 'pepper', name: 'Bell Pepper', accentColor: '#e8483c', stageSeconds: 6.0, height: 0.84, unlockLevel: 3, seedPackPrice: 28, seedPackQty: 4, sellPrice: 25, harvestXp: 17 },
  { id: 'corn', name: 'Corn', accentColor: '#f2cd4b', stageSeconds: 6.5, height: 1.08, unlockLevel: 4, seedPackPrice: 34, seedPackQty: 4, sellPrice: 32, harvestXp: 21 },
  { id: 'eggplant', name: 'Eggplant', accentColor: '#7a42a8', stageSeconds: 6.5, height: 0.86, unlockLevel: 4, seedPackPrice: 36, seedPackQty: 4, sellPrice: 34, harvestXp: 22 },
  { id: 'pumpkin', name: 'Pumpkin', accentColor: '#ec7c26', stageSeconds: 7.0, height: 0.78, unlockLevel: 5, seedPackPrice: 48, seedPackQty: 4, sellPrice: 48, harvestXp: 30 },
];

export const VEGETABLE_BY_ID: Record<VegetableId, VegetableDef> = Object.fromEntries(
  VEGETABLE_CATALOG.map((v) => [v.id, v]),
) as Record<VegetableId, VegetableDef>;

export interface FishStockDef {
  id: 'bluegill' | 'perch' | 'trout' | 'koi';
  name: string;
  color: 'blue' | 'gold';
  unlockLevel: number;
  price: number;
  sellPrice: number;
  dailyYieldGold: number;
}

export const FISH_CATALOG: FishStockDef[] = [
  { id: 'bluegill', name: 'Bluegill', color: 'blue', unlockLevel: 1, price: 25, sellPrice: 14, dailyYieldGold: 8 },
  { id: 'perch', name: 'Sunny Perch', color: 'gold', unlockLevel: 1, price: 30, sellPrice: 16, dailyYieldGold: 10 },
  { id: 'trout', name: 'River Trout', color: 'blue', unlockLevel: 2, price: 50, sellPrice: 26, dailyYieldGold: 16 },
  { id: 'koi', name: 'Golden Koi', color: 'gold', unlockLevel: 3, price: 85, sellPrice: 42, dailyYieldGold: 28 },
];

export type TractorTierId = 'compact' | 'utility' | 'timber' | 'titan';

export interface TractorTierDef {
  id: TractorTierId;
  tier: number;
  name: string;
  unlockLevel: number;
  price: number;
  maxSpeed: number;
  plowRows: number;
  bucketRows: number;
  bucketSweepRadius: number;
  canCrushRocks: boolean;
  canFellTrees: boolean;
  bodyScale: number;
  bodyColor: number;
  accentColor: number;
  bucketColor: number;
}

export const TRACTOR_CATALOG: TractorTierDef[] = [
  {
    id: 'compact',
    tier: 1,
    name: 'Compact Tractor',
    unlockLevel: 1,
    price: 120,
    maxSpeed: 7.6,
    plowRows: 2,
    bucketRows: 2,
    bucketSweepRadius: 1.15,
    canCrushRocks: false,
    canFellTrees: false,
    bodyScale: 1.0,
    bodyColor: 0xcf3327,
    accentColor: 0xf0c948,
    bucketColor: 0x3b4046,
  },
  {
    id: 'utility',
    tier: 2,
    name: 'Field Utility Tractor',
    unlockLevel: 2,
    price: 260,
    maxSpeed: 9.2,
    plowRows: 3,
    bucketRows: 3,
    bucketSweepRadius: 1.48,
    canCrushRocks: true,
    canFellTrees: false,
    bodyScale: 1.08,
    bodyColor: 0x2f8a47,
    accentColor: 0xf4cf4d,
    bucketColor: 0x4b535c,
  },
  {
    id: 'timber',
    tier: 3,
    name: 'Heavy Timber Tractor',
    unlockLevel: 4,
    price: 620,
    maxSpeed: 10.8,
    plowRows: 4,
    bucketRows: 4,
    bucketSweepRadius: 1.82,
    canCrushRocks: true,
    canFellTrees: true,
    bodyScale: 1.16,
    bodyColor: 0xdba11a,
    accentColor: 0x2b2d30,
    bucketColor: 0x26292e,
  },
  {
    id: 'titan',
    tier: 4,
    name: 'Titan Mega Harvester',
    unlockLevel: 6,
    price: 1200,
    maxSpeed: 12.6,
    plowRows: 5,
    bucketRows: 5,
    bucketSweepRadius: 2.15,
    canCrushRocks: true,
    canFellTrees: true,
    bodyScale: 1.24,
    bodyColor: 0x295cb8,
    accentColor: 0xffd54f,
    bucketColor: 0x1e2228,
  },
];

export const TRACTOR_BY_ID: Record<TractorTierId, TractorTierDef> = Object.fromEntries(
  TRACTOR_CATALOG.map((t) => [t.id, t]),
) as Record<TractorTierId, TractorTierDef>;

export type TractorAttachmentId = 'plow' | 'seeder' | 'harvester' | 'backhoe';

export interface TractorAttachmentDef {
  id: TractorAttachmentId;
  name: string;
  unlockLevel: number;
  price: number;
}

export const ATTACHMENT_CATALOG: TractorAttachmentDef[] = [
  { id: 'plow', name: 'Rear Plow', unlockLevel: 1, price: 0 },
  { id: 'seeder', name: 'Seed Drill', unlockLevel: 2, price: 180 },
  { id: 'harvester', name: 'Crop Harvester', unlockLevel: 3, price: 280 },
  { id: 'backhoe', name: 'Backhoe Digger', unlockLevel: 3, price: 320 },
];

export const ATTACHMENT_BY_ID: Record<TractorAttachmentId, TractorAttachmentDef> = Object.fromEntries(
  ATTACHMENT_CATALOG.map((a) => [a.id, a]),
) as Record<TractorAttachmentId, TractorAttachmentDef>;

export const FISH_SELL_PRICE = 18;

export function computeSellXp(goldEarned: number): number {
  if (goldEarned <= 0) return 0;
  return Math.max(1, Math.round(goldEarned / 2));
}

export const FARM_LEVEL_THRESHOLDS = [0, 45, 110, 200, 320, 480, 680];

export function computeFarmLevel(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  let level = 1;
  for (let i = 1; i < FARM_LEVEL_THRESHOLDS.length; i++) {
    if (xp >= FARM_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    } else {
      const start = FARM_LEVEL_THRESHOLDS[i - 1];
      const end = FARM_LEVEL_THRESHOLDS[i];
      return {
        level,
        currentLevelXp: xp - start,
        nextLevelXp: end - start,
        progress: (xp - start) / Math.max(1, end - start),
      };
    }
  }
  const topStart = FARM_LEVEL_THRESHOLDS[FARM_LEVEL_THRESHOLDS.length - 1];
  const step = 250;
  const extraLevels = Math.floor((xp - topStart) / step);
  const current = (xp - topStart) % step;
  return {
    level: FARM_LEVEL_THRESHOLDS.length + extraLevels,
    currentLevelXp: current,
    nextLevelXp: step,
    progress: current / step,
  };
}

export function createEmptyProduceCounts(): Record<VegetableId, number> {
  const counts = {} as Record<VegetableId, number>;
  for (const veg of VEGETABLE_CATALOG) {
    counts[veg.id] = 0;
  }
  return counts;
}

export function createStarterSeedCounts(): Record<VegetableId, number> {
  const counts = {} as Record<VegetableId, number>;
  for (const veg of VEGETABLE_CATALOG) {
    counts[veg.id] = veg.unlockLevel === 1 ? 6 : 0;
  }
  return counts;
}
