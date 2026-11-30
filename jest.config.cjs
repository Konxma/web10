module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/*.unit-spec.cjs', '**/*.e2e-spec.cjs'],
  collectCoverageFrom: ['dist/clothes/clothes.service.js', 'dist/clothes/clothes.controller.js'],
  coverageReporters: ['text', 'lcov'],
};
