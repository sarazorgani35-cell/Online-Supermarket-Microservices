import 'dotenv/config';
import app from './app.js';
import { registerWithConsul } from './config/consul.js';

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`supermarche-service demarre sur le port ${port}`);
  registerWithConsul({ name: 'supermarche-service', port });
});
