import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { publishOrderPaid } from '../config/rabbit.js';

const router = Router();
router.use(requireAuth);

async function readOrder(id) {
  const o = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (o.rows.length === 0) return null;
  const items = await pool.query(
    `SELECT oi.product_id, p.name, oi.quantity, oi.unit_price,
            (oi.quantity * oi.unit_price) AS subtotal
     FROM order_items oi JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1 ORDER BY oi.id`,
    [id]
  );
  return { ...o.rows[0], items: items.rows };
}

// Creer une commande a partir du panier
router.post('/', async (req, res) => {
  const { delivery_address, phone } = req.body;
  if (!delivery_address || !phone) {
    return res.status(400).json({ error: 'delivery_address et phone sont obligatoires' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cart = await client.query('SELECT id FROM carts WHERE user_id = $1', [req.user.id]);
    if (cart.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Panier vide' });
    }
    const cartId = cart.rows[0].id;

    const { rows: items } = await client.query(
      `SELECT ci.product_id, ci.quantity, p.price, p.stock, p.name
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = $1`,
      [cartId]
    );
    if (items.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Panier vide' });
    }

    for (const it of items) {
      if (it.quantity > it.stock) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Stock insuffisant pour ${it.name}` });
      }
    }

    const total = items.reduce((s, it) => s + Number(it.price) * it.quantity, 0);

    const order = await client.query(
      `INSERT INTO orders (user_id, status, total, delivery_address, phone)
       VALUES ($1, 'EN_ATTENTE', $2, $3, $4) RETURNING id`,
      [req.user.id, total, delivery_address, phone]
    );
    const orderId = order.rows[0].id;

    for (const it of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [orderId, it.product_id, it.quantity, it.price]
      );
    }

    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    await client.query('COMMIT');

    res.status(201).json(await readOrder(orderId));
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Payer une commande via le service Banque
router.post('/:id/pay', async (req, res) => {
  const { account_id } = req.body;
  if (!account_id) {
    return res.status(400).json({ error: 'account_id est obligatoire' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const o = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (o.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Commande introuvable' });
    }
    const order = o.rows[0];
    if (order.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Acces refuse' });
    }
    if (order.status !== 'EN_ATTENTE') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Commande non payable (statut: ${order.status})` });
    }

    const { rows: items } = await client.query(
      `SELECT oi.product_id, oi.quantity, p.stock, p.name
       FROM order_items oi JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1
       ORDER BY oi.product_id
       FOR UPDATE OF p`,
      [order.id]
    );
    for (const it of items) {
      if (it.quantity > it.stock) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Stock insuffisant pour ${it.name}` });
      }
    }

    let bank;
    try {
      const r = await fetch(`${process.env.BANQUE_URL}/api/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id, amount: Number(order.total), order_id: order.id }),
      });
      bank = await r.json();
      if (!r.ok) {
        await client.query('ROLLBACK');
        return res.status(502).json({ error: 'Erreur du service Banque', details: bank });
      }
    } catch (e) {
      await client.query('ROLLBACK');
      return res.status(503).json({ error: 'Service Banque indisponible' });
    }

    if (bank.status !== 'SUCCESS') {
      await client.query('ROLLBACK');
      return res.status(402).json({
        order_id: order.id,
        order_status: 'EN_ATTENTE',
        payment: bank,
      });
    }

    for (const it of items) {
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [it.quantity, it.product_id]);
    }
    await client.query("UPDATE orders SET status = 'CONFIRMEE' WHERE id = $1", [order.id]);
    await client.query('COMMIT');

    publishOrderPaid({ order_id: order.id, user_id: order.user_id, total: Number(order.total), paid_at: new Date().toISOString() });
    res.json({ payment: bank, order: await readOrder(order.id) });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Commandes du client connecte
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toutes les commandes (ADMIN)
router.get('/admin/all', requireRole('ADMIN'), async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM orders ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Detail d'une commande
router.get('/:id', async (req, res) => {
  try {
    const order = await readOrder(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable' });
    if (order.user_id !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Acces refuse' });
    }
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

