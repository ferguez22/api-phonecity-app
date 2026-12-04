const AppError = require('../utils/AppError');
const { tieneRol } = require('../utils/roles');

const requireRole = (...roles) => (req, res, next) => {
  if (!req.usuario) {
    return next(new AppError('Token no proporcionado', 401));
  }
  if (!roles.some((rol) => tieneRol(req.usuario, rol))) {
    return next(new AppError('No tienes permiso para esta acción', 403));
  }
  next();
};

module.exports = requireRole;
