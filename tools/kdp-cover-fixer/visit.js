const apiBase = location.pathname.startsWith('/tools/kdp-cover-fixer') ? '/tools/kdp-cover-fixer' : '';
const visitPath = location.pathname.replace(/^\/tools\/kdp-cover-fixer(?=\/|$)/, '') || '/';
fetch(apiBase + '/api/visit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ path: visitPath }),
  keepalive: true
}).catch(() => {});
