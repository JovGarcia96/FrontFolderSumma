import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { useSession } from '../context/SessionContext';

/** Pantalla de espera mientras se valida el token guardado. */
export const CargandoSesion = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-3">
    <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
    <p className="text-sm text-gray-600">Validando tu sesión…</p>
  </div>
);

/** Pantalla para un usuario autenticado sin el permiso del módulo. */
const SinAcceso = ({ permiso, soloSuperAdmin = false }) => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
    <div className="max-w-md w-full bg-white border border-gray-200 rounded-xl shadow-sm p-8 text-center">
      <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
        <ShieldAlert className="h-6 w-6 text-amber-600" />
      </div>
      <h1 className="text-lg font-semibold text-gray-900 mb-2">Sin acceso a este módulo</h1>
      {soloSuperAdmin ? (
        <p className="text-sm text-gray-600 mb-1">
          Este módulo está reservado para super administradores.
        </p>
      ) : (
        <p className="text-sm text-gray-600 mb-1">
          Tu rol no incluye el permiso <span className="font-mono text-xs">{permiso}</span>.
        </p>
      )}
      <p className="text-xs text-gray-500 mb-6">
        Solicita al administrador que lo asigne en Panel de Control → Permisos.
      </p>
      <Link
        to="/dashboard"
        className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
      >
        Volver al inicio
      </Link>
    </div>
  </div>
);

/**
 * Envuelve una ruta privada.
 *
 * 1. Mientras se valida el token, muestra un loader (evita el parpadeo al login).
 * 2. Sin sesión, redirige a /login guardando el destino para volver después.
 * 3. Con sesión pero sin permiso, muestra una pantalla clara en lugar de un
 *    módulo que fallaría con 403 en cada petición.
 */
const ProtectedRoute = ({ children, permiso, soloSuperAdmin = false }) => {
  const {
    estado,
    hasPermiso,
    esAdministrador,
    requiereCambioPassword,
    requiereConfigurarDobleFactor,
  } = useSession();
  const location = useLocation();

  if (estado === 'validando') return <CargandoSesion />;

  if (estado !== 'autenticado') {
    return <Navigate to="/login" replace state={{ desde: location }} />;
  }

  // Contraseña vencida o temporal: no se puede usar ningún módulo hasta cambiarla.
  if (requiereCambioPassword && location.pathname !== '/cambiar-password') {
    return <Navigate to="/cambiar-password" replace />;
  }

  // Usuario nuevo o primer ingreso: no entra a ningún módulo hasta vincular
  // Google Authenticator. El QR se ve en /seguridad/2fa, que es la única salida.
  if (requiereConfigurarDobleFactor && location.pathname !== '/seguridad/2fa') {
    return <Navigate to="/seguridad/2fa" replace />;
  }

  if (soloSuperAdmin && !esAdministrador) {
    return <SinAcceso permiso={permiso} soloSuperAdmin />;
  }

  if (permiso && !hasPermiso(permiso)) {
    return <SinAcceso permiso={permiso} />;
  }

  return children;
};

export default ProtectedRoute;
