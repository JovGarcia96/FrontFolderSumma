# Pruebas y validaciones — FinDrive

Este documento reúne cómo se validó la integración frontend ↔ API ↔ base de datos,
qué cubre cada nivel de prueba y cómo reproducir la vista emulada.

## 1. Resumen

| Nivel | Herramienta | Alcance | Resultado |
|---|---|---|---|
| Unitarias de backend | xUnit + EF Core InMemory | Hash de contraseñas, niveles de permiso, expiración de comparticiones, validaciones del controlador | 27/27 correctas |
| API (caja negra) | curl contra la API en modo InMemory | Login, directorio, dashboard, actividad, almacenamiento, búsqueda, carpetas, archivos, comparticiones, contraseña, catálogos y CRUD de cada módulo | Correctas |
| Compilación | `dotnet build`, `npm run build` | Backend .NET 10 y frontend CRA | 0 errores |
| E2E en la vista emulada | Playwright (Chromium) sobre el build servido | Login válido/inválido/contraseña vencida, las 10 secciones de los módulos y sus altas | 22/22 comprobaciones correctas |

## 2. Pruebas unitarias del backend

Proyecto: `BackendSharedfolder.Tests` (xUnit, net10.0, EF Core InMemory).

```bash
export PATH=$HOME/.dotnet:$PATH
cd BackendSharedfolder.Tests
dotnet test
```

Casos cubiertos (`SeguridadTests.cs`):

- **PasswordHasher**: formato `PBKDF2$100000$sal$hash`, sal distinta en cada hash,
  verificación correcta/incorrecta, hash heredado marca `requiereRehash` y rechazo
  de entradas nulas sin lanzar excepciones.
- **PermisosRecurso**: normalización de `ver/leer/editar/compartir` (mayúsculas y
  espacios), rechazo de niveles desconocidos, y que cada nivel activa exactamente
  los flags `can_*` esperados.
- **AccesoRecurso**: el propietario siempre entra como propietario; una compartición
  vigente concede su nivel; una vencida, revocada o inexistente deja el nivel en
  `Ninguno`; una compartición sin fecha no expira.
- **ComparticionesController**: fecha pasada → 400 y no se guarda nada; fecha futura
  → 201 y se persiste; compartir con uno mismo → 400; permiso inválido → 400;
  `recibidas` excluye vencidas; `enviadas` las marca con `expirada` sin ocultarlas.

Resultado: `Passed! - Failed: 0, Passed: 27, Skipped: 0, Total: 27`.

## 3. Pruebas de API (curl)

La API se levanta en modo InMemory para no depender de SQL Server:

```bash
export PATH=$HOME/.dotnet:$PATH
Database__Proveedor=InMemory ASPNETCORE_URLS=http://127.0.0.1:5082 \
  dotnet run --project BackendSharedfolder
```

| # | Petición | Esperado | Obtenido |
|---|---|---|---|
| 1 | `POST /api/Auth/login` admin | 200 + token + permisos | 200 |
| 2 | `POST /api/Auth/login` contraseña incorrecta | 401 | 401 |
| 3 | `GET /api/Usuarios/directorio` | 200, sin bloqueados | 200 |
| 4 | `GET /api/Dashboard/resumen` | 200 con contadores | 200 |
| 5 | `GET /api/Dashboard/actividad?limite=10` | 200 | 200 |
| 6 | `GET /api/Dashboard/almacenamiento` | 200 por módulo y tipo | 200 |
| 7 | `GET /api/Busqueda?q=...` | 200 filtrado por ACL | 200 |
| 8 | `POST /api/Carpetas` | 201 | 201 |
| 9 | `POST /api/Archivos/upload` (multipart) | 201 | 201 |
| 10 | `GET /api/Archivos/{id}/descargar` | 200 `application/pdf` | 200, 69 bytes |
| 11 | `POST /api/Comparticiones` con `fechaExpiracion` | 201 | 201 |
| 12 | `GET /api/Comparticiones/recibidas` (destinatario) | 200 con la fila | 200 |
| 13 | Descarga del archivo compartido por el destinatario | 200 | 200 |
| 14 | `PUT /api/Auth/password` contraseña actual incorrecta | 400 | 400 |
| 15 | `PUT /api/Auth/password` nueva débil | 400 con errores por campo | 400 |
| 16 | `PUT /api/Auth/password` correcta | 200 | 200 |
| 17 | Login con la contraseña nueva | 200, `requiereCambioPassword=false` | 200 |
| 18 | Login con la contraseña anterior | 401 | 401 |
| 19 | `GET /api/BancoCatalogo?incluirInactivos=true` | 200 con inactivos | 200 |
| 20 | `GET /api/BancoPrimerPiso?incluirInactivos=true` | 200 con inactivos | 200 |
| 21 | `GET /api/PlataformaFintech?incluirInactivas=true` | 200 con inactivas | 200 |
| 22 | `PUT /api/PlataformaFintech/{id}` reactivar | 204 | 204 |
| 23 | `PUT /api/CuentasFintech/{id}` edición parcial | 204 y conserva `Cliente` | 204 |
| 24 | `PUT /api/CuentasFintech/{id}` baja lógica | 200/204 | 200 |
| 25 | `GET /api/Dominio?incluirInactivos=true` | 200 con inactivos | 200 |
| 26 | `PUT /api/Dominio/{id}` todos los campos + `Activo` | 200/204 | 204 |
| 27 | `GET /api/Carpetas?moduloOrigen=banca_primer_piso` | 200 filtrado | 200 |
| 28 | `GET /api/Notificaciones/enviadas` (admin) | 200 con destinatario | 200 |
| 29 | `GET /api/Notificaciones/enviadas` (usuario) | 403 | 403 |
| 30 | `GET /api/Dashboard/resumen` | incluye `totalUsuarios`, `permisosAsignados`, `sesionesActivas`, `intentosFallidos` | 200 |

## 4. Usuarios de prueba (modo InMemory)

| Usuario | Contraseña | Rol / permisos | Uso |
|---|---|---|---|
| `admin` | `Admin#2026` | Administrador, todos los módulos | Recorrido completo |
| `usuario` | `Usuario#2026` | Usuario: inicio, trámites, mis archivos | Validar 403 y rutas protegidas |
| `temporal` | `Temporal#2026` | Usuario, con contraseña de hace 120 días | Flujo obligatorio de cambio de contraseña |

> El modo InMemory se reinicia con la API, así que `temporal` vuelve a tener la
> contraseña vencida en cada arranque: sirve para repetir la prueba.

## 5. Vista emulada (E2E)

El build de producción del frontend se sirve en el puerto 3000 y apunta a la API
pública del sandbox; ambas URLs usan el reenvío HTTPS de Manus.

```bash
# 1. Backend con CORS para el origen del frontend
Database__Proveedor=InMemory ASPNETCORE_URLS=http://0.0.0.0:5082 \
Cors__OrigenesPermitidos__0=https://3000-<sandbox>.us5.manus.computer \
  dotnet run --project BackendSharedfolder

# 2. Frontend
REACT_APP_API_URL=https://5082-<sandbox>.us5.manus.computer npm run build
npx serve -s build -l 3000
```

Los datos demo se cargan con `python3 /tmp/e2e/seed.py` (carpetas, un PDF y un PNG,
una compartición con 30 días, un dominio, un giro asociado, una carpeta de trámite
con sus documentos y notificaciones). Las pruebas se ejecutan con:

```bash
BASE_URL=http://localhost:3000 node /tmp/e2e/recorrido.js    # navegación y sesión
node /tmp/e2e/interactivo.js                                # altas y validaciones
```

> Usar `localhost` y no `127.0.0.1`: el origen debe coincidir con el CORS configurado.

### 5.1 Recorrido de navegación y sesión (`recorrido.js`)

| # | Caso | Resultado |
|---|---|---|
| 1 | Login con contraseña incorrecta | Error visible bajo el campo y toast; no crea sesión |
| 2 | Login con `admin` | Entra a `/dashboard` |
| 3 | Inicio, Banco, Banca Primer Piso, Banca Segundo Piso, Dominios, Giros, Trámites, Mis Archivos, Panel de Control, Notificaciones | Las 10 rutas cargan contenido real de la API, sin errores de consola distintos del 401 esperado |
| 4 | Login con `temporal` | Redirige a `/cambiar-password` y bloquea el resto |
| 5 | Cambio de contraseña débil | Errores por campo sin llamar a la API |
| 6 | Cambio de contraseña correcto | Cierra sesión, vuelve al login con aviso |
| 7 | Login con `usuario` a `/panel-control` | Muestra "Sin acceso a este módulo" (permiso `panel-control`) |
| 8 | Ruta privada sin sesión | Redirige a `/login` |

### 5.2 Interacciones y validaciones (`interactivo.js`)

| # | Caso | Resultado |
|---|---|---|
| 9 | Crear carpeta en Mis Archivos | Aparece en la lista con toast "creada con éxito" |
| 10 | Crear otra carpeta con el mismo nombre | Rechazada con "Ya existe una carpeta con ese nombre" |
| 11 | Registrar dominio con todos los campos | Aparece en la tabla y en las métricas (Total 3, Activos 3) |
| 12 | Enviar notificación in-app | Toast de entrega y aparece en el historial de enviadas |
| 13 | Errores HTTP durante las interacciones | Ninguno |

### 5.3 Capturas

| Archivo | Contenido |
|---|---|
| `00-login-error.png` | Error de credenciales bajo el campo |
| `00-login-exitoso.png` | Login correcto |
| `01-dashboard.png` | Métricas, actividad y almacenamiento |
| `02-bancos-catalogo.png` | Catálogo de bancos con activos e inactivos |
| `03-banca-primer-piso.png` | Carpetas y comparticiones del módulo |
| `04-banca-segundo-piso.png` | Plataformas y cuentas fintech |
| `05-dominios.png` | Tabla de dominios con toggle de estado |
| `06-giros-comerciales.png` | Giros y bancos asociados |
| `07-tramites-notariales.png` | Expedientes y requisitos del trámite |
| `08-mis-archivos.png` | Carpetas, archivos y compartidos |
| `09-panel-control.png` | Usuarios, permisos y sesiones |
| `10-notificaciones.png` | Envío y bandeja |
| `11-cambio-password-error.png` | Contraseña débil rechazada |
| `11-cambio-password.png` | Formulario de cambio obligatorio |
| `12-login-tras-cambio.png` | Aviso tras cambiar la contraseña |
| `13-sin-permiso.png` | Usuario sin permiso para el módulo |
| `14-mis-archivos-carpeta.png` | Carpeta creada desde la UI |
| `15-dominio-registrado.png` | Dominio registrado desde la UI |
| `16-notificacion-enviada.png` | Notificación enviada desde la UI |

## 6. Validaciones de contraseña

- Cliente (`src/utils/password.js`): mínimo 10 caracteres, mayúscula, minúscula,
  número y símbolo, sin espacios en los extremos, sin contener el usuario ni el
  correo; barra de fuerza y lista de requisitos en vivo.
- Servidor (`AuthController` + `PasswordHasher`): repite la política (no confía en
  el cliente), exige la contraseña actual, rechaza repetir la anterior y guarda
  PBKDF2-SHA256 con 100 000 iteraciones y sal aleatoria.
- Caducidad: `Security:DiasCambioPassword` (90 por defecto). Si
  `fecha_ultimo_cambio_password` es nula o tiene más días, el login responde
  `requiereCambioPassword=true` y `ProtectedRoute` bloquea el resto de rutas.

## 7. Fase Trámites como centro de control (2026-12-02)

### 7.1 API (curl, datos InMemory)

| Caso | Llamada | Resultado |
| --- | --- | --- |
| Resumen de expedientes | `GET /api/Tramites/resumen` | 2 expedientes, 2 con faltantes, 1 documento vencido, 1 por vencer, 1 observado |
| Expediente con estados | `GET /api/Tramites/expediente/1` | requisitos `presente`, `vencido` (-5 días), `por_vencer` (12 días), `observado` |
| Análisis de documento | `POST /api/Tramites/documento/3/analizar` | PDF válido, 1 página, duplicado detectado por SHA-256, estado `observado` |
| Análisis de expediente | `POST /api/Tramites/expediente/1/analizar` | `{ analizados, validos, observados, rechazados, expediente }` |
| Validación | `POST /api/Tramites/documento/3/validar` | `{estado: observado, comentario}` → 200 |
| Vencimientos | `GET /api/Tramites/vencimientos?dias=30` | vencido y por vencer con días restantes |
| Compartir expediente | `POST /api/Tramites/expediente/1/acceso` | compartición vigente + aviso in-app + entregas email/WhatsApp simuladas |
| Subida a carpeta | `POST /api/Archivos/upload` | 201, historial `creado`, aviso "Archivo subido" a propietario y destinatarios |
| Módulos de usuario | `GET/PUT /api/Usuarios/{id}/modulos` | propias claves o herencia del rol |
| Módulos de rol | `GET/PUT /api/Rol/{id}/modulos`, `POST /api/Rol` con `modulos` | rol creado con `inicio, banco, banca-primer-piso` |
| Canales | `GET /api/Notificaciones/canales` | email/whatsapp/webpush con estado `simulado` sin proveedor |
| Historial de subidas | `GET /api/Archivos/mis-subidas`, `GET /api/Archivos/subidas-usuarios` | propias; global solo admin |
| Restricción por módulo | `GET /api/Dominio` con `bancopp` | 403 "No tiene acceso al módulo" |

### 7.2 Matriz de acceso verificada en la interfaz

| Usuario | Módulos | Menú visible | Rutas probadas |
| --- | --- | --- | --- |
| admin | los 13 | 14 entradas (incluye Control de Expedientes) | 14 |
| usuario | inicio, trámites, mis-archivos | Inicio, Mis Archivos, Trámites, Control | 4 |
| notario | inicio, trámites, mis-archivos, enviar-notificaciones | + Enviar Notificaciones | 5 |
| bancopp | inicio, banco, banca-primer-piso | Inicio, Banca Primer Piso, Banco | 3 |
| bancosp | inicio, banca-segundo-piso | Inicio, Banca Segundo Piso | 2 |

Sin respuestas HTTP ≥ 400 ni errores de consola en el recorrido (`/tmp/e2e/modulos_e2e.js`).

### 7.3 Alta de usuarios desde el Panel de Control

`/tmp/e2e/alta_usuarios.js` crea dos usuarios por la interfaz con los botones rápidos
de módulos, verifica el diálogo "Usuario creado correctamente" (contraseña temporal
y módulos) y entra con cada uno:

| Usuario creado | Atajo | Módulos mostrados | Resultado |
| --- | --- | --- | --- |
| banca_pp_ui | Solo Banca Primer Piso | Inicio, Banca Primer Piso | OK |
| tramites_ui | Solo Trámites | Inicio, Trámites Notariales, Control de Expedientes | OK |

### 7.4 Error 400 sin conexión

Con el navegador sin red (o la API caída) el conector emite
`findrive:sin-conexion` y se muestra la pantalla **400 "Sin conexión o acceso al
servidor"** con Reintentar y Volver al inicio, sin cerrar la sesión
(`error-400-sin-conexion.png`).

### 7.5 Capturas de esta fase (`docs/capturas/fase2/`)

| Archivo | Pantalla |
| --- | --- |
| `admin_control-expedientes.png` | Resumen, expedientes y vencimientos |
| `control-expediente-detalle.png` | Requisitos, estados y acciones por documento |
| `control-expediente-compartir.png` | Compartir expediente con permiso y vigencia |
| `notificaciones-canales.png` | Avisos por evento y entregas por canal |
| `notificaciones-historial-subidas.png` | Historial de subidas por usuario |
| `alta-banca_pp_ui.png`, `alta-tramites_ui.png` | Confirmación de usuario creado |
| `menu-banca_pp_ui.png`, `menu-tramites_ui.png` | Menú restringido del usuario nuevo |
| `banca2-modal-subida.png`, `banca2-detalle-carpeta.png`, `banca2-progreso.png` | Modales de Banca Segundo Piso |
| `error-400-sin-conexion.png` | Error 400 sin conexión |
| `admin_*.png`, `usuario_*.png`, etc. | Recorrido por módulo y usuario |

### 7.6 Pruebas automáticas

- xUnit: 27/27 en verde (`dotnet test`).
- E2E Playwright: `modulos_e2e.js` (menú, rutas, botones y consola), `alta_usuarios.js`
  (altas y herencia), `final_detalles.js` (modales y pestañas) y
  `modulos_por_usuario.py` (matriz API).
