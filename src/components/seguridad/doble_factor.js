import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import { useSession } from '../../context/SessionContext';
import authService from '../../apis/services/auth';
import { ApiError } from '../../apis/errors';

/**
 * Vista de doble factor (Google Authenticator / Microsoft Authenticator).
 *
 * Flujo:
 * 1. "Activar" pide a la API un secreto nuevo y la URI otpauth.
 * 2. El secreto se convierte en QR (o se copia a mano en la app).
 * 3. El usuario escribe el código de 6 dígitos; al validarlo queda activo y,
 *    desde ese momento, el login pide contraseña + código.
 * 4. "Desactivar" exige la contraseña actual.
 */
const DobleFactor = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { usuario } = useSession();

  const [qr, setQr] = useState('');
  const [secreto, setSecreto] = useState('');
  const [codigo, setCodigo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarDesactivar, setMostrarDesactivar] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  // Aviso de "cierra sesión y vuelve a entrar" tras activar.
  const [recienActivado, setRecienActivado] = useState(false);

  const estadoQuery = useQuery({
    queryKey: ['doble-factor', usuario?.idUsuario],
    queryFn: () => authService.estadoDobleFactor(),
  });
  const estado = estadoQuery.data;

  // Convierte la URI otpauth en imagen cada vez que llega un secreto nuevo.
  useEffect(() => {
    let vigente = true;
    if (!secreto) {
      setQr('');
      return undefined;
    }
    const uri = `otpauth://totp/${encodeURIComponent('FinDrive Summa')}:${encodeURIComponent(
      usuario?.correoElectronico || usuario?.nombreUsuario || ''
    )}?secret=${secreto}&issuer=${encodeURIComponent('FinDrive Summa')}&algorithm=SHA1&digits=6&period=30`;

    QRCode.toDataURL(uri, { width: 220, margin: 1 })
      .then((url) => {
        if (vigente) setQr(url);
      })
      .catch(() => setQr(''));
    return () => {
      vigente = false;
    };
  }, [secreto, usuario]);

  const iniciarActivacion = async () => {
    setTrabajando(true);
    try {
      const datos = await authService.iniciarDobleFactor();
      setRecienActivado(false);
      setSecreto(datos.secreto || '');
      setCodigo('');
      toast.success('Escanea el código QR con tu app autenticadora.');
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'No se pudo iniciar la activación.');
    } finally {
      setTrabajando(false);
    }
  };

  const activar = async (e) => {
    e.preventDefault();
    const limpio = codigo.replace(/\s/g, '');
    if (!/^\d{6}$/.test(limpio)) {
      toast.error('El código debe tener 6 dígitos.');
      return;
    }
    setTrabajando(true);
    try {
      await authService.activarDobleFactor(limpio);
      toast.success('Doble factor activado. El próximo inicio de sesión pedirá el código.');
      setRecienActivado(true);
      setSecreto('');
      setCodigo('');
      queryClient.invalidateQueries({ queryKey: ['doble-factor'] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'El código no es válido.');
    } finally {
      setTrabajando(false);
    }
  };

  const desactivar = async (e) => {
    e.preventDefault();
    if (!contrasena) {
      toast.error('Escribe tu contraseña actual.');
      return;
    }
    setTrabajando(true);
    try {
      await authService.desactivarDobleFactor(contrasena);
      toast.success('Doble factor desactivado.');
      setRecienActivado(false);
      setMostrarDesactivar(false);
      setContrasena('');
      setSecreto('');
      queryClient.invalidateQueries({ queryKey: ['doble-factor'] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'No se pudo desactivar.');
    } finally {
      setTrabajando(false);
    }
  };

  const copiarSecreto = async () => {
    try {
      await navigator.clipboard.writeText(secreto);
      toast.success('Secreto copiado.');
    } catch {
      toast.error('No se pudo copiar el secreto.');
    }
  };

  const habilitado = Boolean(estado?.habilitado);
  const enProceso = Boolean(secreto);

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <div className="flex h-12 items-center border-b border-gray-200 bg-white px-6">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-gray-600 transition-colors hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl">
            <div className="mb-6 flex items-start gap-3">
              <div className="rounded-xl bg-blue-100 p-3">
                <ShieldCheck className="h-6 w-6 text-blue-700" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Doble factor (Google Authenticator)
                </h1>
                <p className="text-sm text-gray-600">
                  Esta página solo sirve para activar o desactivar la protección. El código de 6
                  dígitos se pide en la pantalla de inicio de sesión, justo después de tu
                  contraseña, y únicamente cuando el doble factor está activo.
                </p>
              </div>
            </div>

            <div className="mb-6 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                ¿No ves la pantalla de Google al entrar? Es porque todavía no confirmaste la
                activación aquí abajo: hay que escanear el QR, escribir el código de 6 dígitos y
                pulsar <strong>Activar</strong>. Después cierra sesión y vuelve a entrar para verla.
              </p>
            </div>

            {estadoQuery.isLoading ? (
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-6 text-gray-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                Consultando el estado…
              </div>
            ) : estadoQuery.isError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                No se pudo consultar el estado del doble factor.
                <button
                  onClick={() => estadoQuery.refetch()}
                  className="ml-2 font-medium underline"
                >
                  Reintentar
                </button>
              </div>
            ) : (
              <>
                {/* Estado actual */}
                <div
                  className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-5 ${
                    habilitado ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'
                  }`}
                  data-testid="estado-doble-factor"
                >
                  <div className="flex items-center gap-3">
                    {habilitado ? (
                      <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                    ) : (
                      <ShieldOff className="h-7 w-7 text-amber-600" />
                    )}
                    <div>
                      <p className={`font-semibold ${habilitado ? 'text-emerald-800' : 'text-amber-800'}`}>
                        {habilitado ? 'Doble factor activo' : 'Doble factor desactivado'}
                      </p>
                      <p className="text-xs text-gray-600">
                        {habilitado
                          ? `Activado el ${
                              estado?.verificadoEn
                                ? new Date(estado.verificadoEn).toLocaleString('es-MX')
                                : '—'
                            }`
                          : 'Solo se pide la contraseña para entrar. Actívalo para que el login pida el código de Google.'}
                      </p>
                    </div>
                  </div>

                  {habilitado ? (
                    <button
                      onClick={() => setMostrarDesactivar(true)}
                      className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      Desactivar
                    </button>
                  ) : (
                    !enProceso && (
                      <button
                        onClick={iniciarActivacion}
                        disabled={trabajando}
                        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {trabajando ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Smartphone className="h-4 w-4" />
                        )}
                        Activar doble factor
                      </button>
                    )
                  )}
                </div>

                {recienActivado && (
                  <div
                    className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
                    data-testid="aviso-activado"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <p>
                      Doble factor activado. Cierra sesión y vuelve a entrar: verás la pantalla de
                      Google Authenticator antes del dashboard.
                    </p>
                  </div>
                )}

                {/* Paso a paso */}
                <div className="mb-6 rounded-xl border border-gray-200 bg-white p-6">
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                    Cómo funciona
                  </h2>
                  <ol className="grid gap-3 sm:grid-cols-3">
                    {[
                      ['1', 'Instala la app', 'Descarga Google Authenticator en tu teléfono.'],
                      ['2', 'Escanea el QR', 'O escribe el secreto manualmente en la app.'],
                      ['3', 'Confirma el código', 'Escribe los 6 dígitos para terminar. Desde el siguiente login se pedirá en la pantalla de acceso.'],
                    ].map(([numero, titulo, texto]) => (
                      <li key={numero} className="rounded-lg border border-gray-200 p-4">
                        <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                          {numero}
                        </span>
                        <p className="text-sm font-medium text-gray-900">{titulo}</p>
                        <p className="text-xs text-gray-600">{texto}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* QR y confirmación */}
                {enProceso && (
                  <div className="rounded-xl border border-gray-200 bg-white p-6" data-testid="paso-qr">
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                      <KeyRound className="h-5 w-5 text-blue-600" />
                      Vincula tu aplicación
                    </h2>
                    <div className="flex flex-col gap-6 sm:flex-row">
                      <div className="flex flex-col items-center gap-2">
                        {qr ? (
                          <img
                            src={qr}
                            alt="Código QR para Google Authenticator"
                            className="h-52 w-52 rounded-lg border border-gray-200"
                            data-testid="qr-doble-factor"
                          />
                        ) : (
                          <div className="flex h-52 w-52 items-center justify-center rounded-lg border border-dashed border-gray-300 text-gray-400">
                            <Loader2 className="h-6 w-6 animate-spin" />
                          </div>
                        )}
                        <p className="text-xs text-gray-500">Cuenta: {usuario?.correoElectronico}</p>
                      </div>

                      <div className="flex-1">
                        <p className="mb-1 text-sm text-gray-700">
                          ¿No puedes escanear? Escribe este secreto en la app:
                        </p>
                        <div className="mb-4 flex items-center gap-2 rounded-lg bg-gray-50 p-2">
                          <code
                            className="flex-1 break-all text-xs text-gray-800"
                            data-testid="secreto-totp"
                          >
                            {secreto}
                          </code>
                          <button
                            onClick={copiarSecreto}
                            className="rounded p-1 text-gray-500 hover:bg-gray-200"
                            title="Copiar secreto"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>

                        <form onSubmit={activar} className="space-y-3">
                          <label htmlFor="codigo-activar" className="block text-sm font-medium text-gray-700">
                            Código de 6 dígitos que muestra la app
                          </label>
                          <input
                            id="codigo-activar"
                            value={codigo}
                            onChange={(e) => setCodigo(e.target.value.replace(/[^\d\s]/g, ''))}
                            maxLength={7}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="000000"
                            className="w-full rounded-lg border-2 border-gray-300 px-3 py-2 text-lg font-semibold tracking-[0.3em] focus:border-blue-500 focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="submit"
                              disabled={trabajando}
                              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
                              Activar
                            </button>
                            <button
                              type="button"
                              onClick={iniciarActivacion}
                              disabled={trabajando}
                              className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <RefreshCw className="h-4 w-4" />
                              Generar otro código
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSecreto('');
                                setCodigo('');
                              }}
                              className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <Footer />
      </div>

      {/* Desactivar: exige la contraseña actual */}
      {mostrarDesactivar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={desactivar} className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-2 text-lg font-semibold text-gray-900">Desactivar doble factor</h3>
            <p className="mb-4 text-sm text-gray-600">
              Escribe tu contraseña actual para confirmar. Sin el doble factor, la cuenta quedará
              protegida solo por la contraseña.
            </p>
            <input
              type="password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="Contraseña actual"
              className="mb-4 w-full rounded-lg border-2 border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setMostrarDesactivar(false);
                  setContrasena('');
                }}
                className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={trabajando}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
                Desactivar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DobleFactor;
