# Contributing

Thanks for helping. Please read the [code of conduct](./CODE_OF_CONDUCT.md) first.

## Setup

```sh
yarn                 # install the library and the example app
yarn example ios     # or: yarn example android
```

The example app imports the library from `src`, so changes reload instantly.

## Checks

```sh
yarn lint            # ESLint and Prettier
yarn typecheck       # TypeScript, strict
yarn test            # Jest
yarn check:package   # build output and package exports
yarn example e2e     # Maestro, with the example app running
```

CI runs everything except Maestro. Run the Maestro flow before changing
navigation, hosts or the overlay.

For Expo Router changes, see the [Expo example](./example-expo). Its CI job
installs the packed library and checks iOS and Android production bundles.

## Where code goes

- `src/engine` and `src/geometry` are plain TypeScript with no React. Tour
  behaviour and maths belong here, with unit tests.
- `src/targets`, `src/hosts`, `src/overlay` connect the engine to React Native.
- `src/navigation` holds adapters, one entry point each.

## Pull requests

- One change per pull request, with tests.
- The title is a [Conventional Commit](https://www.conventionalcommits.org)
  (`feat: …`, `fix: …`), because it becomes the squashed commit and the changelog entry.
- Fill in Why, What and How tested. Add a recording for anything visual.
- A new option needs a real use case in the description.

## Releasing

1. `npm version <patch|minor|major>` on `main`, then push the commit and tag.
2. Publish a GitHub release for the tag with generated notes.
3. The Publish workflow publishes `@applauselab/show-off` to npm with provenance,
   and to GitHub Packages. To add an older release to GitHub Packages, run the
   workflow by hand with its tag.
