import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './config/db.js';
import accountsRouter from './routes/accounts.js';
import paymentsRouter from './routes/payments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'banque-service', status: 'UP', database: 'UP' });
  } catch (err) {
    res.status(503).json({ service: 'banque-service', status: 'DOWN', database: 'DOWN', error: err.message });
  }
});

app.use('/banque', express.static(path.join(__dirname, '../public')));
app.use('/api/accounts', accountsRouter);
app.use('/api/payments', paymentsRouter);

export default app;

