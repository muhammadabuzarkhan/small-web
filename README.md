# small web

Needs Node 22+ and MongoDB. If you don't have MongoDB, step 1 starts one for you.

## 1. Database

```bash
cd backend
npm install --legacy-peer-deps
npm run db            # local MongoDB on 27017, leave it running
```

Or `docker compose up -d` from the repo root, or use your own MongoDB by setting `MONGODB_URI`.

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

## Tests

```bash
cd backend && npm test && npm run test:e2e
cd web && npm test
```

## Settings

| Variable | Default |
|---|---|
| `MONGODB_URI` (backend) | `mongodb://127.0.0.1:27017/smallweb` |
| `PORT` (backend) | `4000` |
| `WEB_ORIGIN` (backend) | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` (web) | `http://localhost:4000` |
