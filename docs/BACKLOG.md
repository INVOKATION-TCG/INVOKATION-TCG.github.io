# INVOKATION™ TCG — Product Backlog por Etapas

> **Última actualización:** 2026-12-08  
> **Estado actual:** Alfa Interna (`v0.1.2-alpha`, 62 cartas de `Gladiator's Heart` + `Mage's Wisdom` implementadas en `@invokation/engine` y cliente Web/Android).  
> **Documento de visión fuente:** `INVOKATION_Propuesta_Etapa2_Campana_Mazos_y_Sistemas.md` + acuerdos de la reunión del 07/12/2026.

Este backlog organiza el desarrollo de forma incremental siguiendo el flujo **Scrum** del proyecto:
- **Sprint Actual (`Pre-Etapa 2`):** Cierre y pulido de la Alfa Interna antes de abrir progresión y campaña.
- **Etapa 2A:** Avatares, Tutorial del Guardián del Árbol, Constructor de Mazos y base de XP / *Aureas*.
- **Etapa 2B:** Modo Historia — Acto I (*El Despertar y Torneo Now or Never!*), Arenas propias y primera ola de mazos nuevos.
- **Etapa 2C:** Modo Historia — Acto II (*La Nueva Estación*), catálogo cultural completo, Puzzles y Modo Rejugable Offline.
- **Etapa 3+ (Futuro / Post-Alfa):** PvP Online, economía completa *play-to-progress* (cero *pay-to-win*) y lanzamiento en Google Play.

---

## Leyenda de Etiquetas y Áreas

| Etiqueta | Responsabilidad principal |
| :--- | :--- |
| `[Engine]` | Motor puro en TypeScript (`packages/engine`), reglas, cartas, IA heurística y tests Vitest. |
| `[Client/UI]` | Interfaz Preact + PixiJS v8 (`apps/client`), animaciones, HUD, diálogos y audio `@pixi/sound`. |
| `[Assets/Art]` | Ilustraciones WebP, Arenas, Avatares, **Biblia Visual** y diseño gráfico. |
| `[Audio]` | Música progresiva en 3 etapas y SFX finales. |
| `[L10n]` | Textos externos y traducción (`EN` / `ES` / `IT`). |
| `[QA/Android]` | Validación en APK Android (`io.invokation.tcg`), testing con seeds y reporte de issues. |

---

## Sprint Actual: Pre-Etapa 2 — Cierre y Pulido de Alfa Interna

> **Objetivo:** Dejar la versión Alfa estable, legible y fiel al *Rulebook* oficial antes de construir la capa de progresión y campaña.

- [ ] **`PRE-01` [Engine][Client/UI] Tirada de dados de orden de turno antes del reparto inicial**
  - **Regla (Rulebook 3.1–3.2):** Ambos jugadores lanzan sus dados y se define quién empieza *antes* de repartir las 8 cartas iniciales.
  - **Criterio de hecho:** Ajustar máquina de estados en `@invokation/engine`, adaptar animación de Turno 0 en `apps/client` y cubrir con test en Vitest.
- [ ] **`PRE-02` [Assets/Art][Engine][Client/UI] Carga e implementación del Mazo 3: *Amazonas (`AMZ`)* — "La Marea Dorada"**
  - **Alcance:** Subir ilustraciones en formato WebP optimizado a `assets/`, agregar CSV/definiciones en `data/raw/`, programar habilidades (*Soldado de Juguete*, *Niña Amazona*, *Bazooka de Juguete*, *Regreso del Más Allá*, *Arquera As Amazona*, etc.) y añadir tests de reglas + simulaciones IA.
- [ ] **`PRE-03` [Client/UI] Ritmo legible en el turno de la IA**
  - **Alcance:** Agregar pausas configurables (`delay`) entre acciones consecutivas de la IA y avisos breves en pantalla para que el jugador distinga cada invocación, Power-up, Alineador o ataque sin ráfagas instantáneas.
- [ ] **`PRE-04` [Client/UI] Estándar tipográfico y claridad visual en tablero**
  - **Alcance:**
    - Consolidar la rama elegida con **Trade Gothic** en títulos y descripciones **sin negrita en los textos descriptivos**.
    - Resaltar cartas jugables con **brillo (*glow*)** en lugar de oscurecer con sombras las no disponibles.
    - Cambiar el marcador de ruta agotada en el *Mapa del Héroe* de tilde (`✓`) a **cruz (`✕`)**.
    - Mantener etiquetas informativas en columnas y contador del mazo para jugadores nuevos.
- [ ] **`PRE-05` [L10n] Externalización y traducción inicial (`EN` / `ES` / `IT`)**
  - **Alcance:** Extraer textos de UI a archivos de localización externos, generar traducción inicial asistida por IA y enviarla para revisión/validación de Juan.
- [ ] **`PRE-06` [Audio][Client/UI] Música progresiva en 3 pistas (evaluación interna)**
  - **Alcance:** Integrar 3 capas/pistas dinámicas según el nivel máximo de Columna en mesa (**Lv1–3** Cimientos, **Lv4–6** Ascenso, **Lv7–8** Umbral de Victoria) en evaluación interna Alfa.
- [ ] **`PRE-07` [QA/Android] Ciclo de pruebas sobre APK Android (~17 MB)**
  - **Alcance:** Validar instalación, fluidez táctil, lectura de cartas y reglas en dispositivo Android real registrando incidencias con las plantillas de `.github/ISSUE_TEMPLATE/`.

---

## Etapa 2A — Avatares, Tutorial, Creador de Mazos y Progresión Base

> **Objetivo:** Transformar el prototipo de partida suelta en un juego completo con bucle de aprendizaje, personalización de mazos y progresión visual.

- [ ] **`2A-01` [Client/UI][Assets/Art] Sistema de Avatares y avisos tácticos de la IA**
  - **Inspiración:** Disposición de retratos tipo *Magic Arena* + avisos/interacción de *Yu-Gi-Oh! Power of Chaos*.
  - **Alcance:**
    - Retratos originales (sin figuras públicas reales) siguiendo la **Biblia Visual**: personajes iniciales gratuitos + avatares desbloqueables (Renn, Carl, Lara, Luna, Sarah, Guardián del Árbol, Organización).
    - Globos/avisos verbales cortos cuando la IA invoca, usa el Mapa del Héroe, responde en Secuencia o cambia de fase.
- [ ] **`2A-02` [Client/UI][Engine] Estación 0 — Tutorial guiado por el Guardián del Árbol**
  - **Alcance:** 4 mini-escenarios guiados **sin límite de tiempo**, donde el jugador actúa como joven aprendiz:
    1. Construcción de Columnas (`Lv1` → `Lv8`) y condición de victoria.
    2. Dado Azul (*Expansión*), Dado Rojo (*Límite/Estructura*) y Alineadores.
    3. Power-ups y Secuencias LIFO en la *Power Area*.
    4. Uso de los 4 Caminos del *Mapa del Héroe*.
- [ ] **`2A-03` [Client/UI][Engine] Constructor de Mazos (*Deck Builder*) con validaciones**
  - **Alcance:**
    - Reglas oficiales automáticas: **38 a 55 cartas**, máximo **3 copias** por nombre, *Mapa del Héroe* incluido y mezcla libre entre civilizaciones.
    - **Advertencias automáticas** para principiantes: detección de huecos en niveles (`Lv1`–`Lv8`), escasez de `Lv1` o falta de Alineadores de Dado Rojo.
    - Exportación/importación por código de texto corto para compartir mazos.
- [ ] **`2A-04` [Engine][Client/UI] Hub del Jardín del Árbol de la Quinta Estación, XP y *Aureas***
  - **Alcance:**
    - Pantalla principal ilustrada con el **Árbol de la Quinta Estación** (Estación 0 → 5) y **Maia y Marte** en el jardín.
    - Ganancia de **XP** tras cada duelo y generación visual de **monedas virtuales *Aureas*** (3 hojas cayendo en ángulo áureo de `137.5°`), sin restar XP al gastarlas.
- [ ] **`2A-05` [Client/UI][Engine] Mercado de los Mercantes (Fase Interna)**
  - **Alcance:** Canje de *Aureas* por mini-sobres virtuales de 3 cartas según la Estación desbloqueada + conversión automática de copias repetidas (4ª+) en esencia para forjar cartas faltantes (100% conseguible jugando).
- [ ] **`2A-06` [Assets/Art] Integración de la Biblia Visual para Expansiones**
  - **Alcance:** Documentar parámetros artísticos compartidos para mantener coherencia visual entre cartas oficiales y nuevas expansiones.

---

## Etapa 2B — Modo Historia (Acto I) y Primera Ola de Mazos

> **Objetivo:** Entregar el primer arco completo de campaña basado en *INVOKATION: Los Caminos del Destino*, escenarios propios por mazo y los primeros arquetipos inéditos.

- [ ] **`2B-01` [Client/UI][L10n] Sistema de diálogos narrativos con botón de Omitir (*Skip*)**
  - **Alcance:** Cuadros de diálogo antes y en momentos clave de los combates de campaña, con botón inmediato *Skip* y ajuste para saltar diálogos ya vistos.
- [ ] **`2B-02` [Client/UI][Engine] Campaña Estación 1 — *El Espejo del Gladiador* (Carl)**
  - **Alcance:** Prácticas formales escalonadas contra Carl (`Gladiator's Heart`), apariciones de Renn/Luna/Sarah y desbloqueo de sobres de Magos y Gladiadores + avatar de Carl.
- [ ] **`2B-03` [Client/UI][Engine] Campaña Estación 2 — *Torneo Now or Never!* (Lara Costa y la Organización)**
  - **Alcance:** Llaves del torneo contra retador japonés (*Samuráis*), duelistas corporativos (*Héroe Tecnológico Todo Terreno*), jefa **Lara Costa** (*Amazonas + Ejército de Juguetes*) y duelo especial nocturno *Renn vs Carl* (columna sellada en `Lv5`).
- [ ] **`2B-04` [Assets/Art][Client/UI] Escenarios de Arena propios por mazo (Bloque 1)**
  - **Alcance:** Coliseo Romano (Gladiadores), Claro del Bosque Ancestral (Magos Celtas) y Templo Costero / Estadio *Now or Never!* (Amazonas).
- [ ] **`2B-05` [Engine][Assets/Art] Mazo 4 — *Los Pachacútec* (`INC` · Cultura Inca)**
  - **Alcance:** Estreno del tipo **`Guardian (GRD)`** y mecánicas solares cíclicas (*Chamán del Altiplano*, ida y vuelta entre Arena, mano y Arca).
- [ ] **`2B-06` [Engine][Assets/Art] Mazo 5 — *La Sombra Escindida* (`ARC` · Dualidad e Integración)**
  - **Alcance:** Basado en la ley de **Magia Blanca e Integración** (metáfora *Kami-Sama / Piccolo*, sin magia negra ni maldiciones):
    - `Lv1–Lv5`: **Los Remanentes** con habilidades **`Ark:`** que retornan al ser descartados.
    - `Lv6–Lv8`: **Heraldos del Eclipse** que integran en una misma Columna a un `Herald` sagrado (`0F`) con su Sombra para invocar al *Heraldo Íntegro del Eclipse* (`Lv8`, `80F`).
- [ ] **`2B-07` [Engine][Assets/Art] Mazo 6 — *Furia de la Tempestad* (`CELT` · Druidas Cambiaformas)**
  - **Alcance:** Metamorfosis dinámica de Tipo en Columna (`Mage` ↔ `Beast` Hombre Lobo ↔ `Guardian` Hombre Oso) según Rulebook sec. 9 + Power-ups de Tierra y Tormenta.

---

## Etapa 2C — Acto II (*La Nueva Estación*), Catálogo Cultural Completo y Rejugabilidad

> **Objetivo:** Expandir la historia más allá del Capítulo 15 del libro, completar las civilizaciones y linajes mitológicos pendientes y sumar modos offline de alta rejugabilidad.

- [ ] **`2C-01` [Client/UI][Engine] Campaña Estaciones 3, 4 y 5 — *La Nueva Estación***
  - **Alcance:** Continuación post-novela (Carl asesor creativo junto a Vera Falk, misterio entre Luna y Lara Costa, conflicto con la cúpula comercial de la Organización, despertar de los linajes ancestrales e integración final en la Quinta Estación).
- [ ] **`2C-02` [Engine][Assets/Art] Mazo 7 — *Sabios Atlantes* (`ATL` · Atlántida)**
  - **Alcance:** Expansión de *Dweller of the Depths*; estrategia paciente de resistencia abisal y aumento de **Dado Azul `> 6`** (Rulebook 6.4) al acumular cartas en el Arca.
- [ ] **`2C-03` [Engine][Assets/Art] Mazo 8 — *La Estrategia* (`MOD` / `NEO` · La Organización)**
  - **Alcance:** Prototipos sintéticos, aumento de **Dado Rojo rival `> 6`** (Rulebook 6.2) e **invocación de sellos en Columnas del Oponente** (Rulebook 13.3).
- [ ] **`2C-04` [Engine][Assets/Art] Mazo 9 — *Escuela del Espejo Silencioso* (`MOD`/`ARC` · Japón)**
  - **Alcance:** Samuráis y maestros del velo basados en **No-Acción activa** (redirección de fuerza excesiva, retirada fluida a la mano y Alineadores preventivos pre-tiro según Rulebook 11.2.1).
- [ ] **`2C-05` [Engine][Assets/Art] Mazo 10 — *Forjadores del Norte* (`ARC` · Tradición Nórdica)**
  - **Alcance:** Guerreros del Arsenal Rúnico que convierten la regla de *máximo 1 Power-up Permanente* (Rulebook 11.2) en ventaja mediante rotación de Armas Permanentes.
- [ ] **`2C-06` [Engine][Assets/Art] Mazo 11 — *Filósofos del Éter* (`ATL` · Grecia y Tres Elementos)**
  - **Alcance:** Arcanistas de Fuego, Escarcha y Relámpago con bonificaciones al responder dentro de **Secuencias LIFO** de 2+ eslabones.
- [ ] **`2C-07` [Assets/Art][Client/UI] Arenas temáticas restantes (Bloque 2)**
  - **Alcance:** *Terraza Solar Andina*, *Santuario Sumergido de Oricalco*, *Torre Corporativa*, *Muelle del Mar Espiritual bajo Eclipse*, *Círculo Megalítico / Fragua del Fiordo* y *Jardín Nocturno de Bambú*.
- [ ] **`2C-08` [Engine][Client/UI] "Desafíos del Espejo" (Puzzles tácticos de 1 a 3 turnos)**
  - **Alcance:** Galería de acertijos deterministas con mano y dados fijos para dominar Secuencias, combate propio y Columnas Discontinuas.
- [ ] **`2C-09` [Engine][Client/UI] Modo Rejugable Offline (*"Senderos del Árbol"*) + Replays JSON**
  - **Alcance:** Travesía offline de 11 nodos ramificados entre las 4 rutas del Mapa + exportación/reproducción de partidas deterministas en pocos kilobytes.

---

## Etapa 3+ — Post-Alfa: Multijugador PvP Online y Lanzamiento Público

> **Objetivo:** Abrir el juego al público general cuando reglas, balance, campaña y estabilidad en Android estén 100% validados.

- [ ] **`3-01` [Engine][Infra] Servidor autoritativo PvP Online reutilizando `@invokation/engine`**
  - **Alcance:** Matchmaking, validación de estado oculto (`getPlayerView`) y reloj de turno de **2 minutos** con aceleración **x3 tras 1 minuto AFK**.
- [ ] **`3-02` [Client/UI][Infra] Tienda Cosmética y Monetización Ética (*cero Pay-to-Win*)**
  - **Alcance:** Anuncios recompensados 100% voluntarios (post-duelo o refresco de mercader), cosméticos (Arenas, sets de Dados, marcos áureos/foil) y compra limitada de *Aureas* (*pay-to-progress*, nunca ventaja competitiva exclusiva).
- [ ] **`3-03` [QA/Android] Empaquetado `.aab` y publicación en Google Play Store**
- [ ] **`3-04` [L10n][Comunidad] Puente Libro ↔ Videojuego ("Códice de Los Caminos del Destino" y códigos de colección)**
