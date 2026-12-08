import api, { apiSinSesion } from '../http';
import endpoints from '../endpoints';
import { toApiError } from '../errors';

/**
 * Servicio de sesión. La contraseña viaja una sola vez, en el cuerpo del login,
 * y nunca se guarda en el navegador ni se registra en consola.
 */
export const authService = {
  /**
   * Inicia sesión con usuario o correo electrónico.
   * @returns {Promise<{token, refreshToken, expiraEn, usuario, permisos, permisosRecurso}>}
   */
  async login(usuario, contrasena) {
    try {
      const { data } = await apiSinSesion.post(endpoints.auth.login, {
        usuario: usuario.trim(),
        // La contraseña NO se recorta: los espacios pueden ser parte válida.
        contrasena,
      });
      return data;
    } catch (error) {
      // El login no pasa por los interceptores: aquí se conserva el código
      // (por ejemplo "usuario_bloqueado") para mostrar el modal correcto.
      throw toApiError(error, 'Usuario y/o contraseña inválidos.');
    }
  },

  /**
   * Cambia la contraseña del usuario autenticado. El backend exige la actual,
   * aplica la política y revoca las sesiones: después hay que iniciar sesión.
   */
  async cambiarPassword(contrasenaActual, contrasenaNueva) {
    const { data } = await api.put(endpoints.auth.password, {
      contrasenaActual,
      contrasenaNueva,
    });
    return data;
  },

  async me() {
    const { data } = await api.get(endpoints.auth.me);
    return data;
  },

  /**
   * Cierra la sesión. `motivo` permite distinguir el cierre manual del cierre
   * por inactividad en el módulo de sesiones.
   */
  async logout(refreshToken, motivo = 'manual') {
    const { data } = await api.post(endpoints.auth.logout, {
      refreshToken: refreshToken || null,
      motivo,
    });
    return data;
  },
};

export default authService;
