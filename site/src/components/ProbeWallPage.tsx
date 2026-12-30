import {
  Activity,
  ArrowDown,
  ArrowUp,
  Cpu,
  Globe,
  HardDrive,
  LayoutGrid,
  List,
  MemoryStick,
  Moon,
  Play,
  RefreshCw,
  Server,
  Shield,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const DEMO_STORAGE_KEY = 'lite_plus_next_demo_state_v1';
const GiB = 1024 * 1024 * 1024;
const TiB = 1024 * GiB;

interface ProbeServer {
  uuid: string;
  name: string;
  tags: string;
  region: string;
  region_override?: string;
  public_remark?: string;
  hidden?: boolean;
  bandwidth_text?: string;
  online: boolean;
  cpu_pct: number;
  mem_pct: number;
  mem_used_bytes: number;
  mem_total_bytes: number;
  disk_pct: number;
  disk_used_bytes: number;
  disk_total_bytes: number;
  net_up_bps: number;
  net_down_bps: number;
  month_used_bytes: number;
  traffic_limit_bytes: number;
  os?: string;
  arch?: string;
  cpu_cores?: number;
  uptime_sec: number;
  tcp_conns: number;
  udp_conns: number;
  avg_latency_ms: number;
  history: number[];
}

const FALLBACK_SERVERS: Omit<ProbeServer, 'history'>[] = [
  {
    uuid: 'srv-hk-bgp-01',
    name: '香港-BGP-入口',
    tags: '入口;BGP;低延迟',
    region: 'HK',
    public_remark: '香港 BGP 三网优化入口节点（演示）',
    bandwidth_text: '1000 Mbps',
    online: true,
    cpu_pct: 24.5,
    mem_pct: 38.2,
    mem_used_bytes: Math.round(1.53 * GiB),
    mem_total_bytes: 4 * GiB,
    disk_pct: 28.4,
    disk_used_bytes: Math.round(11.4 * GiB),
    disk_total_bytes: 40 * GiB,
    net_up_bps: 46_000_000,
    net_down_bps: 58_000_000,
    month_used_bytes: Math.round(814 * GiB),
    traffic_limit_bytes: 2 * TiB,
    os: 'Debian 12',
    arch: 'amd64',
    cpu_cores: 2,
    uptime_sec: 3_628_800,
    tcp_conns: 412,
    udp_conns: 94,
    avg_latency_ms: 24.8,
  },
  {
    uuid: 'srv-jp-cn2-02',
    name: '东京-CN2-中转',
    tags: '中转;CN2 GIA;主力',
    region: 'JP',
    public_remark: '东京 CN2 GIA 高可用骨干中转（演示）',
    bandwidth_text: '2500 Mbps',
    online: true,
    cpu_pct: 31.0,
    mem_pct: 44.6,
    mem_used_bytes: Math.round(1.78 * GiB),
    mem_total_bytes: 4 * GiB,
    disk_pct: 34.1,
    disk_used_bytes: Math.round(13.6 * GiB),
    disk_total_bytes: 40 * GiB,
    net_up_bps: 64_000_000,
    net_down_bps: 79_000_000,
    month_used_bytes: Math.round(1340 * GiB),
    traffic_limit_bytes: 3 * TiB,
    os: 'Debian 12',
    arch: 'amd64',
    cpu_cores: 4,
    uptime_sec: 5_184_200,
    tcp_conns: 628,
    udp_conns: 142,
    avg_latency_ms: 47.6,
  },
  {
    uuid: 'srv-sg-direct-03',
    name: '新加坡-直连',
    tags: '直连;亚太;备用',
    region: 'SG',
    public_remark: '新加坡低负载直连与流媒体分流节点（演示）',
    bandwidth_text: '1000 Mbps',
    online: true,
    cpu_pct: 19.2,
    mem_pct: 33.4,
    mem_used_bytes: Math.round(0.67 * GiB),
    mem_total_bytes: 2 * GiB,
    disk_pct: 22.8,
    disk_used_bytes: Math.round(9.1 * GiB),
    disk_total_bytes: 40 * GiB,
    net_up_bps: 28_000_000,
    net_down_bps: 36_000_000,
    month_used_bytes: Math.round(456 * GiB),
    traffic_limit_bytes: 2 * TiB,
    os: 'Ubuntu 24.04',
    arch: 'arm64',
    cpu_cores: 2,
    uptime_sec: 2_419_200,
    tcp_conns: 274,
    udp_conns: 68,
    avg_latency_ms: 62.4,
  },
  {
    uuid: 'srv-us-res-04',
    name: '芝加哥-家宽-落地',
    tags: '落地;家宽;AI解锁',
    region: 'US',
    public_remark: '美中住宅 IP 落地 · OpenAI / Netflix 全解锁（演示）',
    bandwidth_text: '1000 Mbps',
    online: true,
    cpu_pct: 16.8,
    mem_pct: 29.5,
    mem_used_bytes: Math.round(0.59 * GiB),
    mem_total_bytes: 2 * GiB,
    disk_pct: 19.6,
    disk_used_bytes: Math.round(5.9 * GiB),
    disk_total_bytes: 30 * GiB,
    net_up_bps: 31_000_000,
    net_down_bps: 42_000_000,
    month_used_bytes: Math.round(645 * GiB),
    traffic_limit_bytes: 5 * TiB,
    os: 'Debian 12',
    arch: 'amd64',
    cpu_cores: 2,
    uptime_sec: 4_147_200,
    tcp_conns: 196,
    udp_conns: 51,
    avg_latency_ms: 148.2,
  },
  {
    uuid: 'srv-de-edge-05',
    name: '法兰克福-边缘',
    tags: '欧洲;9929;落地',
    region: 'DE',
    public_remark: '欧洲 9929 精品落地节点（演示）',
    bandwidth_text: '1000 Mbps',
    online: true,
    cpu_pct: 12.4,
    mem_pct: 26.0,
    mem_used_bytes: Math.round(0.52 * GiB),
    mem_total_bytes: 2 * GiB,
    disk_pct: 17.3,
    disk_used_bytes: Math.round(5.2 * GiB),
    disk_total_bytes: 30 * GiB,
    net_up_bps: 15_000_000,
    net_down_bps: 19_000_000,
    month_used_bytes: Math.round(283 * GiB),
    traffic_limit_bytes: 2 * TiB,
    os: 'Debian 12',
    arch: 'arm64',
    cpu_cores: 2,
    uptime_sec: 1_900_800,
    tcp_conns: 118,
    udp_conns: 29,
    avg_latency_ms: 171.5,
  },
];

const REGION_FLAGS: Record<string, string> = {
  HK: '🇭🇰',
  JP: '🇯🇵',
  SG: '🇸🇬',
  US: '🇺🇸',
  DE: '🇩🇪',
  CN: '🇨🇳',
  TW: '🇹🇼',
  KR: '🇰🇷',
  GB: '🇬🇧',
  UK: '🇬🇧',
  FR: '🇫🇷',
  NL: '🇳🇱',
};

function regionFlag(code?: string): string {
  if (!code) return '🌐';
  return REGION_FLAGS[code.trim().toUpperCase()] ?? '🌐';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`;
}

function formatBitrate(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return '0 bps';
  if (bps >= 1_000_000_000) return `${(bps / 1_000_000_000).toFixed(2)} Gbps`;
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mbps`;
  if (bps >= 1_000) return `${(bps / 1_000).toFixed(0)} Kbps`;
  return `${Math.round(bps)} bps`;
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  return `${hours} 小时`;
}

function makeInitialHistory(base: number): number[] {
  return Array.from({ length: 14 }, (_, i) =>
    round1(clamp(base + Math.sin(i * 0.7) * 2.8 + ((i * 7) % 5) - 2, 8, 280)),
  );
}

function loadServersFromDemoStorage(): {
  servers: ProbeServer[];
  siteName: string;
  activeTheme: string;
  fromLocalDemo: boolean;
} {
  let siteName = 'Lite-Plus Next 边缘探针墙';
  let activeTheme = 'LuminaPlus';

  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        servers?: Array<Partial<ProbeServer>>;
        probeThemes?: { active_theme?: string; theme_options?: { siteName?: string } };
      };
      if (parsed.probeThemes?.active_theme) activeTheme = parsed.probeThemes.active_theme;
      if (parsed.probeThemes?.theme_options?.siteName) {
        siteName = parsed.probeThemes.theme_options.siteName;
      }
      if (Array.isArray(parsed.servers) && parsed.servers.length > 0) {
        const mapped: ProbeServer[] = parsed.servers
          .filter((s) => !s.hidden)
          .map((s) => {
            const lat = Number(s.avg_latency_ms ?? 48);
            return {
              uuid: String(s.uuid || Math.random().toString(36).slice(2)),
              name: String(s.name || '未命名节点'),
              tags: String(s.tags || ''),
              region: String(s.region_override || s.region || 'JP'),
              region_override: s.region_override,
              public_remark: s.public_remark,
              hidden: Boolean(s.hidden),
              bandwidth_text: s.bandwidth_text || '1000 Mbps',
              online: s.online !== false,
              cpu_pct: Number(s.cpu_pct ?? 18.5),
              mem_pct: Number(s.mem_pct ?? 32.0),
              mem_used_bytes: Number(s.mem_used_bytes ?? Math.round(0.7 * GiB)),
              mem_total_bytes: Number(s.mem_total_bytes ?? 2 * GiB),
              disk_pct: Number(s.disk_pct ?? 22.0),
              disk_used_bytes: Number(s.disk_used_bytes ?? 9 * GiB),
              disk_total_bytes: Number(s.disk_total_bytes ?? 40 * GiB),
              net_up_bps: Number(s.net_up_bps ?? 22_000_000),
              net_down_bps: Number(s.net_down_bps ?? 30_000_000),
              month_used_bytes: Number(s.month_used_bytes ?? 260 * GiB),
              traffic_limit_bytes: Number(s.traffic_limit_bytes ?? 2 * TiB),
              os: s.os || 'Debian 12',
              arch: s.arch || 'amd64',
              cpu_cores: Number(s.cpu_cores ?? 2),
              uptime_sec: Number(s.uptime_sec ?? 1_209_600),
              tcp_conns: Number(s.tcp_conns ?? 160),
              udp_conns: Number(s.udp_conns ?? 42),
              avg_latency_ms: lat,
              history: makeInitialHistory(lat),
            };
          });
        return { servers: mapped, siteName, activeTheme, fromLocalDemo: true };
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    servers: FALLBACK_SERVERS.map((s) => ({
      ...s,
      history: makeInitialHistory(s.avg_latency_ms),
    })),
    siteName,
    activeTheme,
    fromLocalDemo: false,
  };
}

function LatencySparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values) - 3;
  const max = Math.max(...values) + 3;
  const span = Math.max(1, max - min);
  const w = 120;
  const h = 28;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-28 h-7 shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        className="text-blue-500 dark:text-sky-400"
      />
    </svg>
  );
}

function MetricBar({
  label,
  valuePct,
  detail,
  tone,
}: {
  label: string;
  valuePct: number;
  detail: string;
  tone: 'blue' | 'indigo' | 'emerald' | 'amber';
}) {
  const pct = clamp(valuePct, 0, 100);
  const barCls =
    pct >= 85
      ? 'bg-rose-500'
      : tone === 'blue'
        ? 'bg-blue-500'
        : tone === 'indigo'
          ? 'bg-indigo-500'
          : tone === 'emerald'
            ? 'bg-emerald-500'
            : 'bg-amber-500';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">{label}</span>
        <span className="font-mono text-slate-700 dark:text-slate-200">{detail}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${barCls}`}
          style={{ width: `${pct.toFixed(1)}%` }}
        />
      </div>
    </div>
  );
}

export function ProbeWallPage() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [snapshot, setSnapshot] = useState(() => loadServersFromDemoStorage());

  const reloadFromStorage = () => {
    setSnapshot(loadServersFromDemoStorage());
  };

  useEffect(() => {
    document.title = 'Lite-Plus Next · 边缘探针墙（实时演示）';
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_STORAGE_KEY) {
        reloadFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Smooth bounded random-walk live telemetry ticker (every 3s, purely in memory)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setSnapshot((prev) => ({
        ...prev,
        servers: prev.servers.map((s) => {
          if (!s.online) return s;
          const nextCpu = round1(clamp(s.cpu_pct + (Math.random() - 0.5) * 4.0, 5, 78));
          const nextMem = round1(clamp(s.mem_pct + (Math.random() - 0.5) * 1.4, 15, 82));
          const nextUp = Math.max(
            1_000_000,
            Math.round(s.net_up_bps * (0.88 + Math.random() * 0.24)),
          );
          const nextDown = Math.max(
            1_000_000,
            Math.round(s.net_down_bps * (0.88 + Math.random() * 0.24)),
          );
          const nextLat = round1(
            clamp(s.avg_latency_ms + (Math.random() - 0.5) * 3.2, 10, 260),
          );
          const deltaBytes = Math.round(((nextUp + nextDown) / 8) * 3);
          return {
            ...s,
            cpu_pct: nextCpu,
            mem_pct: nextMem,
            mem_used_bytes: Math.round((s.mem_total_bytes * nextMem) / 100),
            net_up_bps: nextUp,
            net_down_bps: nextDown,
            month_used_bytes: s.month_used_bytes + deltaBytes,
            uptime_sec: s.uptime_sec + 3,
            tcp_conns: Math.max(12, s.tcp_conns + Math.round((Math.random() - 0.5) * 10)),
            avg_latency_ms: nextLat,
            history: [...s.history.slice(-13), nextLat],
          };
        }),
      }));
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('lite_site_theme', next ? 'dark' : 'light');
  };

  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const s of snapshot.servers) {
      if (s.region) set.add(s.region.toUpperCase());
    }
    return Array.from(set);
  }, [snapshot.servers]);

  const filteredServers = useMemo(() => {
    if (regionFilter === 'ALL') return snapshot.servers;
    return snapshot.servers.filter((s) => s.region.toUpperCase() === regionFilter);
  }, [snapshot.servers, regionFilter]);

  const onlineServers = snapshot.servers.filter((s) => s.online);
  const totalUpBps = onlineServers.reduce((acc, s) => acc + s.net_up_bps, 0);
  const totalDownBps = onlineServers.reduce((acc, s) => acc + s.net_down_bps, 0);
  const totalMonthBytes = snapshot.servers.reduce((acc, s) => acc + s.month_used_bytes, 0);
  const avgLatency =
    onlineServers.length > 0
      ? round1(
          onlineServers.reduce((acc, s) => acc + s.avg_latency_ms, 0) / onlineServers.length,
        )
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060a14] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Subtle aura background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-blue-600/10 via-indigo-500/5 to-transparent dark:from-blue-600/15 dark:via-indigo-500/5"
      />

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#070b14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
              L+
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-base tracking-tight truncate">
                  {snapshot.siteName}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  实时遥测 · {snapshot.activeTheme}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Cloudflare Worker 边缘公开探针演示 · 与管理面板 Demo 本地数据实时联动
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={reloadFromStorage}
              title="从管理面板 Demo 重新同步节点列表"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs inline-flex items-center gap-1.5 hover:border-blue-400/60 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">同步节点</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换明暗主题"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center hover:border-blue-400/60 transition-colors"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <a
              href="/demo/dashboard"
              className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-blue-600/20 transition-colors whitespace-nowrap"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>管理面板 Demo</span>
            </a>
            <a
              href="/"
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center hover:border-blue-400/60 transition-colors whitespace-nowrap"
            >
              返回官网
            </a>
          </div>
        </div>
      </header>

      <main className="relative flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* KPI Overview Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/75 backdrop-blur p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>在线节点</span>
              <Server className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {onlineServers.length} / {snapshot.servers.length}
              </span>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {onlineServers.length === snapshot.servers.length ? '全部正常' : '部分离线'}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/75 backdrop-blur p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>全网实时带宽</span>
              <Activity className="h-4 w-4 text-blue-500" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-mono font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <ArrowUp className="h-3.5 w-3.5" />
                {formatBitrate(totalUpBps)}
              </span>
              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-sky-400">
                <ArrowDown className="h-3.5 w-3.5" />
                {formatBitrate(totalDownBps)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/75 backdrop-blur p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>本月累计流量</span>
              <Globe className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {formatBytes(totalMonthBytes)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/75 backdrop-blur p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>平均三网延迟</span>
              <Cpu className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {avgLatency.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">ms</span>
            </div>
          </div>
        </section>

        {/* Filter & Layout Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRegionFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                regionFilter === 'ALL'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400/60'
              }`}
            >
              全部地区 ({snapshot.servers.length})
            </button>
            {regions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegionFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                  regionFilter === r
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400/60'
                }`}
              >
                <span>{regionFlag(r)}</span>
                <span>{r}</span>
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                layout === 'grid'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>卡片</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                layout === 'list'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>列表</span>
            </button>
          </div>
        </section>

        {/* Server Cards / List */}
        {layout === 'grid' ? (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredServers.map((s) => {
              const trafficPct =
                s.traffic_limit_bytes > 0
                  ? (s.month_used_bytes / s.traffic_limit_bytes) * 100
                  : 0;
              return (
                <article
                  key={s.uuid}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-slate-900/75 backdrop-blur p-5 space-y-4 shadow-sm hover:border-blue-400/60 dark:hover:border-blue-500/50 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-lg leading-none">{regionFlag(s.region)}</span>
                        <h2 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                          {s.name}
                        </h2>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{s.os}</span>
                        <span>·</span>
                        <span className="font-mono">{s.arch}</span>
                        <span>·</span>
                        <span className="font-mono">{s.bandwidth_text}</span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                        s.online
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                          : 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          s.online ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                        }`}
                      />
                      {s.online ? '在线' : '离线'}
                    </span>
                  </div>

                  {s.public_remark && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                      {s.public_remark}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-2.5">
                    <MetricBar
                      label="CPU 负载"
                      valuePct={s.cpu_pct}
                      detail={`${s.cpu_pct.toFixed(1)}% · ${s.cpu_cores ?? 2} vCPU`}
                      tone="blue"
                    />
                    <MetricBar
                      label="内存占用"
                      valuePct={s.mem_pct}
                      detail={`${s.mem_pct.toFixed(1)}% (${formatBytes(s.mem_used_bytes)} / ${formatBytes(s.mem_total_bytes)})`}
                      tone="indigo"
                    />
                    <MetricBar
                      label="磁盘空间"
                      valuePct={s.disk_pct}
                      detail={`${s.disk_pct.toFixed(1)}% (${formatBytes(s.disk_used_bytes)} / ${formatBytes(s.disk_total_bytes)})`}
                      tone="emerald"
                    />
                    <MetricBar
                      label="月度流量配额"
                      valuePct={trafficPct}
                      detail={`${formatBytes(s.month_used_bytes)} / ${formatBytes(s.traffic_limit_bytes)}`}
                      tone="amber"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="space-y-1 text-[11px] font-mono">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <ArrowUp className="h-3 w-3" />
                          {formatBitrate(s.net_up_bps)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-blue-600 dark:text-sky-400">
                          <ArrowDown className="h-3 w-3" />
                          {formatBitrate(s.net_down_bps)}
                        </span>
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        运行 {formatUptime(s.uptime_sec)} · TCP {s.tcp_conns}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {s.avg_latency_ms.toFixed(1)} ms
                      </div>
                      <LatencySparkline values={s.history} />
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/75 overflow-x-auto shadow-sm">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 font-semibold">节点</th>
                  <th className="py-3 px-4 font-semibold">状态</th>
                  <th className="py-3 px-4 font-semibold">CPU / 内存 / 磁盘</th>
                  <th className="py-3 px-4 font-semibold">实时带宽</th>
                  <th className="py-3 px-4 font-semibold">月流量</th>
                  <th className="py-3 px-4 font-semibold text-right">三网延迟</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {filteredServers.map((s) => (
                  <tr key={s.uuid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span>{regionFlag(s.region)}</span>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {s.os} · {s.arch} · {s.bandwidth_text}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          s.online
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {s.online ? '在线' : '离线'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3 text-blue-500" />
                          {s.cpu_pct.toFixed(0)}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MemoryStick className="h-3 w-3 text-indigo-500" />
                          {s.mem_pct.toFixed(0)}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="h-3 w-3 text-emerald-500" />
                          {s.disk_pct.toFixed(0)}%
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ↑ {formatBitrate(s.net_up_bps)}
                      </span>
                      <span className="mx-1.5 text-slate-400">/</span>
                      <span className="text-blue-600 dark:text-sky-400">
                        ↓ {formatBitrate(s.net_down_bps)}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      {formatBytes(s.month_used_bytes)} / {formatBytes(s.traffic_limit_bytes)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold">
                      {s.avg_latency_ms.toFixed(1)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Security isolation notice */}
        <section className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>
              公开探针墙严格只读，绝不渲染任何 SSH 管理入口；应急 SSH 2FA 敲门与公开页通过双 KV（
              <code className="font-mono text-[11px]">PUBLIC_KV</code> /{' '}
              <code className="font-mono text-[11px]">SSH_SECRET_KV</code>）物理隔离。
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {snapshot.fromLocalDemo ? '已联动你本地 Demo 面板中的服务器列表' : '使用默认演示节点数据'}
          </span>
        </section>
      </main>
    </div>
  );
}
