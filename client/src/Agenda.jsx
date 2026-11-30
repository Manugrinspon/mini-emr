import { useEffect, useState } from 'react';

async function api(url, metodo = 'GET', cuerpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: cuerpo ? { 'Content-Type': 'application/json' } : undefined,
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error || 'No se pudo completar la operación');
  return datos;
}

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const hora = (f) => new Date(f).toLocaleTimeString('es-AR', {
  hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires',
});
const horarios = Array.from({ length: 24 }, (_, i) =>
  `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const campo = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 8, margin: '4px 0 12px' };

export default function Agenda({ rol }) {
  const [fecha, setFecha] = useState(hoy());
  const [turnos, setTurnos] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [aviso, setAviso] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api('/api/pacientes').then(setPacientes).catch((e) => setAviso(e.message));
  }, [version]);

  useEffect(() => {
    let vigente = true;
    setTurnos([]);
    if (fecha) {
      api(`/api/turnos?fecha=${fecha}`)
        .then((t) => vigente && setTurnos(t))
        .catch((e) => vigente && setAviso(e.message));
    }
    return () => { vigente = false; };
  }, [fecha, version]);

  async function ejecutar(accion, exito) {
    setAviso('');
    try {
      await accion();
      setAviso(exito);
      return true;
    } catch (e) {
      setAviso(e.message);
      return false;
    } finally {
      setVersion((v) => v + 1);
    }
  }

  function enviar(url, exito) {
    return async (e) => {
      e.preventDefault();
      const formulario = e.target;
      const datos = Object.fromEntries(new FormData(formulario));
      if (url === '/api/turnos') datos.fecha = fecha;
      if (await ejecutar(() => api(url, 'POST', datos), exito)) formulario.reset();
    };
  }

  const cambiar = (t, estado) => {
    if (estado === 'CANCELADO' && !window.confirm('¿Cancelar este turno?')) return;
    ejecutar(() => api(`/api/turnos/${t.id}/estado`, 'PATCH', { estado }), 'Turno actualizado');
  };

  return (
    <>
      {aviso && <p role="status"><strong>{aviso}</strong></p>}

      <h2>Agenda</h2>
      <label>Fecha<input style={campo} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      {turnos.length === 0 && <p>No hay turnos para mostrar.</p>}
      <ul>
        {turnos.map((t) => (
          <li key={t.id}>
            {hora(t.fechaHora)} - {t.paciente.apellido}, {t.paciente.nombre} ({t.estado}){' '}
            {t.estado === 'PROGRAMADO' && <button onClick={() => cambiar(t, 'CONFIRMADO')}>Confirmar</button>}{' '}
            {t.estado === 'CONFIRMADO' && rol === 'MEDICO' && <button onClick={() => cambiar(t, 'ATENDIDO')}>Atendido</button>}{' '}
            {['PROGRAMADO', 'CONFIRMADO'].includes(t.estado) && <button onClick={() => cambiar(t, 'CANCELADO')}>Cancelar</button>}
          </li>
        ))}
      </ul>

      <h2>Nuevo turno</h2>
      <form onSubmit={enviar('/api/turnos', 'Turno creado')}>
        <label>Paciente
          <select style={campo} name="idPaciente" required defaultValue="">
            <option value="" disabled>Elegir...</option>
            {pacientes.map((p) => <option key={p.id} value={p.id}>{p.apellido}, {p.nombre}</option>)}
          </select>
        </label>
        <label>Horario
          <select style={campo} name="hora">{horarios.map((h) => <option key={h}>{h}</option>)}</select>
        </label>
        <button disabled={!fecha}>Dar turno el {fecha.split('-').reverse().join('/')}</button>
      </form>

      <h2>Nuevo paciente (datos ficticios)</h2>
      <form onSubmit={enviar('/api/pacientes', 'Paciente creado')}>
        <label>Nombre<input style={campo} name="nombre" required maxLength={80} /></label>
        <label>Apellido<input style={campo} name="apellido" required maxLength={80} /></label>
        <label>DNI<input style={campo} name="dni" required minLength={6} maxLength={20} /></label>
        <label>Fecha de nacimiento<input style={campo} name="fechaNacimiento" type="date" required max={hoy()} /></label>
        <label>Teléfono<input style={campo} name="telefono" maxLength={30} /></label>
        <button>Guardar paciente</button>
      </form>
    </>
  );
}
