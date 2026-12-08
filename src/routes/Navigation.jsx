import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import routes from './routes';
import ProtectedRoute from './ProtectedRoute';
import SinConexion from '../components/conexion/sin-conexion';

/**
 * Enrutador. Las rutas públicas (login y errores) se montan tal cual; el resto
 * pasa por ProtectedRoute, que valida sesión y permiso antes de renderizar.
 */
const Navigation = () => (
  <>
  <SinConexion />
  <Routes>
    {routes.map(({ path, Component, publica, permiso, soloSuperAdmin }) => (
      <Route
        key={path}
        path={path}
        element={
          publica ? (
            <Component />
          ) : (
            <ProtectedRoute permiso={permiso} soloSuperAdmin={soloSuperAdmin}>
              <Component />
            </ProtectedRoute>
          )
        }
      />
    ))}
    {/* Cualquier URL desconocida vuelve al inicio (o al login si no hay sesión). */}
    <Route path="/*" element={<Navigate to="/dashboard" replace />} />
  </Routes>
  </>
);

export default Navigation;
