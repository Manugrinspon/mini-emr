# Mini-EMR

Gestión de turnos e historias clínicas para consultorios pequeños.
**Solo usa datos ficticios.**

## Correr en tu computadora (Node 22.12 o superior)

1. `npm install`
2. Copiar `.env.example` como `.env`. Si todavía no tenés base, borrar la línea `DATABASE_URL`.
3. En una terminal: `npm run dev:server`
4. En otra: `npm run dev:client` y abrir la dirección que muestra.

## Primeros commits

```
git init
git add package.json server client .gitignore .env.example README.md
git commit -m "chore: estructura inicial"
```

Después de `npm install` y de comprobar que funciona:

```
git add package-lock.json render.yaml
git commit -m "chore: despliegue base"
```

## Publicar

1. Crear un repositorio público en GitHub y subir el código.
2. En Render, crear un Blueprint a partir del repositorio (lee `render.yaml`).
3. Crear una base PostgreSQL y cargar su URL en `DATABASE_URL`.
4. Abrir `/api/health` y verificar la respuesta.
