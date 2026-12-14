/**
 * Persistencia de la sesión.
 *
 * Decisiones:
 * - El token de acceso y el refresh token viven en localStorage bajo una clave
 *   propia ("findrive.session"). No se guardan contraseñas ni hashes.
 * - Se conserva el refresh token porque el backend lo rota en cada renovación;
 *   si se guardara solo en memoria, un F5 obligaría a iniciar sesión otra vez.
 * - Se eliminan las claves heredadas ("userToken", "userData") que usaba el
 *   login simulado anterior, para no dejar sesiones zombis.
 *
 * Riesgo conocido: localStorage es accesible desde JavaScript. Se mitiga con
 * una política CSP estricta en el hosting y evitando innerHTML con datos de la
 * API. Si más adelante se migra a cookies httpOnly, solo cambia este archivo.
 */

const CLAVE_SESION = 'findrive.session';
const CLAVES_HEREDADAS = ['userToken', 'userData', 'refreshToken'];

const esNavegador = () => typeof window !== 'undefined' && !!window.localStorage;

const normalizar = (valor) => {
  if (!valor || typeof valor !== 'object') return null;
  const {
    accessToken,
    refreshToken,
    expiresAt,
    user,
    permissions,
    permissionsResource,
    requiereCambioPassword,
    requiereConfigurarDobleFactor,
  } = valor;

  if (!accessToken) return null;

  return {
    accessToken,
    refreshToken: refreshToken || null,
    // El backend devuelve ExpiraEn en ISO; se guarda en milisegundos.
    expiresAt: expiresAt ? new Date(expiresAt).getTime() : null,
    user: user || null,
    permissions: Array.isArray(permissions) ? permissions : [],
    permissionsResource: Array.isArray(permissionsResource)
      ? permissionsResource
      : [],
    // La bandera se refresca en cada login/me; no concede permisos por sí sola.
    requiereCambioPassword: Boolean(requiereCambioPassword),
    // true mientras el usuario nuevo (o en su primer ingreso) no active el 2FA.
    requiereConfigurarDobleFactor: Boolean(requiereConfigurarDobleFactor),
  };
};

export const tokenStorage = {
  get() {
    if (!esNavegador()) return null;
    try {
      return normalizar(JSON.parse(window.localStorage.getItem(CLAVE_SESION)));
    } catch {
      return null;
    }
  },

  set(sesion) {
    if (!esNavegador()) return null;
    const valor = normalizar(sesion);
    if (!valor) return null;
    window.localStorage.setItem(CLAVE_SESION, JSON.stringify(valor));
    return valor;
  },

  update(patch) {
    const actual = this.get();
    if (!actual) return null;
    const actualizada = { ...actual, ...patch };
    this.set(actualizada);
    return normalizar(actualizada);
  },

  clear() {
    if (!esNavegador()) return;
    window.localStorage.removeItem(CLAVE_SESION);
    CLAVES_HEREDADAS.forEach((clave) => window.localStorage.removeItem(clave));
  },

  getAccessToken() {
    return this.get()?.accessToken || null;
  },

  getRefreshToken() {
    return this.get()?.refreshToken || null;
  },

  /** True cuando el token expiró o está a menos de 30 segundos de expirar. */
  estaPorExpirar(margenMs = 30000) {
    const sesion = this.get();
    if (!sesion?.expiresAt) return false;
    return Date.now() >= sesion.expiresAt - margenMs;
  },
};

export default tokenStorage;
