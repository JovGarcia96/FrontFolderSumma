import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  FileText,
  CheckCircle,
  Clock,
  Users,
  Settings,
  BarChart3,
  Shield,
  FolderOpen,
  CreditCard,
  Smartphone,
  Share2,
  Upload,
  AlertCircle,
  Loader2,
  RefreshCw,
  Building2,
  Briefcase,
  Globe,
  Bell,
  Folder,
  FileCheck,
  ArrowRight,
  Lock,
} from 'lucide-react';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { useSession } from '../../context/SessionContext';
import { useActividad, useDashboardResumen, useConfiguraciones } from '../../hooks/queries';
import { fechaRelativa } from '../../utils/format';

/**
 * Dashboard principal.
 *
 * Todos los números provienen de /api/Dashboard/resumen, que los calcula con
 * COUNT en el momento de la petición. La actividad reciente sale de
 * /api/Dashboard/actividad (historial de archivos, comparticiones y trámites
 * del usuario). No hay cifras escritas a mano.
 *
 * Cada tarjeta declara la ruta real del módulo y la clave de permiso que la
 * protege: si el usuario no tiene el módulo, la tarjeta se deshabilita con un
 * tooltip en lugar de mandarlo a una pantalla "Sin acceso".
 */

const IconoActividad = ({ tipo }) => {
  const iconos = {
    archivo: FileText,
    carpeta: FolderOpen,
    compartido: Share2,
    permiso: Shield,
    tramite: CheckCircle,
    usuario: Users,
    sistema: Settings,
    descarga: Upload,
  };
  const Icono = iconos[tipo] || Clock;
  return <Icono className="h-3 w-3 text-gray-600" />;
};

/** Ruta a la que lleva cada tipo de actividad (todas existen en routes.js). */
const RUTA_ACTIVIDAD = {
  archivo: { path: '/mis-archivos', permiso: 'mis-archivos' },
  carpeta: { path: '/mis-archivos', permiso: 'mis-archivos' },
  compartido: { path: '/mis-archivos?tab=compartidos', permiso: 'compartidos' },
  permiso: { path: '/paneldecontrol', permiso: 'panel-control' },
  tramite: { path: '/tramites_notariales', permiso: 'tramites-notariales' },
  usuario: { path: '/paneldecontrol', permiso: 'panel-control' },
};

const numero = (valor) => (Number.isFinite(Number(valor)) ? Number(valor) : 0);
const formateado = (valor) => numero(valor).toLocaleString('es-MX');

const DashboardMain = () => {
  const navigate = useNavigate();
  const { usuario, hasPermiso } = useSession();

  const {
    data: resumen,
    isLoading: cargandoResumen,
    isError: errorResumen,
    refetch: recargarResumen,
    isFetching,
  } = useDashboardResumen();
  const {
    data: actividad,
    isLoading: cargandoActividad,
    isError: errorActividad,
    refetch: recargarActividad,
  } = useActividad(8);
  const { data: configuraciones, isError: errorConfiguraciones } = useConfiguraciones({
    enabled: hasPermiso('configuraciones'),
  });

  const handleCardClick = (item) => {
    if (!hasPermiso(item.permiso)) return;
    navigate(item.path);
  };

  const mainStats = [
    {
      title: 'Banca Primer Piso',
      subtitle: 'Operaciones tradicionales',
      icon: FolderOpen,
      stats: [
        { label: 'Instituciones', value: formateado(resumen?.bancosPrimerPiso) },
        { label: 'Cuentas', value: formateado(resumen?.cuentasBancarias) },
      ],
      buttonText: 'Acceder al módulo',
      path: '/banca_primerpiso',
      permiso: 'banca-primer-piso',
    },
    {
      title: 'Segundo Piso',
      subtitle: 'Banca de inversión',
      icon: Smartphone,
      stats: [
        { label: 'Plataformas', value: formateado(resumen?.plataformasFintech) },
        { label: 'Cuentas', value: formateado(resumen?.cuentasFintech) },
      ],
      buttonText: 'Acceder al módulo',
      path: '/banca_segundopiso',
      permiso: 'banca-segundo-piso',
    },
    {
      title: 'Configuración',
      subtitle: 'Ajustes del sistema',
      icon: Settings,
      stats: [
        {
          label: 'Configuraciones',
          value: errorConfiguraciones
            ? '—'
            : configuraciones
              ? formateado(configuraciones.length)
              : '—',
        },
        {
          label: 'Servicios operativos',
          value: `${formateado(
            (resumen?.estadosSistema || []).filter(
              (e) => (e.estado || '').toLowerCase() === 'operativo'
            ).length
          )} de ${formateado((resumen?.estadosSistema || []).length)}`,
        },
      ],
      buttonText: 'Configurar sistema',
      path: '/paneldecontrol',
      permiso: 'panel-control',
    },
  ];

  const secondaryStats = [
    {
      title: 'Control de Permisos',
      subtitle: 'Seguridad y acceso',
      icon: Shield,
      stats: [
        { label: 'Usuarios activos', value: formateado(resumen?.usuariosActivos) },
        { label: 'Roles configurados', value: formateado(resumen?.rolesConfigurados) },
      ],
      buttonText: 'Abrir panel de control',
      path: '/paneldecontrol',
      permiso: 'panel-control',
    },
    {
      title: 'Trámites Notariales',
      subtitle: 'Documentos legales',
      icon: FileText,
      stats: [
        {
          label: 'En proceso',
          badge: { value: formateado(resumen?.tramitesPendientes), color: 'orange' },
        },
        { label: 'Completados', value: formateado(resumen?.tramitesCompletados) },
      ],
      buttonText: 'Ver trámites',
      path: '/tramites_notariales',
      permiso: 'tramites-notariales',
    },
    {
      title: 'Panel de Control',
      subtitle: 'Estadísticas generales',
      icon: BarChart3,
      stats: [
        { label: 'Total documentos', value: formateado(resumen?.archivosTotales) },
        { label: 'Actividad hoy', value: formateado(resumen?.actividadHoy) },
      ],
      buttonText: 'Ver estadísticas',
      path: '/paneldecontrol',
      permiso: 'panel-control',
    },
  ];

  // Indicadores de la API que no tenían lugar en las tarjetas principales.
  const indicadores = [
    { label: 'Archivos', value: resumen?.archivosTotales, icon: FileText, path: '/mis-archivos', permiso: 'mis-archivos' },
    { label: 'Carpetas', value: resumen?.carpetasTotales, icon: Folder, path: '/mis-archivos', permiso: 'mis-archivos' },
    { label: 'Dominios', value: resumen?.dominiosRegistrados, icon: Globe, path: '/dominios', permiso: 'dominios' },
    { label: 'Giros', value: resumen?.girosComerciales, icon: Briefcase, path: '/giroscomerciales', permiso: 'giros-comerciales' },
    { label: 'Trámites', value: resumen?.tramitesRegistrados, icon: FileCheck, path: '/tramites_notariales', permiso: 'tramites-notariales' },
    { label: 'Notificaciones', value: resumen?.notificacionesEnviadas, icon: Bell, path: '/notificaciones', permiso: 'enviar-notificaciones' },
  ];

  // Accesos rápidos: una entrada por módulo con ruta real.
  const accesosRapidos = [
    { label: 'Mis Archivos', icon: FolderOpen, path: '/mis-archivos', permiso: 'mis-archivos' },
    { label: 'Compartidos', icon: Share2, path: '/mis-archivos?tab=compartidos', permiso: 'compartidos' },
    { label: 'Recientes', icon: Clock, path: '/mis-archivos?tab=recientes', permiso: 'recientes' },
    { label: 'Trámites', icon: FileText, path: '/tramites_notariales', permiso: 'tramites-notariales' },
    { label: 'Bancos', icon: CreditCard, path: '/bank', permiso: 'banco' },
    { label: 'Primer Piso', icon: Building2, path: '/banca_primerpiso', permiso: 'banca-primer-piso' },
    { label: 'Segundo Piso', icon: Smartphone, path: '/banca_segundopiso', permiso: 'banca-segundo-piso' },
    { label: 'Giros', icon: Briefcase, path: '/giroscomerciales', permiso: 'giros-comerciales' },
    { label: 'Dominios', icon: Globe, path: '/dominios', permiso: 'dominios' },
    { label: 'Notificaciones', icon: Bell, path: '/notificaciones', permiso: 'enviar-notificaciones' },
    { label: 'Panel', icon: Settings, path: '/paneldecontrol', permiso: 'panel-control' },
  ];

  const actividades = Array.isArray(actividad) ? actividad : [];

  const renderBadge = (badge) => {
    const colorClasses = {
      orange: 'bg-orange-100 text-orange-800',
      blue: 'bg-blue-100 text-blue-800',
      green: 'bg-green-100 text-green-800',
    };
    return (
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${
          colorClasses[badge.color] || colorClasses.blue
        }`}
      >
        {badge.value}
      </span>
    );
  };

  const renderStatItem = (stat) => (
    <div className="flex items-center justify-between text-xs" key={stat.label}>
      <span className="text-gray-600">{stat.label}:</span>
      <div className="flex items-center gap-1">
        {stat.badge ? (
          renderBadge(stat.badge)
        ) : (
          <span className="font-semibold text-gray-900">{stat.value}</span>
        )}
      </div>
    </div>
  );

  const renderTarjeta = (item, index) => {
    const permitido = hasPermiso(item.permiso);
    return (
      <Card
        key={`${item.title}-${index}`}
        className={`tarjeta-modulo border shadow-sm transition-all duration-200 select-none ${
          permitido
            ? 'border-gray-200 bg-white hover:shadow-md cursor-pointer'
            : 'tarjeta-bloqueada border-gray-300 bg-gray-100 grayscale cursor-not-allowed'
        }`}
        onClick={() => handleCardClick(item)}
        aria-disabled={!permitido}
        title={permitido ? `Ir a ${item.title}` : 'Sin acceso a este módulo'}
      >
        <CardHeader className="pb-1 pt-2 px-3">
          <div className="flex items-center gap-2 mb-1">
            <div
              className={`w-6 h-6 rounded flex items-center justify-center flex-shrink-0 ${
                permitido ? 'bg-gray-100' : 'bg-gray-200'
              }`}
            >
              <item.icon className={`h-3.5 w-3.5 ${permitido ? 'text-gray-600' : 'text-gray-400'}`} />
            </div>
            <CardTitle className={`text-xs font-semibold ${permitido ? 'text-gray-900' : 'text-gray-500'}`}>
              {item.title}
            </CardTitle>
            {permitido ? (
              <ChevronRight className="h-3 w-3 text-gray-400 ml-auto" />
            ) : (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
                <Lock className="h-2.5 w-2.5" />
                Bloqueado
              </span>
            )}
          </div>
          <CardDescription className={`text-xs ${permitido ? 'text-gray-500' : 'text-gray-400'}`}>
            {item.subtitle}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0 pb-2 px-3">
          <div className="space-y-1 mb-2">
            {item.stats.map((stat) => (
              <div key={stat.label} className={permitido ? '' : 'bloqueado'}>
                {renderStatItem(stat)}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCardClick(item);
            }}
            disabled={!permitido}
            title={permitido ? item.buttonText : 'Sin acceso a este módulo'}
            className={`w-full py-1 px-2 rounded text-xs font-medium transition-colors ${
              permitido
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
            }`}
          >
            {permitido ? (
              item.buttonText
            ) : (
              <span className="inline-flex items-center justify-center gap-1">
                <Lock className="h-3 w-3" />
                Sin acceso
              </span>
            )}
          </button>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-auto p-3">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-gray-900 mb-1">
                Bienvenido de vuelta, {usuario?.nombreCompleto || 'usuario'}
              </h1>
              <p className="text-xs text-gray-600">
                Gestiona tus documentos financieros y procesos bancarios de manera eficiente.
              </p>
            </div>
            <button
              onClick={() => {
                recargarResumen();
                recargarActividad();
              }}
              className="inline-flex items-center gap-1 text-xs text-gray-600 hover:text-blue-600 px-2 py-1 rounded border border-gray-200 bg-white"
              disabled={isFetching}
              title="Volver a consultar los contadores y la actividad"
            >
              <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>

          {errorResumen && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4" />
              No se pudieron cargar los contadores.
              <button onClick={() => recargarResumen()} className="underline font-medium">
                Reintentar
              </button>
            </div>
          )}

          {cargandoResumen ? (
            <div className="flex items-center justify-center py-16 text-gray-500 gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Cargando indicadores…</span>
            </div>
          ) : (
            <>
              {/* Indicadores del resumen de la API */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
                {indicadores.map((indicador) => {
                  const permitido = hasPermiso(indicador.permiso);
                  return (
                    <button
                      key={indicador.label}
                      type="button"
                      onClick={() => permitido && navigate(indicador.path)}
                      disabled={!permitido}
                      title={
                        permitido
                          ? `Ir a ${indicador.label}`
                          : 'Sin acceso a este módulo'
                      }
                      aria-disabled={!permitido}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left shadow-sm transition-all ${
                        permitido
                          ? 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-md'
                          : 'border-gray-300 bg-gray-100 grayscale cursor-not-allowed'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded flex items-center justify-center flex-shrink-0 ${
                          permitido ? 'bg-blue-50' : 'bg-gray-200'
                        }`}
                      >
                        <indicador.icon
                          className={`h-4 w-4 ${permitido ? 'text-blue-600' : 'text-gray-400'}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-bold leading-tight ${
                            permitido ? 'text-gray-900' : 'text-gray-500'
                          }`}
                        >
                          {formateado(indicador.value)}
                        </p>
                        <p className={`text-xs truncate ${permitido ? 'text-gray-500' : 'text-gray-400'}`}>
                          {indicador.label}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                {mainStats.map(renderTarjeta)}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                {secondaryStats.map(renderTarjeta)}
              </div>
            </>
          )}

          {/* Accesos rápidos a todos los módulos */}
          <Card className="mb-3 border border-gray-200 bg-white shadow-sm">
            <CardHeader className="pb-1 pt-2 px-3">
              <CardTitle className="text-sm font-semibold text-gray-900">
                Accesos rápidos
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Atajos a los módulos que tienes habilitados
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 pb-2 px-3">
              <div className="flex flex-wrap gap-2">
                {accesosRapidos.map((acceso) => {
                  const permitido = hasPermiso(acceso.permiso);
                  return (
                    <button
                      key={acceso.label}
                      type="button"
                      onClick={() => permitido && navigate(acceso.path)}
                      disabled={!permitido}
                      aria-disabled={!permitido}
                      title={permitido ? `Ir a ${acceso.label}` : 'Sin acceso a este módulo'}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        permitido
                          ? 'border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-700'
                          : 'border-gray-300 bg-gray-100 text-gray-400 grayscale cursor-not-allowed'
                      }`}
                    >
                      <acceso.icon className="h-3.5 w-3.5" />
                      {acceso.label}
                      {permitido ? (
                        <ArrowRight className="h-3 w-3 opacity-60" />
                      ) : (
                        <Lock className="h-3 w-3 opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="mb-3 border border-gray-200 bg-white shadow-sm">
            <CardHeader className="pb-1 pt-2 px-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-900">
                  Actividad Reciente
                </CardTitle>
                <button
                  type="button"
                  onClick={() => navigate('/mis-archivos?tab=recientes')}
                  disabled={!hasPermiso('recientes')}
                  title={hasPermiso('recientes') ? 'Ver toda la actividad' : 'Sin acceso a este módulo'}
                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline disabled:text-gray-400 disabled:no-underline disabled:cursor-not-allowed"
                >
                  Ver todo
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="pt-0 pb-2 px-3">
              <div className="space-y-2">
                {cargandoActividad && (
                  <div className="flex items-center gap-2 text-xs text-gray-500 py-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Cargando actividad…
                  </div>
                )}

                {!cargandoActividad && errorActividad && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4" />
                    No se pudo cargar la actividad.
                    <button onClick={() => recargarActividad()} className="underline font-medium">
                      Reintentar
                    </button>
                  </div>
                )}

                {!cargandoActividad &&
                  !errorActividad &&
                  actividades.map((item, index) => {
                    const destino = RUTA_ACTIVIDAD[item.tipo] || {
                      path: '/mis-archivos?tab=recientes',
                      permiso: 'recientes',
                    };
                    const permitido = hasPermiso(destino.permiso);
                    return (
                      <button
                        key={`${item.id || index}-${item.fecha}`}
                        type="button"
                        onClick={() => permitido && navigate(destino.path)}
                        disabled={!permitido}
                        title={permitido ? 'Abrir el módulo relacionado' : 'Sin acceso a este módulo'}
                        className={`w-full text-left flex items-start gap-2 p-2 border border-gray-200 rounded transition-colors bg-white shadow-sm ${
                          permitido ? 'hover:bg-gray-50 cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                          <IconoActividad tipo={item.tipo} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-900">{item.titulo}</p>
                          <p className="text-xs text-gray-600 truncate">{item.descripcion}</p>
                        </div>
                        <span className="text-xs text-gray-500 flex-shrink-0">
                          {fechaRelativa(item.fecha)}
                        </span>
                      </button>
                    );
                  })}

                {!cargandoActividad && !errorActividad && actividades.length === 0 && (
                  <div className="mt-2 p-2 border border-gray-200 rounded bg-gray-50 shadow-sm">
                    <p className="text-xs text-gray-500 text-center">
                      Todavía no hay actividad registrada.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </main>

        <footer className="h-12 bg-white border-t border-gray-200 flex items-center justify-between px-3">
          <div className="text-xs text-gray-500">
            © 2026 FinDrive. Todos los derechos reservados.
          </div>
          <div className="text-xs text-gray-500">
            Sistema de gestión documental financiera
          </div>
        </footer>
      </div>
    </div>
  );
};

export default DashboardMain;
