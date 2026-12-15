import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import {
  Search,
  Upload,
  FolderPlus,
  MoreVertical,
  Download,
  Share2,
  Trash2,
  Eye,
  Edit,
  FileText,
  ImageIcon,
  File,
  Folder,
  Clock,
  User,
  Grid3x3,
  List,
  Filter,
  ArrowUpDown,
  Calendar,
  Users,
  FileCheck,
  FolderOpen,
  TrendingUp,
  ChevronLeft,
  Scissors,
  Copy,
  Clipboard,
  Move,
  X,
  Check,
  Plus,
  UserPlus,
  ChevronDown,
  CheckCircle,
  Printer,
  Loader2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Building2,
  UserRound,
  History,
  FolderInput,
} from 'lucide-react';
import {
  useActividad,
  useArchivoHistorial,
  useArchivos,
  useArbolCarpetas,
  useCarpetas,
  useComparticionesEnviadas,
  useComparticionesRecibidas,
  useDashboardResumen,
  useDirectorio,
} from '../../hooks/queries';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import {
  adaptArchivo,
  adaptCarpeta,
  adaptComparticion,
  adaptDirectorio,
} from '../../apis/adapters';
import { archivosService, carpetasService, guardarBlob } from '../../apis/services/archivos';
import { comparticionesService } from '../../apis/services/comparticiones';
import { useSession } from '../../context/SessionContext';
import {
  capitalizar,
  fechaRelativa,
  formatearFechaHora,
  normalizarTexto,
} from '../../utils/format';

/**
 * Módulo central de gestión documental.
 *
 * Toda la información (archivos, carpetas, comparticiones, directorio y bitácora)
 * viene de la API a través de los hooks de consulta. No hay datos de ejemplo ni
 * guardados simulados: cada acción llama a su servicio y el backend aplica RBAC
 * y ACL. Tras cada mutación se invalidan las claves afectadas.
 */

// Claves raíz: `queryKeys.archivos({})` es ['archivos', {}]; quitar el filtro deja
// el prefijo que invalida todas las variantes (raíz y cualquier carpetaId).
const PREFIJO_ARCHIVOS = queryKeys.archivos({}).slice(0, 1);
const PREFIJO_CARPETAS = queryKeys.carpetas({}).slice(0, 1);
const FILTROS_RAIZ = {};

const OPCIONES_PERMISO = [
  { value: 'ver', label: 'Ver' },
  { value: 'leer', label: 'Leer' },
  { value: 'editar', label: 'Editar' },
  { value: 'compartir', label: 'Compartir' },
];

const OPCIONES_VENCIMIENTO = [
  { value: '24h', label: '24 horas' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'none', label: 'Sin vencimiento' },
];

const HORAS_VENCIMIENTO = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 };

/** Convierte la opción del selector en un ISO con fecha y hora (o null). */
const calcularFechaExpiracion = (opcion) => {
  const horas = HORAS_VENCIMIENTO[opcion];
  if (!horas) return null;
  const fecha = new Date(Date.now() + horas * 60 * 60 * 1000);
  fecha.setSeconds(0, 0);
  return fecha.toISOString();
};

/** Opción del selector que corresponde a una fecha de vencimiento guardada. */
const opcionDeVencimiento = (iso) => {
  if (!iso) return 'none';
  const restante = new Date(iso).getTime() - Date.now();
  if (restante <= 0) return 'expirada';
  if (restante <= HORAS_VENCIMIENTO['24h'] * 3600 * 1000) return '24h';
  if (restante <= HORAS_VENCIMIENTO['7d'] * 3600 * 1000) return '7d';
  return '30d';
};

/** Identificador único de un elemento de la vista (archivos y carpetas son tablas distintas). */
const claveItem = (item) =>
  `${item.type === 'folder' ? 'carpeta' : 'archivo'}:${item.id}`;

const tipoRecursoDe = (item) => (item?.type === 'folder' ? 'carpeta' : 'archivo');

const extensionDe = (nombre = '') => {
  const partes = String(nombre).toLowerCase().split('.');
  return partes.length > 1 ? partes.pop() : '';
};

const esVistaPrevia = (nombre) =>
  ['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf'].includes(extensionDe(nombre));

const tamanoLegible = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Filtro por tipo de elemento (se aplica sobre la página cargada). */
const FILTROS_TIPO = [
  { value: 'todos', label: 'Todos' },
  { value: 'carpetas', label: 'Solo carpetas' },
  { value: 'archivos', label: 'Solo archivos' },
  { value: 'pdf', label: 'PDF' },
  { value: 'imagenes', label: 'Imágenes' },
  { value: 'documentos', label: 'Word y Excel' },
  { value: 'otros', label: 'Otros' },
];

/** Criterios de ordenamiento del listado. */
const ORDENES = [
  { value: 'fecha-desc', label: 'Más recientes' },
  { value: 'fecha-asc', label: 'Más antiguos' },
  { value: 'nombre-asc', label: 'Nombre (A-Z)' },
  { value: 'nombre-desc', label: 'Nombre (Z-A)' },
  { value: 'tamano-desc', label: 'Tamaño (mayor primero)' },
];

const ITEMS_POR_PAGINA = 12;

/** Límites que aplica el backend (appsettings: Archivos:TamanoMaximoMB). */
const EXTENSIONES_PERMITIDAS = ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg'];
const TAMANO_MAXIMO_MB = 25;

const extensionNormalizada = (item) =>
  String(item?.extension || extensionDe(item?.nombre || item?.name || ''))
    .replace(/^\./, '')
    .toLowerCase();

const cumpleFiltroTipo = (item, filtro) => {
  const esCarpeta = item.type === 'folder';
  const ext = extensionNormalizada(item);
  switch (filtro) {
    case 'carpetas':
      return esCarpeta;
    case 'archivos':
      return !esCarpeta;
    case 'pdf':
      return !esCarpeta && ext === 'pdf';
    case 'imagenes':
      return !esCarpeta && ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext);
    case 'documentos':
      return !esCarpeta && ['doc', 'docx', 'xls', 'xlsx', 'pptx', 'ppt'].includes(ext);
    case 'otros':
      return (
        !esCarpeta &&
        !['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'pptx', 'ppt'].includes(ext)
      );
    default:
      return true;
  }
};

const fechaElemento = (item) => {
  const valor = item.fechaModificacionISO || item.fechaCreacionISO;
  const fecha = valor ? new Date(valor).getTime() : 0;
  return Number.isFinite(fecha) ? fecha : 0;
};

/** Ordena el listado dejando primero las carpetas. */
const ordenarElementos = (lista, criterio) => {
  const porNombre = (a, b) =>
    String(a.nombre || a.name || '').localeCompare(String(b.nombre || b.name || ''), 'es', {
      sensitivity: 'base',
    });

  const comparador = {
    'nombre-asc': porNombre,
    'nombre-desc': (a, b) => porNombre(b, a),
    'fecha-desc': (a, b) => fechaElemento(b) - fechaElemento(a),
    'fecha-asc': (a, b) => fechaElemento(a) - fechaElemento(b),
    'tamano-desc': (a, b) => (b.tamano || 0) - (a.tamano || 0),
  }[criterio] || (() => 0);

  return [...lista].sort((a, b) => {
    const aCarpeta = a.type === 'folder' ? 0 : 1;
    const bCarpeta = b.type === 'folder' ? 0 : 1;
    if (aCarpeta !== bCarpeta) return aCarpeta - bCarpeta;
    return comparador(a, b);
  });
};

/** Separa los archivos válidos de los rechazados por extensión o tamaño. */
const validarArchivosParaSubir = (archivos) => {
  const validos = [];
  const rechazados = [];
  archivos.forEach((archivo) => {
    const ext = extensionDe(archivo.name);
    if (!EXTENSIONES_PERMITIDAS.includes(ext)) {
      rechazados.push(`${archivo.name} (extensión no permitida)`);
      return;
    }
    if (archivo.size > TAMANO_MAXIMO_MB * 1024 * 1024) {
      rechazados.push(`${archivo.name} (supera ${TAMANO_MAXIMO_MB} MB)`);
      return;
    }
    validos.push(archivo);
  });
  return { validos, rechazados };
};

/** Tarjeta visual distinta para carpetas de persona moral, física o genéricas. */
const estiloCarpeta = (item) => {
  const tipo = String(item?.tipoPersona || '').toLowerCase();
  if (tipo === 'moral') {
    return {
      etiqueta: 'Persona moral',
      Icono: Building2,
      icono: 'text-violet-600',
      fondo: 'from-violet-50 to-purple-50',
      badge: 'bg-violet-100 text-violet-700 border-violet-200',
      borde: 'border-l-violet-500',
    };
  }
  if (tipo === 'fisica') {
    return {
      etiqueta: 'Persona física',
      Icono: UserRound,
      icono: 'text-teal-600',
      fondo: 'from-teal-50 to-cyan-50',
      badge: 'bg-teal-100 text-teal-700 border-teal-200',
      borde: 'border-l-teal-500',
    };
  }
  return {
    etiqueta: 'Carpeta',
    Icono: Folder,
    icono: 'text-blue-500',
    fondo: 'from-blue-50 to-cyan-50',
    badge: 'bg-gray-100 text-gray-600 border-gray-200',
    borde: 'border-l-blue-500',
  };
};

const useDebounce = (valor, ms = 300) => {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setRetrasado(valor), ms);
    return () => clearTimeout(temporizador);
  }, [valor, ms]);
  return retrasado;
};

// ── Primitivas visuales ─────────────────────────────────────────────────────
// Viven fuera del componente para que su identidad sea estable: si se declararan
// dentro, React las trataría como tipos nuevos en cada render y los inputs
// perderían el foco en cada pulsación.

const Card = ({ children, className = '', ...props }) => (
  <div className={`bg-white rounded-lg border shadow-sm ${className}`} {...props}>
    {children}
  </div>
);

const Button = ({ children, className = '', variant = 'default', size = 'default', onClick, disabled = false, ...props }) => {
  const baseClasses = 'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background';

  const variants = {
    default: 'bg-blue-600 text-white hover:bg-blue-700',
    ghost: 'hover:bg-gray-100 hover:text-gray-900',
    outline: 'border border-gray-300 bg-white hover:bg-gray-50',
    secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200',
  };

  const sizes = {
    default: 'h-10 py-2 px-4',
    sm: 'h-8 px-3 text-xs',
    icon: 'h-10 w-10',
  };

  return (
    <button
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};

const Input = React.memo(({ className = '', value, onChange, onKeyDown, onBlur, inputRef, ...props }) => (
  <input
    ref={inputRef}
    className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    value={value}
    onChange={onChange}
    onKeyDown={onKeyDown}
    onBlur={onBlur}
    autoComplete="off"
    spellCheck="false"
    {...props}
  />
));

const Badge = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-blue-100 text-blue-800',
    outline: 'border border-gray-300 text-gray-700',
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const Tabs = ({ children, className = '' }) => <div className={className}>{children}</div>;

const TabsList = ({ children, className = '' }) => (
  <div className={`inline-flex h-10 items-center justify-center rounded-md p-1 bg-gray-100 ${className}`}>
    {children}
  </div>
);

const TabsTrigger = ({ children, value, active, onSelect, className = '' }) => (
  <button
    className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
      active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
    } ${className}`}
    onClick={() => onSelect?.(value)}
  >
    {children}
  </button>
);

const TabsContent = ({ children, value, active, className = '' }) => {
  if (active !== value) return null;
  return (
    <div className={`mt-2 ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${className}`}>
      {children}
    </div>
  );
};

const Dialog = ({ children, open, onOpenChange }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => onOpenChange(false)} />
      <div className="relative bg-white rounded-lg shadow-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-hidden">
        {children}
      </div>
    </div>
  );
};

const DialogContent = ({ children, className = '' }) => (
  <div className={`flex flex-col h-full ${className}`}>{children}</div>
);

const DialogHeader = ({ children }) => (
  <div className="px-4 py-3 border-b border-gray-200 flex-shrink-0">{children}</div>
);

const DialogTitle = ({ children }) => (
  <h2 className="text-lg font-semibold flex items-center gap-2">{children}</h2>
);

const DialogFooter = ({ children }) => (
  <div className="px-4 py-3 border-t border-gray-200 flex justify-end gap-2 flex-shrink-0">
    {children}
  </div>
);

/** Bloque de carga/error reutilizado en las pestañas. */
const EstadoConsulta = ({ cargando, error, onReintentar, mensajeCarga = 'Cargando…', mensajeError = 'No se pudo cargar la información' }) => {
  if (cargando) {
    return (
      <Card className="p-10 flex flex-col items-center justify-center text-gray-600">
        <Loader2 className="h-6 w-6 animate-spin mb-2" />
        <span className="text-sm">{mensajeCarga}</span>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-5 border-red-200 bg-red-50">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-medium">{mensajeError}</p>
            <p className="text-sm">{error?.message || 'Intenta de nuevo.'}</p>
          </div>
          <Button variant="outline" onClick={() => onReintentar?.()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Reintentar
          </Button>
        </div>
      </Card>
    );
  }

  return null;
};

const INDICADORES_PERMISO = [
  { key: 'ver', label: 'Ver', icon: Eye, color: 'bg-blue-50', texto: 'text-blue-600' },
  { key: 'modificar', label: 'Modificar', icon: Edit, color: 'bg-green-50', texto: 'text-green-600' },
  { key: 'eliminar', label: 'Eliminar', icon: Trash2, color: 'bg-red-50', texto: 'text-red-600' },
  { key: 'imprimir', label: 'Imprimir', icon: Printer, color: 'bg-purple-50', texto: 'text-purple-600' },
];

const MisArchivos = () => {
  const navigate = useNavigate();
  const { hasPermiso, esAdministrador } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  // REF PARA EL INPUT
  const folderNameInputRef = useRef(null);

  // Todo usuario con el permiso 'compartidos' ve la pestaña "Compartidos": ahí están
  // los archivos y carpetas que otros le compartieron (por ejemplo las carpetas que
  // Heidi comparte con Fabiola y Omar). Sus propios archivos siguen en "Mis Archivos".
  const puedeVerCompartidos = esAdministrador || hasPermiso('compartidos');
  const [activeTab, setActiveTab] = useState(
    tabParam === 'compartidos' && !puedeVerCompartidos ? 'mis-archivos' : tabParam || 'mis-archivos'
  );
  const [viewMode, setViewMode] = useState('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [orden, setOrden] = useState('fecha-desc');
  const [pagina, setPagina] = useState(1);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const successTimer = useRef(null);

  // Estados para funcionalidades de botones
  const [selectedItems, setSelectedItems] = useState([]);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemToRename, setItemToRename] = useState(null);
  const [newItemName, setNewItemName] = useState('');
  const [moveDestination, setMoveDestination] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [moviendo, setMoviendo] = useState(false);
  const [pegando, setPegando] = useState(false);
  const [corte, setCorte] = useState([]);

  // Estados para gestión de permisos
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  // Compartir rápido (un usuario)
  const [shareUserId, setShareUserId] = useState(null);
  const [sharePermiso, setSharePermiso] = useState('leer');
  const [shareVencimiento, setShareVencimiento] = useState('none');
  const [shareBusqueda, setShareBusqueda] = useState('');

  // Agregar usuario desde el modal de permisos
  const [modalUserId, setModalUserId] = useState(null);
  const [modalPermiso, setModalPermiso] = useState('leer');
  const [modalVencimiento, setModalVencimiento] = useState('none');
  const [modalBusqueda, setModalBusqueda] = useState('');

  // Estado para modal de vista previa
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [cargandoPreview, setCargandoPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [descargando, setDescargando] = useState(false);

  // Estado para subir archivos
  const [filesToUpload, setFilesToUpload] = useState([]);
  const [uploadTargetFolderId, setUploadTargetFolderId] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingIndex, setUploadingIndex] = useState(-1);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Estado para drag and drop
  const [isDragging, setIsDragging] = useState(false);

  // Navegación de carpetas con ids reales
  const [currentFolderId, setCurrentFolderId] = useState(null);

  // Estados para el modal de nueva carpeta
  const [folderName, setFolderName] = useState('');
  const [folderTipoPersona, setFolderTipoPersona] = useState('');
  const [folderPermissions, setFolderPermissions] = useState({
    ver: true,
    leer: true,
    crear: false,
    modificar: false,
    eliminar: false,
    exportar: false,
  });
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [showUsersList, setShowUsersList] = useState(false);
  const [busquedaUsuariosCarpeta, setBusquedaUsuariosCarpeta] = useState('');

  // ── Consultas ─────────────────────────────────────────────────────────────
  const busquedaDirectorio = useDebounce(shareBusqueda);
  const busquedaDirectorioModal = useDebounce(modalBusqueda);
  const busquedaUsuariosCarpetaDebounce = useDebounce(busquedaUsuariosCarpeta);

  const {
    data: archivosTodosDto = [],
    isLoading: cargandoTodos,
    isError: errorTodos,
    error: errorTodosObj,
    refetch: recargarTodos,
  } = useArchivos(FILTROS_RAIZ);

  const filtrosCarpetaArchivos = useMemo(
    () => (currentFolderId ? { carpetaId: currentFolderId } : FILTROS_RAIZ),
    [currentFolderId]
  );
  const {
    data: archivosCarpetaDto = [],
    isLoading: cargandoArchivos,
    isError: errorArchivos,
    error: errorArchivosObj,
    refetch: recargarArchivos,
  } = useArchivos(filtrosCarpetaArchivos);

  const filtrosCarpetaPadre = useMemo(
    () => (currentFolderId ? { carpetaPadreId: currentFolderId } : FILTROS_RAIZ),
    [currentFolderId]
  );
  const {
    data: carpetasDto = [],
    isLoading: cargandoCarpetas,
    isError: errorCarpetas,
    error: errorCarpetasObj,
    refetch: recargarCarpetas,
  } = useCarpetas(filtrosCarpetaPadre);

  const {
    data: arbolDto = [],
    isLoading: cargandoArbol,
    isError: errorArbol,
    error: errorArbolObj,
    refetch: recargarArbol,
  } = useArbolCarpetas();

  const {
    data: enviadasDto = [],
    isLoading: cargandoEnviadas,
    isError: errorEnviadas,
    error: errorEnviadasObj,
    refetch: recargarEnviadas,
  } = useComparticionesEnviadas();

  const {
    data: recibidasDto = [],
    isLoading: cargandoRecibidas,
    isError: errorRecibidas,
    error: errorRecibidasObj,
    refetch: recargarRecibidas,
  } = useComparticionesRecibidas();

  const {
    data: actividadDto = [],
    isLoading: cargandoActividad,
    isError: errorActividad,
    error: errorActividadObj,
    refetch: recargarActividad,
  } = useActividad(15);

  const {
    data: directorioDto = [],
    isLoading: cargandoDirectorio,
    isError: errorDirectorio,
    refetch: recargarDirectorio,
  } = useDirectorio(busquedaDirectorio);

  const {
    data: directorioModalDto = [],
    isLoading: cargandoDirectorioModal,
    isError: errorDirectorioModal,
    refetch: recargarDirectorioModal,
  } = useDirectorio(busquedaDirectorioModal);

  const {
    data: directorioCarpetaDto = [],
    isLoading: cargandoDirectorioCarpeta,
    isError: errorDirectorioCarpeta,
    refetch: recargarDirectorioCarpeta,
  } = useDirectorio(busquedaUsuariosCarpetaDebounce);

  const { data: resumen } = useDashboardResumen();

  // Búsqueda global en la API (desde 2 caracteres). Se usa la misma clave de
  // caché que useArchivos/useCarpetas para que las mutaciones la invaliden.
  const busqueda = useDebounce(searchQuery.trim(), 350);
  const busquedaActiva = busqueda.length >= 2;
  const {
    data: busquedaArchivosDto = [],
    isFetching: buscandoArchivos,
    isError: errorBusquedaArchivos,
    error: errorBusquedaArchivosObj,
    refetch: recargarBusquedaArchivos,
  } = useQuery({
    queryKey: ['archivos', { buscar: busqueda, incluirCompartidos: false }],
    // Mis Archivos muestra únicamente lo propio: lo compartido desde Trámites aparece
    // en Banca Primer Piso o Segundo Piso según el nivel del usuario.
    queryFn: () => archivosService.listar({ buscar: busqueda, incluirCompartidos: false }),
    enabled: busquedaActiva,
    placeholderData: keepPreviousData,
  });
  const {
    data: busquedaCarpetasDto = [],
    isFetching: buscandoCarpetas,
    isError: errorBusquedaCarpetas,
    error: errorBusquedaCarpetasObj,
    refetch: recargarBusquedaCarpetas,
  } = useQuery({
    queryKey: ['carpetas', { buscar: busqueda }],
    queryFn: () => carpetasService.listar({ buscar: busqueda }),
    enabled: busquedaActiva,
    placeholderData: keepPreviousData,
  });

  const historialArchivoId = previewFile && previewFile.type !== 'folder' ? previewFile.id : null;
  const {
    data: historialDto = [],
    isLoading: cargandoHistorial,
    isError: errorHistorial,
    refetch: recargarHistorial,
  } = useArchivoHistorial(historialArchivoId);

  // ── Mutaciones ────────────────────────────────────────────────────────────
  const crearCarpeta = useApiMutation((payload) => carpetasService.crear(payload), {
    invalidate: [PREFIJO_CARPETAS, PREFIJO_ARCHIVOS],
  });
  const renombrarArchivo = useApiMutation(({ id, nombre }) => archivosService.renombrar(id, nombre), {
    invalidate: [PREFIJO_ARCHIVOS],
  });
  const renombrarCarpeta = useApiMutation(({ id, nombre }) => carpetasService.renombrar(id, nombre), {
    invalidate: [PREFIJO_CARPETAS],
  });
  const moverArchivo = useApiMutation(
    ({ id, nombre, carpetaId }) => archivosService.mover(id, nombre, carpetaId),
    { invalidate: [PREFIJO_ARCHIVOS, PREFIJO_CARPETAS] }
  );
  const moverCarpeta = useApiMutation(
    ({ id, nombre, carpetaPadreId }) => carpetasService.mover(id, nombre, carpetaPadreId),
    { invalidate: [PREFIJO_CARPETAS] }
  );
  const eliminarArchivo = useApiMutation((id) => archivosService.eliminar(id), {
    invalidate: [PREFIJO_ARCHIVOS, PREFIJO_CARPETAS],
  });
  const eliminarCarpeta = useApiMutation((id) => carpetasService.eliminar(id), {
    invalidate: [PREFIJO_CARPETAS],
  });
  const subirArchivo = useApiMutation(
    ({ archivo, carpetaId, onProgress }) =>
      archivosService.subir(archivo, {
        carpetaId,
        moduloOrigen: 'mis_archivos',
        onProgress,
      }),
    { invalidate: [PREFIJO_ARCHIVOS, PREFIJO_CARPETAS] }
  );
  const crearComparticion = useApiMutation((payload) => comparticionesService.crear(payload), {
    invalidate: [queryKeys.enviadas, queryKeys.recibidas, PREFIJO_ARCHIVOS, PREFIJO_CARPETAS],
  });
  const actualizarComparticion = useApiMutation(
    ({ id, permiso, fechaExpiracion }) => comparticionesService.actualizar(id, { permiso, fechaExpiracion }),
    { invalidate: [queryKeys.enviadas, queryKeys.recibidas, PREFIJO_ARCHIVOS, PREFIJO_CARPETAS] }
  );
  const revocarComparticion = useApiMutation((id) => comparticionesService.revocar(id), {
    invalidate: [queryKeys.enviadas, queryKeys.recibidas, PREFIJO_ARCHIVOS, PREFIJO_CARPETAS],
  });

  // ── Datos derivados ───────────────────────────────────────────────────────
  const mapearCarpeta = useCallback((dto, indice) => {
    const base = adaptCarpeta(dto, indice);
    return {
      ...base,
      name: base.nombre,
      modified: fechaRelativa(dto.fechaModificacion),
      fechaCreacion: formatearFechaHora(dto.fechaCreacion),
      fechaModificacionISO: dto.fechaModificacion ?? null,
      fechaCreacionISO: dto.fechaCreacion ?? null,
      owner: base.esPropietario ? 'Yo' : '',
      size: base.tamano > 0 ? base.tamanoLegible : undefined,
    };
  }, []);

  const mapearArchivo = useCallback((dto) => ({
    ...adaptArchivo(dto),
    fechaModificacionISO: dto?.fechaModificacion ?? null,
    fechaCreacionISO: dto?.fechaCreacion ?? null,
  }), []);

  const archivosTodos = useMemo(
    () => (Array.isArray(archivosTodosDto) ? archivosTodosDto : []).map(mapearArchivo),
    [archivosTodosDto, mapearArchivo]
  );

  const archivosCarpeta = useMemo(
    () => (Array.isArray(archivosCarpetaDto) ? archivosCarpetaDto : []).map(mapearArchivo),
    [archivosCarpetaDto, mapearArchivo]
  );

  const archivosBusqueda = useMemo(
    () => (Array.isArray(busquedaArchivosDto) ? busquedaArchivosDto : []).map(mapearArchivo),
    [busquedaArchivosDto, mapearArchivo]
  );

  const carpetasBusqueda = useMemo(
    () => (Array.isArray(busquedaCarpetasDto) ? busquedaCarpetasDto : []).map(mapearCarpeta),
    [busquedaCarpetasDto, mapearCarpeta]
  );

  const carpetasConsulta = useMemo(
    () => (Array.isArray(carpetasDto) ? carpetasDto : []).map(mapearCarpeta),
    [carpetasDto, mapearCarpeta]
  );

  const carpetasArbol = useMemo(
    () => (Array.isArray(arbolDto) ? arbolDto : []).map(mapearCarpeta),
    [arbolDto, mapearCarpeta]
  );

  /** Índice id → carpeta con todo el árbol visible (rutas y selector de destino). */
  const mapaCarpetas = useMemo(() => {
    const mapa = new Map();
    const recorrer = (nodo) => {
      mapa.set(nodo.id, nodo);
      (nodo.subcarpetas || []).forEach(recorrer);
    };
    carpetasArbol.forEach(recorrer);
    return mapa;
  }, [carpetasArbol]);

  const currentFolder = currentFolderId ? mapaCarpetas.get(currentFolderId) : null;

  const folderPath = useMemo(() => {
    const ruta = [];
    let nodo = currentFolderId ? mapaCarpetas.get(currentFolderId) : null;
    let guarda = 0;
    while (nodo && guarda < 100) {
      ruta.unshift({ id: nodo.id, nombre: nodo.nombre });
      nodo = nodo.carpetaPadreId ? mapaCarpetas.get(nodo.carpetaPadreId) : null;
      guarda += 1;
    }
    return ruta;
  }, [currentFolderId, mapaCarpetas]);

  const enviadas = useMemo(
    () => (Array.isArray(enviadasDto) ? enviadasDto : []).map(adaptComparticion),
    [enviadasDto]
  );

  const recibidas = useMemo(
    () => (Array.isArray(recibidasDto) ? recibidasDto : []).map(adaptComparticion),
    [recibidasDto]
  );

  /** id de carpeta/archivo compartido → nombre de quien lo compartió (etiqueta "Compartida por"). */
  const compartidasPor = useMemo(() => {
    const mapa = new Map();
    recibidas.forEach((c) => {
      if (c.recursoId != null && c.nombreUsuarioOrigen) mapa.set(String(c.recursoId), c.nombreUsuarioOrigen);
    });
    return mapa;
  }, [recibidas]);

  const etiquetaCompartida = useCallback(
    (item) => {
      if (!item || item.esPropietario) return '';
      return compartidasPor.get(String(item.id)) || (item.nombrePropietario && item.nombrePropietario !== 'Yo' ? item.nombrePropietario : '');
    },
    [compartidasPor]
  );

  const usuariosDirectorio = useMemo(
    () =>
      (Array.isArray(directorioDto) ? directorioDto : []).map((dto) => {
        const usuario = adaptDirectorio(dto);
        return { ...usuario, role: usuario.rol || 'Usuario' };
      }),
    [directorioDto]
  );

  const usuariosDirectorioModal = useMemo(
    () =>
      (Array.isArray(directorioModalDto) ? directorioModalDto : []).map((dto) => {
        const usuario = adaptDirectorio(dto);
        return { ...usuario, role: usuario.rol || 'Usuario' };
      }),
    [directorioModalDto]
  );

  const usuariosDirectorioCarpeta = useMemo(
    () =>
      (Array.isArray(directorioCarpetaDto) ? directorioCarpetaDto : []).map((dto) => {
        const usuario = adaptDirectorio(dto);
        return { ...usuario, role: usuario.rol || 'Usuario' };
      }),
    [directorioCarpetaDto]
  );

  const actividades = useMemo(
    () =>
      (Array.isArray(actividadDto) ? actividadDto : []).map((item) => ({
        id: item.id,
        user: item.usuario || 'Sistema',
        action: item.titulo || 'Actividad registrada',
        item: item.descripcion || '',
        timestamp: fechaRelativa(item.fecha),
        tipo: item.tipo || 'sistema',
      })),
    [actividadDto]
  );

  const historialArchivo = useMemo(
    () => (Array.isArray(historialDto) ? historialDto : []),
    [historialDto]
  );

  // Elementos de la carpeta actual (raíz = archivos sin carpetaId y carpetas raíz).
  const itemsMostrados = useMemo(() => {
    let base;
    if (busquedaActiva) {
      // Resultados de la API en todas las carpetas visibles.
      base = [...carpetasBusqueda, ...archivosBusqueda];
    } else {
      const terminoLocal = normalizarTexto(searchQuery);
      const archivosBase = currentFolderId
        ? archivosCarpeta
        : archivosTodos.filter((archivo) => !archivo.carpetaId);
      const carpetasBase = currentFolderId
        ? carpetasConsulta
        : carpetasConsulta.filter((carpeta) => !carpeta.carpetaPadreId);
      const lista = [...carpetasBase, ...archivosBase];
      base = terminoLocal
        ? lista.filter((item) => normalizarTexto(item.nombre).includes(terminoLocal))
        : lista;
    }

    const filtrados = base.filter((item) => cumpleFiltroTipo(item, filtroTipo));
    return ordenarElementos(filtrados, orden);
  }, [
    archivosBusqueda,
    archivosCarpeta,
    archivosTodos,
    busquedaActiva,
    carpetasBusqueda,
    carpetasConsulta,
    currentFolderId,
    filtroTipo,
    orden,
    searchQuery,
  ]);

  const totalItems = itemsMostrados.length;
  const totalPaginas = Math.max(1, Math.ceil(totalItems / ITEMS_POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const itemsPagina = itemsMostrados.slice(
    (paginaSegura - 1) * ITEMS_POR_PAGINA,
    paginaSegura * ITEMS_POR_PAGINA
  );

  useEffect(() => {
    setPagina(1);
  }, [currentFolderId, searchQuery, filtroTipo, orden]);

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas);
  }, [pagina, totalPaginas]);

  const cargandoListado = busquedaActiva
    ? buscandoArchivos || buscandoCarpetas
    : currentFolderId
      ? cargandoArchivos || cargandoCarpetas
      : cargandoTodos || cargandoCarpetas;
  const errorListado = busquedaActiva
    ? errorBusquedaArchivos || errorBusquedaCarpetas
    : currentFolderId
      ? errorArchivos || errorCarpetas
      : errorTodos || errorCarpetas;
  const errorListadoObj = busquedaActiva
    ? errorBusquedaArchivosObj || errorBusquedaCarpetasObj
    : currentFolderId
      ? errorArchivosObj || errorCarpetasObj
      : errorTodosObj || errorCarpetasObj;

  const compartidosDelRecurso = useMemo(() => {
    if (!selectedFile) return [];
    const tipo = tipoRecursoDe(selectedFile);
    return enviadas.filter(
      (item) => item.tipoRecurso === tipo && item.recursoId === selectedFile.id && item.activo
    );
  }, [enviadas, selectedFile]);

  const compartidosActivos = useMemo(() => enviadas.filter((item) => item.activo), [enviadas]);

  // ── Efectos de navegación ─────────────────────────────────────────────────
  useEffect(() => {
    const VALIDAS = ['mis-archivos', 'compartidos', 'recientes'];
    if (!tabParam || !VALIDAS.includes(tabParam)) return;
    if (tabParam === 'compartidos' && !puedeVerCompartidos) {
      if (activeTab !== 'mis-archivos') setActiveTab('mis-archivos');
      return;
    }
    if (tabParam !== activeTab) setActiveTab(tabParam);
  }, [tabParam, activeTab, puedeVerCompartidos]);

  useEffect(() => {
    if (currentFolderId && !cargandoArbol && !mapaCarpetas.has(currentFolderId)) {
      setCurrentFolderId(null);
      setSelectedItems([]);
    }
  }, [currentFolderId, cargandoArbol, mapaCarpetas]);

  // Libera el blob de vista previa al cerrar o cambiar de archivo.
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => () => {
    if (successTimer.current) clearTimeout(successTimer.current);
  }, []);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openDropdown && !event.target.closest('.dropdown-container')) {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openDropdown]);

  // ── Utilidades de la pantalla ─────────────────────────────────────────────
  const mostrarExito = useCallback((mensaje) => {
    setSuccessMessage(mensaje);
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSuccessMessage(''), 3000);
  }, []);

  const recargarListado = useCallback(() => {
    recargarTodos();
    recargarArchivos();
    recargarCarpetas();
    recargarArbol();
  }, [recargarTodos, recargarArchivos, recargarCarpetas, recargarArbol]);

  const recargarListadoCompleto = useCallback(() => {
    if (busquedaActiva) {
      recargarBusquedaArchivos();
      recargarBusquedaCarpetas();
      return;
    }
    recargarListado();
  }, [
    busquedaActiva,
    recargarBusquedaArchivos,
    recargarBusquedaCarpetas,
    recargarListado,
  ]);

  const getFileIcon = (fileType) => {
    switch (fileType) {
      case 'document':
        return <FileText className="h-8 w-8 text-blue-500" />;
      case 'image':
        return <ImageIcon className="h-8 w-8 text-green-500" />;
      case 'pdf':
        return <File className="h-8 w-8 text-red-500" />;
      default:
        return <File className="h-8 w-8 text-gray-500" />;
    }
  };

  const getActivityIcon = (tipo) => {
    switch (tipo) {
      case 'archivo':
        return <FileCheck className="h-5 w-5 text-green-500" />;
      case 'carpeta':
        return <Folder className="h-5 w-5 text-blue-500" />;
      case 'compartido':
        return <Share2 className="h-5 w-5 text-purple-500" />;
      case 'usuario':
        return <User className="h-5 w-5 text-orange-500" />;
      default:
        return <FileCheck className="h-5 w-5 text-gray-500" />;
    }
  };

  const etiquetaActividad = (tipo) => {
    switch (tipo) {
      case 'archivo':
        return 'Archivo';
      case 'carpeta':
        return 'Carpeta';
      case 'compartido':
        return 'Compartido';
      case 'usuario':
        return 'Usuario';
      default:
        return 'Sistema';
    }
  };

  const claseActividad = (tipo) => {
    switch (tipo) {
      case 'archivo':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'carpeta':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'compartido':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'usuario':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const handleGoBack = () => {
    navigate('/dashboard');
  };

  /** Cambia de pestaña y refleja el cambio en la URL (?tab=...). */
  const cambiarTab = useCallback(
    (valor) => {
      setActiveTab(valor);
      const siguiente = new URLSearchParams(searchParams);
      siguiente.set('tab', valor);
      setSearchParams(siguiente, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const toggleDropdown = (clave) => {
    setOpenDropdown(openDropdown === clave ? null : clave);
  };

  // ── Selección ─────────────────────────────────────────────────────────────
  const toggleSelection = (clave) => {
    setSelectedItems((prev) =>
      prev.includes(clave) ? prev.filter((item) => item !== clave) : [...prev, clave]
    );
  };

  const itemsSeleccionados = useMemo(
    () => itemsMostrados.filter((item) => selectedItems.includes(claveItem(item))),
    [itemsMostrados, selectedItems]
  );

  // ── Navegación de carpetas ────────────────────────────────────────────────
  const abrirCarpeta = (carpeta) => {
    setCurrentFolderId(carpeta.id);
    setSelectedItems([]);
  };

  const irACarpeta = (carpetaId) => {
    setCurrentFolderId(carpetaId || null);
    setSelectedItems([]);
  };

  const abrirPreview = async (file) => {
    setPreviewFile(file);
    setShowPreviewModal(true);
    setPreviewUrl('');
    setPreviewError('');
    setOpenDropdown(null);

    if (file.type === 'folder' || !esVistaPrevia(file.name)) return;

    setCargandoPreview(true);
    try {
      const { blob, tipo } = await archivosService.descargar(file.id);
      const url = URL.createObjectURL(new Blob([blob], { type: tipo || blob.type }));
      setPreviewUrl(url);
    } catch (error) {
      setPreviewError(error.message || 'No se pudo cargar la vista previa');
      toast.error(error.message || 'No se pudo cargar la vista previa');
    } finally {
      setCargandoPreview(false);
    }
  };

  const cerrarPreview = () => {
    setShowPreviewModal(false);
    setPreviewFile(null);
    setPreviewUrl('');
    setPreviewError('');
  };

  // Función para manejar click en archivo/carpeta
  const handleFileClick = (file) => {
    if (file.type === 'folder') {
      // Si se abre una carpeta compartida desde la pestaña Compartidos, se navega a ella en Mis Archivos.
      if (activeTab === 'compartidos' && activeTab !== 'mis-archivos') cambiarTab('mis-archivos');
      abrirCarpeta(file);
    } else {
      abrirPreview(file);
    }
  };

  /** Abre una carpeta recibida en la pestaña Mis Archivos (desde "Compartidos conmigo"). */
  const abrirCompartido = (item) => {
    if (!item || item.recursoId == null) return;
    if (activeTab !== 'mis-archivos') cambiarTab('mis-archivos');
    abrirCarpeta({ id: item.recursoId, type: 'folder' });
  };

  const handleGoBackFolder = () => {
    irACarpeta(currentFolder?.carpetaPadreId ?? null);
  };

  // ── Descarga / apertura ───────────────────────────────────────────────────
  const descargarArchivo = async (file) => {
    if (!file || file.type === 'folder' || descargando) return;
    setDescargando(true);
    const aviso = toast.loading(`Descargando ${file.name}…`);
    try {
      const { blob, nombre } = await archivosService.descargar(file.id);
      guardarBlob(blob, nombre && nombre !== 'archivo' ? nombre : file.name);
      toast.success('Descarga iniciada', { id: aviso });
    } catch (error) {
      toast.error(error.message || 'No se pudo descargar el archivo', { id: aviso });
    } finally {
      setDescargando(false);
    }
  };

  const abrirArchivoEnPestana = async (file) => {
    if (!file || file.type === 'folder') return;
    try {
      await archivosService.abrirEnPestana(file.id);
    } catch (error) {
      toast.error(error.message || 'No se pudo abrir el archivo');
    }
  };

  // ── Compartir ─────────────────────────────────────────────────────────────
  const handleShare = (file) => {
    setSelectedFile(file);
    setShowPermissionsModal(true);
    setOpenDropdown(null);
    setShareUserId(null);
    setSharePermiso('leer');
    setShareVencimiento('none');
  };

  const compartirConUsuario = () => {
    if (!selectedFile || !shareUserId) {
      toast.error('Selecciona un usuario del directorio');
      return;
    }
    crearComparticion.mutate(
      {
        tipoRecurso: tipoRecursoDe(selectedFile),
        recursoId: selectedFile.id,
        usuarioDestinoId: shareUserId,
        permiso: sharePermiso,
        fechaExpiracion: calcularFechaExpiracion(shareVencimiento),
      },
      {
        onSuccess: () => {
          toast.success('Recurso compartido');
          setShowShareDialog(false);
          setShareUserId(null);
          setShareBusqueda('');
        },
        onError: (error) => toast.error(error.message || 'No se pudo compartir'),
      }
    );
  };

  const agregarUsuarioAlRecurso = () => {
    if (!selectedFile || !modalUserId) {
      toast.error('Selecciona un usuario del directorio');
      return;
    }
    crearComparticion.mutate(
      {
        tipoRecurso: tipoRecursoDe(selectedFile),
        recursoId: selectedFile.id,
        usuarioDestinoId: modalUserId,
        permiso: modalPermiso,
        fechaExpiracion: calcularFechaExpiracion(modalVencimiento),
      },
      {
        onSuccess: () => {
          toast.success('Usuario agregado');
          setShowAddUserModal(false);
          setModalUserId(null);
          setModalBusqueda('');
        },
        onError: (error) => toast.error(error.message || 'No se pudo compartir'),
      }
    );
  };

  const cambiarComparticion = (comparticion, permiso, fechaExpiracion) => {
    actualizarComparticion.mutate(
      { id: comparticion.id, permiso, fechaExpiracion },
      {
        onSuccess: () => toast.success('Permiso actualizado'),
        onError: (error) => toast.error(error.message || 'No se pudo actualizar el permiso'),
      }
    );
  };

  const revocarAcceso = (comparticion) => {
    revocarComparticion.mutate(comparticion.id, {
      onSuccess: () => toast.success('Acceso revocado'),
      onError: (error) => toast.error(error.message || 'No se pudo revocar el acceso'),
    });
  };

  // ── Cortar / copiar / pegar ───────────────────────────────────────────────
  // Cortar + Pegar usa el endpoint de mover (PUT Archivos/Carpetas). Copiar no
  // tiene endpoint en la API, por eso el botón queda deshabilitado.
  const handleCut = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para cortar');
      return;
    }
    setCorte(
      itemsSeleccionados.map((item) => ({
        type: item.type,
        id: item.id,
        nombre: item.nombre,
        origen: item.type === 'folder' ? item.carpetaPadreId ?? null : item.carpetaId ?? null,
      }))
    );
    toast.success(
      `${itemsSeleccionados.length} elemento(s) listos para mover. Abre la carpeta destino y pulsa Pegar.`
    );
  };

  const handlePaste = async () => {
    if (corte.length === 0) {
      toast.error('No hay elementos cortados');
      return;
    }
    const destino = currentFolderId ?? null;
    const pendientes = corte.filter((item) => item.origen !== destino);
    if (pendientes.length === 0) {
      toast('Los elementos cortados ya están en esta carpeta', { icon: 'ℹ️' });
      return;
    }

    setPegando(true);
    const resultados = await Promise.allSettled(
      pendientes.map((item) =>
        item.type === 'folder'
          ? moverCarpeta.mutateAsync({ id: item.id, nombre: item.nombre, carpetaPadreId: destino })
          : moverArchivo.mutateAsync({ id: item.id, nombre: item.nombre, carpetaId: destino })
      )
    );
    setPegando(false);

    const errores = resultados.filter((resultado) => resultado.status === 'rejected');
    if (errores.length === 0) {
      toast.success(`${pendientes.length} elemento(s) movido(s)`);
      setCorte([]);
      setSelectedItems([]);
      return;
    }
    toast.error(
      `No se pudieron mover ${errores.length} elemento(s): ${errores[0].reason?.message || 'error del servidor'}`
    );
    setCorte(
      pendientes.filter((_, indice) => resultados[indice].status === 'rejected')
    );
  };

  // ── Renombrar ─────────────────────────────────────────────────────────────
  const handleRename = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona un elemento para renombrar');
      return;
    }
    if (selectedItems.length > 1) {
      toast.error('Solo puedes renombrar un elemento a la vez');
      return;
    }
    const item = itemsSeleccionados[0];
    if (!item) return;
    setItemToRename(item);
    setNewItemName(item.nombre || item.name);
    setShowRenameModal(true);
  };

  const cerrarRename = () => {
    setShowRenameModal(false);
    setItemToRename(null);
    setNewItemName('');
  };

  const confirmRename = () => {
    const nombre = newItemName.trim();
    if (!itemToRename) return;
    if (!nombre) {
      toast.error('El nombre no puede estar vacío');
      return;
    }

    const opciones = {
      onSuccess: () => {
        toast.success('Elemento renombrado');
        if (previewFile && previewFile.id === itemToRename.id) {
          setPreviewFile((actual) => (actual ? { ...actual, nombre, name: nombre } : actual));
        }
        cerrarRename();
        setSelectedItems([]);
      },
      onError: (error) => toast.error(error.message || 'No se pudo renombrar'),
    };

    if (itemToRename.type === 'folder') {
      renombrarCarpeta.mutate({ id: itemToRename.id, nombre }, opciones);
    } else {
      renombrarArchivo.mutate({ id: itemToRename.id, nombre }, opciones);
    }
  };

  // ── Mover ─────────────────────────────────────────────────────────────────
  const handleMove = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para mover');
      return;
    }
    setShowMoveModal(true);
  };

  const cerrarMove = () => {
    setShowMoveModal(false);
    setMoveDestination(null);
  };

  // Carpetas de destino válidas: todas menos las seleccionadas y sus descendientes.
  const carpetasParaMover = useMemo(() => {
    const seleccionadas = new Set(
      selectedItems
        .filter((clave) => clave.startsWith('carpeta:'))
        .map((clave) => Number(clave.split(':')[1]))
    );

    const esSeleccionadaODescendiente = (id) => {
      let actual = id;
      let guarda = 0;
      while (actual && guarda < 100) {
        if (seleccionadas.has(actual)) return true;
        actual = mapaCarpetas.get(actual)?.carpetaPadreId;
        guarda += 1;
      }
      return false;
    };

    return Array.from(mapaCarpetas.values())
      .filter((carpeta) => !esSeleccionadaODescendiente(carpeta.id))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [mapaCarpetas, selectedItems]);

  const confirmMove = async () => {
    if (moveDestination === null) {
      toast.error('Selecciona una carpeta de destino');
      return;
    }
    if (itemsSeleccionados.length === 0) return;

    const destino = moveDestination === 'raiz' ? null : moveDestination;
    setMoviendo(true);
    const resultados = await Promise.allSettled(
      itemsSeleccionados.map((item) =>
        item.type === 'folder'
          ? moverCarpeta.mutateAsync({ id: item.id, nombre: item.nombre, carpetaPadreId: destino })
          : moverArchivo.mutateAsync({ id: item.id, nombre: item.nombre, carpetaId: destino })
      )
    );
    setMoviendo(false);

    const errores = resultados.filter((resultado) => resultado.status === 'rejected');
    if (errores.length === 0) {
      toast.success(`${itemsSeleccionados.length} elemento(s) movido(s)`);
      cerrarMove();
      setSelectedItems([]);
    } else {
      toast.error(
        `No se pudieron mover ${errores.length} elemento(s): ${errores[0].reason?.message || 'error del servidor'}`
      );
    }
  };

  // ── Eliminar ──────────────────────────────────────────────────────────────
  const handleDelete = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para eliminar');
      return;
    }
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (itemsSeleccionados.length === 0) return;

    setEliminando(true);
    const resultados = await Promise.allSettled(
      itemsSeleccionados.map((item) =>
        item.type === 'folder' ? eliminarCarpeta.mutateAsync(item.id) : eliminarArchivo.mutateAsync(item.id)
      )
    );
    setEliminando(false);

    const errores = resultados.filter((resultado) => resultado.status === 'rejected');
    if (errores.length === 0) {
      toast.success('Elemento(s) eliminado(s)');
    } else {
      toast.error(
        `No se pudieron eliminar ${errores.length} elemento(s): ${errores[0].reason?.message || 'error del servidor'}`
      );
    }
    setShowDeleteModal(false);
    setSelectedItems([]);
  };

  // ── Subida ────────────────────────────────────────────────────────────────
  const abrirSubida = (carpetaId = currentFolderId) => {
    setUploadTargetFolderId(carpetaId ?? null);
    setFilesToUpload([]);
    setUploadProgress(0);
    setUploadingIndex(-1);
    setShowUploadDialog(true);
  };

  // Función para manejar la selección de archivos
  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files);
    processFiles(files);
    event.target.value = '';
  };

  // Función para procesar archivos (compartida entre input y drag & drop)
  const processFiles = (files) => {
    if (!files.length) return;
    const { validos, rechazados } = validarArchivosParaSubir(files);
    if (validos.length > 0) {
      setFilesToUpload((prev) => [...prev, ...validos]);
    }
    if (rechazados.length > 0) {
      toast.error(
        `${rechazados.length} archivo(s) no se agregaron: ${rechazados.slice(0, 2).join(', ')}${
          rechazados.length > 2 ? '…' : ''
        }`
      );
    }
  };

  const subirPendientes = async () => {
    if (!filesToUpload.length || isUploading) return;

    setIsUploading(true);
    const carpetaId = uploadTargetFolderId;
    const pendientes = [...filesToUpload];
    const fallidos = [];
    const errores = [];
    let subidos = 0;

    for (let indice = 0; indice < pendientes.length; indice += 1) {
      setUploadingIndex(indice);
      setUploadProgress(0);
      try {
        await subirArchivo.mutateAsync({
          archivo: pendientes[indice],
          carpetaId,
          onProgress: setUploadProgress,
        });
        subidos += 1;
      } catch (error) {
        fallidos.push(pendientes[indice]);
        errores.push(`${pendientes[indice].name}: ${error.message || 'error al subir'}`);
      }
    }

    setIsUploading(false);
    setUploadingIndex(-1);
    setUploadProgress(0);

    if (subidos > 0 && fallidos.length === 0) {
      toast.success(`${subidos} archivo(s) subido(s)`);
      setFilesToUpload([]);
      setShowUploadDialog(false);
      return;
    }

    if (subidos > 0) {
      toast.success(`${subidos} archivo(s) subido(s)`);
    }

    if (fallidos.length > 0) {
      toast.error(
        `${fallidos.length} archivo(s) no se pudieron subir. ${errores[0] || ''}`.trim()
      );
      // Los fallidos quedan en la cola para poder reintentarlos.
      setFilesToUpload(fallidos);
    }
  };

  const quitarDeLaCola = (indice) => {
    setFilesToUpload((prev) => prev.filter((_, posicion) => posicion !== indice));
  };

  // Funciones para drag and drop
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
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
    if (files.length > 0) {
      processFiles(files);
    }
  };

  // ── Acciones del menú ─────────────────────────────────────────────────────
  const handleMenuAction = (action, file) => {
    setOpenDropdown(null);

    switch (action) {
      case 'view':
        handleFileClick(file);
        break;
      case 'open':
        abrirArchivoEnPestana(file);
        break;
      case 'download':
        descargarArchivo(file);
        break;
      case 'share':
        handleShare(file);
        break;
      case 'rename':
        setSelectedItems([claveItem(file)]);
        setItemToRename(file);
        setNewItemName(file.nombre || file.name);
        setShowRenameModal(true);
        break;
      case 'delete':
        setSelectedItems([claveItem(file)]);
        setShowDeleteModal(true);
        break;
      default:
        break;
    }
  };

  // ── Nueva carpeta ─────────────────────────────────────────────────────────
  const handleNewFolder = () => {
    setShowNewFolderDialog(true);
  };

  // Nivel que se aplicará a los usuarios seleccionados al crear la carpeta.
  const permisoDerivadoCarpeta = useMemo(() => {
    if (folderPermissions.modificar || folderPermissions.eliminar || folderPermissions.crear) return 'editar';
    if (folderPermissions.leer || folderPermissions.exportar) return 'leer';
    return 'ver';
  }, [folderPermissions]);

  const handleCreateFolder = () => {
    const nombre = folderName.trim();
    if (!nombre) {
      toast.error('Por favor, ingresa un nombre para la carpeta');
      return;
    }

    crearCarpeta.mutate(
      {
        nombre,
        carpetaPadreId: currentFolderId ?? null,
        moduloOrigen: 'mis_archivos',
        tipoPersona: folderTipoPersona || null,
      },
      {
        onSuccess: async (creada) => {
          if (selectedUsers.length > 0 && creada?.id) {
            const resultados = await Promise.allSettled(
              selectedUsers.map((usuario) =>
                crearComparticion.mutateAsync({
                  tipoRecurso: 'carpeta',
                  recursoId: creada.id,
                  usuarioDestinoId: usuario.id,
                  permiso: permisoDerivadoCarpeta,
                  fechaExpiracion: null,
                })
              )
            );
            const fallidos = resultados.filter((resultado) => resultado.status === 'rejected').length;
            if (fallidos > 0) {
              toast.error(`La carpeta se creó, pero ${fallidos} compartición(es) fallaron`);
            }
          }
          mostrarExito(`Carpeta "${nombre}" creada con éxito`);
          resetFolderForm();
        },
        onError: (error) => toast.error(error.message || 'No se pudo crear la carpeta'),
      }
    );
  };

  const resetFolderForm = () => {
    setFolderName('');
    setFolderTipoPersona('');
    setFolderPermissions({
      ver: true,
      leer: true,
      crear: false,
      modificar: false,
      eliminar: false,
      exportar: false,
    });
    setSelectedUsers([]);
    setShowUsersList(false);
    setBusquedaUsuariosCarpeta('');
    setShowNewFolderDialog(false);
  };

  const handlePermissionChange = useCallback((permission) => {
    setFolderPermissions((prev) => ({
      ...prev,
      [permission]: !prev[permission],
    }));
  }, []);

  const handleUserSelect = useCallback((user) => {
    setSelectedUsers((prev) => {
      const isSelected = prev.find((u) => u.id === user.id);
      if (isSelected) {
        return prev.filter((u) => u.id !== user.id);
      }
      return [...prev, user];
    });
  }, []);

  const handleRemoveUser = useCallback((userId) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
  }, []);

  // FUNCIÓN OPTIMIZADA PARA CAMBIAR EL NOMBRE - SIN RE-RENDERS
  const handleFolderNameChange = useCallback((e) => {
    setFolderName(e.target.value);
  }, []);

  // EFECTO PARA FORZAR FOCO AL ABRIR MODAL
  useEffect(() => {
    if (showNewFolderDialog && folderNameInputRef.current) {
      setTimeout(() => {
        folderNameInputRef.current?.focus();
      }, 100);
    }
  }, [showNewFolderDialog]);

  // ── Selector de usuarios del directorio ───────────────────────────────────
  const renderListaDirectorio = ({
    usuarios,
    cargando,
    error,
    recargar,
    seleccionadoId,
    onSelect,
  }) => (
    <div className="mt-1 border border-gray-300 rounded-md">
      <div className="max-h-40 overflow-y-auto">
        {cargando && (
          <div className="flex items-center gap-2 p-3 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios…
          </div>
        )}
        {!cargando && error && (
          <div className="flex items-center justify-between gap-2 p-3 text-sm text-red-600">
            <span>No se pudo cargar el directorio</span>
            <button type="button" onClick={() => recargar()} className="text-xs text-blue-600 underline">
              Reintentar
            </button>
          </div>
        )}
        {!cargando && !error && usuarios.length === 0 && (
          <p className="p-3 text-sm text-gray-500">Sin coincidencias.</p>
        )}
        {!cargando &&
          !error &&
          usuarios.map((user) => {
            const isSelected = seleccionadoId === user.id;
            return (
              <div
                key={user.id}
                className={`flex items-center gap-2 p-2 hover:bg-gray-50 cursor-pointer transition-colors text-sm ${
                  isSelected ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''
                }`}
                onClick={() => onSelect(user)}
              >
                <div className={`h-6 w-6 rounded-full flex items-center justify-center ${isSelected ? 'bg-blue-100' : 'bg-gray-100'}`}>
                  <span className={`text-xs font-medium ${isSelected ? 'text-blue-600' : 'text-gray-600'}`}>
                    {user.avatar}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${isSelected ? 'text-blue-900' : 'text-gray-900'}`}>{user.name}</p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                </div>
                {isSelected && (
                  <div className="h-3 w-3 bg-blue-500 rounded-full flex items-center justify-center">
                    <Check className="h-2 w-2 text-white" />
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  const SuccessMessage = () => {
    if (!successMessage) return null;

    return (
      <div className="fixed top-4 right-4 z-50 bg-green-50 border border-green-200 rounded-lg p-4 shadow-lg animate-fade-in">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-5 w-5 text-green-600" />
          <span className="text-sm font-medium text-green-800">{successMessage}</span>
        </div>
      </div>
    );
  };

  // Componente de dropdown mejorado
  const DropdownMenu = ({ file }) => {
    const clave = claveItem(file);
    return (
      <div className="relative dropdown-container">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 opacity-0 group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            toggleDropdown(clave);
          }}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>

        {openDropdown === clave && (
          <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50">
            <div className="py-1">
              <button
                className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                onClick={() => handleMenuAction('view', file)}
              >
                <Eye className="h-4 w-4 mr-2" />
                Ver
              </button>
              {file.type !== 'folder' && (
                <button
                  className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                  onClick={() => handleMenuAction('open', file)}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir en pestaña
                </button>
              )}
              {file.type !== 'folder' && (
                <button
                  className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                  onClick={() => handleMenuAction('download', file)}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Descargar
                </button>
              )}
              <button
                className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                onClick={() => handleMenuAction('share', file)}
              >
                <Share2 className="h-4 w-4 mr-2" />
                Compartir
              </button>
              <button
                className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                onClick={() => handleMenuAction('rename', file)}
              >
                <Edit className="h-4 w-4 mr-2" />
                Renombrar
              </button>
              <div className="border-t border-gray-100 my-1" />
              <button
                className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => handleMenuAction('delete', file)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderGrid = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {itemsMostrados.map((file) => {
        const clave = claveItem(file);
        return (
          <Card
            key={clave}
            onClick={() => handleFileClick(file)}
            className={`p-4 hover:shadow-lg transition-all cursor-pointer group border-2 ${
              selectedItems.includes(clave) ? 'border-blue-500 bg-blue-50' : 'hover:border-blue-500'
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <input
                type="checkbox"
                checked={selectedItems.includes(clave)}
                onChange={() => toggleSelection(clave)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                onClick={(e) => e.stopPropagation()}
              />
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-blue-50 to-cyan-50 flex items-center justify-center">
                {file.type === 'folder' ? (
                  <Folder className="h-8 w-8 text-blue-500" />
                ) : (
                  getFileIcon(file.fileType)
                )}
              </div>
              <DropdownMenu file={file} />
            </div>
            <h3 className="font-semibold text-sm mb-1 truncate">{file.name}</h3>
            {etiquetaCompartida(file) && (
              <p className="text-[11px] text-amber-700 mb-1 truncate" data-testid="compartida-por">
                Compartida por {etiquetaCompartida(file)}
              </p>
            )}
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span>{file.size || '—'}</span>
              <span>{file.modified}</span>
            </div>
          </Card>
        );
      })}
    </div>
  );

  const renderLista = () => (
    <Card>
      <div className="divide-y">
        {itemsMostrados.map((file) => {
          const clave = claveItem(file);
          return (
            <Card
              key={clave}
              onClick={() => handleFileClick(file)}
              className={`p-4 hover:shadow-md transition-all cursor-pointer border-l-4 ${
                selectedItems.includes(clave) ? 'border-l-blue-500 bg-blue-50' : 'border-l-blue-500'
              }`}
            >
              <div className="flex items-center gap-4 flex-1">
                <input
                  type="checkbox"
                  checked={selectedItems.includes(clave)}
                  onChange={() => toggleSelection(clave)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-blue-50 to-cyan-50 flex items-center justify-center">
                  {file.type === 'folder' ? (
                    <Folder className="h-6 w-6 text-blue-500" />
                  ) : (
                    getFileIcon(file.fileType)
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-sm">{file.name}</h3>
                  <p className="text-xs text-gray-600">{file.modified}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600 w-20">{file.size || '—'}</span>
                <span className="text-sm text-gray-600 w-32 truncate">
                  {etiquetaCompartida(file) ? `Compartida por ${etiquetaCompartida(file)}` : file.owner}
                </span>
                <DropdownMenu file={file} />
              </div>
            </Card>
          );
        })}
      </div>
    </Card>
  );

  const renderPermisos = (item) => (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs font-medium text-gray-600">Permisos:</span>
      {item.permissions.ver && (
        <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
          <Eye className="h-3 w-3 mr-1" />
          Ver
        </Badge>
      )}
      {item.permissions.leer && (
        <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
          <FileText className="h-3 w-3 mr-1" />
          Leer
        </Badge>
      )}
      {item.permissions.escribir && (
        <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
          <Edit className="h-3 w-3 mr-1" />
          Escribir
        </Badge>
      )}
      {item.permissions.modificar && (
        <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
          <Edit className="h-3 w-3 mr-1" />
          Modificar
        </Badge>
      )}
      {item.permissions.eliminar && (
        <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">
          <Trash2 className="h-3 w-3 mr-1" />
          Eliminar
        </Badge>
      )}
      {item.permissions.imprimir && (
        <Badge variant="outline" className="text-xs bg-gray-50 text-gray-700 border-gray-200">
          <FileText className="h-3 w-3 mr-1" />
          Imprimir
        </Badge>
      )}
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />

        {/* Mensaje de éxito */}
        <SuccessMessage />

        <main className="flex-1 overflow-auto">
          {/* Header */}
          <div className="sticky top-0 z-10 border-b bg-white/95 backdrop-blur">
            <div className="flex items-center justify-between p-6">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={handleGoBack} className="h-9 w-9">
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                    Mis Archivos
                  </h1>
                  <p className="text-sm text-gray-600 mt-1">
                    Gestiona tus documentos y archivos de forma segura
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => abrirSubida()}
                  className="bg-gradient-to-r from-blue-600 to-cyan-600"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Subir Archivo
                </Button>
                <Button variant="outline" onClick={handleNewFolder}>
                  <FolderPlus className="h-4 w-4 mr-2" />
                  Nueva Carpeta
                </Button>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="p-6">

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <Card className="p-4 border-l-4 border-l-blue-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Archivos</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {cargandoTodos ? '—' : archivosTodos.length}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </Card>
              <Card className="p-4 border-l-4 border-l-green-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Carpetas</p>
                    <p className="text-2xl font-bold text-green-600">
                      {cargandoArbol ? '—' : mapaCarpetas.size}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                    <FolderOpen className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </Card>
              <Card className="p-4 border-l-4 border-l-purple-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{esAdministrador ? 'Compartidos' : 'Compartidos conmigo'}</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {esAdministrador
                        ? (cargandoEnviadas ? '—' : compartidosActivos.length)
                        : (cargandoRecibidas ? '—' : recibidas.length)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center">
                    <Users className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
              </Card>
              <Card className="p-4 border-l-4 border-l-orange-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Almacenamiento</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {resumen?.almacenamientoLegible || '—'}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-orange-600" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Tabs */}
            <Tabs className="space-y-4">
              <TabsList className={`grid w-full ${puedeVerCompartidos ? 'grid-cols-3' : 'grid-cols-2'} lg:w-[600px]`}>
                <TabsTrigger
                  value="mis-archivos"
                  active={activeTab === 'mis-archivos'}
                  onSelect={setActiveTab}
                  className="flex items-center gap-2"
                >
                  <Folder className="h-4 w-4" />
                  Mis Archivos
                </TabsTrigger>
                {puedeVerCompartidos && (
                  <TabsTrigger
                    value="compartidos"
                    active={activeTab === 'compartidos'}
                    onSelect={setActiveTab}
                    className="flex items-center gap-2"
                  >
                    <Share2 className="h-4 w-4" />
                    Compartidos
                  </TabsTrigger>
                )}
                <TabsTrigger
                  value="recientes"
                  active={activeTab === 'recientes'}
                  onSelect={setActiveTab}
                  className="flex items-center gap-2"
                >
                  <Clock className="h-4 w-4" />
                  Recientes
                </TabsTrigger>
              </TabsList>

              {/* Mis Archivos Tab */}
              <TabsContent value="mis-archivos" active={activeTab} className="space-y-4">
                {/* Action Toolbar */}
                <Card className="p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => abrirSubida()}>
                      <Upload className="h-4 w-4 mr-2" />
                      Nuevo
                    </Button>
                    <div className="h-6 w-px bg-gray-300" />
                    <Button variant="ghost" size="sm" onClick={handleCut}>
                      <Scissors className="h-4 w-4 mr-2" />
                      Cortar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled
                      title="Copiar no está disponible en la API actual"
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Copiar
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handlePaste}>
                      <Clipboard className="h-4 w-4 mr-2" />
                      Pegar
                    </Button>
                    <div className="h-6 w-px bg-gray-300" />
                    <Button variant="ghost" size="sm" onClick={handleRename}>
                      <Edit className="h-4 w-4 mr-2" />
                      Renombrar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (selectedItems.length === 0) {
                          toast.error('Selecciona al menos un elemento para compartir');
                          return;
                        }
                        const item = itemsSeleccionados[0];
                        if (item) handleShare(item);
                      }}
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      Compartir
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleMove}>
                      <Move className="h-4 w-4 mr-2" />
                      Mover
                    </Button>
                    <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleDelete}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Eliminar
                    </Button>
                    <div className="h-6 w-px bg-gray-300 ml-auto" />
                    <Button variant="ghost" size="sm">
                      <ArrowUpDown className="h-4 w-4 mr-2" />
                      Ordenar
                    </Button>
                    <div className="flex items-center border rounded-lg">
                      <Button
                        variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => setViewMode('grid')}
                        className="rounded-r-none"
                      >
                        <Grid3x3 className="h-4 w-4 mr-2" />
                        Iconos
                      </Button>
                      <Button
                        variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={() => setViewMode('list')}
                        className="rounded-l-none"
                      >
                        <List className="h-4 w-4 mr-2" />
                        Lista
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Search Toolbar */}
                <Card className="p-4">
                  <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
                    <div className="relative flex-1 w-full">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Buscar archivos y carpetas..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="icon">
                        <Filter className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Header de la carpeta actual */}
                {currentFolder && (
                  <Card className="p-6 bg-gradient-to-r from-blue-50 to-cyan-50 border-l-4 border-l-blue-500">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={handleGoBackFolder}
                          className="p-2 hover:bg-white/50 rounded-lg transition-colors"
                        >
                          <ChevronLeft className="h-6 w-6 text-blue-600" />
                        </button>
                        <div className="p-3 bg-blue-100 rounded-lg">
                          <FolderOpen className="h-8 w-8 text-blue-600" />
                        </div>
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900">Documentos de "{currentFolder.nombre}"</h2>
                          <div className="flex items-center gap-1 text-sm text-gray-600 flex-wrap mt-1">
                            <button onClick={() => irACarpeta(null)} className="hover:text-blue-600">
                              Mis archivos
                            </button>
                            {folderPath.map((nodo) => (
                              <React.Fragment key={nodo.id}>
                                <span className="text-gray-400">/</span>
                                <button
                                  onClick={() => irACarpeta(nodo.id)}
                                  className={`hover:text-blue-600 ${nodo.id === currentFolderId ? 'font-semibold text-gray-900' : ''}`}
                                >
                                  {nodo.nombre}
                                </button>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </div>
                      <Button className="bg-green-600 hover:bg-green-700" onClick={() => abrirSubida(currentFolderId)}>
                        <Upload className="h-4 w-4 mr-2" />
                        Subir Archivos
                      </Button>
                    </div>
                  </Card>
                )}

                {/* Files Grid/List */}
                {cargandoListado || errorListado ? (
                  <EstadoConsulta
                    cargando={cargandoListado}
                    error={errorListado ? errorListadoObj : null}
                    onReintentar={recargarListado}
                    mensajeCarga="Cargando archivos y carpetas…"
                    mensajeError="No se pudieron cargar los archivos"
                  />
                ) : itemsMostrados.length === 0 ? (
                  <Card className="p-10 text-center">
                    <FolderOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-700 font-medium">
                      {searchQuery ? 'No hay coincidencias con tu búsqueda' : 'Esta carpeta está vacía'}
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Sube un archivo o crea una carpeta para empezar.
                    </p>
                  </Card>
                ) : viewMode === 'grid' ? (
                  renderGrid()
                ) : (
                  renderLista()
                )}
              </TabsContent>

              {/* Compartidos Tab (solo administrador) */}
              {puedeVerCompartidos && (
              <TabsContent value="compartidos" active={activeTab} className="space-y-4">
                {/* Solo el administrador ve lo que ha compartido; los demás ven únicamente lo recibido. */}
                {esAdministrador && (
<Card>
                  <div className="p-4 border-b bg-gray-50">
                    <h3 className="font-semibold">Archivos Compartidos</h3>
                    <p className="text-sm text-gray-600">
                      Archivos y carpetas que has compartido con otros usuarios
                    </p>
                  </div>

                  {cargandoEnviadas || errorEnviadas ? (
                    <div className="p-4">
                      <EstadoConsulta
                        cargando={cargandoEnviadas}
                        error={errorEnviadas ? errorEnviadasObj : null}
                        onReintentar={recargarEnviadas}
                        mensajeCarga="Cargando comparticiones…"
                        mensajeError="No se pudieron cargar las comparticiones"
                      />
                    </div>
                  ) : compartidosActivos.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-600">
                      Todavía no has compartido archivos ni carpetas.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {compartidosActivos.map((item) => (
                        <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-50 to-pink-50 flex items-center justify-center">
                                {item.tipoRecurso === 'carpeta' ? (
                                  <Folder className="h-6 w-6 text-purple-500" />
                                ) : (
                                  <FileText className="h-6 w-6 text-purple-500" />
                                )}
                              </div>
                              <div>
                                <h4 className="font-semibold text-sm">{item.recursoNombre || 'Recurso'}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                  <User className="h-3 w-3 text-gray-600" />
                                  <span className="text-xs text-gray-600">
                                    Compartido con: {item.name}
                                    {item.email ? ` · ${item.email}` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                                    {capitalizar(item.permiso)}
                                  </Badge>
                                  {item.expirada && (
                                    <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">
                                      Vencida
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <Calendar className="h-3 w-3" />
                                <span>{item.fechaComparticion}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-600 mt-1">
                                <Clock className="h-3 w-3" />
                                <span>
                                  {item.fechaExpiracion ? `Vence: ${item.fechaExpiracion}` : 'Sin vencimiento'}
                                </span>
                              </div>
                            </div>
                          </div>
                          {renderPermisos(item)}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
                )}
                )}

                <Card>
                  <div className="p-4 border-b bg-gray-50">
                    <h3 className="font-semibold">Compartidos conmigo</h3>
                    <p className="text-sm text-gray-600">
                      Archivos y carpetas que otros usuarios han compartido contigo
                    </p>
                  </div>

                  {cargandoRecibidas || errorRecibidas ? (
                    <div className="p-4">
                      <EstadoConsulta
                        cargando={cargandoRecibidas}
                        error={errorRecibidas ? errorRecibidasObj : null}
                        onReintentar={recargarRecibidas}
                        mensajeCarga="Cargando comparticiones recibidas…"
                        mensajeError="No se pudieron cargar las comparticiones recibidas"
                      />
                    </div>
                  ) : recibidas.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-600">
                      Nadie ha compartido archivos contigo todavía.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {recibidas.map((item) => (
                        <div key={item.id} className="p-4 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-50 to-pink-50 flex items-center justify-center">
                                {item.tipoRecurso === 'carpeta' ? (
                                  <Folder className="h-6 w-6 text-purple-500" />
                                ) : (
                                  <FileText className="h-6 w-6 text-purple-500" />
                                )}
                              </div>
                              <div>
                                <h4 className="font-semibold text-sm">{item.recursoNombre || 'Recurso'}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                  <User className="h-3 w-3 text-gray-600" />
                                  <span className="text-xs text-gray-600">
                                    Compartido por: {item.nombreUsuarioOrigen || 'Usuario'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                                    {capitalizar(item.permiso)}
                                  </Badge>
                                  {item.recursoId != null && String(item.tipoRecurso).toLowerCase().includes('carpeta') && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-7 text-xs"
                                      data-testid="abrir-carpeta-compartida"
                                      onClick={() => abrirCompartido(item)}
                                    >
                                      <FolderOpen className="h-3 w-3 mr-1" />
                                      Abrir carpeta
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <Calendar className="h-3 w-3" />
                                <span>{item.fechaComparticion}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-600 mt-1">
                                <Clock className="h-3 w-3" />
                                <span>
                                  {item.fechaExpiracion ? `Vence: ${item.fechaExpiracion}` : 'Sin vencimiento'}
                                </span>
                              </div>
                            </div>
                          </div>
                          {renderPermisos(item)}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </TabsContent>
              )}

              {/* Recientes Tab */}
              <TabsContent value="recientes" active={activeTab} className="space-y-4">
                <Card>
                  <div className="p-4 border-b bg-gray-50">
                    <h3 className="font-semibold">Actividad Reciente</h3>
                    <p className="text-sm text-gray-600">Actividad registrada en tu bitácora de archivos</p>
                  </div>

                  {cargandoActividad || errorActividad ? (
                    <div className="p-4">
                      <EstadoConsulta
                        cargando={cargandoActividad}
                        error={errorActividad ? errorActividadObj : null}
                        onReintentar={recargarActividad}
                        mensajeCarga="Cargando actividad…"
                        mensajeError="No se pudo cargar la actividad"
                      />
                    </div>
                  ) : actividades.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-600">
                      Todavía no hay actividad registrada.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {actividades.map((activity) => (
                        <div key={activity.id} className="p-4 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start gap-4">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-50 to-cyan-50 flex items-center justify-center flex-shrink-0">
                              {getActivityIcon(activity.tipo)}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <p className="text-sm">
                                    <span className="font-semibold">{activity.user}</span>{' '}
                                    <span className="text-gray-600">{activity.action}</span>{' '}
                                    <span className="font-medium">{activity.item}</span>
                                  </p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <Clock className="h-3 w-3 text-gray-600" />
                                    <span className="text-xs text-gray-600">{activity.timestamp}</span>
                                  </div>
                                </div>
                                <Badge variant="outline" className={claseActividad(activity.tipo)}>
                                  {etiquetaActividad(activity.tipo)}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Upload Dialog */}
          <Dialog open={showUploadDialog} onOpenChange={(abierto) => { if (!isUploading) setShowUploadDialog(abierto); }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Subir Archivos</DialogTitle>
              </DialogHeader>
              <div className="px-4 py-4 flex-1 overflow-y-auto">
                <p className="text-xs text-gray-600 mb-3">
                  Destino: {uploadTargetFolderId ? (mapaCarpetas.get(uploadTargetFolderId)?.nombre || 'Carpeta') : 'Raíz de Mis Archivos'}
                </p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  multiple
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.pptx,.txt"
                />
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer ${
                    isDragging
                      ? 'border-blue-500 bg-blue-100 scale-105'
                      : 'border-gray-300 hover:border-blue-500 bg-gradient-to-br from-blue-50/50 to-cyan-50/50'
                  }`}
                >
                  <Upload className={`h-12 w-12 mx-auto mb-4 transition-colors ${
                    isDragging ? 'text-blue-600' : 'text-gray-400'
                  }`} />
                  <p className="text-sm font-medium mb-1">
                    {isDragging ? 'Suelta los archivos aquí' : 'Arrastra archivos aquí o haz clic para seleccionar'}
                  </p>
                  <p className="text-xs text-gray-600">
                    Soporta: PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, PPTX, TXT (Max. 50MB)
                  </p>
                </div>

                {filesToUpload.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">
                      Archivos seleccionados ({filesToUpload.length})
                    </h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {filesToUpload.map((file, index) => (
                        <div key={`${file.name}-${index}`} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-2 min-w-0">
                            <File className="h-4 w-4 text-blue-600 flex-shrink-0" />
                            <span className="text-sm text-gray-900 truncate">{file.name}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs text-gray-500">
                              {file.size != null ? tamanoLegible(file.size) : ''}
                            </span>
                            {!isUploading && (
                              <button
                                type="button"
                                onClick={() => quitarDeLaCola(index)}
                                className="p-1 hover:bg-gray-200 rounded"
                                title="Quitar de la cola"
                              >
                                <X className="h-3 w-3 text-gray-500" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {isUploading && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                      <span className="truncate">
                        Subiendo {filesToUpload[uploadingIndex]?.name || 'archivo'} ({uploadingIndex + 1}/{filesToUpload.length})
                      </span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowUploadDialog(false)} disabled={isUploading}>
                  Cerrar
                </Button>
                <Button onClick={subirPendientes} disabled={isUploading || filesToUpload.length === 0}>
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Subiendo…
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Subir {filesToUpload.length > 0 ? `(${filesToUpload.length})` : ''}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* MODAL DE NUEVA CARPETA */}
          <Dialog open={showNewFolderDialog} onOpenChange={setShowNewFolderDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  <FolderPlus className="h-5 w-5 text-blue-600" />
                  Crear Nueva Carpeta
                </DialogTitle>
              </DialogHeader>

              <div className="px-4 py-3 flex-1 overflow-y-auto space-y-3">
                {/* Nombre de la carpeta */}
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">
                    Nombre de la carpeta *
                  </label>
                  <Input
                    inputRef={folderNameInputRef}
                    type="text"
                    placeholder="Ingresa el nombre de la carpeta"
                    value={folderName}
                    onChange={handleFolderNameChange}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateFolder();
                      }
                    }}
                    className="w-full"
                    autoFocus
                    disabled={crearCarpeta.isPending}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Se creará dentro de: {currentFolder ? currentFolder.nombre : 'Mis archivos'}
                  </p>
                </div>

                {/* Permisos */}
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">
                    Permisos de la carpeta
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'ver', label: 'Ver', icon: Eye, color: 'blue' },
                      { key: 'leer', label: 'Leer', icon: FileText, color: 'green' },
                      { key: 'crear', label: 'Crear', icon: Plus, color: 'purple' },
                      { key: 'modificar', label: 'Modificar', icon: Edit, color: 'orange' },
                      { key: 'eliminar', label: 'Eliminar', icon: Trash2, color: 'red' },
                      { key: 'exportar', label: 'Exportar', icon: Download, color: 'gray' },
                    ].map(({ key, label, icon: Icon }) => (
                      <div
                        key={key}
                        className={`flex items-center gap-2 p-2 rounded-lg border transition-all cursor-pointer ${
                          folderPermissions[key]
                            ? 'border-blue-300 bg-blue-50'
                            : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                        }`}
                        onClick={() => handlePermissionChange(key)}
                      >
                        <div className={`h-5 w-5 rounded-full flex items-center justify-center ${
                          folderPermissions[key] ? 'bg-blue-100' : 'bg-gray-100'
                        }`}>
                          <Icon className={`h-3 w-3 ${
                            folderPermissions[key] ? 'text-blue-600' : 'text-gray-500'
                          }`} />
                        </div>
                        <span className={`text-sm font-medium flex-1 ${
                          folderPermissions[key] ? 'text-blue-700' : 'text-gray-700'
                        }`}>
                          {label}
                        </span>
                        <div className={`h-3 w-3 rounded border flex items-center justify-center ${
                          folderPermissions[key]
                            ? 'border-blue-500 bg-blue-500'
                            : 'border-gray-300'
                        }`}>
                          {folderPermissions[key] && (
                            <Check className="h-2 w-2 text-white" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Nivel que recibirán los usuarios seleccionados: <span className="font-medium">{capitalizar(permisoDerivadoCarpeta)}</span>
                  </p>
                </div>

                {/* Selección de usuarios */}
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">
                    Compartir con usuarios
                  </label>

                  {/* Botón desplegable */}
                  <button
                    type="button"
                    onClick={() => setShowUsersList(!showUsersList)}
                    className="w-full flex items-center justify-between p-2 border border-gray-300 rounded-md hover:border-gray-400 transition-colors text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-700">
                        {selectedUsers.length > 0
                          ? `${selectedUsers.length} usuario(s) seleccionado(s)`
                          : 'Seleccionar usuarios'}
                      </span>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${
                      showUsersList ? 'rotate-180' : ''
                    }`} />
                  </button>

                  {/* Lista de usuarios */}
                  {showUsersList && (
                    <div className="mt-1">
                      <Input
                        placeholder="Buscar usuario por nombre o correo…"
                        value={busquedaUsuariosCarpeta}
                        onChange={(e) => setBusquedaUsuariosCarpeta(e.target.value)}
                        className="h-8 text-sm"
                      />
                      <div className="mt-1 border border-gray-300 rounded-md max-h-40 overflow-y-auto">
                        {cargandoDirectorioCarpeta && (
                          <div className="flex items-center gap-2 p-3 text-sm text-gray-500">
                            <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios…
                          </div>
                        )}
                        {!cargandoDirectorioCarpeta && errorDirectorioCarpeta && (
                          <div className="flex items-center justify-between gap-2 p-3 text-sm text-red-600">
                            <span>No se pudo cargar el directorio</span>
                            <button type="button" onClick={() => recargarDirectorioCarpeta()} className="text-xs text-blue-600 underline">
                              Reintentar
                            </button>
                          </div>
                        )}
                        {!cargandoDirectorioCarpeta && !errorDirectorioCarpeta && usuariosDirectorioCarpeta.length === 0 && (
                          <p className="p-3 text-sm text-gray-500">Sin coincidencias.</p>
                        )}
                        {!cargandoDirectorioCarpeta && !errorDirectorioCarpeta && usuariosDirectorioCarpeta.map((user) => {
                          const isSelected = selectedUsers.find((u) => u.id === user.id);
                          return (
                            <div
                              key={user.id}
                              className={`flex items-center gap-2 p-2 hover:bg-gray-50 cursor-pointer transition-colors text-sm ${
                                isSelected ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''
                              }`}
                              onClick={() => handleUserSelect(user)}
                            >
                              <div className={`h-6 w-6 rounded-full flex items-center justify-center ${
                                isSelected ? 'bg-blue-100' : 'bg-gray-100'
                              }`}>
                                <span className={`text-xs font-medium ${
                                  isSelected ? 'text-blue-600' : 'text-gray-600'
                                }`}>
                                  {user.avatar}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`font-medium truncate ${
                                  isSelected ? 'text-blue-900' : 'text-gray-900'
                                }`}>
                                  {user.name}
                                </p>
                                <p className="text-xs text-gray-500 truncate">{user.role}</p>
                              </div>
                              <div className="flex items-center gap-1">
                                {isSelected && (
                                  <div className="h-3 w-3 bg-blue-500 rounded-full flex items-center justify-center">
                                    <Check className="h-2 w-2 text-white" />
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Usuarios seleccionados */}
                  {selectedUsers.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-gray-600 mb-1">Seleccionados:</p>
                      <div className="flex flex-wrap gap-1">
                        {selectedUsers.map((user) => (
                          <div
                            key={user.id}
                            className="flex items-center gap-1 bg-blue-50 border border-blue-200 rounded-full px-2 py-1"
                          >
                            <div className="h-3 w-3 bg-blue-100 rounded-full flex items-center justify-center">
                              <span className="text-xs font-medium text-blue-600">
                                {user.avatar}
                              </span>
                            </div>
                            <span className="text-xs text-blue-700 max-w-20 truncate">{user.name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveUser(user.id)}
                              className="h-3 w-3 text-blue-500 hover:text-blue-700"
                            >
                              <X className="h-2 w-2" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={resetFolderForm} disabled={crearCarpeta.isPending}>
                  Cancelar
                </Button>
                <Button onClick={handleCreateFolder} disabled={!folderName.trim() || crearCarpeta.isPending}>
                  {crearCarpeta.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <FolderPlus className="h-4 w-4 mr-2" />
                  )}
                  Crear Carpeta
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Share Dialog - Modal Simple */}
          <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Compartir Archivo</DialogTitle>
              </DialogHeader>
              <div className="px-4 space-y-4 py-4">
                <p className="text-sm text-gray-600">
                  Recurso: <span className="font-medium text-gray-900">{selectedFile?.nombre || selectedFile?.name || '—'}</span>
                </p>
                <div>
                  <label className="text-sm font-medium">Usuario del directorio</label>
                  <Input
                    placeholder="Buscar por nombre o correo…"
                    className="mt-1"
                    value={shareBusqueda}
                    onChange={(e) => setShareBusqueda(e.target.value)}
                  />
                  {renderListaDirectorio({
                    usuarios: usuariosDirectorio,
                    cargando: cargandoDirectorio,
                    error: errorDirectorio,
                    recargar: recargarDirectorio,
                    seleccionadoId: shareUserId,
                    onSelect: (user) => setShareUserId(user.id),
                  })}
                </div>
                <div>
                  <label className="text-sm font-medium">Permiso</label>
                  <select
                    className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-md text-sm"
                    value={sharePermiso}
                    onChange={(e) => setSharePermiso(e.target.value)}
                  >
                    {OPCIONES_PERMISO.map((opcion) => (
                      <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Vencimiento</label>
                  <select
                    className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-md text-sm"
                    value={shareVencimiento}
                    onChange={(e) => setShareVencimiento(e.target.value)}
                  >
                    {OPCIONES_VENCIMIENTO.map((opcion) => (
                      <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowShareDialog(false);
                    setShareUserId(null);
                    setShareBusqueda('');
                  }}
                >
                  Cancelar
                </Button>
                <Button onClick={compartirConUsuario} disabled={crearComparticion.isPending || !shareUserId}>
                  {crearComparticion.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Compartir
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </main>

        {/* Modal de Renombrar */}
        {showRenameModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Renombrar Elemento</h3>
                <button
                  onClick={cerrarRename}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nuevo nombre
                </label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ingresa el nuevo nombre"
                  autoFocus
                  disabled={renombrarArchivo.isPending || renombrarCarpeta.isPending}
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={cerrarRename}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmRename}
                  disabled={renombrarArchivo.isPending || renombrarCarpeta.isPending}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {(renombrarArchivo.isPending || renombrarCarpeta.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Renombrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Mover */}
        {showMoveModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Mover Elementos</h3>
                <button
                  onClick={cerrarMove}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Selecciona la carpeta de destino
                </label>
                {cargandoArbol ? (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando carpetas…
                  </div>
                ) : errorArbol ? (
                  <div className="flex items-center justify-between gap-2 text-sm text-red-600">
                    <span>{errorArbolObj?.message || 'No se pudieron cargar las carpetas'}</span>
                    <button onClick={() => recargarArbol()} className="text-xs text-blue-600 underline">
                      Reintentar
                    </button>
                  </div>
                ) : carpetasParaMover.length === 0 ? (
                  <p className="text-sm text-gray-500">No hay otra carpeta disponible como destino.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {carpetasParaMover.map((folder) => (
                      <button
                        key={folder.id}
                        onClick={() => setMoveDestination(folder.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                          moveDestination === folder.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                        }`}
                      >
                        <Folder className="h-5 w-5 text-blue-500" />
                        <span className="text-sm font-medium text-gray-900">{folder.nombre}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={cerrarMove}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmMove}
                  disabled={moviendo || !moveDestination}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {moviendo && <Loader2 className="h-4 w-4 animate-spin" />}
                  Mover
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Eliminar */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-red-100 rounded-full">
                    <Trash2 className="h-6 w-6 text-red-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">Confirmar Eliminación</h3>
                </div>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>
              <div className="mb-6">
                <p className="text-gray-600">
                  ¿Estás seguro de que deseas eliminar {selectedItems.length} elemento(s)?
                </p>
                {itemsSeleccionados.length > 0 && (
                  <ul className="mt-2 text-sm text-gray-700 list-disc list-inside max-h-32 overflow-y-auto">
                    {itemsSeleccionados.map((item) => (
                      <li key={claveItem(item)} className="truncate">{item.nombre || item.name}</li>
                    ))}
                  </ul>
                )}
                <p className="text-sm text-red-600 mt-2">
                  Esta acción no se puede deshacer.
                </p>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={eliminando}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {eliminando && <Loader2 className="h-4 w-4 animate-spin" />}
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Gestión de Permisos */}
        {showPermissionsModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-6 border-b">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Gestión de Permisos</h3>
                    <p className="text-sm text-gray-600">{selectedFile?.nombre || selectedFile?.name || 'Documentos Internos'}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPermissionsModal(false)}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>

              <div className="p-6">
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      setModalUserId(null);
                      setModalBusqueda('');
                      setModalPermiso('leer');
                      setModalVencimiento('none');
                      setShowAddUserModal(true);
                    }}
                    className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Agregar Nuevo Usuario
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowPermissionsModal(false);
                      setShowShareDialog(true);
                    }}
                    className="w-full sm:w-auto"
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Compartir rápido
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6">
                {cargandoEnviadas || errorEnviadas ? (
                  <EstadoConsulta
                    cargando={cargandoEnviadas}
                    error={errorEnviadas ? errorEnviadasObj : null}
                    onReintentar={recargarEnviadas}
                    mensajeCarga="Cargando permisos…"
                    mensajeError="No se pudieron cargar los permisos"
                  />
                ) : compartidosDelRecurso.length === 0 ? (
                  <div className="border rounded-lg p-6 text-center text-sm text-gray-600">
                    Este recurso todavía no está compartido con otros usuarios.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {compartidosDelRecurso.map((user) => {
                      const opcionActual = opcionDeVencimiento(user.fechaExpiracionISO);
                      return (
                        <div key={user.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="h-12 w-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold">
                                {user.avatar}
                              </div>
                              <div>
                                <h4 className="font-semibold text-gray-900">{user.name}</h4>
                                <p className="text-sm text-gray-600">{user.email}</p>
                                <p className="text-xs text-gray-500">
                                  {capitalizar(user.permiso)} • Compartido: {user.fechaComparticion}
                                  {' • '}
                                  {user.fechaExpiracion ? `Vence: ${user.fechaExpiracion}` : 'Sin vencimiento'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {user.expirada && (
                                <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">
                                  Vencida
                                </Badge>
                              )}
                              <button
                                onClick={() => revocarAcceso(user)}
                                disabled={revocarComparticion.isPending}
                                className="p-2 hover:bg-red-50 rounded disabled:opacity-50"
                                title="Revocar acceso"
                              >
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {INDICADORES_PERMISO.map(({ key, label, icon: Icon, color, texto }) => (
                              <div key={key} className={`flex items-center justify-between p-3 ${color} rounded-lg`}>
                                <div className="flex items-center gap-2">
                                  <Icon className={`h-4 w-4 ${texto}`} />
                                  <span className="text-sm font-medium">{label}</span>
                                </div>
                                {user.permissions[key] ? (
                                  <Check className={`h-5 w-5 ${texto}`} />
                                ) : (
                                  <X className="h-5 w-5 text-gray-300" />
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                            <div>
                              <label className="text-xs font-medium text-gray-600 block mb-1">Permiso</label>
                              <select
                                className="w-full h-9 px-2 border border-gray-300 rounded-md text-sm"
                                value={user.permiso}
                                disabled={actualizarComparticion.isPending}
                                onChange={(e) => cambiarComparticion(user, e.target.value, user.fechaExpiracionISO)}
                              >
                                {OPCIONES_PERMISO.map((opcion) => (
                                  <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="text-xs font-medium text-gray-600 block mb-1">Vencimiento</label>
                              <select
                                className="w-full h-9 px-2 border border-gray-300 rounded-md text-sm"
                                value={opcionActual}
                                disabled={actualizarComparticion.isPending}
                                onChange={(e) =>
                                  cambiarComparticion(user, user.permiso, calcularFechaExpiracion(e.target.value))
                                }
                              >
                                {opcionActual === 'expirada' && (
                                  <option value="expirada" disabled>Vencida</option>
                                )}
                                {OPCIONES_VENCIMIENTO.map((opcion) => (
                                  <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-6 border-t bg-gray-50">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-600">
                    {compartidosDelRecurso.length} usuario(s) con acceso
                  </p>
                  <div className="flex gap-3">
                    <Button
                      onClick={() => setShowPermissionsModal(false)}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Cerrar
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Agregar Nuevo Usuario */}
        {showAddUserModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
            <div className="bg-white rounded-lg w-full max-w-md">
              <div className="flex items-center justify-between p-6 border-b">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <UserPlus className="h-5 w-5 text-blue-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">Agregar Nuevo Usuario</h3>
                </div>
                <button
                  onClick={() => {
                    setShowAddUserModal(false);
                    setModalUserId(null);
                    setModalBusqueda('');
                  }}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>

              <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
                <div>
                  <label className="text-sm font-medium text-gray-700">Usuario del directorio *</label>
                  <Input
                    placeholder="Buscar por nombre o correo…"
                    value={modalBusqueda}
                    onChange={(e) => setModalBusqueda(e.target.value)}
                    className="mt-1"
                  />
                  {renderListaDirectorio({
                    usuarios: usuariosDirectorioModal,
                    cargando: cargandoDirectorioModal,
                    error: errorDirectorioModal,
                    recargar: recargarDirectorioModal,
                    seleccionadoId: modalUserId,
                    onSelect: (user) => setModalUserId(user.id),
                  })}
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Permiso</label>
                  <select
                    className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-md text-sm"
                    value={modalPermiso}
                    onChange={(e) => setModalPermiso(e.target.value)}
                  >
                    {OPCIONES_PERMISO.map((opcion) => (
                      <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Vencimiento</label>
                  <select
                    className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-md text-sm"
                    value={modalVencimiento}
                    onChange={(e) => setModalVencimiento(e.target.value)}
                  >
                    {OPCIONES_VENCIMIENTO.map((opcion) => (
                      <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddUserModal(false);
                    setModalUserId(null);
                    setModalBusqueda('');
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={agregarUsuarioAlRecurso}
                  disabled={crearComparticion.isPending || !modalUserId}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {crearComparticion.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Agregar Usuario
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Vista Previa de Archivo */}
        {showPreviewModal && previewFile && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-6 border-b bg-gray-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    {previewFile.type === 'folder' ? (
                      <Folder className="h-6 w-6 text-blue-600" />
                    ) : (
                      <FileText className="h-6 w-6 text-blue-600" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{previewFile.name}</h3>
                    <p className="text-sm text-gray-600">
                      {previewFile.size || previewFile.tamanoLegible || '—'} • {previewFile.type === 'folder' ? 'Carpeta' : 'Archivo'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={cerrarPreview}
                  className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {previewFile.type === 'folder' ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                      <h4 className="font-semibold text-blue-900 mb-2">Información de la Carpeta</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Nombre:</span>
                          <span className="font-medium text-gray-900">{previewFile.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Tamaño:</span>
                          <span className="font-medium text-gray-900">{previewFile.tamanoLegible || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Archivos:</span>
                          <span className="font-medium text-gray-900">{previewFile.totalArchivos}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Subcarpetas:</span>
                          <span className="font-medium text-gray-900">{previewFile.totalSubcarpetas}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Creado:</span>
                          <span className="font-medium text-gray-900">{previewFile.fechaCreacion || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Propietario:</span>
                          <span className="font-medium text-gray-900">{previewFile.owner || 'Tú'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600">
                        Esta es una carpeta. Para ver su contenido, haz doble clic en ella desde la vista principal.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <h4 className="font-semibold text-gray-900 mb-2">Información del Archivo</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Nombre:</span>
                          <span className="font-medium text-gray-900">{previewFile.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Tamaño:</span>
                          <span className="font-medium text-gray-900">{previewFile.size || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Tipo:</span>
                          <span className="font-medium text-gray-900">
                            {(previewFile.extension || extensionDe(previewFile.name) || '—').toUpperCase()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Modificado:</span>
                          <span className="font-medium text-gray-900">{previewFile.fechaModificacion || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Propietario:</span>
                          <span className="font-medium text-gray-900">{previewFile.owner || 'Tú'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Carpeta:</span>
                          <span className="font-medium text-gray-900">{previewFile.carpetaNombre || 'Raíz'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-white border-2 border-dashed border-gray-300 rounded-lg">
                      {cargandoPreview ? (
                        <div className="flex items-center justify-center gap-2 p-8 text-sm text-gray-600">
                          <Loader2 className="h-5 w-5 animate-spin" /> Cargando vista previa…
                        </div>
                      ) : previewUrl && previewFile.name.match(/\.(png|jpg|jpeg|gif|webp)$/i) ? (
                        <div className="flex flex-col items-center gap-3">
                          <img
                            src={previewUrl}
                            alt={previewFile.name}
                            className="max-w-full max-h-96 object-contain rounded-lg shadow-md"
                          />
                          <p className="text-sm text-gray-600 mt-2">Vista previa de imagen</p>
                        </div>
                      ) : previewUrl && previewFile.name.match(/\.pdf$/i) ? (
                        <div className="w-full h-full">
                          <iframe
                            src={previewUrl}
                            className="w-full h-96 rounded-lg border border-gray-300"
                            title={`Vista previa de ${previewFile.name}`}
                          />
                          <p className="text-sm text-gray-600 mt-2 text-center">Vista previa del documento PDF</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-3 p-8 text-center">
                          {previewFile.name.endsWith('.pdf') && (
                            <FileText className="h-16 w-16 text-red-500" />
                          )}
                          {previewFile.name.match(/\.(png|jpg|jpeg)$/i) && (
                            <ImageIcon className="h-16 w-16 text-green-500" />
                          )}
                          {previewFile.name.endsWith('.pptx') && (
                            <FileText className="h-16 w-16 text-orange-500" />
                          )}
                          {previewFile.name.match(/\.(doc|docx)$/i) && (
                            <FileText className="h-16 w-16 text-blue-500" />
                          )}
                          {previewFile.name.match(/\.(xls|xlsx)$/i) && (
                            <FileText className="h-16 w-16 text-green-600" />
                          )}
                          {!previewFile.name.match(/\.(pdf|png|jpg|jpeg|pptx|doc|docx|xls|xlsx)$/i) && (
                            <File className="h-16 w-16 text-gray-400" />
                          )}
                          <div>
                            <p className="text-gray-900 font-medium">Vista previa del archivo</p>
                            <p className="text-sm text-gray-500 mt-1">
                              Este tipo de archivo no admite vista previa; puedes abrirlo en una pestaña o descargarlo.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-gray-900">Historial de actividad</h4>
                        <button
                          type="button"
                          onClick={() => recargarHistorial()}
                          className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
                        >
                          <RefreshCw className="h-3 w-3" /> Actualizar
                        </button>
                      </div>
                      {cargandoHistorial ? (
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Loader2 className="h-4 w-4 animate-spin" /> Cargando historial…
                        </div>
                      ) : errorHistorial ? (
                        <div className="flex items-center justify-between gap-2 text-sm text-red-600">
                          <span>No se pudo cargar el historial</span>
                          <button type="button" onClick={() => recargarHistorial()} className="text-xs text-blue-600 underline">
                            Reintentar
                          </button>
                        </div>
                      ) : historialArchivo.length === 0 ? (
                        <p className="text-sm text-gray-600">Sin movimientos registrados para este archivo.</p>
                      ) : (
                        <div className="divide-y">
                          {historialArchivo.map((entrada) => (
                            <div key={entrada.id} className="py-2">
                              <p className="text-sm">
                                <span className="font-semibold">{entrada.nombreUsuario || 'Sistema'}</span>{' '}
                                <span className="text-gray-600">{entrada.accion}</span>{' '}
                                {entrada.nombreNuevo && (
                                  <span className="font-medium">{entrada.nombreNuevo}</span>
                                )}
                              </p>
                              <p className="text-xs text-gray-500">
                                {formatearFechaHora(entrada.fechaAccion)}
                                {entrada.detalles ? ` · ${entrada.detalles}` : ''}
                                {entrada.nombreAnterior && entrada.nombreAnterior !== entrada.nombreNuevo
                                  ? ` · Antes: ${entrada.nombreAnterior}`
                                  : ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t bg-gray-50 flex justify-between">
                <div className="flex gap-2">
                  {previewFile.type !== 'folder' && (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => descargarArchivo(previewFile)}
                        disabled={descargando}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Descargar
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => abrirArchivoEnPestana(previewFile)}
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Abrir en pestaña
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => {
                      cerrarPreview();
                      handleShare(previewFile);
                    }}
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Compartir
                  </Button>
                </div>
                <Button onClick={cerrarPreview}>
                  Cerrar
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Footer con distribución correcta */}
        <Footer />
      </div>
    </div>
  );
};

export default MisArchivos;
