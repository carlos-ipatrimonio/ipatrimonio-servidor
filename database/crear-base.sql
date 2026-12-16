-- Ejecutar una sola vez como administrador de MySQL:
--   mysql -u root -p < database/crear-base.sql
-- Cambie 'CAMBIE_ESTA_CLAVE' por una contraseña segura y use la misma en el archivo .env (DB_PASSWORD).

CREATE DATABASE IF NOT EXISTS ipatrimonio CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ipatrimonio'@'localhost' IDENTIFIED BY 'CAMBIE_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON ipatrimonio.* TO 'ipatrimonio'@'localhost';
FLUSH PRIVILEGES;
