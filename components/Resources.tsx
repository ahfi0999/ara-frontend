import { Button } from '@mantine/core';
import styles from './admin/courses/Courses.module.css';
import DownloadFileLink from './DownloadFileLink';
import { Attachment } from '../types/utils';
import useDeleteAttachment from '../hooks/useDeleteAttachment';
import { Permission } from '../types/access';

type ResourcesProps = {
  resourceFiles: Attachment[];
  emptyMessage?: string;
  permissions: Permission[];
};

function Resources(props: ResourcesProps) {
  const deleteMutation = useDeleteAttachment();

  if (props.resourceFiles.length === 0) {
    return <p className={styles.muted}>{props.emptyMessage || 'No resources available'}</p>;
  }

  return (
    <ul className={styles.fileList}>
      {props.resourceFiles.map((resource) => (
        <li key={resource.id} className={styles.fileItem}>
          <div>
            <DownloadFileLink title={resource.title} link={resource.file} />
            <span className={styles.fileDesc}>{resource.description || 'No description'}</span>
          </div>
          {props.permissions.includes('write:resources') ? (
            <Button
              onClick={() => deleteMutation.mutate(resource.id)}
              loading={deleteMutation.isPending}
              variant="subtle"
              radius="xl"
              className={`${styles.ghost} ${styles.dangerText}`}
            >
              Delete
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
export default Resources;
