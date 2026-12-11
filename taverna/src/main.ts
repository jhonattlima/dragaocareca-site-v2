// Starts the Taverna's server: `npm start` (production) or `npm run dev` (reads the project's .env).
import { MIN_SECRET_LENGTH, tavernSecret } from '../shared/ticket.ts';
import { createTavernServer, shutdownTavernServer } from './server.ts';

if (!tavernSecret()) {
  console.error(`[taverna] defina TAVERNA_SECRET (o mesmo do site, com pelo menos ${MIN_SECRET_LENGTH} caracteres).`);
  process.exit(1);
}
const port = Number(process.env.PORT || 2567);
const server = createTavernServer();
await server.listen(port, process.env.HOST || '0.0.0.0');
console.log(`[taverna] ouvindo na porta ${port}`);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => {
    console.error('[taverna] prazo de encerramento excedido');
    process.exit(1);
  }, 45000).unref();
  try {
    await shutdownTavernServer(server);
    clearTimeout(deadline);
    process.exit(0);
  } catch {
    clearTimeout(deadline);
    console.error('[taverna] encerramento falhou; conferir estado antes de reiniciar');
    process.exit(1);
  }
}
process.once('SIGTERM', () => { void stop(); });
process.once('SIGINT', () => { void stop(); });
