import 'dotenv/config';
import amqp from 'amqplib';

const QUEUE = 'order.paid';

async function start() {
  const conn = await amqp.connect(process.env.RABBITMQ_URL);
  const ch = await conn.createChannel();
  await ch.assertQueue(QUEUE, { durable: true });
  console.log(`notification-service attend les messages sur ${QUEUE}...`);

  ch.consume(QUEUE, (msg) => {
    if (!msg) return;
    const data = JSON.parse(msg.content.toString());
    console.log(`NOTIFICATION: commande #${data.order_id} confirmee (client ${data.user_id}, total ${data.total} DA)`);
    ch.ack(msg);
  });
}

start().catch((err) => {
  console.error('Erreur:', err.message);
  process.exit(1);
});
