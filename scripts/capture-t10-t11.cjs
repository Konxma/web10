const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { mkdirSync } = require('node:fs');

async function main() {
  const base = 'http://127.0.0.1:3000';
  const browser = await chromium.launch();
  const output = 'docs/screenshots/';
  mkdirSync(output, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1320, height: 1000 } });
    const second = await browser.newPage();
    const email = 'stylist-' + randomUUID() + '@example.com';
    const password = 'LocalDemoPass123!';
    const register = await page.request.post(base + '/auth/register', { data: { email, password } });
    if (register.status() !== 201) throw Error('Registration failed: ' + register.status());
    const user = await register.json();
    const pg = new Client({
      host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), user: process.env.DB_USER,
      password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    });
    await pg.connect();
    try { await pg.query("UPDATE users SET role = 'STYLIST' WHERE id = $1", [user.id]); }
    finally { await pg.end(); }
    const login = await page.request.post(base + '/auth/login', { data: { email, password } });
    if (login.status() !== 200) throw Error('Login failed: ' + login.status());
    const { accessToken } = await login.json();
    const authorization = { Authorization: 'Bearer ' + accessToken };
    const created = await page.request.post(base + '/collections', {
      headers: authorization, data: { name: 'Зимова колекція ' + randomUUID().slice(0, 6), season: 'Зима 2026' },
    });
    if (created.status() !== 201) throw Error('Collection creation failed: ' + created.status());
    const collection = await created.json();

    await page.goto(base + '/client.html');
    await second.goto(base + '/client.html');
    for (const tab of [page, second]) await tab.locator('#socket-status').filter({ hasText: 'Підключено' }).waitFor();
    await page.selectOption('#collection', collection.id);
    await page.locator('#join').click();
    await page.locator('#room-events').getByText(/Приєднано/).waitFor();
    await page.locator('#broadcast').click();
    await second.locator('#global').getByText('Вітаю в Season Store!').waitFor();
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: 'Запустити продаж' }).click();
    await page.locator('#result').getByText('Продаж стартував, лист надіслано').waitFor();
    await page.locator('#room-events').getByText(/Продаж стартував/).waitFor();
    await page.locator('#sse li').first().waitFor();
    await page.locator('[name=password]').clear();
    await page.locator('[name=email]').clear();
    await page.screenshot({ path: output + 't10-client.png', fullPage: true });
    await page.goto('http://127.0.0.1:8025');
    await page.getByText('Старт продажу сезонної колекції').first().click();
    await page.getByText('Старт продажу сезонної колекції').first().waitFor();
    await page.screenshot({ path: output + 't10-mailpit.png', fullPage: true });

    const swaggerLogin = await page.request.post(base + "/auth/login", { data: { email, password } });
    const swaggerSession = await swaggerLogin.json();
    await page.goto(base + '/api/docs');
    await page.getByRole('button', { name: 'Authorize', exact: true }).first().click();
    await page.locator('.auth-container input').fill(swaggerSession.accessToken);
    await page.locator('.auth-container input').press('Enter');
    await page.locator('button.btn-done').first().click();
    const op = page.locator('.opblock-post').filter({ hasText: 'Додати товар до каталогу' });
    await op.locator('.opblock-summary-control').click();
    await op.getByRole('button', { name: 'Try it out' }).click();
    await op.locator('textarea').fill(JSON.stringify({
      title: 'Лляна сорочка', price: 1299.9, size: 'M', material: 'Льон', color: 'Бежевий',
      collectionId: collection.id, materials: [{ name: 'Льон' }],
      care: { washTemperature: 30, ironAllowed: true, instructions: 'Прати навиворіт' },
    }, null, 2));
    const createdItem = page.waitForResponse(r => r.url() === base + '/clothes' && r.request().method() === 'POST');
    await op.getByRole('button', { name: 'Execute' }).click();
    if ((await createdItem).status() !== 201) throw Error('Swagger did not receive HTTP 201');
    await op.locator('.live-responses-table').waitFor();
    await op.screenshot({ path: output + 't11-swagger.png', style: '.curl-command { display: none !important; }' });

    await page.goto(pathToFileURL(process.cwd() + '/coverage/lcov-report/index.html').href);
    await page.screenshot({ path: output + 't11-coverage.png', fullPage: true });
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
