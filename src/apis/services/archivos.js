import api from '../http';
import endpoints from '../endpoints';
import { UPLOAD_TIMEOUT_MS } from '../url';

/**
 * Archivos y carpetas.
 *
 * Almacenamiento: el binario vive en Azure Blob Storage (contenedor
 * configurado en el backend). El frontend nunca recibe la cadena de conexión
 * ni una URL de blob: descarga a través de la API para que la ACL se aplique
 * también al contenido. Ver docs/ALMACENAMIENTO.md.
 */

const progreso = (callback) => (evento) => {
  if (!callback || !evento.total) return;
  callback(Math.round((evento.loaded * 100) / evento.total));
};

export const archivosService = {
  async listar({ carpetaId, buscar, incluirCompartidos = true } = {}) {
    const { data } = await api.get(
      endpoints.archivos.list({ carpetaId, buscar, incluirCompartidos })
    );
    return data;
  },

  async obtener(archivoId) {
    const { data } = await api.get(endpoints.archivos.byId(archivoId));
    return data;
  },

  /**
   * Sube un archivo al contenedor de Azure (a través de la API).
   * @param {File} archivo
   * @param {{carpetaId?: number, moduloOrigen?: string, onProgress?: (p:number)=>void}} opciones
   */
  async subir(archivo, { carpetaId = null, moduloOrigen = 'mis_archivos', onProgress } = {}) {
    const formulario = new FormData();
    formulario.append('Archivo', archivo);
    if (carpetaId) formulario.append('IdCarpeta', String(carpetaId));
    if (moduloOrigen) formulario.append('ModuloOrigen', moduloOrigen);

    const { data } = await api.post(endpoints.archivos.upload, formulario, {
      timeout: UPLOAD_TIMEOUT_MS,
      // El navegador debe poner el boundary; no se fija Content-Type.
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: progreso(onProgress),
    });
    return data;
  },

  /** Descarga el binario como Blob (respeta la ACL del archivo). */
  async descargar(archivoId, { onProgress } = {}) {
    const respuesta = await api.get(endpoints.archivos.descargar(archivoId), {
      responseType: 'blob',
      timeout: UPLOAD_TIMEOUT_MS,
      onDownloadProgress: progreso(onProgress),
    });
    return {
      blob: respuesta.data,
      nombre: nombreDesdeContentDisposition(respuesta.headers['content-disposition']),
      tipo: respuesta.headers['content-type'],
    };
  },

  /**
   * Contenido para la vista previa del visor. Exige permiso de "ver" (no de descargar):
   * el backend responde inline y registra la visualización en el historial.
   */
  async ver(archivoId) {
    const respuesta = await api.get(endpoints.archivos.ver(archivoId), {
      responseType: 'blob',
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return {
      blob: respuesta.data,
      tipo: respuesta.headers['content-type'],
    };
  },

  /** URL para abrir en una pestaña; requiere token, por eso se usa el blob. */
  async abrirEnPestana(archivoId) {
    const { blob, tipo } = await this.descargar(archivoId);
    const url = URL.createObjectURL(new Blob([blob], { type: tipo }));
    window.open(url, '_blank', 'noopener,noreferrer');
    // Se libera cuando la pestaña ya cargó el contenido.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  async misSubidas(limite = 50) {
    const { data } = await api.get(endpoints.archivos.misSubidas(limite));
    return data;
  },

  async subidasUsuarios(limite = 20) {
    const { data } = await api.get(endpoints.archivos.subidasUsuarios(limite));
    return data;
  },

  async historial(archivoId) {
    const { data } = await api.get(endpoints.archivos.historial(archivoId));
    return data;
  },

  async renombrar(archivoId, nombre) {
    const { data } = await api.put(endpoints.archivos.update(archivoId), {
      nombre,
      moverArchivo: false,
    });
    return data;
  },

  async mover(archivoId, nombre, carpetaId) {
    const { data } = await api.put(endpoints.archivos.update(archivoId), {
      nombre,
      idCarpeta: carpetaId ?? null,
      moverArchivo: true,
    });
    return data;
  },

  async eliminar(archivoId) {
    await api.delete(endpoints.archivos.remove(archivoId));
    return true;
  },
};

export const carpetasService = {
  async listar({ carpetaPadreId, buscar, moduloOrigen, incluirCompartidas = true } = {}) {
    const { data } = await api.get(
      endpoints.carpetas.list({ carpetaPadreId, buscar, moduloOrigen, incluirCompartidas })
    );
    return data;
  },

  async arbol() {
    const { data } = await api.get(endpoints.carpetas.arbol);
    return data;
  },

  async obtener(carpetaId) {
    const { data } = await api.get(endpoints.carpetas.byId(carpetaId));
    return data;
  },

  async crear({ nombre, carpetaPadreId = null, moduloOrigen = 'mis_archivos', tipoPersona = null }) {
    const { data } = await api.post(endpoints.carpetas.create, {
      nombre,
      carpetaPadreId,
      moduloOrigen,
      tipoPersona,
    });
    return data;
  },

  async renombrar(carpetaId, nombre) {
    const { data } = await api.put(endpoints.carpetas.update(carpetaId), {
      nombre,
      moverCarpeta: false,
    });
    return data;
  },

  async mover(carpetaId, nombre, carpetaPadreId) {
    const { data } = await api.put(endpoints.carpetas.update(carpetaId), {
      nombre,
      carpetaPadreId: carpetaPadreId ?? null,
      moverCarpeta: true,
    });
    return data;
  },

  async eliminar(carpetaId) {
    await api.delete(endpoints.carpetas.remove(carpetaId));
    return true;
  },
};

/** Lee el nombre del archivo del header Content-Disposition (RFC 5987 incluido). */
export function nombreDesdeContentDisposition(header = '') {
  if (!header) return 'archivo';
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1]);
    } catch {
      return utf8[1];
    }
  }
  const simple = /filename="?([^";]+)"?/i.exec(header);
  return simple ? simple[1] : 'archivo';
}

/** Guarda un blob en el equipo del usuario. */
export function guardarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre || 'archivo';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default archivosService;
