import type { ServerItem } from '@/api/types';
import { createInitialDemoState, DEFAULT_TELEMETRY_BASELINES, DEMO_STATE_VERSION } from './seed';
import type { DemoState, LiveServerTelemetry, TelemetryBaseline } from './types';

export const DEMO_STORAGE_KEY = 'lite_plus_next_demo_state_v1';
const MAX_AUDIT_LOGS = 50;
const MAX_ALERT_EVENTS = 50;

type Listener = () => void;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function baselineForServer(server: ServerItem): TelemetryBaseline {
  const known = DEFAULT_TELEMETRY_BASELINES[server.uuid];
  if (known) return known;
  const h = hashSeed(server.uuid || server.name);
  const cpuBase = 14 + (h % 20);
  const memBase = 24 + (h % 22);
  const latencyBase = 28 + (h % 110);
  return {
    cpuBase,
    cpuMin: Math.max(5, cpuBase - 8),
    cpuMax: Math.min(68, cpuBase + 16),
    memBase,
    memMin: Math.max(15, memBase - 7),
    memMax: Math.min(72, memBase + 14),
    upBpsBase: 12_000_000 + (h % 35) * 1_000_000,
    downBpsBase: 18_000_000 + (h % 45) * 1_000_000,
    latencyBase,
    latencyMin: Math.max(12, latencyBase - 9),
    latencyMax: latencyBase + 15,
    tcpConnsBase: 80 + (h % 220),
    udpConnsBase: 20 + (h % 70),
  };
}

export class DemoStore {
  private state: DemoState;
  private telemetry = new Map<string, LiveServerTelemetry>();
  private listeners = new Set<Listener>();
  private tickerId: ReturnType<typeof setInterval> | null = null;
  private persistedBytes = 0;

  constructor(private readonly enablePersistence = true) {
    this.state = this.loadInitialState();
    this.syncTelemetrySlots();
  }

  private loadInitialState(): DemoState {
    if (!this.enablePersistence || typeof window === 'undefined') {
      return createInitialDemoState();
    }
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (!raw) return createInitialDemoState();
      const parsed = JSON.parse(raw) as Partial<DemoState>;
      if (parsed.version !== DEMO_STATE_VERSION || !Array.isArray(parsed.servers)) {
        return createInitialDemoState();
      }
      this.persistedBytes = raw.length;
      return {
        ...createInitialDemoState(),
        ...parsed,
      };
    } catch {
      return createInitialDemoState();
    }
  }

  private syncTelemetrySlots(): void {
    const activeUuids = new Set<string>();
    for (const srv of this.state.servers) {
      activeUuids.add(srv.uuid);
      if (!this.telemetry.has(srv.uuid)) {
        const base = baselineForServer(srv);
        const memTotal = srv.mem_total_bytes || 2 * 1024 * 1024 * 1024;
        this.telemetry.set(srv.uuid, {
          cpu_pct: srv.cpu_pct ?? base.cpuBase,
          mem_pct: srv.mem_pct ?? base.memBase,
          mem_used_bytes: srv.mem_used_bytes ?? Math.round((memTotal * base.memBase) / 100),
          disk_pct: srv.disk_pct ?? 21.4,
          load_1: srv.load_1 ?? round1(base.cpuBase / 55),
          load_5: srv.load_5 ?? round1(base.cpuBase / 60),
          load_15: srv.load_15 ?? round1(base.cpuBase / 65),
          net_up_bps: srv.net_up_bps ?? base.upBpsBase,
          net_down_bps: srv.net_down_bps ?? base.downBpsBase,
          net_in_total: srv.net_in_total ?? 120 * 1024 * 1024 * 1024,
          net_out_total: srv.net_out_total ?? 110 * 1024 * 1024 * 1024,
          month_used_bytes: srv.month_used_bytes ?? 230 * 1024 * 1024 * 1024,
          uptime_sec: srv.uptime_sec ?? 864_000,
          tcp_conns: srv.tcp_conns ?? base.tcpConnsBase,
          udp_conns: srv.udp_conns ?? base.udpConnsBase,
          avg_latency_ms: srv.avg_latency_ms ?? base.latencyBase,
        });
      }
    }
    for (const key of this.telemetry.keys()) {
      if (!activeUuids.has(key)) {
        this.telemetry.delete(key);
      }
    }
  }

  /**
   * Bounded random walk telemetry tick (runs purely in memory; zero localStorage writes).
   */
  public tickTelemetry(elapsedSec = 3.5): void {
    this.syncTelemetrySlots();
    const nowIso = new Date().toISOString();
    for (const srv of this.state.servers) {
      if (!srv.online) continue;
      const base = baselineForServer(srv);
      const cur = this.telemetry.get(srv.uuid);
      if (!cur) continue;

      // Mean-reverting smooth drift so metrics look genuinely alive without wild jumps
      const cpuDrift = (Math.random() - 0.5) * 4.2 + (base.cpuBase - cur.cpu_pct) * 0.14;
      const memDrift = (Math.random() - 0.5) * 1.4 + (base.memBase - cur.mem_pct) * 0.12;
      const latDrift = (Math.random() - 0.5) * 3.0 + (base.latencyBase - cur.avg_latency_ms) * 0.18;

      cur.cpu_pct = round1(clamp(cur.cpu_pct + cpuDrift, base.cpuMin, base.cpuMax));
      cur.mem_pct = round1(clamp(cur.mem_pct + memDrift, base.memMin, base.memMax));
      const memTotal = srv.mem_total_bytes || 2 * 1024 * 1024 * 1024;
      cur.mem_used_bytes = Math.round((memTotal * cur.mem_pct) / 100);
      cur.load_1 = round1(clamp(cur.cpu_pct / 50 + (Math.random() - 0.5) * 0.08, 0.08, 3.5));
      cur.load_5 = round1(cur.load_5 * 0.85 + cur.load_1 * 0.15);
      cur.load_15 = round1(cur.load_15 * 0.92 + cur.load_5 * 0.08);

      const upFactor = 0.82 + Math.random() * 0.36;
      const downFactor = 0.82 + Math.random() * 0.36;
      cur.net_up_bps = Math.round(cur.net_up_bps * 0.65 + base.upBpsBase * upFactor * 0.35);
      cur.net_down_bps = Math.round(cur.net_down_bps * 0.65 + base.downBpsBase * downFactor * 0.35);

      const deltaUpBytes = Math.round((cur.net_up_bps / 8) * elapsedSec);
      const deltaDownBytes = Math.round((cur.net_down_bps / 8) * elapsedSec);
      cur.net_out_total += deltaUpBytes;
      cur.net_in_total += deltaDownBytes;
      cur.month_used_bytes += deltaUpBytes + deltaDownBytes;
      cur.uptime_sec += Math.round(elapsedSec);

      cur.tcp_conns = Math.max(12, Math.round(cur.tcp_conns + (Math.random() - 0.5) * 14 + (base.tcpConnsBase - cur.tcp_conns) * 0.15));
      cur.udp_conns = Math.max(4, Math.round(cur.udp_conns + (Math.random() - 0.5) * 6 + (base.udpConnsBase - cur.udp_conns) * 0.15));
      cur.avg_latency_ms = round1(clamp(cur.avg_latency_ms + latDrift, base.latencyMin, base.latencyMax));

      // Keep monitor target readings gently aligned in memory too
      for (const target of this.state.monitorTargets) {
        const reading = target.node_metrics[srv.uuid];
        if (reading && target.kind === 'latency') {
          reading.avg_rtt_ms = round1(
            clamp(reading.avg_rtt_ms + (Math.random() - 0.5) * 2.4, Math.max(8, base.latencyMin - 4), base.latencyMax + 25),
          );
          reading.updated_at = nowIso;
        }
      }
    }
  }

  public startTicker(intervalMs = 3500): void {
    if (this.tickerId !== null || typeof window === 'undefined') return;
    this.tickerId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      this.tickTelemetry(intervalMs / 1000);
    }, intervalMs);
  }

  public stopTicker(): void {
    if (this.tickerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.tickerId);
      this.tickerId = null;
    }
  }

  public getState(): DemoState {
    return this.state;
  }

  public getLiveServers(): ServerItem[] {
    this.syncTelemetrySlots();
    const nowIso = new Date().toISOString();
    return this.state.servers.map((srv) => {
      const live = this.telemetry.get(srv.uuid);
      if (!live || !srv.online) {
        return {
          ...srv,
          cpu_pct: 0,
          mem_pct: 0,
          net_up_bps: 0,
          net_down_bps: 0,
          avg_latency_ms: 0,
        };
      }
      return {
        ...srv,
        last_seen_at: nowIso,
        ...live,
        latencies: this.state.monitorTargets
          .filter((t) => t.kind === 'latency' && t.bound_node_uuids.includes(srv.uuid))
          .map((t) => {
            const m = t.node_metrics[srv.uuid];
            return {
              target_id: t.id,
              target_name: t.name,
              avg_rtt_ms: m?.avg_rtt_ms ?? live.avg_latency_ms,
              loss_pct: m?.loss_pct ?? 0,
              updated_at: m?.updated_at ?? nowIso,
            };
          }),
      };
    });
  }

  public persist(): void {
    this.syncTelemetrySlots();
    if (this.state.auditLogs.length > MAX_AUDIT_LOGS) {
      this.state.auditLogs = this.state.auditLogs.slice(0, MAX_AUDIT_LOGS);
    }
    if (this.state.alertEvents.length > MAX_ALERT_EVENTS) {
      this.state.alertEvents = this.state.alertEvents.slice(0, MAX_ALERT_EVENTS);
    }
    if (this.enablePersistence && typeof window !== 'undefined') {
      try {
        const serialized = JSON.stringify(this.state);
        window.localStorage.setItem(DEMO_STORAGE_KEY, serialized);
        this.persistedBytes = serialized.length;
      } catch {
        // Gracefully degrade to pure in-memory mode if QuotaExceededError or private mode
      }
    }
    this.notify();
  }

  public getPersistedBytes(): number {
    if (this.persistedBytes > 0) return this.persistedBytes;
    try {
      return JSON.stringify(this.state).length;
    } catch {
      return 0;
    }
  }

  public appendAudit(entry: {
    actor_type?: 'admin' | 'ai' | 'system' | 'cf_edge';
    actor_id?: string;
    action: string;
    target: string;
    status?: 'ok' | 'denied' | 'error';
    detail?: string | Record<string, unknown>;
  }): void {
    const nextId = (this.state.auditLogs[0]?.id ?? 5000) + 1;
    const detailObj: Record<string, unknown> =
      typeof entry.detail === 'string'
        ? { summary: entry.detail, target: entry.target }
        : { ...(entry.detail ?? {}), target: entry.target };
    this.state.auditLogs.unshift({
      id: nextId,
      actor_type: entry.actor_type ?? 'admin',
      actor_id: entry.actor_id ?? this.state.adminUsername,
      action: entry.action,
      resource_id: entry.target,
      status: entry.status ?? 'ok',
      detail: detailObj,
      created_at: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > MAX_AUDIT_LOGS) {
      this.state.auditLogs = this.state.auditLogs.slice(0, MAX_AUDIT_LOGS);
    }
  }

  public setAuthenticated(authenticated: boolean): void {
    this.state.authenticated = authenticated;
    this.persist();
  }

  public reset(): void {
    this.state = createInitialDemoState();
    this.telemetry.clear();
    this.syncTelemetrySlots();
    if (this.enablePersistence && typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    this.persist();
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const demoStore = new DemoStore(true);
