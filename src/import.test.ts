/**
 * Apps mock Reanimated in many ways in their own tests. Importing the library
 * (for `useWalkaboutTarget` in a screen) must not touch Reanimated at all.
 */
it('imports under a minimal Reanimated mock', () => {
  jest.isolateModules(() => {
    jest.doMock('react-native-reanimated', () => {
      const { View } = require('react-native');
      return { __esModule: true, default: { View } };
    });
    expect(() => require('./index')).not.toThrow();
  });
});
