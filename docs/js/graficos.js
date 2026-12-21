// Gráficos del resumen: dona (distribución) y líneas (mes a mes).

const Graficos = {
  MESES: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],

  svg(etiqueta, atributos, ...hijos) {
    const nodo = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
    for (const [nombre, valor] of Object.entries(atributos)) nodo.setAttribute(nombre, valor);
    nodo.append(...hijos);
    return nodo;
  },

  /** "2.500.000" ocupa mucho en un eje: se escribe "2,5 M". */
  corto(n) {
    const texto = (v) => v.toLocaleString('es-CO', { maximumFractionDigits: 1 });
    return n >= 1e6 ? texto(n / 1e6) + ' M' : n >= 1000 ? texto(n / 1000) + ' mil' : texto(n);
  },

  punto(color, hueco) {
    const nodo = document.createElement('i');
    nodo.className = 'punto';
    nodo.style.background = hueco ? 'none' : color;
    nodo.style.borderColor = color;
    return nodo;
  },

  /**
   * partes: [{ nombre, valor, color }], en el orden en que se dibujan.
   * Al tocar una porción, el centro muestra su valor.
   */
  dona(partes) {
    const { svg } = Graficos;
    const total = partes.reduce((s, p) => s + p.valor, 0);
    const radio = 80;
    const vuelta = 2 * Math.PI * radio;
    const separacion = partes.length > 1 ? 2.5 : 0;

    const nombre = svg('text', { x: 110, y: 100, class: 'dona-nombre' });
    const valor = svg('text', { x: 110, y: 125, class: 'dona-valor' });
    const porcentaje = svg('text', { x: 110, y: 145, class: 'dona-nombre' });
    const mostrar = (p) => {
      nombre.textContent = p ? p.nombre : 'Total gastos';
      valor.textContent = Formato.pesos(p ? p.valor : total);
      porcentaje.textContent = p ? Graficos.porcentaje(p.valor, total) : '';
      porciones.forEach((n, i) => n.classList.toggle('tenue', Boolean(p) && partes[i] !== p));
    };

    let recorrido = 0;
    const porciones = partes.map((p) => {
      const largo = (p.valor / total) * vuelta;
      const visible = Math.max(largo - separacion, 1);
      const nodo = svg('circle', {
        cx: 110, cy: 110, r: radio, class: 'porcion',
        'stroke-dasharray': `${visible} ${vuelta - visible}`,
        'stroke-dashoffset': -recorrido, transform: 'rotate(-90 110 110)'
      });
      nodo.style.stroke = p.color;
      nodo.addEventListener('pointerenter', () => mostrar(p));
      nodo.addEventListener('click', () => mostrar(p));
      recorrido += largo;
      return nodo;
    });
    const dibujo = svg('svg', { viewBox: '0 0 220 220', class: 'dona', role: 'img',
      'aria-label': 'Distribución de los gastos del mes. Los valores están en la lista de abajo.' },
    ...porciones, nombre, valor, porcentaje);
    dibujo.addEventListener('pointerleave', () => mostrar(null));
    mostrar(null);
    return dibujo;
  },

  porcentaje(valor, total) {
    const p = (valor / total) * 100;
    return p > 0 && p < 1 ? '< 1 %' : `${Math.round(p)} %`;
  },

  /** Paso "redondo" para que el eje tenga entre 2 y 4 divisiones. */
  paso(maximo) {
    const base = Math.pow(10, Math.floor(Math.log10(maximo / 3)));
    return [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p * 4 >= maximo);
  },

  /**
   * meses: ['2026-12', …]. series: [{ nombre, color, valores, punteada }], con
   * null donde no hay datos. Al tocar un mes, la leyenda muestra sus valores.
   */
  lineas(meses, series) {
    const { svg } = Graficos;
    const [izquierda, derecha, arriba, abajo] = [56, 330, 12, 170];
    const mayor = Math.max(1, ...series.flatMap((s) => s.valores.map((v) => v || 0)));
    const paso = Graficos.paso(mayor);
    const tope = Math.ceil(mayor / paso) * paso;
    const x = (i) => izquierda + 14 + (i * (derecha - izquierda - 28)) / (meses.length - 1);
    const y = (v) => abajo - (v / tope) * (abajo - arriba);

    const fondo = [];
    for (let v = 0; v <= tope + paso / 2; v += paso) {
      fondo.push(
        svg('line', { x1: izquierda, x2: derecha, y1: y(v), y2: y(v), class: v ? 'guia' : 'guia base' }),
        svg('text', { x: izquierda - 8, y: y(v) + 4, class: 'eje fin' }, Graficos.corto(v)));
    }
    meses.forEach((m, i) => fondo.push(
      svg('text', { x: x(i), y: abajo + 20, class: 'eje medio' }, Graficos.MESES[Number(m.slice(5)) - 1])));

    const trazos = series.map((s) => {
      const nodo = svg('polyline', { class: s.punteada ? 'linea punteada' : 'linea',
        points: s.valores.map((v, i) => (v === null ? '' : `${x(i)},${y(v)}`)).filter(Boolean).join(' ') });
      nodo.style.stroke = s.color;
      return nodo;
    });
    const puntos = series.flatMap((s) => s.valores.map((v, i) => {
      if (v === null) return null;
      const nodo = svg('circle', { cx: x(i), cy: y(v), r: 4.5, class: 'marca' });
      if (s.punteada) {
        nodo.style.stroke = s.color;
        nodo.style.fill = 'var(--tarjeta)';
      } else nodo.style.fill = s.color;
      return nodo;
    })).filter(Boolean);

    const cursor = svg('line', { y1: arriba, y2: abajo, class: 'cursor' });
    const dibujo = svg('svg', { viewBox: '0 0 340 198', class: 'lineas', role: 'img',
      'aria-label': `Comparación mes a mes: ${series.map((s) => s.nombre).join(' y ')}. Los valores están en la tabla de abajo.` },
    ...fondo, cursor, ...trazos, ...puntos);

    const titulo = document.createElement('strong');
    const leyenda = document.createElement('ul');
    leyenda.className = 'leyenda';
    const elegir = (i) => {
      cursor.setAttribute('x1', x(i));
      cursor.setAttribute('x2', x(i));
      titulo.textContent = Formato.mes(meses[i]);
      leyenda.replaceChildren(...series.map((s) => {
        const fila = document.createElement('li');
        const nombre = document.createElement('span');
        nombre.append(Graficos.punto(s.color, s.punteada), s.nombre);
        const valor = document.createElement('b');
        valor.textContent = s.valores[i] === null ? 'Sin datos' : Formato.pesos(s.valores[i]);
        fila.append(nombre, valor);
        return fila;
      }));
    };
    const alMover = (e) => {
      const caja = dibujo.getBoundingClientRect();
      const px = ((e.clientX - caja.left) / caja.width) * 340;
      const i = Math.round(((px - x(0)) / (x(meses.length - 1) - x(0))) * (meses.length - 1));
      elegir(Math.min(meses.length - 1, Math.max(0, i)));
    };
    dibujo.addEventListener('pointermove', alMover);
    dibujo.addEventListener('pointerdown', alMover);
    elegir(meses.length - 1);
    return [dibujo, titulo, leyenda];
  }
};
