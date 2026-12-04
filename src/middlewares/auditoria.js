const repo = require('../modules/auditoria/auditoria.repository');

const METODOS_LECTURA = ['GET', 'HEAD', 'OPTIONS'];
const RUTAS_EXCLUIDAS = ['/api/auth/login'];
const CLAVE_SENSIBLE = /pass|token|secret|hash|authorization|cookie/i;
const INT_MAX = 2147483647;

function rutaNormalizada(url) {
  return url.split('?')[0].toLowerCase().replace(/\/+$/, '');
}

function tapar(valor) {
  if (Array.isArray(valor)) return valor.map(tapar);
  if (valor && typeof valor === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(valor)) {
      out[k] = CLAVE_SENSIBLE.test(k) ? '***' : tapar(v);
    }
    return out;
  }
  return valor;
}

function accionDe(req) {
  const patron = req.route && req.route.path !== '/' ? req.route.path : '';
  return `${req.method} ${req.baseUrl}${patron}`.slice(0, 150);
}

function entidadDe(params) {
  if (!params) return null;
  const n = Number(params.id ?? params.lote);
  return Number.isInteger(n) && n > 0 && n <= INT_MAX ? n : null;
}

function afectadosDe(respuesta) {
  const data = respuesta && respuesta.data;
  if (!data || typeof data !== 'object') return null;
  const out = {};
  for (const k of ['id', 'ids', 'lote']) {
    if (data[k] !== undefined) out[k] = data[k];
  }
  return Object.keys(out).length > 0 ? out : null;
}

function construir(req, res, respuesta) {
  const datos = {};
  if (req.body && Object.keys(req.body).length > 0) datos.body = tapar(req.body);
  const afectados = afectadosDe(respuesta);
  if (afectados) datos.afectados = afectados;
  if (req.file) datos.archivo = { nombre: req.file.originalname, tamano: req.file.size };

  return {
    tiendaId: req.usuario.tienda_id,
    usuarioId: req.usuario.id,
    metodo: req.method,
    accion: accionDe(req),
    ruta: req.originalUrl.slice(0, 500),
    entidadId: entidadDe(req.params),
    datos: Object.keys(datos).length > 0 ? JSON.stringify(datos) : null,
    estadoHttp: res.statusCode,
  };
}

const auditoria = (req, res, next) => {
  if (METODOS_LECTURA.includes(req.method)) return next();
  if (RUTAS_EXCLUIDAS.includes(rutaNormalizada(req.originalUrl))) return next();

  let respuesta;
  const json = res.json.bind(res);
  res.json = (cuerpo) => {
    respuesta = cuerpo;
    return json(cuerpo);
  };

  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300 || !req.usuario) return;
    Promise.resolve()
      .then(() => repo.insert(construir(req, res, respuesta)))
      .catch((err) => console.error('ERROR - auditoria:', err.message));
  });

  next();
};

module.exports = auditoria;
