# Guía para conectar los módulos FinDrive con la API

Objetivo: sustituir los datos estáticos de cada módulo por llamadas reales al backend .NET
(`/api/...`), manteniendo el diseño y el comportamiento visual existentes. Solo se cambia la
capa de datos y los handlers que antes simulaban guardar/eliminar.

## Rutas y piezas ya disponibles (NO reescribirlas)

- Cliente HTTP: `src/apis/http.js` (Axios + JWT + refresh). Nunca usar `fetch` ni `axios` directo.
- Rutas: `src/apis/endpoints.js`. Ningún componente escribe URLs a mano.
- Servicios: `src/apis/services/*.js`. Si falta un método, agrégalo ahí, no en el componente.
- Adaptadores DTO→UI y formulario→API: `src/apis/adapters.js` (`adaptBanco`, `toApiBanco`, …).
- Consultas: `src/hooks/queries.js` (`useBancos`, `useBancosPrimerPiso`, `useCuentasBancarias`,
  `usePlataformas`, `useCuentasFintech`, `useDominios`, `useGiros`, `useGiroDominios`,
  `useUsuarios`, `useRoles`, `useNivelesAcceso`, `usePermisosArbol`, `usePermisosRol`,
  `useCatalogoPermisosUsuario`, `useEstadosSistema`, `usePanel`, `useConfiguraciones`,
  `useTramites`, `useRequeridos`, `useArchivos`, `useCarpetas`, `useArbolCarpetas`,
  `useComparticionesRecibidas`, `useComparticionesEnviadas`, `useDirectorio`,
  `useNotificaciones`, `useNotificacionesResumen`).
- Mutaciones: `src/hooks/useApiMutation.js`.
- Claves: `queryKeys` de `src/query/queryClient.js`.
- Formato: `src/utils/format.js` (`formatearFecha`, `formatearFechaHora`, `formatearBytes`,
  `fechaRelativa`, `capitalizar`).
- Errores: `ApiError` de `src/apis/errors.js` (`error.message`, `error.campos`, `error.status`).

## Patrón de lectura

```js
import { useBancos } from '../../hooks/queries';
import { adaptBanco } from '../../apis/adapters';

const { data: bancosDto = [], isLoading, isError, error, refetch } = useBancos();
const bancos = useMemo(() => bancosDto.map((dto, i) => adaptBanco(dto, i)), [bancosDto]);
```

- Elimina los arrays/objetos literales de datos (bancos, cuentas, usuarios, estadísticas…).
  Pueden quedar catálogos puramente visuales (colores, iconos, listas de estados permitidos).
- Muestra estados de carga (`Loader2` + texto) y error (`isError` + botón "Reintentar" con
  `refetch`) donde el módulo ya tenga espacio; no inventes modales nuevos.
- Los filtros y pestañas pueden seguir filtrando en memoria sobre los datos de la API.

## Patrón de escritura

```js
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { bancosService } from '../../apis/services/catalogos';
import toast from 'react-hot-toast';

const crear = useApiMutation((payload) => bancosService.crear(payload), {
  invalidate: [queryKeys.bancos],
});

const guardar = (form) => {
  crear.mutate(toApiBanco(form), {
    onSuccess: () => { toast.success('Banco creado'); setModalOpen(false); },
    onError: (e) => toast.error(e.message || 'No se pudo guardar'),
  });
};
```

- Usa `mutate` (no `mutateAsync` salvo que necesites esperar) y desactiva botones con
  `crear.isPending`.
- Nunca simules persistencia con `setTimeout`. Solo se permite `setTimeout` para animaciones
  o debounce de búsqueda.
- Tras crear/editar/eliminar, invalida las claves correctas; no actualices el estado local a mano
  si ya existe la invalidación.
- Los ids que vienen del backend son números; no los conviertas a `Date.now()` ni a strings.

## Seguridad y permisos

- El backend ya aplica JWT/RBAC/ACL. El frontend puede ocultar acciones con `useSession()`
  (`tienePermiso('...')`) pero nunca debe asumir que ocultar el botón protege el dato.
- No uses `dangerouslySetInnerHTML` con datos de la API.
- No guardes contraseñas ni tokens fuera de `SessionContext`/`tokenStorage`.

## Reglas de entrega

- Mantén el diseño, clases Tailwind y estructura visual existentes; reemplaza solo la capa de datos.
- No renombres el archivo ni el componente exportado por defecto.
- No ejecutes `npm run build` ni `npm install` (lo hará el agente principal).
- Al terminar, reporta: archivos modificados, endpoints usados, datos estáticos eliminados,
  datos estáticos que decidiste conservar y por qué, y cualquier endpoint que falte en el backend.

## Módulos, roles y usuarios (fase 2)

Regla de composición (AuthController):

1. Si el usuario tiene filas en `usuarios_permisos_modulos`, sus módulos son
   **exactamente** esas claves.
2. Si no tiene ninguna, hereda los módulos de su rol (`roles_permisos_modulos`).
3. Los administradores conservan acceso total aunque no tengan filas.

Endpoints:

- `GET /api/Usuarios/{id}/modulos` → `{ propios, heredados, efectivos, catalogo, asignados }`
- `PUT /api/Usuarios/{id}/modulos` `{ "modulos": ["inicio", "banca-primer-piso"] }`
- `POST/PUT /api/Usuarios` aceptan `modulos` (lista vacía = heredar).
- `GET /api/Rol/{id}/modulos`, `PUT /api/Rol/{id}/modulos`, y `modulos` en `POST/PUT /api/Rol`.
- `[RequiereModulo("clave")]` devuelve 403 si el JWT no trae el claim `permiso`;
  los administradores pasan siempre.

Claves válidas: `inicio`, `tramites-notariales`, `banco`, `giros-comerciales`,
`banca-primer-piso`, `banca-segundo-piso`, `dominios`, `panel-control`,
`enviar-notificaciones`, `mis-archivos`, `compartidos`, `recientes`, `configuraciones`.

Al crear un usuario desde el Panel de Control se muestran los módulos elegidos y la
contraseña temporal en un diálogo de confirmación ("Usuario creado correctamente").
