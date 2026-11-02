const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/components/(.*)$': '<rootDir>/components/$1',
    '^@/pages/(.*)$': '<rootDir>/pages/$1',
    // @vercel/blob exposes /client only via "import"/"require" export conditions, which jsdom does not match.
    '^@vercel/blob/client$': '<rootDir>/node_modules/@vercel/blob/dist/client.cjs',
  },
  testEnvironment: 'jest-environment-jsdom',
  testPathIgnorePatterns: ['/node_modules/'],
};

module.exports = createJestConfig(customJestConfig);
