# Gmail import setup

Finlio reads bank alert emails with Google Sign-In and the Gmail API
(`gmail.readonly`). Emails are fetched and parsed on the phone; nothing is sent
to a Finlio server. Until the client IDs below are set, the Import screen shows
"Gmail import isn't set up in this build" and the app builds without Google Sign-In.

## 1. Google Cloud project

1. Go to <https://console.cloud.google.com> and create a project (e.g. "Finlio").
2. **APIs & Services → Library** → enable **Gmail API**.

## 2. Consent screen (Google Auth Platform)

1. **Branding**: app name "Finlio", support email, logo, home page and privacy
   policy URLs (required for verification later).
2. **Audience**: *External*. While in **Testing**, add up to 100 test users
   (your own Gmail first). In Testing, Google ends sign-ins after 7 days, so
   testers will be asked to reconnect weekly.
3. **Data access** → add scope `https://www.googleapis.com/auth/gmail.readonly`.

## 3. OAuth client IDs

**Clients → Create client**:

| Type | Settings | Used for |
| --- | --- | --- |
| iOS | Bundle ID `app.finlio.ios` | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` |
| Web application | no redirect URIs needed | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (Android) |
| Android | Package `app.finlio.android` + SHA-1 of the signing key | registers the Android app |

Get the Android SHA-1 from `npx eas-cli@latest credentials` (and add the Play
App Signing SHA-1 from Play Console once the app is there).

## 4. Configure the app

```bash
cp .env.example .env.local
```

Fill in both IDs. For EAS cloud builds, add the same two variables as EAS
environment variables (`npx eas-cli@latest env:create`), since `.env.local` is
not committed.

Google Sign-In has native code, so it needs a development build, not Expo Go:

```bash
npx expo run:ios
```

or `npx eas-cli@latest build --profile development --platform ios`.

## 5. Before release: Google verification

`gmail.readonly` is a **restricted** scope. To leave Testing and let anyone
sign in, submit the app for verification in Google Auth Platform → Verification
center. Expect to provide:

- A verified domain hosting the home page and a privacy policy that describes
  the Gmail data use and the Google API Services User Data Policy "Limited Use"
  requirements.
- A demo video of the sign-in and consent flow and how the data is used.
- A justification for why a narrower scope won't work.

Restricted scopes normally also need an annual third-party security assessment
(CASA). Google's policy has an exception for apps that keep restricted data only
on the device and never send it to a server, which matches how Finlio works —
confirm current requirements with Google during review, as they change.

Apple's review will also ask how Gmail data is used; it should be declared in
the App Store privacy labels ("Emails or Text Messages", not linked to identity,
used for app functionality).
