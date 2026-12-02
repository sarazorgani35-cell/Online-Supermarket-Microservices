import os from 'os';

export async function registerWithConsul({ name, port }) {
  const consulUrl = process.env.CONSUL_URL;
  if (!consulUrl) return;

  const address = process.env.SERVICE_ADDRESS || os.hostname();
  const id = `${name}-${os.hostname()}`;

  const body = {
    ID: id,
    Name: name,
    Address: address,
    Port: Number(port),
    Tags: [
      'wams',
      'traefik.enable=true',
      `traefik.http.routers.${name}.rule=${process.env.TRAEFIK_RULE}`,
      `traefik.http.routers.${name}.entrypoints=web`,
      `traefik.http.services.${name}.loadbalancer.server.port=${port}`,
    ],
    Check: {
      HTTP: `http://${address}:${port}/health`,
      Interval: '10s',
      Timeout: '3s',
      DeregisterCriticalServiceAfter: '1m',
    },
  };

  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      const r = await fetch(`${consulUrl}/v1/agent/service/register`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        console.log(`Consul: ${id} enregistre (${address}:${port})`);
        break;
      }
      console.error(`Consul: erreur ${r.status}`);
    } catch (err) {
      console.error(`Consul indisponible (essai ${attempt}/10): ${err.message}`);
    }
    await new Promise((res) => setTimeout(res, 3000));
  }

  const deregister = async () => {
    try { await fetch(`${consulUrl}/v1/agent/service/deregister/${id}`, { method: 'PUT' }); } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', deregister);
  process.on('SIGINT', deregister);
}

