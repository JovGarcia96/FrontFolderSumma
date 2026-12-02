import api from '../http';
import endpoints from '../endpoints';

/**
 * Trámites notariales: catálogo de requisitos y documentos capturados.
 *
 * Los documentos se guardan en Azure Blob (contenedor y ruta vienen del backend);
 * el frontend solo envía el archivo por /api/Archivos/upload y luego liga el
 * archivoId al documento de trámite.
 */
export const tramitesService = {
  async requeridos({ tipoPersona, tipoCampo, activo = true } = {}) {
    const { data } = await api.get(
      endpoints.documentosTramite.requeridos({ tipoPersona, tipoCampo, activo })
    );
    return data;
  },

  async listar({ tipoTramite, status, carpetaId, documentoRequeridoId, incluirEliminados = false } = {}) {
    const { data } = await api.get(
      endpoints.documentosTramite.list({
        tipoTramite,
        status,
        carpetaId,
        documentoRequeridoId,
        incluirEliminados,
      })
    );
    return data;
  },

  async obtener(documentoId) {
    const { data } = await api.get(
      endpoints.documentosTramite.byId(documentoId)
    );
    return data;
  },

  async crear(payload) {
    const { data } = await api.post(endpoints.documentosTramite.create, payload);
    return data;
  },

  async actualizar(documentoId, payload) {
    const { data } = await api.put(
      endpoints.documentosTramite.update(documentoId),
      payload
    );
    return data;
  },

  async eliminar(documentoId) {
    await api.delete(endpoints.documentosTramite.remove(documentoId));
    return true;
  },

  // ── Vista central de expedientes (control de faltantes y vencimientos) ──
  async resumenExpedientes() {
    const { data } = await api.get(endpoints.tramites.resumen);
    return data;
  },

  async expediente(carpetaId) {
    const { data } = await api.get(endpoints.tramites.expediente(carpetaId));
    return data;
  },

  async analizarDocumento(documentoId) {
    const { data } = await api.post(endpoints.documentosTramite.analizar(documentoId));
    return data;
  },

  async analizarExpediente(carpetaId) {
    const { data } = await api.post(endpoints.tramites.analizarExpediente(carpetaId));
    return data;
  },

  async validarDocumento(documentoId, { estado, comentario }) {
    const { data } = await api.post(endpoints.documentosTramite.validar(documentoId), {
      estado,
      comentario,
    });
    return data;
  },

  async vencimientos(dias = 30) {
    const { data } = await api.get(endpoints.tramites.vencimientos(dias));
    return data;
  },

  async compartirExpediente(carpetaId, payload) {
    const { data } = await api.post(endpoints.tramites.acceso(carpetaId), payload);
    return data;
  },

  /** Resumen por estatus para las tarjetas superiores del módulo. */
  async resumen({ carpetaId } = {}) {
    const documentos = await this.listar({ carpetaId });
    const lista = Array.isArray(documentos) ? documentos : [];
    const porEstado = lista.reduce((acumulado, documento) => {
      const clave = (documento.status || 'pendiente').toLowerCase();
      acumulado[clave] = (acumulado[clave] || 0) + 1;
      return acumulado;
    }, {});
    return {
      total: lista.length,
      completados: porEstado.completado || porEstado.completo || 0,
      pendientes: porEstado.pendiente || 0,
      faltantes: porEstado.faltante || 0,
      enRevision: porEstado['en revisión'] || porEstado.revision || 0,
      porEstado,
    };
  },
};

export default tramitesService;
