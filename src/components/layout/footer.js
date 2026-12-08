import React from 'react';

/**
 * Pie de página común de todos los módulos.
 *
 * Mismo texto y medidas en todas las pantallas para que la aplicación se vea
 * uniforme: copyright a la izquierda y la descripción del sistema a la derecha.
 * En modo oscuro hereda los colores globales (bg-white y text-gray-500).
 */
const Footer = () => (
  <footer className="h-12 shrink-0 bg-white border-t border-gray-200 flex items-center justify-between px-3 text-xs text-gray-500">
    <span>© 2026 FinDrive. Todos los derechos reservados.</span>
    <span className="text-right">Sistema de gestión documental financiera</span>
  </footer>
);

export default Footer;
