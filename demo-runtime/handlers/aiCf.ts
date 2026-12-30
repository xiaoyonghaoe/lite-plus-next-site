import type { CfCredentialItem, PanelAccessConfig } from '@/api/types';
import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse } from '../types';
import { runRouteHitTest } from './proxy';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function randomUuid(): string {
  return 'demo-' + 'xxxx-4xxx-yxxx-xxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function handleAiCfRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname, url } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  // ── AI MCP & Tools ──
  if (method === 'GET' && pathname === '/api/v1/ai/tools') {
    return { status: 200, body: { tools: state.aiTools } };
  }

  if (method === 'POST' && pathname === '/api/v1/ai/mcp') {
    const id = (body.id as number | string | null) ?? 1;
    const params = (body.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
    const toolName = String(params.name || 'servers_list');
    const args = params.arguments ?? {};

    let structured: unknown = { ok: true };
    if (toolName === 'servers_list') {
      structured = store.getLiveServers().map((s) => ({
        uuid: s.uuid,
        name: s.name,
        region: s.region_override || s.region,
        online: s.online,
        cpu_pct: s.cpu_pct,
        mem_pct: s.mem_pct,
        avg_latency_ms: s.avg_latency_ms,
      }));
    } else if (toolName === 'inbounds_list') {
      const nu = typeof args.node_uuid === 'string' ? args.node_uuid : '';
      structured = state.inbounds
        .filter((i) => !nu || i.node_uuid === nu)
        .map((i) => ({
          id: i.id,
          name: i.name,
          node_name: i.node_name,
          protocol: i.protocol,
          core: i.core,
          port: i.port,
          enabled: i.enabled,
          virtual_count: i.virtual_inbounds.length,
        }));
    } else if (toolName === 'route_hit_test') {
      structured = runRouteHitTest(store, args);
    } else if (toolName === 'billing_summary') {
      structured = {
        server_count: state.servers.length,
        record_count: state.billingRecords.length,
        fx_cny: state.fxSnapshot.rates.CNY,
        next_expiring: state.servers
          .slice()
          .sort((a, b) => (a.billing_expired_at || '').localeCompare(b.billing_expired_at || ''))[0]?.name,
      };
    } else if (toolName === 'firewall_ban_ip') {
      const nodeUuid = String(args.node_uuid || state.servers[0]?.uuid || '');
      const ip = String(args.ip || '198.51.100.245');
      state.protectionBans.unshift({
        id: makeId('ban'),
        node_uuid: nodeUuid,
        ip,
        reason_type: 'manual',
        detail: String(args.reason || 'AI MCP 工具演示封禁'),
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        revoked_at: null,
        created_at: new Date().toISOString(),
      });
      structured = { ok: true, banned_ip: ip, node_uuid: nodeUuid };
    }

    store.appendAudit({
      actor_type: 'ai',
      actor_id: 'mcp-console',
      action: `mcp.${toolName}`,
      target: typeof args.host === 'string' ? args.host : toolName,
      detail: `演示沙箱执行 MCP 工具 ${toolName}`,
    });
    store.persist();

    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
          isError: false,
        },
      },
    };
  }

  // ── API Tokens & Audit Logs ──
  if (method === 'GET' && pathname === '/api/v1/tokens') {
    return { status: 200, body: { items: state.apiTokens } };
  }

  if (method === 'POST' && pathname === '/api/v1/tokens') {
    const rawScope = String(body.scope || 'ai:read');
    const validScopes = ['ai:read', 'ai:operate', 'ai:admin', 'site:api'] as const;
    const scope = (validScopes.includes(rawScope as (typeof validScopes)[number])
      ? rawScope
      : 'ai:read') as (typeof validScopes)[number];
    const prefix = `lpn_${scope === 'ai:read' ? 'ro' : 'rw'}_${Math.random().toString(36).slice(2, 6)}`;
    const token = `${prefix}_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
    const summary = {
      id: makeId('tok'),
      name: String(body.name || '新演示 Token'),
      scope,
      prefix,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + Number(body.ttl_days ?? 90) * 86400_000).toISOString(),
    };
    state.apiTokens.unshift(summary);
    store.appendAudit({
      action: 'token.create',
      target: summary.name,
      detail: `签发 ${scope} 级 API Token (${prefix}...)`,
    });
    store.persist();
    return { status: 201, body: { token, summary } };
  }

  const tokDelMatch = pathname.match(/^\/api\/v1\/tokens\/([^/]+)$/);
  if (method === 'DELETE' && tokDelMatch) {
    const id = decodeURIComponent(tokDelMatch[1]!);
    const tok = state.apiTokens.find((t) => t.id === id);
    if (tok) tok.revoked_at = new Date().toISOString();
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'GET' && pathname === '/api/v1/audit-logs') {
    const actorType = url.searchParams.get('actor_type') || '';
    const items = actorType
      ? state.auditLogs.filter((l) => l.actor_type === actorType)
      : state.auditLogs;
    return { status: 200, body: { items, total: items.length } };
  }

  // ── Cloudflare Credentials & Edge Config ──
  if (method === 'GET' && pathname === '/api/v1/cf/credentials') {
    return { status: 200, body: { items: state.cfCredentials } };
  }

  if (method === 'POST' && pathname === '/api/v1/cf/credentials') {
    const created: CfCredentialItem = {
      id: makeId('cf'),
      name: String(body.name || 'Cloudflare 新凭据'),
      root_domain: String(body.root_domain || 'demo.example.com'),
      zone_id: String(body.zone_id || 'demo-zone-id-001'),
      account_id: String(body.account_id || 'demo-acct-id-001'),
      token_masked: 'cf_demo_****new',
      status: 'ok',
      last_verified_at: new Date().toISOString(),
    };
    state.cfCredentials.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const cfVerifyMatch = pathname.match(/^\/api\/v1\/cf\/credentials\/([^/]+)\/verify$/);
  if (method === 'POST' && cfVerifyMatch) {
    const id = decodeURIComponent(cfVerifyMatch[1]!);
    const cred = state.cfCredentials.find((c) => c.id === id);
    if (cred) {
      cred.status = 'ok';
      cred.last_verified_at = new Date().toISOString();
      store.persist();
    }
    return { status: 200, body: { valid: true, status: 'ok', message: '演示模式凭据连通性校验通过' } };
  }

  const cfCredMatch = pathname.match(/^\/api\/v1\/cf\/credentials\/([^/]+)$/);
  if (cfCredMatch) {
    const id = decodeURIComponent(cfCredMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.cfCredentials.findIndex((c) => c.id === id);
      if (idx !== -1) {
        state.cfCredentials[idx] = { ...state.cfCredentials[idx]!, ...(body as Partial<CfCredentialItem>), id };
        store.persist();
        return { status: 200, body: state.cfCredentials[idx] };
      }
    }
    if (method === 'DELETE') {
      state.cfCredentials = state.cfCredentials.filter((c) => c.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  if (pathname === '/api/v1/cf/edge-config') {
    if (method === 'GET') {
      return { status: 200, body: state.cfEdgeConfig };
    }
    if (method === 'PUT') {
      state.cfEdgeConfig = {
        ...state.cfEdgeConfig,
        ...(body as Partial<typeof state.cfEdgeConfig>),
        updated_at: new Date().toISOString(),
      };
      store.persist();
      return { status: 200, body: state.cfEdgeConfig };
    }
  }

  if (method === 'POST' && pathname === '/api/v1/cf/edge-config/probe-uuid') {
    state.cfEdgeConfig.probe_admin_uuid = randomUuid();
    state.cfEdgeConfig.updated_at = new Date().toISOString();
    store.persist();
    return { status: 200, body: state.cfEdgeConfig };
  }

  if (method === 'POST' && pathname === '/api/v1/cf/edge-config/ssh-totp/generate') {
    state.cfEdgeConfig.has_ssh_totp_secret = true;
    store.persist();
    return {
      status: 200,
      body: {
        secret: 'JBSWY3DPEHPK3PXP',
        otpauth_url: 'otpauth://totp/Lite-Plus-Next-SSH:demo?secret=JBSWY3DPEHPK3PXP&issuer=Lite-Plus-Next',
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/cf/edge-config/ssh-totp/push') {
    state.cfEdgeConfig.ssh_totp_synced_at = new Date().toISOString();
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/cf/ssh-2fa/poll-now') {
    state.cfEdgeConfig.ssh_poll_today_count = (state.cfEdgeConfig.ssh_poll_today_count ?? 142) + 1;
    state.cfEdgeConfig.ssh_poll_last_at = new Date().toISOString();
    store.persist();
    return {
      status: 200,
      body: {
        ok: true,
        today_count: state.cfEdgeConfig.ssh_poll_today_count,
        last_at: state.cfEdgeConfig.ssh_poll_last_at,
        max_daily: state.cfEdgeConfig.ssh_poll_max_daily ?? 5000,
        interval_sec: state.cfEdgeConfig.ssh_poll_interval_sec ?? 15,
      },
    };
  }

  if (pathname === '/api/v1/settings/panel-access') {
    if (method === 'GET') {
      return { status: 200, body: state.panelAccessConfig };
    }
    if (method === 'PUT') {
      const next = {
        ...state.panelAccessConfig,
        ...(body as Partial<PanelAccessConfig>),
        updated_at: new Date().toISOString(),
      };
      state.panelAccessConfig = next;
      store.persist();
      return { status: 200, body: next };
    }
  }

  if (method === 'POST' && pathname === '/api/v1/sub/sync-kv') {
    return { status: 200, body: { pushed: true, pushed_count: state.users.length } };
  }

  // ── CFSM Probe Themes ──
  if (method === 'GET' && pathname === '/api/v1/probe/themes') {
    return {
      status: 200,
      body: {
        active_theme: state.probeThemes.active_theme,
        active_theme_url: state.probeThemes.active_theme_url,
        builtin_url: state.probeThemes.builtin_url,
        is_builtin: state.probeThemes.is_builtin,
        probe_url: state.probeThemes.probe_url,
        market_url: state.probeThemes.market_url,
        theme_options: state.probeThemes.theme_options,
      },
    };
  }

  if (method === 'GET' && pathname === '/api/v1/probe/themes/market') {
    return {
      status: 200,
      body: {
        schema: 1,
        source_url: state.probeThemes.market_url,
        themes: state.probeThemes.market_themes,
      },
    };
  }

  if (method === 'GET' && pathname === '/api/v1/probe/themes/commits') {
    return {
      status: 200,
      body: {
        commits: [
          {
            commit_id: '6c9c78e314b887a9b9a1907017594c9c1f601a2c',
            short_sha: '6c9c78e',
            release_date: '2026-12-20',
            message: 'feat: 优化毛玻璃透明主题与移动端卡片排布',
            tree_url: state.probeThemes.builtin_url,
          },
          {
            commit_id: '3a1f9d2801bc4412e8f7712904a1b2c3d4e5f601',
            short_sha: '3a1f9d2',
            release_date: '2026-12-08',
            message: 'perf: Edge Cache 缓存命中率提升',
            tree_url: 'https://github.com/volcano-1025/CFSM-Theme-LuminaPlus/tree/3a1f9d2801bc4412e8f7712904a1b2c3d4e5f601',
          },
        ],
      },
    };
  }

  if (method === 'PUT' && pathname === '/api/v1/probe/themes/market-source') {
    if (typeof body.url === 'string' && body.url.trim()) {
      state.probeThemes.market_url = body.url.trim();
      store.persist();
    }
    return { status: 200, body: { market_url: state.probeThemes.market_url } };
  }

  if (method === 'PUT' && pathname === '/api/v1/probe/themes/active') {
    if (typeof body.theme_url === 'string' && body.theme_url.trim()) {
      state.probeThemes.active_theme_url = body.theme_url.trim();
      state.probeThemes.is_builtin = state.probeThemes.active_theme_url === state.probeThemes.builtin_url;
    }
    if (typeof body.theme_name === 'string' && body.theme_name.trim()) {
      state.probeThemes.active_theme = body.theme_name.trim();
    }
    if (body.theme_options && typeof body.theme_options === 'object') {
      state.probeThemes.theme_options = {
        ...state.probeThemes.theme_options,
        ...(body.theme_options as Record<string, unknown>),
      };
    }
    store.persist();
    return {
      status: 200,
      body: {
        active_theme: state.probeThemes.active_theme,
        active_theme_url: state.probeThemes.active_theme_url,
        builtin_url: state.probeThemes.builtin_url,
        is_builtin: state.probeThemes.is_builtin,
        probe_url: state.probeThemes.probe_url,
        market_url: state.probeThemes.market_url,
        theme_options: state.probeThemes.theme_options,
      },
    };
  }

  return null;
}
