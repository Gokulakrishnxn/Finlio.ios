# Finlio

Your personal finance assistant: track expenses, see where your money goes, and keep an eye on your stocks.

## Stack

- **Expo SDK 58 + React Native 0.88 + TypeScript.** One codebase ships to the App Store first and Google Play next.
- **Expo Router** for file-based navigation. Routes live in `src/app/`.
- **Native tabs** (`expo-router/native-tabs`): the real iOS tab bar, including Liquid Glass on iOS 26+, and Material 3 on Android. Web draws its own floating pill bar (`src/components/app-tabs.web.tsx`).
- **SF Symbols** on iOS and Material Symbols on Android and web, through `src/components/icon.tsx`.
- **EAS Build / Submit** for signing and store uploads, with no local Xcode needed.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Tab screens: Home, Expenses, Stocks, Analytics, Settings |
| `src/constants/theme.ts` | Brand and light/dark color tokens, spacing, radius, 44pt hit target |
| `src/constants/tabs.ts` | Tab definitions shared by native and web tab bars |
| `src/components/` | Shared UI (`Screen`, `Section`, `BalanceCard`, `ExpenseRow`, …) |
| `src/data/mock.ts` | Sample data until storage and sync exist |
| `src/lib/` | Formatting (currency and locale in one place) and spending insights |

## Apple HIG choices

- System tab bar with five labeled tabs, outline icons when idle and filled icons when selected.
- Content respects safe areas and scrolls beneath the floating tab bar.
- Every control has at least a 44×44pt hit target and an accessibility label.
- Text sizes follow iOS text styles and scale with Dynamic Type.
- Light and dark appearance follow the system setting.
- Gains and losses use an arrow and a sign as well as color.

## Run

```bash
npm install
npx expo start
```

Press `i` for the iOS Simulator (needs Xcode), `a` for Android, or `w` for web. Scan the QR code with Expo Go to run on a phone.

## Ship to the App Store

```bash
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```

Bundle IDs are set in `app.json` (`app.finlio.ios`, `app.finlio.android`).
