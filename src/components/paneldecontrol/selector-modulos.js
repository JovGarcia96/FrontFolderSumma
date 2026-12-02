import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import api from '../../apis/http';
import endpoints from '../../apis/endpoints';
import { useModulosUsuario } from '../../hooks/queries';

/**
 * Módulos del menú (tabla permisos_modulo) dentro del Panel de Control.
 *
 * Piezas que expone este archivo:
 * - MODULOS_CATALOGO_RESPALDO: catálogo real del seeder. Se usa solo si la API
 *   todavía no respondió el catálogo, para que los checkboxes nunca salgan vacíos.
 * - SelectorModulos: checkboxes en dos columnas + botones rápidos. Lo usan el
 *   diálogo de usuario (propios) y el de rol (heredados por sus usuarios).
 * - ChipsModulos / ChipsModulosUsuario / ChipsModulosRol: resumen de módulos
 *   efectivos para la lista de usuarios y la lista de roles.
 * - modulosRolService + useModulosRol: /api/Rol/{id}/modulos. La ruta se deriva
 *   de endpoints.catalogos.rolById para no escribir URLs a mano.
 *
 * Contrato de la API (verificado con curl):
 * - GET /api/Usuarios/{id}/modulos → { usuarioId, heredado, asignados: [clave], catalogo }
 * - GET /api/Rol/{id}/modulos      → { rolId, propios: [{ clave }], catalogo }
 * - PUT /api/Usuarios/{id}/modulos y PUT /api/Rol/{id}/modulos con { modulos: [clave] }
 */

export const MODULOS_CATALOGO_RESPALDO = [
  { clave: 'inicio', nombre: 'Inicio' },
  { clave: 'tramites-notariales', nombre: 'Trámites notariales' },
  { clave: 'banco', nombre: 'Catálogo de bancos' },
  { clave: 'giros-comerciales', nombre: 'Giros comerciales' },
  { clave: 'banca-primer-piso', nombre: 'Banca primer piso' },
  { clave: 'banca-segundo-piso', nombre: 'Banca segundo piso' },
  { clave: 'dominios', nombre: 'Dominios' },
  { clave: 'panel-control', nombre: 'Panel de control' },
  { clave: 'enviar-notificaciones', nombre: 'Enviar notificaciones' },
  { clave: 'mis-archivos', nombre: 'Mis archivos' },
  { clave: 'compartidos', nombre: 'Compartidos' },
  { clave: 'recientes', nombre: 'Recientes' },
  { clave: 'configuraciones', nombre: 'Configuraciones' },
];

const NOMBRES_RESPALDO = new Map(MODULOS_CATALOGO_RESPALDO.map((modulo) => [modulo.clave, modulo.nombre]));

/** Nombre legible de una clave de módulo (cae a la clave si no está en el catálogo). */
export const nombreModulo = (clave) => NOMBRES_RESPALDO.get(clave) || clave;

/** Normaliza la respuesta de /modulos a [{ clave, nombre }]; usa el respaldo si no hay catálogo. */
export const normalizarCatalogoModulos = (data) => {
  const crudo = Array.isArray(data?.catalogo) ? data.catalogo : Array.isArray(data) ? data : [];
  const catalogo = crudo
    .map((modulo) => ({
      clave: modulo?.clave || modulo?.Clave || '',
      nombre: modulo?.nombre || modulo?.Nombre || '',
    }))
    .filter((modulo) => modulo.clave)
    .map((modulo) => ({ clave: modulo.clave, nombre: modulo.nombre || nombreModulo(modulo.clave) }));

  return catalogo.length > 0 ? catalogo : MODULOS_CATALOGO_RESPALDO;
};

/**
 * Claves efectivas: los usuarios responden en `asignados` y los roles en `propios`.
 * También acepta una lista simple de claves.
 */
export const normalizarClavesModulos = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data.filter(Boolean);
  if (Array.isArray(data.asignados)) return data.asignados.filter(Boolean);
  if (Array.isArray(data.propios)) return data.propios.map((modulo) => modulo?.clave).filter(Boolean);
  return [];
};

/** Combinaciones frecuentes del menú. `todos` marca el atajo que selecciona el catálogo completo. */
export const ATAJOS_MODULOS = [
  { etiqueta: 'Todo', claves: 'todos' },
  { etiqueta: 'Ninguno', claves: [] },
  { etiqueta: 'Solo Banca Primer Piso', claves: ['inicio', 'banca-primer-piso'] },
  { etiqueta: 'Solo Banca Segundo Piso', claves: ['inicio', 'banca-segundo-piso'] },
  { etiqueta: 'Solo Trámites', claves: ['inicio', 'tramites-notariales'] },
];

const clavesDelAtajo = (atajo, catalogo) => {
  const disponibles = new Set(catalogo.map((modulo) => modulo.clave));
  if (atajo.claves === 'todos') return catalogo.map((modulo) => modulo.clave);
  return atajo.claves.filter((clave) => disponibles.has(clave));
};

/** Módulos de un rol: los heredan los usuarios que no tengan módulos propios. */
export const modulosRolService = {
  async obtener(rolId) {
    const { data } = await api.get(`${endpoints.catalogos.rolById(rolId)}/modulos`);
    return data;
  },
  async guardar(rolId, modulos) {
    const { data } = await api.put(`${endpoints.catalogos.rolById(rolId)}/modulos`, { modulos });
    return data;
  },
};

export const useModulosRol = (rolId) =>
  useQuery({
    queryKey: ['roles', rolId, 'modulos'],
    queryFn: () => modulosRolService.obtener(rolId),
    enabled: Boolean(rolId),
  });

const BotonAtajo = ({ children, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 disabled:pointer-events-none"
  >
    {children}
  </button>
);

/**
 * Selector de módulos: texto de ayuda, botones rápidos y checkboxes en dos columnas.
 * Es controlado: recibe las claves marcadas y devuelve el arreglo completo en onCambiar.
 */
export const SelectorModulos = ({
  titulo = 'Módulos con acceso',
  ayuda = 'El usuario solo verá estos módulos en el menú. Si no eliges ninguno, hereda los módulos de su rol.',
  catalogo = MODULOS_CATALOGO_RESPALDO,
  seleccionados = [],
  onCambiar,
  deshabilitado = false,
  cargando = false,
  error = false,
  onReintentar,
  idPrefijo = 'modulos',
  notaVacio = 'Sin módulos propios: el usuario heredará los módulos de su rol.',
}) => {
  const alternar = (clave, marcado) => {
    if (!onCambiar) return;
    onCambiar(marcado ? [...seleccionados, clave] : seleccionados.filter((actual) => actual !== clave));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium leading-none">{titulo}</label>
        <span className="text-xs text-gray-500">
          {seleccionados.length} de {catalogo.length} seleccionados
        </span>
      </div>
      <p className="text-xs text-gray-500">{ayuda}</p>
      <div className="flex flex-wrap gap-2">
        {ATAJOS_MODULOS.map((atajo) => (
          <BotonAtajo
            key={atajo.etiqueta}
            disabled={deshabilitado}
            onClick={() => onCambiar && onCambiar(clavesDelAtajo(atajo, catalogo))}
          >
            {atajo.etiqueta}
          </BotonAtajo>
        ))}
      </div>
      <div className="max-h-56 overflow-y-auto p-4 border rounded-lg bg-gray-50">
        {cargando ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando módulos...
          </div>
        ) : error ? (
          <button type="button" onClick={onReintentar} className="text-sm text-red-600 underline">
            No se pudieron cargar los módulos. Reintentar
          </button>
        ) : catalogo.length === 0 ? (
          <p className="text-sm text-gray-500">No hay módulos configurados en el catálogo.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {catalogo.map((modulo) => (
              <div key={modulo.clave} className="flex items-start space-x-2">
                <input
                  type="checkbox"
                  id={`${idPrefijo}-${modulo.clave}`}
                  className="rounded mt-0.5 flex-shrink-0 accent-blue-600"
                  checked={seleccionados.includes(modulo.clave)}
                  disabled={deshabilitado}
                  onChange={(e) => alternar(modulo.clave, e.target.checked)}
                />
                <label
                  htmlFor={`${idPrefijo}-${modulo.clave}`}
                  className={`text-sm ${deshabilitado ? 'text-gray-500' : 'cursor-pointer'}`}
                >
                  {modulo.nombre}
                </label>
              </div>
            ))}
          </div>
        )}
      </div>
      {!cargando && !error && seleccionados.length === 0 && (
        <p className="text-xs text-amber-600">{notaVacio}</p>
      )}
    </div>
  );
};

/** Chips de módulos: muestra los primeros `max` y resume el resto como "+N". */
export const ChipsModulos = ({
  claves = [],
  catalogo = MODULOS_CATALOGO_RESPALDO,
  heredado = false,
  max = 2,
  vacio = 'Sin módulos',
}) => {
  const nombres = new Map(catalogo.map((modulo) => [modulo.clave, modulo.nombre]));

  if (claves.length === 0) {
    return <span className="text-xs text-gray-500">{vacio}</span>;
  }

  const visibles = claves.slice(0, max);
  const restantes = claves.length - visibles.length;

  return (
    <>
      {visibles.map((clave) => (
        <span
          key={clave}
          className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-700"
        >
          {nombres.get(clave) || nombreModulo(clave)}
        </span>
      ))}
      {restantes > 0 && (
        <span
          title={claves.map((clave) => nombres.get(clave) || nombreModulo(clave)).join(', ')}
          className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-700"
        >
          +{restantes}
        </span>
      )}
      {heredado && (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-amber-50 text-amber-700">
          Hereda del rol
        </span>
      )}
    </>
  );
};

/** Chips con los módulos efectivos de un usuario (consulta su propio endpoint). */
export const ChipsModulosUsuario = ({ usuarioId, max = 2 }) => {
  const { data, isLoading, isError, refetch } = useModulosUsuario(usuarioId);

  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
        <Loader2 className="h-3 w-3 animate-spin" />
        Cargando módulos...
      </span>
    );
  }

  if (isError) {
    return (
      <button type="button" onClick={() => refetch()} className="text-xs text-red-600 underline">
        No se pudieron cargar los módulos. Reintentar
      </button>
    );
  }

  return (
    <ChipsModulos
      claves={normalizarClavesModulos(data)}
      catalogo={normalizarCatalogoModulos(data)}
      heredado={Boolean(data?.heredado)}
      max={max}
      vacio="Hereda del rol (sin módulos)"
    />
  );
};

/** Chips con los módulos de un rol (los que heredan sus usuarios). */
export const ChipsModulosRol = ({ rolId, max = 2 }) => {
  const { data, isLoading, isError, refetch } = useModulosRol(rolId);

  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
        <Loader2 className="h-3 w-3 animate-spin" />
        Cargando módulos...
      </span>
    );
  }

  if (isError) {
    return (
      <button type="button" onClick={() => refetch()} className="text-xs text-red-600 underline">
        No se pudieron cargar los módulos. Reintentar
      </button>
    );
  }

  return (
    <ChipsModulos
      claves={normalizarClavesModulos(data)}
      catalogo={normalizarCatalogoModulos(data)}
      max={max}
      vacio="Sin módulos: sus usuarios no verán ningún módulo"
    />
  );
};

export default SelectorModulos;
