import { BadGatewayException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { CollectionEntity } from '../clothes/entities/collection.entity';
import { dropRoom, EventsGateway } from './events.gateway';
import { MailService } from './mail.service';

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => entities[char]);

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(CollectionEntity) private readonly collections: Repository<CollectionEntity>,
    private readonly events: EventsGateway,
    private readonly mail: MailService,
  ) {}

  async startDrop(id: string, email: string) {
    const collection = await this.collections.findOneBy({ id });
    if (!collection) throw new NotFoundException('Колекцію не знайдено');

    // Preserve the original launch instant if an administrator repeats delivery.
    await this.collections.update({ id, dropStartedAt: IsNull() }, { dropStartedAt: new Date() });
    const updated = await this.collections.findOneByOrFail({ id });
    const startedAt = updated.dropStartedAt!.toISOString();
    const room = dropRoom(id);
    const result = { id, name: updated.name, season: updated.season, startedAt };
    this.events.emitToRoom(room, 'dropStarted', result);

    const html = `<main style="max-width:560px;margin:24px auto;padding:24px;background:#f8f3ed;color:#2c241d;font-family:Arial,sans-serif">
      <p><strong>SEASON STORE</strong></p>
      <h1>Старт продажу сезонної колекції</h1>
      <table style="width:100%;text-align:left"><tr><th scope="row">Колекція</th><td>${escapeHtml(updated.name)}</td></tr>
      <tr><th scope="row">Сезон</th><td>${escapeHtml(updated.season)}</td></tr>
      <tr><th scope="row">Час старту (UTC)</th><td>${startedAt}</td></tr></table>
      <p>Товари колекції вже в каталозі.</p>
    </main>`;
    const receipt = await this.mail.sendNotificationEmail(email, 'Старт продажу сезонної колекції', html)
      .catch((error: unknown) => {
        this.logger.error('Не вдалося відправити лист', error instanceof Error ? error.message : undefined);
        throw new BadGatewayException('Старт збережено й опубліковано. Не вдалося відправити лист через SMTP.');
      });
    return { ...result, room, messageId: receipt.messageId };
  }
}
