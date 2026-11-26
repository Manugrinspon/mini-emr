import { useEffect, useState } from 'react';

export default function App() {
  const [estado, setEstado] = useState('Conectando...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => setEstado(`API: ${d.api} · Base de datos: ${d.base}`))
      .catch(() => setEstado('No se pudo conectar con el servidor'));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui', padding: 24 }}>
      <h1>Mini-EMR</h1>
      <p role="status">{estado}</p>
    </main>
  );
}
