import type { FacingDirection } from '../entities/Farmer';
import { onLangChange, t, tCardinal } from '../i18n/translations';
import type { FarmWorld, MinimapTerrainKind } from '../world/FarmWorld';

export interface MinimapState {
  playerX: number;
  playerZ: number;
  facing: FacingDirection;
  tractorX: number;
  tractorZ: number;
  tractors?: Array<{ x: number; z: number; label: string; driving: boolean }>;
  ridingTractor: boolean;
  ridingAnimal?: boolean;
  tractorYaw: number;
  baseFarmX: number;
  baseFarmZ: number;
  wildAnimals: Array<{ x: number; z: number }>;
  farmAnimals: Array<{ x: number; z: number }>;
}

const TERRAIN_COLORS: Record<MinimapTerrainKind, string> = {
  grass: '#5f9a43',
  forest: '#366934',
  snow: '#e6f2fc',
  water: '#378bc4',
  sand: '#dec48a',
  cobble: '#808892',
  dirt: '#b58652',
};

const FACING_ANGLES: Record<FacingDirection, number> = {
  up: -Math.PI / 2,
  down: Math.PI / 2,
  left: Math.PI,
  right: 0,
};

const WORLD_MAP_ZOOM_RADII = [64, 100, 148];

export class Minimap {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly distanceEl: HTMLElement;

  // Expanded world map modal elements
  private readonly overlayEl: HTMLElement;
  private readonly worldCanvas: HTMLCanvasElement;
  private readonly worldCtx: CanvasRenderingContext2D;
  private readonly worldStatusEl: HTMLElement;
  private readonly centerPlayerBtn: HTMLButtonElement;
  private readonly centerHomeBtn: HTMLButtonElement;

  private readonly size = 128;
  private worldWidth = 360;
  private worldHeight = 360;
  private worldDpr = 1;
  private readonly viewRadius = 42;
  private expanded = false;
  private centerMode: 'player' | 'home' = 'player';
  private zoomIndex = 1;
  private refreshTimer = 0;
  private lastWorld: FarmWorld | null = null;
  private lastState: MinimapState | null = null;

  constructor() {
    const container = document.getElementById('minimap-panel');
    const canvas = document.getElementById('minimap-canvas') as HTMLCanvasElement | null;
    const distanceEl = document.getElementById('minimap-home-dist');
    const overlayEl = document.getElementById('world-map-overlay');
    const worldCanvas = document.getElementById('world-map-canvas') as HTMLCanvasElement | null;
    const worldStatusEl = document.getElementById('world-map-status');
    const centerPlayerBtn = document.getElementById('world-map-center-player') as HTMLButtonElement | null;
    const centerHomeBtn = document.getElementById('world-map-center-home') as HTMLButtonElement | null;
    const zoomInBtn = document.getElementById('world-map-zoom-in') as HTMLButtonElement | null;
    const zoomOutBtn = document.getElementById('world-map-zoom-out') as HTMLButtonElement | null;
    const closeBtn = document.getElementById('world-map-close-btn') as HTMLButtonElement | null;

    if (
      !container ||
      !canvas ||
      !distanceEl ||
      !overlayEl ||
      !worldCanvas ||
      !worldStatusEl ||
      !centerPlayerBtn ||
      !centerHomeBtn ||
      !zoomInBtn ||
      !zoomOutBtn ||
      !closeBtn
    ) {
      throw new Error('Missing minimap or world map DOM elements');
    }

    this.container = container;
    this.canvas = canvas;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context for minimap');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.distanceEl = distanceEl;

    this.overlayEl = overlayEl;
    this.worldCanvas = worldCanvas;
    const worldCtx = worldCanvas.getContext('2d');
    if (!worldCtx) {
      throw new Error('Could not acquire 2D canvas context for world map');
    }
    this.worldCtx = worldCtx;
    this.worldStatusEl = worldStatusEl;
    this.centerPlayerBtn = centerPlayerBtn;
    this.centerHomeBtn = centerHomeBtn;
    this.syncWorldCanvasSize();

    // Click/tap minimap to open expanded world map
    this.container.addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleExpanded();
    });
    this.container.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.toggleExpanded();
      }
    });

    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setExpanded(false);
    });

    this.overlayEl.addEventListener('click', (event) => {
      if (event.target === this.overlayEl) {
        this.setExpanded(false);
      }
    });

    centerPlayerBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setCenterMode('player');
    });

    centerHomeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setCenterMode('home');
    });

    zoomInBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.zoomIndex = Math.max(0, this.zoomIndex - 1);
      this.renderExpandedIfReady();
    });

    zoomOutBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.zoomIndex = Math.min(WORLD_MAP_ZOOM_RADII.length - 1, this.zoomIndex + 1);
      this.renderExpandedIfReady();
    });

    onLangChange(() => {
      if (this.lastWorld && this.lastState) {
        this.renderCompact(this.lastWorld, this.lastState);
        if (this.expanded) this.renderExpanded(this.lastWorld, this.lastState);
      }
    });

    const handleResize = (): void => {
      if (!this.expanded) return;
      if (this.syncWorldCanvasSize()) {
        this.renderExpandedIfReady();
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => {
      setTimeout(handleResize, 60);
    });
    if (typeof ResizeObserver !== 'undefined' && this.worldCanvas.parentElement) {
      const ro = new ResizeObserver(() => handleResize());
      ro.observe(this.worldCanvas.parentElement);
    }
  }

  private syncWorldCanvasSize(): boolean {
    const host = this.worldCanvas.parentElement;
    const rect = host ? host.getBoundingClientRect() : this.worldCanvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.floor(rect.width));
    const cssH = Math.max(120, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingW = Math.max(1, Math.round(cssW * dpr));
    const backingH = Math.max(1, Math.round(cssH * dpr));

    const changed =
      this.worldCanvas.width !== backingW ||
      this.worldCanvas.height !== backingH ||
      this.worldWidth !== cssW ||
      this.worldHeight !== cssH ||
      this.worldDpr !== dpr;

    if (changed) {
      this.worldWidth = cssW;
      this.worldHeight = cssH;
      this.worldDpr = dpr;
      this.worldCanvas.width = backingW;
      this.worldCanvas.height = backingH;
    }
    this.worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.worldCtx.imageSmoothingEnabled = false;
    return changed;
  }

  private setCenterMode(mode: 'player' | 'home'): void {
    this.centerMode = mode;
    this.centerPlayerBtn.classList.toggle('active', mode === 'player');
    this.centerHomeBtn.classList.toggle('active', mode === 'home');
    this.renderExpandedIfReady();
  }

  isExpanded(): boolean {
    return this.expanded;
  }

  setExpanded(open: boolean): void {
    this.expanded = open;
    this.overlayEl.classList.toggle('visible', open);
    if (open) {
      this.syncWorldCanvasSize();
      this.renderExpandedIfReady();
      requestAnimationFrame(() => {
        if (!this.expanded) return;
        this.syncWorldCanvasSize();
        this.renderExpandedIfReady();
      });
    }
  }

  toggleExpanded(): void {
    this.setExpanded(!this.expanded);
  }

  setVisible(visible: boolean): void {
    this.container.classList.toggle('hidden', !visible);
    if (!visible && this.expanded) {
      this.setExpanded(false);
    }
  }

  update(delta: number, world: FarmWorld, state: MinimapState): void {
    this.lastWorld = world;
    this.lastState = state;
    if (this.container.classList.contains('hidden')) return;

    this.refreshTimer -= delta;
    if (this.refreshTimer > 0) return;
    this.refreshTimer = this.expanded ? 0.16 : 0.085;

    this.renderCompact(world, state);
    if (this.expanded) {
      this.renderExpanded(world, state);
    }
  }

  private renderExpandedIfReady(): void {
    if (this.expanded && this.lastWorld && this.lastState) {
      this.renderExpanded(this.lastWorld, this.lastState);
    }
  }

  private renderCompact(world: FarmWorld, state: MinimapState): void {
    const ctx = this.ctx;
    const size = this.size;
    const half = size * 0.5;
    const worldSpan = this.viewRadius * 2;
    const scale = size / worldSpan;

    const stepPx = 4;
    for (let py = 0; py < size; py += stepPx) {
      const wz = state.playerZ + (py + stepPx * 0.5 - half) / scale;
      for (let px = 0; px < size; px += stepPx) {
        const wx = state.playerX + (px + stepPx * 0.5 - half) / scale;
        const kind = world.sampleMinimapTerrain(wx, wz);
        ctx.fillStyle = TERRAIN_COLORS[kind];
        ctx.fillRect(px, py, stepPx, stepPx);
      }
    }

    const farmland = world.getFarmlandTilesForMinimap();
    for (const tile of farmland) {
      const sx = half + (tile.x - state.playerX) * scale;
      const sy = half + (tile.z - state.playerZ) * scale;
      if (sx < -2 || sx > size + 2 || sy < -2 || sy > size + 2) continue;
      ctx.fillStyle = tile.hasCrop ? '#8ee05e' : '#7a4d28';
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 3, 3);
    }

    const pavers = world.getPlacedPaversForMinimap();
    ctx.fillStyle = '#c2cad4';
    for (const p of pavers) {
      const sx = half + (p.x - state.playerX) * scale;
      const sy = half + (p.z - state.playerZ) * scale;
      if (sx < -2 || sx > size + 2 || sy < -2 || sy > size + 2) continue;
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 3, 3);
    }

    ctx.fillStyle = '#fff3d4';
    for (const a of state.farmAnimals) {
      const sx = half + (a.x - state.playerX) * scale;
      const sy = half + (a.z - state.playerZ) * scale;
      if (sx < 2 || sx > size - 2 || sy < 2 || sy > size - 2) continue;
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 2, 2);
    }

    for (const w of state.wildAnimals) {
      const sx = half + (w.x - state.playerX) * scale;
      const sy = half + (w.z - state.playerZ) * scale;
      if (sx < 3 || sx > size - 3 || sy < 3 || sy > size - 3) continue;
      ctx.fillStyle = '#24170e';
      ctx.fillRect(Math.floor(sx - 2), Math.floor(sy - 2), 5, 5);
      ctx.fillStyle = '#ffca45';
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 3, 3);
    }

    const tractorList = state.tractors ?? [
      { x: state.tractorX, z: state.tractorZ, label: t('map.labelTractor'), driving: state.ridingTractor },
    ];
    for (const tr of tractorList) {
      if (tr.driving) continue;
      const tx = half + (tr.x - state.playerX) * scale;
      const ty = half + (tr.z - state.playerZ) * scale;
      if (tx >= 3 && tx <= size - 3 && ty >= 3 && ty <= size - 3) {
        ctx.fillStyle = '#24170e';
        ctx.fillRect(Math.floor(tx - 3), Math.floor(ty - 3), 6, 6);
        ctx.fillStyle = '#e64232';
        ctx.fillRect(Math.floor(tx - 2), Math.floor(ty - 2), 4, 4);
      }
    }

    const dxHome = state.baseFarmX - state.playerX;
    const dzHome = state.baseFarmZ - state.playerZ;
    const distHome = Math.hypot(dxHome, dzHome);
    const homeSx = half + dxHome * scale;
    const homeSy = half + dzHome * scale;
    const pad = 10;
    const insideMap =
      homeSx >= pad && homeSx <= size - pad && homeSy >= pad && homeSy <= size - pad;

    if (insideMap) {
      this.drawHouseIcon(ctx, Math.round(homeSx), Math.round(homeSy));
    } else {
      const angle = Math.atan2(dzHome, dxHome);
      const edgeR = half - 9;
      const ex = half + Math.cos(angle) * edgeR;
      const ey = half + Math.sin(angle) * edgeR;
      this.drawEdgeHomeArrow(ctx, ex, ey, angle);
    }

    const playerAngle = state.ridingTractor
      ? Math.atan2(Math.cos(state.tractorYaw), Math.sin(state.tractorYaw))
      : FACING_ANGLES[state.facing];
    this.drawPlayerArrow(ctx, half, half, playerAngle, state.ridingTractor, Boolean(state.ridingAnimal));

    ctx.strokeStyle = 'rgba(246, 214, 152, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);

    if (distHome < 14) {
      this.distanceEl.textContent = t('map.baseFarm');
    } else {
      const dir = tCardinal(this.formatCardinal(dxHome, dzHome));
      this.distanceEl.textContent = t('map.homeDist', { dist: Math.round(distHome), dir });
    }
  }

  private renderExpanded(world: FarmWorld, state: MinimapState): void {
    this.syncWorldCanvasSize();
    const ctx = this.worldCtx;
    const width = this.worldWidth;
    const height = this.worldHeight;
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const radius = WORLD_MAP_ZOOM_RADII[this.zoomIndex] ?? 100;
    const scale = Math.min(width, height) / (radius * 2);
    const halfWorldX = halfW / scale;
    const halfWorldZ = halfH / scale;

    const centerX = this.centerMode === 'home' ? state.baseFarmX : state.playerX;
    const centerZ = this.centerMode === 'home' ? state.baseFarmZ : state.playerZ;

    const toScreenX = (wx: number) => halfW + (wx - centerX) * scale;
    const toScreenY = (wz: number) => halfH + (wz - centerZ) * scale;

    // 1. Wide terrain overview (adaptive crisp cell size for smooth 90%-viewport rendering)
    const stepPx = Math.max(4, Math.round(Math.max(width, height) / 140));
    for (let py = 0; py < height; py += stepPx) {
      const wz = centerZ + (py + stepPx * 0.5 - halfH) / scale;
      for (let px = 0; px < width; px += stepPx) {
        const wx = centerX + (px + stepPx * 0.5 - halfW) / scale;
        const kind = world.sampleMinimapTerrain(wx, wz);
        ctx.fillStyle = TERRAIN_COLORS[kind];
        ctx.fillRect(px, py, stepPx, stepPx);
      }
    }

    // Subtle coordinate grid lines
    ctx.strokeStyle = 'rgba(20, 15, 10, 0.16)';
    ctx.lineWidth = 1;
    const gridWorld = 32;
    const firstGX = Math.floor((centerX - halfWorldX) / gridWorld) * gridWorld;
    for (let gx = firstGX; gx <= centerX + halfWorldX; gx += gridWorld) {
      const sx = Math.round(toScreenX(gx)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
      ctx.stroke();
    }
    const firstGZ = Math.floor((centerZ - halfWorldZ) / gridWorld) * gridWorld;
    for (let gz = firstGZ; gz <= centerZ + halfWorldZ; gz += gridWorld) {
      const sy = Math.round(toScreenY(gz)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
      ctx.stroke();
    }

    // 2. Farmland & Pavers
    for (const tile of world.getFarmlandTilesForMinimap()) {
      const sx = toScreenX(tile.x);
      const sy = toScreenY(tile.z);
      if (sx < -3 || sx > width + 3 || sy < -3 || sy > height + 3) continue;
      ctx.fillStyle = tile.hasCrop ? '#8ee05e' : '#7a4d28';
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 3, 3);
    }

    ctx.fillStyle = '#c2cad4';
    for (const p of world.getPlacedPaversForMinimap()) {
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.z);
      if (sx < -3 || sx > width + 3 || sy < -3 || sy > height + 3) continue;
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 3, 3);
    }

    // 3. Resources from loaded chunks
    const res = world.getMapResources();

    // Trees (Wood) — dark green pine triangles
    for (const t of res.trees) {
      const sx = toScreenX(t.x);
      const sy = toScreenY(t.z);
      if (sx < 4 || sx > width - 4 || sy < 4 || sy > height - 4) continue;
      ctx.fillStyle = '#143318';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 3.5, sy + 2.5);
      ctx.lineTo(sx - 3.5, sy + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#256b2e';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx + 2.5, sy + 1.8);
      ctx.lineTo(sx - 2.5, sy + 1.8);
      ctx.closePath();
      ctx.fill();
    }

    // Bushes & Wildflowers (Seeds) — lime/yellow dots
    for (const f of res.flora) {
      const sx = toScreenX(f.x);
      const sy = toScreenY(f.z);
      if (sx < 3 || sx > width - 3 || sy < 3 || sy > height - 3) continue;
      ctx.fillStyle = '#243012';
      ctx.fillRect(Math.floor(sx - 2), Math.floor(sy - 2), 4, 4);
      ctx.fillStyle = '#d4e852';
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 2, 2);
    }

    // Rocks (Stone) — slate/gray diamonds
    for (const r of res.rocks) {
      const sx = toScreenX(r.x);
      const sy = toScreenY(r.z);
      if (sx < 4 || sx > width - 4 || sy < 4 || sy > height - 4) continue;
      ctx.fillStyle = '#222830';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3.5);
      ctx.lineTo(sx + 3.5, sy);
      ctx.lineTo(sx, sy + 3.5);
      ctx.lineTo(sx - 3.5, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#aeb8c4';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 2.2);
      ctx.lineTo(sx + 2.2, sy);
      ctx.lineTo(sx, sy + 2.2);
      ctx.lineTo(sx - 2.2, sy);
      ctx.closePath();
      ctx.fill();
    }

    // Lakes / Fishing Waters — fish icon marker
    for (const lake of res.lakes) {
      const sx = toScreenX(lake.x);
      const sy = toScreenY(lake.z);
      if (sx < 8 || sx > width - 8 || sy < 8 || sy > height - 8) continue;
      this.drawFishMarker(ctx, Math.round(sx), Math.round(sy));
    }

    // Animal Sheds
    for (const shed of res.sheds) {
      const sx = toScreenX(shed.x);
      const sy = toScreenY(shed.z);
      if (sx < 5 || sx > width - 5 || sy < 5 || sy > height - 5) continue;
      ctx.fillStyle = '#24170e';
      ctx.fillRect(Math.floor(sx - 4), Math.floor(sy - 4), 8, 8);
      ctx.fillStyle = '#b56c3c';
      ctx.fillRect(Math.floor(sx - 3), Math.floor(sy - 3), 6, 6);
    }

    // Farm Animals
    for (const a of state.farmAnimals) {
      const sx = toScreenX(a.x);
      const sy = toScreenY(a.z);
      if (sx < 3 || sx > width - 3 || sy < 3 || sy > height - 3) continue;
      ctx.fillStyle = '#24170e';
      ctx.fillRect(Math.floor(sx - 2), Math.floor(sy - 2), 4, 4);
      ctx.fillStyle = '#fff3d4';
      ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), 2, 2);
    }

    // Wild Animals
    for (const w of state.wildAnimals) {
      const sx = toScreenX(w.x);
      const sy = toScreenY(w.z);
      if (sx < 4 || sx > width - 4 || sy < 4 || sy > height - 4) continue;
      ctx.fillStyle = '#24170e';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffca45';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Home Base marker + label (or edge arrow)
    const homeSx = toScreenX(state.baseFarmX);
    const homeSy = toScreenY(state.baseFarmZ);
    const pad = 16;
    if (homeSx >= pad && homeSx <= width - pad && homeSy >= pad && homeSy <= height - pad) {
      this.drawHouseIcon(ctx, Math.round(homeSx), Math.round(homeSy));
      this.drawMapLabel(ctx, t('map.labelHome'), Math.round(homeSx), Math.round(homeSy) + 14, '#ffe59c');
    } else {
      const angle = Math.atan2(state.baseFarmZ - centerZ, state.baseFarmX - centerX);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const maxX = halfW - 14;
      const maxY = halfH - 14;
      const tx = Math.abs(cos) > 1e-4 ? maxX / Math.abs(cos) : Infinity;
      const ty = Math.abs(sin) > 1e-4 ? maxY / Math.abs(sin) : Infinity;
      const dist = Math.min(tx, ty);
      const ex = halfW + cos * dist;
      const ey = halfH + sin * dist;
      this.drawEdgeHomeArrow(ctx, ex, ey, angle);
    }

    // All owned tractor markers + labels
    const worldTractors = state.tractors ?? [
      { x: state.tractorX, z: state.tractorZ, label: t('map.labelTractor'), driving: state.ridingTractor },
    ];
    for (const tr of worldTractors) {
      if (tr.driving) continue;
      const tractorSx = toScreenX(tr.x);
      const tractorSy = toScreenY(tr.z);
      if (
        tractorSx >= pad &&
        tractorSx <= width - pad &&
        tractorSy >= pad &&
        tractorSy <= height - pad
      ) {
        ctx.fillStyle = '#24170e';
        ctx.fillRect(Math.round(tractorSx) - 5, Math.round(tractorSy) - 4, 10, 8);
        ctx.fillStyle = '#e64232';
        ctx.fillRect(Math.round(tractorSx) - 4, Math.round(tractorSy) - 3, 8, 6);
        ctx.fillStyle = '#ffd978';
        ctx.fillRect(Math.round(tractorSx) - 1, Math.round(tractorSy) - 2, 2, 2);
        this.drawMapLabel(ctx, tr.label, Math.round(tractorSx), Math.round(tractorSy) + 12, '#ffaba1');
      }
    }

    // Player live arrow
    const playerSx = toScreenX(state.playerX);
    const playerSy = toScreenY(state.playerZ);
    const playerAngle = state.ridingTractor
      ? Math.atan2(Math.cos(state.tractorYaw), Math.sin(state.tractorYaw))
      : FACING_ANGLES[state.facing];
    if (playerSx >= 10 && playerSx <= width - 10 && playerSy >= 10 && playerSy <= height - 10) {
      this.drawPlayerArrow(
        ctx,
        playerSx,
        playerSy,
        playerAngle,
        state.ridingTractor,
        Boolean(state.ridingAnimal),
      );
      this.drawMapLabel(ctx, t('map.labelYou'), Math.round(playerSx), Math.round(playerSy) - 10, '#ffffff');
    }

    // Update status strip with distances & directions
    const dxHome = state.baseFarmX - state.playerX;
    const dzHome = state.baseFarmZ - state.playerZ;
    const distHome = Math.hypot(dxHome, dzHome);
    const homeStr =
      distHome < 14
        ? t('map.statusHomeAt')
        : t('map.statusHomeDist', {
            dist: Math.round(distHome),
            dir: tCardinal(this.formatCardinal(dxHome, dzHome)),
          });

    const dxTr = state.tractorX - state.playerX;
    const dzTr = state.tractorZ - state.playerZ;
    const distTr = Math.hypot(dxTr, dzTr);
    const trStr =
      worldTractors.length === 0
        ? t('map.statusTractorNone')
        : state.ridingTractor
          ? t('map.statusTractorDriving')
          : distTr < 8
            ? t('map.statusTractorNear')
            : t('map.statusTractorDist', {
                dist: Math.round(distTr),
                dir: tCardinal(this.formatCardinal(dxTr, dzTr)),
              });

    this.worldStatusEl.textContent = t('map.statusLine', {
      home: homeStr,
      tractor: trStr,
      radius,
    });
  }

  private drawFishMarker(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(18, 42, 66, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Little bright cyan/gold fish silhouette
    ctx.fillStyle = '#9ee8ff';
    ctx.beginPath();
    ctx.ellipse(x + 1, y, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x - 4.8, y - 2.2);
    ctx.lineTo(x - 4.8, y + 2.2);
    ctx.closePath();
    ctx.fill();
  }

  private drawMapLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
  ): void {
    ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 14, 9, 0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  private drawHouseIcon(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(255, 224, 102, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24170e';
    ctx.fillRect(x - 5, y - 2, 10, 7);
    ctx.fillStyle = '#d9483b';
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y - 1);
    ctx.lineTo(x - 7, y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff1cf';
    ctx.fillRect(x - 4, y - 1, 8, 5);
    ctx.fillStyle = '#8c5328';
    ctx.fillRect(x - 1, y + 1, 2, 3);
  }

  private drawEdgeHomeArrow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#24170e';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawPlayerArrow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    ridingTractor: boolean,
    ridingAnimal: boolean,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#1e140d';
    ctx.beginPath();
    ctx.moveTo(7.5, 0);
    ctx.lineTo(-5.2, -5.2);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5.2, 5.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ridingTractor ? '#ff634d' : ridingAnimal ? '#9bf07d' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.8, 0);
    ctx.lineTo(-3.8, -3.6);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(-3.8, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private formatCardinal(dx: number, dz: number): string {
    const ns = dz < -6 ? 'N' : dz > 6 ? 'S' : '';
    const ew = dx < -6 ? 'W' : dx > 6 ? 'E' : '';
    return ns + ew || (Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 'W' : 'E') : dz < 0 ? 'N' : 'S');
  }
}
