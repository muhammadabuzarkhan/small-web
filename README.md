# small web

Needs Node 22+. MongoDB too, but step 1 starts one for you if you don't have it.

## 1. Database

```bash
cd backend
npm install --legacy-peer-deps
npm run db            # MongoDB on 27017, leave it running
```

Or with Docker, from the repo root:

```bash
docker compose up -d
```

Or point `MONGODB_URI` at your own (see Settings).

## 2. Seed

```bash
cd backend
npm run seed          # safe to run again, same data every time
npm run seed:fresh    # also wipes anything published or visited by hand
```

## 3. API

```bash
cd backend
npm run start:dev     # http://localhost:4000
```

## 4. Browser

```bash
cd web
npm install --legacy-peer-deps
npm run dev           # http://localhost:3000
```

## Production build

```bash
cd backend && npm run build && npm run start:prod
cd web && npm run build && npm start
```

## Tests

```bash
cd backend && npm test && npm run test:e2e
cd web && npm test
```

Browser tests (bring up their own database, API and web app on ports 4100 and 3100):

```bash
cd backend && npm run build
cd web && npx playwright install chromium && npm run test:e2e
```

## Settings

Copy `backend/.env.example` to `backend/.env`, or `web/.env.example` to `web/.env.local`, to change them.

| Variable | Default |
|---|---|
| `MONGODB_URI` (backend) | `mongodb://127.0.0.1:27017/smallweb` |
| `PORT` (backend) | `4000` |
| `WEB_ORIGIN` (backend) | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` (web) | `http://localhost:4000` |
