import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { useSession } from '../../context/SessionContext';
import authService from '../../apis/services/auth';
import { ApiError } from '../../apis/errors';
import { LONGITUD_MINIMA, validarContrasena } from '../../utils/password';

/**
 * Cambio de contraseña obligatorio.
 *
 * Se llega aquí cuando el login (o /api/Auth/me) devuelve
 * requiereCambioPassword = true: la contraseña temporal del alta o una
 * contraseña con más de Security:DiasCambioPassword (90 días) debe renovarse
 * antes de usar cualquier módulo. ProtectedRoute impide navegar a otra ruta.
 *
 * El backend vuelve a validar la contraseña actual, la política y que la nueva
 * sea distinta; al terminar revoca todas las sesiones, por eso después se
 * cierra la sesión local y se pide iniciar de nuevo.
 */
const CambioPassword = () => {
  const navigate = useNavigate();
  const { usuario, cerrarSesion } = useSession();

  const [form, setForm] = useState({ actual: '', nueva: '', confirmar: '' });
  const [errores, setErrores] = useState({});
  const [errorApi, setErrorApi] = useState('');
  const [ver, setVer] = useState({ actual: false, nueva: false, confirmar: false });
  const [enviando, setEnviando] = useState(false);

  const evaluacion = useMemo(
    () =>
      validarContrasena(form.nueva, {
        usuario: usuario?.nombreUsuario,
        correo: usuario?.correoElectronico,
      }),
    [form.nueva, usuario]
  );

  const cambiar = (campo) => (e) => {
    setForm((prev) => ({ ...prev, [campo]: e.target.value }));
    setErrores((prev) => ({ ...prev, [campo]: '' }));
    setErrorApi('');
  };

  const validar = () => {
    const nuevos = {};
    if (!form.actual) nuevos.actual = 'Ingresa tu contraseña actual.';
    if (!form.nueva) nuevos.nueva = 'Ingresa la nueva contraseña.';
    else if (!evaluacion.valida) nuevos.nueva = evaluacion.errores[0];
    else if (form.nueva === form.actual) nuevos.nueva = 'La nueva contraseña debe ser distinta de la actual.';
    if (!form.confirmar) nuevos.confirmar = 'Confirma la nueva contraseña.';
    else if (form.confirmar !== form.nueva) nuevos.confirmar = 'Las contraseñas no coinciden.';
    setErrores(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!validar()) return;

    setEnviando(true);
    setErrorApi('');
    try {
      await authService.cambiarPassword(form.actual, form.nueva);
      toast.success('Contraseña actualizada. Inicia sesión con la nueva.');
      await cerrarSesion({ silencioso: true });
      navigate('/login', {
        replace: true,
        state: { motivo: 'Contraseña actualizada correctamente. Inicia sesión de nuevo.' },
      });
    } catch (error) {
      const mensaje =
        error instanceof ApiError
          ? error.message
          : 'No fue posible cambiar la contraseña. Intenta de nuevo.';
      setErrorApi(mensaje);
      // Si el backend señala un campo concreto (ValidationProblemDetails) se
      // muestra debajo del input. ASP.NET usa PascalCase (ContrasenaNueva).
      if (error instanceof ApiError) {
        const buscar = (nombre) => {
          const clave = Object.keys(error.campos || {}).find(
            (k) => k.toLowerCase() === nombre.toLowerCase()
          );
          return clave ? error.campos[clave] : null;
        };
        const nueva = buscar('contrasenaNueva');
        const actual = buscar('contrasenaActual');
        if (nueva) setErrores((prev) => ({ ...prev, nueva }));
        if (actual) setErrores((prev) => ({ ...prev, actual }));
      }
    } finally {
      setEnviando(false);
    }
  };

  const campo = (nombre, etiqueta, autoComplete) => (
    <div className="space-y-2">
      <Label htmlFor={nombre} className="text-gray-700 font-medium">
        {etiqueta}
      </Label>
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <Input
          id={nombre}
          type={ver[nombre] ? 'text' : 'password'}
          value={form[nombre]}
          onChange={cambiar(nombre)}
          autoComplete={autoComplete}
          disabled={enviando}
          className={`pl-10 pr-12 h-12 border-2 transition-colors ${
            errores[nombre] ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-blue-500'
          }`}
          placeholder={etiqueta}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setVer((prev) => ({ ...prev, [nombre]: !prev[nombre] }))}
          className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 text-gray-400 hover:text-gray-600"
          disabled={enviando}
          aria-label={ver[nombre] ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {ver[nombre] ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </Button>
      </div>
      {errores[nombre] && (
        <p className="text-sm text-red-600 flex items-center gap-1">
          <AlertCircle className="h-4 w-4" /> {errores[nombre]}
        </p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-8"
      >
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-3">
            <KeyRound className="h-7 w-7 text-amber-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Cambia tu contraseña</h1>
          <p className="text-sm text-gray-600 mt-1">
            Por seguridad, debes renovar tu contraseña antes de continuar.
          </p>
          {usuario && (
            <p className="text-xs text-gray-500 mt-2">
              Sesión de <span className="font-medium">{usuario.nombreCompleto}</span>
            </p>
          )}
        </div>

        {errorApi && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{errorApi}</span>
          </div>
        )}

        <form onSubmit={enviar} className="space-y-4">
          {campo('actual', 'Contraseña actual', 'current-password')}
          {campo('nueva', 'Nueva contraseña', 'new-password')}

          {form.nueva && (
            <div>
              <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    evaluacion.fuerza >= 5
                      ? 'bg-green-500'
                      : evaluacion.fuerza >= 3
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                  }`}
                  style={{ width: `${evaluacion.porcentaje}%` }}
                />
              </div>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-xs text-gray-600">
                {[
                  [`${LONGITUD_MINIMA}+ caracteres`, form.nueva.length >= LONGITUD_MINIMA],
                  ['Una mayúscula', /[A-ZÁÉÍÓÚÑ]/.test(form.nueva)],
                  ['Una minúscula', /[a-záéíóúñ]/.test(form.nueva)],
                  ['Un número', /\d/.test(form.nueva)],
                  ['Un símbolo', /[^A-Za-z0-9]/.test(form.nueva)],
                ].map(([texto, cumple]) => (
                  <li key={texto} className={`flex items-center gap-1 ${cumple ? 'text-green-700' : ''}`}>
                    <CheckCircle2 className={`h-3 w-3 ${cumple ? 'text-green-600' : 'text-gray-300'}`} />
                    {texto}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {campo('confirmar', 'Confirmar nueva contraseña', 'new-password')}

          <Button
            type="submit"
            disabled={enviando}
            className="w-full h-12 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold"
          >
            {enviando ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Guardando…
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Cambiar contraseña
              </span>
            )}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <Button
            type="button"
            variant="link"
            className="text-gray-500 hover:text-gray-700 text-sm"
            onClick={() => cerrarSesion()}
            disabled={enviando}
          >
            <LogOut className="h-4 w-4 mr-1" /> Cerrar sesión
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

export default CambioPassword;
