require('reflect-metadata');
const { randomBytes, randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const { DataSource } = require('typeorm');
const request = require('supertest');
const { io } = require('socket.io-client');

jest.setTimeout(20000);

describe('Каталог, OpenAPI та сповіщення', () => {
  let app, db, api, stylistJwt, buyerJwt, collection, otherCollection, dto;
  let member, other;
  const emails = [];
  const delivered = jest.fn().mockResolvedValue({ messageId: '<drop-test@season.local>' });

  async function register(role) {
    const email = randomUUID() + '@example.com';
    const password = 'DemoPass123!';
    const { body: user } = await api.post('/auth/register').send({ email, password }).expect(201);
    emails.push(email);
    if (role !== 'BUYER') await db.query('UPDATE users SET role = $1 WHERE id = $2', [role, user.id]);
    const { body: session } = await api.post('/auth/login').send({ email, password }).expect(200);
    return session.accessToken;
  }

  beforeAll(async () => {
    if (!/(_test|_verification)$/.test(process.env.TEST_DB_NAME || '')) {
      throw new Error('Set TEST_DB_NAME to a dedicated test database ending in _test or _verification.');
    }
    process.env.DB_NAME = process.env.TEST_DB_NAME;
    process.env.JWT_ACCESS_SECRET = randomBytes(48).toString('hex');
    process.env.JWT_REFRESH_SECRET = randomBytes(48).toString('hex');
    const { AppModule } = require('../dist/app.module');
    const { configureApp } = require('../dist/configure-app');
    const { MailService } = require('../dist/notifications/mail.service');
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService).useValue({ sendNotificationEmail: delivered }).compile();
    app = fixture.createNestApplication({ logger: false });
    configureApp(app);
    db = app.get(DataSource);
    if (db.options.database !== process.env.TEST_DB_NAME) throw new Error('Unexpected database configuration');
    await db.runMigrations();
    await app.listen(0, '127.0.0.1');
    api = request(app.getHttpServer());
    stylistJwt = await register('STYLIST');
    buyerJwt = await register('BUYER');
    const createCollection = async () => (await api.post('/collections').auth(stylistJwt, { type: 'bearer' })
      .send({ name: 'Season ' + randomUUID(), season: 'Зима 2026' }).expect(201)).body;
    collection = await createCollection();
    otherCollection = await createCollection();
    dto = {
      title: 'Сорочка ' + randomUUID(), price: 1299.9, size: 'M', material: 'Льон', color: 'Бежевий',
      collectionId: collection.id, materials: [{ name: 'Льон ' + randomUUID() }],
      care: { washTemperature: 30, ironAllowed: true, instructions: 'Прати навиворіт' },
    };
  });

  afterAll(async () => {
    member?.disconnect();
    other?.disconnect();
    try {
      if (collection) await db.query('DELETE FROM collections WHERE id = $1', [collection.id]);
      if (otherCollection) await db.query('DELETE FROM collections WHERE id = $1', [otherCollection.id]);
      if (dto) await db.query('DELETE FROM materials WHERE name = $1', [dto.materials[0].name]);
      if (emails.length) await db.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
    } finally {
      await app?.close();
    }
  });

  it('201 створює та зберігає товар у PostgreSQL', async () => {
    const { body: product } = await api.post('/clothes').auth(stylistJwt, { type: 'bearer' }).send(dto).expect(201);
    expect(product).toMatchObject({ id: expect.any(String), title: dto.title, size: 'M' });
    const { body: stored } = await api.get('/clothes/' + product.id).expect(200);
    expect(stored).toMatchObject({ id: product.id, collection: { id: collection.id }, care: dto.care });
  });

  it('400 відхиляє розмір поза enum', async () => {
    const { body } = await api.post('/clothes').auth(stylistJwt, { type: 'bearer' })
      .send({ ...dto, size: 'XXXL' }).expect(400);
    expect(body.message).toEqual(expect.arrayContaining([expect.stringContaining('size')]));
  });

  it('401 без JWT і 403 для BUYER', async () => {
    await api.post('/clothes').send(dto).expect(401);
    await api.post('/clothes').auth(buyerJwt, { type: 'bearer' }).send(dto).expect(403);
  });

  it('404 для відсутнього товару', async () => {
    await api.get('/clothes/' + randomUUID()).expect(404);
  });

  it('віддає Swagger UI та OpenAPI зі схемою Bearer', async () => {
    await api.get('/api/docs').expect(200).expect(/Swagger UI/);
    const { body } = await api.get('/api/docs-json').expect(200);
    expect(body.paths['/clothes'].post.tags).toEqual(['Одяг та взуття']);
    expect(body.paths['/clothes'].post.security).toEqual([{ bearer: [] }]);
    expect(body.components.schemas.CreateClothingDto.properties.size.enum).toContain('M');
  });

  it('надсилає broadcast обом сокетам, а dropStarted лише цільовій кімнаті', async () => {
    const url = await app.getUrl();
    const next = (socket, name) => new Promise(resolve => socket.once(name, resolve));
    member = io(url, { autoConnect: false });
    other = io(url, { autoConnect: false });
    const ready = Promise.all([next(member, 'connect'), next(other, 'connect')]);
    member.connect();
    other.connect();
    await ready;
    const broadcast = Promise.all([next(member, 'globalAlert'), next(other, 'globalAlert')]);
    member.emit('broadcastNotification', 'Привіт');
    await expect(broadcast).resolves.toEqual([{ message: 'Привіт' }, { message: 'Привіт' }]);
    const room = 'drop_' + collection.id;
    await expect(member.timeout(3000).emitWithAck('joinRoom', room)).resolves.toEqual({ room, joined: true });
    await other.timeout(3000).emitWithAck('joinRoom', 'drop_' + otherCollection.id);
    const receivedByOther = jest.fn();
    other.on('dropStarted', receivedByOther);
    const incoming = next(member, 'dropStarted');

    const { body } = await api.post('/collections/' + collection.id + '/drop').auth(stylistJwt, { type: 'bearer' })
      .send({ customerEmail: 'buyer@example.com' }).expect(200);
    await expect(incoming).resolves.toMatchObject({ id: collection.id, startedAt: body.startedAt });
    const pong = next(other, 'pong');
    other.emit('ping');
    await pong;
    expect(receivedByOther).not.toHaveBeenCalled();
    expect(delivered).toHaveBeenCalledWith('buyer@example.com', 'Старт продажу сезонної колекції',
      expect.stringContaining('Зима 2026'));
    await expect(member.timeout(3000).emitWithAck('leaveRoom', room)).resolves.toEqual({ room, joined: false });
  });
});
