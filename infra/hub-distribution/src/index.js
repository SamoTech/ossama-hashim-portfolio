// Dynamic-only Worker. Static assets are served assets-first without invoking
// this code (see wrangler.jsonc run_worker_first). Only genuine API paths
// reach here; everything else falls through to assets / true 404.
const KDP_API_ORIGIN = "https://kdp-cover-fixer.pages.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/tools/kdp-cover-fixer/api/")) {
      const upstream = new URL(
        url.pathname.replace("/tools/kdp-cover-fixer", "") + url.search,
        KDP_API_ORIGIN
      );
      return fetch(new Request(upstream, request));
    }
    return env.ASSETS.fetch(request);
  },
};
