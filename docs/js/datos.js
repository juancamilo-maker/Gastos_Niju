// Datos en el celular y sincronización con la hoja.
//
// "servidor" es la última copia recibida de la hoja. "cola" son los cambios
// que faltan por enviar. La pantalla muestra la copia con la cola aplicada.

const Datos = {
  estado: 'listo', // listo | enviando | sin-conexion | error
  mensaje: '',
  alCambiar: () => {},
  alRechazar: () => {},

  leer(clave, defecto) {
    try {
      const valor = JSON.parse(localStorage.getItem('gastos.' + clave));
      return valor === null ? defecto : valor;
    } catch {
      return defecto;
    }
  },
  guardar(clave, valor) {
    localStorage.setItem('gastos.' + clave, JSON.stringify(valor));
  },

  get config() { return Datos.leer('config', null); },
  set config(valor) { Datos.guardar('config', valor); },
  get cola() { return Datos.leer('cola', []); },

  /** Todos los datos con los cambios pendientes ya aplicados. */
  vista() {
    const copia = {
      gastos: [], ingresos: [], deudas: [], borrados: [],
      categorias: CATEGORIAS_INICIALES, categoriasIngreso: CATEGORIAS_INGRESO_INICIALES,
      ...Datos.leer('servidor', {})
    };
    const mapa = (lista) => new Map(lista.map((x) => [x.id, x]));
    const gastos = mapa(copia.gastos.map((g) => ({ movimiento: 'Gasto', deudaId: '', interes: 0, ...g })));
    const ingresos = mapa(copia.ingresos);
    const deudas = mapa(copia.deudas);
    const borrados = mapa(copia.borrados || []);
    const listas = { gasto: copia.categorias.slice(), ingreso: copia.categoriasIngreso.slice() };
    const igual = (a, b) => a.toLowerCase() === b.toLowerCase();

    const crear = (en, dato) => {
      if (!en.has(dato.id)) en.set(dato.id, { ...dato, pendiente: true });
    };
    const editar = (en, dato) => {
      if (en.has(dato.id)) en.set(dato.id, { ...en.get(dato.id), ...dato, pendiente: true });
    };
    // Deja el registro de quién borró, igual que lo hará la hoja.
    const borrar = (en, op, clase) => {
      const m = en.get(op.id);
      if (!m) return;
      en.delete(op.id);
      borrados.set(op.id, {
        id: op.id, fechaBorrado: op.fechaBorrado || m.fechaRegistro, borradoPor: op.borradoPor || 'Sin alias',
        clase: clase || m.movimiento, fecha: m.fechaGasto || m.fechaIngreso || m.fechaInicio,
        monto: clase === 'Deuda' ? m.saldoInicial : m.monto,
        categoria: clase === 'Deuda' ? m.clase : m.categoria,
        descripcion: clase === 'Deuda' ? m.nombre : m.descripcion,
        registradoPor: m.registradoPor, pendiente: true
      });
    };
    const acciones = {
      crear: (op) => crear(gastos, op.gasto),
      editar: (op) => editar(gastos, op.gasto),
      borrar: (op) => borrar(gastos, op),
      ingCrear: (op) => crear(ingresos, op.ingreso),
      ingEditar: (op) => editar(ingresos, op.ingreso),
      ingBorrar: (op) => borrar(ingresos, op, 'Ingreso'),
      deuCrear: (op) => crear(deudas, op.deuda),
      deuEditar: (op) => editar(deudas, op.deuda),
      deuBorrar: (op) => borrar(deudas, op, 'Deuda'),
      catCrear(op, grupo) {
        if (!listas[grupo].some((c) => igual(c, op.nombre))) listas[grupo].push(op.nombre);
      },
      catRenombrar(op, grupo) {
        listas[grupo] = listas[grupo].map((c) => (igual(c, op.de) ? op.a : c));
        const movimientos = grupo === 'ingreso' ? ingresos : gastos;
        movimientos.forEach((m, id) => {
          if (m.categoria === op.de) movimientos.set(id, { ...m, categoria: op.a });
        });
      },
      catBorrar(op, grupo) {
        listas[grupo] = listas[grupo].filter((c) => !igual(c, op.nombre));
      }
    };
    for (const op of Datos.cola) acciones[op.accion](op, op.grupo || 'gasto');

    return {
      gastos: [...gastos.values()],
      ingresos: [...ingresos.values()],
      deudas: [...deudas.values()].sort((a, b) => a.fechaRegistro.localeCompare(b.fechaRegistro)),
      borrados: [...borrados.values()],
      categorias: listas.gasto,
      categoriasIngreso: listas.ingreso
    };
  },

  /** Guarda el cambio en el celular y luego intenta enviarlo. */
  encolar(op) {
    const cola = Datos.cola;
    cola.push({ ...op, opId: crypto.randomUUID() });
    Datos.guardar('cola', cola);
    Datos.alCambiar();
    Datos.sincronizar();
  },

  cambiarEstado(estado, mensaje = '') {
    Datos.estado = estado;
    Datos.mensaje = mensaje;
    Datos.alCambiar();
  },

  async sincronizar() {
    const config = Datos.config;
    if (!config || Datos.estado === 'enviando') return;
    if (!navigator.onLine) {
      Datos.cambiarEstado('sin-conexion', 'Sin internet. Los cambios quedan guardados en este celular.');
      return;
    }

    const enviadas = Datos.cola;
    Datos.cambiarEstado('enviando');

    let respuesta;
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 45000);
    try {
      const r = await fetch(config.url, {
        method: 'POST',
        // text/plain evita la verificación CORS previa, que Apps Script no responde.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: config.token, operaciones: enviadas }),
        signal: control.signal
      });
      respuesta = await r.json();
    } catch {
      Datos.cambiarEstado(navigator.onLine ? 'error' : 'sin-conexion', navigator.onLine
        ? 'No se pudo conectar con la hoja. Si se repite, revisa la URL y que el acceso sea "Cualquier persona".'
        : 'Sin internet. Los cambios quedan guardados en este celular.');
      return;
    } finally {
      clearTimeout(limite);
    }

    if (!respuesta.ok) {
      Datos.cambiarEstado('error', respuesta.error || 'La hoja respondió con un error.');
      return;
    }

    // Quita solo lo enviado: pudo entrar algo nuevo mientras llegaba la respuesta.
    const ids = new Set(enviadas.map((op) => op.opId));
    const { gastos, ingresos, deudas, borrados, categorias, categoriasIngreso } = respuesta;
    Datos.guardar('servidor', { gastos, ingresos, deudas, borrados, categorias, categoriasIngreso });
    Datos.guardar('cola', Datos.cola.filter((op) => !ids.has(op.opId)));
    Datos.cambiarEstado('listo');

    const rechazadas = respuesta.resultados
      .filter((r) => !r.ok)
      .map((r) => ({ op: enviadas.find((op) => op.opId === r.opId), error: r.error }));
    if (rechazadas.length) Datos.alRechazar(rechazadas);

    if (Datos.cola.length) Datos.sincronizar();
  }
};
