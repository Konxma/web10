import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity()
export class FeedingPlan {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  petId!: string;

  @Column({ type: 'varchar', length: 300 })
  diet!: string;

  @Column({ type: 'varchar', length: 300 })
  medication!: string;

  @Column({ type: 'varchar', length: 24 })
  updatedAt!: string;
}
