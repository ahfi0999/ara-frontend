import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import http from '../lib/http-client';

function useGetFileUrl(fileUrl: string, download = false) {
  const query = useQuery({
    queryKey: ['getFileUrl', fileUrl],
    queryFn: async () => {
      const response = await http.get<string>(
        `/api/utils/get-file-access-url?fileUrl=${encodeURIComponent(fileUrl)}`
      );
      return response.data;
    },
    enabled: !!fileUrl && !download,
  });

  // React Query 5 removed the onSuccess callback from useQuery, so the
  // download side effect runs here instead.
  useEffect(() => {
    if (!download || !query.data) return;
    const link = document.createElement('a');
    link.href = query.data;
    link.target = '_blank';
    link.download = 'file';
    link.click();
  }, [download, query.data]);

  return query;
}

export default useGetFileUrl;
