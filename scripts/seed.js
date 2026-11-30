require('../dist/database/env');
const base=process.env.API_URL || `http://127.0.0.1:${process.env.PORT || 3000}`;
let accessToken;
async function request(path,body) {
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(accessToken?{Authorization:`Bearer ${accessToken}`}:{})},body:body?JSON.stringify(body):undefined});
 const json=await r.json();if(!r.ok)throw Error(JSON.stringify(json));return json;
}
(async()=>{
 if(!process.env.SEED_EMAIL || !process.env.SEED_PASSWORD)throw Error('Задайте SEED_EMAIL та SEED_PASSWORD наявного ADMIN або STYLIST.');
 accessToken=(await request('/auth/login',{email:process.env.SEED_EMAIL,password:process.env.SEED_PASSWORD})).accessToken;
 let collection=(await request('/collections')).find(c=>c.name==='Осінь 2026');
 if(!collection)collection=await request('/collections',{name:'Осінь 2026',season:'Осінь'});
 let item=(await request('/clothes?'+new URLSearchParams({collectionId:collection.id,search:'Футболка Classic'})))[0];
 if(!item)item=await request('/clothes/transactional',{title:'Футболка Classic',price:799.99,size:'M',material:'Бавовна та льон',color:'Білий',collectionId:collection.id,materials:[{name:'Бавовна'},{name:'Льон'}],care:{washTemperature:30,ironAllowed:true,instructions:'Делікатне прання'}});
 console.log(JSON.stringify({collectionId:collection.id,clothingId:item.id,item},null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
