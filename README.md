# Cricket Scorecard

Local league management and live ball-by-ball scoring. JavaScript only (ES modules).

## Run locally

Requires Node 22.12+ and MongoDB on port 27017.

    npm install
    npm run dev

- App: http://localhost:5180
- API and database status: http://localhost:5180/status

To change the port or database, copy `server/.env.example` to `server/.env`.

## Commands

- `npm test`: run all tests. Server tests use temporary databases on your local MongoDB
- `npm run build`: build the client

## Workspaces

- `shared`: code used by both client and server
- `server`: Express API, one folder per feature in `src/modules`
- `client`: React app, one folder per feature in `src/features`
