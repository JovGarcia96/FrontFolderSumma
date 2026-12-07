import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Home, 
  Shield, 
  TrendingUp, 
  Users, 
  Smartphone,
  ChevronLeft,
  CreditCard,
  FolderOpen,
  Search,
  Building2,
  Phone,
  Mail,
  MapPin,
  Hash,
  User,
  FileText,
  Eye,
  X,
  CheckCircle,
  Globe,
  Calendar,
  ArrowLeft,
  Save,
  Ban,
  Download,
  Share2,
  Clock,
  Copy,
  Clipboard,
  Move,
  SortAsc,
  Grid3X3,
  List,
  Settings,
  UserCheck,
  AlertCircle,
  CloudUpload,
  Upload,
  Files,
  Grid,
  Loader2,
  RefreshCw,
  ChevronDown,
  TrendingUp as TrendingUpIcon
} from 'lucide-react';
import {
  usePlataformas,
  useCuentasFintech,
  useCarpetas,
  useDirectorio,
  useComparticionesEnviadas,
} from '../../hooks/queries';
import {
  adaptPlataforma,
  adaptCuentaFintech,
  adaptCarpeta,
  adaptArchivo,
  adaptDirectorio,
  adaptComparticion,
  toApiPlataforma,
  toApiCuentaFintech,
} from '../../apis/adapters';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { plataformasFintechService, cuentasFintechService } from '../../apis/services/catalogos';
import { archivosService, carpetasService, guardarBlob } from '../../apis/services/archivos';
import { comparticionesService } from '../../apis/services/comparticiones';
import { normalizarTexto } from '../../utils/format';

/**
 * Claves de caché que invalida este módulo.
 * - plataformas/cuentasFintech: catálogos de banca de segundo piso.
 * - ['carpetas'] y ['archivos']: se invalidan como prefijo porque la vista usa
 *   filtros (moduloOrigen) y la caché guarda una entrada por combinación.
 * - enviadas/recibidas: las comparticiones cambian al guardar permisos.
 */
const CLAVE_CARPETAS = ['carpetas'];
const CLAVE_ARCHIVOS = ['archivos'];
const CLAVE_COMPARTICIONES = [queryKeys.enviadas, queryKeys.recibidas];

/** Opciones del menú "Ordenar" de la vista de carpetas. */
const OPCIONES_ORDEN = [
  { valor: 'nombre-asc', etiqueta: 'Nombre (A-Z)' },
  { valor: 'nombre-desc', etiqueta: 'Nombre (Z-A)' },
  { valor: 'documentos', etiqueta: 'Más documentos' },
  { valor: 'recientes', etiqueta: 'Registro más reciente' },
];

const PLATAFORMA_FORM_VACIO = {
  nombrePlataforma: '',
  descripcion: '',
  activo: true,
};

const CUENTA_FORM_VACIO = {
  numeroCuenta: '',
  clabe: '',
  sucursal: '',
  cliente: '',
  telefono: '',
  correo: '',
  domicilio: '',
  firmante: '',
  estatus: 'Activa',
};

const SIN_PERMISOS = { ver: false, modificar: false, eliminar: false, imprimir: false };

/** El DELETE de cuentas es una baja lógica (estado = 'inactiva'). */
const esCuentaDadaDeBaja = (estatus = '') => normalizarTexto(estatus) === 'inactiva';

/** Tamaño legible (KB o MB) de un archivo del detalle de carpeta. */
const formatearTamanoArchivo = (archivo = {}) => {
  const bytes = Number(archivo.tamano) || 0;
  if (bytes > 0) {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;
  }
  return archivo.size || '—';
};

/**
 * El backend exige un Código obligatorio (máx. 10) al registrar una plataforma y el
 * modal no lo captura: se deriva del nombre para no enviar un valor arbitrario.
 */
const codigoDesdeNombre = (nombre = '') => {
  const base = normalizarTexto(nombre).replace(/[^a-z0-9]/g, '').toUpperCase();
  return (base || 'FT').slice(0, 10);
};

/** El backend solo acepta 'moral' o 'fisica' en tipoPersona. */
const tipoPersonaApi = (tipo) => {
  switch (tipo) {
    case 'Persona Fisica':
      return 'fisica';
    case 'Persona Moral':
    case 'Empresa':
      return 'moral';
    default:
      return null;
  }
};

const BancaSegundoPiso = () => {
  const navigate = useNavigate();
  
  // Estados para las nuevas funcionalidades
  const [activeView, setActiveView] = useState("carpetas"); // "carpetas" o "plataformas"
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPlataformaId, setSelectedPlataformaId] = useState(null);
  const [showCuentasView, setShowCuentasView] = useState(false);

  // Estados para modales
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [selectedPlataformaInfoId, setSelectedPlataformaInfoId] = useState(null);

  // Mapeo de iconos para cada plataforma
  const platformIcons = {
    'KLU': '/assets/logos/klu.png',
    'NETPAY': '/assets/logos/netpay.jpg',
    'NU': '/assets/logos/nu.jpg',
    'KLAR': '/assets/logos/klar.webp'
  };

  // ── Lectura de datos ──────────────────────────────────────────────────────
  const {
    data: plataformasDto = [],
    isLoading: cargandoPlataformas,
    isError: errorPlataformas,
    error: errorPlataformasDetalle,
    refetch: recargarPlataformas,
    isFetching: recargandoPlataformas,
  } = usePlataformas();

  const plataformas = useMemo(
    () =>
      (Array.isArray(plataformasDto) ? plataformasDto : []).map((dto, indice) =>
        adaptPlataforma(dto, indice)
      ),
    [plataformasDto]
  );

  const {
    data: cuentasDto = [],
    isLoading: cargandoCuentas,
    isError: errorCuentas,
    error: errorCuentasDetalle,
    refetch: recargarCuentas,
    isFetching: recargandoCuentas,
  } = useCuentasFintech();

  const cuentasFintech = useMemo(
    () =>
      (Array.isArray(cuentasDto) ? cuentasDto : []).map((dto) => adaptCuentaFintech(dto)),
    [cuentasDto]
  );

  // Cuentas agrupadas por plataforma (se excluyen las dadas de baja lógicamente).
  const cuentasPorPlataforma = useMemo(() => {
    const mapa = new Map();
    cuentasFintech.forEach((cuenta) => {
      if (esCuentaDadaDeBaja(cuenta.estatus)) return;
      const clave = Number(cuenta.plataformaId);
      if (!mapa.has(clave)) mapa.set(clave, []);
      mapa.get(clave).push(cuenta);
    });
    return mapa;
  }, [cuentasFintech]);

  const cuentasDePlataforma = (plataformaId) =>
    cuentasPorPlataforma.get(Number(plataformaId)) || [];

  const {
    data: carpetasDto = [],
    isLoading: cargandoCarpetas,
    isError: errorCarpetas,
    error: errorCarpetasDetalle,
    refetch: recargarCarpetas,
    isFetching: recargandoCarpetas,
  } = useCarpetas({ moduloOrigen: 'banca_segundopiso' });

  const carpetas = useMemo(
    () =>
      (Array.isArray(carpetasDto) ? carpetasDto : []).map((dto, indice) =>
        adaptCarpeta(dto, indice)
      ),
    [carpetasDto]
  );

  const {
    data: directorioDto = [],
    isLoading: cargandoDirectorio,
    isError: errorDirectorio,
    refetch: recargarDirectorio,
  } = useDirectorio();

  const usuarios = useMemo(
    () =>
      (Array.isArray(directorioDto) ? directorioDto : []).map((dto) => adaptDirectorio(dto)),
    [directorioDto]
  );

  const { data: compartidasDto = [] } = useComparticionesEnviadas();

  const compartidas = useMemo(
    () =>
      (Array.isArray(compartidasDto) ? compartidasDto : []).map((dto) => adaptComparticion(dto)),
    [compartidasDto]
  );

  // ── Mutaciones (cada una invalida solo las claves que cambia) ────────────
  const crearPlataforma = useApiMutation(
    (payload) => plataformasFintechService.crear(payload),
    { invalidate: [queryKeys.plataformas] }
  );
  const actualizarPlataforma = useApiMutation(
    ({ id, payload }) => plataformasFintechService.actualizar(id, payload),
    { invalidate: [queryKeys.plataformas] }
  );
  const eliminarPlataforma = useApiMutation(
    (id) => plataformasFintechService.eliminar(id),
    { invalidate: [queryKeys.plataformas] }
  );

  const crearCuenta = useApiMutation(
    (payload) => cuentasFintechService.crear(payload),
    { invalidate: [queryKeys.cuentasFintech] }
  );
  const actualizarCuenta = useApiMutation(
    ({ id, payload }) => cuentasFintechService.actualizar(id, payload),
    { invalidate: [queryKeys.cuentasFintech] }
  );
  const eliminarCuenta = useApiMutation(
    (id) => cuentasFintechService.eliminar(id),
    { invalidate: [queryKeys.cuentasFintech] }
  );

  const crearCarpeta = useApiMutation(
    (payload) => carpetasService.crear(payload),
    { invalidate: [CLAVE_CARPETAS] }
  );
  const renombrarCarpeta = useApiMutation(
    ({ id, nombre }) => carpetasService.renombrar(id, nombre),
    { invalidate: [CLAVE_CARPETAS] }
  );
  const moverCarpeta = useApiMutation(
    ({ id, nombre, carpetaPadreId }) => carpetasService.mover(id, nombre, carpetaPadreId),
    { invalidate: [CLAVE_CARPETAS] }
  );
  const eliminarCarpeta = useApiMutation(
    (id) => carpetasService.eliminar(id),
    { invalidate: [CLAVE_CARPETAS] }
  );
  const subirArchivo = useApiMutation(
    ({ archivo, carpetaId }) =>
      archivosService.subir(archivo, { carpetaId, moduloOrigen: 'banca_segundopiso' }),
    { invalidate: [CLAVE_CARPETAS, CLAVE_ARCHIVOS] }
  );
  const eliminarArchivo = useApiMutation((id) => archivosService.eliminar(id), {
    invalidate: [CLAVE_CARPETAS, CLAVE_ARCHIVOS],
  });

  const compartirCarpeta = useApiMutation(
    (payload) => comparticionesService.crear(payload),
    { invalidate: CLAVE_COMPARTICIONES }
  );
  const actualizarComparticion = useApiMutation(
    ({ id, payload }) => comparticionesService.actualizar(id, payload),
    { invalidate: CLAVE_COMPARTICIONES }
  );
  const revocarComparticion = useApiMutation(
    (id) => comparticionesService.revocar(id),
    { invalidate: CLAVE_COMPARTICIONES }
  );

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCreateCuentaDialogOpen, setIsCreateCuentaDialogOpen] = useState(false);
  const [isEditCuentaDialogOpen, setIsEditCuentaDialogOpen] = useState(false);
  const [isViewCuentaDialogOpen, setIsViewCuentaDialogOpen] = useState(false);
  const [isDeleteCuentaDialogOpen, setIsDeleteCuentaDialogOpen] = useState(false);
  const [viewingCuenta, setViewingCuenta] = useState(null);
  const [deletingCuentaId, setDeletingCuentaId] = useState(null);
  const [editingPlataforma, setEditingPlataforma] = useState(null);
  const [editingCuenta, setEditingCuenta] = useState(null);
  const [formData, setFormData] = useState(PLATAFORMA_FORM_VACIO);
  const [cuentaFormData, setCuentaFormData] = useState(CUENTA_FORM_VACIO);

  // Estados para funcionalidades de carpetas
  const [selectedItems, setSelectedItems] = useState([]);
  const [clipboard, setClipboard] = useState({ items: [], action: null });
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [itemToRename, setItemToRename] = useState(null);
  const [newItemName, setNewItemName] = useState('');
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveDestination, setMoveDestination] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderType, setNewFolderType] = useState('Persona Moral');
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [selectedFolderForProgress, setSelectedFolderForProgress] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [selectedFolderForPermissions, setSelectedFolderForPermissions] = useState(null);
  const [folderPermissions, setFolderPermissions] = useState({});
  const [tabCarpetas, setTabCarpetas] = useState('todas');
  const [orden, setOrden] = useState('nombre-asc');
  const [menuOrdenAbierto, setMenuOrdenAbierto] = useState(false);
  const [detailFolder, setDetailFolder] = useState(null);
  const [detailFiles, setDetailFiles] = useState([]);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [archivosProgreso, setArchivosProgreso] = useState(null);
  const [cargandoProgreso, setCargandoProgreso] = useState(false);

  // Plataforma seleccionada: se guarda el id y se deriva el objeto para que la vista
  // refleje los cambios que llegan por la invalidación de la caché.
  const selectedPlataforma = useMemo(
    () => plataformas.find((plataforma) => plataforma.id === selectedPlataformaId) || null,
    [plataformas, selectedPlataformaId]
  );
  const selectedPlataformaInfo = useMemo(
    () => plataformas.find((plataforma) => plataforma.id === selectedPlataformaInfoId) || null,
    [plataformas, selectedPlataformaInfoId]
  );

  const cuentasPlataforma = selectedPlataforma
    ? cuentasDePlataforma(selectedPlataforma.id)
    : [];
  const cuentasInfo = selectedPlataformaInfo
    ? cuentasDePlataforma(selectedPlataformaInfo.id)
    : [];

  // Carga los archivos de la carpeta para calcular el progreso del modal.
  const cargarArchivosProgreso = async (carpetaId) => {
    setCargandoProgreso(true);
    setArchivosProgreso(null);
    try {
      const respuesta = await archivosService.listar({ carpetaId });
      const lista = Array.isArray(respuesta) ? respuesta : respuesta?.items || [];
      setArchivosProgreso(lista.map(adaptArchivo));
    } catch {
      // Si no se pueden leer los archivos se muestra la explicación del progreso.
      setArchivosProgreso(null);
    } finally {
      setCargandoProgreso(false);
    }
  };

  // Función para abrir modal de progreso
  const openProgressModal = (folder) => {
    setSelectedFolderForProgress(folder);
    setShowProgressModal(true);
    if (folder?.id) cargarArchivosProgreso(folder.id);
  };

  // Función para cerrar modal de progreso
  const closeProgressModal = () => {
    setShowProgressModal(false);
    setSelectedFolderForProgress(null);
    setArchivosProgreso(null);
  };

  // Datos derivados para la barra de progreso del modal de progreso.
  const progresoDocumentos = useMemo(() => {
    const carpeta = selectedFolderForProgress;
    if (!carpeta) {
      return { total: 0, conArchivo: 0, pendientes: 0, porcentaje: 0, infoDisponible: false };
    }

    const archivos = archivosProgreso || [];
    const declarados = Math.max(
      Number(carpeta.documentos) || 0,
      Number(carpeta.totalArchivos) || 0
    );
    const total = Math.max(declarados, archivos.length);
    const conArchivo = archivosProgreso !== null
      ? Math.min(archivos.length, total)
      : Math.min(Number(carpeta.totalArchivos) || 0, total);

    return {
      total,
      conArchivo,
      pendientes: Math.max(total - conArchivo, 0),
      porcentaje: total > 0 ? Math.round((conArchivo / total) * 100) : 0,
      infoDisponible: archivosProgreso !== null,
    };
  }, [selectedFolderForProgress, archivosProgreso]);

  // Función para abrir modal de subir archivo (con carpeta destino opcional)
  const handleUploadClick = (carpetaId = '') => {
    setUploadFolderId(carpetaId ? String(carpetaId) : '');
    setShowUploadModal(true);
  };

  // Función para cerrar modal de subir archivo
  const closeUploadModal = () => {
    setShowUploadModal(false);
  };

  const cargarArchivosCarpeta = async (carpetaId) => {
    setCargandoDetalle(true);
    try {
      const respuesta = await archivosService.listar({ carpetaId });
      const lista = Array.isArray(respuesta) ? respuesta : respuesta?.items || [];
      setDetailFiles(lista.map(adaptArchivo));
    } catch (error) {
      toast.error(error.message || 'No se pudieron cargar los archivos');
      setDetailFiles([]);
    } finally {
      setCargandoDetalle(false);
    }
  };

  // Función para procesar archivos subidos: sube cada archivo a la carpeta elegida.
  const handleProcessUploadedFiles = async (archivos, carpetaId) => {
    const destino = carpetaId ? Number(carpetaId) : null;
    let subidos = 0;
    let ultimoError = null;

    for (const archivo of archivos) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await subirArchivo.mutateAsync({ archivo, carpetaId: destino });
        subidos += 1;
      } catch (error) {
        ultimoError = error;
      }
    }

    if (subidos > 0) toast.success(`${subidos} archivo(s) subido(s)`);
    if (ultimoError) {
      toast.error(ultimoError.message || 'No se pudieron subir todos los archivos');
    }
    if (detailFolder) await cargarArchivosCarpeta(detailFolder.id);
    return subidos > 0 && !ultimoError;
  };

  const descargarArchivoDetalle = async (archivo) => {
    try {
      const { blob, nombre } = await archivosService.descargar(archivo.id);
      guardarBlob(blob, nombre && nombre !== 'archivo' ? nombre : archivo.nombre);
      toast.success('Descarga iniciada');
    } catch (error) {
      toast.error(error.message || 'No se pudo descargar el archivo');
    }
  };

  const eliminarArchivoDetalle = async (archivo) => {
    try {
      await eliminarArchivo.mutateAsync(archivo.id);
      toast.success('Archivo eliminado');
      if (detailFolder) await cargarArchivosCarpeta(detailFolder.id);
    } catch (error) {
      toast.error(error.message || 'No se pudo eliminar el archivo');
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

  // Función para copiar (el portapapeles vive en memoria del componente)
  const handleCopy = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para copiar');
      return;
    }
    
    const itemsToCopy = carpetas
      .filter(carpeta => selectedItems.includes(carpeta.id))
      .map(carpeta => ({ ...carpeta }));
    
    setClipboard({ items: itemsToCopy, action: 'copy' });
    toast.success(`${itemsToCopy.length} elemento(s) copiado(s)`);
  };

  // Función para obtener nombre incremental
  const getIncrementalName = (baseName) => {
    const existingNames = carpetas.map(c => (c.nombre || '').toLowerCase());
    
    if (!existingNames.includes(baseName.toLowerCase())) {
      return baseName;
    }
    
    let counter = 1;
    let newName = `${baseName} (${counter})`;
    
    while (existingNames.includes(newName.toLowerCase())) {
      counter++;
      newName = `${baseName} (${counter})`;
    }
    
    return newName;
  };

  // Función para pegar: el backend no expone "copiar carpeta", así que se crea
  // una carpeta nueva con el nombre incremental en la misma ubicación.
  const handlePaste = async () => {
    if (clipboard.items.length === 0) {
      toast.error('No hay elementos en el portapapeles');
      return;
    }

    try {
      for (const item of clipboard.items) {
        // eslint-disable-next-line no-await-in-loop
        await crearCarpeta.mutateAsync({
          nombre: getIncrementalName(item.nombre),
          carpetaPadreId: item.carpetaPadreId ?? null,
          moduloOrigen: item.moduloOrigen || 'banca_segundopiso',
          tipoPersona: item.tipoPersona || null,
        });
      }
      toast.success(`${clipboard.items.length} elemento(s) pegado(s)`);
      setSelectedItems([]);
    } catch (error) {
      toast.error(error.message || 'No se pudieron pegar los elementos');
    }
  };

  // Función para renombrar
  const handleRename = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona un elemento para renombrar');
      return;
    }
    if (selectedItems.length > 1) {
      toast.error('Solo puedes renombrar un elemento a la vez');
      return;
    }
    
    const carpeta = carpetas.find(c => c.id === selectedItems[0]);
    if (carpeta) {
      setItemToRename(carpeta);
      setNewItemName(carpeta.nombre);
      setShowRenameModal(true);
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

  // Función para eliminar
  const handleDelete = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos un elemento para eliminar');
      return;
    }
    setShowDeleteModal(true);
  };

  // Carpetas compartidas: ids de carpetas con compartición vigente.
  const idsCarpetasCompartidas = useMemo(
    () =>
      new Set(
        compartidas
          .filter(
            (c) => normalizarTexto(c.tipoRecurso) === 'carpeta' && c.activo && !c.expirada
          )
          .map((c) => Number(c.recursoId))
      ),
    [compartidas]
  );

  // Búsqueda, pestaña y ordenamiento sobre las carpetas del módulo.
  const filteredCarpetas = useMemo(() => {
    const termino = normalizarTexto(searchTerm);
    let lista = carpetas.filter((carpeta) =>
      normalizarTexto(carpeta.nombre).includes(termino)
    );

    if (tabCarpetas === 'compartidas') {
      lista = lista.filter((carpeta) => idsCarpetasCompartidas.has(Number(carpeta.id)));
    } else if (tabCarpetas === 'recientes') {
      lista = [...lista].sort((a, b) => Number(b.id || 0) - Number(a.id || 0)).slice(0, 5);
    }

    const comparadores = {
      'nombre-asc': (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
      'nombre-desc': (a, b) => b.nombre.localeCompare(a.nombre, 'es'),
      documentos: (a, b) => (b.totalArchivos || 0) - (a.totalArchivos || 0),
      recientes: (a, b) => Number(b.id || 0) - Number(a.id || 0),
    };

    return [...lista].sort(comparadores[orden] || comparadores['nombre-asc']);
  }, [carpetas, searchTerm, tabCarpetas, orden, idsCarpetasCompartidas]);

  // Función para abrir carpeta: modal con los archivos reales de la carpeta.
  const openFolder = (carpeta) => {
    setDetailFolder(carpeta);
    cargarArchivosCarpeta(carpeta.id);
  };

  // Función para confirmar renombrado
  const confirmRenameModal = () => {
    if (!itemToRename?.id) return;
    if (!newItemName || !newItemName.trim()) {
      toast.error('El nombre no puede estar vacío');
      return;
    }

    renombrarCarpeta.mutate(
      { id: itemToRename.id, nombre: newItemName.trim() },
      {
        onSuccess: () => {
          toast.success('Carpeta renombrada');
          setShowRenameModal(false);
          setItemToRename(null);
          setNewItemName('');
        },
        onError: (error) => toast.error(error.message || 'No se pudo renombrar la carpeta'),
      }
    );
  };

  // Función para confirmar movimiento
  const confirmMoveModal = () => {
    if (!moveDestination) {
      toast.error('Selecciona una carpeta de destino');
      return;
    }
    
    const destinationCarpeta = carpetas.find(c => c.id === moveDestination);
    const aMover = carpetas.filter(
      c => selectedItems.includes(c.id) && c.id !== moveDestination
    );

    if (aMover.length === 0) {
      toast.error('Selecciona carpetas distintas de la carpeta destino');
      return;
    }

    Promise.all(
      aMover.map(carpeta =>
        moverCarpeta.mutateAsync({
          id: carpeta.id,
          nombre: carpeta.nombre,
          carpetaPadreId: moveDestination,
        })
      )
    )
      .then(() => {
        toast.success(`Elementos movidos a "${destinationCarpeta?.nombre}"`);
        setShowMoveModal(false);
        setMoveDestination(null);
        setSelectedItems([]);
      })
      .catch((error) => toast.error(error.message || 'No se pudieron mover los elementos'));
  };

  // Función para confirmar eliminación
  const confirmDeleteModal = () => {
    const aEliminar = carpetas.filter(c => selectedItems.includes(c.id));

    if (aEliminar.length === 0) {
      toast.error('Selecciona al menos un elemento para eliminar');
      return;
    }

    Promise.all(aEliminar.map(carpeta => eliminarCarpeta.mutateAsync(carpeta.id)))
      .then(() => {
        toast.success('Elemento(s) eliminado(s) correctamente');
        setShowDeleteModal(false);
        setSelectedItems([]);
      })
      .catch((error) => toast.error(error.message || 'No se pudieron eliminar los elementos'));
  };

  // Función para compartir
  const handleShare = () => {
    if (selectedItems.length === 0) {
      toast.error("Selecciona al menos una carpeta para compartir");
      return;
    }
    const carpeta = carpetas.find(c => c.id === selectedItems[0]);
    if (carpeta) {
      openPermissionsModal(carpeta);
    }
  };

  const handleCreateFolder = () => {
    setShowCreateFolderModal(true);
  };
  
  const confirmCreateFolder = () => {
    if (!newFolderName || !newFolderName.trim()) {
      toast.error("El nombre de la carpeta no puede estar vacio");
      return;
    }

    crearCarpeta.mutate(
      {
        nombre: newFolderName.trim(),
        carpetaPadreId: null,
        moduloOrigen: 'banca_segundopiso',
        tipoPersona: tipoPersonaApi(newFolderType),
      },
      {
        onSuccess: () => {
          toast.success('Carpeta creada correctamente');
          setShowCreateFolderModal(false);
          setNewFolderName("");
          setNewFolderType("Persona Moral");
        },
        onError: (error) => toast.error(error.message || 'No se pudo crear la carpeta'),
      }
    );
  };
  
  const openPermissionsModal = (carpeta) => {
    setSelectedFolderForPermissions(carpeta);
    // Los permisos iniciales salen de las comparticiones reales de esa carpeta.
    setFolderPermissions(prev => {
      if (prev[carpeta.id]) return prev;
      const inicial = {};
      compartidas
        .filter(
          (c) =>
            normalizarTexto(c.tipoRecurso) === 'carpeta' &&
            Number(c.recursoId) === Number(carpeta.id) &&
            c.activo &&
            !c.expirada
        )
        .forEach((c) => {
          const permisos = {
            ver: c.permissions.ver,
            modificar: c.permissions.modificar,
            eliminar: c.permissions.eliminar,
            imprimir: c.permissions.imprimir,
          };
          inicial[c.usuarioDestinoId] = {
            comparticionId: c.id,
            fechaExpiracionISO: c.fechaExpiracionISO,
            ...permisos,
            // Copia del estado guardado para no reenviar permisos sin cambios.
            inicial: permisos,
          };
        });
      return { ...prev, [carpeta.id]: inicial };
    });
    setShowPermissionsModal(true);
  };
  
  const updatePermission = (userId, permission, value) => {
    if (!selectedFolderForPermissions) return;
    setFolderPermissions(prev => ({
      ...prev,
      [selectedFolderForPermissions.id]: {
        ...prev[selectedFolderForPermissions.id],
        [userId]: {
          ...SIN_PERMISOS,
          ...prev[selectedFolderForPermissions.id]?.[userId],
          [permission]: value
        }
      }
    }));
  };

  const permisosDeUsuario = (userId) => {
    if (!selectedFolderForPermissions) return SIN_PERMISOS;
    return folderPermissions[selectedFolderForPermissions.id]?.[userId] || SIN_PERMISOS;
  };

  /**
   * El API solo acepta niveles ("ver", "leer", "editar", "compartir") y la interfaz
   * tiene cuatro casillas: se envía el nivel más alto marcado. "Eliminar" se traduce
   * a "compartir" porque no existe un nivel de borrado en el contrato actual.
   */
  const nivelDesdePermisos = (permisos) => {
    if (permisos.eliminar) return 'compartir';
    if (permisos.modificar) return 'editar';
    if (permisos.imprimir) return 'leer';
    if (permisos.ver) return 'ver';
    return null;
  };

  const savePermissionChanges = async () => {
    const carpeta = selectedFolderForPermissions;
    if (!carpeta) return;

    const entradas = Object.entries(folderPermissions[carpeta.id] || {});
    const operaciones = [];

    const CLAVES_PERMISO = ['ver', 'modificar', 'eliminar', 'imprimir'];

    entradas.forEach(([usuarioId, permisos]) => {
      const nivel = nivelDesdePermisos(permisos);
      if (permisos.comparticionId) {
        const sinCambios =
          permisos.inicial &&
          CLAVES_PERMISO.every((clave) => Boolean(permisos.inicial[clave]) === Boolean(permisos[clave]));
        if (sinCambios) return;
        if (!nivel) {
          operaciones.push(revocarComparticion.mutateAsync(permisos.comparticionId));
        } else {
          operaciones.push(
            actualizarComparticion.mutateAsync({
              id: permisos.comparticionId,
              payload: { permiso: nivel, fechaExpiracion: permisos.fechaExpiracionISO || null },
            })
          );
        }
      } else if (nivel) {
        operaciones.push(
          compartirCarpeta.mutateAsync({
            tipoRecurso: 'carpeta',
            recursoId: carpeta.id,
            usuarioDestinoId: Number(usuarioId),
            permiso: nivel,
          })
        );
      }
    });

    if (operaciones.length === 0) {
      setShowPermissionsModal(false);
      return;
    }

    try {
      await Promise.all(operaciones);
      toast.success('Permisos actualizados');
      setShowPermissionsModal(false);
    } catch (error) {
      toast.error(error.message || 'No se pudieron guardar los permisos');
    }
  };

  // Función para manejar vista de información
  const handleViewInfo = (plataforma) => {
    setSelectedPlataformaInfoId(plataforma.id);
    setShowInfoModal(true);
  };

  const handleCreate = () => {
    if (!formData.nombrePlataforma?.trim()) {
      toast.error('El nombre de la plataforma es obligatorio');
      return;
    }

    crearPlataforma.mutate(
      toApiPlataforma({
        ...formData,
        codigo: codigoDesdeNombre(formData.nombrePlataforma),
      }),
      {
        onSuccess: () => {
          toast.success('Plataforma registrada');
          setFormData(PLATAFORMA_FORM_VACIO);
          setIsCreateDialogOpen(false);
        },
        onError: (error) => toast.error(error.message || 'No se pudo registrar la plataforma'),
      }
    );
  };

  const handleEdit = (plataforma) => {
    setEditingPlataforma(plataforma);
    setFormData({
      nombrePlataforma: plataforma.nombrePlataforma,
      descripcion: plataforma.descripcion,
      activo: plataforma.activo,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = () => {
    if (!editingPlataforma) return;

    actualizarPlataforma.mutate(
      {
        id: editingPlataforma.id,
        payload: toApiPlataforma({
          ...editingPlataforma,
          ...formData,
          codigo: editingPlataforma.codigo || codigoDesdeNombre(formData.nombrePlataforma),
        }),
      },
      {
        onSuccess: () => {
          toast.success('Plataforma actualizada');
          setEditingPlataforma(null);
          setFormData(PLATAFORMA_FORM_VACIO);
          setIsEditDialogOpen(false);
        },
        onError: (error) => toast.error(error.message || 'No se pudo actualizar la plataforma'),
      }
    );
  };

  const handleDeletePlataforma = (id) => {
    eliminarPlataforma.mutate(id, {
      onSuccess: () => {
        toast.success('Plataforma desactivada');
        if (selectedPlataformaId === id) {
          setShowCuentasView(false);
          setSelectedPlataformaId(null);
        }
      },
      onError: (error) => toast.error(error.message || 'No se pudo desactivar la plataforma'),
    });
  };

  const toggleActivo = (id) => {
    const plataforma = plataformas.find((p) => p.id === id);
    if (!plataforma) return;

    actualizarPlataforma.mutate(
      {
        id,
        payload: toApiPlataforma({ ...plataforma, activo: !plataforma.activo }),
      },
      {
        onSuccess: () => toast.success('Estado operativo actualizado'),
        onError: (error) => toast.error(error.message || 'No se pudo cambiar el estado'),
      }
    );
  };

  const handleNavigation = (path) => {
    navigate(path);
  };

  // Función para obtener el icono de la plataforma
  const getPlatformIcon = (platformName) => {
    return platformIcons[(platformName || '').toUpperCase()] || null;
  };

  const getFolderIcon = (color) => {
    const iconClass = `h-6 w-6`;
    switch(color) {
      case 'blue':
        return <FolderOpen className={`${iconClass} text-blue-500`} />;
      case 'green':
        return <FileText className={`${iconClass} text-green-500`} />;
      case 'purple':
        return <FileText className={`${iconClass} text-purple-500`} />;
      case 'orange':
        return <FolderOpen className={`${iconClass} text-orange-500`} />;
      case 'red':
        return <FolderOpen className={`${iconClass} text-red-500`} />;
      case 'gray':
        return <FileText className={`${iconClass} text-gray-500`} />;
      default:
        return <FolderOpen className={`${iconClass} text-blue-500`} />;
    }
  };

  // Función para manejar clic en plataforma
  const handlePlataformaClick = (plataforma) => {
    setSelectedPlataformaId(plataforma.id);
    setShowCuentasView(true);
  };

  // Función para volver a la vista de plataformas
  const handleBackToPlataformas = () => {
    setShowCuentasView(false);
    setSelectedPlataformaId(null);
  };

  // Funciones para CRUD de cuentas
  const handleCreateCuenta = () => {
    if (!selectedPlataforma) return;

    crearCuenta.mutate(toApiCuentaFintech(cuentaFormData, selectedPlataforma.id), {
      onSuccess: () => {
        toast.success('Cuenta agregada');
        setCuentaFormData(CUENTA_FORM_VACIO);
        setIsCreateCuentaDialogOpen(false);
      },
      onError: (error) => toast.error(error.message || 'No se pudo agregar la cuenta'),
    });
  };

  const handleEditCuenta = (cuenta) => {
    setEditingCuenta(cuenta);
    setCuentaFormData({
      numeroCuenta: cuenta.numeroCuenta || '',
      clabe: cuenta.clabe || '',
      sucursal: cuenta.sucursal || '',
      cliente: cuenta.cliente || '',
      telefono: cuenta.telefono || '',
      correo: cuenta.correo || '',
      domicilio: cuenta.domicilio || '',
      firmante: cuenta.firmante || '',
      estatus: cuenta.estatus || 'Activa'
    });
    setIsEditCuentaDialogOpen(true);
  };

  // Nueva función para ver detalles de cuenta
  const handleViewCuenta = (cuenta) => {
    setViewingCuenta(cuenta);
    setIsViewCuentaDialogOpen(true);
  };

  // Nueva función para abrir modal de eliminar
  const openDeleteModal = (cuentaId) => {
    setDeletingCuentaId(cuentaId);
    setIsDeleteCuentaDialogOpen(true);
  };

  // Nueva función para confirmar eliminación
  const confirmDeleteCuenta = () => {
    if (!deletingCuentaId) return;

    eliminarCuenta.mutate(deletingCuentaId, {
      onSuccess: () => {
        toast.success('Cuenta eliminada');
        setIsDeleteCuentaDialogOpen(false);
        setDeletingCuentaId(null);
      },
      onError: (error) => toast.error(error.message || 'No se pudo eliminar la cuenta'),
    });
  };

  const handleUpdateCuenta = () => {
    if (!editingCuenta || !selectedPlataforma) return;

    actualizarCuenta.mutate(
      {
        id: editingCuenta.id,
        payload: toApiCuentaFintech(cuentaFormData, selectedPlataforma.id),
      },
      {
        onSuccess: () => {
          toast.success('Cuenta actualizada');
          setEditingCuenta(null);
          setCuentaFormData(CUENTA_FORM_VACIO);
          setIsEditCuentaDialogOpen(false);
        },
        onError: (error) => toast.error(error.message || 'No se pudo actualizar la cuenta'),
      }
    );
  };

  const toggleCuentaEstatus = (cuentaId) => {
    if (!selectedPlataforma) return;

    const cuenta = cuentasDePlataforma(selectedPlataforma.id).find((c) => c.id === cuentaId);
    if (!cuenta) return;

    const nuevoEstatus = normalizarTexto(cuenta.estatus) === 'activa' ? 'Suspendida' : 'Activa';

    actualizarCuenta.mutate(
      {
        id: cuenta.id,
        payload: toApiCuentaFintech(
          { ...cuenta, estatus: nuevoEstatus },
          selectedPlataforma.id
        ),
      },
      {
        onSuccess: () => toast.success('Estatus de la cuenta actualizado'),
        onError: (error) => toast.error(error.message || 'No se pudo cambiar el estatus'),
      }
    );
  };

  // Calcular estadísticas
  const totalPlataformas = plataformas.length;
  const plataformasActivas = plataformas.filter(p => p.activo).length;
  const plataformasInactivas = totalPlataformas - plataformasActivas;
  const tasaActividad = totalPlataformas > 0 ? ((plataformasActivas / totalPlataformas) * 100).toFixed(1) : '0.0';

  // Calcular estadísticas de carpetas
  const totalCategorias = carpetas.length;
  const totalDocumentos = carpetas.reduce((sum, carpeta) => sum + (carpeta.documentos || 0), 0);
  const instituciones = totalPlataformas;
  // Disponibilidad promedio reportada por las plataformas registradas.
  const plataformasConDisponibilidad = plataformas.filter(
    (p) => Number.isFinite(p.disponibilidad) && p.disponibilidad > 0
  );
  const disponibilidad = plataformasConDisponibilidad.length > 0
    ? `${(plataformasConDisponibilidad.reduce((sum, p) => sum + p.disponibilidad, 0) / plataformasConDisponibilidad.length).toFixed(1)}%`
    : '—';

  // Filtrar elementos según el término de búsqueda
  const filteredPlataformas = plataformas.filter(plataforma => 
    normalizarTexto(plataforma.nombrePlataforma).includes(normalizarTexto(searchTerm)) ||
    normalizarTexto(plataforma.descripcion).includes(normalizarTexto(searchTerm))
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        {/* Botón Volver al Inicio */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-3">
          <button 
            onClick={() => handleNavigation('/dashboard')}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          {/* Header Section */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 rounded-xl p-6 text-white shadow-xl mb-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                <CreditCard className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">Banca Segundo Piso</h1>
                <p className="text-blue-100 mt-1">Plataforma integral de gestión financiera con tecnología de vanguardia</p>
                <div className="flex items-center gap-6 mt-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-400" />
                    <span className="text-sm text-blue-100">Sistema Activo</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-blue-300" />
                    <span className="text-sm text-blue-100">Seguridad Bancaria</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-purple-300" />
                    <span className="text-sm text-blue-100">Multi-Institución</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="border-b border-gray-100 px-6">
            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setActiveView("carpetas")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeView === "carpetas"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-blue-600 hover:bg-blue-50"
                  }`}
                >
                  <FolderOpen className="h-4 w-4" />
                  Gestión de Carpetas
                </button>
                <button
                  onClick={() => setActiveView("plataformas")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    activeView === "plataformas"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-blue-600 hover:bg-blue-50"
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  Gestión de Plataformas
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <input
                    type="text"
                    placeholder={activeView === "carpetas" ? "Buscar en documentos financieros..." : "Buscar plataformas..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-64"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Contenido condicional basado en la vista activa */}
          <div className="px-6 py-6">

            {activeView === "carpetas" && (
              <>
                {/* Título y botones principales */}
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">
                      Gestión de Carpetas
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                      Gestiona tus documentos y archivos de forma segura
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => handleUploadClick()}
                      className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors shadow-sm"
                    >
                      <Upload className="h-4 w-4" />
                      Subir Archivo
                    </button>
                    <button
                      type="button"
                      onClick={() => recargarCarpetas()}
                      disabled={recargandoCarpetas}
                      title="Actualizar carpetas"
                      className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-medium transition-colors bg-white disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${recargandoCarpetas ? 'animate-spin' : ''}`} />
                      Actualizar
                    </button>
                    <button 
                      onClick={handleCreateFolder}
                      className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-medium transition-colors bg-white"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva Carpeta
                    </button>
                  </div>
                </div>

                {/* Tarjetas de estadísticas */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                  {/* Total Archivos */}
                  <div className="bg-white rounded-lg border-l-4 border-blue-500 p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Total Archivos</p>
                        <p className="text-2xl font-bold text-blue-600">{totalDocumentos}</p>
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
                        <p className="text-2xl font-bold text-green-600">{totalCategorias}</p>
                      </div>
                      <div className="p-2.5 bg-green-50 rounded-lg">
                        <FolderOpen className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </div>

                  {/* Instituciones */}
                  <div className="bg-white rounded-lg border-l-4 border-purple-500 p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Instituciones</p>
                        <p className="text-2xl font-bold text-purple-600">{instituciones}</p>
                      </div>
                      <div className="p-2.5 bg-purple-50 rounded-lg">
                        <Users className="h-6 w-6 text-purple-600" />
                      </div>
                    </div>
                  </div>

                  {/* Disponibilidad */}
                  <div className="bg-white rounded-lg border-l-4 border-orange-500 p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Disponibilidad</p>
                        <p className="text-2xl font-bold text-orange-600">{disponibilidad}</p>
                      </div>
                      <div className="p-2.5 bg-orange-50 rounded-lg">
                        <TrendingUp className="h-6 w-6 text-orange-600" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pestañas de navegación */}
                <div className="flex items-center gap-8 mb-6 border-b border-gray-200 bg-white px-4">
                  {[
                    { clave: 'todas', etiqueta: 'Mis Archivos', Icono: FolderOpen },
                    { clave: 'compartidas', etiqueta: 'Compartidos', Icono: Share2 },
                    { clave: 'recientes', etiqueta: 'Recientes', Icono: Clock },
                  ].map(({ clave, etiqueta, Icono }) => (
                    <button
                      key={clave}
                      onClick={() => setTabCarpetas(clave)}
                      className={`flex items-center gap-2 px-2 py-3 border-b-2 font-medium text-sm -mb-px transition-colors ${
                        tabCarpetas === clave
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Icono className="h-4 w-4" />
                      {etiqueta}
                    </button>
                  ))}
                </div>

                {/* Toolbar completa */}
                <div className="flex items-center justify-between mb-4 bg-white rounded-lg border border-gray-200 p-2">
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={handleCreateFolder}
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                    >
                      <Plus className="h-4 w-4" />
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
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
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
                    <div className="relative">
                      <button 
                        onClick={() => setMenuOrdenAbierto((abierto) => !abierto)}
                        className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                      >
                        <SortAsc className="h-4 w-4" />
                        <span>Ordenar</span>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      {menuOrdenAbierto && (
                        <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                          {OPCIONES_ORDEN.map((opcion) => (
                            <button
                              key={opcion.valor}
                              onClick={() => {
                                setOrden(opcion.valor);
                                setMenuOrdenAbierto(false);
                              }}
                              className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-50 ${
                                orden === opcion.valor ? 'font-medium text-blue-600' : 'text-gray-700'
                              }`}
                            >
                              {opcion.etiqueta}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button 
                      onClick={() => setViewMode('grid')}
                      title="Vista de cuadrícula"
                      className={`p-2 rounded-md transition-colors ${
                        viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <Grid3X3 className="h-4 w-4" />
                    </button>
                    <button 
                      onClick={() => setViewMode('list')}
                      title="Vista de lista"
                      className={`p-2 rounded-md transition-colors ${
                        viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-gray-700 hover:bg-gray-100'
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
                    <button
                      type="button"
                      onClick={() => recargarCarpetas()}
                      disabled={recargandoCarpetas}
                      title="Actualizar carpetas"
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 hover:bg-gray-100 rounded disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 text-gray-400 ${recargandoCarpetas ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                
                {/* Estado de carga y error de las carpetas */}
                {errorCarpetas && (
                  <BloqueError
                    mensaje={`No se pudieron cargar las carpetas${errorCarpetasDetalle?.message ? `: ${errorCarpetasDetalle.message}` : '.'}`}
                    onReintentar={recargarCarpetas}
                    reintentando={recargandoCarpetas}
                  />
                )}

                {/* Grid de Carpetas */}
                {cargandoCarpetas ? (
                  <BloqueCargando texto="Cargando carpetas…" />
                ) : filteredCarpetas.length === 0 ? (
                  <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-sm text-gray-500">
                    {carpetas.length === 0
                      ? 'Todavía no hay carpetas registradas en este módulo.'
                      : tabCarpetas === 'compartidas'
                      ? 'Ninguna carpeta de este módulo está compartida.'
                      : 'No hay carpetas que coincidan con la búsqueda.'}
                  </div>
                ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                  {filteredCarpetas.map((carpeta) => (
                    <div
                      key={carpeta.id}
                      onClick={() => openFolder(carpeta)}
                      className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-all group relative cursor-pointer"
                    >
                      {/* Checkbox de selección */}
                      <div className="absolute top-3 left-3 z-10">
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(carpeta.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleSelectItem(carpeta.id)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                        />
                      </div>
                      
                      {/* Botones de progreso y compartir */}
                      <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openProgressModal(carpeta);
                          }}
                          className="flex items-center gap-1 px-2 py-1 text-xs text-purple-600 hover:bg-purple-50 rounded transition-colors"
                          title="Ver progreso de documentos"
                        >
                          <TrendingUp className="h-3 w-3" />
                          Progreso
                        </button>
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openPermissionsModal(carpeta);
                          }}
                          className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Compartir carpeta"
                        >
                          <UserCheck className="h-3 w-3" />
                          Compartir
                        </button>
                      </div>
                      
                      {/* Contenido de la carpeta */}
                      <div className="flex flex-col items-center text-center">
                        <div className="mb-3 mt-4">
                          <FolderOpen className="h-12 w-12 text-blue-500 group-hover:text-blue-600 transition-colors" />
                        </div>
                        <h3 className="text-sm font-medium text-gray-900 mb-1 truncate w-full">
                          {carpeta.nombre}
                        </h3>
                        {carpeta.esPropietario === false && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 mt-1 max-w-full truncate"
                            title={`Compartida desde ${carpeta.moduloOrigen === 'tramites_notariales' ? 'Trámites Notariales' : 'otro módulo'} con permisos: ${(carpeta.permisos || []).join(', ') || 'ver'}`}
                          >
                            <Share2 className="h-3 w-3 shrink-0" />
                            Compartida · {(carpeta.permisos || []).slice(0, 3).join(', ') || 'ver'}
                            {(carpeta.permisos || []).length > 3 ? '…' : ''}
                          </span>
                        )}
                        <p className="text-xs text-gray-500">{carpeta.documentos} docs</p>
                        <p className="text-xs text-gray-400 mt-1">{carpeta.fechaActualizacion}</p>
                      </div>
                    </div>
                  ))}
                </div>
                ) : (
                <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="w-10 py-3 px-4" />
                        <th className="text-left py-3 px-4 font-medium text-gray-900">Carpeta</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-900">Documentos</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-900">Tamaño</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-900">Última actualización</th>
                        <th className="text-center py-3 px-4 font-medium text-gray-900">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredCarpetas.map((carpeta) => (
                        <tr key={carpeta.id} className="hover:bg-gray-50">
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={selectedItems.includes(carpeta.id)}
                              onChange={() => toggleSelectItem(carpeta.id)}
                              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <button
                              onClick={() => openFolder(carpeta)}
                              className="flex items-center gap-2 text-sm font-medium text-gray-900 hover:text-blue-700"
                            >
                              <FolderOpen className="h-4 w-4 text-blue-500" />
                              {carpeta.nombre}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-600">{carpeta.totalArchivos || 0}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">{carpeta.tamanoLegible}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">{carpeta.fechaActualizacion}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openProgressModal(carpeta)}
                                className="p-1 text-purple-600 hover:text-purple-800"
                                title="Ver progreso de documentos"
                              >
                                <TrendingUp className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => openPermissionsModal(carpeta)}
                                className="p-1 text-blue-600 hover:text-blue-800"
                                title="Compartir carpeta"
                              >
                                <UserCheck className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleUploadClick(carpeta.id)}
                                className="p-1 text-emerald-600 hover:text-emerald-800"
                                title="Subir archivo a esta carpeta"
                              >
                                <Upload className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </>
            )}

            {activeView === "plataformas" && !showCuentasView && (
              <>
                {/* Stats Cards para Plataformas - Diseño como Banca Primer Piso */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Total de Plataformas</p>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{totalPlataformas}</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <Smartphone className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Plataformas Activas</p>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{plataformasActivas}</p>
                      </div>
                      <div className="p-3 bg-green-100 rounded-lg">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Plataformas Inactivas</p>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{plataformasInactivas}</p>
                      </div>
                      <div className="p-3 bg-red-100 rounded-lg">
                        <Ban className="h-6 w-6 text-red-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Tasa de Actividad</p>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{tasaActividad}%</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <TrendingUp className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabla de Plataformas - Diseño como Gestión de Bancos */}
                <Card className="shadow-sm">
                  <CardHeader className="border-b border-gray-200 bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Building2 className="h-5 w-5 text-blue-600" />
                        <div>
                          <CardTitle className="text-lg">Registro de Plataformas Fintech</CardTitle>
                          <CardDescription>Listado completo de plataformas financieras digitales registradas en el sistema</CardDescription>
                        </div>
                      </div>
                      <button 
                        onClick={() => setIsCreateDialogOpen(true)}
                        className="bg-blue-600 text-white hover:bg-blue-700 font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
                      >
                        <Plus className="h-4 w-4" />
                        Registrar Nueva Plataforma
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {errorPlataformas && (
                      <div className="p-4">
                        <BloqueError
                          mensaje={`No se pudieron cargar las plataformas${errorPlataformasDetalle?.message ? `: ${errorPlataformasDetalle.message}` : '.'}`}
                          onReintentar={recargarPlataformas}
                          reintentando={recargandoPlataformas}
                        />
                      </div>
                    )}
                    {cargandoPlataformas ? (
                      <BloqueCargando texto="Cargando plataformas…" />
                    ) : plataformas.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                      <div className="p-4 bg-blue-50 rounded-full">
                        <Smartphone className="h-8 w-8 text-blue-600" />
                      </div>
                      <h4 className="text-base font-semibold text-gray-900">Aún no hay plataformas registradas</h4>
                      <p className="text-sm text-gray-600 max-w-md">
                        Registra tu primera plataforma fintech para consultar sus cuentas y su estado operativo.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsCreateDialogOpen(true)}
                        className="mt-2 bg-blue-600 text-white hover:bg-blue-700 font-medium px-5 py-2 rounded-lg transition-colors flex items-center gap-2"
                      >
                        <Plus className="h-4 w-4" />
                        Registrar plataforma
                      </button>
                    </div>
                    ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-200">
                          <tr>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">ID</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Plataforma Fintech</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Código</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Estado Operativo</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Fecha de Registro</th>
                            <th className="text-center py-3 px-4 font-medium text-gray-900">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPlataformas.map((plataforma, index) => (
                            <tr key={plataforma.id} className={`border-b border-gray-100 hover:bg-gray-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                              <td className="py-3 px-4">
                                <span className="text-sm text-gray-600 font-mono">
                                  #{String(plataforma.id ?? '').padStart(3, '0')}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 bg-white border border-gray-200 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                                    {getPlatformIcon(plataforma.nombrePlataforma) ? (
                                      <img 
                                        src={getPlatformIcon(plataforma.nombrePlataforma)}
                                        alt={`${plataforma.nombrePlataforma} logo`}
                                        className="w-8 h-8 object-contain"
                                        onError={(e) => {
                                          e.target.style.display = 'none';
                                          e.target.nextSibling.style.display = 'flex';
                                        }}
                                      />
                                    ) : null}
                                    <div className={`w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center ${getPlatformIcon(plataforma.nombrePlataforma) ? 'hidden' : ''}`}>
                                      <Smartphone className="h-4 w-4 text-blue-600" />
                                    </div>
                                  </div>
                                  <div>
                                    <button
                                      onClick={() => handlePlataformaClick(plataforma)}
                                      className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer text-left"
                                    >
                                      {plataforma.nombrePlataforma}
                                    </button>
                                    <div className="text-xs text-gray-500">{plataforma.descripcion}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="text-sm text-gray-600">
                                  {plataforma.codigo || '—'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                    plataforma.activo 
                                      ? "bg-green-100 text-green-800" 
                                      : "bg-red-100 text-red-800"
                                  }`}>
                                    {plataforma.activo ? "Operativo" : "Inactivo"}
                                  </span>
                                  <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={plataforma.activo}
                                      onChange={() => toggleActivo(plataforma.id)}
                                      className="sr-only peer"
                                    />
                                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                  </label>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="text-sm text-gray-600 font-mono">{plataforma.fechaCreacion}</span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-center gap-2">
                                  {/* Botón Ver Información */}
                                  <button
                                    onClick={() => handleViewInfo(plataforma)}
                                    className="text-blue-600 hover:text-blue-800 transition-colors p-1"
                                    title="Ver información"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  {/* Botón Editar */}
                                  <button
                                    onClick={() => handleEdit(plataforma)}
                                    className="text-green-600 hover:text-green-800 transition-colors p-1"
                                    title="Editar"
                                  >
                                    <Edit className="h-4 w-4" />
                                  </button>
                                  {/* Botón Eliminar */}
                                  <button
                                    onClick={() => {
                                      if (window.confirm(`¿Está seguro que desea eliminar la plataforma "${plataforma.nombrePlataforma}"?`)) {
                                        handleDeletePlataforma(plataforma.id);
                                      }
                                    }}
                                    className="text-red-600 hover:text-red-800 transition-colors p-1"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {activeView === "plataformas" && showCuentasView && selectedPlataforma && (
              /* Vista de Cuentas de la Plataforma Seleccionada */
              <div>
                {/* Botón para volver a plataformas */}
                <div className="mb-4">
                  <button 
                    onClick={handleBackToPlataformas}
                    className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a Plataformas
                  </button>
                </div>

                {/* Header de la plataforma seleccionada */}
                <Card className="mb-4 bg-gradient-to-r from-blue-800 to-indigo-800 border border-blue-500">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white border border-gray-200 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {getPlatformIcon(selectedPlataforma.nombrePlataforma) ? (
                          <img 
                            src={getPlatformIcon(selectedPlataforma.nombrePlataforma)}
                            alt={`${selectedPlataforma.nombrePlataforma} logo`}
                            className="w-8 h-8 object-contain"
                          />
                        ) : (
                          <Smartphone className="h-6 w-6 text-blue-600" />
                        )}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-gray-200">{selectedPlataforma.nombrePlataforma}</h2>
                        <p className="text-sm text-gray-200">{selectedPlataforma.descripcion}</p>
                        <div className="flex items-center gap-4 mt-1">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            selectedPlataforma.activo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {selectedPlataforma.activo ? "Operativo" : "Inactivo"}
                          </span>
                          <span className="text-xs text-gray-200">
                            {cuentasPlataforma.length} cuenta(s) registrada(s)
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Botón para agregar nueva cuenta */}
                <div className="mb-4 flex justify-end">
                  <button 
                    onClick={() => setIsCreateCuentaDialogOpen(true)}
                    className="bg-blue-600 text-white hover:bg-blue-700 font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Agregar Nueva Cuenta
                  </button>
                </div>

                {/* Tabla de cuentas */}
                <Card className="shadow-sm">
                  <CardHeader className="border-b border-gray-200 bg-gray-50">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-blue-600" />
                      <div>
                        <CardTitle className="text-lg">Cuentas de {selectedPlataforma.nombrePlataforma}</CardTitle>
                        <CardDescription>Listado de cuentas bancarias asociadas a esta plataforma</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {errorCuentas && (
                      <div className="p-4">
                        <BloqueError
                          mensaje={`No se pudieron cargar las cuentas${errorCuentasDetalle?.message ? `: ${errorCuentasDetalle.message}` : '.'}`}
                          onReintentar={recargarCuentas}
                          reintentando={recargandoCuentas}
                        />
                      </div>
                    )}
                    {cargandoCuentas ? (
                      <BloqueCargando texto="Cargando cuentas…" />
                    ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-200">
                          <tr>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Número de Cuenta</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Cliente</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Correo Electrónico</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Teléfono</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Firmante</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Domicilio</th>
                            <th className="text-left py-3 px-4 font-medium text-gray-900">Estatus</th>
                            <th className="text-center py-3 px-4 font-medium text-gray-900">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cuentasPlataforma.map((cuenta, index) => (
                            <tr key={cuenta.id} className={`border-b border-gray-100 hover:bg-gray-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                              <td className="py-3 px-4">
                                <div className="text-sm font-medium text-gray-900">{cuenta.numeroCuenta}</div>
                                <div className="text-xs text-gray-500">CLABE: {cuenta.clabe}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-sm text-gray-900">{cuenta.cliente}</div>
                                <div className="text-xs text-gray-500">{cuenta.sucursal}</div>
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-900">{cuenta.correo || 'No especificado'}</td>
                              <td className="py-3 px-4 text-sm text-gray-900">{cuenta.telefono || 'No especificado'}</td>
                              <td className="py-3 px-4 text-sm text-gray-900">{cuenta.firmante || 'No especificado'}</td>
                              <td className="py-3 px-4 text-sm text-gray-900">
                                <div className="max-w-xs truncate" title={cuenta.domicilio}>
                                  {cuenta.domicilio || 'No especificado'}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                    cuenta.estatus === 'Activa' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                  }`}>
                                    {cuenta.estatus}
                                  </span>
                                  <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={cuenta.estatus === 'Activa'}
                                      onChange={() => toggleCuentaEstatus(cuenta.id)}
                                      className="sr-only"
                                    />
                                    <div className={`w-11 h-6 rounded-full transition-colors ${cuenta.estatus === 'Activa' ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                      <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${cuenta.estatus === 'Activa' ? 'translate-x-5' : 'translate-x-0'} mt-0.5 ml-0.5`}></div>
                                    </div>
                                  </label>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-center gap-2">
                                  <button 
                                    onClick={() => handleViewCuenta(cuenta)}
                                    className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                                    title="Ver"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button 
                                    onClick={() => handleEditCuenta(cuenta)}
                                    className="p-1 text-green-600 hover:text-green-800 hover:bg-green-50 rounded transition-colors"
                                    title="Editar"
                                  >
                                    <Edit className="h-4 w-4" />
                                  </button>
                                  <button 
                                    onClick={() => openDeleteModal(cuenta.id)}
                                    className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="h-12 bg-white border-t border-gray-200 flex items-center justify-between px-3">
          <div className="text-xs text-gray-500">
            © 2025 FinDrive. Todos los derechos reservados.
          </div>
          <div className="text-xs text-gray-500">
            Sistema de gestión documental financiera
          </div>
        </footer>
      </div>

      {/* Modal de Información de Plataforma */}
      {showInfoModal && selectedPlataformaInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden">
            {/* Header del Modal */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                    <Smartphone className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">{selectedPlataformaInfo.nombrePlataforma}</h2>
                    <p className="text-blue-100 text-sm">{selectedPlataformaInfo.descripcion}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowInfoModal(false)}
                  className="text-white hover:text-gray-200 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Contenido del Modal */}
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Información Básica */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Hash className="h-5 w-5 text-blue-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Información Básica</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Hash className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Código:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.codigo || '—'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Estado:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          selectedPlataformaInfo.activo 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {selectedPlataformaInfo.activo ? 'Operativo' : 'Inactivo'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Fecha de Registro:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.fechaCreacion}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Representante Legal:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.representanteLegal}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Información de Contacto */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Phone className="h-5 w-5 text-green-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Información de Contacto</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <MapPin className="h-4 w-4 text-gray-400 mt-0.5" />
                      <div>
                        <span className="text-sm text-gray-500">Dirección:</span>
                        <p className="font-medium text-sm">{selectedPlataformaInfo.direccion}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Teléfono:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.telefono}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Email:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.email}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Globe className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Sitio Web:</span>
                        <span className="ml-2 font-medium text-blue-600">{selectedPlataformaInfo.sitioWeb}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">RFC:</span>
                        <span className="ml-2 font-medium">{selectedPlataformaInfo.rfc}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Estadísticas de Cuentas */}
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Estadísticas de Cuentas</h3>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {cuentasInfo.length}
                    </div>
                    <div className="text-sm text-blue-600">Total de Cuentas</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {cuentasInfo.filter((c) => c.estatus === 'Activa').length}
                    </div>
                    <div className="text-sm text-green-600">Cuentas Activas</div>
                  </div>
                  <div className="text-center p-4 bg-red-50 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">
                      {cuentasInfo.filter((c) => c.estatus !== 'Activa').length}
                    </div>
                    <div className="text-sm text-red-600">Cuentas Inactivas</div>
                  </div>
                </div>
              </div>

              {/* Cuentas Asociadas */}
              {cuentasInfo.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Hash className="h-5 w-5 text-purple-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Cuentas Asociadas</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left py-2 px-3 font-medium text-gray-900">Cuenta</th>
                          <th className="text-left py-2 px-3 font-medium text-gray-900">Cliente</th>
                          <th className="text-left py-2 px-3 font-medium text-gray-900">Sucursal</th>
                          <th className="text-left py-2 px-3 font-medium text-gray-900">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cuentasInfo.map((cuenta) => (
                          <tr key={cuenta.id} className="border-b border-gray-100">
                            <td className="py-2 px-3 font-mono text-xs">{cuenta.numeroCuenta}</td>
                            <td className="py-2 px-3">{cuenta.cliente}</td>
                            <td className="py-2 px-3">{cuenta.sucursal}</td>
                            <td className="py-2 px-3">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                cuenta.estatus === 'Activa' 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {cuenta.estatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer del Modal */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
              <div className="flex justify-end">
                <button
                  onClick={() => setShowInfoModal(false)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Dialog para Plataformas */}
      {isCreateDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-2 mb-4">
              <Smartphone className="h-5 w-5" />
              <h3 className="text-lg font-semibold">Registrar Nueva Plataforma Fintech</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">Complete la información requerida para registrar una nueva plataforma financiera digital</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de la Plataforma</label>
                <input
                  type="text"
                  value={formData.nombrePlataforma}
                  onChange={(e) => setFormData({ ...formData, nombrePlataforma: e.target.value })}
                  placeholder="Ej: KLU, NETPAY, NU, KLAR"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                <input
                  type="text"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Descripción de la plataforma"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="text-sm font-medium text-gray-700">Estado Operativo</label>
                  <p className="text-xs text-gray-500">Determina si la plataforma está habilitada para operaciones</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.activo}
                    onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsCreateDialogOpen(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreate}
                disabled={!formData.nombrePlataforma || !formData.descripcion || crearPlataforma.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Registrar Plataforma
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dialog para Plataformas */}
      {isEditDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-2 mb-4">
              <Edit className="h-5 w-5" />
              <h3 className="text-lg font-semibold">Editar Plataforma Fintech</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">Modifique la información de la plataforma financiera digital</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de la Plataforma</label>
                <input
                  type="text"
                  value={formData.nombrePlataforma}
                  onChange={(e) => setFormData({ ...formData, nombrePlataforma: e.target.value })}
                  placeholder="Ej: KLU, NETPAY, NU, KLAR"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                <input
                  type="text"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Descripción de la plataforma"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="text-sm font-medium text-gray-700">Estado Operativo</label>
                  <p className="text-xs text-gray-500">Determina si la plataforma está habilitada para operaciones</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.activo}
                    onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsEditDialogOpen(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdate}
                disabled={!formData.nombrePlataforma || !formData.descripcion || actualizarPlataforma.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Actualizar Plataforma
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Dialog para Cuentas */}
      {isCreateCuentaDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg mx-4">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="h-5 w-5" />
              <h3 className="text-lg font-semibold">Agregar Nueva Cuenta</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">Complete la información requerida para registrar una nueva cuenta bancaria</p>
            
            <div className="space-y-4 max-h-96 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Número de Cuenta</label>
                  <input
                    type="text"
                    value={cuentaFormData.numeroCuenta}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, numeroCuenta: e.target.value })}
                    placeholder="1234567890123456"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">CLABE</label>
                  <input
                    type="text"
                    value={cuentaFormData.clabe}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, clabe: e.target.value })}
                    placeholder="012345678901234567"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal</label>
                  <input
                    type="text"
                    value={cuentaFormData.sucursal}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, sucursal: e.target.value })}
                    placeholder="Centro Histórico"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                  <input
                    type="text"
                    value={cuentaFormData.cliente}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, cliente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={cuentaFormData.telefono}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, telefono: e.target.value })}
                    placeholder="+52 55 1234 5678"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Correo</label>
                  <input
                    type="email"
                    value={cuentaFormData.correo}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, correo: e.target.value })}
                    placeholder="cliente@email.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Domicilio del Cliente</label>
                <input
                  type="text"
                  value={cuentaFormData.domicilio}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, domicilio: e.target.value })}
                  placeholder="Calle, número, colonia, ciudad"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Firmante</label>
                <input
                  type="text"
                  value={cuentaFormData.firmante}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, firmante: e.target.value })}
                  placeholder="Nombre del firmante autorizado"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Estatus</label>
                <select
                  value={cuentaFormData.estatus}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, estatus: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Activa">Activa</option>
                  <option value="Suspendida">Suspendida</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsCreateCuentaDialogOpen(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateCuenta}
                disabled={!cuentaFormData.numeroCuenta || !cuentaFormData.clabe || !cuentaFormData.cliente || crearCuenta.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Agregar Cuenta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dialog para Cuentas */}
      {isEditCuentaDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg mx-4">
            <div className="flex items-center gap-2 mb-4">
              <Edit className="h-5 w-5" />
              <h3 className="text-lg font-semibold">Editar Cuenta</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">Modifique la información de la cuenta bancaria</p>
            
            <div className="space-y-4 max-h-96 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Número de Cuenta</label>
                  <input
                    type="text"
                    value={cuentaFormData.numeroCuenta}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, numeroCuenta: e.target.value })}
                    placeholder="1234567890123456"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">CLABE</label>
                  <input
                    type="text"
                    value={cuentaFormData.clabe}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, clabe: e.target.value })}
                    placeholder="012345678901234567"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sucursal</label>
                  <input
                    type="text"
                    value={cuentaFormData.sucursal}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, sucursal: e.target.value })}
                    placeholder="Centro Histórico"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                  <input
                    type="text"
                    value={cuentaFormData.cliente}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, cliente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={cuentaFormData.telefono}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, telefono: e.target.value })}
                    placeholder="+52 55 1234 5678"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Correo</label>
                  <input
                    type="email"
                    value={cuentaFormData.correo}
                    onChange={(e) => setCuentaFormData({ ...cuentaFormData, correo: e.target.value })}
                    placeholder="cliente@email.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Domicilio del Cliente</label>
                <input
                  type="text"
                  value={cuentaFormData.domicilio}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, domicilio: e.target.value })}
                  placeholder="Calle, número, colonia, ciudad"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Firmante</label>
                <input
                  type="text"
                  value={cuentaFormData.firmante}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, firmante: e.target.value })}
                  placeholder="Nombre del firmante autorizado"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Estatus</label>
                <select
                  value={cuentaFormData.estatus}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, estatus: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Activa">Activa</option>
                  <option value="Suspendida">Suspendida</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsEditCuentaDialogOpen(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdateCuenta}
                disabled={!cuentaFormData.numeroCuenta || !cuentaFormData.clabe || !cuentaFormData.cliente || actualizarCuenta.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Actualizar Cuenta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Ver Detalles de Cuenta */}
      {isViewCuentaDialogOpen && viewingCuenta && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-blue-600" />
                <h3 className="text-xl font-semibold text-gray-800">Detalles de la Cuenta</h3>
              </div>
              <button
                onClick={() => setIsViewCuentaDialogOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Número de Cuenta</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.numeroCuenta}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">CLABE</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.clabe}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Sucursal</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.sucursal}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Cliente</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.cliente}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Teléfono</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.telefono || 'No especificado'}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Correo Electrónico</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.correo || 'No especificado'}</p>
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded">
                <p className="text-sm text-gray-600 mb-1">Domicilio del Cliente</p>
                <p className="font-semibold text-gray-800">{viewingCuenta.domicilio || 'No especificado'}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Firmante</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.firmante}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm text-gray-600 mb-1">Estatus</p>
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                    viewingCuenta.estatus === 'Activa' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {viewingCuenta.estatus}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setIsViewCuentaDialogOpen(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Confirmar Eliminación de Cuenta */}
      {isDeleteCuentaDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mr-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-800">Eliminar Cuenta</h3>
                <p className="text-sm text-gray-600">Esta acción no se puede deshacer</p>
              </div>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-700">
                ¿Está seguro que desea eliminar esta cuenta bancaria? Todos los datos asociados se perderán permanentemente.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setIsDeleteCuentaDialogOpen(false);
                  setDeletingCuentaId(null);
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteCuenta}
                disabled={eliminarCuenta.isPending}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Eliminar Cuenta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Renombrar */}
      {showRenameModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Renombrar Carpeta</h3>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Nuevo nombre"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowRenameModal(false);
                  setItemToRename(null);
                  setNewItemName('');
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={confirmRenameModal}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Renombrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Mover */}
      {showMoveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Mover a</h3>
            <div className="mb-4 max-h-64 overflow-y-auto border border-gray-200 rounded">
              {carpetas.map((carpeta) => (
                <div
                  key={carpeta.id}
                  onClick={() => setMoveDestination(carpeta.id)}
                  className={`p-3 cursor-pointer hover:bg-blue-50 ${
                    moveDestination === carpeta.id ? 'bg-blue-100 border-l-4 border-blue-600' : ''
                  }`}
                >
                  <p className="font-medium text-gray-800">{carpeta.nombre}</p>
                  <p className="text-sm text-gray-600">{carpeta.documentos} documentos</p>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowMoveModal(false);
                  setMoveDestination(null);
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={confirmMoveModal}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Mover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Eliminar */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Confirmar eliminación</h3>
            <p className="text-gray-600 mb-4">
              ¿Estás seguro de que deseas eliminar {selectedItems.length} elemento(s)? Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteModal}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Crear Nueva Carpeta */}
      {showCreateFolderModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-2 mb-4">
              <FolderOpen className="h-5 w-5 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-800">Crear Nueva Carpeta</h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de la Carpeta *</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Ej: Documentos Legales"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Persona *</label>
                <select
                  value={newFolderType}
                  onChange={(e) => setNewFolderType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Persona Moral">Persona Moral</option>
                  <option value="Persona Fisica">Persona Fisica</option>
                  <option value="Empresa">Empresa</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateFolderModal(false);
                  setNewFolderName('');
                  setNewFolderType('Persona Moral');
                }}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={confirmCreateFolder}
                disabled={crearCarpeta.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Crear Carpeta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Gestion de Permisos */}
      {showPermissionsModal && selectedFolderForPermissions && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-600" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">Gestion de Permisos</h3>
                  <p className="text-sm text-gray-600">{selectedFolderForPermissions.nombre}</p>
                </div>
              </div>
              <button
                onClick={() => setShowPermissionsModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <span
              className="inline-block"
              title="Próximamente: el alta de usuarios se realiza en Panel de Control"
            >
              <button
                type="button"
                disabled
                title="Próximamente: el alta de usuarios se realiza en Panel de Control"
                className="mb-2 px-4 py-2 bg-blue-600 text-white rounded flex items-center gap-2 opacity-50 cursor-not-allowed"
              >
                <Plus className="h-4 w-4" />
                Agregar Nuevo Usuario
              </button>
            </span>
            <p className="mb-4 text-xs text-gray-500">
              El alta de usuarios se realiza en Panel de Control.
            </p>
            
            {errorDirectorio && (
              <BloqueError
                mensaje="No se pudo cargar el directorio de usuarios."
                onReintentar={recargarDirectorio}
                reintentando={false}
              />
            )}

            {cargandoDirectorio && (
              <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios…
              </div>
            )}

            {!cargandoDirectorio && usuarios.length === 0 && (
              <p className="text-sm text-gray-500">No hay usuarios en el directorio.</p>
            )}

            <div className="space-y-4">
              {usuarios.map(user => (
                <div key={user.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold">
                        {user.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{user.name}</p>
                        <p className="text-sm text-gray-600">{user.email}</p>
                        <p className="text-xs text-gray-500">{user.rol || 'Sin rol'}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permisosDeUsuario(user.id).ver}
                        onChange={(e) => updatePermission(user.id, 'ver', e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Ver</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permisosDeUsuario(user.id).modificar}
                        onChange={(e) => updatePermission(user.id, 'modificar', e.target.checked)}
                        className="w-4 h-4 text-green-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Modificar</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permisosDeUsuario(user.id).eliminar}
                        onChange={(e) => updatePermission(user.id, 'eliminar', e.target.checked)}
                        className="w-4 h-4 text-red-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Eliminar</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permisosDeUsuario(user.id).imprimir}
                        onChange={(e) => updatePermission(user.id, 'imprimir', e.target.checked)}
                        className="w-4 h-4 text-purple-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Imprimir</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
            
            <p className="text-sm text-gray-600 mt-4">{usuarios.length} usuarios configurados</p>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowPermissionsModal(false)}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                onClick={savePermissionChanges}
                disabled={compartirCarpeta.isPending || actualizarComparticion.isPending || revocarComparticion.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Detalle de Carpeta */}
      {detailFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <FolderOpen className="h-6 w-6 text-blue-600" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{detailFolder.nombre}</h3>
                  <p className="text-sm text-gray-500">
                    {cargandoDetalle ? 'Cargando archivos…' : `${detailFiles.length} archivo(s) · ${detailFolder.tamanoLegible || '—'}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailFolder(null);
                  setDetailFiles([]);
                }}
                className="text-gray-400 hover:text-gray-600"
                title="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex justify-end px-6 pt-4">
              <button
                type="button"
                onClick={() => handleUploadClick(detailFolder.id)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
              >
                <Upload className="h-4 w-4" />
                Subir archivo
              </button>
            </div>

            <div className="p-6">
              {cargandoDetalle ? (
                <div className="flex items-center justify-center gap-2 py-10 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Cargando archivos…</span>
                </div>
              ) : detailFiles.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">Esta carpeta no tiene archivos</p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Archivo</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Tamaño</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Fecha</th>
                        <th className="text-center py-2 px-3 text-xs font-medium text-gray-900">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {detailFiles.map((archivo) => (
                        <tr key={archivo.id} className="hover:bg-gray-50">
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-blue-500 flex-shrink-0" />
                              <span className="text-sm text-gray-900 break-all">{archivo.nombre}</span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-sm text-gray-600">{formatearTamanoArchivo(archivo)}</td>
                          <td className="py-2 px-3 text-sm text-gray-600">
                            {archivo.fechaModificacion || archivo.modified || '—'}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => descargarArchivoDetalle(archivo)}
                                className="p-1 text-blue-600 hover:text-blue-800"
                                title="Descargar"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`¿Eliminar el archivo "${archivo.nombre}"? Esta acción no se puede deshacer.`)) {
                                    eliminarArchivoDetalle(archivo);
                                  }
                                }}
                                className="p-1 text-red-600 hover:text-red-800"
                                title="Eliminar archivo"
                              >
                                <Trash2 className="h-4 w-4" />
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
          </div>
        </div>
      )}

      {/* Modal de Progreso de Documentos */}
      {showProgressModal && selectedFolderForProgress && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-purple-600" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Progreso de documentos</h3>
                  <p className="text-sm text-gray-600">{selectedFolderForProgress.nombre}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeProgressModal}
                className="text-gray-400 hover:text-gray-600"
                title="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="rounded-lg bg-blue-50 p-3 text-center">
                <p className="text-xl font-bold text-blue-600">{progresoDocumentos.total}</p>
                <p className="text-xs text-blue-700">Documentos</p>
              </div>
              <div className="rounded-lg bg-green-50 p-3 text-center">
                <p className="text-xl font-bold text-green-600">{progresoDocumentos.conArchivo}</p>
                <p className="text-xs text-green-700">Con archivo</p>
              </div>
              <div className="rounded-lg bg-orange-50 p-3 text-center">
                <p className="text-xl font-bold text-orange-600">{progresoDocumentos.pendientes}</p>
                <p className="text-xs text-orange-700">Pendientes</p>
              </div>
            </div>

            <div className="mb-1 flex items-center justify-between text-xs text-gray-600">
              <span>Avance de la carpeta</span>
              <span className="font-medium text-gray-900">{progresoDocumentos.porcentaje}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${progresoDocumentos.porcentaje}%` }}
              />
            </div>

            <div className="mt-4">
              {cargandoProgreso ? (
                <div className="flex items-center justify-center gap-2 py-6 text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">Cargando archivos…</span>
                </div>
              ) : progresoDocumentos.infoDisponible ? (
                progresoDocumentos.total === 0 ? (
                  <p className="py-4 text-center text-sm text-gray-500">Esta carpeta no tiene archivos registrados todavía.</p>
                ) : (
                  <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                    {(archivosProgreso || []).map((archivo) => (
                      <li key={archivo.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-blue-500 flex-shrink-0" />
                          <span className="text-sm text-gray-900 truncate">{archivo.nombre}</span>
                        </div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Subido
                        </span>
                      </li>
                    ))}
                    {Array.from({ length: progresoDocumentos.pendientes }).map((_, indice) => (
                      <li key={`pendiente-${indice}`} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="text-sm text-gray-500">Documento pendiente {indice + 1}</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          Pendiente
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <p className="rounded-lg bg-gray-50 px-3 py-3 text-sm text-gray-600">
                  El progreso se calcula con los archivos de la carpeta: {progresoDocumentos.conArchivo} de{' '}
                  {progresoDocumentos.total} documentos tienen archivo.
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeProgressModal}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  const carpeta = selectedFolderForProgress;
                  closeProgressModal();
                  if (carpeta) openFolder(carpeta);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Ver archivos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Subida de Archivos */}
      <UploadFileModal
        isOpen={showUploadModal}
        onClose={closeUploadModal}
        carpetas={carpetas}
        defaultFolderId={uploadFolderId}
        onUpload={handleProcessUploadedFiles}
      />
    </div>
  );
};

// Estados de carga y error reutilizados por las pestañas del módulo.
const BloqueCargando = ({ texto = 'Cargando…' }) => (
  <div className="flex items-center justify-center py-12 text-gray-500 gap-2">
    <Loader2 className="h-5 w-5 animate-spin" />
    <span className="text-sm">{texto}</span>
  </div>
);

const BloqueError = ({ mensaje, onReintentar, reintentando = false }) => (
  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
    <AlertCircle className="h-4 w-4 flex-shrink-0" />
    <span className="flex-1">{mensaje}</span>
    {onReintentar && (
      <button
        type="button"
        onClick={onReintentar}
        disabled={reintentando}
        className="underline font-medium disabled:opacity-50"
      >
        Reintentar
      </button>
    )}
  </div>
);

// Formatos aceptados en la subida de archivos.
const FORMATOS_ARCHIVO_PERMITIDOS = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png';

// Componente Modal de Subir Archivo
const UploadFileModal = ({ isOpen, onClose, onUpload, carpetas = [], defaultFolderId = '' }) => {
  const fileInputRef = useRef(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [carpetaDestino, setCarpetaDestino] = useState('');
  const [subiendo, setSubiendo] = useState(false);

  // Al abrir el modal se reinicia la lista y se preselecciona la carpeta destino.
  useEffect(() => {
    if (!isOpen) return;
    setSelectedFiles([]);
    setCarpetaDestino(defaultFolderId ? String(defaultFolderId) : '');
  }, [isOpen, defaultFolderId]);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(prev => [...prev, ...files]);
    e.target.value = '';
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleProcessFiles = async () => {
    if (selectedFiles.length === 0 || subiendo) return;
    setSubiendo(true);
    try {
      const completo = await onUpload(selectedFiles, carpetaDestino);
      if (completo !== false) {
        setSelectedFiles([]);
        onClose();
      }
    } finally {
      setSubiendo(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Upload className="h-6 w-6 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Subida de Archivos</h3>
              <p className="text-sm text-gray-600">{selectedFiles.length} archivos seleccionados</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="h-5 w-5 text-gray-600" />
          </button>
        </div>

        <div className="border-b border-gray-100 px-6 py-4">
          <label htmlFor="carpeta-destino-subida" className="block text-sm font-medium text-gray-700 mb-1">
            Carpeta destino
          </label>
          <select
            id="carpeta-destino-subida"
            value={carpetaDestino}
            onChange={(e) => setCarpetaDestino(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Sin carpeta (raíz)</option>
            {carpetas.map((carpeta) => (
              <option key={carpeta.id} value={carpeta.id}>
                {carpeta.nombre}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">Formatos permitidos: PDF, DOCX, XLSX, JPG y PNG.</p>
        </div>

        <div className="flex-1 p-6 overflow-auto">
          {selectedFiles.length === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors"
            >
              <CloudUpload className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <h4 className="text-lg font-medium text-gray-900 mb-1">Selecciona archivos</h4>
              <p className="text-sm text-gray-600">Haz clic aquí o arrastra archivos</p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedFiles.map((file, index) => (
                <div key={index} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                  <FileText className="h-8 w-8 text-blue-500 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{file.name}</h4>
                    <p className="text-sm text-gray-600">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button
                    onClick={() => handleRemoveFile(index)}
                    className="p-1 hover:bg-red-100 rounded text-red-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            Seleccionar más archivos
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleProcessFiles}
              disabled={selectedFiles.length === 0 || subiendo}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {subiendo ? 'Subiendo…' : 'Procesar Archivos'}
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={FORMATOS_ARCHIVO_PERMITIDOS}
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>
    </div>
  );
};

export default BancaSegundoPiso;
