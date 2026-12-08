import api from '../http';
import endpoints from '../endpoints';

/**
 * Monitoreo de sesiones (solo super administradores).
 *
 * El backend valida el nivel de acceso en cada llamada: si un usuario normal
 * intenta abrir el módulo, responde 403 aunque llegue a la URL.
 */
export const sesionesService = {
  /**
   * Lista paginada de sesiones con usuario, horas, dispositivo y ubicación.
   * @param {{buscar?:string, estado?:'todas'|'activa'|'cerrada', pagina?:number, tamano?:number}} filtros
   */
  async listar(filtros = {}) {
    const { data } = await api.get(endpoints.sesiones.list(filtros));
    return data;
  },

  /** Cierra una sesión abierta; el usuario tendrá que volver a iniciar sesión. */
  async cerrar(sesionId) {
    const { data } = await api.delete(endpoints.sesiones.cerrar(sesionId));
    return data;
  },
};

export default sesionesService;
