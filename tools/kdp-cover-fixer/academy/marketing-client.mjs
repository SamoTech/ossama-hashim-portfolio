import {utm,metrics,plan,bookCopy} from './marketing-math.mjs';
const f=document.querySelector('#marketing-form'),out=document.querySelector('#marketing-result'),lang=document.documentElement.lang,ar=lang==='ar',t=(a,b)=>ar?a:b;
const v=k=>f.elements[k]?.value||'',n=k=>Number(v(k)),fmt=x=>x===null?t('غير متاح','N/A'):x.toFixed(2);
f.addEventListener('submit',e=>{e.preventDefault();if(!f.reportValidity())return;try{const k=f.dataset.tool;let result='';
if(k==='utm-builder')result=utm(v('url'),Object.fromEntries(['source','medium','campaign','content','term'].map(x=>[x,v(x)])));
else if(k==='campaign-tracker'){const m=metrics(Object.fromEntries(['impressions','clicks','sales','spend','revenue'].map(x=>[x,n(x)])));result='CTR: '+fmt(m.ctr)+'%\n'+t('التحويل','Conversion')+': '+fmt(m.conversion)+'%\nCPC: '+fmt(m.cpc)+'\nROAS: '+fmt(m.roas);}
else if(k==='marketing-calendar')result=plan(n('days')).map(x=>x.day+'. '+x[ar?'ar':'en']).join('\n');
else result=bookCopy({title:v('title'),audience:v('audience'),benefit:v('benefit'),features:v('features'),url:v('url'),lang,kind:v('kind')});
out.value=result;}catch(err){out.value=t('تحقق من المدخلات: ','Check inputs: ')+err.message;}});
