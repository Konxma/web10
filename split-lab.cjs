
const fs = require('node:fs');
const {join}=require('node:path');
const args = process.argv.slice(2);
const lab = args[0];
const root = args[1] || '.';
if (!['10','11'].includes(lab)) throw Error('Expected lab 10 or 11');
const is10 = lab === '10';
const edit = (name, transform) => {
  const file = join(root, name);
  fs.writeFileSync(file, transform(fs.readFileSync(file, 'utf8')));
};
const remove = name => fs.rmSync(join(root, name), {recursive:true, force:true});
const replace = (text, from, to) => {
  if (!text.includes(from)) throw Error('Missing text: ' + from);
  return text.replace(from, to);
};
const pkg = JSON.parse(fs.readFileSync(join(root, 'package.json'), 'utf8'));
pkg.name = 'web' + lab + '-clothing';
pkg.description = 'Практична робота №' + lab + ' · варіант 3';
remove('scripts/capture-t10-t11.cjs');
remove('scripts/capture-evidence.js');
if (is10) {
  delete pkg.dependencies['@nestjs/swagger'];
  for (const dep of ['@nestjs/testing','jest','supertest','socket.io-client','playwright-core']) delete pkg.devDependencies[dep];
  pkg.scripts.test = pkg.scripts['test:lab9'];
  pkg.scripts.verify = 'npm test';
  for (const script of ['test:unit','test:e2e','test:cov','test:lab9']) delete pkg.scripts[script];
  remove('jest.config.cjs');
  remove('test/clothes.unit-spec.cjs'); remove('test/clothes.e2e-spec.cjs');
  remove('docs/screenshots/t11-swagger.png'); remove('docs/screenshots/t11-coverage.png');
  remove('src/swagger.ts');
  edit('src/configure-app.ts', s => s.replace(/^.*configureSwagger.*\r?\n/gm, ''));
  for(const file of ['src/clothes/dto/create-clothing.dto.ts','src/clothes/dto/update-clothing.dto.ts','src/auth/dto/credentials.dto.ts','src/notifications/notifications.controller.ts']) {
    edit(file, s => s.replace(/^.*(?:@nestjs\/swagger|^\s*@Api).*?\r?\n/gm,''));
  }
  edit('src/clothes/clothes.controller.ts', s => s.replace(', applyDecorators','')
    .replace(/^import .*@nestjs\/swagger.*\r?\n/gm,'')
    .replace(/function catalogAction[\s\S]*?(?=@Controller)/,'')
    .replace(/^ * @catalogAction.*\r?\n/gm,''));
  edit('public/client.html', s => s.replace('<a href="/api/docs">Swagger API</a>',''));
} else {
  for(const dep of ['@nestjs/websockets','@nestjs/platform-socket.io','socket.io','nodemailer']) delete pkg.dependencies[dep];
  for(const dep of ['@types/nodemailer','socket.io-client','playwright-core']) delete pkg.devDependencies[dep];
  remove('public'); remove('src/notifications'); remove('src/database/migrations/1796055000000-AddCollectionDrop.ts');
  remove('docs/screenshots/t10-client.png'); remove('docs/screenshots/t10-mailpit.png');
  edit('src/app.module.ts', s => s.replace(/^import .*NotificationsModule.*\r?\n/gm,'').replace(', NotificationsModule',''));
  edit('src/configure-app.ts', s => s.replace(/^.*(?:NestExpressApplication|node:path).*?\r?\n/gm,''));
  edit('src/clothes/entities/collection.entity.ts', s => s.replace(/^.*dropStartedAt.*\r?\n/gm,''));
  edit('docker-compose.yml', s => s.replace(/  mailpit:\r?\n[\s\S]*?(?=  db:)/,''));
  edit('Dockerfile', s => s.replace(/^COPY public .*?\r?\n/gm,''));
  edit('test/api.test.js', s => replace(s, "count),5);cli('migration:revert');cli('migration:revert');", "count),4);cli('migration:revert');"));
  edit('test/clothes.e2e-spec.cjs', s => s.replace(/^const \{ io \}.*\r?\n/gm,'')
    .replace(/^  let member, other;.*\r?\n/gm,'').replace(/^  const delivered .*?\r?\n/gm,'')
    .replace(/^    const \{ MailService \}.*?\r?\n/gm,'')
    .replace(/\s+\.overrideProvider\(MailService\)\.useValue\(\{ sendNotificationEmail: delivered \}\)\.compile\(\);/, '.compile();')
    .replace(/^    (member|other)\?\.disconnect\(\);.*\r?\n/gm,'')
    .replace(/  it\('надсилає broadcast[\s\S]*$/, '});\n')
    .replace('Каталог, OpenAPI та сповіщення','Каталог і OpenAPI'));
}
fs.writeFileSync(join(root,'package.json'),JSON.stringify(pkg,null,2)+'\n');
edit('docs/defense.md', s => is10?s.split('\n## Т11')[0]+'\n': '# Контрольні питання\n\n## Т11'+s.split('## Т11')[1]);
edit('README.md', s => {
  let content=s.replace(/^# .*/, '# Практична робота №'+lab+' — '+(is10?'комунікація в реальному часі та система нотифікацій':'автоматизоване тестування та документування API'))
    .replace('Практичні роботи №10 і №11. ', '')
    .replace(new RegExp('^\\| Т'+(is10?'11':'10')+' .*\\r?\\n','gm'),'');
  if(is10) {
    content=content.replace(/^.*(?:Swagger UI|OpenAPI JSON).*?\r?\n/gm,'')
      .replace(/## Т11 · Swagger і тести[\s\S]*?(?=Для контейнерної)/,'')
      .replace(/^!\[.*(?:Swagger|Покриття каталогу).*?\r?\n/gm,'');
  } else {
    content=content.replace('PostgreSQL і Docker Compose для Mailpit','PostgreSQL')
      .replace(/^.*(?:Вебклієнт\]|Mailpit\]).*?\r?\n/gm,'')
      .replace(/## Т10 · Старт продажу[\s\S]*?(?=## Т11)/,'')
      .replace('Нова міграція додає лише ' + String.fromCharCode(96) + 'collections.drop_started_at' + String.fromCharCode(96) + ' і зберігає попередні дані. ','')
      .replace('E2E Т10–Т11 використовує PostgreSQL з міграціями, HTTP Supertest і два Socket.IO-клієнти. Для Jest SMTP замінено тестовим провайдером, а для живої демонстрації використовується Mailpit.','E2E Т11 перевіряє PostgreSQL з міграціями й реальні HTTP-маршрути через Supertest.')
      .replace(/^!\[.*(?:Старт продажу|Mailpit).*?\r?\n/gm,'');
  }
  return content.replace(/\n{3,}/g,'\n\n');
});

