module.exports = {
  rootDir: '..',
  roots: ['<rootDir>/scripts/__tests__'],
  watchman: false,
  testEnvironment: 'jsdom',
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json', 'node', 'cjs'],
  testMatch: ['<rootDir>/scripts/__tests__/admin-*.test.cjs'],
  moduleNameMapper: { '\\.css$': '<rootDir>/scripts/style-mock.cjs' },
  transform: { '^.+\\.tsx?$': '<rootDir>/scripts/jest-ts-transform.cjs' },
};
