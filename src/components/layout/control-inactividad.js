import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, LogOut, MousePointerClick } from 'lucide-react';
import { useSession } from '../../context/SessionContext';
import authService from '../../apis/services/auth';

/**
 * Control de inactividad.
 *
 * Regla del producto: si el usuario pasa 10 minutos sin usar el aplicativo, la
 * sesión se cierra y tiene que volver a iniciar sesión. El backend aplica la
 * misma regla (SesionInactividadMiddleware), así que aunque alguien manipule el
 * reloj del navegador la API responde 401 y el cliente manda al login.
 *
 * - Cuenta cualquier señal de uso: mouse, teclado, scroll, toque o cambio de ruta.
 * - Al minuto 9 muestra un aviso con cuenta regresiva y la opción "Sigo aquí".
 * - Cada 3 minutos, si hubo actividad, manda una petición ligera a /api/Auth/me
 *   para que el servidor refresque "ultima_actividad" (latido de sesión).
 * - La marca de actividad se guarda en localStorage para que recargar la página
 *   no reinicie el conteo sin haber tenido actividad real.
 */

// Configurables solo para pruebas automatizadas; en producción valen 10 y 9.
const MINUTOS_INACTIVIDAD = Number(process.env.REACT_APP_MINUTOS_INACTIVIDAD) || 10;
const MINUTOS_AVISO =
  Number(process.env.REACT_APP_MINUTOS_AVISO) || Math.max(1, MINUTOS_INACTIVIDAD - 1);
const MS_MINUTO = 60 * 1000;
const CLAVE_ACTIVIDAD = 'findrive_ultima_actividad';
// El motivo se guarda porque la redirección de ProtectedRoute puede pisar el
// state de react-router al pasar a "anónimo".
const CLAVE_MOTIVO = 'findrive_motivo_login';

const leerActividad = () => {
  const guardada = Number(window.localStorage.getItem(CLAVE_ACTIVIDAD));
  return Number.isFinite(guardada) && guardada > 0 ? guardada : Date.now();
};

const ControlInactividad = () => {
  const { estado, cerrarSesion } = useSession();
  const navigate = useNavigate();
  const [restante, setRestante] = useState(MINUTOS_INACTIVIDAD * 60);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const ultimaActividad = useRef(leerActividad());
  const ultimoLatido = useRef(0);
  const cerrando = useRef(false);

  const registrarActividad = useCallback(() => {
    const ahora = Date.now();
    ultimaActividad.current = ahora;
    window.localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
    setMostrarAviso((visible) => (visible ? false : visible));
  }, []);

  const continuarSesion = useCallback(() => {
    registrarActividad();
    setMostrarAviso(false);
  }, [registrarActividad]);

  const cerrarPorInactividad = useCallback(async () => {
    if (cerrando.current) return;
    cerrando.current = true;
    const mensaje = `Tu sesión se cerró por ${MINUTOS_INACTIVIDAD} minutos de inactividad. Inicia sesión de nuevo.`;
    window.sessionStorage.setItem(CLAVE_MOTIVO, mensaje);
    try {
      await cerrarSesion({ silencioso: true, motivo: 'inactividad' });
    } finally {
      window.localStorage.removeItem(CLAVE_ACTIVIDAD);
      navigate('/login', { replace: true, state: { motivo: mensaje } });
    }
  }, [cerrarSesion, navigate]);

  // Solo vigila cuando hay una sesión abierta.
  useEffect(() => {
    if (estado !== 'autenticado') {
      setMostrarAviso(false);
      return undefined;
    }

    registrarActividad();
    cerrando.current = false;

    const eventos = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click', 'wheel'];
    eventos.forEach((evento) =>
      window.addEventListener(evento, registrarActividad, { passive: true })
    );

    const alVolver = () => {
      if (document.visibilityState === 'visible') registrarActividad();
    };
    document.addEventListener('visibilitychange', alVolver);

    const reloj = window.setInterval(() => {
      const transcurrido = Date.now() - ultimaActividad.current;
      const segundosRestantes = Math.max(
        0,
        Math.round(MINUTOS_INACTIVIDAD * 60 - transcurrido / 1000)
      );
      setRestante(segundosRestantes);

      if (transcurrido >= MINUTOS_INACTIVIDAD * MS_MINUTO) {
        cerrarPorInactividad();
        return;
      }

      if (transcurrido >= MINUTOS_AVISO * MS_MINUTO) setMostrarAviso(true);

      // Latido: mantiene viva la sesión del servidor mientras haya uso real.
      const sinLatido = Date.now() - ultimoLatido.current;
      if (transcurrido < MS_MINUTO && sinLatido > 3 * MS_MINUTO) {
        ultimoLatido.current = Date.now();
        authService.me().catch(() => {
          // Si la API ya cerró la sesión, el interceptor manda al login.
        });
      }
    }, 1000);

    return () => {
      eventos.forEach((evento) => window.removeEventListener(evento, registrarActividad));
      document.removeEventListener('visibilitychange', alVolver);
      window.clearInterval(reloj);
    };
  }, [estado, registrarActividad, cerrarPorInactividad]);

  if (estado !== 'autenticado' || !mostrarAviso) return null;

  const minutos = Math.floor(restante / 60);
  const segundos = String(restante % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="titulo-inactividad"
      data-testid="aviso-inactividad"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
          <Clock className="h-6 w-6 text-amber-600" />
        </div>
        <h2 id="titulo-inactividad" className="mb-2 text-center text-lg font-semibold text-gray-900">
          ¿Sigues ahí?
        </h2>
        <p className="mb-4 text-center text-sm text-gray-600">
          Tu sesión se cerrará por inactividad en{' '}
          <span className="font-semibold text-gray-900" data-testid="cuenta-regresiva">
            {minutos}:{segundos}
          </span>
          . Si no continúas, tendrás que iniciar sesión de nuevo.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={continuarSesion}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <MousePointerClick className="h-4 w-4" />
            Sigo aquí
          </button>
          <button
            type="button"
            onClick={cerrarPorInactividad}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
};

export default ControlInactividad;
