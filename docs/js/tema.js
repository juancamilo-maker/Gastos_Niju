// Se carga antes de pintar la página para evitar un destello del tema equivocado.
const Tema = {
  leer() {
    return localStorage.getItem('gastos.tema') || 'auto';
  },
  aplicar(tema) {
    localStorage.setItem('gastos.tema', tema);
    if (tema === 'auto') document.documentElement.removeAttribute('data-tema');
    else document.documentElement.setAttribute('data-tema', tema);
  }
};
Tema.aplicar(Tema.leer());
