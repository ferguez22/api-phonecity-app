SET @fr := (SELECT id FROM usuario WHERE nombre_usuario = 'phonecity');

ALTER TABLE usuario
  MODIFY rol ENUM('empleado','admin','maestro') NOT NULL DEFAULT 'empleado',
  ADD COLUMN nombre    VARCHAR(100) NULL DEFAULT NULL AFTER nombre_usuario,
  ADD COLUMN iniciales VARCHAR(3)   NULL DEFAULT NULL AFTER nombre;

UPDATE usuario
   SET nombre_usuario = 'fernando.rodriguez',
       nombre         = 'Fernando Rodriguez',
       iniciales      = 'FR',
       created_at     = created_at
 WHERE id = @fr;

ALTER TABLE usuario
  MODIFY nombre    VARCHAR(100) NOT NULL,
  MODIFY iniciales VARCHAR(3)   NOT NULL,
  ADD UNIQUE KEY uq_usuario_tienda_iniciales (tienda_id, iniciales);

ALTER TABLE linea_historial
  ADD COLUMN usuario_id INT(11) NULL DEFAULT NULL,
  ADD KEY idx_linea_historial_usuario (usuario_id),
  ADD CONSTRAINT fk_linea_historial_usuario FOREIGN KEY (usuario_id) REFERENCES usuario (id);

UPDATE linea_historial
   SET usuario_id = @fr,
       fecha      = fecha
 WHERE usuario_id IS NULL;

CREATE TABLE auditoria (
  id          INT(11)      NOT NULL AUTO_INCREMENT,
  tienda_id   INT(11)      NOT NULL,
  usuario_id  INT(11)      NOT NULL,
  metodo      VARCHAR(10)  NOT NULL,
  accion      VARCHAR(150) NOT NULL,
  ruta        VARCHAR(500) NOT NULL,
  entidad_id  INT(11)      NULL DEFAULT NULL,
  datos       JSON         NULL DEFAULT NULL,
  estado_http SMALLINT(6)  NOT NULL,
  fecha       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_auditoria_fecha (fecha),
  KEY idx_auditoria_usuario (usuario_id),
  KEY idx_auditoria_accion (accion),
  KEY idx_auditoria_accion_entidad (accion, entidad_id),
  CONSTRAINT fk_auditoria_usuario FOREIGN KEY (usuario_id) REFERENCES usuario (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
