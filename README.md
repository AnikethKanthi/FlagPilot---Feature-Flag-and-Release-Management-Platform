# FlagPilot---Feature-Flag-and-Release-Management-Platform

## Run the backend locally

Use Node.js 22.21 or later. The backend defaults to `127.0.0.1:3000`.
To override the address or port, copy `.env.example` to `.env` at the
repository root and edit `HOST` or `PORT`.

Create a local PostgreSQL database named `flagpilot` and configure
`DATABASE_URL` in the root `.env` using `.env.example`.
The default connection uses the local `postgres` role. Set a password in your
connection URL if your PostgreSQL installation requires one.
After installing dependencies, run `npm run db:check`, `npm run db:migrate`,
and `npm run db:seed` from `backend/`.
Startup verifies database connectivity before accepting HTTP requests.

The sample seed creates a synthetic store, development and production
environments, a checkout flag, two configurations, and their audit records.

```sh
cd backend
npm ci
npm run dev
```

Open `http://127.0.0.1:3000/health` to check that the server is running.
The endpoint returns HTTP 200 with `{"status":"ok"}`.

To compile and run the JavaScript build, stop the development server and run
`npm run build` followed by `npm start` from `backend/`.
