-- AlterTable
ALTER TABLE `analyses` ADD COLUMN `cached_from_analysis_id` INTEGER NULL;

-- CreateIndex
CREATE INDEX `analyses_temperature_humidity_luminosity_idx` ON `analyses`(`temperature`, `humidity`, `luminosity`);
