import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FeedingPlan } from './feeding-plan.entity';
import { AuthModule } from '../auth/auth.module';
import { EventsGateway } from './events.gateway';
import { MailService } from './mail.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([FeedingPlan])],
  controllers: [NotificationsController],
  providers: [EventsGateway, MailService, NotificationsService],
})
export class NotificationsModule {}
