export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/demo') {
      url.pathname = '/demo/';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith('/demo/')) {
      const demoIndex = new URL('/demo/index.html', url.origin);
      return env.ASSETS.fetch(new Request(demoIndex, request));
    }
    const rootIndex = new URL('/index.html', url.origin);
    return env.ASSETS.fetch(new Request(rootIndex, request));
  },
};
