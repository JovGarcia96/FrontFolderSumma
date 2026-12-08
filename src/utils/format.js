/**
 * Formatos compartidos por todas las pantallas.
 * Las fechas del backend llegan en ISO (UTC o local sin zona); aquí se
 * presentan en español de México y se evita el clásico "Invalid Date".
 */

import { API_BASE_URL } from '../apis/url';

const ZONA = 'es-MX';

export const aFecha = (valor) => {
  if (!valor) return null;
  // DateOnly llega como "2026-07-24": se interpreta como fecha local, no UTC,
  // para que no se muestre un día antes.
  const texto = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? `${valor}T00:00:00`
    : valor;
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

export const formatearFecha = (valor, porDefecto = '—') => {
  const fecha = aFecha(valor);
  if (!fecha) return porDefecto;
  return fecha.toLocaleDateString(ZONA, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const formatearFechaHora = (valor, porDefecto = '—') => {
  const fecha = aFecha(valor);
  if (!fecha) return porDefecto;
  return fecha.toLocaleString(ZONA, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** "Hace 5 min", "Hace 2 horas", "Hace 3 días"; fechas viejas en formato corto. */
export const fechaRelativa = (valor) => {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  const segundos = Math.round((Date.now() - fecha.getTime()) / 1000);
  if (segundos < 60) return 'Hace unos segundos';
  if (segundos < 3600) return `Hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `Hace ${Math.floor(segundos / 3600)} h`;
  if (segundos < 604800) return `Hace ${Math.floor(segundos / 86400)} día(s)`;
  return formatearFecha(valor);
};

/** Valor para <input type="datetime-local"> a partir de un ISO. */
export const aInputDateTime = (valor) => {
  const fecha = aFecha(valor);
  if (!fecha) return '';
  const desplazamiento = fecha.getTimezoneOffset() * 60000;
  return new Date(fecha.getTime() - desplazamiento).toISOString().slice(0, 16);
};

/** Valor para <input type="date">. */
export const aInputDate = (valor) => {
  const fecha = aFecha(valor);
  if (!fecha) return '';
  return fecha.toISOString().slice(0, 10);
};

export const iniciales = (nombre = '') =>
  nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() || '')
    .join('') || 'U';

export const capitalizar = (texto = '') =>
  texto ? texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase() : '';

export const formatearBytes = (bytes = 0) => {
  if (!bytes) return '0 B';
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB'];
  let valor = Number(bytes);
  let indice = 0;
  while (valor >= 1024 && indice < unidades.length - 1) {
    valor /= 1024;
    indice += 1;
  }
  return indice === 0 ? `${bytes} B` : `${valor.toFixed(1)} ${unidades[indice]}`;
};

export const COLORES_CARPETA = [
  { color: 'blue', borderColor: 'border-blue-500' },
  { color: 'green', borderColor: 'border-green-500' },
  { color: 'purple', borderColor: 'border-purple-500' },
  { color: 'orange', borderColor: 'border-orange-500' },
  { color: 'red', borderColor: 'border-red-500' },
  { color: 'gray', borderColor: 'border-gray-500' },
];

export const colorPorIndice = (indice = 0) =>
  COLORES_CARPETA[Math.abs(indice) % COLORES_CARPETA.length];

/** Quita acentos para búsquedas y comparaciones. */
export const normalizarTexto = (texto = '') =>
  texto
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * Dirección completa de una foto de perfil.
 * El backend guarda una ruta relativa ("/api/Usuarios/avatar/…"); las fotos
 * antiguas o externas pueden venir como URL absoluta y se devuelven tal cual.
 */
export const urlAvatar = (avatar) => {
  if (!avatar) return null;
  if (/^(https?:|data:|blob:)/i.test(avatar)) return avatar;
  return `${API_BASE_URL}${avatar.startsWith('/') ? '' : '/'}${avatar}`;
};
