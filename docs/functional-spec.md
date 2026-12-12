# OurTube functional contract

## Product in one sentence

Your friends on YouTube: see who watched a video, send it to someone, and get one thoughtful next video to watch together.

## Three surfaces

| Surface | Purpose | Implementation |
| --- | --- | --- |
| Landing `/` | Explain three core features, preview a working inbox, route people to setup | `src/app/page.tsx`, `src/components/landing-demo.tsx` |
| App `/app` | Exactly two pages: Friends and Settings, with account creation inline | `src/components/ourtube.tsx`, `friends.tsx`, `settings.tsx`, `ourtube.module.css` |
| Chrome extension | Badges on YouTube thumbnails, messaging, sending videos, inbox + Watch Party, explicit history import | `extension/content.js`, `background.js`, `popup.html`, `popup.js` |

No separate web feed, collections, analytics dashboard, or AI persona screen. Old database collections remain for migration/provenance continuity; the app no longer exposes them. Group chat and synchronized playback are outside this version. Each Watch Party combines a recommendation for two friends with a private conversation. Playback is independent.

## Shared design vocabulary

Start with `shared/theme.css`. The web app imports these tokens and the extension build injects them into its shadow roots and popup. Extend the shared tokens as needed; avoid three unrelated design systems.

Components to design consistently: identity/avatar pill, friend row, primary/secondary/destructive button, video card, private message bubble, permission toggle, status/error notice. Small overlapping avatars sit on the lower-left edge of a thumbnail. The circles are clickable, with a tooltip and accessible name. Show real Google avatars when available, otherwise deterministic colored initials. Never present sample people as actual friends.

The extension is plain DOM/JavaScript; the website is React. Shared tokens are shared directly; components currently have separate implementations. Shadow roots isolate extension styles from YouTube. Preserve them. Support YouTube light/dark backgrounds, keyboard focus, narrow viewports, long names, and message wrapping.

## Landing page

The landing page explains watch matches, private sharing and recommendations. Its demo uses fictional conversations, generated profile photos and cropped video stills. Messages, drafts and sample emoji reactions stay on the page. The Send example illustrates the action without sending a video. The Watch Party composer stays in place as replies scroll up. Opening a video or selecting it from Messages shows the same conversation. With blank Supabase settings, the demo offers source and local setup. On a configured site, Get started opens `/app?view=settings`. The source archive links to GitHub. The separate `/extension.zip` download is for unpacked installation in Chrome Developer mode.

## Friends page

Default `/app` or `/app?view=friends`. Signed-out visitors see inline account creation. Preserve a `person` invite query parameter across signup.

- Copy own invite link: `/app?person=<profile UUID>`.
- Paste a friend's link and send a request. UUID is a profile identifier, not an access credential.
- Show pending incoming requests with Accept / Decline.
- Show pending outgoing requests with Cancel.
- Show accepted friends with Remove.
- Friendship requires acceptance; neither a guessed ID nor a pending request permits messages or badge access.
- Removing a friend revokes badge lookup, new messages and new replies after the contact privacy migration. Previously rendered matches update on refresh. Existing two-party messages/shares remain private to their participants. Pair recommendations are deleted with the friendship.
- Empty, loading, saving, duplicate-request, invalid-invite, and error states must be visible.

## Settings page

`/app?view=settings` (`view=account` remains a compatible OAuth return URL).

- Edit display name.
- Connect Google to a guest account, or sign in with Google. OAuth implementation uses Supabase. Google client setup is documented in `setup-status.md`.
- Three independent, default-off permissions:
  - **Remember videos I watch:** extension records playback after 15 seconds, or halfway through a shorter video. Playback in hidden tabs is not counted by the current implementation. Ads/seeking are excluded best-effort; this is not certified viewing analytics.
  - **Show friends what I've watched:** expose matches for requested video IDs only to accepted friends. Does not expose full private history.
  - **Automatic Watch Party:** allow shared video titles/channels to be processed by OpenAI web search. Both people must enable this AND watched-video sharing.
- Link to YouTube history for an explicit import. History import is independent from automatic playback tracking.
- Delete saved watch history. Future enabled tracking can add new records again.
- Extension installation: download ZIP → unzip → Chrome extensions → Developer mode → Load unpacked → toolbar popup → connect account.
- Signed-in permanent users can sign out. Guest UI explains that clearing browser storage loses access before linking an identity.
- Account deletion requires typing DELETE. The server derives the target from the authenticated caller, deletes the Auth user, and database cascades delete profile, friendships, messages, and history. A submitted user ID cannot target someone else.

## Account and extension handoff

Website and extension use the SAME Supabase user ID. They do not literally share browser cookies. The website sends its session to the explicitly selected installed extension via `chrome.runtime.sendMessage(extensionId, ...)`, restricted to the exact configured app origin. Tokens are stored in trusted extension storage, never sent to YouTube DOM/content scripts or put in URL parameters. The popup can reconnect or disconnect the extension independently.

The extension's account flow opens the website's same Friends/Settings screens. The popup is a compact launcher, not a duplicate account application. This keeps signup and controls identical from either entry point.

## YouTube thumbnail avatars

Read the YouTube video ID from real thumbnail links (`watch?v=<ID>` or `/shorts/<ID>`). These public DOM href values are sufficient; no YouTube Data API or scraping of account cookies is required.

For visible/nearby thumbnails, batch up to 100 IDs into `get_friend_watches(video_ids)`. The server returns only matching watched videos belonging to accepted friends whose sharing toggle is enabled. Insert avatar pills into matching thumbnail anchors. Clicking a pill prevents the thumbnail navigation and opens a private message panel with that friend, with the video attached as context. Up to six pills are displayed. Dynamic page navigation, inserted thumbnails, and scrolls trigger refreshed lookups; permission/removal changes propagate through polling.

## Video page

Mount **Send** in YouTube’s action group alongside Like and Share. Use a smaller button on narrow layouts and fall back to a row before comments or below the video if the group is unavailable. Reuse one host when YouTube replaces its controls. Watch badges open direct messages.

Show the current video and fetch accepted friends when the picker opens. Require a deliberate selection. Show search for more than four friends. Changing the filter clears a hidden selection. A failed send keeps the note. A successful send offers **Open replies** and **Send to another friend**. **Messages** shows direct conversations and recent shared videos in both directions. The list considers the latest 30 shares, 50 replies and 100 direct messages. An open thread shows up to 100 recent replies or 50 direct messages.

A video opened from an inbox share carries `ourtube_share=<share UUID>`. After verifying membership and that it refers to this video's ID, open that video's existing private reply thread. Ordinary avatar clicks open direct messages with optional video context. These are currently distinct threads; a UI redesign must preserve that distinction or explicitly migrate them.

Messages poll every eight seconds while the panel is open and the tab visible. No unread count, typing indicator, push notifications, read receipts, or delivery guarantees beyond successful database writes are implemented.

## YouTube homepage

- Inbox nonempty / Watch Party empty: show only **From your friends**.
- Inbox empty / Watch Party nonempty: show only **Watch Party**.
- Both nonempty: show separate, labeled panels for **From your friends** and **Watch Party** in one shadow root.
- Both empty: hide the entire container. Thumbnail badges still operate.

Inbox cards pin the sender’s photo and name to the lower left of the thumbnail. The image and title open the video with its reply thread. The sender chip and note open replies without navigating away. Up to 12 recent received shares are shown. Watch Party cards show thumbnail, title, the friend it's for, a short reason, a clickable recommendation source, and a friend pill for messaging. The carousel shows up to 12 recent recommendations, one at a time. Reply directly in the card or open the video to continue the same chat. The Watch Party section in Messages and the chat button on the video reopen the same thread. Only the newest 50 party messages load. The visible conversation checks for updates every eight seconds. Direct messages and videos sent separately never populate this chat. Revoking either participant’s consent hides the conversation. Removing the friendship deletes it. No dismiss/archive flow exists yet.

## Automatic Watch Party

A Supabase Edge Function (`watch-party`) runs on an active extension homepage visit; the extension checks again on subsequent visits/refreshes, throttled to once per 15 minutes locally. This is automatic, but not an always-running scheduled job. It generates at most one eligible pair per request and considers up to 50 accepted friendships. A database unique claim limits each pair to one attempt per UTC day, across both users and devices.

1. Verify the caller's JWT with Supabase Auth.
2. Require accepted friendship plus sharing and AI consent from BOTH users.
3. Compute their intersection server-side, and send at most 12 shared video titles, channels, and IDs to OpenAI. The function excludes account details, messages and full histories.
4. Ask OpenAI Responses web search for a related specific YouTube video outside the shared sample. It may still be a video one person has individually watched; the current implementation does not compare against both complete histories.
5. Require structured output and a YouTube source actually returned by web search; validate the ID and confirm availability/title via YouTube oEmbed.
6. Recheck friendship and permissions after the network call, then save ONE row shared by both participants.
7. RLS hides the row if either participant revokes the required permissions. Account/friendship deletion removes the pair's rows.

A failed or unverified result produces no fake recommendation. The daily claim also limits failed attempts; retries wait until the next UTC day. Paid generation requires an operator-supplied API key and recommendation policy in Edge Function secrets. Both are absent by default. Default model is `gpt-5-mini`, configurable with `OPENAI_MODEL`.

## History import

On `/feed/history`, offer Import currently loaded videos / Scroll & import / Stop. Explain the data first: video IDs, titles, channel names. Save only to the connected user's private history. Deduplicate by user + video ID; use batches of 100. Scrolling stops after five quiet iterations or user Stop. YouTube may omit or limit old history, so never promise a full lifetime import. `imported_at` is the time saved, not the historical viewing timestamp. Search queries, passwords, cookies, screenshots, and browsing history outside YouTube are not collected.

## Technical contracts

`profiles`: display name/avatar and three permissions. `friendships`: pending/accepted pair. `watch_history`: private user/video rows. `friend_messages`: private pair messages with optional video context. `video_shares` + `share_replies`: explicit video conversations. `watch_parties`: pair recommendation. `watch_party_messages`: private conversation scoped to one pick. `watch_party_jobs`: server-only generation claims.

Extension commands: STATUS, OPEN_APP, DISCONNECT, FRIENDS, INBOX, CONVERSATIONS, THREAD, SEND, REPLY, WATCHES, RECORD_WATCH, MESSAGES, MESSAGE, PARTIES, PARTY_THREAD, PARTY_MESSAGE, GENERATE_PARTY, IMPORT_HISTORY. These go through the background service worker; content scripts receive data, never credentials. Database RLS is authoritative.

## Verification

See the [setup guide](setup-status.md) for commands and [build notes](working-with-agents.md) for the design decisions. Offline fixtures exercise simulated navigation, messages and badges. The opt-in preview captures the real content script on public, signed-out YouTube with synthetic friends. Signed-in YouTube layouts may differ.
