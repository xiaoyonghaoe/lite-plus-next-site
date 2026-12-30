import type { ServerItem } from '@/api/types';
import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse } from '../types';

const GiB = 1024 * 1024 * 1024;

function randomToken(len = 22): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)]!;
  }
  return out;
}

function buildDashboardSummary(store: DemoStore) {
  const state = store.getState();
  const servers = store.getLiveServers();
  const onlineServers = servers.filter((s) => s.online);
  const offlineCount = servers.length - onlineServers.length;
  const highLoadCount = onlineServers.filter((s) => (s.cpu_pct ?? 0) > 80 || (s.mem_pct ?? 0) > 85).length;

  const now = new Date();
  const expiringSoon = servers.filter((s) => {
    if (!s.billing_expired_at) return false;
    const diffDays = (new Date(s.billing_expired_at).getTime() - now.getTime()) / 86400_000;
    return diffDays <= 7;
  }).length;

  const totalUpRate = onlineServers.reduce((acc, s) => acc + (s.net_up_bps ?? 0), 0);
  const totalDownRate = onlineServers.reduce((acc, s) => acc + (s.net_down_bps ?? 0), 0);
  const avgRtt =
    onlineServers.length > 0
      ? Math.round(
          (onlineServers.reduce((acc, s) => acc + (s.avg_latency_ms ?? 45), 0) / onlineServers.length) * 10,
        ) / 10
      : 0;

  // Dynamic hourly traffic for today (computed on the fly, never stored in localStorage)
  const currentHour = now.getHours();
  const hourly_today = Array.from({ length: 24 }, (_, hour) => {
    if (hour > currentHour) {
      return { hour, upload_bytes: 0, download_bytes: 0 };
    }
    const wave = 0.55 + 0.45 * Math.sin(((hour - 8) / 24) * Math.PI * 2);
    const up = Math.round((2.6 + wave * 3.8) * GiB);
    const down = Math.round((3.4 + wave * 5.2) * GiB);
    return { hour, upload_bytes: up, download_bytes: down };
  });

  const todayUpload = hourly_today.reduce((acc, h) => acc + h.upload_bytes, 0);
  const todayDownload = hourly_today.reduce((acc, h) => acc + h.download_bytes, 0);

  const daily_billed_30d = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now.getTime() - (29 - i) * 86400_000);
    const biz_date = d.toISOString().slice(0, 10);
    const baseGib = 95 + Math.round(35 * Math.sin(i * 0.45) + ((i * 19) % 28));
    const bytes = baseGib * GiB;
    return { biz_date, net_billed_bytes: bytes, effective_bytes: bytes };
  });

  const cnyRate = state.fxSnapshot.rates.CNY ?? 7.24;
  const eurToUsd = 1 / (state.fxSnapshot.rates.EUR ?? 0.92);
  let monthPaidCny = 0;
  for (const r of state.billingRecords) {
    if (r.currency === 'CNY') monthPaidCny += r.amount_micros;
    else if (r.currency === 'EUR') monthPaidCny += Math.round(r.amount_micros * eurToUsd * cnyRate);
    else monthPaidCny += Math.round(r.amount_micros * cnyRate);
  }

  return {
    database_bytes: 2_486_272,
    database_file_bytes: 2_129_920,
    database_wal_shm_bytes: 356_352,
    month_billing: {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      currency: 'CNY',
      paid_micros: monthPaidCny,
      year_paid_micros: monthPaidCny * 8,
      remaining_prepaid_micros: Math.round(monthPaidCny * 0.42),
      pending_micros: Math.round(24.5 * cnyRate * 1_000_000),
      expiring_soon: expiringSoon,
    },
    today_traffic: {
      upload_bytes: todayUpload,
      download_bytes: todayDownload,
      total_bytes: todayUpload + todayDownload,
      in_rate_bps: totalDownRate,
      out_rate_bps: totalUpRate,
    },
    latency_overview: {
      avg_rtt_ms: avgRtt,
      target_count: state.monitorTargets.filter((t) => t.kind === 'latency').length,
      loss_alert_count: 0,
      latency_trend_6h: [
        Math.max(12, Math.round((avgRtt - 2.4) * 10) / 10),
        Math.max(12, Math.round((avgRtt - 1.1) * 10) / 10),
        Math.max(12, Math.round((avgRtt + 1.8) * 10) / 10),
        Math.max(12, Math.round((avgRtt + 0.6) * 10) / 10),
        Math.max(12, Math.round((avgRtt - 0.5) * 10) / 10),
        avgRtt,
      ],
    },
    alert_overview: {
      offline_count: offlineCount,
      load_count: highLoadCount,
      latency_count: 0,
      expiring_count: expiringSoon,
    },
    hourly_today,
    daily_billed_30d,
  };
}

function buildInstallCommands(serverUuid: string, rawToken: string) {
  const token = rawToken || 'DemoAgentToken22Char01';
  const panelUrl = 'https://panel.example.com:27902';
  return {
    server_uuid: serverUuid,
    commands: {
      linux_cmd: `curl -fsSL https://raw.githubusercontent.com/xiaoyonghaoe/lite-plus-next/main/scripts/install-agent.sh | sudo bash -s -- --panel ${panelUrl} --token ${token}`,
      docker_cmd: `docker run -d --name lite-agent --restart unless-stopped --network host --cap-drop ALL --cap-add NET_ADMIN --cap-add NET_RAW --cap-add NET_BIND_SERVICE -e LITE_AGENT_ENDPOINT=${panelUrl} -e LITE_AGENT_TOKEN=${token} ghcr.io/xiaoyonghaoe/lite-plus-next-agent:latest`,
    },
  };
}

export function handleServerRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname, url } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (method === 'GET' && pathname === '/api/v1/dashboard/summary') {
    return { status: 200, body: buildDashboardSummary(store) };
  }

  if (method === 'GET' && pathname === '/api/v1/servers') {
    return { status: 200, body: { items: store.getLiveServers() } };
  }

  if (method === 'POST' && pathname === '/api/v1/servers/detect-regions') {
    return { status: 200, body: { updated: state.servers.length, failed: 0 } };
  }

  if (method === 'POST' && pathname === '/api/v1/servers') {
    const uuid = `srv-demo-${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const rawToken = randomToken(22);
    const created: ServerItem = {
      uuid,
      name: String(body.name || '新演示节点'),
      tags: String(body.tags || '演示节点'),
      weight: Number(body.weight ?? 50),
      region: String(body.region_override || body.region || 'JP'),
      region_override: String(body.region_override || body.region || 'JP'),
      public_remark: String(body.public_remark || '演示模式新增节点（自动模拟探针心跳）'),
      private_remark: String(body.private_remark || ''),
      hidden: Boolean(body.hidden),
      bandwidth_text: String(body.bandwidth_text || '1000 Mbps'),
      ipv4: String(body.ipv4 || `198.51.100.${Math.floor(60 + Math.random() * 140)}`),
      ipv6: String(body.ipv6 || ''),
      dial_stack: (body.dial_stack as ServerItem['dial_stack']) || 'dual',
      ssh_port: Number(body.ssh_port ?? 22),
      ssh_whitelist_enabled: Boolean(body.ssh_whitelist_enabled),
      traffic_limit_bytes: Number(body.traffic_limit_bytes ?? 2 * 1024 * GiB),
      traffic_limit_type: (body.traffic_limit_type as ServerItem['traffic_limit_type']) || 'sum',
      traffic_reset_day: Number(body.traffic_reset_day ?? 1),
      traffic_reset_time: String(body.traffic_reset_time || '00:00'),
      traffic_reset_tz: String(body.traffic_reset_tz || 'Asia/Shanghai'),
      billing_price_micros: Number(body.billing_price_micros ?? 9_900_000),
      billing_currency: String(body.billing_currency || 'USD'),
      billing_cycle_days: Number(body.billing_cycle_days ?? 30),
      billing_expired_at:
        typeof body.billing_expired_at === 'string' && body.billing_expired_at
          ? body.billing_expired_at
          : new Date(Date.now() + 30 * 86400_000).toISOString(),
      auto_renewal: Boolean(body.auto_renewal),
      online: true,
      last_seen_at: now,
      mem_total_bytes: 2 * GiB,
      disk_total_bytes: 40 * GiB,
      disk_used_bytes: Math.round(7.8 * GiB),
      disk_pct: 19.5,
      os: 'Debian 12 (bookworm)',
      arch: 'amd64',
      cpu_cores: 2,
      cpu_model: 'AMD EPYC 7763 Virtual',
      agent_version: 'v2.0.4',
      capabilities: {
        remote_protocol: 2,
        firewall: true,
        firewall_version: 2,
        protection: true,
        dual_stack_listen: true,
      },
    };
    state.servers.push(created);
    state.firewallPolicies[uuid] = {
      node_uuid: uuid,
      revision: 1,
      default_deny_v4: true,
      default_deny_v6: true,
      block_ping_v4: false,
      block_ping_v6: false,
      protection_enabled: true,
    };
    store.appendAudit({
      action: 'server.create',
      target: created.name,
      detail: `演示沙箱新增服务器 ${created.name} (${created.ipv4})`,
    });
    store.persist();
    const live = store.getLiveServers().find((s) => s.uuid === uuid) ?? created;
    return { status: 201, body: { server: live, agent_token: rawToken } };
  }

  // /api/v1/servers/:uuid/install-commands
  const installMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)\/install-commands$/);
  if (method === 'GET' && installMatch) {
    const uuid = decodeURIComponent(installMatch[1]!);
    const token = url.searchParams.get('token') || 'DemoAgentToken22Char01';
    return { status: 200, body: buildInstallCommands(uuid, token) };
  }

  // /api/v1/servers/:uuid/rotate-token
  const rotateMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)\/rotate-token$/);
  if (method === 'POST' && rotateMatch) {
    const uuid = decodeURIComponent(rotateMatch[1]!);
    const newToken = randomToken(22);
    const graceUntil = new Date(Date.now() + 24 * 3600_000).toISOString();
    const srv = state.servers.find((s) => s.uuid === uuid);
    if (srv) {
      srv.previous_token_expires_at = graceUntil;
      store.persist();
    }
    return {
      status: 200,
      body: {
        server_uuid: uuid,
        agent_token: newToken,
        previous_grace_until: graceUntil,
      },
    };
  }

  // /api/v1/servers/:uuid/traffic/calibrate
  const calMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)\/traffic\/calibrate$/);
  if (calMatch) {
    const uuid = decodeURIComponent(calMatch[1]!);
    const srv = state.servers.find((s) => s.uuid === uuid);
    if (method === 'POST') {
      const targetBytes = Number(body.used_bytes ?? body.target_bytes ?? 0);
      if (srv && targetBytes >= 0) {
        srv.month_used_bytes = targetBytes;
        store.persist();
      }
      return { status: 200, body: { ok: true } };
    }
    if (method === 'DELETE') {
      const eff = srv?.month_used_bytes ?? 0;
      return { status: 200, body: { server_uuid: uuid, effective_bytes: eff } };
    }
  }

  // /api/v1/servers/:uuid
  const serverMatch = pathname.match(/^\/api\/v1\/servers\/([^/]+)$/);
  if (serverMatch) {
    const uuid = decodeURIComponent(serverMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.servers.findIndex((s) => s.uuid === uuid);
      if (idx === -1) {
        return { status: 404, body: { code: 'NOT_FOUND', message: '未找到指定服务器节点' } };
      }
      const existing = state.servers[idx]!;
      const updated: ServerItem = {
        ...existing,
        ...(body as Partial<ServerItem>),
        uuid: existing.uuid,
      };
      state.servers[idx] = updated;
      // Keep inbound node_name in sync when server is renamed
      for (const inb of state.inbounds) {
        if (inb.node_uuid === uuid) inb.node_name = updated.name;
      }
      store.appendAudit({
        action: 'server.update',
        target: updated.name,
        detail: `更新服务器配置 ${updated.name}`,
      });
      store.persist();
      const live = store.getLiveServers().find((s) => s.uuid === uuid) ?? updated;
      return { status: 200, body: live };
    }

    if (method === 'DELETE') {
      const srv = state.servers.find((s) => s.uuid === uuid);
      state.servers = state.servers.filter((s) => s.uuid !== uuid);
      state.inbounds = state.inbounds.filter((i) => i.node_uuid !== uuid);
      state.firewallRules = state.firewallRules.filter((r) => r.node_uuid !== uuid);
      delete state.firewallPolicies[uuid];
      store.appendAudit({
        action: 'server.delete',
        target: srv?.name || uuid,
        detail: `移除服务器及其关联入站/规则`,
      });
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  return null;
}
