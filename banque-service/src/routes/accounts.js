import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM accounts ORDER BY id');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Compte introuvable' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { owner_name, account_number, balance } = req.body;
  if (!owner_name || !account_number) {
    return res.status(400).json({ error: 'owner_name et account_number sont obligatoires' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO accounts (owner_name, account_number, balance)
       VALUES ($1, $2, $3) RETURNING *`,
      [owner_name, account_number, balance ?? 0]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
