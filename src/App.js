import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Toaster } from 'react-hot-toast';
import Navigation from './routes/Navigation';
import { SessionProvider } from './context/SessionContext';
import { queryClient } from './query/queryClient';

/**
 * Composición de la aplicación:
 *
 * BrowserRouter → SessionProvider → QueryClientProvider → Navigation
 *
 * El SessionProvider va dentro del Router porque necesita navegar al login
 * cuando la sesión expira. QueryClient se comparte con el contexto para poder
 * vaciar la caché al cerrar sesión (nadie debe ver datos del usuario anterior).
 */
function App() {
  return (
    <BrowserRouter basename={process.env.PUBLIC_URL || '/'}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Navigation />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: { fontSize: '14px' },
            }}
          />
          {process.env.NODE_ENV === 'development' && (
            <ReactQueryDevtools initialIsOpen={false} />
          )}
        </SessionProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}

export default App;
