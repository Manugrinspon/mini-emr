import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const area = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 8, margin: '4px 0 8px' };
const fecha = (f) => new Date(f).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
const caja = { border: '1px solid #ccc', borderRadius: 8, padding: 12, marginBottom: 12, whiteSpace: 'pre-wrap' };

export default function Historia({ pacientes }) {
  const [id, setId] = useState('');
  return (
    <>
      <h2>Historia clínica (datos ficticios)</h2>
      <label>Paciente
        <select style={area} value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Elegir...</option>
          {pacientes.map((p) => <option key={p.id} value={p.id}>{p.apellido}, {p.nombre}</option>)}
        </select>
      </label>
      {/* key: al cambiar de paciente no queda texto del anterior */}
      {id && <Evoluciones key={id} idPaciente={id} />}
    </>
  );
}

function Evoluciones({ idPaciente }) {
  const [lista, setLista] = useState(null);
  const [aviso, setAviso] = useState('');
  const url = `/api/pacientes/${idPaciente}/evoluciones`;

  const cargar = useCallback(() => api(url).then(setLista).catch((e) => setAviso(e.message)), [url]);
  useEffect(() => { cargar(); }, [cargar]);

  async function enviar(destino, metodo, texto, exito) {
    setAviso('');
    try {
      await api(destino, metodo, { texto });
      await cargar();
      setAviso(exito);
      return true;
    } catch (e) {
      setAviso(e.message);
      return false;
    }
  }

  if (!lista) return <p>{aviso || 'Cargando historia...'}</p>;

  return (
    <>
      {aviso && <p role="status"><strong>{aviso}</strong></p>}
      <Editor etiqueta="Nueva evolución" boton="Guardar borrador"
        alEnviar={(t) => enviar(url, 'POST', t, 'Borrador guardado')} />
      {lista.length === 0 && <p>Sin evoluciones todavía.</p>}
      {lista.map((e) => (
        <article key={e.id} style={caja}>
          <small>{fecha(e.createdAt)} · {e.estado === 'FIRMADA' ? `Firmada el ${fecha(e.firmadaEn)}` : 'BORRADOR'}</small>
          {e.estado === 'BORRADOR' ? (
            <Borrador evolucion={e} enviar={enviar} />
          ) : (
            <>
              <p>{e.texto}</p>
              {e.adendas.map((a) => <p key={a.id}><small>Adenda {fecha(a.createdAt)}</small><br />{a.texto}</p>)}
              <Editor etiqueta="Agregar adenda" boton="Guardar adenda"
                alEnviar={(t) => enviar(`/api/evoluciones/${e.id}/adendas`, 'POST', t, 'Adenda agregada')} />
            </>
          )}
        </article>
      ))}
    </>
  );
}

function Editor({ etiqueta, boton, alEnviar }) {
  const [texto, setTexto] = useState('');
  async function enviar(e) {
    e.preventDefault();
    if (await alEnviar(texto)) setTexto('');
  }
  return (
    <form onSubmit={enviar}>
      <label>{etiqueta}
        <textarea style={area} rows={3} required maxLength={5000} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <button>{boton}</button>
    </form>
  );
}

function Borrador({ evolucion, enviar }) {
  const [texto, setTexto] = useState(evolucion.texto);
  const base = `/api/evoluciones/${evolucion.id}`;
  const firmar = () => {
    if (window.confirm('Una vez firmada no se puede modificar. ¿Firmar?')) {
      enviar(`${base}/firmar`, 'POST', texto, 'Evolución firmada');
    }
  };
  return (
    <>
      <textarea style={area} rows={4} maxLength={5000} aria-label="Texto del borrador"
        value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button onClick={() => enviar(base, 'PUT', texto, 'Borrador actualizado')}>Guardar cambios</button>{' '}
      <button onClick={firmar}>Firmar</button>
    </>
  );
}
