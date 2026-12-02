import React, { useMemo } from 'react';
import {
  FileText,
  FolderOpen,
  FolderUp,
  HardDrive,
  Loader2,
  RefreshCw,
  Upload,
  User,
} from 'lucide-react';
import { useMisSubidas, useSubidasUsuarios } from '../../hooks/queries';
import { formatearFechaHora, formatearTamano } from './formato';

/**
 * Historial de lo que subió cada usuario.
 *
 * - Administrador: GET /api/Archivos/subidas-usuarios (solo admin; el resto
 *   recibe 403, por eso esa consulta vive en un componente que solo se monta
 *   cuando esAdministrador). Muestra totales por usuario y últimas subidas.
 * - Usuario: GET /api/Archivos/mis-subidas, con su propio historial.
 *
 * La consulta de administrador no se ejecuta para otros roles: el hook se
 * encuentra dentro de <SubidasGlobales />, que solo se renderiza para admin.
 */

const BloqueCargando = ({ texto }) => (
  <div className="flex items-center gap-2 text-sm text-gray-600">
    <Loader2 className="h-4 w-4 animate-spin" />
    {texto}
  </div>
);

const BloqueError = ({ mensaje, onReintentar }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
    <span className="text-sm text-red-700">{mensaje}</span>
    <button
      type="button"
      onClick={onReintentar}
      className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
    >
      Reintentar
    </button>
  </div>
);

const EstadoVacio = ({ titulo, detalle }) => (
  <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
    <FolderOpen className="mx-auto h-8 w-8 text-gray-400" />
    <p className="mt-2 text-sm font-medium text-gray-700">{titulo}</p>
    {detalle && <p className="mt-1 text-sm text-gray-500">{detalle}</p>}
  </div>
);

const EncabezadoSeccion = ({ subtitulo, onActualizar, actualizando }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <FolderUp className="h-5 w-5 text-blue-600" />
        Historial de subidas
      </h2>
      <p className="mt-1 text-sm text-gray-600">{subtitulo}</p>
    </div>
    <button
      type="button"
      onClick={onActualizar}
      disabled={actualizando}
      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
    >
      <RefreshCw className={`h-4 w-4 ${actualizando ? 'animate-spin' : ''}`} />
      {actualizando ? 'Actualizando...' : 'Actualizar'}
    </button>
  </div>
);

// ── Administrador: totales por usuario y subidas recientes ─────────────────
const SubidasGlobales = () => {
  const subidasQuery = useSubidasUsuarios(20);
  const datos = subidasQuery.data;

  const totales = useMemo(
    () => (Array.isArray(datos?.totales) ? datos.totales : []),
    [datos]
  );
  const recientes = useMemo(
    () => (Array.isArray(datos?.recientes) ? datos.recientes : []),
    [datos]
  );

  const bytesTotales = useMemo(
    () => totales.reduce((suma, fila) => suma + (Number(fila.bytes) || 0), 0),
    [totales]
  );
  const archivosTotales = useMemo(
    () => totales.reduce((suma, fila) => suma + (Number(fila.total) || 0), 0),
    [totales]
  );

  return (
    <section className="bg-white rounded-2xl border border-gray-200 shadow-sm">
      <div className="p-6 pb-4">
        <EncabezadoSeccion
          subtitulo="Totales por usuario y últimas subidas registradas en el sistema."
          onActualizar={() => subidasQuery.refetch()}
          actualizando={subidasQuery.isFetching}
        />

        {!subidasQuery.isLoading && !subidasQuery.isError && totales.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800">
              <User className="h-3 w-3" />
              {totales.length} {totales.length === 1 ? 'usuario' : 'usuarios'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
              <FileText className="h-3 w-3" />
              {archivosTotales} {archivosTotales === 1 ? 'archivo' : 'archivos'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
              <HardDrive className="h-3 w-3" />
              {formatearTamano(bytesTotales)} en total
            </span>
          </div>
        )}
      </div>

      <div className="px-6 pb-6">
        {subidasQuery.isLoading ? (
          <BloqueCargando texto="Cargando historial de subidas..." />
        ) : subidasQuery.isError ? (
          <BloqueError
            mensaje={subidasQuery.error?.message || 'No se pudo cargar el historial de subidas.'}
            onReintentar={() => subidasQuery.refetch()}
          />
        ) : (
          <>
            {/* Totales por usuario */}
            {totales.length === 0 ? (
              <EstadoVacio
                titulo="Aún no hay subidas registradas"
                detalle="Cuando un usuario suba un archivo, aquí aparecerán sus totales."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {totales.map((fila) => (
                  <div
                    key={fila.usuarioId}
                    className="rounded-xl border border-gray-200 p-4 transition-shadow hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-900">{fila.nombre || 'Usuario'}</p>
                        <p className="truncate text-xs text-gray-500">@{fila.usuario || '—'}</p>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-xs text-gray-500">Archivos</dt>
                        <dd className="font-semibold text-gray-900">{fila.total ?? 0}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500">Tamaño</dt>
                        <dd className="font-semibold text-gray-900">{formatearTamano(fila.bytes)}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs text-gray-500">Última subida</dt>
                        <dd className="text-gray-800">{formatearFechaHora(fila.ultimaSubida)}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            )}

            {/* Últimas subidas */}
            <div className="mt-6">
              <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
                <Upload className="h-4 w-4" />
                Últimas subidas
              </h3>

              {recientes.length === 0 ? (
                <div className="mt-3">
                  <EstadoVacio titulo="Sin subidas recientes" detalle="Las últimas subidas del sistema aparecerán aquí." />
                </div>
              ) : (
                <>
                  <div className="mt-3 hidden overflow-x-auto md:block">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                          <th className="py-2 pr-4 font-medium">Archivo</th>
                          <th className="py-2 pr-4 font-medium">Carpeta</th>
                          <th className="py-2 pr-4 font-medium">Usuario</th>
                          <th className="py-2 pr-4 font-medium">Tamaño</th>
                          <th className="py-2 font-medium">Fecha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {recientes.map((fila) => (
                          <tr key={fila.historialId} className="transition-colors hover:bg-gray-50">
                            <td className="max-w-xs py-3 pr-4">
                              <span className="flex items-center gap-2 font-medium text-gray-900">
                                <FileText className="h-4 w-4 flex-shrink-0 text-blue-500" />
                                <span className="truncate">{fila.nombre || 'Archivo'}</span>
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-gray-700">{fila.carpeta || '—'}</td>
                            <td className="py-3 pr-4 text-gray-700">{fila.usuario || '—'}</td>
                            <td className="whitespace-nowrap py-3 pr-4 text-gray-700">
                              {formatearTamano(fila.tamano)}
                            </td>
                            <td className="whitespace-nowrap py-3 text-gray-600">
                              {formatearFechaHora(fila.fecha)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ul className="mt-3 space-y-3 md:hidden">
                    {recientes.map((fila) => (
                      <li key={fila.historialId} className="rounded-xl border border-gray-200 p-4">
                        <div className="flex items-start gap-3">
                          <FileText className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-500" />
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900">{fila.nombre || 'Archivo'}</p>
                            <p className="text-sm text-gray-600">{fila.carpeta || 'Sin carpeta'}</p>
                            <p className="mt-1 text-xs text-gray-500">
                              {fila.usuario || '—'} · {formatearTamano(fila.tamano)} ·{' '}
                              {formatearFechaHora(fila.fecha)}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

// ── Usuario: su propio historial de subidas ────────────────────────────────
const MisSubidas = () => {
  const misSubidasQuery = useMisSubidas(50);
  const subidas = useMemo(
    () => (Array.isArray(misSubidasQuery.data) ? misSubidasQuery.data : []),
    [misSubidasQuery.data]
  );

  return (
    <section className="bg-white rounded-2xl border border-gray-200 shadow-sm">
      <div className="p-6 pb-4">
        <EncabezadoSeccion
          subtitulo="Los archivos que has subido, con su carpeta, tamaño y fecha."
          onActualizar={() => misSubidasQuery.refetch()}
          actualizando={misSubidasQuery.isFetching}
        />

        {!misSubidasQuery.isLoading && !misSubidasQuery.isError && subidas.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
              <FileText className="h-3 w-3" />
              {subidas.length} {subidas.length === 1 ? 'archivo subido' : 'archivos subidos'}
            </span>
          </div>
        )}
      </div>

      <div className="px-6 pb-6">
        {misSubidasQuery.isLoading ? (
          <BloqueCargando texto="Cargando tus subidas..." />
        ) : misSubidasQuery.isError ? (
          <BloqueError
            mensaje={misSubidasQuery.error?.message || 'No se pudo cargar tu historial de subidas.'}
            onReintentar={() => misSubidasQuery.refetch()}
          />
        ) : subidas.length === 0 ? (
          <EstadoVacio
            titulo="Todavía no has subido archivos"
            detalle="Cuando subas un documento desde Mis archivos o desde un expediente, aparecerá en este historial."
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {subidas.map((fila) => (
              <li
                key={fila.historialId}
                className="flex flex-col gap-2 py-3 transition-colors hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">{fila.nombre || 'Archivo'}</p>
                    <p className="truncate text-sm text-gray-600">
                      {fila.carpeta || 'Sin carpeta'} · {formatearTamano(fila.tamano)}
                    </p>
                  </div>
                </div>
                <span className="whitespace-nowrap pl-11 text-sm text-gray-500 sm:pl-0">
                  {formatearFechaHora(fila.fecha)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

const HistorialSubidas = ({ esAdministrador = false }) =>
  esAdministrador ? <SubidasGlobales /> : <MisSubidas />;

export default HistorialSubidas;
