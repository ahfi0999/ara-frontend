import { Button } from '@mantine/core';
import styles from './admin/courses/Courses.module.css';
import DownloadFileLink from './DownloadFileLink';
import { Attachment } from '../types/utils';
import useDeleteAttachment from '../hooks/useDeleteAttachment';
import { Permission } from '../types/access';

type ProjectFilesProps = {
  projectFiles: Attachment[];
  emptyMessage?: string;
  permissions: Permission[];
};

function ProjectFiles(props: ProjectFilesProps) {
  const deleteMutation = useDeleteAttachment();
  if (props.projectFiles.length === 0) {
    return <p className={styles.muted}>{props.emptyMessage || 'There are no project files for this training program.'}</p>;
  }

  return (
    <ul className={styles.fileList}>
      {props.projectFiles.map((project) => (
        <li key={project.id} className={styles.fileItem}>
          <div>
            <DownloadFileLink title={project.title} link={project.file} />
            <span className={styles.fileDesc}>{project.description || 'No description'}</span>
          </div>
          {props.permissions.includes('write:project_files') ? (
            <Button
              onClick={() => deleteMutation.mutate(project.id)}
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
export default ProjectFiles;
