import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Building2, 
  Home, 
  Shield, 
  TrendingUp, 
  Users, 
  Banknote,
  ArrowLeft,
  X,
  ExternalLink,
  Eye,
  CheckCircle,
  Globe,
  Calendar,
  Hash,
  User,
  FileText,
  Phone,
  Mail,
  MapPin,
  Loader2,
  AlertCircle,
  Search,
  RefreshCw,
  Ban,
  Power
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useBancos } from '../../hooks/queries';
import { adaptBanco, toApiBanco } from '../../apis/adapters';
import { bancosService } from '../../apis/services/catalogos';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { normalizarTexto } from '../../utils/format';

// Importar iconos de bancos con nombres exactos
import banorteIcon from '../../assets/logos/banorte.png';
import banregioIcon from '../../assets/logos/banregio.webp';
import bbvaIcon from '../../assets/logos/bbva.webp';
import fondeadoraIcon from '../../assets/logos/fondeadora.webp';
import hsbcIcon from '../../assets/logos/hsbc.jpg';
import logobanbajiIcon from '../../assets/logos/logo_banbajio.webp';
import logoIcon from '../../assets/logos/logo.png';
import santanderIcon from '../../assets/logos/santander.jpg';
import scotiabankIcon from '../../assets/logos/scotiabank.png';
import aztecabankIcon from '../../assets/logos/bancoazteca.png';

// Estado inicial del formulario (solo campos que acepta la API).
const FORM_VACIO = {
  nombreBanco: "",
  codigoBanco: "",
  descripcion: "",
  direccion: "",
  telefono: "",
  email: "",
  sitioWeb: "",
  rfc: "",
  representanteLegal: "",
  activo: true,
};

// Componente de diálogo extraído 
const CreateDialog = React.memo(({ 
  isOpen, 
  onClose, 
  formData, 
  onFormChange,
  onCreate,
  isFormValid,
  isPending 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">
            Registrar Nueva Entidad Bancaria
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>
        
        <p className="text-gray-600 text-sm mb-6">
          Complete la información requerida para registrar una nueva institución financiera en el sistema.
        </p>
        
        <div className="space-y-4">
          {/* Información Básica */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre del Banco *
              </label>
              <input
                type="text"
                value={formData.nombreBanco}
                onChange={(e) => onFormChange('nombreBanco', e.target.value)}
                placeholder="Ej: BBVA"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoComplete="off"
                autoFocus
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Código de Identificación *
              </label>
              <input
                type="text"
                value={formData.codigoBanco}
                onChange={(e) => onFormChange('codigoBanco', e.target.value)}
                placeholder="Ej: F001"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                autoComplete="off"
                maxLength={10}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Descripción
            </label>
            <input
              type="text"
              value={formData.descripcion}
              onChange={(e) => onFormChange('descripcion', e.target.value)}
              placeholder="Ej: Banco Bilbao Vizcaya Argentaria México"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Información de Contacto */}
          <div className="pt-4 border-t">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Información de Contacto</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Dirección
                </label>
                <input
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => onFormChange('direccion', e.target.value)}
                  placeholder="Av. Universidad 1200, Col. Xoco, Ciudad de México"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => onFormChange('telefono', e.target.value)}
                    placeholder="+52 55 5621 3344"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => onFormChange('email', e.target.value)}
                    placeholder="contacto@bbva.mx"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sitio Web
                  </label>
                  <input
                    type="text"
                    value={formData.sitioWeb}
                    onChange={(e) => onFormChange('sitioWeb', e.target.value)}
                    placeholder="www.bbva.mx"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    RFC
                  </label>
                  <input
                    type="text"
                    value={formData.rfc}
                    onChange={(e) => onFormChange('rfc', e.target.value)}
                    placeholder="BBV970519DU8"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    maxLength={13}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Representante Legal
                </label>
                <input
                  type="text"
                  value={formData.representanteLegal}
                  onChange={(e) => onFormChange('representanteLegal', e.target.value)}
                  placeholder="Carlos Rodríguez Hernández"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="text-sm font-medium text-gray-700">Estado Operativo</label>
              <p className="text-xs text-gray-500">Determina si la entidad está habilitada para operaciones</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.activo}
                onChange={(e) => onFormChange('activo', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
        
        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onCreate}
            disabled={!isFormValid || isPending}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            {isPending ? 'Registrando…' : 'Registrar Entidad'}
          </button>
        </div>
      </div>
    </div>
  );
});

// Componente de diálogo de edición extraído y memoizado
const EditDialog = React.memo(({ 
  isOpen, 
  onClose, 
  formData, 
  onFormChange,
  onUpdate,
  isFormValid,
  isPending
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">
            Editar Entidad Bancaria
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>
        
        <p className="text-gray-600 text-sm mb-6">
          Modifique la información de la institución financiera seleccionada.
        </p>
        
        <div className="space-y-4">
          {/* Información Básica */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre del Banco *
              </label>
              <input
                type="text"
                value={formData.nombreBanco}
                onChange={(e) => onFormChange('nombreBanco', e.target.value)}
                placeholder="Ej: BBVA"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoComplete="off"
                autoFocus
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Código de Identificación *
              </label>
              <input
                type="text"
                value={formData.codigoBanco}
                onChange={(e) => onFormChange('codigoBanco', e.target.value)}
                placeholder="Ej: F001"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                autoComplete="off"
                maxLength={10}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Descripción
            </label>
            <input
              type="text"
              value={formData.descripcion}
              onChange={(e) => onFormChange('descripcion', e.target.value)}
              placeholder="Ej: Banco Bilbao Vizcaya Argentaria México"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Información de Contacto */}
          <div className="pt-4 border-t">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Información de Contacto</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Dirección
                </label>
                <input
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => onFormChange('direccion', e.target.value)}
                  placeholder="Av. Universidad 1200, Col. Xoco, Ciudad de México"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => onFormChange('telefono', e.target.value)}
                    placeholder="+52 55 5621 3344"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => onFormChange('email', e.target.value)}
                    placeholder="contacto@bbva.mx"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sitio Web
                  </label>
                  <input
                    type="text"
                    value={formData.sitioWeb}
                    onChange={(e) => onFormChange('sitioWeb', e.target.value)}
                    placeholder="www.bbva.mx"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    RFC
                  </label>
                  <input
                    type="text"
                    value={formData.rfc}
                    onChange={(e) => onFormChange('rfc', e.target.value)}
                    placeholder="BBV970519DU8"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    maxLength={13}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Representante Legal
                </label>
                <input
                  type="text"
                  value={formData.representanteLegal}
                  onChange={(e) => onFormChange('representanteLegal', e.target.value)}
                  placeholder="Carlos Rodríguez Hernández"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="text-sm font-medium text-gray-700">Estado Operativo</label>
              <p className="text-xs text-gray-500">
                El estado se cambia con el botón Desactivar de la tabla: la API de edición no
                modifica el estado operativo.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.activo}
                readOnly
                disabled
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
        
        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onUpdate}
            disabled={!isFormValid || isPending}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            {isPending ? 'Actualizando…' : 'Actualizar Entidad'}
          </button>
        </div>
      </div>
    </div>
  );
});

// Componente de diálogo de eliminación extraído y memoizado
const DeleteDialog = React.memo(({ isOpen, onClose, onDelete, deletingBanco, isPending }) => {
  if (!isOpen || !deletingBanco) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          ¿Confirmar eliminación?
        </h2>
        
        <p className="text-gray-600 text-sm mb-6">
          La entidad bancaria "{deletingBanco.nombreBanco}" quedará inactiva y dejará de estar
          disponible para operaciones. Seguirá visible en el listado con el estado "Inactivo".
        </p>
        
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onDelete}
            disabled={isPending}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            {isPending ? 'Desactivando…' : 'Desactivar Entidad'}
          </button>
        </div>
      </div>
    </div>
  );
});

const Bank = () => {
  const navigate = useNavigate();
  
  // Catálogo general de bancos (GET /api/BancoCatalogo).
  const {
    data: bancosDto = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useBancos();

  const bancos = useMemo(
    () =>
      (Array.isArray(bancosDto) ? bancosDto : []).map((dto, indice) =>
        adaptBanco(dto, indice)
      ),
    [bancosDto]
  );

  // Mutaciones: cada una invalida la clave del catálogo para releer de la API.
  const crearBanco = useApiMutation((payload) => bancosService.crear(payload), {
    invalidate: [queryKeys.bancos],
  });
  const actualizarBanco = useApiMutation(
    ({ id, payload }) => bancosService.actualizar(id, payload),
    { invalidate: [queryKeys.bancos] }
  );
  const eliminarBanco = useApiMutation((id) => bancosService.eliminar(id), {
    invalidate: [queryKeys.bancos],
  });

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [selectedBancoInfo, setSelectedBancoInfo] = useState(null);
  const [editingBanco, setEditingBanco] = useState(null);
  const [deletingBanco, setDeletingBanco] = useState(null);
  const [bancoAAlternar, setBancoAAlternar] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [orden, setOrden] = useState("nombre-asc");
  const itemsPerPage = 10;

  // Búsqueda, filtro por estado y ordenamiento se aplican en memoria sobre la
  // lista real que devuelve GET /api/BancoCatalogo.
  const bancosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);
    const lista = bancos.filter((banco) => {
      if (filtroEstado === "activos" && !banco.activo) return false;
      if (filtroEstado === "inactivos" && banco.activo) return false;
      if (!termino) return true;
      return [
        banco.nombreBanco,
        banco.codigoBanco,
        banco.rfc,
        banco.representanteLegal,
        banco.descripcion,
      ].some((valor) => normalizarTexto(valor || "").includes(termino));
    });

    const comparadores = {
      "nombre-asc": (a, b) => a.nombreBanco.localeCompare(b.nombreBanco, "es"),
      "nombre-desc": (a, b) => b.nombreBanco.localeCompare(a.nombreBanco, "es"),
      codigo: (a, b) => a.codigoBanco.localeCompare(b.codigoBanco, "es"),
      reciente: (a, b) => Number(b.id || 0) - Number(a.id || 0),
    };

    return [...lista].sort(comparadores[orden] || comparadores["nombre-asc"]);
  }, [bancos, busqueda, filtroEstado, orden]);

  // Funciones para paginación
  const totalPages = Math.max(1, Math.ceil(bancosFiltrados.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentBancos = bancosFiltrados.slice(startIndex, endIndex);

  // Cada cambio de filtro vuelve a la primera página y, si se elimina el último
  // registro de una página, la paginación se ajusta para no quedar vacía.
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroEstado, orden]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const goToPage = (page) => {
    const pageNum = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(pageNum);
  };

  const renderPaginationButtons = () => {
    const buttons = [];
    const maxButtons = 7;
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);

    if (endPage - startPage < maxButtons - 1) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }

    // Botón Previous
    buttons.push(
      <button
        key="prev"
        onClick={() => goToPage(currentPage - 1)}
        disabled={currentPage === 1}
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        Previous
      </button>
    );

    // Primera página
    if (startPage > 1) {
      buttons.push(
        <button
          key={1}
          onClick={() => goToPage(1)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          1
        </button>
      );
      if (startPage > 2) {
        buttons.push(
          <span key="dots1" className="px-2 py-2 text-gray-500">
            ...
          </span>
        );
      }
    }

    // Páginas intermedias
    for (let i = startPage; i <= endPage; i++) {
      buttons.push(
        <button
          key={i}
          onClick={() => goToPage(i)}
          className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            currentPage === i
              ? "bg-blue-600 text-white border border-blue-600"
              : "border border-gray-300 text-gray-700 hover:bg-gray-50"
          }`}
        >
          {i}
        </button>
      );
    }

    // Última página
    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        buttons.push(
          <span key="dots2" className="px-2 py-2 text-gray-500">
            ...
          </span>
        );
      }
      buttons.push(
        <button
          key={totalPages}
          onClick={() => goToPage(totalPages)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          {totalPages}
        </button>
      );
    }

    // Botón Next
    buttons.push(
      <button
        key="next"
        onClick={() => goToPage(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        Next
      </button>
    );

    return buttons;
  };

  const [formData, setFormData] = useState({ ...FORM_VACIO });

  // Función para manejar vista de información
  const handleViewInfo = (banco) => {
    setSelectedBancoInfo(banco);
    setShowInfoModal(true);
  };

  // Función para obtener el icono del banco - memoizada
  const getBankIcon = useCallback((nombreBanco) => {
    const bankIcons = {
      "Scotiabank": scotiabankIcon,
      "BBVA": bbvaIcon,
      "Santander": santanderIcon,
      "SANTANDER": santanderIcon,
      "HSBC": hsbcIcon,
      "Banorte": banorteIcon,
      "BANORTE": banorteIcon,
      "Banregio": banregioIcon,
      "Fondeadora": fondeadoraIcon,
      "Banbajio": logobanbajiIcon,
      "BCP": bbvaIcon,
      "BANAMEX": logoIcon,
      "Banco de la Nación": logoIcon,
      "BANCO AZTECA": aztecabankIcon
    };
    
    return bankIcons[nombreBanco] || logoIcon;
  }, []);

  // Validar que el código no esté duplicado - memoizada
  const isCodigoDuplicado = useCallback((codigo, excludeId = null) => {
    return bancos.some(banco => 
      banco.codigoBanco.toLowerCase() === codigo.toLowerCase() && 
      banco.id !== excludeId
    );
  }, [bancos]);

  // Handler genérico para cambios en el formulario
  const handleFormChange = useCallback((field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleNavigation = useCallback((path) => {
    navigate(path);
  }, [navigate]);

  // Validación del formulario memoizada
  const isFormValid = useMemo(() => {
    return formData.nombreBanco.trim() && formData.codigoBanco.trim();
  }, [formData.nombreBanco, formData.codigoBanco]);

  // Estadísticas calculadas memoizadas
  const stats = useMemo(() => {
    const totalEntidades = bancos.length;
    const entidadesActivas = bancos.filter(banco => banco.activo).length;
    const entidadesInactivas = totalEntidades - entidadesActivas;
    const tasaActividad = totalEntidades > 0 ? Math.round((entidadesActivas / totalEntidades) * 100) : 0;
    
    return {
      totalEntidades,
      entidadesActivas,
      entidadesInactivas,
      tasaActividad
    };
  }, [bancos]);

  // Handlers de acciones memoizados
  const handleCreate = useCallback(() => {
    if (!formData.nombreBanco.trim()) {
      toast.error("Por favor ingrese el nombre del banco");
      return;
    }

    if (!formData.codigoBanco.trim()) {
      toast.error("Por favor ingrese el código de identificación");
      return;
    }

    if (isCodigoDuplicado(formData.codigoBanco.trim())) {
      toast.error("El código de identificación ya existe. Por favor ingrese uno diferente.");
      return;
    }

    crearBanco.mutate(toApiBanco(formData), {
      onSuccess: () => {
        toast.success("Banco registrado correctamente");
        setFormData({ ...FORM_VACIO });
        setIsCreateDialogOpen(false);
      },
      onError: (errorApi) =>
        toast.error(errorApi?.message || "No se pudo registrar el banco"),
    });
  }, [formData, isCodigoDuplicado, crearBanco]);

  const handleEdit = useCallback((banco) => {
    setEditingBanco(banco);
    setFormData({
      nombreBanco: banco.nombreBanco,
      codigoBanco: banco.codigoBanco,
      descripcion: banco.descripcion || "",
      direccion: banco.direccion || "",
      telefono: banco.telefono || "",
      email: banco.email || "",
      sitioWeb: banco.sitioWeb || "",
      rfc: banco.rfc || "",
      representanteLegal: banco.representanteLegal || "",
      activo: banco.activo,
    });
    setIsEditDialogOpen(true);
  }, []);

  const handleUpdate = useCallback(() => {
    if (!editingBanco) return;

    if (!formData.nombreBanco.trim()) {
      toast.error("Por favor ingrese el nombre del banco");
      return;
    }

    if (!formData.codigoBanco.trim()) {
      toast.error("Por favor ingrese el código de identificación");
      return;
    }

    if (isCodigoDuplicado(formData.codigoBanco.trim(), editingBanco.id)) {
      toast.error("El código de identificación ya existe. Por favor ingrese uno diferente.");
      return;
    }

    actualizarBanco.mutate(
      { id: editingBanco.id, payload: toApiBanco(formData) },
      {
        onSuccess: () => {
          toast.success("Banco actualizado correctamente");
          setEditingBanco(null);
          setFormData({ ...FORM_VACIO });
          setIsEditDialogOpen(false);
        },
        onError: (errorApi) =>
          toast.error(errorApi?.message || "No se pudo actualizar el banco"),
      }
    );
  }, [formData, editingBanco, isCodigoDuplicado, actualizarBanco]);

  const handleDeleteClick = useCallback((banco) => {
    setDeletingBanco(banco);
    setIsDeleteDialogOpen(true);
  }, []);

  const handleDelete = useCallback(() => {
    if (!deletingBanco) return;

    eliminarBanco.mutate(deletingBanco.id, {
      onSuccess: () => {
        toast.success("Banco desactivado correctamente");
        setDeletingBanco(null);
        setIsDeleteDialogOpen(false);
      },
      onError: (errorApi) =>
        toast.error(errorApi?.message || "No se pudo desactivar el banco"),
    });
  }, [deletingBanco, eliminarBanco]);

  // Activar/desactivar desde la tabla: DELETE hace la baja lógica en la API.
  const confirmarDesactivar = useCallback(() => {
    if (!bancoAAlternar) return;

    eliminarBanco.mutate(bancoAAlternar.id, {
      onSuccess: () => {
        toast.success("Banco desactivado correctamente");
        setBancoAAlternar(null);
      },
      onError: (errorApi) =>
        toast.error(errorApi?.message || "No se pudo desactivar el banco"),
    });
  }, [bancoAAlternar, eliminarBanco]);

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
            <ArrowLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-auto p-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total de Bancos</p>
                  <p className="text-3xl font-bold text-gray-900 mb-1">{stats.totalEntidades}</p>
                </div>
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Bancos Activos</p>
                  <p className="text-3xl font-bold text-gray-900 mb-1">{stats.entidadesActivas}</p>
                </div>
                <div className="p-3 bg-green-100 rounded-lg">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Bancos Inactivos</p>
                  <p className="text-3xl font-bold text-gray-900 mb-1">{stats.entidadesInactivas}</p>
                </div>
                <div className="p-3 bg-red-100 rounded-lg">
                  <X className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Tasa de Actividad</p>
                  <p className="text-3xl font-bold text-gray-900 mb-1">{stats.tasaActividad}%</p>
                </div>
                <div className="p-3 bg-blue-100 rounded-lg">
                  <TrendingUp className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Tabla de Bancos */}
          <Card className="shadow-sm">
            <CardHeader className="border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  <div>
                    <CardTitle className="text-lg">Registro de Bancos Tradicionales</CardTitle>
                    <CardDescription>Listado completo de bancos tradicionales registrados en el sistema</CardDescription>
                  </div>
                </div>
                <button 
                  onClick={() => setIsCreateDialogOpen(true)}
                  className="bg-blue-600 text-white hover:bg-blue-700 font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Registrar Nuevo Banco
                </button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-4 py-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por nombre, código, RFC o representante…"
                    className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Filtrar por estado"
                >
                  <option value="todos">Todos los estados</option>
                  <option value="activos">Solo operativos</option>
                  <option value="inactivos">Solo inactivos</option>
                </select>
                <select
                  value={orden}
                  onChange={(e) => setOrden(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Ordenar el listado"
                >
                  <option value="nombre-asc">Nombre (A-Z)</option>
                  <option value="nombre-desc">Nombre (Z-A)</option>
                  <option value="codigo">Código</option>
                  <option value="reciente">Registro más reciente</option>
                </select>
                <button
                  type="button"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  title="Actualizar listado"
                  className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>

              {isError && (
                <div className="m-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4" />
                  No se pudieron cargar los bancos{error?.message ? `: ${error.message}` : '.'}
                  <button onClick={() => refetch()} className="underline font-medium">
                    Reintentar
                  </button>
                </div>
              )}

              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Cargando bancos…</span>
                </div>
              ) : isError ? null : bancosFiltrados.length === 0 ? (
                <div className="text-center py-12">
                  <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {bancos.length === 0 ? 'No hay bancos registrados' : 'No hay bancos que coincidan'}
                  </h3>
                  <p className="text-gray-500">
                    {bancos.length === 0
                      ? 'Registra la primera entidad bancaria para comenzar.'
                      : 'Ajusta la búsqueda o el filtro de estado para ver otros registros.'}
                  </p>
                </div>
              ) : (
                <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">ID</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Banco Fintech</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Código</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Estado</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Fecha de Registro</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Representante Legal</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Dirección</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Teléfono</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Email</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Sitio Web</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">RFC</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Información Institucional</th>
                      <th className="text-center py-3 px-4 font-medium text-gray-900">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentBancos.map((banco, index) => (
                      <tr key={banco.id} className={`border-b border-gray-100 hover:bg-gray-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600 font-mono">
                            #{banco.id.toString().padStart(3, "0")}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white border border-gray-200 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                              <img 
                                src={banco.iconoUrl || getBankIcon(banco.nombreBanco)}
                                alt={`${banco.nombreBanco} logo`}
                                className="w-8 h-8 object-contain"
                                onError={(e) => {
                                  e.target.src = logoIcon;
                                }}
                              />
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-gray-900">{banco.nombreBanco}</div>
                              <div className="text-xs text-gray-500">{banco.descripcion}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600 font-mono">{banco.codigoBanco}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            banco.activo 
                              ? "bg-green-100 text-green-800" 
                              : "bg-red-100 text-red-800"
                          }`}>
                            {banco.activo ? "Operativo" : "Inactivo"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600 font-mono">{banco.fechaCreacion}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600">{banco.representanteLegal}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600" title={banco.direccion}>
                            {banco.direccion.length > 40 ? banco.direccion.substring(0, 40) + '...' : banco.direccion}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600">{banco.telefono}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600">{banco.email}</span>
                        </td>
                        <td className="py-3 px-4">
                          <a href={`https://${banco.sitioWeb}`} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                            {banco.sitioWeb}
                          </a>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600 font-mono">{banco.rfc}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm text-gray-600" title={`${banco.nombreBanco} es una institución financiera tradicional que forma parte del sistema bancario mexicano.`}>
                            {banco.nombreBanco} es una institución financiera...
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* Botón Ver Información */}
                            <button
                              onClick={() => handleViewInfo(banco)}
                              className="text-blue-600 hover:text-blue-800 transition-colors p-1"
                              title="Ver información"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {/* Botón Editar */}
                            {banco.activo ? (
                              <button
                                onClick={() => handleEdit(banco)}
                                className="text-green-600 hover:text-green-800 transition-colors p-1"
                                title="Editar"
                              >
                                <Edit className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="text-gray-300 p-1 cursor-not-allowed"
                                title="Próximamente: la API no permite editar un banco inactivo"
                              >
                                <Edit className="h-4 w-4" />
                              </button>
                            )}
                            {/* Botón Activar / Desactivar (baja lógica en la API) */}
                            {banco.activo ? (
                              <button
                                onClick={() => setBancoAAlternar(banco)}
                                className="text-amber-600 hover:text-amber-800 transition-colors p-1"
                                title="Desactivar banco"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="text-gray-300 p-1 cursor-not-allowed"
                                title="Próximamente: la API no permite reactivar un banco dado de baja"
                              >
                                <Power className="h-4 w-4" />
                              </button>
                            )}
                            {/* Botón Eliminar */}
                            <button
                              onClick={() => handleDeleteClick(banco)}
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

              {/* Paginador */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6 pb-6">
                  {renderPaginationButtons()}
                </div>
              )}

              {/* Información de paginación */}
              <div className="flex items-center justify-between px-4 pb-4 text-sm text-gray-600">
                <span>
                  Mostrando {startIndex + 1} a {Math.min(endIndex, bancosFiltrados.length)} de {bancosFiltrados.length} registros
                </span>
                <span>
                  Página {currentPage} de {totalPages}
                </span>
              </div>
                </>
              )}
            </CardContent>
          </Card>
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

      {/* Modal de Información de Banco */}
      {showInfoModal && selectedBancoInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden">
            {/* Header del Modal */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold">{selectedBancoInfo.nombreBanco}</h2>
                    <p className="text-blue-100 text-sm">{selectedBancoInfo.descripcion}</p>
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
                        <span className="ml-2 font-medium">{selectedBancoInfo.codigoBanco}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Estado:</span>
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                          selectedBancoInfo.activo 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {selectedBancoInfo.activo ? 'Operativo' : 'Inactivo'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Fecha de Registro:</span>
                        <span className="ml-2 font-medium">{selectedBancoInfo.fechaCreacion}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Representante Legal:</span>
                        <span className="ml-2 font-medium">{selectedBancoInfo.representanteLegal}</span>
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
                        <p className="font-medium text-sm">{selectedBancoInfo.direccion}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Teléfono:</span>
                        <span className="ml-2 font-medium">{selectedBancoInfo.telefono}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Email:</span>
                        <span className="ml-2 font-medium">{selectedBancoInfo.email}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Globe className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">Sitio Web:</span>
                        <span className="ml-2 font-medium text-blue-600">{selectedBancoInfo.sitioWeb}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-gray-400" />
                      <div>
                        <span className="text-sm text-gray-500">RFC:</span>
                        <span className="ml-2 font-medium">{selectedBancoInfo.rfc}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Información Adicional */}
              <div className="mt-6">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Información Institucional</h3>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 leading-relaxed">
                    {selectedBancoInfo.nombreBanco} es una institución financiera tradicional que forma parte del sistema bancario mexicano. 
                    Ofrece servicios bancarios completos incluyendo cuentas de ahorro, créditos, inversiones y servicios corporativos. 
                    La institución mantiene altos estándares de seguridad y cumplimiento regulatorio conforme a las disposiciones de la CNBV.
                  </p>
                </div>
              </div>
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

      {/* Confirmación de desactivación desde la tabla */}
      {bancoAAlternar && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Desactivar banco</h2>
            <p className="text-gray-600 text-sm mb-6">
              El banco "{bancoAAlternar.nombreBanco}" quedará inactivo y dejará de estar disponible
              para operaciones. Puedes volver a consultarlo en el listado con el filtro "Solo inactivos".
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setBancoAAlternar(null)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarDesactivar}
                disabled={eliminarBanco.isPending}
                className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {eliminarBanco.isPending ? 'Desactivando…' : 'Desactivar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Diálogos */}
      <CreateDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        formData={formData}
        onFormChange={handleFormChange}
        onCreate={handleCreate}
        isFormValid={isFormValid}
        isPending={crearBanco.isPending}
      />

      <EditDialog
        isOpen={isEditDialogOpen}
        onClose={() => setIsEditDialogOpen(false)}
        formData={formData}
        onFormChange={handleFormChange}
        onUpdate={handleUpdate}
        isFormValid={isFormValid}
        isPending={actualizarBanco.isPending}
      />

      <DeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={handleDelete}
        deletingBanco={deletingBanco}
        isPending={eliminarBanco.isPending}
      />
    </div>
  );
};

export default Bank;
