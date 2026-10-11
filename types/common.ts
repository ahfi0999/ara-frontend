export interface APIError {
  message: string;
}

export interface ProfileUpdateResponse {
  name: string;
  email: string;
  picture: string;
  email_verified: boolean;
}

export interface EnrolledTraineesPage {
  start: number;
  limit: number;
  length: number;
  users: Trainee[];
  total: number;
}

export interface Trainee {
  id: string;
  name: string;
  email: string;
}

export type ModuleOrder = 'up' | 'down';
