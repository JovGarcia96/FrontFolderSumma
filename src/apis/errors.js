/**
 * Errores uniformes para toda la aplicación.
 *
 * ASP.NET Core puede responder de tres formas distintas:
 * - ProblemDetails ({ title, detail, status }).
 * - ValidationProblemDetails ({ errors: { Campo: ["mensaje"] } }).
 * - DTO propio ({ mensaje: "..." }) en los controladores.
 * Aquí se convierten a un solo objeto para que las pantallas muestren un
 * mensaje útil y, cuando aplica, resalten el campo con error.
 */

export class ApiError extends Error {
  constructor(mensaje, { status = 0, campos = {}, codigo = null, causa = null } = {}) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.campos = campos;
    this.codigo = codigo;
    this.causa = causa;
  }

  get esSinConexion() {
    return this.status === 0;
  }

  get esNoAutorizado() {
    return this.status === 401;
  }

  get esProhibido() {
    return this.status === 403;
  }

  get esNoEncontrado() {
    return this.status === 404;
  }

  get esValidacion() {
    return this.status === 400 && Object.keys(this.campos).length > 0;
  }
}

const MENSAJES_POR_ESTADO = {
  400: 'La solicitud tiene datos inválidos.',
  401: 'Tu sesión expiró o las credenciales no son válidas.',
  403: 'No tienes permisos para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'La operación entra en conflicto con datos existentes.',
  413: 'El archivo supera el tamaño permitido.',
  415: 'El tipo de archivo no está permitido.',
  422: 'Los datos enviados no se pueden procesar.',
  429: 'Demasiados intentos. Espera un momento antes de volver a intentar.',
  500: 'Ocurrió un error interno en el servidor.',
  502: 'El servidor no está disponible en este momento.',
  503: 'El servicio está en mantenimiento. Intenta más tarde.',
};

/** Extrae los mensajes por campo de un ValidationProblemDetails. */
const extraerCampos = (data) => {
  const campos = {};
  if (!data || typeof data !== 'object') return campos;

  const origen = data.errors || data.Errors;
  if (!origen || typeof origen !== 'object') return campos;

  Object.entries(origen).forEach(([campo, mensajes]) => {
    const texto = Array.isArray(mensajes) ? mensajes.join(' ') : String(mensajes);
    // ASP.NET prefija a veces con "$." o "dto."; se limpia para casar con el formulario.
    const clave = campo.replace(/^\$\./, '').replace(/^dto\./i, '');
    campos[clave] = texto;
  });

  return campos;
};

const primerMensaje = (campos) => Object.values(campos)[0] || null;

export const toApiError = (
  error,
  mensajePorDefecto = 'No fue posible completar la operación.'
) => {
  if (error instanceof ApiError) return error;

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return new ApiError(
      'La operación tardó demasiado. Revisa tu conexión e inténtalo de nuevo.',
      { status: 0, causa: error }
    );
  }

  if (error?.message === 'Network Error' || !error?.response) {
    return new ApiError(
      'No se pudo conectar con el servidor. Verifica que la API esté en línea.',
      { status: 0, causa: error }
    );
  }

  const { status, data } = error.response;
  const campos = extraerCampos(data);

  const mensaje =
    (typeof data === 'string' && data) ||
    data?.mensaje ||
    data?.Mensaje ||
    data?.message ||
    primerMensaje(campos) ||
    data?.detail ||
    data?.title ||
    MENSAJES_POR_ESTADO[status] ||
    mensajePorDefecto;

  return new ApiError(mensaje, {
    status,
    campos,
    codigo: data?.code || data?.codigo || null,
    causa: error,
  });
};

export default ApiError;
