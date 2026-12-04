const express = require('express');
const cors = require('cors');
const { frontendUrl } = require('./config/env');
const authRoutes = require('./modules/auth/auth.routes');
const lineaRoutes = require('./modules/linea/linea.routes');
const clienteRoutes = require('./modules/cliente/cliente.routes');
const protect = require('./middlewares/protect');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const { generalLimiter, loginLimiter } = require('./middlewares/rateLimit');
const exportRoutes = require('./modules/export/export.routes');
const importRoutes = require('./modules/import/import.routes');
const proveedorRoutes = require('./modules/proveedor/proveedor.routes'); 
const pedidosRoutes = require('./modules/pedidos/pedidos.routes');
const tallerRoutes = require('./modules/taller/taller.routes');
const notaRoutes = require('./modules/nota/nota.routes');
const modeloRoutes = require('./modules/modelo/modelo.routes');
const requireRole = require('./middlewares/requireRole');
const estadisticasRoutes = require('./modules/estadisticas/estadisticas.routes');
const auditoria = require('./middlewares/auditoria');

const app = express();

app.set('trust proxy', 1);

app.use(cors({ origin: frontendUrl, credentials: true }));
app.use(generalLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(auditoria);
app.use('/api/export', exportRoutes);
app.use('/api/import', importRoutes);
app.use('/api/proveedores', protect, proveedorRoutes);
app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' }, error: null });
});
app.use('/api/pedidos', protect, pedidosRoutes);
app.use('/api/taller', protect, tallerRoutes);

app.use('/api/auth', loginLimiter, authRoutes);
app.use('/api/lineas', protect, lineaRoutes);
app.use('/api/clientes', protect, clienteRoutes);
app.use('/api/notas', protect, notaRoutes);
app.use('/api/modelos', protect, requireRole('admin'), modeloRoutes);
app.use('/api/estadisticas', protect, requireRole('admin'), estadisticasRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;