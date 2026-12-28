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

## Workspaces

- `shared`: code used by both client and server
- `server`: Express API, one folder per feature in `src/modules`
- `client`: React app, one folder per feature in `src/features`
