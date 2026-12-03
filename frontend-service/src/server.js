import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerWithConsul } from './config/consul.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.get('/health', (req, res) => res.json({ service: 'frontend-service', status: 'UP' }));
app.use(express.static(path.join(__dirname, '../public')));

const port = process.env.PORT || 8081;
app.listen(port, () => {
  console.log(`frontend-service demarre sur le port ${port}`);
  registerWithConsul({ name: 'frontend-service', port });
});
