import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';

async function main() {
  await connectDatabase();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`Singularity listening on http://localhost:${env.port}`);
  });
}

main().catch((error) => {
  console.error('Failed to start Singularity:', error);
  process.exit(1);
});
