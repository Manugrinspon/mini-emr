import { useEffect, useState } from 'react';
import Agenda from './Agenda.jsx';

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/yo')
      .then((r) => (r.ok ? r.json() : null))
      .then(setUsuario)
      .catch(() => setError('No se pudo conectar con el servidor'))
      .finally(() => setCargando(false));
  }, []);

  async function ingresar(e) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const datos = Object.fromEntries(new FormData(e.target));
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const cuerpo = await r.json();
      if (!r.ok) return setError(cuerpo.error);
      setUsuario(cuerpo);
    } catch {
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  async function salir() {
    try {
      const r = await fetch('/api/auth/logout', { method: 'POST' });
      if (!r.ok) throw new Error();
      setUsuario(null);
    } catch {
      setError('No se pudo cerrar la sesión. Intentá de nuevo.');
    }
  }

  if (cargando) return <main>Cargando...</main>;

  const alerta = error && <p className="error" role="alert">{error}</p>;

  if (!usuario) {
    return (
      <main className="ingreso">
        <form className="tarjeta" onSubmit={ingresar}>
          <h1>Mini-EMR</h1>
          <p><small>Turnos e historias clínicas · solo datos ficticios</small></p>
          {alerta}
          <label>Email<input name="email" type="email" autoComplete="username" required /></label>
          <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={enviando}>{enviando ? 'Ingresando...' : 'Ingresar'}</button>
        </form>
      </main>
    );
  }

  return (
    <>
      <header className="barra">
        <div>
          <h1>Mini-EMR</h1>
          <span>{usuario.nombre} ({usuario.rol === 'MEDICO' ? 'Médico' : 'Secretaría'})</span>
          <button onClick={salir}>Cerrar sesión</button>
        </div>
      </header>
      <main>
        {alerta}
        <Agenda rol={usuario.rol} />
      </main>
    </>
  );
}
