import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  FolderOpen,
  Share2,
  Clock,
  CreditCard,
  Settings,
  FileText,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Briefcase,
  Smartphone,
  Globe,
  ClipboardList,
  Activity,
} from 'lucide-react';
import { useSession } from '../../context/SessionContext';
import { iniciales, urlAvatar } from '../../utils/format';

/**
 * Menú lateral.
 *
 * Cada entrada declara la clave de permiso que necesita. El menú se arma con
 * los permisos del JWT: si el rol no tiene el módulo, no aparece. El backend
 * sigue validando en cada endpoint, así que ocultar aquí no es la seguridad,
 * solo evita pantallas que responderían 403.
 */
const Sidebar = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, hasPermiso, esAdministrador } = useSession();
  const fotoPerfil = urlAvatar(usuario?.avatar);

  const isActiveRoute = (path, tab = null) => {
    if (tab) {
      return (
        location.pathname === '/mis-archivos' &&
        new URLSearchParams(location.search).get('tab') === tab
      );
    }
    return location.pathname === path;
  };

  // Secciones del Panel de Control (?section=) para el hover del menú.

  const SECCIONES_PANEL = { resumen: 'Resumen', usuarios: 'Usuarios', roles: 'Roles y Niveles', configuraciones: 'Configuraciones' };


  const menuItems = [
    {
      icon: Home,
      label: 'Inicio',
      path: '/dashboard',
      permiso: 'inicio',
      active: isActiveRoute('/dashboard'),
    },
    {
      icon: FolderOpen,
      label: 'Mis Archivos',
      path: '/mis-archivos?tab=mis-archivos',
      permiso: 'mis-archivos',
      active:
        isActiveRoute('/mis-archivos', 'mis-archivos') ||
        (location.pathname === '/mis-archivos' &&
          !new URLSearchParams(location.search).get('tab')),
    },
    {
      icon: Share2,
      label: 'Compartidos',
      path: '/mis-archivos?tab=compartidos',
      permiso: 'compartidos',
      active: isActiveRoute('/mis-archivos', 'compartidos'),
    },
    {
      icon: Clock,
      label: 'Recientes',
      path: '/mis-archivos?tab=recientes',
      permiso: 'recientes',
      active: isActiveRoute('/mis-archivos', 'recientes'),
    },
  ];

  const moduleItems = [
    {
      icon: CreditCard,
      label: 'Banca Primer Piso',
      path: '/banca_primerpiso',
      permiso: 'banca-primer-piso',
      active: isActiveRoute('/banca_primerpiso'),
    },
    {
      icon: Smartphone,
      label: 'Banca Segundo Piso',
      path: '/banca_segundopiso',
      permiso: 'banca-segundo-piso',
      active: isActiveRoute('/banca_segundopiso'),
    },
    {
      icon: FileText,
      label: 'Trámites Notariales',
      path: '/tramites_notariales',
      permiso: 'tramites-notariales',
      active: isActiveRoute('/tramites_notariales'),
    },
    {
      icon: ClipboardList,
      label: 'Control de Expedientes',
      path: '/control-expedientes',
      permiso: 'tramites-notariales',
      active: isActiveRoute('/control-expedientes'),
    },
    {
      icon: Landmark,
      label: 'Banco',
      path: '/bank',
      permiso: 'banco',
      active: isActiveRoute('/bank'),
    },
    {
      icon: Briefcase,
      label: 'Giros Comerciales',
      path: '/giroscomerciales',
      permiso: 'giros-comerciales',
      active: isActiveRoute('/giroscomerciales'),
    },
    {
      icon: Globe,
      label: 'Dominios',
      path: '/dominios',
      permiso: 'dominios',
      active: isActiveRoute('/dominios'),
    },
    {
      icon: BarChart3,
      label: 'Panel de Control',
      path: '/paneldecontrol?section=resumen',
      permiso: 'panel-control',
      active:
        isActiveRoute('/paneldecontrol') &&
        new URLSearchParams(location.search).get('section') !== 'configuraciones',
      // Indica en el hover en qué sección del Panel de Control estás.
      tooltip:
        isActiveRoute('/paneldecontrol')
          ? `Sección actual: ${SECCIONES_PANEL[new URLSearchParams(location.search).get('section')] || 'Resumen'}`
          : null,
    },
    {
      icon: Settings,
      label: 'Configuraciones',
      path: '/paneldecontrol?section=configuraciones',
      permiso: 'configuraciones',
      active:
        isActiveRoute('/paneldecontrol') &&
        new URLSearchParams(location.search).get('section') === 'configuraciones',
      tooltip: isActiveRoute('/paneldecontrol') &&
        new URLSearchParams(location.search).get('section') === 'configuraciones'
          ? 'Sección actual: Configuraciones'
          : null,
    },
    {
      icon: Bell,
      label: 'Enviar Notificaciones',
      path: '/notificaciones',
      permiso: 'enviar-notificaciones',
      active: isActiveRoute('/notificaciones'),
    },
    {
      // Solo super administradores: monitoreo de todas las sesiones.
      icon: Activity,
      label: 'Sesiones',
      path: '/sesiones',
      permiso: 'panel-control',
      soloAdmin: true,
      active: isActiveRoute('/sesiones'),
    },
  ];

  const visiblesPrincipales = useMemo(
    () =>
      menuItems.filter(
        (item) => hasPermiso(item.permiso) && (!item.soloAdmin || esAdministrador)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [menuItems, hasPermiso, esAdministrador, location.pathname, location.search]
  );

  const visiblesModulos = useMemo(
    () => moduleItems.filter((item) => hasPermiso(item.permiso)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [moduleItems, hasPermiso, location.pathname, location.search]
  );

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);
  const handleNavigation = (path) => navigate(path);

  const renderItem = (item) => (
    <div key={item.path} className="relative group">
      <button
        onClick={() => handleNavigation(item.path)}
        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
          item.active
            ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-700'
            : 'text-gray-700 hover:bg-blue-50 hover:text-blue-600'
        }`}
      >
        <item.icon className="h-4 w-4 flex-shrink-0" />
        {!isCollapsed && <span>{item.label}</span>}
      </button>
      {isCollapsed && (
        <div className="absolute left-full top-0 ml-2 px-2 py-1 bg-blue-600 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
          {item.tooltip || item.label}
        </div>
      )}
      {!isCollapsed && item.tooltip && (
        <div className="absolute left-full top-0 ml-2 px-2.5 py-1.5 bg-gray-900 text-white text-xs rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 pointer-events-none whitespace-nowrap z-50">
          {item.tooltip}
        </div>
      )}
    </div>
  );

  return (
    <aside
      className={`${
        isCollapsed ? 'w-16' : 'w-64'
      } bg-white border-r border-gray-200 flex flex-col transition-all duration-300 h-screen`}
    >
      <div className="h-16 border-b border-gray-200 flex items-center justify-between px-4">
        {!isCollapsed && (
          <div className="flex items-center gap-2">
            <img
              src="/assets/logos/logo.png"
              alt="FinDrive Logo"
              className="w-8 h-8 object-contain"
              onError={(e) => {
                e.target.style.display = 'none';
                if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center hidden">
              <span className="text-white font-bold text-sm">F</span>
            </div>
            <span className="font-bold text-xl text-gray-900">FinDrive</span>
          </div>
        )}

        {isCollapsed && (
          <div className="flex items-center justify-center w-full">
            <img
              src="/assets/logos/logo.png"
              alt="FinDrive Logo"
              className="w-8 h-8 object-contain"
              onError={(e) => {
                e.target.style.display = 'none';
                if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center hidden">
              <span className="text-white font-bold text-sm">F</span>
            </div>
          </div>
        )}

        <button
          onClick={toggleSidebar}
          className="p-1 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-colors"
          aria-label={isCollapsed ? 'Expandir menú' : 'Colapsar menú'}
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4 text-gray-600" />
          ) : (
            <ChevronLeft className="h-4 w-4 text-gray-600" />
          )}
        </button>
      </div>

      <nav className="flex-1 px-4 py-4 overflow-y-auto">
        <div className="space-y-1 mb-6">{visiblesPrincipales.map(renderItem)}</div>

        <div>
          {!isCollapsed && (
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Módulos
            </h3>
          )}
          <div className="space-y-1">{visiblesModulos.map(renderItem)}</div>
        </div>
      </nav>

      <div className="h-14 px-4 border-t border-gray-200 flex items-center">
        {!isCollapsed ? (
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="w-8 h-8 shrink-0 overflow-hidden rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 p-[2px]">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white text-xs font-medium text-blue-600">
                {fotoPerfil ? (
                  <img src={fotoPerfil} alt="Foto de perfil" className="h-full w-full object-cover" />
                ) : (
                  iniciales(usuario?.nombreCompleto || '')
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {usuario?.nombreCompleto || 'Usuario'}
              </p>
              <p className="text-[11px] text-gray-500 truncate">{usuario?.rol || ''}</p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center w-full">
            <div className="w-8 h-8 overflow-hidden rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 p-[2px]">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white text-xs font-medium text-blue-600">
                {fotoPerfil ? (
                  <img src={fotoPerfil} alt="Foto de perfil" className="h-full w-full object-cover" />
                ) : (
                  iniciales(usuario?.nombreCompleto || '')
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
