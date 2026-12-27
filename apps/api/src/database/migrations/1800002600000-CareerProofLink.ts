import type { MigrationInterface, QueryRunner } from 'typeorm';

/** A proof of a learning unit can be a link (FR-291). */
export class CareerProofLink1800002600000 implements MigrationInterface {
  name = 'CareerProofLink1800002600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "career_learning_records" ADD "link" character varying(500)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "career_learning_records" DROP COLUMN "link"');
  }
}
