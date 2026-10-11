import { useQuery } from '@tanstack/react-query';
import http from '../lib/http-client';
import { AppEvents } from '../types/app-events';

interface Params {
  trainingProgramId: number;
  type: AppEvents['type'];
}

function useGetAppEvents<T>(params: Params) {
  const query = useQuery({
    queryKey: ['app-events', params],
    queryFn: async () => {
      const { data } = await http.get<T[]>(
        `/api/training-programs/${params.trainingProgramId}/app-events`,
        {
          params,
        }
      );
      return data;
    },
  });

  return query;
}

export default useGetAppEvents;
