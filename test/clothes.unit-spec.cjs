require('reflect-metadata');
const { Test } = require('@nestjs/testing');
const { NotFoundException } = require('@nestjs/common');
const { getRepositoryToken } = require('@nestjs/typeorm');
const { DataSource } = require('typeorm');
const { ClothesController } = require('../dist/clothes/clothes.controller');
const { ClothesService } = require('../dist/clothes/clothes.service');
const { ClothingEntity } = require('../dist/clothes/clothing.entity');
const { CollectionEntity } = require('../dist/clothes/entities/collection.entity');
const { SlugService } = require('../dist/shared/slug.service');

const collectionId = '465f58c7-35a6-4d33-8981-7f4bd92b4b73';
const dto = {
  title: 'Лляна сорочка', price: 1299.9, size: 'M', material: 'Льон', color: 'Бежевий', collectionId,
  materials: [{ name: 'Льон' }], care: { washTemperature: 30, ironAllowed: true, instructions: 'Прати навиворіт' },
};

describe('ClothesService', () => {
  let service, repo, manager, db;

  beforeEach(async () => {
    repo = { findOne: jest.fn() };
    manager = {
      findOneBy: jest.fn(async entity => entity === CollectionEntity ? { id: collectionId } : null),
      create: jest.fn((_, values) => ({ ...values })),
      save: jest.fn(async (entity, value) => {
        if (entity === ClothingEntity) value.id = 'clothing-1';
        return value;
      }),
      findOneOrFail: jest.fn(async () => ({ id: 'clothing-1', title: dto.title })),
    };
    db = { transaction: jest.fn(callback => callback(manager)) };
    const module = await Test.createTestingModule({
      providers: [
        ClothesService, SlugService, { provide: getRepositoryToken(ClothingEntity), useValue: repo },
        { provide: DataSource, useValue: db },
      ],
    }).compile();
    service = module.get(ClothesService);
  });

  it('створює товар у транзакції й зберігає агрегат', async () => {
    await expect(service.create(dto)).resolves.toEqual({ id: 'clothing-1', title: dto.title });
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(manager.save).toHaveBeenCalledWith(ClothingEntity, expect.objectContaining({
      id: 'clothing-1', price: '1299.90', size: 'M', collection: { id: collectionId },
    }));
    expect(manager.save).toHaveBeenCalledTimes(2);
  });

  it('повертає товар разом зі зв’язками', async () => {
    const item = { id: 'clothing-1' };
    repo.findOne.mockResolvedValue(item);
    await expect(service.findOne(item.id)).resolves.toEqual(item);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: item.id }, relations: ['collection', 'materials', 'care'] });
  });

  it('повертає 404, якщо товар відсутній', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('не зберігає товар без колекції', async () => {
    manager.findOneBy.mockResolvedValue(null);
    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
    expect(manager.save).not.toHaveBeenCalled();
  });
});

describe('ClothesController', () => {
  let controller;
  const service = { create: jest.fn(), findAll: jest.fn(), findOne: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [ClothesController],
      providers: [{ provide: ClothesService, useValue: service }],
    }).compile();
    controller = module.get(ClothesController);
  });

  it('делегує створення сервісу', async () => {
    service.create.mockResolvedValue({ id: 'clothing-1' });
    await expect(controller.create(dto)).resolves.toEqual({ id: 'clothing-1' });
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('делегує запит списку з фільтрами', async () => {
    const query = { collectionId, limit: 5 };
    service.findAll.mockResolvedValue([]);
    await expect(controller.findAll(query)).resolves.toEqual([]);
    expect(service.findAll).toHaveBeenCalledWith(query);
  });

  it('передає ідентифікатор товару сервісу', async () => {
    service.findOne.mockResolvedValue({ id: 'clothing-1' });
    await expect(controller.findOne('clothing-1')).resolves.toEqual({ id: 'clothing-1' });
    expect(service.findOne).toHaveBeenCalledWith('clothing-1');
  });
});
