import { useMutation, useQueryClient } from '@tanstack/react-query';

/**
 * Envoltorio de useMutation que invalida las claves indicadas al terminar.
 *
 * Ejemplo:
 *   const crear = useApiMutation(
 *     (payload) => bancosService.crear(payload),
 *     { invalidate: [queryKeys.bancos] }
 *   );
 *   crear.mutate(payload, { onSuccess: () => setOpen(false) });
 *
 * `invalidate` acepta una clave o un arreglo de claves. No se invalida toda la
 * caché: cada pantalla declara exactamente qué consultas quedaron obsoletas.
 */
export const useApiMutation = (mutationFn, { invalidate = [], ...opciones } = {}) => {
  const queryClient = useQueryClient();
  const claves = Array.isArray(invalidate) ? invalidate : [invalidate];

  return useMutation({
    mutationFn,
    ...opciones,
    onSuccess: (data, variables, contexto) => {
      claves.filter(Boolean).forEach((clave) => {
        queryClient.invalidateQueries({ queryKey: clave });
      });
      if (opciones.onSuccess) {
        opciones.onSuccess(data, variables, contexto);
      }
    },
  });
};

export default useApiMutation;
