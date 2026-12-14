import { Button, Pagination, Stack, Table } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import http from '../lib/http-client';
import { UserInfo } from '../types/access';
import { useState } from 'react';
import UnenrollButton from './UnenrollButton';
import useDownloadFile from '../hooks/useDownloadFile';
import Link from 'next/link';
import { EmptyState, LoadingState } from './ui/Patterns';
import styles from './admin/courses/Courses.module.css';

type EnrolledByProps = {
  trainingProgramId: number;
  openAccessActivityHistory: () => void;
  /** id for the card heading, so the surrounding section can be labelled by it. */
  titleId?: string;
};

function EnrolledBy(props: EnrolledByProps) {
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ['enrolled-by', props.trainingProgramId, page],
    queryFn: async () => {
      const response = await http.get<{
        users: UserInfo[];
        total: number;
        page: number;
      }>(`/api/training-programs/${props.trainingProgramId}/enrolled-by`, {
        params: {
          page,
        },
      });
      return response.data;
    },
  });

  const exportQuery = useDownloadFile(
    `/api/training-programs/${props.trainingProgramId}/export-enrolled-users.ts`
  );

  const totalPages = Math.ceil((query?.data?.total || 0) / 10);

  const handleUnenroll = () => {
    query.refetch();
  };

  return (
    <Stack spacing="md">
      <div className={styles.panelHead}>
        <h2 id={props.titleId} className={styles.panelTitle}>
          Enrolled trainees
        </h2>
        <div className={styles.toolbarEnd} style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button
            variant="default"
            radius="xl"
            className={styles.btnSm}
            target="_blank"
            component={Link}
            href={`/api/training-programs/${props.trainingProgramId}/export-enrolled-users`}
            disabled={query.data?.total === 0}
          >
            Export
          </Button>
          <Button
            variant="default"
            radius="xl"
            className={styles.btnSm}
            onClick={props.openAccessActivityHistory}
          >
            Access Activity History
          </Button>
        </div>
      </div>
      {query.status === 'success' && query.data.total === 0 ? (
        <EmptyState title="No users enrolled yet" />
      ) : null}

      {query.status === 'success' && query.data.total > 0 ? (
        <div className={styles.plainTable}>
          <Table highlightOnHover verticalSpacing="sm">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th style={{ width: 90 }}>Unenroll</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.users.map((user) => (
                <tr key={user.id}>
                  <td style={{ fontWeight: 700, fontSize: 15.5 }}>{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <UnenrollButton
                      trainingProgramId={props.trainingProgramId}
                      userId={user.id}
                      userName={user.name}
                      onUnenroll={handleUnenroll}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : null}

      {query.status === 'pending' ? <LoadingState label="Loading enrolled trainees" rows={3} /> : null}

      {totalPages > 1 ? <Pagination value={page} onChange={setPage} total={totalPages} /> : null}
    </Stack>
  );
}

export default EnrolledBy;
