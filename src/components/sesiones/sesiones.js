import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe2,
  Laptop,
  LogOut,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Users,
  WifiOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import { useSession } from '../../context/SessionContext';
import sesionesService from '../../apis/services/sesiones';
import { formatearFechaHora } from '../../utils/format';

/**
 * Módulo de sesiones (solo super administradores).
 *
 * Muestra quién está conectado y quién ya salió: hora de conexión, última
 * actividad, hora de cierre, dispositivo, navegador, sistema operativo,
 * ubicación aproximada por IP y el motivo del cierre (manual, inactividad o
 * cierre hecho por un administrador). Se refresca solo cada 30 segundos y el
 * administrador puede cerrar una sesión abierta con el botón de la fila.
 */

const TAMANO_PAGINA = 25;
const MS_REFRESCO = 30000;

const DURACION = (minutos) => {
  const total = Math.max(0, Math.round(Number(minutos) || 0));
  if (total < 1) return 'menos de 1 min';
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (!horas) return `${resto} min`;
  return `${horas} h ${String(resto).padStart(2, '0')} min`;
};

// Formato compacto para la tabla: "08/12 · 18:41". La fecha completa queda en el title.
const CORTO = (valor) => {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return `${fecha.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' })} · ${fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`;
};

const MOTIVOS = {
  manual: { texto: 'Cerró sesión', clase: 'bg-gray-100 text-gray-700' },
  inactividad: { texto: 'Inactividad', clase: 'bg-amber-100 text-amber-800' },
  administrador: { texto: 'Admin', clase: 'bg-rose-100 text-rose-700' },
  renovacion: { texto: 'Renovado', clase: 'bg-slate-100 text-slate-700' },
};

const IconoDispositivo = ({ dispositivo }) => {
  const clase = 'h-4 w-4 text-gray-500';
  if (dispositivo === 'Móvil') return <Smartphone className={clase} />;
  if (dispositivo === 'Tablet') return <Tablet className={clase} />;
  return <Monitor className={clase} />;
};

const Tarjeta = ({ icono: Icono, etiqueta, valor, detalle, tono }) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" data-testid={`resumen-${etiqueta}`}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{etiqueta}</p>
        <p className="mt-2 text-2xl font-bold text-gray-900">{valor}</p>
        {detalle && <p className="mt-1 text-xs text-gray-500">{detalle}</p>}
      </div>
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tono}`}>
        <Icono className="h-5 w-5" />
      </span>
    </div>
  </div>
);

const Sesiones = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { usuario } = useSession();
  const [buscar, setBuscar] = useState('');
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('todas');
  const [pagina, setPagina] = useState(1);
  const [porCerrar, setPorCerrar] = useState(null);
  const [cerrando, setCerrando] = useState(false);

  // La búsqueda espera 350 ms para no pedir en cada tecla.
  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      setBuscar(texto.trim());
      setPagina(1);
    }, 350);
    return () => window.clearTimeout(temporizador);
  }, [texto]);

  const consulta = useQuery({
    queryKey: ['sesiones', { buscar, estado, pagina }],
    queryFn: () => sesionesService.listar({ buscar, estado, pagina, tamano: TAMANO_PAGINA }),
    refetchInterval: MS_REFRESCO,
    refetchOnWindowFocus: true,
    staleTime: 10000,
  });

  const datos = consulta.data?.datos || [];
  const resumen = consulta.data?.resumen || {};
  const total = consulta.data?.total || 0;
  const paginas = Math.max(1, Math.ceil(total / TAMANO_PAGINA));
  const actualizado = consulta.dataUpdatedAt
    ? new Date(consulta.dataUpdatedAt).toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  const cerrarSesion = async () => {
    if (!porCerrar) return;
    setCerrando(true);
    try {
      await sesionesService.cerrar(porCerrar.id);
      toast.success(`Sesión de ${porCerrar.usuario} cerrada.`);
      setPorCerrar(null);
      queryClient.invalidateQueries({ queryKey: ['sesiones'] });
    } catch (error) {
      toast.error(error?.mensaje || 'No se pudo cerrar la sesión.');
    } finally {
      setCerrando(false);
    }
  };

  const filas = useMemo(
    () =>
      datos.map((fila) => {
        const motivo = fila.motivoCierre ? MOTIVOS[fila.motivoCierre] : null;
        const esUnoMismo = fila.usuario === usuario?.nombreUsuario;
        return { ...fila, motivo, esUnoMismo };
      }),
    [datos, usuario]
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <div className="flex h-12 items-center border-b border-gray-200 bg-white px-6">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-gray-600 transition-colors hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        <main className="flex-1 overflow-auto p-6 md:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-6 w-6 text-blue-600" />
                <h1 className="text-2xl font-bold text-gray-900">Sesiones de usuarios</h1>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                  Super admin
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-600">
                Conexiones, dispositivo, ubicación y hora de cierre de todos los usuarios. Las
                sesiones sin actividad se cierran automáticamente a los{' '}
                {resumen.minutosInactividad ?? 10} minutos.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">Actualizado {actualizado}</span>
              <button
                type="button"
                onClick={() => consulta.refetch()}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                <RefreshCw className={`h-4 w-4 ${consulta.isFetching ? 'animate-spin' : ''}`} />
                Actualizar
              </button>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tarjeta
              icono={Activity}
              etiqueta="Conectados ahora"
              valor={resumen.conectados ?? 0}
              detalle="Sesiones abiertas"
              tono="bg-emerald-100 text-emerald-700"
            />
            <Tarjeta
              icono={Clock}
              etiqueta="Sesiones de hoy"
              valor={resumen.sesionesHoy ?? 0}
              detalle="Desde las 00:00"
              tono="bg-blue-100 text-blue-700"
            />
            <Tarjeta
              icono={Users}
              etiqueta="Usuarios hoy"
              valor={resumen.usuariosHoy ?? 0}
              detalle="Usuarios distintos"
              tono="bg-indigo-100 text-indigo-700"
            />
            <Tarjeta
              icono={WifiOff}
              etiqueta="Cerradas por inactividad"
              valor={resumen.cerradasPorInactividad ?? 0}
              detalle="Hoy"
              tono="bg-amber-100 text-amber-700"
            />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={texto}
                onChange={(event) => setTexto(event.target.value)}
                placeholder="Buscar por usuario, ubicación, dispositivo o IP"
                aria-label="Buscar sesiones"
                className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            <div className="flex rounded-lg border border-gray-300 p-1">
              {[
                { clave: 'todas', texto: 'Todas' },
                { clave: 'activa', texto: 'Conectados' },
                { clave: 'cerrada', texto: 'Cerradas' },
              ].map((opcion) => (
                <button
                  key={opcion.clave}
                  type="button"
                  onClick={() => {
                    setEstado(opcion.clave);
                    setPagina(1);
                  }}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    estado === opcion.clave
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {opcion.texto}
                </button>
              ))}
            </div>
            <span className="text-sm text-gray-500">{total} sesiones</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            {consulta.isLoading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
                <RefreshCw className="h-4 w-4 animate-spin" /> Cargando sesiones…
              </div>
            ) : consulta.isError ? (
              <div className="p-12 text-center">
                <p className="mb-3 text-sm text-rose-600">
                  {consulta.error?.mensaje || 'No se pudieron cargar las sesiones.'}
                </p>
                <button
                  type="button"
                  onClick={() => consulta.refetch()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Reintentar
                </button>
              </div>
            ) : filas.length === 0 ? (
              <div className="p-12 text-center text-sm text-gray-500">
                No hay sesiones que coincidan con el filtro.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm" data-testid="tabla-sesiones">
                  <thead className="bg-gray-50">
                    <tr>
                      {[
                        { titulo: 'Usuario' },
                        { titulo: 'Conexión' },
                        { titulo: 'Última actividad' },
                        { titulo: 'Cierre' },
                        { titulo: 'Duración' },
                        { titulo: 'Dispositivo' },
                        { titulo: 'Ubicación' },
                        // La IP se oculta en pantallas angostas para no cortar la ubicación.
                        { titulo: 'IP', clase: 'hidden 2xl:table-cell' },
                        { titulo: 'Estado' },
                      ].map(({ titulo, clase = '' }) => (
                        <th
                          key={titulo || 'acciones'}
                          scope="col"
                          className={`whitespace-nowrap px-2.5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 ${clase}`}
                        >
                          {titulo}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filas.map((fila) => (
                      <tr key={fila.id} className="hover:bg-gray-50" data-testid={`sesion-${fila.id}`}>
                        <td className="whitespace-nowrap px-2.5 py-3">
                          <div className="font-medium text-gray-900">{fila.usuario}</div>
                          <div
                            className="max-w-[190px] truncate text-xs text-gray-500"
                            title={`${fila.nombreCompleto}${fila.nivelAcceso ? ` · ${fila.nivelAcceso}` : ''}`}
                          >
                            {fila.nombreCompleto}
                            {fila.nivelAcceso ? ` · ${fila.nivelAcceso}` : ''}
                          </div>
                        </td>
                        <td
                          className="whitespace-nowrap px-2.5 py-3 text-gray-700"
                          title={formatearFechaHora(fila.fechaInicio)}
                          data-testid={`conexion-${fila.id}`}
                        >
                          {CORTO(fila.fechaInicio)}
                        </td>
                        <td
                          className="whitespace-nowrap px-2.5 py-3 text-gray-700"
                          title={formatearFechaHora(fila.ultimaActividad)}
                        >
                          {fila.activa ? CORTO(fila.ultimaActividad) : '—'}
                        </td>
                        <td
                          className="whitespace-nowrap px-2.5 py-3 text-gray-700"
                          title={formatearFechaHora(fila.fechaCierre)}
                          data-testid={`cierre-${fila.id}`}
                        >
                          {fila.fechaCierre ? CORTO(fila.fechaCierre) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-gray-700">
                          {DURACION(fila.duracionMinutos)}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3">
                          <div className="flex items-center gap-2 text-gray-700">
                            <IconoDispositivo dispositivo={fila.dispositivo} />
                            <div>
                              <div className="text-xs font-medium text-gray-800">
                                {fila.dispositivo || 'Desconocido'}
                              </div>
                              <div className="text-xs text-gray-500">
                                {[fila.navegador, fila.sistemaOperativo].filter(Boolean).join(' · ') || '—'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3">
                          <div className="flex items-center gap-1 text-gray-700">
                            <MapPin className="h-3.5 w-3.5 text-gray-400" />
                            <span className="max-w-[140px] truncate" title={fila.ubicacion || ''}>
                              {fila.ubicacion || 'No disponible'}
                            </span>
                          </div>
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3 2xl:table-cell">
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                            <Globe2 className="h-3.5 w-3.5 text-gray-400" />
                            {fila.ip || '—'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {fila.activa ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-800">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                                En línea
                              </span>
                            ) : (
                              <span
                                title={fila.motivo?.texto || 'Cerrada'}
                                className={`inline-flex rounded-full px-1.5 py-0.5 text-xs font-medium ${
                                  fila.motivo?.clase || 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {fila.motivo?.texto || 'Cerrada'}
                              </span>
                            )}
                            {fila.activa && !fila.esUnoMismo && (
                              <button
                                type="button"
                                onClick={() => setPorCerrar(fila)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-0.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50"
                                title="Cerrar esta sesión"
                              >
                                <LogOut className="h-3 w-3" />
                                Cerrar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-4 py-3">
              <span className="text-xs text-gray-500">
                Página {pagina} de {paginas}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={pagina <= 1}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPagina((p) => Math.min(paginas, p + 1))}
                  disabled={pagina >= paginas}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 disabled:opacity-40"
                >
                  Siguiente <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-2 text-xs text-gray-500">
            <Laptop className="h-3.5 w-3.5" />
            El dispositivo, navegador y sistema operativo se detectan del User-Agent; la ubicación es
            aproximada (por IP) y puede mostrar "Red local" si el acceso es desde la misma red.
          </p>
        </main>

        <Footer />
      </div>

      {porCerrar && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-2 text-lg font-semibold text-gray-900">Cerrar sesión</h2>
            <p className="mb-5 text-sm text-gray-600">
              Se cerrará la sesión de <span className="font-medium">{porCerrar.usuario}</span> en{' '}
              {porCerrar.dispositivo || 'su dispositivo'}. Tendrá que iniciar sesión de nuevo.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPorCerrar(null)}
                disabled={cerrando}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={cerrarSesion}
                disabled={cerrando}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sesiones;
