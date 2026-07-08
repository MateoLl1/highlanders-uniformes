# Highlanders Uniformes

Sistema para validar automáticamente si un número de camiseta está
disponible (por sede + categoría) antes de aceptar un pedido oficial de
uniforme de Quito Highlanders FC, y para registrar ese pedido.

## Stack

- **Next.js (App Router)** + **TypeScript**
- **PostgreSQL** como base de datos confiable
- **Prisma 7** como ORM (con `@prisma/adapter-pg`, requerido desde Prisma 7)
- Excel (`data/BD Jugadores.xlsx`) como fuente inicial de datos + **n8n**
  como capa de automatización opcional — ver [sección 6](#6-importar-jugadores-desde-el-excel)

## Requisitos previos

- Node.js 20+ y npm
- PostgreSQL corriendo localmente (o accesible por red), con una base de
  datos ya creada (por ejemplo `highlanders_uniformes`)

Este proyecto **no usa Docker**: se conecta directo a un PostgreSQL que **ya**
tengas instalado.

## 1. Instalar dependencias

```bash
npm install
```

## 2. Configurar variables de entorno

Copia el archivo de ejemplo:

```bash
copy .env.example .env
```

Y edita `.env` con los datos reales de tu PostgreSQL:

```env
DATABASE_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/highlanders_uniformes?schema=public"
```

`.env` está en `.gitignore`, nunca se commitea.

## 3. Migraciones y catálogos (sedes / categorías)

Aplica el schema a la base de datos:

```bash
npm run db:migrate
```

Esto crea las tablas `sedes`, `categorias`, `jugadores`,
`solicitudes_uniforme` e `import_logs`, y genera el Prisma Client en
`app/generated/prisma`.

Luego siembra el catálogo base de sedes y categorías (son catálogos fijos
del club, no vienen del Excel):

```bash
npx prisma db seed
```

Esto crea las 3 sedes (La Pampa, Carcelén, Pomasqui) y las 10 categorías
(Sub 5 a Sub 14). Es seguro correrlo más de una vez (usa `upsert`, no
duplica filas).

> Si cambias `prisma/schema.prisma` más adelante, vuelve a correr
> `npm run db:migrate` para generar una nueva migración.

## 4. Levantar en desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000/formulario-uniforme](http://localhost:3000/formulario-uniforme).

## 5. Probar que la validación funciona

Con el catálogo sembrado pero sin jugadores importados todavía, todos los
números 1-99 deberían salir disponibles. Para probar el caso "ocupado":

1. Llena el formulario para **La Pampa + Sub 10 + número 10** y envíalo.
2. Vuelve a abrir el formulario, elige **La Pampa + Sub 10** otra vez y
   escribe **10** → debe marcarse como **ocupado**.
3. Cambia solo la categoría a **Sub 9** (mismo número, misma sede) → debe
   salir **disponible** (la regla es sede + categoría + número).
4. Cambia la sede a **Carcelén** con **Sub 10** y número **10** → también
   **disponible**.

También puedes probarlo por API directamente:

```bash
curl "http://localhost:3000/api/validar-numero?sedeId=1&categoriaId=6&numero=10"
curl "http://localhost:3000/api/numeros-disponibles?sedeId=1&categoriaId=6"
```

Para ver/editar los datos con una UI:

```bash
npm run db:studio
```

## Scripts disponibles

| Script              | Qué hace                                              |
| ------------------- | ------------------------------------------------------ |
| `npm run dev`        | Levanta Next.js en desarrollo                          |
| `npm run build`      | Build de producción                                    |
| `npm run start`      | Corre el build de producción                           |
| `npm run lint`       | ESLint                                                  |
| `npm run db:generate`| Regenera el Prisma Client (`app/generated/prisma`)     |
| `npm run db:migrate` | Aplica/crea migraciones (`prisma migrate dev`)          |
| `npm run db:studio`  | Abre Prisma Studio para ver/editar datos                |

Seed de catálogos (sedes/categorías): `npx prisma db seed`.

## 6. Importar jugadores desde el Excel

Los jugadores de la base actual del club se cargan en la tabla `jugadores`
por dos caminos, que comparten la misma lógica de validación
(`lib/importar-jugadores.ts`):

### Opción A: script local

1. Coloca el archivo del club dentro del proyecto, en:
   ```
   data/BD Jugadores.xlsx
   ```
   (esa carpeta está en `.gitignore` — el archivo con datos reales de
   jugadores nunca se commitea).

2. Corre el import:
   ```bash
   npm run import:jugadores
   ```
   Si el archivo está en otra ubicación, se puede pasar la ruta manualmente:
   ```bash
   npm run import:jugadores -- "C:\ruta\BD Jugadores.xlsx"
   ```

El script lee la hoja **"Matriz"** con `exceljs`.

### Opción B: `POST /api/import-jugadores` (para n8n)

n8n lee la hoja desde Google Sheets y manda las filas por HTTP a este
endpoint — no hace falta tener el `.xlsx` en el servidor. Acepta un array de
filas, `{ "registros": [...] }`, o una fila individual (esto último cubre el
caso en que el HTTP Request de n8n se ejecuta una vez por cada item que
entrega el nodo de Google Sheets, en vez de agregarlos todos primero).

```
POST /api/import-jugadores
Content-Type: application/json

{ "CÓDIGO": 3, "NOMBRE COMPLETO": "Jose Perez", "N°": 16,
  "CATEGORÍA": "Sub-11", "ESTADO": "Activo",
  "SEDE DE ENTRENAMIENTO PRINCIPAL": "B. Carcelén" }
```

**Endpoint sin autenticación a propósito** (alcance de la prueba técnica).

Cada corrida (por script o por API) queda registrada en `import_logs`
(leídos/importados/omitidos + detalle de errores en JSON).

**Reglas de import (ambos caminos):**
- Sede se normaliza quitando el prefijo `"A. "`, `"B. "`, etc. (`"B. Carcelén"` → `"Carcelén"`).
- Categoría se normaliza de `"Sub-11"` a `"Sub 11"`.
- Si sede/categoría no existen todavía, se crean automáticamente (upsert) — el
  catálogo del Excel manda, el seed inicial (`prisma/seed.ts`) es solo un punto de partida.
- Filas sin número, con número fuera de 1-99, o **con más de un número
  anotado en la celda** (ej. `"1-8"`, `"33-19"`) se omiten y quedan registradas
  en `import_logs`, no se registran como jugador.
- `jugador.upsert` por `codigoJugador`: correr el import varias veces no duplica datos.
- Si dos filas apuntan a la misma sede+categoría+número, la segunda se omite
  con el motivo "duplicado en la fuente" (el índice único de Postgres es
  quien realmente lo detecta).

## 7. Ver jugadores registrados

`GET /jugadores` (screen aparte del formulario) lista todos los jugadores en
Postgres — los importados del Excel y los que se registran por el propio
formulario — con filtro por sede y categoría. El formulario y esta pantalla
tienen un link cruzado para navegar entre ambos.

## Estructura relevante

```
app/
  formulario-uniforme/
    page.tsx                 -> página del formulario
    UniformeForm.tsx          -> formulario reactivo (client component)
    uniformeForm.module.css
  jugadores/
    page.tsx                  -> listado de jugadores (server component + filtros)
    jugadoresList.module.css
  api/
    catalogos/route.ts        -> GET sedes + categorias
    validar-numero/route.ts   -> GET disponibilidad de un numero puntual
    numeros-disponibles/route.ts -> GET ocupados + sugeridos por sede/categoria
    solicitud-uniforme/route.ts  -> POST crea la solicitud (con re-validacion)
    import-jugadores/route.ts    -> POST recibe filas (de n8n) e importa jugadores
  generated/prisma/           -> Prisma Client generado (no se edita a mano)
lib/
  prisma.ts                   -> instancia de PrismaClient (driver adapter pg)
  uniforme.ts                 -> reglas compartidas de disponibilidad de numero
  importar-jugadores.ts       -> logica de import compartida (script CLI + endpoint de n8n)
prisma/
  schema.prisma
  seed.ts                     -> siembra sedes y categorias
  migrations/
scripts/
  import-jugadores-excel.ts   -> import local leyendo data/BD Jugadores.xlsx
data/
  BD Jugadores.xlsx           -> (no versionado) archivo real del club
```

## Por qué estas decisiones (para el documento de entrega)

**PostgreSQL** se eligió como base de datos porque la regla de negocio
central (sede + categoría + número de camiseta único) es una restricción
relacional clásica: se modela de forma natural con un índice único
multicolumna, y Postgres además garantiza esa unicidad de forma atómica
bajo concurrencia, que es un requisito explícito de la prueba (dos personas
no pueden tomar el mismo número al mismo tiempo).

**Prisma** aporta tipado end-to-end entre el schema de base de datos y el
código TypeScript (el compilador avisa si el código usa un campo que no
existe), migraciones versionadas y reproducibles, y una forma declarativa
de expresar la restricción única (`@@unique`) sin escribir SQL a mano.

**Next.js (App Router)** permite tener en un solo proyecto el frontend
(formulario) y el backend (API Routes) que habla directo con Prisma, sin
necesitar un servidor aparte para algo de este tamaño — ideal para el
alcance de la prueba, sin sacrificar que cada endpoint sea una pieza
independiente y testeable.

**n8n** se usa como capa de automatización *complementaria* y opcional, no
como base de datos ni reemplazo de la validación: lee el Excel desde Google
Sheets y llama a `/api/import-jugadores` para sincronizarlo hacia Postgres.
La validación de negocio (disponibilidad, unicidad) vive siempre en la API
y en la base de datos, nunca en el workflow de n8n.

## Próximos pasos

Pendiente (no incluido todavía):

- Panel de administración para revisar/aprobar `solicitudesUniforme`.
- Notificación (Slack/Email) cuando se crea una solicitud nueva, o cuando un
  import deja registros omitidos.
- Autenticación en los endpoints de escritura antes de exponer el proyecto
  fuera de un entorno controlado.

Excel se mantiene solo como fuente inicial de datos — la fuente de verdad
operativa siempre es PostgreSQL.
