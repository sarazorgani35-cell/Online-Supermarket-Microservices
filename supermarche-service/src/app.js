import express from 'express';
import cors from 'cors';
import { pool } from './config/db.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'supermarche-service', status: 'UP', database: 'UP' });
  } catch (err) {
    res.status(503).json({ service: 'supermarche-service', status: 'DOWN', database: 'DOWN', error: err.message });
  }
});

export default app;