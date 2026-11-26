import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { estadoBase } from './db.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export const app = express();
app.use(express.json({ limit: '100kb' }));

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

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Frontend y API en el mismo origen: las cookies SameSite=Strict funcionan
app.use(express.static(dist));
app.get('/{*resto}', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(error.status || 500).json({ error: 'No se pudo completar la operación' });
});
