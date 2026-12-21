/**
 * GASTOS - Backend en Google Apps Script
 *
 * Primer uso: en la barra superior del editor elige la función "configurar"
 * y haz clic en "Ejecutar". Crea las pestañas y genera el token secreto.
 *
 * El token NO se escribe en este archivo: vive en las propiedades del script.
 */

// Déjalo vacío si abriste Apps Script desde la hoja (Extensiones > Apps Script).
// Si el proyecto se creó aparte, escribe aquí el ID de la hoja solo dentro de
// Apps Script. No lo subas a GitHub.
const LIBRO_ID = '';

const HOJA_GASTOS = 'Gastos';
const HOJA_INGRESOS = 'Ingresos';
const HOJA_DEUDAS = 'Deudas';
const HOJA_BORRADOS = 'Borrados';
const HOJA_CATEGORIAS = 'Categorias';
const HOJA_CATEGORIAS_INGRESO = 'CategoriasIngreso';
const ZONA_HORARIA = 'America/Bogota';

// Sube este número si cambian las pestañas: la hoja se ajusta sola en la
// siguiente sincronización.
const VERSION_HOJA = '4';

const FORMATO_FECHA_HORA = 'yyyy-mm-dd hh:mm:ss';
const FORMATO_FECHA = 'yyyy-mm-dd';
const FORMATO_PESOS = '#,##0';

// "formatos" usa el número de columna, empezando en 1.
// La columna Tipo ya no se usa: se deja para no perder datos ni mover las demás.
const TABLAS = [
  {
    hoja: HOJA_GASTOS,
    columnas: ['ID', 'FechaRegistro', 'FechaGasto', 'Monto', 'Categoria', 'Descripcion',
      'MedioPago', 'Tipo', 'RegistradoPor', 'Movimiento', 'DeudaID', 'Interes'],
    formatos: { 2: FORMATO_FECHA_HORA, 3: FORMATO_FECHA, 4: FORMATO_PESOS, 12: FORMATO_PESOS }
  },
  {
    hoja: HOJA_INGRESOS,
    columnas: ['ID', 'FechaRegistro', 'FechaIngreso', 'Monto', 'Categoria', 'Descripcion',
      'RegistradoPor'],
    formatos: { 2: FORMATO_FECHA_HORA, 3: FORMATO_FECHA, 4: FORMATO_PESOS }
  },
  {
    hoja: HOJA_DEUDAS,
    columnas: ['ID', 'FechaRegistro', 'FechaInicio', 'SaldoInicial', 'Nombre', 'Clase',
      'TasaEA', 'PlazoMeses', 'RegistradoPor'],
    formatos: { 2: FORMATO_FECHA_HORA, 3: FORMATO_FECHA, 4: FORMATO_PESOS, 7: '0.00', 8: '0' }
  },
  {
    // Registro de lo que se borra desde la app. La app no puede quitar nada de aquí.
    hoja: HOJA_BORRADOS,
    columnas: ['ID', 'FechaBorrado', 'BorradoPor', 'Clase', 'Fecha', 'Monto', 'Categoria',
      'Descripcion', 'MedioPago', 'Tipo', 'RegistradoPor', 'DeudaID', 'Interes', 'TasaEA',
      'PlazoMeses'],
    formatos: { 2: FORMATO_FECHA_HORA, 5: FORMATO_FECHA, 6: FORMATO_PESOS, 13: FORMATO_PESOS,
      14: '0.00', 15: '0' }
  },
  {
    hoja: HOJA_CATEGORIAS,
    columnas: ['Categoria'],
    formatos: {},
    iniciales: ['Comida', 'Transporte', 'Hogar', 'Servicios', 'Salud', 'Entretenimiento',
      'Mascotas', 'Otros']
  },
  {
    hoja: HOJA_CATEGORIAS_INGRESO,
    columnas: ['Categoria'],
    formatos: {},
    iniciales: ['Salario', 'Pago variable']
  }
];

const CATEGORIA_ABONO = 'Deudas';
const MEDIOS_ABONO = ['Tarjeta crédito', 'Nequi'];
const CLASES_DEUDA = ['Tarjeta', 'Crédito'];

const MEDIOS_PAGO = ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito',
  'Nequi', 'Daviplata', 'PSE'];

const MONTO_MAXIMO = 999999999;

// 8 o más dígitos, aunque estén separados por espacios o guiones.
const NUMERO_SENSIBLE = /\d(?:[\s\-–—]*\d){7,}/;


/* ============ CONFIGURACIÓN (se ejecuta a mano) ============ */

function configurar() {
  const libro = LIBRO_ID ? SpreadsheetApp.openById(LIBRO_ID) : SpreadsheetApp.getActiveSpreadsheet();
  const propiedades = PropertiesService.getScriptProperties();

  libro.setSpreadsheetTimeZone(ZONA_HORARIA);
  propiedades.setProperty('HOJA_ID', libro.getId());
  preparar_(libro, propiedades);

  if (!propiedades.getProperty('TOKEN')) {
    propiedades.setProperty('TOKEN', generarToken_());
  }
  Logger.log('Listo. Tu token secreto es: ' + propiedades.getProperty('TOKEN'));
}

/** Crea o actualiza las pestañas. No borra datos y se puede repetir. */
function preparar_(libro, propiedades) {
  TABLAS.forEach(function (t) {
    const hoja = libro.getSheetByName(t.hoja) || libro.insertSheet(t.hoja);
    hoja.getRange(1, 1, 1, t.columnas.length).setValues([t.columnas]).setFontWeight('bold');
    hoja.setFrozenRows(1);
    Object.keys(t.formatos).forEach(function (columna) {
      hoja.getRange(2, Number(columna), hoja.getMaxRows() - 1, 1)
        .setNumberFormat(t.formatos[columna]);
    });
    if (t.iniciales && hoja.getLastRow() === 1) {
      hoja.getRange(2, 1, t.iniciales.length, 1)
        .setValues(t.iniciales.map(function (c) { return [c]; }));
    }
  });

  // Los gastos de la primera versión no tenían Movimiento, DeudaID ni Interes.
  const gastos = libro.getSheetByName(HOJA_GASTOS);
  const total = gastos.getLastRow() - 1;
  if (total > 0) {
    const rango = gastos.getRange(2, 10, total, 3);
    rango.setValues(rango.getValues().map(function (f) {
      return f[0] === '' ? ['Gasto', '', 0] : [f[0], texto_(f[1]), f[2]];
    }));
    // Los abonos usan la categoría "Deudas" y no llevan Tipo.
    rango.getValues().forEach(function (f, i) {
      if (f[0] !== 'Abono') return;
      gastos.getRange(i + 2, 5, 1, 1).setValues([[texto_(CATEGORIA_ABONO)]]);
      gastos.getRange(i + 2, 8, 1, 1).setValues([['']]);
    });
  }
  propiedades.setProperty('VERSION_HOJA', VERSION_HOJA);
}

/** Úsala solo si el token se filtró: invalida el anterior en ambos celulares. */
function cambiarToken() {
  const token = generarToken_();
  PropertiesService.getScriptProperties().setProperty('TOKEN', token);
  Logger.log('Tu token nuevo es: ' + token);
}

function generarToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}


/* ============ APLICACIÓN WEB ============ */

/** Permite comprobar desde el navegador que la publicación funciona. */
function doGet() {
  return ContentService.createTextOutput('El servicio de Gastos está activo.');
}

/**
 * Recibe { token, operaciones: [...] }. Aplica las operaciones en orden y
 * devuelve el resultado de cada una junto con los datos actualizados.
 */
function doPost(e) {
  try {
    const propiedades = PropertiesService.getScriptProperties();
    const guardadas = propiedades.getProperties();
    const token = guardadas.TOKEN;
    const hojaId = guardadas.HOJA_ID;
    if (!token || !hojaId) {
      return responder_({ ok: false, codigo: 'config', error: 'Falta ejecutar la función configurar.' });
    }

    let peticion;
    try {
      peticion = JSON.parse(e.postData.contents);
    } catch (err) {
      return responder_({ ok: false, codigo: 'formato', error: 'La petición no es válida.' });
    }
    if (!peticion || peticion.token !== token) {
      return responder_({ ok: false, codigo: 'token', error: 'El token no es correcto.' });
    }

    const bloqueo = LockService.getScriptLock();
    bloqueo.waitLock(20000); // Evita choques si ambos celulares escriben a la vez.
    try {
      const libro = SpreadsheetApp.openById(hojaId);
      if (guardadas.VERSION_HOJA !== VERSION_HOJA) preparar_(libro, propiedades);
      const operaciones = Array.isArray(peticion.operaciones) ? peticion.operaciones : [];
      const resultados = operaciones.map(function (op) { return aplicar_(libro, op); });
      SpreadsheetApp.flush();
      return responder_({
        ok: true,
        resultados: resultados,
        gastos: leerGastos_(libro),
        ingresos: leerIngresos_(libro),
        deudas: leerDeudas_(libro),
        borrados: leerBorrados_(libro),
        categorias: leerCategorias_(libro, HOJA_CATEGORIAS),
        categoriasIngreso: leerCategorias_(libro, HOJA_CATEGORIAS_INGRESO)
      });
    } finally {
      bloqueo.releaseLock();
    }
  } catch (err) {
    console.error(err);
    return responder_({ ok: false, codigo: 'interno', error: 'Error en el servidor. Intenta de nuevo.' });
  }
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}


/* ============ OPERACIONES ============ */

// Todas se pueden repetir sin duplicar datos: el celular reintenta
// cuando no alcanza a recibir la respuesta.
function aplicar_(libro, op) {
  op = op || {};
  let error;
  switch (op.accion) {
    case 'crear': error = crearGasto_(libro, op.gasto); break;
    case 'editar': error = editarGasto_(libro, op.gasto); break;
    case 'borrar': error = borrarRegistro_(libro, HOJA_GASTOS, op); break;
    case 'ingCrear': error = crearIngreso_(libro, op.ingreso); break;
    case 'ingEditar': error = editarIngreso_(libro, op.ingreso); break;
    case 'ingBorrar': error = borrarRegistro_(libro, HOJA_INGRESOS, op); break;
    case 'deuCrear': error = crearDeuda_(libro, op.deuda); break;
    case 'deuEditar': error = editarDeuda_(libro, op.deuda); break;
    case 'deuBorrar': error = borrarRegistro_(libro, HOJA_DEUDAS, op); break;
    case 'catCrear': error = crearCategoria_(libro, op.grupo, op.nombre); break;
    case 'catRenombrar': error = renombrarCategoria_(libro, op.grupo, op.de, op.a); break;
    case 'catBorrar': error = borrarCategoria_(libro, op.grupo, op.nombre); break;
    default: error = 'Operación desconocida.';
  }
  return error ? { opId: op.opId, ok: false, error: error } : { opId: op.opId, ok: true };
}

/* Las filas nuevas empiezan igual en todas las tablas: ID y la fecha y hora del registro. */
function agregarFila_(libro, nombreHoja, dato, resto) {
  const hoja = libro.getSheetByName(nombreHoja);
  if (buscarFila_(hoja, dato.id)) return ''; // Ya se había guardado.
  // Un reintento tardío no debe revivir algo que ya se borró.
  if (nombreHoja !== HOJA_BORRADOS &&
      buscarFila_(libro.getSheetByName(HOJA_BORRADOS), dato.id)) return '';

  const registro = new Date(dato.fechaRegistro);
  const valores = [texto_(dato.id), isNaN(registro.getTime()) ? new Date() : registro].concat(resto);
  const fila = hoja.getLastRow() + 1;
  asegurarFila_(hoja, fila);
  hoja.getRange(fila, 1, 1, valores.length).setValues([valores]);
  return '';
}

/** Copia la fila en Borrados, con quién la borró, y después la quita de su tabla. */
function borrarRegistro_(libro, nombreHoja, op) {
  const hoja = libro.getSheetByName(nombreHoja);
  const fila = buscarFila_(hoja, op.id);
  if (!fila) return '';

  const tabla = TABLAS.filter(function (t) { return t.hoja === nombreHoja; })[0];
  const f = {};
  hoja.getRange(fila, 1, 1, tabla.columnas.length).getValues()[0]
    .forEach(function (valor, i) { f[tabla.columnas[i]] = valor; });
  const deuda = nombreHoja === HOJA_DEUDAS;
  const clase = deuda ? 'Deuda' : nombreHoja === HOJA_INGRESOS ? 'Ingreso' : f.Movimiento;
  const quien = validarTexto_(op.borradoPor, 'El alias', 20, true) ? 'Sin alias' : op.borradoPor;
  const numero = function (v) { return v === undefined ? '' : v; };

  // Primero el registro: si algo falla a la mitad, el reintento termina de borrar.
  agregarFila_(libro, HOJA_BORRADOS, { id: f.ID, fechaRegistro: op.fechaBorrado }, [
    texto_(quien), texto_(clase),
    deuda ? f.FechaInicio : nombreHoja === HOJA_INGRESOS ? f.FechaIngreso : f.FechaGasto,
    deuda ? f.SaldoInicial : f.Monto,
    texto_(deuda ? f.Clase : f.Categoria), texto_(deuda ? f.Nombre : f.Descripcion),
    texto_(f.MedioPago), texto_(f.Tipo), texto_(f.RegistradoPor), texto_(f.DeudaID),
    numero(f.Interes), numero(f.TasaEA), numero(f.PlazoMeses)
  ]);
  borrarFila_(hoja, fila);
  return '';
}

function valoresGasto_(g) {
  const abono = g.movimiento === 'Abono';
  return [
    aFecha_(g.fechaGasto), g.monto, texto_(abono ? CATEGORIA_ABONO : g.categoria),
    texto_(g.descripcion), texto_(g.medioPago)
  ];
}

function valoresDeuda_(g) {
  return [g.movimiento === 'Abono' ? 'Abono' : 'Gasto', texto_(g.deudaId), g.interes || 0];
}

function crearGasto_(libro, g) {
  const error = validarGasto_(g) || validarAlias_(g);
  if (error) return error;
  return agregarFila_(libro, HOJA_GASTOS, g,
    valoresGasto_(g).concat(['', texto_(g.registradoPor)], valoresDeuda_(g)));
}

/** Al editar se conservan ID, FechaRegistro y RegistradoPor originales. */
function editarGasto_(libro, g) {
  const error = validarGasto_(g);
  if (error) return error;
  const hoja = libro.getSheetByName(HOJA_GASTOS);
  const fila = buscarFila_(hoja, g.id);
  if (!fila) return 'Ese gasto ya había sido borrado.';
  hoja.getRange(fila, 3, 1, 5).setValues([valoresGasto_(g)]);
  hoja.getRange(fila, 10, 1, 3).setValues([valoresDeuda_(g)]);
  return '';
}

function crearIngreso_(libro, i) {
  const error = validarIngreso_(i) || validarAlias_(i);
  if (error) return error;
  return agregarFila_(libro, HOJA_INGRESOS, i, [
    aFecha_(i.fechaIngreso), i.monto, texto_(i.categoria), texto_(i.descripcion),
    texto_(i.registradoPor)
  ]);
}

function editarIngreso_(libro, i) {
  const error = validarIngreso_(i);
  if (error) return error;
  const hoja = libro.getSheetByName(HOJA_INGRESOS);
  const fila = buscarFila_(hoja, i.id);
  if (!fila) return 'Ese ingreso ya había sido borrado.';
  hoja.getRange(fila, 3, 1, 4).setValues([[
    aFecha_(i.fechaIngreso), i.monto, texto_(i.categoria), texto_(i.descripcion)
  ]]);
  return '';
}

function crearDeuda_(libro, d) {
  const error = validarDeuda_(d) || validarAlias_(d);
  if (error) return error;
  return agregarFila_(libro, HOJA_DEUDAS, d, [
    aFecha_(d.fechaInicio), d.saldoInicial, texto_(d.nombre), texto_(d.clase), d.tasaEA,
    d.plazoMeses, texto_(d.registradoPor)
  ]);
}

function editarDeuda_(libro, d) {
  const error = validarDeuda_(d);
  if (error) return error;
  const hoja = libro.getSheetByName(HOJA_DEUDAS);
  const fila = buscarFila_(hoja, d.id);
  if (!fila) return 'Esa deuda ya había sido borrada.';
  hoja.getRange(fila, 3, 1, 6).setValues([[
    aFecha_(d.fechaInicio), d.saldoInicial, texto_(d.nombre), texto_(d.clase), d.tasaEA,
    d.plazoMeses
  ]]);
  return '';
}

/** En Gastos y en Ingresos la categoría está en la columna 5. */
function grupo_(grupo) {
  return grupo === 'ingreso'
    ? { categorias: HOJA_CATEGORIAS_INGRESO, movimientos: HOJA_INGRESOS }
    : { categorias: HOJA_CATEGORIAS, movimientos: HOJA_GASTOS };
}

function crearCategoria_(libro, grupo, nombre) {
  const error = validarCategoria_(nombre);
  if (error) return error;
  const hojas = grupo_(grupo);
  if (indiceCategoria_(leerCategorias_(libro, hojas.categorias), nombre) >= 0) return '';

  const hoja = libro.getSheetByName(hojas.categorias);
  const fila = hoja.getLastRow() + 1;
  asegurarFila_(hoja, fila);
  hoja.getRange(fila, 1, 1, 1).setValues([[texto_(nombre)]]);
  return '';
}

/** Renombra la categoría y también los movimientos anteriores que la usan. */
function renombrarCategoria_(libro, grupo, de, a) {
  const error = validarCategoria_(a);
  if (error) return error;

  const hojas = grupo_(grupo);
  const lista = leerCategorias_(libro, hojas.categorias);
  const origen = indiceCategoria_(lista, de);
  const destino = indiceCategoria_(lista, a);
  if (origen < 0) return destino >= 0 ? '' : 'Esa categoría ya no existe.';
  if (destino >= 0 && destino !== origen) return 'Ya existe una categoría con ese nombre.';

  // Primero los movimientos: si algo falla a la mitad, el reintento lo completa.
  const movimientos = libro.getSheetByName(hojas.movimientos);
  const total = movimientos.getLastRow() - 1;
  if (total > 0) {
    const rango = movimientos.getRange(2, 5, total, 1);
    const valores = rango.getValues();
    rango.setValues(valores.map(function (v) {
      return [texto_(String(v[0]) === lista[origen] ? a : v[0])];
    }));
  }

  const hoja = libro.getSheetByName(hojas.categorias);
  hoja.getRange(filaCategoria_(hoja, lista[origen]), 1, 1, 1).setValues([[texto_(a)]]);
  return '';
}

/** Los movimientos anteriores conservan el nombre de la categoría borrada. */
function borrarCategoria_(libro, grupo, nombre) {
  const hojas = grupo_(grupo);
  const lista = leerCategorias_(libro, hojas.categorias);
  const indice = indiceCategoria_(lista, nombre);
  if (indice < 0) return '';
  if (lista.length === 1) return 'Debe quedar al menos una categoría.';
  const hoja = libro.getSheetByName(hojas.categorias);
  borrarFila_(hoja, filaCategoria_(hoja, lista[indice]));
  return '';
}


/* ============ VALIDACIÓN ============ */

function validarGasto_(g) {
  if (!g || typeof g !== 'object') return 'Faltan los datos del gasto.';
  const abono = g.movimiento === 'Abono';
  const interes = g.interes === undefined ? 0 : g.interes;
  if (g.movimiento !== undefined && !abono && g.movimiento !== 'Gasto') return 'El movimiento no es válido.';
  if (g.deudaId ? !idValido_(g.deudaId) : abono) return 'Elige una deuda.';
  if (!abono && g.deudaId && g.medioPago !== 'Tarjeta crédito') {
    return 'Solo una compra con tarjeta de crédito puede sumar a una deuda.';
  }
  if (!montoValido_(interes, 0) || interes > (abono ? g.monto : 0)) return 'El interés no es válido.';
  if ((abono ? MEDIOS_ABONO : MEDIOS_PAGO).indexOf(g.medioPago) < 0) return 'El medio de pago no es válido.';
  return validarBase_(g, g.fechaGasto) ||
    (abono ? '' : validarCategoria_(g.categoria)) ||
    validarTexto_(g.descripcion, 'La descripción', 120, false);
}

function validarIngreso_(i) {
  if (!i || typeof i !== 'object') return 'Faltan los datos del ingreso.';
  return validarBase_(i, i.fechaIngreso) ||
    validarCategoria_(i.categoria) ||
    validarTexto_(i.descripcion, 'La descripción', 120, false);
}

function validarDeuda_(d) {
  if (!d || typeof d !== 'object') return 'Faltan los datos de la deuda.';
  if (!idValido_(d.id)) return 'El ID no es válido.';
  if (!fechaValida_(d.fechaInicio)) return 'La fecha no es válida.';
  if (!montoValido_(d.saldoInicial, 0)) return 'El saldo no es válido.';
  if (typeof d.tasaEA !== 'number' || !(d.tasaEA >= 0 && d.tasaEA <= 200)) return 'El interés no es válido.';
  if (!montoValido_(d.plazoMeses, 1) || d.plazoMeses > 480) return 'El plazo no es válido.';
  if (CLASES_DEUDA.indexOf(d.clase) < 0) return 'La clase de deuda no es válida.';
  return validarTexto_(d.nombre, 'El nombre', 30, true);
}

function validarBase_(dato, fecha) {
  if (!idValido_(dato.id)) return 'El ID no es válido.';
  if (!fechaValida_(fecha)) return 'La fecha no es válida.';
  if (!montoValido_(dato.monto, 1)) return 'El monto no es válido.';
  return '';
}

function validarAlias_(dato) {
  return validarTexto_(dato.registradoPor, 'El alias', 20, true);
}

function validarCategoria_(nombre) {
  const error = validarTexto_(nombre, 'La categoría', 30, true);
  if (error) return error;
  return nombre.trim().toLowerCase() === CATEGORIA_ABONO.toLowerCase()
    ? 'Ese nombre está reservado para los abonos a deudas.' : '';
}

function idValido_(id) {
  return /^[A-Za-z0-9-]{8,64}$/.test(String(id || ''));
}

function montoValido_(valor, minimo) {
  return typeof valor === 'number' && valor % 1 === 0 && valor >= minimo && valor <= MONTO_MAXIMO;
}

function validarTexto_(valor, campo, maximo, obligatorio) {
  if (typeof valor !== 'string') return campo + ' no es válida o está vacía.';
  if (obligatorio && !valor.trim()) return campo + ' es obligatorio.';
  if (valor.length > maximo) return campo + ' supera ' + maximo + ' caracteres.';
  if (NUMERO_SENSIBLE.test(valor)) {
    return 'No escribas números de tarjetas, cuentas, celulares o documentos.';
  }
  return '';
}

function fechaValida_(valor) {
  const p = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(String(valor || ''));
  if (!p) return false;
  const d = new Date(Date.UTC(+p[1], +p[2] - 1, +p[3]));
  return d.getUTCMonth() === +p[2] - 1 && d.getUTCDate() === +p[3];
}


/* ============ HOJA ============ */

// El apóstrofo inicial le indica a Sheets que es texto. Así una descripción
// como "=SUMA(1)" o "12/5" no se convierte en fórmula ni en fecha.
function texto_(valor) {
  const t = String(valor === null || valor === undefined ? '' : valor).trim();
  return t ? "'" + t : '';
}

function aFecha_(valor) {
  return Utilities.parseDate(valor, ZONA_HORARIA, 'yyyy-MM-dd');
}

function buscarFila_(hoja, id) {
  const total = hoja.getLastRow() - 1;
  if (total < 1) return 0;
  const ids = hoja.getRange(2, 1, total, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return 0;
}

function asegurarFila_(hoja, fila) {
  const maximo = hoja.getMaxRows();
  if (fila > maximo) hoja.insertRowsAfter(maximo, 200);
}

function borrarFila_(hoja, fila) {
  asegurarFila_(hoja, 3); // Sheets no permite borrar la última fila no inmovilizada.
  hoja.deleteRow(fila);
}

function leerFilas_(libro, nombreHoja, columnas) {
  const hoja = libro.getSheetByName(nombreHoja);
  const total = hoja.getLastRow() - 1;
  if (total < 1) return [];
  return hoja.getRange(2, 1, total, columnas).getValues()
    .filter(function (f) { return f[0] !== ''; });
}

function fechaHoraTexto_(valor) {
  return valor instanceof Date ? valor.toISOString() : String(valor);
}

function fechaTexto_(valor) {
  return valor instanceof Date
    ? Utilities.formatDate(valor, ZONA_HORARIA, 'yyyy-MM-dd') : String(valor);
}

function leerGastos_(libro) {
  return leerFilas_(libro, HOJA_GASTOS, 12).map(function (f) {
    return {
      id: String(f[0]),
      fechaRegistro: fechaHoraTexto_(f[1]),
      fechaGasto: fechaTexto_(f[2]),
      monto: Number(f[3]) || 0,
      categoria: String(f[4]),
      descripcion: String(f[5]),
      medioPago: String(f[6]),
      registradoPor: String(f[8]),
      movimiento: f[9] === 'Abono' ? 'Abono' : 'Gasto',
      deudaId: String(f[10]),
      interes: Number(f[11]) || 0
    };
  });
}

function leerIngresos_(libro) {
  return leerFilas_(libro, HOJA_INGRESOS, 7).map(function (f) {
    return {
      id: String(f[0]),
      fechaRegistro: fechaHoraTexto_(f[1]),
      fechaIngreso: fechaTexto_(f[2]),
      monto: Number(f[3]) || 0,
      categoria: String(f[4]),
      descripcion: String(f[5]),
      registradoPor: String(f[6])
    };
  });
}

function leerDeudas_(libro) {
  return leerFilas_(libro, HOJA_DEUDAS, 9).map(function (f) {
    return {
      id: String(f[0]),
      fechaRegistro: fechaHoraTexto_(f[1]),
      fechaInicio: fechaTexto_(f[2]),
      saldoInicial: Number(f[3]) || 0,
      nombre: String(f[4]),
      clase: String(f[5]),
      tasaEA: Number(f[6]) || 0,
      plazoMeses: Number(f[7]) || 1,
      registradoPor: String(f[8])
    };
  });
}

function leerBorrados_(libro) {
  return leerFilas_(libro, HOJA_BORRADOS, 11).map(function (f) {
    return {
      id: String(f[0]),
      fechaBorrado: fechaHoraTexto_(f[1]),
      borradoPor: String(f[2]),
      clase: String(f[3]),
      fecha: fechaTexto_(f[4]),
      monto: Number(f[5]) || 0,
      categoria: String(f[6]),
      descripcion: String(f[7]),
      registradoPor: String(f[10])
    };
  });
}

function leerCategorias_(libro, nombreHoja) {
  return leerFilas_(libro, nombreHoja, 1).map(function (f) { return String(f[0]); });
}

function indiceCategoria_(lista, nombre) {
  const buscada = String(nombre).trim().toLowerCase();
  return lista.findIndex(function (c) { return c.toLowerCase() === buscada; });
}

function filaCategoria_(hoja, nombre) {
  const valores = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  return valores.findIndex(function (f) { return String(f[0]) === nombre; }) + 2;
}
