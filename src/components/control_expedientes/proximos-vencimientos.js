import React from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { formatearFecha } from '../../utils/format';
import { claseDias, estadoValidacion, textoDias } from './constantes';

/**
 * Sección "Próximos vencimientos": documentos vencidos o por vencer en los
 * próximos 30 días según GET /api/Tramites/vencimientos?dias=30.
 * Cada fila abre el expediente al que pertenece el documento.
 */

const ProximosVencimientos = ({ vencimientos, cargando, error, onReintentar, onAbrir }) => {
  const filas = Array.isArray(vencimientos) ? vencimientos : [];

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-orange-50 rounded-xl">
            <CalendarClock className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Próximos vencimientos</h2>
            <p className="text-xs text-gray-500">
              Documentos vencidos o que vencen en los próximos 30 días
            </p>
          </div>
        </div>
        <span className="text-xs text-gray-400">{filas.length} documento(s)</span>
      </div>

      {cargando && filas.length === 0 ? (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2].map((indice) => (
            <div key={indice} className="h-10 bg-gray-100 rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-red-700">
            {error.message || 'No se pudieron cargar los vencimientos.'}
          </p>
          <button
            type="button"
            onClick={onReintentar}
            className="inline-flex items-center gap-2 px-4 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-100 transition-colors text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </button>
        </div>
      ) : filas.length === 0 ? (
        <p className="text-sm text-gray-500">
          No hay documentos vencidos ni por vencer en los próximos 30 días.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-100">
                <th className="py-2 pr-4 font-medium">Documento</th>
                <th className="py-2 pr-4 font-medium">Expediente</th>
                <th className="py-2 pr-4 font-medium">Vence</th>
                <th className="py-2 pr-4 font-medium">Días restantes</th>
                <th className="py-2 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const validacion = estadoValidacion(fila.estadoValidacion);
                const dias = textoDias(fila.diasParaVencer);
                return (
                  <tr
                    key={fila.documentoId}
                    onClick={() => onAbrir(fila.carpetaId)}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <p className="font-medium text-gray-800">{fila.requisito || 'Documento'}</p>
                      {fila.nombreArchivo && (
                        <p className="text-xs text-gray-400 truncate max-w-xs" title={fila.nombreArchivo}>
                          {fila.nombreArchivo}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-gray-600 max-w-xs truncate" title={fila.expediente || ''}>
                      {fila.expediente || '—'}
                    </td>
                    <td className="py-3 pr-4 text-gray-600">{formatearFecha(fila.fechaVencimiento)}</td>
                    <td className={`py-3 pr-4 font-medium ${claseDias(fila.diasParaVencer)}`}>
                      {dias || '—'}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-xs font-medium ${
                            fila.vencido
                              ? 'bg-red-100 text-red-700 border-red-200'
                              : 'bg-amber-100 text-amber-700 border-amber-200'
                          }`}
                        >
                          {fila.vencido ? 'Vencido' : 'Por vencer'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full border text-xs ${validacion.clases}`}>
                          {validacion.etiqueta}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default ProximosVencimientos;
