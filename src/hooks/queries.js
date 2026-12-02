import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '../query/queryClient';
import { dashboardService, panelService, busquedaService } from '../apis/services/panel';
import usuariosService from '../apis/services/usuarios';
import permisosService from '../apis/services/permisos';
import { archivosService, carpetasService } from '../apis/services/archivos';
import comparticionesService from '../apis/services/comparticiones';
import tramitesService from '../apis/services/tramites';
import notificacionesService from '../apis/services/notificaciones';
import {
  bancosService,
  bancaPrimerPisoService,
  cuentasBancariasService,
  plataformasFintechService,
  cuentasFintechService,
  dominiosService,
  girosService,
  rolesService,
  nivelesAccesoService,
} from '../apis/services/catalogos';

/**
 * Hooks de lectura. Cada pantalla pide sus datos aquí; ninguna llama a axios
 * directamente. Así se comparte caché, se evitan duplicados y la invalidación
 * tras una mutación es predecible.
 *
 * `enabled` permite esperar a que exista un id (por ejemplo, las cuentas de un
 * banco seleccionado) sin disparar una petición inválida.
 */

const opciones = (extra = {}) => ({
  placeholderData: keepPreviousData,
  ...extra,
});

// ── Dashboard ───────────────────────────────────────────────────────────────
export const useDashboardResumen = () =>
  useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: dashboardService.resumen,
  });

export const useActividad = (limite = 10) =>
  useQuery({
    queryKey: [...queryKeys.actividad, limite],
    queryFn: () => dashboardService.actividad(limite),
  });

export const useAlmacenamiento = () =>
  useQuery({
    queryKey: queryKeys.almacenamiento,
    queryFn: dashboardService.almacenamiento,
  });

// ── Usuarios, roles y permisos ──────────────────────────────────────────────
export const useUsuarios = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.usuarios(filtros),
    queryFn: () => usuariosService.listar(filtros),
    ...opciones(),
  });

export const useDirectorio = (busqueda = '') =>
  useQuery({
    queryKey: queryKeys.directorio(busqueda),
    queryFn: () => usuariosService.directorio({ busqueda }),
    staleTime: 5 * 60_000,
  });

export const useRoles = () =>
  useQuery({ queryKey: queryKeys.roles, queryFn: () => rolesService.listar() });

export const useNivelesAcceso = () =>
  useQuery({ queryKey: queryKeys.niveles, queryFn: () => nivelesAccesoService.listar() });

export const usePermisos = (filtros = {}) =>
  useQuery({
    queryKey: [...queryKeys.permisos, filtros],
    queryFn: () => permisosService.listar(filtros),
  });

export const usePermisosArbol = () =>
  useQuery({
    queryKey: queryKeys.permisosArbol,
    queryFn: permisosService.arbol,
  });

export const usePermisosRol = (rolId) =>
  useQuery({
    queryKey: queryKeys.permisosRol(rolId),
    queryFn: () => permisosService.porRol(rolId),
    enabled: Boolean(rolId),
  });

export const useCatalogoPermisosUsuario = (filtros = {}) =>
  useQuery({
    queryKey: [...queryKeys.catalogoUsuario, filtros],
    queryFn: () => permisosService.catalogoUsuario(filtros),
  });

// ── Archivos y carpetas ─────────────────────────────────────────────────────
export const useArchivos = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.archivos(filtros),
    queryFn: () => archivosService.listar(filtros),
    ...opciones(),
  });

export const useArchivoHistorial = (archivoId) =>
  useQuery({
    queryKey: queryKeys.archivoHistorial(archivoId),
    queryFn: () => archivosService.historial(archivoId),
    enabled: Boolean(archivoId),
  });

export const useCarpetas = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.carpetas(filtros),
    queryFn: () => carpetasService.listar(filtros),
    ...opciones(),
  });

export const useArbolCarpetas = () =>
  useQuery({
    queryKey: queryKeys.arbolCarpetas,
    queryFn: carpetasService.arbol,
    staleTime: 60_000,
  });

export const useComparticionesRecibidas = () =>
  useQuery({
    queryKey: queryKeys.recibidas,
    queryFn: comparticionesService.recibidas,
  });

export const useComparticionesEnviadas = (incluirRevocadas = false) =>
  useQuery({
    queryKey: [...queryKeys.enviadas, incluirRevocadas],
    queryFn: () => comparticionesService.enviadas(incluirRevocadas),
  });

// ── Trámites ────────────────────────────────────────────────────────────────
export const useTramites = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.tramites(filtros),
    queryFn: () => tramitesService.listar(filtros),
    ...opciones(),
  });

export const useTramitesResumen = () =>
  useQuery({
    queryKey: queryKeys.tramitesResumen,
    queryFn: () => tramitesService.resumenExpedientes(),
  });

export const useExpediente = (carpetaId) =>
  useQuery({
    queryKey: queryKeys.expediente(carpetaId),
    queryFn: () => tramitesService.expediente(carpetaId),
    enabled: Boolean(carpetaId),
  });

export const useVencimientos = (dias = 30) =>
  useQuery({
    queryKey: queryKeys.vencimientos(dias),
    queryFn: () => tramitesService.vencimientos(dias),
  });

export const useMisSubidas = (limite = 50) =>
  useQuery({
    queryKey: [...queryKeys.misSubidas, limite],
    queryFn: () => archivosService.misSubidas(limite),
  });

export const useSubidasUsuarios = (limite = 20) =>
  useQuery({
    queryKey: [...queryKeys.subidasUsuarios, limite],
    queryFn: () => archivosService.subidasUsuarios(limite),
  });

export const useModulosUsuario = (usuarioId) =>
  useQuery({
    queryKey: queryKeys.modulosUsuario(usuarioId),
    queryFn: () => usuariosService.modulos(usuarioId),
    enabled: Boolean(usuarioId),
  });

export const useCanalesNotificaciones = (limite = 50) =>
  useQuery({
    queryKey: [...queryKeys.canalesNotificaciones, limite],
    queryFn: () => notificacionesService.canales(limite),
  });

export const useRequeridos = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.requeridos(filtros),
    queryFn: () => tramitesService.requeridos(filtros),
    staleTime: 10 * 60_000,
  });

// ── Catálogos ───────────────────────────────────────────────────────────────
export const useBancos = () =>
  useQuery({
    queryKey: queryKeys.bancos,
    queryFn: () => bancosService.listar({ incluirInactivos: true }),
  });

export const useBancosPrimerPiso = () =>
  useQuery({
    queryKey: queryKeys.bancaPrimerPiso,
    queryFn: () => bancaPrimerPisoService.listar({ incluirInactivos: true }),
  });

export const useCuentasBancarias = () =>
  useQuery({
    queryKey: queryKeys.cuentasBancarias,
    queryFn: () => cuentasBancariasService.listar({ incluirInactivas: true }),
  });

export const usePlataformas = () =>
  useQuery({
    queryKey: queryKeys.plataformas,
    queryFn: () => plataformasFintechService.listar({ incluirInactivas: true }),
  });

export const useCuentasFintech = () =>
  useQuery({
    queryKey: queryKeys.cuentasFintech,
    queryFn: () => cuentasFintechService.listar(),
  });

export const useDominios = () =>
  useQuery({ queryKey: queryKeys.dominios, queryFn: () => dominiosService.listar() });

export const useGiros = (filtros = {}) =>
  useQuery({
    queryKey: [...queryKeys.giros, filtros],
    queryFn: () => girosService.listar(filtros),
  });

export const useGiroDominios = (giroId) =>
  useQuery({
    queryKey: queryKeys.giroDominios(giroId),
    queryFn: () => girosService.dominios(giroId),
    enabled: Boolean(giroId),
  });

// ── Notificaciones ──────────────────────────────────────────────────────────
export const useNotificaciones = (filtros = {}) =>
  useQuery({
    queryKey: queryKeys.notificaciones(filtros),
    queryFn: () => notificacionesService.listar(filtros),
    refetchInterval: 60_000,
  });

export const useNotificacionesEnviadas = (limite = 100) =>
  useQuery({
    queryKey: ['notificaciones', 'enviadas', limite],
    queryFn: () => notificacionesService.listarEnviadas({ limite }),
  });

export const useNotificacionesResumen = () =>
  useQuery({
    queryKey: queryKeys.notificacionesResumen,
    queryFn: async () => {
      const data = await notificacionesService.listar({ limite: 100 });
      const lista = Array.isArray(data) ? data : [];
      return {
        total: lista.length,
        noLeidas: lista.filter((n) => !n.leida).length,
      };
    },
    refetchInterval: 60_000,
  });

// ── Panel ───────────────────────────────────────────────────────────────────
export const usePanel = () =>
  useQuery({ queryKey: queryKeys.panel, queryFn: panelService.panel });

export const useEstadosSistema = () =>
  useQuery({
    queryKey: queryKeys.estadosSistema,
    queryFn: panelService.estados,
  });

export const useConfiguraciones = (opciones = {}) =>
  useQuery({
    queryKey: queryKeys.configuraciones,
    queryFn: panelService.configuraciones,
    ...opciones,
  });

// ── Búsqueda global ─────────────────────────────────────────────────────────
export const useBusqueda = (termino) =>
  useQuery({
    queryKey: queryKeys.busqueda(termino),
    queryFn: () => busquedaService.buscar(termino),
    enabled: Boolean(termino && termino.trim().length >= 2),
  });
