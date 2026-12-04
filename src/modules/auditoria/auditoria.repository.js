const pool = require('../../config/db');

async function insert({ tiendaId, usuarioId, metodo, accion, ruta, entidadId, datos, estadoHttp }) {
  await pool.query(
    `INSERT INTO auditoria (tienda_id, usuario_id, metodo, accion, ruta, entidad_id, datos, estado_http)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [tiendaId, usuarioId, metodo, accion, ruta, entidadId, datos, estadoHttp],
  );
}

module.exports = { insert };
