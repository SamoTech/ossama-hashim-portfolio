(() => {
  'use strict';
  const mounted = location.origin === 'https://ossama-hashim.cv' &&
    location.pathname.startsWith('/apps/mandala-art/');
  if ((!mounted && location.origin !== 'https://samotech-mandala-art.web.app') ||
      document.getElementById('mandala-web-choice')) return;
  const lang = document.documentElement.lang.toLowerCase().split('-')[0];
  if (!['ar','en'].includes(lang)) return;
  const id = 'G-GYV90QDVMB', key = 'mandala.web.analytics.v1';
  try { for (const k of ['samotech_geo_cache_v1','samotech_visit_session_v1','samotech_utm_cache_v1']) localStorage.removeItem && localStorage.removeItem(k); sessionStorage.removeItem('samotech_mandala_logged_routes_v1'); } catch {}
  const box = document.createElement('section');
  box.id = 'mandala-web-choice';
  box.style.cssText = 'padding:1rem;text-align:center;background:white;color:#222;font:16px/1.6 system-ui';
  const input = document.createElement('input');
  input.type = 'checkbox';
  const label = document.createElement('label');
  label.append(input, lang === 'ar'
    ? ' أسمح بتحليلات Google الاختيارية للموقع لقياس زيارات الصفحات والتفاعل باستخدام ملفات تعريف الارتباط. أقدر أوقفها هنا في أي وقت.'
    : ' Allow optional Google Analytics cookies to measure website visits and interactions. Turn this off here at any time.');
  box.append(label);
  document.body.append(box);
  const allowed = () => {
    try { return localStorage.getItem(key) === 'yes'; } catch { return false; }
  };
  let started = false;
  function sync() {
    input.checked = allowed();
    window['ga-disable-' + id] = !input.checked;
    if (!input.checked) {
      if (started) {
        for (const name of mounted ? ['_ma','_ma_GYV90QDVMB','ma_ga','ma_ga_GYV90QDVMB'] : ['_ga','_ga_GYV90QDVMB'])
          document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        location.reload();
      }
      return;
    }
    if (started) return;
    if (window.gtag || window.google_tag_manager || document.querySelector('script[src*="googletagmanager.com"]')) {
      input.checked = false;
      console.warn('Existing Google tag detected. Check destinations before integration.');
      return;
    }
    started = true;
    window.dataLayer = window.dataLayer || [];
    function tag(){ window.dataLayer.push(arguments); }
    tag('consent','default',{ad_storage:'denied',ad_user_data:'denied',
      ad_personalization:'denied',analytics_storage:'granted'});
    tag('js',new Date());
    tag('config',id,{allow_google_signals:false,allow_ad_personalization_signals:false,
      ...(mounted ? {cookie_prefix:'ma'} : {}),cookie_domain:'none',cookie_path:'/',page_location:location.origin+location.pathname,
      page_referrer:'',send_page_view:true});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.append(script);
    document.addEventListener('click', e => {
      const a = e.target.closest?.('a[href]');
      if (!a || !allowed() || !mounted) return;
      const url = new URL(a.href);
      if (url.origin === 'https://play.google.com' && url.pathname === '/store/apps/details' &&
          url.searchParams.get('id') === 'com.samotech.mandalaart') {
        tag('event','play_click',{product_id:'com.samotech.mandalaart',
          position:/^[a-z0-9_-]{1,32}$/i.test(a.dataset.position || '') ? a.dataset.position : 'web'});
      }
    },true);
  }
  input.onchange = () => {
    try { localStorage.setItem(key,input.checked?'yes':'no'); }
    catch { input.checked=false; window['ga-disable-'+id]=true; return; }
    sync();
  };
  addEventListener('storage',sync);
  addEventListener('pageshow',sync);
  sync();
})();
