import type { TraineeTrainingProgram } from '../../types/backend';

/** Card label and pill tone for an enrollment, e.g. "In progress" or "Not started". */
export function programStatus(program: TraineeTrainingProgram): { label: string; tone?: string } {
  if (program.accessRestricted) return { label: 'Access unavailable', tone: 'red' };
  if (program.status === 'COMPLETED') return { label: 'Completed', tone: 'green' };
  if (program.status === 'EXPIRED') return { label: 'Expired', tone: 'amber' };
  if (program.status === 'CANCELLED') return { label: 'Cancelled', tone: 'red' };
  return program.progressPct > 0
    ? { label: 'In progress', tone: 'navy' }
    : { label: 'Not started' };
}

/** An active enrollment the learner has not begun yet. */
export function notStarted(program: TraineeTrainingProgram) {
  return program.status === 'ACTIVE' && !program.accessRestricted && program.progressPct === 0;
}
