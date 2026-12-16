import { extractKey, maskKey, testKey } from '../src/lib/key.js';
const K='sk_abcDEF123_456-xyz789QWE';
const cases=[[K,K],['Chave:'+K,K],['Chave: '+K+'\n',K],['curl https://economia.awesomeapi.com.br/json/last/USD-BRL?token='+K,K],['?token=<API TOKEN>',''],["-H 'x-api-key: "+K+"'",K],['olá mundo',''],['pk_1234567890abcd','pk_1234567890abcd']];
let ok=0;for(const[i,e]of cases){const r=extractKey(i);console.log(r===e?'OK':'FALHA',JSON.stringify(i).slice(0,50),'->',r);ok+=r===e}
console.log(maskKey(K));
const f=(st,body)=>async()=>({status:st,ok:st<300,json:async()=>body});
for(const [st,b,exp] of [[200,{USDBRL:{ask:'5.5'}},'ok'],[403,{},'bad'],[401,{},'bad'],[429,{},'quota'],[500,{},'net']]){const r=await testKey(K,f(st,b));console.log(r.k===exp?'OK':'FALHA',st,r.k);ok+=r.k===exp}
const r=await testKey(K,async()=>{throw new Error('x')});console.log(r.k==='net'?'OK':'FALHA','rede',r.k);ok+=r.k==='net';
console.log(ok+'/14');
