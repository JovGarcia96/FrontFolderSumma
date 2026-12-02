import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle,
  Clock,
  Filter,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useCanalesNotificaciones } from '../../hooks/queries';
import { capitalizar, formatearFechaHora } from './formato';

/**
 * Historial de avisos generados por eventos de documentos y carpetas
 * (subida, modificación, eliminación, compartición), con la entrega de cada
 * aviso por canal externo: correo, WhatsApp y Web Push.
 *
 * Los datos vienen de GET /api/Notificaciones/canales. Un administrador ve
 * todas las entregas; un usuario solo las dirigidas a su cuenta (el backend
 * ya filtra por JWT).
 */

const CANALES = {
  email: {
    etiqueta: 'Correo',
    Icono: Mail,
    chip: 'bg-purple-100 text-purple-700',
    icono: 'bg-purple-100 text-purple-600',
  },
  whatsapp: {
    etiqueta: 'WhatsApp',
    Icono: MessageCircle,
    chip: 'bg-green-100 text-green-700',
    icono: 'bg-green-100 text-green-600',
  },
  webpush: {
    etiqueta: 'Web Push',
    Icono: Bell,
    chip: 'bg-orange-100 text-orange-700',
    icono: 'bg-orange-100 text-orange-600',
  },
};

const CANALES_ORDEN = ['email', 'whatsapp', 'webpush'];

const ESTADOS = {
  enviado: { etiqueta: 'Enviado', chip: 'bg-green-100 text-green-800', Icono: CheckCircle },
  simulado: { etiqueta: 'Simulado (sin proveedor)', chip: 'bg-amber-100 text-amber-800', Icono: Clock },
  fallido: { etiqueta: 'Fallido', chip: 'bg-red-100 text-red-800', Icono: XCircle },
  pendiente: { etiqueta: 'Pendiente', chip: 'bg-gray-100 text-gray-700', Icono: Clock },
};

const ESTADOS_ORDEN = ['enviado', 'simulado', 'pendiente', 'fallido'];

const metaCanal = (canal) =>
  CANALES[String(canal || '').toLowerCase()] || {
    etiqueta: capitalizar(String(canal || 'Otro')),
    Icono: Bell,
    chip: 'bg-gray-100 text-gray-700',
    icono: 'bg-gray-100 text-gray-600',
  };

const metaEstado = (estado) =>
  ESTADOS[String(estado || '').toLowerCase()] || {
    etiqueta: capitalizar(String(estado || 'Sin estado')),
    chip: 'bg-gray-100 text-gray-700',
    Icono: Clock,
  };

const ChipCanal = ({ canal }) => {
  const { etiqueta, Icono, chip } = metaCanal(canal);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${chip}`}>
      <Icono className="h-3 w-3" />
      {etiqueta}
    </span>
  );
};

const BadgeEstado = ({ estado }) => {
  const { etiqueta, chip, Icono } = metaEstado(estado);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${chip}`}>
      <Icono className="h-3 w-3" />
      {etiqueta}
    </span>
  );
};

const AvisosCanales = ({ esAdministrador = false }) => {
  const canalesQuery = useCanalesNotificaciones(50);
  const [canal, setCanal] = useState('todos');
  const [estado, setEstado] = useState('todos');

  const filas = useMemo(
    () => (Array.isArray(canalesQuery.data) ? canalesQuery.data : []),
    [canalesQuery.data]
  );

  const conteos = useMemo(() => {
    const base = { total: filas.length, email: 0, whatsapp: 0, webpush: 0, otros: 0 };
    filas.forEach((fila) => {
      const clave = String(fila.canal || '').toLowerCase();
      if (clave in base && clave !== 'total') base[clave] += 1;
      else base.otros += 1;
    });
    return base;
  }, [filas]);

  const visibles = useMemo(
    () =>
      filas.filter((fila) => {
        const coincideCanal = canal === 'todos' || String(fila.canal || '').toLowerCase() === canal;
        const coincideEstado = estado === 'todos' || String(fila.estado || '').toLowerCase() === estado;
        return coincideCanal && coincideEstado;
      }),
    [filas, canal, estado]
  );

  const filtrosActivos = canal !== 'todos' || estado !== 'todos';
  const limpiarFiltros = () => {
    setCanal('todos');
    setEstado('todos');
  };

  return (
    <section className="bg-white rounded-2xl border border-gray-200 shadow-sm">
      <div className="p-6 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Bell className="h-5 w-5 text-blue-600" />
              Avisos por evento y canales
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {esAdministrador
                ? 'Entregas registradas de todos los usuarios del sistema.'
                : 'Entregas dirigidas a tu cuenta por los eventos de documentos y carpetas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => canalesQuery.refetch()}
            disabled={canalesQuery.isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${canalesQuery.isFetching ? 'animate-spin' : ''}`} />
            {canalesQuery.isFetching ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <p>
            Los avisos se generan automáticamente cuando se sube, modifica o elimina un documento o
            carpeta. Cada aviso queda registrado en los canales configurados (correo, WhatsApp y Web
            Push) con su destinatario y estado. <strong>«Simulado»</strong> significa que la entrega
            quedó registrada sin un proveedor externo configurado: no se envió un mensaje real.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800">
            {conteos.total} avisos
          </span>
          {CANALES_ORDEN.map((clave) => {
            const { etiqueta, Icono, chip } = CANALES[clave];
            return (
              <span
                key={clave}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${chip}`}
              >
                <Icono className="h-3 w-3" />
                {etiqueta}: {conteos[clave]}
              </span>
            );
          })}
          {conteos.otros > 0 && (
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
              Otros: {conteos.otros}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Filter className="h-4 w-4" />
            Filtros
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            Canal
            <select
              value={canal}
              onChange={(evento) => setCanal(evento.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="todos">Todos</option>
              {CANALES_ORDEN.map((clave) => (
                <option key={clave} value={clave}>
                  {CANALES[clave].etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            Estado
            <select
              value={estado}
              onChange={(evento) => setEstado(evento.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="todos">Todos</option>
              {ESTADOS_ORDEN.map((clave) => (
                <option key={clave} value={clave}>
                  {ESTADOS[clave].etiqueta}
                </option>
              ))}
            </select>
          </label>
          {filtrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar filtros
            </button>
          )}
          <span className="ml-auto text-sm text-gray-500">
            {visibles.length} de {filas.length}
          </span>
        </div>
      </div>

      <div className="px-6 pb-6">
        {canalesQuery.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando avisos y entregas...
          </div>
        ) : canalesQuery.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
            <span className="text-sm text-red-700">
              {canalesQuery.error?.message || 'No se pudo cargar el historial de avisos.'}
            </span>
            <button
              type="button"
              onClick={() => canalesQuery.refetch()}
              className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
            >
              Reintentar
            </button>
          </div>
        ) : filas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
            <Bell className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-2 text-sm font-medium text-gray-700">Todavía no hay avisos por evento</p>
            <p className="mt-1 text-sm text-gray-500">
              Cuando se suba, modifique o elimine un documento o carpeta, su entrega por canal
              aparecerá aquí.
            </p>
          </div>
        ) : visibles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
            <p className="text-sm font-medium text-gray-700">Ningún aviso coincide con los filtros</p>
            <button
              type="button"
              onClick={limpiarFiltros}
              className="mt-2 text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <>
            {/* Tabla en pantallas medianas y grandes */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="py-2 pr-4 font-medium">Aviso</th>
                    <th className="py-2 pr-4 font-medium">Usuario</th>
                    <th className="py-2 pr-4 font-medium">Canal</th>
                    <th className="py-2 pr-4 font-medium">Destinatario</th>
                    <th className="py-2 pr-4 font-medium">Estado</th>
                    <th className="py-2 font-medium">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibles.map((fila) => (
                    <tr key={fila.id} className="align-top transition-colors hover:bg-gray-50">
                      <td className="max-w-sm py-3 pr-4">
                        <p className="font-medium text-gray-900">{fila.titulo || 'Aviso'}</p>
                        <p className="text-gray-600">{fila.mensaje || '—'}</p>
                      </td>
                      <td className="py-3 pr-4 text-gray-700">{fila.usuario || '—'}</td>
                      <td className="py-3 pr-4">
                        <ChipCanal canal={fila.canal} />
                      </td>
                      <td className="py-3 pr-4 break-all text-gray-700">{fila.destinatario || '—'}</td>
                      <td className="py-3 pr-4">
                        <BadgeEstado estado={fila.estado} />
                      </td>
                      <td className="whitespace-nowrap py-3 text-gray-600">
                        {formatearFechaHora(fila.fechaEnvio || fila.fechaCreacion)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas en móviles */}
            <ul className="space-y-3 md:hidden">
              {visibles.map((fila) => {
                const { Icono, icono } = metaCanal(fila.canal);
                return (
                  <li key={fila.id} className="rounded-xl border border-gray-200 p-4">
                    <div className="flex items-start gap-3">
                      <div className={`rounded-lg p-2 ${icono}`}>
                        <Icono className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900">{fila.titulo || 'Aviso'}</p>
                        <p className="text-sm text-gray-600">{fila.mensaje || '—'}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <ChipCanal canal={fila.canal} />
                          <BadgeEstado estado={fila.estado} />
                        </div>
                        <dl className="mt-2 space-y-1 text-xs text-gray-600">
                          <div className="flex gap-1">
                            <dt className="font-medium">Usuario:</dt>
                            <dd>{fila.usuario || '—'}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="font-medium">Destinatario:</dt>
                            <dd className="break-all">{fila.destinatario || '—'}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="font-medium">Fecha:</dt>
                            <dd>{formatearFechaHora(fila.fechaEnvio || fila.fechaCreacion)}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
};

export default AvisosCanales;
