import {evaluate,competitorStats,keywords,economics,scenario} from './market-math.mjs';
const f=document.querySelector('#market-form'),out=document.querySelector('#market-result'),ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b;
const n=k=>Number(f.elements[k].value),v=k=>f.elements[k].value,fmt=x=>x.toFixed(2);
f.addEventListener('submit',e=>{e.preventDefault();if(!f.reportValidity())return;try{const k=f.dataset.tool;let result;
if(k==='niche-evaluator')result=t('درجة استرشادية: ','Advisory score: ')+evaluate(Array.from({length:5},(_,i)=>n('score'+i)))+'/100';
else if(k==='competitor-analyzer'){const a=competitorStats(v('prices').split(/\r?\n/).filter(x=>x.trim()).map(Number));result=[t('العينة','Sample')+': '+a.count,t('الأدنى','Minimum')+': '+fmt(a.min),t('الأعلى','Maximum')+': '+fmt(a.max),t('المتوسط','Mean')+': '+fmt(a.mean),t('الوسيط','Median')+': '+fmt(a.median)].join('\n');}
else if(k==='keyword-organizer'){const a=keywords(v('words'));result=t('عبارات فريدة: ','Unique phrases: ')+a.length+'\n'+a.join('\n');}
else{const opts=Object.fromEntries(['price','rate','printing','variable','fixed','units'].map(key=>[key,n(key)]));const a=economics(opts);result=t('العائد الصافي للنسخة قبل التكاليف الثابتة: ','Contribution per copy: ')+fmt(a.contribution)+'\n'+t('نقطة التعادل: ','Break-even: ')+(a.breakEven===null?t('لا يمكن تحقيقها بهذه المدخلات','Not achievable with these inputs'):a.breakEven)+'\n'+t('الناتج بعد التكاليف (السالب خسارة): ','Result after costs (negative is a loss): ')+fmt(a.profit);result+='\n'+scenario(opts).map(s=>s.units+' '+t('نسخة','copies')+': '+fmt(s.profit)).join('\n');}
out.textContent=result;}catch(err){out.textContent=t('تحقق من المدخلات: ','Check inputs: ')+err.message;}});
