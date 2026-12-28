# Cricket Scorecard

Local league management and live ball-by-ball scoring. JavaScript only (ES modules).

## Run locally

Requires Node 22.12+ and MongoDB on port 27017.

    npm install
    npm run dev

- App: http://localhost:5180
- API and database status: http://localhost:5180/status

To change the port or database, copy `server/.env.example` to `server/.env`.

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

## Workspaces

- `shared`: code used by both client and server
- `server`: Express API, one folder per feature in `src/modules`
- `client`: React app, one folder per feature in `src/features`
