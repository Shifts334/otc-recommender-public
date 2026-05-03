# OTC Recommender Backend

Express.js + TypeScript backend for OTC medication recommendation system.

## Environment Variables

Create a `.env` file in the backend directory:

```env
PORT=3001
NODE_ENV=production
```

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm start
```

## API Endpoints

- `POST /api/queue/submit` - Submit patient to queue
- `GET /api/queue` - Get waiting patients
- `GET /api/queue/all` - Get all patients
- `GET /api/queue/:id` - Get specific patient
- `PATCH /api/queue/:id/serve` - Mark patient as served
- `GET /api/health` - Health check

## Deploy to Railway

1. Push code to GitHub
2. Connect Railway to your repository
3. Set root directory to `/backend`
4. Railway will auto-detect and deploy
5. Set environment variable: `PORT` (Railway provides this automatically)

Your backend will be available at: `https://your-app.up.railway.app`
