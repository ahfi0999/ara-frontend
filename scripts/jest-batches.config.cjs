module.exports = {
  rootDir: '..', roots: ['<rootDir>/components/admin'], watchman: false,
  testTimeout: 30000, testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['@testing-library/jest-dom/extend-expect'],
  testMatch: ['**/BatchWorkspace.test.tsx'],
  moduleNameMapper: { '\\.css$': '<rootDir>/scripts/style-mock.cjs' },
  transform: { '^.+\\.tsx?$': '<rootDir>/scripts/jest-ts-transform.cjs' },
};
