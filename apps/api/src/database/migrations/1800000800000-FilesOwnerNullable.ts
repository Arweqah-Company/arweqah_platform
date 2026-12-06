import { MigrationInterface, QueryRunner } from 'typeorm';

export class FilesOwnerNullable1800000800000 implements MigrationInterface {
    name = 'FilesOwnerNullable1800000800000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "files" ALTER COLUMN "owner_id" DROP NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "files" ALTER COLUMN "owner_id" SET NOT NULL`);
    }
}
