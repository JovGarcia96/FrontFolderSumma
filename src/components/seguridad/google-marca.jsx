import React from 'react';

/**
 * Piezas visuales de Google reutilizables (SVG, sin recursos externos).
 *
 * - GoogleLogo: la "G" de cuatro colores.
 * - GoogleAuthenticatorIcon: icono de la app (cuadrado azul con escudo y ojo de cerradura).
 * - GoogleBarra: franja de cuatro colores, usada como acento bajo los títulos.
 * - PlayStoreIcon / AppStoreIcon: iconos de las tiendas para los botones de descarga.
 */

export const GOOGLE = {
  azul: '#1A73E8',
  azulClaro: '#4285F4',
  rojo: '#EA4335',
  amarillo: '#FBBC05',
  verde: '#34A853',
  verdeOscuro: '#188038',
  texto: '#202124',
  textoSuave: '#5F6368',
  borde: '#DADCE0',
  fondo: '#F8F9FA',
  azulSuave: '#E8F0FE',
  amarilloSuave: '#FEF7E0',
  verdeSuave: '#E6F4EA',
};

export const GoogleLogo = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Google">
    <path fill={GOOGLE.rojo} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill={GOOGLE.azulClaro} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill={GOOGLE.amarillo} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill={GOOGLE.verde} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Icono de Google Authenticator: cuadrado azul con escudo y ojo de cerradura. */
export const GoogleAuthenticatorIcon = ({ className = 'h-10 w-10' }) => (
  <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Google Authenticator">
    <defs>
      <linearGradient id="ga-fondo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="100%" stopColor="#1A73E8" />
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="11" fill="url(#ga-fondo)" />
    <path
      d="M24 9.5l10 3.6v9.2c0 6.6-4.2 12.3-10 14.2-5.8-1.9-10-7.6-10-14.2v-9.2l10-3.6z"
      fill="#ffffff"
      opacity="0.96"
    />
    <circle cx="24" cy="21.5" r="4.1" fill="#1A73E8" />
    <path d="M24 23.6l-2.1 7h4.2l-2.1-7z" fill="#1A73E8" />
  </svg>
);

/** Franja de cuatro colores de Google. */
export const GoogleBarra = ({ className = 'h-1 w-24' }) => (
  <span className={`inline-flex overflow-hidden rounded-full ${className}`} aria-hidden="true">
    <span className="h-full flex-1" style={{ backgroundColor: GOOGLE.azulClaro }} />
    <span className="h-full flex-1" style={{ backgroundColor: GOOGLE.rojo }} />
    <span className="h-full flex-1" style={{ backgroundColor: GOOGLE.amarillo }} />
    <span className="h-full flex-1" style={{ backgroundColor: GOOGLE.verde }} />
  </span>
);

export const PlayStoreIcon = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#00C4FF" d="M3.6 2.2l10.1 9.8-2.6 2.5L3.6 2.2z" />
    <path fill="#00E676" d="M3.6 2.2l7.5 12.3 2.6-2.5L3.6 2.2z" />
    <path fill="#FFD400" d="M13.7 12l2.6 2.5 4.1 2.3c.6-.4.9-1 .9-1.8s-.3-1.4-.9-1.8L16.3 11 13.7 12z" />
    <path fill="#FF3D00" d="M3.6 21.8l10.1-9.8-2.6-2.5L3.6 21.8z" />
  </svg>
);

export const AppStoreIcon = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#000000"
      d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.8 1.1 9 .7 1.1 1.6 2.3 2.8 2.2 1.1 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.7-2.2c.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.3-.9-2.3-3.4zM14.2 5.8c.6-.8 1-1.8.9-2.9-.9 0-2 .6-2.7 1.4-.6.7-1 1.8-.9 2.8 1 .1 2-.5 2.7-1.3z"
    />
  </svg>
);
