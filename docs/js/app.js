// Pantallas de la app.

const $ = (id) => document.getElementById(id);
const PAGINA = 30;
const COLORES = 8;          // --c1 a --c8 en estilos.css
const MESES_COMPARADOS = 6;

let pantalla = 'registrar';
let editando = null;       // { clase, id } del movimiento en edición
let editandoDeuda = null;  // ID de la deuda en edición
let interesManual = false; // true si la persona corrigió el interés sugerido
let mes = Formato.hoy().slice(0, 7);
let visibles = PAGINA;
const comparar = new Set(['gastos', 'deudas']); // casillas marcadas en el gráfico de líneas
let relojAviso;
let ultimaPintura = '';
let cancelarAnterior = () => {};

/** Crea un elemento. El texto nunca se interpreta como HTML. */
function crear(etiqueta, props = {}, ...hijos) {
  const nodo = Object.assign(document.createElement(etiqueta), props);
  nodo.append(...hijos);
  return nodo;
}

function mostrarError(id, mensaje) {
  $(id).textContent = mensaje;
  $(id).hidden = !mensaje;
}

function avisar(texto) {
  $('aviso').textContent = texto;
  $('aviso').hidden = false;
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { $('aviso').hidden = true; }, 3500);
}

/**
 * Pregunta con botones. Devuelve null si se cancela; si no, el texto escrito
 * (o true cuando no hay campo de texto).
 */
function preguntar({ titulo, texto = '', aceptar, valor, validar, soloAceptar = false }) {
  const dialogo = $('dialogo');
  const conTexto = valor !== undefined;
  $('d-titulo').textContent = titulo;
  $('d-texto').textContent = texto;
  $('d-texto').hidden = !texto;
  $('d-aceptar').textContent = aceptar;
  $('d-cancelar').hidden = soloAceptar;
  $('d-entrada').hidden = !conTexto;
  $('d-entrada').value = valor || '';
  mostrarError('d-error', '');

  return new Promise((resolver) => {
    $('d-form').onsubmit = (e) => {
      e.preventDefault();
      const escrito = $('d-entrada').value.trim();
      const error = conTexto && validar ? validar(escrito) : '';
      if (error) return mostrarError('d-error', error);
      dialogo.close();
      resolver(conTexto ? escrito : true);
    };
    $('d-cancelar').onclick = () => { dialogo.close(); resolver(null); };
    dialogo.oncancel = () => resolver(null); // Botón Atrás de Android
    // Si otro diálogo reemplaza a este, cuenta como cancelado.
    cancelarAnterior();
    cancelarAnterior = () => resolver(null);
    if (dialogo.open) dialogo.close();
    dialogo.showModal();
  });
}


/* ---------- Navegación ---------- */

const TITULOS = {
  registrar: 'Registrar', gastos: 'Historial', resumen: 'Resumen', deudas: 'Deudas', ajustes: 'Ajustes'
};

function ir(destino) {
  pantalla = destino;
  for (const nombre of Object.keys(TITULOS)) $('p-' + nombre).hidden = nombre !== destino;
  document.querySelectorAll('.menu button').forEach((b) => {
    if (b.dataset.ir === destino) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (destino === 'gastos') visibles = PAGINA;
  if (destino === 'ajustes') llenarConfig();
  pintar();
  window.scrollTo(0, 0);
}

function pintar() {
  const vista = Datos.vista();
  $('titulo').textContent = pantalla === 'registrar' && editando ? 'Editar' : TITULOS[pantalla];
  pintarEstado();

  // Si nada cambió no se redibuja: así un toque no se pierde al sincronizar.
  const clave = JSON.stringify([pantalla, editando, mes, visibles, Formato.hoy(), vista]);
  if (clave === ultimaPintura) return;
  ultimaPintura = clave;

  if (pantalla === 'registrar') pintarFormulario();
  if (pantalla === 'gastos') pintarLista(vista);
  if (pantalla === 'resumen') pintarResumen(vista);
  if (pantalla === 'deudas') pintarDeudas(vista);
  if (pantalla === 'ajustes') {
    pintarEditorCategorias('gasto', 'editar-categorias', vista.categorias);
    pintarEditorCategorias('ingreso', 'editar-categorias-ingreso', vista.categoriasIngreso);
  }
}

function pintarEstado() {
  const pendientes = Datos.cola.length;
  const porEnviar = pendientes === 1 ? '1 pendiente' : `${pendientes} pendientes`;
  let texto = 'Sincronizado';
  if (!Datos.config) texto = 'Sin configurar';
  else if (Datos.estado === 'enviando') texto = 'Sincronizando…';
  else if (pendientes) texto = porEnviar;
  else if (Datos.estado === 'sin-conexion') texto = 'Sin conexión';
  else if (Datos.estado === 'error') texto = 'Error de conexión';
  if ($('estado').textContent !== texto) $('estado').textContent = texto;

  const detalle = Datos.mensaje || (Datos.config && Datos.estado === 'listo' ? 'Conectado con la hoja.' : '');
  $('estado-detalle').textContent = detalle;
}


/* ---------- Registrar y editar ---------- */

const claseActual = () => document.querySelector('[name="clase"]:checked').value;
const digitos = (id) => $(id).value.replace(/\D/g, '');

function marcar(nombre, valor) {
  document.querySelectorAll(`[name="${nombre}"]`).forEach((r) => { r.checked = r.value === valor; });
}

function llenarLista(id, opciones, valor) {
  $(id).replaceChildren(...opciones.map(([v, texto]) => crear('option', { value: v, textContent: texto })));
  $(id).value = opciones.some(([v]) => v === valor) ? valor : opciones.length ? opciones[0][0] : '';
}

/** Muestra los campos de la clase elegida y conserva lo que ya se había escrito. */
function pintarFormulario({ categoria, medio, deudaId } = {}) {
  const vista = Datos.vista();
  const clase = claseActual();
  const sinDeudas = clase === 'abono' && !editando && !vista.deudas.length;

  $('clases').hidden = Boolean(editando);
  $('sin-deudas').hidden = !sinDeudas;
  document.querySelectorAll('[data-solo]').forEach((n) => {
    n.hidden = sinDeudas || !n.dataset.solo.split(' ').includes(clase);
  });
  for (const id of ['monto', 'fecha', 'descripcion']) $(id).closest('.campo').hidden = sinDeudas;
  $('guardar').hidden = sinDeudas;
  $('guardar').textContent = editando ? 'Guardar cambios' : `Guardar ${clase}`;
  $('cancelar').hidden = !editando;

  const marcada = document.querySelector('[name="categoria"]:checked');
  const actual = categoria !== undefined ? categoria : marcada ? marcada.value : '';
  const lista = (clase === 'ingreso' ? vista.categoriasIngreso : vista.categorias).slice();
  // Un movimiento viejo puede tener una categoría ya borrada: se conserva al editarlo.
  if (editando && clase !== 'abono' && actual && !lista.includes(actual)) lista.push(actual);
  $('categorias').replaceChildren(...lista.map((c) => crear('label', { className: 'opcion' },
    crear('input', { type: 'radio', name: 'categoria', value: c, checked: c === actual }),
    crear('span', { textContent: c }))));

  const medios = clase === 'abono' ? MEDIOS_ABONO : MEDIOS_PAGO;
  llenarLista('medio', medios.map((m) => [m, m]), medio || $('medio').value);

  const opcion = (d) => [d.id, d.nombre];
  const guardada = editando && deudaId && !vista.deudas.some((d) => d.id === deudaId)
    ? [[deudaId, nombreDeuda(deudaId, vista)]] : [];
  const elegidaAbono = deudaId || $('deuda-abono').value;
  llenarLista('deuda-abono', [...vista.deudas.map(opcion), ...guardada], elegidaAbono);
  const tarjetas = [...vista.deudas.filter((d) => d.clase === 'Tarjeta').map(opcion), ...guardada];
  // Sin una elección previa queda la primera tarjeta, para no olvidar sumar la compra.
  const previa = $('deuda-tarjeta').options.length > 1 ? $('deuda-tarjeta').value : undefined;
  const elegidaTarjeta = deudaId !== undefined ? deudaId : previa;
  llenarLista('deuda-tarjeta', [...tarjetas, ['', 'No sumar a ninguna deuda']], elegidaTarjeta);
  ajustarDeuda();
}

/** Actualiza la elección de tarjeta y el interés sugerido del abono. */
function ajustarDeuda() {
  const clase = claseActual();
  $('campo-tarjeta').hidden = clase !== 'gasto' || $('medio').value !== TARJETA_CREDITO;
  if (clase !== 'abono') return;

  const { deudas, gastos } = Datos.vista();
  const deuda = deudas.find((d) => d.id === $('deuda-abono').value);
  const monto = Number(digitos('monto'));
  if (deuda && !interesManual) {
    const estimado = Deudas.interesEstimado(deuda, gastos, $('fecha').value, editando && editando.id);
    $('interes').value = Formato.miles(String(Math.min(estimado, monto)));
  }
  const interes = Number(digitos('interes'));
  $('interes-ayuda').textContent = (interesManual ? '' : 'Estimado con la tasa de la deuda. Corrígelo con tu extracto. ')
    + (monto ? `El saldo bajará ${Formato.pesos(Math.max(0, monto - interes))}.` : '');
}

function limpiarFormulario(clase = 'gasto') {
  editando = null;
  interesManual = false;
  marcar('clase', clase);
  $('monto').value = '';
  $('interes').value = '';
  $('fecha').value = Formato.hoy();
  $('descripcion').value = '';
  $('deuda-tarjeta').replaceChildren();
  mostrarError('error-gasto', '');
  pintarFormulario({ categoria: '', medio: MEDIOS_PAGO[0] });
}

function editarMovimiento(clase, m) {
  editando = { clase, id: m.id };
  interesManual = true; // Se respeta el interés que ya estaba guardado.
  marcar('clase', clase);
  $('monto').value = Formato.miles(String(m.monto));
  $('interes').value = Formato.miles(String(m.interes || 0));
  $('fecha').value = m.fechaGasto || m.fechaIngreso;
  $('descripcion').value = m.descripcion;
  mostrarError('error-gasto', '');
  $('deuda-tarjeta').replaceChildren();
  const deudaId = m.medioPago === TARJETA_CREDITO ? m.deudaId : m.deudaId || undefined;
  pintarFormulario({ categoria: m.categoria, medio: m.medioPago, deudaId });
  ir('registrar');
}

document.addEventListener('input', (e) => {
  const campo = e.target;
  if (!campo.classList.contains('js-monto')) return;
  // Conserva el cursor contando cuántos dígitos quedan a su derecha.
  const derecha = campo.value.slice(campo.selectionStart).replace(/\D/g, '').length;
  campo.value = Formato.miles(campo.value.replace(/\D/g, '').slice(0, 9));
  let posicion = campo.value.length;
  for (let faltan = derecha; faltan > 0 && posicion > 0; posicion--) {
    if (/\d/.test(campo.value[posicion - 1])) faltan--;
  }
  campo.setSelectionRange(posicion, posicion);
  if (campo.id === 'interes') interesManual = true;
  if (campo.id === 'interes' || campo.id === 'monto') ajustarDeuda();
});

$('clases').addEventListener('change', () => {
  interesManual = false;
  mostrarError('error-gasto', '');
  pintarFormulario();
});
$('medio').addEventListener('change', ajustarDeuda);
$('deuda-abono').addEventListener('change', () => { interesManual = false; ajustarDeuda(); });
$('fecha').addEventListener('change', ajustarDeuda);
$('ir-deudas').addEventListener('click', () => { ir('deudas'); abrirDeuda(); });

/** Guarda un cambio en la cola. Devuelve false si no se pudo. */
function guardarCambio(op, idError) {
  try {
    Datos.encolar(op);
    return true;
  } catch {
    mostrarError(idError, 'No hay espacio en el celular para guardar los datos.');
    return false;
  }
}

/** Datos que solo se escriben al crear. */
function sello() {
  return { fechaRegistro: new Date().toISOString(), registradoPor: Datos.config.alias };
}

function pedirConfiguracion() {
  if (Datos.config) return false;
  ir('ajustes');
  mostrarError('error-config', 'Antes de registrar, completa estos tres datos.');
  return true;
}

function avisarGuardado(texto) {
  avisar(navigator.onLine ? texto : 'Guardado en el celular. Se enviará cuando vuelva internet.');
}

$('form-gasto').addEventListener('submit', (e) => {
  e.preventDefault();
  if (pedirConfiguracion()) return;

  const clase = claseActual();
  const marcada = document.querySelector('[name="categoria"]:checked');
  const dato = {
    id: editando ? editando.id : crypto.randomUUID(),
    monto: Number(digitos('monto')),
    categoria: clase === 'abono' ? CATEGORIA_ABONO : marcada ? marcada.value : '',
    descripcion: $('descripcion').value.trim()
  };
  if (clase === 'ingreso') {
    dato.fechaIngreso = $('fecha').value;
  } else {
    dato.fechaGasto = $('fecha').value;
    dato.medioPago = $('medio').value;
    dato.movimiento = clase === 'abono' ? 'Abono' : 'Gasto';
    dato.interes = clase === 'abono' ? Number(digitos('interes')) : 0;
    dato.deudaId = clase === 'abono' ? $('deuda-abono').value
      : dato.medioPago === TARJETA_CREDITO ? $('deuda-tarjeta').value : '';
  }
  const error = clase === 'ingreso' ? Reglas.ingreso(dato) : Reglas.gasto(dato);
  mostrarError('error-gasto', error);
  if (error) return;

  const eraEdicion = Boolean(editando);
  const campo = clase === 'ingreso' ? 'ingreso' : 'gasto';
  const accion = clase === 'ingreso'
    ? (eraEdicion ? 'ingEditar' : 'ingCrear') : (eraEdicion ? 'editar' : 'crear');
  if (!guardarCambio({ accion, [campo]: eraEdicion ? dato : { ...dato, ...sello() } }, 'error-gasto')) return;

  limpiarFormulario(eraEdicion ? 'gasto' : clase);
  avisarGuardado(eraEdicion ? 'Cambios guardados'
    : { gasto: 'Gasto guardado', ingreso: 'Ingreso guardado', abono: 'Abono guardado' }[clase]);
  ir(eraEdicion ? 'gastos' : 'registrar');
});

$('cancelar').addEventListener('click', () => {
  limpiarFormulario();
  ir('gastos');
});


/* ---------- Historial ---------- */

function claseDe(m) {
  return m.fechaIngreso ? 'ingreso' : m.movimiento === 'Abono' ? 'abono' : 'gasto';
}

function nombreDeuda(id, { deudas, borrados }) {
  const deuda = deudas.find((d) => d.id === id);
  if (deuda) return deuda.nombre;
  const borrada = borrados.find((b) => b.id === id);
  return borrada ? `${borrada.descripcion} (borrada)` : 'Deuda borrada';
}

/** Registro de algo que se borró. No se puede editar ni quitar desde la app. */
function tarjetaBorrado(b) {
  const que = { Gasto: 'un gasto', Ingreso: 'un ingreso', Abono: 'un abono', Deuda: 'una deuda' }[b.clase];
  const lineas = b.clase === 'Deuda'
    ? [`${b.descripcion}, saldo inicial ${Formato.pesos(b.monto)}`]
    : [`${b.categoria}, ${Formato.pesos(b.monto)}`, ...(b.descripcion ? [b.descripcion] : [])];
  lineas.push(`Fecha: ${Formato.dia(b.fecha)} · Registró: ${b.registradoPor}`);
  if (b.pendiente) lineas.push('Pendiente de enviar');
  return crear('article', { className: 'tarjeta gasto borrado' },
    crear('div', {},
      crear('strong', { textContent: `${b.borradoPor} borró ${que}` }),
      ...lineas.map((t) => crear('small', { textContent: t }))));
}

function pintarLista(vista) {
  const { gastos, ingresos, borrados } = vista;
  // Un borrado aparece en el día en que se borró.
  const fecha = (m) => m.fechaGasto || m.fechaIngreso || Formato.fechaLocal(new Date(m.fechaBorrado));
  const momento = (m) => m.fechaRegistro || m.fechaBorrado;
  const todos = [...gastos, ...ingresos, ...borrados].sort((a, b) =>
    fecha(b).localeCompare(fecha(a)) || momento(b).localeCompare(momento(a)));
  const nodos = [];
  let dia = '';
  for (const m of todos.slice(0, visibles)) {
    if (fecha(m) !== dia) {
      dia = fecha(m);
      nodos.push(crear('h2', { className: 'dia', textContent: Formato.dia(dia) }));
    }
    if (m.fechaBorrado) {
      nodos.push(tarjetaBorrado(m));
      continue;
    }
    const clase = claseDe(m);
    const deuda = m.deudaId && nombreDeuda(m.deudaId, vista);
    const lineas = [
      [clase === 'ingreso' ? 'Ingreso' : m.medioPago, m.registradoPor].filter(Boolean).join(' · ')
    ];
    if (clase === 'abono') lineas.unshift(`Abono a ${deuda}, interés ${Formato.pesos(m.interes)}`);
    else if (deuda) lineas.unshift(`Suma a ${deuda}`);
    if (m.pendiente) lineas.push('Pendiente de enviar');

    nodos.push(crear('article', { className: 'tarjeta gasto' },
      crear('div', { className: 'gasto-datos' },
        crear('div', {},
          crear('strong', { textContent: m.categoria }),
          ...(m.descripcion ? [crear('span', { textContent: m.descripcion })] : []),
          ...lineas.map((t) => crear('small', { textContent: t }))),
        crear('strong', { className: 'valor', textContent: (clase === 'ingreso' ? '+ ' : '') + Formato.pesos(m.monto) })),
      crear('div', { className: 'acciones' },
        crear('button', { type: 'button', className: 'boton chico', textContent: 'Editar', onclick: () => editarMovimiento(clase, m) }),
        crear('button', { type: 'button', className: 'boton chico borrar', textContent: 'Borrar', onclick: () => borrarMovimiento(clase, m) }))));
  }
  if (!nodos.length) {
    nodos.push(crear('p', { className: 'vacio', textContent: 'Aún no hay movimientos. Agrega el primero en "Registrar".' }));
  }
  $('lista').replaceChildren(...nodos);
  $('ver-mas').hidden = todos.length <= visibles;
}

function selloBorrado() {
  return { fechaBorrado: new Date().toISOString(), borradoPor: Datos.config.alias };
}
const avisoBorrado = () => `En el historial y en la hoja quedará el registro: "${Datos.config.alias} borró".`;

async function borrarMovimiento(clase, m) {
  const si = await preguntar({
    titulo: `¿Borrar este ${clase}?`,
    texto: `${m.categoria}: ${Formato.pesos(m.monto)}\n${avisoBorrado()}`
      + (m.deudaId ? '\nEl saldo de la deuda se volverá a calcular.' : ''),
    aceptar: `Borrar ${clase}`
  });
  if (!si) return;
  if (editando && editando.id === m.id) limpiarFormulario();
  Datos.encolar({ accion: clase === 'ingreso' ? 'ingBorrar' : 'borrar', id: m.id, ...selloBorrado() });
  avisar(`${Formato.mayuscula(clase)} borrado`);
}

$('ver-mas').addEventListener('click', () => { visibles += PAGINA; pintar(); });


/* ---------- Resumen ---------- */

function pintarResumen(vista) {
  const { gastos, ingresos } = vista;
  const sumar = (lista) => lista.reduce((suma, m) => suma + m.monto, 0);
  const delMes = gastos.filter((g) => g.fechaGasto.startsWith(mes));
  const abonos = delMes.filter((g) => g.movimiento === 'Abono');
  const total = sumar(delMes); // Los abonos también cuentan como gasto.
  const totalIngresos = sumar(ingresos.filter((i) => i.fechaIngreso.startsWith(mes)));
  // La compra con tarjeta de crédito sale del bolsillo cuando se abona, no al comprar.
  const deContado = sumar(delMes.filter((g) =>
    g.movimiento !== 'Abono' && g.medioPago !== TARJETA_CREDITO));

  $('mes-nombre').textContent = Formato.mes(mes);
  $('disponible').textContent = Formato.pesos(totalIngresos - sumar(abonos) - deContado);
  $('total-ingresos').textContent = Formato.pesos(totalIngresos);
  $('total-gastos').textContent = Formato.pesos(total);
  $('total-abonos').textContent = Formato.pesos(sumar(abonos));

  // Orden y color fijos por categoría: no cambian de un mes a otro.
  const porCategoria = new Map();
  delMes.forEach((g) => porCategoria.set(g.categoria, (porCategoria.get(g.categoria) || 0) + g.monto));
  const partes = ordenCategorias(vista).filter((c) => porCategoria.has(c))
    .map((c) => ({ nombre: c, valor: porCategoria.get(c), color: colorCategoria(c, vista) }));
  $('dona').replaceChildren(...(partes.length ? [Graficos.dona(partes)] : []));
  $('grafica').replaceChildren(...(partes.length
    ? partes.slice().sort((a, b) => b.valor - a.valor).map((p) => crear('li', {},
      crear('span', {}, Graficos.punto(p.color), p.nombre),
      crear('b', { textContent: `${Formato.pesos(p.valor)} · ${Graficos.porcentaje(p.valor, total)}` })))
    : [crear('li', { className: 'vacio', textContent: 'No hay gastos en este mes.' })]));

  pintarCasillas(vista);
  pintarComparacion(vista);
}

/** Deudas, luego las categorías actuales y al final las que ya se borraron. */
function ordenCategorias({ gastos, categorias }) {
  return [...new Set([CATEGORIA_ABONO, ...categorias, ...gastos.map((g) => g.categoria)])];
}

function colorCategoria(nombre, vista) {
  const i = ordenCategorias(vista).indexOf(nombre);
  return i < COLORES ? `var(--c${i + 1})` : 'var(--c-otra)';
}

/** Una línea por casilla marcada: gastos continuas, saldos de deudas punteadas. */
function pintarComparacion(vista) {
  const { gastos, deudas } = vista;
  const meses = [];
  for (let i = MESES_COMPARADOS - 1; i >= 0; i--) meses.push(Formato.moverMes(mes, -i));
  const actual = Formato.hoy().slice(0, 7);
  const conGastos = gastos.map((g) => g.fechaGasto.slice(0, 7)).sort();
  const primero = conGastos[0];
  const ultimo = conGastos.length ? [actual, conGastos[conGastos.length - 1]].sort()[1] : '';

  // Sin datos es null, no cero: así la línea no arranca con una subida falsa.
  const deGastos = (categoria) => meses.map((m) => (!primero || m < primero || m > ultimo ? null
    : gastos.filter((g) => g.fechaGasto.startsWith(m) && (!categoria || g.categoria === categoria))
      .reduce((s, g) => s + g.monto, 0)));
  const deSaldos = (lista) => meses.map((m) => {
    if (m > actual) return null;
    const saldos = lista.map((d) => Deudas.saldoAlCierre(d, gastos, m)).filter((s) => s !== null);
    return saldos.length ? saldos.reduce((s, v) => s + Math.max(0, v), 0) : null;
  });

  const series = opcionesComparar(vista).filter((o) => comparar.has(o.clave)).map((o) => {
    if (o.categoria !== undefined) return { ...o, valores: deGastos(o.categoria) };
    return { ...o, punteada: true, valores: deSaldos(o.deudas) };
  });

  const conDatos = Math.max(0, ...series.map((s) => s.valores.filter((v) => v !== null).length));
  $('lineas').replaceChildren(...(conDatos ? Graficos.lineas(meses, series) : []));
  $('lineas-detalle').hidden = !conDatos;
  $('lineas-ayuda').textContent = !series.length ? 'Marca al menos una casilla.'
    : !conDatos ? 'No hay datos en estos meses.'
    : conDatos === 1 ? 'Por ahora hay un solo mes con datos. La línea se forma desde el segundo mes.'
      : 'Toca un mes para ver sus valores.';
  $('lineas-tabla').replaceChildren(
    crear('tr', {}, crear('th', { textContent: 'Mes' }), ...series.map((s) => crear('th', { textContent: s.nombre }))),
    ...meses.map((m, i) => crear('tr', {}, crear('td', { textContent: Formato.mes(m) }),
      ...series.map((s) => crear('td', { textContent: s.valores[i] === null ? 'Sin datos' : Formato.pesos(s.valores[i]) })))));
}

/** Lo que se puede marcar. "categoria" vacía son todos los gastos. */
function opcionesComparar(vista) {
  const { deudas } = vista;
  return [
    { clave: 'gastos', nombre: 'Todos los gastos', color: 'var(--texto)', categoria: '' },
    { clave: 'deudas', nombre: 'Todas las deudas', color: 'var(--c1)', deudas },
    ...ordenCategorias(vista).map((c) => ({
      clave: 'categoria:' + c, grupo: 'Por categoría', categoria: c, color: colorCategoria(c, vista),
      nombre: c === CATEGORIA_ABONO ? 'Abonos a deudas' : c
    })),
    ...deudas.map((d, i) => ({
      clave: 'deuda:' + d.id, grupo: 'Por deuda', deudas: [d], nombre: d.nombre,
      // Desde el último color, para no coincidir con las primeras categorías.
      color: i < COLORES - 1 ? `var(--c${COLORES - i})` : 'var(--c-otra)'
    }))
  ];
}

function pintarCasillas(vista) {
  const nodos = [];
  let grupo;
  for (const o of opcionesComparar(vista)) {
    if (o.grupo !== grupo) nodos.push(crear('p', { className: 'ayuda', textContent: o.grupo }));
    grupo = o.grupo;
    nodos.push(crear('label', {},
      crear('input', { type: 'checkbox', value: o.clave, checked: comparar.has(o.clave) }),
      crear('span', { textContent: o.nombre })));
  }
  $('comparar').replaceChildren(...nodos);
}

$('comparar').addEventListener('change', (e) => {
  if (e.target.checked) comparar.add(e.target.value);
  else comparar.delete(e.target.value);
  pintarComparacion(Datos.vista());
});
$('mes-antes').addEventListener('click', () => { mes = Formato.moverMes(mes, -1); pintar(); });
$('mes-despues').addEventListener('click', () => { mes = Formato.moverMes(mes, 1); pintar(); });


/* ---------- Deudas ---------- */

function pintarDeudas({ deudas, gastos }) {
  const cifra = (nombre, valor) => crear('div', {},
    crear('dt', { textContent: nombre }), crear('dd', { textContent: valor }));

  $('lista-deudas').replaceChildren(...(deudas.length ? deudas.map((d) => {
    const r = Deudas.resumen(d, gastos);
    const tarjeta = d.clase === 'Tarjeta';
    const pagada = r.saldo <= 0;
    const faltan = r.faltan === null ? 'La cuota no cubre el interés' : String(r.faltan);
    const tasa = d.tasaEA.toLocaleString('es-CO', { maximumFractionDigits: 2 });
    return crear('article', { className: 'tarjeta' },
      crear('div', {},
        crear('h3', { textContent: d.nombre }),
        crear('p', { className: 'ayuda', textContent: `${tarjeta ? 'Tarjeta de crédito' : 'Crédito'} · ${tasa} % E.A. · ${d.plazoMeses} meses` }),
        ...(d.pendiente ? [crear('p', { className: 'ayuda', textContent: 'Pendiente de enviar' })] : [])),
      crear('div', { className: 'total' },
        crear('span', { textContent: r.saldo < 0 ? 'Saldo a favor' : pagada ? 'Sin saldo pendiente' : 'Saldo actual' }),
        crear('strong', { textContent: Formato.pesos(Math.abs(r.saldo)) })),
      crear('dl', { className: 'cifras' },
        cifra('Has abonado', Formato.pesos(r.abonado)),
        cifra('De eso, intereses', Formato.pesos(r.intereses)),
        ...(pagada ? [] : [
          cifra('Cuota mensual estimada', Formato.pesos(r.cuota)),
          cifra(tarjeta ? 'Cuotas para pagar el saldo' : 'Cuotas que faltan', faltan)
        ])),
      crear('button', { type: 'button', className: 'boton', textContent: 'Registrar abono', onclick: () => abonar(d) }),
      crear('div', { className: 'acciones' },
        crear('button', { type: 'button', className: 'boton chico', textContent: 'Editar', onclick: () => abrirDeuda(d) }),
        crear('button', { type: 'button', className: 'boton chico borrar', textContent: 'Borrar', onclick: () => borrarDeuda(d, gastos) })));
  }) : [crear('p', { className: 'vacio', textContent: 'No tienes deudas registradas.' })]));
}

function abonar(d) {
  limpiarFormulario('abono');
  $('deuda-abono').value = d.id;
  ajustarDeuda();
  ir('registrar');
}

function abrirDeuda(d) {
  editandoDeuda = d ? d.id : null;
  $('deuda-titulo').textContent = d ? 'Editar deuda' : 'Nueva deuda';
  $('e-nombre').value = d ? d.nombre : '';
  marcar('e-clase', d ? d.clase : 'Tarjeta');
  $('e-saldo').value = d ? Formato.miles(String(d.saldoInicial)) : '';
  $('e-tasa').value = d ? String(d.tasaEA).replace('.', ',') : '';
  $('e-plazo').value = d ? d.plazoMeses : '';
  $('e-fecha').value = d ? d.fechaInicio : Formato.hoy();
  mostrarError('error-deuda', '');
  $('form-deuda').hidden = false;
  $('nueva-deuda').hidden = true;
  window.scrollTo(0, 0);
}

function cerrarDeuda() {
  editandoDeuda = null;
  $('form-deuda').hidden = true;
  $('nueva-deuda').hidden = false;
}

$('nueva-deuda').addEventListener('click', () => { if (!pedirConfiguracion()) abrirDeuda(); });
$('e-cancelar').addEventListener('click', cerrarDeuda);

$('form-deuda').addEventListener('submit', (e) => {
  e.preventDefault();
  if (pedirConfiguracion()) return;
  const tasa = $('e-tasa').value.trim().replace(',', '.');
  const plazo = $('e-plazo').value.trim();
  const deuda = {
    id: editandoDeuda || crypto.randomUUID(),
    nombre: $('e-nombre').value.trim(),
    clase: document.querySelector('[name="e-clase"]:checked').value,
    saldoInicial: digitos('e-saldo') ? Number(digitos('e-saldo')) : null,
    tasaEA: /^\d+(\.\d+)?$/.test(tasa) ? Number(tasa) : NaN,
    plazoMeses: /^\d+$/.test(plazo) ? Number(plazo) : NaN,
    fechaInicio: $('e-fecha').value
  };
  const error = Reglas.deuda(deuda);
  mostrarError('error-deuda', error);
  if (error) return;

  const op = editandoDeuda
    ? { accion: 'deuEditar', deuda } : { accion: 'deuCrear', deuda: { ...deuda, ...sello() } };
  if (!guardarCambio(op, 'error-deuda')) return;
  cerrarDeuda();
  avisarGuardado('Deuda guardada');
});

async function borrarDeuda(d, gastos) {
  const cantidad = Deudas.movimientos(d, gastos).length;
  const si = await preguntar({
    titulo: `¿Borrar la deuda "${d.nombre}"?`,
    texto: avisoBorrado()
      + (cantidad ? `\nSus compras y abonos (${cantidad}) seguirán en el historial.` : ''),
    aceptar: 'Borrar deuda'
  });
  if (!si) return;
  if (editandoDeuda === d.id) cerrarDeuda();
  Datos.encolar({ accion: 'deuBorrar', id: d.id, ...selloBorrado() });
  avisar('Deuda borrada');
}


/* ---------- Ajustes ---------- */

function llenarConfig() {
  const c = Datos.config || { url: '', token: '', alias: '' };
  $('c-url').value = c.url;
  $('c-token').value = c.token;
  $('c-alias').value = c.alias;
  mostrarError('error-config', '');
}

$('form-config').addEventListener('submit', (e) => {
  e.preventDefault();
  const config = {
    url: $('c-url').value.trim(),
    token: $('c-token').value.trim(),
    alias: $('c-alias').value.trim()
  };
  const error = Reglas.url(config.url)
    || (config.token ? '' : 'Pega el token secreto.')
    || Reglas.texto(config.alias, 'tu alias', 20, true);
  mostrarError('error-config', error);
  if (error) return;
  Datos.config = config;
  Datos.sincronizar();
});

function validarCategoria(grupo, actual) {
  return (nombre) => {
    const error = Reglas.texto(nombre, 'el nombre', 30, true);
    if (error) return error;
    if (nombre.toLowerCase() === CATEGORIA_ABONO.toLowerCase()) return 'Ese nombre está reservado para los abonos a deudas.';
    const vista = Datos.vista();
    const repetida = (grupo === 'ingreso' ? vista.categoriasIngreso : vista.categorias).some((c) =>
      c !== actual && c.toLowerCase() === nombre.toLowerCase());
    return repetida ? 'Ya existe una categoría con ese nombre.' : '';
  };
}

function pintarEditorCategorias(grupo, idLista, categorias) {
  $(idLista).replaceChildren(...categorias.map((c) => {
    const renombrar = crear('button', { type: 'button', className: 'boton chico', textContent: 'Renombrar' });
    const borrar = crear('button', {
      type: 'button', className: 'boton chico borrar', textContent: 'Borrar', disabled: categorias.length === 1
    });
    renombrar.setAttribute('aria-label', `Renombrar ${c}`);
    borrar.setAttribute('aria-label', `Borrar ${c}`);

    renombrar.onclick = async () => {
      const nombre = await preguntar({
        titulo: `Renombrar "${c}"`, aceptar: 'Guardar nombre', valor: c, validar: validarCategoria(grupo, c)
      });
      if (nombre && nombre !== c) Datos.encolar({ accion: 'catRenombrar', grupo, de: c, a: nombre });
    };
    borrar.onclick = async () => {
      const si = await preguntar({
        titulo: `¿Borrar la categoría "${c}"?`,
        texto: 'Los movimientos anteriores conservarán esa categoría.',
        aceptar: 'Borrar categoría'
      });
      if (si) Datos.encolar({ accion: 'catBorrar', grupo, nombre: c });
    };
    return crear('li', {}, crear('span', { textContent: c }), renombrar, borrar);
  }));
}

function agregarCategoria(grupo) {
  return async () => {
    const nombre = await preguntar({
      titulo: grupo === 'ingreso' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto',
      aceptar: 'Agregar', valor: '', validar: validarCategoria(grupo)
    });
    if (nombre) Datos.encolar({ accion: 'catCrear', grupo, nombre });
  };
}
$('nueva-categoria').addEventListener('click', agregarCategoria('gasto'));
$('nueva-categoria-ingreso').addEventListener('click', agregarCategoria('ingreso'));

$('temas').addEventListener('change', (e) => Tema.aplicar(e.target.value));


/* ---------- Inicio ---------- */

Datos.alCambiar = pintar;
Datos.alRechazar = (rechazadas) => {
  const lineas = rechazadas.map(({ op, error }) => {
    const m = op && (op.gasto || op.ingreso);
    const nombre = m ? `${m.categoria}, ${Formato.pesos(m.monto)}: ` : op && op.deuda ? `${op.deuda.nombre}: ` : '';
    return nombre + error;
  });
  preguntar({
    titulo: 'La hoja no aceptó algunos cambios', texto: lineas.join('\n'),
    aceptar: 'Entendido', soloAceptar: true
  });
};

document.querySelectorAll('.menu button').forEach((b) => {
  b.addEventListener('click', () => ir(b.dataset.ir));
});
$('estado').addEventListener('click', () => {
  if (pantalla !== 'ajustes' && (!Datos.config || Datos.estado === 'error')) ir('ajustes');
  Datos.sincronizar();
});

window.addEventListener('online', () => Datos.sincronizar());
window.addEventListener('offline', () =>
  Datos.cambiarEstado('sin-conexion', 'Sin internet. Los cambios quedan guardados en este celular.'));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  // Si la app quedó abierta desde ayer, la fecha vuelve a ser la de hoy.
  if (!editando && !$('monto').value) $('fecha').value = Formato.hoy();
  Datos.sincronizar();
});
// Reintenta mientras la app esté abierta y haya cambios por enviar.
setInterval(() => { if (Datos.cola.length) Datos.sincronizar(); }, 60000);

document.querySelector(`[name="tema"][value="${Tema.leer()}"]`).checked = true;
limpiarFormulario();
ir(Datos.config ? 'registrar' : 'ajustes');
Datos.sincronizar();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
// Pide al navegador que no borre los datos guardados cuando falte espacio.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
