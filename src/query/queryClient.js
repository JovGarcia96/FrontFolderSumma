import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../apis/errors';

/**
 * Política de caché de FinDrive.
 *
 * - staleTime 30 s: los catálogos cambian poco; evita repetir consultas al
 *   navegar entre pestañas, pero mantiene los datos razonablemente frescos.
 * - No se reintenta un 401/403/404: reintentar no cambia el resultado y
 *   satura la API. Los errores de red sí se reintentan una vez.
 * - refetchOnWindowFocus desactivado: en un panel administrativo, refrescar
 *   cada vez que el usuario vuelve a la pestaña provoca parpadeos.
 * - Las mutaciones invalidan las claves afectadas (ver hooks), no toda la caché.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (intentos, error) => {
        if (error instanceof ApiError) {
          if ([400, 401, 403, 404, 409, 422].includes(error.status)) return false;
          if (error.esSinConexion) return intentos < 1;
        }
        return intentos < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

/** Claves centralizadas: evitan strings sueltos y facilitan invalidar. */
export const queryKeys = {
  auth: ['auth'],
  dashboard: ['dashboard'],
  actividad: ['dashboard', 'actividad'],
  almacenamiento: ['dashboard', 'almacenamiento'],
  usuarios: (filtros) => ['usuarios', filtros],
  usuario: (id) => ['usuarios', id],
  directorio: (busqueda) => ['usuarios', 'directorio', busqueda],
  roles: ['roles'],
  niveles: ['niveles'],
  permisos: ['permisos'],
  permisosArbol: ['permisos', 'arbol'],
  permisosRol: (rolId) => ['permisos', 'rol', rolId],
  catalogoUsuario: ['permisos', 'catalogo-usuario'],
  archivos: (filtros) => ['archivos', filtros],
  archivoHistorial: (id) => ['archivos', id, 'historial'],
  carpetas: (filtros) => ['carpetas', filtros],
  arbolCarpetas: ['carpetas', 'arbol'],
  comparticiones: ['comparticiones'],
  recibidas: ['comparticiones', 'recibidas'],
  enviadas: ['comparticiones', 'enviadas'],
  tramites: (filtros) => ['tramites', filtros],
  tramitesResumen: ['tramites', 'resumen'],
  expediente: (carpetaId) => ['tramites', 'expediente', carpetaId],
  vencimientos: (dias) => ['tramites', 'vencimientos', dias],
  misSubidas: ['archivos', 'mis-subidas'],
  subidasUsuarios: ['archivos', 'subidas-usuarios'],
  modulosUsuario: (id) => ['usuarios', id, 'modulos'],
  canalesNotificaciones: ['notificaciones', 'canales'],
  requeridos: (filtros) => ['tramites', 'requeridos', filtros],
  bancos: ['catalogos', 'bancos'],
  bancaPrimerPiso: ['catalogos', 'banca-primer-piso'],
  cuentasBancarias: ['catalogos', 'cuentas-bancarias'],
  plataformas: ['catalogos', 'plataformas-fintech'],
  cuentasFintech: ['catalogos', 'cuentas-fintech'],
  dominios: ['catalogos', 'dominios'],
  giros: ['catalogos', 'giros'],
  giroDominios: (id) => ['catalogos', 'giros', id, 'dominios'],
  notificaciones: (filtros) => ['notificaciones', filtros],
  notificacionesResumen: ['notificaciones', 'resumen'],
  panel: ['panel'],
  estadosSistema: ['panel', 'estados'],
  configuraciones: ['panel', 'configuraciones'],
  busqueda: (termino) => ['busqueda', termino],
};

export default queryClient;
