import { useEffect, useState } from 'react';
import { demoStore } from './store';

function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function DemoOverlay() {
  const [authenticated, setAuthenticated] = useState(() => demoStore.getState().authenticated);
  const [cacheBytes, setCacheBytes] = useState(() => demoStore.getPersistedBytes());
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    return demoStore.subscribe(() => {
      setAuthenticated(demoStore.getState().authenticated);
      setCacheBytes(demoStore.getPersistedBytes());
    });
  }, []);

  const handleQuickLogin = () => {
    demoStore.setAuthenticated(true);
    const base = (import.meta.env.BASE_URL || '/demo/').replace(/\/+$/, '');
    window.location.assign(`${base}/dashboard`);
  };

  const handleViewLogin = () => {
    demoStore.setAuthenticated(false);
    const base = (import.meta.env.BASE_URL || '/demo/').replace(/\/+$/, '');
    window.location.assign(`${base}/login`);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    demoStore.reset();
    const base = (import.meta.env.BASE_URL || '/demo/').replace(/\/+$/, '');
    window.location.assign(`${base}/dashboard`);
  };

  return (
    <>
      <div
        role="region"
        aria-label="在线演示控制条"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '38px',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '0 14px',
          background: 'linear-gradient(90deg, #0f172a 0%, #172554 55%, #0f172a 100%)',
          color: '#f8fafc',
          borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
          fontSize: '12px',
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '9999px',
              backgroundColor: '#22c55e',
              boxShadow: '0 0 0 3px rgba(34, 197, 94, 0.25)',
              flexShrink: 0,
            }}
          />
          <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>在线交互演示</span>
          <span
            style={{
              color: '#cbd5e1',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            新增入站/规则实时全站联动 · 本地缓存约 {formatKb(cacheBytes)} · 探针指标前端平滑模拟
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={handleReset}
            style={{
              height: '24px',
              padding: '0 9px',
              borderRadius: '6px',
              border: confirmReset
                ? '1px solid rgba(248, 113, 113, 0.7)'
                : '1px solid rgba(148, 163, 184, 0.35)',
              background: confirmReset ? 'rgba(220, 38, 38, 0.85)' : 'rgba(255, 255, 255, 0.08)',
              color: '#f8fafc',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {confirmReset ? '再次点击确认重置' : '重置演示数据'}
          </button>

          {authenticated ? (
            <button
              type="button"
              onClick={handleViewLogin}
              style={{
                height: '24px',
                padding: '0 9px',
                borderRadius: '6px',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#f8fafc',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 500,
                whiteSpace: 'nowrap',
              }}
            >
              体验登录页
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickLogin}
              style={{
                height: '24px',
                padding: '0 10px',
                borderRadius: '6px',
                border: '1px solid rgba(96, 165, 250, 0.7)',
                background: '#2563eb',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              一键免密登录
            </button>
          )}

          <a
            href="/"
            style={{
              height: '24px',
              padding: '0 9px',
              borderRadius: '6px',
              border: '1px solid rgba(148, 163, 184, 0.35)',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#f8fafc',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              fontSize: '11px',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            返回官网
          </a>
        </div>
      </div>

      {!authenticated && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#f8fafc',
            border: '1px solid rgba(96, 165, 250, 0.45)',
            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.35)',
            backdropFilter: 'blur(10px)',
            fontSize: '12px',
            maxWidth: 'calc(100vw - 24px)',
          }}
        >
          <span style={{ color: '#cbd5e1' }}>
            演示模式支持轻便登录：任意密码直接登录，或点右侧按钮秒进仪表盘
          </span>
          <button
            type="button"
            onClick={handleQuickLogin}
            style={{
              height: '30px',
              padding: '0 12px',
              borderRadius: '8px',
              border: 'none',
              background: '#2563eb',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            一键进入演示面板 →
          </button>
        </div>
      )}
    </>
  );
}
