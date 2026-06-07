/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  // Only run unit tests under __tests__ — keep Next build/app code out.
  testMatch: ["**/__tests__/**/*.test.ts"],
  // Map the "@/*" tsconfig path alias for jest's resolver (ts-jest does not
  // apply tsconfig paths to module resolution on its own).
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  // Provide chain env so server-only modules load during pure-helper tests.
  setupFiles: ["<rootDir>/jest.setup.js"],
};
