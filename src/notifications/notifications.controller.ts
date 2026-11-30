import {
  BadRequestException, Body, Controller, HttpCode, Param, Patch, Sse, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { interval, map } from 'rxjs';
import { AdminGuard } from '../auth/auth';
import { EventsGateway, petIdPattern } from './events.gateway';
import { FeedingPlanDto, NotificationsService } from './notifications.service';

@ApiTags('Сповіщення')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService, private readonly events: EventsGateway) {}

  @Sse('events/stream')
  @ApiOperation({ summary: 'Отримувати статистику сервера кожні 5 секунд' })
  @ApiResponse({ status: 200, content: { 'text/event-stream': { schema: { type: 'string' } } } })
  stream() {
    return interval(5000).pipe(map(tick => ({
      data: { tick: tick + 1, connections: this.events.connectionCount(), timestamp: new Date().toISOString() },
    })));
  }

  @Patch('pets/:petId/feeding-plan')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Сповістити власника про оновлення графіка' })
  @ApiResponse({ status: 200, description: 'Лист і подію надіслано' })
  @ApiResponse({ status: 400, description: 'Некоректні вхідні дані' })
  @ApiResponse({ status: 401, description: 'JWT відсутній або недійсний' })
  @ApiResponse({ status: 403, description: 'Потрібна роль адміністратора' })
  @ApiResponse({ status: 502, description: 'Помилка доставки до SMTP' })
  update(@Param('petId') petId: string, @Body() dto: FeedingPlanDto) {
    if (!petIdPattern.test(petId)) throw new BadRequestException('Некоректний ідентифікатор тварини');
    return this.service.updateFeedingPlan(petId, dto);
  }
}
