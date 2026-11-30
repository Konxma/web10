import { NestExpressApplication } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/setup';

describe('API товарів для тварин', () => {
  let app: NestExpressApplication;
  let token: string;
  const dto = { title: 'Корм для котів', price: 125.5, animalType: 'cat' };

  beforeAll(async () => {
    process.env.ADMIN_KEY = 'integration-test';
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    const login = await request(app.getHttpServer()).post('/auth/token').send({ adminKey: 'integration-test' }).expect(200);
    token = login.body.accessToken;
  });

  afterAll(async () => { await app?.close(); });

  it('201 створює товар, 200 читає з БД і оновлює', async () => {
    const api = request(app.getHttpServer());
    const created = await api.post('/pet-products').auth(token, { type: 'bearer' }).send(dto).expect(201);
    expect(created.body).toEqual({ ...dto, id: expect.any(String) });

    await api.get('/pet-products/' + created.body.id).expect(200, created.body);
    await api.get('/pet-products').expect(200, [created.body]);
    await api.patch('/pet-products/' + created.body.id).auth(token, { type: 'bearer' })
      .send({ price: 150 }).expect(200, { ...created.body, price: 150 });
    await api.patch('/pet-products/' + created.body.id).auth(token, { type: 'bearer' }).send({}).expect(400);
  });

  it('400 відхиляє невідомий тип тварини', async () => {
    const result = await request(app.getHttpServer()).post('/pet-products')
      .auth(token, { type: 'bearer' }).send({ ...dto, animalType: 'dragon' }).expect(400);
    expect(result.body.message).toEqual(expect.arrayContaining([expect.stringContaining('animalType')]));
  });

  it('401 відхиляє запит без JWT', async () => {
    await request(app.getHttpServer()).post('/pet-products').send(dto).expect(401);
  });

  it('403 відхиляє JWT без ролі адміністратора', async () => {
    const guest = await app.get(JwtService).signAsync({ sub: 'guest', role: 'guest' });
    await request(app.getHttpServer()).post('/pet-products').auth(guest, { type: 'bearer' }).send(dto).expect(403);
  });

  it('404 повертається для відсутнього UUID', async () => {
    await request(app.getHttpServer()).get('/pet-products/00000000-0000-4000-8000-000000000001').expect(404);
  });

  it('публікує Swagger UI та OpenAPI зі схемою Bearer', async () => {
    const api = request(app.getHttpServer());
    await api.get('/api/docs').expect(200).expect(/Swagger UI/);
    const response = await api.get('/api/docs-json').expect(200);
    expect(response.body.components.securitySchemes.bearer.scheme).toBe('bearer');
    expect(response.body.paths['/pet-products'].post.security).toEqual([{ bearer: [] }]);
  });
});
