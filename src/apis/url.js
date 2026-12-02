/**
 * Origen único de la dirección del backend.
 *
 * Se define en el archivo .env de la raíz del frontend:
 *   REACT_APP_API_URL=http://localhost:5082
 *
 * En producción debe apuntar al dominio publicado de la API (siempre por HTTPS,
 * porque el token y la contraseña viajan en el cuerpo o en cabeceras).
 */
const limpiarUrl = (valor) => (valor || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = limpiarUrl(
  process.env.REACT_APP_API_URL || 'http://localhost:5082'
);

/** Tiempo máximo de espera por petición (ms). Las subidas usan uno mayor. */
export const API_TIMEOUT_MS = Number(process.env.REACT_APP_API_TIMEOUT_MS || 30000);

/** Las subidas de archivos pueden tardar más que una consulta normal. */
export const UPLOAD_TIMEOUT_MS = Number(
  process.env.REACT_APP_UPLOAD_TIMEOUT_MS || 5 * 60 * 1000
);

/** Origen de la API, útil para componer enlaces absolutos. */
export const API_ORIGIN = API_BASE_URL;
