import 'dotenv/config';
import app from './app.js';
import { registerWithConsul } from './config/consul.js';

const port = process.env.PORT || 3003;
app.listen(port, () => {
  console.log(`auth-service demarre sur le port ${port}`);
  registerWithConsul({ name: 'auth-service', port });
});
