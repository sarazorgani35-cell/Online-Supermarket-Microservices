import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();
const SUPERMARKET_ACCOUNT = 'SUPERMARCHE-001';

router.post('/', async (req, res) => {
  const { account_id, amount, order_id } = req.body;
  const value = Number(amount);
  if (!account_id || !Number.isFinite(value) || value <= 0) {
    return res.status(400).json({ error: 'account_id et amount (> 0) sont obligatoires' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sup = await client.query(
      'SELECT id FROM accounts WHERE account_number = $1', [SUPERMARKET_ACCOUNT]
    );
    if (sup.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: 'Compte du supermarche introuvable' });
    }
    const supId = sup.rows[0].id;

    const acc = await client.query(
      'SELECT id, balance FROM accounts WHERE id = $1 FOR UPDATE', [account_id]
    );
    if (acc.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Compte client introuvable' });
    }

    if (Number(acc.rows[0].balance) < value) {
      await client.query(
        `INSERT INTO transactions (from_account, to_account, amount, order_id, status, reason)
         VALUES ($1, $2, $3, $4, 'REFUSED', 'Solde insuffisant')`,
        [account_id, supId, value, order_id ?? null]
      );
      await client.query('COMMIT');
      return res.json({ status: 'REFUSED', reason: 'Solde insuffisant', order_id: order_id ?? null });
    }

    await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [value, account_id]);
    await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [value, supId]);
    const tx = await client.query(
      `INSERT INTO transactions (from_account, to_account, amount, order_id, status)
       VALUES ($1, $2, $3, $4, 'SUCCESS') RETURNING id`,
      [account_id, supId, value, order_id ?? null]
    );
    await client.query('COMMIT');
    res.json({ status: 'SUCCESS', transaction_id: tx.rows[0].id, order_id: order_id ?? null });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.get('/transactions', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM transactions ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
