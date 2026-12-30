import { handleAiCfRoutes } from './handlers/aiCf';
import { handleAuthRoutes } from './handlers/auth';
import { handleOpsSecurityRoutes } from './handlers/opsSecurity';
import { handleProxyRoutes } from './handlers/proxy';
import { handleServerRoutes } from './handlers/servers';
import { handleUsersStatsRoutes } from './handlers/usersStats';
import type { DemoStore } from './store';
import type { DemoHttpRequest, DemoHttpResponse } from './types';

const HANDLERS = [
  handleAuthRoutes,
  handleServerRoutes,
  handleProxyRoutes,
  handleUsersStatsRoutes,
  handleOpsSecurityRoutes,
  handleAiCfRoutes,
];

export function dispatchDemoRequest(
  store: DemoStore,
  req: DemoHttpRequest,
): DemoHttpResponse {
  // Enforce lightweight auth gate on protected routes when user explicitly logs out
  const isPublicPath =
    req.pathname.startsWith('/api/v1/install/') ||
    req.pathname === '/api/v1/health' ||
    req.pathname.startsWith('/api/v1/auth/login') ||
    req.pathname.startsWith('/api/v1/auth/passkey/login') ||
    req.pathname === '/api/v1/auth/me';

  if (!isPublicPath && !store.getState().authenticated) {
    return {
      status: 401,
      body: {
        code: 'AUTH_UNAUTHORIZED',
        message: '当前未登录演示会话，请使用「一键轻便演示登录」进入控制面',
      },
    };
  }

  for (const handler of HANDLERS) {
    const res = handler(store, req);
    if (res !== null) {
      return res;
    }
  }

  // Safe fallback for any newly added future upstream endpoint so the demo never hard-crashes
  if (req.method === 'GET') {
    return { status: 200, body: { items: [] } };
  }
  return {
    status: 200,
    body: { ok: true, demo_fallback: true },
  };
}
