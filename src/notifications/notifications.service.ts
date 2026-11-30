import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';
import { EventsGateway } from './events.gateway';
import { MailService } from './mail.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FeedingPlan } from './feeding-plan.entity';

export class FeedingPlanDto {
  @ApiProperty({ description: 'Поштова адреса власника', example: 'owner@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'Розклад годування', example: '08:00 і 18:00 — по 60 г корму' })
  @IsString()
  @Length(2, 300)
  diet!: string;

  @ApiProperty({ description: 'Графік прийому ліків, внесений власником', example: '09:00 — за призначенням ветеринара' })
  @IsString()
  @Length(2, 300)
  medication!: string;
}

const characters: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => characters[char]);

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly events: EventsGateway,
    private readonly mail: MailService,
    @InjectRepository(FeedingPlan) private readonly plans: Repository<FeedingPlan>,
  ) {}

  async updateFeedingPlan(petId: string, dto: FeedingPlanDto) {
    const room = 'reminder_' + petId;
    const updatedAt = new Date().toISOString();
    const html = `<main style="max-width:560px;margin:24px auto;padding:24px;background:#f1f7f4;color:#142e25;font-family:Arial,sans-serif">
      <strong>PetPlan</strong><h1 style="font-size:24px">Графік тварини оновлено</h1>
      <p>Ідентифікатор: ${escapeHtml(petId)}</p>
      <table style="width:100%;text-align:left;overflow-wrap:anywhere">
        <tr><th scope="row">Раціон</th><td>${escapeHtml(dto.diet)}</td></tr>
        <tr><th scope="row">Ліки</th><td>${escapeHtml(dto.medication)}</td></tr>
      </table>
      <p style="font-size:13px">Час оновлення (UTC): ${updatedAt}</p>
    </main>`;

    await this.plans.upsert({ petId, diet: dto.diet, medication: dto.medication, updatedAt }, ['petId']);
    // Emit the notification only after SMTP accepts the email.
    const receipt = await this.mail.sendNotificationEmail(dto.email, 'PetPlan — оновлення графіка', html)
      .catch((error: unknown) => {
        this.logger.error('SMTP не прийняв лист', error instanceof Error ? error.message : undefined);
        throw new BadGatewayException('Графік збережено, але SMTP не прийняв лист. Перевірте Mailpit і повторіть запит.');
      });
    this.events.emitToRoom(room, 'feedingPlanUpdated', { petId, updatedAt, message: 'Графік оновлено' });
    return { room, updatedAt, messageId: receipt.messageId };
  }
}
