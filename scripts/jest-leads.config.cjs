module.exports = {
  rootDir: '..',
  roots: ['<rootDir>/features/lead-management/components/leads'],
  watchman: false,
  testTimeout: 60000,
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['@testing-library/jest-dom/extend-expect'],
  testMatch: ['**/SimpleLeads.test.tsx'],
  moduleNameMapper: { '\\.css$': '<rootDir>/scripts/style-mock.cjs' },
  transform: { '^.+\\.tsx?$': '<rootDir>/scripts/jest-ts-transform.cjs' },
};
