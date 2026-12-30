import type { ProxyUserItem } from '@/api/types';
import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse } from '../types';

const GiB = 1024 * 1024 * 1024;

function randomHex(len = 16): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)]!;
  }
  return out;
}

function buildStatsNodes(store: DemoStore, range: string) {
  const state = store.getState();
  const multiplier = range === '1d' ? 0.22 : range === '3d' ? 0.56 : 1;
  const items = state.inbounds.map((inb, idx) => {
    const srv = state.servers.find((s) => s.uuid === inb.node_uuid);
    const up = Math.round((24 + ((idx * 17) % 38)) * multiplier * GiB);
    const down = Math.round((46 + ((idx * 29) % 64)) * multiplier * GiB);
    return {
      node_uuid: inb.node_uuid,
      node_name: srv?.name ?? inb.node_name ?? inb.node_uuid,
      inbound_id: inb.id,
      inbound_name: inb.name,
      virtual_inbound_id: inb.virtual_inbounds[0]?.id ?? null,
      virtual_inbound_name: inb.virtual_inbounds[0]?.name ?? '',
      upload_bytes: up,
      download_bytes: down,
    };
  });
  return { range, items };
}

function buildStatsDomains(windowParam: string, domainFilter: string) {
  const now = Date.now();
  const granularity: '5m' | '30m' | '1d' =
    windowParam === '30m' ? '5m' : windowParam === '7d' ? '1d' : '30m';
  const count = granularity === '5m' ? 6 : granularity === '1d' ? 7 : 12;
  const stepMs =
    granularity === '5m' ? 5 * 60_000 : granularity === '1d' ? 86400_000 : 30 * 60_000;

  const series = Array.from({ length: count }, (_, i) => {
    const ts = new Date(now - (count - 1 - i) * stepMs).toISOString();
    const wave = 0.65 + 0.35 * Math.sin(i * 0.8);
    const scale = granularity === '1d' ? 35 : granularity === '30m' ? 2.4 : 0.45;
    return {
      bucket_start: ts,
      upload_bytes: Math.round(scale * wave * 0.9 * GiB),
      download_bytes: Math.round(scale * wave * 1.9 * GiB),
    };
  });

  const baseDomains = [
    { root: 'youtube.com', weight: 0.28 },
    { root: 'openai.com', weight: 0.21 },
    { root: 'github.com', weight: 0.16 },
    { root: 'netflix.com', weight: 0.14 },
    { root: 'cloudflare.com', weight: 0.11 },
    { root: 'claude.ai', weight: 0.1 },
  ].filter((d) => !domainFilter || d.root.includes(domainFilter.toLowerCase()));

  const top_domains = baseDomains.map((d) => {
    const buckets: Record<string, number> = {};
    let up = 0;
    let down = 0;
    for (const pt of series) {
      const bUp = Math.round(pt.upload_bytes * d.weight);
      const bDown = Math.round(pt.download_bytes * d.weight);
      buckets[pt.bucket_start] = bUp + bDown;
      up += bUp;
      down += bDown;
    }
    return {
      root_domain: d.root,
      upload_bytes: up,
      download_bytes: down,
      total_bytes: up + down,
      buckets,
    };
  });

  return {
    window: windowParam,
    granularity,
    series,
    top_domains,
  };
}

export function handleUsersStatsRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname, url } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  // ── Users ──
  if (method === 'GET' && pathname === '/api/v1/users') {
    const items = state.users.map((u) => ({
      ...u,
      subscriptions: u.subscription_token
        ? [{ id: `sub-${u.id}`, token: u.subscription_token, enabled: true }]
        : [],
    }));
    return { status: 200, body: { items } };
  }

  if (method === 'POST' && pathname === '/api/v1/users') {
    const id = `usr-demo-${Date.now().toString(36)}`;
    const subToken = `demo_sub_${randomHex(14)}`;
    const created: ProxyUserItem = {
      id,
      username: String(body.username || `user_${state.users.length + 1}`),
      status: (body.status as ProxyUserItem['status']) || 'active',
      quota_bytes: Number(body.quota_bytes ?? 200 * GiB),
      used_bytes: 0,
      traffic_reset_day: Number(body.traffic_reset_day ?? 1),
      expires_at: typeof body.expires_at === 'string' ? body.expires_at : null,
      rate_limit_bps: Number(body.rate_limit_bps ?? 0),
      device_limit: Number(body.device_limit ?? 3),
      remark: String(body.remark || ''),
      grants: Array.isArray(body.grants) ? (body.grants as ProxyUserItem['grants']) : [],
      online_ips: [],
      extra_links: Array.isArray(body.extra_links)
        ? (body.extra_links as ProxyUserItem['extra_links'])
        : [],
      subscription_token: subToken,
      subscription_url: `/${state.cfEdgeConfig.sub_path || 'sub'}/${subToken}`,
      created_at: new Date().toISOString(),
    };
    state.users.push(created);
    store.appendAudit({
      action: 'user.create',
      target: created.username,
      detail: `新增代理用户 ${created.username}（绑定 ${created.grants.length} 个入站权限）`,
    });
    store.persist();
    return { status: 201, body: created };
  }

  const userOnlineMatch = pathname.match(/^\/api\/v1\/users\/([^/]+)\/online-ips$/);
  if (method === 'GET' && userOnlineMatch) {
    const id = decodeURIComponent(userOnlineMatch[1]!);
    const user = state.users.find((u) => u.id === id);
    return { status: 200, body: { items: user?.online_ips ?? [] } };
  }

  const userActionMatch = pathname.match(
    /^\/api\/v1\/users\/([^/]+)\/(subscriptions\/rotate|clear-ips|credentials\/rotate|reset-usage|kick)$/,
  );
  if (method === 'POST' && userActionMatch) {
    const id = decodeURIComponent(userActionMatch[1]!);
    const action = userActionMatch[2]!;
    const user = state.users.find((u) => u.id === id);
    if (!user) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到用户' } };

    if (action === 'subscriptions/rotate') {
      const nextToken = `demo_sub_${randomHex(14)}`;
      user.subscription_token = nextToken;
      user.subscription_url = `/${state.cfEdgeConfig.sub_path || 'sub'}/${nextToken}`;
      store.persist();
      return {
        status: 200,
        body: {
          token: nextToken,
          subscription_token: nextToken,
          subscription_url: user.subscription_url,
        },
      };
    }
    if (action === 'clear-ips') {
      user.online_ips = [];
      store.persist();
      return { status: 200, body: { ok: true } };
    }
    if (action === 'credentials/rotate') {
      store.appendAudit({
        action: 'user.credentials.rotate',
        target: user.username,
        detail: `已轮换用户 ${user.username} 的连接凭证`,
      });
      store.persist();
      return { status: 200, body: { rotated: Math.max(1, user.grants.length) } };
    }
    if (action === 'reset-usage') {
      user.used_bytes = 0;
      store.persist();
      return { status: 200, body: user };
    }
    if (action === 'kick') {
      const count = user.online_ips.length;
      user.online_ips = [];
      store.persist();
      return { status: 200, body: { ok: true, nodes: count } };
    }
  }

  const userMatch = pathname.match(/^\/api\/v1\/users\/([^/]+)$/);
  if (userMatch) {
    const id = decodeURIComponent(userMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.users.findIndex((u) => u.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到用户' } };
      const existing = state.users[idx]!;
      const updated: ProxyUserItem = {
        ...existing,
        ...(body as Partial<ProxyUserItem>),
        id: existing.id,
      };
      state.users[idx] = updated;
      store.persist();
      return { status: 200, body: updated };
    }
    if (method === 'DELETE') {
      state.users = state.users.filter((u) => u.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // ── Traffic & Domain Stats ──
  if (pathname === '/api/v1/stats/config') {
    if (method === 'GET') {
      return { status: 200, body: { stats_enabled: state.statsEnabled } };
    }
    if (method === 'PUT') {
      state.statsEnabled = Boolean(body.stats_enabled);
      store.persist();
      return { status: 200, body: { stats_enabled: state.statsEnabled } };
    }
  }

  if (method === 'GET' && pathname === '/api/v1/stats/nodes') {
    const range = url.searchParams.get('range') || '7d';
    return { status: 200, body: buildStatsNodes(store, range) };
  }

  if (method === 'GET' && pathname === '/api/v1/stats/domains') {
    const win = url.searchParams.get('window') || '24h';
    const domainFilter = url.searchParams.get('domain') || '';
    return { status: 200, body: buildStatsDomains(win, domainFilter) };
  }

  return null;
}
