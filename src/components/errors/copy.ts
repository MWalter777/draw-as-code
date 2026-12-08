import type { Locale } from '../../i18n';

/** Words for the 404 and error pages, kept apart so server and client pages can share them. */
export const ERROR_COPY = {
  en: {
    notFoundTitle: 'This page took a wrong turn',
    notFoundBody: 'The link may be old or mistyped. Your diagrams are safe: they live in your browser, not at an address.',
    errorTitle: 'Something went wrong',
    errorBody: 'An unexpected error stopped this page. Trying again usually fixes it.',
    studioErrorTitle: 'The studio hit an unexpected error',
    studioErrorBody: 'Your diagrams are saved in this browser and were not lost. Try again, or open a blank diagram if it keeps happening.',
    home: 'Home page',
    studio: 'Open the studio',
    templates: 'Browse templates',
    retry: 'Try again',
    blank: 'Open a blank diagram',
    report: 'Report this problem',
    reportMessage: 'I hit an error on {page}.',
    code: 'Error code',
    popular: 'Popular templates',
  },
  es: {
    notFoundTitle: 'Esta página tomó un camino equivocado',
    notFoundBody: 'El enlace puede ser antiguo o tener un error. Tus diagramas están a salvo: viven en tu navegador, no en una dirección.',
    errorTitle: 'Algo salió mal',
    errorBody: 'Un error inesperado detuvo esta página. Volver a intentarlo suele arreglarlo.',
    studioErrorTitle: 'El estudio tuvo un error inesperado',
    studioErrorBody: 'Tus diagramas están guardados en este navegador y no se han perdido. Vuelve a intentarlo, o abre un diagrama en blanco si sigue pasando.',
    home: 'Página de inicio',
    studio: 'Abrir el estudio',
    templates: 'Ver plantillas',
    retry: 'Reintentar',
    blank: 'Abrir un diagrama en blanco',
    report: 'Informar del problema',
    reportMessage: 'Tuve un error en {page}.',
    code: 'Código de error',
    popular: 'Plantillas populares',
  },
} satisfies Record<Locale, Record<string, string>>;

export const homeHref = (l: Locale) => (l === 'en' ? '/home' : `/${l}/home`);
export const studioPath = (l: Locale, query = '') => {
  const q = new URLSearchParams(query);
  if (l !== 'en') q.set('lang', l);
  const s = q.toString();
  return `/app${s ? `?${s}` : ''}`;
};
