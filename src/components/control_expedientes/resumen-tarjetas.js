import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
  FileWarning,
} from 'lucide-react';

/**
 * Tarjetas de resumen del módulo: cinco indicadores con los totales reales de
 * GET /api/Tramites/resumen. Mientras carga se muestran esqueletos con la misma
 * altura para que la página no "salte" al llegar los datos.
 */

const COLORES = {
  blue: { icono: 'text-blue-600', fondo: 'bg-blue-50', borde: 'border-blue-500' },
  green: { icono: 'text-green-600', fondo: 'bg-green-50', borde: 'border-green-500' },
  amber: { icono: 'text-amber-600', fondo: 'bg-amber-50', borde: 'border-amber-500' },
  red: { icono: 'text-red-600', fondo: 'bg-red-50', borde: 'border-red-500' },
  orange: { icono: 'text-orange-600', fondo: 'bg-orange-50', borde: 'border-orange-500' },
};

const TARJETAS = [
  { clave: 'expedientes', etiqueta: 'Expedientes', icono: FolderOpen, color: 'blue', detalle: 'Accesibles para ti' },
  { clave: 'completos', etiqueta: 'Completos', icono: CheckCircle2, color: 'green', detalle: 'Sin requisitos pendientes' },
  { clave: 'conFaltantes', etiqueta: 'Con faltantes', icono: AlertTriangle, color: 'amber', detalle: 'Requieren documentos' },
  { clave: 'documentosVencidos', etiqueta: 'Documentos vencidos', icono: FileWarning, color: 'red', detalle: 'Deben renovarse' },
  { clave: 'documentosPorVencer', etiqueta: 'Por vencer (30 días)', icono: Clock, color: 'orange', detalle: 'Próximos a expirar' },
];

const TarjetasResumen = ({ resumen, cargando }) => {
  if (cargando && !resumen) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
        {TARJETAS.map(({ clave }) => (
          <div
            key={clave}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 animate-pulse"
          >
            <div className="h-3 w-24 bg-gray-200 rounded mb-4" />
            <div className="h-8 w-14 bg-gray-200 rounded mb-3" />
            <div className="h-3 w-28 bg-gray-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
      {TARJETAS.map(({ clave, etiqueta, icono: Icono, color, detalle }) => {
        const paleta = COLORES[color];
        const valor = Number(resumen?.[clave] ?? 0);
        return (
          <div
            key={clave}
            className={`bg-white rounded-2xl border border-gray-100 border-l-4 ${paleta.borde} shadow-sm p-5`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  {etiqueta}
                </p>
                <p className={`text-3xl font-bold mt-2 ${paleta.icono}`}>{valor}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${paleta.fondo}`}>
                <Icono className={`h-6 w-6 ${paleta.icono}`} />
              </div>
            </div>
            <p className="text-xs text-gray-400 mt-3">{detalle}</p>
          </div>
        );
      })}
    </div>
  );
};

export default TarjetasResumen;
