declare module 'topbar';

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      AWS_REGION: string;
      AWS_S3_BUCKET: string;
      AUTH_SESSION_SECRET: string;
      APP_BASE_URL?: string | undefined;
      NEXT_PUBLIC_FRONTEND_URL: string;
      NEXT_PUBLIC_DOCS_SITE_URL?: string | undefined;
      NEXT_PUBLIC_ACCOUNT: string;
    }
  }
}

export {};
