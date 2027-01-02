import {margins,resolution} from './book-batch.mjs';
const f=document.querySelector('#creation-form'),out=document.querySelector('#creation-result'),ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b;
const n=k=>Number(f.elements[k].value);
f.addEventListener('submit',e=>{e.preventDefault();if(!f.reportValidity())return;try{
 if(f.dataset.tool==='margin-calculator'){const m=margins(n('pages'),f.elements.bleed.checked);out.textContent=t('الداخلي / الخارجي / العلوي / السفلي: ','Inside / outside / top / bottom: ')+[m.inside,m.outside,m.top,m.bottom].join(' / ')+' in';}
 else if(f.dataset.tool==='image-resolution'){const r=resolution(n('pxW'),n('pxH'),n('w'),n('h'));out.textContent=r.x.toFixed(1)+' × '+r.y.toFixed(1)+' PPI — '+(r.minimum>=300?t('300 أو أعلى','300 or higher'):t('أقل من 300','Below 300'));}
 else throw Error(t('أداة غير مدعومة','Unsupported tool'));
 }catch(err){out.textContent=t('تعذر الحساب: ','Could not calculate: ')+err.message;}});
