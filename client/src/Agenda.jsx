import { useEffect, useState } from 'react';
import { api } from './api.js';
import Historia from './Historia.jsx';
import { Buscador, filtrar } from './Buscador.jsx';

const ZONA = 'America/Argentina/Buenos_Aires';
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
const hora = (f) => new Date(f).toLocaleTimeString('es-AR', {
  hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA,
});
const horarios = Array.from({ length: 24 }, (_, i) =>
  `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export default function Agenda({ rol }) {
  const [fecha, setFecha] = useState(hoy());
  const [turnos, setTurnos] = useState([]);
  const [turnosDe, setTurnosDe] = useState(null); // fecha cuyos turnos se muestran
  const [fechaTurno, setFechaTurno] = useState(hoy());
  const [horaTurno, setHoraTurno] = useState('');
  const [ocupados, setOcupados] = useState(new Set());
  const [pacientes, setPacientes] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState(null);
  const [version, setVersion] = useState(0);
  const [seccion, setSeccion] = useState('Agenda');
  const secciones = ['Agenda', 'Pacientes', ...(rol === 'MEDICO' ? ['Historia clínica'] : [])];

  const avisar = (texto, ok = true) => setAviso(texto ? { texto, ok } : null);

  useEffect(() => {
    api('/api/pacientes').then(setPacientes).catch((e) => avisar(e.message, false));
  }, [version]);

  // Agenda que se está mirando
  useEffect(() => {
    let vigente = true;
    if (!fecha) return undefined;
    api(`/api/turnos?fecha=${fecha}`)
      .then((t) => { if (vigente) { setTurnos(t); setTurnosDe(fecha); } })
      .catch((e) => { if (vigente) { setTurnos([]); setTurnosDe(fecha); avisar(e.message, false); } });
    return () => { vigente = false; };
  }, [fecha, version]);

  // Horarios ocupados del día elegido para el turno nuevo
  useEffect(() => {
    let vigente = true;
    if (!fechaTurno) return undefined;
    api(`/api/turnos?fecha=${fechaTurno}`)
      .then((t) => vigente && setOcupados(new Set(t.filter((x) => x.estado !== 'CANCELADO').map((x) => hora(x.fechaHora)))))
      .catch(() => vigente && setOcupados(new Set()));
    return () => { vigente = false; };
  }, [fechaTurno, version]);

  const pasado = (h) => fechaTurno === hoy() && h <= hora(new Date());
  const motivo = (h) => (ocupados.has(h) ? ' (ocupado)' : pasado(h) ? ' (ya pasó)' : '');
  const horaValida = horaTurno && !motivo(horaTurno);

  async function ejecutar(accion, exito) {
    avisar('');
    try {
      await accion();
      avisar(exito);
      return true;
    } catch (e) {
      avisar(e.message, false);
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
      const esTurno = url === '/api/turnos';
      if (esTurno) Object.assign(datos, { fecha: fechaTurno, hora: horaValida ? horaTurno : '' });
      if (await ejecutar(() => api(url, 'POST', datos), exito)) {
        formulario.reset();
        if (esTurno) { setHoraTurno(''); setFecha(fechaTurno); } // se muestra el día del turno nuevo
      }
    };
  }

  const cambiar = (t, estado) => {
    if (estado === 'CANCELADO' && !window.confirm('¿Cancelar este turno?')) return;
    ejecutar(() => api(`/api/turnos/${t.id}/estado`, 'PATCH', { estado }), 'Turno actualizado');
  };

  const cargandoTurnos = turnosDe !== fecha;
  const resultados = filtrar(pacientes, busqueda);

  return (
    <>
      <nav className="pestanas" aria-label="Secciones">
        {secciones.map((s) => (
          <button key={s} aria-pressed={seccion === s} onClick={() => { setSeccion(s); avisar(''); }}>{s}</button>
        ))}
      </nav>
      {aviso && (
        <p className={`mensaje aviso ${aviso.ok ? 'ok' : 'mal'}`} role={aviso.ok ? 'status' : 'alert'}>
          {aviso.ok ? '✓ ' : '✕ '}{aviso.texto}
        </p>
      )}

      {/* Se ocultan en vez de desmontarse: no se pierde lo escrito al cambiar de pestaña */}
      {rol === 'MEDICO' && (
        <div hidden={seccion !== 'Historia clínica'}><Historia pacientes={pacientes} /></div>
      )}

      <div hidden={seccion !== 'Agenda'}>
      <section className="tarjeta">
      <h2>Agenda</h2>
      <label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      {cargandoTurnos && <p role="status">Cargando turnos...</p>}
      {!cargandoTurnos && turnos.length === 0 && <p>No hay turnos para mostrar.</p>}
      {!cargandoTurnos && (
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
      )}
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
        <label>Día
          <input type="date" required min={hoy()} value={fechaTurno} onChange={(e) => setFechaTurno(e.target.value)} />
        </label>
        <label>Horario
          <select required value={horaValida ? horaTurno : ''} onChange={(e) => setHoraTurno(e.target.value)}>
            <option value="" disabled>Elegir horario...</option>
            {horarios.map((h) => <option key={h} value={h} disabled={Boolean(motivo(h))}>{h}{motivo(h)}</option>)}
          </select>
        </label>
        <button disabled={!fechaTurno}>Dar turno{fechaTurno && ` el ${fechaTurno.split('-').reverse().join('/')}`}</button>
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
      <Buscador valor={busqueda} alCambiar={setBusqueda} />
      {resultados.length === 0 && <p>Ningún paciente coincide con la búsqueda.</p>}
      <ul className="turnos">
        {resultados.map((p) => <li key={p.id}><span className="nombre">{p.apellido}, {p.nombre}</span><small>{p.dni}</small></li>)}
      </ul>
      </section>
    </>
  );
}
