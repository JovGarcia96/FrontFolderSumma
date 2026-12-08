import { normalizarTexto } from '../../utils/format';

/**
 * Constantes y ayudas de presentación de "Control de Expedientes".
 *
 * Todo lo que traduce el contrato de la API (estados, validaciones, días de
 * vencimiento) a texto y color en español vive aquí, para que las tarjetas y
 * los diálogos no repitan condiciones.
 */

/** Prefijo de la familia ['tramites', ...]: invalida resumen, expediente y vencimientos. */
export const CLAVE_TRAMITES = ['tramites'];

export const FILTROS = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'completos', etiqueta: 'Completos' },
  { valor: 'faltantes', etiqueta: 'Con faltantes' },
  { valor: 'vencidos', etiqueta: 'Vencidos' },
  { valor: 'por_vencer', etiqueta: 'Por vencer' },
];

export const ESTADOS_REQUISITO = {
  presente: { etiqueta: 'Presente', clases: 'bg-green-100 text-green-700 border-green-200' },
  faltante: { etiqueta: 'Faltante', clases: 'bg-gray-100 text-gray-600 border-gray-200' },
  vencido: { etiqueta: 'Vencido', clases: 'bg-red-100 text-red-700 border-red-200' },
  por_vencer: { etiqueta: 'Por vencer', clases: 'bg-amber-100 text-amber-700 border-amber-200' },
  observado: { etiqueta: 'Observado', clases: 'bg-purple-100 text-purple-700 border-purple-200' },
};

export const ESTADOS_VALIDACION = {
  sin_analizar: { etiqueta: 'Sin analizar', clases: 'bg-gray-100 text-gray-600 border-gray-200' },
  valido: { etiqueta: 'Válido', clases: 'bg-green-100 text-green-700 border-green-200' },
  observado: { etiqueta: 'Observado', clases: 'bg-purple-100 text-purple-700 border-purple-200' },
  rechazado: { etiqueta: 'Rechazado', clases: 'bg-red-100 text-red-700 border-red-200' },
};

export const PERMISOS_COMPARTIR = [
  { valor: 'leer', etiqueta: 'Lectura', descripcion: 'Puede consultar los documentos del expediente.' },
  { valor: 'editar', etiqueta: 'Escritura', descripcion: 'Puede consultar y modificar el expediente.' },
  { valor: 'compartir', etiqueta: 'Administración', descripcion: 'Puede administrar el expediente y sus accesos.' },
];

export const DIAS_EXPIRACION = [
  { valor: '7', etiqueta: '7 días' },
  { valor: '15', etiqueta: '15 días' },
  { valor: '30', etiqueta: '30 días' },
  { valor: '90', etiqueta: '90 días' },
  { valor: '', etiqueta: 'Sin expiración' },
];

export const estadoRequisito = (estado) =>
  ESTADOS_REQUISITO[estado] || { etiqueta: 'Sin estado', clases: 'bg-gray-100 text-gray-600 border-gray-200' };

export const estadoValidacion = (estado) =>
  ESTADOS_VALIDACION[estado] || { etiqueta: 'Sin analizar', clases: 'bg-gray-100 text-gray-600 border-gray-200' };

export const etiquetaTipoPersona = (tipo) =>
  tipo === 'moral' ? 'Persona moral' : tipo === 'fisica' ? 'Persona física' : 'Sin tipo';

/** "Vigencia 3 meses", "Vigencia 3 años", "Vigencia 45 días"; null si no aplica. */
export const textoVigencia = (dias) => {
  const numero = Number(dias);
  if (!numero || numero <= 0) return null;
  if (numero % 365 === 0) {
    const anios = numero / 365;
    return anios === 1 ? 'Vigencia 1 año' : `Vigencia ${anios} años`;
  }
  if (numero % 30 === 0) {
    const meses = numero / 30;
    return meses === 1 ? 'Vigencia 1 mes' : `Vigencia ${meses} meses`;
  }
  return `Vigencia ${numero} días`;
};

/** "Vence en 12 días", "Vence hoy", "Vencido hace 3 días"; null si no aplica. */
export const textoDias = (dias) => {
  if (dias === null || dias === undefined) return null;
  const numero = Number(dias);
  if (Number.isNaN(numero)) return null;
  if (numero === 0) return 'Vence hoy';
  if (numero === 1) return 'Vence mañana';
  if (numero > 1) return `Vence en ${numero} días`;
  if (numero === -1) return 'Vencido hace 1 día';
  return `Vencido hace ${Math.abs(numero)} días`;
};

export const claseDias = (dias) => {
  if (dias === null || dias === undefined) return 'text-gray-500';
  const numero = Number(dias);
  if (numero < 0) return 'text-red-600';
  if (numero <= 30) return 'text-amber-600';
  return 'text-green-600';
};

export const colorCompletitud = (porcentaje) => {
  const valor = Number(porcentaje) || 0;
  if (valor >= 100) return 'bg-green-500';
  if (valor >= 60) return 'bg-blue-500';
  if (valor >= 30) return 'bg-amber-500';
  return 'bg-red-500';
};

export const textoCompletitud = (porcentaje) => `${Number(porcentaje) || 0}%`;

/** Filtra expedientes por nombre/propietario y por el estado elegido. */
export const filtrarExpedientes = (expedientes, busqueda, filtro) => {
  const termino = normalizarTexto(busqueda || '');
  return expedientes.filter((expediente) => {
    if (termino) {
      const nombre = normalizarTexto(expediente.nombre || '');
      const propietario = normalizarTexto(expediente.propietario || '');
      if (!nombre.includes(termino) && !propietario.includes(termino)) return false;
    }
    switch (filtro) {
      case 'completos':
        return (expediente.completitud || 0) >= 100;
      case 'faltantes':
        return (expediente.faltantes || 0) > 0;
      case 'vencidos':
        return (expediente.vencidos || 0) > 0;
      case 'por_vencer':
        return (expediente.porVencer || 0) > 0;
      default:
        return true;
    }
  });
};
