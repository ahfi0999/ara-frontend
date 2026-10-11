import { Anchor } from '@mantine/core';
import useGetFileUrl from '../hooks/useGetFileUrl';
import { getFileNameFromStorageUrl } from '../lib/strings';

type DownloadFileProps = {
  fileUrl: string;
};

function DownloadFile(props: DownloadFileProps) {
  const query = useGetFileUrl(props.fileUrl, true);
  const downloadFile = async () => {
    await query.refetch();
  };

  return (
    <Anchor onClick={downloadFile} component="button">
      {getFileNameFromStorageUrl(props.fileUrl)}
    </Anchor>
  );
}

export default DownloadFile;
