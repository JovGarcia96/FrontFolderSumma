import React from 'react';
import { ArrowRight, Building2, CalendarClock, FolderOpen, User } from 'lucide-react';
import { formatearFecha } from '../../utils/format';
import {
  colorCompletitud,
  etiquetaTipoPersona,
  textoCompletitud,
} from './constantes';

/**
 * Tarjeta de expediente del listado principal: completitud, conteo de
 * pendientes por tipo y próximo vencimiento, con el botón para abrirlo.
 */

const Chip = ({ etiqueta, valor, clases }) => {
  if (!valor) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${clases}`}
    >
      {etiqueta}: <span className="font-semibold">{valor}</span>
    </span>
  );
};

const ExpedienteCard = ({ expediente, onAbrir }) => {
  const {
    nombre,
    tipoPersona,
    propietario,
    totalRequisitos = 0,
    presentes = 0,
    faltantes = 0,
    observados = 0,
    vencidos = 0,
    porVencer = 0,
    completitud = 0,
    proximoVencimiento,
  } = expediente;

  const sinPendientes = !faltantes && !observados && !vencidos && !porVencer;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col">
      <div className="flex items-start gap-3">
        <div className="p-2.5 bg-blue-50 rounded-xl shrink-0">
          <FolderOpen className="h-5 w-5 text-blue-600" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-900 leading-snug line-clamp-2" title={nombre}>
            {nombre}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5" />
              {etiquetaTipoPersona(tipoPersona)}
            </span>
            <span className="inline-flex items-center gap-1 min-w-0">
              <User className="h-3.5 w-3.5" />
              <span className="truncate" title={propietario || ''}>
                {propietario || 'Sin propietario'}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-gray-500 mb-1.5">
          <span>
            Completitud · {presentes}/{totalRequisitos} requisitos
          </span>
          <span className="font-semibold text-gray-700">{textoCompletitud(completitud)}</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all ${colorCompletitud(completitud)}`}
            style={{ width: `${Math.min(Math.max(Number(completitud) || 0, 0), 100)}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-4">
        {sinPendientes ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-medium bg-green-100 text-green-700 border-green-200">
            Sin pendientes
          </span>
        ) : (
          <>
            <Chip etiqueta="Faltantes" valor={faltantes} clases="bg-gray-100 text-gray-600 border-gray-200" />
            <Chip etiqueta="Vencidos" valor={vencidos} clases="bg-red-100 text-red-700 border-red-200" />
            <Chip etiqueta="Por vencer" valor={porVencer} clases="bg-amber-100 text-amber-700 border-amber-200" />
            <Chip etiqueta="Observados" valor={observados} clases="bg-purple-100 text-purple-700 border-purple-200" />
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 mt-auto pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
          <CalendarClock className="h-3.5 w-3.5" />
          {proximoVencimiento
            ? `Próximo vencimiento: ${formatearFecha(proximoVencimiento)}`
            : 'Sin vencimientos próximos'}
        </span>
        <button
          type="button"
          onClick={() => onAbrir(expediente.carpetaId)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors"
        >
          Abrir expediente
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default ExpedienteCard;
