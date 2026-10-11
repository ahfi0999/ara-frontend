declare module 'topbar';

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      AWS_REGION: string;
      AWS_S3_BUCKET: string;
      AUTH0_SECRET: string;
      AUTH0_BASE_URL: string;
      AUTH0_ISSUER_BASE_URL: string;
      AUTH0_CLIENT_ID: string;
      AUTH0_CLIENT_SECRET: string;
      NEXT_PUBLIC_AUTH0_API_APP_IDENTIFIER: string;
      NEXT_PUBLIC_AUTH0_ISSUER_BASE_URL: string;
      NEXT_PUBLIC_FRONTEND_URL: string;
      NEXT_PUBLIC_DOCS_SITE_URL?: string | undefined;
      NEXT_PUBLIC_ACCOUNT: string;
    }
  }
}

export {};
