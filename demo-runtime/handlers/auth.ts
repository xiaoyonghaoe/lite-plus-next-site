import type { DemoStore } from '../store';
import type { DemoHttpRequest, DemoHttpResponse } from '../types';

export function handleAuthRoutes(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse | null {
  const { method, pathname } = req;
  const state = store.getState();
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (method === 'GET' && pathname === '/api/v1/install/status') {
    return {
      status: 200,
      body: { installed: true },
    };
  }

  if (method === 'GET' && pathname === '/api/v1/health') {
    return {
      status: 200,
      body: {
        status: 'ok',
        version: 'v2.0.4-demo',
        go_version: 'go1.26.0',
        uptime_sec: 1_248_900,
        online_agents: state.servers.filter((s) => s.online).length,
        total_agents: state.servers.length,
        demo_mode: true,
      },
    };
  }

  if (method === 'GET' && pathname === '/api/v1/auth/me') {
    if (!state.authenticated) {
      return {
        status: 401,
        body: { code: 'AUTH_UNAUTHORIZED', message: '请先登录控制面（演示模式支持一键免密登录）' },
      };
    }
    return {
      status: 200,
      body: {
        id: 'admin-demo-01',
        username: state.adminUsername,
        totp_enabled: state.totpEnabled,
        password_enabled: state.passwordEnabled,
        passkey_count: state.passkeys.length,
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/login') {
    // Lightweight demo login: any non-empty credentials (or demo shortcut) succeed immediately
    const username = typeof body.username === 'string' && body.username.trim() ? body.username.trim() : 'admin';
    state.adminUsername = username;
    state.authenticated = true;
    store.appendAudit({
      action: 'auth.login',
      target: username,
      detail: '在线演示模式快捷登录成功',
    });
    store.persist();
    return {
      status: 200,
      body: {
        requires_totp: false,
        user: {
          id: 'admin-demo-01',
          username,
          totp_enabled: state.totpEnabled,
        },
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/login/totp') {
    state.authenticated = true;
    store.persist();
    return {
      status: 200,
      body: {
        requires_totp: false,
        user: {
          id: 'admin-demo-01',
          username: state.adminUsername,
          totp_enabled: state.totpEnabled,
        },
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/logout') {
    state.authenticated = false;
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/session/touch') {
    return { status: 200, body: { ok: true } };
  }

  if (method === 'PUT' && pathname === '/api/v1/auth/password-login') {
    state.passwordEnabled = Boolean(body.enabled);
    store.persist();
    return { status: 200, body: { ok: true, password_enabled: state.passwordEnabled } };
  }

  if (method === 'PUT' && pathname === '/api/v1/auth/username') {
    const nextUsername =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim()
        : state.adminUsername;
    state.adminUsername = nextUsername;
    store.persist();
    return { status: 200, body: { ok: true, username: nextUsername } };
  }

  if (method === 'PUT' && pathname === '/api/v1/auth/password') {
    return { status: 200, body: { ok: true } };
  }

  if (method === 'GET' && pathname === '/api/v1/auth/sessions') {
    const now = new Date().toISOString();
    return {
      status: 200,
      body: {
        items: [
          {
            id: 'sess-demo-current',
            current: true,
            ip: '198.51.100.180',
            user_agent: 'Mozilla/5.0 (演示浏览器会话)',
            created_at: now,
            last_seen_at: now,
            expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
          },
        ],
      },
    };
  }

  if (
    (method === 'POST' && pathname === '/api/v1/auth/sessions/revoke') ||
    (method === 'DELETE' && pathname.startsWith('/api/v1/auth/sessions/'))
  ) {
    return { status: 200, body: { ok: true, revoked: 0 } };
  }

  if (method === 'GET' && pathname === '/api/v1/auth/passkeys') {
    return { status: 200, body: { items: state.passkeys } };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/passkey/login/begin') {
    return {
      status: 400,
      body: {
        code: 'DEMO_PASSKEY_UNAVAILABLE',
        message: '在线演示模式暂不调用真实硬件 Passkey，请使用页面「一键演示登录」或任意密码直接登录',
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/passkeys/register/begin') {
    return {
      status: 400,
      body: {
        code: 'DEMO_PASSKEY_UNAVAILABLE',
        message: '在线演示环境无法绑定硬件 Passkey（实际部署支持 Touch ID / YubiKey）',
      },
    };
  }

  const pkMatch = pathname.match(/^\/api\/v1\/auth\/passkeys\/([^/]+)$/);
  if (pkMatch) {
    const id = decodeURIComponent(pkMatch[1]!);
    if (method === 'PATCH') {
      const item = state.passkeys.find((p) => p.id === id);
      if (item && typeof body.name === 'string') {
        item.name = body.name.trim() || item.name;
        store.persist();
      }
      return { status: 200, body: { ok: true } };
    }
    if (method === 'DELETE') {
      state.passkeys = state.passkeys.filter((p) => p.id !== id);
      store.persist();
      return { status: 200, body: { ok: true } };
    }
  }

  if (method === 'POST' && pathname === '/api/v1/auth/totp/setup') {
    return {
      status: 200,
      body: {
        secret: 'JBSWY3DPEHPK3PXP',
        otpauth_url: 'otpauth://totp/Lite-Plus-Next-Demo:admin?secret=JBSWY3DPEHPK3PXP&issuer=Lite-Plus-Next',
      },
    };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/totp/confirm') {
    state.totpEnabled = true;
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/step-up/totp') {
    return { status: 200, body: { ok: true } };
  }

  if (method === 'POST' && pathname === '/api/v1/auth/totp/disable') {
    state.totpEnabled = false;
    store.persist();
    return { status: 200, body: { ok: true } };
  }

  return null;
}
