import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Home, 
  Shield, 
  TrendingUp, 
  Users, 
  Building2,
  ChevronLeft,
  CreditCard,
  FolderOpen,
  Search,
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
  Info,
  Clock,
  UserCheck,
  Download,
  Share2,
  Copy,
  Clipboard,
  Move,
  SortAsc,
  Grid3X3,
  List,
  Loader2,
  AlertCircle,
  RefreshCw,
  Upload,
  CloudUpload,
  ChevronDown
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useBancosPrimerPiso,
  useCuentasBancarias,
  useCarpetas,
  useComparticionesEnviadas,
  useDirectorio,
} from '../../hooks/queries';
import {
  adaptBancoPrimerPiso,
  adaptArchivo,
  adaptCarpeta,
  adaptCuentaBancaria,
  toApiBancoPrimerPiso,
  toApiCuentaBancaria,
} from '../../apis/adapters';
import { bancaPrimerPisoService, cuentasBancariasService } from '../../apis/services/catalogos';
import { archivosService, carpetasService, guardarBlob } from '../../apis/services/archivos';
import { comparticionesService } from '../../apis/services/comparticiones';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { useSession } from '../../context/SessionContext';
import { normalizarTexto } from '../../utils/format';

// Estados iniciales de los formularios (solo campos que acepta la API).
const BANCA_FORM_VACIO = {
  nombreBanco: "",
  descripcion: "",
  activo: true,
  codigo: "",
  fechaRegistro: "",
};

const CUENTA_FORM_VACIO = {
  numeroCuenta: "",
  clabe: "",
  sucursal: "",
  cliente: "",
  telefono: "",
  correo: "",
  direccion: "",
  accionistas: "",
  firmante: "",
  estatus: "Activa",
};

/** Opciones del menú "Ordenar" de la vista de carpetas. */
const OPCIONES_ORDEN = [
  { valor: 'nombre-asc', etiqueta: 'Nombre (A-Z)' },
  { valor: 'nombre-desc', etiqueta: 'Nombre (Z-A)' },
  { valor: 'documentos', etiqueta: 'Más documentos' },
  { valor: 'recientes', etiqueta: 'Registro más reciente' },
];

const BancaPrimerPiso = () => {
  const navigate = useNavigate();
  
  // Estados para las nuevas funcionalidades
  const [activeView, setActiveView] = useState("carpetas"); // "carpetas" o "bancos"
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBancoId, setSelectedBancoId] = useState(null);
  const [showCuentasView, setShowCuentasView] = useState(false);

  // Mapeo de iconos para cada banco (catálogo visual)
  const bankIcons = {
    'BBVA': '/assets/logos/bbva.png',
    'SANTANDER': '/assets/logos/santander.png',
    'BANAMEX': '/assets/logos/banamex.png',
    'BANORTE': '/assets/logos/banorte.png',
    'HSBC': '/assets/logos/hsbc.png'
  };

  // Bancos de primer piso (GET /api/BancoPrimerPiso) y sus cuentas (GET /api/CuentaBancaria).
  const {
    data: bancosDto = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useBancosPrimerPiso();
  const {
    data: cuentasDto = [],
    isLoading: isLoadingCuentas,
    isError: isErrorCuentas,
    error: errorCuentas,
    refetch: refetchCuentas,
  } = useCuentasBancarias();

  const cuentas = useMemo(
    () => (Array.isArray(cuentasDto) ? cuentasDto : []).map((dto) => adaptCuentaBancaria(dto)),
    [cuentasDto]
  );

  // Cada banco recibe las cuentas cuyo bancoId coincide (filtro en memoria).
  const bancos = useMemo(() => {
    const lista = Array.isArray(bancosDto) ? bancosDto : [];
    return lista.map((dto, indice) => {
      const banco = adaptBancoPrimerPiso(dto, indice);
      return {
        ...banco,
        cuentas: cuentas.filter((cuenta) => Number(cuenta.bancoId) === Number(banco.id)),
      };
    });
  }, [bancosDto, cuentas]);

  // El banco seleccionado se deriva de la lista para reflejar la caché de React Query.
  const selectedBanco = useMemo(
    () => bancos.find((banco) => banco.id === selectedBancoId) || null,
    [bancos, selectedBancoId]
  );

  // Mutaciones: invalidan las claves afectadas para releer de la API.
  const crearBanco = useApiMutation((payload) => bancaPrimerPisoService.crear(payload), {
    invalidate: [queryKeys.bancaPrimerPiso],
  });
  const actualizarBanco = useApiMutation(
    ({ id, payload }) => bancaPrimerPisoService.actualizar(id, payload),
    { invalidate: [queryKeys.bancaPrimerPiso] }
  );
  const eliminarBanco = useApiMutation((id) => bancaPrimerPisoService.eliminar(id), {
    invalidate: [queryKeys.bancaPrimerPiso, queryKeys.cuentasBancarias],
  });
  const crearCuenta = useApiMutation((payload) => cuentasBancariasService.crear(payload), {
    invalidate: [queryKeys.cuentasBancarias],
  });
  const actualizarCuenta = useApiMutation(
    ({ id, payload }) => cuentasBancariasService.actualizar(id, payload),
    { invalidate: [queryKeys.cuentasBancarias] }
  );
  const eliminarCuenta = useApiMutation((id) => cuentasBancariasService.eliminar(id), {
    invalidate: [queryKeys.cuentasBancarias],
  });

  // Mutaciones de carpetas y archivos del módulo (mismas rutas que Mis Archivos).
  const crearCarpeta = useApiMutation((payload) => carpetasService.crear(payload), {
    invalidate: [['carpetas']],
  });
  const renombrarCarpeta = useApiMutation(
    ({ id, nombre }) => carpetasService.renombrar(id, nombre),
    { invalidate: [['carpetas']] }
  );
  const moverCarpeta = useApiMutation(
    ({ id, nombre, carpetaPadreId }) => carpetasService.mover(id, nombre, carpetaPadreId),
    { invalidate: [['carpetas']] }
  );
  const eliminarCarpeta = useApiMutation((id) => carpetasService.eliminar(id), {
    invalidate: [['carpetas']],
  });
  const subirArchivo = useApiMutation(
    ({ archivo, carpetaId, onProgress }) =>
      archivosService.subir(archivo, {
        carpetaId,
        moduloOrigen: 'banca_primer_piso',
        onProgress,
      }),
    { invalidate: [['carpetas'], ['archivos']] }
  );
  const eliminarArchivo = useApiMutation((id) => archivosService.eliminar(id), {
    invalidate: [['carpetas'], ['archivos']],
  });
  const compartirCarpeta = useApiMutation((payload) => comparticionesService.crear(payload), {
    invalidate: [queryKeys.enviadas, queryKeys.recibidas],
  });
  const revocarComparticion = useApiMutation((id) => comparticionesService.revocar(id), {
    invalidate: [queryKeys.enviadas, queryKeys.recibidas],
  });

  // Carpetas reales del módulo (moduloOrigen = banca_primer_piso).
  const carpetasQuery = useCarpetas({ moduloOrigen: 'banca_primer_piso' });
  const enviadasQuery = useComparticionesEnviadas();
  const directorioQuery = useDirectorio();
  const { usuario: usuarioSesion } = useSession();
  const usuariosDirectorio = useMemo(
    () =>
      (Array.isArray(directorioQuery.data) ? directorioQuery.data : [])
        .map((dto) => ({ id: dto.idUsuario, nombre: dto.nombreCompleto, email: dto.correoElectronico }))
        .filter((usuario) => usuario.id !== usuarioSesion?.idUsuario),
    [directorioQuery.data, usuarioSesion?.idUsuario]
  );

  const COLORES_CARPETA = [
    { color: 'blue', borderColor: 'border-blue-500' },
    { color: 'green', borderColor: 'border-green-500' },
    { color: 'purple', borderColor: 'border-purple-500' },
    { color: 'orange', borderColor: 'border-orange-500' },
    { color: 'red', borderColor: 'border-red-500' },
    { color: 'gray', borderColor: 'border-gray-500' },
  ];

  const carpetas = useMemo(
    () =>
      (carpetasQuery.data || []).map((dto, indice) => {
        const carpeta = adaptCarpeta(dto, indice);
        return {
          ...carpeta,
          ...(COLORES_CARPETA[indice % COLORES_CARPETA.length]),
          fechaActualizacion: carpeta.fechaActualizacion,
        };
      }),
    [carpetasQuery.data]
  );

  const totalArchivosModulo = useMemo(
    () => carpetas.reduce((total, c) => total + (c.totalArchivos || 0), 0),
    [carpetas]
  );
  const totalAlmacenamiento = useMemo(
    () => carpetas.reduce((total, c) => total + (c.tamano || 0), 0),
    [carpetas]
  );
  const totalCompartidos = useMemo(() => {
    const ids = new Set(carpetas.map((c) => c.id));
    return (enviadasQuery.data || []).filter(
      (c) => c.tipoRecurso === 'carpeta' && ids.has(c.recursoId)
    ).length;
  }, [carpetas, enviadasQuery.data]);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCreateCuentaDialogOpen, setIsCreateCuentaDialogOpen] = useState(false);
  const [isEditCuentaDialogOpen, setIsEditCuentaDialogOpen] = useState(false);
  const [isViewCuentaDialogOpen, setIsViewCuentaDialogOpen] = useState(false); // Modal para ver detalles de cuenta
  const [isDeleteCuentaDialogOpen, setIsDeleteCuentaDialogOpen] = useState(false); // Modal para confirmar eliminación
  const [isInfoDialogOpen, setIsInfoDialogOpen] = useState(false); // Nuevo estado para modal de información
  const [viewingBanco, setViewingBanco] = useState(null); // Banco que se está viendo
  const [viewingCuenta, setViewingCuenta] = useState(null); // Cuenta que se está viendo en detalle
  const [deletingCuentaId, setDeletingCuentaId] = useState(null); // ID de cuenta a eliminar
  const [editingBanco, setEditingBanco] = useState(null);
  const [editingCuenta, setEditingCuenta] = useState(null);
  const [formData, setFormData] = useState({ ...BANCA_FORM_VACIO });
  const [cuentaFormData, setCuentaFormData] = useState({ ...CUENTA_FORM_VACIO });

  // ── Estado de la gestión de carpetas ──────────────────────────────────────
  const [selectedItems, setSelectedItems] = useState([]);
  const [clipboard, setClipboard] = useState([]);
  const [viewMode, setViewMode] = useState('grid');
  const [orden, setOrden] = useState('nombre-asc');
  const [menuOrdenAbierto, setMenuOrdenAbierto] = useState(false);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [itemToRename, setItemToRename] = useState(null);
  const [newItemName, setNewItemName] = useState('');
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveDestination, setMoveDestination] = useState(null);
  const [showDeleteFolderModal, setShowDeleteFolderModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailFolder, setDetailFolder] = useState(null);
  const [detailFiles, setDetailFiles] = useState([]);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [progressFolder, setProgressFolder] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareFolder, setShareFolder] = useState(null);
  const [shareUserId, setShareUserId] = useState('');
  const [sharePermiso, setSharePermiso] = useState('leer');
  const [comparticionesFolder, setComparticionesFolder] = useState([]);
  const [cargandoComparticiones, setCargandoComparticiones] = useState(false);
  const [bancoAEliminar, setBancoAEliminar] = useState(null);

  const handleCreate = () => {
    if (!formData.nombreBanco.trim() || !formData.codigo?.trim()) {
      toast.error("El nombre y el código del banco son obligatorios");
      return;
    }

    crearBanco.mutate(toApiBancoPrimerPiso(formData), {
      onSuccess: () => {
        toast.success("Banco creado correctamente");
        setFormData({ ...BANCA_FORM_VACIO });
        setIsCreateDialogOpen(false);
      },
      onError: (errorApi) => toast.error(errorApi?.message || "No se pudo crear el banco"),
    });
  };

  const handleEdit = (banco) => {
    setEditingBanco(banco);
    setFormData({
      nombreBanco: banco.nombreBanco,
      descripcion: banco.descripcion,
      activo: banco.activo,
      codigo: banco.codigo,
      fechaRegistro: banco.fechaCreacion,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = () => {
    if (!editingBanco) return;

    if (!formData.nombreBanco.trim() || !formData.codigo?.trim()) {
      toast.error("El nombre y el código del banco son obligatorios");
      return;
    }

    actualizarBanco.mutate(
      { id: editingBanco.id, payload: toApiBancoPrimerPiso(formData) },
      {
        onSuccess: () => {
          toast.success("Banco actualizado correctamente");
          setEditingBanco(null);
          setFormData({ ...BANCA_FORM_VACIO });
          setIsEditDialogOpen(false);
        },
        onError: (errorApi) => toast.error(errorApi?.message || "No se pudo actualizar el banco"),
      }
    );
  };

  const handleDelete = (banco) => {
    setBancoAEliminar(banco);
  };

  const confirmDeleteBanco = () => {
    if (!bancoAEliminar) return;

    eliminarBanco.mutate(bancoAEliminar.id, {
      onSuccess: () => {
        toast.success("Banco desactivado correctamente");
        setBancoAEliminar(null);
      },
      onError: (errorApi) => toast.error(errorApi?.message || "No se pudo desactivar el banco"),
    });
  };

  const toggleActivo = (id) => {
    const banco = bancos.find((b) => b.id === id);
    if (!banco) return;

    // La API rechaza el PUT sobre un registro inactivo: solo se permite desactivar.
    if (!banco.activo) {
      toast.error("La API no permite reactivar un banco dado de baja.");
      return;
    }

    actualizarBanco.mutate(
      { id, payload: toApiBancoPrimerPiso({ ...banco, activo: !banco.activo }) },
      {
        onSuccess: () =>
          toast.success(banco.activo ? "Banco marcado como inactivo" : "Banco activado"),
        onError: (errorApi) =>
          toast.error(errorApi?.message || "No se pudo actualizar el estado del banco"),
      }
    );
  };

  // Nueva función para mostrar información del banco
  const handleViewInfo = (banco) => {
    setViewingBanco(banco);
    setIsInfoDialogOpen(true);
  };

  const handleNavigation = (path) => {
    navigate(path);
  };

  // ── Gestión de carpetas ───────────────────────────────────────────────────
  const carpetasFiltradas = useMemo(() => {
    const termino = normalizarTexto(searchTerm);
    const lista = carpetas.filter(
      (carpeta) =>
        !termino ||
        normalizarTexto(carpeta.nombre).includes(termino) ||
        normalizarTexto(carpeta.descripcion || '').includes(termino)
    );

    const comparadores = {
      'nombre-asc': (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
      'nombre-desc': (a, b) => b.nombre.localeCompare(a.nombre, 'es'),
      documentos: (a, b) => (b.totalArchivos || 0) - (a.totalArchivos || 0),
      recientes: (a, b) => Number(b.id || 0) - Number(a.id || 0),
    };

    return [...lista].sort(comparadores[orden] || comparadores['nombre-asc']);
  }, [carpetas, searchTerm, orden]);

  const toggleSelectItem = (id) =>
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );

  const getIncrementalName = (baseName) => {
    const nombres = carpetas.map((carpeta) => normalizarTexto(carpeta.nombre));
    if (!nombres.includes(normalizarTexto(baseName))) return baseName;

    let contador = 1;
    let nuevo = `${baseName} (${contador})`;
    while (nombres.includes(normalizarTexto(nuevo))) {
      contador += 1;
      nuevo = `${baseName} (${contador})`;
    }
    return nuevo;
  };

  const handleCreateFolder = () => {
    setNewFolderName('');
    setShowCreateFolderModal(true);
  };

  const confirmCreateFolder = () => {
    if (!newFolderName.trim()) {
      toast.error('El nombre de la carpeta es obligatorio');
      return;
    }

    crearCarpeta.mutate(
      {
        nombre: newFolderName.trim(),
        carpetaPadreId: null,
        moduloOrigen: 'banca_primer_piso',
        tipoPersona: null,
      },
      {
        onSuccess: () => {
          toast.success('Carpeta creada correctamente');
          setShowCreateFolderModal(false);
          setNewFolderName('');
        },
        onError: (errorApi) => toast.error(errorApi?.message || 'No se pudo crear la carpeta'),
      }
    );
  };

  const handleRenameFolder = () => {
    if (selectedItems.length !== 1) {
      toast.error('Selecciona exactamente una carpeta para renombrar');
      return;
    }
    const carpeta = carpetas.find((item) => item.id === selectedItems[0]);
    if (!carpeta) return;

    setItemToRename(carpeta);
    setNewItemName(carpeta.nombre);
    setShowRenameModal(true);
  };

  const confirmRenameFolder = () => {
    if (!itemToRename) return;
    if (!newItemName.trim()) {
      toast.error('El nombre no puede quedar vacío');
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
          setSelectedItems([]);
        },
        onError: (errorApi) => toast.error(errorApi?.message || 'No se pudo renombrar la carpeta'),
      }
    );
  };

  const handleMoveFolder = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos una carpeta para mover');
      return;
    }
    setMoveDestination('');
    setShowMoveModal(true);
  };

  const confirmMoveFolder = async () => {
    if (!moveDestination) {
      toast.error('Selecciona una carpeta de destino');
      return;
    }

    const destino = moveDestination === 'root' ? null : Number(moveDestination);
    const aMover = carpetas.filter(
      (carpeta) => selectedItems.includes(carpeta.id) && Number(carpeta.id) !== destino
    );

    if (aMover.length === 0) {
      toast.error('Selecciona carpetas distintas de la carpeta destino');
      return;
    }

    try {
      for (const carpeta of aMover) {
        // eslint-disable-next-line no-await-in-loop
        await moverCarpeta.mutateAsync({
          id: carpeta.id,
          nombre: carpeta.nombre,
          carpetaPadreId: destino,
        });
      }
      toast.success(`${aMover.length} carpeta(s) movida(s)`);
      setShowMoveModal(false);
      setMoveDestination('');
      setSelectedItems([]);
    } catch (error) {
      toast.error(error.message || 'No se pudieron mover las carpetas');
    }
  };

  const handleDeleteFolder = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos una carpeta para eliminar');
      return;
    }
    setShowDeleteFolderModal(true);
  };

  const confirmDeleteFolder = async () => {
    const aEliminar = carpetas.filter((carpeta) => selectedItems.includes(carpeta.id));
    let eliminadas = 0;
    let ultimoError = null;

    for (const carpeta of aEliminar) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await eliminarCarpeta.mutateAsync(carpeta.id);
        eliminadas += 1;
      } catch (error) {
        ultimoError = error;
      }
    }

    if (eliminadas > 0) toast.success(`${eliminadas} carpeta(s) eliminada(s)`);
    if (ultimoError) {
      toast.error(ultimoError.message || 'No se pudieron eliminar todas las carpetas');
    }

    setShowDeleteFolderModal(false);
    setSelectedItems([]);
  };

  const handleCopy = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona al menos una carpeta para copiar');
      return;
    }
    const items = carpetas.filter((carpeta) => selectedItems.includes(carpeta.id));
    setClipboard(items);
    toast.success(`${items.length} carpeta(s) copiada(s)`);
  };

  const handlePaste = async () => {
    if (clipboard.length === 0) {
      toast.error('No hay carpetas en el portapapeles');
      return;
    }

    try {
      for (const carpeta of clipboard) {
        // eslint-disable-next-line no-await-in-loop
        await crearCarpeta.mutateAsync({
          nombre: getIncrementalName(carpeta.nombre),
          carpetaPadreId: carpeta.carpetaPadreId ?? null,
          moduloOrigen: 'banca_primer_piso',
          tipoPersona: carpeta.tipoPersona || null,
        });
      }
      toast.success(`${clipboard.length} carpeta(s) pegada(s)`);
      setSelectedItems([]);
    } catch (error) {
      toast.error(error.message || 'No se pudieron pegar las carpetas');
    }
  };

  const openShareModal = async (carpeta) => {
    setShareFolder(carpeta);
    setShareUserId('');
    setSharePermiso('leer');
    setComparticionesFolder([]);
    setShowShareModal(true);
    setCargandoComparticiones(true);
    try {
      const enviadas = await comparticionesService.enviadas();
      setComparticionesFolder(
        (Array.isArray(enviadas) ? enviadas : []).filter(
          (c) =>
            normalizarTexto(c.tipoRecurso) === 'carpeta' &&
            Number(c.recursoId) === Number(carpeta.id) &&
            c.activo &&
            !c.expirada
        )
      );
    } catch (error) {
      toast.error(error.message || 'No se pudieron cargar las comparticiones');
    } finally {
      setCargandoComparticiones(false);
    }
  };

  const handleShare = () => {
    if (selectedItems.length === 0) {
      toast.error('Selecciona una carpeta para compartir');
      return;
    }
    const carpeta = carpetas.find((item) => item.id === selectedItems[0]);
    if (carpeta) openShareModal(carpeta);
  };

  const confirmShare = async () => {
    if (!shareFolder) return;
    if (!shareUserId) {
      toast.error('Selecciona el usuario con quien compartir');
      return;
    }

    try {
      await compartirCarpeta.mutateAsync({
        tipoRecurso: 'carpeta',
        recursoId: shareFolder.id,
        usuarioDestinoId: Number(shareUserId),
        permiso: sharePermiso,
        fechaExpiracion: null,
      });
      toast.success('Carpeta compartida');
      setShareUserId('');
      await openShareModal(shareFolder);
    } catch (error) {
      toast.error(error.message || 'No se pudo compartir la carpeta');
    }
  };

  const revocarComparticionCarpeta = async (comparticionId) => {
    try {
      await revocarComparticion.mutateAsync(comparticionId);
      toast.success('Acceso revocado');
      if (shareFolder) await openShareModal(shareFolder);
    } catch (error) {
      toast.error(error.message || 'No se pudo revocar el acceso');
    }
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

  const openFolderDetail = (carpeta) => {
    setDetailFolder(carpeta);
    setShowDetailModal(true);
    cargarArchivosCarpeta(carpeta.id);
  };

  const openProgressModal = (carpeta) => {
    setProgressFolder(carpeta);
    setShowProgressModal(true);
  };

  const openUploadModal = (carpetaId = '') => {
    setUploadFolderId(carpetaId ? String(carpetaId) : '');
    setShowUploadModal(true);
  };

  const procesarSubida = async (archivos, carpetaId) => {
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

  // Función para obtener el icono del banco
  const getBankIcon = (bankName) => {
    return bankIcons[bankName.toUpperCase()] || null;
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

  // Función para manejar clic en banco
  const handleBancoClick = (banco) => {
    setSelectedBancoId(banco.id);
    setShowCuentasView(true);
  };

  // Función para volver a la vista de bancos
  const handleBackToBancos = () => {
    setShowCuentasView(false);
    setSelectedBancoId(null);
  };

  // Funciones para CRUD de cuentas
  const handleCreateCuenta = () => {
    if (!selectedBanco) return;

    if (!cuentaFormData.numeroCuenta.trim() || !cuentaFormData.cliente.trim()) {
      toast.error("El número de cuenta y el cliente son obligatorios");
      return;
    }

    crearCuenta.mutate(toApiCuentaBancaria(cuentaFormData, selectedBanco.id), {
      onSuccess: () => {
        toast.success("Cuenta creada correctamente");
        setCuentaFormData({ ...CUENTA_FORM_VACIO });
        setIsCreateCuentaDialogOpen(false);
      },
      onError: (errorApi) => toast.error(errorApi?.message || "No se pudo crear la cuenta"),
    });
  };

  const handleEditCuenta = (cuenta) => {
    setEditingCuenta(cuenta);
    setCuentaFormData({
      numeroCuenta: cuenta.numeroCuenta,
      clabe: cuenta.clabe,
      sucursal: cuenta.sucursal,
      cliente: cuenta.cliente,
      telefono: cuenta.telefono,
      correo: cuenta.correo,
      direccion: cuenta.direccion,
      accionistas: cuenta.accionistas,
      firmante: cuenta.firmante,
      estatus: cuenta.estatus || "Activa",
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
        toast.success("Cuenta eliminada correctamente");
        setIsDeleteCuentaDialogOpen(false);
        setDeletingCuentaId(null);
      },
      onError: (errorApi) => toast.error(errorApi?.message || "No se pudo eliminar la cuenta"),
    });
  };

  const handleUpdateCuenta = () => {
    if (!editingCuenta || !selectedBanco) return;

    if (!cuentaFormData.numeroCuenta.trim() || !cuentaFormData.cliente.trim()) {
      toast.error("El número de cuenta y el cliente son obligatorios");
      return;
    }

    actualizarCuenta.mutate(
      {
        id: editingCuenta.id,
        payload: toApiCuentaBancaria(cuentaFormData, selectedBanco.id),
      },
      {
        onSuccess: () => {
          toast.success("Cuenta actualizada correctamente");
          setEditingCuenta(null);
          setCuentaFormData({ ...CUENTA_FORM_VACIO });
          setIsEditCuentaDialogOpen(false);
        },
        onError: (errorApi) => toast.error(errorApi?.message || "No se pudo actualizar la cuenta"),
      }
    );
  };

  // Filtros para búsqueda
  const filteredBancos = bancos.filter(
    (banco) =>
      normalizarTexto(banco.nombreBanco).includes(normalizarTexto(searchTerm)) ||
      normalizarTexto(banco.descripcion || '').includes(normalizarTexto(searchTerm))
  );

  // Estadísticas calculadas
  const totalBancos = bancos.length;
  const bancosActivos = bancos.filter(b => b.activo).length;
  const bancosInactivos = totalBancos - bancosActivos;
  const tasaActividad = totalBancos > 0 ? Math.round((bancosActivos / totalBancos) * 100) : 0;

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        {/* Botón Volver al Inicio */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-3">
          <button 
            onClick={() => handleNavigation('/dashboard')}
            className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          {/* Header Section con pestañas de navegación */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 rounded-xl p-6 text-white shadow-xl mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-lg backdrop-blur-sm">
                  <Building2 className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-white">Banca Primer Piso</h1>
                  <p className="text-blue-200 mt-1">Gestión integral de operaciones bancarias tradicionales</p>
                  <div className="flex items-center gap-6 mt-3 text-sm text-blue-200">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-400" />
                      <span>Sistema Activo</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-blue-400" />
                      <span>Seguridad Bancaria</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-purple-400" />
                      <span>Multi-Institución</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="border-b border-gray-100 px-6">
            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveView("carpetas")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                    activeView === "carpetas"
                      ? "bg-blue-900 text-white"
                      : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                  }`}
                >
                  <FolderOpen className="h-4 w-4" />
                  Gestión de Carpetas
                </button>
                <button
                  onClick={() => setActiveView("bancos")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                    activeView === "bancos"
                      ? "bg-blue-900 text-white"
                      : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  Gestión de Bancos
                </button>
              </div>
              
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={
                    activeView === "bancos" ? "Buscar bancos..." :
                    "Buscar en documentos bancarios..."
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-80 pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Contenido condicional basado en la vista activa */}
          <div className="px-6 py-6">
            {activeView === "carpetas" && (
              /* Vista de Carpetas - Diseño Trámites Notariales */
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
                      onClick={() => openUploadModal()}
                      className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors shadow-sm"
                    >
                      <Upload className="h-4 w-4" />
                      Subir Archivo
                    </button>
                    <button 
                      onClick={handleCreateFolder}
                      className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-medium transition-colors bg-white"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva Carpeta
                    </button>
                    <button
                      type="button"
                      onClick={() => carpetasQuery.refetch()}
                      disabled={carpetasQuery.isFetching}
                      title="Actualizar carpetas"
                      className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-medium transition-colors bg-white disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${carpetasQuery.isFetching ? 'animate-spin' : ''}`} />
                      Actualizar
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
                        <p className="text-2xl font-bold text-blue-600">
                          {carpetasQuery.isLoading ? '…' : totalArchivosModulo}
                        </p>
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
                        <p className="text-2xl font-bold text-green-600">
                          {carpetasQuery.isLoading ? '…' : carpetas.length}
                        </p>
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
                        <p className="text-2xl font-bold text-purple-600">
                          {enviadasQuery.isLoading ? '…' : totalCompartidos}
                        </p>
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
                        <p className="text-2xl font-bold text-orange-600">
                          {carpetasQuery.isLoading
                            ? '…'
                            : totalAlmacenamiento >= 1024 ** 3
                            ? `${(totalAlmacenamiento / 1024 ** 3).toFixed(1)} GB`
                            : totalAlmacenamiento >= 1024 ** 2
                            ? `${(totalAlmacenamiento / 1024 ** 2).toFixed(1)} MB`
                            : `${totalAlmacenamiento} B`}
                        </p>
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
                    className="flex items-center gap-2 px-2 py-3 border-b-2 border-blue-600 text-blue-600 font-medium text-sm -mb-px transition-colors"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Mis Archivos
                  </button>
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
                      disabled={clipboard.length === 0}
                      title={clipboard.length === 0 ? 'Copia una carpeta primero' : 'Crear copias de las carpetas copiadas'}
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                    >
                      <Clipboard className="h-4 w-4" />
                      <span>Pegar</span>
                    </button>
                    <button 
                      onClick={handleRenameFolder}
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
                      onClick={handleMoveFolder}
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-gray-700 transition-colors text-sm"
                    >
                      <Move className="h-4 w-4" />
                      <span>Mover</span>
                    </button>
                    <button 
                      onClick={handleDeleteFolder}
                      className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-md text-red-600 transition-colors text-sm"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Eliminar</span>
                    </button>
                    {selectedItems.length > 0 && (
                      <span className="ml-2 text-xs text-gray-500">
                        {selectedItems.length} seleccionada(s)
                      </span>
                    )}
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
                      onClick={() => carpetasQuery.refetch()}
                      disabled={carpetasQuery.isFetching}
                      title="Actualizar carpetas"
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1.5 hover:bg-gray-100 rounded disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 text-gray-400 ${carpetasQuery.isFetching ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Estado de error de las carpetas */}
                {carpetasQuery.isError && (
                  <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4" />
                    No se pudieron cargar las carpetas
                    {carpetasQuery.error?.message ? `: ${carpetasQuery.error.message}` : '.'}
                    <button onClick={() => carpetasQuery.refetch()} className="underline font-medium">
                      Reintentar
                    </button>
                  </div>
                )}

                {/* Carpetas reales del módulo (GET /api/Carpetas?moduloOrigen=banca_primer_piso) */}
                {carpetasQuery.isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span className="text-sm">Cargando carpetas…</span>
                  </div>
                ) : carpetasFiltradas.length === 0 ? (
                  <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-sm text-gray-500">
                    {carpetas.length === 0
                      ? 'Todavía no hay carpetas registradas en este módulo.'
                      : 'No hay carpetas que coincidan con la búsqueda.'}
                  </div>
                ) : viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {carpetasFiltradas.map((carpeta) => (
                      <div
                        key={carpeta.id}
                        onClick={() => openFolderDetail(carpeta)}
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
                              openShareModal(carpeta);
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
                          <p className="text-xs text-gray-500">{carpeta.totalArchivos || 0} docs</p>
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
                        {carpetasFiltradas.map((carpeta) => (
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
                                onClick={() => openFolderDetail(carpeta)}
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
                                  onClick={() => openShareModal(carpeta)}
                                  className="p-1 text-blue-600 hover:text-blue-800"
                                  title="Compartir carpeta"
                                >
                                  <UserCheck className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => openUploadModal(carpeta.id)}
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

            {activeView === "bancos" && !showCuentasView && (
              /* Vista de Gestión de Bancos */
              <>
                {/* Statistics Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Total de Bancos</p>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{totalBancos}</p>
                        <p className="text-xs text-gray-500">Bancos registrados</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <FileText className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Bancos Activos</p>
                        <p className="text-3xl font-bold text-green-600 mb-1">{bancosActivos}</p>
                        <p className="text-xs text-gray-500">Operando normalmente</p>
                      </div>
                      <div className="p-3 bg-green-100 rounded-lg">
                        <CheckCircle className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Bancos Inactivos</p>
                        <p className="text-3xl font-bold text-red-600 mb-1">{bancosInactivos}</p>
                        <p className="text-xs text-gray-500">Suspendidos temporalmente</p>
                      </div>
                      <div className="p-3 bg-red-100 rounded-lg">
                        <Ban className="h-6 w-6 text-red-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Tasa de Actividad</p>
                        <p className="text-3xl font-bold text-blue-600 mb-1">{tasaActividad}%</p>
                        <p className="text-xs text-gray-500">Bancos operativos</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <TrendingUp className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Header con botón de crear */}
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-blue-600" />
                      Registro de Bancos Tradicionales
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">Listado completo de bancos tradicionales registrados en el sistema</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => refetch()}
                      disabled={isFetching}
                      title="Actualizar listado"
                      className="flex items-center gap-2 border border-gray-300 bg-white px-4 py-2 rounded-lg text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                      Actualizar
                    </button>
                    <button
                      onClick={() => setIsCreateDialogOpen(true)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Registrar Nuevo Banco
                    </button>
                  </div>
                </div>

                {/* Tabla de Bancos */}
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  {isError && (
                    <div className="m-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="h-4 w-4" />
                      No se pudieron cargar los bancos{error?.message ? `: ${error.message}` : '.'}
                      <button onClick={() => refetch()} className="underline font-medium">
                        Reintentar
                      </button>
                    </div>
                  )}

                  {isLoading && (
                    <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm">Cargando bancos…</span>
                    </div>
                  )}

                  {!isLoading && !isError && filteredBancos.length === 0 && (
                    <div className="text-center py-12">
                      <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        {bancos.length === 0 ? 'No hay bancos registrados' : 'No hay bancos que coincidan'}
                      </h3>
                      <p className="text-gray-500">
                        {bancos.length === 0
                          ? 'Registra el primer banco de primer piso para comenzar.'
                          : 'Ajusta la búsqueda para ver otros registros.'}
                      </p>
                    </div>
                  )}

                  {!isLoading && !isError && filteredBancos.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">ID</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Banco Fintech</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Código</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Estado Operativo</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Fecha de Registro</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {filteredBancos.map((banco, index) => (
                          <tr key={banco.id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-4 px-4">
                              <span className="text-sm font-medium text-gray-900">#{String(index + 1).padStart(3, '0')}</span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-3 cursor-pointer" onClick={() => handleBancoClick(banco)}>
                                <div className="p-2 bg-blue-100 rounded-lg">
                                  <Building2 className="h-4 w-4 text-blue-600" />
                                </div>
                                <div>
                                  <div className="font-medium text-gray-900">{banco.nombreBanco}</div>
                                  <div className="text-sm text-gray-500">{banco.descripcion}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-900">{banco.codigo}</span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  banco.activo 
                                    ? 'bg-green-100 text-green-800' 
                                    : 'bg-red-100 text-red-800'
                                }`}>
                                  {banco.activo ? 'Operativo' : 'Inactivo'}
                                </span>
                                <label className="relative inline-flex items-center cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={banco.activo}
                                    onChange={() => toggleActivo(banco.id)}
                                    disabled={!banco.activo}
                                    title={
                                      banco.activo
                                        ? 'Desactivar banco'
                                        : 'Próximamente: la API no permite reactivar un banco dado de baja'
                                    }
                                    className="sr-only peer"
                                  />
                                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                </label>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-500">{banco.fechaCreacion}</span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleViewInfo(banco)}
                                  className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                                  title="Ver información"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleEdit(banco)}
                                  className="p-1 text-green-600 hover:text-green-800 transition-colors"
                                  title="Editar"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(banco)}
                                  className="p-1 text-red-600 hover:text-red-800 transition-colors"
                                  title="Desactivar banco"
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
              </>
            )}

            {showCuentasView && selectedBanco && (
              /* Vista de Cuentas del Banco Seleccionado */
              <>
                {/* Header de navegación */}
                <div className="flex items-center gap-4 mb-6">
                  <button
                    onClick={handleBackToBancos}
                    className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a Bancos
                  </button>
                  <div className="h-4 w-px bg-gray-300"></div>
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">Cuentas de {selectedBanco.nombreBanco}</h2>
                    <p className="text-sm text-gray-600">{selectedBanco.descripcion}</p>
                  </div>
                </div>

                {/* Botón para crear nueva cuenta */}
                <div className="flex justify-end mb-6">
                  <button
                    onClick={() => setIsCreateCuentaDialogOpen(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    Nueva Cuenta
                  </button>
                </div>

                {/* Tabla de Cuentas */}
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  {isErrorCuentas && (
                    <div className="m-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <AlertCircle className="h-4 w-4" />
                      No se pudieron cargar las cuentas{errorCuentas?.message ? `: ${errorCuentas.message}` : '.'}
                      <button onClick={() => refetchCuentas()} className="underline font-medium">
                        Reintentar
                      </button>
                    </div>
                  )}

                  {isLoadingCuentas && (
                    <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm">Cargando cuentas…</span>
                    </div>
                  )}

                  {!isLoadingCuentas && !isErrorCuentas && (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Número de Cuenta</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">CLABE</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Cliente</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Correo</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Teléfono</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Dirección</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Accionistas</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Sucursal</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Estado</th>
                          <th className="text-left py-3 px-4 font-medium text-gray-900">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {selectedBanco.cuentas.map((cuenta) => (
                          <tr key={cuenta.id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <Hash className="h-4 w-4 text-gray-400" />
                                <span className="font-mono text-sm">{cuenta.numeroCuenta}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="font-mono text-sm text-gray-600">{cuenta.clabe}</span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-medium text-gray-900">{cuenta.cliente}</div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-600">{cuenta.correo || 'N/A'}</span>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-600">{cuenta.telefono || 'N/A'}</span>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-600">{cuenta.direccion || 'N/A'}</span>
                            </td>
                            <td className="py-4 px-4">
                              <span className="text-sm text-gray-600">{cuenta.accionistas || 'N/A'}</span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-600">{cuenta.sucursal}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                cuenta.estatus === 'Activa' 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {cuenta.estatus}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleViewCuenta(cuenta)}
                                  className="p-1 text-green-600 hover:text-green-800 transition-colors"
                                  title="Ver"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleEditCuenta(cuenta)}
                                  className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                                  title="Editar"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => openDeleteModal(cuenta.id)}
                                  className="p-1 text-red-600 hover:text-red-800 transition-colors"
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

                  {!isLoadingCuentas && !isErrorCuentas && selectedBanco.cuentas.length === 0 && (
                    <div className="text-center py-12">
                      <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No hay cuentas registradas</h3>
                      <p className="text-gray-500 mb-4">Comienza agregando la primera cuenta para este banco.</p>
                      <button
                        onClick={() => setIsCreateCuentaDialogOpen(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 mx-auto transition-colors"
                      >
                        <Plus className="h-4 w-4" />
                        Crear Primera Cuenta
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </main>

        <Footer />
      </div>

      {/* Modal de Información del Banco */}
      {isInfoDialogOpen && viewingBanco && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">{viewingBanco.nombreBanco}</h3>
                  <p className="text-sm text-gray-600">{viewingBanco.descripcion}</p>
                </div>
              </div>
              <button
                onClick={() => setIsInfoDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            {/* Información General */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Información Básica */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                  <Info className="h-5 w-5 text-blue-600" />
                  Información Básica
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Hash className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Código:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.codigo}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Estado:</span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      viewingBanco.activo 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {viewingBanco.activo ? 'Operativo' : 'Inactivo'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Fecha de Registro:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.fechaCreacion}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <UserCheck className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Representante Legal:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.representanteLegal}</span>
                  </div>
                </div>
              </div>

              {/* Información de Contacto */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                  <Phone className="h-5 w-5 text-green-600" />
                  Información de Contacto
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Dirección:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.direccion}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Teléfono:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.telefono}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Email:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.email}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Sitio Web:</span>
                    <span className="text-sm font-medium text-blue-600">{viewingBanco.sitioWeb}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-600">RFC:</span>
                    <span className="text-sm font-medium text-gray-900">{viewingBanco.rfc}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Estadísticas de Cuentas */}
            <div className="bg-blue-50 rounded-lg p-4 mb-6">
              <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                Estadísticas de Cuentas
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{viewingBanco.cuentas.length}</div>
                  <div className="text-sm text-gray-600">Total de Cuentas</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {viewingBanco.cuentas.filter(c => c.estatus === 'Activa').length}
                  </div>
                  <div className="text-sm text-gray-600">Cuentas Activas</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {viewingBanco.cuentas.filter(c => c.estatus !== 'Activa').length}
                  </div>
                  <div className="text-sm text-gray-600">Cuentas Inactivas</div>
                </div>
              </div>
            </div>

            {/* Lista de Cuentas */}
            {viewingBanco.cuentas.length > 0 && (
              <div>
                <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                  <Hash className="h-5 w-5 text-purple-600" />
                  Cuentas Asociadas
                </h4>
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Cuenta</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Cliente</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Sucursal</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {viewingBanco.cuentas.map((cuenta) => (
                          <tr key={cuenta.id} className="hover:bg-gray-50">
                            <td className="py-2 px-3">
                              <span className="font-mono text-xs">{cuenta.numeroCuenta}</span>
                            </td>
                            <td className="py-2 px-3">
                              <span className="text-xs text-gray-900">{cuenta.cliente}</span>
                            </td>
                            <td className="py-2 px-3">
                              <span className="text-xs text-gray-600">{cuenta.sucursal}</span>
                            </td>
                            <td className="py-2 px-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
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
              </div>
            )}

            {/* Botón de cerrar */}
            <div className="flex justify-end mt-6">
              <button
                onClick={() => setIsInfoDialogOpen(false)}
                className="px-6 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Crear Banco */}
      {isCreateDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Crear Nuevo Banco</h3>
              <button
                onClick={() => setIsCreateDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre del Banco *
                </label>
                <input
                  type="text"
                  value={formData.nombreBanco}
                  onChange={(e) => setFormData({ ...formData, nombreBanco: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ej: BBVA México"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Banco Código *
                </label>
                <input
                  type="text"
                  value={formData.codigo || ""}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ej: FT001"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descripción
                </label>
                <textarea
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows="3"
                  placeholder="Descripción del banco..."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estado Operativo *
                </label>
                <select
                  value={formData.activo ? "Operativo" : "Inactivo"}
                  onChange={(e) => setFormData({ ...formData, activo: e.target.value === "Operativo" })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Operativo">Operativo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha de Registro *
                </label>
                <input
                  type="datetime-local"
                  value={formData.fechaRegistro || ""}
                  onChange={(e) => setFormData({ ...formData, fechaRegistro: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsCreateDialogOpen(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreate}
                disabled={!formData.nombreBanco.trim() || !formData.codigo?.trim() || crearBanco.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {crearBanco.isPending ? 'Creando…' : 'Crear Banco'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Editar Banco */}
      {isEditDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Editar Banco</h3>
              <button
                onClick={() => setIsEditDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre del Banco *
                </label>
                <input
                  type="text"
                  value={formData.nombreBanco}
                  onChange={(e) => setFormData({ ...formData, nombreBanco: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Banco Código *
                </label>
                <input
                  type="text"
                  value={formData.codigo || ""}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descripción
                </label>
                <textarea
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows="3"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estado Operativo *
                </label>
                <select
                  value={formData.activo ? "Operativo" : "Inactivo"}
                  onChange={(e) => setFormData({ ...formData, activo: e.target.value === "Operativo" })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Operativo">Operativo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha de Registro *
                </label>
                <input
                  type="datetime-local"
                  value={formData.fechaRegistro || ""}
                  onChange={(e) => setFormData({ ...formData, fechaRegistro: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsEditDialogOpen(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdate}
                disabled={!formData.nombreBanco.trim() || !formData.codigo?.trim() || actualizarBanco.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {actualizarBanco.isPending ? 'Actualizando…' : 'Actualizar Banco'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Crear Cuenta */}
      {isCreateCuentaDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Crear Nueva Cuenta - {selectedBanco?.nombreBanco}
              </h3>
              <button
                onClick={() => setIsCreateCuentaDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Número de Cuenta *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.numeroCuenta}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, numeroCuenta: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="1234567890123456"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CLABE *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.clabe}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, clabe: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="012345678901234567"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sucursal *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.sucursal}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, sucursal: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Centro Histórico"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cliente *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.cliente}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, cliente: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nombre del cliente"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={cuentaFormData.telefono}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, telefono: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="+52 55 1234 5678"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={cuentaFormData.correo}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, correo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="cliente@email.com"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={cuentaFormData.direccion}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, direccion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Calle, número, colonia, ciudad"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Accionistas
                </label>
                <textarea
                  value={cuentaFormData.accionistas}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, accionistas: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nombres de los accionistas separados por comas"
                  rows="2"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Firmante
                </label>
                <input
                  type="text"
                  value={cuentaFormData.firmante}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, firmante: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nombre del firmante"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estado
                </label>
                <select
                  value={cuentaFormData.estatus}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, estatus: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Activa">Activa</option>
                  <option value="Suspendida">Suspendida</option>
                  <option value="Inactiva">Inactiva</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsCreateCuentaDialogOpen(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateCuenta}
                disabled={!cuentaFormData.numeroCuenta.trim() || !cuentaFormData.clabe.trim() || !cuentaFormData.cliente.trim() || crearCuenta.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {crearCuenta.isPending ? 'Creando…' : 'Crear Cuenta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Editar Cuenta */}
      {isEditCuentaDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Editar Cuenta - {selectedBanco?.nombreBanco}
              </h3>
              <button
                onClick={() => setIsEditCuentaDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Número de Cuenta *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.numeroCuenta}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, numeroCuenta: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CLABE *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.clabe}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, clabe: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sucursal *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.sucursal}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, sucursal: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cliente *
                </label>
                <input
                  type="text"
                  value={cuentaFormData.cliente}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, cliente: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={cuentaFormData.telefono}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, telefono: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={cuentaFormData.correo}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, correo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={cuentaFormData.direccion}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, direccion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Calle, número, colonia, ciudad"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Accionistas
                </label>
                <textarea
                  value={cuentaFormData.accionistas}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, accionistas: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Nombres de los accionistas separados por comas"
                  rows="2"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Firmante
                </label>
                <input
                  type="text"
                  value={cuentaFormData.firmante}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, firmante: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estado
                </label>
                <select
                  value={cuentaFormData.estatus}
                  onChange={(e) => setCuentaFormData({ ...cuentaFormData, estatus: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Activa">Activa</option>
                  <option value="Suspendida">Suspendida</option>
                  <option value="Inactiva">Inactiva</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setIsEditCuentaDialogOpen(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdateCuenta}
                disabled={!cuentaFormData.numeroCuenta.trim() || !cuentaFormData.clabe.trim() || !cuentaFormData.cliente.trim() || actualizarCuenta.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {actualizarCuenta.isPending ? 'Actualizando…' : 'Actualizar Cuenta'}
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
              <h3 className="text-xl font-semibold text-gray-800">Detalles de la Cuenta</h3>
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
                  <p className="text-sm text-gray-600 mb-1">Correo</p>
                  <p className="font-semibold text-gray-800">{viewingCuenta.correo || 'No especificado'}</p>
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded">
                <p className="text-sm text-gray-600 mb-1">Dirección</p>
                <p className="font-semibold text-gray-800">{viewingCuenta.direccion || 'No especificada'}</p>
              </div>

              <div className="bg-gray-50 p-3 rounded">
                <p className="text-sm text-gray-600 mb-1">Accionistas</p>
                <p className="font-semibold text-gray-800">{viewingCuenta.accionistas || 'No especificados'}</p>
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
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {eliminarCuenta.isPending ? 'Eliminando…' : 'Eliminar Cuenta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación para desactivar un banco */}
      {bancoAEliminar && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Desactivar banco</h3>
            <p className="text-gray-600 mb-6">
              El banco "{bancoAEliminar.nombreBanco}" quedará inactivo y dejará de estar disponible
              para operaciones.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setBancoAEliminar(null)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteBanco}
                disabled={eliminarBanco.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {eliminarBanco.isPending ? 'Desactivando…' : 'Desactivar Banco'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Crear carpeta */}
      {showCreateFolderModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Nueva Carpeta</h3>
              <button onClick={() => setShowCreateFolderModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de la Carpeta *</label>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Ej: Expedientes 2026"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCreateFolderModal(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmCreateFolder}
                disabled={crearCarpeta.isPending || !newFolderName.trim()}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {crearCarpeta.isPending ? 'Creando…' : 'Crear Carpeta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Renombrar carpeta */}
      {showRenameModal && itemToRename && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Renombrar Carpeta</h3>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Nuevo nombre"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowRenameModal(false);
                  setItemToRename(null);
                  setNewItemName('');
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmRenameFolder}
                disabled={renombrarCarpeta.isPending || !newItemName.trim()}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {renombrarCarpeta.isPending ? 'Guardando…' : 'Renombrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mover carpetas */}
      {showMoveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Mover a</h3>
            <div className="mb-4 max-h-64 overflow-y-auto border border-gray-200 rounded">
              <div
                onClick={() => setMoveDestination('root')}
                className={`p-3 cursor-pointer hover:bg-blue-50 ${
                  moveDestination === 'root' ? 'bg-blue-100 border-l-4 border-blue-600' : ''
                }`}
              >
                <p className="font-medium text-gray-800">Raíz del módulo</p>
                <p className="text-sm text-gray-600">Sin carpeta padre</p>
              </div>
              {carpetas.map((carpeta) => (
                <div
                  key={carpeta.id}
                  onClick={() => setMoveDestination(String(carpeta.id))}
                  className={`p-3 cursor-pointer hover:bg-blue-50 ${
                    String(moveDestination) === String(carpeta.id)
                      ? 'bg-blue-100 border-l-4 border-blue-600'
                      : ''
                  }`}
                >
                  <p className="font-medium text-gray-800">{carpeta.nombre}</p>
                  <p className="text-sm text-gray-600">{carpeta.totalArchivos || 0} documentos</p>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowMoveModal(false);
                  setMoveDestination('');
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmMoveFolder}
                disabled={moverCarpeta.isPending || !moveDestination}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
              >
                {moverCarpeta.isPending ? 'Moviendo…' : 'Mover'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Eliminar carpetas */}
      {showDeleteFolderModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirmar eliminación</h3>
            <p className="text-gray-600 mb-6">
              ¿Deseas eliminar {selectedItems.length} carpeta(s)? Las carpetas con archivos o
              subcarpetas no se pueden eliminar hasta vaciarlas.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteFolderModal(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteFolder}
                disabled={eliminarCarpeta.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {eliminarCarpeta.isPending ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subir archivos */}
      <UploadFilesModal
        isOpen={showUploadModal}
        carpetas={carpetas}
        defaultFolderId={uploadFolderId}
        onClose={() => setShowUploadModal(false)}
        onUpload={procesarSubida}
      />

      {/* Detalle de carpeta con sus archivos */}
      {showDetailModal && detailFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div className="flex items-center gap-3">
                <FolderOpen className="h-6 w-6 text-blue-600" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{detailFolder.nombre}</h3>
                  <p className="text-sm text-gray-500">
                    {detailFolder.totalArchivos || 0} archivo(s) · {detailFolder.tamanoLegible}
                  </p>
                </div>
              </div>
              <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex justify-end px-6 pt-4">
              <button
                onClick={() => openUploadModal(detailFolder.id)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
              >
                <Upload className="h-4 w-4" />
                Subir archivo aquí
              </button>
            </div>

            <div className="p-6">
              {cargandoDetalle ? (
                <div className="flex items-center justify-center gap-2 py-10 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Cargando archivos…</span>
                </div>
              ) : detailFiles.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  Esta carpeta todavía no tiene archivos.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Archivo</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Tamaño</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-gray-900">Modificado</th>
                        <th className="text-center py-2 px-3 text-xs font-medium text-gray-900">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {detailFiles.map((archivo) => (
                        <tr key={archivo.id} className="hover:bg-gray-50">
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-blue-500" />
                              <span className="text-sm text-gray-900">{archivo.nombre}</span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-sm text-gray-600">{archivo.size}</td>
                          <td className="py-2 px-3 text-sm text-gray-600">{archivo.fechaModificacion}</td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => descargarArchivoDetalle(archivo)}
                                className="p-1 text-blue-600 hover:text-blue-800"
                                title="Descargar"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => eliminarArchivoDetalle(archivo)}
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

      {/* Progreso de documentos de una carpeta */}
      {showProgressModal && progressFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Progreso de documentos</h3>
              <button onClick={() => setShowProgressModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">{progressFolder.nombre}</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg bg-blue-50 p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{progressFolder.totalArchivos || 0}</p>
                <p className="text-xs text-blue-700">Documentos cargados</p>
              </div>
              <div className="rounded-lg bg-green-50 p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{progressFolder.totalSubcarpetas || 0}</p>
                <p className="text-xs text-green-700">Subcarpetas</p>
              </div>
              <div className="rounded-lg bg-purple-50 p-4 text-center">
                <p className="text-2xl font-bold text-purple-600">{progressFolder.tamanoLegible}</p>
                <p className="text-xs text-purple-700">Almacenamiento usado</p>
              </div>
              <div className="rounded-lg bg-orange-50 p-4 text-center">
                <p className="text-sm font-bold text-orange-600">{progressFolder.fechaActualizacion}</p>
                <p className="text-xs text-orange-700">Última actualización</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => {
                  setShowProgressModal(false);
                  openFolderDetail(progressFolder);
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors"
              >
                Ver archivos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compartir carpeta */}
      {showShareModal && shareFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Compartir carpeta</h3>
                <p className="text-sm text-gray-500">{shareFolder.nombre}</p>
              </div>
              <button onClick={() => setShowShareModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Usuario</label>
                <select
                  value={shareUserId}
                  onChange={(e) => setShareUserId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Selecciona un usuario</option>
                  {usuariosDirectorio.map((usuario) => (
                    <option key={usuario.id} value={usuario.id}>
                      {usuario.nombre} — {usuario.email}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Permiso</label>
                <select
                  value={sharePermiso}
                  onChange={(e) => setSharePermiso(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ver">Ver</option>
                  <option value="leer">Leer</option>
                  <option value="editar">Editar</option>
                  <option value="compartir">Compartir</option>
                </select>
              </div>
            </div>
            <button
              onClick={confirmShare}
              disabled={compartirCarpeta.isPending || !shareUserId}
              className="mt-3 w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors"
            >
              {compartirCarpeta.isPending ? 'Compartiendo…' : 'Compartir'}
            </button>

            <h4 className="mt-6 mb-2 text-sm font-semibold text-gray-900">Accesos vigentes</h4>
            {cargandoComparticiones ? (
              <div className="flex items-center gap-2 py-3 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando accesos…
              </div>
            ) : comparticionesFolder.length === 0 ? (
              <p className="py-3 text-sm text-gray-500">Esta carpeta todavía no está compartida.</p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                {comparticionesFolder.map((comparticion) => (
                  <li key={comparticion.id} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {comparticion.nombreUsuarioDestino || 'Usuario'}
                      </p>
                      <p className="text-xs text-gray-500">{comparticion.correoUsuarioDestino}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                        {comparticion.permiso}
                      </span>
                      <button
                        onClick={() => revocarComparticionCarpeta(comparticion.id)}
                        className="text-red-600 hover:text-red-800"
                        title="Revocar acceso"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowShareModal(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Subida de archivos del módulo. El backend solo acepta PDF, DOCX, XLSX, JPG y PNG;
 * los archivos viajan por /api/Archivos/upload con ModuloOrigen=banca_primer_piso.
 */
const FORMATOS_PERMITIDOS = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png';

const UploadFilesModal = ({ isOpen, carpetas, defaultFolderId, onClose, onUpload }) => {
  const inputRef = useRef(null);
  const [archivos, setArchivos] = useState([]);
  const [carpetaDestino, setCarpetaDestino] = useState('');
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setArchivos([]);
    setCarpetaDestino(defaultFolderId ? String(defaultFolderId) : '');
  }, [isOpen, defaultFolderId]);

  if (!isOpen) return null;

  const agregarArchivos = (e) => {
    const seleccionados = Array.from(e.target.files || []);
    setArchivos((prev) => [...prev, ...seleccionados]);
    e.target.value = '';
  };

  const procesar = async () => {
    setSubiendo(true);
    try {
      const completo = await onUpload(archivos, carpetaDestino);
      if (completo) onClose();
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <CloudUpload className="h-6 w-6 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Subir archivos</h3>
              <p className="text-sm text-gray-600">PDF, DOCX, XLSX, JPG o PNG</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="h-5 w-5 text-gray-600" />
          </button>
        </div>

        <div className="border-b border-gray-100 px-6 py-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Carpeta destino</label>
          <select
            value={carpetaDestino}
            onChange={(e) => setCarpetaDestino(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Raíz del módulo</option>
            {carpetas.map((carpeta) => (
              <option key={carpeta.id} value={carpeta.id}>
                {carpeta.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {archivos.length === 0 ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors"
            >
              <CloudUpload className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <h4 className="text-lg font-medium text-gray-900 mb-1">Selecciona archivos</h4>
              <p className="text-sm text-gray-600">Haz clic aquí para elegir uno o varios archivos</p>
            </div>
          ) : (
            <div className="space-y-3">
              {archivos.map((archivo, indice) => (
                <div key={`${archivo.name}-${indice}`} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                  <FileText className="h-8 w-8 text-blue-500 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{archivo.name}</h4>
                    <p className="text-sm text-gray-600">{(archivo.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button
                    onClick={() => setArchivos((prev) => prev.filter((_, i) => i !== indice))}
                    className="p-1 hover:bg-red-100 rounded text-red-600"
                    title="Quitar de la lista"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-gray-200 p-6">
          <button
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            Seleccionar más archivos
          </button>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button
              onClick={procesar}
              disabled={archivos.length === 0 || subiendo}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {subiendo ? 'Subiendo…' : 'Subir archivos'}
            </button>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept={FORMATOS_PERMITIDOS}
          onChange={agregarArchivos}
          className="hidden"
        />
      </div>
    </div>
  );
};

export default BancaPrimerPiso;
