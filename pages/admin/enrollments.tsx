import { useState } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { GetServerSidePropsContext } from 'next';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import AdminLayout from '../../layouts/admin-layout';
import BulkEnrollment from '../../components/BulkEnrollment';
import { Box, Text, Button, Select, Modal } from '@mantine/core';
import { IconUserPlus, IconBook2 } from '@tabler/icons-react';
import { EmptyState } from '../../components/ui/Patterns';
import styles from '../../components/admin/People.module.css';

type TrainingProgram = {
  id: number;
  title: string;
  enrolledCount: number;
};

type Props = {
  trainingPrograms: TrainingProgram[];
};

export default function EnrollmentsPage({ trainingPrograms }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrainingProgramId, setSelectedTrainingProgramId] = useState<string | null>(null);

  const selectedTrainingProgram = trainingPrograms.find(
    (c) => c.id === Number(selectedTrainingProgramId)
  );

  const openEnrollModal = (trainingProgramId?: number) => {
    if (trainingProgramId) setSelectedTrainingProgramId(String(trainingProgramId));
    setModalOpen(true);
  };

  const trainingProgramOptions = trainingPrograms.map((c) => ({
    value: String(c.id),
    label: c.title,
  }));

  return (
    <AdminLayout
      title="Enrollments"
      subtitle="Manage training program enrollments — add trainees to any training program."
      actionButton={
        <Button leftIcon={<IconUserPlus size={16} />} onClick={() => openEnrollModal()}>
          Add Users
        </Button>
      }
    >
      <section className={styles.card} aria-labelledby="enrollment-programs-title">
        <div className={styles.cardHead}>
          <div>
            <h2 id="enrollment-programs-title" className={styles.cardTitle}>
              Training Programs <span className={styles.countPill}>{trainingPrograms.length}</span>
            </h2>
          </div>
        </div>

        {trainingPrograms.length === 0 ? (
          <EmptyState title="No training programs found." />
        ) : (
          <div className={styles.peopleList}>
            {trainingPrograms.map((trainingProgram) => (
              <article
                key={trainingProgram.id}
                className={`${styles.person} ${styles.personTrainer}`}
                style={{ gridTemplateColumns: 'auto minmax(0, 1fr) auto' }}
              >
                <span className={styles.iconCircle} aria-hidden="true">
                  <IconBook2 size={22} stroke={1.8} />
                </span>
                <div className={styles.personMain}>
                  <div className={styles.personName}>{trainingProgram.title}</div>
                  <div className={styles.personEmail}>{trainingProgram.enrolledCount} enrolled</div>
                </div>
                <div className={styles.personActions}>
                  <Button
                    size="sm"
                    variant="default"
                    leftIcon={<IconUserPlus size={14} />}
                    onClick={() => openEnrollModal(trainingProgram.id)}
                  >
                    Add Users
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Enroll modal */}
      <Modal
        opened={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedTrainingProgramId(null);
        }}
        title="Enroll Users"
        size="lg"
        centered
      >
        <Select
          label="Select Training Program"
          placeholder="Pick a training program..."
          data={trainingProgramOptions}
          value={selectedTrainingProgramId}
          onChange={setSelectedTrainingProgramId}
          searchable
          mb="lg"
          icon={<IconBook2 size={14} />}
        />

        {selectedTrainingProgram && (
          <Box className={styles.metric} mb="md">
            <Text size="sm" weight={600} sx={{ color: 'var(--ui-primary)' }}>
              Enrolling into: {selectedTrainingProgram.title}
            </Text>
            <Text size="xs" color="dimmed">
              {selectedTrainingProgram.enrolledCount} trainees already enrolled
            </Text>
          </Box>
        )}

        {selectedTrainingProgramId ? (
          <BulkEnrollment trainingProgramId={Number(selectedTrainingProgramId)} />
        ) : (
          <Text size="sm" color="dimmed" align="center" py="md">
            Select a training program above to start enrolling users.
          </Text>
        )}
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const trainingPrograms = await backendForPage<
      { id: number; title: string; enrolledCount: number }[]
    >(context, '/api/lms/training-programs/batch-management');

    return {
      props: {
        trainingPrograms,
      },
    };
  },
});
