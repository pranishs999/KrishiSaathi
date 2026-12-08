# Supabase setup for Krishi Saathi

This repository keeps Supabase credentials out of Git. The Android app needs only the project URL and the public anon/publishable key. Never place a service-role or secret key in Android resources, BuildConfig, local.properties, or the APK.

## 1. Configure the Android app

Create or edit `local.properties` in the repository root (this file is Git-ignored):

```properties
sdk.dir=/absolute/path/to/Android/Sdk
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

The same values may be supplied through environment variables. The Gradle build reads `local.properties` first and then the environment.

If either value is absent or malformed, the Android client intentionally remains unavailable so offline screens can still open. This is not a successful backend connection.

## 2. Apply database migrations

Install and authenticate the Supabase CLI, then from the repository root:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase migration list
supabase db push
supabase migration list
```

Migration 005 creates the farmer profile table additively. Migration 006 applies the final private-profile access policy and published-content read policies. Do not manually skip migrations or run destructive SQL from old drafts.

If the remote migration history differs from the repository, stop and inspect `supabase migration list` before using `migration repair`. Do not mark a migration applied unless its SQL effects have been verified in the remote database.

## 3. Deploy farmer registration

The registration Edge Function uses the service-role key only on the server:

```bash
supabase functions deploy register-farmer
```

Confirm the function has the `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets available in the Supabase project. Never copy the service-role key into the Android app.

The function is intentionally public because this repository's current Android registration flow does not use Supabase Auth/OTP. It validates input and inserts only; it will not overwrite an existing farmer profile by phone number. Phone ownership is not verified by this flow, so do not treat the phone number as a verified identity.

## 4. Verify the public content API

Set these shell variables locally (do not paste the key into issues or chat):

```bash
export SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
export SUPABASE_ANON_KEY="YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY"
```

Check the public read endpoint:

```bash
curl --fail-with-body --silent --show-error \
  "$SUPABASE_URL/rest/v1/crops?select=id,name_ne&limit=3" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY"
```

A successful HTTP response confirms API reachability, not that the tables contain published data. Confirm that the response contains expected published crop rows.

## 5. Build and verify Android

```bash
./gradlew :app:clean :app:assembleDebug :app:testDebugUnitTest
```

Install the APK on a connected device and check:
- Supabase client is configured (not null).
- Crop categories and crops load from PostgREST.
- A successful sync updates Room and the last-sync timestamp.
- An API/RLS/migration error leaves the previous Room cache intact.
- Farmer registration reaches the Edge Function.
- A duplicate phone number does not overwrite the existing profile.

## Important current limitations

- SMS OTP is disabled in the checked-in local Supabase config. The current repository registration flow is not OTP-based.
- A GitHub source review cannot confirm that the remote Supabase project is reachable, migrations are applied, secrets exist, or Edge Functions are deployed. Those checks require access to the actual Supabase project.
