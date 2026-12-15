/**
 * Único origen de rutas de la API.
 *
 * Regla del proyecto: ningún componente escribe una URL a mano. Si el backend
 * cambia una ruta, se ajusta aquí y toda la aplicación queda actualizada.
 * Las rutas coinciden con los controladores documentados en API_INVENTORY.md.
 */

const API = '/api';

/** Construye un query string omitiendo valores vacíos, null o undefined. */
export const query = (params = {}) => {
  const busqueda = new URLSearchParams();
  Object.entries(params).forEach(([clave, valor]) => {
    if (valor === undefined || valor === null || valor === '') return;
    busqueda.append(clave, String(valor));
  });
  const texto = busqueda.toString();
  return texto ? `?${texto}` : '';
};

const id = (valor) => encodeURIComponent(valor);

export const endpoints = {
  auth: {
    login: `${API}/Auth/login`,
    loginDobleFactor: `${API}/Auth/login/2fa`,
    dosFactor: `${API}/Auth/2fa`,
    iniciarDosFactor: `${API}/Auth/2fa/iniciar`,
    activarDosFactor: `${API}/Auth/2fa/activar`,
    desactivarDosFactor: `${API}/Auth/2fa/desactivar`,
    reiniciarDosFactor: `${API}/Auth/2fa/reiniciar`,
    refresh: `${API}/Auth/refresh`,
    logout: `${API}/Auth/logout`,
    me: `${API}/Auth/me`,
    password: `${API}/Auth/password`,
  },

  usuarios: {
    list: (filtros) => `${API}/Usuarios${query(filtros)}`,
    directorio: (filtros) => `${API}/Usuarios/directorio${query(filtros)}`,
    avatar: `${API}/Usuarios/avatar`,
    avatarPublico: (nombre) => `${API}/Usuarios/avatar/${nombre}`,
    byId: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}`,
    create: `${API}/Usuarios`,
    update: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}`,
    remove: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}`,
    activar: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/activar`,
    bloquear: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/bloquear`,
    desbloquear: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/desbloquear`,
    resetPassword: (usuarioId, desbloquear = true) =>
      `${API}/Usuarios/${id(usuarioId)}/reset-password${query({ desbloquear })}`,
    // Copia cifrada que solo el administrador puede leer o reemplazar.
    contrasena: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/contrasena`,
    permisos: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/permisos`,
    modulos: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/modulos`,
    asignarPermiso: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/permisos`,
    quitarPermiso: (usuarioId, permisoId) =>
      `${API}/Usuarios/${id(usuarioId)}/permisos/${id(permisoId)}`,
    sesiones: (usuarioId, incluirInactivas = false) =>
      `${API}/Usuarios/${id(usuarioId)}/sesiones${query({ incluirInactivas })}`,
    cerrarSesiones: (usuarioId) => `${API}/Usuarios/${id(usuarioId)}/sesiones`,
  },

  sesiones: {
    // Monitoreo para super administradores: lista paginada y cierre forzado.
    list: (filtros) => `${API}/Sesiones${query(filtros)}`,
    cerrar: (sesionId) => `${API}/Sesiones/${id(sesionId)}`,
  },

  permisos: {
    list: (filtros) => `${API}/Permisos${query(filtros)}`,
    arbol: `${API}/Permisos/arbol`,
    byId: (permisoId) => `${API}/Permisos/${id(permisoId)}`,
    create: `${API}/Permisos`,
    update: (permisoId) => `${API}/Permisos/${id(permisoId)}`,
    remove: (permisoId) => `${API}/Permisos/${id(permisoId)}`,
    porRol: (rolId) => `${API}/Permisos/roles/${id(rolId)}`,
    asignarRol: (rolId) => `${API}/Permisos/roles/${id(rolId)}`,
    catalogoUsuario: (filtros) =>
      `${API}/Permisos/catalogo-usuario${query(filtros)}`,
    catalogoUsuarioById: (permisoId) =>
      `${API}/Permisos/catalogo-usuario/${id(permisoId)}`,
    crearCatalogoUsuario: `${API}/Permisos/catalogo-usuario`,
    actualizarCatalogoUsuario: (permisoId) =>
      `${API}/Permisos/catalogo-usuario/${id(permisoId)}`,
    eliminarCatalogoUsuario: (permisoId) =>
      `${API}/Permisos/catalogo-usuario/${id(permisoId)}`,
  },

  archivos: {
    list: (filtros) => `${API}/Archivos${query(filtros)}`,
    byId: (archivoId) => `${API}/Archivos/${id(archivoId)}`,
    upload: `${API}/Archivos/upload`,
    descargar: (archivoId) => `${API}/Archivos/${id(archivoId)}/descargar`,
    /** Vista previa (inline): exige permiso de ver, no el de descargar. */
    ver: (archivoId) => `${API}/Archivos/${id(archivoId)}/ver`,
    historial: (archivoId) => `${API}/Archivos/${id(archivoId)}/historial`,
    update: (archivoId) => `${API}/Archivos/${id(archivoId)}`,
    remove: (archivoId) => `${API}/Archivos/${id(archivoId)}`,
    misSubidas: (limite = 50) => `${API}/Archivos/mis-subidas${query({ limite })}`,
    subidasUsuarios: (limite = 20) => `${API}/Archivos/subidas-usuarios${query({ limite })}`,
  },

  carpetas: {
    list: (filtros) => `${API}/Carpetas${query(filtros)}`,
    arbol: `${API}/Carpetas/arbol`,
    byId: (carpetaId) => `${API}/Carpetas/${id(carpetaId)}`,
    create: `${API}/Carpetas`,
    update: (carpetaId) => `${API}/Carpetas/${id(carpetaId)}`,
    remove: (carpetaId) => `${API}/Carpetas/${id(carpetaId)}`,
  },

  comparticiones: {
    create: `${API}/Comparticiones`,
    recibidas: `${API}/Comparticiones/recibidas`,
    enviadas: (incluirRevocadas = false) =>
      `${API}/Comparticiones/enviadas${query({ incluirRevocadas })}`,
    update: (comparticionId) => `${API}/Comparticiones/${id(comparticionId)}`,
    remove: (comparticionId) => `${API}/Comparticiones/${id(comparticionId)}`,
  },

  documentosTramite: {
    requeridos: (filtros) => `${API}/DocumentosTramite/requeridos${query(filtros)}`,
    list: (filtros) => `${API}/DocumentosTramite${query(filtros)}`,
    byId: (documentoId) => `${API}/DocumentosTramite/${id(documentoId)}`,
    create: `${API}/DocumentosTramite`,
    update: (documentoId) => `${API}/DocumentosTramite/${id(documentoId)}`,
    remove: (documentoId) => `${API}/DocumentosTramite/${id(documentoId)}`,
    analizar: (documentoId) => `${API}/Tramites/documento/${id(documentoId)}/analizar`,
    validar: (documentoId) => `${API}/Tramites/documento/${id(documentoId)}/validar`,
  },

  tramites: {
    resumen: `${API}/Tramites/resumen`,
    expediente: (carpetaId) => `${API}/Tramites/expediente/${id(carpetaId)}`,
    analizarExpediente: (carpetaId) => `${API}/Tramites/expediente/${id(carpetaId)}/analizar`,
    vencimientos: (dias = 30) => `${API}/Tramites/vencimientos${query({ dias })}`,
    acceso: (carpetaId) => `${API}/Tramites/expediente/${id(carpetaId)}/acceso`,
  },

  bancos: {
    list: () => `${API}/BancoCatalogo?incluirInactivos=true`,
    byId: (bancoId) => `${API}/BancoCatalogo/${id(bancoId)}`,
    create: `${API}/BancoCatalogo`,
    update: (bancoId) => `${API}/BancoCatalogo/${id(bancoId)}`,
    remove: (bancoId) => `${API}/BancoCatalogo/${id(bancoId)}`,
  },

  bancaPrimerPiso: {
    list: () => `${API}/BancoPrimerPiso?incluirInactivos=true`,
    byId: (bancoId) => `${API}/BancoPrimerPiso/${id(bancoId)}`,
    create: `${API}/BancoPrimerPiso`,
    update: (bancoId) => `${API}/BancoPrimerPiso/${id(bancoId)}`,
    remove: (bancoId) => `${API}/BancoPrimerPiso/${id(bancoId)}`,
  },

  cuentasBancarias: {
    list: (params = {}) => {
      const q = new URLSearchParams({ incluirInactivas: 'true', ...params });
      return `${API}/CuentaBancaria?${q.toString()}`;
    },
    byId: (cuentaId) => `${API}/CuentaBancaria/${id(cuentaId)}`,
    create: `${API}/CuentaBancaria`,
    update: (cuentaId) => `${API}/CuentaBancaria/${id(cuentaId)}`,
    remove: (cuentaId) => `${API}/CuentaBancaria/${id(cuentaId)}`,
  },

  plataformasFintech: {
    list: () => `${API}/PlataformaFintech?incluirInactivas=true`,
    byId: (plataformaId) => `${API}/PlataformaFintech/${id(plataformaId)}`,
    create: `${API}/PlataformaFintech`,
    update: (plataformaId) => `${API}/PlataformaFintech/${id(plataformaId)}`,
    remove: (plataformaId) => `${API}/PlataformaFintech/${id(plataformaId)}`,
  },

  cuentasFintech: {
    list: `${API}/CuentasFintech`,
    byId: (cuentaId) => `${API}/CuentasFintech/${id(cuentaId)}`,
    create: `${API}/CuentasFintech`,
    update: (cuentaId) => `${API}/CuentasFintech/${id(cuentaId)}`,
    remove: (cuentaId) => `${API}/CuentasFintech/${id(cuentaId)}`,
  },

  dominios: {
    list: () => `${API}/Dominio?incluirInactivos=true`,
    byId: (dominioId) => `${API}/Dominio/${id(dominioId)}`,
    create: `${API}/Dominio`,
    update: (dominioId) => `${API}/Dominio/${id(dominioId)}`,
    remove: (dominioId) => `${API}/Dominio/${id(dominioId)}`,
  },

  giros: {
    list: (filtros) => `${API}/GirosComerciales${query(filtros)}`,
    byId: (giroId) => `${API}/GirosComerciales/${id(giroId)}`,
    create: `${API}/GirosComerciales`,
    update: (giroId) => `${API}/GirosComerciales/${id(giroId)}`,
    remove: (giroId) => `${API}/GirosComerciales/${id(giroId)}`,
    dominios: (giroId) => `${API}/GirosComerciales/${id(giroId)}/dominios`,
    asociarDominio: (giroId) => `${API}/GirosComerciales/${id(giroId)}/dominios`,
    desasociarDominio: (giroId, dominioId) =>
      `${API}/GirosComerciales/${id(giroId)}/dominios/${id(dominioId)}`,
  },

  notificaciones: {
    list: (filtros) => `${API}/Notificaciones${query(filtros)}`,
    enviadas: (limite) => `${API}/Notificaciones/enviadas${query({ limite })}`,
    canales: (limite = 50) => `${API}/Notificaciones/canales${query({ limite })}`,
    byId: (notificacionId) => `${API}/Notificaciones/${id(notificacionId)}`,
    create: `${API}/Notificaciones`,
    leer: (notificacionId) => `${API}/Notificaciones/${id(notificacionId)}/leer`,
    leerTodas: `${API}/Notificaciones/leer-todas`,
    remove: (notificacionId) => `${API}/Notificaciones/${id(notificacionId)}`,
    suscripciones: (todos = false) =>
      `${API}/Notificaciones/suscripciones${query({ todos })}`,
    crearSuscripcion: `${API}/Notificaciones/suscripciones`,
    eliminarSuscripcion: (suscripcionId) =>
      `${API}/Notificaciones/suscripciones/${id(suscripcionId)}`,
  },

  dashboard: {
    resumen: `${API}/Dashboard/resumen`,
    estadoServicios: `${API}/Dashboard/estado-servicios`,
  },

  panel: {
    estadoSistema: `${API}/EstadoSistema`,
    estadoSistemaById: (estadoId) => `${API}/EstadoSistema/${id(estadoId)}`,
    crearEstado: `${API}/EstadoSistema`,
    actualizarEstado: (estadoId) => `${API}/EstadoSistema/${id(estadoId)}`,
    eliminarEstado: (estadoId) => `${API}/EstadoSistema/${id(estadoId)}`,
    panel: `${API}/EstadoSistema/panel`,
    configuracion: `${API}/ConfiguracionSistema`,
    configuracionByClave: (clave) =>
      `${API}/ConfiguracionSistema/${id(clave)}`,
    crearConfiguracion: `${API}/ConfiguracionSistema`,
    auditoriaConfiguracion: (clave) =>
      `${API}/ConfiguracionSistema/${id(clave)}/auditoria`,
  },

  catalogos: {
    nivelesAcceso: `${API}/NivelesAcesso`,
    nivelAccesoById: (nivelId) => `${API}/NivelesAcesso/${id(nivelId)}`,
    roles: `${API}/Rol`,
    rolById: (rolId) => `${API}/Rol/${id(rolId)}`,
    crearRol: `${API}/Rol`,
    actualizarRol: (rolId) => `${API}/Rol/${id(rolId)}`,
    eliminarRol: (rolId) => `${API}/Rol/${id(rolId)}`,
  },
};

export default endpoints;
