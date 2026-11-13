-- SINDHU EA ASSISTANT: add Family Access role
-- Back up the database before applying this migration.
ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('user', 'admin', 'family')
  NOT NULL DEFAULT 'user';
