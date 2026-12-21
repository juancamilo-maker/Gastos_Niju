// Cálculos de deudas. Son estimaciones: no incluyen seguros, cuota de manejo ni mora.

const Deudas = {
  /** Movimientos de una deuda: compras con tarjeta (suman) y abonos (restan capital). */
  movimientos(deuda, gastos, omitirId) {
    return gastos.filter((g) => g.deudaId === deuda.id && g.id !== omitirId);
  },

  /** Lo que un movimiento le cambia al saldo. */
  efecto(g) {
    return g.movimiento === 'Abono' ? -(g.monto - g.interes) : g.monto;
  },

  /** Saldo al terminar un mes (AAAA-MM), o null si la deuda todavía no existía. */
  saldoAlCierre(deuda, gastos, mes) {
    if (deuda.fechaInicio.slice(0, 7) > mes) return null;
    return Deudas.movimientos(deuda, gastos)
      .filter((g) => g.fechaGasto.slice(0, 7) <= mes)
      .reduce((s, g) => s + Deudas.efecto(g), deuda.saldoInicial);
  },

  dias(desde, hasta) {
    return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000);
  },

  resumen(deuda, gastos) {
    const movs = Deudas.movimientos(deuda, gastos);
    const abonos = movs.filter((g) => g.movimiento === 'Abono');
    const saldo = deuda.saldoInicial + movs.reduce((s, g) => s + Deudas.efecto(g), 0);
    const abonado = abonos.reduce((s, g) => s + g.monto, 0);
    const intereses = abonos.reduce((s, g) => s + g.interes, 0);

    // En un crédito la cuota sale del valor inicial. En una tarjeta, del saldo de hoy.
    const base = deuda.clase === 'Tarjeta' ? Math.max(saldo, 0) : deuda.saldoInicial;
    const cuota = Deudas.cuota(base, deuda.tasaEA, deuda.plazoMeses);
    return {
      saldo, abonado, intereses, cuota,
      faltan: Deudas.cuotasFaltantes(saldo, deuda.tasaEA, cuota)
    };
  },

  tasaMensual(tasaEA) {
    return Math.pow(1 + tasaEA / 100, 1 / 12) - 1;
  },

  /** Cuota fija mensual. */
  cuota(valor, tasaEA, meses) {
    const i = Deudas.tasaMensual(tasaEA);
    if (valor <= 0) return 0;
    return i === 0 ? valor / meses : (valor * i) / (1 - Math.pow(1 + i, -meses));
  },

  /** Cuotas para llegar a cero, o null si la cuota no alcanza a cubrir el interés. */
  cuotasFaltantes(saldo, tasaEA, cuota) {
    if (saldo <= 0) return 0;
    const i = Deudas.tasaMensual(tasaEA);
    if (cuota <= saldo * i) return null;
    const n = i === 0 ? saldo / cuota : -Math.log(1 - (saldo * i) / cuota) / Math.log(1 + i);
    // Las cuotas se pagan en pesos enteros: ese redondeo no debe sumar una cuota más.
    return Math.max(1, Math.ceil(n - 0.05));
  },

  /**
   * Interés estimado desde el último abono (o desde el inicio) hasta la fecha,
   * teniendo en cuenta desde qué día suma cada compra.
   */
  interesEstimado(deuda, gastos, fecha, omitirId) {
    const movs = Deudas.movimientos(deuda, gastos, omitirId)
      .filter((g) => g.fechaGasto <= fecha)
      .sort((a, b) => a.fechaGasto.localeCompare(b.fechaGasto));
    const ultimo = movs.filter((g) => g.movimiento === 'Abono').pop();
    const desde = ultimo ? ultimo.fechaGasto : deuda.fechaInicio;
    if (desde >= fecha) return 0;

    const crece = (valor, inicio) =>
      valor * (Math.pow(1 + deuda.tasaEA / 100, Deudas.dias(inicio, fecha) / 365) - 1);
    let saldo = deuda.saldoInicial;
    let interes = 0;
    for (const g of movs) {
      if (g.fechaGasto <= desde) saldo += Deudas.efecto(g);
      else interes += crece(Deudas.efecto(g), g.fechaGasto);
    }
    return Math.max(0, Math.round(interes + crece(saldo, desde)));
  }
};
