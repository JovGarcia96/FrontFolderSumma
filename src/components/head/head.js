import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Sun,
  Moon,
  User,
  LogOut,
  Settings,
  ChevronDown,
  Loader2,
  FileText,
  Folder,
  X,
} from 'lucide-react';
import { useSession } from '../../context/SessionContext';
import { useBusqueda, useNotificaciones, useNotificacionesResumen } from '../../hooks/queries';
import useApiMutation from '../../hooks/useApiMutation';
import { notificacionesService } from '../../apis/services/notificaciones';
import { adaptNotificacion } from '../../apis/adapters';
import { iniciales } from '../../utils/format';

/**
 * Cabecera común.
 *
 * - Búsqueda global: consulta /api/Busqueda con debounce de 300 ms y muestra
 *   archivos, carpetas y otros resultados que el backend ya filtró por ACL.
 *   Al elegir un archivo se abre Mis Archivos con el término aplicado.
 * - Campana: número real de notificaciones sin leer (refresco cada minuto).
 * - Menú de usuario: datos de la sesión y cierre de sesión contra la API
 *   (revoca el refresh token; no solo borra el localStorage).
 */
const Header = () => {
  const navigate = useNavigate();
  const { usuario, cerrarSesion, esAdministrador, hasPermiso } = useSession();

  // Tema claro/oscuro: se guarda en el navegador y se aplica al <html> para que
  // todo el sitio (no solo la cabecera) cambie de contraste.
  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      return localStorage.getItem('findrive-tema') === 'oscuro';
    } catch {
      return false;
    }
  });
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [termino, setTermino] = useState('');
  const [terminoDebounced, setTerminoDebounced] = useState('');
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  const [panelNotificaciones, setPanelNotificaciones] = useState(false);
  const userMenuRef = useRef(null);
  const buscadorRef = useRef(null);
  const notiRef = useRef(null);

  const { data: resumenNotificaciones } = useNotificacionesResumen();
  const { data: bandeja } = useNotificaciones({ limite: 12 });
  const notificacionesRecientes = useMemo(
    () => (Array.isArray(bandeja) ? bandeja : []).map(adaptNotificacion),
    [bandeja]
  );
  const marcarTodasLeidas = useApiMutation(() => notificacionesService.marcarTodasLeidas(), {
    invalidate: ['notificaciones'],
  });
  const { data: resultados, isFetching } = useBusqueda(terminoDebounced);

  useEffect(() => {
    const temporizador = setTimeout(() => setTerminoDebounced(termino), 300);
    return () => clearTimeout(temporizador);
  }, [termino]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    document.documentElement.style.backgroundColor = isDarkMode ? '#000000' : '';
    document.documentElement.style.colorScheme = isDarkMode ? 'dark' : '';
    try {
      localStorage.setItem('findrive-tema', isDarkMode ? 'oscuro' : 'claro');
    } catch {
      // Navegador en modo privado: el tema solo dura la sesión.
    }
  }, [isDarkMode]);

  useEffect(() => {
    const alClicFuera = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
      if (buscadorRef.current && !buscadorRef.current.contains(event.target)) {
        setBuscadorAbierto(false);
      }
      if (notiRef.current && !notiRef.current.contains(event.target)) {
        setPanelNotificaciones(false);
      }
    };
    document.addEventListener('mousedown', alClicFuera);
    return () => document.removeEventListener('mousedown', alClicFuera);
  }, []);

  const totalResultados = useMemo(() => {
    if (!resultados) return 0;
    return (
      (resultados.archivos?.length || 0) +
      (resultados.carpetas?.length || 0) +
      (resultados.otros?.length || 0)
    );
  }, [resultados]);

  const abrirResultado = (resultado) => {
    setBuscadorAbierto(false);
    setTermino('');
    if (resultado.tipo === 'archivo') {
      // Cada archivo se abre en el módulo al que pertenece y al que el usuario
      // tiene acceso (la búsqueda ya viene filtrada por permisos).
      const porModulo = {
        tramites_notariales: '/tramites_notariales',
        banca_primer_piso: '/banca_primerpiso',
        banca_segundopiso: '/banca_segundopiso',
        banco: '/bank',
        giroscomerciales: '/giroscomerciales',
        dominios: '/dominios',
      };
      const destino = porModulo[resultado.moduloOrigen] || '/mis-archivos';
      const tab = destino === '/mis-archivos' ? '&tab=mis-archivos' : '';
      navigate(`${destino}?buscar=${encodeURIComponent(resultado.nombre)}${tab}`);
      return;
    }
    if (resultado.tipo === 'carpeta') {
      navigate(`/mis-archivos?tab=mis-archivos&carpeta=${resultado.id}`);
      return;
    }
    if (resultado.ruta) navigate(resultado.ruta);
  };

  const sinLeer = resumenNotificaciones?.noLeidas || 0;

  return (
    <header className="bg-white border-b border-gray-200 h-16 flex items-center px-4">
      <div className="flex items-center justify-between w-full gap-4">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold text-gray-900">Inicio</h1>
        </div>

        {/* Búsqueda global */}
        <div className="flex-1 max-w-md mx-4 relative" ref={buscadorRef}>
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={termino}
            onChange={(e) => {
              setTermino(e.target.value);
              setBuscadorAbierto(true);
            }}
            onFocus={() => setBuscadorAbierto(true)}
            placeholder="Buscar archivos y carpetas..."
            className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 text-sm"
            aria-label="Búsqueda global"
          />
          {termino && (
            <button
              type="button"
              onClick={() => setTermino('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {buscadorAbierto && termino.trim().length >= 2 && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-auto">
              {isFetching && (
                <div className="flex items-center gap-2 px-3 py-2 text-xs text-gray-500">
                  <Loader2 className="h-3 w-3 animate-spin" /> Buscando…
                </div>
              )}
              {!isFetching && totalResultados === 0 && (
                <p className="px-3 py-3 text-xs text-gray-500">
                  Sin resultados para “{termino}”.
                </p>
              )}
              {(resultados?.archivos || []).map((archivo) => (
                <button
                  key={`archivo-${archivo.id}`}
                  onClick={() => abrirResultado({ ...archivo, tipo: 'archivo' })}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50"
                >
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span className="text-sm text-gray-800 truncate">{archivo.nombre}</span>
                </button>
              ))}
              {(resultados?.carpetas || []).map((carpeta) => (
                <button
                  key={`carpeta-${carpeta.id}`}
                  onClick={() => abrirResultado({ ...carpeta, tipo: 'carpeta' })}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50"
                >
                  <Folder className="h-4 w-4 text-amber-500" />
                  <span className="text-sm text-gray-800 truncate">{carpeta.nombre}</span>
                </button>
              ))}
              {(resultados?.otros || []).map((otro, indice) => (
                <button
                  key={`otro-${indice}`}
                  onClick={() => abrirResultado(otro)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50"
                >
                  <Search className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-800 truncate">
                    {otro.nombre} <span className="text-xs text-gray-400">· {otro.categoria}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Notificaciones: campana general para todos los usuarios */}
          <div className="relative" ref={notiRef}>
            <button
              onClick={() => setPanelNotificaciones((previo) => !previo)}
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label={`Notificaciones${sinLeer ? `, ${sinLeer} sin leer` : ''}`}
              title="Notificaciones"
            >
              <Bell className="h-4 w-4 text-gray-600" />
              {sinLeer > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 rounded-full flex items-center justify-center">
                  <span className="text-[10px] text-white font-bold">
                    {sinLeer > 99 ? '99+' : sinLeer}
                  </span>
                </span>
              )}
            </button>

            {panelNotificaciones && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">Notificaciones</p>
                  <button
                    onClick={() => marcarTodasLeidas.mutate()}
                    disabled={marcarTodasLeidas.isPending || sinLeer === 0}
                    className="text-xs text-blue-600 hover:text-blue-800 disabled:text-gray-400"
                  >
                    Marcar todas como leídas
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                  {notificacionesRecientes.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-gray-500 text-center">No hay notificaciones.</p>
                  ) : (
                    notificacionesRecientes.map((n) => (
                      <div key={n.id} className={`px-4 py-3 ${n.leida ? 'bg-white' : 'bg-blue-50/60'}`}>
                        <div className="flex items-start gap-2">
                          {!n.leida && <span className="mt-1 h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{n.titulo}</p>
                            <p className="text-xs text-gray-600 line-clamp-2">{n.mensaje}</p>
                            <p className="text-[11px] text-gray-400 mt-1">{n.fechaRelativa || n.fecha}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {hasPermiso('enviar-notificaciones') && (
                  <div className="px-4 py-2 border-t border-gray-100 text-right">
                    <button
                      onClick={() => {
                        setPanelNotificaciones(false);
                        navigate('/notificaciones');
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-800"
                    >
                      Ver todas
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setIsDarkMode((prev) => !prev)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Cambiar tema"
          >
            {isDarkMode ? (
              <Sun className="h-4 w-4 text-gray-600" />
            ) : (
              <Moon className="h-4 w-4 text-gray-600" />
            )}
          </button>

          {/* Menú de usuario */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu((prev) => !prev)}
              className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center hover:bg-gray-800 transition-colors cursor-pointer group relative overflow-hidden"
              title="Menú de usuario"
            >
              {usuario?.avatar ? (
                <img src={usuario.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <>
                  <User className="h-4 w-4 text-white" />
                  <span className="sr-only">{usuario?.nombreCompleto}</span>
                </>
              )}
              <ChevronDown className="h-3 w-3 text-white absolute -bottom-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                <div className="px-4 py-2 border-b border-gray-200 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-semibold text-blue-700">
                    {iniciales(usuario?.nombreCompleto || '')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {usuario?.nombreCompleto || 'Usuario'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {usuario?.correoElectronico || ''}
                    </p>
                    <p className="text-[11px] text-blue-600">{usuario?.rol || ''}</p>
                  </div>
                </div>

                {esAdministrador && (
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      navigate('/paneldecontrol');
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 transition-colors flex items-center gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    Configuración
                  </button>
                )}

                <button
                  onClick={async () => {
                    setShowUserMenu(false);
                    await cerrarSesion();
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2 border-t border-gray-200 mt-2 pt-2"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
