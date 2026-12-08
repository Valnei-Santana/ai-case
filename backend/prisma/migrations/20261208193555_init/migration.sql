-- CreateTable
CREATE TABLE `plants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `species` VARCHAR(150) NOT NULL,
    `temperature_min` DOUBLE NOT NULL,
    `temperature_max` DOUBLE NOT NULL,
    `humidity_min` DOUBLE NOT NULL,
    `humidity_max` DOUBLE NOT NULL,
    `luminosity` ENUM('LOW', 'INDIRECT', 'DIRECT') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `analyses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `plant_id` INTEGER NULL,
    `plant_name` VARCHAR(100) NOT NULL,
    `plant_species` VARCHAR(150) NOT NULL,
    `expected_temperature_min` DOUBLE NOT NULL,
    `expected_temperature_max` DOUBLE NOT NULL,
    `expected_humidity_min` DOUBLE NOT NULL,
    `expected_humidity_max` DOUBLE NOT NULL,
    `expected_luminosity` ENUM('LOW', 'INDIRECT', 'DIRECT') NOT NULL,
    `temperature` DOUBLE NOT NULL,
    `humidity` DOUBLE NOT NULL,
    `luminosity` ENUM('LOW', 'INDIRECT', 'DIRECT') NOT NULL,
    `condition_status` ENUM('OK', 'ATTENTION') NOT NULL,
    `processing_status` ENUM('COMPLETED', 'PARTIAL', 'FALLBACK', 'NOT_REQUIRED') NOT NULL,
    `recommendation_source` ENUM('LLM', 'SIMILAR_CASE', 'RULES', 'NONE') NOT NULL,
    `diagnosis` TEXT NULL,
    `problem_signature` VARCHAR(255) NOT NULL,
    `llm_provider` VARCHAR(50) NULL,
    `llm_model` VARCHAR(100) NULL,
    `prompt_version` VARCHAR(20) NULL,
    `llm_latency_ms` INTEGER NULL,
    `llm_input_tokens` INTEGER NULL,
    `llm_output_tokens` INTEGER NULL,
    `llm_error` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `analyses_plant_id_created_at_idx`(`plant_id`, `created_at`),
    INDEX `analyses_created_at_idx`(`created_at`),
    INDEX `analyses_problem_signature_idx`(`problem_signature`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `violations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `analysis_id` INTEGER NOT NULL,
    `parameter` ENUM('TEMPERATURE', 'HUMIDITY', 'LUMINOSITY') NOT NULL,
    `condition` ENUM('ABOVE_MAX', 'BELOW_MIN', 'MISMATCH') NOT NULL,
    `deviation` DOUBLE NULL,
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL,

    INDEX `violations_analysis_id_idx`(`analysis_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recommendations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `analysis_id` INTEGER NOT NULL,
    `position` INTEGER NOT NULL,
    `parameter` ENUM('TEMPERATURE', 'HUMIDITY', 'LUMINOSITY') NULL,
    `direction` ENUM('INCREASE', 'DECREASE') NULL,
    `action` TEXT NOT NULL,
    `reason` TEXT NOT NULL,
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL,
    `status` ENUM('ACCEPTED', 'DISCARDED') NOT NULL DEFAULT 'ACCEPTED',
    `discard_reason` VARCHAR(255) NULL,

    INDEX `recommendations_analysis_id_position_idx`(`analysis_id`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `analyses` ADD CONSTRAINT `analyses_plant_id_fkey` FOREIGN KEY (`plant_id`) REFERENCES `plants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `violations` ADD CONSTRAINT `violations_analysis_id_fkey` FOREIGN KEY (`analysis_id`) REFERENCES `analyses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recommendations` ADD CONSTRAINT `recommendations_analysis_id_fkey` FOREIGN KEY (`analysis_id`) REFERENCES `analyses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
