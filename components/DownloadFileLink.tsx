import { Anchor, Box, Button, Center, Text, UnstyledButton } from '@mantine/core';
import useGetFileUrl from '../hooks/useGetFileUrl';
import { IconDownload } from '@tabler/icons-react';

type DownloadFileLinkProps = {
  link: string;
  title: string;
};

function DownloadFileLink(props: DownloadFileLinkProps) {
  const downloadLinkQuery = useGetFileUrl(props.link);

  const downloadFile = () => {
    window.open(downloadLinkQuery.data, '_blank');
  };

  return (
    <UnstyledButton onClick={downloadFile}>
      <Anchor<'div'>>{props.title}</Anchor>
    </UnstyledButton>
  );
}

export default DownloadFileLink;
