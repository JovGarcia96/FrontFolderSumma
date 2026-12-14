import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ChevronRight,
  CloudUpload,
  Download,
  Eye,
  FileText,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCarpetas } from '../../hooks/queries';
import { adaptArchivo, adaptCarpeta } from '../../apis/adapters';
import {
  archivosService,
  carpetasService,
  guardarBlob,
} from '../../apis/services/archivos';
import useApiMutation from '../../hooks/useApiMutation';

/**
 * Explorador de carpetas de los módulos de banca.
 *
 * Replica lo que hace Trámites Notariales dentro de una carpeta: se pueden crear
 * subcarpetas (a cualquier profundidad), subir varios archivos de una vez y ver,
 * descargar o eliminar cada documento. Las carpetas y archivos son los mismos
 * recursos del backend (carpetas con carpetaPadreId y archivos con carpetaId),
 * solo cambia el módulo de origen con el que se registran.
 */

const esImagen = (archivo) =>
  ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(
    String(archivo?.extension || '').toLowerCase().replace('.', '')
  );

const IconoArchivo = ({ archivo, className = 'h-8 w-8' }) =>
  esImagen(archivo) ? (
    <ImageIcon className={`${className} text-emerald-500`} />
  ) : (
    <FileText className={`${className} text-blue-500`} />
  );

const Modal = ({ titulo, children, onClose }) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
    <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">{titulo}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const ExploradorCarpeta = ({
  moduloOrigen,
  carpetaInicial,
  onClose,
  onCompartir,
  acento = 'blue',
}) => {
  const [ruta, setRuta] = useState([String(carpetaInicial?.id)]);
  const [nuevaSubcarpeta, setNuevaSubcarpeta] = useState('');
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [renombrando, setRenombrando] = useState(null);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [porcentaje, setPorcentaje] = useState(0);
  const inputArchivos = useRef(null);

  useEffect(() => {
    setRuta([String(carpetaInicial?.id)]);
  }, [carpetaInicial?.id]);

  const carpetasQuery = useCarpetas({ moduloOrigen });
  const carpetas = useMemo(
    () => (carpetasQuery.data || []).map((dto, i) => adaptCarpeta(dto, i)),
    [carpetasQuery.data]
  );

  const idActual = ruta[ruta.length - 1];
  const actual = useMemo(
    () =>
      carpetas.find((c) => String(c.id) === String(idActual)) || {
        ...adaptCarpeta(carpetaInicial || {}, 0),
        id: carpetaInicial?.id,
        nombre: carpetaInicial?.nombre,
      },
    [carpetas, idActual, carpetaInicial]
  );

  const subcarpetas = useMemo(
    () =>
      carpetas
        .filter((c) => String(c.carpetaPadreId ?? '') === String(idActual))
        .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [carpetas, idActual]
  );

  // Migas de pan: se reconstruye la cadena de padres desde la carpeta abierta.
  const migas = useMemo(() => {
    const cadena = [];
    let puntero = actual;
    const vistos = new Set();
    while (puntero && !vistos.has(String(puntero.id))) {
      vistos.add(String(puntero.id));
      cadena.unshift({ id: String(puntero.id), nombre: puntero.nombre });
      const padreId = puntero.carpetaPadreId;
      puntero = padreId
        ? carpetas.find((c) => String(c.id) === String(padreId))
        : null;
    }
    return cadena;
  }, [actual, carpetas]);

  const archivosQuery = useQuery({
    queryKey: ['archivos', { carpetaId: idActual }],
    queryFn: async () => {
      const respuesta = await archivosService.listar({ carpetaId: Number(idActual) });
      const lista = Array.isArray(respuesta) ? respuesta : respuesta?.items || [];
      return lista.map(adaptArchivo);
    },
    enabled: Boolean(idActual),
  });
  const archivos = archivosQuery.data || [];

  const crearCarpeta = useApiMutation(
    (payload) => carpetasService.crear(payload),
    { invalidate: [['carpetas']] }
  );
  const renombrarCarpeta = useApiMutation(
    ({ id, nombre }) => carpetasService.renombrar(id, nombre),
    { invalidate: [['carpetas']] }
  );
  const eliminarCarpeta = useApiMutation((id) => carpetasService.eliminar(id), {
    invalidate: [['carpetas']],
  });
  const eliminarArchivo = useApiMutation((id) => archivosService.eliminar(id), {
    invalidate: [['archivos'], ['carpetas']],
  });

  const entrar = (carpeta) => setRuta((actualRuta) => [...actualRuta, String(carpeta.id)]);
  const subirNivel = () => {
    if (ruta.length > 1) setRuta((actualRuta) => actualRuta.slice(0, -1));
    else onClose?.();
  };
  const irA = (indice) => setRuta((actualRuta) => actualRuta.slice(0, indice + 1));

  const crearSubcarpeta = () => {
    const nombre = nuevaSubcarpeta.trim();
    if (!nombre) {
      toast.error('Escribe el nombre de la subcarpeta');
      return;
    }
    crearCarpeta.mutate(
      { nombre, carpetaPadreId: Number(idActual), moduloOrigen },
      {
        onSuccess: () => {
          toast.success('Subcarpeta creada');
          setMostrarNueva(false);
          setNuevaSubcarpeta('');
        },
        onError: (e) => toast.error(e.message || 'No se pudo crear la subcarpeta'),
      }
    );
  };

  const confirmarRenombrar = () => {
    const nombre = nombreNuevo.trim();
    if (!renombrando || !nombre) return;
    renombrarCarpeta.mutate(
      { id: renombrando.id, nombre },
      {
        onSuccess: () => {
          toast.success('Carpeta renombrada');
          setRenombrando(null);
        },
        onError: (e) => toast.error(e.message || 'No se pudo renombrar'),
      }
    );
  };

  const borrarCarpeta = (carpeta) => {
    if (!window.confirm(`¿Eliminar la subcarpeta "${carpeta.nombre}"? Debe estar vacía.`)) return;
    eliminarCarpeta.mutate(carpeta.id, {
      onSuccess: () => toast.success('Subcarpeta eliminada'),
      onError: (e) => toast.error(e.message || 'No se pudo eliminar la subcarpeta'),
    });
  };

  const borrarArchivo = (archivo) => {
    if (!window.confirm(`¿Eliminar "${archivo.nombre}" de la carpeta?`)) return;
    eliminarArchivo.mutate(archivo.id, {
      onSuccess: () => toast.success(`"${archivo.nombre}" eliminado`),
      onError: (e) => toast.error(e.message || 'No se pudo eliminar el archivo'),
    });
  };

  const verArchivo = async (archivo) => {
    try {
      await archivosService.abrirEnPestana(archivo.id);
    } catch (e) {
      toast.error(e.message || 'No se pudo abrir el archivo');
    }
  };

  const descargarArchivo = async (archivo) => {
    try {
      const { blob, nombre } = await archivosService.descargar(archivo.id);
      guardarBlob(blob, nombre && nombre !== 'archivo' ? nombre : archivo.nombre);
    } catch (e) {
      toast.error(e.message || 'No se pudo descargar el archivo');
    }
  };

  const subirArchivos = async (evento) => {
    const seleccion = Array.from(evento.target.files || []);
    evento.target.value = '';
    if (seleccion.length === 0) return;

    setSubiendo(true);
    let subidos = 0;
    let ultimoError = null;
    for (const archivo of seleccion) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await archivosService.subir(archivo, {
          carpetaId: Number(idActual),
          moduloOrigen,
          onProgress: setPorcentaje,
        });
        subidos += 1;
      } catch (error) {
        ultimoError = error;
      }
    }
    setSubiendo(false);
    setPorcentaje(0);
    if (subidos > 0) {
      toast.success(`${subidos} archivo(s) subido(s)`);
      archivosQuery.refetch();
      carpetasQuery.refetch();
    }
    if (ultimoError) toast.error(ultimoError.message || 'No se pudieron subir todos los archivos');
  };

  const acentoBg = acento === 'indigo' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700';
  const acentoTexto = acento === 'indigo' ? 'text-indigo-600' : 'text-blue-600';
  const acentoSuave = acento === 'indigo' ? 'bg-indigo-100' : 'bg-blue-100';
  const acentoIcono = acento === 'indigo' ? 'text-indigo-600' : 'text-blue-600';

  return (
    <div className="flex h-full flex-col" data-testid="explorador-carpeta">
      {/* Encabezado y migas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
        <div className="flex items-center gap-3">
          <button
            onClick={subirNivel}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
            title={ruta.length > 1 ? 'Subir un nivel' : 'Cerrar explorador'}
            aria-label="Volver"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className={`rounded-lg p-2 ${acentoSuave}`}>
            <FolderOpen className={`h-5 w-5 ${acentoIcono}`} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{actual.nombre}</h3>
            <div className="flex flex-wrap items-center gap-1 text-xs text-gray-500">
              {migas.map((miga, indice) => (
                <React.Fragment key={miga.id}>
                  {indice > 0 && <ChevronRight className="h-3 w-3" />}
                  <button
                    onClick={() => irA(indice)}
                    className={`hover:underline ${indice === migas.length - 1 ? 'font-medium text-gray-700' : ''}`}
                  >
                    {miga.nombre}
                  </button>
                </React.Fragment>
              ))}
              <span className="ml-2">
                · {subcarpetas.length} subcarpeta(s) · {archivos.length} archivo(s)
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setNuevaSubcarpeta('');
              setMostrarNueva(true);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            title="Nueva subcarpeta"
          >
            <FolderPlus className="h-4 w-4" />
            Nueva Subcarpeta
          </button>
          <button
            onClick={() => inputArchivos.current?.click()}
            disabled={subiendo}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-white ${acentoBg} disabled:opacity-60`}
            title="Subida masiva de archivos"
          >
            {subiendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
            {subiendo ? `Subiendo ${porcentaje}%` : 'Subida Masiva'}
          </button>
          <button
            onClick={() => {
              setRenombrando(actual);
              setNombreNuevo(actual.nombre);
            }}
            className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-50"
            title="Renombrar carpeta"
            aria-label="Renombrar carpeta"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={() => onCompartir?.(actual)}
            className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-50"
            title="Compartir carpeta"
            aria-label="Compartir carpeta"
          >
            <Share2 className="h-4 w-4" />
          </button>
          {ruta.length > 1 && (
            <button
              onClick={() => borrarCarpeta(actual)}
              className="rounded-lg border border-red-300 p-2 text-red-600 hover:bg-red-50"
              title="Eliminar carpeta"
              aria-label="Eliminar carpeta"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => {
              carpetasQuery.refetch();
              archivosQuery.refetch();
            }}
            className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-50"
            title="Actualizar"
            aria-label="Actualizar"
          >
            <RefreshCw className={`h-4 w-4 ${archivosQuery.isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <input
        ref={inputArchivos}
        type="file"
        multiple
        className="hidden"
        data-testid="input-subida-masiva"
        onChange={subirArchivos}
      />

      {/* Subcarpetas */}
      <div className="px-5 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-gray-700">Subcarpetas</h4>
        </div>
        {subcarpetas.length === 0 ? (
          <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500">
            Esta carpeta no tiene subcarpetas. Usa "Nueva Subcarpeta" para organizar los documentos.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {subcarpetas.map((sub) => (
              <div
                key={sub.id}
                className="group relative cursor-pointer rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md"
                onClick={() => entrar(sub)}
                data-testid={`subcarpeta-${sub.nombre}`}
              >
                <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenombrando(sub);
                      setNombreNuevo(sub.nombre);
                    }}
                    className="rounded p-1 text-gray-500 hover:bg-gray-100"
                    title="Renombrar subcarpeta"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      borrarCarpeta(sub);
                    }}
                    className="rounded p-1 text-red-500 hover:bg-red-50"
                    title="Eliminar subcarpeta"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <FolderOpen className={`mb-2 h-9 w-9 ${acentoIcono}`} />
                <p className="truncate text-sm font-medium text-gray-900">{sub.nombre}</p>
                <p className="text-xs text-gray-500">
                  {sub.totalArchivos} archivo(s) · {sub.totalSubcarpetas} subcarpeta(s)
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Archivos */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-gray-700">Archivos</h4>
          <button
            onClick={() => inputArchivos.current?.click()}
            className={`flex items-center gap-1 text-xs font-medium ${acentoTexto} hover:underline`}
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar archivos
          </button>
        </div>

        {archivosQuery.isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando archivos…
          </div>
        ) : archivosQuery.isError ? (
          <button onClick={() => archivosQuery.refetch()} className="text-sm text-red-600 underline">
            No se pudieron cargar los archivos. Reintentar
          </button>
        ) : archivos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
            <Upload className="mx-auto mb-2 h-8 w-8 text-gray-400" />
            <p className="text-sm text-gray-600">Esta carpeta todavía no tiene archivos.</p>
            <button
              onClick={() => inputArchivos.current?.click()}
              className={`mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-white ${acentoBg}`}
            >
              <CloudUpload className="h-4 w-4" />
              Subir archivos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archivos.map((archivo) => (
              <div key={archivo.id} className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex items-start gap-3">
                  <IconoArchivo archivo={archivo} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900" title={archivo.nombre}>
                      {archivo.nombre}
                    </p>
                    <p className="text-xs text-gray-500">
                      {archivo.size} · {archivo.fechaModificacion}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => verArchivo(archivo)}
                    className="flex flex-1 items-center justify-center gap-1 rounded border border-gray-300 px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                    title="Ver archivo"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver
                  </button>
                  <button
                    onClick={() => descargarArchivo(archivo)}
                    className="flex flex-1 items-center justify-center gap-1 rounded border border-gray-300 px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                    title="Descargar"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descargar
                  </button>
                  <button
                    onClick={() => borrarArchivo(archivo)}
                    className="flex items-center justify-center gap-1 rounded border border-red-300 px-2 py-1.5 text-xs text-red-600 hover:bg-red-50"
                    title="Eliminar archivo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Resumen de la carpeta, como la tabla de Trámites */}
        {(subcarpetas.length > 0 || archivos.length > 0) && (
          <div className="mt-6 overflow-hidden rounded-lg border border-gray-200" data-testid="resumen-carpeta">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-4 py-3">
              <h4 className="text-sm font-semibold text-gray-800">Resumen de la carpeta</h4>
              <span className="text-xs text-gray-600">
                {subcarpetas.length} subcarpeta(s) · {archivos.length} archivo(s)
              </span>
            </div>
            <table className="w-full text-sm">
              <thead className="border-y border-gray-200 bg-white text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Elemento</th>
                  <th className="px-4 py-2 text-left font-medium">Tipo</th>
                  <th className="px-4 py-2 text-left font-medium">Contenido</th>
                  <th className="px-4 py-2 text-left font-medium">Actualizado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {subcarpetas.map((sub) => (
                  <tr key={`sub-${sub.id}`} className="bg-white">
                    <td className="px-4 py-2 text-gray-900">{sub.nombre}</td>
                    <td className="px-4 py-2 text-gray-600">Subcarpeta</td>
                    <td className="px-4 py-2 text-gray-600">
                      {sub.totalArchivos} archivo(s), {sub.totalSubcarpetas} subcarpeta(s)
                    </td>
                    <td className="px-4 py-2 text-gray-600">{sub.fechaActualizacion}</td>
                  </tr>
                ))}
                {archivos.map((archivo) => (
                  <tr key={`doc-${archivo.id}`} className="bg-white">
                    <td className="px-4 py-2 text-gray-900">{archivo.nombre}</td>
                    <td className="px-4 py-2 text-gray-600">
                      {esImagen(archivo) ? 'Imagen' : 'Documento'}
                    </td>
                    <td className="px-4 py-2 text-gray-600">{archivo.size}</td>
                    <td className="px-4 py-2 text-gray-600">{archivo.fechaModificacion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {mostrarNueva && (
        <Modal titulo="Nueva subcarpeta" onClose={() => setMostrarNueva(false)}>
          <p className="mb-2 text-sm text-gray-600">
            Se creará dentro de <strong>{actual.nombre}</strong>.
          </p>
          <input
            type="text"
            autoFocus
            value={nuevaSubcarpeta}
            onChange={(e) => setNuevaSubcarpeta(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && crearSubcarpeta()}
            placeholder="Nombre de la subcarpeta"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => setMostrarNueva(false)}
              className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-gray-700 hover:bg-gray-200"
            >
              Cancelar
            </button>
            <button
              onClick={crearSubcarpeta}
              disabled={crearCarpeta.isPending}
              className={`flex-1 rounded-lg px-4 py-2 text-white ${acentoBg} disabled:opacity-60`}
            >
              {crearCarpeta.isPending ? 'Creando…' : 'Crear Subcarpeta'}
            </button>
          </div>
        </Modal>
      )}

      {renombrando && (
        <Modal titulo="Renombrar carpeta" onClose={() => setRenombrando(null)}>
          <input
            type="text"
            autoFocus
            value={nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && confirmarRenombrar()}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => setRenombrando(null)}
              className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-gray-700 hover:bg-gray-200"
            >
              Cancelar
            </button>
            <button
              onClick={confirmarRenombrar}
              disabled={renombrarCarpeta.isPending}
              className={`flex-1 rounded-lg px-4 py-2 text-white ${acentoBg} disabled:opacity-60`}
            >
              {renombrarCarpeta.isPending ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ExploradorCarpeta;
