# Run your own OurTube

Use a separate development project for integration tests. A download of the repository contains source code. The smaller ZIP offered in Settings contains a built extension tied to one website and Supabase project.

## Share a portfolio demo

Use `npm run build:demo` for a demo without account access, even when your development machine has a configured `.env.local`. This removes the generated `public/extension.zip` and builds the interactive site with blank Supabase settings. Keep backend variables unset on the demo host. The landing page links to source and setup instructions. To restore local installation downloads, run `npm run extension:build` with your own settings.

To share code, run `npm run source:zip` from a Git checkout. It reads the latest commit, checks for excluded files and recognizable credentials, and writes `artifacts/OurTube-source.zip`. Review your changes before committing. Uncommitted changes are omitted.

A configured website and a compiled extension both expose the project URL and [publishable key](https://supabase.com/docs/guides/getting-started/api-keys) to their users. Anyone running those clients uses that project. Share only the source ZIP with people setting up their own instance. Never include `.env.local`, `build/`, a configured extension ZIP or privileged keys in a public download.

## Configure Supabase

Create a Supabase project, install the Supabase CLI and sign in. From the repository root, link your development project and review the migration target before pushing.

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase functions deploy delete-account
supabase functions deploy watch-party
```

Enable **Allow anonymous sign-ins** in Auth for guest profiles. The app creates a profile on first login. Both Edge Functions verify the bearer token against Supabase Auth in [the shared handler](../supabase/functions/_shared/auth.ts). The delete function always targets the authenticated user.

Optional integrations:

- For Google, configure the Google provider in Supabase with the callback URL it displays. Allow `http://localhost:3000/app?view=account` as a redirect and enable manual identity linking if guests should be able to link Google. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` only after setup.
- Automatic recommendations are optional and can incur OpenAI charges. They stay off unless the operator sets **both** `OPENAI_API_KEY` and `WATCH_PARTY_INSTRUCTIONS` in Supabase Edge Function secrets. The second value is the operator’s own recommendation policy. The function supplies shared video metadata and expects a new, search-verified YouTube URL and a short reason. Treat titles and search results as untrusted data. Set `OPENAI_MODEL` to override the default. Leave these secrets unset to run messaging, sharing and badges without paid generation.

## Start the site and extension

```sh
npm ci
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Use the project URL and the key beginning with `sb_publishable_`. Keep all privileged keys out of website and extension configuration.

```sh
npm run extension:build
npm run dev
```

Load `build/extension` at `chrome://extensions` with Developer mode enabled. Open the popup, choose **Connect account**, and confirm in Settings. Reload existing YouTube tabs. For your first manual sharing test use two Chrome profiles and two accounts.

The default `OURTUBE_APP_ORIGIN` is `http://localhost:3000`. Use that exact origin for the handoff. When hosting, set it to your site's HTTPS origin and add the matching OAuth callback in Supabase. Run `npm run check` with the deployment environment before releasing. Rebuild and reload after changing the origin. Only one origin is accepted by each build.

## Integration checks

- Run the SQL files under `supabase/tests` against a migrated test database with permission to create temporary Auth rows and switch roles. Each suite rolls back its own fixtures.
- `npm run test:extension` needs Playwright Chromium, the local build above and the app running on port 3000. It uses two temporary guest accounts and the deployed delete function.
- `npm run test:backend` uses three temporary guests and both deployed functions. Deploy the Watch Party function for its consent check. The optional generation test also requires both provider secrets. Only `RUN_AI_TEST=true npm run test:backend` requests paid generation.
- Check the logs for cleanup failures. The preview and offline DOM scripts do not create accounts.

For upgrades, apply migrations in order. In particular, `20261212030316_limit_social_access.sql` restricts profile listing and stops former friends adding replies. The web app falls back to the earlier identity query while that migration is pending. The new database protections take effect only after migration.

Watch Party chat requires `20261212033049_watch_party_chat.sql`. The migration adds a conversation per recommendation and checks the same membership and consent as the parent party.
