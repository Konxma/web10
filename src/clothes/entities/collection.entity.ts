import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { ClothingEntity } from './clothing.entity';
@Entity('collections')
export class CollectionEntity {
 @PrimaryGeneratedColumn('uuid') id!: string;
 @Column({type:'varchar',length:100,unique:true}) name!: string;
 @Column({type:'varchar',length:40}) season!: string;
 @Column({ name: 'drop_started_at', type: 'timestamptz', nullable: true }) dropStartedAt!: Date | null;
 @OneToMany(() => ClothingEntity, c => c.collection) clothes!: ClothingEntity[];
}
