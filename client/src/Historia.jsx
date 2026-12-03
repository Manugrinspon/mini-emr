import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { Buscador, filtrar } from './Buscador.jsx';

const fecha = (f) => new Date(f).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23' });
const MAXIMO = 8;

export default function Historia({ pacientes }) {
  const [id, setId] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const resultados = filtrar(pacientes, busqueda);
  const elegido = pacientes.find((p) => String(p.id) === id);

  return (
    <section className="tarjeta">
      <h2>Historia clínica (datos ficticios)</h2>
      <Buscador valor={busqueda} alCambiar={setBusqueda} />
      {resultados.length === 0 && <p>Ningún paciente coincide con la búsqueda.</p>}
      <ul className="turnos" aria-label="Pacientes">
        {resultados.slice(0, MAXIMO).map((p) => {
          const activo = String(p.id) === id;
          return (
            <li key={p.id}>
              <span className="nombre">{p.apellido}, {p.nombre} <small>{p.dni}</small></span>
              <button className={activo ? '' : 'secundario'} aria-pressed={activo} onClick={() => setId(String(p.id))}>
                {activo ? 'Viendo' : 'Ver historia'}
              </button>
            </li>
          );
        })}
      </ul>
      {resultados.length > MAXIMO && <p><small>Mostrando {MAXIMO} de {resultados.length}. Escribí más para acotar.</small></p>}

      {elegido && <h3 className="paciente-activo">Historia de {elegido.apellido}, {elegido.nombre}</h3>}
      {/* key: al cambiar de paciente no queda texto del anterior */}
      {id && <Evoluciones key={id} idPaciente={id} />}
    </section>
  );
}

function Evoluciones({ idPaciente }) {
  const [lista, setLista] = useState(null);
  const [aviso, setAviso] = useState(null);
  const url = `/api/pacientes/${idPaciente}/evoluciones`;

  const cargar = useCallback(
    () => api(url).then(setLista).catch((e) => setAviso({ texto: e.message, ok: false })),
    [url],
  );
  useEffect(() => { cargar(); }, [cargar]);

  async function enviar(destino, metodo, texto, exito) {
    setAviso(null);
    try {
      await api(destino, metodo, { texto });
      await cargar();
      setAviso({ texto: exito, ok: true });
      return true;
    } catch (e) {
      setAviso({ texto: e.message, ok: false });
      return false;
    }
  }

  if (!lista) return <p role="status">{aviso ? aviso.texto : 'Cargando historia...'}</p>;

  const borradores = lista.filter((e) => e.estado === 'BORRADOR');
  const firmadas = lista.filter((e) => e.estado === 'FIRMADA');

  return (
    <>
      {aviso && (
        <p className={`mensaje aviso ${aviso.ok ? 'ok' : 'mal'}`} role={aviso.ok ? 'status' : 'alert'}>
          {aviso.ok ? '✓ ' : '✕ '}{aviso.texto}
        </p>
      )}
      {/* key: si cambia la historia, el resumen anterior se descarta */}
      <Resumen key={JSON.stringify(lista)} idPaciente={idPaciente} />
      <Editor etiqueta="Nueva evolución" boton="Guardar borrador"
        alEnviar={(t) => enviar(url, 'POST', t, 'Borrador guardado')} />
      {lista.length === 0 && <p>Sin evoluciones todavía.</p>}

      {borradores.length > 0 && <h3>Borradores: sin firmar, se pueden editar</h3>}
      {borradores.map((e) => (
        <article key={e.id} className="evolucion borrador-card">
          <Cabecera e={e} />
          <Borrador evolucion={e} enviar={enviar} />
        </article>
      ))}

      {firmadas.length > 0 && <h3>Firmadas: no se modifican, se corrigen con una adenda</h3>}
      {firmadas.map((e) => <Firmada key={e.id} evolucion={e} enviar={enviar} />)}
    </>
  );
}

function Cabecera({ e }) {
  return (
    <header className="cabecera-evolucion">
      <strong>{fecha(e.createdAt)}</strong>{' '}
      <span className={`etiqueta ${e.estado.toLowerCase()}`}>{e.estado}</span>
      {e.estado === 'FIRMADA' && <small> · Firmada el {fecha(e.firmadaEn)}</small>}
    </header>
  );
}

function Firmada({ evolucion: e, enviar }) {
  const [agregando, setAgregando] = useState(false);

  async function guardar(texto) {
    const ok = await enviar(`/api/evoluciones/${e.id}/adendas`, 'POST', texto, 'Adenda agregada');
    if (ok) setAgregando(false);
    return ok;
  }

  return (
    <article className="evolucion firmada">
      <Cabecera e={e} />
      <p>{e.texto}</p>
      {e.adendas.map((a) => <p key={a.id} className="adenda"><small>Adenda {fecha(a.createdAt)}</small><br />{a.texto}</p>)}
      {agregando
        ? <Editor etiqueta="Adenda" boton="Guardar adenda" alEnviar={guardar} alCancelar={() => setAgregando(false)} />
        : <button className="secundario" onClick={() => setAgregando(true)}>Agregar adenda</button>}
    </article>
  );
}

function Resumen({ idPaciente }) {
  const [dato, setDato] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function pedir() {
    setDato(null);
    setError('');
    setCargando(true);
    try {
      setDato(await api(`/api/pacientes/${idPaciente}/resumen`, 'POST'));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <section style={{ marginBottom: 12 }}>
      <button onClick={pedir} disabled={cargando}>{cargando ? 'Resumiendo...' : 'Resumir antecedentes'}</button>
      {error && <p className="mensaje mal" role="alert" style={{ marginTop: 8 }}>✕ {error}</p>}
      {dato && (
        <div className="evolucion resumen">
          <strong>Generado por IA: verificar con la historia.</strong>
          <p>{dato.resumen}</p>
          <small>{dato.modelo} · {dato.ms} ms · tokens: {dato.tokens.entrada} de entrada, {dato.tokens.salida} de salida, {dato.tokens.total} en total</small>
        </div>
      )}
    </section>
  );
}

function Editor({ etiqueta, boton, alEnviar, alCancelar }) {
  const [texto, setTexto] = useState('');
  async function enviar(e) {
    e.preventDefault();
    if (await alEnviar(texto)) setTexto('');
  }
  return (
    <form onSubmit={enviar}>
      <label>{etiqueta}
        <textarea rows={3} required maxLength={5000} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <button>{boton}</button>
      {alCancelar && <>{' '}<button type="button" className="secundario" onClick={alCancelar}>Cancelar</button></>}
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
      <textarea rows={4} maxLength={5000} aria-label="Texto del borrador"
        value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button className="secundario" onClick={() => enviar(base, 'PUT', texto, 'Borrador actualizado')}>Guardar cambios</button>{' '}
      <button onClick={firmar}>Firmar</button>
    </>
  );
}
