import api from '../http';
import endpoints from '../endpoints';

/**
 * Permisos de módulo (RBAC) y catálogo de permisos de recurso (ACL).
 * Todas las rutas son de administrador; el backend responde 403 si el usuario
 * no lo es, aunque el botón esté visible.
 */
export const permisosService = {
  async listar({ activo, busqueda } = {}) {
    const { data } = await api.get(endpoints.permisos.list({ activo, busqueda }));
    return data;
  },

  async arbol() {
    const { data } = await api.get(endpoints.permisos.arbol);
    return data;
  },

  async porRol(rolId) {
    const { data } = await api.get(endpoints.permisos.porRol(rolId));
    return data;
  },

  async asignarRol(rolId, permisoIds) {
    const { data } = await api.put(endpoints.permisos.asignarRol(rolId), {
      permisoIds,
    });
    return data;
  },

  async catalogoUsuario({ activo, categoria } = {}) {
    const { data } = await api.get(
      endpoints.permisos.catalogoUsuario({ activo, categoria })
    );
    return data;
  },

  async crear(payload) {
    const { data } = await api.post(endpoints.permisos.create, payload);
    return data;
  },

  async actualizar(permisoId, payload) {
    const { data } = await api.put(endpoints.permisos.update(permisoId), payload);
    return data;
  },

  async eliminar(permisoId) {
    await api.delete(endpoints.permisos.remove(permisoId));
    return true;
  },
};

export default permisosService;
