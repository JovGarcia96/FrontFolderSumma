import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Globe, 
  TrendingUp, 
  Users, 
  Activity, 
  BarChart3,
  ChevronLeft,
  Eye,
  X,
  Hash,
  Calendar,
  FileText,
  Server,
  Shield,
  Clock,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Settings,
  Database,
  Loader2,
  Search,
  Download,
  Briefcase
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useDominios, useGiros } from '../../hooks/queries';
import { adaptDominio, adaptGiro, toApiDominio } from '../../apis/adapters';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { dominiosService } from '../../apis/services/catalogos';
import { normalizarTexto } from '../../utils/format';

const FORM_VACIO = {
  nombreDominio: "",
  descripcion: "",
  registrador: "",
  hosting: "",
  servidorDNS: "",
  ipAddress: "",
  administrador: "",
  email: "",
  telefono: "",
  fechaVencimiento: "",
  fechaRenovacion: "",
  categoria: "Tecnologia",
  giroComercialId: "",
  ssl: true,
  certificadoSSL: "Let's Encrypt",
  trafico: "Medio",
  requiereRenovacion: false,
};

/** Catálogo visual del formulario (valores que acepta el backend). */
const CATEGORIAS = [
  { valor: "Tecnologia", etiqueta: "Tecnología" },
  { valor: "Construccion", etiqueta: "Construcción" },
  { valor: "Retail", etiqueta: "Retail" },
  { valor: "Salud", etiqueta: "Salud" },
  { valor: "Inmobiliarias", etiqueta: "Inmobiliarias" },
];

const CERTIFICADOS = ["Let's Encrypt", "Comodo SSL", "DigiCert", "Sin certificado"];

const listaDe = (respuesta) => (Array.isArray(respuesta) ? respuesta : []);

/** Valor para <input type="date"> desde un ISO (yyyy-mm-dd) o dd/mm/aaaa. */
const valorFechaInput = (valor) => {
  const texto = String(valor || '').trim();
  if (!texto || texto === '—') return '';
  const iso = texto.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const ddmm = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return ddmm ? `${ddmm[3]}-${ddmm[2].padStart(2, '0')}-${ddmm[1].padStart(2, '0')}` : '';
};

/** Convierte dd/mm/aaaa (pantalla) o ISO a yyyy-mm-dd (DateOnly del API). */
const aFechaApi = (valor) => {
  const texto = String(valor || '').trim();
  if (!texto) return null;
  const ddmm = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (ddmm) {
    return `${ddmm[3]}-${ddmm[2].padStart(2, '0')}-${ddmm[1].padStart(2, '0')}`;
  }
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
};

/** Formulario/pantalla → DTO de la API. */
const payloadDominio = (form = {}, extra = {}) =>
  toApiDominio({
    ...form,
    ...extra,
    fechaVencimiento: aFechaApi(form.fechaVencimiento),
    fechaRenovacion: aFechaApi(form.fechaRenovacion),
  });

/** Campos que el backend exige (el formulario los marca con *). */
const CAMPOS_OBLIGATORIOS = [
  ["nombreDominio", "Nombre del dominio"],
  ["descripcion", "Descripción"],
  ["registrador", "Registrador"],
  ["hosting", "Hosting"],
  ["servidorDNS", "Servidor DNS"],
  ["ipAddress", "Dirección IP"],
  ["administrador", "Administrador"],
  ["email", "Email"],
  ["telefono", "Teléfono"],
  ["fechaVencimiento", "Fecha de vencimiento"],
];

const emailValido = (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(valor || "").trim());

/** Devuelve el mensaje de error del formulario o null si está completo. */
const validarFormulario = (form) => {
  const faltantes = CAMPOS_OBLIGATORIOS.filter(
    ([clave]) => !String(form[clave] ?? "").trim(),
  ).map(([, etiqueta]) => etiqueta);
  if (faltantes.length > 0) return `Completa: ${faltantes.join(", ")}`;
  if (!emailValido(form.email)) return "El email no tiene un formato válido.";
  return null;
};

/** Exporta filas a CSV (generado en el cliente, sin dependencias). */
const descargarCsv = (filas, nombreArchivo) => {
  const escapar = (valor) => `"${String(valor ?? "").replace(/"/g, '""')}"`;
  const contenido = filas.map((fila) => fila.map(escapar).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${contenido}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/** Días restantes hasta la fecha de vencimiento (null si no hay fecha válida). */
const diasParaVencer = (valor) => {
  const iso = valorFechaInput(valor);
  if (!iso) return null;
  const vencimiento = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(vencimiento.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((vencimiento.getTime() - hoy.getTime()) / 86400000);
};

const Dominios = () => {
  const navigate = useNavigate();

  const { data: dominiosDto, isLoading, isError, error, refetch } = useDominios();
  const dominios = useMemo(
    () =>
      listaDe(dominiosDto).map((dto) => ({
        ...adaptDominio(dto),
        fechaVencimientoISO: dto?.fechaVencimiento ?? null,
        fechaRenovacionISO: dto?.fechaRenovacion ?? null,
      })),
    [dominiosDto],
  );

  // Catálogo de giros para vincular el dominio (relación N:M del backend).
  const { data: girosDto } = useGiros();
  const giros = useMemo(
    () => listaDe(girosDto).map((dto) => adaptGiro(dto)),
    [girosDto],
  );

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [selectedDominioInfo, setSelectedDominioInfo] = useState(null);
  const [editingDominio, setEditingDominio] = useState(null);
  const [deletingDominio, setDeletingDominio] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [formData, setFormData] = useState(FORM_VACIO);
  const [searchTerm, setSearchTerm] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  // Mutaciones CRUD: cada una invalida el catálogo de dominios.
  const crear = useApiMutation((payload) => dominiosService.crear(payload), {
    invalidate: [queryKeys.dominios],
  });
  const actualizar = useApiMutation(
    ({ id, payload }) => dominiosService.actualizar(id, payload),
    { invalidate: [queryKeys.dominios] },
  );
  const eliminar = useApiMutation((id) => dominiosService.eliminar(id), {
    invalidate: [queryKeys.dominios],
  });

  // Función para manejar vista de información
  const handleViewInfo = (dominio) => {
    setSelectedDominioInfo(dominio);
    setShowInfoModal(true);
  };

  const handleCreate = () => {
    const errorFormulario = validarFormulario(formData);
    if (errorFormulario) {
      toast.error(errorFormulario);
      return;
    }
    crear.mutate(payloadDominio(formData), {
      onSuccess: () => {
        toast.success('Dominio registrado');
        setFormData(FORM_VACIO);
        setIsCreateDialogOpen(false);
      },
      onError: (e) => toast.error(e.message || 'No se pudo registrar el dominio'),
    });
  };

  const handleEdit = (dominio) => {
    setEditingDominio(dominio);
    setFormData({
      nombreDominio: dominio.nombreDominio,
      descripcion: dominio.descripcion,
      registrador: dominio.registrador,
      hosting: dominio.hosting,
      servidorDNS: dominio.servidorDNS,
      ipAddress: dominio.ipAddress,
      administrador: dominio.administrador,
      email: dominio.email,
      telefono: dominio.telefono,
      fechaVencimiento: valorFechaInput(dominio.fechaVencimientoISO || dominio.fechaVencimiento),
      fechaRenovacion: valorFechaInput(dominio.fechaRenovacionISO || dominio.fechaRenovacion),
      categoria: dominio.categoria,
      giroComercialId: dominio.giroComercialId ?? "",
      ssl: dominio.ssl,
      certificadoSSL: dominio.certificadoSSL,
      trafico: dominio.trafico,
      requiereRenovacion: dominio.requiereRenovacion,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = () => {
    if (!editingDominio) return;
    const errorFormulario = validarFormulario(formData);
    if (errorFormulario) {
      toast.error(errorFormulario);
      return;
    }
    actualizar.mutate(
      {
        id: editingDominio.id,
        payload: payloadDominio(formData, {
          activo: editingDominio.activo,
          giroComercialId: formData.giroComercialId || null,
        }),
      },
      {
        onSuccess: () => {
          toast.success('Dominio actualizado');
          setIsEditDialogOpen(false);
          setEditingDominio(null);
          setFormData(FORM_VACIO);
        },
        onError: (e) => toast.error(e.message || 'No se pudo actualizar el dominio'),
      },
    );
  };

  const handleDeleteClick = (dominio) => {
    setDeletingDominio(dominio);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingDominio) return;
    eliminar.mutate(deletingDominio.id, {
      onSuccess: () => {
        toast.success('Dominio desactivado');
        setIsDeleteDialogOpen(false);
        setDeletingDominio(null);
      },
      onError: (e) => toast.error(e.message || 'No se pudo eliminar el dominio'),
    });
  };

  const toggleActivo = (dominio) => {
    // Desactivar = DELETE (baja lógica). Reactivar = PUT con activo=true,
    // que el backend ya permite incluso si la fila estaba inactiva.
    if (!dominio.activo) {
      actualizar.mutate(
        { id: dominio.id, payload: { activo: true } },
        {
          onSuccess: () => toast.success('Dominio reactivado'),
          onError: (e) => toast.error(e.message || 'No se pudo reactivar el dominio'),
        },
      );
      return;
    }
    eliminar.mutate(dominio.id, {
      onSuccess: () => toast.success('Dominio desactivado'),
      onError: (e) => toast.error(e.message || 'No se pudo cambiar el estado'),
    });
  };

  const handleNavigation = (path) => {
    navigate(path);
  };

  const totalDominios = dominios.length;
  const dominiosActivos = dominios.filter((dom) => dom.activo).length;
  const dominiosInactivos = dominios.filter((dom) => !dom.activo).length;
  const tasaActividad = totalDominios > 0 ? Math.round((dominiosActivos / totalDominios) * 100) : 0;

  // Búsqueda (nombre, descripción o giro) + filtro por estado de las tarjetas.
  const dominiosFiltrados = useMemo(() => {
    const termino = normalizarTexto(searchTerm);
    return dominios.filter((dominio) => {
      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" ? dominio.activo : !dominio.activo);
      if (!coincideEstado) return false;
      if (!termino) return true;
      return normalizarTexto(
        `${dominio.nombreDominio} ${dominio.descripcion} ${dominio.giroComercialNombre} ${dominio.categoria}`,
      ).includes(termino);
    });
  }, [dominios, filtroEstado, searchTerm]);

  // Paginación sobre el listado filtrado.
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentDominios = dominiosFiltrados.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(dominiosFiltrados.length / itemsPerPage);

  // Volver a la página 1 al cambiar filtros y evitar páginas vacías al borrar.
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filtroEstado]);

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const exportarCsv = () => {
    if (dominiosFiltrados.length === 0) {
      toast.error("No hay dominios para exportar");
      return;
    }
    descargarCsv(
      [
        ["ID", "Dominio", "Descripción", "Categoría", "Giro comercial", "Registrador", "Hosting", "Estado", "Fecha de vencimiento", "Fecha de creación", "Fecha de modificación"],
        ...dominiosFiltrados.map((dominio) => [
          dominio.id,
          dominio.nombreDominio,
          dominio.descripcion,
          dominio.categoria,
          dominio.giroComercialNombre || "Sin giro",
          dominio.registrador,
          dominio.hosting,
          dominio.activo ? "Activo" : "Inactivo",
          dominio.fechaVencimiento,
          dominio.fechaCreacion,
          dominio.fechaModificacion,
        ]),
      ],
      "dominios.csv",
    );
    toast.success(`${dominiosFiltrados.length} dominio(s) exportado(s)`);
  };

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
        <main className="flex-1 overflow-auto p-3">
          {/* Header Section */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 rounded-xl p-6 text-white shadow-xl mb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-lg backdrop-blur-sm">
                  <Globe className="h-8 w-8" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold">Gestión de Dominios</h1>
                  <p className="text-blue-200 mt-1">
                    Sistema integral para la administración y control de dominios web
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsCreateDialogOpen(true)}
                className="bg-white text-blue-900 hover:bg-blue-50 font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Registrar Nuevo Dominio
              </button>
            </div>
          </div>

          {/* Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Card
              role="button"
              tabIndex={0}
              title="Mostrar todos los dominios"
              onClick={() => setFiltroEstado("todos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("todos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm border-l-4 border-l-blue-500 ${
                filtroEstado === "todos" ? "ring-2 ring-blue-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                    <Globe className="h-3.5 w-3.5 text-blue-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Total de Dominios
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Dominios registrados
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-blue-600">{totalDominios}</div>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              title="Filtrar dominios activos"
              onClick={() => setFiltroEstado("activos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("activos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm border-l-4 border-l-green-500 ${
                filtroEstado === "activos" ? "ring-2 ring-green-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-green-100 rounded flex items-center justify-center flex-shrink-0">
                    <Activity className="h-3.5 w-3.5 text-green-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Dominios Activos
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Operando normalmente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-green-600">{dominiosActivos}</div>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              title="Filtrar dominios inactivos"
              onClick={() => setFiltroEstado("inactivos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("inactivos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm border-l-4 border-l-red-500 ${
                filtroEstado === "inactivos" ? "ring-2 ring-red-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-red-100 rounded flex items-center justify-center flex-shrink-0">
                    <Users className="h-3.5 w-3.5 text-red-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Dominios Inactivos
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Suspendidos temporalmente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-red-600">{dominiosInactivos}</div>
              </CardContent>
            </Card>

            <Card
              title="Porcentaje de dominios activos sobre el total"
              className="border border-gray-200 bg-white shadow-sm border-l-4 border-l-purple-500"
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-purple-100 rounded flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="h-3.5 w-3.5 text-purple-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Tasa de Actividad
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Dominios operativos
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-purple-600">{tasaActividad}%</div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <Card className="mb-3 border border-gray-200 bg-white shadow-sm">
            <CardHeader className="pb-1 pt-2 px-3 border-b bg-gray-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                    <BarChart3 className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-semibold text-gray-900">
                      Registro de Dominios
                    </CardTitle>
                    <CardDescription className="text-xs text-gray-500">
                      {dominiosFiltrados.length} de {totalDominios} dominio(s) · listado completo
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar dominio, giro…"
                      className="pl-7 pr-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 w-48"
                    />
                  </div>
                  <select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}
                    className="py-1 px-2 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    title="Filtrar por estado"
                  >
                    <option value="todos">Todos los estados</option>
                    <option value="activos">Activos</option>
                    <option value="inactivos">Inactivos</option>
                  </select>
                  <button
                    type="button"
                    onClick={exportarCsv}
                    className="inline-flex items-center gap-1 py-1 px-2 text-xs border border-gray-300 rounded-md bg-white hover:bg-gray-50"
                    title="Exportar el listado filtrado a CSV"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar CSV
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0 pb-2 px-0">
              {isError && (
                <div className="m-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4" />
                  No se pudieron cargar los dominios{error?.message ? `: ${error.message}` : '.'}
                  <button onClick={() => refetch()} className="underline font-medium">
                    Reintentar
                  </button>
                </div>
              )}

              {isLoading && (
                <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Cargando dominios…</span>
                </div>
              )}

              {!isLoading && !isError && (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50/50 border-b">
                    <tr>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">ID</th>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">Nombre Dominio</th>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">Descripción</th>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">Estado</th>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">Fecha Creación</th>
                      <th className="text-left py-2 px-4 text-xs font-semibold text-gray-700">Fecha Modificación</th>
                      <th className="text-center py-2 px-4 text-xs font-semibold text-gray-700">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentDominios.map((dominio, index) => (
                      <tr
                        key={dominio.id}
                        className={`border-b border-gray-200 hover:bg-gray-50 transition-colors ${
                          index % 2 === 0 ? "bg-white" : "bg-gray-50/30"
                        }`}
                      >
                        <td className="py-2 px-4">
                          <span className="text-xs font-medium text-gray-600 font-mono">
                            #{dominio.id.toString().padStart(3, "0")}
                          </span>
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Globe className="h-4 w-4 text-white" />
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-gray-900">{dominio.nombreDominio}</div>
                              <div className="text-xs text-gray-500">
                                {dominio.giroComercialNombre
                                  ? `Giro: ${dominio.giroComercialNombre}`
                                  : "Sin giro comercial"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-4">
                          <span className="text-xs text-gray-600">{dominio.descripcion}</span>
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${
                              dominio.activo 
                                ? "bg-green-100 text-green-800" 
                                : "bg-red-100 text-red-800"
                            }`}>
                              {dominio.activo ? "Activo" : "Inactivo"}
                            </span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={dominio.activo}
                                onChange={() => toggleActivo(dominio)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                          </div>
                        </td>
                        <td className="py-2 px-4">
                          <span className="text-xs text-gray-600 font-mono">{dominio.fechaCreacion}</span>
                        </td>
                        <td className="py-2 px-4">
                          <span className="text-xs text-gray-600 font-mono">{dominio.fechaModificacion}</span>
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex items-center justify-center gap-1">
                            {/* Botón Ver Información */}
                            <button
                              onClick={() => handleViewInfo(dominio)}
                              className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                              title="Ver información"
                            >
                              <Eye className="h-3 w-3" />
                            </button>
                            {/* Botón Editar */}
                            <button
                              onClick={() => handleEdit(dominio)}
                              className="p-1 text-green-600 hover:text-green-800 hover:bg-green-50 rounded transition-colors"
                              title="Editar"
                            >
                              <Edit className="h-3 w-3" />
                            </button>
                            {/* Botón Eliminar */}
                            <button
                              onClick={() => handleDeleteClick(dominio)}
                              disabled={!dominio.activo}
                              className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title={dominio.activo ? "Desactivar (baja lógica)" : "El dominio ya está inactivo"}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {currentDominios.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-400">
                            <Globe className="h-10 w-10 mb-2" />
                            <p className="text-xs">
                              {searchTerm || filtroEstado !== "todos"
                                ? "No hay dominios que coincidan con el filtro"
                                : "No hay dominios registrados"}
                            </p>
                            {(searchTerm || filtroEstado !== "todos") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchTerm("");
                                  setFiltroEstado("todos");
                                }}
                                className="mt-2 text-xs text-blue-600 underline"
                              >
                                Limpiar filtros
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </CardContent>
          </Card>

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
              <div className="text-xs text-gray-600">
                Mostrando {indexOfFirstItem + 1} a {Math.min(indexOfLastItem, dominiosFiltrados.length)} de {dominiosFiltrados.length} dominios
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Anterior
                </button>
                {[...Array(totalPages)].map((_, index) => (
                  <button
                    key={index + 1}
                    onClick={() => handlePageChange(index + 1)}
                    className={`px-3 py-1 text-xs border rounded transition-colors ${
                      currentPage === index + 1
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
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

      {/* Modal de Información de Dominio */}
      {showInfoModal && selectedDominioInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header del Modal */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                    <Globe className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">{selectedDominioInfo.nombreDominio}</h2>
                    <p className="text-blue-100 text-sm">{selectedDominioInfo.descripcion}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowInfoModal(false)}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors flex-shrink-0"
                  title="Cerrar"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Contenido del Modal */}
            <div className="flex-1 p-6 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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
                        <span className="text-sm text-gray-500">ID:</span>
                        <span className="ml-2 font-medium">#{selectedDominioInfo.id.toString().padStart(3, "0")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Estado:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          selectedDominioInfo.activo 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {selectedDominioInfo.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Fecha de Creación:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.fechaCreacion}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Última Modificación:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.fechaModificacion}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Categoría:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.categoria}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Activity className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Tráfico:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          selectedDominioInfo.trafico === 'Alto' ? 'bg-red-100 text-red-800' :
                          selectedDominioInfo.trafico === 'Medio' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {selectedDominioInfo.trafico}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Información Técnica */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Server className="h-5 w-5 text-green-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Información Técnica</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Database className="h-4 w-4 text-gray-400 mt-0.5" />
                      <div>
                        <span className="text-sm text-gray-500">Registrador:</span>
                        <p className="font-medium text-sm">{selectedDominioInfo.registrador}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Server className="h-4 w-4 text-gray-400 mt-0.5" />
                      <div>
                        <span className="text-sm text-gray-500">Hosting:</span>
                        <p className="font-medium text-sm">{selectedDominioInfo.hosting}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Settings className="h-4 w-4 text-gray-400 mt-0.5" />
                      <div>
                        <span className="text-sm text-gray-500">Servidor DNS:</span>
                        <p className="font-medium text-sm">{selectedDominioInfo.servidorDNS}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Globe className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Dirección IP:</span>
                        <span className="ml-2 font-medium font-mono">{selectedDominioInfo.ipAddress}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Shield className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">SSL:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          selectedDominioInfo.ssl 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {selectedDominioInfo.ssl ? 'Habilitado' : 'Deshabilitado'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Shield className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Certificado SSL:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.certificadoSSL}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Información de Contacto */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="h-5 w-5 text-purple-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Información de Contacto</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Users className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Administrador:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.administrador}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <ExternalLink className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Email:</span>
                        <span className="ml-2 font-medium text-blue-600">{selectedDominioInfo.email}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Activity className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Teléfono:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.telefono}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Fecha de Vencimiento:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.fechaVencimiento}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <AlertCircle className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Próxima Renovación:</span>
                        <span className="ml-2 font-medium">{selectedDominioInfo.fechaRenovacion}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Información Adicional */}
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Estado de renovación</h3>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-gray-500 block text-xs">Giro comercial</span>
                    <span className="font-medium text-gray-900">
                      {selectedDominioInfo.giroComercialNombre || "Sin giro comercial"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-xs">Requiere renovación</span>
                    <span className={`font-medium ${selectedDominioInfo.requiereRenovacion ? "text-orange-700" : "text-gray-900"}`}>
                      {selectedDominioInfo.requiereRenovacion ? "Sí" : "No"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-xs">Días para el vencimiento</span>
                    {(() => {
                      const dias = diasParaVencer(
                        selectedDominioInfo.fechaVencimientoISO || selectedDominioInfo.fechaVencimiento,
                      );
                      if (dias === null) return <span className="font-medium text-gray-900">Sin fecha</span>;
                      const tono = dias < 0 ? "text-red-700" : dias <= 30 ? "text-orange-700" : "text-green-700";
                      const texto = dias < 0 ? `Vencido hace ${Math.abs(dias)} día(s)` : `${dias} día(s)`;
                      return <span className={`font-medium ${tono}`}>{texto}</span>;
                    })()}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer del Modal */}
            <div className="flex-shrink-0 px-6 py-4 bg-gray-50 border-t border-gray-300 flex justify-end">
              <button
                onClick={() => setShowInfoModal(false)}
                className="px-6 py-2.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      {isCreateDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-semibold">Registrar Nuevo Dominio</h3>
              </div>
              <button onClick={() => setIsCreateDialogOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-6">Complete la información del nuevo dominio</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Información Básica */}
              <div className="col-span-2">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Hash className="h-4 w-4" />
                  Información Básica
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Dominio *</label>
                <input
                  type="text"
                  value={formData.nombreDominio}
                  onChange={(e) => setFormData({ ...formData, nombreDominio: e.target.value })}
                  placeholder="Ej: empresa.com.mx"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Categoría *</label>
                <select
                  value={formData.categoria}
                  onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {CATEGORIAS.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                  ))}
                  {formData.categoria &&
                    !CATEGORIAS.some((opcion) => opcion.valor === formData.categoria) && (
                      <option value={formData.categoria}>{formData.categoria}</option>
                    )}
                </select>
              </div>
              
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción *</label>
                <textarea
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Ej: Dominio institucional principal"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Giro comercial</label>
                <select
                  value={formData.giroComercialId}
                  onChange={(e) => setFormData({ ...formData, giroComercialId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Sin giro comercial</option>
                  {giros.map((giro) => (
                    <option key={giro.id} value={giro.id}>
                      {giro.nombreGiro}{giro.activo ? "" : " (inactivo)"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Información Técnica */}
              <div className="col-span-2 mt-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Server className="h-4 w-4" />
                  Información Técnica
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Registrador *</label>
                <input
                  type="text"
                  value={formData.registrador}
                  onChange={(e) => setFormData({ ...formData, registrador: e.target.value })}
                  placeholder="Ej: GoDaddy México"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hosting *</label>
                <input
                  type="text"
                  value={formData.hosting}
                  onChange={(e) => setFormData({ ...formData, hosting: e.target.value })}
                  placeholder="Ej: AWS México"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Servidor DNS *</label>
                <input
                  type="text"
                  value={formData.servidorDNS}
                  onChange={(e) => setFormData({ ...formData, servidorDNS: e.target.value })}
                  placeholder="Ej: ns1.dominio.com, ns2.dominio.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dirección IP *</label>
                <input
                  type="text"
                  value={formData.ipAddress}
                  onChange={(e) => setFormData({ ...formData, ipAddress: e.target.value })}
                  placeholder="Ej: 192.168.1.100"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Certificado SSL *</label>
                <select
                  value={formData.certificadoSSL}
                  onChange={(e) => setFormData({ ...formData, certificadoSSL: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {CERTIFICADOS.map((certificado) => (
                    <option key={certificado} value={certificado}>{certificado}</option>
                  ))}
                  {formData.certificadoSSL &&
                    !CERTIFICADOS.includes(formData.certificadoSSL) && (
                      <option value={formData.certificadoSSL}>{formData.certificadoSSL}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tráfico Estimado</label>
                <select
                  value={formData.trafico}
                  onChange={(e) => setFormData({ ...formData, trafico: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Bajo">Bajo</option>
                  <option value="Medio">Medio</option>
                  <option value="Alto">Alto</option>
                </select>
              </div>

              {/* Información de Contacto */}
              <div className="col-span-2 mt-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Información de Contacto
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Administrador *</label>
                <input
                  type="text"
                  value={formData.administrador}
                  onChange={(e) => setFormData({ ...formData, administrador: e.target.value })}
                  placeholder="Ej: Carlos Rodríguez"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Ej: admin@dominio.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono *</label>
                <input
                  type="tel"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  placeholder="Ej: +52 55 1234 5678"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Vencimiento *</label>
                <input
                  type="date"
                  value={formData.fechaVencimiento}
                  onChange={(e) => setFormData({ ...formData, fechaVencimiento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Próxima Renovación</label>
                <input
                  type="date"
                  value={formData.fechaRenovacion}
                  onChange={(e) => setFormData({ ...formData, fechaRenovacion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ssl"
                  checked={formData.ssl}
                  onChange={(e) => setFormData({ ...formData, ssl: e.target.checked })}
                  className="rounded"
                />
                <label htmlFor="ssl" className="text-sm font-medium text-gray-700">SSL Habilitado</label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="requiere-renovacion"
                  checked={formData.requiereRenovacion}
                  onChange={(e) => setFormData({ ...formData, requiereRenovacion: e.target.checked })}
                  className="rounded"
                />
                <label htmlFor="requiere-renovacion" className="text-sm font-medium text-gray-700">Requiere renovación</label>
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
                disabled={crear.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Registrar Dominio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dialog */}
      {isEditDialogOpen && editingDominio && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Edit className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-semibold">Editar Dominio</h3>
              </div>
              <button onClick={() => setIsEditDialogOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-6">Modifique la información del dominio</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Información Básica */}
              <div className="col-span-2">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Hash className="h-4 w-4" />
                  Información Básica
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Dominio *</label>
                <input
                  type="text"
                  value={formData.nombreDominio}
                  onChange={(e) => setFormData({ ...formData, nombreDominio: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Categoría *</label>
                <select
                  value={formData.categoria}
                  onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {CATEGORIAS.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                  ))}
                  {formData.categoria &&
                    !CATEGORIAS.some((opcion) => opcion.valor === formData.categoria) && (
                      <option value={formData.categoria}>{formData.categoria}</option>
                    )}
                </select>
              </div>
              
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción *</label>
                <textarea
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Giro comercial</label>
                <select
                  value={formData.giroComercialId}
                  onChange={(e) => setFormData({ ...formData, giroComercialId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Sin giro comercial</option>
                  {giros.map((giro) => (
                    <option key={giro.id} value={giro.id}>
                      {giro.nombreGiro}{giro.activo ? "" : " (inactivo)"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Información Técnica */}
              <div className="col-span-2 mt-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Server className="h-4 w-4" />
                  Información Técnica
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Registrador *</label>
                <input
                  type="text"
                  value={formData.registrador}
                  onChange={(e) => setFormData({ ...formData, registrador: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hosting *</label>
                <input
                  type="text"
                  value={formData.hosting}
                  onChange={(e) => setFormData({ ...formData, hosting: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Servidor DNS *</label>
                <input
                  type="text"
                  value={formData.servidorDNS}
                  onChange={(e) => setFormData({ ...formData, servidorDNS: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dirección IP *</label>
                <input
                  type="text"
                  value={formData.ipAddress}
                  onChange={(e) => setFormData({ ...formData, ipAddress: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Certificado SSL *</label>
                <select
                  value={formData.certificadoSSL}
                  onChange={(e) => setFormData({ ...formData, certificadoSSL: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {CERTIFICADOS.map((certificado) => (
                    <option key={certificado} value={certificado}>{certificado}</option>
                  ))}
                  {formData.certificadoSSL &&
                    !CERTIFICADOS.includes(formData.certificadoSSL) && (
                      <option value={formData.certificadoSSL}>{formData.certificadoSSL}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tráfico Estimado</label>
                <select
                  value={formData.trafico}
                  onChange={(e) => setFormData({ ...formData, trafico: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Bajo">Bajo</option>
                  <option value="Medio">Medio</option>
                  <option value="Alto">Alto</option>
                </select>
              </div>

              {/* Información de Contacto */}
              <div className="col-span-2 mt-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Información de Contacto
                </h4>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Administrador *</label>
                <input
                  type="text"
                  value={formData.administrador}
                  onChange={(e) => setFormData({ ...formData, administrador: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono *</label>
                <input
                  type="tel"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Vencimiento *</label>
                <input
                  type="date"
                  value={formData.fechaVencimiento}
                  onChange={(e) => setFormData({ ...formData, fechaVencimiento: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Próxima Renovación</label>
                <input
                  type="date"
                  value={formData.fechaRenovacion}
                  onChange={(e) => setFormData({ ...formData, fechaRenovacion: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ssl-edit"
                  checked={formData.ssl}
                  onChange={(e) => setFormData({ ...formData, ssl: e.target.checked })}
                  className="rounded"
                />
                <label htmlFor="ssl-edit" className="text-sm font-medium text-gray-700">SSL Habilitado</label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="requiere-renovacion-edit"
                  checked={formData.requiereRenovacion}
                  onChange={(e) => setFormData({ ...formData, requiereRenovacion: e.target.checked })}
                  className="rounded"
                />
                <label htmlFor="requiere-renovacion-edit" className="text-sm font-medium text-gray-700">Requiere renovación</label>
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
                disabled={actualizar.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Actualizar Dominio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Dialog */}
      {isDeleteDialogOpen && deletingDominio && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Desactivar Dominio</h3>
                <p className="text-sm text-gray-600">Baja lógica: puedes reactivarlo después</p>
              </div>
            </div>
            
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-700">
                ¿Deseas desactivar el dominio <strong className="text-red-700">{deletingDominio.nombreDominio}</strong>?
              </p>
              <p className="text-xs text-gray-600 mt-2">
                El registro se conserva con su configuración técnica y de contacto; solo deja de contar como activo.
                Para reactivarlo usa el interruptor de la columna Estado.
              </p>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => setIsDeleteDialogOpen(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={eliminar.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {eliminar.isPending ? "Desactivando…" : "Desactivar Dominio"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dominios;
