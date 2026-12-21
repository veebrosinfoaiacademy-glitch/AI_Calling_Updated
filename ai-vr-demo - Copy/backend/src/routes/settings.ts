import { Router } from 'express';
import { isGeminiConfigured } from '../services/aiService.js';
import { seedDatabase } from '../db/seed.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({
    geminiConfigured: isGeminiConfigured(),
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    environment: 'local',
    simulationOnly: true,
  });
});

router.post('/reset-demo', (_req, res) => {
  try {
    seedDatabase(true);
    res.json({ reset: true, message: 'Sample training data has been restored.' });
  } catch (error) {
    console.error('Reset demo error:', error);
    res.status(500).json({ error: 'Failed to reset demo data.' });
  }
});

export default router;
