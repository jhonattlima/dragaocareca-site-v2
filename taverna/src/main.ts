// Starts the Taverna's server: `npm start` (production) or `npm run dev` (reads the project's .env).
import { MIN_SECRET_LENGTH, tavernSecret } from '../shared/ticket.ts';
import { createTavernServer } from './server.ts';

if (!tavernSecret()) {
  console.error(`[taverna] defina TAVERNA_SECRET (o mesmo do site, com pelo menos ${MIN_SECRET_LENGTH} caracteres).`);
  process.exit(1);
}
const port = Number(process.env.PORT || 2567);
const server = createTavernServer();
await server.listen(port, process.env.HOST || '0.0.0.0');
console.log(`[taverna] ouvindo na porta ${port}`);
const stop = () => { void server.gracefullyShutdown(); };
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
