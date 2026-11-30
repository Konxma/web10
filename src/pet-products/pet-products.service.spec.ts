import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AnimalType, PetProduct } from './pet-product';
import { PetProductsService } from './pet-products.service';

describe('PetProductsService', () => {
  const dto = { title: 'Корм', price: 100, animalType: AnimalType.Cat };
  const saved = { ...dto, id: 'product-1' };
  const repository = { create: jest.fn(), save: jest.fn(), findOneBy: jest.fn(), find: jest.fn(), update: jest.fn() };
  let service: PetProductsService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [PetProductsService, { provide: getRepositoryToken(PetProduct), useValue: repository }],
    }).compile();
    service = module.get(PetProductsService);
  });

  it('створює і зберігає запис', async () => {
    repository.create.mockReturnValue(dto);
    repository.save.mockResolvedValue(saved);
    await expect(service.create(dto)).resolves.toEqual(saved);
    expect(repository.create).toHaveBeenCalledWith(dto);
    expect(repository.save).toHaveBeenCalledWith(dto);
  });

  it('знаходить товар за ID', async () => {
    repository.findOneBy.mockResolvedValue(saved);
    await expect(service.findOne(saved.id)).resolves.toEqual(saved);
    expect(repository.findOneBy).toHaveBeenCalledWith({ id: saved.id });
  });

  it('повертає помилку для відсутнього запису', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('повертає каталог у порядку назв', async () => {
    repository.find.mockResolvedValue([saved]);
    await expect(service.findAll()).resolves.toEqual([saved]);
    expect(repository.find).toHaveBeenCalledWith({ order: { title: 'ASC' } });
  });

  it('повертає помилку, якщо оновлення не знайшло запис', async () => {
    repository.update.mockResolvedValue({ affected: 0 });
    await expect(service.update('missing', { price: 120 })).rejects.toThrow(NotFoundException);
  });
});
