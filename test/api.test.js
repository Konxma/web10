const {test}=require('node:test');const assert=require('node:assert/strict');const {spawn,spawnSync}=require('node:child_process');const {once}=require('node:events');const {randomBytes,randomUUID,createHash}=require('node:crypto');const fs=require('node:fs');const {Client}=require('pg');const bcrypt=require('bcrypt');const {JwtService}=require('@nestjs/jwt');
const jwt=new JwtService();
const digest=t=>createHash('sha256').update(t).digest('hex');
const safe=value=>{if(Array.isArray(value))return value.map(safe);if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,/password|hash|token|secret/i.test(k)?'[REDACTED]':safe(v)]));return value;};
test('Практична 9: реальний PostgreSQL, JWT, RBAC та refresh-сесії',{timeout:180000},async()=>{
 const database=process.env.TEST_DB_NAME;assert.ok(database && /(_test|_verification)$/.test(database),'Set a DEDICATED TEST_DB_NAME ending in _test or _verification. Its lab tables will be reset.');
 const env={...process.env,DB_NAME:database,PORT:process.env.TEST_PORT||'3111',DB_LOGGING:'false',JWT_ACCESS_SECRET:randomBytes(48).toString('hex'),JWT_REFRESH_SECRET:randomBytes(48).toString('hex'),NODE_ENV:'development',LAB_ALLOW_FAILURE_DEMO:'true'};
 const db=new Client({host:env.DB_HOST||'127.0.0.1',port:Number(env.DB_PORT||5432),user:env.DB_USER||'nest_user',password:env.DB_PASSWORD||'nest_password',database});
 const checks=[],transcript=[],observations=[];let server,serverLog='',migrationLog='';const base=`http://127.0.0.1:${env.PORT}`;
 const marker=`qa${Date.now()}`,password='Pass-'+randomBytes(12).toString('hex')+'A1';let buyer,stylist,admin,buyerSession,stylistSession,adminSession,collection,item;
 async function check(name,fn){await fn();checks.push({name,result:'PASS'});}
 function cli(command){const r=spawnSync(process.execPath,['node_modules/typeorm/cli.js','-d','dist/database/data-source.js',command],{env,encoding:'utf8',windowsHide:true});migrationLog+=`\n$ typeorm ${command}\n${r.stdout||''}${r.stderr||''}`;assert.equal(r.status,0,migrationLog);}
 async function start(overrides={}){server=spawn(process.execPath,['dist/main.js'],{env:{...env,...overrides},windowsHide:true});server.stdout.on('data',x=>serverLog+=x);server.stderr.on('data',x=>serverLog+=x);for(let i=0;i<150;i++){if(server.exitCode!==null)throw Error(serverLog);try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error(serverLog);}
 async function stop(){if(server && server.exitCode===null){const ended=once(server,'exit');server.kill();await ended;}}
 async function req(method,path,body,{token,cookie,status=200}={}){
  const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const text=await response.text();let json;try{json=JSON.parse(text);}catch{json=text;}
  const setCookie=response.headers.get('set-cookie');
  transcript.push({method,path,authenticated:!!token,cookieSent:!!cookie,request:safe(body),status:response.status,response:safe(json),setCookie:setCookie?.replace(/refreshToken=[^;]*/,'refreshToken=[REDACTED]'),cacheControl:response.headers.get('cache-control')});
  assert.ok((Array.isArray(status)?status:[status]).includes(response.status),`Expected ${status}, got ${response.status}: ${JSON.stringify(safe(json))}`);
  const cookiePair=setCookie?.split(';')[0];return {body:json,status:response.status,setCookie,cookie:cookiePair};
 }
 async function login(user){return req('POST','/auth/login',{email:user.email,password});}
 try{
  await db.connect();
  if((await db.query("SELECT to_regclass('migrations') v")).rows[0].v){const n=Number((await db.query('SELECT count(*) FROM migrations')).rows[0].count);for(let i=0;i<n;i++)cli('migration:revert');}
  await check('Чотири міграції, відкат users та збереження попереднього каталогу',async()=>{
   cli('migration:run');assert.equal(Number((await db.query('SELECT count(*) FROM migrations')).rows[0].count),5);cli('migration:revert');cli('migration:revert');assert.equal((await db.query("SELECT to_regclass('users') v")).rows[0].v,null);
   const c=(await db.query("INSERT INTO collections(name,season) VALUES ($1,'2026') RETURNING id",[marker+' legacy'])).rows[0];
   const legacy=(await db.query(`INSERT INTO clothes(title,slug,price,size,material,color,collection_id) VALUES ('Legacy','legacy',100,'M','Cotton','White',$1) RETURNING id`,[c.id])).rows[0];cli('migration:run');
   assert.equal((await db.query('SELECT title FROM clothes WHERE id=$1',[legacy.id])).rows[0].title,'Legacy');observations.push({migration:'AddUsersAndSessions',legacyProductPreserved:true});
   await db.query('DELETE FROM collections WHERE id=$1',[c.id]);
  });
  await check('Схема відповідає сутностям, synchronize=false, секрети обов’язкові',async()=>{
   const source=require('../dist/database/data-source').default;source.setOptions({database});assert.equal(source.options.synchronize,false);await source.initialize();try{assert.equal((await source.driver.createSchemaBuilder().log()).upQueries.length,0);}finally{await source.destroy();}
   const bad=spawnSync(process.execPath,['dist/main.js'],{env:{...env,JWT_ACCESS_SECRET:'',JWT_REFRESH_SECRET:''},encoding:'utf8',windowsHide:true,timeout:15000});assert.notEqual(bad.status,0);assert.match(bad.stdout+bad.stderr,/JWT_ACCESS_SECRET/);
  });
  await start();
  await check('Публічний каталог без токена; глобальний guard закриває інші маршрути',async()=>{
   for(const path of ['/','/clothes','/collections','/materials'])await req('GET',path);
   await req('GET','/auth/me',undefined,{status:401});await req('GET','/orders',undefined,{status:401});
   await req('POST','/collections',{name:marker,season:'2026'},{status:401});
  });
  await check('Валідація реєстрації: email, складність, 72 байти та заборона самопризначення ролі',async()=>{
   for(const body of [{email:'bad',password},{email:marker+'@example.com',password:'abc'},{email:marker+'@example.com',password:'abcdefgh'},{email:marker+'@example.com',password:'Aa1'+'я'.repeat(40)},{email:marker+'@example.com',password,role:'ADMIN'}])await req('POST','/auth/register',body,{status:400});
  });
  await check('Реєстрація BUYER, нормалізація email, конфлікт дублікатів',async()=>{
   buyer=(await req('POST','/auth/register',{email:'  '+marker.toUpperCase()+'@EXAMPLE.COM  ',password},{status:201})).body;
   assert.equal(buyer.role,'BUYER');assert.equal(buyer.email,marker+'@example.com');assert.ok(!('passwordHash' in buyer));
   await req('POST','/auth/register',{email:buyer.email.toUpperCase(),password},{status:409});
   stylist=(await req('POST','/auth/register',{email:marker+'-stylist@example.com',password},{status:201})).body;
   admin=(await req('POST','/auth/register',{email:marker+'-admin@example.com',password},{status:201})).body;
   await db.query('UPDATE users SET role=\'STYLIST\' WHERE id=$1',[stylist.id]);await db.query('UPDATE users SET role=\'ADMIN\' WHERE id=$1',[admin.id]);
  });
  await check('bcrypt із сіллю, cost 10, у відповідях немає хешів',async()=>{
   const rows=(await db.query('SELECT "passwordHash" FROM users WHERE id=ANY($1::uuid[])',[[buyer.id,stylist.id]])).rows;
   assert.equal(rows.length,2);assert.notEqual(rows[0].passwordHash,rows[1].passwordHash);for(const row of rows){assert.ok(await bcrypt.compare(password,row.passwordHash));assert.ok(bcrypt.getRounds(row.passwordHash)>=10);}
   observations.push({passwordHashing:'bcrypt',cost:10,samePasswordDifferentSalt:true});
  });
  await check('Невірний пароль і відсутній користувач повертають однакову 401',async()=>{
   const a=await req('POST','/auth/login',{email:buyer.email,password:'WrongPassword123!'},{status:401});const b=await req('POST','/auth/login',{email:'missing@example.com',password},{status:401});assert.deepEqual(a.body.message,b.body.message);
  });
  await check('Логін: Access 15 хв, Refresh 7 днів, HttpOnly, SameSite, Path та no-store',async()=>{
   buyerSession=await login(buyer);stylistSession=await login(stylist);adminSession=await login(admin);
   for(const session of [buyerSession,stylistSession,adminSession]){
    assert.ok(session.body.accessToken);assert.ok(!('refreshToken' in session.body));assert.match(session.setCookie,/HttpOnly/);assert.match(session.setCookie,/SameSite=Strict/);assert.match(session.setCookie,/Path=\/auth/);assert.match(session.setCookie,/Max-Age=604800/);assert.ok(!session.setCookie.includes('; Secure'));
    const access=jwt.verify(session.body.accessToken,{secret:env.JWT_ACCESS_SECRET});const refresh=jwt.verify(decodeURIComponent(session.cookie.split('=')[1]),{secret:env.JWT_REFRESH_SECRET});assert.equal(access.exp-access.iat,900);assert.equal(refresh.exp-refresh.iat,604800);assert.equal(access.type,'access');assert.equal(refresh.type,'refresh');assert.notEqual(access.jti,refresh.jti);
   }
   const saved=(await db.query('SELECT "hashedRefreshToken" FROM users WHERE id=$1',[buyer.id])).rows[0].hashedRefreshToken;assert.ok(await bcrypt.compare(digest(decodeURIComponent(buyerSession.cookie.split('=')[1])),saved));
   observations.push({accessTtlSeconds:900,refreshTtlSeconds:604800,refreshInJson:false,cookieHttpOnly:true,cookieSameSite:'Strict',cookiePath:'/auth'});
  });
  await check('CurrentUser: профіль без passwordHash / hashedRefreshToken',async()=>{
   const profile=(await req('GET','/auth/me',undefined,{token:buyerSession.body.accessToken})).body;assert.equal(profile.id,buyer.id);assert.equal(profile.role,'BUYER');assert.ok(!JSON.stringify(profile).includes('Hash'));assert.ok(!('tokenVersion' in profile));
  });
  await check('Підроблений, прострочений і refresh токен не відкривають профіль',async()=>{
   const access=buyerSession.body.accessToken;const parts=access.split('.');const fakePayload={...jwt.decode(access),role:'ADMIN'};const forged=parts[0]+'.'+Buffer.from(JSON.stringify(fakePayload)).toString('base64url')+'.'+parts[2];
   const expired=jwt.sign({sub:buyer.id,type:'access',ver:1},{secret:env.JWT_ACCESS_SECRET,issuer:'lab9-store',audience:'lab9-api',expiresIn:-1});
   for(const token of [forged,expired,decodeURIComponent(buyerSession.cookie.split('=')[1]),'garbage'])await req('GET','/auth/me',undefined,{token,status:401});
  });
  await check('BUYER: усі зміни каталогу повертають 403; анонім — 401',async()=>{
   const id=randomUUID();for(const [method,path] of [['POST','/collections'],['DELETE','/collections/'+id],['POST','/clothes'],['POST','/clothes/transactional'],['PUT','/clothes/'+id],['PATCH','/clothes/'+id],['DELETE','/clothes/'+id],['DELETE','/materials/'+id]]){
    await req(method,path,method==='DELETE'?undefined:{},{token:buyerSession.body.accessToken,status:403});await req(method,path,method==='DELETE'?undefined:{},{status:401});
   }
   await req('GET','/orders',undefined,{token:buyerSession.body.accessToken,status:403});
  });
  await check('STYLIST і ADMIN керують каталогом; 1:M, M:N та 1:1 збережено',async()=>{
   collection=(await req('POST','/collections',{name:marker+' Осінь',season:'Осінь'},{token:stylistSession.body.accessToken,status:201})).body;
   const dto={title:'Футболка '+marker,price:799.99,size:'M',material:'Бавовна',color:'Білий',collectionId:collection.id,materials:[{name:marker+' Cotton'}],care:{washTemperature:30,ironAllowed:true,instructions:'Прати делікатно'}};
   item=(await req('POST','/clothes/transactional',dto,{token:adminSession.body.accessToken,status:201})).body;assert.equal(item.collection.id,collection.id);assert.equal(item.materials.length,1);assert.equal(item.care.washTemperature,30);
   await req('PUT','/clothes/'+item.id,{...dto,price:900},{token:stylistSession.body.accessToken});await req('PATCH','/clothes/'+item.id,{price:850},{token:adminSession.body.accessToken});
   const temp=(await req('POST','/collections',{name:marker+' temporary',season:'2026'},{token:adminSession.body.accessToken,status:201})).body;await req('DELETE','/collections/'+temp.id,undefined,{token:stylistSession.body.accessToken,status:204});
   for(const path of ['/clothes/'+item.id,'/clothes/'+item.id+'/aggregate','/clothes?'+new URLSearchParams({material:dto.materials[0].name})]){const result=(await req('GET',path)).body;assert.ok(Array.isArray(result)?result.length===1:result.id===item.id);}
  });
  await check('Права читаються з актуальної ролі PostgreSQL',async()=>{
   await db.query('UPDATE users SET role=\'BUYER\' WHERE id=$1',[stylist.id]);await req('POST','/collections',{name:'denied',season:'2026'},{token:stylistSession.body.accessToken,status:403});await db.query('UPDATE users SET role=\'STYLIST\' WHERE id=$1',[stylist.id]);
  });
  await check('Rollback практичної 8 працює під захистом RBAC; замовлення потребує логіну',async()=>{
   const before=Number((await db.query('SELECT count(*) FROM clothes')).rows[0].count);await req('POST','/clothes/transactional',{title:'FAIL',price:100,size:'M',material:'Cotton',color:'White',collectionId:collection.id,materials:[{name:marker+' Rollback'}],care:{washTemperature:30,ironAllowed:true,instructions:'Test'},simulateFailure:true},{token:adminSession.body.accessToken,status:400});assert.equal(Number((await db.query('SELECT count(*) FROM clothes')).rows[0].count),before);
   const order=(await req('POST','/orders',{productId:item.id,quantity:2,customerEmail:buyer.email},{token:buyerSession.body.accessToken,status:201})).body;assert.equal(order.subtotal,1700);
  });
  await check('Ротація оновлює обидва токени й хеш; стара cookie відхиляється',async()=>{
   const old=buyerSession;const oldHash=(await db.query('SELECT "hashedRefreshToken" FROM users WHERE id=$1',[buyer.id])).rows[0].hashedRefreshToken;
   buyerSession=await req('POST','/auth/refresh',undefined,{cookie:old.cookie});assert.notEqual(buyerSession.cookie,old.cookie);assert.notEqual(buyerSession.body.accessToken,old.body.accessToken);
   const nextHash=(await db.query('SELECT "hashedRefreshToken" FROM users WHERE id=$1',[buyer.id])).rows[0].hashedRefreshToken;assert.notEqual(nextHash,oldHash);
   await req('POST','/auth/refresh',undefined,{cookie:old.cookie,status:401});await req('GET','/auth/me',undefined,{token:buyerSession.body.accessToken});observations.push({refreshRotated:true,previousRefreshRejected:true});
  });
  await check('Повна перевірка refresh, включно з байтами після 72-го',async()=>{
   const token=decodeURIComponent(buyerSession.cookie.split('=')[1]);const payload=jwt.decode(token);const changed=jwt.sign({...payload,jti:randomUUID()},{secret:env.JWT_REFRESH_SECRET,algorithm:'HS256'});assert.equal(changed.slice(0,72),token.slice(0,72));
   await req('POST','/auth/refresh',undefined,{cookie:'refreshToken='+changed,status:401});await req('POST','/auth/refresh',undefined,{cookie:'refreshToken='+buyerSession.body.accessToken,status:401});await req('POST','/auth/refresh',undefined,{status:401});await req('POST','/auth/refresh',undefined,{cookie:'refreshToken=garbage',status:401});
   observations.push({sameFirst72BytesDifferentFullRefreshRejected:true});
  });
  await check('Два одночасні refresh: рівно один 200, інший 401',async()=>{
   const old=buyerSession.cookie;const responses=await Promise.all([req('POST','/auth/refresh',undefined,{cookie:old,status:[200,401]}),req('POST','/auth/refresh',undefined,{cookie:old,status:[200,401]})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,401]);buyerSession=responses.find(r=>r.status===200);observations.push({concurrentRefreshStatuses:[200,401]});
  });
  await check('Повторний login відкликає попередню сесію',async()=>{
   const old=buyerSession;buyerSession=await login(buyer);await req('GET','/auth/me',undefined,{token:old.body.accessToken,status:401});await req('POST','/auth/refresh',undefined,{cookie:old.cookie,status:401});
  });
  await check('Пароль з початковими та кінцевими пробілами не змінюється TrimPipe',async()=>{
   const email=marker+'-spaces@example.com',spaced='  '+password+'  ';await req('POST','/auth/register',{email,password:spaced},{status:201});await req('POST','/auth/login',{email,password},{status:401});await req('POST','/auth/login',{email,password:spaced});
  });
  await check('Після перезапуску профіль, сесія та каталог збережені',async()=>{
   await stop();await start();await req('GET','/auth/me',undefined,{token:buyerSession.body.accessToken});assert.equal((await req('GET','/clothes/'+item.id)).body.price,'850.00');buyerSession=await req('POST','/auth/refresh',undefined,{cookie:buyerSession.cookie});
  });
  await check('Logout очищає cookie / хеш і негайно відкликає access та refresh',async()=>{
   const old=buyerSession;const out=await req('POST','/auth/logout',undefined,{token:old.body.accessToken,cookie:old.cookie});assert.match(out.setCookie,/refreshToken=;/);assert.match(out.setCookie,/Path=\/auth/);assert.match(out.setCookie,/Expires=Thu, 01 Jan 1970/);
   assert.equal((await db.query('SELECT "hashedRefreshToken" FROM users WHERE id=$1',[buyer.id])).rows[0].hashedRefreshToken,null);
   await req('POST','/auth/refresh',undefined,{cookie:old.cookie,status:401});await req('GET','/auth/me',undefined,{token:old.body.accessToken,status:401});observations.push({logoutClearedCookie:true,logoutRefreshHash:null,accessAfterLogout:401,refreshAfterLogout:401});
  });
  await check('Production cookie містить Secure; привілейоване видалення каскадне',async()=>{
   await stop();await start({NODE_ENV:'production'});adminSession=await login(admin);assert.match(adminSession.setCookie,/; Secure/);await req('DELETE','/clothes/'+item.id,undefined,{token:adminSession.body.accessToken,status:204});assert.equal(Number((await db.query('SELECT count(*) FROM care_instructions WHERE clothing_id=$1',[item.id])).rows[0].count),0);await req('GET','/clothes/'+item.id,undefined,{status:404});
  });
 }finally{
  await stop();await db.end();fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/results.json',JSON.stringify({date:new Date().toISOString(),database,checks,requests:transcript.length,observations,transcript},null,2));fs.writeFileSync('evidence/server.log',serverLog);fs.writeFileSync('evidence/migrations.log',migrationLog);
 }
 console.log(`${checks.length} сценаріїв; ${transcript.length} HTTP-запитів — PASS`);
});
