# Posting to real accounts

Postroom starts in practice mode. To post for real:

1. Register a developer app with each platform you want (table below).
2. Add this redirect address to the app, exactly:
   `<WEB_ORIGIN>/api/oauth/<platform>/callback`, for example
   `http://localhost:3100/api/oauth/youtube/callback`
3. In `apps/api/.env`, set `PUBLISHING_MODE=live`, an `ENCRYPTION_KEY`, and the app's client ID and secret.
4. Restart the API, open **Settings** and connect the account. Accounts added in practice mode must be reconnected.

Never commit `.env` or share the secrets in it.

| Platform | Where to register | Turn on | Good to know |
| --- | --- | --- | --- |
| YouTube | console.cloud.google.com | YouTube Data API v3; an OAuth client of type "Web application" | Add yourself as a test user until Google verifies the app |
| LinkedIn | linkedin.com/developers | "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect" | Sign in again every 60 days. No views or likes |
| X | developer.x.com | OAuth 2.0, type "Web App", read and write | Check X's current prices for posting and reading |
| Facebook | developers.facebook.com | Facebook Login; the `pages_*` and `read_insights` permissions | Posts to Pages, not profiles. Sign in again every 60 days |
| Instagram | developers.facebook.com | Instagram API with Instagram Login | Professional accounts only. Needs a public https address |
| Threads | developers.facebook.com | Threads API | Needs a public https address |
| Pinterest | developers.pinterest.com | The `boards`, `pins` and `user_accounts:read` scopes | Posts to one board, chosen in Settings |
| Reddit | reddit.com/prefs/apps | App of type "web app" | Reddit must approve API access first. Photos and text only |

Meta apps work for accounts with a role on the app until they pass App Review.

**TikTok** can only be used in practice mode. There is no integration for it yet.

## Why Instagram and Threads need a public address

Meta downloads photos and videos from Postroom rather than receiving them. Postroom gives it signed links that expire
after an hour. On `localhost` Meta cannot reach them, so both platforms stay unavailable until `WEB_ORIGIN` is a public
`https` address.

## What stays in practice mode

Audience comments in the inbox are simulated. In live mode the inbox only holds messages between Postroom accounts, and
old practice threads cannot be answered.

## First post

The integrations follow each platform's documentation and are tested against simulated servers, not real accounts. For
each platform, send one harmless post from a test account before relying on it.
