import type {
  FirewallRuleItem,
  InboundItem,
  OutboundItem,
  RouteGroup,
  RouteGroupInput,
  RouteItem,
  RouteSourceRef,
  TopologyApplyResult,
  TopologyDiffItem,
  TopologyGraphSnapshot,
  TopologyInboundItem,
  TopologyLayout,
  TopologyOperation,
  VirtualInboundItem,
} from '@/api/types';
import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse } from '../types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function syncInboundFirewallRule(store: DemoStore, inbound: InboundItem): void {
  const state = store.getState();
  state.firewallRules = state.firewallRules.filter(
    (r) => !(r.origin === 'inbound' && r.inbound_id === inbound.id),
  );
  if (!inbound.firewall_allow || !inbound.enabled) return;

  const isUdp = inbound.protocol === 'hysteria2' || inbound.transport === 'quic' || inbound.protocol === 'tuic';
  const geoRules = inbound.firewall_geo_rules ?? [];
  if (geoRules.length > 0) {
    for (const gr of geoRules) {
      const isExclude = gr.mode === 'exclude';
      state.firewallRules.push({
        id: `fw-inb-${inbound.id}-geo-${gr.mode}-${gr.code}`,
        node_uuid: inbound.node_uuid,
        origin: 'inbound',
        inbound_id: inbound.id,
        inbound_name: inbound.name,
        outbound_id: null,
        action: 'allow',
        protocol: isUdp ? 'udp' : 'tcp',
        port: String(inbound.port),
        source: isExclude ? `!geoip:${gr.code}` : `geoip:${gr.code}`,
        source_kind: isExclude ? 'geoip_not' : 'geoip',
        source_ref: gr.code,
        stack: inbound.stack === 'ipv6' ? 'v6' : 'v4',
        priority: 100,
        enabled: true,
        comment: `入站自动托管：${inbound.name} (${isExclude ? '排除' : '仅放行'} geoip:${gr.code})`,
      });
    }
    if (!inbound.firewall_public) return;
  }

  const source = inbound.firewall_public === false ? 'relay-only' : '0.0.0.0/0';

  const rule: FirewallRuleItem = {
    id: `fw-inb-${inbound.id}`,
    node_uuid: inbound.node_uuid,
    origin: 'inbound',
    inbound_id: inbound.id,
    inbound_name: inbound.name,
    outbound_id: null,
    action: 'allow',
    protocol: isUdp ? 'udp' : 'tcp',
    port: String(inbound.port),
    source,
    source_kind: inbound.firewall_public === false ? 'cidr' : 'any',
    source_ref: '',
    stack: inbound.stack === 'ipv6' ? 'v6' : 'v4',
    priority: 100,
    enabled: true,
    comment: `入站自动托管：${inbound.name}`,
  };
  state.firewallRules.push(rule);
}

function enrichInbound(store: DemoStore, inbound: InboundItem): InboundItem {
  const state = store.getState();
  const srv = state.servers.find((s) => s.uuid === inbound.node_uuid);
  const linkedOutbounds = state.outbounds
    .filter((o) => o.source_inbound_id === inbound.id)
    .map((o) => ({
      outbound_id: o.id,
      tag: o.tag,
      enabled: o.enabled,
      nodes: o.node_uuids.map((nu) => {
        const relay = state.servers.find((s) => s.uuid === nu);
        return {
          uuid: nu,
          name: relay?.name ?? nu,
          ipv4: relay?.ipv4,
          ipv6: relay?.ipv6,
        };
      }),
    }));

  const virtuals = (inbound.virtual_inbounds ?? []).map((vi) => ({
    ...vi,
    grant_count: state.users.filter((u) =>
      u.grants.some((g) => g.inbound_id === inbound.id && g.virtual_inbound_id === vi.id),
    ).length,
  }));

  return {
    ...inbound,
    node_name: srv?.name ?? inbound.node_name ?? inbound.node_uuid,
    firewall_linked_outbounds: linkedOutbounds,
    virtual_inbounds: virtuals,
  };
}

function mapRouteToWire(r: RouteItem) {
  return {
    id: r.id,
    name: r.name,
    priority: r.priority,
    enabled: r.enabled,
    system_managed: Boolean(r.system_managed),
    system_kind: r.system_kind || '',
    user_ids: r.user_ids ?? [],
    user_names: r.user_names ?? [],
    node_uuids: r.node_uuids ?? [],
    route_sources: r.sources ?? [],
    domains: r.domains ?? [],
    ips: r.ips ?? [],
    ports: r.ports ?? '',
    network: r.network ?? '',
    protocols: r.protocols ?? [],
    sources: r.source_cidrs ?? [],
    target_outbound_tag: r.target_outbound_tag,
    failover_policy: r.failover_policy,
    backup_outbound_tag: r.backup_outbound_tag ?? '',
    created_at: r.created_at,
  };
}

function matchDomainPattern(host: string, pattern: string): boolean {
  const h = host.toLowerCase().trim();
  const p = pattern.toLowerCase().trim();
  if (!h || !p) return false;
  if (p === 'geosite:openai') return /(openai\.com|chatgpt\.com|oaistatic\.com|oaiusercontent\.com)$/i.test(h);
  if (p === 'geosite:anthropic') return /(anthropic\.com|claude\.ai)$/i.test(h);
  if (p === 'geosite:netflix') return /(netflix\.com|nflxvideo\.net|fast\.com)$/i.test(h);
  if (p === 'geosite:disney') return /(disneyplus\.com|bamgrid\.com)$/i.test(h);
  if (p === 'geosite:youtube') return /(youtube\.com|youtu\.be|googlevideo\.com)$/i.test(h);
  if (p === 'geosite:github') return /(github\.com|githubusercontent\.com|githubassets\.com)$/i.test(h);
  if (p === 'geosite:category-ads-all') return /(doubleclick\.net|googlesyndication\.com|adservice\.|ads\.)/i.test(h);
  if (p === 'geosite:cn') return /(\.cn$|baidu\.com$|qq\.com$|taobao\.com$|bilibili\.com$|zhihu\.com$|aliyun\.com$)/i.test(h);
  if (p === 'geosite:private') return /^(localhost|.*\.local|.*\.lan)$/i.test(h);
  if (p.startsWith('full:')) return h === p.slice(5);
  if (p.startsWith('domain:')) {
    const suffix = p.slice(7);
    return h === suffix || h.endsWith(`.${suffix}`);
  }
  if (p.startsWith('keyword:')) return h.includes(p.slice(8));
  return h === p || h.endsWith(`.${p}`);
}

export function runRouteHitTest(store: DemoStore, payload: Record<string, unknown>) {
  const state = store.getState();
  const host = String(payload.host || payload.domain || payload.target || 'chatgpt.com').trim();
  const nodeUuid = typeof payload.node_uuid === 'string' ? payload.node_uuid : '';
  const inboundId = typeof payload.inbound_id === 'string' ? payload.inbound_id : '';
  const virtualInboundId =
    typeof payload.virtual_inbound_id === 'number' ? payload.virtual_inbound_id : null;
  const userId = typeof payload.user_id === 'string' ? payload.user_id : '';

  const sortedRoutes = [...state.routes].sort((a, b) => a.priority - b.priority);
  const trace: Array<{
    route_id: string;
    route_name: string;
    priority: number;
    matched: boolean;
    reason: string;
  }> = [];

  let matchedRoute: RouteItem | null = null;
  for (const r of sortedRoutes) {
    if (!r.enabled) {
      trace.push({
        route_id: r.id,
        route_name: r.name,
        priority: r.priority,
        matched: false,
        reason: '规则已禁用',
      });
      continue;
    }
    if (nodeUuid && r.node_uuids.length > 0 && !r.node_uuids.includes(nodeUuid)) {
      trace.push({
        route_id: r.id,
        route_name: r.name,
        priority: r.priority,
        matched: false,
        reason: '未绑定当前测试节点',
      });
      continue;
    }
    if (inboundId && r.sources.length > 0) {
      const sourceMatched = r.sources.some(
        (s) =>
          s.inbound_id === inboundId &&
          (s.virtual_inbound_id === null || s.virtual_inbound_id === virtualInboundId),
      );
      if (!sourceMatched) {
        trace.push({
          route_id: r.id,
          route_name: r.name,
          priority: r.priority,
          matched: false,
          reason: '来源入站不匹配',
        });
        continue;
      }
    }

    const domainHit = r.domains.find((d) => matchDomainPattern(host, d));
    const ipHit = r.ips.find((ip) => ip === host || (ip === 'geoip:private' && /^(10\.|192\.168\.|127\.)/.test(host)));
    if (domainHit || ipHit) {
      matchedRoute = r;
      trace.push({
        route_id: r.id,
        route_name: r.name,
        priority: r.priority,
        matched: true,
        reason: `命中条件：${domainHit || ipHit}`,
      });
      break;
    }
    trace.push({
      route_id: r.id,
      route_name: r.name,
      priority: r.priority,
      matched: false,
      reason: '域名与 IP 条件均未命中',
    });
  }

  const finalOutbound = matchedRoute?.target_outbound_tag || 'direct';
  const outboundObj = state.outbounds.find((o) => o.tag === finalOutbound);
  const srv = state.servers.find((s) => s.uuid === nodeUuid) ?? state.servers[0];

  const traceHops = [
    {
      hop_index: 1,
      kind: 'inbound',
      node_uuid: srv?.uuid,
      node_name: srv?.name,
      inbound_id: inboundId || undefined,
      label: `入口节点：${srv?.name ?? '默认节点'}`,
      status: 'ok',
    },
    {
      hop_index: 2,
      kind: 'rule',
      route_id: matchedRoute?.id,
      label: matchedRoute ? `命中规则：${matchedRoute.name}` : '未命中自定义规则（走默认直连）',
      status: matchedRoute ? 'hit' : 'ok',
    },
    {
      hop_index: 3,
      kind: finalOutbound === 'block' ? 'block' : finalOutbound === 'direct' ? 'direct' : 'outbound',
      outbound_id: outboundObj?.id,
      outbound_tag: finalOutbound,
      label:
        finalOutbound === 'block'
          ? '动作：拦截丢弃 (block)'
          : finalOutbound === 'direct'
            ? '动作：本机直连 (direct)'
            : `转发至出站：${finalOutbound}${outboundObj?.via_outbound_tag ? ` (经由 ${outboundObj.via_outbound_tag})` : ''}`,
      status: finalOutbound === 'block' ? 'blocked' : 'ok',
    },
  ];

  let grantCheck: { checked: boolean; allowed: boolean; reason?: string } | undefined;
  if (userId) {
    const user = state.users.find((u) => u.id === userId);
    const allowed = Boolean(
      user &&
        user.status === 'active' &&
        (!inboundId || user.grants.some((g) => g.inbound_id === inboundId)),
    );
    grantCheck = {
      checked: true,
      allowed,
      reason: allowed ? '用户授权校验通过' : '当前用户未获得该入站授权或状态非活跃',
    };
  }

  return {
    final_outbound: finalOutbound,
    matched_route_id: matchedRoute?.id,
    matched_route_name: matchedRoute?.name,
    resolved_ips: host.includes('chatgpt') || host.includes('openai') ? ['104.18.32.47'] : ['198.51.100.88'],
    grant_check: grantCheck,
    warnings: [],
    trace,
    trace_hops: traceHops,
  };
}

function buildTopologySnapshot(store: DemoStore, viewKey: string): TopologyGraphSnapshot {
  const state = store.getState();
  const servers = store.getLiveServers();

  const topoServers = servers.map((s) => {
    const policy = state.firewallPolicies[s.uuid];
    return {
      uuid: s.uuid,
      name: s.name,
      region: s.region_override || s.region,
      ipv4: s.ipv4,
      ipv6: s.ipv6,
      online: s.online,
      ssh_port: s.ssh_port,
      ssh_whitelist_enabled: s.ssh_whitelist_enabled,
      default_deny: policy?.default_deny_v4 ?? true,
      block_ping: policy?.block_ping_v4 ?? false,
      protection_enabled: policy?.protection_enabled ?? true,
      firewall_supported: true,
      firewall_geoip_supported: true,
    };
  });

  const topoInbounds: TopologyInboundItem[] = state.inbounds
    .filter((i) => i.source_type !== 'external')
    .map((raw) => {
      const enriched = enrichInbound(store, raw);
      const physicalUsers = state.users.filter((u) =>
        u.grants.some((g) => g.inbound_id === raw.id && g.virtual_inbound_id === null),
      ).length;
      const virtualUserCounts: Record<string, number> = {};
      const virtualGroupIds: Record<string, string> = {};
      for (const vi of enriched.virtual_inbounds) {
        virtualUserCounts[String(vi.id)] = vi.grant_count ?? 0;
        const boundGroup = state.routeGroups.find((g) =>
          g.bindings.some((b) => b.inbound_id === raw.id && b.virtual_inbound_id === vi.id),
        );
        if (boundGroup) virtualGroupIds[String(vi.id)] = boundGroup.id;
      }
      const boundPhysicalGroup = state.routeGroups.find((g) =>
        g.bindings.some((b) => b.inbound_id === raw.id && b.virtual_inbound_id === null),
      );
      return {
        ...enriched,
        physical_user_count: physicalUsers,
        virtual_user_counts: virtualUserCounts,
        bound_group_id: boundPhysicalGroup?.id,
        virtual_group_ids: virtualGroupIds,
      };
    });

  const externalInbounds = state.inbounds
    .filter((i) => i.source_type === 'external')
    .map((i) => enrichInbound(store, i));

  const manualRules = state.firewallRules
    .filter((r) => r.origin === 'web' || r.origin === 'imported' || r.origin === 'host')
    .map((r) => ({
      id: r.id,
      node_uuid: r.node_uuid,
      origin: r.origin,
      action: r.action,
      protocol: r.protocol,
      port: r.port,
      source: r.source,
      source_kind: r.source === '0.0.0.0/0' ? 'any' : r.source.startsWith('geoip:') ? 'geoip' : 'cidr',
      source_ref: r.source.startsWith('geoip:') ? r.source.slice(6) : r.source,
      stack: r.stack,
      priority: r.priority,
      enabled: r.enabled,
      comment: r.comment,
    }));

  const layout: TopologyLayout = state.topologyLayouts[viewKey] ?? {
    view_key: viewKey,
    viewport: { x: 40, y: 30, zoom: 0.85 },
    positions: {},
    ui_prefs: {},
    updated_at: new Date().toISOString(),
  };

  return {
    servers: topoServers,
    inbounds: topoInbounds,
    external_inbounds: externalInbounds,
    manual_firewall_rules: manualRules,
    outbounds: state.outbounds,
    route_groups: state.routeGroups,
    legacy_routes: state.routes,
    geo_catalog: {
      geosites: state.geoCatalog
        .filter((g) => g.kind === 'geosite')
        .map((g) => ({
          type: 'geosite',
          code: g.code,
          category: g.category,
          description: g.label,
        })),
      geoips: state.geoCatalog
        .filter((g) => g.kind === 'geoip')
        .map((g) => ({
          type: 'geoip',
          code: g.code,
          category: g.category,
          description: g.label,
        })),
      manifest: {
        version: state.geodataConfig.version,
        built_at: state.geodataConfig.built_at,
      },
    },
    users: state.users.map((u) => ({
      id: u.id,
      username: u.username,
      status: u.status,
      grants: u.grants.map((g) => ({
        inbound_id: g.inbound_id,
        virtual_inbound_id: g.virtual_inbound_id,
      })),
    })),
    layout,
  };
}

export function handleProxyRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname, url } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  // ── Inbounds ──
  if (method === 'GET' && pathname === '/api/v1/inbounds') {
    const items = [...state.inbounds]
      .sort((a, b) => a.sort_index - b.sort_index)
      .map((i) => enrichInbound(store, i));
    return { status: 200, body: { items } };
  }

  if (method === 'POST' && pathname === '/api/v1/inbounds/reorder') {
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    ids.forEach((id, idx) => {
      const item = state.inbounds.find((i) => i.id === id);
      if (item) item.sort_index = idx + 1;
    });
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/inbounds/parse-uri') {
    const uri = String(body.uri || '').trim();
    const isHy2 = uri.startsWith('hysteria2://') || uri.startsWith('hy2://');
    const isSs = uri.startsWith('ss://');
    return {
      status: 200,
      body: {
        source_type: 'external',
        name: isHy2 ? '导入-Hysteria2-外部节点' : isSs ? '导入-SS-外部节点' : '导入-VLESS-外部节点',
        protocol: isHy2 ? 'hysteria2' : isSs ? 'shadowsocks' : 'vless',
        core: 'sing-box',
        public_host: 'ext-node.example.com',
        public_port: 443,
        port: 443,
        security: isSs ? 'none' : 'tls',
        transport: isHy2 ? 'quic' : 'tcp',
        settings: { sni: 'ext-node.example.com' },
      },
    };
  }

  if (method === 'GET' && pathname === '/api/v1/inbounds/reality-sni-catalog') {
    return { status: 200, body: state.realitySniCatalog };
  }

  if (method === 'POST' && pathname === '/api/v1/inbounds/reality-sni-catalog/refresh') {
    state.realitySniCatalog.synced_at = new Date().toISOString();
    store.persist();
    return { status: 200, body: state.realitySniCatalog };
  }

  if (method === 'POST' && pathname === '/api/v1/inbounds/reality-probe') {
    const serverName = String(body.server_name || body.target || 'www.apple.com').split(':')[0]!;
    return {
      status: 200,
      body: {
        ok: true,
        rtt_ms: Math.round((14 + Math.random() * 24) * 10) / 10,
        tls_version: 'TLS 1.3',
        tls13: true,
        alpn: 'h2',
        cert_sans: [serverName, `*.${serverName.replace(/^www\./, '')}`],
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/inbounds') {
    const now = new Date().toISOString();
    const id = makeId('inb');
    const nodeUuid = String(body.node_uuid || state.servers[0]?.uuid || '');
    const srv = state.servers.find((s) => s.uuid === nodeUuid);
    const created: InboundItem = {
      id,
      source_type: (body.source_type as InboundItem['source_type']) || 'managed',
      node_uuid: nodeUuid,
      node_name: srv?.name ?? '',
      name: String(body.name || '新入站节点'),
      enabled: body.enabled !== false,
      sort_index: state.inbounds.length + 1,
      protocol: (body.protocol as InboundItem['protocol']) || 'vless',
      core: (body.core as InboundItem['core']) || 'sing-box',
      listen: String(body.listen || '::'),
      stack: (body.stack as InboundItem['stack']) || 'dual',
      port: Number(body.port ?? 4430),
      transport: (body.transport as InboundItem['transport']) || 'tcp',
      security: (body.security as InboundItem['security']) || 'reality',
      cert_id: (body.cert_id as string | null) ?? null,
      flow: String(body.flow ?? ''),
      share_strategy: (body.share_strategy as InboundItem['share_strategy']) || 'node',
      public_host: String(body.public_host || srv?.ipv4 || 'node.example.com'),
      public_port: Number(body.public_port ?? body.port ?? 4430),
      firewall_allow: body.firewall_allow !== false,
      firewall_public: body.firewall_public !== false,
      firewall_allow_nodes: Array.isArray(body.firewall_allow_nodes)
        ? (body.firewall_allow_nodes as string[])
        : [],
      firewall_allow_external_inbounds: Array.isArray(body.firewall_allow_external_inbounds)
        ? (body.firewall_allow_external_inbounds as string[])
        : [],
      firewall_geo_rules: Array.isArray(body.firewall_geo_rules)
        ? (body.firewall_geo_rules as InboundItem['firewall_geo_rules'])
        : [],
      max_conns_per_ip: Number(body.max_conns_per_ip ?? 120),
      settings: (body.settings as InboundItem['settings']) || {},
      reality_public_key:
        body.security === 'reality' ? `DemoPubKey_${Math.random().toString(36).slice(2, 12)}` : undefined,
      sync_status: 'synced',
      sync_detail: '已同步至演示沙箱（所有页面实时联动生效）',
      synced_at: now,
      virtual_inbounds: [],
      created_at: now,
      updated_at: now,
    };
    state.inbounds.push(created);
    syncInboundFirewallRule(store, created);
    store.appendAudit({
      action: 'inbound.create',
      target: created.name,
      detail: `在 ${srv?.name ?? nodeUuid} 创建 ${created.protocol.toUpperCase()} :${created.port} (${created.core})`,
    });
    store.persist();
    return { status: 201, body: enrichInbound(store, created) };
  }

  // /api/v1/inbounds/:id/virtuals/:vid
  const viItemMatch = pathname.match(/^\/api\/v1\/inbounds\/([^/]+)\/virtuals\/([^/]+)$/);
  if (viItemMatch) {
    const inboundId = decodeURIComponent(viItemMatch[1]!);
    const vid = Number(decodeURIComponent(viItemMatch[2]!));
    const inbound = state.inbounds.find((i) => i.id === inboundId);
    if (!inbound) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到入站' } };

    if (method === 'PATCH' || method === 'PUT') {
      const vi = inbound.virtual_inbounds.find((v) => v.id === vid);
      if (!vi) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到虚拟入站' } };
      vi.name = String(body.name || vi.name);
      store.persist();
      return { status: 200, body: vi };
    }
    if (method === 'DELETE') {
      inbound.virtual_inbounds = inbound.virtual_inbounds.filter((v) => v.id !== vid);
      for (const u of state.users) {
        u.grants = u.grants.filter((g) => !(g.inbound_id === inboundId && g.virtual_inbound_id === vid));
      }
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // /api/v1/inbounds/:id/virtuals
  const viListMatch = pathname.match(/^\/api\/v1\/inbounds\/([^/]+)\/virtuals$/);
  if (method === 'POST' && viListMatch) {
    const inboundId = decodeURIComponent(viListMatch[1]!);
    const inbound = state.inbounds.find((i) => i.id === inboundId);
    if (!inbound) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到入站' } };
    const nextId =
      Math.max(
        300,
        ...state.inbounds.flatMap((i) => i.virtual_inbounds.map((v) => v.id)),
      ) + 1;
    const vi: VirtualInboundItem = {
      id: nextId,
      inbound_id: inboundId,
      name: String(body.name || `虚拟入口-${nextId}`),
      grant_count: 0,
      created_at: new Date().toISOString(),
    };
    inbound.virtual_inbounds.push(vi);
    store.appendAudit({
      action: 'inbound.virtual.create',
      target: vi.name,
      detail: `为 ${inbound.name} 创建虚拟入站 ${vi.name}`,
    });
    store.persist();
    return { status: 201, body: vi };
  }

  // /api/v1/inbounds/:id/toggle or /resync
  const inbActionMatch = pathname.match(/^\/api\/v1\/inbounds\/([^/]+)\/(toggle|resync)$/);
  if (method === 'POST' && inbActionMatch) {
    const id = decodeURIComponent(inbActionMatch[1]!);
    const action = inbActionMatch[2]!;
    const inbound = state.inbounds.find((i) => i.id === id);
    if (!inbound) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到入站' } };
    if (action === 'toggle') {
      inbound.enabled = body.enabled !== undefined ? Boolean(body.enabled) : !inbound.enabled;
    }
    inbound.sync_status = 'synced';
    inbound.synced_at = new Date().toISOString();
    inbound.updated_at = inbound.synced_at;
    syncInboundFirewallRule(store, inbound);
    store.persist();
    return { status: 200, body: enrichInbound(store, inbound) };
  }

  // /api/v1/inbounds/:id
  const inbMatch = pathname.match(/^\/api\/v1\/inbounds\/([^/]+)$/);
  if (inbMatch) {
    const id = decodeURIComponent(inbMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.inbounds.findIndex((i) => i.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到入站' } };
      const existing = state.inbounds[idx]!;
      const updated: InboundItem = {
        ...existing,
        ...(body as Partial<InboundItem>),
        id: existing.id,
        virtual_inbounds: existing.virtual_inbounds,
        sync_status: 'synced',
        synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.inbounds[idx] = updated;
      syncInboundFirewallRule(store, updated);
      store.appendAudit({
        action: 'inbound.update',
        target: updated.name,
        detail: `更新入站配置 ${updated.name} (:${updated.port})`,
      });
      store.persist();
      return { status: 200, body: enrichInbound(store, updated) };
    }
    if (method === 'DELETE') {
      const target = state.inbounds.find((i) => i.id === id);
      state.inbounds = state.inbounds.filter((i) => i.id !== id);
      state.firewallRules = state.firewallRules.filter((r) => r.inbound_id !== id);
      for (const u of state.users) {
        u.grants = u.grants.filter((g) => g.inbound_id !== id);
      }
      for (const g of state.routeGroups) {
        g.bindings = g.bindings.filter((b) => b.inbound_id !== id);
      }
      store.appendAudit({
        action: 'inbound.delete',
        target: target?.name || id,
        detail: '删除入站并清理关联防火墙/授权引用',
      });
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // ── Outbounds ──
  if (method === 'GET' && pathname === '/api/v1/outbounds') {
    return { status: 200, body: { items: state.outbounds } };
  }

  if (method === 'POST' && pathname === '/api/v1/outbounds/from-inbound') {
    const inboundId = String(body.inbound_id || '');
    const inb = state.inbounds.find((i) => i.id === inboundId);
    if (!inb) {
      return { status: 404, body: { code: 'NOT_FOUND', message: '未找到来源入站' } };
    }
    const srv = state.servers.find((s) => s.uuid === inb.node_uuid);
    const safeTag = `to-${(srv?.region || 'node').toLowerCase()}-${inb.port}`;
    return {
      status: 200,
      body: {
        tag: safeTag,
        protocol: inb.protocol,
        address: inb.public_host || srv?.ipv4 || '198.51.100.22',
        port: inb.public_port || inb.port,
        source_inbound_id: inb.id,
        firewall_auto_allow: true,
        node_uuids: state.servers.filter((s) => s.uuid !== inb.node_uuid).slice(0, 1).map((s) => s.uuid),
        settings: {
          security: inb.security,
          sni: inb.settings.reality_sni || inb.settings.sni || 'www.apple.com',
          flow: inb.flow || '',
        },
        enabled: true,
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/outbounds/parse-uri') {
    return {
      status: 200,
      body: {
        tag: `imported-${Math.random().toString(36).slice(2, 6)}`,
        protocol: 'vless',
        address: '203.0.113.88',
        port: 443,
        settings: { security: 'reality', sni: 'www.cloudflare.com' },
        enabled: true,
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/outbounds/probe') {
    const nodeUuids = Array.isArray(body.node_uuids) && body.node_uuids.length > 0
      ? (body.node_uuids as string[])
      : state.servers.slice(0, 2).map((s) => s.uuid);
    const results = nodeUuids.map((nu) => {
      const srv = state.servers.find((s) => s.uuid === nu);
      const tcp = Math.round((18 + Math.random() * 48) * 10) / 10;
      return {
        node_uuid: nu,
        node_name: srv?.name ?? nu,
        ok: true,
        tcp_rtt_ms: tcp,
        http_rtt_ms: Math.round((tcp * 2.1 + 15) * 10) / 10,
        egress_ip: srv?.ipv4 || '203.0.113.44',
        error_category: '',
        error_detail: '',
      };
    });
    return { status: 200, body: { results } };
  }

  if (method === 'POST' && pathname === '/api/v1/outbounds') {
    const now = new Date().toISOString();
    const viaId = (body.via_outbound_id as string | null) ?? null;
    const viaObj = viaId ? state.outbounds.find((o) => o.id === viaId) : null;
    const created: OutboundItem = {
      id: makeId('out'),
      tag: String(body.tag || `outbound-${state.outbounds.length + 1}`),
      protocol: (body.protocol as OutboundItem['protocol']) || 'vless',
      address: String(body.address || '203.0.113.44'),
      port: Number(body.port ?? 443),
      source_inbound_id: (body.source_inbound_id as string | null) ?? null,
      source_virtual_inbound_id: (body.source_virtual_inbound_id as number | null) ?? null,
      via_outbound_id: viaId,
      via_outbound_tag: viaObj?.tag,
      firewall_auto_allow: body.firewall_auto_allow !== false,
      node_uuids: Array.isArray(body.node_uuids) ? (body.node_uuids as string[]) : [],
      settings: (body.settings as OutboundItem['settings']) || {},
      enabled: body.enabled !== false,
      created_at: now,
      updated_at: now,
    };
    state.outbounds.push(created);
    store.appendAudit({
      action: 'outbound.create',
      target: created.tag,
      detail: `创建出站 ${created.tag} (${created.address}:${created.port})`,
    });
    store.persist();
    return { status: 201, body: created };
  }

  const outMatch = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)$/);
  if (outMatch) {
    const id = decodeURIComponent(outMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.outbounds.findIndex((o) => o.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到出站' } };
      const existing = state.outbounds[idx]!;
      const viaId = (body.via_outbound_id as string | null | undefined) ?? existing.via_outbound_id;
      const viaObj = viaId ? state.outbounds.find((o) => o.id === viaId) : null;
      const updated: OutboundItem = {
        ...existing,
        ...(body as Partial<OutboundItem>),
        id: existing.id,
        via_outbound_tag: viaObj?.tag,
        updated_at: new Date().toISOString(),
      };
      state.outbounds[idx] = updated;
      store.persist();
      return { status: 200, body: updated };
    }
    if (method === 'DELETE') {
      state.outbounds = state.outbounds.filter((o) => o.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // ── Routes & GeoData ──
  if (method === 'GET' && pathname === '/api/v1/routes') {
    const items = [...state.routes]
      .sort((a, b) => a.priority - b.priority)
      .map(mapRouteToWire);
    return { status: 200, body: { items } };
  }

  if (method === 'POST' && pathname === '/api/v1/routes/reorder') {
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    ids.forEach((id, idx) => {
      const item = state.routes.find((r) => r.id === id);
      if (item) item.priority = (idx + 1) * 10;
    });
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/routes/test') {
    return { status: 200, body: runRouteHitTest(store, body) };
  }

  if (method === 'POST' && pathname === '/api/v1/routes') {
    const now = new Date().toISOString();
    const created: RouteItem = {
      id: makeId('rt'),
      name: String(body.name || '新路由规则'),
      priority: Number(body.priority ?? (state.routes.length + 1) * 10),
      enabled: body.enabled !== false,
      user_ids: Array.isArray(body.user_ids) ? (body.user_ids as string[]) : [],
      node_uuids: Array.isArray(body.node_uuids) ? (body.node_uuids as string[]) : [],
      sources: Array.isArray(body.route_sources)
        ? (body.route_sources as RouteSourceRef[])
        : Array.isArray(body.sources) && typeof body.sources[0] === 'object'
          ? (body.sources as RouteSourceRef[])
          : [],
      domains: Array.isArray(body.domains) ? (body.domains as string[]) : [],
      ips: Array.isArray(body.ips) ? (body.ips as string[]) : [],
      ports: String(body.ports || ''),
      network: String(body.network || ''),
      protocols: Array.isArray(body.protocols) ? (body.protocols as string[]) : [],
      source_cidrs:
        Array.isArray(body.sources) && typeof body.sources[0] === 'string'
          ? (body.sources as string[])
          : [],
      target_outbound_tag: String(body.target_outbound_tag || 'direct'),
      failover_policy: (body.failover_policy as RouteItem['failover_policy']) || 'none',
      backup_outbound_tag: String(body.backup_outbound_tag || ''),
      created_at: now,
    };
    state.routes.push(created);
    store.appendAudit({
      action: 'route.create',
      target: created.name,
      detail: `新增路由规则 -> ${created.target_outbound_tag}`,
    });
    store.persist();
    return { status: 201, body: mapRouteToWire(created) };
  }

  const routeMatch = pathname.match(/^\/api\/v1\/routes\/([^/]+)$/);
  if (routeMatch) {
    const id = decodeURIComponent(routeMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.routes.findIndex((r) => r.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到路由规则' } };
      const existing = state.routes[idx]!;
      const updated: RouteItem = {
        ...existing,
        name: typeof body.name === 'string' ? body.name : existing.name,
        priority: body.priority !== undefined ? Number(body.priority) : existing.priority,
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : existing.enabled,
        node_uuids: Array.isArray(body.node_uuids) ? (body.node_uuids as string[]) : existing.node_uuids,
        sources: Array.isArray(body.route_sources) ? (body.route_sources as RouteSourceRef[]) : existing.sources,
        domains: Array.isArray(body.domains) ? (body.domains as string[]) : existing.domains,
        ips: Array.isArray(body.ips) ? (body.ips as string[]) : existing.ips,
        ports: typeof body.ports === 'string' ? body.ports : existing.ports,
        network: typeof body.network === 'string' ? body.network : existing.network,
        protocols: Array.isArray(body.protocols) ? (body.protocols as string[]) : existing.protocols,
        target_outbound_tag:
          typeof body.target_outbound_tag === 'string'
            ? body.target_outbound_tag
            : existing.target_outbound_tag,
        failover_policy:
          (body.failover_policy as RouteItem['failover_policy']) ?? existing.failover_policy,
        backup_outbound_tag:
          typeof body.backup_outbound_tag === 'string'
            ? body.backup_outbound_tag
            : existing.backup_outbound_tag,
      };
      state.routes[idx] = updated;
      store.persist();
      return { status: 200, body: mapRouteToWire(updated) };
    }
    if (method === 'DELETE') {
      state.routes = state.routes.filter((r) => r.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  if (method === 'GET' && pathname === '/api/v1/geodata/catalog') {
    return {
      status: 200,
      body: {
        geosites: state.geoCatalog
          .filter((g) => g.kind === 'geosite')
          .map((g) => ({ code: g.code, category: g.category, label: g.label })),
        geoips: state.geoCatalog
          .filter((g) => g.kind === 'geoip')
          .map((g) => ({ code: g.code, category: g.category, label: g.label })),
        config: {
          owner_repo: state.geodataConfig.owner_repo,
          branch: state.geodataConfig.branch,
          path_prefix: state.geodataConfig.path_prefix,
          mirror_base_url: state.geodataConfig.mirror_base_url,
          refresh_interval_hours: state.geodataConfig.refresh_interval_hours,
        },
        manifest: {
          version: state.geodataConfig.version,
          content_sha256: state.geodataConfig.sha256,
          strict_parity: state.geodataConfig.strict_parity,
          built_at: state.geodataConfig.built_at,
        },
      },
    };
  }

  if (method === 'PUT' && pathname === '/api/v1/geodata/config') {
    state.geodataConfig = {
      ...state.geodataConfig,
      owner_repo: String(body.owner_repo || state.geodataConfig.owner_repo),
      branch: String(body.branch || state.geodataConfig.branch),
      path_prefix: String(body.path_prefix || state.geodataConfig.path_prefix),
      mirror_base_url: String(body.mirror_base_url ?? state.geodataConfig.mirror_base_url),
      refresh_interval_hours: Number(body.refresh_interval_hours ?? state.geodataConfig.refresh_interval_hours),
    };
    store.persist();
    return { status: 200, body: state.geodataConfig };
  }

  if (method === 'POST' && pathname === '/api/v1/geodata/sync') {
    state.geodataConfig.built_at = new Date().toISOString();
    store.persist();
    return {
      status: 200,
      body: { changed: false, manifest: { version: state.geodataConfig.version } },
    };
  }

  const geoRuleMatch = pathname.match(/^\/api\/v1\/geodata\/rules\/([^/]+)\/([^/]+)$/);
  if (method === 'GET' && geoRuleMatch) {
    const kind = decodeURIComponent(geoRuleMatch[1]!) as 'geosite' | 'geoip';
    const code = decodeURIComponent(geoRuleMatch[2]!);
    const sampleItems =
      kind === 'geoip'
        ? [
            { type: 'ip_cidr', value: '1.0.1.0/24' },
            { type: 'ip_cidr', value: '114.114.114.0/24' },
            { type: 'ip_cidr', value: '223.5.5.0/24' },
          ]
        : [
            { type: 'domain', value: `${code}.example.com` },
            { type: 'domain', value: code === 'openai' ? 'chatgpt.com' : `${code}-cdn.example.net` },
            { type: 'full', value: code === 'openai' ? 'api.openai.com' : `www.${code}.org` },
          ];
    return {
      status: 200,
      body: {
        kind,
        code,
        token: `${kind}:${code}`,
        source: 'srs',
        version: state.geodataConfig.version,
        total: sampleItems.length,
        filtered: sampleItems.length,
        offset: 0,
        limit: 50,
        type_counts: kind === 'geoip' ? { ip_cidr: sampleItems.length } : { domain: 2, full: 1 },
        items: sampleItems,
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/geodata/export/shadowrocket') {
    return {
      status: 200,
      text: [
        '# Lite-Plus Next Shadowrocket 导出（演示）',
        '[Rule]',
        'DOMAIN-SUFFIX,openai.com,PROXY',
        'DOMAIN-SUFFIX,chatgpt.com,PROXY',
        'DOMAIN-SUFFIX,claude.ai,PROXY',
        'GEOIP,CN,DIRECT',
        'FINAL,PROXY',
      ].join('\n'),
    };
  }

  // ── Route Groups ──
  if (method === 'GET' && pathname === '/api/v1/route-groups') {
    return { status: 200, body: { items: state.routeGroups } };
  }

  if (method === 'POST' && pathname === '/api/v1/route-groups/bind') {
    const source = body.source as RouteSourceRef | undefined;
    const groupId = typeof body.group_id === 'string' ? body.group_id : '';
    if (source) {
      for (const g of state.routeGroups) {
        g.bindings = g.bindings.filter(
          (b) =>
            !(
              b.inbound_id === source.inbound_id &&
              (b.virtual_inbound_id ?? null) === (source.virtual_inbound_id ?? null)
            ),
        );
      }
      if (groupId) {
        const target = state.routeGroups.find((g) => g.id === groupId);
        if (target) target.bindings.push(source);
      }
      store.persist();
    }
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/route-groups') {
    const input = body as unknown as RouteGroupInput;
    const now = new Date().toISOString();
    const created: RouteGroup = {
      id: makeId('rg'),
      name: input.name || '新路由组',
      description: input.description || '',
      inherit_global_base: input.inherit_global_base !== false,
      final_outbound_tag: input.final_outbound_tag || 'direct',
      is_global_base: Boolean(input.is_global_base),
      bindings: input.bindings ?? [],
      rules: (input.rules ?? []).map((r, i) => ({
        id: r.id || makeId('rgr'),
        name: r.name,
        priority: r.priority ?? (i + 1) * 10,
        enabled: r.enabled !== false,
        domains: r.domains ?? [],
        ips: r.ips ?? [],
        ports: r.ports,
        network: r.network,
        protocols: r.protocols ?? [],
        sources: r.sources,
        target_outbound_tag: r.target_outbound_tag,
        failover_policy: r.failover_policy ?? 'none',
        backup_outbound_tag: r.backup_outbound_tag,
      })),
      created_at: now,
      updated_at: now,
    };
    state.routeGroups.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const rgMatch = pathname.match(/^\/api\/v1\/route-groups\/([^/]+)$/);
  if (rgMatch) {
    const id = decodeURIComponent(rgMatch[1]!);
    if (method === 'PUT') {
      const idx = state.routeGroups.findIndex((g) => g.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到路由组' } };
      const existing = state.routeGroups[idx]!;
      const input = body as unknown as RouteGroupInput;
      const updated: RouteGroup = {
        ...existing,
        name: input.name ?? existing.name,
        description: input.description ?? existing.description,
        inherit_global_base: input.inherit_global_base ?? existing.inherit_global_base,
        final_outbound_tag: input.final_outbound_tag ?? existing.final_outbound_tag,
        bindings: input.bindings ?? existing.bindings,
        rules: input.rules
          ? input.rules.map((r, i) => ({
              id: r.id || makeId('rgr'),
              name: r.name,
              priority: r.priority ?? (i + 1) * 10,
              enabled: r.enabled !== false,
              domains: r.domains ?? [],
              ips: r.ips ?? [],
              ports: r.ports,
              network: r.network,
              protocols: r.protocols ?? [],
              sources: r.sources,
              target_outbound_tag: r.target_outbound_tag,
              failover_policy: r.failover_policy ?? 'none',
              backup_outbound_tag: r.backup_outbound_tag,
            }))
          : existing.rules,
        updated_at: new Date().toISOString(),
      };
      state.routeGroups[idx] = updated;
      store.persist();
      return { status: 200, body: updated };
    }
    if (method === 'DELETE') {
      state.routeGroups = state.routeGroups.filter((g) => g.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // ── Topology Canvas ──
  if (method === 'GET' && pathname === '/api/v1/topology/graph') {
    const viewKey = url.searchParams.get('view_key') || 'default';
    return { status: 200, body: buildTopologySnapshot(store, viewKey) };
  }

  if (method === 'PUT' && pathname === '/api/v1/topology/layout') {
    const layout = body as unknown as TopologyLayout;
    const key = layout.view_key || 'default';
    const saved: TopologyLayout = {
      view_key: key,
      viewport: layout.viewport ?? { x: 40, y: 30, zoom: 0.85 },
      positions: layout.positions ?? {},
      ui_prefs: layout.ui_prefs ?? {},
      updated_at: new Date().toISOString(),
    };
    state.topologyLayouts[key] = saved;
    store.persist();
    return { status: 200, body: saved };
  }

  if (method === 'POST' && pathname === '/api/v1/topology/apply') {
    const dryRun = Boolean(body.dry_run);
    const operations = Array.isArray(body.operations) ? (body.operations as TopologyOperation[]) : [];
    const changes: TopologyDiffItem[] = [];
    const affectedNodes = new Set<string>();

    operations.forEach((op, index) => {
      changes.push({
        index,
        kind: op.kind,
        summary: `执行拓扑变更：${op.kind}`,
        affected_nodes: op.node_uuid ? [op.node_uuid] : [],
      });
      if (op.node_uuid) affectedNodes.add(op.node_uuid);
      if (dryRun) return;

      if (op.kind === 'set_inbound_firewall' && op.inbound_id) {
        const inb = state.inbounds.find((i) => i.id === op.inbound_id);
        if (inb) {
          if (op.firewall_public !== undefined) inb.firewall_public = op.firewall_public;
          if (op.firewall_geo_rules !== undefined) inb.firewall_geo_rules = op.firewall_geo_rules;
          if (op.firewall_allow_nodes !== undefined) inb.firewall_allow_nodes = op.firewall_allow_nodes;
          syncInboundFirewallRule(store, inb);
          affectedNodes.add(inb.node_uuid);
        }
      } else if (op.kind === 'set_host_policy' && op.node_uuid) {
        const policy = state.firewallPolicies[op.node_uuid];
        if (policy) {
          if (op.default_deny !== undefined) {
            policy.default_deny_v4 = op.default_deny;
            policy.default_deny_v6 = op.default_deny;
          }
          if (op.block_ping !== undefined) {
            policy.block_ping_v4 = op.block_ping;
            policy.block_ping_v6 = op.block_ping;
          }
          policy.revision += 1;
        }
      } else if (op.kind === 'bind_route_group' && op.source) {
        for (const g of state.routeGroups) {
          g.bindings = g.bindings.filter(
            (b) =>
              !(
                b.inbound_id === op.source!.inbound_id &&
                (b.virtual_inbound_id ?? null) === (op.source!.virtual_inbound_id ?? null)
              ),
          );
        }
        if (op.group_id) {
          const target = state.routeGroups.find((g) => g.id === op.group_id);
          if (target) target.bindings.push(op.source);
        }
      } else if (op.kind === 'create_manual_fw_rule' && op.node_uuid) {
        const srcKind = op.source_kind || (op.source_cidr ? 'cidr' : 'any');
        const srcRef = op.source_ref || '';
        const srcVal =
          srcKind === 'geoip' && srcRef
            ? `geoip:${srcRef}`
            : srcKind === 'geoip_not' && srcRef
              ? `!geoip:${srcRef}`
              : op.source_cidr || '0.0.0.0/0';
        state.firewallRules.push({
          id: makeId('fw'),
          node_uuid: op.node_uuid,
          origin: 'web',
          inbound_id: null,
          outbound_id: null,
          action: op.action || 'allow',
          protocol: op.protocol || 'tcp',
          port: op.port || '443',
          source: srcVal,
          source_kind: srcKind,
          source_ref: srcRef,
          stack: op.stack || 'v4',
          priority: 120,
          enabled: true,
          comment: op.comment || '拓扑画布新建规则',
        });
      } else if (op.kind === 'delete_manual_fw_rule' && op.rule_id) {
        state.firewallRules = state.firewallRules.filter((r) => r.id !== op.rule_id);
      }
    });

    if (!dryRun && operations.length > 0) {
      store.appendAudit({
        action: 'topology.apply',
        target: `${operations.length} 项变更`,
        detail: `已通过网络拓扑画布应用 ${operations.length} 项联动操作`,
      });
      store.persist();
    }

    const res: TopologyApplyResult = {
      dry_run: dryRun,
      applied_count: operations.length,
      changes,
      affected_nodes: Array.from(affectedNodes),
      warnings: [],
    };
    return { status: 200, body: res };
  }

  return null;
}
