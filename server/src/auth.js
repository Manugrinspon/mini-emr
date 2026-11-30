import { Router } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Usuario } from './modelos.js';
import { hashear, verificar } from './claves.js';

const secreto = process.env.JWT_SECRET;
const enProduccion = Boolean(process.env.RENDER);
const cookie = { httpOnly: true, secure: enProduccion, sameSite: 'strict', path: '/' };
// Se usa cuando el email no existe, para que la respuesta tarde parecido
const hashSenuelo = hashear('clave-que-no-existe');

const credenciales = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(100),
});

const limite = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: 'Demasiados intentos. Probá de nuevo en 15 minutos.' },
});

const disponible = (req, res, next) =>
  Usuario && secreto && secreto.length >= 32
    ? next()
    : res.status(503).json({ error: 'El inicio de sesión no está configurado' });

export async function autenticar(req, res, next) {
  try {
    const { id } = jwt.verify(req.cookies.sesion, secreto, { algorithms: ['HS256'] });
    // El rol se lee de la base, no del navegador
    const usuario = await Usuario.findByPk(id, { attributes: ['id', 'nombre', 'rol'] });
    if (!usuario) return res.status(401).json({ error: 'Sesión inválida' });
    req.usuario = usuario;
    next();
  } catch (error) {
    if (error.name?.includes('Token') || error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Iniciá sesión' });
    }
    next(error);
  }
}

export const permitir = (...roles) => (req, res, next) =>
  roles.includes(req.usuario.rol) ? next() : res.status(403).json({ error: 'No tenés permiso' });

export const authRouter = Router();
authRouter.use(disponible);

authRouter.post('/login', limite, async (req, res) => {
  const datos = credenciales.safeParse(req.body);
  if (!datos.success) return res.status(400).json({ error: 'Email o contraseña con formato inválido' });

  const usuario = await Usuario.findOne({ where: { email: datos.data.email.toLowerCase() } });
  const correcta = verificar(datos.data.password, usuario?.passwordHash ?? hashSenuelo);
  if (!usuario || !correcta) return res.status(401).json({ error: 'Email o contraseña incorrectos' });

  const token = jwt.sign({ id: usuario.id }, secreto, { algorithm: 'HS256', expiresIn: '2h' });
  res.cookie('sesion', token, { ...cookie, maxAge: 2 * 60 * 60 * 1000 });
  res.json({ nombre: usuario.nombre, rol: usuario.rol });
});

authRouter.get('/yo', autenticar, (req, res) => {
  res.json({ nombre: req.usuario.nombre, rol: req.usuario.rol });
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie('sesion', cookie);
  res.status(204).end();
});
