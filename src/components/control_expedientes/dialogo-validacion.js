import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, Loader2, X } from 'lucide-react';

/**
 * Diálogo de validación manual (observar o rechazar) con comentario.
 *
 * El comentario viaja en `comentario` y el estado en `estado` a
 * POST /api/Tramites/documento/{id}/validar; el backend lo agrega al
 * resultado del análisis y registra el evento.
 */

const CONFIGURACION = {
  observado: {
    titulo: 'Observar documento',
    descripcion:
      'El documento quedará marcado como observado. Explica qué debe corregir o completar el responsable del expediente.',
    icono: AlertTriangle,
    clasesIcono: 'bg-amber-50 text-amber-700',
    clasesBoton: 'bg-amber-600 hover:bg-amber-700',
    textoBoton: 'Marcar como observado',
  },
  rechazado: {
    titulo: 'Rechazar documento',
    descripcion:
      'El documento quedará rechazado y deberá subirse de nuevo. Indica el motivo del rechazo.',
    icono: Ban,
    clasesIcono: 'bg-red-50 text-red-700',
    clasesBoton: 'bg-red-600 hover:bg-red-700',
    textoBoton: 'Rechazar documento',
  },
};

const DialogoValidacion = ({ requisito, estado, enviando, onCerrar, onConfirmar }) => {
  const [comentario, setComentario] = useState('');
  const configuracion = CONFIGURACION[estado] || CONFIGURACION.observado;
  const Icono = configuracion.icono;

  useEffect(() => {
    setComentario('');
  }, [requisito, estado]);

  if (!requisito) return null;

  const valido = comentario.trim().length >= 3;

  const confirmar = (evento) => {
    evento.preventDefault();
    if (!valido) return;
    onConfirmar(comentario.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-validacion"
      onClick={onCerrar}
    >
      <form
        onSubmit={confirmar}
        onClick={(evento) => evento.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl ${configuracion.clasesIcono}`}>
              <Icono className="h-5 w-5" />
            </div>
            <div>
              <h3 id="titulo-validacion" className="text-lg font-semibold text-gray-900">
                {configuracion.titulo}
              </h3>
              <p className="text-sm text-gray-500 mt-0.5">{requisito.nombre}</p>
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

        <div className="p-5 space-y-3">
          <p className="text-sm text-gray-600">{configuracion.descripcion}</p>
          {requisito.nombreArchivo && (
            <p className="text-xs text-gray-500">Archivo: {requisito.nombreArchivo}</p>
          )}
          <label htmlFor="validacion-comentario" className="block text-sm font-medium text-gray-700">
            Comentario
          </label>
          <textarea
            id="validacion-comentario"
            rows={4}
            value={comentario}
            onChange={(evento) => setComentario(evento.target.value)}
            placeholder="Escribe el motivo para el responsable del expediente…"
            className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <p className="text-xs text-gray-400">Mínimo 3 caracteres.</p>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-gray-100">
          <button
            type="button"
            onClick={onCerrar}
            className="px-4 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valido || enviando}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${configuracion.clasesBoton}`}
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            {configuracion.textoBoton}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DialogoValidacion;
