import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import { 
  ArrowLeft,
  Send,
  Mail,
  MessageCircle,
  Bell,
  CheckCircle,
  XCircle,
  Loader2,
  Inbox,
  Radio,
  FolderUp
} from "lucide-react";
import toast from 'react-hot-toast';
import {
  useNotificacionesEnviadas,
  useNotificacionesResumen,
} from '../../hooks/queries';
import { adaptNotificacion } from '../../apis/adapters';
import notificacionesService from '../../apis/services/notificaciones';
import usuariosService from '../../apis/services/usuarios';
import useApiMutation from '../../hooks/useApiMutation';
import { queryKeys } from '../../query/queryClient';
import { capitalizar } from '../../utils/format';
import { useSession } from '../../context/SessionContext';
import AvisosCanales from './avisos-canales';
import HistorialSubidas from './historial-subidas';

/**
 * Envío de notificaciones multicanal.
 *
 * Cada formulario llama a POST /api/Notificaciones con el tipo y el alcance que
 * acepta el backend (app, email, whatsapp, webpush). El estado "pendiente" del
 * botón sale de la mutación (isPending), nunca de un temporizador, y el estado
 * real del envío lo decide el servidor. El historial y el resumen se leen de
 * /api/Notificaciones.
 *
 * La página se divide en tres secciones:
 * 1. "Mis notificaciones": formularios de envío y bandeja del usuario.
 * 2. "Avisos por evento y canales": entregas por correo, WhatsApp y Web Push
 *    de los avisos que generan los eventos de documentos y carpetas.
 * 3. "Historial de subidas": totales por usuario (administrador) o el
 *    historial propio (cualquier usuario).
 */

const SECCIONES = [
  { clave: 'mis', etiqueta: 'Mis notificaciones', Icono: Inbox },
  { clave: 'avisos', etiqueta: 'Avisos por evento y canales', Icono: Radio },
  { clave: 'subidas', etiqueta: 'Historial de subidas', Icono: FolderUp },
];

// Prefijo de la familia ['notificaciones', ...] de queryKeys.notificaciones /
// queryKeys.notificacionesResumen: invalida bandeja, filtros y resumen.
const CLAVE_NOTIFICACIONES = ['notificaciones'];

const INVALIDAR_NOTIFICACIONES = [
  CLAVE_NOTIFICACIONES, // prefijo: cualquier bandeja, incluida la del encabezado
  queryKeys.notificaciones({}),
  queryKeys.notificacionesResumen,
];

const ICONOS_CANAL = {
  in_app: Bell,
  email: Mail,
  whatsapp: MessageCircle,
  webpush: Bell,
};

const ESTILOS_CANAL = {
  in_app: 'bg-blue-100 text-blue-600',
  email: 'bg-purple-100 text-purple-600',
  whatsapp: 'bg-green-100 text-green-600',
  webpush: 'bg-orange-100 text-orange-600',
};

const ESTADOS_ENVIO = {
  enviada: 'bg-green-100 text-green-800',
  pendiente: 'bg-yellow-100 text-yellow-800',
  error: 'bg-red-100 text-red-800',
  fallida: 'bg-red-100 text-red-800',
};

const canalDe = (notificacion) => {
  const canal = String(notificacion.canal || notificacion.tipo || 'in_app').toLowerCase();
  return canal === 'app' ? 'in_app' : canal;
};

const Notificaciones = () => {
  const navigate = useNavigate();
  const { esAdministrador } = useSession();

  // Sección visible: bandeja, avisos por evento o historial de subidas.
  const [seccion, setSeccion] = useState('mis');
  
  // Estados para los formularios
  const [inAppMessage, setInAppMessage] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [whatsappTo, setWhatsappTo] = useState('');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');

  const handleNavigation = (path) => {
    navigate(path);
  };

  // ── Lecturas: historial de la bandeja y resumen ───────────────────────────
  const historialQuery = useNotificacionesEnviadas();
  const resumenQuery = useNotificacionesResumen();

  const historial = useMemo(
    () => (Array.isArray(historialQuery.data) ? historialQuery.data : []).map((dto) => adaptNotificacion(dto)),
    [historialQuery.data]
  );

  const resumen = resumenQuery.data;

  // ── Mutaciones: una por canal para que isPending sea independiente ────────
  const enviarInApp = useApiMutation(
    ({ mensaje }) =>
      notificacionesService.enviar({
        tipo: 'app',
        canal: 'in_app',
        destinatarioTipo: 'todos',
        mensaje,
      }),
    { invalidate: INVALIDAR_NOTIFICACIONES }
  );

  const enviarEmail = useApiMutation(
    async ({ destinatarioEmail, titulo, mensaje }) => {
      // El backend entrega correos solo a usuarios internos: se resuelve el
      // destinatario en el directorio antes de crear la notificación.
      const directorio = await usuariosService.directorio({ busqueda: destinatarioEmail, limite: 50 });
      const lista = Array.isArray(directorio) ? directorio : directorio?.items || [];
      const usuario = lista.find(
        (item) => String(item.correoElectronico || '').toLowerCase() === destinatarioEmail.toLowerCase()
      );

      if (!usuario) {
        throw new Error('El correo no pertenece a un usuario activo: la API solo entrega notificaciones a usuarios internos.');
      }

      return notificacionesService.enviar({
        tipo: 'email',
        canal: 'email',
        destinatarioTipo: 'especifico',
        destinatarioUsuarioId: usuario.idUsuario,
        destinatarioEmail,
        titulo,
        mensaje,
      });
    },
    { invalidate: INVALIDAR_NOTIFICACIONES }
  );

  const enviarWhatsApp = useApiMutation(
    ({ destinatarioTelefono, mensaje }) =>
      notificacionesService.enviar({
        tipo: 'whatsapp',
        canal: 'whatsapp',
        // El backend acepta teléfonos externos únicamente como grupo de WhatsApp;
        // el envío queda 'pendiente' hasta que exista un proveedor conectado.
        destinatarioTipo: 'grupo_whatsapp',
        destinatarioTelefono,
        mensaje,
      }),
    { invalidate: INVALIDAR_NOTIFICACIONES }
  );

  const enviarWebPush = useApiMutation(
    ({ titulo, mensaje }) =>
      notificacionesService.enviar({
        tipo: 'webpush',
        canal: 'webpush',
        destinatarioTipo: 'suscritos_push',
        titulo,
        mensaje,
      }),
    { invalidate: INVALIDAR_NOTIFICACIONES }
  );

  const registrarSuscripcion = useApiMutation(
    (payload) => notificacionesService.registrarSuscripcion(payload),
    { invalidate: [CLAVE_NOTIFICACIONES] }
  );

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleInAppNotification = (e) => {
    e.preventDefault();
    enviarInApp.mutate(
      { mensaje: inAppMessage.trim() },
      {
        onSuccess: (resultado) => {
          setInAppMessage('');
          toast.success(resultado?.mensaje || 'Notificación en la app enviada');
        },
        onError: (error) => toast.error(error.message || 'Error al enviar la notificación en la app'),
      }
    );
  };

  const handleEmailNotification = (e) => {
    e.preventDefault();
    enviarEmail.mutate(
      {
        destinatarioEmail: emailTo.trim(),
        titulo: emailSubject.trim(),
        mensaje: emailBody.trim(),
      },
      {
        onSuccess: (resultado) => {
          setEmailTo('');
          setEmailSubject('');
          setEmailBody('');
          toast.success(resultado?.mensaje || 'Email enviado');
        },
        onError: (error) => toast.error(error.message || 'Error al enviar el email'),
      }
    );
  };

  const handleWhatsAppNotification = (e) => {
    e.preventDefault();
    enviarWhatsApp.mutate(
      { destinatarioTelefono: whatsappTo.trim(), mensaje: whatsappMessage.trim() },
      {
        onSuccess: (resultado) => {
          setWhatsappTo('');
          setWhatsappMessage('');
          toast.success(resultado?.mensaje || 'Mensaje de WhatsApp registrado');
        },
        onError: (error) => toast.error(error.message || 'Error al enviar el mensaje de WhatsApp'),
      }
    );
  };

  const handleWebPushNotification = (e) => {
    e.preventDefault();
    enviarWebPush.mutate(
      { titulo: pushTitle.trim(), mensaje: pushBody.trim() },
      {
        onSuccess: (resultado) => {
          setPushTitle('');
          setPushBody('');
          toast.success(resultado?.mensaje || 'Notificación web push enviada');
        },
        onError: (error) => toast.error(error.message || 'Error al enviar la notificación web push'),
      }
    );
  };

  // Función para manejar la suscripción PWA
  const handleSubscribePWA = async () => {
    if ("serviceWorker" in navigator && "PushManager" in window) {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js");
        const permission = await Notification.requestPermission();

        if (permission === "granted") {
          const pushSubscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: process.env.REACT_APP_VAPID_PUBLIC_KEY,
          });

          const suscripcion = pushSubscription.toJSON();

          // La suscripción se registra en el backend para el canal webpush.
          registrarSuscripcion.mutate(
            {
              endpoint: suscripcion.endpoint,
              p256dhKey: suscripcion.keys?.p256dh || null,
              authKey: suscripcion.keys?.auth || null,
              navegador: navigator.userAgent.slice(0, 100),
            },
            {
              onSuccess: () => toast.success('Suscripción a notificaciones PWA registrada'),
              onError: (error) => toast.error(error.message || 'No se pudo registrar la suscripción PWA'),
            }
          );
        } else {
          toast.error("No se concedió permiso para notificaciones.");
        }
      } catch (error) {
        toast.error(error.message || 'Fallo al suscribirse a notificaciones PWA.');
      }
    } else {
      toast.error("Las notificaciones PWA no son compatibles con este navegador.");
    }
  };

  // Componentes UI simplificados
  const Card = ({ children, className = "" }) => (
    <div className={`bg-white rounded-lg border shadow-sm ${className}`}>
      {children}
    </div>
  );

  const CardHeader = ({ children }) => (
    <div className="p-6 pb-4">
      {children}
    </div>
  );

  const CardContent = ({ children, className = "" }) => (
    <div className={`p-6 pt-0 ${className}`}>
      {children}
    </div>
  );

  const CardTitle = ({ children, className = "" }) => (
    <h3 className={`text-lg font-semibold leading-none tracking-tight ${className}`}>
      {children}
    </h3>
  );

  const Button = ({ children, className = "", variant = "default", size = "default", onClick, disabled = false, type = "button", ...props }) => {
    const baseClasses = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background";
    
    const variants = {
      default: "bg-blue-600 text-white hover:bg-blue-700",
      ghost: "hover:bg-gray-100 hover:text-gray-900",
      outline: "border border-gray-300 bg-white hover:bg-gray-50",
    };

    const sizes = {
      default: "h-10 py-2 px-4",
      icon: "h-10 w-10",
    };

    return (
      <button
        type={type}
        className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
        onClick={onClick}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    );
  };

  const Input = ({ className = "", value, onChange, ...props }) => (
    <input
      className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      value={value}
      onChange={onChange}
      {...props}
    />
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        
        {/* Botón Volver al Inicio */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-6">
          <button 
            onClick={() => handleNavigation('/dashboard')}
            className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        <main className="flex-1 overflow-auto p-6 md:p-8 lg:p-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold">Notificaciones</h1>
              <p className="mt-1 text-sm text-gray-600">
                Envío de avisos, entregas por canal e historial de subidas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {resumenQuery.isLoading ? (
                <span className="text-sm text-gray-500">Cargando resumen...</span>
              ) : resumenQuery.isError ? (
                <button
                  type="button"
                  onClick={() => resumenQuery.refetch()}
                  className="text-sm text-red-600 underline"
                >
                  No se pudo cargar el resumen. Reintentar
                </button>
              ) : (
                <>
                  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-800">
                    {resumen?.total ?? 0} notificaciones
                  </span>
                  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800">
                    {resumen?.noLeidas ?? 0} sin leer
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Secciones del módulo */}
          <div
            className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-sm"
            role="tablist"
            aria-label="Secciones de notificaciones"
          >
            {SECCIONES.map(({ clave, etiqueta, Icono }) => {
              const activa = seccion === clave;
              return (
                <button
                  key={clave}
                  type="button"
                  role="tab"
                  id={`tab-${clave}`}
                  aria-selected={activa}
                  aria-controls={`panel-${clave}`}
                  onClick={() => setSeccion(clave)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                    activa
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icono className="h-4 w-4" />
                  {etiqueta}
                </button>
              );
            })}
          </div>

          {seccion === 'mis' && (
            <div role="tabpanel" id="panel-mis" aria-labelledby="tab-mis">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Notificación en la App */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5" />
                      Notificación en la App
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleInAppNotification}>
                      <Input 
                        type="text" 
                        placeholder="Mensaje de la app" 
                        className="mb-4" 
                        required 
                        value={inAppMessage}
                        onChange={(e) => setInAppMessage(e.target.value)}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={enviarInApp.isPending}
                      >
                        {enviarInApp.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            Enviar Notificación App
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {/* Notificación por Email */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Mail className="h-5 w-5" />
                      Notificación por Email
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleEmailNotification}>
                      <Input 
                        type="email" 
                        placeholder="Para (email)" 
                        className="mb-2" 
                        required 
                        value={emailTo}
                        onChange={(e) => setEmailTo(e.target.value)}
                      />
                      <Input 
                        type="text" 
                        placeholder="Asunto" 
                        className="mb-2" 
                        required 
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                      />
                      <Input 
                        type="text" 
                        placeholder="Cuerpo del mensaje" 
                        className="mb-4" 
                        required 
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={enviarEmail.isPending}
                      >
                        {enviarEmail.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Mail className="h-4 w-4 mr-2" />
                            Enviar Email
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {/* Notificación por WhatsApp */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <MessageCircle className="h-5 w-5" />
                      Notificación por WhatsApp
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleWhatsAppNotification}>
                      <Input
                        type="text"
                        placeholder="Para (número WhatsApp)"
                        className="mb-2"
                        required
                        value={whatsappTo}
                        onChange={(e) => setWhatsappTo(e.target.value)}
                      />
                      <Input
                        type="text"
                        placeholder="Mensaje de WhatsApp"
                        className="mb-4"
                        required
                        value={whatsappMessage}
                        onChange={(e) => setWhatsappMessage(e.target.value)}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={enviarWhatsApp.isPending}
                      >
                        {enviarWhatsApp.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <MessageCircle className="h-4 w-4 mr-2" />
                            Enviar WhatsApp
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {/* Notificación Web Push (PWA) */}
                <Card className="lg:col-span-3">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5" />
                      Notificación Web Push (PWA)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4">
                      <Button onClick={handleSubscribePWA} className="w-full mb-2" disabled={registrarSuscripcion.isPending}>
                        <Bell className="h-4 w-4 mr-2" />
                        {registrarSuscripcion.isPending ? 'Registrando suscripción...' : 'Suscribirse a Notificaciones PWA'}
                      </Button>
                      <p className="text-sm text-gray-600">
                        Permite que tu navegador reciba notificaciones push.
                      </p>
                    </div>
                    <form onSubmit={handleWebPushNotification}>
                      <Input
                        type="text"
                        placeholder="Título de la notificación"
                        className="mb-2"
                        required
                        value={pushTitle}
                        onChange={(e) => setPushTitle(e.target.value)}
                      />
                      <Input
                        type="text"
                        placeholder="Cuerpo de la notificación"
                        className="mb-4"
                        required
                        value={pushBody}
                        onChange={(e) => setPushBody(e.target.value)}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={enviarWebPush.isPending}
                      >
                        {enviarWebPush.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            Enviar Web Push
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>

              {/* Historial global de envíos (administradores) */}
              <Card className="mt-6">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Bell className="h-5 w-5" />
                        Historial de Notificaciones
                      </CardTitle>
                      <p className="text-sm text-gray-600 mt-1">Últimas notificaciones registradas para tu usuario</p>
                    </div>
                    <Button variant="outline" onClick={() => historialQuery.refetch()} disabled={historialQuery.isFetching}>
                      {historialQuery.isFetching ? 'Actualizando...' : 'Actualizar'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {historialQuery.isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cargando historial...
                    </div>
                  ) : historialQuery.isError ? (
                    <div className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-sm text-red-700">
                        {historialQuery.error?.message || 'No se pudo cargar el historial.'}
                      </span>
                      <Button variant="outline" onClick={() => historialQuery.refetch()}>
                        Reintentar
                      </Button>
                    </div>
                  ) : historial.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay notificaciones registradas en tu bandeja.</p>
                  ) : (
                    <div className="space-y-3">
                      {historial.map((notificacion, indice) => {
                        const canal = canalDe(notificacion);
                        const Icono = ICONOS_CANAL[canal] || Bell;
                        const estado = String(notificacion.estado || '').toLowerCase();
                        const destinatario =
                          notificacion.destinatarioEmail ||
                          notificacion.destinatarioTelefono ||
                          (notificacion.destinatarioTipo === 'todos' ? 'Todos los usuarios' : '—');

                        return (
                          <div key={`${notificacion.id}-${indice}`} className="flex items-start gap-4 p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                            <div className={`p-2 rounded-lg ${ESTILOS_CANAL[canal] || 'bg-gray-100 text-gray-600'}`}>
                              <Icono className="h-4 w-4" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium">{notificacion.titulo}</p>
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTADOS_ENVIO[estado] || 'bg-gray-100 text-gray-800'}`}>
                                  {estado === 'enviada' ? (
                                    <CheckCircle className="h-3 w-3" />
                                  ) : estado === 'error' || estado === 'fallida' ? (
                                    <XCircle className="h-3 w-3" />
                                  ) : (
                                    <Loader2 className="h-3 w-3" />
                                  )}
                                  {capitalizar(estado || 'pendiente')}
                                </span>
                                {!notificacion.leida && (
                                  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-800">
                                    Sin leer
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-gray-600">{notificacion.mensaje}</p>
                              <p className="text-xs text-gray-500 mt-1">
                                {notificacion.remitente} · {destinatario} · {notificacion.fecha}
                              </p>
                            </div>
                            <span className="text-sm text-gray-500 whitespace-nowrap">{notificacion.fechaRelativa}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {seccion === 'avisos' && (
            <div role="tabpanel" id="panel-avisos" aria-labelledby="tab-avisos">
              <AvisosCanales esAdministrador={esAdministrador} />
            </div>
          )}

          {seccion === 'subidas' && (
            <div role="tabpanel" id="panel-subidas" aria-labelledby="tab-subidas">
              {/* El historial global solo se consulta para administradores: el
                  endpoint /Archivos/subidas-usuarios responde 403 al resto. */}
              <HistorialSubidas esAdministrador={esAdministrador} />
            </div>
          )}
        </main>
        
        {/* Footer simplificado */}
         <footer className="bg-white border-t border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              © 2025 FinDrive. Todos los derechos reservados.
            </div>
            <div className="text-sm text-gray-600">
              Sistema de gestión documental financiera
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default Notificaciones;
