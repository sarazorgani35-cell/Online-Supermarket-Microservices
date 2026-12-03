import express from 'express';
import cors from 'cors';
import os from 'os';
import { pool } from './config/db.js';
import productsRouter from './routes/products.js';
import categoriesRouter from './routes/categories.js';
import cartRouter from './routes/cart.js';
import ordersRouter from './routes/orders.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'supermarche-service', status: 'UP', database: 'UP', instance: os.hostname() });
  } catch (err) {
    res.status(503).json({ service: 'supermarche-service', status: 'DOWN', database: 'DOWN', error: err.message });
  }
});

app.get('/api/products/_instance', (req, res) => res.json({ instance: os.hostname() }));
app.use('/api/products', productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);

export default app;



