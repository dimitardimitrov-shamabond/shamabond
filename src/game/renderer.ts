// ============================================================================
// MODULE: RENDERER — 2.5D Isometric Comic Metropolis Canvas2D Renderer (60fps)
//                    with Strict Frustum Culling, 34 House Plots & Hologram Walls
// ============================================================================

import { ASSETS, selectCrateSpriteKey, selectHeroAnimFrame } from './assets';
import { AiCitizen, ArenaState, CitySimulation, EnemyUnit, TrafficCar } from './city';
import {
  ArenaBush,
  ArenaObstacle,
  ArenaTrampoline,
  CombatMapId,
  GroundTelegraph,
  isEntityVisibleToEnemy,
  MultiverseSpark,
  ShieldBarrier,
} from './combat';
import {
  ArenaCameraView,
  drawCombatArena,
  drawCombatArenaFrontBarrier,
  drawCombatArenaProp,
} from './combatArenas';
export { drawCombatArena, getCombatArenaThemeSpec } from './combatArenas';
import { BuildingDef, CONFIG, HeroDef } from './config';
import { HOUSE_STYLE_CHOICES, HouseState } from './house';
import {
  CITY_FORBIDDEN_TURBO_ZONES,
  CITY_ROAD_RECTS,
  HOVERBOARD_TURBO_LANES,
  isTurboLaneValid,
} from './physics';
import {
  drawPlayerHouse,
  getPlayerHouseStageSpec,
  PlayerHouseRenderOptions,
} from './playerHouse';
export { drawPlayerHouse, getPlayerHouseStageSpec } from './playerHouse';
import {
  computeHeroShadowScale,
  getDayNightPhase,
  HeroGaitState,
  HousePlotDef,
  isRectInFrustum,
} from './rules';
import { SOCIAL } from './social';

export type GraphicsQuality = 'high' | 'low';

export interface RenderContextOptions {
  graphics: GraphicsQuality;
  house: HouseState;
  aimActive: boolean;
  aimAngle: number;
  navTarget: { x: number; y: number; labelBg: string; color: string } | null;
  hideHudOverlays?: boolean;
}

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

const OX = CONFIG.PLAZA_OFFSET_X;
const OY = CONFIG.PLAZA_OFFSET_Y;

export class GameRenderer {
  private drawables: DrawableItem[] = [];
  private lightCanvas: HTMLCanvasElement | null = null;
  private lightCtx: CanvasRenderingContext2D | null = null;

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    sim: CitySimulation,
    opts: RenderContextOptions
  ): void {
    const highGfx = opts.graphics === 'high';
    const dayNight = getDayNightPhase(sim.cycleSeconds);
    const isNight = sim.mode === 'city' && dayNight.isNight;
    const isBlackout = sim.mode === 'city' && sim.activeEvent?.type === 'neon_blackout';

    const traumaSq = sim.shakeTrauma * sim.shakeTrauma;
    const shakeX = traumaSq > 0.001 ? (Math.random() * 2 - 1) * 14 * traumaSq : 0;
    const shakeY = traumaSq > 0.001 ? (Math.random() * 2 - 1) * 10 * traumaSq : 0;

    // Comic hero proportion: 1/9 of screen height
    const heroPxH = Math.max(46, Math.min(96, height * CONFIG.HERO_VIEWPORT_HEIGHT_RATIO));
    const worldScale = heroPxH / 64;

    const camX = sim.cameraX + shakeX;
    const camY = sim.cameraY + shakeY;

    // Frustum bounds in world space for strict 60fps Frustum Culling
    const halfW = width / 2 / worldScale;
    const halfH = height / 2 / worldScale;
    const viewLeft = camX - halfW;
    const viewRight = camX + halfW;
    const viewTop = camY - halfH;
    const viewBottom = camY + halfH;

    ctx.save();
    ctx.fillStyle = sim.mode === 'arena' ? '#131820' : '#141921';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(worldScale, worldScale);
    ctx.translate(-camX, -camY);

    if (sim.mode === 'city') {
      this.drawCityGround(ctx, sim, isNight, highGfx, viewLeft, viewRight, viewTop, viewBottom);
    } else {
      this.drawCombatArena(
        ctx,
        sim.arena,
        { x: camX, y: camY, viewLeft, viewRight, viewTop, viewBottom, highGfx },
        sim.time
      );
      // 0.7s Ground Warning Telegraphs (AoE SUPERs, Mini-Boss slams, Shield Storm drops)
      for (const tg of sim.arena.telegraphs) {
        if (!isRectInFrustum(tg.x - tg.radius, tg.y - tg.radius, tg.radius * 2, tg.radius * 2, viewLeft, viewRight, viewTop, viewBottom, 80)) {
          continue;
        }
        this.drawGroundTelegraph(ctx, tg);
      }
    }

    // Layer 2: Ground Explosion Craters (scorched comic fracture rings)
    if (sim.craters.length > 0) {
      this.drawGroundCraters(ctx, sim, viewLeft, viewRight, viewTop, viewBottom);
    }

    // Collect Y-sorted entities inside active camera frustum
    this.drawables.length = 0;

    if (sim.mode === 'city') {
      // Central Stone Fountain with SHAMABOND neon water & graffiti
      if (
        isRectInFrustum(
          CONFIG.FOUNTAIN_X - 220,
          CONFIG.FOUNTAIN_Y - 210,
          440,
          420,
          viewLeft,
          viewRight,
          viewTop,
          viewBottom
        )
      ) {
        this.drawables.push({
          sortY: CONFIG.FOUNTAIN_Y + 26,
          draw: () => this.drawCentralFountain(ctx, sim.time, isNight, highGfx),
        });
      }

      // Interactive City Buildings (Frustum Culled)
      for (const b of CONFIG.BUILDINGS) {
        if (b.nightOnly && !isNight) continue;
        if (b.minTier && b.minTier > sim.expansionTier) continue;
        const padX = b.id === 'house' ? 210 : 80;
        const padTop = b.id === 'house' ? 260 : b.w + 90;
        const padH = b.id === 'house' ? 320 : b.w + 130;
        if (!isRectInFrustum(b.x - padX, b.y - padTop, b.w + padX * 2, b.h + padH, viewLeft, viewRight, viewTop, viewBottom)) {
          continue;
        }
        this.drawables.push({
          sortY: b.y + b.h,
          draw: () => this.drawBuilding(ctx, b, opts.house, sim, isNight, highGfx),
        });
      }

      // Unlocked AI House Plots #2..#34 (Frustum Culled)
      for (const plot of sim.housePlots) {
        if (plot.isPlayerPlot || plot.sectorTier > sim.expansionTier) continue;
        if (!isRectInFrustum(plot.x - 210, plot.y - 260, plot.w + 420, plot.h + 320, viewLeft, viewRight, viewTop, viewBottom)) {
          continue;
        }
        this.drawables.push({
          sortY: plot.y + plot.h,
          draw: () => this.drawAiHousePlot(ctx, plot, sim.nearbyPlot?.plotNumber === plot.plotNumber, sim.time, isNight, highGfx),
        });
      }

      // Roaming AI Citizens & Co-op Allies (Frustum Culled)
      for (const ai of sim.aiCitizens) {
        if (!isRectInFrustum(ai.x - 50, ai.y - 90, 100, 110, viewLeft, viewRight, viewTop, viewBottom, 160)) {
          continue;
        }
        this.drawables.push({
          sortY: ai.y,
          draw: () => this.drawAiCitizen(ctx, ai, sim.time, highGfx),
        });
      }

      // Traffic cars (Frustum Culled)
      for (const car of sim.traffic) {
        if (!isRectInFrustum(car.x - 60, car.y - 60, 120, 120, viewLeft, viewRight, viewTop, viewBottom, 140)) {
          continue;
        }
        this.drawables.push({
          sortY: car.y + car.h / 2,
          draw: () => this.drawTrafficCar(ctx, car, isNight, highGfx),
        });
      }

      // Night chests
      if (isNight) {
        for (const chest of sim.nightChests) {
          if (chest.opened) continue;
          if (!isRectInFrustum(chest.x - 40, chest.y - 40, 80, 80, viewLeft, viewRight, viewTop, viewBottom, 120)) {
            continue;
          }
          this.drawables.push({
            sortY: chest.y + 16,
            draw: () => this.drawNightChest(ctx, chest.x, chest.y, chest.openProgress, highGfx),
          });
        }
      }

      // Active Mission World Targets
      if (sim.activeMission) {
        for (const t of sim.activeMission.targets) {
          if (!t.alive) continue;
          if (!isRectInFrustum(t.x - 60, t.y - 80, 120, 120, viewLeft, viewRight, viewTop, viewBottom, 140)) {
            continue;
          }
          this.drawables.push({
            sortY: t.y + 18,
            draw: () => this.drawMissionTarget(ctx, t, sim.time, highGfx),
          });
        }
      }

      // Active Big Operation World Entities (Op 4 Truck, Op 5 Locks & Mega-Drone, Op 1-3 Extract)
      if (sim.activeOperation) {
        const op = sim.activeOperation;
        if (op.truck) {
          const tr = op.truck;
          this.drawables.push({
            sortY: tr.y + 24,
            draw: () => this.drawArmoredTruck(ctx, tr, sim.time, op.phaseIndex === 2, highGfx),
          });
        }
        if (op.locks) {
          for (const lk of op.locks) {
            this.drawables.push({
              sortY: lk.y + 16,
              draw: () => this.drawBunkerLock(ctx, lk, sim.time),
            });
          }
        }
        if (op.megaDrone && op.megaDrone.hp > 0) {
          const md = op.megaDrone;
          this.drawables.push({
            sortY: md.y + 26,
            draw: () => this.drawMegaDroneBoss(ctx, md, sim.time, highGfx),
          });
        }
        if (!op.truck && !op.locks && !op.megaDrone && op.phaseIndex === 2) {
          this.drawables.push({
            sortY: op.targetY,
            draw: () => this.drawExtractBeacon(ctx, op.targetX, op.targetY, op.extractProgress, sim.time),
          });
        }
      }

      // Active Event Entities
      if (sim.activeEvent?.boss && sim.activeEvent.boss.hp > 0) {
        const boss = sim.activeEvent.boss;
        this.drawables.push({
          sortY: boss.y + 20,
          draw: () => this.drawBankBoss(ctx, boss, sim.time, highGfx),
        });
      }
      if (sim.activeEvent?.generators) {
        for (const gen of sim.activeEvent.generators) {
          this.drawables.push({
            sortY: gen.y + 16,
            draw: () => this.drawGenerator(ctx, gen, sim.time, highGfx),
          });
        }
      }
    } else {
      // COMBAT v2 Arena World Props: Trampolines, Obstacles (destructible/indestructible), Sparks, Shield Barriers
      for (const tr of sim.arena.trampolines) {
        if (!isRectInFrustum(tr.x - 50, tr.y - 50, 100, 100, viewLeft, viewRight, viewTop, viewBottom, 100)) {
          continue;
        }
        this.drawables.push({
          sortY: tr.y - 120, // Ground pad beneath leaping actors
          draw: () => this.drawTrampoline(ctx, tr, sim.time, highGfx),
        });
      }

      for (const ob of sim.arena.obstacles) {
        if (!ob.alive) continue;
        if (!isRectInFrustum(ob.x - 20, ob.y - 50, ob.w + 40, ob.h + 70, viewLeft, viewRight, viewTop, viewBottom, 120)) {
          continue;
        }
        this.drawables.push({
          sortY: ob.kind === 'chasm' ? -9999 : ob.y + ob.h,
          draw: () => this.drawArenaObstacle(ctx, ob, sim.arena.mapId, sim.time, highGfx),
        });
      }

      for (const sp of sim.arena.sparks) {
        if (sp.collected) continue;
        if (!isRectInFrustum(sp.x - 30, sp.y - 40, 60, 60, viewLeft, viewRight, viewTop, viewBottom, 100)) {
          continue;
        }
        this.drawables.push({
          sortY: sp.y + 4,
          draw: () => this.drawMultiverseSpark(ctx, sp, sim.time, highGfx),
        });
      }

      for (const sh of sim.arena.shieldBarriers) {
        if (sh.timer <= 0) continue;
        if (!isRectInFrustum(sh.x - 20, sh.y - 40, sh.w + 40, sh.h + 60, viewLeft, viewRight, viewTop, viewBottom, 120)) {
          continue;
        }
        this.drawables.push({
          sortY: sh.y + sh.h,
          draw: () => this.drawShieldBarrier(ctx, sh, sim.time, highGfx),
        });
      }

      // Stealth Bushes (Frustum Culled & Y-sorted)
      for (const bush of sim.arena.bushes) {
        if (!isRectInFrustum(bush.x - bush.radius - 16, bush.y - bush.radius - 16, (bush.radius + 16) * 2, (bush.radius + 16) * 2, viewLeft, viewRight, viewTop, viewBottom, 100)) {
          continue;
        }
        this.drawables.push({
          sortY: bush.y + bush.radius * 0.55,
          draw: () => this.drawArenaBush(ctx, bush, sim.time, highGfx),
        });
      }
    }

    // Crates (Frustum Culled)
    for (const c of sim.crates) {
      if (c.hp <= 0) continue;
      if (!isRectInFrustum(c.x - 40, c.y - 40, 80, 80, viewLeft, viewRight, viewTop, viewBottom, 120)) {
        continue;
      }
      this.drawables.push({
        sortY: c.y + 16,
        draw: () =>
          this.drawCrate(
            ctx,
            c.x,
            c.y,
            c.hp / c.maxHp,
            c.hitFlash > 0,
            Boolean(c.isArena) || c.maxHp >= 100,
            highGfx
          ),
      });
    }

    // Enemies & Arena Bots (Frustum Culled + Stealth Bush visibility filter)
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      if (!isRectInFrustum(e.x - 60, e.y - 90, 120, 120, viewLeft, viewRight, viewTop, viewBottom, 160)) {
        continue;
      }
      if (
        sim.mode === 'arena' &&
        e.kind === 'arena_bot' &&
        !e.isAlly &&
        !sim.arena.spectating &&
        !isEntityVisibleToEnemy(
          e.x,
          e.y,
          Boolean(e.inBush),
          (e.stealthBrokenTimer ?? 0) > 0,
          sim.player.x,
          sim.player.y
        )
      ) {
        continue;
      }
      this.drawables.push({
        sortY: e.y,
        draw: () => this.drawEnemy(ctx, e, sim.time, highGfx),
      });
    }

    // Player Hero
    if (!sim.player.dead) {
      this.drawables.push({
        sortY: sim.player.y,
        draw: () => this.drawPlayer(ctx, sim, opts.aimActive, opts.aimAngle, highGfx),
      });
    }

    // Proper Y-Sorting (back-to-front depth)
    this.drawables.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawables.length; i++) {
      this.drawables[i].draw();
    }

    // Neon-Red Hologram Expansion Barriers (always drawn crisp over ground/borders)
    if (sim.mode === 'city') {
      this.drawHologramBarriers(ctx, sim, viewLeft, viewRight, viewTop, viewBottom);
    } else {
      drawCombatArenaFrontBarrier(
        ctx,
        sim.arena,
        { x: camX, y: camY, viewLeft, viewRight, viewTop, viewBottom, highGfx },
        sim.time
      );
    }

    // Projectiles (Frustum Culled)
    this.drawProjectiles(ctx, sim, highGfx, viewLeft, viewRight, viewTop, viewBottom);

    // Pooled Particles (disabled on Low graphics)
    if (highGfx) {
      this.drawParticles(ctx, sim, viewLeft, viewRight, viewTop, viewBottom);
    }

    // Floating damage / reward text & Layer 5 Comic Starburst Impact Popups (BAM!/ZAP!/CRACK!/KO!)
    this.drawFloatingTexts(ctx, sim);
    if (sim.comicPopups.length > 0) {
      this.drawComicPopups(ctx, sim);
    }

    // Arena Shrinking Neon Storm Ring (Battle Royale Solo & Duo only)
    if (sim.mode === 'arena' && sim.arena.hasStorm) {
      this.drawArenaStorm(ctx, sim);
    }

    ctx.restore(); // End world-space transform

    // Layer 6: Dynamic Offscreen Night / Neon Blackout Lighting (cel-shaded deep navy + radial cutouts)
    if (sim.mode === 'city' && (dayNight.ambientDarkness > 0.02 || isBlackout)) {
      const darkAlpha = isBlackout ? 0.72 : Math.min(0.68, dayNight.ambientDarkness * 0.78);
      if (highGfx && typeof document !== 'undefined') {
        this.drawDynamicNightLighting(ctx, width, height, sim, camX, camY, worldScale, darkAlpha, isBlackout);
      } else {
        // Lightweight fallback tint for Low Graphics mode
        ctx.fillStyle = `rgba(11, 14, 34, ${darkAlpha * 0.72})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // Layer 7: Screen Effects — Low-HP Crimson Pulse (< 25% HP) & Super Activation Flash
    if (!sim.player.dead && sim.player.maxHp > 0 && sim.player.hp / sim.player.maxHp < 0.25) {
      const pulse = 0.22 + Math.sin(sim.time * 9) * 0.12;
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.34,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.68
      );
      grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
    if (sim.superFlashTimer > 0) {
      const fAlpha = Math.min(0.28, (sim.superFlashTimer / 0.22) * 0.26);
      ctx.fillStyle = `rgba(190, 255, 80, ${fAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    if (sim.cctvActive) {
      this.drawCctvOverlay(ctx, width, height, sim.time);
    }

    if (!opts.hideHudOverlays && opts.navTarget) {
      this.drawEdgeNavArrow(
        ctx,
        width,
        height,
        camX,
        camY,
        worldScale,
        sim.player.x,
        sim.player.y,
        opts.navTarget
      );
    }

    // Crisp Corner Minimap (clickable via React overlay in App.tsx)
    if (!opts.hideHudOverlays && !sim.cctvActive) {
      this.drawMinimap(ctx, width, height, sim, isNight);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 7000x7000 EXPANDABLE CITY GROUND, DISTRICTS, HIGHWAYS & FOUNTAIN GRAFFITI
  // --------------------------------------------------------------------------
  private drawCityGround(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    isNight: boolean,
    highGfx: boolean,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    // Base urban concrete backdrop (only paint visible frustum area!)
    const gx = Math.max(0, viewLeft - 80);
    const gy = Math.max(0, viewTop - 80);
    const gw = Math.min(CONFIG.WORLD_W, viewRight + 80) - gx;
    const gh = Math.min(CONFIG.WORLD_H, viewBottom + 80) - gy;
    ctx.fillStyle = isNight ? '#191f28' : '#29303b';
    ctx.fillRect(gx, gy, Math.max(0, gw), Math.max(0, gh));

    // Cached world-locked repeating CanvasPatterns (created ONCE per context for stable 60fps!)
    const asphaltPat = ASSETS.getPattern(ctx, 'tex_asphalt');
    const paversPat = ASSETS.getPattern(ctx, 'tex_pavers');
    const grassPat = ASSETS.getPattern(ctx, 'tex_grass');

    // Render District Zones (Frustum Culled) with comic grass/pavers repeating ground textures
    for (const d of CONFIG.DISTRICTS) {
      if (!isRectInFrustum(d.x, d.y, d.w, d.h, viewLeft, viewRight, viewTop, viewBottom, 120)) {
        continue;
      }
      const locked = d.minTier > sim.expansionTier;
      const isGrassZone =
        d.id === 'residential' || d.id === 'neon_hills_n' || d.id === 'neon_hills_e';
      const isPaverZone = d.id === 'plaza' || d.id === 'financial' || d.id === 'docks';

      if (!locked && isGrassZone && grassPat) {
        ctx.fillStyle = grassPat;
        ctx.fillRect(d.x, d.y, d.w, d.h);
        // Subtle Streets of Rage 4 atmospheric glaze (crisp day depth / deep indigo night)
        ctx.fillStyle = isNight ? 'rgba(10, 14, 30, 0.52)' : 'rgba(12, 18, 26, 0.16)';
        ctx.fillRect(d.x, d.y, d.w, d.h);
      } else if (!locked && isPaverZone && paversPat) {
        ctx.fillStyle = paversPat;
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = isNight ? 'rgba(10, 14, 32, 0.44)' : 'rgba(18, 22, 36, 0.14)';
        ctx.fillRect(d.x, d.y, d.w, d.h);
      } else {
        ctx.fillStyle = locked ? '#19141a' : isNight ? '#202630' : d.color;
        ctx.fillRect(d.x, d.y, d.w, d.h);
      }

      ctx.strokeStyle = locked ? 'rgba(239, 68, 68, 0.35)' : 'rgba(10, 11, 18, 0.65)';
      ctx.lineWidth = 3;
      ctx.strokeRect(d.x, d.y, d.w, d.h);

      // Subtle district watermark label painted on ground
      ctx.save();
      ctx.fillStyle = locked ? 'rgba(248, 113, 113, 0.35)' : 'rgba(248, 250, 252, 0.18)';
      ctx.font = '700 28px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.nameBg.toUpperCase(), d.x + d.w / 2, d.y + 68);
      ctx.restore();
    }

    // Main Arterial Roads connecting all 5 Base Districts & Expansion Sectors
    // Uses repeating comic asphalt texture (tex_asphalt) with clean dark road glaze & vector fallback
    const asphaltColor = isNight ? '#191e2e' : '#252b3b';
    const curbInk = '#0a0b12';
    const fillAsphaltRect = (rx: number, ry: number, rw: number, rh: number) => {
      if (asphaltPat) {
        ctx.fillStyle = asphaltPat;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.fillStyle = isNight ? 'rgba(10, 13, 28, 0.56)' : 'rgba(18, 22, 34, 0.34)';
        ctx.fillRect(rx, ry, rw, rh);
      } else {
        ctx.fillStyle = asphaltColor;
        ctx.fillRect(rx, ry, rw, rh);
      }
    };

    // North-South Central Boulevard
    fillAsphaltRect(3410, 0, 180, CONFIG.WORLD_H);
    // East-West Central Boulevard (West Industrial -> Plaza; stops cleanly before Residential House Plot #1!)
    fillAsphaltRect(0, 3410, 4440, 180);
    // Tier 2 North Highway (Operation 4 Highway Blockade!)
    fillAsphaltRect(1000, 460, 5200, 120);
    // Tier 3 West Old Airport Runway
    fillAsphaltRect(360, 1200, 360, 5200);

    // Inked concrete curb edge lines along arterial boulevards
    ctx.strokeStyle = curbInk;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(3410, 0); ctx.lineTo(3410, CONFIG.WORLD_H);
    ctx.moveTo(3590, 0); ctx.lineTo(3590, CONFIG.WORLD_H);
    ctx.moveTo(0, 3410); ctx.lineTo(4440, 3410);
    ctx.moveTo(0, 3590); ctx.lineTo(4440, 3590);
    ctx.stroke();

    // Dashed yellow center lines on arterial boulevards
    ctx.save();
    ctx.strokeStyle = isNight ? '#ca8a04' : '#eab308';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 24]);
    ctx.beginPath();
    ctx.moveTo(3500, 1020); ctx.lineTo(3500, 2845);
    ctx.moveTo(3500, 4115); ctx.lineTo(3500, 5980);
    ctx.moveTo(1020, 3500); ctx.lineTo(2545, 3500);
    ctx.stroke();
    ctx.restore();

    // Highway & Runway Markings (only if visible)
    if (viewTop < 680) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.setLineDash([36, 26]);
      ctx.beginPath();
      ctx.moveTo(1060, 520);
      ctx.lineTo(6150, 520);
      ctx.stroke();
      ctx.restore();
    }
    if (viewLeft < 860) {
      ctx.save();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.setLineDash([55, 40]);
      ctx.beginPath();
      ctx.moveTo(540, 1300);
      ctx.lineTo(540, 6280);
      ctx.stroke();
      ctx.restore();
    }

    // Central Square Times-Square Block (only render details if Plaza is in frustum!)
    if (isRectInFrustum(2420, 2660, 2180, 1680, viewLeft, viewRight, viewTop, viewBottom, 180)) {
      // Back Alley dark asphalt strip (north of Plaza)
      fillAsphaltRect(140 + OX, 120 + OY, 2120, 175);
      ctx.fillStyle = isNight ? 'rgba(8, 10, 22, 0.42)' : 'rgba(12, 16, 28, 0.25)';
      ctx.fillRect(140 + OX, 120 + OY, 2120, 175);
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(140 + OX, 120 + OY, 2120, 175);

      // Perimeter Metropolis Avenue (Times Square traffic loop)
      fillAsphaltRect(260 + OX, 295 + OY, 1880, 96);
      fillAsphaltRect(260 + OX, 1450 + OY, 1880, 96);
      fillAsphaltRect(260 + OX, 295 + OY, 118, 1250);
      fillAsphaltRect(2020 + OX, 295 + OY, 118, 1250);

      // Bold comic ink road border + inner pale sidewalk curb trim
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 3;
      ctx.strokeRect(260 + OX, 295 + OY, 1880, 1251);

      // Dashed yellow urban lane dividers
      ctx.save();
      ctx.strokeStyle = isNight ? '#ca8a04' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.setLineDash([26, 22]);
      ctx.beginPath();
      ctx.moveTo(320 + OX, 342 + OY);
      ctx.lineTo(2075 + OX, 342 + OY);
      ctx.lineTo(2075 + OX, 1500 + OY);
      ctx.lineTo(320 + OX, 1500 + OY);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Tire skid marks near avenue corners
      ctx.save();
      ctx.strokeStyle = 'rgba(8, 10, 20, 0.42)';
      ctx.lineWidth = 4;
      const skids: Array<[number, number, number, number]> = [
        [2010 + OX, 336 + OY, 2068 + OX, 376 + OY],
        [2064 + OX, 1435 + OY, 2024 + OX, 1495 + OY],
        [375 + OX, 1492 + OY, 326 + OX, 1455 + OY],
        [324 + OX, 396 + OY, 372 + OX, 344 + OY],
      ];
      for (const [x1, y1, x2, y2] of skids) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(x2, y1, x2, y2);
        ctx.stroke();
      }
      ctx.restore();

      // Central Modern Rectangular Times Square Plaza (repeating comic stone pavers texture or slate-blue fallback)
      const px = 382 + OX;
      const py = 395 + OY;
      const pw = 1634;
      const ph = 1052;
      if (paversPat) {
        ctx.fillStyle = paversPat;
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = isNight ? 'rgba(10, 14, 34, 0.36)' : 'rgba(20, 26, 42, 0.08)';
        ctx.fillRect(px, py, pw, ph);
      } else {
        ctx.fillStyle = isNight ? '#1e2436' : '#4a556b';
        ctx.fillRect(px, py, pw, ph);
      }

      // Thick comic ink sidewalk curb with crisp cel-shaded top/left bevel & deep navy shadow edge
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(px, py, pw, ph);
      ctx.strokeStyle = isNight ? 'rgba(56, 189, 248, 0.24)' : 'rgba(226, 232, 240, 0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 2, py + ph - 2);
      ctx.lineTo(px + 2, py + 2);
      ctx.lineTo(px + pw - 2, py + 2);
      ctx.stroke();

      // Vector paving grid & hand-inked cracks only when pavers texture is unavailable (keeps pavers crisp!)
      if (!paversPat) {
        ctx.strokeStyle = isNight ? 'rgba(99, 130, 196, 0.09)' : 'rgba(12, 16, 30, 0.22)';
        ctx.lineWidth = 1.2;
        for (let x = px; x <= px + pw; x += 80) {
          ctx.beginPath();
          ctx.moveTo(x, py);
          ctx.lineTo(x, py + ph);
          ctx.stroke();
        }
        for (let y = py; y <= py + ph; y += 80) {
          ctx.beginPath();
          ctx.moveTo(px, y);
          ctx.lineTo(px + pw, y);
          ctx.stroke();
        }

        ctx.save();
        ctx.strokeStyle = isNight ? '#0c0f1d' : '#1e2436';
        ctx.lineWidth = 1.8;
        const cracks: Array<[number, number, number]> = [
          [610 + OX, 720 + OY, 1], [1760 + OX, 740 + OY, -1],
          [690 + OX, 1110 + OY, 1], [1640 + OX, 1080 + OY, -1],
          [980 + OX, 700 + OY, 1], [1420 + OX, 1140 + OY, -1],
          [1040 + OX, 1050 + OY, 1], [1390 + OX, 735 + OY, -1],
        ];
        for (const [cx, cy, dir] of cracks) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + dir * 16, cy + 8);
          ctx.lineTo(cx + dir * 28, cy + 2);
          ctx.moveTo(cx + dir * 16, cy + 8);
          ctx.lineTo(cx + dir * 22, cy + 19);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Corner storm-drain grates on the avenue edges
      ctx.save();
      const grates: Array<[number, number]> = [
        [430 + OX, 386 + OY], [1930 + OX, 386 + OY],
        [430 + OX, 1456 + OY], [1930 + OX, 1456 + OY],
      ];
      for (const [gx2, gy2] of grates) {
        ctx.fillStyle = '#0f1320';
        ctx.fillRect(gx2, gy2, 26, 12);
        ctx.strokeStyle = '#0a0b12';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx2, gy2, 26, 12);
        ctx.strokeStyle = '#475569';
        for (let s = 4; s < 24; s += 5) {
          ctx.beginPath();
          ctx.moveTo(gx2 + s, gy2 + 2);
          ctx.lineTo(gx2 + s, gy2 + 10);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Wide pedestrian walkways radiating from the central fountain (subtle lit stone strips over pavers)
      if (paversPat) {
        ctx.fillStyle = isNight ? 'rgba(56, 189, 248, 0.08)' : 'rgba(226, 232, 240, 0.14)';
      } else {
        ctx.fillStyle = isNight ? '#283047' : '#64728b';
      }
      ctx.fillRect(1120 + OX, py + 2, 160, ph - 4);
      ctx.fillRect(px + 2, 865 + OY, pw - 4, 150);
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(1120 + OX, py + 2, 160, ph - 4);
      ctx.strokeRect(px + 2, 865 + OY, pw - 4, 150);

      // Crisp inked Zebra Crosswalks
      ctx.fillStyle = isNight ? '#cbd5e1' : '#f1f5f9';
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(1134 + OX + i * 24, 305 + OY, 14, 76);
        ctx.strokeRect(1134 + OX + i * 24, 305 + OY, 14, 76);
        ctx.fillRect(1134 + OX + i * 24, 1460 + OY, 14, 76);
        ctx.strokeRect(1134 + OX + i * 24, 1460 + OY, 14, 76);
        ctx.fillRect(272 + OX, 878 + OY + i * 22, 92, 12);
        ctx.strokeRect(272 + OX, 878 + OY + i * 22, 92, 12);
        ctx.fillRect(2034 + OX, 878 + OY + i * 22, 92, 12);
        ctx.strokeRect(2034 + OX, 878 + OY + i * 22, 92, 12);
      }

      // Dark recessed plaza medallion beneath the central stone fountain + SHAMABOND Graffiti
      if (ASSETS.hasSprite('bld_fountain')) {
        // Soft ground contact shadow & subtle neon night halo beneath the 2D comic fountain artwork
        ctx.save();
        if (highGfx) {
          ctx.fillStyle = isNight ? 'rgba(34, 197, 94, 0.22)' : 'rgba(10, 14, 22, 0.34)';
          ctx.beginPath();
          ctx.ellipse(CONFIG.FOUNTAIN_X, CONFIG.FOUNTAIN_Y + 14, 178, 152, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = '#151921';
        ctx.strokeStyle = isNight ? '#4ade80' : '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(CONFIG.FOUNTAIN_X, CONFIG.FOUNTAIN_Y, 210, 150, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(CONFIG.FOUNTAIN_X, CONFIG.FOUNTAIN_Y);
        const splatters = [
          [-168, -32, 9], [-134, 62, 7], [156, -40, 10], [164, 48, 8],
          [-74, -92, 6], [84, 96, 7], [-178, 12, 5], [182, -4, 6],
        ];
        ctx.fillStyle = isNight ? '#a3ff12' : '#84cc16';
        for (const [sx, sy, sr] of splatters) {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = '900 38px "Russo One", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const grad = ctx.createLinearGradient(0, -24, 0, 24);
        grad.addColorStop(0, '#ccff33');
        grad.addColorStop(0.55, '#32e85b');
        grad.addColorStop(1, '#047857');

        ctx.fillStyle = '#070a0e';
        ctx.fillText('SHAMABOND', 3, 5);
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 5;
        ctx.strokeText('SHAMABOND', 0, 0);
        ctx.fillText('SHAMABOND', 0, 0);

        // Unobstructed front apron street tag
        ctx.font = '900 28px "Russo One", sans-serif';
        ctx.fillStyle = '#070a0e';
        ctx.fillText('SHAMABOND', 3, 106);
        ctx.fillStyle = grad;
        ctx.lineWidth = 4;
        ctx.strokeText('SHAMABOND', 0, 103);
        ctx.fillText('SHAMABOND', 0, 103);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(-86, 94, 24, 2.5);
        ctx.fillRect(-14, 94, 34, 2.5);
        ctx.fillRect(56, 94, 22, 2.5);
        ctx.restore();
        ctx.restore();
      }

      // Night Graffiti Tagging Walls
      for (const wall of sim.graffitiWalls) {
        ctx.save();
        ctx.fillStyle = '#272e3a';
        ctx.strokeStyle = '#14181f';
        ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
        ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
        ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);

        if (wall.tagged) {
          ctx.fillStyle = '#a3ff12';
          ctx.font = '700 13px "Russo One", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SHAMABOND', wall.x + wall.w / 2, wall.y + wall.h / 2 + 4);
        } else if (isNight) {
          ctx.strokeStyle = '#a3ff12';
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(wall.x - 3, wall.y - 3, wall.w + 6, wall.h + 6);
          ctx.setLineDash([]);
          if (wall.progress > 0) {
            ctx.fillStyle = '#a3ff12';
            ctx.fillRect(wall.x, wall.y - 10, wall.w * wall.progress, 5);
          }
        }
        ctx.restore();
      }

      // Streetlamps around the plaza
      const lamps = [
        [430 + OX, 680 + OY], [780 + OX, 680 + OY], [1610 + OX, 680 + OY], [1960 + OX, 680 + OY],
        [430 + OX, 1140 + OY], [780 + OX, 1140 + OY], [1610 + OX, 1140 + OY], [1960 + OX, 1140 + OY],
      ];
      for (const [lx, ly] of lamps) {
        if (isNight && highGfx) {
          ctx.fillStyle = 'rgba(163, 255, 18, 0.11)';
          ctx.beginPath();
          ctx.arc(lx, ly, 66, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(163, 255, 18, 0.16)';
          ctx.beginPath();
          ctx.arc(lx, ly, 32, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#0b0e13';
        ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
        ctx.fillRect(lx - 3, ly - 32, 6, 32);
        ctx.strokeRect(lx - 3, ly - 32, 6, 32);
        ctx.fillStyle = isNight ? '#a3ff12' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(lx, ly - 34, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Validated Road-Only Hoverboard Turbo Lanes across the entire city road network (frustum culled, NEVER over buildings/houses!)
    this.drawHoverboardTurboLanes(ctx, sim, isNight, viewLeft, viewRight, viewTop, viewBottom);
  }

  // --------------------------------------------------------------------------
  // NEON-RED HOLOGRAM EXPANSION BARRIERS (11+ / 21+ PLAYERS)
  // --------------------------------------------------------------------------
  private drawHologramBarriers(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    const pulse = 0.6 + Math.sin(sim.time * 5) * 0.25;

    const drawHorizontalWall = (y: number, minX: number, maxX: number, labelBg: string) => {
      if (y < viewTop - 160 || y > viewBottom + 160) return;
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.24})`;
      ctx.fillRect(minX, y - 28, maxX - minX, 34);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
      ctx.setLineDash([18, 12]);
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(minX, y - 18);
      ctx.lineTo(maxX, y - 18);
      ctx.stroke();
      ctx.setLineDash([]);

      // Repeating warning signposts along visible section
      const startSign = Math.max(minX + 260, Math.floor(viewLeft / 520) * 520);
      const endSign = Math.min(maxX - 260, viewRight + 260);
      ctx.font = '700 13px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let x = startSign; x <= endSign; x += 520) {
        ctx.fillStyle = 'rgba(20, 8, 12, 0.92)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(x - 195, y - 42, 390, 26);
        ctx.strokeRect(x - 195, y - 42, 390, 26);
        ctx.fillStyle = '#fecaca';
        ctx.fillText(labelBg, x, y - 29);
      }
      ctx.restore();
    };

    const drawVerticalWall = (x: number, minY: number, maxY: number, labelBg: string) => {
      if (x < viewLeft - 220 || x > viewRight + 220) return;
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.24})`;
      ctx.fillRect(x - 16, minY, 32, maxY - minY);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
      ctx.stroke();

      const startSign = Math.max(minY + 260, Math.floor(viewTop / 520) * 520);
      const endSign = Math.min(maxY - 260, viewBottom + 260);
      ctx.font = '700 12px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = startSign; y <= endSign; y += 520) {
        ctx.fillStyle = 'rgba(20, 8, 12, 0.92)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(x - 180, y - 14, 360, 26);
        ctx.strokeRect(x - 180, y - 14, 360, 26);
        ctx.fillStyle = '#fecaca';
        ctx.fillText(labelBg, x, y - 1);
      }
      ctx.restore();
    };

    // Tier 2 Lock: North (y=1000) & East (x=6000)
    if (sim.expansionTier < 2) {
      drawHorizontalWall(CONFIG.BASE_MIN, CONFIG.BASE_MIN, CONFIG.BASE_MAX, 'ЗОНАТА СЕ ОТКЛЮЧВА ПРИ 11+ ИГРАЧИ');
      drawVerticalWall(CONFIG.BASE_MAX, CONFIG.BASE_MIN, CONFIG.BASE_MAX, 'ЗОНАТА СЕ ОТКЛЮЧВА ПРИ 11+ ИГРАЧИ');
    }
    // Tier 3 Lock: West (x=1000) & South (y=6000)
    if (sim.expansionTier < 3) {
      drawVerticalWall(CONFIG.BASE_MIN, 0, CONFIG.WORLD_H, 'ЗОНАТА СЕ ОТКЛЮЧВА ПРИ 21+ ИГРАЧИ');
      drawHorizontalWall(CONFIG.BASE_MAX, CONFIG.BASE_MIN, CONFIG.WORLD_W, 'ЗОНАТА СЕ ОТКЛЮЧВА ПРИ 21+ ИГРАЧИ');
    }
  }

  private drawCentralFountain(
    ctx: CanvasRenderingContext2D,
    time: number,
    isNight: boolean,
    highGfx: boolean
  ): void {
    const sprite = ASSETS.getSprite('bld_fountain');
    const fx = CONFIG.FOUNTAIN_X;
    const fy = CONFIG.FOUNTAIN_Y;

    if (sprite) {
      const targetW = 340;
      const ratio = sprite.width > 0 ? sprite.height / sprite.width : 1;
      const targetH = targetW * ratio;
      const left = fx - targetW / 2;
      const top = fy - targetH * 0.52;

      ctx.save();
      ctx.drawImage(sprite, left, top, targetW, targetH);

      // 1. Living Octagonal Pool Water Shimmer, Caustic Waves & Splash Ripples
      const poolCx = fx;
      const poolCy = top + targetH * 0.44;
      const poolRx = targetW * 0.305;
      const poolRy = targetH * 0.165;

      ctx.save();
      // Clip strictly inside the glowing green octagonal basin
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + Math.PI / 8;
        const px = poolCx + Math.cos(ang) * poolRx;
        const py = poolCy + Math.sin(ang) * poolRy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // Undulating translucent liquid caustic waves moving across the green water
      const wavePulse = isNight ? 0.24 : 0.16;
      for (let w = 0; w < 5; w++) {
        const wy = poolCy - poolRy * 0.65 + ((w * 0.34 + time * 0.22) % 1.45) * poolRy;
        const shiftX = Math.sin(time * 2.4 + w * 1.3) * 18;
        ctx.strokeStyle = `rgba(180, 255, 195, ${wavePulse * (0.6 + 0.4 * Math.sin(time * 3 + w))})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(poolCx - poolRx * 0.85 + shiftX, wy);
        ctx.quadraticCurveTo(poolCx + shiftX * 0.5, wy + Math.sin(time * 3.8 + w) * 7, poolCx + poolRx * 0.85 + shiftX, wy - 2);
        ctx.stroke();
      }

      // 5 Exact Spout Impact Splash Ripples expanding concentrically across the water surface
      const impactPoints: Array<[number, number, number]> = [
        [fx - targetW * 0.175, top + targetH * 0.38, 0.0],
        [fx - targetW * 0.135, top + targetH * 0.43, 0.22],
        [fx + targetW * 0.0, top + targetH * 0.475, 0.45],
        [fx + targetW * 0.125, top + targetH * 0.43, 0.68],
        [fx + targetW * 0.17, top + targetH * 0.375, 0.85],
      ];
      for (const [ix, iy, phaseOff] of impactPoints) {
        const p1 = (time * 0.95 + phaseOff) % 1;
        const p2 = (time * 0.95 + phaseOff + 0.5) % 1;
        for (const p of [p1, p2]) {
          const rx = 5 + p * 26;
          const ry = rx * 0.56;
          ctx.strokeStyle = `rgba(220, 255, 228, ${(1 - p) * (isNight ? 0.72 : 0.56)})`;
          ctx.lineWidth = 1.8 * (1 - p * 0.5);
          ctx.beginPath();
          ctx.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore(); // end basin clip

      // 2. Continuously Flowing Vertical & Arched Waterfall Streams (Top Tier -> Mid Bowl -> Pool)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      const drawFlowingStream = (
        x0: number,
        y0: number,
        cx: number,
        cy: number,
        x1: number,
        y1: number,
        width: number,
        phase: number
      ) => {
        // Soft glowing core stream pulse
        const glowAlpha = (isNight ? 0.34 : 0.24) + Math.sin(time * 9 + phase) * 0.07;
        ctx.strokeStyle = `rgba(134, 255, 168, ${glowAlpha})`;
        ctx.lineWidth = width + 2.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();

        // Fast downward-scrolling bright white/neon water foam streaks along the exact curve
        const streakCount = 4;
        for (let s = 0; s < streakCount; s++) {
          const t0 = (time * 1.9 + phase + s / streakCount) % 1;
          const t1 = Math.min(1, t0 + 0.16);
          const pt = (t: number) => {
            const mt = 1 - t;
            return {
              x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
              y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
            };
          };
          const a = pt(t0);
          const b = pt(t1);
          ctx.strokeStyle = `rgba(236, 255, 240, ${0.72 * (1 - Math.abs(t0 - 0.5))})`;
          ctx.lineWidth = width * 0.72;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        // Bubbling white-green splash crown right where the stream lands
        const splashR = 3.2 + Math.sin(time * 14 + phase * 3) * 1.4;
        ctx.fillStyle = 'rgba(230, 255, 236, 0.78)';
        ctx.beginPath();
        ctx.ellipse(x1, y1, splashR * 1.7, splashR * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
      };

      // Top tier cascades into middle bowl
      drawFlowingStream(fx - 14, top + targetH * 0.14, fx - 18, top + targetH * 0.19, fx - 16, top + targetH * 0.24, 3.0, 0.1);
      drawFlowingStream(fx, top + targetH * 0.145, fx, top + targetH * 0.2, fx, top + targetH * 0.255, 3.4, 0.4);
      drawFlowingStream(fx + 14, top + targetH * 0.14, fx + 18, top + targetH * 0.19, fx + 16, top + targetH * 0.24, 3.0, 0.7);

      // Middle bowl spouts pouring down into the octagonal pool
      drawFlowingStream(fx - 46, top + targetH * 0.23, fx - 57, top + targetH * 0.29, fx - targetW * 0.175, top + targetH * 0.38, 3.2, 0.2);
      drawFlowingStream(fx - 34, top + targetH * 0.275, fx - 44, top + targetH * 0.34, fx - targetW * 0.135, top + targetH * 0.43, 3.8, 0.55);
      drawFlowingStream(fx, top + targetH * 0.305, fx, top + targetH * 0.39, fx, top + targetH * 0.475, 4.2, 0.85);
      drawFlowingStream(fx + 32, top + targetH * 0.275, fx + 41, top + targetH * 0.34, fx + targetW * 0.125, top + targetH * 0.43, 3.8, 0.35);
      drawFlowingStream(fx + 46, top + targetH * 0.23, fx + 56, top + targetH * 0.29, fx + targetW * 0.17, top + targetH * 0.375, 3.2, 0.72);

      // 3. Rising Neon Mist & Bioluminescent Spray Particles (High graphics)
      if (highGfx) {
        // Subtle pulsing neon water glow over the top bowl & front SHAMABOND graffiti
        const neonPulse = (isNight ? 0.16 : 0.08) + Math.sin(time * 3.2) * 0.04;
        ctx.fillStyle = `rgba(163, 255, 18, ${neonPulse})`;
        ctx.beginPath();
        ctx.ellipse(fx, top + targetH * 0.23, 38, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(fx, top + targetH * 0.79, 108, 24, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 12; i++) {
          const life = (time * 0.7 + i * 0.29) % 1;
          const angle = i * 1.17 + time * 0.4;
          const spread = (i % 3 === 0 ? 22 : 58) + Math.sin(time * 2 + i) * 10;
          const dx = Math.cos(angle) * spread;
          const baseY = i % 3 === 0 ? top + targetH * 0.23 : top + targetH * 0.42;
          const dy = baseY - life * 26;
          const alpha = Math.sin(life * Math.PI) * (isNight ? 0.85 : 0.65);
          ctx.fillStyle = i % 2 === 0 ? `rgba(220, 255, 228, ${alpha})` : `rgba(163, 255, 18, ${alpha})`;
          ctx.beginPath();
          ctx.arc(fx + dx, dy, 1.8 + (1 - life) * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.restore();
      return;
    }

    ctx.save();
    ctx.fillStyle = isNight ? 'rgba(34, 197, 94, 0.36)' : 'rgba(74, 222, 128, 0.28)';
    ctx.beginPath();
    ctx.ellipse(fx, fy - 2, 92, 58, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 96, 60, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = isNight ? '#475569' : '#7b8798';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 96, 60, 0, 0, Math.PI * 2);
    ctx.stroke();

    const r1 = 18 + ((time * 28) % 62);
    const r2 = 18 + (((time + 1.1) * 28) % 62);
    ctx.strokeStyle = isNight ? 'rgba(184, 255, 44, 0.88)' : 'rgba(220, 252, 231, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(fx, fy - 2, r1, r1 * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(fx, fy - 2, r2, r2 * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.beginPath();
    ctx.ellipse(fx, fy - 22, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const jetH = 26 + Math.sin(time * 8) * 5;
    ctx.fillStyle = '#a3ff12';
    ctx.beginPath();
    ctx.ellipse(fx, fy - 26 - jetH * 0.5, 8, jetH * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (highGfx) {
      for (let i = 0; i < 6; i++) {
        const a = time * 2.5 + (i * Math.PI) / 3;
        const dx = Math.cos(a) * 26;
        const dy = Math.sin(a) * 14 - 24 - Math.abs(Math.sin(time * 5 + i)) * 12;
        ctx.fillStyle = '#dcfce7';
        ctx.beginPath();
        ctx.arc(fx + dx, fy + dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 2.5D BUILDINGS, PLAYER HOUSE & AI NEIGHBOR HOUSE PLOTS (#2..#34)
  // --------------------------------------------------------------------------
  public drawPlayerHouse(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    stage: number,
    time = 0,
    options?: PlayerHouseRenderOptions
  ): void {
    drawPlayerHouse(ctx, x, y, stage, time, options);
  }

  private drawBuilding(
    ctx: CanvasRenderingContext2D,
    b: BuildingDef,
    house: HouseState,
    sim: CitySimulation,
    isNight: boolean,
    highGfx: boolean
  ): void {
    // Player House: Procedural 2.5D Streets-of-Rage-4 renderer covering all 20 stages
    // Fixed bottom-center base anchor (houseAnchorX, houseAnchorY) => ZERO SHIFT across stages
    if (b.id === 'house') {
      const houseAnchorX = b.x + b.w * 0.5;
      const houseAnchorY = b.y + b.h;
      this.drawPlayerHouse(ctx, houseAnchorX, houseAnchorY, house.stage, sim.time, {
        isNight,
        highGfx,
        styles: house.styles,
      });

      // Floating comic Owner / Stage sign positioned cleanly above current roofline
      const spec = getPlayerHouseStageSpec(house.stage);
      const signW = 248;
      const signX = houseAnchorX - signW * 0.5;
      const signY = houseAnchorY - spec.exteriorRoofTopOffset - 38;
      const isNear = sim.nearbyBuilding?.id === 'house';
      ctx.save();
      ctx.fillStyle = '#05060b';
      ctx.fillRect(signX + 4, signY + 4, signW, 25);
      ctx.fillStyle = 'rgba(17, 21, 36, 0.95)';
      ctx.fillRect(signX, signY, signW, 25);
      ctx.strokeStyle = house.stage >= 14 ? '#39ff14' : '#a3ff12';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(signX, signY, signW, 25);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#1 ${SOCIAL.getDisplayTag()} · ЕТАП ${house.stage}/20`, houseAnchorX, signY + 13);

      // Interactive Entry Ring (collision & interaction zone preserved untouched)
      ctx.strokeStyle = isNear ? '#39ff14' : '#a3ff12';
      ctx.lineWidth = isNear ? 3.4 : 2;
      ctx.beginPath();
      ctx.ellipse(b.interactX, b.interactY, 28, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 2D Comic Building Sprite Renderer (True Aspect Ratio, Feet/Base Anchor Y-Sorting, Zero Stretching)
    const sprite = ASSETS.getSprite(b.spriteKey);
    if (sprite) {
      ctx.save();
      const aspect = sprite.width > 0 ? sprite.height / sprite.width : 1;
      const widthScale =
        b.id === 'neon_tower'
          ? 1.06
          : b.id === 'portal'
          ? 1.12
          : b.id === 'metro_center' || b.id === 'metro_neon_hills' || b.id === 'metro_airport'
          ? 1.18
          : b.id === 'op_hq' || b.id === 'orders_board' || b.id === 'courier_center'
          ? 1.14
          : 1.16;
      const bottomPad = b.id === 'portal' ? 10 : 16;
      const drawW = b.w * widthScale;
      const drawH = drawW * aspect;
      const baseCx = b.x + b.w * 0.5;
      const baseBottomY = b.y + b.h + bottomPad;
      const drawX = baseCx - drawW * 0.5;
      const drawY = baseBottomY - drawH;

      const near = sim.nearbyBuilding?.id === b.id;

      // Ground contact shadow ellipse anchored strictly under building footprint
      if (highGfx) {
        ctx.fillStyle = isNight ? 'rgba(6, 8, 22, 0.56)' : 'rgba(12, 16, 36, 0.36)';
        ctx.beginPath();
        ctx.ellipse(baseCx + 6, b.y + b.h - 4, drawW * 0.45, Math.max(24, b.h * 0.34), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground-painted interactive [E] zone ring (always beneath building geometry so it never clips over arches/roofs)
      ctx.strokeStyle = near ? '#a3ff12' : 'rgba(255,255,255,0.34)';
      ctx.lineWidth = near ? 3.4 : 2;
      ctx.beginPath();
      ctx.ellipse(b.interactX, b.interactY, 26, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle Neon Night ambient glow behind glowing cyber buildings
      if (
        isNight &&
        highGfx &&
        (b.id === 'portal' ||
          b.id === 'neon_tower' ||
          b.id === 'bank' ||
          b.id === 'op_hq' ||
          b.id === 'orders_board' ||
          b.id === 'courier_center' ||
          b.id === 'metro_center' ||
          b.id === 'metro_neon_hills' ||
          b.id === 'metro_airport')
      ) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle =
          b.id === 'portal' || b.id.startsWith('metro_')
            ? 'rgba(34, 211, 238, 0.16)'
            : b.id === 'op_hq'
            ? 'rgba(249, 115, 22, 0.15)'
            : b.id === 'orders_board' || b.id === 'courier_center'
            ? 'rgba(250, 204, 21, 0.14)'
            : 'rgba(163, 255, 18, 0.14)';
        ctx.beginPath();
        ctx.ellipse(baseCx, b.y + b.h * 0.55, drawW * 0.52, drawH * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw crisp pre-cached 2D comic sprite (transparent outer background)
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);

      // Living animated energy pulse inside Battle Portal vortex
      if (b.id === 'portal') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const vortexCx = baseCx + drawW * 0.03;
        const vortexCy = drawY + drawH * 0.47;
        const pulse = 0.2 + Math.sin(sim.time * 5.2) * 0.1;
        ctx.strokeStyle = `rgba(163, 255, 18, ${pulse + 0.25})`;
        ctx.lineWidth = 2.5;
        const r = drawW * (0.14 + ((sim.time * 0.35) % 0.12));
        ctx.beginPath();
        ctx.ellipse(vortexCx, vortexCy, r, r * 1.08, sim.time * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Crisp Streets of Rage 4 Comic Nameplate anchored cleanly above the sprite
      const signW = Math.min(Math.max(150, b.w - 16), 210);
      const signX = baseCx - signW * 0.5;
      const signY = b.id === 'neon_tower' ? drawY + 26 : drawY - 12;
      ctx.fillStyle = '#05060b';
      ctx.fillRect(signX + 4, signY + 4, signW, 25);
      ctx.fillStyle = 'rgba(17, 21, 36, 0.94)';
      ctx.fillRect(signX, signY, signW, 25);
      ctx.strokeStyle = near ? '#a3ff12' : isNight ? b.accentColor : '#0a0b12';
      ctx.lineWidth = near ? 3 : 2.6;
      ctx.strokeRect(signX, signY, signW, 25);

      ctx.fillStyle = near ? '#a3ff12' : isNight ? b.accentColor : '#f8fafc';
      ctx.font = '700 12px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.shortNameBg.toUpperCase(), baseCx, signY + 13);

      ctx.restore();
      return;
    }

    ctx.save();
    const facadeTop = b.y + b.h - b.facadeH;
    const roofTop = b.y - b.facadeH * 0.45;
    const roofH = b.h - b.facadeH * 0.55;

    // Streets of Rage 4 angled deep navy-purple cast ground shadow
    if (highGfx) {
      ctx.fillStyle = isNight ? 'rgba(6, 8, 22, 0.62)' : 'rgba(14, 18, 42, 0.42)';
      ctx.beginPath();
      ctx.moveTo(b.x + 12, b.y + b.h);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.lineTo(b.x + b.w + 26, b.y + b.h + 18);
      ctx.lineTo(b.x + b.w + 26, b.y + 18);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + 12, b.y + b.h);
      ctx.closePath();
      ctx.fill();
    }

    const near = sim.nearbyBuilding?.id === b.id;
    // Ground-painted interactive [E] zone ring beneath vector building geometry
    ctx.strokeStyle = near ? '#a3ff12' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = near ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.ellipse(b.interactX, b.interactY, 26, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Main Facade with thick #0a0a0f comic ink border
    ctx.fillStyle = b.wallColor;
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2.8;
    ctx.fillRect(b.x, facadeTop, b.w, b.facadeH);

    // Hard 2-tone cel-shading shadow band (deep indigo-purple shadow on right & under roof eave)
    ctx.fillStyle = isNight ? 'rgba(10, 12, 34, 0.46)' : 'rgba(20, 22, 52, 0.28)';
    ctx.fillRect(b.x + b.w * 0.68, facadeTop, b.w * 0.32, b.facadeH);
    ctx.fillRect(b.x, facadeTop, b.w, 10);

    // Crisp left sunlit / night-cyan comic rim highlight along facade edge
    ctx.fillStyle = isNight ? 'rgba(34, 211, 238, 0.26)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(b.x + 2, facadeTop + 2, 6, b.facadeH - 4);
    ctx.strokeRect(b.x, facadeTop, b.w, b.facadeH);

    // 2.5D Isometric Roof with cel-shaded bevel & AC unit detail
    ctx.fillStyle = b.roofColor;
    ctx.fillRect(b.x, roofTop, b.w, roofH);
    ctx.fillStyle = isNight ? 'rgba(10, 12, 34, 0.38)' : 'rgba(18, 22, 48, 0.22)';
    ctx.fillRect(b.x + b.w * 0.62, roofTop, b.w * 0.38, roofH);
    ctx.fillStyle = isNight ? 'rgba(163, 255, 18, 0.16)' : 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(b.x + 3, roofTop + 3, b.w - 6, 5);
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(b.x, roofTop, b.w, roofH);

    // Rooftop comic AC unit / skylight prop for urban silhouette depth
    if (b.w >= 170 && roofH >= 38) {
      const acX = b.x + b.w - 44;
      const acY = roofTop + 12;
      ctx.fillStyle = 'rgba(10, 12, 32, 0.42)';
      ctx.fillRect(acX + 5, acY + 5, 28, 18);
      ctx.fillStyle = '#334155';
      ctx.fillRect(acX, acY, 28, 18);
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2;
      ctx.strokeRect(acX, acY, 28, 18);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(acX + 4, acY + 4, 20, 4);
      ctx.fillRect(acX + 4, acY + 10, 20, 4);
    }

    // Night Neon Cyan / Lime Rim Highlight on Roof Cornice (Streets of Rage 4 night pop!)
    if (isNight) {
      ctx.strokeStyle = b.id === 'portal' || b.id === 'police_station' ? '#22d3ee' : '#a3ff12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 2, facadeTop - 1);
      ctx.lineTo(b.x + b.w - 2, facadeTop - 1);
      ctx.stroke();
    }

    // Bold comic accent cornice stripe
    ctx.fillStyle = b.accentColor;
    ctx.fillRect(b.x + 6, facadeTop - 6, b.w - 12, 7);
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x + 6, facadeTop - 6, b.w - 12, 7);

    // Cel-shaded comic windows with diagonal glass reflection slashes
    const winCount = Math.max(2, Math.floor((b.w - 40) / 48));
    for (let i = 0; i < winCount; i++) {
      const wx = b.x + 22 + i * ((b.w - 44) / winCount);
      const wy = facadeTop + 14;
      ctx.fillStyle = isNight ? (b.id === 'neon_tower' ? '#4ade80' : '#fde68a') : '#1e293b';
      ctx.fillRect(wx, wy, 26, 22);
      // Diagonal comic glass glare
      ctx.fillStyle = isNight ? 'rgba(255,255,255,0.45)' : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + 20);
      ctx.lineTo(wx + 12, wy + 2);
      ctx.lineTo(wx + 17, wy + 2);
      ctx.lineTo(wx + 9, wy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 26, 22);
    }

    const doorW = b.id === 'portal' ? 68 : 38;
    const doorH = b.id === 'portal' ? 54 : 36;
    const doorX = b.x + b.w / 2 - doorW / 2;
    const doorY = b.y + b.h - doorH;
    if (b.id === 'portal') {
      const pulse = 0.75 + Math.sin(sim.time * 4) * 0.25;
      ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, doorY + doorH / 2, 34, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#083344';
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, doorY + doorH / 2, 18, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a3ff12';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0d101b';
      ctx.fillRect(doorX, doorY, doorW, doorH);
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(doorX, doorY, doorW, doorH);
      ctx.fillStyle = b.accentColor;
      ctx.fillRect(doorX + doorW - 9, doorY + doorH * 0.48, 4, 6);
    }

    // Roof Billboard Sign with hard comic offset drop shadow
    const signW = Math.min(b.w - 10, 196);
    const signX = b.x + b.w / 2 - signW / 2;
    const signY = roofTop - 26;
    ctx.fillStyle = '#05060a';
    ctx.fillRect(signX + 4, signY + 4, signW, 25);
    ctx.fillStyle = '#111524';
    ctx.fillRect(signX, signY, signW, 25);
    ctx.strokeStyle = near ? '#a3ff12' : isNight ? b.accentColor : '#0a0b12';
    ctx.lineWidth = near ? 3 : 2.6;
    ctx.strokeRect(signX, signY, signW, 25);

    ctx.fillStyle = near ? '#a3ff12' : isNight ? b.accentColor : '#f8fafc';
    ctx.font = '700 12px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.shortNameBg.toUpperCase(), b.x + b.w / 2, signY + 13);

    ctx.restore();
  }

  private drawAiHousePlot(
    ctx: CanvasRenderingContext2D,
    plot: HousePlotDef,
    isNear: boolean,
    time: number,
    isNight: boolean,
    highGfx: boolean
  ): void {
    const stage = Math.max(3, Math.min(20, Math.floor(plot.stage)));
    const houseAnchorX = plot.x + plot.w * 0.5;
    const houseAnchorY = plot.y + plot.h;

    // Render EVERY neighbor house using the new 2.5D Streets-of-Rage-4 procedural house renderer + exact plot field
    this.drawPlayerHouse(ctx, houseAnchorX, houseAnchorY, stage, time, {
      isNight,
      highGfx,
      styles: plot.styles,
    });

    const spec = getPlayerHouseStageSpec(stage);
    const label = plot.isPartyFriend
      ? `★ #${plot.plotNumber} ${plot.ownerNameBg} · 🏆 ${plot.ownerTrophies}`
      : `#${plot.plotNumber} ${plot.ownerNameBg} · 🏆 ${plot.ownerTrophies}`;
    const ringColor = plot.isPartyFriend ? '#2dd4bf' : '#38bdf8';

    const signW = 248;
    const signX = houseAnchorX - signW * 0.5;
    const signY = houseAnchorY - spec.exteriorRoofTopOffset - 38;

    ctx.save();
    // Comic offset drop shadow + nameplate above roofline
    ctx.fillStyle = '#05060b';
    ctx.fillRect(signX + 4, signY + 4, signW, 25);
    ctx.fillStyle = 'rgba(17, 21, 36, 0.95)';
    ctx.fillRect(signX, signY, signW, 25);
    ctx.strokeStyle = isNear ? '#39ff14' : ringColor;
    ctx.lineWidth = isNear ? 2.8 : 2.2;
    ctx.strokeRect(signX, signY, signW, 25);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10.5px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, houseAnchorX, signY + 13);

    // Interactive front-porch entry ring outside the solid plot perimeter
    ctx.strokeStyle = isNear ? '#39ff14' : ringColor;
    ctx.lineWidth = isNear ? 3.4 : 2;
    ctx.beginPath();
    ctx.ellipse(plot.interactX, plot.interactY, 26, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawHouseStructure(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    interactX: number,
    interactY: number,
    st: number,
    styles: HouseState['styles'],
    bannerText: string,
    ringColor: string,
    isNear: boolean,
    isNight: boolean,
    highGfx: boolean
  ): void {
    ctx.save();

    // PNG Art Pipeline hook: house_stage_0 .. house_stage_20 (Feet/Base Center Anchored, True Aspect Ratio)
    const stageSprite = ASSETS.getSprite(`house_stage_${st}`);
    if (stageSprite) {
      // Subtle grounded yard plot outline beneath the house sprite
      const grassPat = ASSETS.getPattern(ctx, 'tex_grass');
      if (grassPat) {
        ctx.fillStyle = grassPat;
        ctx.fillRect(bx - 16, by - 14, bw + 32, bh + 24);
        ctx.fillStyle = isNight ? 'rgba(10, 14, 30, 0.54)' : 'rgba(14, 20, 28, 0.22)';
        ctx.fillRect(bx - 16, by - 14, bw + 32, bh + 24);
      } else {
        ctx.fillStyle = st >= 10 ? '#27352c' : '#2d333b';
        ctx.fillRect(bx - 16, by - 14, bw + 32, bh + 24);
      }
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(bx - 16, by - 14, bw + 32, bh + 24);

      const aspect = stageSprite.width > 0 ? stageSprite.height / stageSprite.width : 1;
      const spriteW = bw * 1.02;
      const spriteH = spriteW * aspect;
      const baseCx = bx + bw * 0.5;
      const drawX = baseCx - spriteW * 0.5;
      const drawY = by + bh - spriteH + 16;

      if (highGfx) {
        ctx.fillStyle = isNight ? 'rgba(6, 8, 22, 0.55)' : 'rgba(12, 16, 36, 0.36)';
        ctx.beginPath();
        ctx.ellipse(baseCx + 6, by + bh - 4, spriteW * 0.44, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.drawImage(stageSprite, drawX, drawY, spriteW, spriteH);

      const signW = 248;
      const signX = baseCx - signW * 0.5;
      const signY = drawY - 12;
      ctx.fillStyle = '#05060b';
      ctx.fillRect(signX + 4, signY + 4, signW, 25);
      ctx.fillStyle = 'rgba(17, 21, 36, 0.95)';
      ctx.fillRect(signX, signY, signW, 25);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(signX, signY, signW, 25);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bannerText, baseCx, signY + 13);

      ctx.strokeStyle = isNear ? '#a3ff12' : ringColor;
      ctx.lineWidth = isNear ? 3.4 : 2;
      ctx.beginPath();
      ctx.ellipse(interactX, interactY, 28, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Plot yard ground
    ctx.fillStyle = st >= 10 ? '#27352c' : '#32373d';
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.fillRect(bx - 16, by - 14, bw + 32, bh + 24);
    ctx.strokeRect(bx - 16, by - 14, bw + 32, bh + 24);

    // Stage 10 Yard Choice
    if (st >= 10) {
      const yardOpt = HOUSE_STYLE_CHOICES.yard.options.find((o) => o.id === styles.yard);
      ctx.fillStyle = yardOpt?.color ?? '#9a3412';
      ctx.fillRect(bx - 10, by + 8, 76, 86);
      ctx.strokeRect(bx - 10, by + 8, 76, 86);
      ctx.strokeStyle = yardOpt?.accent ?? '#f97316';
      ctx.strokeRect(bx - 4, by + 14, 64, 74);
    }

    // Stage 16 Pool / Lava Jacuzzi Choice
    if (st >= 16) {
      const isLava = styles.pool === 'lava_jacuzzi';
      ctx.fillStyle = isLava ? '#ea580c' : '#10b981';
      ctx.strokeStyle = '#14181f';
      ctx.fillRect(bx + bw - 64, by + 10, 72, 68);
      ctx.strokeRect(bx + bw - 64, by + 10, 72, 68);
      ctx.fillStyle = isLava ? '#fde047' : '#a3ff12';
      ctx.fillRect(bx + bw - 54, by + 20, 52, 48);
    }

    let wallColor = st === 0 ? '#57534e' : st < 4 ? '#64748b' : '#475569';
    let roofColor = st === 0 ? '#44403c' : '#334155';
    let accent = ringColor;

    if (st >= 8) {
      const fac = HOUSE_STYLE_CHOICES.facade.options.find((o) => o.id === styles.facade);
      if (fac) {
        wallColor = fac.color;
        accent = fac.accent;
      }
    }
    if (st >= 20) {
      const mans = HOUSE_STYLE_CHOICES.mansion.options.find((o) => o.id === styles.mansion);
      if (mans) {
        roofColor = mans.color;
        accent = mans.accent;
      }
    }

    const hx = bx + 68;
    const hw = bw - 132;
    const hFacade = st >= 9 ? 114 : 84;

    if (highGfx) {
      ctx.fillStyle = isNight ? 'rgba(6, 8, 22, 0.56)' : 'rgba(14, 18, 42, 0.38)';
      ctx.beginPath();
      ctx.moveTo(hx + 10, by + bh - 14);
      ctx.lineTo(hx + hw, by + bh - 14);
      ctx.lineTo(hx + hw + 22, by + bh);
      ctx.lineTo(hx + hw + 22, by + bh - hFacade + 4);
      ctx.lineTo(hx + hw, by + bh - hFacade - 14);
      ctx.closePath();
      ctx.fill();
    }

    const wallTop = by + bh - hFacade - 14;
    ctx.fillStyle = wallColor;
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2.6;
    ctx.fillRect(hx, wallTop, hw, hFacade);
    // Hard 2-tone cel-shading shadow on right third & beneath roof eave
    ctx.fillStyle = isNight ? 'rgba(10, 12, 34, 0.44)' : 'rgba(18, 22, 48, 0.25)';
    ctx.fillRect(hx + hw * 0.68, wallTop, hw * 0.32, hFacade);
    ctx.fillRect(hx, wallTop, hw, 8);
    ctx.strokeRect(hx, wallTop, hw, hFacade);

    const hRoofTop = by + bh - hFacade - 54;
    ctx.fillStyle = roofColor;
    ctx.fillRect(hx - 6, hRoofTop, hw + 12, 44);
    ctx.fillStyle = isNight ? 'rgba(10, 12, 34, 0.35)' : 'rgba(18, 22, 48, 0.2)';
    ctx.fillRect(hx + hw * 0.6, hRoofTop, hw * 0.4 + 6, 44);
    ctx.fillStyle = isNight ? 'rgba(163, 255, 18, 0.16)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(hx - 3, hRoofTop + 3, hw + 6, 5);
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(hx - 6, hRoofTop, hw + 12, 44);

    if (isNight) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 4, wallTop - 1);
      ctx.lineTo(hx + hw + 4, wallTop - 1);
      ctx.stroke();
    }

    if (st === 0) {
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(hx + 24, by + bh - hFacade);
      ctx.lineTo(hx + 44, by + bh - hFacade + 30);
      ctx.lineTo(hx + 30, by + bh - 32);
      ctx.stroke();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(hx + hw / 2 - 22, by + bh - 50, 44, 34);
      ctx.strokeRect(hx + hw / 2 - 22, by + bh - 50, 44, 34);
    } else {
      const doorStyle = HOUSE_STYLE_CHOICES.door_windows.options.find((o) => o.id === styles.door_windows);
      ctx.fillStyle = st >= 3 && doorStyle ? doorStyle.color : '#1e293b';
      ctx.fillRect(hx + hw / 2 - 18, by + bh - 54, 36, 40);
      ctx.strokeRect(hx + hw / 2 - 18, by + bh - 54, 36, 40);

      const winFill = isNight ? (st >= 3 && doorStyle ? doorStyle.accent : '#fde68a') : '#94a3b8';
      for (const wx of [hx + 16, hx + hw - 46]) {
        const wy = by + bh - hFacade + 16;
        ctx.fillStyle = winFill;
        ctx.fillRect(wx, wy, 30, 24);
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        ctx.beginPath();
        ctx.moveTo(wx + 5, wy + 22);
        ctx.lineTo(wx + 13, wy + 2);
        ctx.lineTo(wx + 18, wy + 2);
        ctx.lineTo(wx + 10, wy + 22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0a0b12';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(wx, wy, 30, 24);
      }
    }

    // Neon Owner / Stage Sign above roof with comic offset drop shadow
    const signW = 228;
    const signX = hx + hw / 2 - signW / 2;
    const signY = by + bh - hFacade - 84;
    ctx.fillStyle = '#05060a';
    ctx.fillRect(signX + 4, signY + 4, signW, 25);
    ctx.fillStyle = '#111524';
    ctx.fillRect(signX, signY, signW, 25);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(signX, signY, signW, 25);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10.5px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerText, hx + hw / 2, signY + 13);

    // Interactive Visiting / Entry Ring
    ctx.strokeStyle = isNear ? '#a3ff12' : ringColor;
    ctx.lineWidth = isNear ? 3.2 : 2;
    ctx.beginPath();
    ctx.ellipse(interactX, interactY, 28, 16, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // ROAMING AI CITIZENS & CO-OP ALLIES
  // --------------------------------------------------------------------------
  private drawAiCitizen(
    ctx: CanvasRenderingContext2D,
    ai: AiCitizen,
    time: number,
    highGfx: boolean
  ): void {
    const hero = CONFIG.HEROES.find((h) => h.id === ai.heroId) ?? CONFIG.HEROES[0];
    this.drawStreetwearHero(
      ctx,
      hero,
      ai.x,
      ai.y,
      ai.gait.walkPhase,
      1,
      1,
      false,
      ai.gait.facingLeft,
      highGfx,
      time + ai.plotNumber * 0.7,
      ai.gait,
      false
    );

    ctx.save();
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const label = ai.isPartyFriend
      ? `★ ${ai.nameBg} (Група)`
      : ai.isCoopAlly
      ? `★ ${ai.nameBg}`
      : `${ai.nameBg} (#${ai.plotNumber})`;
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 3;
    ctx.strokeText(label, ai.x, ai.y - 68);
    ctx.fillStyle = ai.isPartyFriend ? '#2dd4bf' : ai.isCoopAlly ? '#a3ff12' : '#cbd5e1';
    ctx.fillText(label, ai.x, ai.y - 68);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // OPERATION 4 ARMORED TRUCK, OPERATION 5 LOCKS & MEGA-DRONE GUARDIAN
  // --------------------------------------------------------------------------
  private drawArmoredTruck(
    ctx: CanvasRenderingContext2D,
    truck: { x: number; y: number; hp: number; maxHp: number; unloadProgress: number },
    time: number,
    readyToUnload: boolean,
    highGfx: boolean
  ): void {
    ctx.save();
    if (highGfx) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(truck.x - 56, truck.y - 22, 118, 52);
    }
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = readyToUnload && Math.sin(time * 8) > 0 ? '#a3ff12' : '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(truck.x - 58, truck.y - 34, 116, 52, 8);
    ctx.fill();
    ctx.stroke();

    // Cab windshield
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(truck.x + 28, truck.y - 26, 20, 34);
    ctx.strokeRect(truck.x + 28, truck.y - 26, 20, 34);

    ctx.fillStyle = '#facc15';
    ctx.font = '700 11px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(readyToUnload ? 'РАЗТОВАРИ [E]' : 'БРОНИРАН КАМИОН', truck.x, truck.y - 44);
    if (truck.unloadProgress > 0) {
      this.drawWorldBar(ctx, truck.x, truck.y - 54, 72, 6, truck.unloadProgress, '#a3ff12');
    }
    ctx.restore();
  }

  private drawBunkerLock(
    ctx: CanvasRenderingContext2D,
    lock: { x: number; y: number; progress: number; activated: boolean },
    time: number
  ): void {
    ctx.save();
    ctx.fillStyle = lock.activated ? '#065f46' : '#1e293b';
    ctx.strokeStyle = lock.activated ? '#a3ff12' : Math.sin(time * 10) > 0 ? '#facc15' : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.fillRect(lock.x - 22, lock.y - 28, 44, 38);
    ctx.strokeRect(lock.x - 22, lock.y - 28, 44, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lock.activated ? 'ОТКЛЮЧЕНА' : 'КЛЮЧАЛКА [E]', lock.x, lock.y - 36);
    if (lock.progress > 0 && !lock.activated) {
      this.drawWorldBar(ctx, lock.x, lock.y - 46, 48, 5, lock.progress, '#a3ff12');
    }
    ctx.restore();
  }

  private drawMegaDroneBoss(
    ctx: CanvasRenderingContext2D,
    boss: { x: number; y: number; hp: number; maxHp: number; hitFlash: number },
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    const hover = Math.sin(time * 5) * 6;
    if (highGfx) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.beginPath();
      ctx.arc(boss.x, boss.y - 22 + hover, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : '#1e1b4b';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y - 22 + hover, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing red core eye
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(boss.x, boss.y - 22 + hover, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fecaca';
    ctx.font = '700 12px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('МЕГА-ДРОН ПАЗИТЕЛ', boss.x, boss.y - 74);
    this.drawWorldBar(ctx, boss.x, boss.y - 64, 90, 8, boss.hp / boss.maxHp, '#ef4444');
    ctx.restore();
  }

  private drawExtractBeacon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
    time: number
  ): void {
    ctx.save();
    const r = 34 + Math.sin(time * 6) * 5;
    ctx.strokeStyle = '#a3ff12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a3ff12';
    ctx.font = '700 11px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ЗАВЪРШИ ОПЕРАЦИЯ [E]', x, y - 22);
    if (progress > 0) {
      this.drawWorldBar(ctx, x, y - 34, 60, 6, progress, '#a3ff12');
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 5 ORIGINAL STREETWEAR HEROES
  // --------------------------------------------------------------------------
  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    aimActive: boolean,
    aimAngle: number,
    highGfx: boolean
  ): void {
    const p = sim.player;

    if (aimActive) {
      ctx.save();
      ctx.strokeStyle = '#a3ff12';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 12);
      ctx.lineTo(
        p.x + Math.cos(aimAngle) * sim.hero.range,
        p.y - 12 + Math.sin(aimAngle) * sim.hero.range
      );
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(163, 255, 18, 0.25)';
      ctx.beginPath();
      ctx.arc(
        p.x + Math.cos(aimAngle) * sim.hero.range,
        p.y - 12 + Math.sin(aimAngle) * sim.hero.range,
        14,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    const liftZ = p.z > 0 ? p.z : 0;

    // Arena Team Indicator Ring (Blue for Player in team/duo modes, Lime in Solo)
    if (sim.mode === 'arena') {
      ctx.save();
      const ringColor = sim.arena.combatMode === 'solo' ? '#a3ff12' : '#38bdf8';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 23, 12, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Multiverse Spark glowing aura around hero
      if (sim.arena.playerSparks > 0) {
        const pulse = 0.25 + Math.sin(sim.time * 7) * 0.1;
        const auraR = 26 + Math.min(12, sim.arena.playerSparks * 2);
        ctx.fillStyle = `rgba(163, 255, 18, ${pulse})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 22 - liftZ, auraR, auraR * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a3ff12';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 2, auraR, auraR * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (highGfx) {
          const dots = Math.min(5, sim.arena.playerSparks);
          ctx.fillStyle = '#ccff33';
          for (let i = 0; i < dots; i++) {
            const a = sim.time * 4 + (i * Math.PI * 2) / dots;
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(a) * 26, p.y - 26 - liftZ + Math.sin(a) * 14, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    if (p.hoverboard) {
      const boardHoverY = -3 + Math.sin(sim.time * 5.2) * 1.6;
      ctx.save();
      ctx.translate(p.x, p.y + 3 - liftZ + boardHoverY);
      ctx.rotate(p.facingAngle);
      if (highGfx) {
        ctx.fillStyle = p.onTurboLane ? 'rgba(204, 255, 51, 0.36)' : 'rgba(74, 222, 128, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 3, p.onTurboLane ? 30 : 25, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = p.onTurboLane ? '#ccff33' : '#a3ff12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-22, -9, 44, 18, 8);
      ctx.fill();
      ctx.stroke();
      // Center neon deck stripe
      ctx.fillStyle = p.onTurboLane ? '#ccff33' : '#22d3ee';
      ctx.fillRect(-13, -2, 26, 4);
      ctx.restore();
    }

    if (liftZ > 2 && highGfx) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, Math.max(9, 18 - liftZ * 0.1), Math.max(4, 9 - liftZ * 0.05), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2.5s Respawn Invulnerability Blue Shield Ring
    if (p.spawnShieldTimer > 0) {
      ctx.save();
      const pulse = 0.28 + Math.sin(sim.time * 12) * 0.1;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26 - liftZ, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26 - liftZ, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Stealth Bush 50% transparency for player while concealed
    const stealthAlpha = sim.mode === 'arena' && p.inBush ? 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = stealthAlpha;
    const playerFacingLeft = aimActive
      ? Math.abs(Math.cos(aimAngle)) > 0.08
        ? Math.cos(aimAngle) < 0
        : p.gait.facingLeft
      : p.gait.facingLeft;
    this.drawStreetwearHero(
      ctx,
      sim.hero,
      p.x,
      p.y - liftZ,
      p.gait.walkPhase,
      p.squashX,
      p.squashY,
      p.hitFlash > 0,
      playerFacingLeft,
      highGfx && liftZ <= 2,
      sim.time,
      p.gait,
      p.hoverboard,
      Math.hypot(p.vx, p.vy) > sim.hero.speed * 1.12 || p.speedBoostTimer > 0,
      p.attackAnimTimer > 0,
      p.hitAnimTimer > 0
    );
    ctx.restore();

    if (sim.activeMission?.type === 'courier') {
      ctx.save();
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = 1.5;
      ctx.fillRect(p.x - 11, p.y - 68 - liftZ, 22, 16);
      ctx.strokeRect(p.x - 11, p.y - 68 - liftZ, 22, 16);
      ctx.restore();
    }

    if (p.hp < p.maxHp || sim.mode === 'arena') {
      this.drawWorldBar(ctx, p.x, p.y - 66 - liftZ, 44, 6, p.hp / p.maxHp, '#22c55e');
    }

    if (sim.mode === 'arena' && sim.arena.playerSparks > 0) {
      ctx.save();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090c10';
      ctx.fillText(`⚡${sim.arena.playerSparks}`, p.x + 1, p.y - 72 - liftZ);
      ctx.fillStyle = '#a3ff12';
      ctx.fillText(`⚡${sim.arena.playerSparks}`, p.x, p.y - 73 - liftZ);
      ctx.restore();
    }

    // Overhead Quick Emote Speech Bubble (City & Arenas)
    if (p.emoteTimer > 0 && p.emoteIcon) {
      ctx.save();
      const label = `${p.emoteIcon} ${p.emoteText}`;
      ctx.font = '700 12px "Russo One", sans-serif';
      const tw = Math.max(76, ctx.measureText(label).width + 20);
      const bx = p.x - tw / 2;
      const by = p.y - 104 - liftZ;
      ctx.globalAlpha = Math.min(1, p.emoteTimer * 1.6);
      ctx.fillStyle = '#0f131a';
      ctx.strokeStyle = p.emoteColor || '#a3ff12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, by + 12);
      ctx.restore();
    }

    if (sim.holdProgress > 0) {
      ctx.save();
      ctx.strokeStyle = '#a3ff12';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26 - liftZ, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sim.holdProgress);
      ctx.stroke();
      ctx.restore();
    }
  }

  public drawStreetwearHero(
    ctx: CanvasRenderingContext2D,
    hero: HeroDef,
    x: number,
    y: number,
    walkPhase: number,
    squashX: number,
    squashY: number,
    flash: boolean,
    flipX: boolean,
    highGfx: boolean,
    animTime = 0,
    gait?: HeroGaitState,
    hoverboard = false,
    sprinting = false,
    attackActive = false,
    hitActive = false
  ): void {
    const walkBlend = gait ? gait.walkBlend : 0;
    const bobY = gait ? gait.bobY : 0;
    const tiltAngle = gait ? gait.tiltAngle : 0;
    const strideShiftX = gait ? gait.strideShiftX : 0;
    const leftLegAngle = gait ? gait.leftLegAngle : 0;
    const rightLegAngle = gait ? gait.rightLegAngle : 0;
    const leftFootLift = gait ? gait.leftFootLift : 0;
    const rightFootLift = gait ? gait.rightFootLift : 0;
    const leftArmAngle = gait ? gait.leftArmAngle : 0;
    const rightArmAngle = gait ? gait.rightArmAngle : 0;
    const recoilX = gait ? gait.recoilOffsetX : 0;
    const recoilY = gait ? gait.recoilOffsetY : 0;
    const recoilTilt = gait ? gait.recoilTilt : 0;
    const facingLeft = flipX;

    // Subtle idle chest breathing (±1.5% scaleY) when standing still; 6px sinusoidal levitation on Hoverboard
    const idleFactor = hoverboard ? 0.3 : Math.max(0, 1 - walkBlend);
    const breathWave = Math.sin(animTime * 3.1);
    const breathScaleY = 1 + breathWave * 0.015 * idleFactor;
    const breathScaleX = 1 - breathWave * 0.008 * idleFactor;
    const hoverFloatY = hoverboard ? -6 + Math.sin(animTime * 5.2) * 1.6 : 0;

    if (highGfx) {
      // Dynamic navy-indigo comic ground shadow that contracts smoothly at peak step (bobY)
      const shadowScale = computeHeroShadowScale(bobY + (hoverboard ? hoverFloatY * 0.6 : 0), 5);
      const shadowRx = 19 * shadowScale.rxScale;
      const shadowRy = 8.5 * shadowScale.ryScale;
      ctx.save();
      ctx.fillStyle = `rgba(10, 12, 28, ${(0.44 * shadowScale.alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x + strideShiftX * 0.35, y + 3, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const spriteKey = `hero_${hero.id}`;

    // Priority 1: Multi-frame hand-drawn 2D comic sprite sheets (ALL 22 heroes: Idle, Walk F1-F4, Sprint, Attack, Hit!)
    const anim = ASSETS.getHeroAnimation(spriteKey);
    if (anim && anim.walkFrames.length > 0) {
      const hasRecoil = Math.hypot(recoilX, recoilY) > 0.6;
      const pick = selectHeroAnimFrame(
        walkPhase,
        walkBlend,
        sprinting,
        hoverboard,
        hasRecoil,
        anim.walkOrder,
        anim.sprintFrames.length,
        attackActive,
        hitActive,
        Boolean(anim.attackFrame),
        Boolean(anim.hitFrame)
      );
      const frame =
        pick.bank === 'hit' && anim.hitFrame
          ? anim.hitFrame
          : pick.bank === 'attack' && anim.attackFrame
          ? anim.attackFrame
          : pick.bank === 'sprint' && anim.sprintFrames.length > 0
          ? anim.sprintFrames[pick.frameIdx % anim.sprintFrames.length]
          : pick.bank === 'walk'
          ? anim.walkFrames[pick.frameIdx % anim.walkFrames.length]
          : anim.idleFrame;

      const isTallHero =
        hero.id === 'kaio_sai' ||
        hero.id === 'kitty_punk' ||
        hero.id === 'web_street' ||
        hero.id === 'naro_shinobi' ||
        hero.id === 'bunny_bucks' ||
        hero.id === 'frostia' ||
        hero.id === 'dark_knight_x' ||
        hero.id === 'prof_rift' ||
        hero.id === 'assassin_enzo' ||
        hero.id === 'lara_raid' ||
        hero.id === 'vector_pride' ||
        hero.id === 'kailana_wave';
      const isTankHero = hero.id === 'mecho_honey' || hero.id === 'donut_dave' || hero.id === 'grog_ogre';
      const isCompactHero = hero.id === 'volty' || hero.id === 'sky_pup' || hero.id === 'blue_dash';
      const baseTargetH =
        hero.id === 'grog_ogre'
          ? 88
          : isTallHero
          ? 84
          : isTankHero
          ? 82
          : isCompactHero
          ? pick.bank === 'sprint'
            ? 66
            : 74
          : 78;
      const refH = pick.bank === 'sprint' ? anim.sprintRefHeight : anim.refHeight;
      const drawH = baseTargetH * (frame.height / Math.max(1, refH));
      const drawW = drawH * (frame.width / Math.max(1, frame.height));

      // Keep feet anchored over the ground shadow when wide Attack VFX (rocket/disc/grenade/mud blast) extends forward
      const idleDrawH = baseTargetH * (anim.idleFrame.height / Math.max(1, refH));
      const idleDrawW = idleDrawH * (anim.idleFrame.width / Math.max(1, anim.idleFrame.height));
      const attackShiftX =
        pick.bank === 'attack' ? Math.max(0, (drawW - idleDrawW) * 0.36) : 0;

      const facingSign = facingLeft ? -1 : 1;
      const spriteFlip = anim.defaultFacing === 'left' ? -facingSign : facingSign;
      // Strict tiltAngle = 0 during walk/attack/hit cycles (zero pendulum rocking); lean only on Hoverboard
      const sheetTilt = hoverboard ? tiltAngle : 0;
      const stepLiftY = hoverboard || pick.bank === 'attack' || pick.bank === 'hit' ? 0 : bobY * 0.4;
      const img = flash ? frame.flashImage : frame.image;

      ctx.save();
      ctx.translate(x + recoilX, y + stepLiftY + hoverFloatY + recoilY);
      ctx.rotate(sheetTilt + recoilTilt);
      ctx.scale(spriteFlip * squashX * breathScaleX, squashY * breathScaleY);
      ctx.drawImage(img, -drawW * 0.5 + attackShiftX, -drawH + 3, drawW, drawH);
      ctx.restore();
      return;
    }

    // Priority 2: Single-frame custom PNG/JPG hero sprite
    const sprite = flash ? ASSETS.getFlashSprite(spriteKey) : ASSETS.getSprite(spriteKey);
    if (sprite) {
      const targetH = 76;
      const aspect = sprite.height > 0 ? sprite.width / sprite.height : 0.72;
      const targetW = targetH * aspect;
      const defaultFacing = ASSETS.getSpriteDefaultFacing(spriteKey);
      const facingSign = facingLeft ? -1 : 1;
      const spriteFlip = defaultFacing === 'left' ? -facingSign : facingSign;

      const stepSquashY = hoverboard ? 1 : 1 + Math.abs(Math.sin(walkPhase)) * 0.028 * walkBlend;
      const stepSquashX = hoverboard ? 1 : 1 - Math.abs(Math.sin(walkPhase)) * 0.02 * walkBlend;
      const spriteTilt = hoverboard
        ? tiltAngle
        : Math.max(-0.015, Math.min(0.015, tiltAngle));

      ctx.save();
      ctx.translate(x + strideShiftX + recoilX, y + bobY + hoverFloatY + recoilY);
      ctx.rotate(spriteTilt + recoilTilt);
      ctx.scale(
        spriteFlip * squashX * breathScaleX * stepSquashX,
        squashY * breathScaleY * stepSquashY
      );
      ctx.drawImage(sprite, -targetW / 2, -targetH + 3, targetW, targetH);
      ctx.restore();
      return;
    }

    // Articulated Streets of Rage 4 Vector Hero Renderer:
    // Separate swinging left/right legs with sneakers + counter-phase swinging arms + upright cel-shaded torso
    ctx.save();
    const dirSign = facingLeft ? -1 : 1;
    const bodyTilt = hoverboard ? tiltAngle : Math.max(-0.015, Math.min(0.015, tiltAngle));
    ctx.translate(x + recoilX, y + bobY * 0.65 + hoverFloatY + recoilY);
    ctx.rotate(bodyTilt + recoilTilt);
    ctx.scale(dirSign * squashX * breathScaleX, squashY * breathScaleY);
    ctx.strokeStyle = '#0a0b12';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const fill = (c: string) => (flash ? '#ffffff' : c);
    const pantsColor = hero.id === 'grog_ogre' ? '#78716c' : '#181c28';

    // Helper: draw one articulated leg + streetwear sneaker pivoted cleanly at the hip
    const drawArticulatedLeg = (
      hipX: number,
      hipY: number,
      angle: number,
      liftY: number,
      isBackLeg: boolean
    ) => {
      ctx.save();
      ctx.translate(hipX, hipY - liftY);
      ctx.rotate(angle);

      // Upper/lower trouser leg
      ctx.fillStyle = fill(isBackLeg ? '#111420' : pantsColor);
      ctx.beginPath();
      ctx.roundRect(-3.8, -1, 7.6, 14.5, 3);
      ctx.fill();
      ctx.stroke();

      // Cel-shaded knee highlight / cuff
      if (!flash && !isBackLeg) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(-2.6, 1, 2.5, 9);
      }

      // Streetwear sneaker with chunky comic white rubber sole & toe-cap
      ctx.fillStyle = fill(hero.palette.shoes);
      ctx.beginPath();
      ctx.roundRect(-4.5, 11.5, 12, 6.8, 2.5);
      ctx.fill();
      ctx.stroke();

      // Crisp white sneaker sole + toe highlight
      if (!flash) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-3.8, 16.2, 10.6, 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(3.2, 12.6, 3.2, 2.2);
      }
      ctx.restore();
    };

    // Helper: draw one articulated arm with sleeve cuff & comic fist
    const drawArticulatedArm = (
      shoulderX: number,
      shoulderY: number,
      angle: number,
      sleeveColor: string,
      isBackArm: boolean
    ) => {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(angle);
      ctx.fillStyle = fill(sleeveColor);
      ctx.beginPath();
      ctx.roundRect(-3.2, -1, 6.4, 13.5, 3);
      ctx.fill();
      if (!flash && isBackArm) {
        ctx.fillStyle = 'rgba(10, 12, 30, 0.28)';
        ctx.fillRect(-3.2, -1, 6.4, 13.5);
      }
      ctx.stroke();

      // Comic fist/hand
      ctx.fillStyle = fill(hero.palette.skin);
      ctx.beginPath();
      ctx.arc(0.4, 13.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // 1. Back Arm (swings behind torso)
    drawArticulatedArm(-11.5, -34, leftArmAngle, hero.palette.primary, true);

    // 2. Articulated Back Leg & Front Leg (draw back leg first so stride overlap reads naturally)
    const leftInFront = leftLegAngle >= rightLegAngle;
    if (leftInFront) {
      drawArticulatedLeg(4.5, -18, rightLegAngle, rightFootLift, true);
      drawArticulatedLeg(-4.5, -18, leftLegAngle, leftFootLift, false);
    } else {
      drawArticulatedLeg(-4.5, -18, leftLegAngle, leftFootLift, true);
      drawArticulatedLeg(4.5, -18, rightLegAngle, rightFootLift, false);
    }

    if (hero.id === 'bubble_cube') {
      ctx.fillStyle = fill('#facc15');
      ctx.beginPath();
      ctx.roundRect(-16, -54, 32, 34, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fill('#ca8a04');
      ctx.beginPath();
      ctx.arc(-10, -48, 2.2, 0, Math.PI * 2);
      ctx.arc(10, -45, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = fill('#f8fafc');
      ctx.fillRect(-15, -31, 30, 14);
      ctx.strokeRect(-15, -31, 30, 14);
      ctx.fillStyle = fill('#2563eb');
      ctx.fillRect(-16, -31, 9, 14);
      ctx.strokeRect(-16, -31, 9, 14);
      ctx.fillRect(7, -31, 9, 14);
      ctx.strokeRect(7, -31, 9, 14);
      ctx.fillStyle = fill('#ef4444');
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(-3, -21);
      ctx.lineTo(0, -17);
      ctx.lineTo(3, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-5, -40, 5, 0, Math.PI * 2);
      ctx.arc(6, -40, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(-4, -40, 2.5, 0, Math.PI * 2);
      ctx.arc(7, -40, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = fill('#38bdf8');
      ctx.fillRect(-13, -55, 11, 7);
      ctx.strokeRect(-13, -55, 11, 7);
      ctx.fillRect(2, -55, 11, 7);
      ctx.strokeRect(2, -55, 11, 7);
    } else if (hero.id === 'kaio_sai') {
      ctx.fillStyle = fill('#f97316');
      ctx.beginPath();
      ctx.roundRect(-13, -38, 26, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#1d4ed8');
      ctx.fillRect(-5, -38, 10, 10);
      ctx.fillRect(10, -28, 7, 5);
      ctx.strokeRect(10, -28, 7, 5);

      ctx.fillStyle = fill('#f1c29b');
      ctx.beginPath();
      ctx.arc(0, -46, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fill('#0f172a');
      ctx.beginPath();
      ctx.moveTo(-12, -48);
      ctx.lineTo(-17, -58);
      ctx.lineTo(-6, -54);
      ctx.lineTo(-4, -64);
      ctx.lineTo(3, -55);
      ctx.lineTo(12, -62);
      ctx.lineTo(10, -51);
      ctx.lineTo(15, -47);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hero.id === 'web_street') {
      ctx.fillStyle = fill('#18181b');
      ctx.beginPath();
      ctx.roundRect(-13, -38, 26, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#dc2626');
      ctx.fillRect(-5, -38, 10, 22);
      ctx.strokeRect(-5, -38, 10, 22);

      ctx.fillStyle = fill('#dc2626');
      ctx.beginPath();
      ctx.arc(0, -47, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-8, -48);
      ctx.lineTo(-1, -46);
      ctx.lineTo(-7, -43);
      ctx.closePath();
      ctx.moveTo(9, -48);
      ctx.lineTo(2, -46);
      ctx.lineTo(8, -43);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hero.id === 'dark_knight_x') {
      ctx.fillStyle = fill('#334155');
      ctx.beginPath();
      ctx.moveTo(-17, -39);
      ctx.lineTo(17, -39);
      ctx.lineTo(20, -10);
      ctx.lineTo(-20, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fill('#facc15');
      ctx.fillRect(-13, -24, 26, 4);

      ctx.fillStyle = fill('#1e293b');
      ctx.beginPath();
      ctx.arc(0, -48, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9, -54);
      ctx.lineTo(-11, -65);
      ctx.lineTo(-4, -57);
      ctx.moveTo(9, -54);
      ctx.lineTo(11, -65);
      ctx.lineTo(4, -57);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#e2bfa3');
      ctx.fillRect(-6, -44, 12, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-6, -50, 4, 2);
      ctx.fillRect(3, -50, 4, 2);
    } else if (hero.id === 'grog_ogre') {
      ctx.fillStyle = fill('#78350f');
      ctx.beginPath();
      ctx.roundRect(-20, -42, 40, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#d6d3d1');
      ctx.fillRect(-7, -40, 14, 22);

      ctx.fillStyle = fill('#65a30d');
      ctx.beginPath();
      ctx.roundRect(-13, -61, 26, 21, 7);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-13, -54);
      ctx.lineTo(-19, -58);
      ctx.lineTo(-17, -51);
      ctx.moveTo(13, -54);
      ctx.lineTo(19, -58);
      ctx.lineTo(17, -51);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#14181f';
      ctx.fillRect(-6, -53, 3, 3);
      ctx.fillRect(4, -53, 3, 3);
    } else {
      // Streetwear Comic Silhouette for Heroes #6..#30 using each hero's unique palette & class gear
      const isTank = hero.classId === 'tank';
      const torsoW = isTank ? 36 : 28;
      const torsoH = isTank ? 25 : 22;

      // Oversized Streetwear Jacket / Armor Torso
      ctx.fillStyle = fill(hero.palette.primary);
      ctx.beginPath();
      ctx.roundRect(-torsoW / 2, -16 - torsoH, torsoW, torsoH, 6);
      ctx.fill();
      if (!flash) {
        // Hard 2-tone Streets of Rage 4 cel-shaded shadow band along back/right side
        ctx.fillStyle = 'rgba(10, 12, 30, 0.24)';
        ctx.fillRect(torsoW / 2 - 7, -16 - torsoH + 2, 6, torsoH - 4);
      }
      ctx.stroke();

      // Inner Shirt / Stripe Detail
      ctx.fillStyle = fill(hero.palette.secondary);
      ctx.fillRect(-5, -16 - torsoH + 2, 10, torsoH - 4);
      ctx.strokeRect(-5, -16 - torsoH + 2, 10, torsoH - 4);

      // Class Flair: Tank shoulder pads / Assassin scarf / Sniper cloak collar
      if (isTank) {
        ctx.fillStyle = fill(hero.palette.accent);
        ctx.fillRect(-torsoW / 2 - 3, -16 - torsoH, 7, 10);
        ctx.strokeRect(-torsoW / 2 - 3, -16 - torsoH, 7, 10);
        ctx.fillRect(torsoW / 2 - 4, -16 - torsoH, 7, 10);
        ctx.strokeRect(torsoW / 2 - 4, -16 - torsoH, 7, 10);
      } else if (hero.classId === 'speedster') {
        ctx.fillStyle = fill(hero.palette.accent);
        ctx.fillRect(-13, -38, 26, 5);
        ctx.strokeRect(-13, -38, 26, 5);
      }

      // Comic Head
      ctx.fillStyle = fill(hero.palette.skin);
      ctx.beginPath();
      ctx.arc(0, -47, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Streetwear Cap / Hood / Visor
      ctx.fillStyle = fill(hero.palette.primary);
      ctx.beginPath();
      ctx.arc(0, -50, 11.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Visor / Expressive Comic Eyes
      if (hero.classId === 'shooter' || hero.classId === 'speedster') {
        ctx.fillStyle = fill(hero.palette.accent);
        ctx.fillRect(-9, -49, 18, 5);
        ctx.strokeRect(-9, -49, 18, 5);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, -49, 5, 4);
        ctx.fillRect(2, -49, 5, 4);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-5, -48, 2.5, 2.5);
        ctx.fillRect(4, -48, 2.5, 2.5);
      }
    }

    // 4. Front Arm (swings in counter-phase with legs over the torso silhouette)
    drawArticulatedArm(
      hero.classId === 'tank' ? 15 : 11.5,
      -34,
      rightArmAngle,
      hero.palette.primary,
      false
    );

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // TRAFFIC, CRATES, ENEMIES, MISSION TARGETS & EVENTS
  // --------------------------------------------------------------------------
  private drawTrafficCar(
    ctx: CanvasRenderingContext2D,
    car: TrafficCar,
    isNight: boolean,
    highGfx: boolean
  ): void {
    ctx.save();
    if (highGfx) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(car.x - car.w / 2 + 5, car.y - car.h / 2 + 6, car.w, car.h);
    }

    if (isNight && highGfx) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
      ctx.beginPath();
      if (car.vx > 0) {
        ctx.moveTo(car.x + car.w / 2, car.y - 10);
        ctx.lineTo(car.x + car.w / 2 + 85, car.y - 32);
        ctx.lineTo(car.x + car.w / 2 + 85, car.y + 32);
        ctx.lineTo(car.x + car.w / 2, car.y + 10);
      } else if (car.vx < 0) {
        ctx.moveTo(car.x - car.w / 2, car.y - 10);
        ctx.lineTo(car.x - car.w / 2 - 85, car.y - 32);
        ctx.lineTo(car.x - car.w / 2 - 85, car.y + 32);
        ctx.lineTo(car.x - car.w / 2, car.y + 10);
      } else if (car.vy > 0) {
        ctx.moveTo(car.x - 10, car.y + car.h / 2);
        ctx.lineTo(car.x - 30, car.y + car.h / 2 + 80);
        ctx.lineTo(car.x + 30, car.y + car.h / 2 + 80);
        ctx.lineTo(car.x + 10, car.y + car.h / 2);
      } else {
        ctx.moveTo(car.x - 10, car.y - car.h / 2);
        ctx.lineTo(car.x - 30, car.y - car.h / 2 - 80);
        ctx.lineTo(car.x + 30, car.y - car.h / 2 - 80);
        ctx.lineTo(car.x + 10, car.y - car.h / 2);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = car.color;
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.beginPath();
    ctx.roundRect(car.x - car.w / 2, car.y - car.h / 2 - 6, car.w, car.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(car.x - car.w * 0.28, car.y - car.h * 0.28 - 8, car.w * 0.56, car.h * 0.56);
    ctx.restore();
  }

  private drawCrate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hpRatio: number,
    flash: boolean,
    isReinforced: boolean,
    highGfx: boolean
  ): void {
    ctx.save();
    const spriteKey = selectCrateSpriteKey(hpRatio, isReinforced);
    const sprite = flash ? ASSETS.getFlashSprite(spriteKey) : ASSETS.getSprite(spriteKey);

    if (sprite) {
      const targetW = isReinforced ? 52 : 46;
      const aspect = sprite.width > 0 ? sprite.height / sprite.width : 1;
      const drawW = targetW;
      const drawH = targetW * aspect;

      if (highGfx) {
        ctx.fillStyle = 'rgba(10, 12, 26, 0.38)';
        ctx.beginPath();
        ctx.ellipse(x + 2, y + 6, drawW * 0.44, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.drawImage(sprite, x - drawW * 0.5, y + 10 - drawH, drawW, drawH);

      if (hpRatio < 1) {
        this.drawWorldBar(ctx, x, y + 4 - drawH, 36, 5, hpRatio, hpRatio < 0.5 ? '#fb923c' : '#facc15');
      }
      ctx.restore();
      return;
    }

    // Vector comic fallback before PNG preload completes
    if (highGfx) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 14, y - 4, 34, 22);
    }
    ctx.fillStyle = flash ? '#ffffff' : isReinforced ? '#0f766e' : '#92400e';
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.fillRect(x - 16, y - 22, 32, 30);
    ctx.strokeRect(x - 16, y - 22, 32, 30);

    ctx.strokeStyle = isReinforced ? '#4ade80' : '#451a03';
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 22);
    ctx.lineTo(x + 16, y + 8);
    ctx.moveTo(x + 16, y - 22);
    ctx.lineTo(x - 16, y + 8);
    ctx.stroke();

    if (hpRatio < 1) {
      this.drawWorldBar(ctx, x, y - 30, 32, 5, hpRatio, '#facc15');
    }
    ctx.restore();
  }

  private drawNightChest(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
    highGfx: boolean
  ): void {
    ctx.save();
    if (highGfx) {
      ctx.fillStyle = 'rgba(163, 255, 18, 0.24)';
      ctx.beginPath();
      ctx.arc(x, y - 4, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    const chestSprite = ASSETS.getSprite('crate_reinforced');
    if (chestSprite) {
      const drawW = 54;
      const aspect = chestSprite.width > 0 ? chestSprite.height / chestSprite.width : 1;
      const drawH = drawW * aspect;
      ctx.drawImage(chestSprite, x - drawW * 0.5, y + 10 - drawH, drawW, drawH);
      if (progress > 0) {
        this.drawWorldBar(ctx, x, y + 2 - drawH, 40, 6, progress, '#a3ff12');
      }
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#a3ff12';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 18, y - 16, 36, 26);
    ctx.strokeRect(x - 18, y - 16, 36, 26);
    ctx.fillStyle = '#a3ff12';
    ctx.fillRect(x - 4, y - 6, 8, 8);
    if (progress > 0) {
      this.drawWorldBar(ctx, x, y - 24, 38, 6, progress, '#a3ff12');
    }
    ctx.restore();
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    if (e.koTimer > 0) {
      ctx.globalAlpha = Math.max(0.15, e.koTimer / 0.34);
    }

    if (e.telegraphTimer > 0) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 12);
      ctx.lineTo(
        e.x + Math.cos(e.telegraphAngle) * 140,
        e.y - 12 + Math.sin(e.telegraphAngle) * 140
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const liftZ = e.z && e.z > 0 ? e.z : 0;

    if (e.kind === 'arena_bot') {
      if (e.inBush) {
        ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.65);
      }

      // 2.5s Respawn Invulnerability Blue Shield Ring
      if ((e.spawnShieldTimer ?? 0) > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y - 26 - liftZ, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Distinct Blue ring for Ally, Red ring for Enemy in COMBAT v2
      ctx.strokeStyle = e.isAlly ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 22, 11, 0, 0, Math.PI * 2);
      ctx.stroke();

      if ((e.sparks ?? 0) > 0) {
        ctx.fillStyle = 'rgba(163, 255, 18, 0.22)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y - 24 - liftZ, 24, 28, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const botHero = CONFIG.HEROES[e.heroStyleIdx % CONFIG.HEROES.length];
      this.drawStreetwearHero(
        ctx,
        botHero,
        e.x,
        e.y - liftZ,
        e.gait?.walkPhase ?? 0,
        1,
        1,
        e.hitFlash > 0,
        e.gait ? e.gait.facingLeft : e.vx < 0,
        highGfx && liftZ <= 2,
        time + e.heroStyleIdx * 0.5,
        e.gait,
        false,
        false,
        (e.attackAnimTimer ?? 0) > 0,
        (e.hitAnimTimer ?? 0) > 0
      );

      // Compact name / ally badge
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = e.isAlly ? '#38bdf8' : '#fca5a5';
      const label = e.isAlly ? `★ ${e.nameBg}` : e.nameBg;
      ctx.fillText(label, e.x, e.y - 68 - liftZ);
    } else if (e.kind === 'arena_miniboss') {
      // Guardian Robot Mini-Boss (drops 4 Multiverse Sparks!)
      if (highGfx) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 2, 34, 17, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 30, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
      // Heavy robotic legs
      ctx.fillRect(e.x - 16, e.y - 16, 10, 16);
      ctx.strokeRect(e.x - 16, e.y - 16, 10, 16);
      ctx.fillRect(e.x + 6, e.y - 16, 10, 16);
      ctx.strokeRect(e.x + 6, e.y - 16, 10, 16);
      // Armored torso
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#c2410c';
      ctx.beginPath();
      ctx.roundRect(e.x - 24, e.y - 54, 48, 40, 7);
      ctx.fill();
      ctx.stroke();
      // Shoulder cannons
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(e.x - 32, e.y - 50, 10, 18);
      ctx.strokeRect(e.x - 32, e.y - 50, 10, 18);
      ctx.fillRect(e.x + 22, e.y - 50, 10, 18);
      ctx.strokeRect(e.x + 22, e.y - 50, 10, 18);
      // Glowing eye visor & core
      ctx.fillStyle = '#facc15';
      ctx.fillRect(e.x - 14, e.y - 46, 28, 7);
      ctx.strokeRect(e.x - 14, e.y - 46, 28, 7);
      ctx.fillStyle = '#a3ff12';
      ctx.beginPath();
      ctx.arc(e.x, e.y - 28, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 10px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.fillText('РОБОТ-ПАЗИТЕЛ (4⚡)', e.x, e.y - 72);
    } else if (e.kind === 'drone') {
      const hover = Math.sin(time * 7) * 5;
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
      ctx.beginPath();
      ctx.arc(e.x, e.y - 24 + hover, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(e.x, e.y - 24 + hover, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'robot_charger' || e.kind === 'robot_turret') {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.kind === 'robot_turret' ? '#475569' : '#7f1d1d';
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
      ctx.fillRect(e.x - 16, e.y - 42, 32, 38);
      ctx.strokeRect(e.x - 16, e.y - 42, 32, 38);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(e.x - 10, e.y - 34, 20, 7);
    } else {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.kind === 'op_enemy' ? '#7f1d1d' : '#27272a';
      ctx.strokeStyle = '#14181f';
      ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
      ctx.beginPath();
      ctx.roundRect(e.x - 14, e.y - 38, 28, 34, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(e.x - 9, e.y - 46, 18, 12);
      ctx.strokeRect(e.x - 9, e.y - 46, 18, 12);
    }

    const barColor = e.isAlly ? '#38bdf8' : e.kind === 'arena_miniboss' ? '#f97316' : '#ef4444';
    const barW = e.kind === 'arena_miniboss' ? 56 : 40;
    this.drawWorldBar(ctx, e.x, e.y - 60 - liftZ, barW, 5, e.hp / e.maxHp, barColor);
    ctx.restore();
  }

  private drawMissionTarget(
    ctx: CanvasRenderingContext2D,
    t: NonNullable<CitySimulation['activeMission']>['targets'][number],
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;

    if (t.kind === 'fire') {
      const flicker = Math.sin(time * 14 + t.x) * 4;
      if (highGfx) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
        ctx.beginPath();
        ctx.arc(t.x, t.y - 10, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(t.x - 18, t.y);
      ctx.quadraticCurveTo(t.x - 14, t.y - 36 - flicker, t.x, t.y - 44 - flicker);
      ctx.quadraticCurveTo(t.x + 14, t.y - 36 - flicker, t.x + 18, t.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(t.x, t.y - 14, 9, 0, Math.PI * 2);
      ctx.fill();
      this.drawWorldBar(ctx, t.x, t.y - 54, 38, 5, t.hp / t.maxHp, '#f97316');
    } else if (t.kind === 'beam') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(t.x - 26, t.y - 12, 52, 16);
      ctx.strokeRect(t.x - 26, t.y - 12, 52, 16);
      this.drawWorldBar(ctx, t.x, t.y - 24, 38, 5, t.hp / t.maxHp, '#f59e0b');
    } else if (t.kind === 'thief') {
      ctx.fillStyle = t.hitFlash && t.hitFlash > 0 ? '#ffffff' : '#18181b';
      ctx.beginPath();
      ctx.roundRect(t.x - 14, t.y - 42, 28, 38, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(t.x + 14, t.y - 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawWorldBar(ctx, t.x, t.y - 52, 46, 6, t.hp / t.maxHp, '#f59e0b');
    } else if (t.kind === 'barricade') {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(t.x - 20, t.y - 14, 40, 18);
      ctx.strokeRect(t.x - 20, t.y - 14, 40, 18);
    } else if (t.kind === 'billboard') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(t.x - 32, t.y - 54, 64, 42);
      ctx.strokeStyle = Math.sin(time * 10) > 0 ? '#ef4444' : '#a3ff12';
      ctx.lineWidth = 3;
      ctx.strokeRect(t.x - 32, t.y - 54, 64, 42);
      ctx.fillStyle = '#facc15';
      ctx.font = '700 11px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('СРИВ! [E]', t.x, t.y - 30);
    } else if (t.kind === 'dropoff') {
      const pulse = 28 + Math.sin(time * 6) * 5;
      ctx.strokeStyle = '#a3ff12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, pulse, pulse * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#a3ff12';
      ctx.font = '700 12px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ДОСТАВИ ТУК', t.x, t.y - 18);
    }

    ctx.restore();
  }

  private drawBankBoss(
    ctx: CanvasRenderingContext2D,
    boss: NonNullable<NonNullable<CitySimulation['activeEvent']>['boss']>,
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    if (highGfx) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(boss.x, boss.y - 16, 42, 0, Math.PI * 2);
      ctx.fill();
    }
    const bob = Math.abs(Math.sin(time * 8)) * 4;
    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(boss.x - 24, boss.y - 56 - bob, 48, 52, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = '700 11px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('БОС-КРАДЕЦ', boss.x, boss.y - 72);
    this.drawWorldBar(ctx, boss.x, boss.y - 64, 68, 7, boss.hp / boss.maxHp, '#facc15');
    ctx.restore();
  }

  private drawGenerator(
    ctx: CanvasRenderingContext2D,
    gen: { x: number; y: number; progress: number; restarted: boolean },
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    ctx.fillStyle = gen.restarted ? '#065f46' : '#334155';
    ctx.strokeStyle = gen.restarted ? '#4ade80' : Math.sin(time * 12) > 0 ? '#facc15' : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.fillRect(gen.x - 20, gen.y - 28, 40, 34);
    ctx.strokeRect(gen.x - 20, gen.y - 28, 40, 34);
    if (gen.restarted && highGfx) {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.beginPath();
      ctx.arc(gen.x, gen.y - 10, 42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "Russo One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(gen.restarted ? 'ОНЛАЙН' : 'ГЕНЕРАТОР [E]', gen.x, gen.y - 36);
    if (gen.progress > 0 && !gen.restarted) {
      this.drawWorldBar(ctx, gen.x, gen.y - 44, 42, 5, gen.progress, '#4ade80');
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // COMBAT v2 ARENA GROUND, 4 THEMED MAPS, PROPS, TRAMPOLINES, SPARKS & SHIELDS
  // --------------------------------------------------------------------------
  public drawCombatArena(
    ctx: CanvasRenderingContext2D,
    arena: ArenaState,
    camera: ArenaCameraView,
    time: number
  ): void {
    drawCombatArena(ctx, arena, camera, time);
  }

  private drawArenaObstacle(
    ctx: CanvasRenderingContext2D,
    ob: ArenaObstacle,
    mapId: CombatMapId,
    time: number,
    highGfx: boolean
  ): void {
    drawCombatArenaProp(ctx, ob, mapId, time, highGfx);

    // Crisp HP bar on damaged destructible props
    if (ob.destructible && ob.hp < ob.maxHp) {
      const barOffset =
        ob.kind === 'school_locker' || ob.kind === 'file_box' || ob.kind === 'sarcophagus'
          ? 24
          : 18;
      this.drawWorldBar(
        ctx,
        ob.x + ob.w / 2,
        ob.y - barOffset,
        Math.min(54, ob.w),
        5,
        ob.hp / ob.maxHp,
        '#facc15'
      );
    }
  }

  private drawTrampoline(
    ctx: CanvasRenderingContext2D,
    tr: ArenaTrampoline,
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    const scale = 1 + tr.bounceAnim * 0.22;
    ctx.translate(tr.x, tr.y);
    ctx.scale(scale, scale);

    if (highGfx) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, tr.radius + 8, (tr.radius + 8) * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Steel rim
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.beginPath();
    ctx.ellipse(0, 3, tr.radius, tr.radius * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spring mat
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(0, -1, tr.radius * 0.78, tr.radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing launch chevron pointing in launch direction
    const angle = Math.atan2(tr.launchDirY, tr.launchDirX);
    const pulse = Math.sin(time * 8) * 3;
    ctx.rotate(angle);
    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.moveTo(12 + pulse, 0);
    ctx.lineTo(-6 + pulse, -9);
    ctx.lineTo(-2 + pulse, 0);
    ctx.lineTo(-6 + pulse, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawMultiverseSpark(
    ctx: CanvasRenderingContext2D,
    sp: MultiverseSpark,
    time: number,
    highGfx: boolean
  ): void {
    const bob = Math.sin(time * 6 + sp.bobPhase) * 5;
    ctx.save();
    if (highGfx) {
      ctx.fillStyle = 'rgba(163, 255, 18, 0.28)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y - 14 + bob, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a3ff12';
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 14 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright lightning crystal core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sp.x + 1, sp.y - 21 + bob);
    ctx.lineTo(sp.x - 4, sp.y - 13 + bob);
    ctx.lineTo(sp.x + 1, sp.y - 13 + bob);
    ctx.lineTo(sp.x - 2, sp.y - 7 + bob);
    ctx.lineTo(sp.x + 5, sp.y - 15 + bob);
    ctx.lineTo(sp.x, sp.y - 15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawShieldBarrier(
    ctx: CanvasRenderingContext2D,
    sh: ShieldBarrier,
    time: number,
    highGfx: boolean
  ): void {
    ctx.save();
    const alpha = 0.42 + Math.sin(time * 9) * 0.1;
    if (highGfx) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(sh.x - 6, sh.y - 26, sh.w + 12, sh.h + 32);
    }
    ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.5;
    ctx.fillRect(sh.x, sh.y - 22, sh.w, sh.h + 22);
    ctx.strokeRect(sh.x, sh.y - 22, sh.w, sh.h + 22);

    this.drawWorldBar(ctx, sh.x + sh.w / 2, sh.y - 30, Math.min(64, sh.w), 4, sh.timer / sh.maxTimer, '#38bdf8');
    ctx.restore();
  }

  private drawArenaBush(
    ctx: CanvasRenderingContext2D,
    bush: ArenaBush,
    time: number,
    highGfx: boolean
  ): void {
    const sprite = ASSETS.getSprite('prop_bush');
    if (sprite) {
      const sz = bush.radius * 2.15;
      ctx.drawImage(sprite, bush.x - sz / 2, bush.y - sz * 0.65, sz, sz);
      return;
    }

    ctx.save();
    const sway = Math.sin(time * 2.2 + bush.x * 0.02) * 2;
    if (highGfx) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(bush.x, bush.y + 8, bush.radius * 0.95, bush.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered urban tactical bush clusters
    ctx.strokeStyle = '#0c1610';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    const puffs: Array<[number, number, number, string]> = [
      [-bush.radius * 0.42, 4, bush.radius * 0.54, '#14532d'],
      [bush.radius * 0.42, 4, bush.radius * 0.54, '#14532d'],
      [0, -10 + sway * 0.4, bush.radius * 0.68, '#166534'],
      [-bush.radius * 0.24, -4 + sway * 0.3, bush.radius * 0.45, '#15803d'],
      [bush.radius * 0.24, -4 - sway * 0.3, bush.radius * 0.45, '#15803d'],
    ];
    for (const [ox, oy, r, col] of puffs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bush.x + ox, bush.y + oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Subtle neon leaf highlights
    ctx.fillStyle = 'rgba(163, 255, 18, 0.22)';
    ctx.beginPath();
    ctx.arc(bush.x - 8, bush.y - 12 + sway * 0.4, bush.radius * 0.2, 0, Math.PI * 2);
    ctx.arc(bush.x + 12, bush.y - 4 - sway * 0.3, bush.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawGroundTelegraph(ctx: CanvasRenderingContext2D, tg: GroundTelegraph): void {
    ctx.save();
    const progress = Math.max(0, Math.min(1, 1 - tg.timer / Math.max(0.05, tg.maxTimer)));
    const isShield = tg.kind === 'shield_drop';
    const strokeCol = isShield ? '#38bdf8' : '#ef4444';
    const fillCol = isShield ? 'rgba(56, 189, 248, 0.28)' : 'rgba(239, 68, 68, 0.32)';

    // Outer target boundary
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Filling inner warning disc (fills over 0.7s before impact!)
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, tg.radius * progress, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, tg.radius * progress, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawArenaStorm(ctx: CanvasRenderingContext2D, sim: CitySimulation): void {
    ctx.save();
    ctx.strokeStyle = '#a3ff12';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sim.arena.stormCenterX, sim.arena.stormCenterY, sim.arena.stormRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(163, 255, 18, 0.18)';
    ctx.lineWidth = 900;
    ctx.beginPath();
    ctx.arc(
      sim.arena.stormCenterX,
      sim.arena.stormCenterY,
      sim.arena.stormRadius + 450,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // PROJECTILES, PARTICLES, FLOATING TEXTS, EDGE ARROW & MINIMAP
  // --------------------------------------------------------------------------
  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    highGfx: boolean,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    ctx.save();
    ctx.strokeStyle = '#14181f';
    ctx.lineWidth = CONFIG.OUTLINE_WIDTH;
    for (const p of sim.projectiles) {
      if (!p.active) continue;
      if (!isRectInFrustum(p.x - 20, p.y - 20, 40, 40, viewLeft, viewRight, viewTop, viewBottom, 80)) {
        continue;
      }
      if (highGfx && (p.style === 'super_beam' || p.style === 'ki')) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    ctx.save();
    for (const p of sim.particles) {
      if (!p.active) continue;
      if (p.x < viewLeft - 60 || p.x > viewRight + 60 || p.y < viewTop - 60 || p.y > viewBottom + 60) {
        continue;
      }
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z, p.size * alpha + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, sim: CitySimulation): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of sim.floatingTexts) {
      if (!ft.active) continue;
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.bold ? '900 18px "Russo One", sans-serif' : '700 14px "Russo One", sans-serif';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = ft.bold ? 4 : 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  /** Layer 1/2: Glowing Neon-Green Hoverboard Turbo Lanes (+50% Speed), STRICTLY on paved roads ONLY */
  private drawHoverboardTurboLanes(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    isNight: boolean,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    const time = sim.time;
    for (const lane of HOVERBOARD_TURBO_LANES) {
      // Strict tier & obstacle guard: NEVER draw in locked sectors or over any building/house/yard
      if (lane.minTier > sim.expansionTier) continue;
      if (!isTurboLaneValid(lane, CITY_FORBIDDEN_TURBO_ZONES, CITY_ROAD_RECTS)) continue;
      if (!isRectInFrustum(lane.x, lane.y, lane.w, lane.h, viewLeft, viewRight, viewTop, viewBottom, 120)) {
        continue;
      }
      ctx.save();
      ctx.fillStyle = isNight ? 'rgba(34, 197, 94, 0.24)' : 'rgba(74, 222, 128, 0.19)';
      ctx.strokeStyle = isNight ? '#a3ff12' : '#4ade80';
      ctx.lineWidth = 2.2;
      ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
      ctx.strokeRect(lane.x, lane.y, lane.w, lane.h);

      // Animated scrolling neon chevron arrows clipped strictly inside road lane
      ctx.beginPath();
      ctx.rect(lane.x + 2, lane.y + 2, lane.w - 4, lane.h - 4);
      ctx.clip();

      const horizontal = lane.w > lane.h;
      const spacing = 54;
      const scroll = (time * 95) % spacing;
      ctx.strokeStyle = isNight ? '#ccff33' : '#a3ff12';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (horizontal) {
        const cy = lane.y + lane.h / 2;
        const dir = lane.dirX >= 0 ? 1 : -1;
        const startX = lane.x - spacing + (dir > 0 ? scroll : spacing - scroll);
        for (let cx = startX; cx <= lane.x + lane.w + spacing; cx += spacing) {
          ctx.beginPath();
          ctx.moveTo(cx - dir * 10, cy - 11);
          ctx.lineTo(cx + dir * 6, cy);
          ctx.lineTo(cx - dir * 10, cy + 11);
          ctx.stroke();
        }
      } else {
        const cx = lane.x + lane.w / 2;
        const dir = lane.dirY >= 0 ? 1 : -1;
        const startY = lane.y - spacing + (dir > 0 ? scroll : spacing - scroll);
        for (let cy = startY; cy <= lane.y + lane.h + spacing; cy += spacing) {
          ctx.beginPath();
          ctx.moveTo(cx - 11, cy - dir * 10);
          ctx.lineTo(cx, cy + dir * 6);
          ctx.lineTo(cx + 11, cy - dir * 10);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  /** Layer 2: Scorched Comic Explosion Craters */
  private drawGroundCraters(
    ctx: CanvasRenderingContext2D,
    sim: CitySimulation,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ): void {
    ctx.save();
    for (const c of sim.craters) {
      if (!isRectInFrustum(c.x - c.radius, c.y - c.radius, c.radius * 2, c.radius * 2, viewLeft, viewRight, viewTop, viewBottom, 40)) {
        continue;
      }
      const alpha = Math.min(1, c.life / 3) * 0.65;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#0b0e18';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.radius, c.radius * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e2438';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Radiating comic fracture cracks
      ctx.strokeStyle = '#090c14';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.3;
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(a) * c.radius * 0.45, c.y + Math.sin(a) * c.radius * 0.28);
        ctx.lineTo(c.x + Math.cos(a) * c.radius * 1.22, c.y + Math.sin(a) * c.radius * 0.72);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Layer 5: Streets of Rage 4 Comic Starburst Impact Popups ("BAM!", "ZAP!", "CRACK!", "KO!") */
  private drawComicPopups(ctx: CanvasRenderingContext2D, sim: CitySimulation): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const cp of sim.comicPopups) {
      const t = 1 - cp.life / cp.maxLife;
      const popScale = t < 0.18 ? 0.6 + (t / 0.18) * 0.55 : 1.15 - (t - 0.18) * 0.25;
      const alpha = Math.min(1, cp.life / 0.22);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(cp.x, cp.y);
      ctx.rotate(cp.tilt);
      ctx.scale(popScale, popScale);

      // Spiky 8-point comic burst polygon behind text
      ctx.fillStyle = '#0a0a0f';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 === 0 ? 34 : 21;
        const a = (i * Math.PI) / 8;
        const sx = Math.cos(a) * r * 1.25;
        const sy = Math.sin(a) * r * 0.68;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = cp.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '900 18px "Russo One", sans-serif';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 4.5;
      ctx.strokeText(cp.text, 0, 1);
      ctx.fillStyle = cp.color;
      ctx.fillText(cp.text, 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Layer 6: Dynamic Offscreen Night Darkness Mask with soft radial gradient light cutouts
   * (Half-resolution offscreen canvas keeps mobile frame times crisp at 60fps!)
   */
  private drawDynamicNightLighting(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    sim: CitySimulation,
    camX: number,
    camY: number,
    worldScale: number,
    darkAlpha: number,
    isBlackout: boolean
  ): void {
    const lw = Math.max(64, Math.ceil(width * 0.5));
    const lh = Math.max(64, Math.ceil(height * 0.5));
    if (!this.lightCanvas) {
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');
    }
    if (!this.lightCanvas || !this.lightCtx) return;
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }

    const lctx = this.lightCtx;
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    // Deep cel-shaded midnight navy-violet (never muddy grey!)
    lctx.fillStyle = isBlackout
      ? `rgba(8, 10, 26, ${Math.min(0.84, darkAlpha + 0.1)})`
      : `rgba(12, 16, 38, ${darkAlpha.toFixed(3)})`;
    lctx.fillRect(0, 0, lw, lh);

    // Punch soft radial light cutouts using destination-out
    lctx.globalCompositeOperation = 'destination-out';
    const punchLight = (wx: number, wy: number, worldRadius: number, strength = 0.95) => {
      const sx = (width / 2 + (wx - camX) * worldScale) * 0.5;
      const sy = (height / 2 + (wy - camY) * worldScale) * 0.5;
      const sr = worldRadius * worldScale * 0.5;
      if (sx + sr < 0 || sx - sr > lw || sy + sr < 0 || sy - sr > lh || sr <= 1) return;
      const g = lctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${(strength * 0.55).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, sr, 0, Math.PI * 2);
      lctx.fill();
    };

    // 1. Central SHAMABOND Fountain & Combat Portal neon oasis
    punchLight(CONFIG.FOUNTAIN_X, CONFIG.FOUNTAIN_Y, isBlackout ? 190 : 285, 0.96);
    const portal = CONFIG.BUILDINGS.find((b) => b.id === 'portal');
    if (portal) {
      punchLight(portal.x + portal.w / 2, portal.y + portal.h / 2, isBlackout ? 130 : 210, 0.9);
    }

    // 2. Player local visibility lantern + extra hoverboard neon aura
    if (!sim.player.dead) {
      punchLight(sim.player.x, sim.player.y - 16, sim.player.hoverboard ? 195 : 145, 0.92);
    }

    // 3. Plaza streetlamps (dimmed during Neon Blackout until generators are restarted)
    if (!isBlackout) {
      const lamps: Array<[number, number]> = [
        [430 + OX, 680 + OY], [780 + OX, 680 + OY], [1610 + OX, 680 + OY], [1960 + OX, 680 + OY],
        [430 + OX, 1140 + OY], [780 + OX, 1140 + OY], [1610 + OX, 1140 + OY], [1960 + OX, 1140 + OY],
      ];
      for (const [lx, ly] of lamps) {
        punchLight(lx, ly - 14, 155, 0.85);
      }
    }

    // 4. Car headlights beaming forward along their lane
    for (const car of sim.traffic) {
      const dirX = Math.sign(car.vx);
      const dirY = Math.sign(car.vy);
      punchLight(car.x + dirX * 58, car.y + dirY * 58, 125, 0.88);
    }

    // 5. Flying glowing projectiles
    for (const proj of sim.projectiles) {
      if (!proj.active) continue;
      punchLight(proj.x, proj.y, proj.isSuper ? 120 : 68, 0.85);
    }

    lctx.restore();

    // Composite half-res smooth night mask over viewport
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.lightCanvas, 0, 0, width, height);

    // Subtle additive neon rim glow over the SHAMABOND fountain water
    const fx = width / 2 + (CONFIG.FOUNTAIN_X - camX) * worldScale;
    const fy = height / 2 + (CONFIG.FOUNTAIN_Y - camY) * worldScale;
    if (fx > -240 && fx < width + 240 && fy > -240 && fy < height + 240) {
      ctx.fillStyle = isBlackout ? 'rgba(74, 222, 128, 0.09)' : 'rgba(132, 255, 46, 0.13)';
      ctx.beginPath();
      ctx.arc(fx, fy, 175 * worldScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWorldBar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    ratio: number,
    color: string
  ): void {
    const r = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#0b0e13';
    ctx.fillRect(cx - w / 2 - 1, cy - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(cx - w / 2, cy, w * r, h);
  }

  private drawCctvOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }
    if (Math.floor(time * 2) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(46, 46, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText('CCTV КАМЕРА · ДВИЖИ С ДЖОЙСТИКА ИЛИ WASD', 64, 51);
    ctx.restore();
  }

  private drawEdgeNavArrow(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camX: number,
    camY: number,
    worldScale: number,
    playerX: number,
    playerY: number,
    target: { x: number; y: number; labelBg: string; color: string }
  ): void {
    const sx = w / 2 + (target.x - camX) * worldScale;
    const sy = h / 2 + (target.y - camY) * worldScale;
    const distMeters = Math.max(1, Math.round(Math.hypot(target.x - playerX, target.y - playerY) / 14));

    const padX = 115;
    const padY = 82;
    const onScreen = sx > padX && sx < w - padX && sy > padY && sy < h - padY;

    const angle = Math.atan2(sy - h / 2, sx - w / 2);
    const px = onScreen ? sx : Math.max(padX, Math.min(w - padX, w / 2 + Math.cos(angle) * (w * 0.44)));
    const py = onScreen ? sy - 46 : Math.max(padY, Math.min(h - padY, h / 2 + Math.sin(angle) * (h * 0.41)));

    ctx.save();
    ctx.translate(px, py);

    ctx.save();
    ctx.rotate(onScreen ? Math.PI / 2 : angle);
    ctx.fillStyle = target.color;
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const text = `${target.labelBg} — ${distMeters}м`;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    const tw = ctx.measureText(text).width + 18;
    ctx.fillStyle = 'rgba(13, 16, 21, 0.9)';
    ctx.strokeStyle = target.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, 14, tw, 22, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 25);

    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    w: number,
    _h: number,
    sim: CitySimulation,
    isNight: boolean
  ): void {
    const mapW = 156;
    const mapH = 122;
    const mx = w - mapW - 16;
    const my = 62;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 16, 21, 0.92)';
    ctx.strokeStyle = isNight ? '#4ade80' : '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mx, my, mapW, mapH, 6);
    ctx.fill();
    ctx.stroke();

    const innerH = mapH - 18;
    const worldW = sim.mode === 'arena' ? sim.arena.mapWidth : CONFIG.WORLD_W;
    const worldH = sim.mode === 'arena' ? sim.arena.mapHeight : CONFIG.WORLD_H;
    const sx = (wx: number) => mx + 6 + (wx / worldW) * (mapW - 12);
    const sy = (wy: number) => my + 6 + (wy / worldH) * (innerH - 8);

    if (sim.mode === 'city') {
      // Draw Districts & Locked Expansion Shading
      for (const d of CONFIG.DISTRICTS) {
        const locked = d.minTier > sim.expansionTier;
        ctx.fillStyle = locked ? 'rgba(239, 68, 68, 0.22)' : 'rgba(148, 163, 184, 0.16)';
        ctx.fillRect(
          sx(d.x),
          sy(d.y),
          (d.w / worldW) * (mapW - 12),
          (d.h / worldH) * (innerH - 8)
        );
      }

      // Red lock border outline
      if (sim.expansionTier < 2) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          sx(CONFIG.BASE_MIN),
          sy(CONFIG.BASE_MIN),
          ((CONFIG.BASE_MAX - CONFIG.BASE_MIN) / worldW) * (mapW - 12),
          ((CONFIG.BASE_MAX - CONFIG.BASE_MIN) / worldH) * (innerH - 8)
        );
      }

      // Fountain neon green center dot
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(sx(CONFIG.FOUNTAIN_X), sy(CONFIG.FOUNTAIN_Y), 3, 0, Math.PI * 2);
      ctx.fill();

      // House Plots (#1 lime, Party Friends teal/blue-green, unlocked AI cyan)
      for (const plot of sim.housePlots) {
        if (plot.sectorTier > sim.expansionTier) continue;
        if (plot.isPartyFriend) {
          ctx.fillStyle = '#2dd4bf';
          ctx.fillRect(sx(plot.x) - 2, sy(plot.y) - 2, 4.5, 4.5);
        } else {
          ctx.fillStyle = plot.isPlayerPlot ? '#a3ff12' : '#38bdf8';
          ctx.fillRect(sx(plot.x) - 1.5, sy(plot.y) - 1.5, 3.5, 3.5);
        }
      }

      // Roaming AI Citizens dots
      for (const ai of sim.aiCitizens) {
        ctx.fillStyle = ai.isPartyFriend ? '#2dd4bf' : '#facc15';
        ctx.fillRect(sx(ai.x) - 1, sy(ai.y) - 1, ai.isPartyFriend ? 2.5 : 2, ai.isPartyFriend ? 2.5 : 2);
      }

      // Active Operation / Event / Mission ping
      if (sim.activeOperation) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(sx(sim.activeOperation.targetX), sy(sim.activeOperation.targetY), 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (sim.activeEvent?.boss) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(sx(sim.activeEvent.boss.x), sy(sim.activeEvent.boss.y), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // COMBAT v2 Arena Minimap (supports 1900x1900 & 3200x1800 Clan War)
      if (sim.arena.mapId === 'clan_war') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(sx(40), sy(120), (560 / worldW) * (mapW - 12), ((worldH - 240) / worldH) * (innerH - 8));
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.fillRect(sx(worldW - 600), sy(120), (560 / worldW) * (mapW - 12), ((worldH - 240) / worldH) * (innerH - 8));
      }

      // Draw major indestructible walls / chasms subtly
      for (const ob of sim.arena.obstacles) {
        if (!ob.alive || ob.destructible) continue;
        ctx.fillStyle = ob.kind === 'chasm' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(148, 163, 184, 0.28)';
        ctx.fillRect(
          sx(ob.x),
          sy(ob.y),
          Math.max(1.5, (ob.w / worldW) * (mapW - 12)),
          Math.max(1.5, (ob.h / worldH) * (innerH - 8))
        );
      }

      // Storm circle only in Battle Royale Solo / Duo
      if (sim.arena.hasStorm) {
        ctx.strokeStyle = '#a3ff12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(
          sx(sim.arena.stormCenterX),
          sy(sim.arena.stormCenterY),
          (sim.arena.stormRadius / worldW) * (mapW - 12),
          (sim.arena.stormRadius / worldH) * (innerH - 8),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      // Multiverse Sparks
      ctx.fillStyle = '#a3ff12';
      for (const sp of sim.arena.sparks) {
        if (!sp.collected) {
          ctx.fillRect(sx(sp.x) - 1, sy(sp.y) - 1, 2, 2);
        }
      }

      // Combatants: Blue Allies, Red Enemies (hidden if concealed in bush), Orange Mini-Bosses
      for (const e of sim.enemies) {
        if (!e.alive || e.koTimer > 0) continue;
        if (
          e.kind === 'arena_bot' &&
          !e.isAlly &&
          !sim.arena.spectating &&
          !isEntityVisibleToEnemy(
            e.x,
            e.y,
            Boolean(e.inBush),
            (e.stealthBrokenTimer ?? 0) > 0,
            sim.player.x,
            sim.player.y
          )
        ) {
          continue;
        }
        if (e.kind === 'arena_miniboss') {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(sx(e.x) - 2.5, sy(e.y) - 2.5, 5, 5);
        } else {
          ctx.fillStyle = e.isAlly ? '#38bdf8' : '#ef4444';
          ctx.fillRect(sx(e.x) - 1.5, sy(e.y) - 1.5, 3, 3);
        }
      }
    }

    // Player bright white marker
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx(sim.player.x), sy(sim.player.y), 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Footer Cue
    const arenaShortMap: Record<string, string> = {
      police: 'ПОЛИЦИЯ',
      school: 'УЧИЛИЩЕ',
      pyramid: 'ПИРАМИДА',
      clan_war: 'КЛАН 12v12',
    };
    ctx.fillStyle = '#a3ff12';
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      sim.mode === 'city'
        ? `КАРТА [M] · ${sim.population} ИГРАЧИ`
        : arenaShortMap[sim.arena.mapId] ?? 'АРЕНА КАРТА',
      mx + mapW / 2,
      my + mapH - 9
    );

    ctx.restore();
  }
}
