import {printedPages,printEstimate,coverSize,netEstimate,interiorSize,factors,metadataReport} from './toolkit-math.46dee1d756.mjs';
import {analyzeInterior,preflightReport,preflightJson} from './preflight.4c53c25901.mjs';
import {printProfile,applyProfile} from './trim-registry.2b42019812.mjs';
import {comboBounds} from './ink-paper-registry.9ee06df305.mjs';
import {reportCards,renderReport,renderPages} from './report-view.a695ce3a17.mjs';
const f=document.querySelector('#toolkit-form'),o=document.querySelector('#toolkit-result');
const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b;
const n=k=>Number(f.elements[k].value),v=k=>f.elements[k].value;
// Keeps numbers and units in order inside Arabic text.
const ltr=x=>'\u2066'+x+'\u2069';
const fixed=x=>x.toFixed(3);
let run=0;
const interior = document.querySelector('#interior-report');
function clearInterior() {
  const link = interior.querySelector('a[download]');
  if (link) URL.revokeObjectURL(link.href);
  interior.replaceChildren();
  o.textContent = '';
}
const countNote = () => n('pages') % 2 ? t('\nعدد الصفحات بعد التقريب: ','\nRounded page count: ')+printedPages(n('pages')) : '';
if (['cover-calculator','printing-cost'].includes(f.dataset.tool)) {
  const clear=()=>{o.textContent=''};
  f.addEventListener('input',clear);
  f.addEventListener('change',clear);
}
if (interior) {
  const invalidate = () => { ++run; clearInterior(); };
  f.addEventListener('input', invalidate);
  f.addEventListener('change', invalidate);
}
f.addEventListener('submit',async e=>{
 e.preventDefault();const current=++run;
 if(!f.reportValidity())return;
 try{
 let result='';
 switch(f.dataset.tool){
 case 'tax-estimator': result=t('صافي تقديري: ','Estimated net: ')+netEstimate(n('royalties'),n('share'),n('withholding'),n('expenses')).toFixed(2);break;
 case 'printing-cost':{
   const fixedCharge=n('fixed'), perPage=n('perPage'), pages=printedPages(n('pages'));
   const amount=Math.round(printEstimate(pages,fixedCharge,perPage)*10000/100)/100;
   result=t('تكلفة النسخة التقديرية: ','Estimated cost per copy: ')+amount.toFixed(2)+
     '\n'+ltr(fixedCharge+' + '+pages+' × '+perPage)+countNote();
   break;
 }
 case 'cover-calculator':{
   const width=n('w'),height=n('h'),market=v('printMarket');
   const ink=({white:'bw-white',cream:'bw-cream',groundwood:'bw-groundwood',standard_color:'standard-color',premium_color:'premium-color'})[v('paper')];
   const bounds=comboBounds(ink,'paperback',width,height,market);
   const profile=printProfile({format:'paperback',width,height,market,ink},bounds);
   const report={pages:n('pages'),findings:{errors:[],info:[],notChecked:[]}};
   applyProfile(report,profile);
   if(report.findings.errors.length){result=report.findings.errors.map(item=>item[ar?2:1]).join(' ');break;}
   const warning=report.findings.notChecked.map(item=>'\n'+item[ar?2:1]).join('');
   const d=coverSize(n('w'),n('h'),n('pages'),factors[v('paper')]);result=t('العرض × الارتفاع: ','Width × height: ')+ltr(fixed(d.width)+' × '+fixed(d.height)+' in')+'\n'+t('الكعب: ','Spine: ')+ltr(fixed(d.spine)+' in')+'\n'+t('بالبكسل: ','Pixels: ')+ltr(Math.ceil(d.width*300)+' × '+Math.ceil(d.height*300)+' px @ 300 DPI')+countNote()+warning;break;}
 case 'metadata-checker':{const m=metadataReport(v('title'),v('subtitle'),v('description'),v('keywords').split(/\r?\n/));const issues=[];if(m.missingTitle)issues.push(t('العنوان مطلوب','Title required'));if(m.titleLength>200)issues.push(t('العنوان طويل','Title too long'));if(m.descriptionLength>4000)issues.push(t('الوصف طويل','Description too long'));if(m.keywordCount>7)issues.push(t('أكثر من سبع خانات','More than seven fields'));if(m.duplicateKeywords)issues.push(t('كلمات مكررة','Duplicate keyword phrases'));if(m.titleIssues&&m.titleIssues.length)issues.push(t('محتوى غير مسموح في العنوان/العنوان الفرعي: ','Prohibited title/subtitle content: ')+m.titleIssues.join('، '));result=t('العنوان / الوصف / الكلمات: ','Title / description / keywords: ')+m.titleLength+' / '+m.descriptionLength+' / '+m.keywordCount+' | '+(issues.join('؛ ')||t('لا توجد مشاكل ضمن الفحوص المحدودة','No issues in these limited checks'));break;}
 case 'interior-checker':{clearInterior();const file=f.elements.pdf.files[0];if(!file||file.size>50*1024*1024)throw Error(t('اختر PDF أقل من 50 MB','Choose PDF under 50 MB'));if(!window.PDFLib)throw Error(t('تعذر تحميل قارئ PDF','PDF reader unavailable'));o.textContent=t('جار قراءة الملف','Reading the file');const doc=await window.PDFLib.PDFDocument.load(await file.arrayBuffer());if(current!==run)return;const d=interiorSize(n('w'),n('h'),f.elements.bleed.checked);const r=analyzeInterior(window.PDFLib,doc,d);const [fmt,inkCombo]=v('ink').split(':');
 const market=v('printMarket'), width=n('w'), height=n('h');
 const cb=comboBounds(inkCombo,fmt,width,height,market);
 const profile=printProfile({format:fmt,market,ink:inkCombo,width,height},cb);
 applyProfile(r,profile);
 if(current!==run)return;
 const lang=ar?'ar':'en', cards=reportCards(r,cb,ar);
 const lines=preflightReport(r,lang).slice(0,5).concat(r.findings.info.map(x=>x[ar?2:1]));
 const box=document.querySelector('#interior-report');
 renderReport(box,cards,lines,ar);
 renderPages(box,r,ar);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([preflightJson(r,{lang,cards,generatedAt:new Date().toISOString(),fileName:file.name,fileSize:file.size})],{type:'application/json'}));a.download='kdp-interior-preflight.json';a.className='report-download';a.textContent=t('تنزيل التقرير (JSON)','Download report (JSON)');box.append(a);window.trackKdpCheck?.('interior');result=file.name;break;}
 }
 if(current===run)o.textContent=result;
 }catch(error){if(current===run)o.textContent=t('تعذر إكمال الفحص. تحقق من المدخلات والملف. ','Could not complete check. Verify inputs and file. ')+(f.dataset.tool==='interior-checker'?t('قد يكون PDF مشفرًا أو تالفًا.','PDF may be encrypted or damaged.'):'');}
});

// Activate only after all imports and local submit handling are ready.
f.querySelector('[data-tool-loading]')?.remove();
f.querySelector('button[type="submit"]').disabled=false;
