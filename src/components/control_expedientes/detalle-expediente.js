import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Building2,
  Loader2,
  RefreshCw,
  ScanSearch,
  Share2,
  User,
} from 'lucide-react';
import RequisitoCard from './requisito-card';
import {
  colorCompletitud,
  etiquetaTipoPersona,
  textoCompletitud,
} from './constantes';

/**
 * Detalle del expediente seleccionado: encabezado con la completitud y el grid
 * de requisitos (una tarjeta por requisito, ordenada por `orden`).
 */

const ChipConteo = ({ etiqueta, valor, clases }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${clases}`}>
    {etiqueta}: <span className="font-semibold">{valor ?? 0}</span>
  </span>
);

const Esqueleto = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
    {[0, 1, 2, 3, 4, 5].map((indice) => (
      <div key={indice} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="h-4 w-40 bg-gray-200 rounded mb-3" />
        <div className="h-3 w-28 bg-gray-100 rounded mb-4" />
        <div className="h-16 bg-gray-100 rounded-xl mb-3" />
        <div className="h-8 bg-gray-100 rounded-lg" />
      </div>
    ))}
  </div>
);

const DetalleExpediente = ({
  expediente,
  cargando,
  error,
  onReintentar,
  onVolver,
  onAnalizarExpediente,
  analizando,
  onCompartir,
  onAnalizarDocumento,
  onValidar,
  documentoEnProceso,
}) => {
  const requisitos = useMemo(() => {
    const lista = Array.isArray(expediente?.requisitos) ? expediente.requisitos : [];
    return [...lista].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  }, [expediente]);

  const encabezado = (
    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <button
          type="button"
          onClick={onVolver}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
          title="Volver al listado"
        >
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </button>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-gray-900 leading-tight">
            {expediente?.nombre || 'Cargando expediente…'}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-4 w-4" />
              {etiquetaTipoPersona(expediente?.tipoPersona)}
            </span>
            <span className="inline-flex items-center gap-1 min-w-0">
              <User className="h-4 w-4" />
              <span className="truncate">{expediente?.propietario || 'Sin propietario'}</span>
            </span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAnalizarExpediente}
          disabled={analizando || !expediente}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {analizando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
          Analizar expediente
        </button>
        <button
          type="button"
          onClick={onCompartir}
          disabled={!expediente}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" />
          Compartir
        </button>
        <button
          type="button"
          onClick={onVolver}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
      </div>
    </div>
  );

  const progreso = expediente ? (
    <div className="mt-5">
      <div className="flex items-center justify-between text-sm text-gray-500 mb-1.5">
        <span>
          {expediente.presentes ?? 0} de {expediente.totalRequisitos ?? 0} requisitos presentes
        </span>
        <span className="font-semibold text-gray-800">{textoCompletitud(expediente.completitud)}</span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-2.5 rounded-full transition-all ${colorCompletitud(expediente.completitud)}`}
          style={{ width: `${Math.min(Math.max(Number(expediente.completitud) || 0, 0), 100)}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <ChipConteo etiqueta="Faltantes" valor={expediente.faltantes} clases="bg-gray-100 text-gray-600 border-gray-200" />
        <ChipConteo etiqueta="Vencidos" valor={expediente.vencidos} clases="bg-red-100 text-red-700 border-red-200" />
        <ChipConteo etiqueta="Por vencer" valor={expediente.porVencer} clases="bg-amber-100 text-amber-700 border-amber-200" />
        <ChipConteo etiqueta="Observados" valor={expediente.observados} clases="bg-purple-100 text-purple-700 border-purple-200" />
      </div>
    </div>
  ) : null;

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
      {encabezado}
      {progreso}

      <div className="mt-6">
        {cargando && !expediente ? (
          <Esqueleto />
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-red-700">
              {error.message || 'No se pudo cargar el expediente.'}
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
        ) : requisitos.length === 0 ? (
          <p className="text-sm text-gray-500">
            Este expediente no tiene requisitos configurados.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {requisitos.map((requisito) => (
              <RequisitoCard
                key={requisito.documentoRequeridoId}
                requisito={requisito}
                ocupado={documentoEnProceso === requisito.documentoId}
                onAnalizar={onAnalizarDocumento}
                onValidar={onValidar}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default DetalleExpediente;
