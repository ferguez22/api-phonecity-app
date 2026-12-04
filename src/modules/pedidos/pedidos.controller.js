const asyncHandler = require('../../utils/asyncHandler');
const service = require('./pedidos.service');

const pendientes = asyncHandler(async (req, res) => {
  const data = await service.pendientes();
  res.json({ success: true, data, error: null });
});

const marcarPedido = asyncHandler(async (req, res) => {
  const data = await service.marcarPedido(req.body?.grupo, req.usuario.id);
  res.json({ success: true, data, error: null });
});

const historialDias = asyncHandler(async (req, res) => {
  const data = await service.historialDias(req.query);
  res.json({ success: true, data, error: null });
});

const historialDia = asyncHandler(async (req, res) => {
  const data = await service.historialDia(req.params.fecha);
  res.json({ success: true, data, error: null });
});

module.exports = { pendientes, marcarPedido, historialDias, historialDia };