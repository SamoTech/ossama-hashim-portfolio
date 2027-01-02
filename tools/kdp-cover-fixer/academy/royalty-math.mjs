// Paperback standard distribution thresholds; verified against
// https://kdp.amazon.com/en_US/help/topic/G201834330 on 2026-12-14
// (USD 9.99, GBP 7.99, EUR 9.99, CAD 13.99, AUD 13.99, JPY 1000, PLN 40, SEK 110;
// 60% at or above the threshold, 50% below, 40% for Expanded Distribution).
// Re-verify before updates; thresholds are marketplace-specific and can change.
export const currencies=Object.freeze({USD:{threshold:9.99,digits:2,max:250},GBP:{threshold:7.99,digits:2,max:250},EUR:{threshold:9.99,digits:2,max:250},CAD:{threshold:13.99,digits:2,max:350},AUD:{threshold:13.99,digits:2,max:350},JPY:{threshold:1000,digits:0,max:30000},PLN:{threshold:40,digits:2,max:1200},SEK:{threshold:110,digits:2,max:2500}});
export function royaltyEstimate({currency,price,cost,sales,expanded=false}){
 const rule=Object.hasOwn(currencies,currency)?currencies[currency]:null;
 if(!rule||!Number.isFinite(price)||price<=0||price>rule.max||!Number.isFinite(cost)||cost<0||!Number.isSafeInteger(sales)||sales<0||sales>1000000)throw Error('Invalid inputs');
 if(expanded&&!['USD','GBP'].includes(currency))throw Error('Unsupported expanded distribution currency');
 const scale=10**rule.digits;
 const minor=value=>{const x=value*scale,r=Math.round(x);if(!Number.isSafeInteger(r)||Math.abs(x-r)>1e-6)throw Error('Invalid currency precision');return r};
 const p=minor(price),c=minor(cost);
 if(p>Math.floor(Number.MAX_SAFE_INTEGER/100))throw Error('Price too large');
 const rate=expanded?40:p>=minor(rule.threshold)?60:50;
 const raw=p*rate/100-c;
 const perCopy=Math.round(raw+Number.EPSILON);
 if(!Number.isSafeInteger(perCopy*sales))throw Error('Total too large');
 return {rate,perCopy:perCopy/scale,monthly:perCopy*sales/scale,coversPrinting:raw>=0,currency};
}
