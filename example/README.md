# Example

One tour across tabs, a long list, a pushed screen, a bottom sheet and a
native modal, with a press step and Back across screens.

```sh
yarn                                   # from the repository root
cd example/ios && bundle install && bundle exec pod install && cd ../..
yarn example start
yarn example ios                       # or: yarn example android
yarn example e2e                       # Maestro, with the app running
```
