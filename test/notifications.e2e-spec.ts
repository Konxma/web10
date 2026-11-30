import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'node:net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { MailService } from '../src/notifications/mail.service';
import { configureApp } from '../src/setup';

const next = (socket: Socket, name: string) => new Promise(resolve => socket.once(name, resolve));

describe('Сповіщення в реальному часі', () => {
  const sendNotificationEmail = jest.fn().mockResolvedValue({ messageId: '<test@petplan.local>' });
  let app: NestExpressApplication;
  let member: Socket;
  let outsider: Socket;

  beforeAll(async () => {
    process.env.ADMIN_KEY = 'integration-test';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService).useValue({ sendNotificationEmail }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    member = io('http://127.0.0.1:' + port);
    outsider = io('http://127.0.0.1:' + port);
    await Promise.all([next(member, 'connect'), next(outsider, 'connect')]);
  });

  afterAll(async () => {
    member?.disconnect();
    outsider?.disconnect();
    await app?.close();
  });

  it('повертає pong ініціатору', async () => {
    const result = next(member, 'pong');
    member.emit('ping');
    await expect(result).resolves.toEqual({ timestamp: expect.any(String) });
  });

  it('транслює повідомлення обом клієнтам', async () => {
    const result = Promise.all([next(member, 'globalAlert'), next(outsider, 'globalAlert')]);
    member.emit('broadcastNotification', 'Тест');
    await expect(result).resolves.toEqual([{ message: 'Тест' }, { message: 'Тест' }]);
  });

  it('надсилає лист і подію лише підписнику відповідної кімнати', async () => {
    const api = request(app.getHttpServer());
    const login = await api.post('/auth/token').send({ adminKey: 'integration-test' }).expect(200);
    await expect(member.timeout(2000).emitWithAck('joinRoom', 'reminder_101'))
      .resolves.toEqual({ room: 'reminder_101', joined: true });
    const outsiderReceived = jest.fn();
    outsider.on('feedingPlanUpdated', outsiderReceived);

    const update = next(member, 'feedingPlanUpdated');
    await api.patch('/notifications/pets/101/feeding-plan')
      .auth(login.body.accessToken, { type: 'bearer' })
      .send({ email: 'owner@example.com', diet: '08:00 — 60 г', medication: '09:00 — за графіком' }).expect(200);
    await expect(update).resolves.toMatchObject({ petId: '101' });
    outsider.emit('ping');
    await next(outsider, 'pong');
    expect(outsiderReceived).not.toHaveBeenCalled();
    expect(sendNotificationEmail).toHaveBeenCalledWith('owner@example.com', expect.any(String), expect.stringContaining('60 г'));
    await expect(member.timeout(2000).emitWithAck('leaveRoom', 'reminder_101'))
      .resolves.toEqual({ room: 'reminder_101', joined: false });
  });
});
