import amqp from 'amqplib';

const QUEUE = 'order.paid';
let channel = null;

async function getChannel() {
  if (channel) return channel;
  const conn = await amqp.connect(process.env.RABBITMQ_URL);
  conn.on('error', () => { channel = null; });
  conn.on('close', () => { channel = null; });
  channel = await conn.createChannel();
  await channel.assertQueue(QUEUE, { durable: true });
  return channel;
}

export async function publishOrderPaid(payload) {
  try {
    const ch = await getChannel();
    ch.sendToQueue(QUEUE, Buffer.from(JSON.stringify(payload)), { persistent: true });
  } catch (err) {
    channel = null;
    console.error('RabbitMQ indisponible, evenement non publie:', err.message);
  }
}
