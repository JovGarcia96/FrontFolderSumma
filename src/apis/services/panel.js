import api from '../http';
import endpoints from '../endpoints';

/** Contadores reales del dashboard y del panel de control. */
export const dashboardService = {
  async resumen() {
    const { data } = await api.get(endpoints.dashboard.resumen);
    return data;
  },

  async actividad(limite = 10) {
    const { data } = await api.get(
      `${endpoints.dashboard.resumen.replace('/resumen', '/actividad')}`,
      { params: { limite } }
    );
    return data;
  },

  async almacenamiento() {
    const { data } = await api.get(
      `${endpoints.dashboard.resumen.replace('/resumen', '/almacenamiento')}`
    );
    return data;
  },

  async estadoServicios() {
    const { data } = await api.get(endpoints.dashboard.estadoServicios);
    return data;
  },
};

/** Panel de control: estados, recursos y configuraciones auditadas. */
export const panelService = {
  async panel() {
    const { data } = await api.get(endpoints.panel.panel);
    return data;
  },

  async estados() {
    const { data } = await api.get(endpoints.panel.estadoSistema);
    return data;
  },

  async actualizarEstado(estadoId, payload) {
    const { data } = await api.put(
      endpoints.panel.actualizarEstado(estadoId),
      payload
    );
    return data;
  },

  async crearEstado(payload) {
    const { data } = await api.post(endpoints.panel.crearEstado, payload);
    return data;
  },

  async eliminarEstado(estadoId) {
    await api.delete(endpoints.panel.eliminarEstado(estadoId));
    return true;
  },

  async configuraciones() {
    const { data } = await api.get(endpoints.panel.configuracion);
    return data;
  },

  async crearConfiguracion(payload) {
    const { data } = await api.post(endpoints.panel.crearConfiguracion, payload);
    return data;
  },

  async eliminarConfiguracion(clave) {
    await api.delete(endpoints.panel.configuracionByClave(clave));
    return true;
  },

  async actualizarConfiguracion(clave, valor) {
    const { data } = await api.put(
      endpoints.panel.configuracionByClave(clave),
      { valor }
    );
    return data;
  },

  async auditoriaConfiguracion(clave) {
    const { data } = await api.get(
      endpoints.panel.auditoriaConfiguracion(clave)
    );
    return data;
  },
};

/** Búsqueda global con alcance por usuario (solo devuelve lo que puede ver). */
export const busquedaService = {
  async buscar(termino, limite = 20) {
    if (!termino || termino.trim().length < 2) {
      return { termino: '', archivos: [], carpetas: [], usuarios: [], otros: [] };
    }
    const { data } = await api.get('/api/Busqueda', {
      params: { q: termino.trim(), limite },
    });
    return data;
  },
};

export default dashboardService;
