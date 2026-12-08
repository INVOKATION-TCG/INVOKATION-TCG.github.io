# INVOKATION™ TCG

> **Idioma:** [English](README.md) | Español

**INVOKATION™ TCG** es la adaptación digital del juego de cartas coleccionables **INVOKATION™ Trading Card Game**, construida con un motor de reglas determinista en TypeScript puro, un cliente Arena 2.5D con PixiJS v8 + Preact y empaquetado nativo para Android mediante Capacitor 7.

**Hito actual:** **Etapa 2 / Playtest Alpha** (specs `001`–`006`: Motor Core, Arena 2.5D, Android APK, Fixes de Reglas/UX, Upgrades de Playtest y Tema Visual)

---

## Jugar y Descargar

- **Cliente Web (GitHub Pages):** https://invokation-tcg.github.io/
- **APK para Android (`v0.1.2-alpha`):** [Descargar `invokation-alpha-debug.apk`](https://github.com/INVOKATION-TCG/INVOKATION-TCG.github.io/releases/download/v0.1.2-alpha/invokation-alpha-debug.apk) ([Notas de lanzamiento](https://github.com/INVOKATION-TCG/INVOKATION-TCG.github.io/releases/tag/v0.1.2-alpha))

---

## Características Implementadas (Alpha)

- **Motor de Reglas Puro y Determinista (`@invokation/engine`):**
  - Núcleo TypeScript sin dependencias de DOM ni red (`"lib": ["ES2022"], "types": []`), preparado tanto para juego offline como para un futuro servidor autoritativo PvP.
  - PRNG con semilla para tiradas de dados y barajado, además de proyección `getPlayerView` que oculta información privada del rival.
  - Bucle completo de 5 fases (**Dice**, **Invocation**, **Battle**, **Respite**, **End of Turn**).
  - Mecánica de **Dado Rojo** (nivel mínimo de primera invocación) y **Dado Azul** (invocaciones disponibles por turno).
  - Hasta **3 Columnas de Invocación** (`Lv1`–`Lv8`), incluyendo reparación de columnas discontinuas y victoria inmediata al completar `Lv8`.
  - Combate entre **Héroes Alpha**, control de **Propiedad vs. Mando**, **Área de Poder** compartida de 2 espacios, **Mapa del Héroe** (`4` caminos de un uso por partida) y **Secuencias de Activación LIFO**.
  - Ventanas configurables de **Bluff Mode** y oponente IA heurístico.
- **Catálogo de Cartas y Mazos Oficiales:**
  - Pipeline orientado a datos desde CSV a JSON que genera **62 cartas únicas** (`cards.json`) y **2 mazos oficiales completos de 38 cartas** (`decks.json`).
  - Las **62 cartas** implementadas entre **Gladiator's Heart** (`gladiators-heart`) y **Mage's Wisdom** (`mages-wisdom`).
- **Interfaz Arena 2.5D (`@invokation/client`):**
  - Arena Coliseo en perspectiva 2.5D renderizada con **PixiJS v8** (antialiasing WebGL) + HUD horizontal en **Preact** estilizado en **Bronce, Obsidiana y Esmeralda Rúnica** con tipografía `Cinzel`.
  - **Arrastrar hacia arriba para jugar** desde la mano o zoom (soltando directo en Columnas o Power Area Slots), animación de **repartición desde el Deck a la Mano** con **tirada de dados inicial simultánea**, banners de turno/fase y dados d6 2.5D estilo reliquia.
  - **Mapa del Héroe circular** (`MAWIIT0035.webp`) con **Rueda Radial de 4 cuadrantes** expandible, contadores en vivo de cartas elegibles y pulso salvavidas anti-turnos-muertos.
  - Selector de cartas en vista dividida, zoom in-situ, confirmaciones por pulsación prolongada, *Resume Match* y SFX/BGM en MP3 con controles de volumen vía `@pixi/sound`.
- **Aplicación Nativa Android (`io.invokation.tcg`):**
  - Contenedor **Capacitor 7** bloqueado en `sensorLandscape` con modo inmersivo a pantalla completa.
  - Paquete 100% offline (arte en WebP + audio en MP3), iconos propios, splash oscura `#0e0c09`, navegación con botón Atrás y compilación automática de `.apk` en GitHub Actions.

---

## Estructura del Repositorio

```text
INVOKATION-TCG.github.io/
├── packages/
│   └── engine/          # Motor de reglas en TypeScript puro, generador CSV, IA heurística y tests Vitest
├── apps/
│   └── client/          # Cliente web Vite + PixiJS v8 + Preact + @pixi/sound y app Android Capacitor 7
│       └── android/     # Proyecto nativo Android (io.invokation.tcg)
├── assets/              # Ilustraciones limpias WebP, iconos de UI, fondo del Coliseo y audios MP3
├── data/raw/            # Catálogos CSV fuente (Gladiator's Heart y Mage's Wisdom)
├── docs/                # Constitución, GDD, SDD, arquitectura y manual oficial de reglas
├── specs/               # Especificaciones, planes, contratos y tareas con Spec Kit (001–006)
└── .github/             # Templates de issues (reglas, IA, UX, ideas) y workflows CI/Pages/APK
```

---

## Stack Tecnológico

- **Monorepo y Herramientas:** `pnpm` workspaces (`pnpm@12.3.4`), TypeScript `5.8`, Vitest `3.1+`
- **Frontend y Renderizado:** Vite `6`, PixiJS `8`, Preact `10`, `@pixi/sound` `6`
- **Empaquetado Móvil:** Capacitor `7` (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/cli`)

---

## Desarrollo Local

### Requisitos

- **Node.js** `22+` (CI utiliza Node `24`)
- **pnpm** `12+`
- *(Opcional, solo para compilar `.apk` localmente)* Java `21` y Android Studio / Android SDK

### Comandos

```bash
# Instalar dependencias
pnpm install --frozen-lockfile

# Regenerar cards.json y decks.json desde data/raw/*.csv
pnpm build:cards

# Iniciar servidor de desarrollo Vite (abrir en navegador en formato horizontal)
pnpm --filter @invokation/client dev

# Ejecutar verificación de tipos y suite completa de tests Vitest (46 engine + 32 client)
pnpm typecheck
pnpm test

# Compilar cliente web y sincronizar assets offline en apps/client/android/
pnpm sync:android

# Abrir el proyecto nativo en Android Studio
pnpm open:android

# Compilar APK debug localmente (requiere Java 21 + Android SDK)
pnpm apk:debug
```

> En Windows PowerShell, si la política de ejecución bloquea scripts `.ps1`, utiliza `pnpm.cmd` en lugar de `pnpm`.

---

## Hoja de Ruta

> Para ver el desglose detallado estilo Scrum por etapas (**Pre-Etapa 2**, **Etapas 2A–2C** y **Etapa 3+**), consulta [docs/BACKLOG.md](docs/BACKLOG.md).

1. **Etapa 1 — Prototipo Alpha (Completada):** Motor puro + suite Vitest, 37 cartas Alpha (`Gladiator's Heart` y `Mage's Wisdom`), IA heurística, cliente Arena 2.5D en web y `.apk` Android con Capacitor.
2. **Etapa 2 — Vertical Slice:** Completar las ~25 cartas restantes de ambos mazos CSV, SFX/BGM definitivos, constructor de mazos, localización `en`/`es`/`it` y modo historia/campaña.
3. **Etapa 3 — Beta Cerrada y PvP Online:** Servidor multijugador autoritativo reutilizando `@invokation/engine`, cuentas de usuario, emparejamiento y telemetría.
4. **Etapa 4 — Lanzamiento:** Tienda/cosméticos, economía Aureas (estrictamente *pay-to-progress, nunca pay-to-win*) y publicación `.aab` en Google Play.
