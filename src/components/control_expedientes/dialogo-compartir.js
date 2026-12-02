import React, { useMemo, useState } from 'react';
import { Loader2, Send, Share2, X } from 'lucide-react';
import { useDirectorio } from '../../hooks/queries';
import { adaptDirectorio } from '../../apis/adapters';
import { DIAS_EXPIRACION, PERMISOS_COMPARTIR } from './constantes';

/**
 * Diálogo "Compartir expediente".
 *
 * El usuario destinatario sale del directorio (/api/Usuarios/directorio), el
 * permiso y los días se envían a POST /api/Tramites/expediente/{id}/acceso con
 * los nombres exactos del DTO del backend (usuarioId, permiso, diasExpiracion).
 * El backend avisa al destinatario por los canales configurados.
 */
const DialogoCompartir = ({ expediente, usuarioActualId, enviando, onCerrar, onCompartir }) => {
  const directorioQuery = useDirectorio('');
  const [usuarioId, setUsuarioId] = useState('');
  const [permiso, setPermiso] = useState('leer');
  const [dias, setDias] = useState('30');

  const usuarios = useMemo(() => {
    const lista = Array.isArray(directorioQuery.data) ? directorioQuery.data : [];
    return lista
      .map(adaptDirectorio)
      .filter((usuario) => usuario.id !== usuarioActualId);
  }, [directorioQuery.data, usuarioActualId]);

  const permisoElegido = PERMISOS_COMPARTIR.find((opcion) => opcion.valor === permiso);

  const enviar = (evento) => {
    evento.preventDefault();
    if (!usuarioId) return;
    onCompartir({
      usuarioId: Number(usuarioId),
      permiso,
      diasExpiracion: dias === '' ? null : Number(dias),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-compartir"
      onClick={onCerrar}
    >
      <form
        onSubmit={enviar}
        onClick={(evento) => evento.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-blue-50 rounded-xl">
              <Share2 className="h-5 w-5 text-blue-800" />
            </div>
            <div>
              <h3 id="titulo-compartir" className="text-lg font-semibold text-gray-900">
                Compartir expediente
              </h3>
              <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{expediente?.nombre}</p>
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

        <div className="p-5 space-y-4">
          <div>
            <label htmlFor="compartir-usuario" className="block text-sm font-medium text-gray-700 mb-1.5">
              Usuario
            </label>
            {directorioQuery.isLoading ? (
              <p className="flex items-center gap-2 text-sm text-gray-500 py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando usuarios…
              </p>
            ) : directorioQuery.isError ? (
              <button
                type="button"
                onClick={() => directorioQuery.refetch()}
                className="text-sm text-red-600 underline"
              >
                No se pudo cargar el directorio. Reintentar
              </button>
            ) : (
              <select
                id="compartir-usuario"
                value={usuarioId}
                onChange={(evento) => setUsuarioId(evento.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Selecciona un usuario</option>
                {usuarios.map((usuario) => (
                  <option key={usuario.id} value={usuario.id}>
                    {usuario.nombreCompleto}
                    {usuario.rol ? ` · ${usuario.rol}` : ''}
                  </option>
                ))}
              </select>
            )}
            {!directorioQuery.isLoading && !directorioQuery.isError && usuarios.length === 0 && (
              <p className="text-xs text-gray-500 mt-1.5">
                No hay otros usuarios disponibles para compartir.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="compartir-permiso" className="block text-sm font-medium text-gray-700 mb-1.5">
              Permiso
            </label>
            <select
              id="compartir-permiso"
              value={permiso}
              onChange={(evento) => setPermiso(evento.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {PERMISOS_COMPARTIR.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
            {permisoElegido && (
              <p className="text-xs text-gray-500 mt-1.5">{permisoElegido.descripcion}</p>
            )}
          </div>

          <div>
            <label htmlFor="compartir-dias" className="block text-sm font-medium text-gray-700 mb-1.5">
              Vigencia del acceso
            </label>
            <select
              id="compartir-dias"
              value={dias}
              onChange={(evento) => setDias(evento.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {DIAS_EXPIRACION.map((opcion) => (
                <option key={opcion.valor || 'sin'} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-gray-500 bg-gray-50 rounded-xl p-3">
            Se enviará un aviso al usuario por los canales de notificación configurados.
          </p>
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
            disabled={!usuarioId || enviando}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Compartir
          </button>
        </div>
      </form>
    </div>
  );
};

export default DialogoCompartir;
