import { describe, expect, it } from 'vitest';
import { dispatchDemoRequest } from '../router';
import { DemoStore } from '../store';

function req(
  store: DemoStore,
  method: string,
  path: string,
  body: unknown = null,
  formData: FormData | null = null,
) {
  const url = new URL(path, 'http://localhost');
  return dispatchDemoRequest(store, {
    method,
    url,
    pathname: url.pathname,
    body,
    formData,
  });
}

describe('In-browser Demo Mock Backend', () => {
  it('supports lightweight login/logout lifecycle and auth gate', () => {
    const store = new DemoStore(false);
    expect(req(store, 'GET', '/api/v1/install/status').body).toEqual({ installed: true });
    expect(req(store, 'GET', '/api/v1/auth/me').status).toBe(200);

    // Explicit logout locks protected endpoints
    expect(req(store, 'POST', '/api/v1/auth/logout').status).toBe(200);
    expect(req(store, 'GET', '/api/v1/auth/me').status).toBe(401);
    expect(req(store, 'GET', '/api/v1/servers').status).toBe(401);

    // Lightweight login immediately restores session
    const loginRes = req(store, 'POST', '/api/v1/auth/login', {
      username: 'demo_admin',
      password: 'any',
    });
    expect(loginRes.status).toBe(200);
    expect(req(store, 'GET', '/api/v1/servers').status).toBe(200);
  });

  it('persists newly created inbound and links it across outbounds, topology, and firewall', () => {
    const store = new DemoStore(false);
    const created = req(store, 'POST', '/api/v1/inbounds', {
      node_uuid: 'srv-jp-cn2-02',
      name: '东京-新建演示入站-9943',
      protocol: 'vless',
      core: 'sing-box',
      port: 9943,
      transport: 'tcp',
      security: 'reality',
      firewall_allow: true,
      firewall_public: true,
    });
    expect(created.status).toBe(201);
    const inboundId = (created.body as { id: string }).id;
    expect(inboundId).toBeTruthy();

    // 1. Visible in /api/v1/inbounds
    const listRes = req(store, 'GET', '/api/v1/inbounds');
    const inbounds = (listRes.body as { items: Array<{ id: string; name: string }> }).items;
    expect(inbounds.some((i) => i.id === inboundId && i.name === '东京-新建演示入站-9943')).toBe(true);

    // 2. Can generate outbound directly from the newly created inbound
    const fromInb = req(store, 'POST', '/api/v1/outbounds/from-inbound', { inbound_id: inboundId });
    expect(fromInb.status).toBe(200);
    expect((fromInb.body as { source_inbound_id: string; port: number }).source_inbound_id).toBe(inboundId);
    expect((fromInb.body as { port: number }).port).toBe(9943);

    // 3. Dynamically appears inside Topology Graph snapshot
    const topo = req(store, 'GET', '/api/v1/topology/graph?view_key=default');
    const topoInbounds = (topo.body as { inbounds: Array<{ id: string }> }).inbounds;
    expect(topoInbounds.some((i) => i.id === inboundId)).toBe(true);

    // 4. Automatically registers managed firewall allow rule for port 9943
    const fw = req(store, 'GET', '/api/v1/firewall/nodes/srv-jp-cn2-02/rules');
    const fwRules = (fw.body as { items: Array<{ inbound_id: string | null; port: string }> }).items;
    expect(fwRules.some((r) => r.inbound_id === inboundId && r.port === '9943')).toBe(true);

    // 5. Reset restores initial pristine state
    store.reset();
    const afterReset = (req(store, 'GET', '/api/v1/inbounds').body as { items: Array<{ id: string }> }).items;
    expect(afterReset.some((i) => i.id === inboundId)).toBe(false);
  });

  it('evaluates live route hit tests accurately', () => {
    const store = new DemoStore(false);
    const aiHit = req(store, 'POST', '/api/v1/routes/test', {
      host: 'chatgpt.com',
      node_uuid: 'srv-hk-bgp-01',
    });
    expect((aiHit.body as { final_outbound: string }).final_outbound).toBe('landing-us-residential');

    const cnHit = req(store, 'POST', '/api/v1/routes/test', {
      host: 'www.baidu.com',
      node_uuid: 'srv-hk-bgp-01',
    });
    expect((cnHit.body as { final_outbound: string }).final_outbound).toBe('direct');

    const adsHit = req(store, 'POST', '/api/v1/routes/test', {
      host: 'ads.doubleclick.net',
      node_uuid: 'srv-hk-bgp-01',
    });
    expect((adsHit.body as { final_outbound: string }).final_outbound).toBe('block');
  });

  it('keeps bounded random-walk telemetry smooth and includes newly created servers', () => {
    const store = new DemoStore(false);
    const createdSrv = req(store, 'POST', '/api/v1/servers', {
      name: '大阪-测试节点',
      region: 'JP',
    });
    expect(createdSrv.status).toBe(201);
    const newUuid = (createdSrv.body as { server: { uuid: string } }).server.uuid;

    for (let i = 0; i < 20; i += 1) {
      store.tickTelemetry(3.5);
    }

    const live = store.getLiveServers();
    const newSrv = live.find((s) => s.uuid === newUuid);
    expect(newSrv).toBeDefined();
    expect(newSrv!.cpu_pct).toBeGreaterThan(0);
    expect(newSrv!.cpu_pct).toBeLessThan(80);
    expect(newSrv!.avg_latency_ms).toBeGreaterThan(5);
  });

  it('keeps persisted state compact (< 100 KB) and serves all 16 view endpoints cleanly', () => {
    const store = new DemoStore(false);
    expect(store.getPersistedBytes()).toBeLessThan(100 * 1024);

    const endpoints = [
      '/api/v1/dashboard/summary',
      '/api/v1/servers',
      '/api/v1/topology/graph?view_key=default',
      '/api/v1/inbounds',
      '/api/v1/outbounds',
      '/api/v1/routes',
      '/api/v1/geodata/catalog',
      '/api/v1/route-groups',
      '/api/v1/users',
      '/api/v1/decoys',
      '/api/v1/decoy-templates',
      '/api/v1/certs',
      '/api/v1/stats/config',
      '/api/v1/stats/nodes?range=7d',
      '/api/v1/stats/domains?window=24h',
      '/api/v1/monitor/bindings/by-target?kind=latency',
      '/api/v1/monitor/bindings/by-target?kind=return_route',
      '/api/v1/notify/telegram',
      '/api/v1/notify/silences',
      '/api/v1/monitor/alerts/events?limit=20',
      '/api/v1/billing/records?display_currency=CNY',
      '/api/v1/billing/fx',
      '/api/v1/billing/renewal-plan?month=2026-12&currency=CNY',
      '/api/v1/firewall/nodes/srv-hk-bgp-01/policy',
      '/api/v1/firewall/nodes/srv-hk-bgp-01/rules',
      '/api/v1/protection/nodes/srv-hk-bgp-01',
      '/api/v1/protection/nodes/srv-hk-bgp-01/bans',
      '/api/v1/protection/groups',
      '/api/v1/firewall/ssh/whitelist',
      '/api/v1/firewall/ssh/nodes',
      '/api/v1/ai/tools',
      '/api/v1/tokens',
      '/api/v1/audit-logs',
      '/api/v1/cf/credentials',
      '/api/v1/cf/edge-config',
      '/api/v1/settings/panel-access',
      '/api/v1/probe/themes',
      '/api/v1/probe/themes/market',
    ];

    for (const ep of endpoints) {
      const res = req(store, 'GET', ep);
      expect(res.status, `GET ${ep}`).toBe(200);
    }
  });
});
