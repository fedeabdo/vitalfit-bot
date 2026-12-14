import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchWithAuth } from './fetchWithAuth';

const API = 'https://vitalfit.uy/api/paginas';

export interface Pagina {
  nombre: string;
  actualizada: string;
  bytes: number;
}

// fetchWithAuth lanza Error con el cuerpo de la respuesta: {"error": "..."}
export const mensajeDeError = (error: unknown): string => {
  const texto = error instanceof Error ? error.message : String(error);
  try {
    return JSON.parse(texto).error || texto;
  } catch {
    return texto || 'Algo salió mal';
  }
};

export const usePaginas = () =>
  useQuery<Pagina[]>({
    queryKey: ['paginas'],
    queryFn: async () => (await fetchWithAuth(API)).json(),
    staleTime: 0,
  });

export const usePublicarPagina = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { nombre: string; html: string; reemplazar?: boolean }) => {
      const res = await fetchWithAuth(API, {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000,
      });
      return res.json() as Promise<{ nombre: string; url: string }>;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['paginas'] }),
  });
};

export const useBorrarPagina = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nombre: string) => {
      await fetchWithAuth(`${API}/${encodeURIComponent(nombre)}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['paginas'] }),
  });
};
