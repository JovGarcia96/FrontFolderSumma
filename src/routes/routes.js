import Login from '../components/login/login';
import DashboardMain from '../components/dashboard_main/dashboard_main';
import TramitesNotariales from '../components/tramites_notariales/tramites_notariales';
import Bank from '../components/bank/bank';
import GirosComerciales from '../components/giroscomerciales/girsocomerciales';
import BancaSegundoPiso from '../components/banca_segundopiso/banca_segundopiso';
import Dominios from '../components/dominios/dominios';
import BancaPrimerPiso from '../components/banca_primerpiso/banca_primerpiso';
import ErrorService from '../components/errorservice/errorservice';
import Error404 from '../components/error404/error404';
import PanelControl from '../components/paneldecontrol/paneldecontrol';
import Notificaciones from '../components/notificacionesdata/notificaciones';
import MisArchivos from '../components/mis_archivos/mis-archivos';
import CambioPassword from '../components/cambio-password/cambio-password';
import ControlExpedientes from '../components/control_expedientes/control-expedientes';
import Sesiones from '../components/sesiones/sesiones';
import DobleFactor from '../components/seguridad/doble_factor';

/**
 * Rutas de la aplicación.
 *
 * `permiso` es la clave del permiso de módulo (tabla permisos_modulo) que se
 * compara con los permisos del JWT. `publica: true` solo aplica al login y a
 * las dos pantallas de error, que no consumen datos ni exponen información.
 */
const routes = [
  {
    path: '/cambiar-password',
    Component: CambioPassword,
    title: 'Cambiar contraseña',
  },
  {
    path: '/login',
    Component: Login,
    title: 'Iniciar sesión',
    publica: true,
  },
  {
    path: '/dashboard',
    Component: DashboardMain,
    title: 'Dashboard principal',
    permiso: 'inicio',
  },
  {
    path: '/tramites_notariales',
    Component: TramitesNotariales,
    title: 'Trámites notariales',
    permiso: 'tramites-notariales',
  },
  {
    path: '/control-expedientes',
    Component: ControlExpedientes,
    title: 'Control de expedientes',
    permiso: 'tramites-notariales',
  },
  {
    path: '/bank',
    Component: Bank,
    title: 'Bancos',
    permiso: 'banco',
  },
  {
    path: '/giroscomerciales',
    Component: GirosComerciales,
    title: 'Giros comerciales',
    permiso: 'giros-comerciales',
  },
  {
    path: '/banca_primerpiso',
    Component: BancaPrimerPiso,
    title: 'Banca primer piso',
    permiso: 'banca-primer-piso',
  },
  {
    path: '/banca_segundopiso',
    Component: BancaSegundoPiso,
    title: 'Banca segundo piso',
    permiso: 'banca-segundo-piso',
  },
  {
    path: '/dominios',
    Component: Dominios,
    title: 'Dominios',
    permiso: 'dominios',
  },
  {
    path: '/errrorservice',
    Component: ErrorService,
    title: 'Error de servicio',
    publica: true,
  },
  {
    path: '/error404',
    Component: Error404,
    title: 'Página no encontrada',
    publica: true,
  },
  {
    path: '/paneldecontrol',
    Component: PanelControl,
    title: 'Panel de control',
    permiso: 'panel-control',
  },
  {
    // Cualquier usuario autenticado puede activar su propio doble factor.
    path: '/seguridad/2fa',
    Component: DobleFactor,
    title: 'Doble factor',
  },
  {
    path: '/notificaciones',
    Component: Notificaciones,
    title: 'Notificaciones',
    permiso: 'enviar-notificaciones',
  },
  {
    path: '/mis-archivos',
    Component: MisArchivos,
    title: 'Mis archivos',
    permiso: 'mis-archivos',
  },
  {
    // Solo super administradores (nivel de acceso 1). El backend responde 403
    // a cualquier otro nivel aunque llegue a la URL.
    path: '/sesiones',
    Component: Sesiones,
    title: 'Sesiones de usuarios',
    soloSuperAdmin: true,
  },
];

export default routes;
