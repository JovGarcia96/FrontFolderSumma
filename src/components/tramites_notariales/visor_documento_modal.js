import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Lock,
  Pencil,
  RotateCw,
  Save,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { archivosService } from '../../apis/services/archivos';

/**
 * Visor de un documento del expediente (Trámites Notariales).
 *
 * - Muestra el contenido en el mismo módulo, sin salir a otra pestaña: las
 *   imágenes se ven en <img> y los PDF en <iframe>, usando el blob que entrega
 *   la API (nunca una URL pública del blob, para que la ACL se respete).
 * - El botón "Editar" abre el panel para reemplazar el archivo, cambiar el
 *   nombre con el que aparece en el expediente o eliminarlo.
 * - Los formatos que el navegador no puede pintar (Word/Excel) se anuncian con
 *   un aviso y las opciones de descargar o reemplazar.
 */
const VisorDocumentoModal = ({
  documento,
  onClose,
  onDescargar,
  onReemplazar,
  onRenombrar,
  onEliminar,
  onSubir,
  subida = null,
  guardandoNombre = false,
  reemplazando = false,
  // Acciones permitidas al usuario (dueño o compartición): ver, descargar, editar, eliminar.
  permisos = { ver: true, descargar: true, editar: true, eliminar: true },
  onSinAcceso,
}) => {
  const [url, setUrl] = useState('');
  const [tipo, setTipo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [escala, setEscala] = useState(1);
  const [rotacion, setRotacion] = useState(0);
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState('');
  const inputArchivo = useRef(null);
  const panelEdicion = useRef(null);

  const archivoId = documento?.archivoId;
  const nombreActual = documento?.nombreArchivo || documento?.nombreArchivoOriginal || '';

  // Permisos efectivos y estado "inhabilitado" de cada botón. Sin permiso el botón se
  // ve en gris y, al pulsarlo, se pide al módulo que muestre la alerta de sin acceso.
  const puede = {
    ver: true,
    descargar: true,
    editar: true,
    eliminar: true,
    ...(permisos || {}),
  };
  const puedeVer = puede.ver;
  const bloqueado = (accion) => !puede[accion];
  const claseBoton = (permitido, base) =>
    permitido
      ? base
      : `${base} cursor-not-allowed opacity-40 grayscale hover:bg-transparent hover:text-gray-500`;
  const accionONoS = (permitido, accion, accionReal) =>
    permitido ? accionReal : () => onSinAcceso?.(accion, documento);
  const SinAcceso = ({ accion, children, className, onClick, ...resto }) => (
    <button
      type="button"
      onClick={accionONoS(!bloqueado(accion), accion, onClick)}
      aria-disabled={bloqueado(accion) || undefined}
      data-bloqueado={bloqueado(accion) || undefined}
      className={claseBoton(!bloqueado(accion), className)}
      {...resto}
    >
      {children}
    </button>
  );

  // Descarga el binario cada vez que cambia el archivo del documento.
  useEffect(() => {
    let vigente = true;
    let creada = '';

    if (!archivoId || !puedeVer) {
      setUrl('');
      setTipo('');
      setError('');
      return undefined;
    }

    setCargando(true);
    setError('');
    (async () => {
      try {
        const { blob, tipo: tipoRespuesta } = await archivosService.ver(archivoId);
        if (!vigente) return;
        creada = URL.createObjectURL(blob);
        setUrl(creada);
        setTipo((tipoRespuesta || blob.type || '').toLowerCase());
      } catch (e) {
        if (vigente) setError(e.message || 'No se pudo cargar la vista previa del documento.');
      } finally {
        if (vigente) setCargando(false);
      }
    })();

    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivoId, puedeVer]);

  // El nombre del formulario se sincroniza cuando cambia el documento o se renombra.
  useEffect(() => {
    setNombre(nombreActual);
  }, [nombreActual, archivoId]);

  // Al abrir la edición, se baja el panel a la vista para no dejarlo oculto.
  useEffect(() => {
    if (editando) panelEdicion.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [editando]);

  // Esc cierra el visor, como cualquier modal del sistema.
  useEffect(() => {
    const alPresionar = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [onClose]);

  if (!documento) return null;

  const Icono = documento.icon || FileText;
  const esImagen = (tipo || documento.tipoMime || '').startsWith('image/');
  const esPdf = (tipo || documento.tipoMime || '').includes('pdf');
  const nombreGuardar = String(nombre || '').trim();
  const puedeGuardarNombre =
    Boolean(archivoId) && nombreGuardar.length > 0 && nombreGuardar !== nombreActual && !guardandoNombre;

  const elegirArchivo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onReemplazar?.(file);
  };

  const porcentaje = subida?.porcentaje;

  const renderVista = () => {
    if (!puedeVer) {
      return (
        <div
          className="flex min-h-[360px] flex-col items-center justify-center rounded-lg bg-red-50 p-8 text-center"
          data-testid="visor-sin-acceso"
        >
          <Lock className="mb-4 h-14 w-14 text-red-400" />
          <h4 className="mb-2 text-lg font-medium text-red-900">No tiene acceso a este documento</h4>
          <p className="max-w-sm text-sm text-red-600">
            Tu cuenta no tiene el permiso "ver" para "{nombreActual || documento.name}". Pide a Trámites
            Notariales que te lo otorgue.
          </p>
        </div>
      );
    }

    if (!archivoId) {
      return (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-lg bg-red-50 p-8 text-center">
          <AlertCircle className="mb-4 h-16 w-16 text-red-400" />
          <h4 className="mb-2 text-lg font-medium text-red-900">Documento no disponible</h4>
          <p className="mb-4 text-red-600">Este documento aún no ha sido subido</p>
          <SinAcceso
            accion="editar"
            onClick={() => onSubir?.(documento)}
            className="rounded-lg bg-red-600 px-4 py-2 text-white transition-colors hover:bg-red-700"
          >
            Subir documento
          </SinAcceso>
        </div>
      );
    }

    if (cargando) {
      return (
        <div className="flex min-h-[360px] items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Cargando vista previa…
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-lg bg-amber-50 p-8 text-center">
          <AlertCircle className="mb-3 h-10 w-10 text-amber-500" />
          <p className="mb-3 text-sm text-amber-800">{error}</p>
          <SinAcceso
            accion="descargar"
            onClick={() => onDescargar?.(documento)}
            className="flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm text-amber-800 hover:bg-amber-100"
          >
            <Download className="h-4 w-4" />
            Descargar para revisarlo
          </SinAcceso>
        </div>
      );
    }

    if (esImagen) {
      return (
        <div className="flex min-h-[360px] items-center justify-center overflow-auto rounded-lg bg-gray-900/5 p-4">
          <img
            src={url}
            alt={documento.name}
            data-testid="visor-imagen"
            className="max-h-[62vh] max-w-full rounded shadow-sm transition-transform"
            style={{ transform: `scale(${escala}) rotate(${rotacion}deg)` }}
          />
        </div>
      );
    }

    if (esPdf) {
      return (
        <iframe
          src={url}
          title={`Vista previa de ${documento.name}`}
          data-testid="visor-pdf"
          className="h-[62vh] min-h-[420px] w-full rounded-lg border border-gray-200 bg-white"
        />
      );
    }

    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center rounded-lg bg-gray-100 p-8 text-center">
        <FileText className="mb-3 h-14 w-14 text-gray-400" />
        <h4 className="mb-1 text-base font-medium text-gray-900">Sin vista previa para este formato</h4>
        <p className="mb-4 max-w-sm text-sm text-gray-600">
          El navegador no puede mostrar "{nombreActual || documento.name}" aquí. Descárgalo para
          revisarlo o súbelo de nuevo en PDF, JPG o PNG.
        </p>
        <div className="flex gap-2">
          <SinAcceso
            accion="descargar"
            onClick={() => onDescargar?.(documento)}
            className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-4 w-4" />
            Descargar
          </SinAcceso>
          <SinAcceso
            accion="editar"
            onClick={() => inputArchivo.current?.click()}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" />
            Reemplazar
          </SinAcceso>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4"
      data-testid="modal-documento"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-lg bg-white shadow-xl">
        {/* Encabezado */}
        <div className="flex items-center justify-between border-b border-gray-200 p-5">
          <div className="flex items-center gap-3">
            <div className={`rounded-lg p-2 ${documento.color ? `bg-${documento.color}-100` : 'bg-blue-100'}`}>
              <Icono className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{documento.name}</h3>
              <p className="text-sm text-gray-600">
                {documento.description}
                {nombreActual ? (
                  <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                    {nombreActual}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor"
            className="rounded-lg p-2 transition-colors hover:bg-gray-100"
          >
            <X className="h-5 w-5 text-gray-600" />
          </button>
        </div>

        {/* Barra de herramientas */}
        {archivoId && (esImagen || esPdf) && (
          <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-2 text-sm text-gray-600">
            <button
              type="button"
              onClick={() => setEscala((v) => Math.max(0.5, Number((v - 0.25).toFixed(2))))}
              aria-label="Alejar"
              className="rounded p-1.5 hover:bg-gray-100"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="w-12 text-center text-xs">{Math.round(escala * 100)}%</span>
            <button
              type="button"
              onClick={() => setEscala((v) => Math.min(3, Number((v + 0.25).toFixed(2))))}
              aria-label="Acercar"
              className="rounded p-1.5 hover:bg-gray-100"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotacion((v) => (v + 90) % 360)}
              aria-label="Girar"
              className="rounded p-1.5 hover:bg-gray-100"
            >
              <RotateCw className="h-4 w-4" />
            </button>
            {esPdf && (
              <span className="ml-2 text-xs text-gray-500">
                Usa la barra del PDF para cambiar de página o hacer zoom.
              </span>
            )}
          </div>
        )}

        {/* Contenido */}
        <div className="flex-1 overflow-auto p-5">
          {renderVista()}

          {/* Panel de edición */}
          {editando && (
            <div
              ref={panelEdicion}
              className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-4"
              data-testid="panel-editar-documento"
            >
              <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-900">
                <Pencil className="h-4 w-4" />
                Editar documento
              </h4>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-blue-200 bg-white p-3">
                  <p className="mb-1 text-sm font-medium text-gray-800">Reemplazar el archivo</p>
                  <p className="mb-3 text-xs text-gray-500">
                    Sube una versión nueva; la anterior se elimina de la carpeta.
                  </p>
                  <input
                    ref={inputArchivo}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx"
                    className="sr-only"
                    data-testid="reemplazar-archivo"
                    onChange={elegirArchivo}
                  />
                  <button
                    type="button"
                    onClick={accionONoS(!bloqueado('editar'), 'editar', () => inputArchivo.current?.click())}
                    disabled={!bloqueado('editar') && reemplazando}
                    aria-disabled={bloqueado('editar') || undefined}
                    className={claseBoton(!bloqueado('editar'), "flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700 disabled:opacity-60")}
                  >
                    {reemplazando ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {reemplazando
                      ? `Subiendo${Number.isFinite(porcentaje) ? ` ${porcentaje}%` : '…'}`
                      : archivoId
                        ? 'Elegir archivo nuevo'
                        : 'Subir archivo'}
                  </button>
                </div>

                <div className="rounded-lg border border-blue-200 bg-white p-3">
                  <p className="mb-1 text-sm font-medium text-gray-800">Nombre en el expediente</p>
                  <p className="mb-3 text-xs text-gray-500">
                    Es el nombre que se muestra en la tarjeta y en los reportes.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={nombre}
                      readOnly={bloqueado('editar')}
                      onChange={(e) => setNombre(e.target.value)}
                      data-testid="nombre-archivo"
                      className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      placeholder="Nombre del archivo"
                    />
                    <button
                      type="button"
                      onClick={accionONoS(!bloqueado('editar'), 'editar', () => onRenombrar?.(nombreGuardar))}
                      disabled={!bloqueado('editar') && !puedeGuardarNombre}
                      aria-disabled={bloqueado('editar') || undefined}
                      data-testid="guardar-nombre-archivo"
                      className={claseBoton(!bloqueado('editar'), "flex items-center gap-2 rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-50")}
                    >
                      {guardandoNombre ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Guardar
                    </button>
                  </div>
                </div>
              </div>

              {archivoId && (
                <button
                  type="button"
                  onClick={accionONoS(!bloqueado('eliminar'), 'eliminar', () => onEliminar?.(documento))}
                  aria-disabled={bloqueado('eliminar') || undefined}
                  className={claseBoton(!bloqueado('eliminar'), "mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50")}
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar documento
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-5">
          <div className="flex items-center gap-2">
            {documento.status ? (
              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                {documento.status === 'present' ? 'Archivo cargado' : 'Pendiente'}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={accionONoS(!bloqueado('descargar'), 'descargar', () => onDescargar?.(documento))}
              disabled={!bloqueado('descargar') && !archivoId}
              aria-disabled={bloqueado('descargar') || undefined}
              data-testid="btn-descargar-documento"
              className={claseBoton(!bloqueado('descargar'), "flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50")}
            >
              <Download className="h-4 w-4" />
              Descargar
            </button>
            <button
              type="button"
              onClick={accionONoS(!bloqueado('editar'), 'editar', () => setEditando((v) => !v))}
              aria-disabled={bloqueado('editar') || undefined}
              data-testid="btn-editar-documento"
              className={claseBoton(!bloqueado('editar'), "flex items-center gap-2 rounded-lg border border-blue-600 px-4 py-2 text-blue-700 transition-colors hover:bg-blue-50")}
            >
              <Pencil className="h-4 w-4" />
              {editando ? 'Ocultar edición' : 'Editar'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-gray-600 px-4 py-2 text-white transition-colors hover:bg-gray-700"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VisorDocumentoModal;
