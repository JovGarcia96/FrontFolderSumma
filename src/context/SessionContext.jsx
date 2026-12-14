import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import tokenStorage from '../apis/localstorage';
import authService from '../apis/services/auth';
import { onSessionExpired } from '../apis/http';
import { normalizarTexto } from '../utils/format';
import ControlInactividad from '../components/layout/control-inactividad';

/**
 * Contexto de sesión.
 *
 * - Guarda el usuario y sus permisos, no la contraseña.
 * - Al recargar, valida el token contra /api/Auth/me (que además revalida que
 *   el usuario siga activo y trae permisos frescos).
 * - Escucha el evento de "sesión expirada" del cliente HTTP: si el refresh
 *   falla, limpia todo y manda al login sin dejar la UI en un estado a medias.
 *
 * Sobre permisos: el frontend solo OCULTA lo que el usuario no puede usar.
 * La decisión real la toma el backend en cada endpoint (RBAC + ACL). Si la
 * tabla de permisos está vacía (instalación nueva), se permite la navegación
 * para no bloquear a los administradores; el servidor seguirá respondiendo 403.
 */

const SessionContext = createContext(null);

export const SessionProvider = ({ children }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [sesion, setSesion] = useState(() => tokenStorage.get());
  const [estado, setEstado] = useState(() => (tokenStorage.get() ? 'validando' : 'anonimo'));

  // Validación inicial del token guardado.
  useEffect(() => {
    let vigente = true;

    if (!tokenStorage.get()) {
      setEstado('anonimo');
      return undefined;
    }

    (async () => {
      try {
        const data = await authService.me();
        const actualizada = tokenStorage.update({
          user: data.usuario,
          permissions: data.permisos,
          permissionsResource: data.permisosRecurso,
          requiereCambioPassword: data.requiereCambioPassword,
          requiereConfigurarDobleFactor: data.requiereConfigurarDobleFactor,
          expiresAt: data.expiraEn || tokenStorage.get()?.expiresAt,
        });
        if (vigente) {
          setSesion(actualizada);
          setEstado('autenticado');
        }
      } catch {
        tokenStorage.clear();
        if (vigente) {
          setSesion(null);
          setEstado('anonimo');
        }
      }
    })();

    return () => {
      vigente = false;
    };
  }, []);

  // El cliente HTTP avisa cuando el refresh token ya no sirve.
  useEffect(
    () =>
      onSessionExpired((motivo) => {
        tokenStorage.clear();
        queryClient.clear();
        setSesion(null);
        setEstado('anonimo');
        navigate('/login', {
          replace: true,
          state: {
            motivo:
              motivo === 'inactividad'
                ? 'Tu sesión se cerró por 10 minutos de inactividad. Inicia sesión de nuevo.'
                : 'Tu sesión expiró. Inicia sesión de nuevo.',
          },
        });
      }),
    [navigate, queryClient]
  );

  /** Guarda los tokens y el contexto del usuario cuando el login se completa. */
  const guardarSesion = useCallback(
    (data) => {
      const nueva = tokenStorage.set({
        accessToken: data.token,
        refreshToken: data.refreshToken,
        expiresAt: data.expiraEn,
        user: data.usuario,
        permissions: data.permisos,
        permissionsResource: data.permisosRecurso,
        requiereCambioPassword: data.requiereCambioPassword,
        requiereConfigurarDobleFactor: data.requiereConfigurarDobleFactor,
      });
      setSesion(nueva);
      setEstado('autenticado');
      queryClient.clear();
      return nueva;
    },
    [queryClient]
  );

  /**
   * Primer paso del login. Si la cuenta tiene doble factor activo, la API no
   * devuelve tokens: responde { requiereDobleFactor, tokenTemporal } y el
   * componente de login pide el código antes de llamar a completarDobleFactor.
   */
  const iniciarSesion = useCallback(
    async (usuario, contrasena) => {
      const data = await authService.login(usuario, contrasena);
      if (data?.requiereDobleFactor) return data;
      return guardarSesion(data);
    },
    [guardarSesion]
  );

  /** Segundo paso: código de Google Authenticator; aquí sí se abre la sesión. */
  const completarDobleFactor = useCallback(
    async (tokenTemporal, codigo) => {
      const data = await authService.loginDobleFactor(tokenTemporal, codigo);
      return guardarSesion(data);
    },
    [guardarSesion]
  );

  /**
   * Tras confirmar el código en /seguridad/2fa se limpia la bandera de activación
   * obligatoria para que el guard de rutas deje entrar a los módulos.
   */
  const marcarDobleFactorActivado = useCallback(() => {
    const actual = tokenStorage.get();
    if (!actual) return null;
    const actualizada = tokenStorage.update({ requiereConfigurarDobleFactor: false });
    setSesion(actualizada);
    return actualizada;
  }, []);

  const cerrarSesion = useCallback(
    async ({ silencioso = false, motivo = 'manual' } = {}) => {
      const refreshToken = tokenStorage.getRefreshToken();
      try {
        if (refreshToken) await authService.logout(refreshToken, motivo);
      } catch {
        // Si la API no responde, la sesión local se cierra igual.
      } finally {
        tokenStorage.clear();
        queryClient.clear();
        setSesion(null);
        setEstado('anonimo');
        if (!silencioso) navigate('/login', { replace: true });
      }
    },
    [navigate, queryClient]
  );

  /**
   * Actualiza datos del usuario en la sesión (por ejemplo la foto de perfil) sin
   * volver a iniciar sesión: se guarda en el almacenamiento local y se notifica a
   * todas las pantallas que leen `usuario`.
   */
  const actualizarUsuario = useCallback((cambios) => {
    const actual = tokenStorage.get();
    if (!actual || !cambios) return null;
    const actualizada = tokenStorage.update({
      user: { ...(actual.user || {}), ...cambios },
    });
    setSesion(actualizada);
    return actualizada?.user || null;
  }, []);

  // Se memoizan para que los callbacks y el value del contexto no cambien en cada render.
  const permisos = useMemo(() => sesion?.permissions || [], [sesion]);
  const permisosRecurso = useMemo(() => sesion?.permissionsResource || [], [sesion]);
  const usuario = sesion?.user || null;
  const requiereCambioPassword = Boolean(sesion?.requiereCambioPassword);
  const requiereConfigurarDobleFactor = Boolean(sesion?.requiereConfigurarDobleFactor);

  const esAdministrador =
    normalizarTexto(usuario?.rol || '') === 'administrador' ||
    Number(usuario?.numeroNivel) === 1;

  const hasPermiso = useCallback(
    (clave) => {
      if (!clave) return true;
      if (esAdministrador) return true;
      if (!permisos.length) return true; // catálogo vacío: el backend decide
      return permisos.includes('*') || permisos.includes(clave);
    },
    [permisos, esAdministrador]
  );

  const hasPermisoRecurso = useCallback(
    (clave) => {
      if (!clave) return true;
      if (esAdministrador) return true;
      return permisosRecurso.includes(clave);
    },
    [permisosRecurso, esAdministrador]
  );

  const valor = useMemo(
    () => ({
      sesion,
      usuario,
      permisos,
      permisosRecurso,
      requiereCambioPassword,
      requiereConfigurarDobleFactor,
      estado,
      autenticado: estado === 'autenticado',
      validando: estado === 'validando',
      esAdministrador,
      iniciarSesion,
      completarDobleFactor,
      marcarDobleFactorActivado,
      cerrarSesion,
      hasPermiso,
      hasPermisoRecurso,
      actualizarUsuario,
    }),
    [
      sesion,
      usuario,
      permisos,
      permisosRecurso,
      requiereCambioPassword,
      requiereConfigurarDobleFactor,
      estado,
      esAdministrador,
      iniciarSesion,
      completarDobleFactor,
      marcarDobleFactorActivado,
      cerrarSesion,
      hasPermiso,
      hasPermisoRecurso,
      actualizarUsuario,
    ]
  );

  return (
    <SessionContext.Provider value={valor}>
      {children}
      {/* Cierra la sesión tras 10 minutos sin uso (misma regla que el backend). */}
      <ControlInactividad />
    </SessionContext.Provider>
  );
};

export const useSession = () => {
  const contexto = useContext(SessionContext);
  if (!contexto) {
    throw new Error('useSession debe usarse dentro de <SessionProvider>.');
  }
  return contexto;
};

export default SessionContext;
