import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS } from './url';
import endpoints from './endpoints';
import tokenStorage from './localstorage';
import { ApiError, toApiError } from './errors';

/**
 * Cliente HTTP único de FinDrive.
 *
 * Responsabilidades:
 * 1. Adjuntar el token JWT en cada petición protegida.
 * 2. Renovar el token con el refresh token cuando la API responde 401.
 * 3. Evitar "tormentas de refresco": si llegan diez peticiones a la vez con el
 *    token vencido, solo se hace UN refresh y las demás esperan ese resultado.
 * 4. Cerrar la sesión local y avisar a la aplicación cuando el refresh falla
 *    (refresh revocado, expirado o usuario bloqueado).
 * 5. Traducir cualquier error a un objeto ApiError con mensaje en español.
 */

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

/** Instancia sin interceptores para llamar a login/refresh (evita bucles). */
const apiSinSesion = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

const oyentesExpiracion = new Set();

/**
 * Registra un callback para cuando la sesión deja de ser válida.
 * Devuelve la función para desregistrarlo (se usa en el cleanup del contexto).
 */
export const onSessionExpired = (callback) => {
  oyentesExpiracion.add(callback);
  return () => oyentesExpiracion.delete(callback);
};

const notificarExpiracion = (motivo) => {
  tokenStorage.clear();
  oyentesExpiracion.forEach((callback) => {
    try {
      callback(motivo);
    } catch {
      // Un oyente roto no debe impedir que los demás se enteren.
    }
  });
};

const esRutaDeAutenticacion = (url = '') =>
  url.includes(endpoints.auth.login) ||
  url.includes(endpoints.auth.refresh) ||
  url.includes(endpoints.auth.logout);

// ── Petición: token vigente ──────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Respuesta: refresco de token con una sola renovación concurrente ─────────
let refrescoEnCurso = null;

const renovarToken = async () => {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) throw new Error('No hay refresh token disponible.');

  const { data } = await apiSinSesion.post(endpoints.auth.refresh, {
    refreshToken,
  });

  tokenStorage.set({
    accessToken: data.token,
    refreshToken: data.refreshToken,
    expiresAt: data.expiraEn,
    user: data.usuario,
    permissions: data.permisos,
    permissionsResource: data.permisosRecurso,
  });

  return data.token;
};

const obtenerTokenRenovado = () => {
  if (!refrescoEnCurso) {
    refrescoEnCurso = renovarToken().finally(() => {
      refrescoEnCurso = null;
    });
  }
  return refrescoEnCurso;
};

api.interceptors.response.use(
  (respuesta) => respuesta,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    // El backend avisa con 401 y codigo "sesion_inactiva" cuando corta la sesión
    // por inactividad. No se intenta refrescar: se cierra y se explica el motivo.
    if (status === 401 && error.response?.data?.codigo === 'sesion_inactiva') {
      notificarExpiracion('inactividad');
      throw toApiError(
        error,
        'Tu sesión se cerró por 10 minutos de inactividad. Inicia sesión de nuevo.'
      );
    }

    const puedeRenovar =
      status === 401 &&
      original &&
      !original._reintento &&
      !esRutaDeAutenticacion(original.url) &&
      !!tokenStorage.getRefreshToken();

    if (puedeRenovar) {
      original._reintento = true;
      try {
        const nuevoToken = await obtenerTokenRenovado();
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${nuevoToken}`;
        return api(original);
      } catch (errorRefresco) {
        notificarExpiracion('refresh-fallido');
        throw toApiError(errorRefresco, 'Tu sesión expiró. Inicia sesión de nuevo.');
      }
    }

    if (status === 401 && !esRutaDeAutenticacion(original?.url)) {
      notificarExpiracion('no-autorizado');
    }

    // Sin respuesta del servidor (sin internet, DNS, CORS o API caída):
    // se avisa a la aplicación para mostrar la pantalla de error 400.
    if (!error.response && error.code !== 'ERR_CANCELED') {
      window.dispatchEvent(new Event('findrive:sin-conexion'));
    } else if (error.response) {
      window.dispatchEvent(new Event('findrive:conexion-ok'));
    }

    throw toApiError(error);
  }
);

export { apiSinSesion, ApiError };
export default api;
