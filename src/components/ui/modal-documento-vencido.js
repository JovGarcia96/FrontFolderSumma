import React from 'react';
import { AlertTriangle, CalendarX2, X } from 'lucide-react';

/**
 * Aviso de documentos vencidos del expediente.
 *
 * Se muestra al abrir una carpeta de Trámites Notariales o al seleccionar un
 * expediente en Control de Expedientes cuando algún requisito ya pasó su fecha
 * de vencimiento (INE, comprobante de domicilio, constancia de socios, etc.).
 *
 * Props:
 *  - documentos: [{ nombre, fechaVencimiento, diasParaVencer }]
 *  - onCerrar: () => void
 *  - contexto: texto opcional ("Escrituras 2026", "Expediente …")
 */

const formatearFecha = (valor) => {
  if (!valor) return 'Sin fecha';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha';
  return fecha.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const textoAtraso = (dias) => {
  if (dias === null || dias === undefined) return 'Fecha de vencimiento alcanzada';
  const numero = Number(dias);
  if (Number.isNaN(numero)) return 'Fecha de vencimiento alcanzada';
  const atraso = Math.abs(numero);
  return atraso === 1 ? 'Vencido hace 1 día' : `Vencido hace ${atraso} días`;
};

const ModalDocumentoVencido = ({ documentos = [], contexto, onCerrar }) => {
  if (!documentos.length) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-documento-vencido">
      <div className="bg-white rounded-xl max-w-lg w-full shadow-xl">
        <div className="flex items-start gap-3 p-6 border-b border-red-100 bg-red-50 rounded-t-xl">
          <span className="p-2 bg-red-100 rounded-lg shrink-0">
            <CalendarX2 className="h-6 w-6 text-red-600" />
          </span>
          <div className="flex-1 min-w-0">
            <h3 id="titulo-documento-vencido" className="text-lg font-semibold text-red-800">
              Documento vencido
            </h3>
            <p className="text-sm text-red-700 mt-1">
              {documentos.length === 1
                ? 'Este documento ya pasó su fecha de vigencia y debe actualizarse.'
                : `Hay ${documentos.length} documentos que ya pasaron su fecha de vigencia y deben actualizarse.`}
              {contexto ? ` (${contexto})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 hover:bg-red-100 rounded-lg transition-colors shrink-0"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4 text-red-700" />
          </button>
        </div>

        <div className="p-6 max-h-72 overflow-y-auto space-y-2">
          {documentos.map((documento, indice) => (
            <div
              key={`${documento.nombre}-${indice}`}
              className="flex items-start gap-3 p-3 rounded-lg border border-red-200 bg-red-50"
            >
              <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{documento.nombre}</p>
                <p className="text-xs text-red-700">
                  {formatearFecha(documento.fechaVencimiento)} · {textoAtraso(documento.diasParaVencer)}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 p-6 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            Suba el documento actualizado para renovar su vigencia.
          </p>
          <button
            type="button"
            onClick={onCerrar}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalDocumentoVencido;
