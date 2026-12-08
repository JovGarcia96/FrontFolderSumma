import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  FolderOpen,
  Loader2,
  RefreshCw,
  ScanSearch,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import Header from '../head/head';
import Sidebar from '../layout/sidebar';
import Footer from '../layout/footer';
import { useExpediente, useTramitesResumen, useVencimientos } from '../../hooks/queries';
import useApiMutation from '../../hooks/useApiMutation';
import tramitesService from '../../apis/services/tramites';
import { useSession } from '../../context/SessionContext';
import TarjetasResumen from './resumen-tarjetas';
import ExpedienteCard from './expediente-card';
import DetalleExpediente from './detalle-expediente';
import ModalDocumentoVencido from '../ui/modal-documento-vencido';
import ProximosVencimientos from './proximos-vencimientos';
import DialogoCompartir from './dialogo-compartir';
import DialogoAnalisis from './dialogo-analisis';
import DialogoValidacion from './dialogo-validacion';
import { CLAVE_TRAMITES, FILTROS, filtrarExpedientes } from './constantes';

/**
 * Control de Expedientes: pantalla central de Trámites Notariales.
 *
 * Lista los expedientes accesibles con su completitud y pendientes, abre el
 * detalle con los requisitos (faltantes, vencidos, por vencer y observados),
 * permite analizar documentos (con hallazgos y advertencias), validarlos
 * (aprobar / observar / rechazar), revisar próximos vencimientos y compartir el
 * expediente con otro usuario.
 *
 * Todas las lecturas usan los hooks de caché existentes y las acciones usan
 * mutaciones que invalidan la familia ['tramites', ...] (resumen, expediente y
 * vencimientos) para que la pantalla refleje lo que respondió el backend.
 */

const DIAS_VENCIMIENTOS = 30;

const EsqueletoLista = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
    {[0, 1, 2, 3, 4, 5].map((indice) => (
      <div key={indice} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="h-5 w-3/4 bg-gray-200 rounded mb-3" />
        <div className="h-3 w-1/2 bg-gray-100 rounded mb-5" />
        <div className="h-2 bg-gray-100 rounded-full mb-4" />
        <div className="h-5 w-2/3 bg-gray-100 rounded mb-4" />
        <div className="h-9 bg-gray-100 rounded-xl" />
      </div>
    ))}
  </div>
);

const PanelError = ({ mensaje, onReintentar }) => (
  <div className="bg-white rounded-2xl border border-red-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
      <p className="font-medium text-red-700">No se pudo cargar la información</p>
      <p className="text-sm text-gray-500 mt-1">{mensaje}</p>
    </div>
    <button
      type="button"
      onClick={onReintentar}
      className="inline-flex items-center gap-2 px-4 py-2.5 border border-red-300 text-red-700 rounded-xl hover:bg-red-50 transition-colors text-sm font-medium"
    >
      <RefreshCw className="h-4 w-4" />
      Reintentar
    </button>
  </div>
);

/** Resume los resultados de analizar uno o varios expedientes para el toast. */
const resumenAnalisis = (resultados) => {
  const totales = resultados.reduce(
    (acumulado, resultado) => ({
      documentos: acumulado.documentos + (resultado.analizados || 0),
      validos: acumulado.validos + (resultado.validos || 0),
      observados: acumulado.observados + (resultado.observados || 0),
      rechazados: acumulado.rechazados + (resultado.rechazados || 0),
    }),
    { documentos: 0, validos: 0, observados: 0, rechazados: 0 }
  );
  const encabezado =
    resultados.length === 1
      ? 'Expediente analizado'
      : `${resultados.length} expedientes analizados`;
  return `${encabezado}: ${totales.documentos} documento(s) · ${totales.validos} válidos, ${totales.observados} observados, ${totales.rechazados} rechazados.`;
};

const ControlExpedientes = () => {
  const navigate = useNavigate();
  const { usuario } = useSession();

  const [carpetaId, setCarpetaId] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [compartirAbierto, setCompartirAbierto] = useState(false);
  const [analisis, setAnalisis] = useState(null);
  const [validacion, setValidacion] = useState(null);
  const [progreso, setProgreso] = useState(null);
  const [actualizando, setActualizando] = useState(false);
  const [avisoVencidos, setAvisoVencidos] = useState(null);
  const expedientesAvisados = useRef(new Set());

  const resumenQuery = useTramitesResumen();
  const vencimientosQuery = useVencimientos(DIAS_VENCIMIENTOS);
  const expedienteQuery = useExpediente(carpetaId);

  // Al abrir un expediente con requisitos vencidos se muestra el aviso una vez.
  useEffect(() => {
    const expediente = expedienteQuery.data;
    if (!expediente || expedientesAvisados.current.has(expediente.carpetaId)) return;

    const vencidos = (expediente.requisitos || []).filter(
      (requisito) =>
        requisito.estado === 'vencido' ||
        (requisito.diasParaVencer !== null &&
          requisito.diasParaVencer !== undefined &&
          Number(requisito.diasParaVencer) < 0)
    );
    if (vencidos.length === 0) return;

    expedientesAvisados.current.add(expediente.carpetaId);
    setAvisoVencidos({
      contexto: expediente.nombre,
      documentos: vencidos.map((requisito) => ({
        nombre: requisito.nombre,
        fechaVencimiento: requisito.fechaVencimiento,
        diasParaVencer: requisito.diasParaVencer,
      })),
    });
  }, [expedienteQuery.data]);

  const resumen = resumenQuery.data;
  const expedientes = useMemo(
    () => (Array.isArray(resumen?.expedientesDetalle) ? resumen.expedientesDetalle : []),
    [resumen]
  );
  const visibles = useMemo(
    () => filtrarExpedientes(expedientes, busqueda, filtro),
    [expedientes, busqueda, filtro]
  );

  // ── Mutaciones ────────────────────────────────────────────────────────────
  const analizarExpedientes = useApiMutation(
    async (ids) => {
      const resultados = [];
      for (let indice = 0; indice < ids.length; indice += 1) {
        setProgreso({ actual: indice + 1, total: ids.length });
        resultados.push(await tramitesService.analizarExpediente(ids[indice]));
      }
      return resultados;
    },
    { invalidate: [CLAVE_TRAMITES] }
  );

  const analizarDocumento = useApiMutation(
    (documentoId) => tramitesService.analizarDocumento(documentoId),
    { invalidate: [CLAVE_TRAMITES] }
  );

  const validarDocumento = useApiMutation(
    ({ documentoId, estado, comentario }) =>
      tramitesService.validarDocumento(documentoId, { estado, comentario }),
    { invalidate: [CLAVE_TRAMITES] }
  );

  const compartirExpediente = useApiMutation(
    ({ carpetaId: id, payload }) => tramitesService.compartirExpediente(id, payload),
    { invalidate: [CLAVE_TRAMITES] }
  );

  // ── Acciones ──────────────────────────────────────────────────────────────
  const ejecutarAnalisis = (ids) => {
    if (!ids.length) {
      toast('No hay documentos para analizar.');
      return;
    }
    analizarExpedientes.mutate(ids, {
      onSuccess: (resultados) => {
        toast.success(resumenAnalisis(resultados), { duration: 6000 });
      },
      onError: (error) => {
        toast.error(error?.message || 'No se pudo analizar el expediente.');
      },
      onSettled: () => setProgreso(null),
    });
  };

  const handleAnalizarTodos = () => ejecutarAnalisis(expedientes.map((item) => item.carpetaId));

  const handleAnalizarExpediente = () => {
    if (carpetaId) ejecutarAnalisis([carpetaId]);
  };

  const handleAnalizarDocumento = (requisito) => {
    if (!requisito?.documentoId) return;
    analizarDocumento.mutate(requisito.documentoId, {
      onSuccess: (data) => {
        setAnalisis({ requisito, resultado: data });
        toast.success(`Documento analizado: ${data?.estado || 'sin cambios'}.`);
      },
      onError: (error) => {
        toast.error(error?.message || 'No se pudo analizar el documento.');
      },
    });
  };

  const enviarValidacion = (requisito, estado, comentario) => {
    if (!requisito?.documentoId) return;
    validarDocumento.mutate(
      { documentoId: requisito.documentoId, estado, comentario },
      {
        onSuccess: (data) => {
          toast.success(data?.mensaje || `Documento marcado como ${estado}.`);
          setValidacion(null);
        },
        onError: (error) => {
          toast.error(error?.message || 'No se pudo validar el documento.');
        },
      }
    );
  };

  const handleValidar = (requisito, estado) => {
    if (estado === 'valido') {
      enviarValidacion(requisito, 'valido');
      return;
    }
    setValidacion({ requisito, estado });
  };

  const handleCompartir = (payload) => {
    compartirExpediente.mutate(
      { carpetaId, payload },
      {
        onSuccess: (data) => {
          toast.success(
            `${data?.message || 'Expediente compartido.'} Se envió un aviso al usuario.`,
            { duration: 6000 }
          );
          setCompartirAbierto(false);
        },
        onError: (error) => {
          toast.error(error?.message || 'No se pudo compartir el expediente.');
        },
      }
    );
  };

  const actualizar = async () => {
    setActualizando(true);
    try {
      await Promise.all([
        resumenQuery.refetch(),
        vencimientosQuery.refetch(),
        carpetaId ? expedienteQuery.refetch() : Promise.resolve(),
      ]);
      toast.success('Información actualizada.');
    } catch (error) {
      toast.error(error?.message || 'No se pudo actualizar la información.');
    } finally {
      setActualizando(false);
    }
  };

  const abrirExpediente = (id) => {
    setCarpetaId(id);
    setBusqueda('');
    setFiltro('todos');
  };

  const volverAlListado = () => setCarpetaId(null);

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltro('todos');
  };

  const analizandoTodo = analizarExpedientes.isPending;
  const documentoEnProceso = analizarDocumento.isPending
    ? analizarDocumento.variables
    : validarDocumento.isPending
      ? validarDocumento.variables?.documentoId
      : null;

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />

        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-6">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Inicio
          </button>
        </div>

        <main className="flex-1 overflow-auto p-6 md:p-8 lg:p-10">
          {/* Encabezado */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Control de Expedientes</h1>
              <p className="text-sm text-gray-500 mt-1">
                Sube, analiza y da seguimiento a los documentos de cada trámite
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={actualizar}
                disabled={actualizando}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {actualizando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Actualizar
              </button>
              <button
                type="button"
                onClick={handleAnalizarTodos}
                disabled={analizandoTodo || expedientes.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {analizandoTodo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ScanSearch className="h-4 w-4" />
                )}
                {analizandoTodo && progreso
                  ? `Analizando ${progreso.actual}/${progreso.total}…`
                  : 'Analizar todos'}
              </button>
            </div>
          </div>

          {carpetaId ? (
            <DetalleExpediente
              expediente={expedienteQuery.data}
              cargando={expedienteQuery.isLoading || expedienteQuery.isFetching}
              error={expedienteQuery.error}
              onReintentar={() => expedienteQuery.refetch()}
              onVolver={volverAlListado}
              onAnalizarExpediente={handleAnalizarExpediente}
              analizando={analizandoTodo}
              onCompartir={() => setCompartirAbierto(true)}
              onAnalizarDocumento={handleAnalizarDocumento}
              onValidar={handleValidar}
              documentoEnProceso={documentoEnProceso}
            />
          ) : (
            <>
              <TarjetasResumen resumen={resumen} cargando={resumenQuery.isLoading} />

              {resumenQuery.isError ? (
                <PanelError
                  mensaje={resumenQuery.error?.message || 'Ocurrió un error inesperado.'}
                  onReintentar={() => resumenQuery.refetch()}
                />
              ) : (
                <>
                  {/* Búsqueda y filtros */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-5">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                      <div className="relative flex-1">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                          type="search"
                          value={busqueda}
                          onChange={(evento) => setBusqueda(evento.target.value)}
                          placeholder="Buscar expediente o propietario…"
                          className="w-full pl-11 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SlidersHorizontal className="h-4 w-4 text-gray-400 mr-1" />
                        {FILTROS.map((opcion) => (
                          <button
                            key={opcion.valor}
                            type="button"
                            onClick={() => setFiltro(opcion.valor)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                              filtro === opcion.valor
                                ? 'bg-blue-800 text-white border-blue-800'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            {opcion.etiqueta}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-3">
                      Mostrando {visibles.length} de {expedientes.length} expediente(s)
                    </p>
                  </div>

                  {/* Listado de expedientes */}
                  {resumenQuery.isLoading && !resumen ? (
                    <EsqueletoLista />
                  ) : expedientes.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-gray-300 shadow-sm p-10 text-center mb-6">
                      <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-blue-50 mb-4">
                        <FolderOpen className="h-7 w-7 text-blue-800" />
                      </div>
                      <h2 className="text-lg font-semibold text-gray-900">Aún no hay expedientes</h2>
                      <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                        Crea el expediente y sube los requisitos desde Trámites Notariales; aquí
                        podrás analizarlos, validarlos y darles seguimiento.
                      </p>
                      <a
                        href="/tramites_notariales"
                        className="inline-flex items-center gap-2 mt-5 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-sm font-medium transition-colors"
                      >
                        Ir a Trámites Notariales
                        <ArrowRight className="h-4 w-4" />
                      </a>
                    </div>
                  ) : visibles.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center mb-6">
                      <p className="text-sm text-gray-600">
                        No hay expedientes que coincidan con la búsqueda o el filtro.
                      </p>
                      <button
                        type="button"
                        onClick={limpiarFiltros}
                        className="mt-3 px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
                      >
                        Limpiar filtros
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                      {visibles.map((expediente) => (
                        <ExpedienteCard
                          key={expediente.carpetaId}
                          expediente={expediente}
                          onAbrir={abrirExpediente}
                        />
                      ))}
                    </div>
                  )}

                  <ProximosVencimientos
                    vencimientos={vencimientosQuery.data}
                    cargando={vencimientosQuery.isLoading}
                    error={vencimientosQuery.error}
                    onReintentar={() => vencimientosQuery.refetch()}
                    onAbrir={abrirExpediente}
                  />
                </>
              )}
            </>
          )}
        </main>

        <Footer />
      </div>

      {compartirAbierto && (
        <DialogoCompartir
          expediente={expedienteQuery.data}
          usuarioActualId={usuario?.id}
          enviando={compartirExpediente.isPending}
          onCerrar={() => setCompartirAbierto(false)}
          onCompartir={handleCompartir}
        />
      )}

      {analisis && (
        <DialogoAnalisis
          requisito={analisis.requisito}
          resultado={analisis.resultado}
          onCerrar={() => setAnalisis(null)}
        />
      )}

      <ModalDocumentoVencido
        documentos={avisoVencidos?.documentos || []}
        contexto={avisoVencidos?.contexto}
        onCerrar={() => setAvisoVencidos(null)}
      />

      {validacion && (
        <DialogoValidacion
          requisito={validacion.requisito}
          estado={validacion.estado}
          enviando={validarDocumento.isPending}
          onCerrar={() => setValidacion(null)}
          onConfirmar={(comentario) =>
            enviarValidacion(validacion.requisito, validacion.estado, comentario)
          }
        />
      )}
    </div>
  );
};

export default ControlExpedientes;
