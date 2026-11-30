// ============================================================================
// MODULE: NETWORK — Unified Server Clock, Anti-Dupe Action Validation,
//                   60fps Remote Interpolation, Ping, Reconnect & Match Queue
// ============================================================================

import { CombatMapChoice, CombatModeId, COMBAT_MODES } from './combat';

export type NetworkActionType = 'pickup_crate' | 'pickup_spark' | 'destroy_prop' | 'collect_drop';

export interface NetworkActionResult {
  accepted: boolean;
  netId: string;
  serverTime: number;
}

export interface MatchQueueState {
  active: boolean;
  mode: CombatModeId;
  mapChoice: CombatMapChoice;
  elapsed: number;
  maxSeconds: number;
  foundPlayers: number;
  targetPlayers: number;
}

class NetworkManager {
  private clockOffsetMs = 0; // Simulates synchronized server epoch delta
  private claimedNetIds: Set<string> = new Set();
  private pingMs = 28;
  private pingAccum = 0;

  public disconnected = false;
  public manualDisconnectSim = false;
  public reconnectTimer = 30;
  public botTakeoverActive = false;
  public onlineEventsBound = false;

  public bindConnectivityListeners(): void {
    if (this.onlineEventsBound || typeof window === 'undefined') return;
    this.onlineEventsBound = true;
    window.addEventListener('offline', () => {
      this.setDisconnected(true, false);
    });
    window.addEventListener('online', () => {
      if (!this.manualDisconnectSim) {
        this.setDisconnected(false, false);
      }
    });
  }

  /** Unified clock used to synchronize the 7-minute Day/Night cycle & city events */
  public getServerTime(): number {
    return Date.now() + this.clockOffsetMs;
  }

  /** Reset per-match / per-session anti-dupe registry */
  public resetSessionClaims(): void {
    this.claimedNetIds.clear();
  }

  /**
   * Anti-dupe validation for every crate, Multiverse Spark, and destructible prop.
   * Guarantees an entity with a given netId can only be claimed/destroyed once.
   */
  public requestAction(type: NetworkActionType, netId: string): NetworkActionResult {
    const key = `${type}:${netId}`;
    if (!netId || this.claimedNetIds.has(key)) {
      return { accepted: false, netId, serverTime: this.getServerTime() };
    }
    this.claimedNetIds.add(key);
    return { accepted: true, netId, serverTime: this.getServerTime() };
  }

  public isActionClaimed(type: NetworkActionType, netId: string): boolean {
    return this.claimedNetIds.has(`${type}:${netId}`);
  }

  /**
   * Smooth 60fps interpolation for remote players / AI citizens
   */
  public interpolatePosition(
    entity: { x: number; y: number; targetX?: number; targetY?: number },
    dt: number,
    smoothing = 12
  ): void {
    if (entity.targetX === undefined || entity.targetY === undefined) return;
    const t = 1 - Math.exp(-smoothing * Math.max(0.001, dt));
    entity.x += (entity.targetX - entity.x) * t;
    entity.y += (entity.targetY - entity.y) * t;
  }

  public setDisconnected(state: boolean, manual = false): void {
    this.manualDisconnectSim = manual ? state : this.manualDisconnectSim && state;
    if (state) {
      this.disconnected = true;
      this.reconnectTimer = 30;
      this.botTakeoverActive = true;
    } else {
      this.disconnected = false;
      this.reconnectTimer = 30;
      this.botTakeoverActive = false;
    }
  }

  public tryReconnectNow(): void {
    this.manualDisconnectSim = false;
    this.disconnected = false;
    this.reconnectTimer = 30;
    this.botTakeoverActive = false;
  }

  public update(dt: number): void {
    this.pingAccum += dt;
    if (this.pingAccum >= 1.2) {
      this.pingAccum = 0;
      if (this.disconnected) {
        this.pingMs = 999;
      } else {
        // Gentle realistic mobile ping fluctuation (24–62 ms)
        const target = 24 + Math.floor(Math.random() * 38);
        this.pingMs = Math.round(this.pingMs * 0.6 + target * 0.4);
      }
    }

    if (this.disconnected) {
      this.reconnectTimer = Math.max(0, this.reconnectTimer - dt);
      this.botTakeoverActive = true;
      if (this.reconnectTimer <= 0 && !this.manualDisconnectSim) {
        this.tryReconnectNow();
      }
    }
  }

  public getPingInfo(): { ms: number; bars: 1 | 2 | 3 | 4; color: string } {
    if (this.disconnected || this.pingMs >= 250) {
      return { ms: this.pingMs, bars: 1, color: '#ef4444' };
    }
    if (this.pingMs >= 110) {
      return { ms: this.pingMs, bars: 2, color: '#f59e0b' };
    }
    if (this.pingMs >= 55) {
      return { ms: this.pingMs, bars: 3, color: '#a3ff12' };
    }
    return { ms: this.pingMs, bars: 4, color: '#4ade80' };
  }

  /** Create a 10-second matchmaking queue state before an arena match */
  public createMatchQueue(
    mode: CombatModeId,
    mapChoice: CombatMapChoice,
    partySize: number
  ): MatchQueueState {
    const targetPlayers = COMBAT_MODES[mode].totalCombatants;
    const initial = Math.min(targetPlayers, Math.max(1, partySize));
    return {
      active: true,
      mode,
      mapChoice,
      elapsed: 0,
      maxSeconds: 10,
      foundPlayers: initial,
      targetPlayers,
    };
  }

  /** Advance matchmaking queue; returns true when ready to launch (full or 10s elapsed -> auto-fill bots) */
  public stepMatchQueue(queue: MatchQueueState, dt: number): boolean {
    if (!queue.active) return false;
    queue.elapsed = Math.min(queue.maxSeconds, queue.elapsed + dt);
    const progress = queue.elapsed / queue.maxSeconds;
    // Simulate realistic players joining over the first 8.5s, then filling remaining slots with bots
    const simulatedTarget = Math.min(
      queue.targetPlayers - 1,
      Math.max(queue.foundPlayers, Math.floor(1 + progress * (queue.targetPlayers * 0.78)))
    );
    queue.foundPlayers = Math.max(queue.foundPlayers, simulatedTarget);
    if (queue.elapsed >= queue.maxSeconds) {
      queue.foundPlayers = queue.targetPlayers;
      queue.active = false;
      return true;
    }
    return false;
  }
}

export const NETWORK = new NetworkManager();
