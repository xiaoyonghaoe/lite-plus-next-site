import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { DemoOverlay } from './DemoOverlay';
import { dispatchDemoRequest } from './router';
import { demoStore } from './store';

let installed = false;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function parseRequestBody(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{ body: unknown; formData: FormData | null }> {
  const rawBody = init?.body;
  if (rawBody instanceof FormData) {
    return { body: null, formData: rawBody };
  }
  if (typeof rawBody === 'string') {
    if (!rawBody.trim()) return { body: null, formData: null };
    try {
      return { body: JSON.parse(rawBody) as unknown, formData: null };
    } catch {
      return { body: rawBody, formData: null };
    }
  }
  if (input instanceof Request && !init?.body) {
    try {
      const cloned = input.clone();
      const ct = cloned.headers.get('content-type') || '';
      if (ct.includes('multipart/form-data')) {
        return { body: null, formData: await cloned.formData() };
      }
      const txt = await cloned.text();
      if (!txt.trim()) return { body: null, formData: null };
      return { body: JSON.parse(txt) as unknown, formData: null };
    } catch {
      return { body: null, formData: null };
    }
  }
  return { body: null, formData: null };
}

function mountDemoChrome(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const isEmbedded = params.get('embed') === '1' || window.self !== window.top;
  if (isEmbedded) {
    // Embedded preview on landing site always stays authenticated and sleek
    if (!demoStore.getState().authenticated) {
      demoStore.setAuthenticated(true);
    }
    return;
  }

  // Push root content cleanly below the 38px demo control bar
  const styleId = 'lite-demo-shell-offset';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      #root { padding-top: 38px; min-height: 100vh; box-sizing: border-box; }
    `;
    document.head.appendChild(style);
  }

  let container = document.getElementById('lite-demo-overlay-root');
  if (!container) {
    container = document.createElement('div');
    container.id = 'lite-demo-overlay-root';
    document.body.appendChild(container);
  }
  createRoot(container).render(createElement(DemoOverlay));
}

export function installDemoRuntime(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;

    const resolvedUrl = new URL(rawUrl, window.location.origin);
    if (!resolvedUrl.pathname.startsWith('/api/v1/')) {
      return nativeFetch(input, init);
    }

    const method = (
      init?.method ||
      (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();

    const { body, formData } = await parseRequestBody(input, init);

    // Subtle simulated RTT (35~85ms) so spinners/feedback feel crisp and natural
    await sleep(35 + Math.floor(Math.random() * 50));

    const res = dispatchDemoRequest(demoStore, {
      method,
      url: resolvedUrl,
      pathname: resolvedUrl.pathname,
      body,
      formData,
    });

    const headers = new Headers(res.headers);
    if (res.text !== undefined) {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'text/plain; charset=utf-8');
      }
      return new Response(res.text, { status: res.status, headers });
    }

    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json; charset=utf-8');
    }
    return new Response(JSON.stringify(res.body ?? {}), {
      status: res.status,
      headers,
    });
  };

  demoStore.startTicker(3500);

  // Redirect in-panel "探针页" / Logo (`a[href="/"]`) and LoginPage "返回探针" button to /probe
  // without touching upstream-web source, while keeping DemoOverlay's "返回官网" link pointing to "/".
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('#lite-demo-overlay-root')) return;

      const anchor = target.closest('a[href="/"]');
      if (anchor instanceof HTMLAnchorElement) {
        event.preventDefault();
        event.stopPropagation();
        if (anchor.target === '_blank') {
          window.open('/probe', '_blank', 'noopener,noreferrer');
        } else {
          window.location.assign('/probe');
        }
        return;
      }

      const btn = target.closest('button');
      if (btn && btn.textContent?.includes('返回探针')) {
        event.preventDefault();
        event.stopPropagation();
        window.location.assign('/probe');
      }
    },
    true,
  );

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDemoChrome, { once: true });
  } else {
    mountDemoChrome();
  }
}
