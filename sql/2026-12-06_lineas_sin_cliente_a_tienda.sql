UPDATE linea l
  JOIN cliente c ON c.id = 6605 AND c.nombre = 'Tienda'
   SET l.cliente_id = c.id
 WHERE l.cliente_id IS NULL;

SELECT COUNT(*) AS lineas_sin_cliente
  FROM linea
 WHERE cliente_id IS NULL;
