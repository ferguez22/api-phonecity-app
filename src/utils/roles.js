const NIVELES = { empleado: 1, admin: 2, maestro: 3 };

function nivel(rol) {
  return Object.hasOwn(NIVELES, rol) ? NIVELES[rol] : 0;
}

function tieneRol(usuario, rol) {
  const minimo = nivel(rol);
  return minimo > 0 && nivel(usuario && usuario.rol) >= minimo;
}

module.exports = { tieneRol };
