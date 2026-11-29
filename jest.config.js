/**
 * Jest settings. Run the tests with `npm test`.
 * - preset 'jest-expo/ios' makes Jest understand TypeScript and React Native the way the app does.
 * - moduleNameMapper teaches Jest the '@/…' shortcut for 'src/…' (see tsconfig.json).
 */
module.exports = {
  preset: 'jest-expo/ios',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
