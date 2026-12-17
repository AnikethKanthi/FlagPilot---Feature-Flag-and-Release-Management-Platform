# FlagPilot---Feature-Flag-and-Release-Management-Platform

## Run the backend locally

Use Node.js 22.21 or later. The backend defaults to `127.0.0.1:3000`.
To override the address or port, copy `.env.example` to `.env` at the
repository root and edit `HOST` or `PORT`.

```sh
cd backend
npm ci
npm run dev
```

Open `http://127.0.0.1:3000/health` to check that the server is running.
The endpoint returns HTTP 200 with `{"status":"ok"}`.

To compile and run the JavaScript build, stop the development server and run
`npm run build` followed by `npm start` from `backend/`.
