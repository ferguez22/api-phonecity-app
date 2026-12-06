const pool = require('../../config/db');
const AppError = require('../../utils/AppError');
const repo = require('./linea.repository');
const historialRepo = require('../historial/historial.repository');
const piezaService     = require('../pieza/pieza.service');
const clienteRepo = require('../cliente/cliente.repository');

const ALLOWED_FIELDS = [
  'tienda_id','flujo','fase','avisado','movil_en_tienda','modelo',
  'problema_o_pieza','notas','telefono_alternativo','codigo_dispositivo',
  'importe','tipo_cobro','fecha_entrada','fecha_pedido','fecha_recogida_prevista',
  'proveedor_id','taller','fecha_envio_taller','fecha_retorno_taller',
  'cliente_id','linea_origen_id','subtipo','fecha_ultimo_aviso',
];

const REQUIRED_ON_CREATE = ['tienda_id','flujo','fase'];

const FILTERABLE = [
  'fase','flujo','cliente_id','proveedor_id','tienda_id','taller',
  'tipo_cobro','movil_en_tienda','avisado','subtipo',
];

const BOOLEAN_FILTERS = ['movil_en_tienda','avisado'];

const SORT_EXPRESSIONS = {
  id:                      'l.id',
  fecha_entrada:           'l.fecha_entrada',
  fecha_recogida_prevista: 'l.fecha_recogida_prevista',
  fecha_ultimo_aviso:        'l.fecha_ultimo_aviso',
  dias_reparacion:         'DATEDIFF(CURDATE(), l.fecha_entrada)',
};

function pick(payload) {
  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (payload[key] !== undefined) out[key] = payload[key];
  }
  return out;
}

function buildFilters(query) {
  const filters = {};
  for (const key of FILTERABLE) {
    const value = query[key];
    if (value === undefined || value === '') continue;
    if (BOOLEAN_FILTERS.includes(key)) {
      filters[key] = value === 'true' || value === '1' ? 1 : 0;
    } else if (value === 'null') {
      filters[key] = null;
    } else {
      filters[key] = value;
    }
  }
  return filters;
}

function handleFkError(err) {
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    const msg = String(err.sqlMessage || '');
    if (msg.includes('fk_linea_cliente'))   return new AppError('El cliente indicado no existe', 400);
    if (msg.includes('fk_linea_proveedor')) return new AppError('El proveedor indicado no existe', 400);
    if (msg.includes('fk_linea_origen'))    return new AppError('La línea de origen no existe', 400);
    if (msg.includes('fk_linea_tienda'))    return new AppError('La tienda indicada no existe', 400);
    return new AppError('Referencia inválida (clave foránea)', 400);
  }
  return err;
}

function faltaCliente(clienteId) {
  return clienteId === undefined || clienteId === null || clienteId === '';
}

async function validarCliente(clienteId) {
  if (faltaCliente(clienteId)) throw new AppError('El cliente es obligatorio', 400);
  if (!(await clienteRepo.findById(clienteId))) throw new AppError('El cliente indicado no existe', 400);
}

async function list(query = {}) {
  let orderByExpr = SORT_EXPRESSIONS.id;
  if (query.orderBy !== undefined) {
    if (!SORT_EXPRESSIONS[query.orderBy]) {
      throw new AppError(`orderBy no válido. Permitidos: ${Object.keys(SORT_EXPRESSIONS).join(', ')}`, 400);
    }
    orderByExpr = SORT_EXPRESSIONS[query.orderBy];
  }
  const orderDir = String(query.order || '').toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  if (query.vista === 'moviles_en_tienda') {
    return repo.findMovilesEnTienda(orderByExpr, orderDir);
  }

  if (query.vista === 'temporizadores') {
    return repo.findTemporizadores('l.fecha_recogida_prevista', orderDir);
  }

  const filters = buildFilters(query);

  const incluirHistorial = query.incluir_historial === 'true' || query.incluir_historial === '1';
  if (incluirHistorial && filters.flujo) {
    const fases = query.fases_historial
      ? String(query.fases_historial).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    return repo.findAllConHistorial(filters, fases, orderByExpr, orderDir);
  }

  return repo.findAll(filters, orderByExpr, orderDir);
}

async function get(id) {
  const linea = await repo.findById(id);
  if (!linea) throw new AppError(`Línea ${id} no encontrada`, 404);
  return linea;
}

async function create(payload, usuarioId) {
  const data    = pick(payload);
  const missing = REQUIRED_ON_CREATE.filter(f => data[f] === undefined || data[f] === null);
  if (missing.length > 0) throw new AppError(`Campos obligatorios: ${missing.join(', ')}`, 400);
  await validarCliente(data.cliente_id);

  const piezas = Array.isArray(payload.piezas)
    ? payload.piezas
    : piezaService.desdeCamposAntiguos(data.problema_o_pieza, data.importe);
  piezaService.validar(piezas);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let id;
    try { id = await repo.create(data, conn); } catch (err) { throw handleFkError(err); }

    const calculados = await piezaService.reemplazar(id, piezas, conn);
    await repo.update(id, calculados, conn);

    const linea = await repo.findById(id, conn);
    await historialRepo.log(id, {
      fase: linea.fase, avisado: linea.avisado, movil_en_tienda: linea.movil_en_tienda,
      flujo: linea.flujo, subtipo: linea.subtipo, taller: linea.taller, proveedor_nombre: linea.proveedor_nombre,
      usuario_id: usuarioId,
    }, conn);
    await repo.registrarFlujo(id, linea.flujo, linea.fase, conn);

    await conn.commit();
    return linea;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

function cambianCamposAntiguos(data, previa) {
  const texto = (v) => String(v ?? '').trim();
  const cambiaTexto = data.problema_o_pieza !== undefined
    && texto(data.problema_o_pieza) !== texto(previa.problema_o_pieza);
  const cambiaImporte = data.importe !== undefined
    && piezaService.importeNormalizado(data.importe) !== piezaService.importeNormalizado(previa.importe);
  return cambiaTexto || cambiaImporte;
}

async function update(id, payload, usuarioId) {
  const data   = pick(payload);
  const traePiezas = Array.isArray(payload.piezas);
  if (Object.keys(data).length === 0 && !traePiezas) {
    throw new AppError('No hay campos válidos para actualizar', 400);
  }
  if ('cliente_id' in data && faltaCliente(data.cliente_id)) {
    throw new AppError('El cliente es obligatorio', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (!(await repo.lockById(id, conn))) throw new AppError(`Línea ${id} no encontrada`, 404);
    const previa = await repo.findById(id, conn);

    let cambios = data;
    if (traePiezas) {
      const calculados = await piezaService.reemplazar(id, payload.piezas, conn, previa.piezas);
      cambios = { ...data, ...calculados };
    } else if (cambianCamposAntiguos(data, previa)) {
      const piezas = piezaService.desdeCamposAntiguos(
        data.problema_o_pieza !== undefined ? data.problema_o_pieza : previa.problema_o_pieza,
        data.importe !== undefined ? data.importe : previa.importe,
      );
      await piezaService.reemplazar(id, piezas, conn, previa.piezas);
    }

    if (Object.keys(cambios).length > 0) {
      try { await repo.update(id, cambios, conn); } catch (err) { throw handleFkError(err); }
    }

    if (cambios.fase === 'pedido' && previa.fase !== 'pedido') {
      await repo.rellenarFechaPedido(id, conn);
    }

    const linea = await repo.findById(id, conn);
    const cambio =
      linea.fase !== previa.fase ||
      linea.avisado !== previa.avisado ||
      linea.movil_en_tienda !== previa.movil_en_tienda ||
      linea.flujo !== previa.flujo ||
      linea.subtipo !== previa.subtipo ||
      linea.taller !== previa.taller ||
      linea.proveedor_id !== previa.proveedor_id;
    if (cambio) {
      await historialRepo.log(id, {
        fase: linea.fase, avisado: linea.avisado, movil_en_tienda: linea.movil_en_tienda,
        flujo: linea.flujo, subtipo: linea.subtipo, taller: linea.taller, proveedor_nombre: linea.proveedor_nombre,
        usuario_id: usuarioId,
      }, conn);
      await repo.registrarFlujo(id, linea.flujo, linea.fase, conn);
    }

    await conn.commit();
    return { ...linea };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function remove(id) {
  await get(id);
  await repo.remove(id);
}

module.exports = { list, get, create, update, remove };
