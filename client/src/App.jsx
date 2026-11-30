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

  const estilo = { fontFamily: 'system-ui', padding: 24, maxWidth: usuario ? 720 : 360, margin: '0 auto' };
  const campo = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 8, margin: '4px 0 12px' };

  if (cargando) return <main style={estilo}>Cargando...</main>;

  return (
    <main style={estilo}>
      <h1>Mini-EMR</h1>
      {error && <p role="alert" style={{ color: '#b00020' }}>{error}</p>}
      {usuario ? (
        <>
          <p>Hola, {usuario.nombre} ({usuario.rol === 'MEDICO' ? 'Médico' : 'Secretaría'})</p>
          <button onClick={salir}>Cerrar sesión</button>
          <Agenda rol={usuario.rol} />
        </>
      ) : (
        <form onSubmit={ingresar}>
          <label>Email<input style={campo} name="email" type="email" autoComplete="username" required /></label>
          <label>Contraseña<input style={campo} name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={enviando}>{enviando ? 'Ingresando...' : 'Ingresar'}</button>
        </form>
      )}
    </main>
  );
}
