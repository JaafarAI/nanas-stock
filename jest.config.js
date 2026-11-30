/**
 * Jest settings. Run the tests with `npm test`.
 * - preset 'jest-expo/ios' makes Jest understand TypeScript and React Native the way the app does.
 * - moduleNameMapper teaches Jest the '@/…' shortcut for 'src/…' (see tsconfig.json).
 * - transformIgnorePatterns: Jest normally skips translating packages in node_modules.
 *   The formatjs plural-rules polyfills are modern JavaScript, so they must be
 *   translated too (added to jest-expo's own list).
 */
const expoPreset = require('jest-expo/ios/jest-preset');

module.exports = {
  preset: 'jest-expo/ios',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('/node_modules/(?!(', '/node_modules/(?!(@formatjs|'),
  ),
};
