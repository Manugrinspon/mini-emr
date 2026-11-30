import { app } from './app.js';
import { prepararBase } from './preparar.js';

const puerto = process.env.PORT || 3000;
app.listen(puerto, () => console.log(`Mini-EMR escuchando en el puerto ${puerto}`));

prepararBase().catch((error) => console.error('Error al preparar la base:', error.message));
