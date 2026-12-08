import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  FileText,
  Loader2,
  Paperclip,
  ScanSearch,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { formatearBytes, formatearFecha, formatearFechaHora } from '../../utils/format';
import {
  claseDias,
  estadoRequisito,
  estadoValidacion,
  textoDias,
  textoVigencia,
} from './constantes';

/**
 * Tarjeta de un requisito del expediente.
 *
 * El estado y la validación vienen calculados por el backend; aquí solo se
 * presentan. Las acciones solo aparecen cuando existe un documento registrado
 * (`documentoId`), porque analizar o validar un faltante no tiene sentido.
 */

const BotonAccion = ({ onClick, disabled, clases, icono: Icono, texto, girando }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${clases}`}
  >
    {girando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icono className="h-3.5 w-3.5" />}
    {texto}
  </button>
);

const RequisitoCard = ({ requisito, ocupado, onAnalizar, onValidar }) => {
  const estado = estadoRequisito(requisito.estado);
  const validacion = estadoValidacion(requisito.estadoValidacion);
  const esFaltante = requisito.estado === 'faltante' || !requisito.documentoId;
  const dias = textoDias(requisito.diasParaVencer);

  return (
    <div
      className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col ${
        esFaltante ? 'border-dashed border-gray-300' : 'border-gray-100'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 shrink-0 inline-flex items-center justify-center h-7 w-7 rounded-lg bg-gray-100 text-xs font-semibold text-gray-600">
            {requisito.orden}
          </span>
          <div className="min-w-0">
            <h4 className="font-semibold text-gray-900 leading-snug" title={requisito.nombre}>
              {requisito.nombre}
            </h4>
            <p className="text-xs text-gray-500 mt-0.5">
              {requisito.obligatorio ? 'Obligatorio' : 'Opcional'}
              {requisito.tipoCampo === 'texto' ? ' · Dato de texto' : ' · Archivo'}
              {textoVigencia(requisito.vigenciaDias) ? ` · ${textoVigencia(requisito.vigenciaDias)}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className={`px-2 py-0.5 rounded-full border text-xs font-medium ${estado.clases}`}>
            {estado.etiqueta}
          </span>
          {!esFaltante && (
            <span className={`px-2 py-0.5 rounded-full border text-[11px] ${validacion.clases}`}>
              {validacion.etiqueta}
            </span>
          )}
        </div>
      </div>

      {esFaltante ? (
        <div className="mt-4 rounded-xl bg-gray-50 border border-gray-100 p-3">
          <p className="flex items-center gap-2 text-sm text-gray-600">
            <UploadCloud className="h-4 w-4 text-gray-400" />
            Pendiente de subir
          </p>
          <a
            href="/tramites_notariales"
            className="inline-flex items-center gap-1 mt-1 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline"
          >
            Subir en Trámites Notariales
          </a>
        </div>
      ) : (
        <div className="mt-4 space-y-2 text-sm">
          {requisito.tipoCampo === 'texto' ? (
            <p className="flex items-center gap-2 text-gray-700 break-all">
              <FileText className="h-4 w-4 text-gray-400 shrink-0" />
              {requisito.valorTexto || 'Sin valor registrado'}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-gray-700 min-w-0">
              <Paperclip className="h-4 w-4 text-gray-400 shrink-0" />
              <span className="truncate" title={requisito.nombreArchivo || ''}>
                {requisito.nombreArchivo || 'Archivo sin nombre'}
              </span>
              {requisito.tamanoArchivo ? (
                <span className="text-xs text-gray-400 shrink-0">
                  {formatearBytes(requisito.tamanoArchivo)}
                </span>
              ) : null}
            </p>
          )}
          <p className="flex items-center gap-2 text-xs text-gray-500">
            <User className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            {requisito.subidoPor || 'Sin registrar'}
            {requisito.fechaSubida ? ` · ${formatearFechaHora(requisito.fechaSubida)}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 text-gray-500">
              <CalendarClock className="h-3.5 w-3.5 text-gray-400" />
              {requisito.fechaVencimiento
                ? `Vence el ${formatearFecha(requisito.fechaVencimiento)}`
                : 'Sin vencimiento'}
            </span>
            {dias && <span className={`font-medium ${claseDias(requisito.diasParaVencer)}`}>{dias}</span>}
          </div>
        </div>
      )}

      {requisito.resultadoAnalisis && (
        <p
          className="mt-3 text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5 line-clamp-3"
          title={requisito.resultadoAnalisis}
        >
          {requisito.resultadoAnalisis}
        </p>
      )}

      {requisito.documentoId && (
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-gray-100">
          <BotonAccion
            texto="Analizar"
            icono={ScanSearch}
            onClick={() => onAnalizar(requisito)}
            disabled={ocupado}
            girando={ocupado}
            clases="border-blue-200 text-blue-800 bg-blue-50 hover:bg-blue-100"
          />
          <BotonAccion
            texto="Aprobar"
            icono={Check}
            onClick={() => onValidar(requisito, 'valido')}
            disabled={ocupado}
            clases="border-green-200 text-green-700 bg-green-50 hover:bg-green-100"
          />
          <BotonAccion
            texto="Observar"
            icono={AlertTriangle}
            onClick={() => onValidar(requisito, 'observado')}
            disabled={ocupado}
            clases="border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100"
          />
          <BotonAccion
            texto="Rechazar"
            icono={X}
            onClick={() => onValidar(requisito, 'rechazado')}
            disabled={ocupado}
            clases="border-red-200 text-red-700 bg-red-50 hover:bg-red-100"
          />
        </div>
      )}
    </div>
  );
};

export default RequisitoCard;
