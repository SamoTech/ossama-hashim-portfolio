import {currencies,royaltyEstimate} from './royalty-math.mjs';
const f=document.querySelector('#royalty'),o=document.querySelector('#result'),ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b;
const e=f.elements;
function sync(){
 const currency=e.currency.value,rule=currencies[currency];
 for(const field of [e.price,e.cost])field.step=rule.digits===0?'1':'0.01';
 e.price.min=e.price.step;
 e.price.max=String(rule.max);
 e.expanded.disabled=!['USD','GBP'].includes(currency);
 if(e.expanded.disabled)e.expanded.checked=false;
}
function calc(){
 if(!f.checkValidity()){o.textContent=t('راجع القيم','Check inputs');return;}
 try{
 const currency=e.currency.value,r=royaltyEstimate({currency,price:Number(e.price.value),cost:Number(e.cost.value),sales:Number(e.sales.value),expanded:e.expanded.checked});
 const fmt=new Intl.NumberFormat(ar?'ar':'en',{style:'currency',currency});
 o.textContent=r.coversPrinting?r.rate+'% | '+t('للنسخة: ','Per copy: ')+fmt.format(r.perCopy)+' | '+t('شهريًا: ','Monthly: ')+fmt.format(r.monthly):t('السعر لا يغطي الطباعة','Price does not cover printing');
 }catch{o.textContent=t('راجع القيم والدقة النقدية','Check inputs and currency precision');}
}
e.currency.addEventListener('change',()=>{sync();calc()});
f.addEventListener('submit',event=>{event.preventDefault();calc()});
f.addEventListener('input',calc);
sync();calc();
