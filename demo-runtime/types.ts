import type {
  AiToolDefinition,
  AlertEventItem,
  BillingRecordItem,
  CertItem,
  CfCredentialItem,
  CfEdgeConfig,
  CFSMMarketTheme,
  DecoySiteItem,
  DecoyTemplateItem,
  FirewallNodePolicy,
  FirewallRuleItem,
  FxRateSnapshot,
  GeoCatalogEntry,
  InboundItem,
  MonitorTargetItem,
  NotifyNodeSilence,
  NotifyTelegramConfig,
  OutboundItem,
  PanelAccessConfig,
  ProtectionBan,
  ProtectionGroup,
  ProtectionNodeConfig,
  ProxyUserItem,
  RealitySniCatalog,
  RouteGroup,
  RouteItem,
  ServerItem,
  SshTempGrant,
  SshWhitelistEntry,
  TopologyLayout,
} from '@/api/types';
import type { APITokenSummary, AuditLogEntry, PasskeySummary } from '@/api/endpoints';

export interface TelemetryBaseline {
  cpuBase: number;
  cpuMin: number;
  cpuMax: number;
  memBase: number;
  memMin: number;
  memMax: number;
  upBpsBase: number;
  downBpsBase: number;
  latencyBase: number;
  latencyMin: number;
  latencyMax: number;
  tcpConnsBase: number;
  udpConnsBase: number;
}

export interface LiveServerTelemetry {
  cpu_pct: number;
  mem_pct: number;
  mem_used_bytes: number;
  disk_pct: number;
  load_1: number;
  load_5: number;
  load_15: number;
  net_up_bps: number;
  net_down_bps: number;
  net_in_total: number;
  net_out_total: number;
  month_used_bytes: number;
  uptime_sec: number;
  tcp_conns: number;
  udp_conns: number;
  avg_latency_ms: number;
}

export interface DemoMonitorTargetRecord extends Omit<MonitorTargetItem, 'node_metrics'> {
  node_metrics: Record<
    string,
    {
      avg_rtt_ms: number;
      loss_pct: number;
      updated_at: string;
      current_route?: string;
      route_state?: string;
    }
  >;
}

export interface DemoState {
  version: number;
  authenticated: boolean;
  adminUsername: string;
  passwordEnabled: boolean;
  totpEnabled: boolean;
  passkeys: PasskeySummary[];
  servers: ServerItem[];
  inbounds: InboundItem[];
  outbounds: OutboundItem[];
  routes: RouteItem[];
  routeGroups: RouteGroup[];
  topologyLayouts: Record<string, TopologyLayout>;
  geodataConfig: {
    owner_repo: string;
    branch: string;
    path_prefix: string;
    mirror_base_url: string;
    refresh_interval_hours: number;
    strict_parity: boolean;
    version: string;
    sha256: string;
    built_at: string;
  };
  geoCatalog: GeoCatalogEntry[];
  realitySniCatalog: RealitySniCatalog;
  users: ProxyUserItem[];
  decoys: DecoySiteItem[];
  decoyTemplates: DecoyTemplateItem[];
  certs: CertItem[];
  statsEnabled: boolean;
  monitorTargets: DemoMonitorTargetRecord[];
  notifyTelegram: NotifyTelegramConfig;
  notifySilences: NotifyNodeSilence[];
  alertEvents: AlertEventItem[];
  billingRecords: BillingRecordItem[];
  fxSnapshot: FxRateSnapshot;
  renewalSelections: Record<string, Record<string, boolean>>;
  firewallPolicies: Record<string, FirewallNodePolicy>;
  firewallRules: FirewallRuleItem[];
  protectionConfigs: Record<string, ProtectionNodeConfig>;
  protectionBans: ProtectionBan[];
  protectionGroups: ProtectionGroup[];
  sshWhitelist: SshWhitelistEntry[];
  sshTempGrants: SshTempGrant[];
  aiTools: AiToolDefinition[];
  apiTokens: APITokenSummary[];
  auditLogs: AuditLogEntry[];
  cfCredentials: CfCredentialItem[];
  cfEdgeConfig: CfEdgeConfig;
  panelAccessConfig: PanelAccessConfig;
  probeThemes: {
    active_theme: string;
    active_theme_url: string;
    builtin_url: string;
    is_builtin: boolean;
    probe_url: string;
    market_url: string;
    theme_options: Record<string, unknown>;
    market_themes: CFSMMarketTheme[];
  };
}

export interface DemoHttpRequest {
  method: string;
  url: URL;
  pathname: string;
  body: unknown;
  formData: FormData | null;
}

export interface DemoHttpResponse {
  status: number;
  body?: unknown;
  text?: string;
  headers?: Record<string, string>;
}
