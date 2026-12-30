-- iPatrimonio · esquema MySQL 8 / MariaDB 10.6+
-- El servidor crea estas tablas solo al arrancar (si no existen).
-- También puede ejecutarse a mano:  mysql -u root -p ipatrimonio < database/schema.mysql.sql

CREATE TABLE IF NOT EXISTS organizaciones (
  id            VARCHAR(40)  NOT NULL PRIMARY KEY,
  nombre        VARCHAR(160) NOT NULL,
  creado        DATETIME(3)  NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id            VARCHAR(40)  NOT NULL PRIMARY KEY,
  org_id        VARCHAR(40)  NOT NULL,
  email         VARCHAR(190) NOT NULL,
  nombre        VARCHAR(120) NOT NULL,
  rol           VARCHAR(20)  NOT NULL,
  pass_hash     VARCHAR(255) NULL,
  google_sub    VARCHAR(64)  NULL,
  alta          DATETIME(3)  NOT NULL,
  ultimo_acceso DATETIME(3)  NULL,
  UNIQUE KEY uq_usuarios_email (email),
  UNIQUE KEY uq_usuarios_google (google_sub),
  KEY ix_usuarios_org (org_id),
  CONSTRAINT fk_usuarios_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash    CHAR(64)     NOT NULL PRIMARY KEY,
  usuario_id    VARCHAR(40)  NOT NULL,
  recordar      TINYINT(1)   NOT NULL DEFAULT 0,
  creado        DATETIME(3)  NOT NULL,
  expira        DATETIME(3)  NOT NULL,
  agente        VARCHAR(255) NULL,
  KEY ix_sesiones_usuario (usuario_id),
  KEY ix_sesiones_expira (expira),
  CONSTRAINT fk_sesiones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS oauth_estados (
  estado        VARCHAR(64)  NOT NULL PRIMARY KEY,
  verificador   VARCHAR(128) NOT NULL,
  nonce         VARCHAR(64)  NOT NULL,
  recordar      TINYINT(1)   NOT NULL DEFAULT 1,
  expira        DATETIME(3)  NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Un patrimonio (familia, empresa o grupo) con sus cinco módulos.
-- datos guarda el documento JSON completo del patrimonio; version permite detectar
-- si dos personas editan a la vez (control optimista).
CREATE TABLE IF NOT EXISTS patrimonios (
  org_id          VARCHAR(40)  NOT NULL,
  id              VARCHAR(60)  NOT NULL,
  nombre          VARCHAR(200) NOT NULL,
  datos           LONGTEXT     NOT NULL,
  version         INT          NOT NULL DEFAULT 1,
  creado          DATETIME(3)  NOT NULL,
  actualizado     DATETIME(3)  NOT NULL,
  actualizado_por VARCHAR(40)  NULL,
  PRIMARY KEY (org_id, id),
  CONSTRAINT fk_patrimonios_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historial (
  id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  org_id        VARCHAR(40)  NOT NULL,
  usuario_id    VARCHAR(40)  NULL,
  usuario_txt   VARCHAR(200) NOT NULL,
  fecha         DATETIME(3)  NOT NULL,
  texto         VARCHAR(1000) NOT NULL,
  patrimonio    VARCHAR(200) NULL,
  KEY ix_historial_org_fecha (org_id, fecha),
  CONSTRAINT fk_historial_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS preferencias (
  usuario_id    VARCHAR(40)  NOT NULL PRIMARY KEY,
  datos         TEXT         NOT NULL,
  actualizado   DATETIME(3)  NOT NULL,
  CONSTRAINT fk_preferencias_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tipos de cambio compartidos por toda la organización (antes eran de cada usuario).
-- valor: cuántos guaraníes vale 1 unidad de la moneda. fecha: día de la cotización. fuente: de dónde salió.
CREATE TABLE IF NOT EXISTS tipos_cambio (
  org_id          VARCHAR(40)   NOT NULL,
  moneda          CHAR(3)       NOT NULL,
  valor           DECIMAL(20,6) NOT NULL,
  fecha           DATE          NOT NULL,
  fuente          VARCHAR(40)   NOT NULL,
  actualizado     DATETIME(3)   NOT NULL,
  actualizado_por VARCHAR(200)  NULL,
  PRIMARY KEY (org_id, moneda),
  CONSTRAINT fk_tc_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historial de cada cambio de tipo de cambio (no se borra al modificar).
CREATE TABLE IF NOT EXISTS tipos_cambio_hist (
  id            BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
  org_id        VARCHAR(40)   NOT NULL,
  moneda        CHAR(3)       NOT NULL,
  valor         DECIMAL(20,6) NOT NULL,
  fecha         DATE          NOT NULL,
  fuente        VARCHAR(40)   NOT NULL,
  registrado    DATETIME(3)   NOT NULL,
  usuario_txt   VARCHAR(200)  NOT NULL,
  KEY ix_tch_org_moneda (org_id, moneda, registrado),
  CONSTRAINT fk_tch_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ajustes de la organización (JSON). Por ahora: días para avisar que un tipo de cambio quedó viejo.
CREATE TABLE IF NOT EXISTS org_ajustes (
  org_id        VARCHAR(40)   NOT NULL PRIMARY KEY,
  datos         TEXT          NOT NULL,
  actualizado   DATETIME(3)   NOT NULL,
  CONSTRAINT fk_oa_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Módulos que instaló cada organización. instalados = N significa que tiene los módulos 1 a N: se guarda un solo
-- número para que no pueda existir un módulo sin el anterior. Las organizaciones que ya existían antes de esta
-- tabla no tienen fila y conservan los cinco; las nuevas empiezan en 0.
CREATE TABLE IF NOT EXISTS org_modulos (
  org_id          VARCHAR(40)   NOT NULL PRIMARY KEY,
  instalados      INT           NOT NULL DEFAULT 0,
  actualizado     DATETIME(3)   NOT NULL,
  actualizado_por VARCHAR(200)  NULL,
  CONSTRAINT fk_om_org FOREIGN KEY (org_id) REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cuántas consultas hizo cada usuario a los agentes por día (tope de gasto). No guarda documentos ni respuestas.
CREATE TABLE IF NOT EXISTS agentes_uso (
  usuario_id    VARCHAR(40)   NOT NULL,
  dia           CHAR(10)      NOT NULL,
  n             INT           NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, dia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
