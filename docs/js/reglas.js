// Listas, validaciones y formatos. Code.gs repite las mismas validaciones.

const CATEGORIAS_INICIALES = ['Comida', 'Transporte', 'Hogar', 'Servicios',
  'Salud', 'Entretenimiento', 'Mascotas', 'Otros'];
const MEDIOS_PAGO = ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Nequi', 'Daviplata', 'PSE'];
const CATEGORIAS_INGRESO_INICIALES = ['Salario', 'Pago variable'];
const TARJETA_CREDITO = 'Tarjeta crédito';
const CATEGORIA_ABONO = 'Deudas';
const MEDIOS_ABONO = [TARJETA_CREDITO, 'Nequi'];
const MONTO_MAXIMO = 999999999;

// 8 o más dígitos, aunque estén separados por espacios o guiones.
const NUMERO_SENSIBLE = /\d(?:[\s\-–—]*\d){7,}/;
const AVISO_SENSIBLE = 'No escribas números de tarjetas, cuentas, celulares o documentos.';

const Reglas = {
  texto(valor, campo, maximo, obligatorio) {
    if (obligatorio && !valor.trim()) return `Escribe ${campo}.`;
    if (valor.length > maximo) return `Usa máximo ${maximo} caracteres en ${campo}.`;
    if (NUMERO_SENSIBLE.test(valor)) return AVISO_SENSIBLE;
    return '';
  },
  monto(valor) {
    if (!valor) return 'Escribe el monto.';
    return valor > MONTO_MAXIMO ? `El monto máximo es ${Formato.pesos(MONTO_MAXIMO)}.` : '';
  },
  fecha: (valor) => (/^20\d\d-\d\d-\d\d$/.test(valor) ? '' : 'Elige una fecha válida.'),
  gasto(g) {
    const abono = g.movimiento === 'Abono';
    return (abono && !g.deudaId ? 'Elige una deuda.' : '')
      || Reglas.monto(g.monto)
      || Reglas.fecha(g.fechaGasto)
      || (g.interes > g.monto ? 'El interés no puede ser mayor que el abono.' : '')
      || (g.categoria ? '' : 'Elige una categoría.')
      || Reglas.texto(g.descripcion, 'la descripción', 120, false);
  },
  ingreso(i) {
    return Reglas.monto(i.monto)
      || Reglas.fecha(i.fechaIngreso)
      || (i.categoria ? '' : 'Elige una categoría.')
      || Reglas.texto(i.descripcion, 'la descripción', 120, false);
  },
  deuda(d) {
    return Reglas.texto(d.nombre, 'el nombre', 30, true)
      || (d.saldoInicial === null ? 'Escribe el saldo. Si no debes nada, escribe 0.' : '')
      || (d.tasaEA >= 0 && d.tasaEA <= 200 ? '' : 'Escribe el interés E.A. entre 0 y 200. Ej.: 24,5')
      || (d.plazoMeses >= 1 && d.plazoMeses <= 480 ? '' : 'Escribe el plazo entre 1 y 480 meses.')
      || Reglas.fecha(d.fechaInicio);
  },
  url(valor) {
    // localhost solo se usa en las pruebas del proyecto.
    if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(valor)) return '';
    if (/^http:\/\/(localhost|127\.0\.0\.1):\d+\/exec$/.test(valor)) return '';
    return 'La URL debe empezar por https://script.google.com/macros/s/ y terminar en /exec.';
  }
};

const formatoPesos = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

const Formato = {
  pesos: (n) => (n < 0 ? '-' : '') + '$ ' + formatoPesos.format(Math.abs(Math.round(n))),
  miles: (digitos) => (digitos ? formatoPesos.format(Number(digitos)) : ''),

  // Fecha local. toISOString() usaría UTC y de noche daría el día siguiente.
  hoy: () => Formato.fechaLocal(new Date()),
  fechaLocal(d) {
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')].join('-');
  },
  dia(iso) {
    const hoy = Formato.hoy();
    if (iso === hoy) return 'Hoy';
    const [a, m, d] = iso.split('-').map(Number);
    const fecha = new Date(a, m - 1, d);
    const opciones = { weekday: 'long', day: 'numeric', month: 'long' };
    if (iso.slice(0, 4) !== hoy.slice(0, 4)) opciones.year = 'numeric';
    return Formato.mayuscula(fecha.toLocaleDateString('es-CO', opciones));
  },
  mes(aaaamm) {
    const [a, m] = aaaamm.split('-').map(Number);
    return Formato.mayuscula(
      new Date(a, m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
  },
  moverMes(aaaamm, pasos) {
    const [a, m] = aaaamm.split('-').map(Number);
    const d = new Date(a, m - 1 + pasos, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },
  mayuscula: (t) => t.charAt(0).toUpperCase() + t.slice(1)
};
