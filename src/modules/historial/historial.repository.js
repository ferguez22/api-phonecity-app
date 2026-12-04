const pool = require('../../config/db');

// SOLO SQL de la tabla linea_historial.

// Registra una foto del estado de la linea
async function log(lineaId, { fase, avisado, movil_en_tienda, flujo = null, subtipo = null, taller = null, proveedor_nombre = null, usuario_id = null }, conn = pool) {
  await conn.query(
    `INSERT INTO linea_historial (linea_id, fase, avisado, movil_en_tienda, flujo, subtipo, taller, proveedor_nombre, usuario_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [lineaId, fase, avisado, movil_en_tienda, flujo, subtipo, taller, proveedor_nombre, usuario_id],
  );
}

// Linea de tiempo completa de una linea (orden cronologico)
async function findByLineaId(lineaId) {
  const [rows] = await pool.query(
    'SELECT h.*, u.iniciales FROM linea_historial h ' +
      'LEFT JOIN usuario u ON u.id = h.usuario_id ' +
      'WHERE h.linea_id = ? ORDER BY h.fecha ASC, h.id ASC',
    [lineaId],
  );
  return rows;
}

module.exports = { log, findByLineaId };
