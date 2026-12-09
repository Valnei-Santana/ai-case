-- Análises antigas que reaproveitaram caso similar passam a contar como recomendações padrão.
UPDATE `analyses` SET `recommendation_source` = 'RULES' WHERE `recommendation_source` = 'SIMILAR_CASE';

-- DropIndex
DROP INDEX `analyses_problem_signature_idx` ON `analyses`;

-- AlterTable
ALTER TABLE `analyses` DROP COLUMN `problem_signature`,
    MODIFY `recommendation_source` ENUM('LLM', 'RULES', 'NONE') NOT NULL;
