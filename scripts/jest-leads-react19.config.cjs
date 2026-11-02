module.exports = {
  ...require('./jest-leads.config.cjs'),
  testMatch: ['**/SimpleLeads.react19.test.cjs'],
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'json', 'node', 'cjs'],
  moduleNameMapper: {
    '^react$': '<rootDir>/node_modules/next/dist/compiled/react',
    '^react/jsx-runtime$': '<rootDir>/node_modules/next/dist/compiled/react/jsx-runtime',
    '^react/jsx-dev-runtime$': '<rootDir>/node_modules/next/dist/compiled/react/jsx-dev-runtime',
    '^react-dom$': '<rootDir>/node_modules/next/dist/compiled/react-dom',
    '^react-dom/client$': '<rootDir>/node_modules/next/dist/compiled/react-dom/client',
  },
};
