import api from '../http';
import endpoints from '../endpoints';

/**
 * Bandeja de notificaciones y envío multicanal.
 *
 * Canales soportados por el backend: in_app (por defecto), email y whatsapp.
 * El estado real del envío lo decide el servidor; la UI no lo simula.
 */
export const notificacionesService = {
  async listar({ leida, tipo, estado, limite } = {}) {
    const { data } = await api.get(
      endpoints.notificaciones.list({ leida, tipo, estado, limite })
    );
    return data;
  },

  /** Historial global de envíos (solo administradores). */
  async listarEnviadas({ limite } = {}) {
    const { data } = await api.get(endpoints.notificaciones.enviadas(limite));
    return data;
  },

  async canales(limite = 50) {
    const { data } = await api.get(endpoints.notificaciones.canales(limite));
    return data;
  },

  async obtener(notificacionId) {
    const { data } = await api.get(
      endpoints.notificaciones.byId(notificacionId)
    );
    return data;
  },

  /**
   * @param {{tipo:string, canal?:string, destinatarioTipo:string,
   *          destinatarioUsuarioId?:number, destinatariosUsuarioIds?:number[],
   *          destinatarioEmail?:string, destinatarioTelefono?:string,
   *          titulo?:string, mensaje:string}} payload
   */
  async enviar(payload) {
    const { data } = await api.post(endpoints.notificaciones.create, payload);
    return data;
  },

  async marcarLeida(notificacionId) {
    const { data } = await api.put(endpoints.notificaciones.leer(notificacionId));
    return data;
  },

  async marcarTodasLeidas() {
    const { data } = await api.put(endpoints.notificaciones.leerTodas);
    return data;
  },

  async eliminar(notificacionId) {
    await api.delete(endpoints.notificaciones.remove(notificacionId));
    return true;
  },

  async suscripciones(todos = false) {
    const { data } = await api.get(endpoints.notificaciones.suscripciones(todos));
    return data;
  },

  async registrarSuscripcion(payload) {
    const { data } = await api.post(
      endpoints.notificaciones.crearSuscripcion,
      payload
    );
    return data;
  },

  async eliminarSuscripcion(suscripcionId) {
    await api.delete(
      endpoints.notificaciones.eliminarSuscripcion(suscripcionId)
    );
    return true;
  },
};

export default notificacionesService;
