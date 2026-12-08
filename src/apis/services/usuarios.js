import api from '../http';
import endpoints from '../endpoints';
import { UPLOAD_TIMEOUT_MS } from '../url';

/**
 * Usuarios (solo administrador) y directorio de usuarios.
 *
 * El directorio es la única consulta abierta a cualquier usuario autenticado:
 * devuelve nombre, correo y rol, nunca teléfono, sesiones ni permisos. Es lo
 * que alimenta el selector "compartir con" y los filtros por usuario.
 */
export const usuariosService = {
  async listar({ busqueda, rolId, activo, bloqueado, pagina = 1, tamanoPagina = 20 } = {}) {
    const { data } = await api.get(
      endpoints.usuarios.list({ busqueda, rolId, activo, bloqueado, pagina, tamanoPagina })
    );
    return data; // { items, total, pagina, tamanoPagina, totalPaginas }
  },

  async directorio({ busqueda, limite = 50 } = {}) {
    const { data } = await api.get(
      endpoints.usuarios.directorio({ busqueda, limite })
    );
    return data;
  },

  async obtener(usuarioId) {
    const { data } = await api.get(endpoints.usuarios.byId(usuarioId));
    return data;
  },

  /**
   * Cambia la foto de perfil del usuario autenticado (multipart, campo "Foto").
   * Devuelve { avatar, mensaje }; `avatar` es la ruta relativa que se concatena
   * con la dirección de la API para mostrarla.
   */
  async subirAvatar(archivo) {
    const datos = new FormData();
    datos.append('Foto', archivo);
    const { data } = await api.post(endpoints.usuarios.avatar, datos, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return data;
  },

  /** Quita la foto de perfil y vuelve a mostrar las iniciales. */
  async quitarAvatar() {
    const { data } = await api.delete(endpoints.usuarios.avatar);
    return data;
  },

  async crear(payload) {
    const { data } = await api.post(endpoints.usuarios.create, payload);
    return data;
  },

  async actualizar(usuarioId, payload) {
    const { data } = await api.put(endpoints.usuarios.update(usuarioId), payload);
    return data;
  },

  async eliminar(usuarioId) {
    await api.delete(endpoints.usuarios.remove(usuarioId));
    return true;
  },

  async activar(usuarioId) {
    const { data } = await api.put(endpoints.usuarios.activar(usuarioId));
    return data;
  },

  async bloquear(usuarioId) {
    const { data } = await api.put(endpoints.usuarios.bloquear(usuarioId));
    return data;
  },

  async desbloquear(usuarioId) {
    const { data } = await api.put(endpoints.usuarios.desbloquear(usuarioId));
    return data;
  },

  async restablecerPassword(usuarioId, desbloquear = true) {
    const { data } = await api.put(
      endpoints.usuarios.resetPassword(usuarioId, desbloquear)
    );
    return data;
  },

  /**
   * Última contraseña asignada desde el panel, descifrada en el servidor.
   * Si nunca se asignó una desde aquí, `contrasena` llega en null y `mensaje`
   * indica que hay que reiniciarla.
   */
  async obtenerContrasena(usuarioId) {
    const { data } = await api.get(endpoints.usuarios.contrasena(usuarioId));
    return data; // { idUsuario, nombreUsuario, contrasena, mensaje }
  },

  /** Asigna una contraseña definida por el administrador (no aleatoria). */
  async cambiarContrasena(usuarioId, contrasena) {
    const { data } = await api.put(endpoints.usuarios.contrasena(usuarioId), {
      contrasena,
    });
    return data;
  },

  async permisos(usuarioId) {
    const { data } = await api.get(endpoints.usuarios.permisos(usuarioId));
    return data;
  },

  async asignarPermiso(usuarioId, permisoUsuarioId) {
    const { data } = await api.post(endpoints.usuarios.asignarPermiso(usuarioId), {
      permisoUsuarioId,
    });
    return data;
  },

  async quitarPermiso(usuarioId, permisoId) {
    await api.delete(endpoints.usuarios.quitarPermiso(usuarioId, permisoId));
    return true;
  },

  async modulos(usuarioId) {
    const { data } = await api.get(endpoints.usuarios.modulos(usuarioId));
    return data;
  },

  async guardarModulos(usuarioId, modulos) {
    const { data } = await api.put(endpoints.usuarios.modulos(usuarioId), { modulos });
    return data;
  },

  async sesiones(usuarioId, incluirInactivas = false) {
    const { data } = await api.get(
      endpoints.usuarios.sesiones(usuarioId, incluirInactivas)
    );
    return data;
  },

  async cerrarSesiones(usuarioId) {
    const { data } = await api.delete(endpoints.usuarios.cerrarSesiones(usuarioId));
    return data;
  },
};

export default usuariosService;
