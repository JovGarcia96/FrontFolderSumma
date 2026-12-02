import api from '../http';
import endpoints from '../endpoints';

/**
 * Catálogos financieros: bancos, banca de primer piso, plataformas fintech,
 * dominios, giros comerciales, niveles de acceso y roles.
 *
 * Cada catálogo expone el mismo CRUD para que las pantallas compartan el
 * patrón de mutaciones y la invalidación de caché.
 */
const crearCrud = (rutas) => ({
  async listar(params) {
    const { data } = await api.get(
      typeof rutas.list === 'function' ? rutas.list(params) : rutas.list
    );
    return data;
  },
  async obtener(id) {
    const { data } = await api.get(rutas.byId(id));
    return data;
  },
  async crear(payload) {
    const { data } = await api.post(rutas.create, payload);
    return data;
  },
  async actualizar(id, payload) {
    const { data } = await api.put(rutas.update(id), payload);
    return data;
  },
  async eliminar(id) {
    await api.delete(rutas.remove(id));
    return true;
  },
});

export const bancosService = crearCrud(endpoints.bancos);
export const bancaPrimerPisoService = crearCrud(endpoints.bancaPrimerPiso);
export const plataformasFintechService = crearCrud(endpoints.plataformasFintech);
export const cuentasFintechService = crearCrud(endpoints.cuentasFintech);
export const dominiosService = crearCrud(endpoints.dominios);
export const nivelesAccesoService = crearCrud({
  list: endpoints.catalogos.nivelesAcceso,
  byId: endpoints.catalogos.nivelAccesoById,
  create: endpoints.catalogos.nivelesAcceso,
  update: endpoints.catalogos.nivelAccesoById,
  remove: endpoints.catalogos.nivelAccesoById,
});
export const rolesService = crearCrud({
  list: endpoints.catalogos.roles,
  byId: endpoints.catalogos.rolById,
  create: endpoints.catalogos.crearRol,
  update: endpoints.catalogos.actualizarRol,
  remove: endpoints.catalogos.eliminarRol,
});

export const cuentasBancariasService = crearCrud(endpoints.cuentasBancarias);

/** Giros comerciales con su relación N:M con dominios. */
export const girosService = {
  ...crearCrud(endpoints.giros),
  async dominios(giroId) {
    const { data } = await api.get(endpoints.giros.dominios(giroId));
    return data;
  },
  async asociarDominio(giroId, dominioId) {
    const { data } = await api.post(endpoints.giros.asociarDominio(giroId), {
      dominioId,
    });
    return data;
  },
  async desasociarDominio(giroId, dominioId) {
    await api.delete(endpoints.giros.desasociarDominio(giroId, dominioId));
    return true;
  },
};
