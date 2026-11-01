# Cloud sync with Supabase

Finlio works fully offline. Cloud sync is optional: when a user signs in with
their email, their **split bills** go to Supabase, appear on their other
devices, and can be shared with friends through a join link. Expenses, bank
messages and emails stay on the phone.

Everything here fits Supabase's free plan for the first users.

## 1. Create the project

1. Sign up at [supabase.com](https://supabase.com) and create a project.
   Pick the region closest to your users (for India, **Mumbai, ap-south-1**).
2. Save the database password somewhere safe. Finlio doesn't need it.

## 2. Create the tables

In the dashboard, open **SQL Editor → New query**, and run each file in
[`supabase/migrations/`](../supabase/migrations/) in order, oldest first:

1. `20261101000000_split_sync.sql`: the first, single-user backup table.
2. `20261102000000_shared_bills.sql`: replaces it with shared bills: a row per
   bill, person, expense and payment, row-level security so only a bill's
   members can see it, join-link functions, and Realtime.
3. `20261102010000_bill_owner_reads.sql`: lets a bill's owner upload it.

The editor may warn about destructive operations (the files drop the old
table and replace a policy); that's expected.

## 3. Allow Finlio's sign-in links

Finlio signs people in with a link in an email. The link brings them back to
the app, so Supabase must allow Finlio's addresses.

1. Make sure **Authentication → Sign In / Providers → Email** is on.
2. Open **Authentication → URL Configuration → Redirect URLs → Add URL** and add:

   | URL | For |
   |---|---|
   | `finlio://**` | The installed app (development and store builds) |
   | `exp://**` | Expo Go |
   | `http://localhost:8081/**` and `http://localhost:8082/**` | The web app while developing |
   | `https://your-domain/**` | The web app once it's hosted |

Supabase's built-in email sender only allows a few emails an hour and uses
fixed templates, which is fine for testing. Before inviting clients, add a free
SMTP sender (for example Resend) under **Authentication → Emails → SMTP
Settings**. That also unlocks editing the email text.

### Branded emails

Finlio's own sign-in and welcome emails are in [`supabase/templates/`](../supabase/templates/):

| Supabase template | File | Subject |
|---|---|---|
| Magic link or OTP | `magic-link.html` | Your Finlio sign-in link |
| Confirm sign up | `confirm-signup.html` | Welcome to Finlio – confirm your email |

Supabase only lets you edit templates once custom SMTP is set up. After that,
open **Authentication → Emails → Templates**, pick each template, paste the
subject and the file's contents into **Source**, and save. The logo loads from
the GitHub repo, so it shows as long as the repo stays public; email apps that
block images show the word "finlio" instead.

## 4. Connect the app

1. Open **Project Settings → API Keys** (or **Data API**) and copy the
   **Project URL** and the **publishable key** (`sb_publishable_…`; older
   projects call it the `anon` key). Never use the `secret` / `service_role` key
   in the app.
2. Add them to `.env.local` in the project root (it isn't committed):

   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```

3. Restart the dev server with `npx expo start --clear`.
4. For EAS builds, add the same two values as environment variables on
   expo.dev (**Project → Environment variables**), visible to all
   environments.

The publishable key is meant to ship inside the app. Row-level security is
what keeps each user's data private.

## 5. Try it

In the app, open **Settings → Cloud sync**, enter your email, and open the
sign-in link from the email on the same device. Your bills upload straight
away, and the row shows when they last synced.

To share a bill, open it and tap the send icon next to a friend. The invite
note carries a join link; your friend opens it, signs in, picks their name,
and from then on you both see the same bill.

## How sync works

- Each change (a new bill, person, expense or payment, or a delete) is saved on
  the device first and queued. Sync uploads the queue, then downloads every
  bill the user is on, so two people adding expenses at once both keep theirs.
- Supabase Realtime tells the app when someone else changes a shared bill, and
  the app syncs again within a couple of seconds.
- Nothing is hard-deleted: rows get `deleted_at`, so deletes reach everyone.
- Any member can add people, expenses and payments, and remove what they
  added. Only the owner can delete the bill or remove what others added.
- Bills made before signing in join the account on the next sync.
- Signing out keeps everything on the device.

## Join links

Join links point at `EXPO_PUBLIC_WEB_URL` when it's set (the hosted web app),
so friends without Finlio can join in a browser. Without it they point at the
web app you're running in development, or at the Finlio app on phones. Add the
hosted address to **Redirect URLs** too.

## Next steps

- **Host the web app** (for example on EAS Hosting) and set
  `EXPO_PUBLIC_WEB_URL`.
- **Resend for email:** set Resend as Supabase's SMTP sender so the branded
  templates in `supabase/templates/` are used and the hourly email limit lifts.
- **Push notifications** when a friend adds an expense.
- **Google sign-in:** add the Google provider in Supabase, reusing the Google
  Cloud project from [gmail-setup.md](gmail-setup.md).
