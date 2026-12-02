import { aFecha } from '../../utils/format';

/**
 * Formatos propios de las secciones de avisos y subidas.
 *
 * Las fechas se muestran en español de México con día, mes corto, año y hora.
 * Los tamaños se expresan siempre en KB o MB (nunca en bytes sueltos), como
 * pide el módulo de notificaciones.
 */

const ZONA = 'es-MX';

export const formatearFechaHora = (valor, porDefecto = '—') => {
  const fecha = aFecha(valor);
  if (!fecha) return porDefecto;
  return fecha.toLocaleString(ZONA, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatearTamano = (bytes) => {
  const numero = Number(bytes);
  if (!Number.isFinite(numero) || numero <= 0) return '0 KB';
  if (numero >= 1024 * 1024) {
    const megabytes = numero / (1024 * 1024);
    return `${megabytes.toLocaleString(ZONA, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} MB`;
  }
  const kilobytes = numero / 1024;
  return `${kilobytes.toLocaleString(ZONA, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} KB`;
};

export const capitalizar = (texto = '') =>
  texto ? texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase() : '';
