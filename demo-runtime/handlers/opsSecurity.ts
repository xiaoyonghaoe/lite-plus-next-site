import type {
  BillingRecordItem,
  CertItem,
  DecoySiteItem,
  DecoyTemplateItem,
  FirewallNodePolicy,
  FirewallRuleItem,
  ProtectionBan,
  ProtectionGroup,
  ProtectionNodeConfig,
  RenewalPlanItem,
  SshTempGrant,
  SshWhitelistEntry,
} from '@/api/types';
import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse, DemoMonitorTargetRecord } from '../types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function convertMicros(
  amountMicros: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>,
): number {
  if (fromCurrency === toCurrency) return amountMicros;
  const fromRate = rates[fromCurrency] ?? 1;
  const toRate = rates[toCurrency] ?? 1;
  return Math.round((amountMicros / fromRate) * toRate);
}

export function handleOpsSecurityRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname, url } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  // ── Decoys & Templates ──
  if (method === 'GET' && pathname === '/api/v1/decoys') {
    return { status: 200, body: { items: state.decoys } };
  }

  if (method === 'POST' && pathname === '/api/v1/decoys') {
    const nodeUuid = String(body.node_uuid || state.servers[0]?.uuid || '');
    const srv = state.servers.find((s) => s.uuid === nodeUuid);
    const created: DecoySiteItem = {
      id: makeId('decoy'),
      node_uuid: nodeUuid,
      node_name: srv?.name ?? '',
      domain: String(body.domain || 'demo-decoy.example.com'),
      cert_id: (body.cert_id as string | null) ?? null,
      cf_credential_id: (body.cf_credential_id as string | null) ?? null,
      template: String(body.template || 'tech-blog'),
      enable_http80: body.enable_http80 !== false,
      max_conns: Number(body.max_conns ?? 120),
      enabled: body.enabled !== false,
      created_at: new Date().toISOString(),
    };
    state.decoys.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const decoyMatch = pathname.match(/^\/api\/v1\/decoys\/([^/]+)$/);
  if (decoyMatch) {
    const id = decodeURIComponent(decoyMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.decoys.findIndex((d) => d.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到伪装站' } };
      state.decoys[idx] = { ...state.decoys[idx]!, ...(body as Partial<DecoySiteItem>), id };
      store.persist();
      return { status: 200, body: state.decoys[idx] };
    }
    if (method === 'DELETE') {
      state.decoys = state.decoys.filter((d) => d.id !== id);
      store.persist();
      return { status: 200, body: { ok: true, delete_dns: false } };
    }
  }

  if (method === 'GET' && pathname === '/api/v1/decoy-templates') {
    return { status: 200, body: { items: state.decoyTemplates } };
  }

  if (method === 'POST' && pathname === '/api/v1/decoy-templates/upload') {
    // Only persist lightweight metadata (never raw binary ZIP contents) to keep localStorage tiny
    const fd = req.formData;
    const file = fd?.get('file');
    const fileName = file instanceof File ? file.name : 'custom-template.zip';
    const fileSize = file instanceof File ? file.size : 48_120;
    const name = String(fd?.get('name') || fileName.replace(/\.zip$/i, '') || '自定义模板');
    const slug = String(
      fd?.get('slug') ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '') ||
        `tpl-${Date.now().toString(36)}`,
    );
    const created: DecoyTemplateItem = {
      id: makeId('tpl'),
      slug,
      name,
      description: String(fd?.get('description') || `演示模式上传（仅保存元数据 · 原文件 ${fileName}）`),
      builtin: false,
      file_count: 12,
      size_bytes: fileSize,
      usage_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    state.decoyTemplates.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const tplMatch = pathname.match(/^\/api\/v1\/decoy-templates\/([^/]+)$/);
  if (method === 'DELETE' && tplMatch) {
    const slug = decodeURIComponent(tplMatch[1]!);
    state.decoyTemplates = state.decoyTemplates.filter((t) => t.slug !== slug || t.builtin);
    store.persist();
    return { status: 200, body: { deleted: slug } };
  }

  // ── Certs ──
  if (method === 'GET' && pathname === '/api/v1/certs') {
    return { status: 200, body: { items: state.certs } };
  }

  if (method === 'POST' && pathname === '/api/v1/certs') {
    const nodeUuid = (body.node_uuid as string | null) ?? null;
    const srv = nodeUuid ? state.servers.find((s) => s.uuid === nodeUuid) : null;
    const domain = String(body.domain || 'demo-cert.example.com');
    const created: CertItem = {
      id: makeId('cert'),
      mode: (body.mode as CertItem['mode']) || 'acme',
      domain,
      node_uuid: nodeUuid,
      node_name: srv?.name ?? (nodeUuid ? nodeUuid : '控制面根证书'),
      root_cert_id: null,
      share_domain: String(body.share_domain || ''),
      cf_credential_id: (body.cf_credential_id as string | null) ?? 'cf-cred-main',
      cert_path: `/opt/lite-plus-agent/certs/${domain}.crt`,
      key_path: `/opt/lite-plus-agent/certs/${domain}.key`,
      fingerprint_sha256: 'DE:MO:9A:2F:77:B1:04:8E:55:C2:30:11:AB:CD:EF:01',
      issuer: "Let's Encrypt E6 (演示签发)",
      status: 'issued',
      auto_renew: body.auto_renew !== false,
      expires_at: new Date(Date.now() + 90 * 86400_000).toISOString(),
      last_error: '',
      bound_count: 0,
    };
    state.certs.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const certBindMatch = pathname.match(/^\/api\/v1\/certs\/([^/]+)\/bind$/);
  if (method === 'POST' && certBindMatch) {
    const rootId = decodeURIComponent(certBindMatch[1]!);
    const root = state.certs.find((c) => c.id === rootId);
    const nodeUuid = String(body.node_uuid || state.servers[0]?.uuid || '');
    const srv = state.servers.find((s) => s.uuid === nodeUuid);
    const created: CertItem = {
      id: makeId('cert'),
      mode: 'acme',
      domain: root?.domain || '*.example.com',
      node_uuid: nodeUuid,
      node_name: srv?.name ?? nodeUuid,
      root_cert_id: rootId,
      share_domain: root?.share_domain || '',
      cf_credential_id: root?.cf_credential_id ?? null,
      cert_path: '/opt/lite-plus-agent/certs/shared.crt',
      key_path: '/opt/lite-plus-agent/certs/shared.key',
      fingerprint_sha256: root?.fingerprint_sha256 || 'DE:MO:FF:00',
      issuer: root?.issuer || "Let's Encrypt E6",
      status: 'issued',
      auto_renew: true,
      expires_at: root?.expires_at || new Date(Date.now() + 80 * 86400_000).toISOString(),
      last_error: '',
      bound_count: 0,
    };
    state.certs.push(created);
    if (root) root.bound_count = (root.bound_count ?? 0) + 1;
    store.persist();
    return { status: 201, body: created };
  }

  const certRenewMatch = pathname.match(/^\/api\/v1\/certs\/([^/]+)\/renew$/);
  if (method === 'POST' && certRenewMatch) {
    const id = decodeURIComponent(certRenewMatch[1]!);
    const cert = state.certs.find((c) => c.id === id);
    if (cert) {
      cert.expires_at = new Date(Date.now() + 90 * 86400_000).toISOString();
      cert.status = 'issued';
      store.persist();
    }
    return { status: 200, body: { ok: true, cert } };
  }

  const certMatch = pathname.match(/^\/api\/v1\/certs\/([^/]+)$/);
  if (method === 'DELETE' && certMatch) {
    const id = decodeURIComponent(certMatch[1]!);
    state.certs = state.certs.filter((c) => c.id !== id);
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  // ── Monitor ──
  if (method === 'GET' && pathname === '/api/v1/monitor/bindings/by-target') {
    const kind = url.searchParams.get('kind');
    const filtered = kind
      ? state.monitorTargets.filter((t) => t.kind === kind)
      : state.monitorTargets;
    const views = filtered.map((t) => {
      const { node_metrics, bound_node_uuids, cn_reachability_nodes, ...targetMeta } = t;
      return {
        target: targetMeta,
        bindings: bound_node_uuids.map((nu) => {
          const m = node_metrics[nu];
          return {
            server_uuid: nu,
            check_cn_reachability: Boolean(cn_reachability_nodes?.includes(nu)),
            avg_rtt_ms: m?.avg_rtt_ms,
            loss_pct: m?.loss_pct,
            updated_at: m?.updated_at,
            current_route: m?.current_route,
            route_state: m?.route_state,
          };
        }),
      };
    });
    return { status: 200, body: { items: views } };
  }

  if (method === 'POST' && pathname === '/api/v1/monitor/ping') {
    const target = String(body.target || 'gd-ct-v4.ip.zstaticcdn.com:80');
    const avg = Math.round((22 + Math.random() * 38) * 10) / 10;
    return {
      status: 200,
      body: {
        target,
        ok: true,
        avg_rtt_ms: avg,
        min_rtt_ms: Math.round((avg - 2.4) * 10) / 10,
        max_rtt_ms: Math.round((avg + 3.8) * 10) / 10,
        loss_pct: 0,
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/monitor/traceroute') {
    const target = String(body.target || 'gd-ct-v4.ip.zstaticcdn.com');
    return {
      status: 200,
      body: {
        target,
        reached: true,
        hops: [
          { ttl: 1, ip: '198.51.100.1', rtt_ms: 0.6, asn: 'AS13335 Local Gateway' },
          { ttl: 2, ip: '59.43.187.101', rtt_ms: 14.2, asn: 'AS4809 China Telecom CN2 GIA' },
          { ttl: 3, ip: '59.43.246.42', rtt_ms: 31.8, asn: 'AS4809 China Telecom CN2 GIA' },
          { ttl: 4, ip: '59.43.130.18', rtt_ms: 44.5, asn: 'AS4809 China Telecom CN2 GIA' },
          { ttl: 5, ip: '202.97.94.20', rtt_ms: 47.1, asn: 'AS4134 ChinaNet Guangzhou' },
        ],
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/monitor/targets') {
    const now = new Date().toISOString();
    const id = makeId('mon');
    const bound = Array.isArray(body.bound_node_uuids)
      ? (body.bound_node_uuids as string[])
      : state.servers.slice(0, 3).map((s) => s.uuid);
    const metrics: DemoMonitorTargetRecord['node_metrics'] = {};
    for (const nu of bound) {
      metrics[nu] = {
        avg_rtt_ms: Math.round((25 + Math.random() * 60) * 10) / 10,
        loss_pct: 0,
        updated_at: now,
        current_route: body.kind === 'return_route' ? String(body.expected_route || 'CN2 GIA') : undefined,
        route_state: body.kind === 'return_route' ? 'ok' : undefined,
      };
    }
    const created: DemoMonitorTargetRecord = {
      id,
      kind: (body.kind as 'latency' | 'return_route') || 'latency',
      name: String(body.name || '新监控目标'),
      target: String(body.target || 'bj-ct-v4.ip.zstaticcdn.com:80'),
      mode: (body.mode as DemoMonitorTargetRecord['mode']) || 'tcping',
      ip_version: (Number(body.ip_version) === 6 ? 6 : 4) as 4 | 6,
      isp: String(body.isp || '电信'),
      expected_route: String(body.expected_route || ''),
      default_on: Boolean(body.default_on),
      apply_to_new: Boolean(body.apply_to_new),
      interval_sec: Number(body.interval_sec ?? 60),
      bound_node_uuids: bound,
      cn_reachability_nodes: [],
      node_metrics: metrics,
    };
    state.monitorTargets.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const monTargetMatch = pathname.match(/^\/api\/v1\/monitor\/targets\/([^/]+)$/);
  if (monTargetMatch) {
    const id = decodeURIComponent(monTargetMatch[1]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.monitorTargets.findIndex((t) => t.id === id);
      if (idx === -1) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到监控目标' } };
      state.monitorTargets[idx] = { ...state.monitorTargets[idx]!, ...(body as Partial<DemoMonitorTargetRecord>), id };
      store.persist();
      return { status: 200, body: state.monitorTargets[idx] };
    }
    if (method === 'DELETE') {
      state.monitorTargets = state.monitorTargets.filter((t) => t.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  if (method === 'PUT' && pathname === '/api/v1/monitor/bindings') {
    const targetId = String(body.target_id || '');
    const target = state.monitorTargets.find((t) => t.id === targetId);
    if (target) {
      if (Array.isArray(body.node_uuids)) {
        target.bound_node_uuids = body.node_uuids as string[];
      }
      if (Array.isArray(body.cn_reachability_nodes)) {
        target.cn_reachability_nodes = body.cn_reachability_nodes as string[];
      }
      store.persist();
    }
    return { status: 200, body: { ok: true } };
  }

  // ── Notify & Alerts ──
  if (pathname === '/api/v1/notify/telegram') {
    if (method === 'GET') {
      return { status: 200, body: state.notifyTelegram };
    }
    if (method === 'PUT') {
      state.notifyTelegram = {
        ...state.notifyTelegram,
        ...(body as Partial<typeof state.notifyTelegram>),
        has_bot_token: Boolean(body.bot_token || state.notifyTelegram.has_bot_token),
      };
      store.persist();
      return { status: 200, body: state.notifyTelegram };
    }
  }

  if (method === 'POST' && pathname === '/api/v1/notify/telegram/test') {
    return {
      status: 200,
      body: { ok: true, message: '演示模式已模拟推送 Telegram 测试消息（未发送真实外网请求）' },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/notify/telegram/preview') {
    const eventType = String(body.event_type || 'node_online_offline');
    const templates: Record<string, string> = {
      login: '🔐 [Lite-Plus Next] 管理员 admin 登录控制面\n来源 IP: 198.51.100.180\n方式: Passkey (Touch ID)',
      node_online_offline: '🟢 [节点状态恢复] 东京-CN2-中转 已重新上线\n延迟: 46.2 ms · 协议: WSS v2',
      renewal_expiry: '💳 [续费提醒] 东京-CN2-中转 将于 6 天后到期\n周期费用: $24.50 USD / 30 天',
      return_route: '🧭 [回程监控] 东京-CN2-中转 广州电信回程正常\n当前线路: CN2 GIA (AS4809)',
    };
    return { status: 200, body: { event_type: eventType, text: templates[eventType] ?? templates.node_online_offline } };
  }

  if (method === 'GET' && pathname === '/api/v1/monitor/alerts/events') {
    const limit = Number(url.searchParams.get('limit') || 20);
    return { status: 200, body: { items: state.alertEvents.slice(0, limit) } };
  }

  if (method === 'GET' && pathname === '/api/v1/notify/silences') {
    return { status: 200, body: { items: state.notifySilences } };
  }

  if (method === 'POST' && pathname === '/api/v1/notify/silences') {
    const nodeUuid = String(body.node_uuid || '');
    const srv = state.servers.find((s) => s.uuid === nodeUuid);
    const scope = (body.scope === 'latency' ? 'latency' : 'all') as 'all' | 'latency';
    state.notifySilences = state.notifySilences.filter(
      (s) => !(s.node_uuid === nodeUuid && s.scope === scope),
    );
    const created = {
      node_uuid: nodeUuid,
      node_name: srv?.name ?? nodeUuid,
      scope,
      until_at: (body.until_at as string | null) ?? new Date(Date.now() + 86400_000).toISOString(),
      reason: String(body.reason || '演示静默'),
      created_by: state.adminUsername,
      updated_at: new Date().toISOString(),
    };
    state.notifySilences.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const silenceDelMatch = pathname.match(/^\/api\/v1\/notify\/silences\/([^/]+)\/([^/]+)$/);
  if (method === 'DELETE' && silenceDelMatch) {
    const nodeUuid = decodeURIComponent(silenceDelMatch[1]!);
    const scope = decodeURIComponent(silenceDelMatch[2]!);
    state.notifySilences = state.notifySilences.filter(
      (s) => !(s.node_uuid === nodeUuid && s.scope === scope),
    );
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  // ── Billing & FX ──
  if (method === 'GET' && pathname === '/api/v1/billing/records') {
    const displayCurrency = url.searchParams.get('display_currency') || 'CNY';
    const items = state.billingRecords.map((r) => ({
      ...r,
      display_currency: displayCurrency,
      display_amount_micros: convertMicros(
        r.amount_micros,
        r.currency,
        displayCurrency,
        state.fxSnapshot.rates,
      ),
    }));
    return { status: 200, body: { items } };
  }

  if (method === 'POST' && pathname === '/api/v1/billing/records') {
    const serverUuid = (body.server_uuid as string | null) ?? null;
    const srv = serverUuid ? state.servers.find((s) => s.uuid === serverUuid) : null;
    const created: BillingRecordItem = {
      id: makeId('bill'),
      server_uuid: serverUuid,
      server_name: String(body.server_name || srv?.name || '通用支出'),
      paid_date: String(body.paid_date || new Date().toISOString().slice(0, 10)),
      type: (body.type as BillingRecordItem['type']) || 'renewal',
      amount_micros: Number(body.amount_micros ?? 10_000_000),
      currency: String(body.currency || 'USD'),
      fx_rate_usd: '1.0000',
      note: String(body.note || ''),
      created_at: new Date().toISOString(),
    };
    state.billingRecords.unshift(created);
    store.persist();
    return { status: 201, body: created };
  }

  const billDelMatch = pathname.match(/^\/api\/v1\/billing\/records\/([^/]+)$/);
  if (method === 'DELETE' && billDelMatch) {
    const id = decodeURIComponent(billDelMatch[1]!);
    state.billingRecords = state.billingRecords.filter((r) => r.id !== id);
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'GET' && pathname === '/api/v1/billing/fx') {
    return { status: 200, body: state.fxSnapshot };
  }

  if (method === 'POST' && pathname === '/api/v1/billing/fx/refresh') {
    state.fxSnapshot.fetched_at = new Date().toISOString();
    state.fxSnapshot.freshness = 'latest';
    store.persist();
    return { status: 200, body: state.fxSnapshot };
  }

  if (method === 'GET' && pathname === '/api/v1/billing/renewal-plan') {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const targetMonth = url.searchParams.get('month') || defaultMonth;
    const displayCurrency = url.searchParams.get('currency') || 'CNY';
    const selMap = state.renewalSelections[targetMonth] ?? {};

    const availableMonths = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    const items: RenewalPlanItem[] = state.servers.map((srv) => {
      const selected = selMap[srv.uuid] !== undefined ? Boolean(selMap[srv.uuid]) : true;
      const totalDisplay = convertMicros(
        srv.billing_price_micros,
        srv.billing_currency,
        displayCurrency,
        state.fxSnapshot.rates,
      );
      const tbLimit = Math.max(0.5, srv.traffic_limit_bytes / (1024 ** 4));
      const cnyTotal = convertMicros(
        srv.billing_price_micros,
        srv.billing_currency,
        'CNY',
        state.fxSnapshot.rates,
      );
      return {
        server_uuid: srv.uuid,
        server_name: srv.name,
        currency: srv.billing_currency,
        unit_price_micros: srv.billing_price_micros,
        renewal_count: 1,
        total_native_micros: srv.billing_price_micros,
        total_display_micros: totalDisplay,
        billing_cycle_days: srv.billing_cycle_days || 30,
        expired_at: srv.billing_expired_at || new Date(Date.now() + 15 * 86400_000).toISOString(),
        renewal_dates: [`${targetMonth}-15`],
        overdue: false,
        projected: targetMonth !== defaultMonth,
        auto_renewal: srv.auto_renewal,
        selected,
        price_per_tb_cny_micros: Math.round(cnyTotal / tbLimit),
      };
    });

    const fullTotal = items.reduce((a, b) => a + b.total_display_micros, 0);
    const payableTotal = items.filter((i) => i.selected).reduce((a, b) => a + b.total_display_micros, 0);
    const originalCurrencyTotals: Record<string, number> = {};
    for (const item of items.filter((i) => i.selected)) {
      originalCurrencyTotals[item.currency] =
        (originalCurrencyTotals[item.currency] ?? 0) + item.total_native_micros;
    }

    return {
      status: 200,
      body: {
        target_month: targetMonth,
        display_currency: displayCurrency,
        fx: state.fxSnapshot,
        available_months: availableMonths,
        payable_total_micros: payableTotal,
        full_total_micros: fullTotal,
        saved_total_micros: fullTotal - payableTotal,
        original_currency_totals: originalCurrencyTotals,
        selected_count: items.filter((i) => i.selected).length,
        total_count: items.length,
        items,
      },
    };
  }

  if (method === 'PUT' && pathname === '/api/v1/billing/renewal-plan/selections') {
    const month = String(body.target_month || '');
    const selections = Array.isArray(body.selections)
      ? (body.selections as Array<{ server_uuid: string; selected: boolean }>)
      : [];
    if (month) {
      state.renewalSelections[month] = state.renewalSelections[month] ?? {};
      for (const s of selections) {
        state.renewalSelections[month]![s.server_uuid] = Boolean(s.selected);
      }
      store.persist();
    }
    return { status: 200, body: { ok: true } };
  }

  const renewMatch = pathname.match(/^\/api\/v1\/billing\/servers\/([^/]+)\/renew$/);
  if (method === 'POST' && renewMatch) {
    const uuid = decodeURIComponent(renewMatch[1]!);
    const srv = state.servers.find((s) => s.uuid === uuid);
    if (!srv) return { status: 404, body: { code: 'NOT_FOUND', message: '未找到服务器' } };
    const period = String(body.period || 'month');
    const months = period === 'year' ? 12 : period === 'quarter' ? 3 : 1;
    const discountPercent = Number(body.discount_percent ?? 0);
    const oldExpired = srv.billing_expired_at || new Date().toISOString();
    const baseMs = Math.max(Date.now(), new Date(oldExpired).getTime());
    const newExpired = new Date(baseMs + months * 30 * 86400_000).toISOString();
    srv.billing_expired_at = newExpired;

    const amount = Math.round(srv.billing_price_micros * months * (1 - discountPercent / 100));
    const record: BillingRecordItem = {
      id: makeId('bill'),
      server_uuid: srv.uuid,
      server_name: srv.name,
      paid_date: new Date().toISOString().slice(0, 10),
      type: 'renewal',
      amount_micros: amount,
      currency: srv.billing_currency,
      fx_rate_usd: '1.0000',
      note: String(body.note || `手动续费 ${months} 个月`),
      created_at: new Date().toISOString(),
    };
    state.billingRecords.unshift(record);
    store.persist();
    return {
      status: 200,
      body: {
        server_uuid: srv.uuid,
        server_name: srv.name,
        period,
        months,
        discount_percent: discountPercent,
        old_expired_at: oldExpired,
        new_expired_at: newExpired,
        record,
      },
    };
  }

  // ── Firewall & Protection & SSH ──
  const fwPolicyMatch = pathname.match(/^\/api\/v1\/firewall\/nodes\/([^/]+)\/policy$/);
  if (fwPolicyMatch) {
    const nodeUuid = decodeURIComponent(fwPolicyMatch[1]!);
    const existing: FirewallNodePolicy = state.firewallPolicies[nodeUuid] ?? {
      node_uuid: nodeUuid,
      revision: 1,
      default_deny_v4: true,
      default_deny_v6: true,
      block_ping_v4: false,
      block_ping_v6: false,
      protection_enabled: true,
    };
    if (method === 'GET') {
      return { status: 200, body: existing };
    }
    if (method === 'PUT') {
      const updated: FirewallNodePolicy = {
        ...existing,
        ...(body as Partial<FirewallNodePolicy>),
        node_uuid: nodeUuid,
        revision: existing.revision + 1,
      };
      state.firewallPolicies[nodeUuid] = updated;
      store.persist();
      return { status: 200, body: updated };
    }
  }

  const fwRulesMatch = pathname.match(/^\/api\/v1\/firewall\/nodes\/([^/]+)\/rules$/);
  if (fwRulesMatch) {
    const nodeUuid = decodeURIComponent(fwRulesMatch[1]!);
    if (method === 'GET') {
      return {
        status: 200,
        body: { items: state.firewallRules.filter((r) => r.node_uuid === nodeUuid) },
      };
    }
    if (method === 'POST') {
      const sourceKind = typeof body.source_kind === 'string' ? body.source_kind : 'cidr';
      const sourceRef = typeof body.source_ref === 'string' ? body.source_ref : '';
      const resolvedSource =
        sourceKind === 'geoip' && sourceRef
          ? `geoip:${sourceRef}`
          : sourceKind === 'geoip_not' && sourceRef
            ? `!geoip:${sourceRef}`
            : String(body.source || '0.0.0.0/0');
      const created: FirewallRuleItem = {
        id: makeId('fw'),
        node_uuid: nodeUuid,
        origin: 'web',
        inbound_id: null,
        outbound_id: null,
        action: (body.action as 'allow' | 'deny') || 'allow',
        protocol: (body.protocol === 'udp' ? 'udp' : 'tcp') as 'tcp' | 'udp',
        port: String(body.port || '443'),
        source: resolvedSource,
        source_kind: sourceKind,
        source_ref: sourceRef,
        stack: (body.stack === 'v6' ? 'v6' : 'v4') as 'v4' | 'v6',
        priority: Number(body.priority ?? 120),
        enabled: body.enabled !== false,
        comment: String(body.comment || '手动添加防火墙规则'),
      };
      state.firewallRules.push(created);
      store.persist();
      return { status: 201, body: created };
    }
  }

  const fwRuleItemMatch = pathname.match(/^\/api\/v1\/firewall\/nodes\/([^/]+)\/rules\/([^/]+)$/);
  if (fwRuleItemMatch) {
    const nodeUuid = decodeURIComponent(fwRuleItemMatch[1]!);
    const ruleId = decodeURIComponent(fwRuleItemMatch[2]!);
    if (method === 'PUT' || method === 'PATCH') {
      const idx = state.firewallRules.findIndex((r) => r.id === ruleId);
      if (idx !== -1) {
        const prev = state.firewallRules[idx]!;
        const sourceKind =
          typeof body.source_kind === 'string' ? body.source_kind : prev.source_kind ?? 'cidr';
        const sourceRef =
          typeof body.source_ref === 'string' ? body.source_ref : prev.source_ref ?? '';
        const resolvedSource =
          sourceKind === 'geoip' && sourceRef
            ? `geoip:${sourceRef}`
            : sourceKind === 'geoip_not' && sourceRef
              ? `!geoip:${sourceRef}`
              : sourceKind === 'any'
                ? ''
                : typeof body.source === 'string'
                  ? body.source
                  : prev.source;
        state.firewallRules[idx] = {
          ...prev,
          ...(body as Partial<FirewallRuleItem>),
          source: resolvedSource,
          source_kind: sourceKind,
          source_ref: sourceRef,
          stack: (body.stack === 'v6' ? 'v6' : body.stack === 'v4' ? 'v4' : prev.stack) as 'v4' | 'v6',
          protocol: (body.protocol === 'udp' ? 'udp' : body.protocol === 'tcp' ? 'tcp' : prev.protocol) as 'tcp' | 'udp',
          id: ruleId,
          node_uuid: nodeUuid,
        };
        store.persist();
        return { status: 200, body: state.firewallRules[idx] };
      }
    }
    if (method === 'DELETE') {
      state.firewallRules = state.firewallRules.filter((r) => r.id !== ruleId);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  // Protection Config / Bans / Groups
  const protBansMatch = pathname.match(/^\/api\/v1\/protection\/nodes\/([^/]+)\/bans$/);
  if (protBansMatch) {
    const nodeUuid = decodeURIComponent(protBansMatch[1]!);
    if (method === 'GET') {
      const includeRevoked = url.searchParams.get('include_revoked') === 'true';
      const items = state.protectionBans.filter(
        (b) => b.node_uuid === nodeUuid && (includeRevoked || !b.revoked_at),
      );
      return { status: 200, body: { items } };
    }
    if (method === 'POST') {
      const ttlSec = Number(body.duration_sec ?? body.ttl_sec ?? 86400);
      const created: ProtectionBan = {
        id: makeId('ban'),
        node_uuid: nodeUuid,
        group_id: (body.group_id as string | null) ?? null,
        ip: String(body.ip || '198.51.100.240'),
        reason_type: 'manual',
        detail: String(body.detail || body.reason || '管理员手动封禁'),
        expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
        revoked_at: null,
        created_at: new Date().toISOString(),
      };
      state.protectionBans.unshift(created);
      store.persist();
      return { status: 201, body: created };
    }
  }

  const protBanDelMatch = pathname.match(/^\/api\/v1\/protection\/nodes\/([^/]+)\/bans\/([^/]+)$/);
  if (method === 'DELETE' && protBanDelMatch) {
    const banId = decodeURIComponent(protBanDelMatch[2]!);
    const ban = state.protectionBans.find((b) => b.id === banId);
    if (ban) {
      ban.revoked_at = new Date().toISOString();
      store.persist();
    }
    return { status: 200, body: { ok: true } };
  }

  const protNodeMatch = pathname.match(/^\/api\/v1\/protection\/nodes\/([^/]+)$/);
  if (protNodeMatch) {
    const nodeUuid = decodeURIComponent(protNodeMatch[1]!);
    const existing: ProtectionNodeConfig = state.protectionConfigs[nodeUuid] ?? {
      node_uuid: nodeUuid,
      revision: 1,
      enabled: true,
      runtime_enabled: true,
      whitelist: ['198.51.100.1/32'],
      policies: [],
      log_sources: [{ id: 'log-sshd', parser: 'sshd', path: '/var/log/auth.log', deploy_mode: 'direct' }],
      updated_at: new Date().toISOString(),
    };
    if (method === 'GET') {
      return { status: 200, body: existing };
    }
    if (method === 'PUT') {
      const updated: ProtectionNodeConfig = {
        ...existing,
        ...(body as Partial<ProtectionNodeConfig>),
        node_uuid: nodeUuid,
        revision: existing.revision + 1,
        updated_at: new Date().toISOString(),
      };
      state.protectionConfigs[nodeUuid] = updated;
      store.persist();
      return { status: 200, body: updated };
    }
  }

  if (method === 'GET' && pathname === '/api/v1/protection/groups') {
    return { status: 200, body: { items: state.protectionGroups } };
  }

  if (method === 'POST' && pathname === '/api/v1/protection/groups') {
    const now = new Date().toISOString();
    const created: ProtectionGroup = {
      id: makeId('pg'),
      name: String(body.name || '新联防组'),
      revision: 1,
      members: [],
      created_at: now,
      updated_at: now,
    };
    state.protectionGroups.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const pgBroadcastMatch = pathname.match(/^\/api\/v1\/protection\/groups\/([^/]+)\/broadcast-ban$/);
  if (method === 'POST' && pgBroadcastMatch) {
    const groupId = decodeURIComponent(pgBroadcastMatch[1]!);
    const grp = state.protectionGroups.find((g) => g.id === groupId);
    const members = grp?.members ?? [];
    for (const nodeUuid of members) {
      state.protectionBans.unshift({
        id: makeId('ban'),
        node_uuid: nodeUuid,
        group_id: groupId,
        ip: String(body.ip || '198.51.100.244'),
        reason_type: 'shared',
        detail: String(body.detail || body.reason || '联防组全员广播封禁'),
        expires_at: new Date(Date.now() + 86400_000).toISOString(),
        revoked_at: null,
        created_at: new Date().toISOString(),
      });
    }
    store.persist();
    return { status: 200, body: { ok: true, broadcast_count: members.length } };
  }

  const pgLeaveMatch = pathname.match(/^\/api\/v1\/protection\/groups\/([^/]+)\/members\/([^/]+)\/leave$/);
  if (method === 'POST' && pgLeaveMatch) {
    const groupId = decodeURIComponent(pgLeaveMatch[1]!);
    const nodeUuid = decodeURIComponent(pgLeaveMatch[2]!);
    const grp = state.protectionGroups.find((g) => g.id === groupId);
    if (grp) {
      grp.members = grp.members.filter((m) => m !== nodeUuid);
      store.persist();
    }
    return { status: 200, body: { ok: true } };
  }

  const pgDelMatch = pathname.match(/^\/api\/v1\/protection\/groups\/([^/]+)$/);
  if (method === 'DELETE' && pgDelMatch) {
    const groupId = decodeURIComponent(pgDelMatch[1]!);
    state.protectionGroups = state.protectionGroups.filter((g) => g.id !== groupId);
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  // SSH Access
  if (method === 'GET' && pathname === '/api/v1/firewall/ssh/whitelist') {
    return { status: 200, body: { items: state.sshWhitelist } };
  }

  if (method === 'POST' && pathname === '/api/v1/firewall/ssh/whitelist') {
    const created: SshWhitelistEntry = {
      id: makeId('sshwl'),
      scope: body.scope === 'node' ? 'node' : 'global',
      node_uuid: body.scope === 'node' ? String(body.node_uuid || '') : null,
      cidr: String(body.cidr || '198.51.100.10/32'),
      note: String(body.note || ''),
      created_at: new Date().toISOString(),
    };
    state.sshWhitelist.push(created);
    store.persist();
    return { status: 201, body: created };
  }

  const sshWlDelMatch = pathname.match(/^\/api\/v1\/firewall\/ssh\/whitelist\/([^/]+)$/);
  if (method === 'DELETE' && sshWlDelMatch) {
    const id = decodeURIComponent(sshWlDelMatch[1]!);
    state.sshWhitelist = state.sshWhitelist.filter((w) => w.id !== id);
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'GET' && pathname === '/api/v1/firewall/ssh/nodes') {
    const items = state.servers.map((srv) => ({
      server_uuid: srv.uuid,
      server_name: srv.name,
      online: srv.online,
      ssh_port: srv.ssh_port,
      ssh_whitelist_enabled: srv.ssh_whitelist_enabled,
      effective_cidr_count: state.sshWhitelist.filter(
        (w) => w.scope === 'global' || w.node_uuid === srv.uuid,
      ).length,
      active_temp_grants: state.sshTempGrants.filter((g) => g.node_uuid === srv.uuid && !g.revoked_at),
    }));
    return { status: 200, body: { items } };
  }

  const sshNodeMatch = pathname.match(/^\/api\/v1\/firewall\/ssh\/nodes\/([^/]+)$/);
  if (method === 'PUT' && sshNodeMatch) {
    const uuid = decodeURIComponent(sshNodeMatch[1]!);
    const srv = state.servers.find((s) => s.uuid === uuid);
    if (srv) {
      if (body.ssh_port !== undefined) srv.ssh_port = Number(body.ssh_port);
      if (body.ssh_whitelist_enabled !== undefined) {
        srv.ssh_whitelist_enabled = Boolean(body.ssh_whitelist_enabled);
      }
      store.persist();
    }
    return {
      status: 200,
      body: {
        server_uuid: uuid,
        server_name: srv?.name ?? uuid,
        online: srv?.online ?? true,
        ssh_port: srv?.ssh_port ?? 22,
        ssh_whitelist_enabled: srv?.ssh_whitelist_enabled ?? false,
        effective_cidr_count: state.sshWhitelist.length,
        active_temp_grants: state.sshTempGrants.filter((g) => g.node_uuid === uuid && !g.revoked_at),
      },
    };
  }

  const sshTempMatch = pathname.match(/^\/api\/v1\/firewall\/ssh\/nodes\/([^/]+)\/(temp|knock-test)$/);
  if (method === 'POST' && sshTempMatch) {
    const nodeUuid = decodeURIComponent(sshTempMatch[1]!);
    const endpoint = sshTempMatch[2]!;
    const action = String(body.action || 'open');
    if (action === 'close') {
      for (const g of state.sshTempGrants) {
        if (g.node_uuid === nodeUuid && !g.revoked_at) {
          g.revoked_at = new Date().toISOString();
        }
      }
      store.persist();
      return { status: 200, body: { ok: true } };
    }
    const ttl = Number(body.ttl_sec ?? 1800);
    const grant: SshTempGrant = {
      id: makeId('grant'),
      node_uuid: nodeUuid,
      scope: body.scope === 'all' ? 'all' : 'my_ip',
      client_ip: '198.51.100.180',
      ttl_sec: ttl,
      source: endpoint === 'knock-test' ? 'cf_2fa' : 'panel',
      expires_at: new Date(Date.now() + ttl * 1000).toISOString(),
      revoked_at: null,
    };
    state.sshTempGrants.unshift(grant);
    store.persist();
    return { status: 200, body: endpoint === 'knock-test' ? grant : { ok: true } };
  }

  return null;
}
