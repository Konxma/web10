import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/role.enum';
import { ClothesService } from './clothes.service';
import { CreateClothingDto } from './dto/create-clothing.dto';
import { UpdateClothingDto } from './dto/update-clothing.dto';
import { ListClothesQueryDto } from './dto/list-clothes-query.dto';

function catalogAction(summary: string, status: number, protectedRoute = false) {
  const responses = [
    ApiOperation({ summary }),
    ApiResponse({ status, description: 'Операцію виконано' }),
    ApiResponse({ status: 400, description: 'Некоректний UUID, параметри або тіло запиту' }),
    ApiResponse({ status: 404, description: 'Запитаний товар або колекцію не знайдено' }),
  ];
  if (protectedRoute) {
    responses.push(ApiBearerAuth(), ApiResponse({ status: 401, description: 'Потрібен Access JWT' }),
      ApiResponse({ status: 403, description: 'Потрібна роль ADMIN або STYLIST' }));
  }
  return applyDecorators(...responses);
}

@ApiTags('Одяг та взуття')
@Controller('clothes')
export class ClothesController {
  constructor(private readonly service: ClothesService) {}

  @Public()
  @Get()
  @catalogAction('Переглянути та відфільтрувати каталог', 200)
  findAll(@Query() query: ListClothesQueryDto) {
    return this.service.findAll(query);
  }

  @Public()
  @Get(':id/aggregate')
  @catalogAction('Отримати товар з усіма зв’язками', 200)
  aggregate(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.aggregate(id);
  }

  @Public()
  @Get(':id')
  @catalogAction('Знайти товар за UUID', 200)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Post()
  @catalogAction('Додати товар до каталогу', 201, true)
  create(@Body() dto: CreateClothingDto) {
    return this.service.create(dto);
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Post('transactional')
  @catalogAction('Транзакційно додати товар разом з матеріалами та доглядом', 201, true)
  transactional(@Body() dto: CreateClothingDto) {
    return this.service.create(dto);
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Put(':id')
  @catalogAction('Замінити дані товару', 200, true)
  replace(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateClothingDto) {
    return this.service.replace(id, dto);
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Patch(':id')
  @catalogAction('Частково змінити товар', 200, true)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClothingDto) {
    return this.service.update(id, dto);
  }

  @Roles(Role.ADMIN, Role.STYLIST)
  @Delete(':id')
  @HttpCode(204)
  @catalogAction('Видалити товар', 204, true)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
