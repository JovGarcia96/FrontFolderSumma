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
import {
  AppStoreIcon,
  GOOGLE,
  GoogleAuthenticatorIcon,
  GoogleBarra,
  GoogleLogo,
  PlayStoreIcon,
} from './google-marca';

/**
 * Vista de doble factor (Google Authenticator).
 *
 * Aquí solo se activa o desactiva: el código de 6 dígitos se pide en el login,
 * justo después de la contraseña, y únicamente cuando el doble factor está activo.
 *
 * Flujo: "Activar" pide un secreto nuevo y su URI otpauth; el secreto se pinta
 * como QR (o se copia a mano), el usuario escribe el código de la app y al
 * validarlo queda activo. "Desactivar" exige la contraseña actual.
 */

// Estilos base con la paleta y las formas de Google.
const botonGoogle = {
  backgroundColor: GOOGLE.azul,
  color: '#fff',
  boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
};

const DobleFactor = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { usuario, requiereConfigurarDobleFactor, marcarDobleFactorActivado } = useSession();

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

    QRCode.toDataURL(uri, { width: 240, margin: 1, color: { dark: '#202124', light: '#FFFFFF' } })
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
      toast.success('Escanea el código QR con Google Authenticator.');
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
      setSecreto('');
      setCodigo('');
      queryClient.invalidateQueries({ queryKey: ['doble-factor'] });
      // La activación deja de ser obligatoria: el guard de rutas ya deja pasar.
      marcarDobleFactorActivado();
      if (obligatorio) {
        toast.success('Doble factor activado. Ya puedes usar FinDrive.');
        navigate('/dashboard', { replace: true });
        return;
      }
      toast.success('Doble factor activado. El próximo inicio de sesión pedirá el código.');
      setRecienActivado(true);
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
  // Cuenta nueva o primer ingreso: la activación es obligatoria y esta pantalla
  // es la única a la que el usuario puede entrar hasta vincular la app.
  const obligatorio = Boolean(requiereConfigurarDobleFactor) || Boolean(estado?.obligatorio);

  return (
    <div className="flex h-screen" style={{ backgroundColor: GOOGLE.fondo }}>
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <div className="flex h-12 items-center border-b bg-white px-6" style={{ borderColor: GOOGLE.borde }}>
          {obligatorio ? (
            <span className="text-sm font-medium" style={{ color: GOOGLE.textoSuave }}>
              Completa la activación para entrar a FinDrive
            </span>
          ) : (
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 text-sm font-medium transition-colors"
              style={{ color: GOOGLE.textoSuave }}
              onMouseEnter={(e) => { e.currentTarget.style.color = GOOGLE.azul; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = GOOGLE.textoSuave; }}
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al Inicio
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-8">
          <div className="mx-auto max-w-3xl">
            {/* Encabezado con la marca de Google */}
            <div
              className="mb-6 overflow-hidden rounded-2xl bg-white"
              style={{ border: `1px solid ${GOOGLE.borde}`, boxShadow: '0 1px 2px rgba(60,64,67,.1)' }}
            >
              <div className="flex items-start gap-4 p-6">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: GOOGLE.azulSuave }}
                >
                  <GoogleLogo className="h-8 w-8" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h1 className="text-2xl font-medium" style={{ color: GOOGLE.texto }}>
                      Doble factor
                    </h1>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{ backgroundColor: GOOGLE.azulSuave, color: GOOGLE.azul }}
                    >
                      <GoogleAuthenticatorIcon className="h-3.5 w-3.5" />
                      Google Authenticator
                    </span>
                  </div>
                  <p className="text-sm" style={{ color: GOOGLE.textoSuave }}>
                    Esta página solo sirve para activar o desactivar la protección. El código de 6
                    dígitos se pide al iniciar sesión, justo después de tu contraseña, y únicamente
                    cuando el doble factor está activo.
                  </p>
                </div>
              </div>
              <GoogleBarra className="h-1 w-full" />
            </div>

            {/* Activación obligatoria: cuenta nueva o primer inicio de sesión */}
            {obligatorio && (
              <div
                className="mb-6 flex items-start gap-3 rounded-xl p-4 text-sm"
                style={{ backgroundColor: GOOGLE.amarilloSuave, color: '#8A5A00', border: '1px solid #FEEFC3' }}
                data-testid="aviso-obligatorio"
              >
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#F9AB00' }} />
                <p>
                  <strong>Activación obligatoria.</strong> Es tu primer inicio de sesión, así que
                  antes de entrar a los módulos debes vincular Google Authenticator: escanea el QR,
                  escribe el código de 6 dígitos y pulsa <strong>Activar</strong>. Al terminar
                  entrarás directo al inicio.
                </p>
              </div>
            )}

            {/* Aviso de por qué no aparece la pantalla al entrar (solo si aún no está activo) */}
            {!habilitado && !obligatorio && (
              <div
                className="mb-6 flex items-start gap-3 rounded-xl p-4 text-sm"
                style={{ backgroundColor: GOOGLE.azulSuave, color: '#174EA6' }}
              >
                <GoogleLogo className="mt-0.5 h-5 w-5 shrink-0" />
                <p>
                  ¿No ves la pantalla de Google al entrar? Es porque todavía no confirmaste la
                  activación aquí abajo: escanea el QR, escribe el código de 6 dígitos y pulsa{' '}
                  <strong>Activar</strong>. Después cierra sesión y vuelve a entrar para verla.
                </p>
              </div>
            )}

            {estadoQuery.isLoading ? (
              <div
                className="flex items-center gap-2 rounded-xl bg-white p-6 text-sm"
                style={{ border: `1px solid ${GOOGLE.borde}`, color: GOOGLE.textoSuave }}
              >
                <Loader2 className="h-5 w-5 animate-spin" />
                Consultando el estado…
              </div>
            ) : estadoQuery.isError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                No se pudo consultar el estado del doble factor.
                <button onClick={() => estadoQuery.refetch()} className="ml-2 font-medium underline">
                  Reintentar
                </button>
              </div>
            ) : (
              <>
                {/* Estado actual */}
                <div
                  className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
                  style={{
                    backgroundColor: habilitado ? GOOGLE.verdeSuave : GOOGLE.amarilloSuave,
                    border: `1px solid ${habilitado ? '#CEEAD6' : '#FEEFC3'}`,
                  }}
                  data-testid="estado-doble-factor"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-white"
                      style={{ boxShadow: '0 1px 2px rgba(60,64,67,.2)' }}
                    >
                      {habilitado ? (
                        <CheckCircle2 className="h-6 w-6" style={{ color: GOOGLE.verde }} />
                      ) : (
                        <ShieldOff className="h-6 w-6" style={{ color: '#F9AB00' }} />
                      )}
                    </div>
                    <div>
                      <p
                        className="font-medium"
                        style={{ color: habilitado ? GOOGLE.verdeOscuro : '#B06000' }}
                      >
                        {habilitado ? 'Doble factor activo' : 'Doble factor desactivado'}
                      </p>
                      <p className="text-xs" style={{ color: GOOGLE.textoSuave }}>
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
                      className="rounded-full bg-white px-5 py-2 text-sm font-medium transition-colors hover:bg-red-50"
                      style={{ color: GOOGLE.rojo, border: `1px solid ${GOOGLE.borde}` }}
                    >
                      Desactivar
                    </button>
                  ) : (
                    !enProceso && (
                      <button
                        onClick={iniciarActivacion}
                        disabled={trabajando}
                        className="flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors hover:brightness-95 disabled:opacity-60"
                        style={botonGoogle}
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
                    className="mb-6 flex items-start gap-3 rounded-xl p-4 text-sm"
                    style={{ backgroundColor: GOOGLE.verdeSuave, color: GOOGLE.verdeOscuro }}
                    data-testid="aviso-activado"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <p>
                      Doble factor activado. Cierra sesión y vuelve a entrar: verás la pantalla de
                      Google Authenticator antes del dashboard.
                    </p>
                  </div>
                )}

                {/* Paso a paso, cada uno con un color de Google */}
                <div
                  className="mb-6 rounded-2xl bg-white p-6"
                  style={{ border: `1px solid ${GOOGLE.borde}` }}
                >
                  <h2
                    className="mb-4 text-xs font-medium uppercase tracking-wider"
                    style={{ color: GOOGLE.textoSuave }}
                  >
                    Cómo funciona
                  </h2>
                  <ol className="grid gap-4 sm:grid-cols-3">
                    {[
                      {
                        numero: '1',
                        color: GOOGLE.azul,
                        fondo: GOOGLE.azulSuave,
                        titulo: 'Instala la app',
                        texto: 'Descarga Google Authenticator en tu teléfono.',
                        icono: <PlayStoreIcon className="h-5 w-5" />,
                      },
                      {
                        numero: '2',
                        color: GOOGLE.rojo,
                        fondo: '#FCE8E6',
                        titulo: 'Escanea el QR',
                        texto: 'O escribe el secreto manualmente en la app.',
                        icono: <KeyRound className="h-5 w-5" style={{ color: GOOGLE.rojo }} />,
                      },
                      {
                        numero: '3',
                        color: GOOGLE.verde,
                        fondo: GOOGLE.verdeSuave,
                        titulo: 'Confirma el código',
                        texto: 'Escribe los 6 dígitos. Desde el siguiente login se pedirá en la pantalla de acceso.',
                        icono: <CheckCircle2 className="h-5 w-5" style={{ color: GOOGLE.verde }} />,
                      },
                    ].map((paso) => (
                      <li
                        key={paso.numero}
                        className="rounded-xl p-4"
                        style={{ border: `1px solid ${GOOGLE.borde}`, backgroundColor: '#fff' }}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium"
                            style={{ backgroundColor: paso.fondo, color: paso.color }}
                          >
                            {paso.numero}
                          </span>
                          {paso.icono}
                        </div>
                        <p className="text-sm font-medium" style={{ color: GOOGLE.texto }}>
                          {paso.titulo}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed" style={{ color: GOOGLE.textoSuave }}>
                          {paso.texto}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* QR y confirmación */}
                {enProceso && (
                  <div
                    className="overflow-hidden rounded-2xl bg-white"
                    style={{ border: `1px solid ${GOOGLE.borde}`, boxShadow: '0 1px 3px rgba(60,64,67,.15)' }}
                    data-testid="paso-qr"
                  >
                    <div
                      className="flex items-center gap-3 px-6 py-4"
                      style={{ borderBottom: `1px solid ${GOOGLE.borde}` }}
                    >
                      <GoogleAuthenticatorIcon className="h-9 w-9" />
                      <div>
                        <h2 className="text-lg font-medium" style={{ color: GOOGLE.texto }}>
                          Vincula Google Authenticator
                        </h2>
                        <p className="text-xs" style={{ color: GOOGLE.textoSuave }}>
                          Escanea el QR desde la app con el botón "+" → "Escanear código QR".
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-6 p-6 sm:flex-row">
                      <div className="flex flex-col items-center gap-3">
                        <div
                          className="rounded-2xl bg-white p-3"
                          style={{ border: `1px solid ${GOOGLE.borde}`, boxShadow: '0 1px 2px rgba(60,64,67,.1)' }}
                        >
                          {qr ? (
                            <img
                              src={qr}
                              alt="Código QR para Google Authenticator"
                              className="h-52 w-52"
                              data-testid="qr-doble-factor"
                            />
                          ) : (
                            <div className="flex h-52 w-52 items-center justify-center text-gray-400">
                              <Loader2 className="h-6 w-6 animate-spin" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs" style={{ color: GOOGLE.textoSuave }}>
                          Cuenta: {usuario?.correoElectronico}
                        </p>
                      </div>

                      <div className="flex-1">
                        <p className="mb-2 text-sm" style={{ color: GOOGLE.texto }}>
                          ¿No puedes escanear? Escribe este secreto en la app:
                        </p>
                        <div
                          className="mb-5 flex items-center gap-2 rounded-lg px-3 py-2"
                          style={{ backgroundColor: '#F1F3F4' }}
                        >
                          <code
                            className="flex-1 break-all font-mono text-xs"
                            style={{ color: GOOGLE.texto }}
                            data-testid="secreto-totp"
                          >
                            {secreto}
                          </code>
                          <button
                            onClick={copiarSecreto}
                            className="rounded-full p-1.5 transition-colors hover:bg-white"
                            title="Copiar secreto"
                            style={{ color: GOOGLE.textoSuave }}
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>

                        <form onSubmit={activar} className="space-y-3">
                          <label
                            htmlFor="codigo-activar"
                            className="block text-sm font-medium"
                            style={{ color: GOOGLE.texto }}
                          >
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
                            className="w-full rounded-lg px-4 py-3 text-center text-xl font-medium tracking-[0.4em] outline-none transition-shadow focus:ring-2"
                            style={{ border: `1px solid ${GOOGLE.borde}`, color: GOOGLE.texto }}
                            onFocus={(e) => { e.currentTarget.style.borderColor = GOOGLE.azul; }}
                            onBlur={(e) => { e.currentTarget.style.borderColor = GOOGLE.borde; }}
                          />
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={trabajando}
                              className="flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors hover:brightness-95 disabled:opacity-60"
                              style={botonGoogle}
                            >
                              {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
                              Activar
                            </button>
                            <button
                              type="button"
                              onClick={iniciarActivacion}
                              disabled={trabajando}
                              className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-medium transition-colors hover:bg-gray-50"
                              style={{ border: `1px solid ${GOOGLE.borde}`, color: GOOGLE.azul }}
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
                              className="rounded-full px-4 py-2.5 text-sm font-medium transition-colors hover:bg-gray-100"
                              style={{ color: GOOGLE.textoSuave }}
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>

                        <div className="mt-5 flex flex-wrap gap-2">
                          <a
                            href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-black px-3 py-2 text-xs font-medium text-white hover:opacity-90"
                          >
                            <PlayStoreIcon className="h-4 w-4" />
                            Google Play
                          </a>
                          <a
                            href="https://apps.apple.com/app/google-authenticator/id388497605"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-black px-3 py-2 text-xs font-medium text-white hover:opacity-90"
                          >
                            <AppStoreIcon className="h-4 w-4" />
                            App Store
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Marca de la app al pie */}
                <div className="mt-6 flex items-center justify-center gap-2 text-xs" style={{ color: GOOGLE.textoSuave }}>
                  <GoogleLogo className="h-4 w-4" />
                  Autenticación de Google · Google Authenticator
                </div>
              </>
            )}
          </div>
        </div>

        <Footer />
      </div>

      {/* Desactivar: exige la contraseña actual */}
      {mostrarDesactivar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={desactivar}
            className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center gap-3 px-6 pt-6">
              <GoogleAuthenticatorIcon className="h-9 w-9" />
              <h3 className="text-lg font-medium" style={{ color: GOOGLE.texto }}>
                Desactivar doble factor
              </h3>
            </div>
            <p className="px-6 pb-4 pt-2 text-sm" style={{ color: GOOGLE.textoSuave }}>
              Escribe tu contraseña actual para confirmar. Sin el doble factor, la cuenta quedará
              protegida solo por la contraseña.
            </p>
            <div className="px-6">
              <input
                type="password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="Contraseña actual"
                className="w-full rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2"
                style={{ border: `1px solid ${GOOGLE.borde}`, color: GOOGLE.texto }}
                onFocus={(e) => { e.currentTarget.style.borderColor = GOOGLE.azul; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = GOOGLE.borde; }}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2 px-6 py-5">
              <button
                type="button"
                onClick={() => {
                  setMostrarDesactivar(false);
                  setContrasena('');
                }}
                className="rounded-full px-4 py-2 text-sm font-medium hover:bg-gray-100"
                style={{ color: GOOGLE.azul }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={trabajando}
                className="flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: GOOGLE.rojo }}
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
