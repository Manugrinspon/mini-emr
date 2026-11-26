import { Sequelize } from 'sequelize';

const url = process.env.DATABASE_URL;

// Sin DATABASE_URL el servidor igual arranca (útil para el primer despliegue)
export const sequelize = url
  ? new Sequelize(url, { dialect: 'postgres', logging: false })
  : null;

export async function estadoBase() {
  if (!sequelize) return 'sin configurar';
  try {
    await sequelize.authenticate();
    return 'conectada';
  } catch (error) {
    console.error('Error de base de datos:', error.message);
    return 'error';
  }
}
