import { Test } from '@nestjs/testing';
import { AdminGuard } from '../auth/auth';
import { AnimalType } from './pet-product';
import { PetProductsController } from './pet-products.controller';
import { PetProductsService } from './pet-products.service';

describe('PetProductsController', () => {
  const dto = { title: 'Корм', price: 100, animalType: AnimalType.Cat };
  const product = { id: 'product-1', ...dto };
  const service = { create: jest.fn(), findAll: jest.fn(), findOne: jest.fn(), update: jest.fn() };
  let controller: PetProductsController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [PetProductsController],
      providers: [{ provide: PetProductsService, useValue: service }],
    }).overrideGuard(AdminGuard).useValue({ canActivate: () => true }).compile();
    controller = module.get(PetProductsController);
  });

  it('делегує створення сервісу', async () => {
    service.create.mockResolvedValue(product);
    await expect(controller.create(dto)).resolves.toEqual(product);
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('делегує отримання каталогу сервісу', async () => {
    service.findAll.mockResolvedValue([product]);
    await expect(controller.findAll()).resolves.toEqual([product]);
    expect(service.findAll).toHaveBeenCalledTimes(1);
  });

  it('передає ID товару в сервіс', async () => {
    service.findOne.mockResolvedValue(product);
    await expect(controller.findOne(product.id)).resolves.toEqual(product);
    expect(service.findOne).toHaveBeenCalledWith(product.id);
  });
});
