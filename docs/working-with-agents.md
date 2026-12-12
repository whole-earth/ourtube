# Building OurTube with coding agents

OurTube started at Supabase Builder Day NYC, a 90-minute hackathon. The first version had collections and a separate video feed. Trying to share a video made the problem with that design obvious. The person sending it was already on YouTube, and the friend receiving it would end up there too.

That observation shaped the scope. Keep friends and settings on the site. Put the rest of the product where people watch.

## From a design decision to a test

Coding agents helped implement and check the extension, website and database. The [functional contract](functional-spec.md) describes how those pieces fit together. After the event, the design review focused on the inbox, Watch Party and the experience of running a fresh copy.

**Design.** The first Watch Party was another recommendation card. The redesign added a conversation directly beside the recommendation. The [same component](../extension/content/party.js) follows the pair to the video page.

**Privacy.** A pair can exchange direct messages, replies and Watch Party messages about the same video. A lookup by video ID could put a private message on the homepage. The [conversation table](../supabase/migrations/20261212033049_watch_party_chat.sql) scopes each message to one recommendation. The [SQL tests](../supabase/tests/party_chat.sql) exercise both participants, an outsider, forged authors and revoked consent.

**Verification.** A local navigation test passed, but a browser run on YouTube sometimes lost the conversation. YouTube was removing custom query parameters during page load. The [navigation code](../extension/content.js) remembers the original intent for the matching video. The [browser test](../scripts/verify-dom.mjs) now reproduces that URL change.

## Reviewing the result

The public repository is a source snapshot. The useful record of the collaboration is in the decisions and regression tests. The [offline worker suite](../tests/worker.test.mjs) checks the requests each action generates. The [inbox preview](../scripts/preview-inbox.mjs) renders the actual component with local artwork and fictional data. A separate [YouTube preview](../scripts/preview-youtube.mjs) checks how the extension fits into the live site without connecting a backend.
