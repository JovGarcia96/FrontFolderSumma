import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import { 
  Users,
  Shield,
  Settings,
  Activity,
  UserPlus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Crown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Plus,
  Search,
  Filter,
  Server,
  Cpu,
  Zap,
  ChevronLeft,
  Loader2,
  KeyRound,
  LayoutGrid,
  Copy
} from "lucide-react";
import toast from 'react-hot-toast';
import {
  useUsuarios,
  useRoles,
  useNivelesAcceso,
  usePermisosRol,
  usePermisosArbol,
  useCatalogoPermisosUsuario,
  useModulosUsuario,
  useEstadosSistema,
  useConfiguraciones,
  usePanel,
  useDashboardResumen,
  useActividad,
} from '../../hooks/queries';
import {
  adaptUsuario,
  adaptRol,
  adaptPermiso,
  adaptEstadoSistema,
  adaptConfiguracion,
  adaptRecursos,
  pick,
} from '../../apis/adapters';
import usuariosService from '../../apis/services/usuarios';
import { rolesService, nivelesAccesoService } from '../../apis/services/catalogos';
import permisosService from '../../apis/services/permisos';
import { panelService } from '../../apis/services/panel';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { capitalizar, fechaRelativa, formatearFechaHora } from '../../utils/format';
import { useSession } from '../../context/SessionContext';
import {
  SelectorModulos,
  ChipsModulosUsuario,
  ChipsModulosRol,
  normalizarCatalogoModulos,
  normalizarClavesModulos,
  modulosRolService,
  useModulosRol,
} from './selector-modulos';

/**
 * Panel de control.
 *
 * Toda la información sale de la API: usuarios paginados (/api/Usuarios), roles
 * (/api/Rol), permisos de rol (/api/Permisos/roles/{id}), árbol de permisos,
 * catálogo de permisos de recurso, estados (/api/EstadoSistema), configuraciones
 * (/api/ConfiguracionSistema) y contadores (/api/Dashboard/resumen + /actividad).
 * No quedan usuarios, roles ni cifras escritas a mano.
 */

// Prefijo de la familia de claves ['usuarios', filtros] de queryKeys.usuarios:
// invalida todas las páginas y búsquedas, no solo la que está visible.
const CLAVE_USUARIOS = ['usuarios'];

const TAMANO_PAGINA = 10;

const USUARIO_FORM_VACIO = {
  nombreCompleto: '',
  correoElectronico: '',
  nombreUsuario: '',
  telefono: '',
  rolId: '',
  nivelAccesoId: '',
  activo: true,
  // Alta: por defecto el sistema genera la contraseña temporal.
  contrasenaModo: 'automatica',
  contrasena: '',
  confirmacionContrasena: '',
};

/**
 * Permisos granulares sobre archivos y carpetas que aceptan /api/Rol y
 * /api/NivelesAcesso (9 booleanos opcionales). Los permisos efectivos de un
 * usuario son la intersección de rol, nivel y compartición.
 */
const CAMPOS_PERMISO_ARCHIVO = [
  { clave: 'canVer', etiqueta: 'Ver' },
  { clave: 'canLeer', etiqueta: 'Leer' },
  { clave: 'canDescargar', etiqueta: 'Descargar' },
  { clave: 'canImprimir', etiqueta: 'Imprimir' },
  { clave: 'canModificar', etiqueta: 'Modificar' },
  { clave: 'canMover', etiqueta: 'Mover' },
  { clave: 'canCopiar', etiqueta: 'Copiar' },
  { clave: 'canEliminar', etiqueta: 'Eliminar' },
  { clave: 'canCompartir', etiqueta: 'Compartir' },
];

// Mismos valores por defecto que aplica el servidor: todo en true salvo compartir.
const PERMISOS_ARCHIVO_POR_DEFECTO = CAMPOS_PERMISO_ARCHIVO.reduce(
  (acumulado, { clave }) => ({ ...acumulado, [clave]: clave !== 'canCompartir' }),
  {}
);

/** Normaliza los 9 booleanos de un rol o nivel (DTO en camelCase o PascalCase). */
const permisosArchivoDesde = (dto, porDefecto = PERMISOS_ARCHIVO_POR_DEFECTO) =>
  CAMPOS_PERMISO_ARCHIVO.reduce((acumulado, { clave }) => {
    const valor = pick(dto, clave, clave.charAt(0).toUpperCase() + clave.slice(1));
    return {
      ...acumulado,
      [clave]: typeof valor === 'boolean' ? valor : porDefecto[clave],
    };
  }, {});

/** Etiquetas de los permisos activos, en el orden del catálogo. */
const etiquetasPermisosArchivo = (permisos = {}) =>
  CAMPOS_PERMISO_ARCHIVO.filter(({ clave }) => Boolean(permisos?.[clave])).map(({ etiqueta }) => etiqueta);

// Reglas de la contraseña manual (las mismas que valida el backend).
const REQUISITOS_CONTRASENA = [
  { prueba: (valor) => valor.length >= 10, texto: 'al menos 10 caracteres' },
  { prueba: (valor) => /[A-Z]/.test(valor), texto: 'una mayúscula' },
  { prueba: (valor) => /[a-z]/.test(valor), texto: 'una minúscula' },
  { prueba: (valor) => /[0-9]/.test(valor), texto: 'un número' },
  { prueba: (valor) => /[^A-Za-z0-9]/.test(valor), texto: 'un símbolo' },
];

/** Devuelve el mensaje de error de la contraseña manual, o null si es válida. */
const validarContrasenaManual = (contrasena = '', confirmacion = '') => {
  const faltantes = REQUISITOS_CONTRASENA.filter(({ prueba }) => !prueba(contrasena)).map(({ texto }) => texto);
  if (faltantes.length > 0) {
    return `La contraseña debe incluir ${faltantes.join(', ')}.`;
  }
  if (contrasena !== confirmacion) {
    return 'La contraseña y su confirmación no coinciden.';
  }
  return null;
};

/** Chips compactos con los permisos de archivo activos ("Ver · Descargar · Imprimir"). */
const ChipsPermisosArchivo = ({ permisos, vacio = 'Sin permisos de archivo' }) => {
  const activos = etiquetasPermisosArchivo(permisos);

  if (activos.length === 0) {
    return <span className="text-xs text-gray-500">{vacio}</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {activos.map((etiqueta, indice) => (
        <React.Fragment key={etiqueta}>
          {indice > 0 && <span className="text-xs text-gray-400">·</span>}
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            {etiqueta}
          </span>
        </React.Fragment>
      ))}
    </span>
  );
};

const ROL_FORM_VACIO = {
  nombre: '',
  nivelAccesoId: '',
  descripcion: '',
  activo: true,
  permisos: { ...PERMISOS_ARCHIVO_POR_DEFECTO },
};

const ESTADO_FORM_VACIO = {
  nombreServicio: '',
  estado: 'operativo',
  descripcion: '',
};

const CONFIG_FORM_VACIO = {
  clave: '',
  valor: '',
  tipo: 'string',
  descripcion: '',
};

const ESTADOS_PERMITIDOS = ['operativo', 'pendiente', 'error', 'mantenimiento'];

const TIPOS_CONFIGURACION = [
  { valor: 'string', etiqueta: 'Texto' },
  { valor: 'number', etiqueta: 'Número' },
  { valor: 'boolean', etiqueta: 'Booleano' },
];

// Colores e iconos por estado del servicio (el texto viene del backend).
const ESTILOS_ESTADO = {
  operativo: { icono: CheckCircle, fondo: 'bg-green-50', color: 'text-green-600', badge: 'bg-green-100 text-green-800' },
  pendiente: { icono: AlertTriangle, fondo: 'bg-yellow-50', color: 'text-yellow-600', badge: 'bg-yellow-100 text-yellow-800' },
  error: { icono: XCircle, fondo: 'bg-red-50', color: 'text-red-600', badge: 'bg-red-100 text-red-800' },
  mantenimiento: { icono: AlertTriangle, fondo: 'bg-blue-50', color: 'text-blue-600', badge: 'bg-blue-100 text-blue-800' },
};

// Colores e iconos por tipo de actividad devuelto por /api/Dashboard/actividad.
const ESTILOS_ACTIVIDAD = {
  usuario: { icono: UserPlus, fondo: 'bg-blue-50', caja: 'bg-blue-100', color: 'text-blue-600' },
  permiso: { icono: Shield, fondo: 'bg-green-50', caja: 'bg-green-100', color: 'text-green-600' },
  compartido: { icono: Shield, fondo: 'bg-green-50', caja: 'bg-green-100', color: 'text-green-600' },
  archivo: { icono: Activity, fondo: 'bg-purple-50', caja: 'bg-purple-100', color: 'text-purple-600' },
  carpeta: { icono: Activity, fondo: 'bg-purple-50', caja: 'bg-purple-100', color: 'text-purple-600' },
  tramite: { icono: CheckCircle, fondo: 'bg-blue-50', caja: 'bg-blue-100', color: 'text-blue-600' },
  sistema: { icono: Settings, fondo: 'bg-orange-50', caja: 'bg-orange-100', color: 'text-orange-600' },
};

const ETIQUETAS_ELIMINACION = {
  user: 'el usuario',
  role: 'el rol',
  estado: 'el servicio monitoreado',
  configuracion: 'la configuración',
};

const estadoVisual = (valor) => ESTILOS_ESTADO[String(valor || '').toLowerCase()] || ESTILOS_ESTADO.pendiente;

const esConfiguracionBooleana = (config) => String(config?.tipo || '').toLowerCase() === 'boolean';

const esVerdadero = (valor) => String(valor).toLowerCase() === 'true' || String(valor) === '1';

// El DTO de nivel llega sin adaptar: el id puede venir en camelCase o PascalCase.
const idDeNivel = (nivel) => pick(nivel, 'id_Nivel', 'idNivel', 'id');

/**
 * Permisos de un rol: cada tarjeta consulta su propio endpoint
 * (/api/Permisos/roles/{rolId}) sin bloquear el resto de la lista.
 */
const RolePermissionBadges = ({ rolId }) => {
  const { data, isLoading, isError, refetch } = usePermisosRol(rolId);
  const permisos = (data?.permisos || []).map((dto) => adaptPermiso(dto));

  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
        <Loader2 className="h-3 w-3 animate-spin" />
        Cargando permisos...
      </span>
    );
  }

  if (isError) {
    return (
      <button type="button" onClick={() => refetch()} className="text-xs text-red-600 underline">
        No se pudieron cargar los permisos. Reintentar
      </button>
    );
  }

  if (permisos.length === 0) {
    return <span className="text-xs text-gray-500">Sin permisos asignados</span>;
  }

  return (
    <>
      {permisos.map((permiso) => (
        <span
          key={permiso.id}
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-800"
        >
          {permiso.nombre}
        </span>
      ))}
    </>
  );
};

/**
 * Confirma que los módulos elegidos quedaron guardados en el usuario.
 *
 * El alta (POST) y la edición (PUT) ya aceptan "modulos"; aun así se consulta el
 * estado real y, si el servidor no los aplicó, se reenvían con el PUT dedicado
 * (PUT /api/Usuarios/{id}/modulos). Una lista vacía significa "hereda del rol".
 * Si la verificación falla no se rompe la operación: se devuelve lo elegido con
 * confirmado = false para que la pantalla pueda avisar.
 */
const confirmarModulosUsuario = async (usuarioId, deseados = []) => {
  const ordenar = (lista) => [...new Set(lista)].sort();
  const buscados = ordenar(deseados);

  try {
    const estado = await usuariosService.modulos(usuarioId);
    const aplicados = ordenar(estado?.asignados || []);
    const coincide = aplicados.join('|') === buscados.join('|');

    if (buscados.length > 0 && (estado?.heredado || !coincide)) {
      const guardado = await usuariosService.guardarModulos(usuarioId, buscados);
      const finales = ordenar(guardado?.modulos || buscados);
      return { modulos: finales, heredado: finales.length === 0, confirmado: true };
    }

    return { modulos: aplicados, heredado: Boolean(estado?.heredado), confirmado: true };
  } catch (error) {
    return { modulos: buscados, heredado: buscados.length === 0, confirmado: false, error };
  }
};

/**
 * Confirma los módulos de un rol: GET /api/Rol/{id}/modulos y, si el POST o el
 * PUT del rol no los aplicó, PUT /api/Rol/{id}/modulos con las claves elegidas.
 * Una lista vacía deja al rol sin módulos heredables.
 */
const confirmarModulosRol = async (rolId, deseados = []) => {
  const ordenar = (lista) => [...new Set(lista)].sort();
  const buscados = ordenar(deseados);

  try {
    const estado = await modulosRolService.obtener(rolId);
    const aplicados = ordenar(normalizarClavesModulos(estado));
    const coincide = aplicados.join('|') === buscados.join('|');

    if (!coincide) {
      const guardado = await modulosRolService.guardar(rolId, buscados);
      return { modulos: ordenar(guardado?.modulos || buscados), confirmado: true };
    }

    return { modulos: aplicados, confirmado: true };
  } catch (error) {
    return { modulos: buscados, confirmado: false, error };
  }
};

// Componentes UI del panel: se definen fuera del componente para que React no los
// recree en cada render (si cambian de identidad, los campos de texto pierden el foco).
const Card = ({ children, className = "" }) => (
  <div className={`bg-white rounded-lg border shadow-sm ${className}`}>
    {children}
  </div>
);

const CardHeader = ({ children }) => (
  <div className="p-6 pb-4">
    {children}
  </div>
);

const CardContent = ({ children, className = "" }) => (
  <div className={`p-6 pt-0 ${className}`}>
    {children}
  </div>
);

const CardTitle = ({ children, className = "" }) => (
  <h3 className={`text-lg font-semibold leading-none tracking-tight ${className}`}>
    {children}
  </h3>
);

const CardDescription = ({ children }) => (
  <p className="text-sm text-gray-600 mt-1">
    {children}
  </p>
);

const Button = ({ children, className = "", variant = "default", size = "default", onClick, ...props }) => {
  const baseClasses = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background";

  const variants = {
    default: "bg-blue-600 text-white hover:bg-blue-700",
    ghost: "hover:bg-gray-100 hover:text-gray-900",
    outline: "border border-gray-300 bg-white hover:bg-gray-50",
  };

  const sizes = {
    default: "h-10 py-2 px-4",
    icon: "h-10 w-10",
  };

  return (
    <button
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
};

const Badge = ({ children, variant = "default", className = "" }) => {
  const variants = {
    default: "bg-blue-100 text-blue-800",
    secondary: "bg-gray-100 text-gray-800",
    outline: "border border-gray-300 text-gray-700",
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const Input = ({ className = "", ...props }) => (
  <input
    className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  />
);

const Label = ({ children, htmlFor, className = "" }) => (
  <label
    htmlFor={htmlFor}
    className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${className}`}
  >
    {children}
  </label>
);

const Textarea = ({ className = "", ...props }) => (
  <textarea
    className={`flex min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  />
);

const Switch = ({ id, defaultChecked = false, checked, ...props }) => (
  <label className="relative inline-flex items-center cursor-pointer">
    <input
      type="checkbox"
      id={id}
      className="sr-only peer"
      {...(checked === undefined ? { defaultChecked } : { checked })}
      {...props}
    />
    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
  </label>
);

// Sección "Permisos sobre archivos y carpetas": 9 interruptores (roles y niveles).
const SeccionPermisosArchivo = ({ idPrefijo, permisos, onCambiar, deshabilitado = false }) => (
  <div className="space-y-2">
    <Label className="flex items-center gap-2">
      <Shield className="h-4 w-4 text-blue-600" />
      Permisos sobre archivos y carpetas
    </Label>
    <p className="text-xs text-gray-500">
      Lo que se conceda aquí se combina con los demás permisos: el usuario recibe la intersección de su rol, su
      nivel de acceso y la compartición.
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-2 p-4 border rounded-lg bg-gray-50">
      {CAMPOS_PERMISO_ARCHIVO.map(({ clave, etiqueta }) => (
        <div key={clave} className="flex items-center justify-between gap-2">
          <Label htmlFor={`${idPrefijo}-${clave}`} className="text-sm cursor-pointer">
            {etiqueta}
          </Label>
          <Switch
            id={`${idPrefijo}-${clave}`}
            checked={Boolean(permisos?.[clave])}
            disabled={deshabilitado}
            onChange={(evento) => onCambiar(clave, evento.target.checked)}
          />
        </div>
      ))}
    </div>
  </div>
);

/** Campo de contraseña con el "ojito" para ver/ocultar lo que se escribe. */
const CampoSeguro = ({ id, valor, onChange, placeholder, autoComplete = "new-password", disabled = false }) => {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="pr-10"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gray-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-50"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
};

const TabsContext = React.createContext({ value: '', onChange: () => {} });

const Tabs = ({ children, value, onValueChange, className = "" }) => (
  <TabsContext.Provider value={{ value, onChange: onValueChange }}>
    <div className={className}>{children}</div>
  </TabsContext.Provider>
);

const TabsList = ({ children, className = "" }) => (
  <div role="tablist" className={`inline-flex h-10 items-center justify-center rounded-md p-1 ${className}`}>
    {children}
  </div>
);

const TabsTrigger = ({ children, value, etiqueta = "", className = "" }) => {
  const { value: activo, onChange } = React.useContext(TabsContext);
  const esActiva = activo === value;
  return (
    <button
      role="tab"
      aria-selected={esActiva}
      data-state={esActiva ? "active" : "inactive"}
      title={esActiva ? `Sección actual: ${etiqueta}` : `Ir a la sección: ${etiqueta}`}
      className={`group/tab relative inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
        activo === value
          ? "bg-blue-600 text-white shadow-md border border-blue-700"
          : "text-gray-600 hover:bg-blue-50 hover:text-blue-700"
      } ${className}`}
      onClick={() => onChange(value)}
    >
      {children}
      {/* Hover: indica si es la sección actual o a cuál lleva */}
      <span
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 translate-y-full px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shadow-lg z-30 opacity-0 invisible transition-all duration-150 group-hover/tab:opacity-100 group-hover/tab:visible pointer-events-none ${
          esActiva ? "bg-blue-700 text-white" : "bg-gray-900 text-white"
        }`}
      >
        {esActiva ? `Sección actual: ${etiqueta}` : `Ir a: ${etiqueta}`}
      </span>
    </button>
  );
};

const TabsContent = ({ children, value, etiqueta = "", className = "" }) => {
  const { value: activo } = React.useContext(TabsContext);
  if (activo !== value) return null;
  return (
    <div className="mt-2 ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
      {/* Sombreado: la sección donde estás queda resaltada con fondo azul suave */}
      <div className={`rounded-xl border border-blue-200 bg-blue-50/70 p-4 ${className}`}>
        <div className="flex items-center gap-2 mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Estás en: {etiqueta}
          </span>
        </div>
        {children}
      </div>
    </div>
  );
};

const Dialog = ({ children, open, onOpenChange }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => onOpenChange(false)} />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {children}
      </div>
    </div>
  );
};

const DialogContent = ({ children, className = "" }) => (
  <div className={`bg-white rounded-lg shadow-lg p-6 w-full ${className}`}>
    {children}
  </div>
);

const DialogHeader = ({ children }) => (
  <div className="mb-4">
    {children}
  </div>
);

const DialogTitle = ({ children }) => (
  <h2 className="text-lg font-semibold">
    {children}
  </h2>
);

const DialogDescription = ({ children }) => (
  <p className="text-sm text-gray-600 mt-1">
    {children}
  </p>
);

const DialogFooter = ({ children }) => (
  <div className="flex justify-end gap-2 mt-4">
    {children}
  </div>
);

const Select = ({ children, onValueChange, value, defaultValue }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [selectedLabel, setSelectedLabel] = React.useState('');
  const selectRef = React.useRef(null);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Etiqueta del valor actual: permite precargar un Select controlado (edición).
  const contenido = React.Children.toArray(children).find((child) => child && child.type === SelectContent);
  const opciones = contenido ? React.Children.toArray(contenido.props.children) : [];
  const valorActual = value ?? defaultValue ?? '';
  const opcionActual = opciones.find(
    (opcion) => opcion && opcion.type === SelectItem && String(opcion.props.value) === String(valorActual)
  );
  const etiqueta = selectedLabel || (opcionActual ? opcionActual.props.children : '');

  const handleSelect = (val, label) => {
    setSelectedLabel(label);
    setIsOpen(false);
    if (onValueChange) onValueChange(val);
  };

  return (
    <div className="relative" ref={selectRef}>
      {React.Children.map(children, child => {
        if (child && child.type === SelectTrigger) {
          return React.cloneElement(child, {
            onClick: () => setIsOpen(!isOpen),
            selectedLabel: etiqueta,
          });
        }
        if (child && child.type === SelectContent) {
          return isOpen ? React.cloneElement(child, {
            onSelect: handleSelect,
          }) : null;
        }
        return child;
      })}
    </div>
  );
};

const SelectTrigger = ({ children, onClick, selectedLabel }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
  >
    {selectedLabel ? <span className="text-gray-900">{selectedLabel}</span> : children}
    <svg className="h-4 w-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  </button>
);

const SelectValue = ({ placeholder }) => (
  <span className="text-gray-500">{placeholder}</span>
);

const SelectContent = ({ children, onSelect }) => (
  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-md shadow-lg z-50 max-h-60 overflow-y-auto">
    {React.Children.map(children, child => {
      if (child && child.type === SelectItem) {
        return React.cloneElement(child, { onSelect });
      }
      return child;
    })}
  </div>
);

const SelectItem = ({ children, value, onSelect }) => (
  <div
    onClick={() => onSelect(value, children)}
    className="px-3 py-2 text-sm hover:bg-gray-100 cursor-pointer"
  >
    {children}
  </div>
);


const PanelControl = () => {
  const navigate = useNavigate();
  // Usuario autenticado: evita que un administrador se quite a sí mismo todos los módulos.
  const { usuario: usuarioSesion } = useSession();

  // Pestaña inicial según ?section= (el menú lateral "Configuraciones" abre la pestaña Configuraciones).
  const SECCION_A_TAB = { resumen: 'overview', usuarios: 'users', roles: 'roles', configuraciones: 'system' };
  const location = useLocation();
  const seccionInicial = new URLSearchParams(location.search).get('section');
  const [activeTab, setActiveTab] = useState(SECCION_A_TAB[seccionInicial] || 'overview');

  // Si cambia la URL con la vista ya abierta (clic en el menú), cambia la pestaña.
  useEffect(() => {
    // Sin ?section= (clic en "Panel de Control") siempre abre Resumen.
    const seccion = new URLSearchParams(location.search).get('section');
    setActiveTab(SECCION_A_TAB[seccion] || 'overview');
  }, [location.search]);

  // Al cambiar de pestaña se refleja en la URL (sin recargar) para que el menú marque la sección.
  const cambiarTab = (valor) => {
    setActiveTab(valor);
    const seccion = Object.keys(SECCION_A_TAB).find((k) => SECCION_A_TAB[k] === valor) || 'resumen';
    navigate(`/paneldecontrol?section=${seccion}`, { replace: true });
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Diálogo de usuario: crear | editar | ver
  const [userDialog, setUserDialog] = useState({ open: false, mode: 'crear', usuario: null });
  const [userForm, setUserForm] = useState(USUARIO_FORM_VACIO);
  const [permisosSeleccionados, setPermisosSeleccionados] = useState([]);
  // Claves de módulos marcadas en el diálogo de usuario (propias; vacío = hereda del rol).
  const [modulosSeleccionados, setModulosSeleccionados] = useState([]);
  // En el alta los módulos se heredan del rol; solo se piden si se decide personalizar.
  const [modulosPropiosUsuario, setModulosPropiosUsuario] = useState(false);
  // Resumen del alta: vive solo en memoria y se muestra una vez (incluye la contraseña temporal).
  const [usuarioCreado, setUsuarioCreado] = useState(null);
  // Diálogo "Ver contraseña": consulta la copia cifrada y la revela con el ojito.
  const [contrasenaDialog, setContrasenaDialog] = useState({
    open: false,
    usuario: null,
    cargando: false,
    contrasena: null,
    mensaje: null,
    visible: false,
  });
  // Sección "Cambiar contraseña" del diálogo de edición.
  const [contrasenaEdicion, setContrasenaEdicion] = useState({
    modo: 'sin_cambio',
    contrasena: '',
    confirmacion: '',
  });
  // Diálogo "Módulos" de una fila de la lista de usuarios.
  const [modulosUsuarioDialog, setModulosUsuarioDialog] = useState({ open: false, usuario: null });
  const [modulosUsuarioForm, setModulosUsuarioForm] = useState([]);

  // Diálogo de rol: crear | editar
  const [roleDialog, setRoleDialog] = useState({ open: false, mode: 'crear', rol: null });
  const [roleForm, setRoleForm] = useState(ROL_FORM_VACIO);
  const [permisosRolSeleccionados, setPermisosRolSeleccionados] = useState([]);
  // Módulos del rol: los heredan sus usuarios salvo que tengan módulos propios.
  const [modulosRolSeleccionados, setModulosRolSeleccionados] = useState([]);
  const [rolCreado, setRolCreado] = useState(null);
  // Diálogo "Módulos" de una fila de la lista de roles.
  const [modulosRolDialog, setModulosRolDialog] = useState({ open: false, rol: null });
  const [modulosRolForm, setModulosRolForm] = useState([]);

  // Diálogo "Permisos" de un nivel de acceso.
  const [nivelDialog, setNivelDialog] = useState({ open: false, nivel: null });
  const [nivelPermisosForm, setNivelPermisosForm] = useState(PERMISOS_ARCHIVO_POR_DEFECTO);
  // Diálogo "Nuevo nivel de acceso": crea el nivel y lo deja disponible en los desplegables.
  const [nivelCrearDialog, setNivelCrearDialog] = useState(false);
  const [nivelCrearForm, setNivelCrearForm] = useState({
    nombre: '',
    numeroNivel: '',
    descripcion: '',
    permisos: { ...PERMISOS_ARCHIVO_POR_DEFECTO },
  });

  // Diálogos del sistema
  const [estadoDialog, setEstadoDialog] = useState({ open: false, mode: 'crear', estado: null });
  const [estadoForm, setEstadoForm] = useState(ESTADO_FORM_VACIO);
  const [configDialog, setConfigDialog] = useState({ open: false, mode: 'crear', config: null });
  const [configForm, setConfigForm] = useState(CONFIG_FORM_VACIO);

  // ── Lecturas ───────────────────────────────────────────────────────────────
  const resumenQuery = useDashboardResumen();
  const actividadQuery = useActividad(5);
  const panelQuery = usePanel();
  const usuariosTotalesQuery = useUsuarios({ pagina: 1, tamanoPagina: 1 });

  const filtrosUsuarios = useMemo(
    () => ({ pagina, tamanoPagina: TAMANO_PAGINA, busqueda }),
    [pagina, busqueda]
  );
  const usuariosQuery = useUsuarios(filtrosUsuarios);

  const rolesQuery = useRoles();
  const nivelesQuery = useNivelesAcceso();
  const permisosArbolQuery = usePermisosArbol();
  const catalogoUsuarioQuery = useCatalogoPermisosUsuario({ activo: true });
  const estadosQuery = useEstadosSistema();
  const configuracionesQuery = useConfiguraciones();

  // Permisos asignados al usuario abierto en el diálogo (editar/ver). No existe un
  // hook dedicado en hooks/queries, por eso se consulta aquí con su servicio.
  const usuarioDialogId = userDialog.usuario?.id ?? null;
  const permisosUsuarioQuery = useQuery({
    queryKey: [...queryKeys.usuario(usuarioDialogId ?? 0), 'permisos'],
    queryFn: () => usuariosService.permisos(usuarioDialogId),
    enabled: Boolean(userDialog.open && usuarioDialogId && userDialog.mode !== 'crear'),
  });

  // Permisos actuales del rol en edición (se precargan en el formulario).
  const permisosRolActualQuery = usePermisosRol(
    roleDialog.open && roleDialog.mode === 'editar' ? roleDialog.rol?.id : null
  );

  // Módulos propios del usuario abierto (editar/ver). La respuesta trae además el
  // catálogo de módulos, que también sirve para el alta.
  const modulosUsuarioQuery = useModulosUsuario(
    userDialog.open && userDialog.mode !== 'crear' ? usuarioDialogId : null
  );
  // Módulos de la sesión actual: fuente del catálogo mientras no hay usuario abierto.
  const modulosSesionQuery = useModulosUsuario(usuarioSesion?.idUsuario);
  // Módulos del rol en edición y del diálogo "Módulos" de una fila.
  const modulosRolQuery = useModulosRol(
    roleDialog.open && roleDialog.mode === 'editar' ? roleDialog.rol?.id : null
  );
  // Módulos que heredaría el usuario según el rol elegido en su diálogo.
  const modulosRolSeleccionadoQuery = useModulosRol(
    userDialog.open && userForm.rolId ? userForm.rolId : null
  );
  const modulosDialogUsuarioId = modulosUsuarioDialog.open ? modulosUsuarioDialog.usuario?.id : null;
  const modulosDialogQuery = useModulosUsuario(modulosDialogUsuarioId);
  const modulosDialogRolId = modulosRolDialog.open ? modulosRolDialog.rol?.id : null;
  const modulosRolDialogQuery = useModulosRol(modulosDialogRolId);

  // ── Adaptación DTO → pantalla ──────────────────────────────────────────────
  const usuariosData = usuariosQuery.data;
  const usuarios = useMemo(() => {
    const lista = Array.isArray(usuariosData) ? usuariosData : usuariosData?.items || [];
    return lista.map((dto) => adaptUsuario(dto));
  }, [usuariosData]);
  const totalUsuarios = Array.isArray(usuariosData)
    ? usuariosData.length
    : usuariosData?.total ?? 0;
  const totalPaginas = Math.max(1, Number(usuariosData?.totalPaginas) || 1);

  const roles = useMemo(
    () =>
      (Array.isArray(rolesQuery.data) ? rolesQuery.data : []).map((dto) => ({
        ...adaptRol(dto),
        // adaptRol no expone los 9 booleanos: se normalizan aparte para el diálogo.
        permisosArchivo: permisosArchivoDesde(dto),
      })),
    [rolesQuery.data]
  );
  const niveles = useMemo(
    () => (Array.isArray(nivelesQuery.data) ? nivelesQuery.data : []),
    [nivelesQuery.data]
  );
  const catalogoUsuario = useMemo(
    () => (Array.isArray(catalogoUsuarioQuery.data) ? catalogoUsuarioQuery.data : []).map((dto) => adaptPermiso(dto)),
    [catalogoUsuarioQuery.data]
  );
  const permisosArbol = useMemo(
    () =>
      (Array.isArray(permisosArbolQuery.data) ? permisosArbolQuery.data : []).flatMap((categoria) =>
        (categoria.permisos || []).map((dto) => ({ ...adaptPermiso(dto), categoria: categoria.categoria }))
      ),
    [permisosArbolQuery.data]
  );
  const estados = useMemo(
    () => (Array.isArray(estadosQuery.data) ? estadosQuery.data : []).map((dto) => adaptEstadoSistema(dto)),
    [estadosQuery.data]
  );
  const configuraciones = useMemo(
    () => (Array.isArray(configuracionesQuery.data) ? configuracionesQuery.data : []).map((dto) => adaptConfiguracion(dto)),
    [configuracionesQuery.data]
  );
  // Catálogo de módulos del menú: el que devuelve la API y, si aún no llegó, el del seeder.
  const catalogoModulos = useMemo(
    () =>
      normalizarCatalogoModulos(
        modulosUsuarioQuery.data
          ?? modulosDialogQuery.data
          ?? modulosRolQuery.data
          ?? modulosRolDialogQuery.data
          ?? modulosSesionQuery.data
      ),
    [
      modulosUsuarioQuery.data,
      modulosDialogQuery.data,
      modulosRolQuery.data,
      modulosRolDialogQuery.data,
      modulosSesionQuery.data,
    ]
  );
  const nombresModulos = useMemo(
    () => new Map(catalogoModulos.map((modulo) => [modulo.clave, modulo.nombre])),
    [catalogoModulos]
  );
  const recursos = useMemo(
    () => (panelQuery.data?.recursos ? adaptRecursos(panelQuery.data.recursos) : null),
    [panelQuery.data]
  );
  const actividades = Array.isArray(actividadQuery.data) ? actividadQuery.data : [];

  // ── Mutaciones ─────────────────────────────────────────────────────────────
  const crearUsuario = useApiMutation(
    async ({ form, permisoIds, modulos }) => {
      const modulosDeseados = Array.isArray(modulos) ? modulos : [];
      // Contraseña: automática (el servidor la genera) o definida por el administrador.
      const contrasenaManual = form.contrasenaModo === 'manual';
      const creado = await usuariosService.crear({
        nombreCompleto: form.nombreCompleto.trim(),
        correoElectronico: form.correoElectronico.trim(),
        nombreUsuario: form.nombreUsuario.trim(),
        rolId: Number(form.rolId),
        nivelAccesoId: form.nivelAccesoId ? Number(form.nivelAccesoId) : undefined,
        telefono: form.telefono?.trim() || null,
        activo: form.activo !== false,
        modulos: modulosDeseados,
        generarContrasenaAutomatica: !contrasenaManual,
        ...(contrasenaManual ? { contrasena: form.contrasena } : {}),
      });

      // El alta no acepta permisos en el cuerpo: se asignan uno a uno después.
      const permisosFallidos = [];
      for (const permisoId of permisoIds) {
        try {
          await usuariosService.asignarPermiso(creado.idUsuario, permisoId);
        } catch (error) {
          permisosFallidos.push(error.message || `Permiso ${permisoId}`);
        }
      }

      // Los módulos sí viajan en el alta; se confirman (y se reenvían si hiciera falta).
      const modulosFinales = await confirmarModulosUsuario(creado.idUsuario, modulosDeseados);

      return { creado, permisosFallidos, modulosFinales };
    },
    { invalidate: [CLAVE_USUARIOS] }
  );

  const actualizarUsuario = useApiMutation(
    async ({ id, form, permisoIds, permisosActuales, modulos, cambioContrasena }) => {
      const modulosDeseados = Array.isArray(modulos) ? modulos : [];
      await usuariosService.actualizar(id, {
        nombreCompleto: form.nombreCompleto.trim(),
        correoElectronico: form.correoElectronico.trim(),
        nombreUsuario: form.nombreUsuario.trim(),
        rolId: Number(form.rolId),
        nivelAccesoId: form.nivelAccesoId ? Number(form.nivelAccesoId) : undefined,
        telefono: form.telefono?.trim() || null,
        modulos: modulosDeseados,
      });

      // Se sincronizan los permisos de recurso: altas y bajas respecto de lo asignado.
      const actuales = new Set(permisosActuales);
      const nuevos = permisoIds.filter((permisoId) => !actuales.has(permisoId));
      const quitados = permisosActuales.filter((permisoId) => !permisoIds.includes(permisoId));

      for (const permisoId of nuevos) {
        await usuariosService.asignarPermiso(id, permisoId);
      }
      for (const permisoId of quitados) {
        await usuariosService.quitarPermiso(id, permisoId);
      }

      const modulosFinales = await confirmarModulosUsuario(id, modulosDeseados);

      // Contraseña: solo si el administrador la cambió en este diálogo.
      let contrasena = null;
      if (cambioContrasena?.modo === 'manual') {
        await usuariosService.cambiarContrasena(id, cambioContrasena.contrasena);
        contrasena = { tipo: 'manual', valor: cambioContrasena.contrasena };
      } else if (cambioContrasena?.modo === 'automatica') {
        const respuesta = await usuariosService.restablecerPassword(id, false);
        contrasena = { tipo: 'automatica', valor: respuesta.contrasenaTemporal };
      }

      return { nuevos: nuevos.length, quitados: quitados.length, modulosFinales, contrasena };
    },
    { invalidate: [CLAVE_USUARIOS] }
  );

  const eliminarUsuario = useApiMutation((id) => usuariosService.eliminar(id), {
    invalidate: [CLAVE_USUARIOS],
  });

  const cambiarBloqueo = useApiMutation(
    ({ id, bloquear }) => (bloquear ? usuariosService.bloquear(id) : usuariosService.desbloquear(id)),
    { invalidate: [CLAVE_USUARIOS] }
  );

  // Acción "Módulos" de una fila: reemplaza los módulos propios del usuario.
  const guardarModulosUsuario = useApiMutation(
    ({ id, modulos }) => usuariosService.guardarModulos(id, modulos),
    { invalidate: [CLAVE_USUARIOS] }
  );

  // Acción "Módulos" de una fila de roles: cambia lo que heredan sus usuarios.
  const guardarModulosRol = useApiMutation(
    ({ id, modulos }) => modulosRolService.guardar(id, modulos),
    { invalidate: [queryKeys.roles, CLAVE_USUARIOS] }
  );

  const guardarRol = useApiMutation(
    async ({ id, form, permisoIds, modulos }) => {
      const modulosDeseados = Array.isArray(modulos) ? modulos : [];
      const payload = {
        nombre: form.nombre.trim(),
        nivelAccesoId: Number(form.nivelAccesoId),
        descripcion: form.descripcion.trim() || null,
        modulos: modulosDeseados,
        // Los 9 permisos sobre archivos y carpetas (POST y PUT los aceptan).
        ...permisosArchivoDesde(form.permisos),
      };

      let rolId = id;
      if (id) {
        await rolesService.actualizar(id, payload);
      } else {
        const creado = await rolesService.crear({ ...payload, activo: form.activo !== false });
        rolId = creado?.id ?? creado?.Id;
        if (!rolId) throw new Error('El servidor no devolvió el identificador del rol creado.');
      }

      // La lista enviada queda como definitiva para el rol.
      await permisosService.asignarRol(rolId, permisoIds);

      // Respaldo: si el POST/PUT del rol no guardó los módulos, se reenvían por su PUT.
      const modulosFinales = await confirmarModulosRol(rolId, modulosDeseados);

      return { rolId, modulosFinales };
    },
    { invalidate: [queryKeys.roles, queryKeys.permisos] }
  );

  const eliminarRol = useApiMutation((id) => rolesService.eliminar(id), {
    invalidate: [queryKeys.roles, queryKeys.permisos],
  });

  // Alta de niveles de acceso: POST /api/NivelesAcesso (aparecen en los desplegables).
  const crearNivel = useApiMutation(
    (payload) => nivelesAccesoService.crear(payload),
    { invalidate: [queryKeys.niveles] }
  );

  // Permisos de archivo de un nivel de acceso: PUT /api/NivelesAcesso/{id}.
  const guardarPermisosNivel = useApiMutation(
    ({ id, permisos }) => nivelesAccesoService.actualizar(id, permisosArchivoDesde(permisos)),
    { invalidate: [queryKeys.niveles] }
  );

  const guardarEstado = useApiMutation(
    ({ id, payload }) =>
      id ? panelService.actualizarEstado(id, payload) : panelService.crearEstado(payload),
    { invalidate: [queryKeys.estadosSistema, queryKeys.dashboard] }
  );

  const eliminarEstado = useApiMutation((id) => panelService.eliminarEstado(id), {
    invalidate: [queryKeys.estadosSistema, queryKeys.dashboard],
  });

  const actualizarConfiguracion = useApiMutation(
    ({ clave, valor }) => panelService.actualizarConfiguracion(clave, valor),
    { invalidate: [queryKeys.configuraciones] }
  );

  const guardarConfiguracion = useApiMutation(
    ({ crear, clave, valor, tipo, descripcion }) =>
      crear
        ? panelService.crearConfiguracion({ clave, valor, tipo, descripcion })
        : panelService.actualizarConfiguracion(clave, valor),
    { invalidate: [queryKeys.configuraciones] }
  );

  const eliminarConfiguracion = useApiMutation(
    (clave) => panelService.eliminarConfiguracion(clave),
    { invalidate: [queryKeys.configuraciones] }
  );

  // ── Efectos ────────────────────────────────────────────────────────────────
  // Búsqueda con debounce: los filtros se aplican en la API, no en memoria.
  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusqueda(searchTerm.trim());
      setPagina(1);
    }, 400);
    return () => clearTimeout(temporizador);
  }, [searchTerm]);

  // Si la página actual queda vacía (por ejemplo tras eliminar), vuelve a la última válida.
  useEffect(() => {
    if (usuariosQuery.data && pagina > totalPaginas) setPagina(totalPaginas);
  }, [usuariosQuery.data, pagina, totalPaginas]);

  useEffect(() => {
    if (!userDialog.open) return;
    if (userDialog.mode === 'crear' || !userDialog.usuario) {
      setUserForm(USUARIO_FORM_VACIO);
      return;
    }
    const usuario = userDialog.usuario;
    setUserForm({
      nombreCompleto: usuario.nombreCompleto,
      correoElectronico: usuario.email,
      nombreUsuario: usuario.nombreUsuario,
      telefono: usuario.telefono,
      rolId: usuario.rolId ? String(usuario.rolId) : '',
      nivelAccesoId: usuario.nivelAccesoId ? String(usuario.nivelAccesoId) : '',
      activo: usuario.activo,
      // La contraseña solo se define al crear: al editar se reinicia el bloque.
      contrasenaModo: 'automatica',
      contrasena: '',
      confirmacionContrasena: '',
    });
  }, [userDialog]);

  useEffect(() => {
    if (!userDialog.open || userDialog.mode === 'crear') {
      setPermisosSeleccionados([]);
      return;
    }
    if (permisosUsuarioQuery.data) {
      setPermisosSeleccionados(
        (permisosUsuarioQuery.data || []).map((permiso) => permiso.permisoUsuarioId)
      );
    }
  }, [userDialog, permisosUsuarioQuery.data]);

  // Módulos del usuario en el diálogo: en el alta arranca vacío (hereda del rol);
  // en edición/ver se precargan los efectivos que devuelve la API.
  useEffect(() => {
    if (!userDialog.open || userDialog.mode === 'crear') {
      setModulosSeleccionados([]);
      return;
    }
    if (modulosUsuarioQuery.data) {
      setModulosSeleccionados(normalizarClavesModulos(modulosUsuarioQuery.data));
    }
  }, [userDialog, modulosUsuarioQuery.data]);

  // Módulos del rol en el diálogo de rol.
  useEffect(() => {
    if (!roleDialog.open || roleDialog.mode === 'crear') {
      setModulosRolSeleccionados([]);
      return;
    }
    if (modulosRolQuery.data) {
      setModulosRolSeleccionados(normalizarClavesModulos(modulosRolQuery.data));
    }
  }, [roleDialog, modulosRolQuery.data]);

  // Diálogo "Módulos" de una fila de usuarios.
  useEffect(() => {
    if (!modulosUsuarioDialog.open) {
      setModulosUsuarioForm([]);
      return;
    }
    if (modulosDialogQuery.data) {
      setModulosUsuarioForm(normalizarClavesModulos(modulosDialogQuery.data));
    }
  }, [modulosUsuarioDialog, modulosDialogQuery.data]);

  // Diálogo "Módulos" de una fila de roles.
  useEffect(() => {
    if (!modulosRolDialog.open) {
      setModulosRolForm([]);
      return;
    }
    if (modulosRolDialogQuery.data) {
      setModulosRolForm(normalizarClavesModulos(modulosRolDialogQuery.data));
    }
  }, [modulosRolDialog, modulosRolDialogQuery.data]);

  useEffect(() => {
    if (!roleDialog.open) return;
    if (roleDialog.mode === 'crear' || !roleDialog.rol) {
      setRoleForm(ROL_FORM_VACIO);
      setPermisosRolSeleccionados([]);
      return;
    }
    const rol = roleDialog.rol;
    setRoleForm({
      nombre: rol.nombre,
      nivelAccesoId: rol.nivelAccesoId ? String(rol.nivelAccesoId) : '',
      descripcion: rol.descripcion,
      activo: rol.activo,
      permisos: rol.permisosArchivo || permisosArchivoDesde(rol),
    });
  }, [roleDialog]);

  // Permisos del nivel de acceso abierto en su diálogo (el DTO llega sin adaptar).
  useEffect(() => {
    if (!nivelDialog.open) return;
    setNivelPermisosForm(permisosArchivoDesde(nivelDialog.nivel));
  }, [nivelDialog]);

  useEffect(() => {
    if (roleDialog.open && roleDialog.mode === 'editar' && permisosRolActualQuery.data) {
      setPermisosRolSeleccionados(permisosRolActualQuery.data.permisoIds || []);
    }
  }, [roleDialog, permisosRolActualQuery.data]);

  useEffect(() => {
    if (!estadoDialog.open) return;
    setEstadoForm(
      estadoDialog.estado
        ? {
            nombreServicio: estadoDialog.estado.nombreServicio,
            estado: estadoDialog.estado.estado || 'operativo',
            descripcion: estadoDialog.estado.descripcion,
          }
        : ESTADO_FORM_VACIO
    );
  }, [estadoDialog]);

  useEffect(() => {
    if (!configDialog.open) return;
    setConfigForm(
      configDialog.config
        ? {
            clave: configDialog.config.clave,
            valor: String(configDialog.config.valor ?? ''),
            tipo: configDialog.config.tipo || 'string',
            descripcion: configDialog.config.descripcion,
          }
        : CONFIG_FORM_VACIO
    );
  }, [configDialog]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleNavigation = (path) => {
    navigate(path);
  };

  const setCampoUsuario = (campo, valor) => setUserForm((actual) => ({ ...actual, [campo]: valor }));
  const setCampoRol = (campo, valor) => setRoleForm((actual) => ({ ...actual, [campo]: valor }));

  const alternarPermisoUsuario = (permisoId, marcado) =>
    setPermisosSeleccionados((actuales) =>
      marcado ? [...actuales, permisoId] : actuales.filter((id) => id !== permisoId)
    );

  const alternarPermisoRol = (permisoId, marcado) =>
    setPermisosRolSeleccionados((actuales) =>
      marcado ? [...actuales, permisoId] : actuales.filter((id) => id !== permisoId)
    );

  // Interruptor de un permiso de archivo dentro del formulario de rol.
  const alternarPermisoArchivoRol = (clave, marcado) =>
    setRoleForm((actual) => ({ ...actual, permisos: { ...actual.permisos, [clave]: marcado } }));

  // Interruptor de un permiso de archivo dentro del diálogo de un nivel.
  const alternarPermisoArchivoNivel = (clave, marcado) =>
    setNivelPermisosForm((actual) => ({ ...actual, [clave]: marcado }));

  // Interruptor de un permiso de archivo dentro del alta de nivel.
  const alternarPermisoArchivoNivelNuevo = (clave, marcado) =>
    setNivelCrearForm((actual) => ({
      ...actual,
      permisos: { ...actual.permisos, [clave]: marcado },
    }));

  const abrirUsuario = (mode, usuario = null) => {
    setUserDialog({ open: true, mode, usuario });
    // Al editar se conserva el control explícito; al crear se hereda el rol por defecto.
    setModulosPropiosUsuario(mode !== 'crear');
    // La contraseña solo cambia si el administrador lo pide dentro del diálogo.
    setContrasenaEdicion({ modo: 'sin_cambio', contrasena: '', confirmacion: '' });
  };
  const cerrarUsuario = () => setUserDialog({ open: false, mode: 'crear', usuario: null });

  /**
   * Muestra la última contraseña asignada desde el panel. El servidor la
   * descifra; aquí llega enmascarada y el ojito la revela.
   */
  const abrirContrasena = async (usuario) => {
    setContrasenaDialog({
      open: true,
      usuario,
      cargando: true,
      contrasena: null,
      mensaje: null,
      visible: false,
    });
    try {
      const respuesta = await usuariosService.obtenerContrasena(usuario.id);
      setContrasenaDialog((actual) =>
        actual.usuario?.id === usuario.id
          ? {
              ...actual,
              cargando: false,
              contrasena: respuesta?.contrasena ?? null,
              mensaje: respuesta?.mensaje ?? null,
            }
          : actual
      );
    } catch (error) {
      setContrasenaDialog((actual) =>
        actual.usuario?.id === usuario.id
          ? { ...actual, cargando: false, mensaje: error.message || 'No se pudo consultar la contraseña.' }
          : actual
      );
    }
  };
  const cerrarContrasena = () =>
    setContrasenaDialog({ open: false, usuario: null, cargando: false, contrasena: null, mensaje: null, visible: false });
  const alternarContrasenaVisible = () =>
    setContrasenaDialog((actual) => ({ ...actual, visible: !actual.visible }));
  const copiarContrasenaDialogo = async () => {
    if (!contrasenaDialog.contrasena) return;
    try {
      await navigator.clipboard.writeText(contrasenaDialog.contrasena);
      toast.success('Contraseña copiada');
    } catch {
      toast.error('El navegador no permitió copiar la contraseña.');
    }
  };

  const abrirRol = (mode, rol = null) => setRoleDialog({ open: true, mode, rol });
  const cerrarRol = () => setRoleDialog({ open: false, mode: 'crear', rol: null });

  // Diálogos "Módulos" de una fila (usuarios y roles).
  const abrirModulosUsuario = (usuario) => {
    setModulosUsuarioForm([]);
    setModulosUsuarioDialog({ open: true, usuario });
  };
  const cerrarModulosUsuario = () => setModulosUsuarioDialog({ open: false, usuario: null });
  const abrirModulosRol = (rol) => {
    setModulosRolForm([]);
    setModulosRolDialog({ open: true, rol });
  };
  const cerrarModulosRol = () => setModulosRolDialog({ open: false, rol: null });

  // Diálogo "Permisos" de un nivel de acceso.
  const abrirNivel = (nivel) => setNivelDialog({ open: true, nivel });
  const cerrarNivel = () => setNivelDialog({ open: false, nivel: null });

  // Diálogo "Nuevo nivel de acceso".
  const abrirNuevoNivel = () => {
    const siguiente = niveles.reduce(
      (maximo, nivel) => Math.max(maximo, Number(pick(nivel, 'numeroNivel') ?? 0)),
      0
    );
    setNivelCrearForm({
      nombre: '',
      numeroNivel: String(siguiente + 1),
      descripcion: '',
      permisos: { ...PERMISOS_ARCHIVO_POR_DEFECTO },
    });
    setNivelCrearDialog(true);
  };
  const cerrarNuevoNivel = () => setNivelCrearDialog(false);

  // Un administrador no puede quedar sin módulos propios (el backend lo rechaza).
  const esUsuarioActual = (usuarioId) =>
    Boolean(usuarioSesion?.idUsuario) && Number(usuarioSesion.idUsuario) === Number(usuarioId);

  const etiquetaNivel = (nivelId) => {
    const nivel = niveles.find((item) => String(idDeNivel(item)) === String(nivelId));
    if (!nivel) return 'Sin nivel';
    return `Nivel ${pick(nivel, 'numeroNivel')} - ${pick(nivel, 'nombre')}`;
  };

  // Permisos de archivo que concede el nivel elegido en el formulario de usuario.
  const nivelSeleccionado = niveles.find(
    (nivel) => String(idDeNivel(nivel)) === String(userForm.nivelAccesoId)
  );
  const permisosNivelSeleccionado = nivelSeleccionado ? permisosArchivoDesde(nivelSeleccionado) : null;
  const etiquetasNivelSeleccionado = etiquetasPermisosArchivo(permisosNivelSeleccionado || {});

  const nombresDeModulos = (claves = []) =>
    claves.map((clave) => nombresModulos.get(clave) || clave);

  const handleGuardarUsuario = () => {
    if (!userForm.nombreCompleto.trim() || !userForm.correoElectronico.trim() || !userForm.nombreUsuario.trim() || !userForm.rolId) {
      toast.error('Completa nombre, correo, nombre de usuario y rol.');
      return;
    }

    if (
      userDialog.mode === 'editar' &&
      modulosPropiosUsuario &&
      modulosSeleccionados.length === 0 &&
      esUsuarioActual(userDialog.usuario?.id)
    ) {
      toast.error('No puedes quitarte a ti mismo todos los módulos. Deja al menos uno marcado.');
      return;
    }

    // Sin personalización el usuario hereda los módulos de su rol.
    const modulosAEnviar = modulosPropiosUsuario ? modulosSeleccionados : [];

    if (userDialog.mode === 'crear') {
      // Contraseña manual: se valida en cliente antes de enviar nada.
      const contrasenaManual = userForm.contrasenaModo === 'manual';
      if (contrasenaManual) {
        const errorContrasena = validarContrasenaManual(userForm.contrasena, userForm.confirmacionContrasena);
        if (errorContrasena) {
          toast.error(errorContrasena);
          return;
        }
      }

      // Datos para el resumen del alta: se capturan antes de cerrar el diálogo.
      const resumen = {
        nombreCompleto: userForm.nombreCompleto.trim(),
        nombreUsuario: userForm.nombreUsuario.trim(),
        correoElectronico: userForm.correoElectronico.trim(),
        rol: roles.find((rol) => String(rol.id) === String(userForm.rolId))?.nombre || 'Sin rol',
        nivel: userForm.nivelAccesoId ? etiquetaNivel(userForm.nivelAccesoId) : 'Nivel del rol',
        contrasenaManual,
      };

      crearUsuario.mutate(
        { form: userForm, permisoIds: permisosSeleccionados, modulos: modulosAEnviar },
        {
          onSuccess: ({ creado, permisosFallidos, modulosFinales }) => {
            cerrarUsuario();
            // El resumen (y la contraseña temporal) solo se conserva para mostrarlo; no se persiste.
            setUsuarioCreado({
              ...resumen,
              modulos: nombresDeModulos(modulosFinales?.modulos || []),
              heredaModulos: Boolean(modulosFinales?.heredado),
              contrasena: creado.contrasenaTemporal,
              mensaje: creado.mensaje,
            });
            toast.success('Usuario creado');
            if (permisosFallidos.length > 0) {
              toast.error(`${permisosFallidos.length} permiso(s) no se pudieron asignar: ${permisosFallidos[0]}`);
            }
            if (modulosFinales && modulosFinales.confirmado === false) {
              toast.error('El usuario se creó, pero no se pudo verificar la asignación de módulos.');
            }
          },
          onError: (error) => toast.error(error.message || 'No se pudo crear el usuario'),
        }
      );
      return;
    }

    // Edición: la contraseña manual se valida antes de tocar los demás datos.
    if (userDialog.mode === 'editar' && contrasenaEdicion.modo === 'manual') {
      const errorContrasena = validarContrasenaManual(
        contrasenaEdicion.contrasena,
        contrasenaEdicion.confirmacion
      );
      if (errorContrasena) {
        toast.error(errorContrasena);
        return;
      }
    }

    actualizarUsuario.mutate(
      {
        id: userDialog.usuario.id,
        form: userForm,
        permisoIds: permisosSeleccionados,
        permisosActuales: (permisosUsuarioQuery.data || []).map((permiso) => permiso.permisoUsuarioId),
        modulos: modulosAEnviar,
        cambioContrasena: contrasenaEdicion,
      },
      {
        onSuccess: ({ nuevos, quitados, modulosFinales, contrasena }) => {
          cerrarUsuario();
          toast.success(
            nuevos || quitados
              ? `Usuario actualizado correctamente (${nuevos} permiso(s) asignados, ${quitados} retirados)`
              : 'Usuario actualizado correctamente'
          );
          if (contrasena?.valor) {
            // Se muestra en el diálogo de contraseña para poder copiarla.
            setContrasenaDialog({
              open: true,
              usuario: userDialog.usuario,
              cargando: false,
              contrasena: contrasena.valor,
              mensaje:
                contrasena.tipo === 'automatica'
                  ? 'Contraseña temporal generada. Las sesiones abiertas con la anterior se cerraron.'
                  : 'Contraseña actualizada. Las sesiones abiertas con la anterior se cerraron.',
              visible: true,
            });
          }
          if (modulosFinales && modulosFinales.confirmado === false) {
            toast.error('Los cambios se guardaron, pero no se pudo verificar la asignación de módulos.');
          }
        },
        onError: (error) => toast.error(error.message || 'No se pudo actualizar el usuario'),
      }
    );
  };

  const handleGuardarRol = () => {
    if (!roleForm.nombre.trim() || !roleForm.nivelAccesoId) {
      toast.error('Indica el nombre del rol y su nivel de acceso.');
      return;
    }

    const resumenRol = {
      nombre: roleForm.nombre.trim(),
      nivel: etiquetaNivel(roleForm.nivelAccesoId),
      descripcion: roleForm.descripcion.trim(),
      permisosArchivo: { ...roleForm.permisos },
    };

    guardarRol.mutate(
      {
        id: roleDialog.rol?.id ?? null,
        form: roleForm,
        permisoIds: permisosRolSeleccionados,
        modulos: modulosRolSeleccionados,
      },
      {
        onSuccess: ({ modulosFinales }) => {
          cerrarRol();
          if (roleDialog.mode === 'crear') {
            setRolCreado({
              ...resumenRol,
              modulos: nombresDeModulos(modulosFinales?.modulos || []),
            });
            toast.success('Rol creado');
          } else {
            toast.success('Rol actualizado correctamente');
          }
          if (modulosFinales && modulosFinales.confirmado === false) {
            toast.error('El rol se guardó, pero no se pudo verificar la asignación de módulos.');
          }
        },
        onError: (error) => toast.error(error.message || 'No se pudo guardar el rol'),
      }
    );
  };

  const handleGuardarModulosUsuario = () => {
    if (!modulosUsuarioDialog.usuario) return;

    if (modulosUsuarioForm.length === 0 && esUsuarioActual(modulosUsuarioDialog.usuario.id)) {
      toast.error('No puedes quitarte a ti mismo todos los módulos. Deja al menos uno marcado.');
      return;
    }

    guardarModulosUsuario.mutate(
      { id: modulosUsuarioDialog.usuario.id, modulos: modulosUsuarioForm },
      {
        onSuccess: (respuesta) => {
          cerrarModulosUsuario();
          const total = respuesta?.modulos?.length ?? modulosUsuarioForm.length;
          toast.success(
            total > 0
              ? `Módulos actualizados: ${nombresDeModulos(respuesta?.modulos || modulosUsuarioForm).join(', ')}`
              : 'Módulos actualizados: el usuario hereda los módulos de su rol'
          );
        },
        onError: (error) => toast.error(error.message || 'No se pudieron guardar los módulos'),
      }
    );
  };

  const handleGuardarModulosRol = () => {
    if (!modulosRolDialog.rol) return;

    guardarModulosRol.mutate(
      { id: modulosRolDialog.rol.id, modulos: modulosRolForm },
      {
        onSuccess: (respuesta) => {
          cerrarModulosRol();
          const modulos = respuesta?.modulos || modulosRolForm;
          toast.success(
            modulos.length > 0
              ? `Módulos del rol actualizados: ${nombresDeModulos(modulos).join(', ')}`
              : 'Módulos del rol actualizados: el rol no otorga módulos'
          );
        },
        onError: (error) => toast.error(error.message || 'No se pudieron guardar los módulos del rol'),
      }
    );
  };

  const handleGuardarPermisosNivel = () => {
    if (!nivelDialog.nivel) return;

    guardarPermisosNivel.mutate(
      { id: idDeNivel(nivelDialog.nivel), permisos: nivelPermisosForm },
      {
        onSuccess: () => {
          cerrarNivel();
          const activos = etiquetasPermisosArchivo(nivelPermisosForm);
          toast.success(
            activos.length > 0
              ? `Permisos del nivel actualizados: ${activos.join(', ')}`
              : 'Permisos del nivel actualizados: no otorga permisos de archivo'
          );
        },
        onError: (error) => toast.error(error.message || 'No se pudieron guardar los permisos del nivel'),
      }
    );
  };

  const handleCrearNivel = () => {
    const nombre = nivelCrearForm.nombre.trim();
    const numero = Number(nivelCrearForm.numeroNivel);
    if (!nombre) {
      toast.error('Escribe el nombre del nivel de acceso.');
      return;
    }
    if (!Number.isInteger(numero) || numero < 1) {
      toast.error('El número del nivel debe ser un entero mayor o igual a 1.');
      return;
    }
    if (niveles.some((nivel) => Number(pick(nivel, 'numeroNivel')) === numero)) {
      toast.error(`El nivel ${numero} ya existe. Usa otro número.`);
      return;
    }

    crearNivel.mutate(
      {
        Nombre: nombre,
        NumeroNivel: numero,
        Descripcion: nivelCrearForm.descripcion.trim() || null,
        Activo: true,
        CanVer: nivelCrearForm.permisos.canVer,
        CanLeer: nivelCrearForm.permisos.canLeer,
        CanDescargar: nivelCrearForm.permisos.canDescargar,
        CanImprimir: nivelCrearForm.permisos.canImprimir,
        CanModificar: nivelCrearForm.permisos.canModificar,
        CanMover: nivelCrearForm.permisos.canMover,
        CanCopiar: nivelCrearForm.permisos.canCopiar,
        CanEliminar: nivelCrearForm.permisos.canEliminar,
        CanCompartir: nivelCrearForm.permisos.canCompartir,
      },
      {
        onSuccess: () => {
          cerrarNuevoNivel();
          toast.success(`Nivel ${numero} - ${nombre} creado y disponible en los desplegables`);
        },
        onError: (error) => toast.error(error.message || 'No se pudo crear el nivel de acceso'),
      }
    );
  };

  const handleCambiarBloqueo = (usuario) => {
    const bloquear = !usuario.bloqueado;
    cambiarBloqueo.mutate(
      { id: usuario.id, bloquear },
      {
        onSuccess: () => toast.success(bloquear ? 'Usuario bloqueado' : 'Usuario desbloqueado'),
        onError: (error) => toast.error(error.message || 'No se pudo cambiar el bloqueo del usuario'),
      }
    );
  };

  const handleGuardarEstado = () => {
    if (!estadoForm.nombreServicio.trim() || !estadoForm.estado) {
      toast.error('Indica el nombre del servicio y su estado.');
      return;
    }

    guardarEstado.mutate(
      {
        id: estadoDialog.estado?.id ?? null,
        payload: {
          nombreServicio: estadoForm.nombreServicio.trim(),
          estado: estadoForm.estado,
          descripcion: estadoForm.descripcion.trim() || null,
        },
      },
      {
        onSuccess: () => {
          setEstadoDialog({ open: false, mode: 'crear', estado: null });
          toast.success(estadoDialog.mode === 'crear' ? 'Servicio registrado' : 'Estado del servicio actualizado');
        },
        onError: (error) => toast.error(error.message || 'No se pudo guardar el estado del servicio'),
      }
    );
  };

  const handleGuardarConfiguracion = () => {
    if (!configForm.clave.trim() || configForm.valor === '') {
      toast.error('Indica la clave y el valor de la configuración.');
      return;
    }

    guardarConfiguracion.mutate(
      {
        crear: configDialog.mode === 'crear',
        clave: configForm.clave.trim(),
        valor: String(configForm.valor).trim(),
        tipo: configForm.tipo,
        descripcion: configForm.descripcion.trim() || null,
      },
      {
        onSuccess: () => {
          setConfigDialog({ open: false, mode: 'crear', config: null });
          toast.success(configDialog.mode === 'crear' ? 'Configuración creada' : 'Configuración actualizada');
        },
        onError: (error) => toast.error(error.message || 'No se pudo guardar la configuración'),
      }
    );
  };

  const handleAlternarConfiguracion = (config, valor) => {
    actualizarConfiguracion.mutate(
      { clave: config.clave, valor: valor ? 'true' : 'false' },
      {
        onSuccess: () => toast.success(`"${config.descripcion || config.clave}" actualizado`),
        onError: (error) => toast.error(error.message || 'No se pudo actualizar la configuración'),
      }
    );
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    const cerrar = () => setDeleteTarget(null);

    if (deleteTarget.type === 'user') {
      eliminarUsuario.mutate(deleteTarget.id, {
        onSuccess: () => {
          toast.success('Usuario eliminado');
          cerrar();
        },
        onError: (error) => toast.error(error.message || 'No se pudo eliminar el usuario'),
      });
      return;
    }

    if (deleteTarget.type === 'role') {
      eliminarRol.mutate(deleteTarget.id, {
        onSuccess: () => {
          toast.success('Rol eliminado');
          cerrar();
        },
        onError: (error) => toast.error(error.message || 'No se pudo eliminar el rol'),
      });
      return;
    }

    if (deleteTarget.type === 'estado') {
      eliminarEstado.mutate(deleteTarget.id, {
        onSuccess: () => {
          toast.success('Servicio eliminado');
          cerrar();
        },
        onError: (error) => toast.error(error.message || 'No se pudo eliminar el servicio'),
      });
      return;
    }

    if (deleteTarget.type === 'configuracion') {
      eliminarConfiguracion.mutate(deleteTarget.id, {
        onSuccess: () => {
          toast.success('Configuración eliminada');
          cerrar();
        },
        onError: (error) => toast.error(error.message || 'No se pudo eliminar la configuración'),
      });
    }
  };

  const copiarContrasena = async () => {
    if (!usuarioCreado?.contrasena) return;
    try {
      await navigator.clipboard.writeText(usuarioCreado.contrasena);
      toast.success('Contraseña copiada');
    } catch {
      toast.error('No se pudo copiar; selecciona el texto manualmente.');
    }
  };

  const eliminando =
    eliminarUsuario.isPending || eliminarRol.isPending || eliminarEstado.isPending || eliminarConfiguracion.isPending;

  const guardandoUsuario = crearUsuario.isPending || actualizarUsuario.isPending;
  // No se puede guardar mientras no se conozcan los permisos actuales: se
  // enviarían como "nuevos" y el backend respondería con conflicto.
  const cargandoPermisosUsuario =
    userDialog.open && userDialog.mode === 'editar' && permisosUsuarioQuery.isLoading;
  // Mismo criterio para los módulos: sin conocer los actuales se enviarían vacíos
  // y el usuario pasaría a heredar los del rol sin querer.
  const cargandoModulosUsuario =
    userDialog.open && userDialog.mode === 'editar' && modulosUsuarioQuery.isLoading;
  const cargandoPermisosRol =
    roleDialog.open && roleDialog.mode === 'editar' && permisosRolActualQuery.isLoading;
  const cargandoModulosRol =
    roleDialog.open && roleDialog.mode === 'editar' && modulosRolQuery.isLoading;
  const soloLectura = userDialog.mode === 'ver';
  const tituloUsuario =
    userDialog.mode === 'crear' ? 'Crear Nuevo Usuario' : userDialog.mode === 'editar' ? 'Editar Usuario' : 'Detalle del Usuario';
  const descripcionUsuario =
    userDialog.mode === 'crear'
      ? 'Completa la información para crear un nuevo usuario en el sistema'
      : userDialog.mode === 'editar'
      ? 'Actualiza los datos, el rol y los permisos de recurso del usuario'
      : 'Datos del usuario y permisos de recurso asignados';

  const numero = (valor) => (valor === undefined || valor === null ? '—' : Number(valor));

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        {/* Botón Volver al Inicio */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-6">
          <button 
            onClick={() => handleNavigation('/dashboard')}
            className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        <main className="flex-1 overflow-auto p-6 space-y-6">
          {/* Header Section */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 rounded-2xl p-8 text-white relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-purple-600/20 backdrop-blur-3xl"></div>
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                    <Shield className="h-8 w-8" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold">Panel de Control</h1>
                    <p className="text-blue-100 text-lg">Administración integral del sistema FinDrive</p>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-blue-200">Última actualización</div>
                <div className="text-lg font-semibold">
                  {resumenQuery.data?.generadoEn ? formatearFechaHora(resumenQuery.data.generadoEn) : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Tabs Navigation */}
          <Tabs value={activeTab} onValueChange={cambiarTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-4 bg-gray-100 border shadow-sm gap-1">
              <TabsTrigger value="overview" etiqueta="Resumen" className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Resumen
              </TabsTrigger>
              <TabsTrigger value="users" etiqueta="Usuarios" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Usuarios
              </TabsTrigger>
              <TabsTrigger value="roles" etiqueta="Roles y Niveles" className="flex items-center gap-2">
                <Crown className="h-4 w-4" />
                Roles y Niveles
              </TabsTrigger>
              <TabsTrigger value="system" etiqueta="Configuraciones" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Configuraciones
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" etiqueta="Resumen" className="space-y-6">
              {(resumenQuery.isLoading || actividadQuery.isLoading) && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando resumen del sistema...
                </div>
              )}
              {(resumenQuery.isError || actividadQuery.isError) && (
                <div className="flex items-center justify-between gap-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center gap-2 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4" />
                    {resumenQuery.error?.message || actividadQuery.error?.message || 'No se pudo cargar el resumen.'}
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      resumenQuery.refetch();
                      actividadQuery.refetch();
                    }}
                  >
                    Reintentar
                  </Button>
                </div>
              )}

              {/* System Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Total de Usuarios</p>
                        <p className="text-3xl font-bold text-blue-600">{numero(usuariosTotalesQuery.data?.total)}</p>
                        <p className="text-sm text-gray-500">Registrados en el sistema</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-xl">
                        <Users className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Usuarios Activos</p>
                        <p className="text-3xl font-bold text-green-600">{numero(resumenQuery.data?.usuariosActivos)}</p>
                        <p className="text-sm text-gray-500">Habilitados en el sistema</p>
                      </div>
                      <div className="p-3 bg-green-100 rounded-xl">
                        <Users className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Roles Configurados</p>
                        <p className="text-3xl font-bold text-purple-600">{numero(resumenQuery.data?.rolesConfigurados)}</p>
                        <p className="text-sm text-gray-500">Niveles de acceso</p>
                      </div>
                      <div className="p-3 bg-purple-100 rounded-xl">
                        <Crown className="h-6 w-6 text-purple-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Permisos del Sistema</p>
                        <p className="text-3xl font-bold text-orange-600">
                          {numero(permisosArbolQuery.data ? permisosArbol.length : undefined)}
                        </p>
                        <p className="text-sm text-gray-500">Permisos de módulo configurados</p>
                      </div>
                      <div className="p-3 bg-orange-100 rounded-xl">
                        <Shield className="h-6 w-6 text-orange-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Notificaciones Enviadas</p>
                        <p className="text-3xl font-bold text-cyan-600">{numero(resumenQuery.data?.notificacionesEnviadas)}</p>
                        <p className="text-sm text-gray-500">Mensajes registrados</p>
                      </div>
                      <div className="p-3 bg-cyan-100 rounded-xl">
                        <Zap className="h-6 w-6 text-cyan-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Trámites Pendientes</p>
                        <p className="text-3xl font-bold text-red-600">{numero(resumenQuery.data?.tramitesPendientes)}</p>
                        <p className="text-sm text-gray-500">Documentos por completar</p>
                      </div>
                      <div className="p-3 bg-red-100 rounded-xl">
                        <AlertTriangle className="h-6 w-6 text-red-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Recent Activity */}
              <Card className="border-0 shadow-sm bg-white">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5" />
                    Actividad Reciente del Sistema
                  </CardTitle>
                  <CardDescription>Últimas acciones administrativas realizadas</CardDescription>
                </CardHeader>
                <CardContent>
                  {actividadQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando actividad...
                    </div>
                  ) : actividadQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                      <span className="text-sm text-red-700">
                        {actividadQuery.error?.message || 'No se pudo cargar la actividad.'}
                      </span>
                      <Button variant="outline" onClick={() => actividadQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : actividades.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay actividad reciente registrada.</p>
                  ) : (
                    <div className="space-y-4">
                      {actividades.map((item) => {
                        const estilo = ESTILOS_ACTIVIDAD[item.tipo] || ESTILOS_ACTIVIDAD.sistema;
                        const Icono = estilo.icono;
                        return (
                          <div key={item.id} className={`flex items-center gap-4 p-4 ${estilo.fondo} rounded-lg`}>
                            <div className={`p-2 ${estilo.caja} rounded-lg`}>
                              <Icono className={`h-4 w-4 ${estilo.color}`} />
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">{item.titulo}</p>
                              <p className="text-sm text-gray-600">
                                {item.descripcion}
                                {item.usuario ? ` · ${item.usuario}` : ''}
                              </p>
                            </div>
                            <span className="text-sm text-gray-500">{fechaRelativa(item.fecha)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users" etiqueta="Usuarios" className="space-y-6">
              <Card className="border-0 shadow-sm bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Gestión de Usuarios
                      </CardTitle>
                      <CardDescription>Administra usuarios, roles y permisos del sistema</CardDescription>
                    </div>
                    <Button 
                      className="bg-blue-600 hover:bg-blue-700"
                      onClick={() => abrirUsuario('crear')}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Crear Usuario
                    </Button>
                  </div>
                  <div className="flex items-center gap-4 mt-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Buscar usuarios por nombre, email o rol..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Button variant="outline">
                      <Filter className="h-4 w-4 mr-2" />
                      Filtros
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {usuariosQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando usuarios...
                    </div>
                  ) : usuariosQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-sm text-red-700">
                        {usuariosQuery.error?.message || 'No se pudieron cargar los usuarios.'}
                      </span>
                      <Button variant="outline" onClick={() => usuariosQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : usuarios.length === 0 ? (
                    <p className="text-sm text-gray-500">No se encontraron usuarios con los filtros actuales.</p>
                  ) : (
                    <div className="space-y-4">
                      {usuarios.map((user) => (
                        <div key={user.id} className="border rounded-lg p-6 hover:bg-gray-50 transition-colors">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 bg-blue-500 text-white rounded-full flex items-center justify-center font-semibold">
                                {user.iniciales || user.nombre.split(' ').map(n => n[0]).join('')}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold text-lg">{user.nombre}</h3>
                                  <Badge variant={user.activo ? "default" : "secondary"}>
                                    {user.activo ? "Activo" : "Inactivo"}
                                  </Badge>
                                  {user.bloqueado && (
                                    <Badge variant="outline" className="text-red-600 border-red-300">
                                      Bloqueado
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600">{user.email}</p>
                                <div className="flex items-center gap-4 mt-1">
                                  <span className="text-xs text-gray-500">Rol: {user.rol}</span>
                                  <span className="text-xs text-gray-500">Nivel: {user.nivel}</span>
                                  <span className="text-xs text-gray-500">Último acceso: {user.ultimoAcceso}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                  <LayoutGrid className="h-3.5 w-3.5 text-gray-400" />
                                  <span className="text-xs font-medium text-gray-600">Módulos:</span>
                                  <ChipsModulosUsuario usuarioId={user.id} />
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Ver detalle"
                                aria-label={`Ver detalle de ${user.nombre}`}
                                onClick={() => abrirUsuario('ver', user)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Ver contraseña"
                                aria-label={`Ver contraseña de ${user.nombre}`}
                                onClick={() => abrirContrasena(user)}
                              >
                                <KeyRound className="h-4 w-4 text-amber-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Módulos"
                                aria-label={`Editar módulos de ${user.nombre}`}
                                onClick={() => abrirModulosUsuario(user)}
                              >
                                <LayoutGrid className="h-4 w-4 text-blue-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Editar usuario"
                                aria-label={`Editar usuario ${user.nombre}`}
                                onClick={() => abrirUsuario('editar', user)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setDeleteTarget({ type: "user", id: user.id, name: user.nombre });
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={cambiarBloqueo.isPending}
                                onClick={() => handleCambiarBloqueo(user)}
                              >
                                {user.bloqueado ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!usuariosQuery.isLoading && !usuariosQuery.isError && usuarios.length > 0 && (
                    <div className="flex items-center justify-between pt-4 mt-4 border-t">
                      <span className="text-sm text-gray-500">
                        Mostrando {usuarios.length} de {totalUsuarios} usuarios
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          disabled={pagina <= 1}
                          onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
                        >
                          Anterior
                        </Button>
                        <span className="text-sm text-gray-600">Página {pagina} de {totalPaginas}</span>
                        <Button
                          variant="outline"
                          disabled={pagina >= totalPaginas}
                          onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))}
                        >
                          Siguiente
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Roles Tab */}
            <TabsContent value="roles" etiqueta="Roles y Niveles" className="space-y-6">
              <Card className="border-0 shadow-sm bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Crown className="h-5 w-5" />
                        Gestión de Roles y Niveles
                      </CardTitle>
                      <CardDescription>Configura roles, niveles de acceso y permisos del sistema</CardDescription>
                    </div>
                    <Button 
                      className="bg-purple-600 hover:bg-purple-700"
                      onClick={() => abrirRol('crear')}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Crear Rol
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {rolesQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando roles...
                    </div>
                  ) : rolesQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-sm text-red-700">
                        {rolesQuery.error?.message || 'No se pudieron cargar los roles.'}
                      </span>
                      <Button variant="outline" onClick={() => rolesQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : roles.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay roles configurados.</p>
                  ) : (
                    <div className="space-y-4">
                      {roles.map((role) => (
                        <div key={role.id} className="border rounded-lg p-6 hover:bg-gray-50 transition-colors">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-purple-100 rounded-lg">
                                <Crown className="h-5 w-5 text-purple-600" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold text-lg">{role.nombre}</h3>
                                  <Badge variant="outline">
                                    {role.nivelAccesoNombre ? `Nivel ${role.nivelAccesoNombre}` : `Nivel ${role.nivel}`}
                                  </Badge>
                                  <Badge variant={role.activo ? "default" : "secondary"}>
                                    {role.activo ? "Activo" : "Inactivo"}
                                  </Badge>
                                </div>
                                <p className="text-gray-600">{role.descripcion}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Módulos"
                                aria-label={`Editar módulos del rol ${role.nombre}`}
                                onClick={() => abrirModulosRol(role)}
                              >
                                <LayoutGrid className="h-4 w-4 text-blue-600" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => abrirRol('editar', role)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setDeleteTarget({ type: "role", id: role.id, name: role.nombre });
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </div>
                          <div>
                            <Label className="text-sm font-medium text-gray-700">Permisos asignados:</Label>
                            <div className="flex flex-wrap gap-2 mt-2">
                              <RolePermissionBadges rolId={role.id} />
                            </div>
                          </div>
                          <div className="mt-3">
                            <Label className="text-sm font-medium text-gray-700">Permisos sobre archivos:</Label>
                            <div className="flex flex-wrap gap-2 mt-2">
                              <ChipsPermisosArchivo permisos={role.permisosArchivo} />
                            </div>
                          </div>
                          <div className="mt-3">
                            <Label className="text-sm font-medium text-gray-700">Módulos del rol:</Label>
                            <div className="flex flex-wrap gap-2 mt-2">
                              <ChipsModulosRol rolId={role.id} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-0 shadow-sm bg-white">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <KeyRound className="h-5 w-5" />
                        Niveles de Acceso
                      </CardTitle>
                      <CardDescription>
                        Cada nivel limita los permisos sobre archivos que pueden tener sus roles y usuarios
                      </CardDescription>
                    </div>
                    <Button
                      className="bg-blue-600 hover:bg-blue-700 shrink-0"
                      onClick={abrirNuevoNivel}
                      aria-label="Crear nuevo nivel de acceso"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Nuevo Nivel de Acceso
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {nivelesQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando niveles...
                    </div>
                  ) : nivelesQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-sm text-red-700">
                        {nivelesQuery.error?.message || 'No se pudieron cargar los niveles.'}
                      </span>
                      <Button variant="outline" onClick={() => nivelesQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : niveles.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay niveles de acceso configurados.</p>
                  ) : (
                    <div className="space-y-3">
                      {niveles.map((nivel) => (
                        <div
                          key={idDeNivel(nivel)}
                          className="flex items-center justify-between gap-3 p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 rounded-lg">
                              <KeyRound className="h-4 w-4 text-blue-600" />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold">
                                  Nivel {pick(nivel, 'numeroNivel')} - {pick(nivel, 'nombre')}
                                </h3>
                                <Badge variant={pick(nivel, 'activo') === false ? 'secondary' : 'default'}>
                                  {pick(nivel, 'activo') === false ? 'Inactivo' : 'Activo'}
                                </Badge>
                              </div>
                              {pick(nivel, 'descripcion') && (
                                <p className="text-xs text-gray-500">{pick(nivel, 'descripcion')}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-xs font-medium text-gray-600">Permisos:</span>
                                <ChipsPermisosArchivo permisos={permisosArchivoDesde(nivel)} />
                              </div>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            className="h-9 px-3"
                            title="Editar permisos del nivel"
                            aria-label={`Editar permisos del nivel ${pick(nivel, 'nombre')}`}
                            onClick={() => abrirNivel(nivel)}
                          >
                            <Shield className="h-4 w-4 mr-2" />
                            Permisos
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* System Tab */}
            <TabsContent value="system" etiqueta="Configuraciones" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="border-0 shadow-sm bg-white">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <Server className="h-5 w-5" />
                        Estado del Sistema
                      </CardTitle>
                      <Button variant="ghost" size="icon" onClick={() => setEstadoDialog({ open: true, mode: 'crear', estado: null })}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {estadosQuery.isLoading ? (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando estados...
                      </div>
                    ) : estadosQuery.isError ? (
                      <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                        <span className="text-sm text-red-700">
                          {estadosQuery.error?.message || 'No se pudieron cargar los estados.'}
                        </span>
                        <Button variant="outline" onClick={() => estadosQuery.refetch()}>
                          Reintentar
                        </Button>
                      </div>
                    ) : estados.length === 0 ? (
                      <p className="text-sm text-gray-500">No hay servicios monitoreados.</p>
                    ) : (
                      estados.map((estado) => {
                        const estilo = estadoVisual(estado.estado);
                        const Icono = estilo.icono;
                        return (
                          <div key={estado.id} className={`flex items-center justify-between p-3 ${estilo.fondo} rounded-lg`}>
                            <div className="flex items-center gap-3">
                              <Icono className={`h-5 w-5 ${estilo.color}`} />
                              <div>
                                <span className="font-medium">{estado.nombreServicio}</span>
                                {estado.descripcion && (
                                  <p className="text-xs text-gray-600">{estado.descripcion}</p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge className={estilo.badge}>{capitalizar(estado.estado)}</Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setEstadoDialog({ open: true, mode: 'editar', estado })}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setDeleteTarget({ type: 'estado', id: estado.id, name: estado.nombreServicio })}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm bg-white">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Cpu className="h-5 w-5" />
                      Recursos del Sistema
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {panelQuery.isLoading ? (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando recursos...
                      </div>
                    ) : panelQuery.isError ? (
                      <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                        <span className="text-sm text-red-700">
                          {panelQuery.error?.message || 'No se pudieron cargar los recursos.'}
                        </span>
                        <Button variant="outline" onClick={() => panelQuery.refetch()}>
                          Reintentar
                        </Button>
                      </div>
                    ) : !recursos ? (
                      <p className="text-sm text-gray-500">No hay registro de recursos del servidor.</p>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>CPU</span>
                            <span>{Math.round(recursos.cpu)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(0, recursos.cpu))}%` }}></div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Memoria RAM</span>
                            <span>{Math.round(recursos.memoria)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-green-600 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(0, recursos.memoria))}%` }}></div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Almacenamiento</span>
                            <span>{Math.round(recursos.almacenamiento)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-purple-600 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(0, recursos.almacenamiento))}%` }}></div>
                          </div>
                        </div>
                        {recursos.fechaRegistro && recursos.fechaRegistro !== '—' && (
                          <p className="text-xs text-gray-500">Registro: {recursos.fechaRegistro}</p>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="border-0 shadow-sm bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      Configuraciones del Sistema
                    </CardTitle>
                    <Button variant="ghost" size="icon" onClick={() => setConfigDialog({ open: true, mode: 'crear', config: null })}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {configuracionesQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando configuraciones...
                    </div>
                  ) : configuracionesQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                      <span className="text-sm text-red-700">
                        {configuracionesQuery.error?.message || 'No se pudieron cargar las configuraciones.'}
                      </span>
                      <Button variant="outline" onClick={() => configuracionesQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : configuraciones.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay configuraciones registradas.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {configuraciones.map((config) => (
                        <div key={config.clave} className="flex items-center justify-between gap-2">
                          <Label htmlFor={`config-${config.clave}`} className="pr-2">
                            {config.descripcion || config.clave}
                          </Label>
                          <div className="flex items-center gap-1">
                            {esConfiguracionBooleana(config) ? (
                              <Switch
                                id={`config-${config.clave}`}
                                checked={esVerdadero(config.valor)}
                                disabled={actualizarConfiguracion.isPending}
                                onChange={(evento) => handleAlternarConfiguracion(config, evento.target.checked)}
                              />
                            ) : (
                              <>
                                <Badge variant="secondary" className="text-xs">{String(config.valor ?? '')}</Badge>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => setConfigDialog({ open: true, mode: 'editar', config })}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => setDeleteTarget({ type: 'configuracion', id: config.clave, name: config.clave })}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Delete Confirmation Dialog */}
          <Dialog open={Boolean(deleteTarget)} onOpenChange={(abierto) => { if (!abierto) setDeleteTarget(null); }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                  Confirmar Eliminación
                </DialogTitle>
                <DialogDescription>
                  {deleteTarget && (
                    <>
                      ¿Estás seguro de que deseas eliminar {ETIQUETAS_ELIMINACION[deleteTarget.type]}{" "}
                      <strong>{deleteTarget.name}</strong>? Esta acción no se puede deshacer.
                    </>
                  )}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={eliminando}>
                  Cancelar
                </Button>
                <Button 
                  className="bg-red-600 hover:bg-red-700 text-white"
                  onClick={handleDeleteConfirm}
                  disabled={eliminando}
                >
                  {eliminando ? 'Eliminando…' : 'Eliminar'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* User Dialog (crear / editar / ver) */}
          <Dialog open={userDialog.open} onOpenChange={(abierto) => { if (!abierto) cerrarUsuario(); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{tituloUsuario}</DialogTitle>
                <DialogDescription>{descripcionUsuario}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nombre">Nombre Completo</Label>
                    <Input
                      id="nombre"
                      placeholder="Ej: Juan Pérez García"
                      value={userForm.nombreCompleto}
                      onChange={(e) => setCampoUsuario('nombreCompleto', e.target.value)}
                      disabled={soloLectura || guardandoUsuario}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Correo Electrónico</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="juan.perez@findrive.com"
                      value={userForm.correoElectronico}
                      onChange={(e) => setCampoUsuario('correoElectronico', e.target.value)}
                      disabled={soloLectura || guardandoUsuario}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nombreUsuario">Nombre de Usuario</Label>
                    <Input
                      id="nombreUsuario"
                      placeholder="juan.perez"
                      value={userForm.nombreUsuario}
                      onChange={(e) => setCampoUsuario('nombreUsuario', e.target.value)}
                      disabled={soloLectura || guardandoUsuario}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telefono">Teléfono (opcional)</Label>
                    <Input
                      id="telefono"
                      placeholder="55 1234 5678"
                      value={userForm.telefono}
                      onChange={(e) => setCampoUsuario('telefono', e.target.value)}
                      disabled={soloLectura || guardandoUsuario}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="rol">Rol del Usuario</Label>
                    {soloLectura ? (
                      <div>
                        <Badge variant="outline">{userDialog.usuario?.rol || 'Sin rol'}</Badge>
                      </div>
                    ) : rolesQuery.isLoading ? (
                      <div className="flex h-10 items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando roles...
                      </div>
                    ) : rolesQuery.isError ? (
                      <button type="button" onClick={() => rolesQuery.refetch()} className="text-sm text-red-600 underline text-left">
                        No se pudieron cargar los roles. Reintentar
                      </button>
                    ) : (
                      <Select value={userForm.rolId} onValueChange={(valor) => setCampoUsuario('rolId', valor)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona un rol" />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map((rol) => (
                            <SelectItem key={rol.id} value={String(rol.id)}>{rol.nombre}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nivel">Nivel de Acceso</Label>
                    {soloLectura ? (
                      <div>
                        <Badge variant="outline">{userDialog.usuario?.nivel || 'Sin nivel'}</Badge>
                      </div>
                    ) : nivelesQuery.isLoading ? (
                      <div className="flex h-10 items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando niveles...
                      </div>
                    ) : nivelesQuery.isError ? (
                      <button type="button" onClick={() => nivelesQuery.refetch()} className="text-sm text-red-600 underline text-left">
                        No se pudieron cargar los niveles. Reintentar
                      </button>
                    ) : (
                      <Select value={userForm.nivelAccesoId} onValueChange={(valor) => setCampoUsuario('nivelAccesoId', valor)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona el nivel" />
                        </SelectTrigger>
                        <SelectContent>
                          {niveles.map((nivel) => (
                            <SelectItem key={pick(nivel, 'id_Nivel', 'idNivel', 'id')} value={String(pick(nivel, 'id_Nivel', 'idNivel', 'id'))}>
                              Nivel {pick(nivel, 'numeroNivel')} - {pick(nivel, 'nombre')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {userForm.nivelAccesoId && (
                      <p className="text-xs text-gray-500">
                        {etiquetasNivelSeleccionado.length > 0
                          ? `Permite: ${etiquetasNivelSeleccionado.join(', ')}`
                          : 'Este nivel no otorga permisos sobre archivos.'}
                      </p>
                    )}
                  </div>
                </div>
                {userDialog.mode === 'crear' && (
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-blue-600" />
                      Contraseña
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        { valor: 'automatica', titulo: 'Generar automáticamente', ayuda: 'El sistema crea una contraseña temporal segura.' },
                        { valor: 'manual', titulo: 'Definir manualmente', ayuda: 'Tú eliges la contraseña inicial del usuario.' },
                      ].map((opcion) => {
                        const seleccionada = (userForm.contrasenaModo || 'automatica') === opcion.valor;
                        return (
                          <label
                            key={opcion.valor}
                            htmlFor={`contrasenaModo-${opcion.valor}`}
                            className={`flex items-start gap-2 p-3 border rounded-lg cursor-pointer transition-colors ${
                              seleccionada ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white hover:bg-gray-50'
                            }`}
                          >
                            <input
                              type="radio"
                              id={`contrasenaModo-${opcion.valor}`}
                              name="contrasenaModo"
                              className="mt-1"
                              value={opcion.valor}
                              checked={seleccionada}
                              disabled={guardandoUsuario}
                              onChange={() => setCampoUsuario('contrasenaModo', opcion.valor)}
                            />
                            <span>
                              <span className="block text-sm font-medium">{opcion.titulo}</span>
                              <span className="block text-xs text-gray-500">{opcion.ayuda}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {userForm.contrasenaModo === 'manual' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="space-y-2">
                          <Label htmlFor="contrasenaUsuario">Contraseña</Label>
                          <CampoSeguro
                            id="contrasenaUsuario"
                            placeholder="Mínimo 10 caracteres"
                            valor={userForm.contrasena}
                            onChange={(v) => setCampoUsuario('contrasena', v)}
                            disabled={guardandoUsuario}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="confirmacionContrasena">Confirmar contraseña</Label>
                          <CampoSeguro
                            id="confirmacionContrasena"
                            placeholder="Repite la contraseña"
                            valor={userForm.confirmacionContrasena}
                            onChange={(v) => setCampoUsuario('confirmacionContrasena', v)}
                            disabled={guardandoUsuario}
                          />
                        </div>
                        <p className="text-xs text-gray-500 sm:col-span-2">
                          Debe incluir al menos 10 caracteres, una mayúscula, una minúscula, un número y un símbolo.
                        </p>
                      </div>
                    )}
                  </div>
                )}
                {userDialog.mode === 'editar' && (
                  <div className="space-y-2 rounded-lg border border-gray-200 p-4">
                    <Label className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-amber-600" />
                      Cambiar contraseña
                    </Label>
                    <p className="text-xs text-gray-500">
                      Opcional: si no eliges nada, la contraseña actual se conserva.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { valor: 'sin_cambio', titulo: 'No cambiar' },
                        { valor: 'automatica', titulo: 'Generar automáticamente' },
                        { valor: 'manual', titulo: 'Definir manualmente' },
                      ].map((opcion) => {
                        const seleccionada = contrasenaEdicion.modo === opcion.valor;
                        return (
                          <label
                            key={opcion.valor}
                            htmlFor={`editarContrasenaModo-${opcion.valor}`}
                            className={`flex items-center gap-2 p-3 border rounded-lg cursor-pointer transition-colors ${
                              seleccionada ? 'border-amber-500 bg-amber-50' : 'border-gray-300 bg-white hover:bg-gray-50'
                            }`}
                          >
                            <input
                              type="radio"
                              id={`editarContrasenaModo-${opcion.valor}`}
                              name="editarContrasenaModo"
                              value={opcion.valor}
                              checked={seleccionada}
                              disabled={guardandoUsuario}
                              onChange={() =>
                                setContrasenaEdicion((actual) => ({ ...actual, modo: opcion.valor }))
                              }
                            />
                            <span className="text-sm font-medium">{opcion.titulo}</span>
                          </label>
                        );
                      })}
                    </div>
                    {contrasenaEdicion.modo === 'automatica' && (
                      <p className="text-xs text-gray-600">
                        Al guardar se generará una contraseña temporal segura y se mostrará una sola vez.
                      </p>
                    )}
                    {contrasenaEdicion.modo === 'manual' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="space-y-2">
                          <Label htmlFor="contrasenaEditar">Nueva contraseña</Label>
                          <CampoSeguro
                            id="contrasenaEditar"
                            placeholder="Mínimo 10 caracteres"
                            valor={contrasenaEdicion.contrasena}
                            onChange={(v) => setContrasenaEdicion((actual) => ({ ...actual, contrasena: v }))}
                            disabled={guardandoUsuario}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="confirmacionContrasenaEditar">Confirmar contraseña</Label>
                          <CampoSeguro
                            id="confirmacionContrasenaEditar"
                            placeholder="Repite la contraseña"
                            valor={contrasenaEdicion.confirmacion}
                            onChange={(v) => setContrasenaEdicion((actual) => ({ ...actual, confirmacion: v }))}
                            disabled={guardandoUsuario}
                          />
                        </div>
                        <p className="text-xs text-gray-500 sm:col-span-2">
                          Debe incluir al menos 10 caracteres, una mayúscula, una minúscula, un número y un símbolo.
                        </p>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abrirContrasena(userDialog.usuario)}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      Ver contraseña actual
                    </Button>
                  </div>
                )}
                {soloLectura && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-4">
                    <div>
                      <p className="text-sm font-medium flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-amber-600" />
                        Contraseña
                      </p>
                      <p className="text-xs text-gray-500">
                        Se guarda cifrada; el ojito la muestra enmascarada y permite revelarla.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => abrirContrasena(userDialog.usuario)}>
                      <Eye className="h-4 w-4 mr-2" />
                      Ver contraseña
                    </Button>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Permisos del Usuario</Label>
                  <div className="max-h-48 overflow-y-auto p-4 border rounded-lg bg-gray-50">
                    {catalogoUsuarioQuery.isLoading || (userDialog.mode !== 'crear' && permisosUsuarioQuery.isLoading) ? (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando permisos...
                      </div>
                    ) : catalogoUsuarioQuery.isError || permisosUsuarioQuery.isError ? (
                      <button
                        type="button"
                        onClick={() => {
                          catalogoUsuarioQuery.refetch();
                          if (userDialog.mode !== 'crear') permisosUsuarioQuery.refetch();
                        }}
                        className="text-sm text-red-600 underline"
                      >
                        No se pudieron cargar los permisos. Reintentar
                      </button>
                    ) : catalogoUsuario.length === 0 ? (
                      <p className="text-sm text-gray-500">No hay permisos configurados en el catálogo.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {catalogoUsuario.map((permission) => (
                          <div key={permission.id} className="flex items-start space-x-2">
                            <input
                              type="checkbox"
                              id={`permiso-${permission.id}`}
                              className="rounded mt-0.5 flex-shrink-0"
                              checked={permisosSeleccionados.includes(permission.id)}
                              disabled={soloLectura}
                              onChange={(e) => alternarPermisoUsuario(permission.id, e.target.checked)}
                            />
                            <Label htmlFor={`permiso-${permission.id}`} className="text-sm cursor-pointer">
                              <span className="font-medium">{permission.nombre}</span>
                              <span className="text-gray-500 ml-1">({permission.categoria})</span>
                            </Label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {/* Los módulos se definen una sola vez, en el rol. Aquí solo se
                    muestra lo que hereda y, si hace falta, se personaliza. */}
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">Módulos con acceso</p>
                      <p className="text-xs text-gray-600">
                        Se toman del rol seleccionado, así no se capturan dos veces.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        id="modulosPropios"
                        checked={modulosPropiosUsuario}
                        onChange={(e) => setModulosPropiosUsuario(e.target.checked)}
                        disabled={soloLectura}
                      />
                      <Label htmlFor="modulosPropios" className="text-xs text-gray-700 whitespace-nowrap">
                        Personalizar
                      </Label>
                    </div>
                  </div>

                  {modulosPropiosUsuario ? (
                    <SelectorModulos
                      titulo="Módulos propios del usuario"
                      ayuda="Al guardar, estos módulos reemplazan a los del rol para este usuario."
                      catalogo={catalogoModulos}
                      seleccionados={modulosSeleccionados}
                      onCambiar={setModulosSeleccionados}
                      deshabilitado={soloLectura}
                      cargando={cargandoModulosUsuario}
                      error={Boolean(userDialog.mode !== 'crear' && modulosUsuarioQuery.isError)}
                      onReintentar={() => modulosUsuarioQuery.refetch()}
                      idPrefijo="modulo-usuario"
                      notaVacio="Sin módulos propios: el usuario heredará los módulos de su rol."
                    />
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        const clavesRol = normalizarClavesModulos(modulosRolSeleccionadoQuery.data);
                        if (!userForm.rolId) {
                          return <span className="text-xs text-amber-600">Elige un rol para ver sus módulos.</span>;
                        }
                        if (modulosRolSeleccionadoQuery.isLoading) {
                          return <span className="text-xs text-gray-500">Cargando módulos del rol...</span>;
                        }
                        if (clavesRol.length === 0) {
                          return (
                            <span className="text-xs text-amber-600">
                              Este rol aún no tiene módulos. Configúralos en la sección de roles.
                            </span>
                          );
                        }
                        return clavesRol.map((clave) => (
                          <span
                            key={clave}
                            className="inline-flex items-center rounded-full bg-white border border-gray-200 px-2 py-0.5 text-xs text-gray-700"
                          >
                            {catalogoModulos.find((modulo) => modulo.clave === clave)?.nombre || clave}
                          </span>
                        ));
                      })()}
                    </div>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {userDialog.mode === 'crear' ? (
                    <>
                      <Switch
                        id="usuarioActivo"
                        checked={userForm.activo}
                        onChange={(e) => setCampoUsuario('activo', e.target.checked)}
                      />
                      <Label htmlFor="usuarioActivo">Usuario activo</Label>
                    </>
                  ) : (
                    <>
                      <Badge variant={userForm.activo ? 'default' : 'secondary'}>
                        {userForm.activo ? 'Usuario activo' : 'Usuario inactivo'}
                      </Badge>
                      <span className="text-xs text-gray-500">El bloqueo se gestiona desde la lista de usuarios.</span>
                    </>
                  )}
                </div>
              </div>
              <DialogFooter>
                {soloLectura ? (
                  <Button variant="outline" onClick={cerrarUsuario}>
                    Cerrar
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" onClick={cerrarUsuario} disabled={guardandoUsuario}>
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleGuardarUsuario}
                      disabled={guardandoUsuario || cargandoPermisosUsuario || cargandoModulosUsuario}
                    >
                      {guardandoUsuario ? 'Guardando…' : userDialog.mode === 'crear' ? 'Crear Usuario' : 'Guardar Cambios'}
                    </Button>
                  </>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Alta confirmada: resumen del usuario creado y su contraseña temporal (una sola vez) */}
          <Dialog open={Boolean(usuarioCreado)} onOpenChange={(abierto) => { if (!abierto) setUsuarioCreado(null); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Usuario creado correctamente
                </DialogTitle>
                <DialogDescription>
                  Revisa el resumen y entrega la contraseña temporal por un canal seguro: no volverá a mostrarse.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Nombre completo</p>
                    <p className="text-sm font-medium break-words">{usuarioCreado?.nombreCompleto}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Nombre de usuario</p>
                    <p className="text-sm font-medium break-words">{usuarioCreado?.nombreUsuario}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Correo electrónico</p>
                    <p className="text-sm font-medium break-words">{usuarioCreado?.correoElectronico}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Rol</p>
                    <p className="text-sm font-medium">{usuarioCreado?.rol}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg sm:col-span-2">
                    <p className="text-xs text-gray-500">Nivel de acceso</p>
                    <p className="text-sm font-medium">{usuarioCreado?.nivel}</p>
                  </div>
                </div>
                <div className="p-3 bg-gray-50 border rounded-lg">
                  <p className="text-xs text-gray-500 mb-2">Módulos asignados</p>
                  <div className="flex flex-wrap gap-2">
                    {usuarioCreado?.modulos?.length ? (
                      usuarioCreado.modulos.map((modulo) => (
                        <span
                          key={modulo}
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800"
                        >
                          {modulo}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-amber-700">
                        Sin módulos propios: hereda los módulos de su rol.
                      </span>
                    )}
                  </div>
                  {usuarioCreado?.heredaModulos && usuarioCreado?.modulos?.length > 0 && (
                    <p className="text-xs text-amber-700 mt-2">
                      Módulos heredados del rol: se ajustan automáticamente si cambian los del rol.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                    <KeyRound className="h-3.5 w-3.5" />
                    {usuarioCreado?.contrasenaManual
                      ? 'Contraseña definida por ti'
                      : 'Contraseña generada por el sistema'}
                  </p>
                  <div className="flex items-center justify-between gap-3 p-4 bg-gray-50 border rounded-lg">
                    <code className="text-lg font-mono break-all">{usuarioCreado?.contrasena}</code>
                    <Button variant="outline" onClick={copiarContrasena}>
                      <Copy className="h-4 w-4 mr-2" />
                      Copiar
                    </Button>
                  </div>
                </div>
                {usuarioCreado?.mensaje && <p className="text-sm text-gray-600">{usuarioCreado.mensaje}</p>}
              </div>
              <DialogFooter>
                <Button onClick={() => setUsuarioCreado(null)}>Entendido</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Ver contraseña: copia cifrada que se revela con el ojito */}
          <Dialog open={contrasenaDialog.open} onOpenChange={(abierto) => { if (!abierto) cerrarContrasena(); }}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-amber-600" />
                  Contraseña de {contrasenaDialog.usuario?.nombre || 'usuario'}
                </DialogTitle>
                <DialogDescription>
                  Es la última contraseña asignada desde el panel. Se guarda cifrada y solo un administrador puede consultarla.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                {contrasenaDialog.cargando ? (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Consultando la contraseña...
                  </div>
                ) : contrasenaDialog.contrasena ? (
                  <div className="flex items-center justify-between gap-3 p-4 bg-gray-50 border rounded-lg">
                    <code
                      className="text-lg font-mono break-all"
                      data-testid="contrasena-revelada"
                    >
                      {contrasenaDialog.visible ? contrasenaDialog.contrasena : '•'.repeat(12)}
                    </code>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title={contrasenaDialog.visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-label={contrasenaDialog.visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-pressed={contrasenaDialog.visible}
                        onClick={alternarContrasenaVisible}
                      >
                        {contrasenaDialog.visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button variant="outline" size="sm" onClick={copiarContrasenaDialogo}>
                        <Copy className="h-4 w-4 mr-2" />
                        Copiar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">
                    {contrasenaDialog.mensaje || 'Este usuario no tiene una contraseña registrada desde el panel.'}
                  </p>
                )}
                {contrasenaDialog.mensaje && contrasenaDialog.contrasena && (
                  <p className="text-xs text-gray-500">{contrasenaDialog.mensaje}</p>
                )}
                <p className="text-xs text-amber-700">
                  Compártela por un canal seguro y pide al usuario cambiarla al iniciar sesión.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={cerrarContrasena}>Cerrar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Create/Edit Role Dialog */}
          <Dialog open={roleDialog.open} onOpenChange={(abierto) => { if (!abierto) cerrarRol(); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{roleDialog.mode === 'crear' ? 'Crear Nuevo Rol' : 'Editar Rol'}</DialogTitle>
                <DialogDescription>
                  {roleDialog.mode === 'crear'
                    ? 'Define un nuevo rol con sus permisos y nivel de acceso correspondiente'
                    : 'Actualiza los datos del rol y su lista de permisos de módulo'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nombreRol">Nombre del Rol</Label>
                    <Input
                      id="nombreRol"
                      placeholder="Ej: Analista Financiero"
                      value={roleForm.nombre}
                      onChange={(e) => setCampoRol('nombre', e.target.value)}
                      disabled={guardarRol.isPending}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nivelRol">Nivel de Acceso</Label>
                    {nivelesQuery.isLoading ? (
                      <div className="flex h-10 items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Cargando niveles...
                      </div>
                    ) : nivelesQuery.isError ? (
                      <button type="button" onClick={() => nivelesQuery.refetch()} className="text-sm text-red-600 underline text-left">
                        No se pudieron cargar los niveles. Reintentar
                      </button>
                    ) : (
                      <Select value={roleForm.nivelAccesoId} onValueChange={(valor) => setCampoRol('nivelAccesoId', valor)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona el nivel" />
                        </SelectTrigger>
                        <SelectContent>
                          {niveles.map((nivel) => (
                            <SelectItem key={pick(nivel, 'id_Nivel', 'idNivel', 'id')} value={String(pick(nivel, 'id_Nivel', 'idNivel', 'id'))}>
                              Nivel {pick(nivel, 'numeroNivel')} - {pick(nivel, 'nombre')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descripcionRol">Descripción</Label>
                  <Textarea
                    id="descripcionRol"
                    placeholder="Describe las responsabilidades y alcance de este rol..."
                    value={roleForm.descripcion}
                    onChange={(e) => setCampoRol('descripcion', e.target.value)}
                    disabled={guardarRol.isPending}
                  />
                </div>
                <SeccionPermisosArchivo
                  idPrefijo="rol-permiso-archivo"
                  permisos={roleForm.permisos}
                  onCambiar={alternarPermisoArchivoRol}
                  deshabilitado={guardarRol.isPending}
                />
                <SelectorModulos
                  titulo="Módulos del Rol"
                  ayuda="Los usuarios de este rol heredarán estos módulos (salvo que tengan módulos propios)."
                  catalogo={catalogoModulos}
                  seleccionados={modulosRolSeleccionados}
                  onCambiar={setModulosRolSeleccionados}
                  cargando={cargandoModulosRol}
                  error={Boolean(roleDialog.mode === 'editar' && modulosRolQuery.isError)}
                  onReintentar={() => modulosRolQuery.refetch()}
                  idPrefijo="modulo-rol"
                  notaVacio="Sin módulos: los usuarios de este rol no verán ningún módulo del menú."
                />
                <div className="flex items-center space-x-2">
                  {roleDialog.mode === 'crear' ? (
                    <>
                      <Switch
                        id="rolActivo"
                        checked={roleForm.activo}
                        onChange={(e) => setCampoRol('activo', e.target.checked)}
                      />
                      <Label htmlFor="rolActivo">Rol activo</Label>
                    </>
                  ) : (
                    <Badge variant={roleForm.activo ? 'default' : 'secondary'}>
                      {roleForm.activo ? 'Rol activo' : 'Rol inactivo'}
                    </Badge>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={cerrarRol} disabled={guardarRol.isPending}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleGuardarRol}
                  disabled={guardarRol.isPending || cargandoPermisosRol || cargandoModulosRol}
                >
                  {guardarRol.isPending ? 'Guardando…' : roleDialog.mode === 'crear' ? 'Crear Rol' : 'Guardar Cambios'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Rol creado: resumen con módulos heredables y total de permisos */}
          <Dialog open={Boolean(rolCreado)} onOpenChange={(abierto) => { if (!abierto) setRolCreado(null); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Rol creado correctamente
                </DialogTitle>
                <DialogDescription>
                  Los usuarios de este rol heredarán sus módulos mientras no tengan módulos propios.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Nombre del rol</p>
                    <p className="text-sm font-medium break-words">{rolCreado?.nombre}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Nivel de acceso</p>
                    <p className="text-sm font-medium">{rolCreado?.nivel}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Descripción</p>
                    <p className="text-sm font-medium break-words">{rolCreado?.descripcion || 'Sin descripción'}</p>
                  </div>
                  <div className="p-3 bg-gray-50 border rounded-lg">
                    <p className="text-xs text-gray-500">Permisos de recurso</p>

                  </div>
                </div>
                <div className="p-3 bg-gray-50 border rounded-lg">
                  <p className="text-xs text-gray-500 mb-2">Permisos sobre archivos</p>
                  <ChipsPermisosArchivo permisos={rolCreado?.permisosArchivo} vacio="Sin permisos sobre archivos" />
                </div>
                <div className="p-3 bg-gray-50 border rounded-lg">
                  <p className="text-xs text-gray-500 mb-2">Módulos del rol</p>
                  <div className="flex flex-wrap gap-2">
                    {rolCreado?.modulos?.length ? (
                      rolCreado.modulos.map((modulo) => (
                        <span
                          key={modulo}
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800"
                        >
                          {modulo}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-amber-700">Sin módulos: el rol no otorga acceso al menú.</span>
                    )}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => setRolCreado(null)}>Entendido</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Módulos de un usuario desde su fila de la lista */}
          <Dialog
            open={modulosUsuarioDialog.open}
            onOpenChange={(abierto) => { if (!abierto) cerrarModulosUsuario(); }}
          >
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <LayoutGrid className="h-5 w-5 text-blue-600" />
                  Módulos de {modulosUsuarioDialog.usuario?.nombre || 'usuario'}
                </DialogTitle>
                <DialogDescription>
                  {modulosUsuarioDialog.usuario?.email
                    ? `Rol: ${modulosUsuarioDialog.usuario.rol} · ${modulosUsuarioDialog.usuario.email}`
                    : `Rol: ${modulosUsuarioDialog.usuario?.rol || 'Sin rol'}`}
                </DialogDescription>
              </DialogHeader>
              <div className="py-2">
                <SelectorModulos
                  titulo="Módulos con acceso"
                  ayuda="El usuario solo verá estos módulos en el menú. Si no eliges ninguno, hereda los módulos de su rol."
                  catalogo={catalogoModulos}
                  seleccionados={modulosUsuarioForm}
                  onCambiar={setModulosUsuarioForm}
                  cargando={modulosDialogQuery.isLoading}
                  error={modulosDialogQuery.isError}
                  onReintentar={() => modulosDialogQuery.refetch()}
                  idPrefijo="fila-modulo-usuario"
                  notaVacio="Sin módulos propios: el usuario heredará los módulos de su rol."
                />
                {modulosDialogQuery.data?.heredado && (
                  <p className="text-xs text-amber-700 mt-2">
                    Ahora mismo hereda los módulos de su rol. Al guardar, los módulos marcados quedarán como propios.
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={cerrarModulosUsuario} disabled={guardarModulosUsuario.isPending}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleGuardarModulosUsuario}
                  disabled={guardarModulosUsuario.isPending || modulosDialogQuery.isLoading}
                >
                  {guardarModulosUsuario.isPending ? 'Guardando…' : 'Guardar módulos'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Módulos de un rol desde su fila de la lista */}
          <Dialog
            open={modulosRolDialog.open}
            onOpenChange={(abierto) => { if (!abierto) cerrarModulosRol(); }}
          >
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <LayoutGrid className="h-5 w-5 text-blue-600" />
                  Módulos del rol {modulosRolDialog.rol?.nombre || ''}
                </DialogTitle>
                <DialogDescription>
                  Los usuarios de este rol heredarán estos módulos (salvo que tengan módulos propios).
                </DialogDescription>
              </DialogHeader>
              <div className="py-2">
                <SelectorModulos
                  titulo="Módulos del Rol"
                  ayuda="Los usuarios de este rol heredarán estos módulos (salvo que tengan módulos propios)."
                  catalogo={catalogoModulos}
                  seleccionados={modulosRolForm}
                  onCambiar={setModulosRolForm}
                  cargando={modulosRolDialogQuery.isLoading}
                  error={modulosRolDialogQuery.isError}
                  onReintentar={() => modulosRolDialogQuery.refetch()}
                  idPrefijo="fila-modulo-rol"
                  notaVacio="Sin módulos: los usuarios de este rol no verán ningún módulo del menú."
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={cerrarModulosRol} disabled={guardarModulosRol.isPending}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleGuardarModulosRol}
                  disabled={guardarModulosRol.isPending || modulosRolDialogQuery.isLoading}
                >
                  {guardarModulosRol.isPending ? 'Guardando…' : 'Guardar módulos'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Permisos sobre archivos de un nivel de acceso (PUT /api/NivelesAcesso/{id}) */}
          <Dialog open={nivelDialog.open} onOpenChange={(abierto) => { if (!abierto) cerrarNivel(); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-blue-600" />
                  Permisos del nivel {nivelDialog.nivel ? pick(nivelDialog.nivel, 'numeroNivel') : ''}
                  {nivelDialog.nivel ? ` - ${pick(nivelDialog.nivel, 'nombre') || ''}` : ''}
                </DialogTitle>
                <DialogDescription>
                  Estos permisos limitan lo que los roles de este nivel pueden conceder sobre archivos y carpetas.
                </DialogDescription>
              </DialogHeader>
              <div className="py-2">
                <SeccionPermisosArchivo
                  idPrefijo="nivel-permiso-archivo"
                  permisos={nivelPermisosForm}
                  onCambiar={alternarPermisoArchivoNivel}
                  deshabilitado={guardarPermisosNivel.isPending}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={cerrarNivel} disabled={guardarPermisosNivel.isPending}>
                  Cancelar
                </Button>
                <Button onClick={handleGuardarPermisosNivel} disabled={guardarPermisosNivel.isPending}>
                  {guardarPermisosNivel.isPending ? 'Guardando…' : 'Guardar permisos'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Nuevo nivel de acceso (POST /api/NivelesAcesso) */}
          <Dialog open={nivelCrearDialog} onOpenChange={(abierto) => { if (!abierto) cerrarNuevoNivel(); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-blue-600" />
                  Nuevo Nivel de Acceso
                </DialogTitle>
                <DialogDescription>
                  Crea un nivel con sus permisos sobre archivos. Al guardarlo aparece en los desplegables de usuarios y roles.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="nivelNombre">Nombre del nivel *</Label>
                    <Input
                      id="nivelNombre"
                      placeholder="Ej: Auditor externo"
                      value={nivelCrearForm.nombre}
                      onChange={(e) => setNivelCrearForm((actual) => ({ ...actual, nombre: e.target.value }))}
                      disabled={crearNivel.isPending}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nivelNumero">Número *</Label>
                    <Input
                      id="nivelNumero"
                      type="number"
                      min="1"
                      step="1"
                      value={nivelCrearForm.numeroNivel}
                      onChange={(e) => setNivelCrearForm((actual) => ({ ...actual, numeroNivel: e.target.value }))}
                      disabled={crearNivel.isPending}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nivelDescripcion">Descripción</Label>
                  <Textarea
                    id="nivelDescripcion"
                    placeholder="Para qué sirve este nivel..."
                    value={nivelCrearForm.descripcion}
                    onChange={(e) => setNivelCrearForm((actual) => ({ ...actual, descripcion: e.target.value }))}
                    disabled={crearNivel.isPending}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Permisos sobre archivos</Label>
                  <SeccionPermisosArchivo
                    idPrefijo="nivel-nuevo-permiso-archivo"
                    permisos={nivelCrearForm.permisos}
                    onCambiar={alternarPermisoArchivoNivelNuevo}
                    deshabilitado={crearNivel.isPending}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={cerrarNuevoNivel} disabled={crearNivel.isPending}>
                  Cancelar
                </Button>
                <Button onClick={handleCrearNivel} disabled={crearNivel.isPending}>
                  {crearNivel.isPending ? 'Creando…' : 'Crear nivel'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Create/Edit System Status Dialog */}
          <Dialog open={estadoDialog.open} onOpenChange={(abierto) => { if (!abierto) setEstadoDialog({ open: false, mode: 'crear', estado: null }); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{estadoDialog.mode === 'crear' ? 'Registrar Servicio' : 'Editar Estado del Servicio'}</DialogTitle>
                <DialogDescription>
                  {estadoDialog.mode === 'crear'
                    ? 'Agrega un servicio al monitoreo del panel de control'
                    : 'Actualiza el estado del servicio monitoreado'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="nombreServicio">Nombre del Servicio</Label>
                    <Input
                      id="nombreServicio"
                      placeholder="Ej: API FinDrive"
                      value={estadoForm.nombreServicio}
                      onChange={(e) => setEstadoForm((actual) => ({ ...actual, nombreServicio: e.target.value }))}
                      disabled={guardarEstado.isPending}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="estadoServicio">Estado</Label>
                    <Select
                      value={estadoForm.estado}
                      onValueChange={(valor) => setEstadoForm((actual) => ({ ...actual, estado: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona el estado" />
                      </SelectTrigger>
                      <SelectContent>
                        {ESTADOS_PERMITIDOS.map((estado) => (
                          <SelectItem key={estado} value={estado}>{capitalizar(estado)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="descripcionEstado">Descripción</Label>
                  <Textarea
                    id="descripcionEstado"
                    placeholder="Describe el servicio monitoreado..."
                    value={estadoForm.descripcion}
                    onChange={(e) => setEstadoForm((actual) => ({ ...actual, descripcion: e.target.value }))}
                    disabled={guardarEstado.isPending}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEstadoDialog({ open: false, mode: 'crear', estado: null })} disabled={guardarEstado.isPending}>
                  Cancelar
                </Button>
                <Button onClick={handleGuardarEstado} disabled={guardarEstado.isPending}>
                  {guardarEstado.isPending ? 'Guardando…' : estadoDialog.mode === 'crear' ? 'Registrar Servicio' : 'Guardar Cambios'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Create/Edit Configuration Dialog */}
          <Dialog open={configDialog.open} onOpenChange={(abierto) => { if (!abierto) setConfigDialog({ open: false, mode: 'crear', config: null }); }}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{configDialog.mode === 'crear' ? 'Nueva Configuración' : 'Editar Configuración'}</DialogTitle>
                <DialogDescription>
                  {configDialog.mode === 'crear'
                    ? 'Registra una nueva clave de configuración del sistema'
                    : 'Actualiza el valor de la configuración seleccionada'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="claveConfiguracion">Clave</Label>
                    <Input
                      id="claveConfiguracion"
                      placeholder="Ej: General.Empresa"
                      value={configForm.clave}
                      onChange={(e) => setConfigForm((actual) => ({ ...actual, clave: e.target.value }))}
                      disabled={configDialog.mode === 'editar' || guardarConfiguracion.isPending}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tipoConfiguracion">Tipo</Label>
                    {configDialog.mode === 'editar' ? (
                      <div>
                        <Badge variant="outline">
                          {TIPOS_CONFIGURACION.find((tipo) => tipo.valor === configForm.tipo)?.etiqueta || configForm.tipo}
                        </Badge>
                      </div>
                    ) : (
                      <Select
                        value={configForm.tipo}
                        onValueChange={(valor) => setConfigForm((actual) => ({ ...actual, tipo: valor }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona el tipo" />
                        </SelectTrigger>
                        <SelectContent>
                          {TIPOS_CONFIGURACION.map((tipo) => (
                            <SelectItem key={tipo.valor} value={tipo.valor}>{tipo.etiqueta}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="valorConfiguracion">Valor</Label>
                  <Input
                    id="valorConfiguracion"
                    placeholder="Valor de la configuración"
                    value={configForm.valor}
                    onChange={(e) => setConfigForm((actual) => ({ ...actual, valor: e.target.value }))}
                    disabled={guardarConfiguracion.isPending}
                  />
                </div>
                {configDialog.mode === 'crear' && (
                  <div className="space-y-2">
                    <Label htmlFor="descripcionConfiguracion">Descripción</Label>
                    <Input
                      id="descripcionConfiguracion"
                      placeholder="Para qué sirve esta configuración"
                      value={configForm.descripcion}
                      onChange={(e) => setConfigForm((actual) => ({ ...actual, descripcion: e.target.value }))}
                      disabled={guardarConfiguracion.isPending}
                    />
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfigDialog({ open: false, mode: 'crear', config: null })} disabled={guardarConfiguracion.isPending}>
                  Cancelar
                </Button>
                <Button onClick={handleGuardarConfiguracion} disabled={guardarConfiguracion.isPending}>
                  {guardarConfiguracion.isPending ? 'Guardando…' : configDialog.mode === 'crear' ? 'Crear Configuración' : 'Guardar Cambios'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </main>

        <Footer />
      </div>
    </div>
  );
};

export default PanelControl;
