import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, Sse } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';
import { interval, map } from 'rxjs';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/role.enum';
import { EventsGateway } from './events.gateway';
import { NotificationsService } from './notifications.service';

class StartDropDto {
  @ApiProperty({ description: 'Поштова адреса покупця', example: 'buyer@example.com' })
  @IsEmail()
  customerEmail!: string;
}

@ApiTags('Сповіщення')
@Controller()
export class NotificationsController {
  constructor(private readonly events: EventsGateway, private readonly service: NotificationsService) {}

  @Public()
  @Sse('notifications/events/stream')
  @ApiOperation({ summary: 'Отримувати статистику підключень кожні 5 секунд' })
  @ApiResponse({ status: 200, description: 'Потік text/event-stream' })
  stream() {
    return interval(5000).pipe(map(tick => ({
      data: { tick: tick + 1, connections: this.events.connectionCount(), timestamp: new Date().toISOString() },
    })));
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Post('collections/:id/drop')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Запустити продаж колекції та сповістити покупця' })
  @ApiResponse({ status: 200, description: 'Старт збережено, подію та лист надіслано' })
  @ApiResponse({ status: 400, description: 'Некоректний UUID або email' })
  @ApiResponse({ status: 401, description: 'Потрібен Access JWT' })
  @ApiResponse({ status: 403, description: 'Потрібна роль ADMIN або STYLIST' })
  @ApiResponse({ status: 404, description: 'Колекцію не знайдено' })
  @ApiResponse({ status: 502, description: 'SMTP не прийняв лист' })
  start(@Param('id', ParseUUIDPipe) id: string, @Body() dto: StartDropDto) {
    return this.service.startDrop(id, dto.customerEmail);
  }
}
