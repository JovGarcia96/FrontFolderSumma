import {
  capitalizar,
  colorPorIndice,
  fechaRelativa,
  formatearBytes,
  formatearFecha,
  formatearFechaHora,
  iniciales,
  normalizarTexto,
} from '../utils/format';

/**
 * Adaptadores DTO → modelo de pantalla.
 *
 * Las pantallas existentes ya tienen su propia forma de datos (por ejemplo
 * `nombreBanco`, `documentos`, `estatus`). En lugar de reescribir 20 000 líneas
 * de JSX, se adapta la respuesta del backend a esa forma. Así el cambio queda
 * acotado a la capa de datos y la interfaz sigue intacta.
 *
 * El backend serializa en camelCase, pero algunos DTO tienen nombres irregulares
 * (`Id_PlataformaFintech`, `RFC`). `pick` tolera esas variantes.
 */
export const pick = (objeto, ...claves) => {
  if (!objeto) return undefined;
  for (const clave of claves) {
    if (objeto[clave] !== undefined && objeto[clave] !== null) return objeto[clave];
  }
  return undefined;
};

const booleano = (valor, porDefecto = false) =>
  typeof valor === 'boolean' ? valor : porDefecto;

// ── Bancos (catálogo general) ────────────────────────────────────────────────
export const adaptBanco = (dto = {}, indice = 0) => ({
  id: pick(dto, 'idBancoCatalogo', 'id'),
  nombreBanco: pick(dto, 'nombreBanco') || '',
  codigoBanco: pick(dto, 'codigoBanco') || '',
  descripcion: pick(dto, 'descripcion') || '',
  direccion: pick(dto, 'direccion') || '',
  telefono: pick(dto, 'telefono') || '',
  email: pick(dto, 'email') || '',
  sitioWeb: pick(dto, 'sitioWeb') || '',
  rfc: pick(dto, 'rfc', 'RFC') || '',
  representanteLegal: pick(dto, 'representanteLegal') || '',
  iconoUrl: pick(dto, 'iconoUrl') || '',
  activo: booleano(pick(dto, 'activo', 'Activo'), true),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
  ...colorPorIndice(indice),
});

export const toApiBanco = (form = {}) => ({
  nombreBanco: (form.nombreBanco || '').trim(),
  codigoBanco: (form.codigoBanco || '').trim(),
  descripcion: form.descripcion?.trim() || null,
  direccion: form.direccion?.trim() || null,
  telefono: form.telefono?.trim() || null,
  email: form.email?.trim() || null,
  sitioWeb: form.sitioWeb?.trim() || null,
  rfc: form.rfc?.trim() || null,
  representanteLegal: form.representanteLegal?.trim() || null,
  iconoUrl: form.iconoUrl || null,
  activo: form.activo !== false,
});

// ── Banca de primer piso ────────────────────────────────────────────────────
export const adaptBancoPrimerPiso = (dto = {}, indice = 0) => ({
  id: pick(dto, 'idBancaPrimerPiso', 'id'),
  nombreBanco: pick(dto, 'nombreBanco') || '',
  codigo: pick(dto, 'codigoBanco') || '',
  codigoBanco: pick(dto, 'codigoBanco') || '',
  descripcion: pick(dto, 'descripcion') || '',
  direccion: pick(dto, 'direccion') || '',
  telefono: pick(dto, 'telefono') || '',
  email: pick(dto, 'email') || '',
  sitioWeb: pick(dto, 'sitioWeb') || '',
  rfc: pick(dto, 'rfc', 'RFC') || '',
  representanteLegal: pick(dto, 'representanteLegal') || '',
  iconoUrl: pick(dto, 'iconoUrl') || '',
  activo: booleano(pick(dto, 'activo', 'Activo'), true),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  cuentas: [],
  ...colorPorIndice(indice),
});

export const toApiBancoPrimerPiso = (form = {}) => ({
  nombreBanco: (form.nombreBanco || '').trim(),
  codigoBanco: (form.codigoBanco || form.codigo || '').trim(),
  descripcion: form.descripcion?.trim() || null,
  direccion: form.direccion?.trim() || null,
  telefono: form.telefono?.trim() || null,
  email: form.email?.trim() || null,
  sitioWeb: form.sitioWeb?.trim() || null,
  rfc: form.rfc?.trim() || null,
  representanteLegal: form.representanteLegal?.trim() || null,
  iconoUrl: form.iconoUrl || null,
  activo: form.activo !== false,
});

// ── Cuentas bancarias ───────────────────────────────────────────────────────
export const adaptCuentaBancaria = (dto = {}) => ({
  id: pick(dto, 'idCuentasBancarias', 'id'),
  bancoId: pick(dto, 'bancoId'),
  numeroCuenta: pick(dto, 'numeroCuenta') || '',
  clabe: pick(dto, 'clabe') || '',
  sucursal: pick(dto, 'sucursal') || '',
  cliente: pick(dto, 'cliente') || '',
  telefono: pick(dto, 'telefono') || '',
  correo: pick(dto, 'correo') || '',
  direccion: pick(dto, 'direccion') || '',
  accionistas: pick(dto, 'accionistas') || '',
  firmante: pick(dto, 'firmante') || '',
  estatus: capitalizar(pick(dto, 'estado') || 'activa'),
  fechaCreacion: formatearFecha(pick(dto, 'fechaCreacion')),
});

export const toApiCuentaBancaria = (form = {}, bancoId) => ({
  bancoId: Number(form.bancoId || bancoId),
  numeroCuenta: (form.numeroCuenta || '').trim(),
  clabe: form.clabe?.trim() || null,
  sucursal: form.sucursal?.trim() || null,
  cliente: (form.cliente || '').trim(),
  telefono: form.telefono?.trim() || null,
  correo: form.correo?.trim() || null,
  direccion: form.direccion?.trim() || null,
  accionistas: form.accionistas?.trim() || null,
  firmante: form.firmante?.trim() || null,
  estado: (form.estatus || form.estado || 'activa').toLowerCase(),
});

// ── Plataformas fintech (banca de segundo piso) ─────────────────────────────
export const adaptPlataforma = (dto = {}, indice = 0) => ({
  id: pick(dto, 'id_PlataformaFintech', 'idPlataformaFintech', 'id'),
  nombrePlataforma: pick(dto, 'nombrePlataforma') || '',
  codigo: pick(dto, 'codigo') || '',
  descripcion: pick(dto, 'descripcion') || '',
  direccion: pick(dto, 'direccion') || '',
  telefono: pick(dto, 'telefono') || '',
  email: pick(dto, 'email') || '',
  sitioWeb: pick(dto, 'sitioWeb') || '',
  rfc: pick(dto, 'rfc', 'RFC') || '',
  representanteLegal: pick(dto, 'representanteLegal') || '',
  iconoUrl: pick(dto, 'iconoUrl') || '',
  disponibilidad: Number(pick(dto, 'disponibilidad') ?? 0),
  activo: booleano(pick(dto, 'activo', 'Activo'), true),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  cuentas: [],
  ...colorPorIndice(indice),
});

export const toApiPlataforma = (form = {}) => ({
  nombrePlataforma: (form.nombrePlataforma || '').trim(),
  codigo: (form.codigo || '').trim(),
  descripcion: form.descripcion?.trim() || null,
  direccion: form.direccion?.trim() || null,
  telefono: form.telefono?.trim() || null,
  email: form.email?.trim() || null,
  sitioWeb: form.sitioWeb?.trim() || null,
  rfc: form.rfc?.trim() || null,
  representanteLegal: form.representanteLegal?.trim() || null,
  iconoUrl: form.iconoUrl || null,
  disponibilidad: Number(form.disponibilidad ?? 99.9),
  activo: form.activo !== false,
});

// ── Cuentas fintech ─────────────────────────────────────────────────────────
export const adaptCuentaFintech = (dto = {}) => ({
  id: pick(dto, 'idCuentasFintech', 'id'),
  plataformaId: pick(dto, 'plataformaId'),
  nombrePlataforma: pick(dto, 'nombrePlataforma') || '',
  numeroCuenta: pick(dto, 'numeroCuenta') || '',
  clabe: pick(dto, 'clabe') || '',
  sucursal: pick(dto, 'sucursal') || '',
  cliente: pick(dto, 'cliente') || '',
  telefono: pick(dto, 'telefono') || '',
  correo: pick(dto, 'correo') || '',
  domicilio: pick(dto, 'domicilio') || '',
  firmante: pick(dto, 'firmante') || '',
  estatus: capitalizar(pick(dto, 'estado') || 'activa'),
  fechaCreacion: formatearFecha(pick(dto, 'fechaCreacion')),
});

export const toApiCuentaFintech = (form = {}, plataformaId) => ({
  plataformaId: Number(form.plataformaId || plataformaId),
  numeroCuenta: (form.numeroCuenta || '').trim(),
  clabe: form.clabe?.trim() || null,
  sucursal: form.sucursal?.trim() || null,
  cliente: (form.cliente || '').trim(),
  telefono: form.telefono?.trim() || null,
  correo: form.correo?.trim() || null,
  domicilio: form.domicilio?.trim() || null,
  firmante: form.firmante?.trim() || null,
  estado: (form.estatus || form.estado || 'activa').toLowerCase(),
});

// ── Dominios ────────────────────────────────────────────────────────────────
export const adaptDominio = (dto = {}) => ({
  id: pick(dto, 'idDominios', 'id'),
  nombreDominio: pick(dto, 'nombreDominio') || '',
  descripcion: pick(dto, 'descripcion') || '',
  categoria: pick(dto, 'categoria') || 'Otros',
  giroComercialId: pick(dto, 'giroComercialId'),
  giroComercialNombre: pick(dto, 'giroComercialNombre') || '',
  trafico: capitalizar(pick(dto, 'trafico') || 'medio'),
  registrador: pick(dto, 'registrador') || '',
  hosting: pick(dto, 'hosting') || '',
  servidorDNS: pick(dto, 'servidorDns') || '',
  ipAddress: pick(dto, 'ipAddress') || '',
  ssl: booleano(pick(dto, 'sslHabilitado')),
  sslHabilitado: booleano(pick(dto, 'sslHabilitado')),
  certificadoSSL: pick(dto, 'certificadoSsl') || '',
  administrador: pick(dto, 'administrador') || '',
  email: pick(dto, 'email') || '',
  telefono: pick(dto, 'telefono') || '',
  fechaVencimiento: formatearFecha(pick(dto, 'fechaVencimiento')),
  fechaRenovacion: formatearFecha(pick(dto, 'fechaRenovacion')),
  requiereRenovacion: booleano(pick(dto, 'requiereRenovacion')),
  activo: booleano(pick(dto, 'activo'), true),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
});

export const toApiDominio = (form = {}) => ({
  nombreDominio: (form.nombreDominio || '').trim().toLowerCase(),
  descripcion: form.descripcion?.trim() || null,
  categoria: form.categoria?.trim() || null,
  giroComercialId: form.giroComercialId ? Number(form.giroComercialId) : null,
  trafico: (form.trafico || 'medio').toLowerCase(),
  registrador: form.registrador?.trim() || null,
  hosting: form.hosting?.trim() || null,
  servidorDns: form.servidorDNS?.trim() || null,
  ipAddress: form.ipAddress?.trim() || null,
  sslHabilitado: form.ssl === true || form.sslHabilitado === true,
  certificadoSsl: form.certificadoSSL?.trim() || null,
  administrador: form.administrador?.trim() || null,
  email: form.email?.trim() || null,
  telefono: form.telefono?.trim() || null,
  fechaVencimiento: form.fechaVencimiento || null,
  fechaRenovacion: form.fechaRenovacion || null,
  requiereRenovacion: form.requiereRenovacion === true,
  activo: form.activo !== false,
});

// ── Giros comerciales ───────────────────────────────────────────────────────
export const adaptGiro = (dto = {}, dominios = []) => ({
  id: pick(dto, 'idGiroComercial', 'id'),
  nombreGiro: pick(dto, 'nombreGiro') || '',
  codigo: pick(dto, 'codigo') || '',
  descripcion: pick(dto, 'descripcion') || '',
  activo: booleano(pick(dto, 'activo'), true),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
  empresasAsociadas: Number(pick(dto, 'totalDominios') ?? 0),
  totalDominios: Number(pick(dto, 'totalDominios') ?? 0),
  totalDominiosActivos: Number(pick(dto, 'totalDominiosActivos') ?? 0),
  dominiosRelacionados: dominios.map((d) => d.nombreDominio),
});

export const toApiGiro = (form = {}) => ({
  nombreGiro: (form.nombreGiro || '').trim(),
  codigo: (form.codigo || '').trim().toUpperCase(),
  descripcion: form.descripcion?.trim() || null,
  activo: form.activo !== false,
});

// ── Usuarios, roles y permisos ──────────────────────────────────────────────
export const adaptUsuario = (dto = {}) => ({
  id: pick(dto, 'idUsuario', 'id'),
  nombre: pick(dto, 'nombreCompleto') || '',
  nombreCompleto: pick(dto, 'nombreCompleto') || '',
  nombreUsuario: pick(dto, 'nombreUsuario') || '',
  email: pick(dto, 'correoElectronico') || '',
  correoElectronico: pick(dto, 'correoElectronico') || '',
  usuario: pick(dto, 'nombreUsuario') || '',
  rol: pick(dto, 'rol') || 'Sin rol',
  rolId: pick(dto, 'rolId'),
  nivel: pick(dto, 'nivelAcceso') || 'Sin nivel',
  nivelAccesoId: pick(dto, 'nivelAccesoId'),
  numeroNivel: Number(pick(dto, 'numeroNivel') ?? 0),
  telefono: pick(dto, 'telefono') || '',
  avatar: pick(dto, 'avatar') || '',
  iniciales: iniciales(pick(dto, 'nombreCompleto') || ''),
  activo: booleano(pick(dto, 'activo'), true),
  bloqueado: booleano(pick(dto, 'bloqueado')),
  fechaCreacion: formatearFecha(pick(dto, 'fechaCreacion')),
  ultimoAcceso: formatearFechaHora(pick(dto, 'ultimoAcceso')),
  fechaUltimoCambioPassword: formatearFechaHora(pick(dto, 'fechaUltimoCambioPassword')),
  totalPermisosRecurso: Number(pick(dto, 'totalPermisosRecurso') ?? 0),
  sesionesActivas: Number(pick(dto, 'sesionesActivas') ?? 0),
});

export const adaptDirectorio = (dto = {}) => ({
  id: pick(dto, 'idUsuario', 'id'),
  name: pick(dto, 'nombreCompleto') || '',
  nombreCompleto: pick(dto, 'nombreCompleto') || '',
  email: pick(dto, 'correoElectronico') || '',
  nombreUsuario: pick(dto, 'nombreUsuario') || '',
  rol: pick(dto, 'rol') || '',
  avatar: pick(dto, 'avatar') || iniciales(pick(dto, 'nombreCompleto') || ''),
  activo: booleano(pick(dto, 'activo'), true),
});

export const adaptRol = (dto = {}) => ({
  id: pick(dto, 'id', 'idRol'),
  nombre: pick(dto, 'nombre') || '',
  descripcion: pick(dto, 'descripcion') || '',
  nivel: Number(pick(dto, 'nivelAccesoId') ?? 0),
  nivelAccesoId: pick(dto, 'nivelAccesoId'),
  nivelAccesoNombre: pick(dto, 'nivelAccesoNombre') || '',
  activo: booleano(pick(dto, 'activo'), true),
  fechaCreacion: formatearFecha(pick(dto, 'fechaCreacion')),
});

export const adaptPermiso = (dto = {}) => ({
  id: pick(dto, 'id'),
  nombre: pick(dto, 'nombre') || '',
  clave: pick(dto, 'clave') || '',
  descripcion: pick(dto, 'descripcion') || '',
  orden: Number(pick(dto, 'orden') ?? 0),
  activo: booleano(pick(dto, 'activo'), true),
  categoria: pick(dto, 'categoria') || '',
});

// ── Carpetas y archivos ─────────────────────────────────────────────────────
export const adaptCarpeta = (dto = {}, indice = 0) => ({
  id: pick(dto, 'id'),
  nombre: pick(dto, 'nombre') || '',
  descripcion:
    pick(dto, 'descripcion') ||
    `${Number(pick(dto, 'totalArchivos') ?? 0)} archivo(s) en esta carpeta`,
  documentos: Number(pick(dto, 'totalArchivos') ?? 0),
  totalArchivos: Number(pick(dto, 'totalArchivos') ?? 0),
  totalSubcarpetas: Number(pick(dto, 'totalSubcarpetas') ?? 0),
  subcarpetas: (pick(dto, 'subcarpetas') || []).map(adaptCarpeta),
  tamano: Number(pick(dto, 'tamanoTotal') ?? 0),
  tamanoLegible: pick(dto, 'tamanoTotalLegible') || formatearBytes(pick(dto, 'tamanoTotal')),
  fechaActualizacion: formatearFecha(pick(dto, 'fechaModificacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
  carpetaPadreId: pick(dto, 'carpetaPadreId'),
  esPropietario: booleano(pick(dto, 'esPropietario')),
  nivelAcceso: pick(dto, 'nivelAcceso') || 'ninguno',
  permisos: Array.isArray(pick(dto, 'permisos')) ? pick(dto, 'permisos') : [],
  usuarioPropietarioId: pick(dto, 'usuarioPropietarioId'),
  moduloOrigen: pick(dto, 'moduloOrigen') || '',
  tipoPersona: pick(dto, 'tipoPersona') || '',
  activo: booleano(pick(dto, 'activo'), true),
  type: 'folder',
  ...colorPorIndice(indice),
});

const TIPO_ARCHIVO_UI = {
  pdf: 'pdf',
  word: 'document',
  excel: 'spreadsheet',
  imagen: 'image',
  image: 'image',
  otro: 'other',
};

export const adaptArchivo = (dto = {}) => ({
  id: pick(dto, 'id'),
  name: pick(dto, 'nombre') || '',
  nombre: pick(dto, 'nombre') || '',
  type: 'file',
  fileType: TIPO_ARCHIVO_UI[pick(dto, 'tipoArchivo')] || 'other',
  extension: pick(dto, 'extension') || '',
  size: pick(dto, 'tamanoLegible') || formatearBytes(pick(dto, 'tamano')),
  tamano: Number(pick(dto, 'tamano') ?? 0),
  modified: fechaRelativa(pick(dto, 'fechaModificacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  owner: pick(dto, 'nombrePropietario') || 'Yo',
  nombrePropietario: pick(dto, 'nombrePropietario') || '',
  carpetaId: pick(dto, 'carpetaId'),
  carpetaNombre: pick(dto, 'carpetaNombre') || '',
  esPropietario: booleano(pick(dto, 'esPropietario')),
  nivelAcceso: pick(dto, 'nivelAcceso') || 'ninguno',
  permisos: Array.isArray(pick(dto, 'permisos')) ? pick(dto, 'permisos') : [],
  status: pick(dto, 'status') || '',
  requerido: booleano(pick(dto, 'requerido')),
  moduloOrigen: pick(dto, 'moduloOrigen') || '',
  icon: pick(dto, 'tipoArchivo') === 'imagen' ? 'image' : 'document',
});

// ── Comparticiones ──────────────────────────────────────────────────────────
export const adaptComparticion = (dto = {}) => {
  const expiracion = pick(dto, 'fechaExpiracion');
  const expirada = expiracion ? new Date(expiracion).getTime() < Date.now() : false;
  return {
    id: pick(dto, 'id'),
    tipoRecurso: pick(dto, 'tipoRecurso') || '',
    recursoId: pick(dto, 'recursoId'),
    recursoNombre: pick(dto, 'nombreRecurso') || '',
    usuarioOrigenId: pick(dto, 'usuarioOrigenId'),
    usuarioDestinoId: pick(dto, 'usuarioDestinoId'),
    name: pick(dto, 'nombreUsuarioDestino') || 'Usuario',
    nombreUsuarioDestino: pick(dto, 'nombreUsuarioDestino') || '',
    nombreUsuarioOrigen: pick(dto, 'nombreUsuarioOrigen') || '',
    email: pick(dto, 'correoUsuarioDestino') || '',
    avatar: iniciales(pick(dto, 'nombreUsuarioDestino') || ''),
    role: capitalizar(pick(dto, 'permiso') || 'ver'),
    permiso: pick(dto, 'permiso') || 'ver',
    permissions: {
      ver: booleano(pick(dto, 'canVer')),
      leer: booleano(pick(dto, 'canLeer')),
      escribir: booleano(pick(dto, 'canEscribir')),
      modificar: booleano(pick(dto, 'canModificar')),
      eliminar: booleano(pick(dto, 'canEliminar')),
      imprimir: booleano(pick(dto, 'canImprimir')),
    },
    activo: booleano(pick(dto, 'activo'), true),
    fechaComparticion: formatearFechaHora(pick(dto, 'fechaComparticion')),
    fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
    fechaExpiracion: expiracion ? formatearFechaHora(expiracion) : '',
    fechaExpiracionISO: expiracion || null,
    expirada,
    lastAccess: formatearFechaHora(pick(dto, 'fechaComparticion')),
  };
};

// ── Notificaciones ──────────────────────────────────────────────────────────
export const adaptNotificacion = (dto = {}) => ({
  id: pick(dto, 'idNotificaciones', 'id'),
  tipo: pick(dto, 'tipo') || 'in_app',
  canal: pick(dto, 'canal') || 'in_app',
  remitente: pick(dto, 'nombreRemitente') || 'Sistema',
  destinatarioTipo: pick(dto, 'destinatarioTipo') || '',
  destinatarioEmail: pick(dto, 'destinatarioEmail') || '',
  destinatarioTelefono: pick(dto, 'destinatarioTelefono') || '',
  titulo: pick(dto, 'titulo') || 'Notificación',
  mensaje: pick(dto, 'mensaje') || '',
  estado: pick(dto, 'estado') || 'enviada',
  leida: booleano(pick(dto, 'leida')),
  fecha: formatearFechaHora(pick(dto, 'fechaEnvio')),
  fechaEnvio: formatearFechaHora(pick(dto, 'fechaEnvio')),
  fechaRelativa: fechaRelativa(pick(dto, 'fechaEnvio')),
});

// ── Trámites ────────────────────────────────────────────────────────────────
export const adaptDocumentoTramite = (dto = {}) => ({
  id: pick(dto, 'idDocumentoTramites', 'id'),
  carpetaId: pick(dto, 'carpetaId'),
  nombreCarpeta: pick(dto, 'nombreCarpeta') || '',
  tipoPersona: pick(dto, 'tipoPersona') || '',
  documentoRequeridoId: pick(dto, 'documentoRequeridoId'),
  nombreDocumentoRequerido: pick(dto, 'nombreDocumentoRequerido') || '',
  nombre: pick(dto, 'nombreDocumentoRequerido') || pick(dto, 'nombreArchivoOriginal') || '',
  tipoCampo: pick(dto, 'tipoCampo') || 'archivo',
  status: pick(dto, 'status') || 'pendiente',
  valorTexto: pick(dto, 'valorTexto') || '',
  archivoId: pick(dto, 'archivoId'),
  nombreArchivoOriginal: pick(dto, 'nombreArchivoOriginal') || '',
  tamanoArchivo: Number(pick(dto, 'tamanoArchivo') ?? 0),
  tamanoLegible: formatearBytes(pick(dto, 'tamanoArchivo')),
  tipoMime: pick(dto, 'tipoMime') || '',
  contenedorAzure: pick(dto, 'contenedorAzure') || '',
  rutaBlobAzure: pick(dto, 'rutaBlobAzure') || '',
  rutaAzure: pick(dto, 'rutaAzure') || '',
  eliminada: booleano(pick(dto, 'eliminada')),
  fechaSubida: formatearFechaHora(pick(dto, 'fechaSubida')),
  // Vigencia calculada por la API (OCR o vigencia del requisito).
  fechaVencimiento: pick(dto, 'fechaVencimiento') || '',
  diasParaVencer: dto.diasParaVencer ?? null,
  vencido: booleano(pick(dto, 'vencido')),
  porVencer: booleano(pick(dto, 'porVencer')),
  subidoPor: pick(dto, 'nombreSubidoPor') || '',
  fechaCreacion: formatearFechaHora(pick(dto, 'fechaCreacion')),
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
  // Estado visual usado por las tarjetas del módulo.
  estadoVisual: capitalizar(pick(dto, 'status') || 'pendiente'),
});

export const adaptDocumentoRequerido = (dto = {}) => ({
  id: pick(dto, 'idDocumentosRequeridos', 'id'),
  nombre: pick(dto, 'nombre') || '',
  tipoPersona: pick(dto, 'tipoPersona') || '',
  tipoCampo: pick(dto, 'tipoCampo') || 'archivo',
  placeholder: pick(dto, 'placeholder') || '',
  orden: Number(pick(dto, 'orden') ?? 0),
  activo: booleano(pick(dto, 'activo'), true),
});

// ── Panel ───────────────────────────────────────────────────────────────────
export const adaptEstadoSistema = (dto = {}) => ({
  id: pick(dto, 'idEstadoSistema', 'id'),
  nombreServicio: pick(dto, 'nombreServicio') || '',
  estado: pick(dto, 'estado') || 'desconocido',
  descripcion: pick(dto, 'descripcion') || '',
  fechaVerificacion: formatearFechaHora(pick(dto, 'fechaVerificacion')),
  operativo: normalizarTexto(pick(dto, 'estado') || '') === 'operativo',
});

export const adaptConfiguracion = (dto = {}) => ({
  id: pick(dto, 'idConfiguracionesSistema', 'id'),
  clave: pick(dto, 'clave') || '',
  valor: pick(dto, 'valor') ?? '',
  tipo: pick(dto, 'tipo') || 'string',
  descripcion: pick(dto, 'descripcion') || '',
  fechaModificacion: formatearFechaHora(pick(dto, 'fechaModificacion')),
});

export const adaptRecursos = (dto = {}) => ({
  cpu: Number(pick(dto, 'porcentajeCpu') ?? 0),
  memoria: Number(pick(dto, 'porcentajeMemoria') ?? 0),
  almacenamiento: Number(pick(dto, 'porcentajeAlmacenamiento') ?? 0),
  totalGb: Number(pick(dto, 'almacenamientoTotalGb') ?? 0),
  usadoGb: Number(pick(dto, 'almacenamientoUsadoGb') ?? 0),
  disponibleGb: Number(pick(dto, 'almacenamientoDisponibleGb') ?? 0),
  fechaRegistro: formatearFechaHora(pick(dto, 'fechaRegistro')),
});

export default {
  adaptBanco,
  adaptBancoPrimerPiso,
  adaptCuentaBancaria,
  adaptPlataforma,
  adaptCuentaFintech,
  adaptDominio,
  adaptGiro,
  adaptUsuario,
  adaptDirectorio,
  adaptRol,
  adaptPermiso,
  adaptCarpeta,
  adaptArchivo,
  adaptComparticion,
  adaptNotificacion,
  adaptDocumentoTramite,
  adaptDocumentoRequerido,
  adaptEstadoSistema,
  adaptConfiguracion,
  adaptRecursos,
};
