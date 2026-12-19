# Dr Mama patient UI

Run `npm ci` in this directory after cloning. Use `npm run web` to open the local preview at http://localhost:8094. Use `npm run android` with a connected Android device or running emulator and a compatible Expo client.

The first launch defaults to Marathi and Katraj. The settings gear changes language, locality and text size. Recent provider IDs and preferences are stored locally. Clear the app's storage to repeat onboarding.

Start the [local directory API](../../README.md) first. The microphone shows a sample transcript without recording. Location is manual. Calls, maps and sharing show an explanation for sample listings. The API defaults to the laptop loopback address on web and 10.0.2.2 on the Android emulator. EXPO_PUBLIC_API_URL overrides the origin.

## Checks

- `npm test` runs TypeScript checks.
- With the web preview running and Google Chrome installed, `npm run test:ui` runs the Playwright flows.
- `npx expo export --platform android` verifies the JavaScript bundle and assets. It does not produce an installable APK.
