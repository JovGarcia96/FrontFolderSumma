import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WifiOff, RotateCw, ArrowLeft } from 'lucide-react';

/**
 * Pantalla de error 400 para cuando no hay internet o la API no responde.
 *
 * El conector (apis/http.js) emite el evento "findrive:sin-conexion" cuando
 * Axios devuelve un error de red (sin respuesta del servidor). Aquí se escucha
 * y se muestra una pantalla completa encima de la aplicación, sin cerrar la
 * sesión ni perder la pantalla en la que estaba el usuario. Cuando vuelve la
 * conexión (evento "online" o respuesta correcta) el aviso se oculta solo.
 */
const EVENTO = 'findrive:sin-conexion';
const EVENTO_OK = 'findrive:conexion-ok';

const SinConexion = () => {
  const [visible, setVisible] = useState(!navigator.onLine);
  const navigate = useNavigate();

  useEffect(() => {
    const mostrar = () => setVisible(true);
    const ocultar = () => setVisible(false);
    window.addEventListener(EVENTO, mostrar);
    window.addEventListener(EVENTO_OK, ocultar);
    window.addEventListener('online', ocultar);
    window.addEventListener('offline', mostrar);
    return () => {
      window.removeEventListener(EVENTO, mostrar);
      window.removeEventListener(EVENTO_OK, ocultar);
      window.removeEventListener('online', ocultar);
      window.removeEventListener('offline', mostrar);
    };
  }, []);

  if (!visible) return null;

  const reintentar = () => {
    if (!navigator.onLine) return;
    window.dispatchEvent(new Event(EVENTO_OK));
    navigate(0);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/90 backdrop-blur-sm p-6">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-red-500 via-red-600 to-orange-500 px-8 py-10 text-center text-white">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/20">
            <WifiOff size={40} />
          </div>
          <p className="text-6xl font-black tracking-tight">400</p>
          <h2 className="mt-2 text-xl font-semibold">
            Sin conexión o acceso al servidor
          </h2>
        </div>
        <div className="px-8 py-7 text-center">
          <p className="text-sm text-gray-600">
            No fue posible comunicarse con FinDrive. Revisa tu conexión a
            internet, la red de la notaría o si el servicio está disponible.
            No se cerró tu sesión: puedes reintentar sin volver a capturar tus
            datos.
          </p>
          <p className="mt-3 text-xs text-gray-400">
            Estado: {navigator.onLine ? 'con internet, servidor sin responder' : 'sin internet'}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={reintentar}
              disabled={!navigator.onLine}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCw size={16} /> Reintentar
            </button>
            <button
              type="button"
              onClick={() => {
                setVisible(false);
                navigate('/dashboard');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <ArrowLeft size={16} /> Volver al inicio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SinConexion;
