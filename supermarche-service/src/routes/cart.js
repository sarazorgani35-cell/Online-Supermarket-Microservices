import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

async function getOrCreateCart(userId) {
  await pool.query(
    'INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
    [userId]
  );
  const { rows } = await pool.query('SELECT id FROM carts WHERE user_id = $1', [userId]);
  return rows[0].id;
}

async function readCart(cartId) {
  const { rows } = await pool.query(
    `SELECT ci.product_id, p.name, p.price, ci.quantity,
            (p.price * ci.quantity) AS subtotal
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = $1
     ORDER BY ci.id`,
    [cartId]
  );
  const total = rows.reduce((sum, r) => sum + Number(r.subtotal), 0);
  return { items: rows, total };
}

router.get('/', async (req, res) => {
  try {
    const cartId = await getOrCreateCart(req.user.id);
    res.json(await readCart(cartId));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/items', async (req, res) => {
  const { product_id, quantity } = req.body;
  const qty = Number(quantity ?? 1);
  if (!product_id || !Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ error: 'product_id et quantity (entier > 0) sont obligatoires' });
  }
  try {
    const prod = await pool.query('SELECT id, stock FROM products WHERE id = $1', [product_id]);
    if (prod.rows.length === 0) return res.status(404).json({ error: 'Produit introuvable' });

    const cartId = await getOrCreateCart(req.user.id);
    await pool.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [cartId, product_id, qty]
    );
    res.status(201).json(await readCart(cartId));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/items/:productId', async (req, res) => {
  const qty = Number(req.body.quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ error: 'quantity doit etre un entier > 0' });
  }
  try {
    const cartId = await getOrCreateCart(req.user.id);
    const { rowCount } = await pool.query(
      'UPDATE cart_items SET quantity = $1 WHERE cart_id = $2 AND product_id = $3',
      [qty, cartId, req.params.productId]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Produit absent du panier' });
    res.json(await readCart(cartId));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/items/:productId', async (req, res) => {
  try {
    const cartId = await getOrCreateCart(req.user.id);
    const { rowCount } = await pool.query(
      'DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2',
      [cartId, req.params.productId]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Produit absent du panier' });
    res.json(await readCart(cartId));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
