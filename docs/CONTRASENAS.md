# Formato y política de contraseñas

## Formato de almacenamiento

Las contraseñas se guardan con **PBKDF2-HMAC-SHA256**, 100 000 iteraciones, sal aleatoria de
16 bytes y hash de 32 bytes. El valor persistido en `usuarios.contrasena_hash` tiene el formato:

```
PBKDF2$100000$<sal en Base64>$<hash en Base64>
```

Ventajas del formato:

- La sal única por usuario impide tablas arcoíris y que dos usuarios con la misma contraseña
  tengan el mismo hash.
- El número de iteraciones va dentro del valor, así que se puede subir en el futuro sin invalidar
  las contraseñas existentes.
- PBKDF2 es deliberadamente lento, lo que encarece los ataques por fuerza bruta.

### Compatibilidad con datos heredados

La base original puede contener SHA-256 (hex o Base64) o texto plano. `PasswordHasher.Verify`
reconoce esos formatos y devuelve `requiereRehash = true`; al iniciar sesión correctamente, el
controlador reescribe el hash en PBKDF2 y actualiza `fecha_ultimo_cambio_password`. No se fuerza
un cambio de contraseña solo por tener un formato heredado.

## Política de contraseñas

Toda contraseña nueva (alta, reinicio o cambio) debe cumplir:

| Regla | Valor |
|---|---|
| Longitud mínima | 10 caracteres |
| Longitud máxima aceptada | 200 caracteres |
| Mayúscula | Al menos una |
| Minúscula | Al menos una |
| Número | Al menos uno |
| Símbolo | Al menos uno (cualquier carácter que no sea letra ni dígito) |

La validación se aplica **en el servidor** con anotaciones de `CambioPasswordDto` y en el
frontend con `src/utils/password.js`. El frontend valida solo para dar retroalimentación
inmediata; la decisión final siempre es del backend.

No se recortan espacios (`trim`) de la contraseña: un espacio puede ser parte intencional del
valor y recortarlo haría que el usuario no pueda iniciar sesión.

## Flujos

### Alta de usuario

`POST /api/Usuarios` no recibe contraseña: genera una temporal aleatoria de 12 caracteres
(incluye mayúscula, minúscula, número y símbolo), la devuelve **una sola vez** en
`contrasenaTemporal` y guarda solo su hash. El administrador debe entregarla por un canal seguro.
La respuesta incluye `requiereCambioPassword: true` como recomendación de primer ingreso.

### Reinicio por administrador

`PUT /api/Usuarios/{id}/reset-password?desbloquear=true` genera otra temporal, invalida las
sesiones activas del usuario y devuelve la nueva contraseña una única vez.

### Cambio por el propio usuario

`PUT /api/Auth/password` recibe `contrasenaActual` y `contrasenaNueva`:

- Verifica la contraseña actual contra el hash.
- Rechaza que la nueva sea igual a la actual.
- Aplica la política anterior.
- Guarda el hash anterior y el nuevo en `historial_cambios_password` (auditoría; nunca se
  guarda texto claro).
- Revoca todos los refresh tokens y sesiones activas: las demás pestañas o dispositivos deberán
  autenticarse de nuevo.

### Vigencia

`Security:DiasCambioPassword` (90 días por defecto) define cuándo se sugiere cambiar la
contraseña. `AuthResponseDto.requiereCambioPassword` se calcula con
`fecha_ultimo_cambio_password`; el frontend puede mostrar un aviso, pero no bloquea la sesión.

## Reglas del frontend

- La contraseña nunca se guarda en `localStorage`, `sessionStorage`, IndexedDB ni en el estado
  global de la aplicación.
- No se hashea en el navegador: viaja por HTTPS y el backend aplica PBKDF2.
- Los formularios usan `type="password"`, `autoComplete="current-password"` o
  `"new-password"`, y no muestran la contraseña en logs ni en mensajes de error.
- `src/utils/password.js` expone `validarContrasena` y `generarContrasenaTemporal` para
  consistencia con el backend; no reemplaza la validación del servidor.
