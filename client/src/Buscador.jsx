const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Busca por apellido, nombre o DNI, sin importar tildes ni mayúsculas
export function filtrar(pacientes, texto) {
  const q = normalizar(texto).trim();
  if (!q) return pacientes;
  return pacientes.filter((p) => normalizar(`${p.apellido} ${p.nombre} ${p.dni}`).includes(q));
}

export function Buscador({ valor, alCambiar }) {
  return (
    <label>Buscar paciente (apellido, nombre o DNI)
      <input type="search" value={valor} onChange={(e) => alCambiar(e.target.value)} autoComplete="off" />
    </label>
  );
}
