# FinDrive · Frontend conectado a la API

Este paquete contiene la integración completa entre el frontend React de FinDrive
(`FrontFolderSumma`) y el backend .NET (`BackendSharedfolder`): capa HTTP con JWT, TanStack
Query, contexto de sesión, rutas protegidas y los módulos alimentados por la API en lugar de
datos estáticos. También incluye los endpoints nuevos que cada pantalla necesitaba y el script
de migración de la base.

## Contenido

| Carpeta | Qué es |
|---|---|
| `FrontFolderSumma/` | Frontend React 19 (CRA + Tailwind), rama `feature/integracion-api`. |
| `BackendSharedfolder/` | API .NET 10 (EF Core + SQL Server), rama `feature/frontend-api`. |
| `docs/ALMACENAMIENTO.md` | Decisión y operación de Azure Blob Storage. |
| `docs/CONTRASENAS.md` | Formato PBKDF2, política y flujos de contraseña. |
| `BackendSharedfolder/db/2026-12-02_integracion.sql` | Migración idempotente (expiración, índices, columnas Azure). |
| `MODULOS_GUIA.md` | Patrones usados para conectar cada pantalla. |
| `NOTES.md` | Bitácora técnica de la integración. |

## Arquitectura del frontend

```
src/apis/http.js          Axios + interceptores JWT + refresh single-flight + manejo de 401
src/apis/endpoints.js     Única fuente de rutas; ningún componente escribe URLs
src/apis/services/*.js    Un servicio por dominio (auth, archivos, usuarios, trámites, …)
src/apis/adapters.js      DTO del backend → modelo de la interfaz
src/query/queryClient.js  Política de caché y claves centralizadas
src/hooks/queries.js      Hooks de lectura por pantalla
src/hooks/useApiMutation.js  Mutaciones con invalidación de caché
src/context/SessionContext.jsx  Sesión, permisos y cierre por expiración
src/routes/ProtectedRoute.jsx   Rutas protegidas por permiso de módulo
```

- El access token y el refresh token viven en `localStorage` bajo `findrive.session`; la
  contraseña nunca se guarda.
- Al recargar, `SessionContext` revalida con `GET /api/Auth/me`; si el access token expiró, el
  interceptor lo renueva una sola vez aunque haya varias peticiones en paralelo.
- Un 401 definitivo dispara `onSessionExpired`: se limpia la sesión y se vuelve al login.

## Cómo ejecutar

### Backend con SQL Server

1. Aplicar `BackendSharedfolder/db/2026-12-02_integracion.sql` en la base.
2. Configurar `ConnectionStrings:CadenaSQL` (cifrada con `CypherKey`) y, si se usa Azure,
   `Archivos__Azure__ConnectionString` y `Archivos__Azure__Contenedor`.
3. `dotnet run` (por defecto escucha en el puerto configurado en `launchSettings.json`, 5082).

### Backend sin SQL Server (pruebas)

```
Database__Proveedor=InMemory ASPNETCORE_URLS=http://localhost:5082 dotnet run
```

El modo InMemory crea la base en memoria y siembra niveles, permisos, roles, catálogos y dos
usuarios de prueba:

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` / `admin@findrive.local` | `Admin#2026` | Administrador |
| `usuario` / `usuario@findrive.local` | `Usuario#2026` | Usuario |

Solo para desarrollo: los datos se pierden al detener el proceso.

### Frontend

```
cd FrontFolderSumma
npm install
npm start          # http://localhost:3000 con .env.development
npm run build      # build de producción (configurar REACT_APP_API_URL)
```

`.env.development` apunta a `http://localhost:5082`. En producción, `REACT_APP_API_URL` debe ser
el dominio HTTPS de la API y el origen del frontend debe estar en `Cors:OrigenesPermitidos`.

## Endpoints nuevos o ampliados

| Método y ruta | Para qué |
|---|---|
| `PUT /api/Auth/password` | Cambio de contraseña del usuario autenticado (revoca sesiones). |
| `GET /api/Usuarios/directorio` | Directorio de usuarios activos para compartir (cualquier autenticado). |
| `GET /api/Dashboard/resumen` | Añade cuentas, trámites pendientes/completados, actividad de hoy y almacenamiento. |
| `GET /api/Dashboard/actividad?limite=` | Actividad reciente desde `actividad_log`, con respaldo de archivos recientes. |
| `GET /api/Dashboard/almacenamiento` | Consumo por módulo y por tipo de archivo. |
| `GET /api/Busqueda?q=&limite=` | Búsqueda global filtrada por ACL (archivos, carpetas y usuarios para administradores). |
| `GET/POST/PUT/DELETE /api/CuentaBancaria` | CRUD de cuentas de banca primer piso (antes solo lectura). |
| `POST /api/Comparticiones` | Acepta `fechaExpiracion`; la ACL ignora permisos vencidos. |
| `GET /api/Archivos` | Incluye `nombrePropietario` y `carpetaNombre`; subida y descarga pasan por Azure/local. |
| `GET /api/BancoCatalogo`, `GET /api/BancoPrimerPiso` | Aceptan `incluirInactivos` para administrar el catálogo desde la UI. |
| `GET /api/PlataformaFintech`, `PUT /api/PlataformaFintech/{id}` | Listado con `incluirInactivas` y reactivación de plataformas. |
| `PUT /api/CuentasFintech/{id}` | Edición parcial y baja lógica sin perder los datos de la cuenta. |
| `GET /api/Dominio`, `PUT /api/Dominio/{id}` | Listado con `incluirInactivos` y guardado completo (incluye `Activo`). |
| `GET /api/Carpetas?moduloOrigen=` | Carpetas reales de cada módulo (banca primer piso, trámites, etc.). |
| `GET /api/Notificaciones/enviadas` | Historial de envíos con destinatario (solo administradores). |
| `GET /api/Dashboard/resumen` | Añade `totalUsuarios`, `permisosAsignados`, `sesionesActivas` e `intentosFallidos`. |

## Decisiones aplicadas

- **Almacenamiento:** Azure Blob Storage privado; la base guarda nombre de blob, contenedor y
  URL de auditoría. Sin cadena de conexión, el backend usa disco local solo para desarrollo.
  Detalle en `docs/ALMACENAMIENTO.md`.
- **Comparticiones:** `fecha_expiracion` opcional; fechas pasadas se rechazan; las vencidas no
  aparecen en "recibidas" ni conceden acceso. El frontend ofrece 24 h, 7 días, 30 días o sin
  vencimiento.
- **Contraseñas:** PBKDF2-SHA256 100 000 iteraciones; política de 10+ con mayúscula, minúscula,
  número y símbolo; los formatos heredados se migran en el login. Detalle en
  `docs/CONTRASENAS.md`.
- **Actividad:** cada subida, descarga, cambio, compartición y revocación se registra en
  `actividad_log`; el dashboard y "Mis archivos" muestran datos reales.

## Verificación realizada

- `dotnet build`: 0 errores.
- `npm run build`: compilación de producción correcta.
- Pruebas unitarias del backend: 27/27 correctas (`BackendSharedfolder.Tests`).
- Pruebas de API contra el backend InMemory: login, directorio, dashboard, actividad,
  almacenamiento, búsqueda, alta de carpeta, subida y descarga de PDF, compartición con
  expiración y descarga por el destinatario (200 en ambos casos), más catálogos y CRUD de
  cada módulo.
- Pruebas E2E con Playwright sobre el build servido: login válido e inválido, contraseña
  vencida y cambio obligatorio, las 10 secciones de los módulos y altas reales (carpeta,
  dominio y notificación), incluido el rechazo de duplicados.
- Vista emulada disponible mientras el sandbox siga activo, con los usuarios de prueba
  `admin` / `Admin#2026`, `usuario` / `Usuario#2026` y `temporal` / `Temporal#2026`.
  Resultados y capturas en `docs/PRUEBAS.md` y `docs/capturas/`.

## Fase 2 · Trámites como centro de control (2026-12-02)

- **Control de Expedientes** (`/control-expedientes`, permiso `tramites-notariales`):
  tarjetas de resumen, grid de expedientes con completitud, detalle de requisitos con
  estados (presente, faltante, vencido, por vencer, observado), análisis automático de
  documentos (firma de bytes, PDF, nombre vs requisito, duplicados SHA-256, vigencia),
  validación (aprobar/observar/rechazar), vencimientos a 30 días y compartición del
  expediente con permiso y días de expiración.
- **Avisos por evento**: al subir, renombrar, mover o eliminar archivos y carpetas se
  crea una notificación in-app por destinatario y una entrega por canal
  (email/WhatsApp/Web Push). Sin proveedor configurado quedan en estado `simulado`
  con destinatario y mensaje; se consultan en Notificaciones → "Avisos por evento y canales".
- **Historial de subidas**: "Mis subidas" para cada usuario y totales por usuario más
  últimas subidas para administradores (Notificaciones → "Historial de subidas").
- **Módulos por usuario y por rol**: el alta de usuario y de rol permiten elegir los
  módulos del menú. Si el usuario tiene módulos propios mandan esos; si no, hereda los
  del rol. La API responde 403 en los controladores del módulo y el menú oculta lo no
  permitido. Mensaje de confirmación "Usuario creado" con contraseña temporal y módulos.
- **Error 400 sin conexión**: pantalla completa con Reintentar/Volver al inicio cuando
  no hay internet o la API no responde, sin cerrar la sesión.
- Migración SQL: `BackendSharedfolder/db/2026-12-02_tramites_permisos.sql`.

### Usuarios de prueba (InMemory)

| Usuario | Contraseña | Módulos |
| --- | --- | --- |
| admin | Admin#2026 | todos |
| usuario | Usuario#2026 | inicio, trámites, mis-archivos |
| notario | Notario#2026 | inicio, trámites, mis-archivos, enviar-notificaciones |
| bancopp | BancoPP#2026 | inicio, banco, banca-primer-piso |
| bancosp | BancoSP#2026 | inicio, banca-segundo-piso |
| temporal | Temporal#2026 | contraseña vencida (flujo de cambio obligatorio) |

### URLs de la emulación

- Frontend: https://3000-i1dm8uwa2tbb7dwv0v28d-fe2123fb.us5.manus.computer
- API: https://5082-i1dm8uwa2tbb7dwv0v28d-fe2123fb.us5.manus.computer
