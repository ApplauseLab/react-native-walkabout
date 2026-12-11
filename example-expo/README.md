# Show-Off with Expo Router

This Expo SDK 58 example uses Show-Off across tabs, a dynamic detail screen,
a bottom sheet, and a native modal. It saves tour progress with Expo SQLite
and uses Expo Haptics when a step appears.

From the repository root, install the library's dependencies and pack it.
The example has its own lockfile so it can use the SDK's React Native version.
It installs the tarball to exercise the same package exports as consumer apps.

```sh
yarn install
artifacts="$(mktemp -d)"
npm pack --pack-destination "$artifacts"
npm --prefix example-expo ci
npm --prefix example-expo install --no-save "$artifacts"/*.tgz
cd example-expo
npm start
```

Open the app in Expo Go and tap **Start tour once**. Use **Replay tour** to
start from step one again.

`npm run doctor`, `npm run typecheck`, and `npm run export` check SDK
dependencies, types, and production bundles for iOS and Android.

For the Maestro flow, build and install this example as its own native app
with `npx expo run:ios` or `npx expo run:android`. Keep Metro running and run
`npm run e2e`. The flow launches the example's app ID, so it needs the
standalone native app rather than Expo Go.
