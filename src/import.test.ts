/**
 * Apps mock Reanimated in many ways in their own tests. Importing the library
 * (for `useShowOffTarget` in a screen) must not touch Reanimated at all.
 * Expo Router should only be loaded by its own subpath.
 */
it('imports with a minimal Reanimated mock and no Expo Router', () => {
  jest.isolateModules(() => {
    jest.doMock('react-native-reanimated', () => {
      const { View } = require('react-native');
      return { __esModule: true, default: { View } };
    });
    jest.doMock('expo-router', () => {
      throw new Error('Expo Router is not available');
    });
    expect(() => require('./index')).not.toThrow();
  });
});
