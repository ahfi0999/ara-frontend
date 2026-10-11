type EventUser = { id: string; traineeId: string | null; name: string; email: string };

export type AppEvents =
  | {
      id: number;
      type: 'TRAINING_PROGRAM_ACCESS';
      user: EventUser;
      data: {
        action: 'enroll' | 'unenroll';
        trainees: string[];
        trainingProgramId: number;
      };
      createdAt: string;
    }
  | {
      id: number;
      type: 'TODO';
      data: {};
    };

export type TrainingProgramAccessEvent = Extract<AppEvents, { type: 'TRAINING_PROGRAM_ACCESS' }>;

export type AppEvent = 'TRAINING_PROGRAM_ACCESS';
