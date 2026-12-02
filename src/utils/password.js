/**
 * Política de contraseñas del frontend.
 *
 * Decisión del proyecto: el formato de almacenamiento es PBKDF2-SHA256
 * (100 000 iteraciones, sal por usuario) y lo aplica SIEMPRE el backend.
 * El frontend no hashea ni transforma la contraseña: enviarla tal cual por
 * HTTPS es más seguro que inventar un esquema en el navegador, y permite que
 * los formatos heredados (texto plano/SHA-256) se validen y migren en el
 * primer acceso correcto.
 *
 * Reglas (deben coincidir con ValidarContrasena del backend):
 * - Mínimo 10 caracteres (más largo que el típico 8: es una banca).
 * - Al menos una mayúscula, una minúscula, un número y un símbolo.
 * - Sin espacios al inicio o al final (se conservan los internos).
 * - No puede contener el nombre de usuario ni el correo.
 */

export const LONGITUD_MINIMA = 10;

const SIMBOLOS = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/;

export const validarContrasena = (contrasena, { usuario, correo } = {}) => {
  const errores = [];
  const valor = contrasena || '';

  if (valor.length < LONGITUD_MINIMA) {
    errores.push(`Debe tener al menos ${LONGITUD_MINIMA} caracteres.`);
  }
  if (!/[A-ZÁÉÍÓÚÑ]/.test(valor)) errores.push('Debe incluir una mayúscula.');
  if (!/[a-záéíóúñ]/.test(valor)) errores.push('Debe incluir una minúscula.');
  if (!/\d/.test(valor)) errores.push('Debe incluir un número.');
  if (!SIMBOLOS.test(valor)) errores.push('Debe incluir un símbolo (!@#$%...).');
  if (valor !== valor.trim()) {
    errores.push('No debe empezar ni terminar con espacios.');
  }
  if (usuario && valor.toLowerCase().includes(usuario.toLowerCase())) {
    errores.push('No debe contener el nombre de usuario.');
  }
  if (correo && valor.toLowerCase().includes(correo.toLowerCase().split('@')[0])) {
    errores.push('No debe contener el correo electrónico.');
  }

  const criterios = [
    valor.length >= LONGITUD_MINIMA,
    /[A-ZÁÉÍÓÚÑ]/.test(valor),
    /[a-záéíóúñ]/.test(valor),
    /\d/.test(valor),
    SIMBOLOS.test(valor),
  ];
  const cumplidos = criterios.filter(Boolean).length;

  return {
    valida: errores.length === 0,
    errores,
    fuerza: cumplidos, // 0-5, para la barra visual
    porcentaje: Math.round((cumplidos / criterios.length) * 100),
  };
};

/** Genera una contraseña temporal legible (para mostrarla una sola vez). */
export const generarPasswordTemporal = (longitud = 14) => {
  const mayusculas = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const minusculas = 'abcdefghijkmnopqrstuvwxyz';
  const numeros = '23456789';
  const simbolos = '!@#$%&*?';
  const todos = mayusculas + minusculas + numeros + simbolos;

  const aleatorio = (cadena) => {
    const valores = new Uint32Array(1);
    window.crypto.getRandomValues(valores);
    return cadena[valores[0] % cadena.length];
  };

  const base = [
    aleatorio(mayusculas),
    aleatorio(minusculas),
    aleatorio(numeros),
    aleatorio(simbolos),
  ];
  while (base.length < longitud) base.push(aleatorio(todos));

  // Fisher-Yates con crypto para que los primeros caracteres no sean predecibles.
  for (let i = base.length - 1; i > 0; i -= 1) {
    const valores = new Uint32Array(1);
    window.crypto.getRandomValues(valores);
    const j = valores[0] % (i + 1);
    [base[i], base[j]] = [base[j], base[i]];
  }

  return base.join('');
};

/** Presets de expiración para compartir (en horas). */
export const PRESETS_EXPIRACION = [
  { etiqueta: '24 horas', horas: 24 },
  { etiqueta: '7 días', horas: 24 * 7 },
  { etiqueta: '30 días', horas: 24 * 30 },
  { etiqueta: 'Sin vencimiento', horas: null },
];

/** Convierte un preset en ISO local para enviarlo al backend. */
export const fechaExpiracionDesdePreset = (horas) => {
  if (!horas) return null;
  const fecha = new Date(Date.now() + horas * 60 * 60 * 1000);
  return fecha.toISOString();
};
