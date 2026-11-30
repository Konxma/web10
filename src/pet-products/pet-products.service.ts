import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePetProductDto, PetProduct, UpdatePetProductDto } from './pet-product';

@Injectable()
export class PetProductsService {
  constructor(@InjectRepository(PetProduct) private readonly repository: Repository<PetProduct>) {}

  create(dto: CreatePetProductDto) {
    return this.repository.save(this.repository.create(dto));
  }

  findAll() {
    return this.repository.find({ order: { title: 'ASC' } });
  }

  async findOne(id: string) {
    const product = await this.repository.findOneBy({ id });
    if (!product) throw new NotFoundException('Товар не знайдено');
    return product;
  }

  async update(id: string, dto: UpdatePetProductDto) {
    const result = await this.repository.update(id, dto);
    if (!result.affected) throw new NotFoundException('Товар не знайдено');
    return this.findOne(id);
  }
}
