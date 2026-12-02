import api from '../http';
import endpoints from '../endpoints';

/**
 * Comparticiones de archivos y carpetas.
 *
 * Decisión de expiración: toda compartición puede llevar fecha y hora límite.
 * El backend la valida (no se aceptan fechas pasadas), la aplica en la ACL y
 * excluye las expiradas de "recibidas" aunque la fila siga activa. Sin fecha,
 * el permiso dura hasta que se revoca (comportamiento histórico).
 */
export const comparticionesService = {
  /**
   * @param {{tipoRecurso:'archivo'|'carpeta', recursoId:number, usuarioDestinoId:number,
   *          permiso:string, fechaExpiracion?:string|null}} payload
   */
  async crear(payload) {
    const { data } = await api.post(endpoints.comparticiones.create, {
      tipoRecurso: payload.tipoRecurso,
      recursoId: payload.recursoId,
      usuarioDestinoId: payload.usuarioDestinoId,
      permiso: payload.permiso,
      fechaExpiracion: payload.fechaExpiracion || null,
    });
    return data;
  },

  async recibidas() {
    const { data } = await api.get(endpoints.comparticiones.recibidas);
    return data;
  },

  async enviadas(incluirRevocadas = false) {
    const { data } = await api.get(
      endpoints.comparticiones.enviadas(incluirRevocadas)
    );
    return data;
  },

  async actualizar(comparticionId, { permiso, fechaExpiracion }) {
    const { data } = await api.put(
      endpoints.comparticiones.update(comparticionId),
      { permiso, fechaExpiracion: fechaExpiracion || null }
    );
    return data;
  },

  async revocar(comparticionId) {
    await api.delete(endpoints.comparticiones.remove(comparticionId));
    return true;
  },

  async resumen() {
    const { data } = await api.get(`${endpoints.comparticiones.enviadas()}`);
    const enviadas = Array.isArray(data) ? data : [];
    const activas = enviadas.filter((c) => c.activo);
    const ahora = Date.now();
    const porVencer = activas.filter((c) => {
      if (!c.fechaExpiracion) return false;
      const restante = new Date(c.fechaExpiracion).getTime() - ahora;
      return restante > 0 && restante < 7 * 24 * 60 * 60 * 1000;
    });
    return {
      total: enviadas.length,
      activas: activas.length,
      porVencer: porVencer.length,
    };
  },
};

export default comparticionesService;
