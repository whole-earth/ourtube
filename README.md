![OurTube](docs/images/banner.png)

# OurTube

Send a YouTube video to a friend, see what they’ve watched, and keep talking while the video plays. OurTube is a Chrome extension for desktop YouTube. A small Next.js app handles friends and settings.

**Built at a 90-minute hackathon** · Supabase Builder Day NYC · December 10, 2026

The hackathon build included friend badges, video sharing, private messages and recommendations for pairs of friends. This edition adds a dedicated Watch Party chat, a redesigned inbox and a self-hosting guide. [Read the story behind the build](docs/working-with-agents.md).

![Three videos shared by friends above a Watch Party card with an inline chat](docs/images/inbox.jpg)

*The extension’s homepage component, rendered locally with fictional conversations, generated profile photos and cropped video stills.*

## Try it in a minute

With Node.js 22.18 or later and npm, run these commands from the project root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Select a video to reply or type a message in the Watch Party card. The demo keeps the conversation on the page and needs no credentials.

**To use it on YouTube**, follow the [setup guide](docs/setup-status.md). You’ll need your own Supabase project, the system `zip` utility and a Chrome profile for each test account. The download ships with both Supabase settings blank.

## What happens on YouTube

- **Send** sits beside the video actions. Choose a friend and add an optional note. They’ll see the video under **From your friends** on Home.
- **Messages** reopens direct conversations and video replies. Clicking a friend’s avatar on a thumbnail opens a message about that video.
- **Watch Party** suggests a video for two friends. Chat in the card or open the video to keep talking beside the player. Each person controls playback independently.

Sharing a video works with all tracking off. Recording watches, showing matches to friends and generating recommendations are separate opt-ins. Both friends must enable matches and recommendations before shared video metadata can go to OpenAI. [See what leaves the browser](docs/functional-spec.md#automatic-watch-party).

## Find your way around

| If you want to change… | Start here |
| --- | --- |
| What appears on YouTube | [Page lifecycle](extension/content.js), [watch controls](extension/content/watch.js), [inbox](extension/content/home.js), [party chat](extension/content/party.js) |
| How a message gets delivered | [Worker entry point](extension/background.js), [command list](extension/worker/commands.js), [message queries](extension/worker/messages.js) |
| Friends, permissions or sign-in | [Account UI](src/components/ourtube.tsx), [Friends](src/components/friends.tsx), [Settings](src/components/settings.tsx) |
| The public demo or design | [Landing page](src/app/page.tsx), [demo](src/components/landing-demo.tsx), [conversations](src/components/landing-chat.tsx), [thumbnails](src/components/landing-media.tsx), [shared theme](shared/theme.css) |
| Who can read or write data | [Migrations](supabase/migrations), [policy tests](supabase/tests), [Edge Functions](supabase/functions) |

## Check a change

```sh
npm run check
npx playwright install chromium
npm run test:dom
npm run test:demo
```

- `check` runs the formatter check, linter, type checker, unit tests, extension bundler and production build. When configured, the build also generates a project-specific extension ZIP.
- `test:dom` runs the packaged content script against a local YouTube fixture. It covers navigation, sharing, chat and retries.
- `test:demo` starts the last standalone production build on port 3174. It checks desktop and mobile layouts, messaging and draft isolation, and blocks external requests. If you have local credentials, run `npm run build:demo` first.

| Command | Result |
| --- | --- |
| `npm run preview:brand` | Regenerate the README banner, social image and icons |
| `npm run preview:inbox` | Rebuild the screenshot above entirely offline |
| `npm run preview:youtube` | Load the content script on signed-out YouTube with fictional contacts and save screenshots to `artifacts/` |
| `npm run build:demo` | Build the standalone demo and remove any previous public extension ZIP |
| `npm run source:zip` | Export the latest Git commit to `artifacts/OurTube-source.zip` after checking for local settings and recognizable keys |

For live checks, use a separate development project and follow the [integration guide](docs/setup-status.md#integration-checks). The [design notes](docs/working-with-agents.md) follow a feature from concept through verification.

## License

The code is available under [MIT](LICENSE). The example video stills belong to their respective creators. OurTube is an independent project, unaffiliated with YouTube or Google.
