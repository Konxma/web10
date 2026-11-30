module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/*.spec.ts', '**/*.e2e-spec.ts'],
  collectCoverageFrom: ['src/pet-products/*.ts', '!**/*.spec.ts', '!**/*.module.ts'],
  coverageReporters: ['text', 'lcov'],
};
