# Meadowvale HD-2D Farm

An HD-2D pixel-art farming, exploration, and animal-raising game built with **TypeScript**, **Three.js**, **Vite**, and a local **SQLite** account & save backend.

---

## Features

- **Farming & Crops**: Till raw land with the Shovel (or Tractor 2-Row Plow), plant **12 vegetables** (Turnip, Carrot, Radish, Lettuce, Potato, Onion, Cabbage, Tomato, Bell Pepper, Corn, Eggplant, Pumpkin), and water them through 3 growth stages. Rainy weather automatically waters all tilled farmland.
- **Animals, Friendliness & Riding**:
  - Raise **10 species** (Chicken, Duck, Rabbit, Sheep, Pig, Goat, Cattle, Turkey, Donkey, Horse), each with Female (`♀`) and Male (`♂`) roles, unique names, and a **Friendliness (`0–100`)** stat.
  - Pet farm animals with **Hand (`+15`)** or feed them with **Seeds/produce (`+25`)**. Walk near any farm or wild animal to view its live **Proximity Info Popup** (name, species/gender, stage, friendliness/taming bar, and ride hint).
  - Once an adult **Horse**, **Donkey**, or **Cow / Bull** reaches **100 Friendliness**, press **`F`** (or tap **RIDE** on mobile) to mount and ride across hills and biomes.
  - **Wild Animal Taming**: Approach skittish wild animals in outer biomes gently and calm (`E` with Hand) or feed (`E` with Seeds) to bring them home to your pasture.
  - **Breeding Sheds**: Craft and place Animal Sheds (8 Wood) and assign a species with both `♀` and `♂` to breed baby animals that grow into adults.
- **Rideable Tractor**:
  - **Rear 2-Row Plow (`F` / `Space` / Click)**: Automatically cultivates 2 adjacent rows as you drive.
  - **Front Loader Bucket (`Q`)**: When lowered, plows **Snow & Snowdrifts** into cleared earth paths (with snow-spray VFX), scrapes grass/meadow/forest turf into dirt trails, and gathers **Rocks (Stone)**, **Bushes & Trees/Stumps (Wood + bonus Seeds)**, and **Wildflowers (Seeds)** while protecting buildings, fences, sheds, stone pavers, water, and animals.
  - **Dual Tire Tracks**: Leaves terrain-conforming tire ruts across grass, dirt, mud, snow, sand, and farmland.
- **Endless Procedural World & Elevation**:
  - Streams 16×16 chunks seamlessly with deterministic **terrain elevation**, hills, valleys, flat homestead and lake basins, meadows, forests, sandy coves, rocky highlands, **Snow / Tundra** biomes, and procedural **Lakes & Ponds** full of swimming fish.
  - Dynamic daily weather: **Sunny**, **Breezy**, **Rainy**, **Misty**, and **Snowy**.
- **Fishing, Crafting, Merchant & Leveling**:
  - Cast your fishing rod with Hand at the farm pond or any procedural lake/pond, or refill your Watering Can (10/10 capacity).
  - Enter the **Farmhouse** to use the **Crafting Workbench** (Fences: 2 Wood, Stone Pavers: 2 Stone, Animal Sheds: 8 Wood) or sleep in the **Bed** to advance the day.
  - Earn daily Gold & Farm XP to level up and unlock higher-tier seeds, animals, and pond fish. Trade with the **Traveling Merchant** (odd days) or sell produce/fish anytime at the **Shipping Bin**.
- **HUD Minimap & Expandable World Map**:
  - Live top-right minimap with biomes, farmland, tractor, animals, and a Home directional indicator.
  - Click/tap the minimap (or press **`M`**) to open the **Expanded World Map** with **Center on Player / Home**, **Zoom (`-`/`+`)**, resource/landmark markers (Home, Tractor, Lakes/Fish, Trees, Rocks, Bushes/Seeds, Sheds, Farm & Wild Animals), and a color-coded Legend.
- **Accounts & SQLite Persistence**:
  - Login & account registration overlay with **Male / Female** farmer selection and custom **Farm Name**.
  - Automatic and manual saving to a local SQLite database (persisting inventory, farmland, crops, animals & friendliness, tamed wild animals, fences, stone pavers, cleared terrain tiles, sheds, tractor state, weather, and world seed).

---

## Controls

### Desktop (Keyboard & Mouse)
| Input | Action |
| --- | --- |
| `W A S D` / Arrow keys | Move farmer, ride animal, or drive tractor |
| `1`–`8` / Mouse wheel | Select hotbar slot (`1` Hand, `2` Axe, `3` Shovel, `4` Seeds, `5` Watering Can, `6` Fence, `7` Animal Shed, `8` Stone Paver); press `4` again to cycle seed types |
| `E` / `Space` / Left Click | Interact / use equipped tool / enter or exit tractor |
| `F` | Mount/dismount bonded large animal (100 Friendliness) · Toggle Tractor 2-Row Plow while driving |
| `Q` | Lower/raise Tractor Front Loader Bucket while driving |
| `M` (or click Minimap) | Open/close Expanded World Map |
| `B` / `I` | Toggle Bag |
| `H` / `?` | Toggle in-game Farm Guide |
| `Esc` | Close open modals |

### Mobile / Touch
- **Virtual Joystick** (bottom-left): Walk, ride animals, or steer the tractor.
- **ACT** (bottom-right): Interact, use tools, or exit the tractor.
- **RIDE / DISMOUNT**: Appears when near a 100-Friendliness rideable animal or while riding.
- **Bucket / Plow**: Toggle tractor attachments while driving.
- **Tap Minimap**: Open the Expanded World Map.
- **? Guide** (top-right): Open the full in-game Farm Guide at any time.

---

## Setup & Development

```bash
# Install dependencies
npm install

# Start the Vite dev server + SQLite API on 0.0.0.0:5188 (accessible from LAN / phone)
npm run dev

# Type-check with TypeScript
npm run typecheck

# Production build
npm run build
```

When `npm run dev` is running, open `http://localhost:5188` on your computer or `http://<your-lan-ip>:5188` from a phone on the same Wi-Fi network.

---

## Project Structure

```text
├── index.html          # Main HTML shell, HUD, modals, Farm Guide, login overlay
├── server/             # Vite dev API middleware & SQLite account/save persistence
├── src/
│   ├── assets/         # Farm catalog (crops, animals, fish) & procedural pixel textures
│   ├── core/           # InputController, PostProcessing
│   ├── entities/       # Farmer, FarmAnimal, Tractor, PixelSprite
│   ├── game/           # Main Game loop & SaveState schema
│   ├── services/       # Frontend API client for auth & saves
│   ├── systems/        # Hud, Minimap/World Map, Weather, TireTracks, VFX, Collision, Camera, AuthOverlay
│   ├── utils/          # Seeded RNG & disposal helpers
│   └── world/          # FarmWorld (procedural streaming chunks, elevation, lakes) & HouseInterior
├── data/               # Local SQLite database (data/farm.sqlite — gitignored)
└── .cursor/skills/     # Workspace Three.js development skills
```

> **Note:** `data/farm.sqlite` stores local player accounts and farm saves and is excluded from version control via `.gitignore`.
