import { createClient } from 'redis';

const ORDER_PREFIX = 'used_order:';
let client;
let connectionPromise;

async function getClient() {
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error('REDIS_URL is not configured');
  }

  if (!client) {
    client = createClient({ url });
    client.on('error', (error) => console.error('Redis client error:', error));
  }

  if (!client.isReady) {
    if (!connectionPromise) {
      const connectingClient = client;
      connectionPromise = connectingClient.connect()
        .catch((error) => {
          if (client === connectingClient) {
            client = undefined;
          }
          throw error;
        })
        .finally(() => {
          connectionPromise = undefined;
        });
    }
    await connectionPromise;
  }

  return client;
}

export async function isOrderUsed(orderId) {
  const redis = await getClient();
  return (await redis.exists(ORDER_PREFIX + orderId)) > 0;
}

export async function markOrderAsUsed(orderId) {
  const redis = await getClient();
  const result = await redis.set(ORDER_PREFIX + orderId, '1', {
    EX: 60 * 60 * 24 * 30,
    NX: true
  });
  return result === 'OK';
}
