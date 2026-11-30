const fs=require('node:fs');const {randomBytes}=require('node:crypto');
if(fs.existsSync('.env')) {console.log('.env уже існує; налаштування збережено.');}
else {const template=fs.readFileSync('.env.example','utf8').replace(/^JWT_ACCESS_SECRET=.*$/m,'JWT_ACCESS_SECRET='+randomBytes(48).toString('hex')).replace(/^JWT_REFRESH_SECRET=.*$/m,'JWT_REFRESH_SECRET='+randomBytes(48).toString('hex'));fs.writeFileSync('.env',template,{flag:'wx'});console.log('Створено .env з двома незалежними секретами. Налаштуйте DB_* перед запуском.');}
