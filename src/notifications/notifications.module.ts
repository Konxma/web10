import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CollectionEntity } from '../clothes/entities/collection.entity';
import { EventsGateway } from './events.gateway';
import { MailService } from './mail.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [TypeOrmModule.forFeature([CollectionEntity])],
  controllers: [NotificationsController],
  providers: [EventsGateway, MailService, NotificationsService],
})
export class NotificationsModule {}
