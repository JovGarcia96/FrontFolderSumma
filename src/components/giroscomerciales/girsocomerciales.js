import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { 
  Briefcase, 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  TrendingUp, 
  Building, 
  Activity,
  ChevronLeft,
  Eye,
  X,
  Hash,
  Calendar,
  FileText,
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Check,
  Loader2,
  RefreshCw,
  Download
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useDominios, useGiros, useGiroDominios } from '../../hooks/queries';
import { adaptDominio, adaptGiro, toApiGiro } from '../../apis/adapters';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { girosService } from '../../apis/services/catalogos';
import { normalizarTexto } from '../../utils/format';

const NUEVO_GIRO = {
  nombreGiro: "",
  descripcion: "",
  activo: true,
  empresasAsociadas: 0,
  dominiosRelacionados: [],
};

const listaDe = (respuesta) => (Array.isArray(respuesta) ? respuesta : []);

/** El DTO de dominio asociado expone `dominioId`, no `id`. */
const idDominioAsociado = (dto, dominio) =>
  dominio.id ?? dto?.dominioId ?? dto?.idGiroDominio ?? null;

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

const GirosComerciales = () => {
  const navigate = useNavigate();

  const { data: girosDto, isLoading, isError, error, refetch } = useGiros();
  const giros = useMemo(
    () => listaDe(girosDto).map((dto) => adaptGiro(dto)),
    [girosDto],
  );

  // Giro cuyos dominios asociados se están consultando (info / edición).
  const [dominiosGiroId, setDominiosGiroId] = useState(null);
  const [dominiosSeleccionados, setDominiosSeleccionados] = useState([]);
  const dominiosOriginales = useRef([]);
  const dominiosInicializados = useRef(null);

  const {
    data: dominiosGiroDto,
    isLoading: cargandoDominiosGiro,
    isError: errorDominiosGiro,
    error: errorDominiosGiroDetalle,
    refetch: refetchDominiosGiro,
  } = useGiroDominios(dominiosGiroId);

  const dominiosAsociados = useMemo(
    () =>
      listaDe(dominiosGiroDto).map((dto) => {
        const dominio = adaptDominio(dto);
        return { ...dominio, id: idDominioAsociado(dto, dominio) };
      }),
    [dominiosGiroDto],
  );

  const queryClient = useQueryClient();
  const invalidarDominiosGiro = (giroId) =>
    queryClient.invalidateQueries({ queryKey: queryKeys.giroDominios(giroId) });

  const crearGiro = useApiMutation((payload) => girosService.crear(payload), {
    invalidate: [queryKeys.giros],
  });
  const actualizarGiro = useApiMutation(
    ({ id, payload }) => girosService.actualizar(id, payload),
    { invalidate: [queryKeys.giros] },
  );
  const eliminarGiro = useApiMutation((id) => girosService.eliminar(id), {
    invalidate: [queryKeys.giros],
  });
  const asociarDominio = useApiMutation(
    ({ giroId, dominioId }) => girosService.asociarDominio(giroId, dominioId),
    { invalidate: [queryKeys.giros] },
  );
  const desasociarDominio = useApiMutation(
    ({ giroId, dominioId }) => girosService.desasociarDominio(giroId, dominioId),
    { invalidate: [queryKeys.giros] },
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [selectedGiroInfo, setSelectedGiroInfo] = useState(null);
  const [editingGiro, setEditingGiro] = useState(null);
  const [deletingGiro, setDeletingGiro] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isEditDropdownOpen, setIsEditDropdownOpen] = useState(false);
  const [showEmpresasTable, setShowEmpresasTable] = useState(false);
  const [selectedGiroEmpresas, setSelectedGiroEmpresas] = useState(null);
  const dropdownRef = useRef(null);
  const editDropdownRef = useRef(null);

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (editDropdownRef.current && !editDropdownRef.current.contains(event.target)) {
        setIsEditDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  const [newGiro, setNewGiro] = useState(NUEVO_GIRO);

  // Catálogo real de dominios para asociarlos al giro.
  const { data: dominiosDto, isLoading: cargandoCatalogoDominios } = useDominios();
  const dominiosCatalogo = useMemo(
    () =>
      listaDe(dominiosDto)
        .map((dto) => adaptDominio(dto))
        .filter((dominio) => dominio.id != null),
    [dominiosDto],
  );

  const nombreDominioDe = (dominioId) =>
    dominiosCatalogo.find((dominio) => dominio.id === dominioId)?.nombreDominio ||
    dominiosAsociados.find((dominio) => dominio.id === dominioId)?.nombreDominio ||
    `Dominio #${dominioId}`;

  // Al abrir la edición se precargan los dominios asociados reales del giro.
  useEffect(() => {
    if (!isEditDialogOpen || !dominiosGiroId || cargandoDominiosGiro || errorDominiosGiro) return;
    if (dominiosInicializados.current === dominiosGiroId) return;
    const ids = dominiosAsociados
      .map((dominio) => dominio.id)
      .filter((dominioId) => dominioId != null);
    dominiosInicializados.current = dominiosGiroId;
    dominiosOriginales.current = ids;
    setDominiosSeleccionados(ids);
  }, [
    isEditDialogOpen,
    dominiosGiroId,
    cargandoDominiosGiro,
    errorDominiosGiro,
    dominiosAsociados,
  ]);

  const filteredGiros = useMemo(() => {
    const termino = normalizarTexto(searchTerm);
    return giros.filter((giro) => {
      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" ? giro.activo : !giro.activo);
      if (!coincideEstado) return false;
      if (!termino) return true;
      return normalizarTexto(`${giro.nombreGiro} ${giro.codigo} ${giro.descripcion}`).includes(termino);
    });
  }, [giros, filtroEstado, searchTerm]);

  const activeGiros = giros.filter((giro) => giro.activo).length;
  const inactiveGiros = giros.filter((giro) => !giro.activo).length;
  const activityRate = giros.length > 0 ? Math.round((activeGiros / giros.length) * 100) : 0;

  // Paginación
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentGiros = filteredGiros.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredGiros.length / itemsPerPage);

  // Volver a la página 1 al filtrar y evitar páginas vacías al borrar.
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filtroEstado]);

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const handleViewInfo = (giro) => {
    setSelectedGiroInfo(giro);
    setDominiosGiroId(giro.id);
    setShowInfoModal(true);
  };

  /** Abre la edición precargando los dominios asociados del giro. */
  const abrirEdicion = (giro) => {
    dominiosInicializados.current = null;
    dominiosOriginales.current = [];
    setDominiosSeleccionados([]);
    setDominiosGiroId(giro.id);
    setEditingGiro({ ...giro });
    setIsEditDialogOpen(true);
  };

  const handleShowEmpresas = (giro) => {
    setSelectedGiroEmpresas(giro);
    setDominiosGiroId(giro.id);
    setShowEmpresasTable(true);
  };

  /** Código provisional consecutivo (el backend lo exige y el formulario no lo captura). */
  const siguienteCodigo = () => {
    const consecutivo = giros.reduce((maximo, giro) => {
      const numero = parseInt(String(giro.codigo || '').replace(/\D/g, ''), 10);
      return Number.isFinite(numero) ? Math.max(maximo, numero) : maximo;
    }, 0);
    return `GC${String(consecutivo + 1).padStart(3, '0')}`;
  };

  const handleCreateGiro = async () => {
    if (!newGiro.nombreGiro.trim()) {
      toast.error("El nombre del giro es obligatorio");
      return;
    }
    const dominioIds = [...newGiro.dominiosRelacionados];
    try {
      const creado = await crearGiro.mutateAsync(
        toApiGiro({ ...newGiro, codigo: siguienteCodigo() }),
      );
      const giroId = creado?.id ?? creado?.idGiroComercial ?? null;
      let fallaronAsociaciones = false;
      if (giroId) {
        for (const dominioId of dominioIds) {
          try {
            await asociarDominio.mutateAsync({ giroId, dominioId });
          } catch {
            fallaronAsociaciones = true;
          }
        }
        invalidarDominiosGiro(giroId);
      }
      toast.success('Giro comercial registrado');
      if (fallaronAsociaciones) {
        toast.error('El giro se creó, pero algunos dominios no se pudieron asociar');
      }
      setNewGiro(NUEVO_GIRO);
      setIsCreateDialogOpen(false);
    } catch (e) {
      toast.error(e.message || 'No se pudo registrar el giro');
    }
  };

  const handleEditGiro = async () => {
    if (!editingGiro) return;
    if (!String(editingGiro.nombreGiro || "").trim()) {
      toast.error("El nombre del giro es obligatorio");
      return;
    }
    const giroId = editingGiro.id;
    const payload = toApiGiro(editingGiro);
    if (!payload.codigo) delete payload.codigo;
    try {
      await actualizarGiro.mutateAsync({ id: giroId, payload });

      const originales = dominiosOriginales.current;
      const agregados = dominiosSeleccionados.filter(
        (dominioId) => !originales.includes(dominioId),
      );
      const quitados = originales.filter(
        (dominioId) => !dominiosSeleccionados.includes(dominioId),
      );

      for (const dominioId of agregados) {
        await asociarDominio.mutateAsync({ giroId, dominioId });
      }
      for (const dominioId of quitados) {
        await desasociarDominio.mutateAsync({ giroId, dominioId });
      }

      invalidarDominiosGiro(giroId);
      toast.success('Giro comercial actualizado');
      setEditingGiro(null);
      setIsEditDialogOpen(false);
    } catch (e) {
      toast.error(e.message || 'No se pudo actualizar el giro');
    }
  };

  const handleDeleteClick = (giro) => {
    setDeletingGiro(giro);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingGiro) return;
    eliminarGiro.mutate(deletingGiro.id, {
      onSuccess: () => {
        toast.success('Giro comercial desactivado');
        setIsDeleteDialogOpen(false);
        setDeletingGiro(null);
      },
      onError: (e) => toast.error(e.message || 'No se pudo desactivar el giro'),
    });
  };

  const handleToggleStatus = (giro) => {
    const payload = toApiGiro({ ...giro, activo: !giro.activo });
    if (!payload.codigo) delete payload.codigo;
    actualizarGiro.mutate(
      { id: giro.id, payload },
      {
        onSuccess: () =>
          toast.success(giro.activo ? 'Giro comercial desactivado' : 'Giro comercial activado'),
        onError: (e) => toast.error(e.message || 'No se pudo cambiar el estado'),
      },
    );
  };

  const handleToggleDominio = (dominioId) => {
    setNewGiro((actual) => ({
      ...actual,
      dominiosRelacionados: actual.dominiosRelacionados.includes(dominioId)
        ? actual.dominiosRelacionados.filter((id) => id !== dominioId)
        : [...actual.dominiosRelacionados, dominioId],
    }));
  };

  const handleToggleDominioEdit = (dominioId) => {
    setDominiosSeleccionados((actual) =>
      actual.includes(dominioId)
        ? actual.filter((id) => id !== dominioId)
        : [...actual, dominioId],
    );
  };

  const handleNavigation = (path) => {
    navigate(path);
  };

  const exportarCsv = () => {
    if (filteredGiros.length === 0) {
      toast.error("No hay giros para exportar");
      return;
    }
    descargarCsv(
      [
        ["ID", "Código", "Giro comercial", "Descripción", "Dominios asociados", "Dominios activos", "Estado", "Fecha de registro"],
        ...filteredGiros.map((giro) => [
          giro.id,
          giro.codigo,
          giro.nombreGiro,
          giro.descripcion,
          giro.totalDominios,
          giro.totalDominiosActivos,
          giro.activo ? "Activo" : "Inactivo",
          giro.fechaCreacion,
        ]),
      ],
      "giros-comerciales.csv",
    );
    toast.success(`${filteredGiros.length} giro(s) exportado(s)`);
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
                  <Briefcase className="h-8 w-8" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold">Gestión de Giros Comerciales</h1>
                  <p className="text-blue-200 mt-1">
                    Sistema integral para la administración y control de sectores económicos
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsCreateDialogOpen(true)}
                className="bg-white text-blue-900 hover:bg-blue-50 font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Registrar Nuevo Giro
              </button>
            </div>
          </div>

          {/* Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Card
              role="button"
              tabIndex={0}
              title="Mostrar todos los giros"
              onClick={() => setFiltroEstado("todos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("todos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm ${
                filtroEstado === "todos" ? "ring-2 ring-gray-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                    <Briefcase className="h-3.5 w-3.5 text-gray-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Total de Giros
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Sectores registrados
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-gray-900">{giros.length}</div>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              title="Filtrar giros activos"
              onClick={() => setFiltroEstado("activos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("activos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm ${
                filtroEstado === "activos" ? "ring-2 ring-green-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-green-100 rounded flex items-center justify-center flex-shrink-0">
                    <Activity className="h-3.5 w-3.5 text-green-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Giros Activos
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Operando normalmente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-green-700">{activeGiros}</div>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              title="Filtrar giros inactivos"
              onClick={() => setFiltroEstado("inactivos")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFiltroEstado("inactivos");
                }
              }}
              className={`cursor-pointer border border-gray-200 bg-white hover:shadow-md transition-all duration-200 shadow-sm ${
                filtroEstado === "inactivos" ? "ring-2 ring-red-300" : ""
              }`}
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-red-100 rounded flex items-center justify-center flex-shrink-0">
                    <Building className="h-3.5 w-3.5 text-red-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Giros Inactivos
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Suspendidos temporalmente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-red-700">{inactiveGiros}</div>
              </CardContent>
            </Card>

            <Card
              title="Porcentaje de giros activos sobre el total"
              className="border border-gray-200 bg-white shadow-sm"
            >
              <CardHeader className="pb-1 pt-2 px-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                  </div>
                  <CardTitle className="text-xs font-semibold text-gray-900">
                    Tasa de Actividad
                  </CardTitle>
                </div>
                <CardDescription className="text-xs text-gray-500">
                  Giros operativos
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-2 px-3">
                <div className="text-2xl font-bold text-blue-700">{activityRate}%</div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <Card className="mb-3 border border-gray-200 bg-white shadow-sm">
            <CardHeader className="pb-1 pt-2 px-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                    <Briefcase className="h-4 w-4 text-gray-600" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-semibold text-gray-900">
                      Registro de Giros Comerciales
                    </CardTitle>
                    <CardDescription className="text-xs text-gray-500">
                      {filteredGiros.length} de {giros.length} giro(s) · sectores económicos registrados
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <input
                      type="text"
                      placeholder="Buscar giros..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 pr-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-64"
                    />
                  </div>
                  <select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}
                    className="py-1 px-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    title="Filtrar por estado"
                  >
                    <option value="todos">Todos los estados</option>
                    <option value="activos">Activos</option>
                    <option value="inactivos">Inactivos</option>
                  </select>
                  <button
                    type="button"
                    onClick={exportarCsv}
                    className="inline-flex items-center gap-1 py-1 px-2 text-sm border border-gray-300 rounded-md bg-white hover:bg-gray-50"
                    title="Exportar el listado filtrado a CSV"
                  >
                    <Download className="h-4 w-4" />
                    CSV
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0 pb-2 px-3">
              {isError && (
                <div className="m-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4" />
                  No se pudieron cargar los giros comerciales{error?.message ? `: ${error.message}` : '.'}
                  <button onClick={() => refetch()} className="underline font-medium">
                    Reintentar
                  </button>
                </div>
              )}

              {isLoading && (
                <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Cargando giros comerciales…</span>
                </div>
              )}

              {!isLoading && !isError && (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-2 text-xs font-semibold text-gray-700">ID</th>
                      <th className="text-left py-2 px-2 text-xs font-semibold text-gray-700">Giro Comercial</th>
                      <th className="text-left py-2 px-2 text-xs font-semibold text-gray-700">Código</th>
                      <th className="text-left py-2 px-2 text-xs font-semibold text-gray-700">Estado Operativo</th>
                      <th className="text-left py-2 px-2 text-xs font-semibold text-gray-700">Fecha de Registro</th>
                      <th className="text-center py-2 px-2 text-xs font-semibold text-gray-700">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentGiros.map((giro) => (
                      <tr key={giro.id} className="border-b border-gray-200 hover:bg-gray-50 transition-colors">
                        <td className="py-2 px-2">
                          <span className="text-xs font-medium text-gray-600">
                            #{giro.id.toString().padStart(3, "0")}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                              <Briefcase className="h-3 w-3 text-gray-600" />
                            </div>
                            <div>
                              <div 
                                className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer hover:underline"
                                onClick={() => handleShowEmpresas(giro)}
                              >
                                {giro.nombreGiro}
                              </div>
                              <div className="text-xs text-gray-500">{giro.descripcion}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <span className="text-xs text-gray-600">
                            {giro.codigo || `GC${giro.id.toString().padStart(3, "0")}`}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${
                              giro.activo 
                                ? "bg-green-100 text-green-800" 
                                : "bg-red-100 text-red-800"
                            }`}>
                              {giro.activo ? "Operativo" : "Inactivo"}
                            </span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={giro.activo}
                                onChange={() => handleToggleStatus(giro)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <span className="text-xs text-gray-600 font-mono">{giro.fechaCreacion}</span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleViewInfo(giro)}
                              className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                              title="Ver información"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => abrirEdicion(giro)}
                              className="p-1 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors"
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClick(giro)}
                              disabled={!giro.activo}
                              className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title={giro.activo ? "Desactivar (baja lógica)" : "El giro ya está inactivo"}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {currentGiros.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-400">
                            <Briefcase className="h-10 w-10 mb-2" />
                            <p className="text-xs">
                              {searchTerm || filtroEstado !== "todos"
                                ? 'No hay giros que coincidan con el filtro'
                                : 'No hay giros comerciales registrados'}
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
                Mostrando {indexOfFirstItem + 1} a {Math.min(indexOfLastItem, filteredGiros.length)} de {filteredGiros.length} giros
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

      {/* Modal de Información de Giro */}
      {showInfoModal && selectedGiroInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header del Modal */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                    <Briefcase className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">{selectedGiroInfo.nombreGiro}</h2>
                    <p className="text-blue-100 text-sm">{selectedGiroInfo.descripcion}</p>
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
                        <span className="text-sm text-gray-500">ID:</span>
                        <span className="ml-2 font-medium">#{selectedGiroInfo.id.toString().padStart(3, "0")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Estado:</span>
                        <span className={`ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          selectedGiroInfo.activo 
                            ? "bg-green-100 text-green-800" 
                            : "bg-red-100 text-red-800"
                        }`}>
                          {selectedGiroInfo.activo ? "Activo" : "Inactivo"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Fecha de Creación:</span>
                        <span className="ml-2 font-medium">{selectedGiroInfo.fechaCreacion}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Código:</span>
                        <span className="ml-2 font-medium font-mono">{selectedGiroInfo.codigo}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Estadísticas */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Estadísticas</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Building className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Dominios Asociados:</span>
                        <span className="ml-2 font-medium text-blue-600">{selectedGiroInfo.totalDominios}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Activity className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Dominios Activos:</span>
                        <span className="ml-2 font-medium">{selectedGiroInfo.totalDominiosActivos}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dominios Relacionados */}
              {dominiosGiroId && (
                <div className="mt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Briefcase className="h-5 w-5 text-purple-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Dominios Relacionados</h3>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    {cargandoDominiosGiro ? (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando dominios asociados...
                      </div>
                    ) : errorDominiosGiro ? (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-red-600">
                        <AlertCircle className="h-4 w-4" />
                        {errorDominiosGiroDetalle?.message || 'No se pudieron cargar los dominios asociados'}
                        <button
                          onClick={() => refetchDominiosGiro()}
                          className="flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 rounded hover:bg-white transition-colors"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Reintentar
                        </button>
                      </div>
                    ) : (
                      dominiosAsociados.length === 0 ? (
                        <p className="text-sm text-gray-600">
                          Este giro todavía no tiene dominios asociados.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {dominiosAsociados.map((dominio) => (
                            <span
                              key={dominio.id ?? dominio.nombreDominio}
                              className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800"
                            >
                              {dominio.nombreDominio}
                            </span>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Descripción Completa */}
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Descripción del Giro</h3>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 leading-relaxed">
                    El giro comercial <strong>{selectedGiroInfo.nombreGiro}</strong> agrupa empresas y organizaciones 
                    del sector económico correspondiente. {selectedGiroInfo.descripcion} Este giro está vinculado 
                    a {selectedGiroInfo.totalDominios} dominios web corporativos, de los cuales 
                    {selectedGiroInfo.totalDominiosActivos} están activos en el sistema.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer del Modal */}
            <div className="flex-shrink-0 px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowInfoModal(false);
                  abrirEdicion(selectedGiroInfo);
                }}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium inline-flex items-center gap-2"
              >
                <Edit className="h-4 w-4" />
                Editar giro y dominios
              </button>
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

      {/* Delete Dialog */}
      {isDeleteDialogOpen && deletingGiro && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Desactivar Giro Comercial</h3>
                <p className="text-sm text-gray-600">Baja lógica: puedes reactivarlo después</p>
              </div>
            </div>
            
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-700">
                ¿Deseas desactivar el giro comercial <strong className="text-red-700">{deletingGiro.nombreGiro}</strong>?
              </p>
              <p className="text-xs text-gray-600 mt-2">
                El giro quedará inactivo (baja lógica); las relaciones con dominios se conservan en el sistema.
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
                disabled={eliminarGiro.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {eliminarGiro.isPending ? "Desactivando…" : "Desactivar Giro"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Create Dialog */}
      {isCreateDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                <h3 className="text-lg font-semibold">Nuevo Giro Comercial</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateDialogOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
                title="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">Complete la información del nuevo giro comercial</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Giro</label>
                <input
                  type="text"
                  value={newGiro.nombreGiro}
                  onChange={(e) => setNewGiro({ ...newGiro, nombreGiro: e.target.value })}
                  placeholder="Ej: Tecnología, Construcción..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                <textarea
                  value={newGiro.descripcion}
                  onChange={(e) => setNewGiro({ ...newGiro, descripcion: e.target.value })}
                  placeholder="Descripción detallada del giro comercial..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                <span className="font-medium">Empresas asociadas:</span>{" "}
                {newGiro.dominiosRelacionados.length}. El servidor calcula este número a partir de los
                dominios vinculados al giro.
              </div>
              <div className="relative" ref={dropdownRef}>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dominios Relacionados</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white text-left flex items-center justify-between"
                  >
                    <span className="text-sm text-gray-700">
                      {newGiro.dominiosRelacionados.length > 0 
                        ? `${newGiro.dominiosRelacionados.length} dominio(s) seleccionado(s)`
                        : 'Seleccione dominios...'}
                    </span>
                    <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${
                      isDropdownOpen ? 'transform rotate-180' : ''
                    }`} />
                  </button>
                  {isDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-y-auto">
                      {cargandoCatalogoDominios ? (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-gray-500">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Cargando dominios...
                        </div>
                      ) : dominiosCatalogo.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-gray-500">
                          No hay dominios disponibles
                        </div>
                      ) : (
                        dominiosCatalogo.map((dominio) => (
                          <label
                            key={dominio.id}
                            className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={newGiro.dominiosRelacionados.includes(dominio.id)}
                              onChange={() => handleToggleDominio(dominio.id)}
                              className="mr-2 h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-700">{dominio.nombreDominio}</span>
                            {newGiro.dominiosRelacionados.includes(dominio.id) && (
                              <Check className="ml-auto h-4 w-4 text-blue-600" />
                            )}
                          </label>
                        ))
                      )}
                    </div>
                  )}
                </div>
                {newGiro.dominiosRelacionados.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {newGiro.dominiosRelacionados.map((dominioId) => (
                      <span
                        key={dominioId}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {nombreDominioDe(dominioId)}
                        <button
                          type="button"
                          onClick={() => handleToggleDominio(dominioId)}
                          className="ml-1 hover:text-blue-900"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newGiro.activo}
                    onChange={(e) => setNewGiro({ ...newGiro, activo: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
                <span className="text-sm text-gray-700">Estado Operativo</span>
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
                onClick={handleCreateGiro}
                disabled={crearGiro.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Registrar Giro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dialog */}
      {isEditDialogOpen && editingGiro && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-2 mb-4">
              <Edit className="h-5 w-5" />
              <h3 className="text-lg font-semibold">Editar Giro Comercial</h3>
            </div>
            <p className="text-sm text-gray-600 mb-4">Modifique la información del giro comercial</p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Giro</label>
                <input
                  type="text"
                  value={editingGiro.nombreGiro}
                  onChange={(e) => setEditingGiro({ ...editingGiro, nombreGiro: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                <textarea
                  value={editingGiro.descripcion}
                  onChange={(e) => setEditingGiro({ ...editingGiro, descripcion: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                <span className="font-medium">Empresas asociadas:</span>{" "}
                {editingGiro.totalDominios ?? editingGiro.empresasAsociadas ?? 0}. El servidor calcula
                este número a partir de los dominios vinculados al giro.
              </div>
              <div className="relative" ref={editDropdownRef}>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dominios Relacionados</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsEditDropdownOpen(!isEditDropdownOpen)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white text-left flex items-center justify-between"
                  >
                    <span className="text-sm text-gray-700">
                      {dominiosSeleccionados.length > 0
                        ? `${dominiosSeleccionados.length} dominio(s) seleccionado(s)`
                        : 'Seleccione dominios...'}
                    </span>
                    <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${
                      isEditDropdownOpen ? 'transform rotate-180' : ''
                    }`} />
                  </button>
                  {isEditDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-y-auto">
                      {cargandoDominiosGiro ? (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-gray-500">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Cargando dominios asociados...
                        </div>
                      ) : errorDominiosGiro ? (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-red-600">
                          <AlertCircle className="h-3 w-3" />
                          No se pudieron cargar los dominios
                          <button
                            type="button"
                            onClick={() => refetchDominiosGiro()}
                            className="ml-auto flex items-center gap-1 px-2 py-0.5 border border-gray-300 rounded hover:bg-white"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Reintentar
                          </button>
                        </div>
                      ) : dominiosCatalogo.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-gray-500">
                          No hay dominios disponibles
                        </div>
                      ) : (
                        dominiosCatalogo.map((dominio) => (
                          <label
                            key={dominio.id}
                            className="flex items-center px-3 py-2 hover:bg-gray-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={dominiosSeleccionados.includes(dominio.id)}
                              onChange={() => handleToggleDominioEdit(dominio.id)}
                              className="mr-2 h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-700">{dominio.nombreDominio}</span>
                            {dominiosSeleccionados.includes(dominio.id) && (
                              <Check className="ml-auto h-4 w-4 text-blue-600" />
                            )}
                          </label>
                        ))
                      )}
                    </div>
                  )}
                </div>
                {dominiosSeleccionados.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {dominiosSeleccionados.map((dominioId) => (
                      <span
                        key={dominioId}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                      >
                        {nombreDominioDe(dominioId)}
                        <button
                          type="button"
                          onClick={() => handleToggleDominioEdit(dominioId)}
                          className="ml-1 hover:text-blue-900"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingGiro.activo}
                    onChange={(e) => setEditingGiro({ ...editingGiro, activo: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
                <span className="text-sm text-gray-700">Estado Operativo</span>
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
                onClick={handleEditGiro}
                disabled={actualizarGiro.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Actualizar Giro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabla de Empresas Relacionadas */}
      {showEmpresasTable && selectedGiroEmpresas && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="bg-blue-600 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">{selectedGiroEmpresas.nombreGiro}</h2>
                  <p className="text-sm text-blue-100">Dominios asociados al giro comercial</p>
                </div>
              </div>
              <button
                onClick={() => setShowEmpresasTable(false)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
                title="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-2">
                  Total de Dominios: {dominiosAsociados.length}
                </h3>
                {errorDominiosGiro && (
                  <div className="flex items-center gap-2 text-xs text-red-600">
                    <AlertCircle className="h-4 w-4" />
                    {errorDominiosGiroDetalle?.message || 'No se pudieron cargar los dominios asociados'}
                    <button
                      onClick={() => refetchDominiosGiro()}
                      className="flex items-center gap-1 px-2 py-0.5 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reintentar
                    </button>
                  </div>
                )}
              </div>

              {/* Tabla */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase">Nombre</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase">Categoría</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase">Fecha Creación</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600 uppercase">Fecha Vencimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dominiosAsociados.map((dominio) => (
                      <tr key={dominio.id ?? dominio.nombreDominio} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <span className="text-sm font-medium text-gray-900">{dominio.nombreDominio}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {dominio.categoria}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600">{dominio.fechaCreacion}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600">{dominio.fechaVencimiento}</span>
                        </td>
                      </tr>
                    ))}
                    {cargandoDominiosGiro && (
                      <tr>
                        <td colSpan="4" className="py-8 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-400">
                            <Loader2 className="h-10 w-10 mb-2 animate-spin" />
                            <p className="text-sm">Cargando dominios asociados...</p>
                          </div>
                        </td>
                      </tr>
                    )}
                    {!cargandoDominiosGiro && dominiosAsociados.length === 0 && (
                      <tr>
                        <td colSpan="4" className="py-8 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-400">
                            <Building className="h-12 w-12 mb-2" />
                            <p className="text-sm">No hay dominios asociados a este giro</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-gray-200 p-4 bg-gray-50 flex justify-end">
              <button
                onClick={() => setShowEmpresasTable(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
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

export default GirosComerciales;
