import { DataTypes, Op } from 'sequelize';
import { sequelize } from './db.js';

const { STRING, TEXT, DATE, DATEONLY, INTEGER, ENUM } = DataTypes;
const obligatorio = (type, extra = {}) => ({ type, allowNull: false, ...extra });

export let Usuario, Paciente, Turno, Evolucion, Adenda;

if (sequelize) {
  const opciones = { underscored: true };

  Usuario = sequelize.define('usuario', {
    nombre: obligatorio(STRING),
    email: obligatorio(STRING, { unique: true }),
    passwordHash: obligatorio(STRING),
    rol: obligatorio(ENUM('MEDICO', 'SECRETARIA')),
  }, opciones);

  Paciente = sequelize.define('paciente', {
    nombre: obligatorio(STRING),
    apellido: obligatorio(STRING),
    dni: obligatorio(STRING, { unique: true }),
    fechaNacimiento: obligatorio(DATEONLY),
    telefono: STRING,
  }, opciones);

  Turno = sequelize.define('turno', {
    idPaciente: obligatorio(INTEGER),
    idMedico: obligatorio(INTEGER),
    fechaHora: obligatorio(DATE),
    estado: obligatorio(ENUM('PROGRAMADO', 'CONFIRMADO', 'ATENDIDO', 'CANCELADO'), { defaultValue: 'PROGRAMADO' }),
  }, {
    ...opciones,
    // Un turno cancelado libera el horario
    indexes: [{ unique: true, fields: ['id_medico', 'fecha_hora'], where: { estado: { [Op.ne]: 'CANCELADO' } } }],
  });

  Evolucion = sequelize.define('evolucion', {
    idPaciente: obligatorio(INTEGER),
    idMedico: obligatorio(INTEGER),
    idTurno: INTEGER,
    texto: obligatorio(TEXT),
    estado: obligatorio(ENUM('BORRADOR', 'FIRMADA'), { defaultValue: 'BORRADOR' }),
    firmadaEn: DATE,
  }, { ...opciones, tableName: 'evoluciones' });

  Adenda = sequelize.define('adenda', {
    idEvolucion: obligatorio(INTEGER),
    idMedico: obligatorio(INTEGER),
    texto: obligatorio(TEXT),
  }, opciones);

  const relacionar = (padre, hijo, foreignKey) =>
    hijo.belongsTo(padre, { foreignKey, onDelete: 'RESTRICT' });

  relacionar(Paciente, Turno, 'idPaciente');
  relacionar(Usuario, Turno, 'idMedico');
  relacionar(Paciente, Evolucion, 'idPaciente');
  relacionar(Usuario, Evolucion, 'idMedico');
  relacionar(Turno, Evolucion, 'idTurno');
  relacionar(Evolucion, Adenda, 'idEvolucion');
  relacionar(Usuario, Adenda, 'idMedico');
}
