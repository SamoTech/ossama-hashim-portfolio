import {search} from './search-math.mjs';
const panel=document.querySelector('[data-academy-search]');
if(panel){
const lang=document.documentElement.lang==='ar'?'ar':'en',ar=lang==='ar';
const q=panel.querySelector('[data-search-query]'),cat=panel.querySelector('[data-search-category]'),status=panel.querySelector('[data-search-status]'),list=panel.querySelector('[data-search-results]');
status.textContent=ar?'جار تحميل البحث':'Loading search';
try{
const base=new URL('..',import.meta.url).pathname.replace(/\/$/,'');
const response=await fetch(new URL('./search-index.json',import.meta.url),{credentials:'same-origin'});if(!response.ok)throw Error('Index unavailable');
const entries=await response.json();
if(!Array.isArray(entries))throw Error('Invalid index');
const render=()=>{if(!q.value.trim()&&!cat.value){list.replaceChildren();status.textContent=ar?'ابدأ الكتابة أو اختر قسمًا.':'Start typing or choose a section.';return;}const results=search(entries,q.value,{lang,category:cat.value});list.replaceChildren();for(const item of results){if(!/^\/(?!\/)/.test(item.path))continue;const li=document.createElement('li'),a=document.createElement('a'),p=document.createElement('p');a.href=base&&!item.path.startsWith(base+'/')?base+item.path:item.path;a.textContent=item.title;p.textContent=item.description;li.append(a,p);list.append(li)}status.textContent=results.length?(ar?'عدد النتائج: ':'Results: ')+results.length:(ar?'لا توجد نتائج. جرب كلمات أخرى.':'No results. Try different words.');};
q.addEventListener('input',render);cat.addEventListener('change',render);
q.disabled=false;cat.disabled=false;
status.textContent=ar?'ابدأ الكتابة أو اختر قسمًا.':'Start typing or choose a section.';
if(q.value||cat.value)render();
}catch{status.textContent=ar?'تعذر تحميل البحث. تصفح الدروس أدناه.':'Search did not load. Browse the lessons below.';}
}
