import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../auth/auth';
import { CreatePetProductDto, PetProduct, UpdatePetProductDto } from './pet-product';
import { PetProductsService } from './pet-products.service';

@ApiTags('Товари для тварин')
@Controller('pet-products')
export class PetProductsController {
  constructor(private readonly service: PetProductsService) {}

  @Post()
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Додати товар' })
  @ApiResponse({ status: 201, type: PetProduct })
  @ApiResponse({ status: 400, description: 'Помилка валідації' })
  @ApiResponse({ status: 401, description: 'JWT відсутній або недійсний' })
  @ApiResponse({ status: 403, description: 'Потрібна роль адміністратора' })
  create(@Body() dto: CreatePetProductDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Переглянути каталог' })
  @ApiResponse({ status: 200, type: PetProduct, isArray: true })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Знайти товар за UUID' })
  @ApiResponse({ status: 200, type: PetProduct })
  @ApiResponse({ status: 400, description: 'Некоректний UUID' })
  @ApiResponse({ status: 404, description: 'Товар не знайдено' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Оновити товар' })
  @ApiResponse({ status: 200, type: PetProduct })
  @ApiResponse({ status: 400, description: 'Некоректний UUID або тіло запиту' })
  @ApiResponse({ status: 401, description: 'JWT відсутній або недійсний' })
  @ApiResponse({ status: 403, description: 'Потрібна роль адміністратора' })
  @ApiResponse({ status: 404, description: 'Товар не знайдено' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePetProductDto) {
    if (Object.values(dto).every(value => value === undefined)) {
      throw new BadRequestException('Передайте хоча б одне поле');
    }
    return this.service.update(id, dto);
  }
}
