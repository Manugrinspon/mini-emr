import { Router } from 'express';
import { Op } from 'sequelize';
import { z } from 'zod';
import { autenticar, permitir } from './auth.js';
import { Paciente, Turno, Usuario } from './modelos.js';

const ZONA = '-03:00'; // Argentina

const texto = z.string().trim().min(1).max(80);
const paciente = z.object({
  nombre: texto,
  apellido: texto,
  dni: z.string().trim().min(6).max(20),
  fechaNacimiento: z.string().date().refine((f) => f <= new Date().toISOString().slice(0, 10)),
  telefono: z.string().trim().max(30).optional(),
});
const turno = z.object({
  idPaciente: z.coerce.number().int().positive(),
  fecha: z.string().date(),
  // Grilla de 30 minutos, de 08:00 a 19:30
  hora: z.string().regex(/^(0[89]|1\d):(00|30)$/),
});

// Estado nuevo -> estados desde los que se puede llegar
const desde = {
  CONFIRMADO: ['PROGRAMADO'],
  CANCELADO: ['PROGRAMADO', 'CONFIRMADO'],
  ATENDIDO: ['CONFIRMADO'],
};

const error = (res, status, mensaje) => res.status(status).json({ error: mensaje });

export const agendaRouter = Router();
const acceso = [autenticar, permitir('MEDICO', 'SECRETARIA')];

agendaRouter.get('/pacientes', acceso, async (req, res) => {
  res.json(await Paciente.findAll({ order: [['apellido', 'ASC'], ['nombre', 'ASC']] }));
});

agendaRouter.post('/pacientes', acceso, async (req, res) => {
  const datos = paciente.safeParse(req.body);
  if (!datos.success) return error(res, 400, 'Revisá los datos del paciente');
  try {
    res.status(201).json(await Paciente.create(datos.data));
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') return error(res, 409, 'Ya existe un paciente con ese DNI');
    throw e;
  }
});

agendaRouter.get('/turnos', acceso, async (req, res) => {
  const fecha = z.string().date().safeParse(req.query.fecha);
  if (!fecha.success) return error(res, 400, 'Fecha inválida');
  const inicio = new Date(`${fecha.data}T00:00:00${ZONA}`);
  const turnos = await Turno.findAll({
    where: { fechaHora: { [Op.gte]: inicio, [Op.lt]: new Date(inicio.getTime() + 86400000) } },
    include: [{ model: Paciente, attributes: ['nombre', 'apellido'] }],
    order: [['fechaHora', 'ASC']],
  });
  res.json(turnos);
});

agendaRouter.post('/turnos', acceso, async (req, res) => {
  const datos = turno.safeParse(req.body);
  if (!datos.success) return error(res, 400, 'Revisá paciente, fecha y horario (cada 30 minutos, de 08:00 a 19:30)');
  const { idPaciente, fecha, hora } = datos.data;
  const fechaHora = new Date(`${fecha}T${hora}:00${ZONA}`);
  if (fechaHora <= new Date()) return error(res, 400, 'El turno tiene que ser futuro');
  if (!(await Paciente.findByPk(idPaciente))) return error(res, 404, 'Paciente inexistente');

  const medico = await Usuario.findOne({ where: { rol: 'MEDICO' } });
  if (!medico) return error(res, 503, 'No hay un médico cargado');
  try {
    // El índice único de la base impide dos turnos en el mismo horario
    res.status(201).json(await Turno.create({ idPaciente, idMedico: medico.id, fechaHora }));
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') return error(res, 409, 'Ese horario ya está ocupado');
    throw e;
  }
});

agendaRouter.patch('/turnos/:id/estado', acceso, async (req, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id);
  const nuevo = z.enum(['CONFIRMADO', 'CANCELADO', 'ATENDIDO']).safeParse(req.body?.estado);
  if (!id.success || !nuevo.success) return error(res, 400, 'Datos inválidos');
  if (nuevo.data === 'ATENDIDO' && req.usuario.rol !== 'MEDICO') return error(res, 403, 'No tenés permiso');

  // La condición va en el mismo UPDATE para evitar cambios simultáneos
  const [cambiados] = await Turno.update(
    { estado: nuevo.data },
    { where: { id: id.data, estado: desde[nuevo.data] } },
  );
  if (!cambiados) return error(res, 409, 'El turno no admite ese cambio. Actualizá la agenda.');
  res.json({ estado: nuevo.data });
});
