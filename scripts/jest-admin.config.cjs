module.exports = {
  rootDir: '..',
  roots: ['<rootDir>/scripts/__tests__'],
  watchman: false,
  testEnvironment: 'jsdom',
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json', 'node', 'cjs'],
  testMatch: ['<rootDir>/scripts/__tests__/admin-navigation.test.cjs'],
  transform: { '^.+\\.tsx?$': '<rootDir>/scripts/jest-ts-transform.cjs' },
};
