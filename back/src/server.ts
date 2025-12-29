import env from "./config/env";
import { buildApp } from "./app";

async function start() {
  try {
    const app = await buildApp();
    await app.listen({ port: env.PORT, host: env.HOST });
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

start();
