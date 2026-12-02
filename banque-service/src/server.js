import 'dotenv/config';
import app from './app.js';
import { registerWithConsul } from './config/consul.js';

const port = process.env.PORT || 3002;
app.listen(port, () => {
  console.log(`banque-service demarre sur le port ${port}`);
  registerWithConsul({ name: 'banque-service', port });
});
