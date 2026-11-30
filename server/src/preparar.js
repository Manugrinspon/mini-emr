import { sequelize } from './db.js';
import { Usuario, Paciente } from './modelos.js';
import { hashear } from './claves.js';

// Crea las tablas que falten y carga datos FICTICIOS una sola vez
export async function prepararBase() {
  if (!sequelize) return;
  await sequelize.sync();

  const clave = process.env.SEED_PASSWORD;
  if (!clave || clave.length < 10) {
    console.log('Tablas listas. Falta SEED_PASSWORD (10 caracteres o más): no se cargan datos.');
    return;
  }
  if (await Usuario.count()) {
    console.log('Base lista (ya tenía datos).');
    return;
  }

  await sequelize.transaction(async (transaction) => {
    await Usuario.bulkCreate([
      { nombre: 'Médico Demo', email: 'medico@demo.test', rol: 'MEDICO', passwordHash: hashear(clave) },
      { nombre: 'Secretaria Demo', email: 'secretaria@demo.test', rol: 'SECRETARIA', passwordHash: hashear(clave) },
    ], { transaction });
    await Paciente.bulkCreate([
      { nombre: 'Ana', apellido: 'Prueba', dni: 'FICTICIO-1', fechaNacimiento: '1980-03-15' },
      { nombre: 'Bruno', apellido: 'Ejemplo', dni: 'FICTICIO-2', fechaNacimiento: '1955-11-02' },
      { nombre: 'Carla', apellido: 'Muestra', dni: 'FICTICIO-3', fechaNacimiento: '1992-07-24' },
    ], { transaction });
  });
  console.log('Base lista: datos ficticios cargados.');
}
