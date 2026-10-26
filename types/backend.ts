/** JSON contracts for FastAPI. These types have no ORM or server implementation dependency. */
import type { TrainingProgram, Module } from './training-programs';

export type UserStatus = 'Active' | 'Inactive' | 'Completed' | 'Blocked';
export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
export type Trend = { pct: number; up: boolean } | null;
export type DashboardOverview = {
  asOf: string;
  month: string;
  timezone: string;
  trainee: { total: number; active: number; enrolled: number; expiring: number };
  trainer: {
    metricsConfirmed: boolean;
    total: number;
    active: number;
    assigned: number;
    unassigned: number;
  };
  batch: { total: number; ongoing: number; upcoming: number; completed: number };
  course: {
    total: number;
    live: number;
    running: number;
    upcoming: number;
    active: number;
    archived: number;
    enrolled: number;
  };
};
export type DashboardStats = {
  totalTrainees: number;
  activeTrainees: number;
  enrolledThisWeek: number;
  completions: number;
  trainingCertificatesIssued: number;
  expiringSoon: number;
  totalTrainingPrograms: number;
  trends: Record<
    | 'totalTrainees'
    | 'activeTrainees'
    | 'enrolledThisWeek'
    | 'completions'
    | 'trainingCertificatesIssued',
    Trend
  >;
};
export type Activity = {
  id: number;
  userId: string;
  name: string | null;
  email: string | null;
  trainingProgramId: number;
  trainingProgramTitle: string;
  status: EnrollmentStatus;
  progressPct: number;
  enrolledAt: string;
  completedAt: string | null;
};
export type Breakdown = {
  total: number;
  completionRate: number | null;
  active: { count: number; pct: number };
  completed: { count: number; pct: number };
  expired: { count: number; pct: number };
  cancelled: { count: number; pct: number };
};
export type Analytics = {
  totalWatchHours: number;
  trainingCertificatesIssued: number;
  activeLast30: number;
  completionRate: number | null;
};
export type TopTrainingProgram = {
  id: number;
  title: string;
  enrolled: number;
  completions: number;
  completionPct: number;
};
export type ReportsResponse = { analytics: Analytics; trainingPrograms: TopTrainingProgram[] };
export type AdminTrainingProgram = {
  id: number;
  title: string;
  archived: boolean;
  updatedAt: string;
  moduleCount: number;
  enrolled: number;
  completions: number;
  avgProgress: number;
};
export type AdminProgramContent = Omit<
  TrainingProgram,
  'modules' | 'trainingTasks' | 'resumeFiles'
> & {
  modules: (Module & { updatedAt: string; _count: { topics: number } })[];
};
export type TraineeDirectoryEntry = {
  id: string;
  traineeId: string | null;
  name: string;
  email: string;
  enrolled: number;
  trainingCertificates: number;
  progressPct: number;
  status: UserStatus;
  identityBlocked?: boolean;
  hasActive: boolean;
  lastActiveAt: string | null;
};
export type TrainerOverview = {
  profile: { name: string; bio: string; expertise: string[] } | null;
  programs: {
    id: number;
    title: string;
    trainees: {
      userId: string;
      name: string;
      progressPct: number;
      status: EnrollmentStatus;
      batchName: string | null;
    }[];
  }[];
};
export type TraineeTrainingProgram = {
  accessRestricted?: boolean;
  enrollmentId: number;
  trainingProgramId: number;
  title: string;
  description: string;
  picture: string;
  status: EnrollmentStatus;
  progressPct: number;
  moduleCount: number;
  topicCount: number;
  topicsCompleted: number;
  enrolledAt: string;
  startedAt: string | null;
  completedAt: string | null;
  expiresAt: string | null;
  trainingCertificateSerial: string | null;
  trainingCertificateIssuedAt: string | null;
};
export type TraineeStats = {
  secondsWatched?: number;
  totalTrainingPrograms: number;
  inProgress: number;
  completed: number;
  trainingCertificates: number;
  hoursWatched: number;
  lastActivityAt: string | null;
};
export type ResumeTarget = {
  trainingProgramId: number;
  title: string;
  picture: string;
  progressPct: number;
  resumeTopicId: number | null;
  resumeTopicTitle: string | null;
  resumeModuleTitle: string | null;
  lastPositionSec: number;
} | null;
export type TrainingProgress = {
  trainingProgramId: number;
  title: string;
  description: string;
  status: EnrollmentStatus;
  progressPct: number;
  completedAt: string | null;
  modules: {
    id: number;
    title: string;
    topicCount: number;
    completedCount: number;
    allComplete: boolean;
    inProgress: boolean;
    topics: {
      id: number;
      title: string;
      completed: boolean;
      started: boolean;
      secondsWatched: number;
    }[];
  }[];
  topicCount: number;
  topicsCompleted: number;
  topicsRemaining: number;
  hoursWatched: number;
  trainingCertificateSerial: string | null;
  nextTopicId: number | null;
};
