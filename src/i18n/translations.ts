import type {
  AnimalSpeciesId,
  Gender,
  TractorAttachmentId,
  TractorTierId,
  VegetableId,
} from '../assets/FarmCatalog';
import type { WeatherType } from '../systems/WeatherSystem';

export type Language = 'en' | 'zh';

const STORAGE_KEY = 'hd2d_lang';

const listeners = new Set<(lang: Language) => void>();

function loadInitialLang(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // Ignore storage access errors in restricted browsers
  }
  return 'en';
}

let currentLang: Language = loadInitialLang();

export function getLang(): Language {
  return currentLang;
}

export function setLang(lang: Language): void {
  if (currentLang === lang) return;
  currentLang = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  applyDomTranslations();
  for (const cb of listeners) {
    cb(lang);
  }
}

export function toggleLang(): Language {
  const next: Language = currentLang === 'en' ? 'zh' : 'en';
  setLang(next);
  return next;
}

export function onLangChange(cb: (lang: Language) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const EN: Record<string, string> = {
  // Language button
  'lang.toggle': 'EN / 中文',
  'lang.switchTo': '中文',

  // Top HUD
  'hud.day': 'Day {day}',
  'hud.merchantHere': 'Merchant Here!',
  'hud.controlsHint': 'WASD move · 1-8 tools · E act · F ride/tractor · G carry · V follow · M map',
  'hud.gold': 'Gold',
  'hud.wood': 'Wood',
  'hud.stone': 'Stone',
  'hud.crops': 'Crops',
  'hud.fish': 'Fish',
  'hud.bagBtn': 'Bag [B]',
  'hud.saveBtn': 'Save',
  'hud.guideBtn': '? Guide',
  'hud.logoutBtn': 'Log Out',
  'hud.houseSuffix': '{farm} — House',

  // Hotbar tools
  'tool.hand': 'Hand',
  'tool.axe': 'Axe',
  'tool.shovel': 'Shovel',
  'tool.seeds': 'Seeds',
  'tool.water': 'Water',
  'tool.fence': 'Fence',
  'tool.shed': 'Shed',
  'tool.paver': 'Paver',

  // Touch buttons
  'touch.act': 'ACT',
  'touch.exit': 'EXIT',
  'touch.ride': 'RIDE',
  'touch.dismount': 'DISMOUNT',
  'touch.bucketOn': 'Bucket ON',
  'touch.bucketOff': 'Bucket OFF',
  'touch.plowOn': 'Plow ON',
  'touch.plowOff': 'Plow OFF',

  // Bag modal
  'bag.title': 'Farm Bag',
  'bag.materialsTitle': 'Materials & Buildables',
  'bag.goldCoins': 'Gold Coins',
  'bag.goldShort': 'Gold',
  'bag.woodDesc': 'Wood (chop trees / Tractor Bucket)',
  'bag.woodShort': 'Wood',
  'bag.stoneDesc': 'Stone (Tractor Front Bucket on rocks)',
  'bag.stoneShort': 'Stone',
  'bag.fishDesc': 'Fish (caught at Pond / Lake)',
  'bag.fishShort': 'Fish',
  'bag.fences': 'Wooden Fences',
  'bag.fencesShort': 'Fences',
  'bag.sheds': 'Animal Breeding Sheds',
  'bag.shedsShort': 'Sheds',
  'bag.pavers': 'Stone Pavers',
  'bag.paversShort': 'Pavers',
  'bag.buildBtn': 'Build',
  'bag.sectionTitle': 'Seeds & Crops (Green: Seeds · Gold: Harvested)',
  'bag.seedPrefix': 's:{count}',
  'bag.vegTooltip': '{name} — Seeds: {seeds}, Harvested: {crops} (Lv.{lv}) · Click to equip seeds',

  // Workbench modal
  'craft.title': 'Farmhouse Workbench',
  'craft.wood': 'Wood:',
  'craft.stone': 'Stone:',
  'craft.fences': 'Fences:',
  'craft.sheds': 'Sheds:',
  'craft.pavers': 'Pavers:',
  'craft.fenceName': 'Wooden Fence',
  'craft.fenceDesc': '2 Wood → 1 Placeable Fence',
  'craft.paverName': 'Stone Paver',
  'craft.paverDesc': '2 Stone → 1 Placeable Stone Paver',
  'craft.shedName': 'Animal Breeding Shed',
  'craft.shedDesc': '8 Wood → 1 Shed (lets ♀ + ♂ pairs breed!)',
  'craft.x1': 'Craft ×1',
  'craft.x5': 'Craft ×5',

  // Merchant modal
  'merchant.title': 'Traveling Merchant',
  'merchant.gold': 'Gold:',
  'merchant.farmLv': 'Farm Lv.{lv}',
  'merchant.sellAll': 'Sell All Produce',
  'merchant.sellAllWithTotals': 'Sell All (+{gold}G · +{xp} XP)',
  'merchant.tabSell': 'Sell Produce',
  'merchant.tabSeeds': 'Seeds',
  'merchant.tabAnimals': 'Animals (♀/♂)',
  'merchant.tabFish': 'Pond Fish',
  'merchant.tabTractors': 'Tractors',
  'merchant.requiresLv': 'Requires Lv. {lv}',
  'merchant.sellEmpty': 'No harvested crops or fish to sell yet — harvest crops or catch fish first!',
  'merchant.sellRowMeta': 'In bag: {qty} · {unit}G each → +{gold}G · +{xp} XP',
  'merchant.sellBtn': 'Sell +{gold}G',
  'merchant.fishName': 'Fresh Fish',
  'merchant.tractorEquipped': 'Owned',
  'merchant.tractorEquip': 'Owned',
  'merchant.tractorOwned': 'Parked on Farm',
  'merchant.attachmentsHeader': 'Tractor Rear Attachments (Cycle with [T] while driving)',
  'merchant.attachOwned': 'Owned',
  'merchant.attachDesc.plow': 'Default · Tills 2–5 rows behind tractor',
  'merchant.attachDesc.seeder': 'Auto-plants selected seed across tilled rows',
  'merchant.attachDesc.harvester': 'Auto-harvests mature crops across 2–5 rows',
  'merchant.attachDesc.backhoe': 'Digs custom fishing ponds on open ground',
  'toast.harvesterCollected': 'Harvester collected {count} crops (sell to Merchant for Gold & XP)!',
  'touch.attach': 'Attach: {name}',
  'touch.digPond': 'Dig Pond',
  'hud.drillSeeds': 'Drill Seed:',
  'hud.drillNoSeeds': 'No seeds — buy from Merchant',
  'toast.drillSeedSelected': 'Seed Drill: {veg} Seeds',
  'hud.autoFenceOff': 'Auto-Fence [C]: OFF',
  'hud.autoFenceOn': 'Auto-Fence [C]: ON',
  'toast.autoFenceOn': 'Continuous Fence Mode: ON — walk to lay connected fences!',
  'toast.autoFenceOff': 'Continuous Fence Mode: OFF',
  'toast.autoFenceOutOfFences': 'Out of fences — Continuous Fence Mode turned OFF',
  'animal.followingBadge': 'Following',
  'animal.btnPickup': 'Pick Up [G]',
  'animal.btnDrop': 'Drop [G]',
  'animal.btnFollow': 'Follow [V]',
  'animal.btnStay': 'Stay [V]',
  'prompt.pickupFence': '[E] Pick Up Fence (+1)',
  'prompt.driveTractorF': '[E / F] Drive {name}',
  'prompt.tractorBarAttach': '[E] Exit · [Q] Bucket: {bucket} · [T] {attach} · [Space/F] {action}',
  'toast.fenceRecovered': 'Picked up Fence (+1 Fence)',
  'toast.tractorParkedNew': 'Purchased {name}! Parked in your farm yard ({rows}-Row Plow)',
  'toast.attachBought': 'Unlocked {name}! Press [T] while driving any tractor to equip.',
  'toast.attachSwitched': 'Rear Attachment: {name}',
  'toast.pondDug': 'Dug a custom Pond! You can fish and refill water here.',
  'toast.pondBlocked': 'Cannot dig a pond here (keep clear of buildings, fences, pavers & water).',
  'toast.pickedUpAnimal': 'Picked up {name}! Press [G] to set down.',
  'toast.droppedAnimal': 'Set {name} down — new home set here!',
  'toast.followOn': '{name} is now following you! Press [V] to stay.',
  'toast.followOff': '{name} will stay here.',
  'toast.need60Carry': '{name} needs 60+ Friendliness to pick up (currently {val}/100 ♥)',
  'toast.need100Follow': '{name} needs 100 Friendliness to follow you (currently {val}/100 ♥)',
  'merchant.tractorMeta': 'Tier {tier} · Speed {speed} · {rows}-Row Plow · {power}',
  'merchant.tractorPower1': 'Snow & Bushes',
  'merchant.tractorPower2': '+ Crush Rocks',
  'merchant.tractorPower3': '+ Fell Trees & Stumps',
  'toast.tractorBought': 'Upgraded to {name}! ({rows}-Row Plow)',
  'toast.tractorEquipped': 'Switched to {name}!',
  'toast.tractorNeedRock': 'Upgrade to Field Utility Tractor (Tier 2) at Merchant to crush rocks!',
  'toast.tractorNeedTree': 'Upgrade to Heavy Timber Tractor (Tier 3) at Merchant to clear trees!',
  'merchant.seedsRowTitle': '{veg} Seeds (×{qty})',
  'merchant.seedsRowMeta': 'Owned: {owned} · Sells for {price}G/crop',
  'merchant.animalRowMeta': '+{gold}G/day · {female} ♀ / {male} ♂',
  'merchant.fishRowMeta': 'Pond income +{gold}G/day',
  'merchant.buy': 'Buy {price}G',
  'merchant.buyFemale': '♀ {price}G',
  'merchant.buyMale': '♂ {price}G',
  'merchant.stock': 'Stock {price}G',

  // Auth overlay
  'auth.title': 'Meadowvale HD-2D',
  'auth.subtitle': 'Sign in to load your farm or create a new homestead',
  'auth.tabLogin': 'Log In',
  'auth.tabRegister': 'Create Account',
  'auth.username': 'Username',
  'auth.usernamePh': 'e.g. farmer_alex',
  'auth.password': 'Password',
  'auth.passwordPh': 'At least 4 characters',
  'auth.farmName': 'Farm Name',
  'auth.farmNamePh': 'Name your farm',
  'auth.chooseFarmer': 'Choose Your Farmer',
  'auth.male': 'Male',
  'auth.maleDesc': 'Blue Overalls',
  'auth.female': 'Female',
  'auth.femaleDesc': 'Berry Pinafore',
  'auth.submitLogin': 'Enter Farm',
  'auth.submitRegister': 'Create Account & Start Farming',
  'auth.errUsername': 'Username must be at least 2 characters.',
  'auth.errPassword': 'Password must be at least 4 characters.',
  'auth.errSignIn': 'Unable to sign in.',

  // Animal info popup
  'animal.stageAdult': 'Adult',
  'animal.stageBaby': 'Baby',
  'animal.stageWild': 'Wild',
  'animal.wildName': 'Wild {species}',
  'animal.babyPrefix': 'Baby {role}',
  'animal.friendliness': '♥ Friendliness',
  'animal.taming': 'Taming',
  'animal.hintDefault': 'Pet [E] (+15 ♥) · Feed Seeds [4] (+25 ♥)',
  'animal.hintRiding': 'Riding! Press [F] to Dismount',
  'animal.hintWild': 'Calm [E] with Hand [1] · Feed Seeds [4]',
  'animal.hintRideReady': 'Ready to Ride! Press [F]',
  'animal.hintRideBaby': 'Rideable when grown (100 ♥) · Pet [E] / Feed [4]',
  'animal.hintRideNeed100': 'Rideable at 100 Friendliness · Pet [E] / Feed [4]',

  // Minimap & Expanded World Map
  'map.title': 'World Map',
  'map.baseFarm': 'Base Farm',
  'map.homeDist': 'Home {dist}m {dir}',
  'map.centerPlayer': 'Player',
  'map.centerHome': 'Home',
  'map.labelHome': 'Home',
  'map.labelTractor': 'Tractor',
  'map.labelYou': 'You',
  'map.statusHomeAt': 'Home: At Base Farm',
  'map.statusHomeDist': 'Home: {dist}m {dir}',
  'map.statusTractorNone': 'Tractor: None owned',
  'map.statusTractorDriving': 'Tractor: Driving',
  'map.statusTractorNear': 'Tractor: Nearby',
  'map.statusTractorDist': 'Tractor: {dist}m {dir}',
  'map.statusLine': '{home} · {tractor} · View ±{radius}m',
  'map.legendPlayer': 'Player',
  'map.legendHome': 'Home Base',
  'map.legendTractor': 'Tractor',
  'map.legendLake': 'Lake / Fish',
  'map.legendTree': 'Trees (Wood)',
  'map.legendRock': 'Rocks (Stone)',
  'map.legendFlora': 'Bushes / Seeds',
  'map.legendWild': 'Wild Animals',
  'map.legendFarmAnimal': 'Farm Animals',
  'map.legendShed': 'Animal Sheds',
  'map.legendFarmland': 'Farmland',
  'map.legendSnow': 'Snow Biome',

  // Common prompts
  'prompt.enterHouse': '[E] Enter Farmhouse',
  'prompt.driveTractor': '[E] Drive Tractor (2-Row Plow)',
  'prompt.tradeMerchant': '[E] Trade with Traveling Merchant',
  'prompt.shippingBin': '[E] Shipping Bin — Sell Harvested Crops & Fish',
  'prompt.workbench': '[E] Open Crafting Workbench (Fences, Pavers & Sheds)',
  'prompt.bed': '[E] Sleep Until Morning (Next Day & Daily Production)',
  'prompt.exitHouse': '[E] Exit to Farm',
  'prompt.tractorBar': '[E] Exit · [Q] Front Bucket: {bucket} · [F / Space] 2-Row Plow: {plow}',
  'prompt.ridingAnimal': 'Riding {name} ({role}) · [F] / [E] Dismount',
  'prompt.petAnimal': '[E] Pet {name} (♥ {val}/100){ride}',
  'prompt.feedAnimal': '[E] Feed {name} (+25 ♥ · {val}/100){ride}',
  'prompt.rideTag': ' · [F] Ride!',
  'prompt.tameWild': '[E] Tame Wild {species} ({role}) — {cur}/{req}',
  'prompt.feedWild': '[E] Feed {veg} Seed to Wild {species} ({cur}/{req})',
  'prompt.calmWild': '[E] Calm Wild {species} ({cur}/{req})',

  // Common toasts
  'toast.saved': 'Saved {farm}!',
  'toast.saveError': 'Save error: {msg}',
  'toast.welcomeBack': 'Welcome back to {farm} (Day {day})!',
  'toast.welcomeNew': 'Welcome to {farm}, {user}!',
  'toast.levelUp': 'Farm Level Up! Reached Lv.{lv} — new seeds, animals & fish unlocked!',
  'toast.harvested': 'Harvested {veg} (+1 — sell to Merchant for Gold & XP)',
  'toast.planted': 'Planted {veg} — water with slot 5 to grow!',
  'toast.watered': 'Watered soil!',
  'toast.tilled': 'Cultivated fresh farmland!',
  'toast.petGain': 'Petted {name}! Friendliness {val}/100 (+{gain} ♥)',
  'toast.petMax': 'Petted {name}! (Max Friendliness 100/100 ♥{ride})',
  'toast.feedGain': 'Fed {item} to {name}! Friendliness {val}/100 (+{gain} ♥)',
  'toast.feedMax': '{name} loved the {item}! (Max Friendliness 100/100 ♥)',
  'toast.reached100Ride': '{name} reached 100 Friendliness! Press [F] to ride!',
  'toast.need100Ride': '{name} needs 100 Friendliness to ride (currently {val}/100 ♥)',
  'toast.riding': 'Riding {name} ({role})! [F] or [E] to Dismount',
  'toast.dismounted': 'Dismounted {name}',
  'toast.tamed': '{name} ({role}) was sent to your farm pasture! (+15 XP)',
  'toast.soldAll': 'Sold {count} items for +{gold}G & +{xp} Farm XP!',
  'toast.soldItem': 'Sold {count} {name} for +{gold}G & +{xp} Farm XP!',
  'toast.nothingToSell': 'No harvested crops or fish to sell yet!',
  'toast.daySummary': 'Day {day} ({weather}){rested}.{rain}{merchant}',
  'toast.dayRested': ' — rested',
  'toast.dayRain': ' Rain watered all crops!',
  'toast.cropsWithered': ' {count} unwatered crop(s) withered overnight!',
  'toast.dayMerchant': ' Traveling Merchant has arrived!',

  // Guide modal
  'guide.title': 'Meadowvale Farm Guide',
  'guide.h1': '1. Controls',
  'guide.b1': `<ul>
    <li><strong>Desktop:</strong> <code>WASD</code> / Arrow keys to move &amp; drive, <code>1&ndash;8</code> or mouse wheel to switch tools, <code>E</code> / Click to interact, <code>F</code> to hop in/out of any tractor or ride/dismount bonded large animals, <code>T</code> to cycle tractor attachments (Plow / Seed Drill / Harvester / Backhoe), <code>G</code> to pick up/drop 60+ Friendliness animals, <code>V</code> to toggle Follow Me on 100 Friendliness companions, <code>M</code> (or click minimap) for World Map, <code>B</code> for Bag, <code>H</code> for Guide, <code>Esc</code> to close modals.</li>
    <li><strong>Mobile / Touch:</strong> Use the bottom-left <strong>joystick</strong> to walk, ride, or drive, tap <strong>ACT</strong> to interact, tap <strong>RIDE</strong> near tractors or 100-Friendliness large animals, tap <strong>Pick Up / Follow</strong> directly on the animal card, tap <strong>Attach / Bucket / Plow</strong> while driving, and tap the <strong>Minimap</strong> for the World Map.</li>
  </ul>`,
  'guide.h2': '2. Tools, Hotbar & Action Animations',
  'guide.b2': `<ul>
    <li>Your currently equipped item renders visibly in your farmer&rsquo;s hand with a snappy switch pop &amp; sparkle whenever you change slots (<code>1&ndash;8</code>, mouse wheel, click, or mobile tap).</li>
    <li><strong>[1] Hand:</strong> Pet or tame animals, harvest ripe crops, cast your <strong>Fishing Rod</strong> with line &amp; bobber at ponds/lakes, trade with the Merchant, sell at the Shipping Bin, enter the Farmhouse, or assign Animal Shed species.</li>
    <li><strong>[2] Axe:</strong> Overhead chop swing to fell Oak, Pine &amp; Snow-Pine trees for Wood.</li>
    <li><strong>[3] Shovel:</strong> Thrust &amp; scoop to till raw grass, moss, snow, or dirt into farmland plots.</li>
    <li><strong>[4] Seeds:</strong> Scatter-sow seeds on tilled soil (or feed farm &amp; wild animals!). Press <code>4</code> again (or pick in Bag) to cycle all 12 vegetables.</li>
    <li><strong>[5] Watering Can:</strong> Tilt-and-pour watering (10/10 capacity). Refill at the Well, any Backhoe-dug Pond, or any wild Lake/Pond.</li>
    <li><strong>[6] Fence, [7] Animal Shed &amp; [8] Stone Paver:</strong> Hammer-tap to place crafted fences, breeding sheds, and <strong>Stone Pavers</strong> onto open ground anywhere on the map.</li>
  </ul>`,
  'guide.h3': '3. Farming & Dynamic Weather',
  'guide.b3': `<ul>
    <li>Till soil, plant any of the <strong>12 vegetables</strong> (Turnip, Carrot, Potato, Tomato, Pumpkin, Corn, Cabbage, Radish, Eggplant, Bell Pepper, Onion, Lettuce), and water them through 3 growth stages until harvest.</li>
    <li><strong>Strict Watering:</strong> Planted crops only grow while watered (with the <strong>Watering Can [5]</strong> or <strong>Rainy</strong> weather). Growing crops left unwatered for a day <strong>wither overnight</strong>, while empty tilled soil reverts to grass after sitting unplanted for 1 full day.</li>
    <li>Weather shifts each day between <strong>Sunny</strong>, <strong>Breezy</strong>, <strong>Rainy</strong>, <strong>Misty</strong>, and <strong>Snowy</strong>. On <strong>Rainy</strong> days, rain automatically waters all tilled farmland!</li>
  </ul>`,
  'guide.h4': '4. Animals, Friendliness, Riding, Carry & Follow Me',
  'guide.b4': `<ul>
    <li>Raise up to <strong>10 animal species</strong>, each with a name, Female (&#9792;) / Male (&#9794;) role, and <strong>Friendliness (0&ndash;100)</strong>. Pet with <strong>Hand [1]</strong> (<code>+15</code>) or feed with <strong>Seeds [4]</strong> (<code>+25</code>).</li>
    <li><strong>Pick Up &amp; Relocate (60+ Friendliness):</strong> Press <code>G</code> (or tap <strong>Pick Up</strong> on the animal card) to carry a friendly animal and drop it into a fenced pen or near a breeding shed — its home updates to the new spot!</li>
    <li><strong>Riding Large Animals (100 Friendliness):</strong> Adult <strong>Horses</strong>, <strong>Donkeys</strong>, and <strong>Cattle</strong> at 100 Friendliness can be ridden with <code>F</code> (or mobile <strong>RIDE</strong>).</li>
    <li><strong>Follow Me Companion (100 Friendliness):</strong> Press <code>V</code> (or tap <strong>Follow</strong> on the animal card) to have a max-friendliness animal trot along behind you across hills &amp; biomes!</li>
    <li><strong>Wild Taming &amp; Fences:</strong> Wild animals tamed to <code>3/3</code> are sent directly to your base farm pasture! Placed <strong>Fences</strong> auto-connect in all 4 directions (N/S/E/W), support <strong>Continuous Fence Mode</strong> (press <code>C</code> or tap the HUD button with Fence <code>[6]</code> equipped to lay fences as you walk), and can be picked back up anytime with Hand/Axe/Fence (<code>E</code>) or a lowered Tractor Bucket (<code>+1 Fence</code>).</li>
  </ul>`,
  'guide.h5': '5. Tractor Fleet, Tiers & Rear Attachments',
  'guide.b5': `<ul>
    <li><strong>Physical Tractor Fleet:</strong> Start on foot and buy your first Tractor from the Merchant! Every Tractor Tier you buy spawns physically in your farm yard — walk up to any owned tractor and press <code>F</code> / <code>E</code> (or mobile <strong>RIDE</strong>) to drive it, park it anywhere, and view all tractors on the Minimap &amp; World Map.</li>
    <li><strong>4 Tractor Tiers:</strong> <strong>Tier 1 Compact</strong> (Lv.1, 120G, 2-row, snow/turf/bushes), <strong>Tier 2 Field Utility</strong> (Lv.2, 3-row, <strong>crushes Rocks</strong>), <strong>Tier 3 Heavy Timber</strong> (Lv.4, 4-row, <strong>crushes Rocks &amp; fells Trees</strong>), <strong>Tier 4 Titan Mega Harvester</strong> (Lv.6, <strong>5-row</strong> &amp; widest bucket).</li>
    <li><strong>Rear Attachments (<code>T</code> to cycle while driving):</strong> <strong>Rear Plow</strong> (tills 2&ndash;5 rows), <strong>Seed Drill</strong> (buy from Merchant — auto-plants your selected seed across empty tilled rows with an on-screen seed picker!), <strong>Crop Harvester</strong> (buy from Merchant — spinning combine reel auto-harvests mature crops across 2&ndash;5 rows while leaving tilled soil ready to replant!), and <strong>Backhoe Digger</strong> (buy from Merchant — press <code>Space</code> / <code>F</code> to dig custom shimmering fishing ponds anywhere on open ground!).</li>
  </ul>`,
  'guide.h6': '6. Fishing, Snow Biome, Minimap & World Map',
  'guide.b6': `<ul>
    <li>Explore endlessly in any direction &mdash; new 16&times;16 chunks stream smoothly with hills, valleys, meadows, forests, sandy coves, rocky highlands, <strong>Snow / Tundra</strong> regions, and procedural <strong>Lakes &amp; Ponds</strong> full of swimming fish.</li>
    <li>Walk to the shore of any wild Lake/Pond or Backhoe-dug Pond and press <code>E</code> with Hand to cast your fishing rod and reel in fish (sell to Merchant for Gold &amp; XP!), or refill your Watering Can (you can also refill at the Stone Well beside the farmhouse).</li>
    <li><strong>HUD Minimap &amp; Expanded World Map (<code>M</code>):</strong> Click or tap the top-right minimap (or press <code>M</code>) to open the <strong>Expanded World Map</strong> with zoom, Center on Player / Home toggles, color-coded Legend, and markers for <strong>Rocks (Stone)</strong>, <strong>Trees (Wood)</strong>, <strong>Bushes/Wildflowers (Seeds)</strong>, <strong>Lakes/Fish</strong>, <strong>Animal Sheds</strong>, <strong>Tractor</strong>, and <strong>Home Base</strong>.</li>
  </ul>`,
  'guide.h7': '7. House, Crafting, Merchant & Leveling',
  'guide.b7': `<ul>
    <li>Enter the <strong>Farmhouse</strong> door (<code>E</code>) to use the <strong>Crafting Workbench</strong> (Fences: 2 Wood, <strong>Stone Pavers: 2 Stone</strong>, Animal Sheds: 8 Wood) or sleep in the <strong>Bed</strong> to advance to the next morning whenever you wish.</li>
    <li><strong>Merchant-Only Economy:</strong> Selling harvested crops &amp; fish to the <strong>Merchant</strong> (or via the <strong>Shipping Bin</strong>) is the <strong>only</strong> way to earn <strong>Gold</strong> and <strong>Farm XP</strong>!</li>
    <li><strong>Level-Gated Unlocks (Lv. 1&ndash;6):</strong> Raising your Farm Level unlocks higher-tier seeds, animals, pond fish, tractors (Utility Lv.2, Heavy Timber Lv.4, Titan Lv.6), and tractor attachments (Seed Drill Lv.2, Crop Harvester &amp; Backhoe Lv.3).</li>
  </ul>`,
};

const ZH: Record<string, string> = {
  // Language button
  'lang.toggle': 'EN / 中文',
  'lang.switchTo': 'EN',

  // Top HUD
  'hud.day': '第 {day} 天',
  'hud.merchantHere': '商人在访！',
  'hud.controlsHint': 'WASD 移动 · 1-8 工具 · E 互动 · F 骑乘/拖拉机 · G 抱起 · V 跟随 · M 地图',
  'hud.gold': '金币',
  'hud.wood': '木材',
  'hud.stone': '石材',
  'hud.crops': '作物',
  'hud.fish': '鱼',
  'hud.bagBtn': '背包 [B]',
  'hud.saveBtn': '保存',
  'hud.guideBtn': '? 指南',
  'hud.logoutBtn': '退出',
  'hud.houseSuffix': '{farm} — 农舍',

  // Hotbar tools
  'tool.hand': '空手',
  'tool.axe': '斧头',
  'tool.shovel': '铁铲',
  'tool.seeds': '种子',
  'tool.water': '水壶',
  'tool.fence': '围栏',
  'tool.shed': '畜棚',
  'tool.paver': '石砖',

  // Touch buttons
  'touch.act': '互动',
  'touch.exit': '下车',
  'touch.ride': '骑乘',
  'touch.dismount': '下坐骑',
  'touch.bucketOn': '铲斗 开',
  'touch.bucketOff': '铲斗 关',
  'touch.plowOn': '双犁 开',
  'touch.plowOff': '双犁 关',

  // Bag modal
  'bag.title': '农场背包',
  'bag.materialsTitle': '物资与建筑',
  'bag.goldCoins': '金币',
  'bag.goldShort': '金币',
  'bag.woodDesc': '木材（砍树 / 拖拉机铲斗）',
  'bag.woodShort': '木材',
  'bag.stoneDesc': '石材（拖拉机前铲斗采集岩石）',
  'bag.stoneShort': '石材',
  'bag.fishDesc': '鱼类（池塘 / 湖泊垂钓）',
  'bag.fishShort': '鱼类',
  'bag.fences': '木围栏',
  'bag.fencesShort': '木围栏',
  'bag.sheds': '动物繁殖棚',
  'bag.shedsShort': '繁殖棚',
  'bag.pavers': '石板路砖',
  'bag.paversShort': '石板砖',
  'bag.buildBtn': '放置',
  'bag.sectionTitle': '种子与作物（绿标: 种子 · 金标: 已收获）',
  'bag.seedPrefix': '种:{count}',
  'bag.vegTooltip': '{name} — 种子: {seeds}，已收获: {crops}（Lv.{lv}）· 点击装备种子',

  // Workbench modal
  'craft.title': '农舍工作台',
  'craft.wood': '木材：',
  'craft.stone': '石材：',
  'craft.fences': '围栏：',
  'craft.sheds': '畜棚：',
  'craft.pavers': '石砖：',
  'craft.fenceName': '木围栏',
  'craft.fenceDesc': '2 木材 → 1 可放置围栏',
  'craft.paverName': '石板路砖',
  'craft.paverDesc': '2 石材 → 1 可放置石砖',
  'craft.shedName': '动物繁殖棚',
  'craft.shedDesc': '8 木材 → 1 畜棚（雌雄配对繁殖幼崽！）',
  'craft.x1': '制作 ×1',
  'craft.x5': '制作 ×5',

  // Merchant modal
  'merchant.title': '旅行商人',
  'merchant.gold': '金币：',
  'merchant.farmLv': '农场 Lv.{lv}',
  'merchant.sellAll': '一键出售全部农产品',
  'merchant.sellAllWithTotals': '一键出售 (+{gold}G · +{xp} XP)',
  'merchant.tabSell': '出售农产品',
  'merchant.tabSeeds': '种子',
  'merchant.tabAnimals': '动物 (♀/♂)',
  'merchant.tabFish': '池塘鱼苗',
  'merchant.tabTractors': '拖拉机',
  'merchant.requiresLv': '需要 {lv} 级',
  'merchant.sellEmpty': '背包中暂无可出售的作物或鱼类 — 先去收获作物或钓鱼吧！',
  'merchant.sellRowMeta': '数量：{qty} · 单价 {unit}G → +{gold}G · +{xp} 经验',
  'merchant.sellBtn': '出售 +{gold}G',
  'merchant.fishName': '新鲜鱼类',
  'merchant.tractorEquipped': '已拥有',
  'merchant.tractorEquip': '已拥有',
  'merchant.tractorOwned': '已停放于农场',
  'merchant.attachmentsHeader': '拖拉机后置农具（驾驶时按 [T] 切换）',
  'merchant.attachOwned': '已拥有',
  'merchant.attachDesc.plow': '默认自带 · 自动开垦 2–5 排农田',
  'merchant.attachDesc.seeder': '行驶过空耕地时自动多排播种当前种子',
  'merchant.attachDesc.harvester': '行驶过成熟农田时自动收割 2–5 排成熟作物',
  'merchant.attachDesc.backhoe': '在空地上挖掘自定义钓鱼池塘（可保存）',
  'toast.harvesterCollected': '收割机收获了 {count} 份作物（出售给商人可获金币与经验）！',
  'touch.attach': '农具：{name}',
  'touch.digPond': '挖池塘',
  'hud.drillSeeds': '播种种子：',
  'hud.drillNoSeeds': '暂无种子 — 请向商人购买',
  'toast.drillSeedSelected': '播种机已选：{veg}种子',
  'hud.autoFenceOff': '连续建栅栏 [C]：关',
  'hud.autoFenceOn': '连续建栅栏 [C]：开',
  'toast.autoFenceOn': '连续建栅栏已开启 — 边走边自动拼接木围栏！',
  'toast.autoFenceOff': '连续建栅栏已关闭',
  'toast.autoFenceOutOfFences': '栅栏已用完 — 已自动关闭连续建栅栏',
  'animal.followingBadge': '跟随中',
  'animal.btnPickup': '抱起 [G]',
  'animal.btnDrop': '放下 [G]',
  'animal.btnFollow': '跟随 [V]',
  'animal.btnStay': '停留 [V]',
  'prompt.pickupFence': '[E] 回收木围栏 (+1)',
  'prompt.driveTractorF': '[E / F] 驾驶 {name}',
  'prompt.tractorBarAttach': '[E] 下车 · [Q] 铲斗：{bucket} · [T] {attach} · [空格/F] {action}',
  'toast.fenceRecovered': '已回收木围栏（+1 围栏）',
  'toast.tractorParkedNew': '已购买 {name}！已停放在你的农场院子里（{rows} 行犁）',
  'toast.attachBought': '已解锁 {name}！驾驶任意拖拉机时按 [T] 即可切换装备。',
  'toast.attachSwitched': '后置农具：{name}',
  'toast.pondDug': '挖好了自定义池塘！可以在此钓鱼与加水。',
  'toast.pondBlocked': '此处无法挖池塘（请避开建筑、围栏、石砖与水域）。',
  'toast.pickedUpAnimal': '已抱起 {name}！按 [G] 可放下并设置新家。',
  'toast.droppedAnimal': '已放下 {name} — 已设为它的新牧场家园！',
  'toast.followOn': '{name} 正在跟随你！按 [V] 可让它原地停留。',
  'toast.followOff': '{name} 已停留在当前位置。',
  'toast.need60Carry': '{name} 需要好感度达到 60 才可抱起（当前 {val}/100 ♥）',
  'toast.need100Follow': '{name} 需要好感度达到 100 才可跟随（当前 {val}/100 ♥）',
  'merchant.tractorMeta': '{tier} 级 · 速度 {speed} · {rows} 行犁 · {power}',
  'merchant.tractorPower1': '铲雪与灌木',
  'merchant.tractorPower2': '+ 粉碎岩石',
  'merchant.tractorPower3': '+ 砍伐树木与树桩',
  'toast.tractorBought': '已升级为 {name}！（{rows} 行犁）',
  'toast.tractorEquipped': '已切换至 {name}！',
  'toast.tractorNeedRock': '请在商人处升级至「田间多用拖拉机（2 级）」以粉碎岩石！',
  'toast.tractorNeedTree': '请在商人处升级至「重型伐木拖拉机（3 级）」以清除树木！',
  'merchant.seedsRowTitle': '{veg}种子 (×{qty})',
  'merchant.seedsRowMeta': '拥有：{owned} · 售价 {price}G/个',
  'merchant.animalRowMeta': '+{gold}G/天 · {female} ♀ / {male} ♂',
  'merchant.fishRowMeta': '池塘收益 +{gold}G/天',
  'merchant.buy': '购买 {price}G',
  'merchant.buyFemale': '♀ {price}G',
  'merchant.buyMale': '♂ {price}G',
  'merchant.stock': '放养 {price}G',

  // Auth overlay
  'auth.title': '绿谷 HD-2D 农场',
  'auth.subtitle': '登录读取你的农场存档，或创建新的家园',
  'auth.tabLogin': '登录',
  'auth.tabRegister': '注册账号',
  'auth.username': '用户名',
  'auth.usernamePh': '例如：farmer_alex',
  'auth.password': '密码',
  'auth.passwordPh': '至少 4 位字符',
  'auth.farmName': '农场名称',
  'auth.farmNamePh': '给你的农场起个名字',
  'auth.chooseFarmer': '选择农夫角色',
  'auth.male': '男性',
  'auth.maleDesc': '蓝色背带裤',
  'auth.female': '女性',
  'auth.femaleDesc': '莓果围裙装',
  'auth.submitLogin': '进入农场',
  'auth.submitRegister': '创建账号并开始种田',
  'auth.errUsername': '用户名至少需要 2 个字符。',
  'auth.errPassword': '密码至少需要 4 个字符。',
  'auth.errSignIn': '登录失败，请重试。',

  // Animal info popup
  'animal.stageAdult': '成年',
  'animal.stageBaby': '幼崽',
  'animal.stageWild': '野生',
  'animal.wildName': '野生{species}',
  'animal.babyPrefix': '幼年{role}',
  'animal.friendliness': '♥ 好感度',
  'animal.taming': '驯服进度',
  'animal.hintDefault': '抚摸 [E] (+15 ♥) · 喂种子 [4] (+25 ♥)',
  'animal.hintRiding': '骑乘中！按 [F] 下坐骑',
  'animal.hintWild': '空手 [1] 按 [E] 安抚 · 种子 [4] 喂食',
  'animal.hintRideReady': '可骑乘！按 [F] 上马/坐骑',
  'animal.hintRideBaby': '成年且好感 100 可骑乘 · 抚摸 [E] / 喂食 [4]',
  'animal.hintRideNeed100': '好感度达 100 可骑乘 · 抚摸 [E] / 喂食 [4]',

  // Minimap & Expanded World Map
  'map.title': '世界地图',
  'map.baseFarm': '农场基地',
  'map.homeDist': '家园 {dist}m {dir}',
  'map.centerPlayer': '跟随玩家',
  'map.centerHome': '回到基地',
  'map.labelHome': '基地',
  'map.labelTractor': '拖拉机',
  'map.labelYou': '你',
  'map.statusHomeAt': '基地：就在农场',
  'map.statusHomeDist': '基地：{dist}m {dir}',
  'map.statusTractorNone': '拖拉机：暂未购买',
  'map.statusTractorDriving': '拖拉机：驾驶中',
  'map.statusTractorNear': '拖拉机：在附近',
  'map.statusTractorDist': '拖拉机：{dist}m {dir}',
  'map.statusLine': '{home} · {tractor} · 视野 ±{radius}m',
  'map.legendPlayer': '玩家位置',
  'map.legendHome': '农场基地',
  'map.legendTractor': '拖拉机',
  'map.legendLake': '湖泊 / 钓鱼点',
  'map.legendTree': '树木（木材）',
  'map.legendRock': '岩石（石材）',
  'map.legendFlora': '灌木 / 野花',
  'map.legendWild': '野生动物',
  'map.legendFarmAnimal': '农场动物',
  'map.legendShed': '动物畜棚',
  'map.legendFarmland': '耕地 / 农田',
  'map.legendSnow': '雪地 / 苔原',

  // Common prompts
  'prompt.enterHouse': '[E] 进入农舍',
  'prompt.driveTractor': '[E] 驾驶拖拉机（双行犁 / 铲斗）',
  'prompt.tradeMerchant': '[E] 与旅行商人交易',
  'prompt.shippingBin': '[E] 出货箱 — 出售收获的作物与鱼',
  'prompt.workbench': '[E] 打开工作台（制作围栏 / 石砖 / 畜棚）',
  'prompt.bed': '[E] 睡觉至次日清晨（结算每日收益）',
  'prompt.exitHouse': '[E] 离开农舍返回农场',
  'prompt.tractorBar': '[E] 下车 · [Q] 前铲斗：{bucket} · [F/空格] 双行犁：{plow}',
  'prompt.ridingAnimal': '正在骑乘 {name}（{role}） · [F] / [E] 下坐骑',
  'prompt.petAnimal': '[E] 抚摸 {name}（♥ {val}/100）{ride}',
  'prompt.feedAnimal': '[E] 喂食 {name}（+25 ♥ · {val}/100）{ride}',
  'prompt.rideTag': ' · [F] 骑乘！',
  'prompt.tameWild': '[E] 驯服野生{species}（{role}）— {cur}/{req}',
  'prompt.feedWild': '[E] 用{veg}种子喂食野生{species}（{cur}/{req}）',
  'prompt.calmWild': '[E] 安抚野生{species}（{cur}/{req}）',

  // Common toasts
  'toast.saved': '已保存 {farm}！',
  'toast.saveError': '保存失败：{msg}',
  'toast.welcomeBack': '欢迎回到 {farm}（第 {day} 天）！',
  'toast.welcomeNew': '欢迎来到 {farm}，{user}！',
  'toast.levelUp': '农场升级！达到 Lv.{lv} — 解锁新种子、动物与鱼苗！',
  'toast.harvested': '收获了 {veg}（+1 — 出售给商人可获金币与经验）',
  'toast.planted': '种下了 {veg} — 用 5 号水壶浇水即可生长！',
  'toast.watered': '已浇水！',
  'toast.tilled': '开垦了新的农田！',
  'toast.petGain': '抚摸了 {name}！好感度 {val}/100（+{gain} ♥）',
  'toast.petMax': '抚摸了 {name}！（好感度已满 100/100 ♥{ride}）',
  'toast.feedGain': '给 {name} 喂了{item}！好感度 {val}/100（+{gain} ♥）',
  'toast.feedMax': '{name} 很喜欢{item}！（好感度已满 100/100 ♥）',
  'toast.reached100Ride': '{name} 好感度达到 100！按 [F] 即可骑乘！',
  'toast.need100Ride': '{name} 需要好感度达到 100 才可骑乘（当前 {val}/100 ♥）',
  'toast.riding': '正在骑乘 {name}（{role}）！按 [F] 或 [E] 下坐骑',
  'toast.dismounted': '已从 {name} 下来',
  'toast.tamed': '{name}（{role}）已送回你的农场牧场！（+15 经验）',
  'toast.soldAll': '出售了 {count} 件农产品，获得 +{gold}G 与 +{xp} 农场经验！',
  'toast.soldItem': '出售了 {count} 份{name}，获得 +{gold}G 与 +{xp} 农场经验！',
  'toast.nothingToSell': '目前没有可出售的作物或鱼！',
  'toast.daySummary': '第 {day} 天（{weather}）{rested}。{rain}{merchant}',
  'toast.dayRested': ' — 精神饱满',
  'toast.dayRain': ' 雨水自动浇灌了所有农田！',
  'toast.cropsWithered': ' 夜间有 {count} 株未浇水的作物枯死了！',
  'toast.dayMerchant': ' 旅行商人已抵达路口！',

  // Guide modal
  'guide.title': '绿谷农场游玩指南',
  'guide.h1': '1. 操作说明',
  'guide.b1': `<ul>
    <li><strong>电脑端：</strong><code>WASD</code> / 方向键移动与驾驶，<code>1&ndash;8</code> 或滚轮切换工具，<code>E</code> / 左键互动，<code>F</code> 上下任意拖拉机或骑乘好感 100 的大型动物，<code>T</code> 切换拖拉机后置农具（耕犁 / 播种机 / 收割机 / 挖掘臂），<code>G</code> 抱起/放下好感 60+ 的动物，<code>V</code> 切换好感 100 动物跟随，<code>M</code>（或点击小地图）打开世界地图，<code>B</code> 背包，<code>H</code> 指南，<code>Esc</code> 关闭弹窗。</li>
    <li><strong>手机 / 触屏：</strong>左下角<strong>虚拟摇杆</strong>移动，右下角<strong>互动</strong>执行操作，靠近拖拉机或可骑动物点击<strong>骑乘</strong>，动物信息卡可直接点击<strong>抱起 / 跟随</strong>，驾驶时可点击<strong>农具 / 铲斗 / 作业</strong>按钮，点击<strong>小地图</strong>展开世界地图。</li>
  </ul>`,
  'guide.h2': '2. 工具栏与动作动画',
  'guide.b2': `<ul>
    <li>当前装备的工具会实时显示在农夫手中，切换槽位（<code>1&ndash;8</code>、滚轮或点击）时会有清脆的弹出与闪光动画。</li>
    <li><strong>[1] 空手：</strong>抚摸或驯服动物、收获成熟作物、在池塘/湖泊抛竿<strong>钓鱼</strong>、与商人交易、出货箱售卖、进入农舍或为畜棚分配物种。</li>
    <li><strong>[2] 斧头：</strong>砍伐橡树、松树与雪松获取木材。</li>
    <li><strong>[3] 铁铲：</strong>开垦草地、雪地或泥土成为可种植农田。</li>
    <li><strong>[4] 种子：</strong>在耕地上播种（也可喂食农场与野生动物！）。再按一次 <code>4</code>（或在背包中点击）可切换全部 12 种蔬菜种子。</li>
    <li><strong>[5] 水壶：</strong>给农田浇水（10/10 容量），可在水井、池塘或任意湖泊补充水量。</li>
    <li><strong>[6] 围栏、[7] 畜棚与 [8] 石砖：</strong>在空地上放置制作好的木围栏、繁殖畜棚与<strong>石板路砖</strong>。</li>
  </ul>`,
  'guide.h3': '3. 种植与动态天气',
  'guide.b3': `<ul>
    <li>开垦土地并种植 <strong>12 种蔬菜</strong>（芜菁、胡萝卜、土豆、番茄、南瓜、玉米、卷心菜、萝卜、茄子、甜椒、洋葱、生菜），浇水经历 3 个阶段成熟后收获。</li>
    <li><strong>严格浇水机制：</strong>已播种的作物<strong>只有浇水后才会生长</strong>（使用<strong>水壶 [5]</strong> 或等待<strong>雨天</strong>）。生长中的作物若一整天未浇水会在<strong>夜间枯死</strong>；空耕地若连续闲置 1 天未播种则会自动恢复草地。</li>
    <li>每日天气会在<strong>晴天</strong>、<strong>微风</strong>、<strong>雨天</strong>、<strong>薄雾</strong>与<strong>下雪</strong>之间轮换。<strong>雨天</strong>会自动浇灌所有农田！</li>
  </ul>`,
  'guide.h4': '4. 动物、好感度、骑乘、抱起与跟随',
  'guide.b4': `<ul>
    <li>可饲养 <strong>10 种动物</strong>，每只拥有独立名字、雌（&#9792;）/雄（&#9794;）性别与<strong>好感度（0&ndash;100）</strong>。用<strong>空手 [1]</strong> 抚摸（<code>+15</code>）或<strong>种子 [4]</strong> 喂食（<code>+25</code>）提升好感。</li>
    <li><strong>抱起与搬运（好感 60+）：</strong>按 <code>G</code>（或点击动物卡片上的<strong>抱起</strong>）可将动物抱起并放到围栏牧场或繁殖棚旁，同时更新它的新家园！</li>
    <li><strong>骑乘大型动物（好感 100）：</strong>成年<strong>马</strong>、<strong>驴</strong>、<strong>牛</strong>好感达 100 后可按 <code>F</code>（或手机<strong>骑乘</strong>）骑行！</li>
    <li><strong>伙伴跟随（好感 100）：</strong>按 <code>V</code>（或点击动物卡片上的<strong>跟随</strong>）可让满好感动物一路小跑跟随你探索世界！</li>
    <li><strong>野生驯服与自动连接围栏：</strong>野生动物驯服至 <code>3/3</code> 会直接送回农场牧场！放置的<strong>木围栏</strong>会自动四向（东西南北）连接成转角与十字围栏，手持围栏 <code>[6]</code> 时可按 <code>C</code> 或点击屏幕按钮开启<strong>连续建栅栏</strong>（边走边自动铺设），并可用空手/斧头/围栏（<code>E</code>）或拖拉机铲斗随时无损回收（<code>+1 围栏</code>）。</li>
  </ul>`,
  'guide.h5': '5. 拖拉机车队、等级与后置农具',
  'guide.b5': `<ul>
    <li><strong>实体拖拉机车队：</strong>开局徒步起步，攒够金币后即可在商人处购买你的第一辆拖拉机！购买的每一辆拖拉机都会真实停放在农场院子里，靠近任意一辆按 <code>F</code> / <code>E</code>（或手机<strong>骑乘</strong>）即可驾驶并随意停放，所有车辆都会显示在小地图与世界地图上。</li>
    <li><strong>4 个拖拉机等级：</strong><strong>1 级 紧凑型</strong>（Lv.1，120G，2 行犁，铲雪/灌木）、<strong>2 级 多用</strong>（Lv.2，3 行犁，<strong>可粉碎岩石</strong>）、<strong>3 级 重型伐木</strong>（Lv.4，4 行犁，<strong>粉碎岩石并伐木</strong>）、<strong>4 级 泰坦超级</strong>（Lv.6，<strong>5 行犁</strong>与最宽重型铲斗）。</li>
    <li><strong>后置农具（驾驶时按 <code>T</code> 切换）：</strong><strong>后置耕犁</strong>（自动开垦 2&ndash;5 排）、<strong>条播播种机</strong>（商人处购买 — 行驶过空耕地自动多排播种，屏幕下方可直接选种！）、<strong>联合收割机</strong>（商人处购买 — 旋转滚筒自动收割 2&ndash;5 排成熟作物并保留耕地！）、<strong>挖掘臂</strong>（商人处购买 — 按 <code>空格</code> / <code>F</code> 在空地上挖掘自定义波光钓鱼池塘！）。</li>
  </ul>`,
  'guide.h6': '6. 钓鱼、雪地生态、小地图与世界地图',
  'guide.b6': `<ul>
    <li>向任意方向无限探索 —— 16&times;16 区块平滑流式生成，包含丘陵起伏、草甸、森林、沙滩、岩石高地、<strong>雪地 / 苔原</strong>以及栖息游鱼的随机<strong>湖泊与池塘</strong>。</li>
    <li>走到野外湖泊/池塘或挖掘臂挖出的自定义池塘岸边，用空手按 <code>E</code> 即可抛竿钓鱼（出售给商人可获金币与经验），或给水壶加水（也可在农舍旁的水井加水）。</li>
    <li><strong>小地图与展开世界地图（<code>M</code>）：</strong>点击右上角小地图（或按 <code>M</code>）可展开<strong>世界地图</strong>，支持缩放、跟随玩家/回到基地切换、彩色图例以及<strong>岩石（石材）</strong>、<strong>树木（木材）</strong>、<strong>灌木/野花（种子）</strong>、<strong>湖泊/钓鱼点</strong>、<strong>畜棚</strong>、<strong>拖拉机</strong>与<strong>农场基地</strong>标记。</li>
  </ul>`,
  'guide.h7': '7. 农舍、制作、商人及等级',
  'guide.b7': `<ul>
    <li>进入<strong>农舍</strong>门（<code>E</code>）可使用<strong>工作台</strong>（木围栏：2 木材，<strong>石板路砖：2 石材</strong>，动物繁殖棚：8 木材），或随时在<strong>床铺</strong>睡觉进入下一天。</li>
    <li><strong>商人专属经济：</strong>向<strong>商人</strong>（或通过<strong>出货箱</strong>）出售收获的作物与鱼类，是获取<strong>金币</strong>与<strong>农场经验</strong>的<strong>唯一</strong>途径！</li>
    <li><strong>等级解锁（1&ndash;6 级）：</strong>提升农场等级即可逐步解锁高阶种子、动物、鱼苗、拖拉机（农用拖拉机 2 级、伐木重型 4 级、泰坦巨兽 6 级）及后置农具（播种机 2 级、收割机与挖掘臂 3 级）。</li>
  </ul>`,
};

const DICT: Record<Language, Record<string, string>> = { en: EN, zh: ZH };

export function t(key: string, params?: Record<string, string | number>): string {
  const table = DICT[currentLang] ?? EN;
  let text = table[key] ?? EN[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

const VEG_ZH: Record<VegetableId, string> = {
  turnip: '芜菁',
  carrot: '胡萝卜',
  radish: '萝卜',
  lettuce: '生菜',
  potato: '土豆',
  onion: '洋葱',
  cabbage: '卷心菜',
  tomato: '番茄',
  pepper: '甜椒',
  corn: '玉米',
  eggplant: '茄子',
  pumpkin: '南瓜',
};

const VEG_EN: Record<VegetableId, string> = {
  turnip: 'Turnip',
  carrot: 'Carrot',
  radish: 'Radish',
  lettuce: 'Lettuce',
  potato: 'Potato',
  onion: 'Onion',
  cabbage: 'Cabbage',
  tomato: 'Tomato',
  pepper: 'Bell Pepper',
  corn: 'Corn',
  eggplant: 'Eggplant',
  pumpkin: 'Pumpkin',
};

export function tVeg(id: VegetableId): string {
  return currentLang === 'zh' ? VEG_ZH[id] : VEG_EN[id];
}

const ANIMAL_SPECIES_ZH: Record<AnimalSpeciesId, { name: string; female: string; male: string }> = {
  chicken: { name: '鸡', female: '母鸡', male: '公鸡' },
  duck: { name: '鸭', female: '母鸭', male: '公鸭' },
  rabbit: { name: '兔', female: '母兔', male: '公兔' },
  sheep: { name: '绵羊', female: '母羊', male: '公羊' },
  pig: { name: '猪', female: '母猪', male: '公猪' },
  goat: { name: '山羊', female: '母山羊', male: '公山羊' },
  cow: { name: '牛', female: '奶牛', male: '公牛' },
  turkey: { name: '火鸡', female: '母火鸡', male: '公火鸡' },
  donkey: { name: '驴', female: '母驴', male: '公驴' },
  horse: { name: '马', female: '母马', male: '公马' },
};

const ANIMAL_SPECIES_EN: Record<AnimalSpeciesId, { name: string; female: string; male: string }> = {
  chicken: { name: 'Chicken', female: 'Hen', male: 'Rooster' },
  duck: { name: 'Duck', female: 'Duck Hen', male: 'Drake' },
  rabbit: { name: 'Rabbit', female: 'Doe', male: 'Buck' },
  sheep: { name: 'Sheep', female: 'Ewe', male: 'Ram' },
  pig: { name: 'Pig', female: 'Sow', male: 'Boar' },
  goat: { name: 'Goat', female: 'Nanny', male: 'Billy' },
  cow: { name: 'Cattle', female: 'Cow', male: 'Bull' },
  turkey: { name: 'Turkey', female: 'Turkey Hen', male: 'Tom' },
  donkey: { name: 'Donkey', female: 'Jenny', male: 'Jack' },
  horse: { name: 'Horse', female: 'Mare', male: 'Stallion' },
};

export function tAnimalSpecies(id: AnimalSpeciesId): string {
  return (currentLang === 'zh' ? ANIMAL_SPECIES_ZH : ANIMAL_SPECIES_EN)[id].name;
}

export function tAnimalGenderLabel(id: AnimalSpeciesId, gender: Gender): string {
  const entry = (currentLang === 'zh' ? ANIMAL_SPECIES_ZH : ANIMAL_SPECIES_EN)[id];
  return gender === 'female' ? entry.female : entry.male;
}

export function tAnimalRole(id: AnimalSpeciesId, gender: Gender, isBaby: boolean): string {
  const role = tAnimalGenderLabel(id, gender);
  const symbol = gender === 'female' ? '♀' : '♂';
  return isBaby ? `${t('animal.babyPrefix', { role })} ${symbol}` : `${role} ${symbol}`;
}

const WEATHER_ZH: Record<WeatherType, string> = {
  sunny: '晴天',
  breezy: '微风',
  rainy: '雨天',
  misty: '薄雾',
  snowy: '下雪',
};

const WEATHER_EN: Record<WeatherType, string> = {
  sunny: 'Sunny',
  breezy: 'Breezy',
  rainy: 'Rainy',
  misty: 'Misty',
  snowy: 'Snowy',
};

export function tWeather(type: WeatherType): string {
  return currentLang === 'zh' ? WEATHER_ZH[type] : WEATHER_EN[type];
}

const FISH_ZH: Record<string, string> = {
  bluegill: '蓝鳃太阳鱼',
  perch: '阳光鲈鱼',
  trout: '溪流鳟鱼',
  koi: '金色锦鲤',
};

const FISH_EN: Record<string, string> = {
  bluegill: 'Bluegill',
  perch: 'Sunny Perch',
  trout: 'River Trout',
  koi: 'Golden Koi',
};

export function tFish(id: string): string {
  return (currentLang === 'zh' ? FISH_ZH[id] : FISH_EN[id]) ?? id;
}

const TRACTOR_ZH: Record<TractorTierId, string> = {
  compact: '入门小型拖拉机',
  utility: '田间多用拖拉机',
  timber: '重型伐木拖拉机',
  titan: '泰坦超级收割拖拉机',
};

const TRACTOR_EN: Record<TractorTierId, string> = {
  compact: 'Compact Tractor',
  utility: 'Field Utility Tractor',
  timber: 'Heavy Timber Tractor',
  titan: 'Titan Mega Harvester',
};

export function tTractorName(id: TractorTierId): string {
  return currentLang === 'zh' ? TRACTOR_ZH[id] : TRACTOR_EN[id];
}

const ATTACH_ZH: Record<TractorAttachmentId, string> = {
  plow: '后置耕犁',
  seeder: '条播播种机',
  harvester: '联合收割机',
  backhoe: '挖掘臂',
};

const ATTACH_EN: Record<TractorAttachmentId, string> = {
  plow: 'Rear Plow',
  seeder: 'Seed Drill',
  harvester: 'Crop Harvester',
  backhoe: 'Backhoe',
};

export function tAttachmentName(id: TractorAttachmentId): string {
  return currentLang === 'zh' ? ATTACH_ZH[id] : ATTACH_EN[id];
}

export function tCardinal(dir: string): string {
  if (currentLang !== 'zh') return dir;
  const map: Record<string, string> = {
    N: '北',
    S: '南',
    E: '东',
    W: '西',
    NE: '东北',
    NW: '西北',
    SE: '东南',
    SW: '西南',
  };
  return map[dir] ?? dir;
}

/**
 * Applies translations to all static DOM elements marked with data-i18n,
 * data-i18n-html, or data-i18n-placeholder.
 */
export function applyDomTranslations(): void {
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (key) el.innerHTML = t(key);
  });

  document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (key) el.placeholder = t(key);
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (key) el.title = t(key);
  });

  document.querySelectorAll<HTMLButtonElement>('.lang-toggle-btn').forEach((btn) => {
    btn.textContent = currentLang === 'en' ? 'EN / 中文' : '中文 / EN';
  });
}
