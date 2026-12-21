import dotenv from 'dotenv';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { initializeDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import conversationsRouter from './routes/conversations.js';
import testingRouter from './routes/testing.js';
import settingsRouter from './routes/settings.js';

// Load .env from backend/ or workspace root
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });

initializeDatabase();
seedDatabase(false);

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/conversations', conversationsRouter);
app.use('/api/testing', testingRouter);
app.use('/api/settings', settingsRouter);

app.listen(PORT, () => {
  console.log(`[Hospital Voice AI Backend] Running on http://localhost:${PORT}`);
});
