import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileSearch,
  X,
} from 'lucide-react';
import { formatearBytes, formatearFecha } from '../../utils/format';
import { estadoValidacion, textoDias } from './constantes';

/**
 * Diálogo con el resultado de POST /api/Tramites/documento/{id}/analizar:
 * estado, confianza, resumen, hallazgos, advertencias y vencimiento detectado.
 */

const fechaSugerida = (valor) => {
  if (!valor) return null;
  if (typeof valor === 'string') return formatearFecha(valor);
  if (typeof valor === 'object') {
    return formatearFecha(valor.fecha || valor.fechaVencimiento || valor.vencimiento);
  }
  return null;
};

const Lista = ({ titulo, elementos, icono: Icono, clases }) => {
  const lista = Array.isArray(elementos) ? elementos.filter(Boolean) : [];
  if (lista.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-semibold text-gray-700 mb-2">{titulo}</p>
      <ul className="space-y-1.5">
        {lista.map((elemento, indice) => (
          <li key={`${titulo}-${indice}`} className="flex items-start gap-2 text-sm text-gray-600">
            <Icono className={`h-4 w-4 mt-0.5 shrink-0 ${clases}`} />
            <span>{elemento}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const DialogoAnalisis = ({ requisito, resultado, onCerrar }) => {
  if (!resultado) return null;
  const estado = estadoValidacion(resultado.estado);
  const vencimiento = fechaSugerida(resultado.vencimientoSugerido) || formatearFecha(resultado.fechaVencimiento, '');
  const dias = textoDias(resultado.diasParaVencer);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-analisis"
      onClick={onCerrar}
    >
      <div
        onClick={(evento) => evento.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-blue-50 rounded-xl">
              <FileSearch className="h-5 w-5 text-blue-800" />
            </div>
            <div>
              <h3 id="titulo-analisis" className="text-lg font-semibold text-gray-900">
                Resultado del análisis
              </h3>
              <p className="text-sm text-gray-500 mt-0.5">{requisito?.nombre}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full border text-xs font-medium ${estado.clases}`}>
              {estado.etiqueta}
            </span>
            {resultado.confianza !== null && resultado.confianza !== undefined && (
              <span className="px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50 text-xs text-gray-600">
                Confianza: {resultado.confianza}%
              </span>
            )}
            {resultado.tipoDetectado && (
              <span className="px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50 text-xs text-gray-600">
                Tipo: {resultado.tipoDetectado}
              </span>
            )}
            {resultado.tamano ? (
              <span className="px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50 text-xs text-gray-600">
                Tamaño: {formatearBytes(resultado.tamano)}
              </span>
            ) : null}
          </div>

          {resultado.resumen && (
            <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3">{resultado.resumen}</p>
          )}

          <Lista
            titulo="Hallazgos"
            elementos={resultado.hallazgos}
            icono={CheckCircle2}
            clases="text-green-600"
          />
          <Lista
            titulo="Advertencias"
            elementos={resultado.advertencias}
            icono={AlertTriangle}
            clases="text-amber-600"
          />

          {(vencimiento || dias) && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <CalendarClock className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                {vencimiento ? `Vencimiento sugerido: ${vencimiento}` : 'Documento con vencimiento registrado'}
                {dias ? ` · ${dias}` : ''}
              </span>
            </div>
          )}

          {resultado.hash && (
            <p className="text-xs text-gray-400 break-all">Hash: {resultado.hash}</p>
          )}
        </div>

        <div className="flex justify-end p-5 border-t border-gray-100">
          <button
            type="button"
            onClick={onCerrar}
            className="px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export default DialogoAnalisis;
