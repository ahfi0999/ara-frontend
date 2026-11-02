import { useState } from 'react';
import { ChevronDown, FolderOpen, Download } from 'lucide-react';
import { Attachment } from '../types/utils';
import useGetFileUrl from '../hooks/useGetFileUrl';
import css from '../styles/learner-course.module.css';

function ResourceLink({ file }: { file: Attachment }) {
  const access = useGetFileUrl(file.file);
  return <li>
    {access.data ? <a href={access.data} target="_blank" rel="noopener noreferrer">
      <Download size={13} aria-hidden /><span>{file.title}</span>
    </a> : <span className={css.resourcePending}>{file.title} · {access.isError ? 'Could not load file' : 'Preparing link…'}</span>}
    {access.isError && <button type="button" onClick={() => void access.refetch()}>Retry</button>}
    {file.description && <p>{file.description}</p>}
  </li>;
}

export default function LessonResources({ files, lesson }: { files: Attachment[]; lesson: string }) {
  const [open, setOpen] = useState(false);
  if (!files.length) return null;
  return <details className={css.lessonResources} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary aria-label={`Resources for ${lesson}`}><FolderOpen size={13} aria-hidden />
      <span>Resources ({files.length})</span><ChevronDown size={13} aria-hidden />
    </summary>
    {open && <ul aria-label={`${lesson} resources`}>{files.map(file => <ResourceLink key={file.id} file={file} />)}</ul>}
  </details>;
}
