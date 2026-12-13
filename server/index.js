import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import passagesRouter, { seedIfEmpty } from './routes/passages.js';

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fastread';

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    storage: dbConnected ? 'mongodb' : 'memory-fallback',
  });
});

app.use('/api/passages', passagesRouter);

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000,
    });
    console.log('Connected to MongoDB');
    await seedIfEmpty();
  } catch (err) {
    console.warn(
      `MongoDB not reachable (${err.message}). Running with in-memory passage store.`
    );
  }

  app.listen(PORT, () => {
    console.log(`FastRead API listening on http://localhost:${PORT}`);
  });
}

start();
