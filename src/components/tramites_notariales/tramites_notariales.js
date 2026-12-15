import React, { useState, useRef, useEffect, useMemo } from 'react';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import Error404 from '../error404/error404';
import ModalDocumentoVencido from '../ui/modal-documento-vencido';
import { 
  ArrowLeft,
  Lock,
  Plus,
  Search,
  CalendarClock,
  Filter,
  Grid3X3,
  List,
  MoreHorizontal,
  FolderOpen,
  FileText,
  Download,
  Share2,
  Trash2,
  Edit,
  SortAsc,
  Eye,
  Settings,
  RotateCcw,
  RotateCw,
  Upload,
  X,
  CheckCircle,
  AlertCircle,
  Clock,
  MapPin,
  CreditCard,
  Shield,
  Plane,
  Users,
  Building,
  ZoomIn,
  ZoomOut,
  RotateCw as Rotate,
  CloudUpload,
  Files,
  UserCheck,
  UserX,
  UserPlus,
  Mail,
  Phone,
  Calendar,
  Printer,
  TrendingUp,
  Copy,
  Clipboard,
  Move,
  Scissors,
  FolderPlus,
  Pencil,
  Grid,
  User,
  ChevronRight,
  AlertTriangle,
  FileCheck,
  Briefcase,
  Signature,
  Loader2,
  RefreshCw
} from 'lucide-react';
import {
  useActividad,
  useArchivos,
  useArbolCarpetas,
  useComparticionesEnviadas,
  useDirectorio,
  useNivelesAcceso,
  useRequeridos,
  useTramites,
} from '../../hooks/queries';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import tramitesService from '../../apis/services/tramites';
import { archivosService, carpetasService, guardarBlob } from '../../apis/services/archivos';
import VisorDocumentoModal from './visor_documento_modal';
import comparticionesService from '../../apis/services/comparticiones';
import { nivelesAccesoService } from '../../apis/services/catalogos';
import {
  adaptArchivo,
  adaptCarpeta,
  adaptDirectorio,
  adaptDocumentoRequerido,
  adaptDocumentoTramite,
} from '../../apis/adapters';
import { normalizarTexto } from '../../utils/format';

// ==================== CONSTANTES DEL MÓDULO ====================
const MODULO_ORIGEN = 'tramites_notariales';
const TIPO_PERSONA_MORAL = 'moral';
const TIPO_PERSONA_FISICA = 'fisica';

/**
 * Claves de caché que se invalidan al subir, registrar o eliminar documentos.
 * Se construyen con los mismos filtros que usan los hooks de este módulo para
 * que la invalidación coincida con la consulta exacta.
 */
const CLAVES_DOCUMENTOS = [
  queryKeys.tramites({}),
  queryKeys.archivos({}),
  queryKeys.arbolCarpetas,
];
const CLAVES_CARPETAS = [queryKeys.arbolCarpetas, queryKeys.archivos({})];
const CLAVES_COMPARTICIONES = [queryKeys.enviadas];

const PERMISOS_VACIOS = {
  canView: false,
  canRead: false,
  canDownload: false,
  canPrint: false,
  canEdit: false,
  canMove: false,
  canCopy: false,
  canDelete: false,
  canShare: false,
};

/** Permisos que se pueden otorgar al compartir una carpeta desde Trámites Notariales. */
const TOGGLES_PERMISOS = [
  { clave: 'canView', etiqueta: 'Ver', Icono: Eye, color: 'blue' },
  { clave: 'canRead', etiqueta: 'Leer', Icono: FileText, color: 'cyan' },
  { clave: 'canDownload', etiqueta: 'Descargar', Icono: Download, color: 'teal' },
  { clave: 'canPrint', etiqueta: 'Imprimir', Icono: Printer, color: 'purple' },
  { clave: 'canEdit', etiqueta: 'Modificar', Icono: Edit, color: 'green' },
  { clave: 'canMove', etiqueta: 'Mover', Icono: Move, color: 'orange' },
  { clave: 'canCopy', etiqueta: 'Copiar', Icono: Copy, color: 'amber' },
  { clave: 'canDelete', etiqueta: 'Eliminar', Icono: Trash2, color: 'red' },
  { clave: 'canShare', etiqueta: 'Compartir', Icono: Share2, color: 'indigo' },
];

const COLOR_ICONO = {
  blue: 'text-blue-500', cyan: 'text-cyan-500', teal: 'text-teal-500',
  purple: 'text-purple-500', green: 'text-green-500', orange: 'text-orange-500',
  amber: 'text-amber-500', red: 'text-red-500', indigo: 'text-indigo-500',
};

const COLOR_TOGGLE = {
  blue: 'peer-checked:bg-blue-600 peer-focus:ring-blue-300',
  cyan: 'peer-checked:bg-cyan-600 peer-focus:ring-cyan-300',
  teal: 'peer-checked:bg-teal-600 peer-focus:ring-teal-300',
  purple: 'peer-checked:bg-purple-600 peer-focus:ring-purple-300',
  green: 'peer-checked:bg-green-600 peer-focus:ring-green-300',
  orange: 'peer-checked:bg-orange-600 peer-focus:ring-orange-300',
  amber: 'peer-checked:bg-amber-600 peer-focus:ring-amber-300',
  red: 'peer-checked:bg-red-600 peer-focus:ring-red-300',
  indigo: 'peer-checked:bg-indigo-600 peer-focus:ring-indigo-300',
};

/** Icono en tono 600 para las cajas de permisos. */
const COLOR_ICONO_600 = {
  blue: 'text-blue-600', cyan: 'text-cyan-600', teal: 'text-teal-600',
  purple: 'text-purple-600', green: 'text-green-600', orange: 'text-orange-600',
  amber: 'text-amber-600', red: 'text-red-600', indigo: 'text-indigo-600',
};

/** Fondo y borde suave de cada caja de permiso. */
const COLOR_CAJA = {
  blue: 'bg-blue-50 border-blue-200', cyan: 'bg-cyan-50 border-cyan-200',
  teal: 'bg-teal-50 border-teal-200', purple: 'bg-purple-50 border-purple-200',
  green: 'bg-green-50 border-green-200', orange: 'bg-orange-50 border-orange-200',
  amber: 'bg-amber-50 border-amber-200', red: 'bg-red-50 border-red-200',
  indigo: 'bg-indigo-50 border-indigo-200',
};

/** Traduce los toggles de la interfaz a los flags granulares que espera la API. */
const flagsDesdePermisos = (permisos = PERMISOS_VACIOS) => {
  const ver = Boolean(permisos.canView || permisos.canRead || permisos.canDownload || permisos.canPrint);
  const leer = Boolean(permisos.canRead || permisos.canDownload || permisos.canPrint || permisos.canEdit);
  return {
    ver,
    leer,
    descargar: Boolean(permisos.canDownload),
    imprimir: Boolean(permisos.canPrint),
    modificar: Boolean(permisos.canEdit),
    mover: Boolean(permisos.canMove),
    copiar: Boolean(permisos.canCopy),
    eliminar: Boolean(permisos.canDelete),
    compartir: Boolean(permisos.canShare),
  };
};

/** Nivel de acceso de la API (DTO en PascalCase) → interruptores del diálogo. */
const permisosDesdeNivel = (nivel = {}) => {
  const valor = (clave) => {
    const capitalizada = clave.charAt(0).toUpperCase() + clave.slice(1);
    return Boolean(nivel[clave] ?? nivel[capitalizada]);
  };
  return {
    canView: valor('canVer'),
    canRead: valor('canLeer'),
    canDownload: valor('canDescargar'),
    canPrint: valor('canImprimir'),
    canEdit: valor('canModificar'),
    canMove: valor('canMover'),
    canCopy: valor('canCopiar'),
    canDelete: valor('canEliminar'),
    canShare: valor('canCompartir'),
  };
};

/** Payload para POST /api/NivelesAcesso con los interruptores del diálogo. */
const nivelDesdePermisos = ({ nombre, numeroNivel, descripcion, permisos }) => ({
  Nombre: nombre,
  NumeroNivel: numeroNivel,
  Descripcion: descripcion || null,
  Activo: true,
  CanVer: Boolean(permisos.canView),
  CanLeer: Boolean(permisos.canRead),
  CanDescargar: Boolean(permisos.canDownload),
  CanImprimir: Boolean(permisos.canPrint),
  CanModificar: Boolean(permisos.canEdit),
  CanMover: Boolean(permisos.canMove),
  CanCopiar: Boolean(permisos.canCopy),
  CanEliminar: Boolean(permisos.canDelete),
  CanCompartir: Boolean(permisos.canShare),
});

const idDeNivel = (nivel = {}) => nivel.id_Nivel ?? nivel.idNivel ?? nivel.id;

/** Compara dos juegos de permisos para saber si cambiaron. */
const mismosPermisos = (a, b) => JSON.stringify(flagsDesdePermisos(a)) === JSON.stringify(flagsDesdePermisos(b));

// Icono y color de la tarjeta de cada requisito (solo presentación).
const ICONO_REQUISITO = [
  { claves: ['acta'], icon: FileText, color: 'red' },
  { claves: ['poder', 'representante'], icon: Shield, color: 'blue' },
  { claves: ['registro', 'publico'], icon: Building, color: 'green' },
  { claves: ['cedula', 'fiscal', 'constancia', 'situacion'], icon: CreditCard, color: 'yellow' },
  { claves: ['comprobante', 'domicilio'], icon: MapPin, color: 'purple' },
  { claves: ['identificacion', 'ine', 'pasaporte', 'licencia'], icon: FileCheck, color: 'pink' },
  { claves: ['migratoria'], icon: Briefcase, color: 'indigo' },
  { claves: ['efirma', 'firma'], icon: Signature, color: 'cyan' },
  { claves: ['correo', 'email', 'electronico'], icon: Mail, color: 'yellow' },
  { claves: ['telefono', 'contacto'], icon: Phone, color: 'purple' },
];

const iconoRequisito = (nombre = '') => {
  const texto = normalizarTexto(nombre);
  const encontrado = ICONO_REQUISITO.find(({ claves }) =>
    claves.some((clave) => texto.includes(clave))
  );
  return encontrado
    ? { icon: encontrado.icon, color: encontrado.color }
    : { icon: FileText, color: 'orange' };
};

/**
 * Alias frecuentes en los nombres de archivo reales (INE_JUAN.pdf, CDD_Florencia.pdf,
 * ConstanciaDeSituacionFiscal.pdf…) para que la subida masiva encuentre su tarjeta.
 */
const ALIAS_REQUISITO = [
  { claves: ['acta constitutiva'], alias: ['acta', 'constitutiva', 'constitutivas'] },
  { claves: ['situacion fiscal'], alias: ['situacionfiscal', 'situacion fiscal', 'csf'] },
  { claves: ['poder notarial'], alias: ['poder', 'notarial', 'protocolizacion', 'escritura publica'] },
  {
    claves: ['comprobante de domicilio'],
    alias: ['domicilio', 'cdd', 'cdf', 'comprobante de domicilio', 'recibo', 'luz', 'agua'],
  },
  { claves: ['ine del representante'], alias: ['representante', 'ine', 'credencial', 'ife'] },
  { claves: ['ine del socio'], alias: ['socio', 'socia', 'ine', 'rfc'] },
  { claves: ['certificado fiel'], alias: ['certificado', 'fiel', 'certificados'] },
  { claves: ['constancia de socios'], alias: ['socios', 'socias', 'accionistas'] },
  { claves: ['telefono'], alias: ['telefono', 'tarjeta'] },
];

/** Palabras del nombre del requisito (y sus alias) usadas para asignar archivos automáticamente. */
const palabrasClave = (nombre = '') => {
  const texto = normalizarTexto(nombre);
  const base = texto.split(/[^a-z0-9]+/).filter((palabra) => palabra.length > 3);
  const alias = ALIAS_REQUISITO.filter(({ claves }) =>
    claves.some((clave) => texto.includes(normalizarTexto(clave)))
  ).flatMap(({ alias: nombres }) => nombres);
  return [...new Set([...base, ...alias])];
};

/** Convierte un requisito del catálogo + su registro (si existe) en la tarjeta del módulo. */
const construirDocumento = (requerido, registro, carpeta, archivos) => {
  const tipoCampo = (requerido.tipoCampo || registro?.tipoCampo || 'archivo').toLowerCase();
  const present = (registro?.status || '').toLowerCase() === 'present';
  // El DTO del trámite no expone archivoId: se resuelve por carpeta y nombre original.
  const archivo = registro?.nombreArchivoOriginal
    ? archivos.find(
        (a) => a.carpetaId === carpeta.id && a.nombre === registro.nombreArchivoOriginal
      )
    : null;

  return {
    // El id visual es el del requisito: es único dentro de la carpeta y estable
    // entre recargas, así la clave `${carpetaId}-${id}` no cambia al guardar.
    id: requerido.id,
    requeridoId: requerido.id,
    documentoId: registro?.id ?? null,
    archivoId: archivo?.id ?? null,
    // Carpeta de origen y permisos efectivos del archivo (ACL del backend).
    carpetaId: carpeta.id,
    permisosArchivo: Array.isArray(archivo?.permisos) ? archivo.permisos : null,
    name: requerido.nombre,
    nombre: requerido.nombre,
    status: present ? 'present' : 'missing',
    description: present ? 'Documento validado y almacenado' : 'Documento requerido pendiente',
    type: tipoCampo === 'texto' ? 'text' : 'file',
    tipoCampo,
    value: registro?.valorTexto || '',
    valorTexto: registro?.valorTexto || '',
    nombreArchivo: registro?.nombreArchivoOriginal || '',
    tamano: Number(registro?.tamanoArchivo || 0),
    subidoPor: registro?.subidoPor || '',
    fechaSubida: registro?.fechaSubida || '',
    fechaVencimiento: registro?.fechaVencimiento || '',
    diasParaVencer: registro?.diasParaVencer ?? null,
    vencido:
      registro?.diasParaVencer != null
        ? Number(registro.diasParaVencer) < 0
        : Boolean(registro?.vencido),
    porVencer:
      registro?.diasParaVencer != null
        ? Number(registro.diasParaVencer) >= 0 && Number(registro.diasParaVencer) <= 30
        : Boolean(registro?.porVencer),
    keywords: palabrasClave(requerido.nombre),
    ...iconoRequisito(requerido.nombre),
  };
};

/** Checklist de una carpeta: catálogo por tipo de persona cruzado con sus registros. */
const construirDocumentos = (carpeta, requeridos, tramites, archivos) => {
  const tipoPersona = (carpeta.tipoPersona || '').toLowerCase();
  const catalogo = requeridos[tipoPersona] || [];
  const registrados = tramites.filter((t) => t.carpetaId === carpeta.id);

  const delCatalogo = catalogo.map((requerido) =>
    construirDocumento(
      requerido,
      registrados.find((t) => t.documentoRequeridoId === requerido.id),
      carpeta,
      archivos
    )
  );

  // Requisitos que ya no están activos en el catálogo pero tienen registro en la carpeta.
  const idsCatalogo = new Set(catalogo.map((r) => r.id));
  const huerfanos = registrados
    .filter((t) => !idsCatalogo.has(t.documentoRequeridoId))
    .map((t) =>
      construirDocumento(
        {
          id: t.documentoRequeridoId,
          nombre: t.nombreDocumentoRequerido || 'Documento',
          tipoCampo: t.tipoCampo,
        },
        t,
        carpeta,
        archivos
      )
    );

  return [...delCatalogo, ...huerfanos];
};

const construirCarpeta = (dto, indice, requeridos, tramites, archivos) => {
  const carpeta = adaptCarpeta(dto, indice);
  const documentos = construirDocumentos(carpeta, requeridos, tramites, archivos);
  const subfolders = (dto.subcarpetas || []).map((hijo, i) =>
    construirCarpeta(hijo, i, requeridos, tramites, archivos)
  );

  return {
    ...carpeta,
    // adaptCarpeta devuelve `nombre`; la vista usa `name` en varios puntos.
    name: carpeta.nombre,
    size: carpeta.tamanoLegible,
    fechaOrden: dto.fechaModificacion ? new Date(dto.fechaModificacion).getTime() : 0,
    documents: documentos,
    subfolders,
    completedCount: documentos.filter((doc) => doc.status === 'present').length,
    totalCount: documentos.length,
  };
};

// ── Control de acceso a documentos ──────────────────────────────────────────
const MENSAJE_SIN_ACCESO = 'No tiene acceso a este documento';
const ETIQUETA_ACCION = { ver: 'ver', descargar: 'descargar', editar: 'modificar', eliminar: 'eliminar' };
const TODOS_LOS_PERMISOS = { ver: true, descargar: true, editar: true, eliminar: true };

/**
 * Acciones que el usuario autenticado puede hacer sobre un documento del expediente.
 * El dueño de la carpeta puede todo; a un tercero se le aplican los permisos
 * efectivos del archivo (si ya tiene archivo) o los de la carpeta compartida.
 */
const calcularAccesosDocumento = (documento, carpeta) => {
  if (!carpeta) return { ...TODOS_LOS_PERMISOS };
  if (carpeta.esPropietario) return { ...TODOS_LOS_PERMISOS };
  const lista =
    documento?.archivoId && Array.isArray(documento?.permisosArchivo)
      ? documento.permisosArchivo
      : Array.isArray(carpeta.permisos)
        ? carpeta.permisos
        : [];
  const puede = (clave) => lista.includes(clave);
  return {
    ver: puede('ver') || puede('leer'),
    descargar: puede('descargar'),
    editar: puede('modificar'),
    eliminar: puede('eliminar'),
  };
};

const VERBO_ACCION = {
  ver: 'visualizarlo',
  descargar: 'descargarlo',
  editar: 'modificarlo',
  eliminar: 'eliminarlo',
};

const mensajeSinAcceso = (accion, documento) => {
  const nombre = documento?.name || documento?.nombre || 'este documento';
  const requerido = ETIQUETA_ACCION[accion] || accion;
  return `No tiene acceso a este documento ("${nombre}"). Se requiere el permiso "${requerido}" para ${
    VERBO_ACCION[accion] || accion
  }.`;
};

/** Clases de un botón sin permiso: se ve inhabilitado en gris pero avisa al pulsarlo. */
const claseBotonPermiso = (permitido, base) =>
  permitido ? base : `${base} cursor-not-allowed opacity-40 grayscale hover:bg-transparent hover:text-gray-500`;

const buscarCarpeta = (carpetas, carpetaId) => {
  if (carpetaId === null || carpetaId === undefined) return null;
  for (const carpeta of carpetas) {
    if (carpeta.id === carpetaId) return carpeta;
    const encontrada = buscarCarpeta(carpeta.subfolders || [], carpetaId);
    if (encontrada) return encontrada;
  }
  return null;
};

const contarCarpetas = (carpetas) =>
  carpetas.reduce((total, carpeta) => total + 1 + contarCarpetas(carpeta.subfolders || []), 0);

const contarDocumentos = (carpetas) =>
  carpetas.reduce(
    (total, carpeta) =>
      total + (carpeta.documents?.length || 0) + contarDocumentos(carpeta.subfolders || []),
    0
  );

/** Nivel de compartición que corresponde a los cuatro interruptores de la pantalla. */
const permisoDesdeFlags = (permisos) => {
  if (!permisos) return null;
  const f = flagsDesdePermisos(permisos);
  if (!f.ver && !f.leer) return null;
  if (f.compartir) return 'compartir';
  if (f.modificar || f.eliminar || f.mover) return 'editar';
  if (f.leer) return 'leer';
  return 'ver';
};

/** Sube el archivo a la carpeta y crea o actualiza el DocumentoTramite del requisito. */
const adjuntarArchivoADocumento = async ({ carpeta, documento, archivo, onProgress }) => {
  const subida = await archivosService.subir(archivo, {
    carpetaId: carpeta.id,
    moduloOrigen: MODULO_ORIGEN,
    onProgress,
  });
  const archivoId = subida?.archivo?.id ?? subida?.id ?? null;
  const datos = {
    status: 'present',
    archivoId,
    nombreArchivoOriginal: archivo.name,
    tamanoArchivo: archivo.size,
    tipoMime: subida?.tipoMime || archivo.type || null,
  };

  if (documento.documentoId) {
    try {
      const tramite = await tramitesService.actualizar(documento.documentoId, datos);
      return { subida, tramite };
    } catch (error) {
      // El registro se dio de baja: se crea uno nuevo para el mismo requisito.
      if (error?.status !== 404) throw error;
    }
  }

  const tramite = await tramitesService.crear({
    carpetaId: carpeta.id,
    documentoRequeridoId: documento.requeridoId ?? documento.id,
    ...datos,
  });
  return { subida, tramite };
};

// ==================== COMPONENTE PARA GRID DE SUBIDA DE DOCUMENTOS ====================
const DocumentUploadGrid = ({ 
  folder, 
  parentFolderName,
  onBack,
  onFileUpload,
  onFileDelete,
  onFileView,
  onFileDownload,
  onSaveText,
  onDeleteText,
  onSinAcceso,
  onMassUpload,
  onRenameFolder,
  onShareFolder,
  onDeleteFolder,
  isPending = false,
  subida = null
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [textFieldValues, setTextFieldValues] = useState({});
  const fileInputRef = useRef(null);
  const massUploadRef = useRef(null);
  const pendingDocumentRef = useRef(null);

  // El checklist sale del catálogo de requisitos (backend) cruzado con los
  // documentos registrados en la carpeta; no hay listas escritas a mano.
  const documentos = folder?.documents || [];

  // Acciones permitidas sobre la carpeta abierta y sobre cada documento.
  const accesosCarpeta = calcularAccesosDocumento(null, folder);
  const permisosCarpeta = Array.isArray(folder?.permisos) ? folder.permisos : [];
  const puedeCarpeta = (accion) => Boolean(folder?.esPropietario) || permisosCarpeta.includes(accion);
  const avisar = (accion, document) => onSinAcceso?.(accion, document);

  const getIconColor = (color) => {
    const colors = {
      red: 'bg-red-100 text-red-600',
      blue: 'bg-blue-100 text-blue-600',
      green: 'bg-green-100 text-green-600',
      yellow: 'bg-yellow-100 text-yellow-600',
      purple: 'bg-purple-100 text-purple-600',
      pink: 'bg-pink-100 text-pink-600',
      indigo: 'bg-indigo-100 text-indigo-600',
      cyan: 'bg-cyan-100 text-cyan-600',
      orange: 'bg-orange-100 text-orange-600'
    };
    return colors[color] || 'bg-gray-100 text-gray-600';
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (onMassUpload) {
      onMassUpload(files);
    }
  };

  const handleMassUploadClick = () => {
    massUploadRef.current?.click();
  };

  const handleMassUploadChange = (e) => {
    const files = Array.from(e.target.files);
    if (onMassUpload) {
      onMassUpload(files);
    }
    e.target.value = '';
  };

  const handleFileUploadClick = (document) => {
    pendingDocumentRef.current = document;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    const documento = pendingDocumentRef.current;
    if (file && documento && onFileUpload) {
      onFileUpload(documento, file);
    }
    e.target.value = '';
    pendingDocumentRef.current = null;
  };

  const getTextFieldValue = (document) =>
    textFieldValues[`${folder?.id}-${document.id}`] ?? document.valorTexto ?? '';

  const handleTextFieldChange = (document, value) => {
    const fileKey = `${folder?.id}-${document.id}`;
    setTextFieldValues(prev => ({
      ...prev,
      [fileKey]: value
    }));
  };

  // ==================== FUNCIÓN DE LOGOUT ====================
  const handleLogout = () => {
    // Limpiar datos de sesión
    localStorage.removeItem('userToken');
    localStorage.removeItem('userData');
    sessionStorage.clear();
    
    // Redirigir a login o home
    window.location.href = '/login'; // Cambiar a tu ruta de login
    
    console.log('✅ Usuario desconectado');
  };

  return (
    <div className={`bg-white rounded-lg border border-gray-200 relative ${isDragging ? 'border-blue-500 border-2' : ''}`}>
      {/* Overlay de drag & drop */}
      {isDragging && (
        <div className="absolute inset-0 bg-blue-50 bg-opacity-90 flex items-center justify-center z-10 rounded-lg">
          <div className="text-center">
            <CloudUpload className="h-16 w-16 text-blue-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-blue-900 mb-2">
              Suelta los archivos aquí
            </h3>
            <p className="text-blue-700">
              Los documentos se asignarán automáticamente a sus casillas correspondientes
            </p>
          </div>
        </div>
      )}

      {/* Breadcrumb */}
      <div className="px-6 pt-4 pb-2 text-sm">
        <div className="flex items-center gap-2 text-gray-600">
          <span className="text-blue-600 font-medium cursor-pointer hover:text-blue-700">
            {parentFolderName}
          </span>
          <ChevronRight className="h-4 w-4 text-gray-400" />
          <span className="text-gray-900 font-semibold">
            {folder?.name}
          </span>
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-200">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-blue-100">
              <Building className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Documentos de "{folder?.name}"
              </h2>
              <p className="text-sm text-gray-600">
                <span className="font-semibold">
                  {folder?.tipoPersona === TIPO_PERSONA_MORAL ? 'Persona Moral' : 'Persona Física'}
                </span>
                {' • '}
                Vista completa de documentos y estado de validación
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={puedeCarpeta('modificar') ? onRenameFolder : () => avisar('editar', null)}
            aria-disabled={!puedeCarpeta('modificar') || undefined}
            className={claseBotonPermiso(puedeCarpeta('modificar'), "flex items-center gap-1.5 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm")}
            title="Renombrar subcarpeta"
          >
            <Pencil className="h-4 w-4" />
            Renombrar
          </button>
          <button
            onClick={puedeCarpeta('compartir') ? onShareFolder : () => avisar('compartir', null)}
            aria-disabled={!puedeCarpeta('compartir') || undefined}
            className={claseBotonPermiso(puedeCarpeta('compartir'), "flex items-center gap-1.5 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm")}
            title="Compartir subcarpeta"
          >
            <UserCheck className="h-4 w-4" />
            Compartir
          </button>
          <button
            onClick={puedeCarpeta('eliminar') ? onDeleteFolder : () => avisar('eliminar', null)}
            aria-disabled={!puedeCarpeta('eliminar') || undefined}
            className={claseBotonPermiso(puedeCarpeta('eliminar'), "flex items-center gap-1.5 px-3 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors text-sm")}
            title="Eliminar subcarpeta"
          >
            <Trash2 className="h-4 w-4" />
            Eliminar
          </button>
          <button 
            onClick={accesosCarpeta.editar ? handleMassUploadClick : () => avisar('editar', { name: 'Subida masiva' })}
            disabled={accesosCarpeta.editar && isPending}
            aria-disabled={!accesosCarpeta.editar || undefined}
            className={claseBotonPermiso(accesosCarpeta.editar, "flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed")}
          >
            <Files className="h-4 w-4" />
            Subida Masiva
          </button>
        </div>
      </div>

      {/* Grid de documentos */}
      <div 
        className="p-6"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documentos.map((document) => {
            const uploadedFile = document.nombreArchivo
              ? { name: document.nombreArchivo, size: document.tamano }
              : null;
            const status = document.status === 'present' ? 'uploaded' : 'pending';
            const IconComponent = document.icon;
            const subiendoEste = subida?.clave === `${folder?.id}-${document.id}`;
            const accesos = calcularAccesosDocumento(document, folder);

            return (
              <div 
                key={document.id}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-all"
              >
                {/* Header de la card */}
                <div className="flex items-start justify-between mb-3">
                  <div className={`p-3 rounded-lg ${getIconColor(document.color)}`}>
                    <IconComponent className="h-6 w-6" />
                  </div>
                  <div className="flex items-center gap-1">
                    {document.type === 'text' ? (
                      getTextFieldValue(document) ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-red-600" />
                      )
                    ) : (
                      status === 'uploaded' ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-red-600" />
                      )
                    )}
                  </div>
                </div>

                {/* Nombre y descripción */}
                <h3 className="font-semibold text-gray-900 mb-1">
                  {document.name}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {document.type === 'text' ? 'Ingresa tu ' + document.name.toLowerCase() : document.description}
                </p>

                {/* Contenido según tipo */}
                {document.type === 'text' ? (
                  <>
                    <input
                      type={document.name.includes('Correo') ? 'email' : 'tel'}
                      inputMode={document.name.includes('Correo') ? 'email' : 'numeric'}
                      maxLength={document.name.includes('Correo') ? 120 : 10}
                      autoComplete={document.name.includes('Correo') ? 'email' : 'tel'}
                      aria-label={document.name}
                      placeholder={document.name.includes('Correo') ? 'nombre@correo.com' : '10 dígitos'}
                      value={getTextFieldValue(document)}
                      readOnly={!accesos.editar}
                      onClick={!accesos.editar ? () => avisar('editar', document) : undefined}
                      aria-disabled={!accesos.editar || undefined}
                      onChange={(e) => {
                        const valor = document.name.includes('Correo')
                          ? e.target.value
                          : e.target.value.replace(/\D/g, '').slice(0, 10);
                        handleTextFieldChange(document, valor);
                      }}
                      className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-1 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${
                        accesos.editar ? '' : 'bg-gray-100 text-gray-500 cursor-not-allowed'
                      }`}
                    />
                    <p className="text-[11px] text-gray-500 mb-3">
                      {document.name.includes('Correo')
                        ? 'Formato: nombre@dominio.com'
                        : 'Exactamente 10 dígitos, sin espacios'}
                    </p>
                  </>
                ) : (
                  <>
                    {uploadedFile ? (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                        <p className="text-sm text-green-800 font-medium">
                          ✓ Archivo cargado
                        </p>
                        <p className="text-xs text-green-700 mt-1">
                          {uploadedFile.name}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-300 rounded-lg p-3 mb-3 text-center">
                        <p className="text-sm text-gray-600">
                          Sin archivo
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Botones de acción */}
                <div className="flex gap-2">
                  {document.type === 'text' ? (
                    <>
                      <button
                        onClick={
                          accesos.editar
                            ? () => onSaveText?.(document, getTextFieldValue(document))
                            : () => avisar('editar', document)
                        }
                        className={claseBotonPermiso(accesos.editar, "flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed")}
                        disabled={accesos.editar && (isPending || !getTextFieldValue(document))}
                        aria-disabled={!accesos.editar || undefined}
                        data-testid={`editar-texto-${document.id}`}
                        title="Editar"
                      >
                        Guardar
                      </button>
                      <button
                        onClick={
                          accesos.eliminar
                            ? () => onDeleteText?.(document)
                            : () => avisar('eliminar', document)
                        }
                        disabled={
                          accesos.eliminar && (isPending || (!document.documentoId && !getTextFieldValue(document)))
                        }
                        aria-disabled={!accesos.eliminar || undefined}
                        className={claseBotonPermiso(accesos.eliminar, "px-3 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed")}
                        title="Eliminar (baja lógica)"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={
                          accesos.editar
                            ? () => handleFileUploadClick(document)
                            : () => avisar('editar', document)
                        }
                        disabled={accesos.editar && isPending}
                        aria-disabled={!accesos.editar || undefined}
                        className={claseBotonPermiso(accesos.editar, "flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed")}
                      >
                        {subiendoEste ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {subida?.porcentaje ?? 0}%
                          </>
                        ) : (
                          <>
                            <CloudUpload className="h-4 w-4" />
                            Subir
                          </>
                        )}
                      </button>
                      <button
                        onClick={accesos.ver ? () => onFileView?.(document) : () => avisar('ver', document)}
                        disabled={!uploadedFile}
                        aria-disabled={!accesos.ver || undefined}
                        className={claseBotonPermiso(accesos.ver, "px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed")}
                        title="Ver archivo"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={accesos.descargar ? () => onFileDownload?.(document) : () => avisar('descargar', document)}
                        disabled={!uploadedFile}
                        aria-disabled={!accesos.descargar || undefined}
                        className={claseBotonPermiso(accesos.descargar, "px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed")}
                        title="Descargar"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        onClick={accesos.eliminar ? () => onFileDelete?.(document) : () => avisar('eliminar', document)}
                        disabled={!uploadedFile || (accesos.eliminar && isPending)}
                        aria-disabled={!accesos.eliminar || undefined}
                        className={claseBotonPermiso(accesos.eliminar, "px-3 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed")}
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <TablaResumenDocumentos documentos={documentos} />

      {/* Input file oculto */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileChange}
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
      />
      <input
        ref={massUploadRef}
        type="file"
        className="hidden"
        multiple
        onChange={handleMassUploadChange}
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
      />
    </div>
  );
};

/** Estado de una casilla del expediente: completo, incompleto o faltan datos. */
const estadoDocumento = (doc = {}) => {
  if (doc.type === 'text') {
    return doc.value
      ? { etiqueta: 'Completo', clase: 'bg-green-100 text-green-700' }
      : { etiqueta: 'Faltan datos', clase: 'bg-red-100 text-red-700' };
  }
  if (doc.status !== 'present' && !doc.nombreArchivo) {
    return { etiqueta: 'Faltan datos', clase: 'bg-red-100 text-red-700' };
  }
  if (doc.vencido) {
    return { etiqueta: 'Incompleto', clase: 'bg-orange-100 text-orange-700', nota: 'Vencido' };
  }
  if (doc.porVencer) {
    return { etiqueta: 'Incompleto', clase: 'bg-orange-100 text-orange-700', nota: 'Por vencer' };
  }
  return { etiqueta: 'Completo', clase: 'bg-green-100 text-green-700' };
};

/** Tabla de avance del expediente tras la subida masiva. */
const TablaResumenDocumentos = ({ documentos = [] }) => {
  if (!documentos.length) return null;
  const filas = documentos.map((doc) => ({ doc, estado: estadoDocumento(doc) }));
  const cuenta = (etiqueta) => filas.filter(({ estado }) => estado.etiqueta === etiqueta).length;
  const resumen = [
    { etiqueta: 'Completo', total: cuenta('Completo'), clase: 'bg-green-100 text-green-700' },
    { etiqueta: 'Incompleto', total: cuenta('Incompleto'), clase: 'bg-orange-100 text-orange-700' },
    { etiqueta: 'Faltan datos', total: cuenta('Faltan datos'), clase: 'bg-red-100 text-red-700' },
  ];

  return (
    <div className="border-t border-gray-200 p-6" data-testid="tabla-resumen-documentos">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Resumen del expediente</h3>
          <p className="text-sm text-gray-600">
            {cuenta('Completo')} de {filas.length} documento(s) completos
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {resumen.map(({ etiqueta, total, clase }) => (
            <span key={etiqueta} className={`px-3 py-1 rounded-full text-xs font-medium ${clase}`}>
              {etiqueta}: {total}
            </span>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
            <tr>
              <th className="px-4 py-3">Documento</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Archivo</th>
              <th className="px-4 py-3">Vencimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filas.map(({ doc, estado }) => (
              <tr key={doc.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{doc.name}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${estado.clase}`}>
                    {estado.etiqueta}
                    {estado.nota ? ` · ${estado.nota}` : ''}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {doc.type === 'text' ? (doc.value || '—') : (doc.nombreArchivo || 'Sin archivo')}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {doc.fechaVencimiento
                    ? new Date(doc.fechaVencimiento).toLocaleDateString('es-MX')
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const TramitesNotariales = () => {
  // ==================== DATOS DE LA API ====================
  // Carpetas, archivos, documentos de trámite, catálogo de requisitos, usuarios y
  // bitácora vienen del backend. No hay carpetas, usuarios ni actividad escritos a mano.
  const {
    data: arbolDto,
    isLoading: cargandoCarpetas,
    isError: errorCarpetas,
    error: detalleErrorCarpetas,
    refetch: recargarCarpetas,
  } = useArbolCarpetas();
  const {
    data: archivosDto,
    isLoading: cargandoArchivos,
    isError: errorArchivos,
    refetch: recargarArchivos,
  } = useArchivos({});
  const {
    data: tramitesDto,
    isLoading: cargandoTramites,
    isError: errorTramites,
    refetch: recargarTramites,
  } = useTramites({});
  const { data: requeridosMoralDto } = useRequeridos({ tipoPersona: TIPO_PERSONA_MORAL });
  const { data: requeridosFisicaDto } = useRequeridos({ tipoPersona: TIPO_PERSONA_FISICA });
  const { data: directorioDto } = useDirectorio();
  const { data: actividadDto } = useActividad(20);
  const { data: comparticionesDto } = useComparticionesEnviadas();
  const { data: nivelesDto } = useNivelesAcceso();

  // Niveles de acceso configurados en Panel de Control (aparecen en el desplegable).
  const nivelesAcceso = useMemo(
    () => (Array.isArray(nivelesDto) ? nivelesDto.filter((nivel) => nivel.activo !== false) : []),
    [nivelesDto]
  );

  // Catálogo de requisitos por tipo de persona: define el checklist de cada carpeta.
  const requeridos = useMemo(
    () => ({
      [TIPO_PERSONA_MORAL]: (requeridosMoralDto || [])
        .map(adaptDocumentoRequerido)
        .sort((a, b) => a.orden - b.orden),
      [TIPO_PERSONA_FISICA]: (requeridosFisicaDto || [])
        .map(adaptDocumentoRequerido)
        .sort((a, b) => a.orden - b.orden),
    }),
    [requeridosMoralDto, requeridosFisicaDto]
  );

  const tramites = useMemo(
    () => (Array.isArray(tramitesDto) ? tramitesDto : []).map(adaptDocumentoTramite),
    [tramitesDto]
  );

  const archivos = useMemo(
    () => (Array.isArray(archivosDto) ? archivosDto : []).map(adaptArchivo),
    [archivosDto]
  );

  // Carpetas del árbol con su checklist ya cruzado contra los documentos de trámite.
  const folders = useMemo(() => {
    const lista = Array.isArray(arbolDto) ? arbolDto : [];
    return lista.map((dto, indice) => construirCarpeta(dto, indice, requeridos, tramites, archivos));
  }, [arbolDto, requeridos, tramites, archivos]);

  // Directorio de usuarios (nombre, correo y rol): alimenta la gestión de permisos.
  const users = useMemo(
    () => (Array.isArray(directorioDto) ? directorioDto : []).map(adaptDirectorio),
    [directorioDto]
  );

  // Comparticiones activas por carpeta: { carpetaId: { usuarioId: { permisos, comparticionId } } }.
  const folderPermissions = useMemo(() => {
    const mapa = {};
    (Array.isArray(comparticionesDto) ? comparticionesDto : [])
      .filter((c) => c.tipoRecurso === 'carpeta' && c.activo && !c.expirada)
      .forEach((c) => {
        mapa[c.recursoId] = mapa[c.recursoId] || {};
        mapa[c.recursoId][c.usuarioDestinoId] = {
          comparticionId: c.id,
          canView: Boolean(c.canVer),
          canRead: Boolean(c.canLeer ?? c.canVer),
          canDownload: Boolean(c.canDescargar ?? c.canLeer),
          canPrint: Boolean(c.canImprimir ?? c.canLeer),
          canEdit: Boolean(c.canModificar),
          canMove: Boolean(c.canMover ?? c.canModificar),
          canCopy: Boolean(c.canCopiar ?? c.canLeer),
          canDelete: Boolean(c.canEliminar),
          canShare: Boolean(c.canCompartir),
        };
      });
    return mapa;
  }, [comparticionesDto]);

  // Bitácora real del usuario (historial del backend, no entradas inventadas).
  const activityLog = useMemo(
    () =>
      (Array.isArray(actividadDto) ? actividadDto : []).map((entrada) => ({
        id: entrada.id,
        action: entrada.titulo || 'Actividad registrada',
        details: entrada.descripcion || '',
        timestamp: entrada.fecha,
        user: entrada.usuario || 'Sistema',
        tipo: entrada.tipo || 'sistema',
      })),
    [actividadDto]
  );

  const cargando = cargandoCarpetas || cargandoArchivos || cargandoTramites;
  const hayErrorCarga = errorCarpetas || errorArchivos || errorTramites;
  const mensajeErrorCarga =
    detalleErrorCarpetas?.message ||
    'No se pudieron cargar las carpetas, los archivos y los documentos de trámite.';

  const reintentarCarga = () => {
    recargarCarpetas();
    recargarArchivos();
    recargarTramites();
  };

  // ==================== MUTACIONES ====================
  // Todas invalidan las claves afectadas; ninguna simula el guardado en local.
  const subirArchivos = useApiMutation(
    async ({ lista, carpetaId, onProgress }) => {
      const resultados = [];
      for (let i = 0; i < lista.length; i += 1) {
        resultados.push(
          await archivosService.subir(lista[i], {
            carpetaId,
            moduloOrigen: MODULO_ORIGEN,
            onProgress: (porcentaje) =>
              onProgress?.(Math.round(((i + porcentaje / 100) / lista.length) * 100)),
          })
        );
      }
      return resultados;
    },
    { invalidate: CLAVES_CARPETAS }
  );

  const subirDocumento = useApiMutation(
    ({ carpeta, documento, archivo, onProgress }) =>
      adjuntarArchivoADocumento({ carpeta, documento, archivo, onProgress }),
    { invalidate: CLAVES_DOCUMENTOS }
  );

  const subirLoteDocumentos = useApiMutation(
    async ({ carpeta, asignaciones, onProgress }) => {
      for (let i = 0; i < asignaciones.length; i += 1) {
        const { documento, archivo } = asignaciones[i];
        await adjuntarArchivoADocumento({
          carpeta,
          documento,
          archivo,
          onProgress: (porcentaje) =>
            onProgress?.(Math.round(((i + porcentaje / 100) / asignaciones.length) * 100)),
        });
      }
      return asignaciones.length;
    },
    { invalidate: CLAVES_DOCUMENTOS }
  );

  const guardarTexto = useApiMutation(
    async ({ carpetaId, requeridoId, documentoId, valorTexto }) => {
      const datos = { status: 'present', valorTexto: valorTexto.trim() };
      if (documentoId) {
        try {
          await tramitesService.actualizar(documentoId, datos);
          return true;
        } catch (error) {
          // El registro se dio de baja: se crea uno nuevo para el mismo requisito.
          if (error?.status !== 404) throw error;
        }
      }
      await tramitesService.crear({ carpetaId, documentoRequeridoId: requeridoId, ...datos });
      return true;
    },
    { invalidate: CLAVES_DOCUMENTOS }
  );

  /**
   * Elimina un documento del expediente: primero el archivo físico (blob y su
   * registro) y después el registro de trámite. Si solo se borraba el registro,
   * el archivo seguía en la carpeta y la tarjeta continuaba como "Archivo cargado".
   * Acepta un id suelto por compatibilidad con llamadas antiguas.
   */
  const eliminarDocumento = useApiMutation(
    async (objetivo) => {
      const documentoId = typeof objetivo === 'object' ? objetivo?.documentoId : objetivo;
      const archivoId = typeof objetivo === 'object' ? objetivo?.archivoId : null;
      if (archivoId) await archivosService.eliminar(archivoId);
      if (documentoId) await tramitesService.eliminar(documentoId);
      return true;
    },
    { invalidate: CLAVES_DOCUMENTOS }
  );

  const crearCarpeta = useApiMutation(
    ({ nombre, carpetaPadreId, tipoPersona }) =>
      carpetasService.crear({ nombre, carpetaPadreId, moduloOrigen: MODULO_ORIGEN, tipoPersona }),
    { invalidate: CLAVES_CARPETAS }
  );
  const renombrarCarpeta = useApiMutation(
    ({ carpetaId, nombre }) => carpetasService.renombrar(carpetaId, nombre),
    { invalidate: CLAVES_CARPETAS }
  );
  const moverCarpeta = useApiMutation(
    ({ carpetaId, nombre, carpetaPadreId }) => carpetasService.mover(carpetaId, nombre, carpetaPadreId),
    { invalidate: CLAVES_CARPETAS }
  );
  const eliminarCarpeta = useApiMutation((carpetaId) => carpetasService.eliminar(carpetaId), {
    invalidate: CLAVES_CARPETAS,
  });
  const renombrarArchivo = useApiMutation(
    ({ archivoId, nombre }) => archivosService.renombrar(archivoId, nombre),
    { invalidate: CLAVES_CARPETAS }
  );
  const moverArchivo = useApiMutation(
    ({ archivoId, nombre, carpetaId }) => archivosService.mover(archivoId, nombre, carpetaId),
    { invalidate: CLAVES_CARPETAS }
  );
  const eliminarArchivo = useApiMutation((archivoId) => archivosService.eliminar(archivoId), {
    invalidate: CLAVES_CARPETAS,
  });
  const compartirCarpeta = useApiMutation((payload) => comparticionesService.crear(payload), {
    invalidate: CLAVES_COMPARTICIONES,
  });
  // Alta rápida de un nivel de acceso desde el diálogo de permisos.
  const crearNivelAcceso = useApiMutation((payload) => nivelesAccesoService.crear(payload), {
    invalidate: [queryKeys.niveles],
  });
  const actualizarComparticion = useApiMutation(
    ({ id, permiso, ...flags }) => comparticionesService.actualizar(id, { permiso, ...flags }),
    { invalidate: CLAVES_COMPARTICIONES }
  );
  const revocarComparticion = useApiMutation((id) => comparticionesService.revocar(id), {
    invalidate: CLAVES_COMPARTICIONES,
  });
  const pegarElementos = useApiMutation(
    async ({ carpetas, archivosACopiar, carpetaPadreId }) => {
      let copiados = 0;
      for (const carpeta of carpetas) {
        const nueva = await carpetasService.crear({
          nombre: carpeta.nombreCopia,
          carpetaPadreId,
          moduloOrigen: MODULO_ORIGEN,
          tipoPersona: carpeta.tipoPersona || null,
        });
        // Se copian los documentos ya capturados del original (texto o archivo).
        for (const documento of carpeta.documents || []) {
          if (documento.status !== 'present') continue;
          if (!documento.archivoId && !documento.valorTexto) continue;
          await tramitesService.crear({
            carpetaId: nueva.id,
            documentoRequeridoId: documento.requeridoId,
            status: 'present',
            valorTexto: documento.valorTexto || null,
            archivoId: documento.archivoId || null,
          });
        }
        copiados += 1;
      }
      for (const archivo of archivosACopiar) {
        const { blob, nombre } = await archivosService.descargar(archivo.id);
        const copia = new File([blob], archivo.nombreCopia || nombre || archivo.name, {
          type: blob.type || 'application/octet-stream',
        });
        await archivosService.subir(copia, { carpetaId: carpetaPadreId, moduloOrigen: MODULO_ORIGEN });
        copiados += 1;
      }
      return copiados;
    },
    // La copia crea documentos de trámite: se refrescan también sus claves.
    { invalidate: CLAVES_DOCUMENTOS }
  );

  // ==================== ESTADO DE LA INTERFAZ ====================
  const [searchTerm, setSearchTerm] = useState('');
  const [currentView, setCurrentView] = useState('folders');
  // ==================== ESTADO DE ERRORES ====================
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showError404, setShowError404] = useState(false);

  // Carpetas seleccionadas por id: el objeto se recalcula desde la API en cada
  // recarga, así nunca se muestra una copia vieja tras subir o eliminar.
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const selectedFolder = useMemo(
    () => buscarCarpeta(folders, selectedFolderId),
    [folders, selectedFolderId]
  );
  const setSelectedFolder = (folder) => setSelectedFolderId(folder ? folder.id : null);

  const [selectedSubfolderId, setSelectedSubfolderId] = useState(null);
  const selectedSubfolder = useMemo(
    () => buscarCarpeta(folders, selectedSubfolderId),
    [folders, selectedSubfolderId]
  );

  // Estado para el modal de documento
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  // Carpeta del documento abierto en el visor (para reemplazar o eliminarlo ahí mismo).
  const [documentoCarpeta, setDocumentoCarpeta] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  // Estado para drag & drop
  const [isDragging, setIsDragging] = useState(false);
  // Borrador de los campos de texto (correo y teléfono) antes de guardarlos.
  const [textFieldValues, setTextFieldValues] = useState({});
  // Estado para subida masiva
  const [showMassUploadModal, setShowMassUploadModal] = useState(false);
  const [massUploadFiles, setMassUploadFiles] = useState([]);
  // Aviso modal cuando el usuario intenta una acción sin permiso (ver, editar, descargar, eliminar).
  const [alertaAcceso, setAlertaAcceso] = useState(null);

  // Estado para modal de permisos
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [selectedFolderForPermissionsId, setSelectedFolderForPermissionsId] = useState(null);
  const selectedFolderForPermissions = useMemo(
    () => buscarCarpeta(folders, selectedFolderForPermissionsId),
    [folders, selectedFolderForPermissionsId]
  );
  // Cambios de permisos aún no enviados al backend.
  const [permisosBorrador, setPermisosBorrador] = useState({});

  // Estado para modal de crear carpeta PRINCIPAL (solo nombre)
  const [showCreateMainFolderModal, setShowCreateMainFolderModal] = useState(false);
  const [newMainFolderData, setNewMainFolderData] = useState({
    name: '',
    tipoPersona: ''
  });

  // Estado para modal de crear SUBCARPETA (con tipo de persona)
  const [showCreateSubfolderModal, setShowCreateSubfolderModal] = useState(false);
  const [newSubfolderData, setNewSubfolderData] = useState({
    name: '',
    tipoPersona: TIPO_PERSONA_MORAL
  });
  const [showSubfolderModal, setShowSubfolderModal] = useState(false);

  // Estado para agregar un usuario del directorio a los permisos de la carpeta
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  // Aviso de documentos vencidos (modal) y carpetas ya avisadas en esta sesión.
  const [avisoVencidos, setAvisoVencidos] = useState(null);
  const carpetasAvisadas = useRef(new Set());
  const [newUserData, setNewUserData] = useState({
    usuarioId: null,
    busqueda: '',
    nivelAccesoId: '',
    permissions: { ...PERMISOS_VACIOS }
  });
  // Alta rápida de niveles de acceso desde el propio diálogo de permisos.
  const [showNivelNuevo, setShowNivelNuevo] = useState(false);
  const [nivelNuevoForm, setNivelNuevoForm] = useState({ nombre: '', numeroNivel: '' });

  // Estado para pestañas de navegación
  const [activeTab, setActiveTab] = useState('mis-archivos'); // 'mis-archivos', 'compartidos', 'recientes'

  // Estado para vista (iconos o lista)
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  // Estado para ordenamiento
  const [sortBy, setSortBy] = useState('name-asc'); // 'name-asc', 'name-desc', 'date-asc', 'date-desc'
  const [showSortMenu, setShowSortMenu] = useState(false);

  // Estado para selección de carpetas/archivos
  const [selectedItems, setSelectedItems] = useState([]);

  // Estado para modal de renombrar
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [itemToRename, setItemToRename] = useState(null);
  const [newItemName, setNewItemName] = useState('');

  // Estado para portapapeles (copiar/cortar)
  const [clipboard, setClipboard] = useState({ items: [], action: null }); // action: 'copy' | 'cut'

  // Estado para modal de Mover
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveDestination, setMoveDestination] = useState(null);

  // Estado para modal de progreso de documentos
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [selectedFolderForProgressId, setSelectedFolderForProgressId] = useState(null);
  const selectedFolderForProgress = useMemo(
    () => buscarCarpeta(folders, selectedFolderForProgressId),
    [folders, selectedFolderForProgressId]
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Referencias para inputs de archivo
  const fileInputRefs = useRef({});
  const massUploadInputRef = useRef(null);
  const uploadFileInputRef = useRef(null);
  const standaloneFileInputRef = useRef(null);

  // Estado para modal de vista previa de archivos sueltos
  const [showStandalonePreviewModal, setShowStandalonePreviewModal] = useState(false);
  const [selectedStandaloneFile, setSelectedStandaloneFile] = useState(null);
  const [documentContent, setDocumentContent] = useState(null);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  // ==================== ESTADO PARA NAVEGACIÓN DE CARPETAS ANIDADAS ====================
  const [folderPath, setFolderPath] = useState([]); // Ruta de navegación: [folderId1, folderId2, ...]
  const [currentFolderId, setCurrentFolderId] = useState(null); // ID de la carpeta actual (null = raíz)

  // Progreso de la subida en curso: { clave, porcentaje }.
  const [subida, setSubida] = useState(null);

  // Archivos que no pertenecen a ninguna carpeta (raíz del usuario).
  const standaloneFiles = useMemo(
    () => archivos.filter((archivo) => archivo.carpetaId === null || archivo.carpetaId === undefined),
    [archivos]
  );

  // ==================== RESUMEN DE LAS TARJETAS SUPERIORES ====================
  const totalDocumentos = useMemo(() => contarDocumentos(folders), [folders]);
  const totalCarpetas = useMemo(() => contarCarpetas(folders), [folders]);
  const carpetasCompartidas = Object.keys(folderPermissions).length;
  const almacenamientoGb = useMemo(() => {
    const sumarBytes = (carpetas) =>
      carpetas.reduce(
        (total, carpeta) => total + (Number(carpeta.tamano) || 0) + sumarBytes(carpeta.subfolders || []),
        0
      );
    return (sumarBytes(folders) / (1024 * 1024 * 1024)).toFixed(1);
  }, [folders]);

  const documentosPorTipo = (tipoPersona) => requeridos[tipoPersona] || [];

  // Funciones para calcular estadísticas dinámicas (con datos de la API)
  const calculateTotalFiles = () => totalDocumentos;

  const calculateSharedFolders = () => carpetasCompartidas;

  const calculateStorageUsed = () => almacenamientoGb;

  // Función para guardar campos de texto (correo y teléfono)
  const handleSaveTextFields = () => {
    if (!selectedFolder) return;

    const pendientes = selectedFolder.documents.filter((doc) => {
      if (doc.type !== 'text') return false;
      const borrador = textFieldValues[`${selectedFolder.id}-${doc.id}`] ?? doc.valorTexto ?? '';
      return borrador.trim() && borrador.trim() !== (doc.valorTexto || '');
    });

    if (pendientes.length === 0) {
      toast('No hay datos nuevos por guardar', { icon: 'ℹ️' });
      return;
    }

    // Sin permiso de modificar no se guarda ningún dato de texto.
    const sinEditar = pendientes.find((doc) => !calcularAccesosDocumento(doc, selectedFolder).editar);
    if (sinEditar) {
      avisarSinAcceso('editar', sinEditar);
      return;
    }

    // Validación local antes de enviar: teléfono de 10 dígitos y correo con formato.
    const invalido = pendientes.find((doc) => {
      const valor = (textFieldValues[`${selectedFolder.id}-${doc.id}`] ?? '').trim();
      if (doc.name.includes('Correo')) {
        return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor);
      }
      return !/^\d{10}$/.test(valor);
    });
    if (invalido) {
      toast.error(
        invalido.name.includes('Correo')
          ? 'El correo electrónico no tiene un formato válido.'
          : 'El teléfono debe tener exactamente 10 dígitos (solo números).'
      );
      return;
    }

    pendientes.forEach((doc) => {
      const valorTexto = textFieldValues[`${selectedFolder.id}-${doc.id}`] ?? '';
      guardarTexto.mutate(
        {
          carpetaId: selectedFolder.id,
          requeridoId: doc.requeridoId,
          documentoId: doc.documentoId,
          valorTexto,
        },
        {
          onSuccess: () => toast.success(`Datos de "${doc.name}" guardados`),
          onError: (e) => toast.error(e.message || 'No se pudieron guardar los datos'),
        }
      );
    });
  };

  // Función para abrir modal de permisos
  const openPermissionsModal = (folder) => {
    setSelectedFolderForPermissionsId(folder.id);
    const existentes = folderPermissions[folder.id] || {};
    const borrador = {};
    users.forEach((user) => {
      borrador[user.id] = { ...PERMISOS_VACIOS, ...(existentes[user.id] || {}) };
    });
    setPermisosBorrador(borrador);
    setShowPermissionsModal(true);
  };

  // Función para cerrar modal de permisos
  const closePermissionsModal = () => {
    setShowPermissionsModal(false);
    setSelectedFolderForPermissionsId(null);
    setPermisosBorrador({});
  };

  // Función para abrir modal de progreso
  const openProgressModal = (folder) => {
    setSelectedFolderForProgressId(folder.id);
    setShowProgressModal(true);
  };

  // Función para cerrar modal de progreso
  const closeProgressModal = () => {
    setShowProgressModal(false);
    setSelectedFolderForProgressId(null);
  };

  // Función para calcular el porcentaje de progreso
  const calculateProgress = (folder) => {
    if (!folder.documents || folder.documents.length === 0) return 0;
    const completed = folder.documents.filter(doc => doc.status === 'present').length;
    return Math.round((completed / folder.documents.length) * 100);
  };

  const openSubfolder = (subfolder, parentFolder) => {
    setSelectedSubfolderId(subfolder.id);
    setCurrentFolderId(parentFolder.id);
    setCurrentView('subfolder-detail');

    // Mismo aviso que en la carpeta principal, ahora con los documentos del checklist.
    const vencidos = (subfolder.documents || []).filter((documento) => documento.vencido);
    if (vencidos.length > 0 && !carpetasAvisadas.current.has(subfolder.id)) {
      carpetasAvisadas.current.add(subfolder.id);
      setAvisoVencidos({
        contexto: subfolder.name || subfolder.nombre,
        documentos: vencidos.map((documento) => ({
          nombre: documento.name || documento.nombre,
          fechaVencimiento: documento.fechaVencimiento,
          diasParaVencer: documento.diasParaVencer,
        })),
      });
    }
  };

  const goBackFromSubfolder = () => {
    // Volver a la vista de subcarpetas (los datos se recalculan desde la API)
    setSelectedSubfolderId(null);
    setCurrentView('folder-detail');
  };
  // ==================== FUNCIÓN PARA OBTENER LA CARPETA ACTUAL ====================
  const getCurrentFolder = () => buscarCarpeta(folders, currentFolderId);

  // ==================== FUNCIÓN PARA OBTENER CARPETAS ACTUALES ====================
  const getCurrentFolders = () => {
    if (currentFolderId === null) {
      return folders; // Retornar carpetas principales
    }

    const currentFolder = getCurrentFolder();
    return currentFolder?.subfolders || [];
  };

  // ==================== CREAR CARPETA PRINCIPAL (SOLO NOMBRE) ====================
  const handleCreateMainFolder = () => {
    if (!newMainFolderData.name.trim()) {
      toast.error("Por favor ingrese un nombre para la carpeta");
      return;
    }

    crearCarpeta.mutate(
      {
        nombre: newMainFolderData.name.trim(),
        carpetaPadreId: currentFolderId ?? null,
        // Opcional: si se elige moral o física, la carpeta muestra sus casillas de documentos.
        tipoPersona: newMainFolderData.tipoPersona || null,
      },
      {
        onSuccess: () => {
          toast.success('Carpeta creada');
          setNewMainFolderData({ name: "", tipoPersona: "" });
          setShowCreateMainFolderModal(false);
        },
        onError: (e) => toast.error(e.message || 'No se pudo crear la carpeta'),
      }
    );
  };

  // ==================== CREAR SUBCARPETA (CON TIPO DE PERSONA) ====================
  const handleCreateSubfolder = () => {
    if (!newSubfolderData.name.trim()) {
      toast.error("Por favor ingrese un nombre para la subcarpeta");
      return;
    }
    if (currentFolderId === null) {
      toast.error('Seleccione una carpeta antes de crear una subcarpeta');
      return;
    }

    const totalDocumentosRequeridos = documentosPorTipo(newSubfolderData.tipoPersona).length;

    crearCarpeta.mutate(
      {
        nombre: newSubfolderData.name.trim(),
        carpetaPadreId: currentFolderId,
        tipoPersona: newSubfolderData.tipoPersona,
      },
      {
        onSuccess: () => {
          toast.success(
            `Subcarpeta creada (${totalDocumentosRequeridos} documentos requeridos)`
          );
          setNewSubfolderData({ name: "", tipoPersona: TIPO_PERSONA_MORAL });
          setShowCreateSubfolderModal(false);
          setShowSubfolderModal(false);
        },
        onError: (e) => toast.error(e.message || 'No se pudo crear la subcarpeta'),
      }
    );
  };

  // ==================== FUNCIÓN PARA DETERMINAR QÚAL MODAL MOSTRAR ====================
  const handleNewFolderClick = () => {
    // FORZAR: Solo permitir crear carpetas en raíz o dentro de carpetas principales
    // NO permitir crear subcarpetas dentro de subcarpetas con tipoPersona
    if (currentFolderId === null) {
      // Estamos en raíz, mostrar modal simple
      setShowCreateMainFolderModal(true);
    } else if (currentView === 'documents-cards') {
      // Si estamos en vista de documentos, NO permitir crear más carpetas
      return;
    } else {
      // Estamos dentro de una carpeta principal, mostrar modal con tipo de persona
      setShowCreateSubfolderModal(true);
    }
  };

  // Usuarios del directorio que coinciden con la búsqueda del modal de permisos.
  const usuariosDirectorio = useMemo(() => {
    const termino = normalizarTexto(newUserData.busqueda);
    if (!termino) return users;
    return users.filter((user) =>
      normalizarTexto(`${user.name} ${user.email} ${user.nombreUsuario}`).includes(termino)
    );
  }, [users, newUserData.busqueda]);

  // Función para compartir la carpeta con un usuario del directorio
  // Elegir un nivel copia sus 9 permisos a los interruptores del diálogo.
  const seleccionarNivelAcceso = (valor) => {
    const nivel = nivelesAcceso.find((item) => String(idDeNivel(item)) === String(valor));
    setNewUserData((prev) => ({
      ...prev,
      nivelAccesoId: valor,
      permissions: nivel ? permisosDesdeNivel(nivel) : { ...PERMISOS_VACIOS },
    }));
  };

  // Crear un nivel nuevo con los permisos marcados y dejarlo seleccionado.
  const handleCrearNivelRapido = () => {
    const nombre = nivelNuevoForm.nombre.trim();
    const numero = Number(nivelNuevoForm.numeroNivel);
    if (!nombre) {
      toast.error('Escribe el nombre del nivel de acceso.');
      return;
    }
    if (!Number.isInteger(numero) || numero < 1) {
      toast.error('El número del nivel debe ser un entero mayor o igual a 1.');
      return;
    }
    if (nivelesAcceso.some((nivel) => Number(nivel.numeroNivel ?? nivel.NumeroNivel) === numero)) {
      toast.error(`El nivel ${numero} ya existe. Usa otro número.`);
      return;
    }

    crearNivelAcceso.mutate(
      nivelDesdePermisos({
        nombre,
        numeroNivel: numero,
        permisos: newUserData.permissions,
      }),
      {
        onSuccess: (respuesta) => {
          const idNuevo = respuesta?.id ?? respuesta?.id_Nivel;
          setNewUserData((prev) => ({ ...prev, nivelAccesoId: idNuevo ? String(idNuevo) : prev.nivelAccesoId }));
          setShowNivelNuevo(false);
          setNivelNuevoForm({ nombre: '', numeroNivel: '' });
          toast.success(`Nivel ${numero} - ${nombre} creado y agregado al desplegable`);
        },
        onError: (e) => toast.error(e.message || 'No se pudo crear el nivel de acceso'),
      }
    );
  };

  const handleAddUser = () => {
    if (!selectedFolderForPermissions) return;
    if (!newUserData.usuarioId) {
      toast.error('Seleccione un usuario del directorio');
      return;
    }

    const nivel = permisoDesdeFlags(newUserData.permissions);
    if (!nivel) {
      toast.error('Seleccione al menos un permiso');
      return;
    }

    compartirCarpeta.mutate(
      {
        tipoRecurso: 'carpeta',
        recursoId: selectedFolderForPermissions.id,
        usuarioDestinoId: newUserData.usuarioId,
        permiso: nivel,
        ...flagsDesdePermisos(newUserData.permissions),
      },
      {
        onSuccess: () => {
          toast.success('Permiso otorgado');
          setNewUserData({ usuarioId: null, busqueda: '', nivelAccesoId: '', permissions: { ...PERMISOS_VACIOS } });
          setShowNivelNuevo(false);
          setNivelNuevoForm({ nombre: '', numeroNivel: '' });
          setShowAddUserModal(false);
        },
        onError: (e) => toast.error(e.message || 'No se pudo compartir la carpeta'),
      }
    );
  };

  // Función para actualizar permisos (borrador local; se guardan con la API)
  const updatePermission = (userId, permission, value) => {
    setPermisosBorrador((prev) => ({
      ...prev,
      [userId]: { ...(prev[userId] || PERMISOS_VACIOS), [permission]: value },
    }));
  };

  // Envía al backend las diferencias entre el borrador y lo guardado.
  const guardarPermisos = () => {
    if (!selectedFolderForPermissions) return;

    const carpetaId = selectedFolderForPermissions.id;
    const cambios = [];

    users.forEach((user) => {
      const borrador = permisosBorrador[user.id] || PERMISOS_VACIOS;
      const actual = folderPermissions[carpetaId]?.[user.id];
      const nivel = permisoDesdeFlags(borrador);
      if (actual && mismosPermisos(borrador, actual)) return;

      if (!nivel && actual?.comparticionId) {
        cambios.push({ tipo: 'revocar', id: actual.comparticionId });
      } else if (nivel && actual?.comparticionId) {
        cambios.push({ tipo: 'actualizar', id: actual.comparticionId, permiso: nivel, flags: flagsDesdePermisos(borrador) });
      } else if (nivel) {
        cambios.push({ tipo: 'crear', usuarioId: user.id, permiso: nivel, flags: flagsDesdePermisos(borrador) });
      }
    });

    if (cambios.length === 0) {
      toast('No hay cambios de permisos', { icon: 'ℹ️' });
      closePermissionsModal();
      return;
    }

    const opciones = {
      onError: (e) => toast.error(e.message || 'No se pudo guardar el permiso'),
    };

    cambios.forEach((cambio) => {
      if (cambio.tipo === 'revocar') {
        revocarComparticion.mutate(cambio.id, opciones);
      } else if (cambio.tipo === 'actualizar') {
        actualizarComparticion.mutate({ id: cambio.id, permiso: cambio.permiso, ...cambio.flags }, opciones);
      } else {
        compartirCarpeta.mutate(
          {
            tipoRecurso: 'carpeta',
            recursoId: carpetaId,
            usuarioDestinoId: cambio.usuarioId,
            permiso: cambio.permiso,
            ...cambio.flags,
          },
          opciones
        );
      }
    });

    toast.success('Permisos actualizados');
    closePermissionsModal();
  };

  // Función para enviar notificación de permisos
  const sendPermissionNotification = (user, folder) => {
    toast.success(`Notificación enviada a ${user.name} sobre "${folder.name}"`);
  };

  // Función para encontrar el documento más apropiado para un archivo
  const findBestMatchDocument = (fileName, documents = []) => {
    const fileNameLower = normalizarTexto(fileName);
    let bestMatch = null;
    let bestScore = 0;

    documents.forEach(doc => {
      let score = 0;
      (doc.keywords || []).forEach(keyword => {
        if (fileNameLower.includes(normalizarTexto(keyword))) {
          score += keyword.length; // Palabras más largas tienen más peso
        }
      });

      if (score > bestScore) {
        bestScore = score;
        bestMatch = doc;
      }
    });

    return bestMatch;
  };

  // Reparte los archivos entre las tarjetas: cada tarjeta recibe un solo archivo,
  // así dos INE no se enciman en la misma casilla.
  const asignarArchivosATarjetas = (files = [], documents = []) => {
    const usados = new Set();
    return files.map((file) => {
      const disponibles = documents.filter((doc) => !usados.has(doc.id));
      const doc = findBestMatchDocument(file.name, disponibles);
      if (doc) usados.add(doc.id);
      return { file, doc };
    });
  };

  // Función para subir archivos sueltos (raíz o carpeta actual)
  const handleFileUpload = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    setSubida({ clave: 'lote', porcentaje: 0 });
    subirArchivos.mutate(
      {
        lista: files,
        carpetaId: currentFolderId,
        onProgress: (porcentaje) => setSubida({ clave: 'lote', porcentaje }),
      },
      {
        onSuccess: () => {
          toast.success(`${files.length} archivo(s) subido(s)`);
          setSubida(null);
        },
        onError: (e) => {
          toast.error(e.message || 'No se pudieron subir los archivos');
          setSubida(null);
        },
      }
    );
    event.target.value = ''; // Reset input
  };

  // Funciones para archivos sueltos
  const handleStandaloneFileSelect = (event) => {
    handleFileUpload(event);
  };

  const handleViewStandaloneFile = async (file) => {
    setSelectedStandaloneFile({ ...file, fileURL: null });
    setShowStandalonePreviewModal(true);
    setDocumentContent(null);
    setIsLoadingContent(true);

    try {
      // El binario se descarga a través de la API (la ACL se aplica al contenido).
      const { blob, nombre, tipo } = await archivosService.descargar(file.id);
      const url = URL.createObjectURL(blob);
      const fileInfo = getFileType({ name: nombre || file.name, type: tipo || '' });

      if (fileInfo.type === 'word') {
        const arrayBuffer = await blob.arrayBuffer();
        const result = await mammoth.convertToHtml({ arrayBuffer });
        setDocumentContent({ type: 'word', html: result.value });
      } else if (fileInfo.type === 'excel') {
        const arrayBuffer = await blob.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const htmlTable = XLSX.utils.sheet_to_html(worksheet);
        setDocumentContent({ type: 'excel', html: htmlTable, sheetNames: workbook.SheetNames });
      }

      setSelectedStandaloneFile((prev) =>
        prev ? { ...prev, fileURL: url, name: nombre || prev.name } : prev
      );
    } catch (e) {
      setDocumentContent({
        type: 'error',
        message: e.message || 'No se pudo cargar el contenido del documento',
      });
    } finally {
      setIsLoadingContent(false);
    }
  };

  const closeStandalonePreview = () => {
    if (selectedStandaloneFile?.fileURL) URL.revokeObjectURL(selectedStandaloneFile.fileURL);
    setShowStandalonePreviewModal(false);
    setSelectedStandaloneFile(null);
    setDocumentContent(null);
  };

  const handleDownloadStandaloneFile = async (file) => {
    try {
      const { blob, nombre } = await archivosService.descargar(file.id);
      guardarBlob(blob, nombre || file.name);
    } catch (e) {
      toast.error(e.message || 'No se pudo descargar el archivo');
    }
  };

  const handleDeleteStandaloneFile = (fileId) => {
    eliminarArchivo.mutate(fileId, {
      onSuccess: () => toast.success('Archivo eliminado'),
      onError: (e) => toast.error(e.message || 'No se pudo eliminar el archivo'),
    });
  };

  // Función para detectar tipo de archivo
  const getFileType = (file) => {
    const fileName = (file.name || '').toLowerCase();
    const mimeType = (file.type || '').toLowerCase();

    // Excel
    if (fileName.match(/\.(xlsx|xls)$/) || mimeType.includes('spreadsheet')) {
      return {
        type: 'excel',
        icon: 'excel',
        color: 'green',
        displayName: 'Excel',
        fullName: 'Hoja de cálculo',
        canView: false,
        canEdit: false
      };
    }

    // Word
    if (fileName.match(/\.(docx|doc)$/) || mimeType.includes('document')) {
      return {
        type: 'word',
        icon: 'word',
        color: 'blue',
        displayName: 'Word',
        fullName: 'Documento de texto',
        canView: false,
        canEdit: false
      };
    }

    // PowerPoint
    if (fileName.match(/\.(pptx|ppt)$/) || mimeType.includes('presentation')) {
      return {
        type: 'powerpoint',
        icon: 'powerpoint',
        color: 'orange',
        displayName: 'PowerPoint',
        fullName: 'Presentación',
        canView: false,
        canEdit: false
      };
    }

    // PDF
    if (fileName.match(/\.pdf$/) || mimeType.includes('pdf')) {
      return {
        type: 'pdf',
        icon: 'pdf',
        color: 'red',
        displayName: 'PDF',
        fullName: 'Documento PDF',
        canView: true,
        canEdit: false
      };
    }

    // Imágenes
    if (fileName.match(/\.(png|jpg|jpeg|gif|webp|svg)$/) || mimeType.includes('image')) {
      return {
        type: 'image',
        icon: 'image',
        color: 'purple',
        displayName: 'Imagen',
        fullName: 'Archivo de imagen',
        canView: true,
        canEdit: false
      };
    }

    // Texto
    if (fileName.match(/\.(txt|md|csv)$/) || mimeType.includes('text')) {
      return {
        type: 'text',
        icon: 'text',
        color: 'gray',
        displayName: 'Texto',
        fullName: 'Archivo de texto',
        canView: true,
        canEdit: false
      };
    }

    // Otros
    return {
      type: 'other',
      icon: 'file',
      color: 'gray',
      displayName: 'Archivo',
      fullName: 'Archivo genérico',
      canView: false,
      canEdit: false
    };
  };

  // Función para ordenar carpetas
  const getSortedFolders = (foldersToSort) => {
    const sorted = [...foldersToSort];

    switch (sortBy) {
      case 'name-asc':
        return sorted.sort((a, b) =>
          (a.name || a.nombre || '').localeCompare(b.name || b.nombre || '')
        );
      case 'name-desc':
        return sorted.sort((a, b) =>
          (b.name || b.nombre || '').localeCompare(a.name || a.nombre || '')
        );
      case 'date-asc':
        return sorted.sort((a, b) => (a.fechaOrden || 0) - (b.fechaOrden || 0));
      case 'date-desc':
        return sorted.sort((a, b) => (b.fechaOrden || 0) - (a.fechaOrden || 0));
      default:
        return sorted;
    }
  };

  // Función para seleccionar/deseleccionar item
  const toggleSelectItem = (itemId) => {
    setSelectedItems(prev =>
      prev.includes(itemId)
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    );
  };

  // Función para copiar (carpetas y archivos seleccionados)
  const handleCopy = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para copiar');
      return;
    }

    const carpetas = selectedItems
      .map((itemId) => folders.find((f) => f.id === itemId))
      .filter(Boolean)
      .map((folder) => ({ ...folder, nombreCopia: getIncrementalName(folder.name) }));

    const archivosACopiar = selectedItems
      .map((itemId) => standaloneFiles.find((archivo) => archivo.id === itemId))
      .filter(Boolean)
      .map((archivo) => ({ ...archivo, nombreCopia: getIncrementalName(archivo.name) }));

    setClipboard({ items: [...carpetas, ...archivosACopiar], action: 'copy' });
    toast.success(`${carpetas.length + archivosACopiar.length} elemento(s) listo(s) para pegar`);
  };

  // Función auxiliar para generar nombre incremental
  const getIncrementalName = (baseName) => {
    // Verificar si ya existe el nombre base
    const existingNames = folders.map(f => f.name);

    if (!existingNames.includes(baseName)) {
      return baseName;
    }

    // Buscar el siguiente número disponible
    let counter = 1;
    let newName = `${baseName} (${counter})`;

    while (existingNames.includes(newName)) {
      counter++;
      newName = `${baseName} (${counter})`;
    }

    return newName;
  };

  // Función para pegar: crea las carpetas (y sus documentos) y copia los archivos.
  const handlePaste = () => {
    if (clipboard.items.length === 0) {
      toast.error('No hay elementos en el portapapeles');
      return;
    }

    const carpetas = clipboard.items.filter((item) => item.documents !== undefined);
    const archivosACopiar = clipboard.items.filter((item) => item.documents === undefined);

    pegarElementos.mutate(
      { carpetas, archivosACopiar, carpetaPadreId: currentFolderId },
      {
        onSuccess: (copiados) => {
          toast.success(`${copiados} elemento(s) pegado(s)`);
          setSelectedItems([]);
        },
        onError: (e) => toast.error(e.message || 'No se pudo pegar el contenido'),
      }
    );
  };

  // Función para renombrar (abre modal)
  const handleRename = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona un elemento para renombrar');
      return;
    }
    if (selectedItems.length > 1) {
      toast.error('Solo puedes renombrar un elemento a la vez');
      return;
    }

    const folder = folders.find(f => f.id === selectedItems[0]);
    if (folder) {
      openRenameModal(folder);
      return;
    }

    const archivo = standaloneFiles.find((file) => file.id === selectedItems[0]);
    if (archivo) {
      openRenameModal(archivo);
      return;
    }

    toast.error('El elemento seleccionado ya no existe');
  };

  // Función para abrir modal de renombrar
  const openRenameModal = (item) => {
    setItemToRename(item);
    setNewItemName(item.name || item);
    setShowRenameModal(true);
  };

  // Función para confirmar renombrado (API)
  const confirmRename = () => {
    if (!newItemName || !newItemName.trim()) {
      toast.error('El nombre no puede estar vacío');
      return;
    }
    if (!itemToRename) return;

    const nombre = newItemName.trim();
    const opciones = {
      onSuccess: () => {
        toast.success('Nombre actualizado');
        setShowRenameModal(false);
        setItemToRename(null);
        setNewItemName('');
      },
      onError: (e) => toast.error(e.message || 'No se pudo renombrar'),
    };

    const carpeta = folders.find((f) => f.id === itemToRename.id);
    if (carpeta) {
      renombrarCarpeta.mutate({ carpetaId: carpeta.id, nombre }, opciones);
      return;
    }

    const archivo = standaloneFiles.find((file) => file.id === itemToRename.id);
    if (archivo) {
      renombrarArchivo.mutate({ archivoId: archivo.id, nombre }, opciones);
      return;
    }

    toast.error('El elemento seleccionado ya no existe');
  };

  // Función para compartir
  const handleShare = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para compartir');
      return;
    }
    const folder = folders.find(f => f.id === selectedItems[0]);
    if (folder) {
      openPermissionsModal(folder);
    }
  };

  // Función para mover
  const handleMove = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para mover');
      return;
    }
    setShowMoveModal(true);
  };

  // Función para confirmar movimiento (API)
  const confirmMove = () => {
    if (!moveDestination) {
      toast.error('Selecciona una carpeta de destino');
      return;
    }

    const destino = buscarCarpeta(folders, moveDestination);
    const opciones = {
      onError: (e) => toast.error(e.message || 'No se pudo mover el elemento'),
    };
    let movidos = 0;

    selectedItems.forEach((itemId) => {
      const carpeta = folders.find((f) => f.id === itemId);
      if (carpeta) {
        moverCarpeta.mutate({ carpetaId: carpeta.id, nombre: carpeta.name, carpetaPadreId: moveDestination }, opciones);
        movidos += 1;
        return;
      }
      const archivo = standaloneFiles.find((file) => file.id === itemId);
      if (archivo) {
        moverArchivo.mutate({ archivoId: archivo.id, nombre: archivo.name, carpetaId: moveDestination }, opciones);
        movidos += 1;
      }
    });

    if (movidos === 0) {
      toast.error('Los elementos seleccionados ya no existen');
      return;
    }

    toast.success(`Elemento(s) movido(s) a "${destino?.name || 'la carpeta'}"`);
    setShowMoveModal(false);
    setMoveDestination(null);
    setSelectedItems([]);
  };

  // Función para eliminar
  const handleDelete = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para eliminar');
      return;
    }
    setShowDeleteModal(true);
  };

  // Función para confirmar eliminación (baja lógica en la API)
  const confirmDelete = () => {
    const opciones = {
      onError: (e) => toast.error(e.message || 'No se pudo eliminar el elemento'),
    };
    let eliminados = 0;

    selectedItems.forEach((itemId) => {
      const carpeta = folders.find((f) => f.id === itemId);
      if (carpeta) {
        eliminarCarpeta.mutate(carpeta.id, opciones);
        eliminados += 1;
        return;
      }
      const archivo = standaloneFiles.find((file) => file.id === itemId);
      if (archivo) {
        eliminarArchivo.mutate(archivo.id, opciones);
        eliminados += 1;
      }
    });

    if (eliminados > 0) toast.success(`${eliminados} elemento(s) eliminado(s)`);
    setShowDeleteModal(false);
    setSelectedItems([]);
  };

  const getDocumentStatusBadge = (status) => {
    switch (status) {
      case 'present':
        return (
          <div className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
            <CheckCircle className="h-3 w-3" />
            Presente
          </div>
        );
      case 'missing':
        return (
          <div className="flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs">
            <AlertCircle className="h-3 w-3" />
            Faltante
          </div>
        );
      case 'pending':
        return (
          <div className="flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs">
            <Clock className="h-3 w-3" />
            Pendiente
          </div>
        );
      default:
        return null;
    }
  };

  const getDocumentIconColor = (color) => {
    const colors = {
      red: "text-red-500 bg-red-50",
      green: "text-green-500 bg-green-50",
      blue: "text-blue-500 bg-blue-50",
      orange: "text-orange-500 bg-orange-50",
      pink: "text-pink-500 bg-pink-50",
      purple: "text-purple-500 bg-purple-50"
    };
    return colors[color] || "text-gray-500 bg-gray-50";
  };

  // Función para abrir carpeta principal
  const openFolder = (folder) => {
    // Cuando haces clic en una carpeta principal, mostrar sus subcarpetas
    setSelectedFolder(folder);
    setCurrentFolderId(folder.id);
    setCurrentView('folder-detail');
    setFolderPath([folder.id]);

    // Si el expediente tiene documentos vencidos, se avisa una vez por carpeta.
    const vencidos = (folder.documents || []).filter((documento) => documento.vencido);
    if (vencidos.length > 0 && !carpetasAvisadas.current.has(folder.id)) {
      carpetasAvisadas.current.add(folder.id);
      setAvisoVencidos({
        contexto: folder.name || folder.nombre,
        documentos: vencidos.map((documento) => ({
          nombre: documento.name || documento.nombre,
          fechaVencimiento: documento.fechaVencimiento,
          diasParaVencer: documento.diasParaVencer,
        })),
      });
    }
  };

  // Función para volver a la vista anterior
  const goBackToFolders = () => {
    setCurrentView('folders');
    setSelectedFolder(null);
    setSelectedSubfolderId(null);
    setCurrentFolderId(null);
    setFolderPath([]);
  };

  // Funciones de drag & drop
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0 && selectedFolder) {
      processDroppedFiles(files);
    }
  };

  const processDroppedFiles = (files) => {
    const fileAssignments = [];

    files.forEach(file => {
      const bestMatch = findBestMatchDocument(file.name, selectedFolder.documents);
      if (bestMatch) {
        fileAssignments.push({
          file: file,
          document: bestMatch,
          assigned: true
        });
      } else {
        fileAssignments.push({
          file: file,
          document: null,
          assigned: false
        });
      }
    });

    const asignados = fileAssignments.filter(a => a.assigned);
    const sinAsignar = fileAssignments.filter(a => !a.assigned);

    if (asignados.length > 0) {
      setSubida({ clave: 'lote', porcentaje: 0 });
      subirLoteDocumentos.mutate(
        {
          carpeta: selectedFolder,
          asignaciones: asignados.map((a) => ({ documento: a.document, archivo: a.file })),
          onProgress: (porcentaje) => setSubida({ clave: 'lote', porcentaje }),
        },
        {
          onSuccess: () => {
            toast.success(`Se asignaron automáticamente ${asignados.length} archivo(s)`);
            setSubida(null);
          },
          onError: (e) => {
            toast.error(e.message || 'No se pudieron asignar los archivos');
            setSubida(null);
          },
        }
      );
    }

    // Los archivos que no coinciden con ningún requisito se guardan en la carpeta.
    if (sinAsignar.length > 0) {
      subirArchivos.mutate(
        { lista: sinAsignar.map((a) => a.file), carpetaId: selectedFolder.id },
        {
          onSuccess: () => toast.success(`${sinAsignar.length} archivo(s) sin coincidencia guardados en la carpeta`),
          onError: (e) => toast.error(e.message || 'No se pudieron guardar los archivos'),
        }
      );
    }
  };

  // Función para subir archivo individual (click)
  const handleUpload = (document) => {
    if (!tienePermiso('editar', document)) return;
    // Crear input file dinámicamente
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.txt,.xlsx,.xls';
    input.multiple = false; // Para subida individual

    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        handleDocumentFileUpload(document, file);
      }
    };

    // Abrir explorador de archivos
    input.click();
  };

  // Función para subida masiva
  const handleMassUpload = () => {
    if (!selectedFolder) return;
    if (!tienePermiso('editar', { name: 'Subida masiva' }, selectedFolder)) return;

    // Crear input file para subida masiva
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.txt,.xlsx,.xls';
    input.multiple = true; // Permitir múltiples archivos

    input.onchange = (e) => {
      const files = Array.from(e.target.files);
      if (files.length > 0) {
        setMassUploadFiles(files);
        setShowMassUploadModal(true);
      }
    };

    // Abrir explorador de archivos
    input.click();
  };

  // Sube el archivo y liga/actualiza el DocumentoTramite del requisito.
  // Con { reemplazar: true } (desde el visor) la versión anterior del archivo se
  // borra de la carpeta para no dejar binarios huérfanos.
  const handleDocumentFileUpload = (document, file, carpeta, { reemplazar = false } = {}) => {
    const destino = carpeta || selectedSubfolder || selectedFolder;
    if (!destino || !document || !file) return;
    if (!tienePermiso('editar', document, destino)) return;

    const archivoAnterior = reemplazar ? document.archivoId : null;
    const clave = `${destino.id}-${document.id}`;
    setSubida({ clave, porcentaje: 0 });

    subirDocumento.mutate(
      {
        carpeta: destino,
        documento: document,
        archivo: file,
        onProgress: (porcentaje) => setSubida({ clave, porcentaje }),
      },
      {
        onSuccess: (resultado) => {
          toast.success(
            reemplazar
              ? `Se actualizó "${document.name}" con "${file.name}"`
              : `"${file.name}" se adjuntó a ${document.name}`
          );
          setSubida(null);

          // El documento del visor apunta al archivo nuevo y muestra el nombre real.
          const nuevoArchivoId =
            resultado?.tramite?.archivoId ?? resultado?.subida?.archivo?.id ?? resultado?.subida?.id ?? null;
          setSelectedDocument((actual) =>
            actual && actual.id === document.id
              ? {
                  ...actual,
                  archivoId: nuevoArchivoId ?? actual.archivoId,
                  status: 'present',
                  nombreArchivo: file.name,
                  nombreArchivoOriginal: file.name,
                  tamanoArchivo: file.size,
                  tipoMime: file.type || actual.tipoMime,
                }
              : actual
          );

          // La versión anterior ya no pertenece al expediente.
          if (archivoAnterior && nuevoArchivoId && archivoAnterior !== nuevoArchivoId) {
            archivosService.eliminar(archivoAnterior).catch(() => {});
          }

          // Si el OCR o la vigencia dejan el documento vencido, se avisa de inmediato.
          const tramite = resultado?.tramite;
          if (tramite?.vencido) {
            setAvisoVencidos({
              contexto: destino.name || destino.nombre,
              documentos: [
                {
                  nombre: document.name,
                  fechaVencimiento: tramite.fechaVencimiento,
                  diasParaVencer: tramite.diasParaVencer,
                },
              ],
            });
          }
        },
        onError: (e) => {
          if (!esErrorSinAcceso(e, 'editar', document)) toast.error(e.message || 'No se pudo subir el documento');
          setSubida(null);
        },
      }
    );
  };

  // Función para procesar subida masiva
  const processMassUpload = () => {
    // En la vista de subcarpeta el destino es la subcarpeta abierta.
    const destino = selectedSubfolder || selectedFolder;
    if (!destino) return;
    if (!tienePermiso('editar', { name: 'Subida masiva' }, destino)) return;

    const asignaciones = [];
    asignarArchivosATarjetas(massUploadFiles, destino.documents).forEach(({ file, doc }) => {
      if (doc) {
        asignaciones.push({ documento: doc, archivo: file });
      }
    });

    if (asignaciones.length === 0) {
      toast.error('Ningún archivo coincide con los documentos requeridos');
      return;
    }

    setSubida({ clave: 'lote', porcentaje: 0 });
    subirLoteDocumentos.mutate(
      {
        carpeta: destino,
        asignaciones,
        onProgress: (porcentaje) => setSubida({ clave: 'lote', porcentaje }),
      },
      {
        onSuccess: (total) => {
          toast.success(`Se procesaron ${total} archivo(s). Revisa el resumen del expediente.`);
          setSubida(null);
          setShowMassUploadModal(false);
          setMassUploadFiles([]);
          // Baja hasta la tabla de completos / incompletos / faltantes.
          setTimeout(() => {
            window.document
              .querySelector('[data-testid="tabla-resumen-documentos"]')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 600);
        },
        onError: (e) => {
          toast.error(e.message || 'No se pudieron procesar los archivos');
          setSubida(null);
        },
      }
    );
  };

  // Guarda el valor de un campo de texto del grid de subida.
  const handleSaveTextDocument = (carpeta, document, valorTexto) => {
    if (carpeta && !tienePermiso('editar', document, carpeta)) return;
    if (!carpeta || !valorTexto || !valorTexto.trim()) {
      toast.error('Capture el valor antes de guardar');
      return;
    }

    const texto = valorTexto.trim();
    const nombre = (document?.name || document?.nombre || '').toLowerCase();
    if (nombre.includes('correo') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(texto)) {
      toast.error('El correo electrónico no tiene un formato válido');
      return;
    }
    if (nombre.includes('tel') && texto.replace(/\D/g, '').length !== 10) {
      toast.error('El teléfono debe tener exactamente 10 dígitos');
      return;
    }

    guardarTexto.mutate(
      {
        carpetaId: carpeta.id,
        requeridoId: document.requeridoId ?? document.id,
        documentoId: document.documentoId,
        valorTexto,
      },
      {
        onSuccess: () => toast.success(`"${document.name}" guardado`),
        onError: (e) => {
          if (!esErrorSinAcceso(e, 'editar', document)) toast.error(e.message || 'No se pudieron guardar los datos');
        },
      }
    );
  };

  // Elimina (baja lógica) un dato capturado como texto (teléfono, correo). El registro
  // de trámite queda inactivo (Eliminada = true) y la casilla vuelve a "Faltan datos".
  const handleDeleteTextDocument = (carpeta, document) => {
    if (!document) return;
    if (!tienePermiso('eliminar', document, carpeta)) return;
    if (!document.documentoId && !document.valorTexto) {
      toast.error('El dato aún no está guardado');
      return;
    }
    const nombre = document.name || 'el dato';
    if (!window.confirm(`¿Eliminar "${nombre}"? Se dará de baja lógica y podrás capturarlo de nuevo.`)) return;
    eliminarDocumento.mutate(
      { documentoId: document.documentoId, archivoId: null },
      {
        onSuccess: () => {
          toast.success(`"${nombre}" eliminado (baja lógica)`);
          if (carpeta?.id) {
            const clave = `${carpeta.id}-${document.id}`;
            setTextFieldValues((prev) => {
              const copia = { ...prev };
              delete copia[clave];
              return copia;
            });
          }
        },
        onError: (e) => {
          if (!esErrorSinAcceso(e, 'eliminar', document)) toast.error(e.message || 'No se pudo eliminar el dato');
        },
      }
    );
  };

  // Elimina (baja lógica) el documento de trámite del requisito.
  const handleDeleteDocument = (document, carpeta) => {
    if (!tienePermiso('eliminar', document, carpeta)) return;
    if (!document?.documentoId && !document?.archivoId) {
      toast.error('El documento aún no tiene un registro que eliminar');
      return;
    }
    const nombreCarpeta = carpeta?.name ? ` de "${carpeta.name}"` : '';
    if (!window.confirm(`¿Eliminar "${document.name}"${nombreCarpeta}? El archivo se borrará de la carpeta.`)) return;
    eliminarDocumento.mutate(
      { documentoId: document.documentoId, archivoId: document.archivoId },
      {
      onSuccess: () => toast.success(`"${document.name}" eliminado`),
      onError: (e) => {
        if (!esErrorSinAcceso(e, 'eliminar', document)) toast.error(e.message || 'No se pudo eliminar el documento');
      },
      }
    );
  };

  // Abre el archivo del documento en una pestaña (descarga autenticada).
  const handleOpenDocumentFile = async (document) => {
    if (!document?.archivoId) {
      toast.error(`No hay archivo disponible para: ${document?.name || 'el documento'}`);
      return;
    }
    if (!tienePermiso('ver', document)) return;
    try {
      await archivosService.abrirEnPestana(document.archivoId);
    } catch (e) {
      if (!esErrorSinAcceso(e, 'ver', document)) toast.error(e.message || 'No se pudo abrir el archivo');
    }
  };

  // Carpeta del documento: la del visor, la subcarpeta abierta, la carpeta seleccionada
  // o la que quedó guardada en el documento al construirlo.
  const carpetaDeDocumento = (documento, carpetaPreferida) =>
    carpetaPreferida ||
    documentoCarpeta ||
    selectedSubfolder ||
    selectedFolder ||
    buscarCarpeta(folders, documento?.carpetaId) ||
    null;

  const avisarSinAcceso = (accion, documento) => {
    setAlertaAcceso({
      mensaje: mensajeSinAcceso(accion, documento),
      accion,
      nombre: documento?.name || documento?.nombre || '',
    });
    // Un solo aviso vigente (se reemplaza, no se apilan) mientras siga en pantalla.
    toast.error(MENSAJE_SIN_ACCESO, { id: 'alerta-sin-acceso-documento', duration: 2500 });
  };

  /** True si el usuario puede hacer la acción; si no, muestra la alerta de "sin acceso". */
  const tienePermiso = (accion, documento, carpeta) => {
    const carpetaReal = carpetaDeDocumento(documento, carpeta);
    if (calcularAccesosDocumento(documento, carpetaReal)[accion]) return true;
    avisarSinAcceso(accion, documento);
    return false;
  };

  /** El backend respondió 403 (permiso revocado mientras la pantalla estaba abierta). */
  const esErrorSinAcceso = (error, accion, documento) => {
    if (!error || error.status !== 403) return false;
    avisarSinAcceso(accion, documento);
    return true;
  };

  // Alerta modal: el usuario intentó una acción para la que no tiene permiso.
  const renderAlertaSinAcceso = () => {
    if (!alertaAcceso) return null;
    return (
      <div
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4"
        data-testid="alerta-sin-acceso"
      >
        <div role="alertdialog" aria-modal="true" className="bg-white rounded-lg max-w-md w-full shadow-xl">
          <div className="flex items-center gap-3 p-5 border-b border-gray-200">
            <div className="p-2 bg-red-100 rounded-lg">
              <Lock className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">{MENSAJE_SIN_ACCESO}</h3>
          </div>
          <div className="p-5">
            <p className="text-sm text-gray-700" data-testid="mensaje-sin-acceso">
              {alertaAcceso.mensaje}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Pide a Trámites Notariales que te otorgue el permiso necesario para este documento.
            </p>
          </div>
          <div className="flex justify-end p-4 border-t border-gray-200">
            <button
              type="button"
              autoFocus
              onClick={() => setAlertaAcceso(null)}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Abre el visor del documento dentro del módulo (sin salir a otra pestaña).
  const handleView = (document, carpeta) => {
    if (!tienePermiso('ver', document, carpeta)) return;
    setSelectedDocument(document);
    setDocumentoCarpeta(carpeta || selectedSubfolder || selectedFolder || null);
    setShowDocumentModal(true);
  };

  // Renombra el archivo del documento y lo refleja en el expediente.
  const renombrarDocumento = useApiMutation(
    async ({ document, nombre }) => {
      if (!document?.archivoId) throw new Error('El documento aún no tiene archivo');
      const limpio = nombre.trim();
      if (!limpio) throw new Error('Escribe el nombre del archivo');
      await archivosService.renombrar(document.archivoId, limpio);
      if (document.documentoId) {
        await tramitesService.actualizar(document.documentoId, { nombreArchivoOriginal: limpio });
      }
      return limpio;
    },
    { invalidate: CLAVES_DOCUMENTOS }
  );

  const handleRenameDocumentFile = (nombre) => {
    if (!selectedDocument) return;
    if (!tienePermiso('editar', selectedDocument)) return;
    renombrarDocumento.mutate(
      { document: selectedDocument, nombre },
      {
        onSuccess: (limpio) => {
          toast.success(`Ahora el documento se llama "${limpio}"`);
          setSelectedDocument((actual) =>
            actual ? { ...actual, nombreArchivo: limpio, nombreArchivoOriginal: limpio } : actual
          );
        },
        onError: (e) => {
          if (!esErrorSinAcceso(e, 'editar', selectedDocument)) toast.error(e.message || 'No se pudo renombrar el archivo');
        },
      }
    );
  };

  // Función para descargar documento
  const handleDownload = async (document, carpeta) => {
    if (!document?.archivoId) {
      toast.error(`No hay archivo disponible para: ${document?.name || 'el documento'}`);
      return;
    }
    if (!tienePermiso('descargar', document, carpeta)) return;
    try {
      const { blob, nombre } = await archivosService.descargar(document.archivoId);
      guardarBlob(blob, nombre || document.nombreArchivo || document.name);
    } catch (e) {
      if (!esErrorSinAcceso(e, 'descargar', document)) toast.error(e.message || 'No se pudo descargar el documento');
    }
  };

  // Función para cerrar modal
  const closeModal = () => {
    setShowDocumentModal(false);
    setSelectedDocument(null);
    setDocumentoCarpeta(null);
  };
  // Modal de gestión de permisos
  const PermissionsModal = () => {
    if (!showPermissionsModal || !selectedFolderForPermissions) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <UserCheck className="h-6 w-6 text-blue-600" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Gestión de Permisos
                </h3>
                <p className="text-sm text-gray-600">
                  {selectedFolderForPermissions.name}
                </p>
              </div>
            </div>
            <button 
              onClick={closePermissionsModal}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Contenido */}
          <div className="flex-1 p-6 overflow-auto">
            {/* Botón para agregar nuevo usuario */}
            <div className="mb-4">
              <button
                onClick={() => setShowAddUserModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Agregar Nuevo Usuario
              </button>
            </div>
            
            {users.length === 0 && (
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios del directorio…
              </div>
            )}

            <div className="space-y-4">
              {users.map((user) => {
                const permissions = permisosBorrador[user.id] || PERMISOS_VACIOS;

                return (
                  <div key={user.id} className="border border-gray-200 rounded-lg p-4">
                    {/* Información del usuario */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-500 text-white rounded-full flex items-center justify-center font-semibold">
                          {user.avatar}
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900">{user.name}</h4>
                          <p className="text-sm text-gray-600">{user.email}</p>
                          <p className="text-xs text-gray-500">{user.rol || 'Sin rol'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => sendPermissionNotification(user, selectedFolderForPermissions)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Enviar notificación"
                        >
                          <Mail className="h-4 w-4" />
                        </button>
                        <button
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Llamar"
                        >
                          <Phone className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Permisos granulares: lo que puede hacer cada usuario con esta carpeta */}
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                      {TOGGLES_PERMISOS.map(({ clave, etiqueta, Icono, color }) => (
                        <div key={clave} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-2">
                            <Icono className={`h-4 w-4 ${COLOR_ICONO[color]}`} />
                            <span className="text-sm font-medium">{etiqueta}</span>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(permissions[clave])}
                              onChange={(e) => updatePermission(user.id, clave, e.target.checked)}
                              className="sr-only peer"
                            />
                            <div className={`w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${COLOR_TOGGLE[color]}`}></div>
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-6 border-t border-gray-200">
            <div className="text-sm text-gray-600">
              {users.length} usuarios configurados
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={closePermissionsModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={guardarPermisos}
                disabled={
                  compartirCarpeta.isPending ||
                  actualizarComparticion.isPending ||
                  revocarComparticion.isPending
                }
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Modal de progreso de documentos
  const ProgressModal = () => {
    if (!showProgressModal || !selectedFolderForProgress) return null;

    const folder = selectedFolderForProgress;
    const progress = calculateProgress(folder);
    const completedDocs = folder.documents?.filter(doc => doc.status === 'present').length || 0;
    const totalDocs = folder.documents?.length || 0;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-6 w-6 text-blue-600" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Progreso de Documentos
                </h3>
                <p className="text-sm text-gray-500">{folder.name}</p>
              </div>
            </div>
            <button 
              onClick={closeProgressModal}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Contenido */}
          <div className="p-6 space-y-6">
            {/* Resumen General */}
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Progreso General</p>
                  <p className="text-3xl font-bold text-blue-600">{progress}%</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">{completedDocs}/{totalDocs}</p>
                  <p className="text-sm text-gray-600">Documentos Completos</p>
                </div>
              </div>

              {/* Barra de progreso */}
              <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    progress === 100
                      ? 'bg-green-500'
                      : progress >= 75
                      ? 'bg-yellow-500'
                      : progress >= 50
                      ? 'bg-orange-500'
                      : 'bg-red-500'
                  }`}
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>

            {/* Lista de Documentos */}
            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-4">
                Detalle de Documentos
              </h4>
              <div className="space-y-2">
                {folder.documents && folder.documents.length > 0 ? (
                  folder.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className={`flex items-center justify-between p-4 rounded-lg border transition-colors ${
                        doc.status === 'present'
                          ? 'bg-green-50 border-green-200'
                          : 'bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1">
                        {doc.status === 'present' ? (
                          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                        ) : (
                          <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                        )}
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-900">
                            {doc.name}
                          </p>
                          <p className="text-xs text-gray-600">
                            {doc.description}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ml-2 ${
                          doc.status === 'present'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {doc.status === 'present' ? 'Completo' : 'Pendiente'}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">No hay documentos en esta carpeta</p>
                  </div>
                )}
              </div>
            </div>

            {/* Estadísticas */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-lg p-4 text-center border border-gray-200">
                <CheckCircle className="h-6 w-6 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900">{completedDocs}</p>
                <p className="text-xs text-gray-600 mt-1">Completos</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4 text-center border border-gray-200">
                <AlertCircle className="h-6 w-6 text-red-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900">{totalDocs - completedDocs}</p>
                <p className="text-xs text-gray-600 mt-1">Pendientes</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4 text-center border border-gray-200">
                <Clock className="h-6 w-6 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900">{totalDocs}</p>
                <p className="text-xs text-gray-600 mt-1">Total</p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 sticky bottom-0 bg-white">
            <button
              onClick={closeProgressModal}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== MODAL PARA CREAR CARPETA PRINCIPAL (SOLO NOMBRE) ====================
  const CreateMainFolderModal = () => {
    if (!showCreateMainFolderModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-md w-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <FolderOpen className="h-6 w-6 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-900">
                Crear Nueva Carpeta
              </h3>
            </div>
            <button 
              onClick={() => setShowCreateMainFolderModal(false)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Contenido */}
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de la Carpeta *
              </label>
              <input
                type="text"
                value={newMainFolderData.name}
                onChange={(e) => setNewMainFolderData({ ...newMainFolderData, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCreateMainFolder();
                  }
                }}
                placeholder="Ej: Documentos Legales"
                autoFocus
                spellCheck="false"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipo de Persona (opcional)
              </label>
              <select
                value={newMainFolderData.tipoPersona || ''}
                onChange={(e) => setNewMainFolderData({ ...newMainFolderData, tipoPersona: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Sin tipo (carpeta contenedora)</option>
                <option value="moral">Persona Moral</option>
                <option value="fisica">Persona Física</option>
              </select>
              {newMainFolderData.tipoPersona && (
                <p className="mt-2 text-xs text-gray-500">
                  {`✓ La carpeta tendrá ${documentosPorTipo(newMainFolderData.tipoPersona).length} casilla(s) de ${
                    newMainFolderData.tipoPersona === 'moral' ? 'Persona Moral' : 'Persona Física'
                  } y podrás usar la subida masiva.`}
                </p>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowCreateMainFolderModal(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreateMainFolder}
              disabled={crearCarpeta.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Crear Carpeta
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== MODAL PARA CREAR SUBCARPETA (CON TIPO DE PERSONA) ====================
  const CreateSubfolderModal = () => {
    if (!showCreateSubfolderModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-md w-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <FolderOpen className="h-6 w-6 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-900">
                Crear Nueva Subcarpeta
              </h3>
            </div>
            <button 
              onClick={() => setShowCreateSubfolderModal(false)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Contenido */}
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de la Subcarpeta *
              </label>
              <input
                type="text"
                value={newSubfolderData.name}
                onChange={(e) => setNewSubfolderData({ ...newSubfolderData, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCreateSubfolder();
                  }
                }}
                placeholder="Ej: Documentos Legales"
                autoFocus
                spellCheck="false"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipo de Persona *
              </label>
              <select
                value={newSubfolderData.tipoPersona}
                onChange={(e) => setNewSubfolderData({ ...newSubfolderData, tipoPersona: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="moral">Persona Moral</option>
                <option value="fisica">Persona Física</option>
              </select>
              <p className="mt-2 text-xs text-gray-500">
                {documentosPorTipo(newSubfolderData.tipoPersona).length} documento(s) requerido(s) para este tipo de persona
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowCreateSubfolderModal(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreateSubfolder}
              disabled={crearCarpeta.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Crear Subcarpeta
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal de agregar usuario
  const AddUserModal = () => {
    if (!showAddUserModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <UserPlus className="h-6 w-6 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-900">
                Agregar Nuevo Usuario
              </h3>
            </div>
            <button 
              onClick={() => setShowAddUserModal(false)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Contenido */}
          <div className="flex-1 p-6 space-y-4 overflow-auto">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Buscar en el directorio *
              </label>
              <input
                type="text"
                value={newUserData.busqueda}
                onChange={(e) => setNewUserData({ ...newUserData, busqueda: e.target.value })}
                placeholder="Nombre, usuario o correo"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Usuario *
              </label>
              <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-200">
                {usuariosDirectorio.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-gray-500">Sin coincidencias en el directorio</p>
                ) : (
                  usuariosDirectorio.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => setNewUserData((prev) => ({ ...prev, usuarioId: user.id }))}
                      className={`w-full flex items-center gap-3 px-4 py-2 text-left transition-colors ${
                        newUserData.usuarioId === user.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-semibold">
                        {user.avatar}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{user.name}</p>
                        <p className="text-xs text-gray-600">{user.email}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="nivel-acceso-usuario" className="block text-sm font-medium text-gray-700">
                  Nivel de acceso
                </label>
                <button
                  type="button"
                  onClick={() => setShowNivelNuevo((visible) => !visible)}
                  className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  aria-label="Crear nuevo nivel de acceso"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showNivelNuevo ? 'Cancelar' : 'Nuevo nivel'}
                </button>
              </div>
              <select
                id="nivel-acceso-usuario"
                aria-label="Nivel de acceso"
                value={newUserData.nivelAccesoId || ''}
                onChange={(e) => seleccionarNivelAcceso(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Selecciona el nivel (opcional)</option>
                {nivelesAcceso.map((nivel) => (
                  <option key={idDeNivel(nivel)} value={String(idDeNivel(nivel))}>
                    Nivel {nivel.numeroNivel ?? nivel.NumeroNivel} - {nivel.nombre ?? nivel.Nombre}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-500 mt-1">
                Al elegir un nivel se marcan sus permisos; puedes ajustarlos abajo.
              </p>

              {showNivelNuevo && (
                <div className="mt-3 p-3 border border-blue-200 bg-blue-50 rounded-lg space-y-2">
                  <p className="text-xs font-medium text-blue-800">
                    Nuevo nivel con los permisos marcados abajo
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      aria-label="Nombre del nuevo nivel"
                      placeholder="Nombre del nivel"
                      value={nivelNuevoForm.nombre}
                      onChange={(e) => setNivelNuevoForm((prev) => ({ ...prev, nombre: e.target.value }))}
                      className="col-span-2 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      aria-label="Número del nuevo nivel"
                      placeholder="Número"
                      value={nivelNuevoForm.numeroNivel}
                      onChange={(e) => setNivelNuevoForm((prev) => ({ ...prev, numeroNivel: e.target.value }))}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCrearNivelRapido}
                    disabled={crearNivelAcceso.isPending}
                    className="w-full px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
                  >
                    {crearNivelAcceso.isPending ? 'Creando…' : 'Crear nivel y usarlo'}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Permisos
              </label>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
                {TOGGLES_PERMISOS.map(({ clave, etiqueta, Icono, color }) => (
                  <div
                    key={clave}
                    className={`flex items-center justify-between p-3 rounded-lg border ${COLOR_CAJA[color]}`}
                  >
                    <div className="flex items-center gap-2">
                      <Icono className={`h-4 w-4 ${COLOR_ICONO_600[color]}`} />
                      <span className="text-sm font-medium text-gray-900">{etiqueta}</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        data-permiso={clave}
                        checked={Boolean(newUserData.permissions?.[clave])}
                        onChange={(e) =>
                          setNewUserData((prev) => ({
                            ...prev,
                            permissions: { ...prev.permissions, [clave]: e.target.checked },
                          }))
                        }
                        className="sr-only peer"
                      />
                      <div
                        className={`w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${COLOR_TOGGLE[color]}`}
                      ></div>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowAddUserModal(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleAddUser}
              disabled={compartirCarpeta.isPending || !newUserData.usuarioId}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Agregar Usuario
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal de subida masiva
  const MassUploadModal = () => {
    if (!showMassUploadModal) return null;

    // Mismo reparto que se usará al procesar, para que la vista previa sea fiel.
    const sugerencias = asignarArchivosATarjetas(
      massUploadFiles,
      (selectedSubfolder || selectedFolder)?.documents || []
    );

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <Files className="h-6 w-6 text-blue-600" />
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Subida Masiva de Archivos
                </h3>
                <p className="text-sm text-gray-600">
                  {massUploadFiles.length} archivos seleccionados
                </p>
              </div>
            </div>
            <button 
              onClick={() => setShowMassUploadModal(false)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          {/* Lista de archivos */}
          <div className="flex-1 p-6 overflow-auto">
            <div className="space-y-3">
              {massUploadFiles.map((file, index) => {
                const bestMatch = sugerencias[index]?.doc;
                return (
                  <div key={index} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                    <FileText className="h-8 w-8 text-blue-500" />
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{file.name}</h4>
                      <p className="text-sm text-gray-600">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <div className="text-right">
                      {bestMatch ? (
                        <div className="text-sm">
                          <span className="text-green-600 font-medium">✓ Asignar a:</span>
                          <br />
                          <span className="text-gray-700">{bestMatch.name}</span>
                        </div>
                      ) : (
                        <span className="text-orange-600 text-sm">⚠ Sin coincidencia</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-6 border-t border-gray-200">
            <div className="text-sm text-gray-600">
              {sugerencias.filter(({ doc }) => doc).length} archivos serán asignados automáticamente
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowMassUploadModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={processMassUpload}
                disabled={subirLoteDocumentos.isPending || subirDocumento.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {subirLoteDocumentos.isPending || subirDocumento.isPending ? 'Procesando…' : 'Procesar Archivos'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Modal de documento: visor dentro del módulo con vista previa y edición.
  // Se dibuja con una función (no como componente anidado) para que el visor no
  // se vuelva a montar en cada render del módulo y conserve zoom y edición.
  const renderDocumentModal = () => {
    if (!showDocumentModal || !selectedDocument) return null;

    const carpeta = documentoCarpeta || selectedSubfolder || selectedFolder;
    const claveSubida = carpeta && selectedDocument ? `${carpeta.id}-${selectedDocument.id}` : null;
    const accesosVisor = calcularAccesosDocumento(selectedDocument, carpeta);

    return (
      <VisorDocumentoModal
        documento={selectedDocument}
        permisos={accesosVisor}
        onSinAcceso={(accion, documento) => avisarSinAcceso(accion, documento)}
        onClose={closeModal}
        onDescargar={handleDownload}
        onSubir={(documento) => {
          closeModal();
          handleUpload(documento);
        }}
        onReemplazar={(file) =>
          handleDocumentFileUpload(selectedDocument, file, carpeta, { reemplazar: true })
        }
        onRenombrar={handleRenameDocumentFile}
        onEliminar={(documento) => {
          handleDeleteDocument(documento, carpeta);
          closeModal();
        }}
        subida={subida && subida.clave === claveSubida ? subida : null}
        reemplazando={subirDocumento.isPending}
        guardandoNombre={renombrarDocumento.isPending}
      />
    );
  };

  // Vista de detalles de carpeta
  const renderFolderDetail = () => {
    if (!selectedFolder) return null;

    return (
      <div 
        className={`bg-white rounded-lg border border-gray-200 relative ${isDragging ? 'border-blue-500 border-2' : ''}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Overlay de drag & drop */}
        {isDragging && (
          <div className="absolute inset-0 bg-blue-50 bg-opacity-90 flex items-center justify-center z-10 rounded-lg">
            <div className="text-center">
              <CloudUpload className="h-16 w-16 text-blue-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-blue-900 mb-2">
                Suelta los archivos aquí
              </h3>
              <p className="text-blue-700">
                Los documentos se asignarán automáticamente a sus casillas correspondientes
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={goBackToFolders}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-lg ${getDocumentIconColor('blue')}`}>
                <FolderOpen className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Documentos de "{selectedFolder.name}"
                </h2>
                <p className="text-sm text-gray-600">
                  Vista completa de documentos y estado de validación
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateSubfolderModal(true)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <FolderPlus className="h-4 w-4" />
              Nueva Subcarpeta
            </button>
            <button 
              onClick={
                calcularAccesosDocumento(null, selectedFolder).editar
                  ? handleMassUpload
                  : () => avisarSinAcceso('editar', { name: 'Subida masiva' })
              }
              aria-disabled={!calcularAccesosDocumento(null, selectedFolder).editar || undefined}
              className={claseBotonPermiso(calcularAccesosDocumento(null, selectedFolder).editar, "flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium")}
            >
              <Files className="h-4 w-4" />
              Subida Masiva
            </button>
          </div>
        </div>

        {/* Grid de documentos */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {selectedFolder.documents.map((document) => {
              const fileKey = `${selectedFolder.id}-${document.id}`;
              const uploadedFile = document.nombreArchivo
                ? { name: document.nombreArchivo, size: document.tamano }
                : null;
              const textValue = textFieldValues[fileKey] ?? document.valorTexto ?? '';
              const isTextField = document.type === 'text';
              
              return (
                <div
                  key={document.id}
                  className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-all duration-200"
                >
                  {/* Status badge */}
                  <div className="flex justify-between items-start mb-4">
                    <div className={`p-3 rounded-lg ${getDocumentIconColor(document.color)}`}>
                      {document.icon && React.createElement(document.icon, { className: "h-6 w-6" })}
                    </div>
                    {getDocumentStatusBadge(document.status)}
                  </div>

                  {/* Document info */}
                  <div className="mb-4">
                    <h3 className="font-semibold text-gray-900 mb-2">
                      {document.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {document.description}
                    </p>
                    {document.fechaVencimiento && (
                      <p
                        className={`mt-1 inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${
                          document.vencido
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : document.porVencer
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-green-50 text-green-700 border-green-200'
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" />
                        {document.vencido
                          ? `Vencido el ${new Date(document.fechaVencimiento).toLocaleDateString('es-MX')}`
                          : `Vence el ${new Date(document.fechaVencimiento).toLocaleDateString('es-MX')}`}
                      </p>
                    )}
                    {uploadedFile && (
                      <div className="mt-2 p-2 bg-green-50 rounded text-xs text-green-700">
                        📄 {uploadedFile.name} ({(uploadedFile.size / 1024).toFixed(1)} KB)
                      </div>
                    )}
                  </div>

                  {/* Actions - Mostrar textbox para campos de texto, botones para archivos */}
                  <div className="space-y-2">
                    {isTextField ? (
                      <>
                        <input
                          type={document.name.includes('Correo') ? 'email' : 'tel'}
                          value={textValue}
                          onChange={(e) => setTextFieldValues({ ...textFieldValues, [fileKey]: e.target.value })}
                          placeholder={document.description}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {textValue && (
                          <div className="mt-2 p-2 bg-green-50 rounded text-xs text-green-700">
                            ✓ {document.name}: {textValue}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleUpload(document)}
                          className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          <Upload className="h-4 w-4" />
                          Subir
                        </button>
                        
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleView(document, selectedFolder)}
                            className="flex-1 flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                            Ver
                          </button>
                          <button
                            onClick={() => handleDownload(document)}
                            className="flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          
          {/* Botón Guardar para campos de texto */}
          {selectedFolder.documents.some(doc => doc.type === 'text') && (
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSaveTextFields}
                disabled={guardarTexto.isPending}
                className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CheckCircle className="h-5 w-5" />
                Guardar Datos
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Vista de Grid de Documentos para Subcarpetas
  const renderDocumentGrid = () => {
    // Verificar que selectedFolder tenga datos
    if (!selectedFolder) {
      return (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">No se encontro la carpeta</p>
          <button 
            onClick={goBackToFolders}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Volver
          </button>
        </div>
      );
    }

    // Usar los documentos del selectedFolder
    const documentos = selectedFolder.documents || [];
    const accesosCarpeta = calcularAccesosDocumento(null, selectedFolder);

    return (
      <div className="bg-white rounded-lg border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={goBackToFolders}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Files className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Documentos de "{selectedFolder.name}"
                </h2>
                <p className="text-sm text-gray-600">
                  <span className="font-semibold">
                    {selectedFolder.tipoPersona
                      ? selectedFolder.tipoPersona === 'moral'
                        ? 'Persona Moral'
                        : 'Persona Física'
                      : 'Sin tipo de persona asignado'}
                  </span>
                  {' • '}
                  Vista completa de documentos y estado de validacion
                </p>
              </div>
            </div>
          </div>
          <button
            onClick={
              accesosCarpeta.editar
                ? () => setShowCreateSubfolderModal(true)
                : () => avisarSinAcceso('editar', { name: 'Nueva subcarpeta' })
            }
            aria-disabled={!accesosCarpeta.editar || undefined}
            className={claseBotonPermiso(accesosCarpeta.editar, "flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap")}
          >
            <FolderPlus className="h-4 w-4" />
            Nueva Subcarpeta
          </button>
          <button 
            onClick={
              accesosCarpeta.editar ? handleMassUpload : () => avisarSinAcceso('editar', { name: 'Subida masiva' })
            }
            aria-disabled={!accesosCarpeta.editar || undefined}
            className={claseBotonPermiso(accesosCarpeta.editar, "flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium")}
          >
            <Upload className="h-4 w-4" />
            Subida Masiva
          </button>
        </div>

        {/* Grid de documentos */}
        <div className="p-6">
          {!documentos || documentos.length === 0 ? (
            <div className="text-center py-12">
              <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">Esta carpeta todavía no tiene documentos asignados.</p>
              <p className="text-sm text-gray-500 mb-6">
                Crea una subcarpeta de persona moral o física para ver sus casillas de documentos y
                usar la subida masiva, que asigna cada archivo a su tarjeta automáticamente.
              </p>
              <button
                onClick={() => setShowCreateSubfolderModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <FolderPlus className="h-4 w-4" />
                Nueva Subcarpeta
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {documentos.map((document) => {
                const fileKey = `${selectedFolder?.id}-${document.id}`;
                const uploadedFile = document.nombreArchivo
                  ? { name: document.nombreArchivo, size: document.tamano }
                  : null;
                const status = document.status === 'present' ? 'uploaded' : 'pending';
                const isTextField = document.type === 'text';
                const accesos = calcularAccesosDocumento(document, selectedFolder);
                const valorTextoActual = textFieldValues[fileKey] ?? document.valorTexto ?? '';

                return (
                  <div
                    key={document.id}
                    className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-all duration-200 bg-white"
                  >
                    {/* Status badge */}
                    <div className="flex justify-between items-start mb-4">
                      <div className={`p-3 rounded-lg ${document.color}`}>
                        {document.icon && React.createElement(document.icon, { className: "h-6 w-6" })}
                      </div>
                      {status === 'uploaded' ? (
                        <div className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                          ✓ Presente
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium">
                          ⚠ Faltante
                        </div>
                      )}
                    </div>

                    {/* Document info */}
                    <div className="mb-4">
                      <h3 className="font-semibold text-gray-900 mb-2">
                        {document.name}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {document.description}
                      </p>
                      {uploadedFile && (
                        <div className="mt-2 p-2 bg-green-50 rounded text-xs text-green-700">
                          📄 {uploadedFile.name} ({(uploadedFile.size / 1024).toFixed(1)} KB)
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="space-y-2">
                      {isTextField ? (
                        <>
                          <input
                            type={document.name.includes('Correo') ? 'email' : 'tel'}
                            inputMode={document.name.includes('Correo') ? 'email' : 'numeric'}
                            maxLength={document.name.includes('Correo') ? 120 : 10}
                            autoComplete={document.name.includes('Correo') ? 'email' : 'tel'}
                            aria-label={document.name}
                            value={textFieldValues[fileKey] ?? document.valorTexto ?? ''}
                            readOnly={!accesos.editar}
                            onClick={!accesos.editar ? () => avisarSinAcceso('editar', document) : undefined}
                            aria-disabled={!accesos.editar || undefined}
                            onChange={(e) => {
                              // El teléfono solo acepta 10 dígitos; el correo, texto libre.
                              const valor = document.name.includes('Correo')
                                ? e.target.value
                                : e.target.value.replace(/\D/g, '').slice(0, 10);
                              setTextFieldValues({ ...textFieldValues, [fileKey]: valor });
                            }}
                            placeholder={document.name.includes('Correo') ? 'nombre@correo.com' : '10 dígitos'}
                            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm ${
                              accesos.editar ? '' : 'bg-gray-100 text-gray-500 cursor-not-allowed'
                            }`}
                          />
                          <p className="text-[11px] text-gray-500">
                            {document.name.includes('Correo')
                              ? 'Formato: nombre@dominio.com'
                              : 'Exactamente 10 dígitos, sin espacios'}
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={
                                accesos.editar
                                  ? () => handleSaveTextDocument(selectedFolder, document, valorTextoActual)
                                  : () => avisarSinAcceso('editar', document)
                              }
                              disabled={accesos.editar && (guardarTexto.isPending || !valorTextoActual.trim())}
                              aria-disabled={!accesos.editar || undefined}
                              data-testid={`guardar-texto-${document.id}`}
                              title="Editar"
                              className={claseBotonPermiso(accesos.editar, "flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed")}
                            >
                              Guardar
                            </button>
                            <button
                              onClick={
                                accesos.eliminar
                                  ? () => handleDeleteTextDocument(selectedFolder, document)
                                  : () => avisarSinAcceso('eliminar', document)
                              }
                              disabled={
                                accesos.eliminar &&
                                (eliminarDocumento.isPending || (!document.documentoId && !document.valorTexto))
                              }
                              aria-disabled={!accesos.eliminar || undefined}
                              data-testid={`eliminar-texto-${document.id}`}
                              title="Eliminar (baja lógica)"
                              className={claseBotonPermiso(accesos.eliminar, "px-3 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={accesos.editar ? () => handleUpload(document) : () => avisarSinAcceso('editar', document)}
                            aria-disabled={!accesos.editar || undefined}
                            className={claseBotonPermiso(accesos.editar, "w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center justify-center gap-2")}
                          >
                            <Upload className="h-4 w-4" />
                            Subir
                          </button>
                          <button
                            onClick={
                              accesos.ver
                                ? () => handleView(document, selectedFolder)
                                : () => avisarSinAcceso('ver', document)
                            }
                            aria-disabled={!accesos.ver || undefined}
                            title="Ver archivo"
                            className={claseBotonPermiso(accesos.ver, "w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center gap-2")}
                          >
                            <Eye className="h-4 w-4" />
                            Ver
                          </button>
                          <button
                            onClick={
                              accesos.descargar
                                ? () => handleDownload(document, selectedFolder)
                                : () => avisarSinAcceso('descargar', document)
                            }
                            disabled={!document.archivoId}
                            aria-disabled={!accesos.descargar || undefined}
                            title="Descargar"
                            className={claseBotonPermiso(accesos.descargar, "w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed")}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <TablaResumenDocumentos documentos={documentos} />

        {/* Save button for text fields */}
        {documentos.some(d => d.type === 'text') && (
          <div className="flex justify-end p-6 border-t border-gray-200">
            <button
              onClick={handleSaveTextFields}
              disabled={guardarTexto.isPending}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              ✓ Guardar Datos
            </button>
          </div>
        )}
      </div>
    );
  };

  // Vista de Compartidos
  const renderSharedView = () => {
    // Obtener carpetas que tienen permisos asignados
    const sharedFolders = folders.filter(folder => {
      const permissions = folderPermissions[folder.id];
      return permissions && Object.keys(permissions).length > 0;
    });

    return (
      <div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Carpetas Compartidas</h2>
          <p className="text-sm text-gray-600">
            Carpetas que has compartido con otros usuarios
          </p>
        </div>

        {sharedFolders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
            <Share2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No hay carpetas compartidas
            </h3>
            <p className="text-gray-600">
              Comparte carpetas con otros usuarios para colaborar
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sharedFolders.map((folder) => {
              const permissions = folderPermissions[folder.id] || {};
              const sharedUsers = Object.keys(permissions)
                .map(userId => users.find(u => u.id === parseInt(userId)))
                .filter(Boolean);

              return (
                <div
                  key={folder.id}
                  className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-50 rounded-lg">
                        <FolderOpen className="h-8 w-8 text-blue-500" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">
                          {folder.name}
                        </h3>
                        <p className="text-sm text-gray-600">{folder.size}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => openFolder(folder)}
                      className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors text-sm font-medium"
                    >
                      Abrir carpeta
                    </button>
                  </div>

                  <div className="border-t border-gray-200 pt-4">
                    <p className="text-sm font-medium text-gray-700 mb-3">
                      Compartido con {sharedUsers.length} {sharedUsers.length === 1 ? 'usuario' : 'usuarios'}:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {sharedUsers.map((user) => {
                        const userPerms = permissions[user.id];
                        const permsList = [];
                        if (userPerms.canView) permsList.push('Ver');
                        if (userPerms.canEdit) permsList.push('Modificar');
                        if (userPerms.canDelete) permsList.push('Eliminar');
                        if (userPerms.canPrint) permsList.push('Imprimir');

                        return (
                          <div
                            key={user.id}
                            className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200"
                          >
                            <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-semibold">
                              {user.avatar}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-900">{user.name}</p>
                              <p className="text-xs text-gray-600">{permsList.join(', ')}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // Vista de Recientes (Log de actividad)
  const renderRecentView = () => {
    return (
      <div>
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Actividad Reciente</h2>
          <p className="text-sm text-gray-600">
            Historial de todas las acciones realizadas en Trámites Notariales
          </p>
        </div>

        {activityLog.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No hay actividad reciente
            </h3>
            <p className="text-gray-600">
              Las acciones que realices aparecerán aquí
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200">
            <div className="divide-y divide-gray-200">
              {activityLog.map((activity) => {
                const date = new Date(activity.timestamp);
                const timeAgo = getTimeAgo(date);
                
                return (
                  <div key={activity.id} className="p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0">
                        {getActivityIcon(activity.action, activity.tipo)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 mb-1">
                          {activity.action}
                        </p>
                        <p className="text-sm text-gray-600 mb-2">
                          {activity.details}
                        </p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {activity.user}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {timeAgo}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Función auxiliar para obtener icono según tipo de acción
  const getActivityIcon = (action, tipo = '') => {
    if (tipo === 'carpeta' || action.toLowerCase().includes('carpeta')) {
      return <div className="p-2 bg-blue-50 rounded-lg"><FolderPlus className="h-5 w-5 text-blue-600" /></div>;
    } else if (tipo === 'compartido' || action.includes('Compartir') || action.includes('permiso')) {
      return <div className="p-2 bg-green-50 rounded-lg"><Share2 className="h-5 w-5 text-green-600" /></div>;
    } else if (tipo === 'archivo' || action.includes('documento') || action.includes('archivo')) {
      return <div className="p-2 bg-purple-50 rounded-lg"><Upload className="h-5 w-5 text-purple-600" /></div>;
    } else if (tipo === 'usuario' || action.includes('usuario')) {
      return <div className="p-2 bg-orange-50 rounded-lg"><UserPlus className="h-5 w-5 text-orange-600" /></div>;
    }
    return <div className="p-2 bg-gray-50 rounded-lg"><FileText className="h-5 w-5 text-gray-600" /></div>;
  };

  // Función auxiliar para calcular tiempo transcurrido
  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'Hace un momento';
    if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} minutos`;
    if (seconds < 86400) return `Hace ${Math.floor(seconds / 3600)} horas`;
    if (seconds < 604800) return `Hace ${Math.floor(seconds / 86400)} días`;
    
    return date.toLocaleDateString('es-MX', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Modal de Mover
  const renderMoveModal = () => {
    if (!showMoveModal) return null;
    
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Mover elementos</h3>
            <button
              onClick={() => {
                setShowMoveModal(false);
                setMoveDestination(null);
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6">
            <p className="text-sm text-gray-600 mb-4">
              Selecciona la carpeta de destino para mover {selectedItems.length} elemento(s)
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {folders
                .filter(f => !selectedItems.includes(f.id))
                .map((folder) => (
                  <button
                    key={folder.id}
                    onClick={() => setMoveDestination(folder.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                      moveDestination === folder.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                    }`}
                  >
                    <FolderOpen className="h-5 w-5 text-blue-500" />
                    <span className="text-sm font-medium text-gray-900">{folder.name}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => {
                setShowMoveModal(false);
                setMoveDestination(null);
              }}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={confirmMove}
              disabled={moverCarpeta.isPending || moverArchivo.isPending}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Mover
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal de Eliminar
  const renderDeleteModal = () => {
    if (!showDeleteModal) return null;
    
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Confirmar eliminación</h3>
            <button
              onClick={() => setShowDeleteModal(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-100 rounded-full">
                <Trash2 className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 mb-2">
                  ¿Estás seguro de eliminar {selectedItems.length} elemento(s)?
                </p>
                <p className="text-sm text-gray-600">
                  Esta acción no se puede deshacer. Los elementos seleccionados serán eliminados permanentemente.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={confirmDelete}
              disabled={eliminarCarpeta.isPending || eliminarArchivo.isPending}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Eliminar
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  // Modal de vista previa para archivos sueltos
  const StandaloneFilePreviewModal = () => {
    if (!showStandalonePreviewModal || !selectedStandaloneFile) return null;
    
    const fileInfo = getFileType(selectedStandaloneFile);

    return (
      <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b bg-gray-50">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${
                fileInfo.color === 'green' ? 'bg-green-100' :
                fileInfo.color === 'blue' ? 'bg-blue-100' :
                fileInfo.color === 'orange' ? 'bg-orange-100' :
                fileInfo.color === 'red' ? 'bg-red-100' :
                fileInfo.color === 'purple' ? 'bg-purple-100' :
                'bg-gray-100'
              }`}>
                <FileText className={`h-6 w-6 ${
                  fileInfo.color === 'green' ? 'text-green-600' :
                  fileInfo.color === 'blue' ? 'text-blue-600' :
                  fileInfo.color === 'orange' ? 'text-orange-600' :
                  fileInfo.color === 'red' ? 'text-red-600' :
                  fileInfo.color === 'purple' ? 'text-purple-600' :
                  'text-gray-600'
                }`} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{selectedStandaloneFile.name}</h3>
                <p className="text-sm text-gray-600">
                  {selectedStandaloneFile.size} • {fileInfo.fullName}
                </p>
              </div>
            </div>
            <button
              onClick={closeStandalonePreview}
              className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {/* Contenido */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Información del Archivo */}
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 mb-4">
              <h4 className="font-semibold text-gray-900 mb-2">Información del Archivo</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Nombre:</span>
                  <span className="font-medium text-gray-900">{selectedStandaloneFile.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tamaño:</span>
                  <span className="font-medium text-gray-900">{selectedStandaloneFile.size}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tipo:</span>
                  <span className="font-medium text-gray-900">
                    {fileInfo.fullName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Modificado:</span>
                  <span className="font-medium text-gray-900">{selectedStandaloneFile.modified}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Propietario:</span>
                  <span className="font-medium text-gray-900">{selectedStandaloneFile.owner || 'Tú'}</span>
                </div>
              </div>
            </div>

            {/* Vista previa del archivo */}
            <div className="p-4 bg-white border-2 border-dashed border-gray-300 rounded-lg">
              {fileInfo.type === 'image' && selectedStandaloneFile.fileURL ? (
                // Vista previa de imágenes
                <div className="flex flex-col items-center gap-3">
                  <img 
                    src={selectedStandaloneFile.fileURL} 
                    alt={selectedStandaloneFile.name}
                    className="max-w-full max-h-96 object-contain rounded-lg shadow-md"
                  />
                  <p className="text-sm text-gray-600 mt-2">Vista previa de imagen</p>
                </div>
              ) : fileInfo.type === 'pdf' && selectedStandaloneFile.fileURL ? (
                // Vista previa de PDF
                <div className="w-full">
                  <iframe
                    src={selectedStandaloneFile.fileURL}
                    className="w-full h-96 rounded-lg border border-gray-300"
                    title={`Vista previa de ${selectedStandaloneFile.name}`}
                  />
                  <p className="text-sm text-gray-600 mt-2 text-center">Vista previa del documento PDF</p>
                </div>
              ) : (fileInfo.type === 'excel' || fileInfo.type === 'word' || fileInfo.type === 'powerpoint') ? (
                // Vista de contenido real para archivos de Office
                <div className="w-full">
                  {isLoadingContent ? (
                    <div className="flex flex-col items-center justify-center p-12">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                      <p className="text-gray-600">Cargando contenido del documento...</p>
                    </div>
                  ) : documentContent && documentContent.type === 'word' ? (
                    <div className="w-full">
                      <div className="bg-white rounded-lg border border-gray-300 p-6 max-h-96 overflow-y-auto">
                        <div 
                          className="prose prose-sm max-w-none"
                          dangerouslySetInnerHTML={{ __html: documentContent.html }}
                        />
                      </div>
                      <p className="text-sm text-gray-600 mt-2 text-center">Vista previa del documento Word</p>
                    </div>
                  ) : documentContent && documentContent.type === 'excel' ? (
                    <div className="w-full">
                      <div className="bg-white rounded-lg border border-gray-300 p-4 max-h-96 overflow-auto">
                        <div 
                          className="excel-table"
                          dangerouslySetInnerHTML={{ __html: documentContent.html }}
                        />
                      </div>
                      <p className="text-sm text-gray-600 mt-2 text-center">
                        Vista previa de Excel - Hoja: {documentContent.sheetNames ? documentContent.sheetNames[0] : 'Principal'}
                      </p>
                    </div>
                  ) : documentContent && documentContent.type === 'error' ? (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
                      <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-3" />
                      <p className="text-red-700">{documentContent.message}</p>
                      <p className="text-sm text-red-600 mt-2">Haz clic en "Descargar" para abrir el archivo</p>
                    </div>
                  ) : (
                    <div className={`bg-gradient-to-br rounded-lg p-8 text-center ${
                      fileInfo.type === 'excel' ? 'from-green-50 to-emerald-50' :
                      fileInfo.type === 'word' ? 'from-blue-50 to-indigo-50' :
                      'from-orange-50 to-red-50'
                    }`}>
                      <div className="mb-4">
                        <div className={`inline-block p-4 rounded-full ${
                          fileInfo.type === 'excel' ? 'bg-green-100' :
                          fileInfo.type === 'word' ? 'bg-blue-100' :
                          'bg-orange-100'
                        }`}>
                          <FileText className={`h-16 w-16 ${
                            fileInfo.type === 'excel' ? 'text-green-600' :
                            fileInfo.type === 'word' ? 'text-blue-600' :
                            'text-orange-600'
                          }`} />
                        </div>
                      </div>
                      <h4 className="text-lg font-semibold text-gray-900 mb-2">
                        Documento {fileInfo.displayName}
                      </h4>
                      <p className="text-sm text-gray-600 mb-4">
                        {selectedStandaloneFile.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        No se pudo cargar la vista previa del documento
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                // Sin vista previa disponible
                <div className="flex flex-col items-center gap-3 p-8 text-center">
                  <FileText className="h-16 w-16 text-gray-400" />
                  <div>
                    <p className="text-gray-900 font-medium">Vista previa del archivo</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Este tipo de archivo no admite vista previa en el navegador
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      Puedes descargarlo para verlo en tu equipo
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 border-t bg-gray-50 flex justify-between">
            <div className="flex gap-2">
              <button 
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
                onClick={() => handleDownloadStandaloneFile(selectedStandaloneFile)}
              >
                <Download className="h-4 w-4" />
                Descargar
              </button>
              <button 
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <Share2 className="h-4 w-4" />
                Compartir
              </button>
            </div>
            <button
              onClick={closeStandalonePreview}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  // Modal de Renombrar
  const renderRenameModal = () => {
    if (!showRenameModal || !itemToRename) return null;
    
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Renombrar elemento</h3>
            <button
              onClick={() => {
                setShowRenameModal(false);
                setItemToRename(null);
                setNewItemName('');
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nuevo nombre
            </label>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  confirmRename();
                }
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Ingresa el nuevo nombre"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => {
                setShowRenameModal(false);
                setItemToRename(null);
                setNewItemName('');
              }}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={confirmRename}
              disabled={renombrarCarpeta.isPending || renombrarArchivo.isPending}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Renombrar
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== VISTAS PARA SUBCARPETAS ====================
  const renderSubfoldersView = () => {
    const parentFolder = folders.find(f => f.id === currentFolderId);
    if (!parentFolder) return null;

    const subfolders = parentFolder.subfolders || [];

    return (
      <div className="bg-white rounded-lg border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => {
                setCurrentView('folder-detail');
                setCurrentFolderId(null);
              }}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-100">
                <FolderOpen className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {parentFolder.name}
                </h2>
                <p className="text-sm text-gray-600">
                  {subfolders.length} subcarpetas
                </p>
              </div>
            </div>
          </div>
          <button 
            onClick={() => setShowSubfolderModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Nueva Subcarpeta
          </button>
        </div>

        {/* Grid de Subcarpetas */}
        <div className="p-6">
          {subfolders.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
              <FolderPlus className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No hay subcarpetas
              </h3>
              <p className="text-gray-600 mb-4">
                Crea una subcarpeta para comenzar a organizar documentos
              </p>
              <button
                onClick={() => setShowSubfolderModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Crear Subcarpeta
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subfolders.map((subfolder) => (
                <div
                  key={subfolder.id}
                  onClick={() => openSubfolder(subfolder, parentFolder)}
                  className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <FolderOpen className="h-8 w-8 text-blue-500 group-hover:text-blue-600 transition-colors" />
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      subfolder.tipoPersona === 'moral' 
                        ? 'bg-purple-100 text-purple-700' 
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {subfolder.tipoPersona === 'moral' ? 'Persona Moral' : 'Persona Física'}
                    </span>
                  </div>
                  <h3 className="font-medium text-gray-900 mb-2 truncate">
                    {subfolder.name}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>{subfolder.completedCount}/{subfolder.totalCount} documentos</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                  
                  {/* Barra de progreso */}
                  <div className="mt-3 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${subfolder.totalCount ? (subfolder.completedCount / subfolder.totalCount) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSubfolderDetail = () => {
    if (!selectedSubfolder) return null;

    const carpetaPadre = buscarCarpeta(folders, currentFolderId);

    return (
      <DocumentUploadGrid
        folder={selectedSubfolder}
        parentFolderName={carpetaPadre?.name || 'Carpeta'}
        onBack={goBackFromSubfolder}
        isPending={
          subirDocumento.isPending ||
          subirLoteDocumentos.isPending ||
          guardarTexto.isPending ||
          eliminarDocumento.isPending
        }
        subida={subida}
        onFileUpload={(document, file) => handleDocumentFileUpload(document, file, selectedSubfolder)}
        onFileDelete={(document) => handleDeleteDocument(document, selectedSubfolder)}
        onFileView={(document) => handleView(document, selectedSubfolder)}
        onFileDownload={handleDownload}
        onSaveText={(document, valorTexto) => handleSaveTextDocument(selectedSubfolder, document, valorTexto)}
        onDeleteText={(document) => handleDeleteTextDocument(selectedSubfolder, document)}
        onSinAcceso={(accion, documento) => avisarSinAcceso(accion, documento)}
        onRenameFolder={() => openRenameModal(selectedSubfolder)}
        onShareFolder={() => openPermissionsModal(selectedSubfolder)}
        onDeleteFolder={() => {
          if (!window.confirm(`¿Eliminar la subcarpeta "${selectedSubfolder.name}"?`)) return;
          eliminarCarpeta.mutate(selectedSubfolder.id, {
            onSuccess: () => {
              toast.success('Subcarpeta eliminada');
              goBackFromSubfolder();
            },
            onError: (e) => toast.error(e.message || 'No se pudo eliminar la subcarpeta'),
          });
        }}
        onMassUpload={(files) => {
          setMassUploadFiles(files);
          setShowMassUploadModal(true);
        }}
      />
    );
  };

  // ==================== MODAL PARA CREAR SUBCARPETA ====================
  const SubfolderModal = () => {
    if (!showSubfolderModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-md w-full">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">
              Nueva Subcarpeta
            </h3>
            <button 
              onClick={() => setShowSubfolderModal(false)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-gray-600" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            {/* Nombre */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de la subcarpeta
              </label>
              <input
                type="text"
                value={newSubfolderData.name}
                onChange={(e) => setNewSubfolderData({
                  ...newSubfolderData,
                  name: e.target.value
                })}
                placeholder="Ej: Cliente ABC - Persona Moral"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Tipo de Persona */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipo de Persona
              </label>
              <select
                value={newSubfolderData.tipoPersona}
                onChange={(e) => setNewSubfolderData({
                  ...newSubfolderData,
                  tipoPersona: e.target.value
                })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="moral">Persona Moral ({documentosPorTipo('moral').length} documentos)</option>
                <option value="fisica">Persona Física ({documentosPorTipo('fisica').length} documentos)</option>
              </select>
            </div>

            {/* Descripción del tipo seleccionado */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
              {`✓ La carpeta tendrá ${documentosPorTipo(newSubfolderData.tipoPersona).length} campo(s) de ${
                newSubfolderData.tipoPersona === 'moral' ? 'Persona Moral' : 'Persona Física'
              } según el catálogo de requisitos`}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowSubfolderModal(false)}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreateSubfolder}
              disabled={crearCarpeta.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Crear Subcarpeta
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== VISTA: FOLDER DETAIL CON SUBCARPETAS ====================
  const renderFolderDetailWithSubfolders = () => {
    if (!selectedFolder) return null;

    const subfolders = selectedFolder.subfolders || [];

    return (
      <div>
        {/* Header con navegación */}
        <div className="flex items-center justify-between mb-6 pb-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={goBackToFolders}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-100">
                <FolderOpen className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {selectedFolder.name}
                </h2>
                <p className="text-sm text-gray-600">
                  {subfolders.length} subcarpetas
                </p>
              </div>
            </div>
          </div>
          <button 
            onClick={() => setShowCreateSubfolderModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Nueva Subcarpeta
          </button>
        </div>

        {/* Grid de Subcarpetas - Formato mejorado */}
        {subfolders.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
            <FolderPlus className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No hay subcarpetas
            </h3>
            <p className="text-gray-600 mb-4">
              Crea una subcarpeta para comenzar a organizar documentos
            </p>
            <button
              onClick={() => setShowCreateSubfolderModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Crear Subcarpeta
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {subfolders.map((subfolder) => (
              <div
                key={subfolder.id}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-all group relative"
              >
                {/* Botones de progreso y compartir */}
                <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                  {/* Botón de Progreso */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openProgressModal(subfolder);
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-purple-600 hover:bg-purple-50 rounded transition-colors"
                    title="Ver progreso de documentos"
                  >
                    <TrendingUp className="h-3 w-3" />
                    Progreso
                  </button>
                  
                  {/* Botón de Compartir */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openPermissionsModal(subfolder);
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    <UserCheck className="h-3 w-3" />
                    Compartir
                  </button>
                </div>
                
                {/* Contenido de la subcarpeta - clickeable */}
                <div 
                  onClick={() => openSubfolder(subfolder, selectedFolder)}
                  className="flex flex-col items-center text-center cursor-pointer"
                >
                  <div className="mb-3 mt-4">
                    <FolderOpen className="h-12 w-12 text-blue-500 group-hover:text-blue-600 transition-colors" />
                  </div>
                  <h3 className="text-sm font-medium text-gray-900 mb-1 truncate w-full">
                    {subfolder.name}
                  </h3>
                  <p className="text-xs text-gray-500">{subfolder.size}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Vista principal de carpetas
  const renderFoldersView = () => {
    // La búsqueda filtra en memoria sobre los datos de la API.
    const termino = normalizarTexto(searchTerm);
    const coincide = (nombre = '') => !termino || normalizarTexto(nombre).includes(termino);

    const sortedFolders = getSortedFolders(
      getCurrentFolders().filter(
        (folder) =>
          coincide(folder.name) || (folder.documents || []).some((doc) => coincide(doc.name))
      )
    );
    const archivosVisibles = standaloneFiles.filter((file) => coincide(file.name));
    
    return (
      <div>
        {/* Vista Grid (Iconos) */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* Carpetas */}
            {sortedFolders.map((folder) => (
          <div
            key={folder.id}
            className={`bg-white border rounded-lg p-4 hover:shadow-lg transition-all group relative ${
              selectedItems.includes(folder.id) 
                ? 'border-blue-500 ring-2 ring-blue-200' 
                : 'border-gray-200 hover:border-blue-300'
            }`}
          >
            {/* Checkbox de selección */}
            <div className="absolute top-3 left-3 z-10">
              <input
                type="checkbox"
                checked={selectedItems.includes(folder.id)}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleSelectItem(folder.id);
                }}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
              />
            </div>
            
            {/* Botones de progreso y compartir */}
            <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
              {/* Botón de Progreso */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openProgressModal(folder);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs text-purple-600 hover:bg-purple-50 rounded transition-colors"
                title="Ver progreso de documentos"
              >
                <TrendingUp className="h-3 w-3" />
                Progreso
              </button>
              
              {/* Botón de Compartir */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openPermissionsModal(folder);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
              >
                <UserCheck className="h-3 w-3" />
                Compartir
              </button>
            </div>
            
            {/* Contenido de la carpeta - clickeable */}
            <div 
              onClick={() => openFolder(folder)}
              className="flex flex-col items-center text-center cursor-pointer"
            >
              <div className="mb-3 mt-4">
                <FolderOpen className="h-12 w-12 text-blue-500 group-hover:text-blue-600 transition-colors" />
              </div>
              <h3 className="text-sm font-medium text-gray-900 mb-1 truncate w-full">
                {folder.name}
              </h3>
              <p className="text-xs text-gray-500">{folder.size}</p>
            </div>
          </div>
        ))}

        {/* Archivos sueltos (fuera de carpetas) */}
        {archivosVisibles.map((file) => (
          <div 
            key={file.id}
            className={`bg-white border rounded-lg p-4 hover:shadow-lg transition-all group relative ${
              selectedItems.includes(file.id) 
                ? 'border-blue-500 ring-2 ring-blue-200' 
                : 'border-gray-200 hover:border-blue-300'
            }`}
          >
            {/* Checkbox de selección */}
            <div className="absolute top-3 left-3 z-10">
              <input
                type="checkbox"
                checked={selectedItems.includes(file.id)}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleSelectItem(file.id);
                }}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
              />
            </div>
            
            {/* Botón de menú */}
            <div className="absolute top-3 right-3 z-10">
              <div className="relative group/menu">
                <button className="p-1 hover:bg-gray-100 rounded transition-colors">
                  <MoreHorizontal className="h-4 w-4 text-gray-600" />
                </button>
                <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible transition-all z-20">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewStandaloneFile(file);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                  >
                    <Eye className="h-4 w-4" />
                    Ver
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadStandaloneFile(file);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Descargar
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteStandaloneFile(file.id);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
            
            <div 
              onClick={() => handleViewStandaloneFile(file)}
              className="flex flex-col items-center text-center cursor-pointer"
            >
              <div className="mb-3 mt-4">
                {file.fileType === 'pdf' ? (
                  <FileText className="h-12 w-12 text-red-500 group-hover:text-red-600 transition-colors" />
                ) : file.fileType === 'image' ? (
                  <FileText className="h-12 w-12 text-green-500 group-hover:text-green-600 transition-colors" />
                ) : (
                  <FileText className="h-12 w-12 text-gray-500 group-hover:text-gray-600 transition-colors" />
                )}
              </div>
              <h3 className="text-sm font-medium text-gray-900 mb-1 truncate w-full">
                {file.name}
              </h3>
              <p className="text-xs text-gray-500 mb-1">{file.size}</p>
              <p className="text-xs text-gray-400">{file.modified}</p>
            </div>
          </div>
        ))}

          </div>
        )}
        
        {/* Vista Lista */}
        {viewMode === 'list' && (
          <div className="bg-white rounded-lg border border-gray-200">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Tipo</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Tamaño</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Modificado</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sortedFolders.map((folder) => (
                  <tr key={folder.id} className="hover:bg-gray-50 cursor-pointer">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <FolderOpen className="h-5 w-5 text-blue-500" />
                        <span className="text-sm font-medium text-gray-900">{folder.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">Carpeta</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{folder.size}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{folder.fechaActualizacion}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openFolder(folder)}
                          className="p-1 hover:bg-blue-50 rounded text-blue-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openPermissionsModal(folder);
                          }}
                          className="p-1 hover:bg-green-50 rounded text-green-600"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                
                {/* Archivos individuales */}
                {archivosVisibles.map((file) => (
                  <tr key={file.id} className="hover:bg-gray-50 cursor-pointer">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(file.id)}
                          onChange={() => toggleSelectItem(file.id)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <FileText className="h-5 w-5 text-red-500" />
                        <span className="text-sm font-medium text-gray-900">{file.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {(file.extension || '').replace('.', '').toUpperCase() || 'Archivo'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{file.size}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{file.modified}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleViewStandaloneFile(file)}
                          className="p-1 hover:bg-blue-50 rounded text-blue-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDownloadStandaloneFile(file)}
                          className="p-1 hover:bg-green-50 rounded text-green-600"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  // ==================== MONITOREO DE CONEXION ====================
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setError(null);
      console.log('Conexion restaurada');
    };

    const handleOffline = () => {
      setIsOnline(false);
      setError('Sin conexion a internet. Por favor verifica tu red.');
      console.log('Conexion perdida');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ==================== MONITOREO DE CONEXION ====================
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setError(null);
      setShowError404(false);
      console.log('Conexion restaurada');
    };

    const handleOffline = () => {
      setIsOnline(false);
      setError('Sin conexion a internet. Por favor verifica tu red.');
      setShowError404(true);
      console.log('Conexion perdida');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Mostrar pagina 404 si hay error o sin conexion
  if (showError404 || !isOnline) {
    return (
      <Error404
        onRedirect={() => {
          setShowError404(false);
          setError(null);
          window.location.reload();
        }}
      />
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        {/* Main Content */}
        <main className="flex-1 overflow-auto p-6 bg-gray-50">
          {/* Estado de carga y error de la API */}
          {(cargando || hayErrorCarga) && (
            <div
              className={`mb-6 rounded-lg border p-4 flex items-center justify-between ${
                hayErrorCarga ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'
              }`}
            >
              <div className="flex items-center gap-3 text-sm">
                {hayErrorCarga ? (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                ) : (
                  <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                )}
                <span className={hayErrorCarga ? 'text-red-700' : 'text-gray-700'}>
                  {hayErrorCarga
                    ? mensajeErrorCarga
                    : 'Cargando carpetas, archivos y documentos de trámite…'}
                </span>
              </div>
              {hayErrorCarga && (
                <button
                  onClick={reintentarCarga}
                  className="flex items-center gap-2 px-4 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-100 transition-colors text-sm"
                >
                  <RefreshCw className="h-4 w-4" />
                  Reintentar
                </button>
              )}
            </div>
          )}

          {/* Progreso de la subida en curso */}
          {subida && (
            <div className="mb-6 bg-white border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-sm text-blue-700 mb-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Subiendo archivo… {subida.porcentaje ?? 0}%
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{ width: `${subida.porcentaje ?? 0}%` }}
                />
              </div>
            </div>
          )}

          {/* Header Section - Diseño Mis Archivos */}
          {currentView === 'folders' && (
            <div>
              {/* Título y botones principales */}
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                    <ArrowLeft className="h-5 w-5 text-gray-600" />
                  </button>
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">
                      Trámites Notariales
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                      Gestiona tus documentos y archivos de forma segura
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => standaloneFileInputRef.current?.click()}
                    disabled={subirArchivos.isPending}
                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Upload className="h-4 w-4" />
                    Subir Archivo
                  </button>
                  {/* Input oculto para subir archivos sueltos */}
                  <input
                    ref={standaloneFileInputRef}
                    type="file"
                    multiple
                    onChange={handleStandaloneFileSelect}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.pptx,.txt"
                  />
                  {/* Input oculto para subir archivos (original) */}
                  <input
                    ref={uploadFileInputRef}
                    type="file"
                    multiple
                    accept="*/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button 
                    onClick={handleNewFolderClick}
                    className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-medium transition-colors bg-white"
                  >
                    <FolderPlus className="h-4 w-4" />
                    Nueva Carpeta
                  </button>
                  <a
                    href="/control-expedientes"
                    className="flex items-center gap-2 px-4 py-2.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-lg font-medium transition-colors"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Control de Expedientes
                  </a>
                </div>
              </div>

              {/* Tarjetas de estadísticas */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                {/* Total Archivos */}
                <div className="bg-white rounded-lg border-l-4 border-blue-500 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Total Archivos</p>
                      <p className="text-2xl font-bold text-blue-600">{calculateTotalFiles()}</p>
                    </div>
                    <div className="p-2.5 bg-blue-50 rounded-lg">
                      <FileText className="h-6 w-6 text-blue-600" />
                    </div>
                  </div>
                </div>

                {/* Carpetas */}
                <div className="bg-white rounded-lg border-l-4 border-green-500 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Carpetas</p>
                      <p className="text-2xl font-bold text-green-600">{totalCarpetas}</p>
                    </div>
                    <div className="p-2.5 bg-green-50 rounded-lg">
                      <FolderOpen className="h-6 w-6 text-green-600" />
                    </div>
                  </div>
                </div>

                {/* Compartidos */}
                <div className="bg-white rounded-lg border-l-4 border-purple-500 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Compartidos</p>
                      <p className="text-2xl font-bold text-purple-600">{calculateSharedFolders()}</p>
                    </div>
                    <div className="p-2.5 bg-purple-50 rounded-lg">
                      <Users className="h-6 w-6 text-purple-600" />
                    </div>
                  </div>
                </div>

                {/* Almacenamiento */}
                <div className="bg-white rounded-lg border-l-4 border-orange-500 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Almacenamiento</p>
                      <p className="text-2xl font-bold text-orange-600">{calculateStorageUsed()} GB</p>
                    </div>
                    <div className="p-2.5 bg-orange-50 rounded-lg">
                      <TrendingUp className="h-6 w-6 text-orange-600" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Pestañas de navegación */}
              <div className="flex items-center gap-8 mb-6 border-b border-gray-200 bg-white px-4">
                <button 
                  onClick={() => setActiveTab('mis-archivos')}
                  className={`flex items-center gap-2 px-2 py-3 border-b-2 font-medium text-sm -mb-px transition-colors ${
                    activeTab === 'mis-archivos' 
                      ? 'border-blue-600 text-blue-600' 
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <FolderOpen className="h-4 w-4" />
                  Mis Archivos
                </button>
                <button 
                  onClick={() => setActiveTab('compartidos')}
                  className={`flex items-center gap-2 px-2 py-3 border-b-2 font-medium text-sm -mb-px transition-colors ${
                    activeTab === 'compartidos' 
                      ? 'border-blue-600 text-blue-600' 
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Share2 className="h-4 w-4" />
                  Compartidos
                </button>
                <button 
                  onClick={() => setActiveTab('recientes')}
                  className={`flex items-center gap-2 px-2 py-3 border-b-2 font-medium text-sm -mb-px transition-colors ${
                    activeTab === 'recientes' 
                      ? 'border-blue-600 text-blue-600' 
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  Recientes
                </button>
              </div>

              {/* Toolbar completa */}
              <div className="flex items-center justify-between mb-4 bg-white rounded-lg border border-gray-200 p-2">
                <div className="flex items-center gap-1">
                  <button 
                    onClick={handleNewFolderClick}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Nuevo</span>
                  </button>
                  <button 
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                  >
                    <Copy className="h-4 w-4" />
                    <span>Copiar</span>
                  </button>
                  <button 
                    onClick={handlePaste}
                    disabled={pegarElementos.isPending}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Clipboard className="h-4 w-4" />
                    <span>Pegar</span>
                  </button>
                  <button 
                    onClick={handleRename}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                  >
                    <Edit className="h-4 w-4" />
                    <span>Renombrar</span>
                  </button>
                  <button 
                    onClick={handleShare}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Compartir</span>
                  </button>
                  <button 
                    onClick={handleMove}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                  >
                    <Move className="h-4 w-4" />
                    <span>Mover</span>
                  </button>
                  <button 
                    onClick={handleDelete}
                    className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-red-600 transition-colors text-sm"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Eliminar</span>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {/* Botón Ordenar con menú desplegable */}
                  <div className="relative">
                    <button 
                      onClick={() => setShowSortMenu(!showSortMenu)}
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                    >
                      <SortAsc className="h-4 w-4" />
                      <span>Ordenar</span>
                    </button>
                    {showSortMenu && (
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                        <button
                          onClick={() => { setSortBy('name-asc'); setShowSortMenu(false); }}
                          className={`w-full text-left px-4 py-2 hover:bg-gray-50 text-sm ${
                            sortBy === 'name-asc' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                          }`}
                        >
                          Nombre (A-Z)
                        </button>
                        <button
                          onClick={() => { setSortBy('name-desc'); setShowSortMenu(false); }}
                          className={`w-full text-left px-4 py-2 hover:bg-gray-50 text-sm ${
                            sortBy === 'name-desc' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                          }`}
                        >
                          Nombre (Z-A)
                        </button>
                        <button
                          onClick={() => { setSortBy('date-desc'); setShowSortMenu(false); }}
                          className={`w-full text-left px-4 py-2 hover:bg-gray-50 text-sm ${
                            sortBy === 'date-desc' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                          }`}
                        >
                          Fecha (Más reciente)
                        </button>
                        <button
                          onClick={() => { setSortBy('date-asc'); setShowSortMenu(false); }}
                          className={`w-full text-left px-4 py-2 hover:bg-gray-50 text-sm ${
                            sortBy === 'date-asc' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                          }`}
                        >
                          Fecha (Más antigua)
                        </button>
                      </div>
                    )}
                  </div>
                  {/* Botón Vista Iconos */}
                  <button 
                    onClick={() => setViewMode('grid')}
                    className={`p-2 hover:bg-gray-100 rounded-md transition-colors ${
                      viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                    }`}
                  >
                    <Grid className="h-4 w-4" />
                  </button>
                  {/* Botón Vista Lista */}
                  <button 
                    onClick={() => setViewMode('list')}
                    className={`p-2 hover:bg-gray-100 rounded-md transition-colors ${
                      viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-700'
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Barra de búsqueda */}
              <div className="mb-6">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar archivos y carpetas..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-11 pr-12 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-sm"
                  />
                  <button className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 hover:bg-gray-100 rounded">
                    <Filter className="h-4 w-4 text-gray-400" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Contenido principal */}
          {currentView === 'folders' && activeTab === 'mis-archivos' && renderFoldersView()}
          {currentView === 'folders' && activeTab === 'compartidos' && renderSharedView()}
          {currentView === 'folders' && activeTab === 'recientes' && renderRecentView()}
          {currentView === 'folder-detail' &&
            (selectedFolder?.subfolders?.length
              ? renderFolderDetailWithSubfolders()
              : renderDocumentGrid())}
          {currentView === 'subfolder-detail' && renderSubfolderDetail()}
        </main>

        {/* Footer */}
        <Footer />
      </div>

      {/* Modales */}
      {renderDocumentModal()}
      {renderAlertaSinAcceso()}
      <MassUploadModal />
      <PermissionsModal />
      <CreateMainFolderModal />
      <CreateSubfolderModal />
      <SubfolderModal />
      <ProgressModal />
      <AddUserModal />
      <StandaloneFilePreviewModal />
      <ModalDocumentoVencido
        documentos={avisoVencidos?.documentos || []}
        contexto={avisoVencidos?.contexto}
        onCerrar={() => setAvisoVencidos(null)}
      />
      {renderMoveModal()}
      {renderDeleteModal()}
      {renderRenameModal()}
    </div>
  );
};

export default TramitesNotariales;
