import { Router } from 'express';
import { z } from 'zod';
import { autenticar, permitir } from './auth.js';
import { Paciente, Evolucion, Adenda } from './modelos.js';

const cuerpo = z.object({ texto: z.string().trim().min(1).max(5000) });
const numero = z.coerce.number().int().positive();
const error = (res, status, mensaje) => res.status(status).json({ error: mensaje });

export const historiaRouter = Router();
// Datos clínicos: solo el médico
const soloMedico = [autenticar, permitir('MEDICO')];

const validarId = (req, res, next) =>
  numero.safeParse(req.params.id).success ? next() : error(res, 400, 'Identificador inválido');
const validarTexto = (req, res, next) => {
  const datos = cuerpo.safeParse(req.body);
  if (!datos.success) return error(res, 400, 'El texto es obligatorio (hasta 5000 caracteres)');
  req.texto = datos.data.texto;
  next();
};

historiaRouter.get('/pacientes/:id/evoluciones', soloMedico, validarId, async (req, res) => {
  const evoluciones = await Evolucion.findAll({
    where: { idPaciente: req.params.id },
    order: [['createdAt', 'DESC']],
    raw: true,
  });
  const adendas = await Adenda.findAll({
    where: { idEvolucion: evoluciones.map((e) => e.id) },
    order: [['createdAt', 'ASC']],
    raw: true,
  });
  res.set('Cache-Control', 'no-store');
  res.json(evoluciones.map((e) => ({ ...e, adendas: adendas.filter((a) => a.idEvolucion === e.id) })));
});

historiaRouter.post('/pacientes/:id/evoluciones', soloMedico, validarId, validarTexto, async (req, res) => {
  if (!(await Paciente.findByPk(req.params.id))) return error(res, 404, 'Paciente inexistente');
  const nueva = await Evolucion.create({ idPaciente: req.params.id, idMedico: req.usuario.id, texto: req.texto });
  res.status(201).json({ id: nueva.id });
});

// Editar o firmar: la condición BORRADOR va en el mismo UPDATE
async function cambiarBorrador(req, res, cambios) {
  const [cambiadas] = await Evolucion.update(cambios, {
    where: { id: req.params.id, idMedico: req.usuario.id, estado: 'BORRADOR' },
  });
  if (!cambiadas) return error(res, 409, 'La evolución ya está firmada o no existe');
  res.json({ ok: true });
}

historiaRouter.put('/evoluciones/:id', soloMedico, validarId, validarTexto, (req, res) =>
  cambiarBorrador(req, res, { texto: req.texto }));

historiaRouter.post('/evoluciones/:id/firmar', soloMedico, validarId, validarTexto, (req, res) =>
  cambiarBorrador(req, res, { texto: req.texto, estado: 'FIRMADA', firmadaEn: new Date() }));

historiaRouter.post('/evoluciones/:id/adendas', soloMedico, validarId, validarTexto, async (req, res) => {
  const evolucion = await Evolucion.findByPk(req.params.id);
  if (!evolucion) return error(res, 404, 'Evolución inexistente');
  if (evolucion.estado !== 'FIRMADA') return error(res, 409, 'Solo se agregan adendas a evoluciones firmadas');
  const adenda = await Adenda.create({ idEvolucion: evolucion.id, idMedico: req.usuario.id, texto: req.texto });
  res.status(201).json({ id: adenda.id });
});
