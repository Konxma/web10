import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCollectionDrop1796055000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "collections" ADD "drop_started_at" TIMESTAMP WITH TIME ZONE');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('ALTER TABLE "collections" DROP COLUMN "drop_started_at"');
  }
}
