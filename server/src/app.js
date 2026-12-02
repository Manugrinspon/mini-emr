import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { estadoBase } from './db.js';
import { authRouter } from './auth.js';
import { agendaRouter } from './agenda.js';
import { historiaRouter } from './historia.js';
import { resumenRouter } from './resumen.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export const app = express();
app.set('trust proxy', 1); // Render está delante: necesario para limitar por IP

// Cabeceras de seguridad (CSP, X-Content-Type-Options, sin X-Powered-By, etc.)
// upgrade-insecure-requests solo en producción: en http://localhost rompería la página
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: { upgradeInsecureRequests: process.env.RENDER ? [] : null },
  },
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Log de cada pedido: método, ruta, código y milisegundos (sin datos clínicos)
app.use((req, res, next) => {
  const inicio = Date.now();
  const ruta = req.path;
  res.on('finish', () => {
    console.log(JSON.stringify({ metodo: req.method, ruta, status: res.statusCode, ms: Date.now() - inicio }));
  });
  next();
});

app.get('/api/health', async (req, res) => {
  res.json({ api: 'ok', base: await estadoBase() });
});

// Límite general por IP (el health check de Render queda afuera)
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  skip: (req) => req.path === '/health',
  message: { error: 'Demasiados pedidos. Probá de nuevo en unos minutos.' },
}));

app.use('/api/auth', authRouter);
app.use('/api', agendaRouter);
app.use('/api', historiaRouter);
app.use('/api', resumenRouter);

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Frontend y API en el mismo origen: las cookies SameSite=Strict funcionan
app.use(express.static(dist));
app.get('/{*resto}', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(error.status || 500).json({ error: 'No se pudo completar la operación' });
});
