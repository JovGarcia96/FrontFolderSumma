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
  /**
   * Segundo paso del login: envía el token temporal que devolvió `login` y el
   * código de 6 dígitos de Google Authenticator. Devuelve la misma respuesta
   * que un login normal (token, usuario, permisos).
   */
  async loginDobleFactor(tokenTemporal, codigo) {
    try {
      const { data } = await apiSinSesion.post(endpoints.auth.loginDobleFactor, {
        tokenTemporal,
        codigo: String(codigo).replace(/\s/g, ''),
      });
      return data;
    } catch (error) {
      throw toApiError(error, 'El código no es válido.');
    }
  },

  /** Estado del doble factor del usuario autenticado. */
  async estadoDobleFactor() {
    const { data } = await api.get(endpoints.auth.dosFactor);
    return data;
  },

  /** Genera el secreto y la URI otpauth para el QR (aún no queda activo). */
  async iniciarDobleFactor() {
    const { data } = await api.post(endpoints.auth.iniciarDosFactor);
    return data;
  },

  /** Confirma el código del QR y activa el doble factor. */
  async activarDobleFactor(codigo) {
    const { data } = await api.post(endpoints.auth.activarDosFactor, {
      codigo: String(codigo).replace(/\s/g, ''),
    });
    return data;
  },

  /**
   * Reinicia el doble factor de una cuenta cuya app ya no sirve (teléfono nuevo,
   * app desinstalada o secreto distinto). El backend exige usuario y contraseña
   * y deja la cuenta pidiendo activar un QR nuevo en el siguiente inicio de sesión.
   */
  async reiniciarDobleFactor(usuario, contrasena) {
    try {
      const { data } = await apiSinSesion.post(endpoints.auth.reiniciarDosFactor, {
        usuario: usuario.trim(),
        contrasena,
      });
      return data;
    } catch (error) {
      throw toApiError(error, 'No se pudo reiniciar la autenticación.');
    }
  },

  /** Quita el doble factor; el backend exige la contraseña actual. */
  async desactivarDobleFactor(contrasena) {
    const { data } = await api.post(endpoints.auth.desactivarDosFactor, { contrasena });
    return data;
  },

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
