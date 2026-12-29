# Cricket Scorecard

Local league management and live ball-by-ball scoring. JavaScript only (ES modules).

## Run locally

Requires Node 22.12+ and MongoDB on port 27017.

    npm install
    npm run dev

- App: http://localhost:5180
- API and database status: http://localhost:5180/status

Settings live in `server/.env` (database, login token, Google, emails) and `client/.env` (ports). To make them, copy the `.env.example` file next to each. Git ignores both `.env` files, so keep passwords and keys only in `server/.env`.

## Google sign-in

1. In the [Google Cloud Console](https://console.cloud.google.com/auth/clients), create an OAuth client of type **Web application**.
2. Under **Authorized JavaScript origins**, add `http://localhost` and `http://localhost:5180`, plus your live address later.
3. Copy the client ID into `server/.env` as `GOOGLE_CLIENT_ID` and restart the API. The client secret is not needed.

## Commands

- `npm test`: run all tests. Server tests use temporary databases on your local MongoDB
- `npm run build`: build the client

## Scoring without a connection

Every ball is kept on the phone and sent when the connection returns, even if the page was closed. Open the match for scoring once while online first.

The app itself opens offline only when built and served over HTTPS (or on localhost), not with `npm run dev`.

## Live match page

Every match has a public page at `/live/<match id>`. Anyone with the link can follow it without an account: score, ball by ball, scorecard, charts and a CSV download. It shows player names, but no accounts, emails or scorers. Share it with the share button on the match.

## Rain

The cloud button on the scoring screen is there at every moment of a match. It can cut the overs, end an innings early, or abandon the match with no result.

Targets follow the Duckworth-Lewis Standard Edition, with the table the ICC publishes (`shared/src/dls.js`). International matches use the newer DLS software, which is not public, so its targets can differ by a few runs. If the umpires agree on another target, the scorer can enter it.

A match that never starts is abandoned from its own page. A tournament can be deleted until its first toss.

## Player stats

The Stats tab of a tournament ranks its players from finished matches, and its members can see it. Super overs don't count.

To have matches count in a player's own career, a captain or organizer opens the player in Teams and sends them their stats link. It works once. The player signs in, claims their name, and finds every tournament they have claimed under My cricket, which only they can see.

## Stream overlay

The score can be shown over a live video. On the match, press Share, then "Show it on a live stream", and add the link to OBS as a Browser source, 1920 by 1080. Only the scorer and the organizer can make the link, and "Make a new link" turns the old one off.

Fours, sixes, wickets, fifties and wins play an animation. A catch, an lbw and broken stumps each have their own. An undo stops it.

## Front page

Visitors without an account land on a match they can score, next to what spectators would see. It runs on their device and sends nothing to the server. The match is set up in `client/src/features/demo/demo.js`.

## App name and colours

The name is in `shared/src/app.js` and the colours are in `client/theme.js`. Change them there and they change everywhere.

## Forgot password

People get an email with a 6-digit code, enter it, then choose a new password. The code works once, for 10 minutes, and stops after 5 wrong tries. An account can get one code a minute and 10 a day. A new password logs them out everywhere else.

While developing, the email is printed in the terminal. To send real ones, set `SMTP_URL` and `MAIL_FROM` (see `server/.env.example`). In production, "Forgot password?" is hidden until both are set. People see the address that sends, so use a separate Gmail made for the app, or an email service with your own domain. Some hosts block sending mail on their free plans, so check that first.

## Going online

One Node server runs the app, the API and the live scores. Any host that runs Node 22.12 or newer and allows WebSockets will do. Run a single copy of it: live scores and request limits are kept in its memory.

1. Create a MongoDB database online, for example on MongoDB Atlas, and copy its address.
2. On the host, set the build command to `npm ci && npm run build`, the start command to `npm start`, and the health check to `/api/health`.
3. Set these variables on the host, never in the code:

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | the database address |
   | `JWT_SECRET` | a long random text. Make a new one with the command in `server/.env.example` |
   | `SMTP_URL`, `MAIL_FROM` | optional, for the password emails |
   | `GOOGLE_CLIENT_ID` | optional, for Google sign-in. Add the live address in the Google console too |

4. Use HTTPS. Logging in and scoring offline do not work without it.
5. Turn on backups for the database.

The app expects one proxy in front of it, as nearly every host has. If yours differs, set `TRUST_PROXY` to the right number, or visitors share one request limit.

## Workspaces

- `shared`: code used by both client and server
- `server`: Express API, one folder per feature in `src/modules`
- `client`: React app, one folder per feature in `src/features`
