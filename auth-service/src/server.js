import 'dotenv/config';
import app from './app.js';

const port = process.env.PORT || 3003;
app.listen(port, () => console.log(`auth-service demarre sur le port ${port}`));
