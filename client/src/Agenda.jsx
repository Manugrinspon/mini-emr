import { useEffect, useState } from 'react';
import { api } from './api.js';
import Historia from './Historia.jsx';

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const hora = (f) => new Date(f).toLocaleTimeString('es-AR', {
  hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires',
});
const horarios = Array.from({ length: 24 }, (_, i) =>
  `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export default function Agenda({ rol }) {
  const [fecha, setFecha] = useState(hoy());
  const [turnos, setTurnos] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [aviso, setAviso] = useState('');
  const [version, setVersion] = useState(0);
  const [seccion, setSeccion] = useState('Agenda');
  const secciones = ['Agenda', 'Pacientes', ...(rol === 'MEDICO' ? ['Historia clínica'] : [])];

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
      <nav className="pestanas" aria-label="Secciones">
        {secciones.map((s) => (
          <button key={s} aria-pressed={seccion === s} onClick={() => { setSeccion(s); setAviso(''); }}>{s}</button>
        ))}
      </nav>
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {/* Se ocultan en vez de desmontarse: no se pierde lo escrito al cambiar de pestaña */}
      {rol === 'MEDICO' && (
        <div hidden={seccion !== 'Historia clínica'}><Historia pacientes={pacientes} /></div>
      )}

      <div hidden={seccion !== 'Agenda'}>
      <section className="tarjeta">
      <h2>Agenda</h2>
      <label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      {turnos.length === 0 && <p>No hay turnos para mostrar.</p>}
      <ul className="turnos">
        {turnos.map((t) => (
          <li key={t.id}>
            <span className="hora">{hora(t.fechaHora)}</span>
            <span className="nombre">{t.paciente.apellido}, {t.paciente.nombre}</span>
            <span className={`etiqueta ${t.estado.toLowerCase()}`}>{t.estado}</span>
            {t.estado === 'PROGRAMADO' && <button onClick={() => cambiar(t, 'CONFIRMADO')}>Confirmar</button>}
            {t.estado === 'CONFIRMADO' && rol === 'MEDICO' && <button onClick={() => cambiar(t, 'ATENDIDO')}>Atendido</button>}
            {['PROGRAMADO', 'CONFIRMADO'].includes(t.estado) && <button className="peligro" onClick={() => cambiar(t, 'CANCELADO')}>Cancelar</button>}
          </li>
        ))}
      </ul>
      </section>

      <section className="tarjeta">
      <h2>Nuevo turno</h2>
      <form onSubmit={enviar('/api/turnos', 'Turno creado')}>
        <label>Paciente
          <select name="idPaciente" required defaultValue="">
            <option value="" disabled>Elegir...</option>
            {pacientes.map((p) => <option key={p.id} value={p.id}>{p.apellido}, {p.nombre}</option>)}
          </select>
        </label>
        <label>Horario
          <select name="hora">{horarios.map((h) => <option key={h}>{h}</option>)}</select>
        </label>
        <button disabled={!fecha}>Dar turno el {fecha.split('-').reverse().join('/')}</button>
      </form>
      </section>
      </div>

      <section className="tarjeta" hidden={seccion !== 'Pacientes'}>
      <h2>Nuevo paciente (datos ficticios)</h2>
      <form onSubmit={enviar('/api/pacientes', 'Paciente creado')}>
        <label>Nombre<input name="nombre" required maxLength={80} /></label>
        <label>Apellido<input name="apellido" required maxLength={80} /></label>
        <label>DNI<input name="dni" required minLength={6} maxLength={20} /></label>
        <label>Fecha de nacimiento<input name="fechaNacimiento" type="date" required max={hoy()} /></label>
        <label>Teléfono<input name="telefono" maxLength={30} /></label>
        <button>Guardar paciente</button>
      </form>
      <h2 style={{ marginTop: 24 }}>Pacientes cargados</h2>
      <ul className="turnos">
        {pacientes.map((p) => <li key={p.id}><span className="nombre">{p.apellido}, {p.nombre}</span><small>{p.dni}</small></li>)}
      </ul>
      </section>
    </>
  );
}
