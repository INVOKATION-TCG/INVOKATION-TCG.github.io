# Auditoría Visual & Rework de Prompts — Mazos Prototipo (Issue #14)

Este documento evalúa las **74 piezas generadas** (66 cartas + 6 portadas + 2 faltantes) en las carpetas actuales contra la **Biblia Visual oficial de InvoKation™** ([`1_ID VISUAL INVOKATION.docx`](file:///d:/Games/ideas%20etapa%202/Biblia%20visual%20Invokation/1_ID%20VISUAL%20INVOKATION.docx) y [`Biblia Mago.docx`](file:///d:/Games/ideas%20etapa%202/Biblia%20visual%20Invokation/Biblia%20Mago.docx)) e incluye los **prompts de rework calibrados** para regenerar todas las cartas marcadas como **`REWORK`** o **`MISSING`**, más una sección separada con reworks opcionales para cartas **`MINOR`**.

---

## 1. Resumen Ejecutivo por Mazo

| Mazo | Carpeta en `assets/` | Total | `PASS` | `MINOR` (Aceptables / Pulido opcional) | `REWORK` (Regenerar sí o sí) | `MISSING` (Faltantes) |
|---|---|---:|---:|---:|---:|---:|
| **Guardians of the Duat & Heka** *(Demian)* | `Guardians of the Duat & Heka/` | 26 | **3** | **12** | **9** | **2** (`DEMICR0018`, `0019`) |
| **School of the Silent Mirror** *(Takeshi)* | `School of the Silent Mirror/` | 24 | **14** | **6** | **4** | **0** |
| **The Strategy - Corporate Tech** *(Kefla)* | `The Strategy - Corporate Tech/` | 24 | **11** | **8** | **5** | **0** |
| **TOTAL** | — | **74** | **28** | **26** | **18** | **2** |

### Notas técnicas importantes antes de regenerar
1. **Marcos y cajas de pergamino (`66/66` aprobados estructuralmente):** Todas las cartas actuales tienen marcos coherentes por categoría (Bronce/Oro + Esmeralda en Héroes; Esmeralda + Rubí en Power-ups; Cobre/Zafiro + Esmeralda en Alineadores) y cajas superior/inferior limpias sin texto ni arabescos.
2. **Renombres obligatorios en *Guardians of the Duat & Heka*:**
   - `DEMICR001.png` → renombrar a `DEMICR0001.webp` (al convertir a `.webp`)
   - `DEMICR002.png` → renombrar a `DEMICR0002.webp`
   - `DEMICR003.png` → renombrar a `DEMICR0003.webp`
3. **Portada con texto de Demian (`Deck Cover GotD&H text.png`):** No requiere prompt nuevo de escena. Es una generación distinta de `Deck Cover GotD&H.png` donde Demian perdió el cabello blanco, el ankh frontal y parte del detalle de los aros/dados. **Solución:** descartar `Deck Cover GotD&H text.png` y superponer el título/logo oficial directamente sobre `Deck Cover GotD&H.png` (que sí conserva el rostro correcto).
4. **Conversión final obligatoria:** Todas las cartas finales deben convertirse de `.png` a `.webp` optimizado (`60–120 KB`) antes de compilar o subir.
5. **Calibración aplicada en todos los Reworks (vs. v1 de `prompts-mazos-prototipo.md`):**
   - **Nivel `1/4 Latente` (Héroes sin Skill):** Se eliminan por completo manos brillantes, orbes conjurados, círculos rúnicos en el suelo, vórtices y UI flotante. Solo presencia calma/guardia y luz ambiental causal.
   - **Nivel `2/4 Activa` (Héroes con Skill):** Una sola acción direccional clara (`origen → trayectoria → objetivo`), evitando poses estáticas de vigilancia o "humo/chispas genéricas de IA".
   - **Nivel `3/4 Transformadora` (Alineadores):** Se especifican **caras exactas de dado d6 geométricamente válidas** (caras opuestas suman `7`: nunca `1` junto a `6`, nunca `2` junto a `5`, nunca caras repetidas en el mismo cubo) y se muestra el **instante físico de alteración/giro/inversión** (evitando dados quietos sobre piedras).
   - **Nivel `4/4 Máxima` (Power-ups):** El objeto, hechizo o fenómeno es **70%+ protagonista**. Cualquier mercader/escriba queda pequeño o secundario en sombra/fondo, nunca como busto retrato de Héroe.
   - **Punto medio `anime + pintura digital` (`1_ID VISUAL INVOKATION`):** Se reemplaza el tono fotorrealista occidental y los mechones hiper-fragmentados por *`stylized anime-proportioned painted fantasy illustration (Granblue Fantasy / Arknights / Final Fantasy VII Remake painted key-art finish), hair painted in clean sculpted masses and intentional locks, selective soft-integrated edges, ZERO heavy black comic outlines, ZERO photorealistic skin pores`*.
   - **Anti-clon y anti-stamp de IA en Demian:** Se evita el "eclipse violeta idéntico en la esquina superior derecha" en las nuevas cartas y se eliminan los rostros clonados entre cartas (`DEMICR0005/0017/0023` y `KEFLAT0004/0006/0007/0010`).

---

## 2. Tabla Completa de Veredictos

### A. Guardians of the Duat & Heka (`DEMICR`)
- **`PASS` (3):** `DEMICR0014`, `DEMICR0020`, `DEMICR0021`.
- **`MINOR` (12):** `Deck Cover GotD&H.png`, `DEMICR001` *(renombrar a `0001`)*, `DEMICR002` *(renombrar a `0002`)*, `DEMICR003` *(renombrar a `0003`)*, `DEMICR0004`, `DEMICR0005`, `DEMICR0007`, `DEMICR0008`, `DEMICR0009`, `DEMICR0011`, `DEMICR0015`, `DEMICR0016`.
- **`REWORK` (9):** `Deck Cover GotD&H text.png` *(rehacer composición sobre la versión sin texto)*, `DEMICR0006`, `DEMICR0010`, `DEMICR0012`, `DEMICR0013`, `DEMICR0017`, `DEMICR0022`, `DEMICR0023`, `DEMICR0024`.
- **`MISSING` (2):** `DEMICR0018` (*Zodiac of Dendera*), `DEMICR0019` (*Eclipse Hourglass*).

### B. School of the Silent Mirror (`TAKENE`)
- **`PASS` (14):** `Deck Cover SotSM no text`, `Deck Cover SotSM text`, `TAKENE0001`, `TAKENE0002`, `TAKENE0004`, `TAKENE0006`, `TAKENE0007`, `TAKENE0008`, `TAKENE0010`, `TAKENE0011`, `TAKENE0014`, `TAKENE0015`, `TAKENE0016`, `TAKENE0020`.
- **`MINOR` (6):** `TAKENE0003`, `TAKENE0005`, `TAKENE0009`, `TAKENE0013`, `TAKENE0021`, `TAKENE0022`.
- **`REWORK` (4):** `TAKENE0012`, `TAKENE0017`, `TAKENE0018`, `TAKENE0019`.

### C. The Strategy - Corporate Tech (`KEFLAT`)
- **`PASS` (11):** `Deck Cover TSCT no text`, `Deck Cover TSCT text`, `KEFLAT0001`, `KEFLAT0002`, `KEFLAT0007`, `KEFLAT0008`, `KEFLAT0012`, `KEFLAT0014`, `KEFLAT0015`, `KEFLAT0020`, `KEFLAT0021`.
- **`MINOR` (8):** `KEFLAT0003`, `KEFLAT0009`, `KEFLAT0010`, `KEFLAT0011`, `KEFLAT0013`, `KEFLAT0016`, `KEFLAT0017`, `KEFLAT0022`.
- **`REWORK` (5):** `KEFLAT0004`, `KEFLAT0005`, `KEFLAT0006`, `KEFLAT0018`, `KEFLAT0019`.

---

## 3. Bloque de Marco Oficial (Antepón al Prompt según Categoría)

- **`HERO` (Nivel `1/4` o `2/4`):**
  `Keep the exact reference TCG card frame 100% intact (burnished gold/bronze metallic border with 8 emerald corner gems). CRITICAL: Keep top and bottom cream parchment boxes 100% plain, smooth, and completely empty — ZERO inner corner swirls, ZERO filigree inside parchment, ZERO text. Replace ONLY the central 4:3 horizontal illustration window with:`
- **`POWER-UP` (Nivel `4/4`):**
  `Keep the exact reference TCG card frame 100% intact (ornate metallic emerald-green border with 8 ruby-red corner gems). CRITICAL: Keep top and bottom pale sage-green parchment boxes 100% plain, smooth, and completely empty — ZERO inner corner swirls, ZERO filigree inside parchment, ZERO text. Replace ONLY the central 4:3 horizontal illustration window with:`
- **`ALIGNER` (Nivel `3/4`):**
  `Keep the exact reference TCG card frame 100% intact (split metallic border with smooth gradient transition from ruby-copper top half to sapphire-blue bottom half, 8 emerald corner gems). CRITICAL: Keep top and bottom neutral smooth cream parchment boxes 100% plain and empty — ZERO harsh mid-border cut line, ZERO inner filigree, ZERO text. Replace ONLY the central 4:3 horizontal illustration window with:`

> **Tip para Alineadores (`0018`/`0019`/`0024`):** Si Nano Banana vuelve a cortar duro el borde rojo/azul a la mitad o deforma los puntos del dado al incluir el marco, genera únicamente la escena (`full-bleed horizontal 4:3 illustration, NO card border`) y superpone después el marco PNG oficial.

---

## 4. REWORKS OBLIGATORIOS — Mazo 1: Guardians of the Duat & Heka

### `Deck Cover GotD&H text.png` — Portada con Texto (`REWORK` técnico)
- **Diagnóstico visual:** Es una imagen distinta a `Deck Cover GotD&H.png`: Demian pierde el cabello blanco plateado, desaparece el Ankh de la frente y su mano izquierda no está alineada con el aura/dados.
- **Acción recomendada:** **No regenerar por prompt.** Tomar directamente `Deck Cover GotD&H.png` y superponer únicamente la tipografía oficial (`INVOKATION™ Trading Card Game` y `Guardians of the Duat & Heka`).

---

### `DEMICR0006` — Shadow Sentinel (`HERO · Lv3 · Intensidad 2/4 ACTIVA`)
- **Diagnóstico visual:** Pose estática de pie sosteniendo el khopesh en medio de humo violeta y rayos genéricos sin dirección ni objetivo (`origin → target`), incumpliendo la regla `2/4 Activa` y las reglas anti-AI-look de `1_ID VISUAL INVOKATION`.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration (Granblue Fantasy / Arknights / Final Fantasy VII Remake painted key-art finish), lineless integrated brushwork, ZERO heavy black comic outlines, ZERO generic particle noise. Framing: dynamic diagonal 3/4 action shot filling 75% of the horizontal window. Subject: noble shadow-sentinel guardian armored in carved dark basalt, tarnished bronze scales, and deep lapis shoulder plates, sweeping a curved black-obsidian khopesh forward in a clear one-directional skill strike — sending one crisp golden-violet cutting arc from the blade edge through swirling dark Duat river mist toward a fractured obsidian seal tablet ahead (distinct origin -> trajectory -> target, NO aimless smoke or random sparks). Environment: moonlit nocturnal temple colonnade beside dark still water without repeating solar eclipses. Lighting: causal nocturnal chiaroscuro — moonlight on wet obsidian stone plus focused golden-violet arc glow illuminating his armor edge and raised arm.`

---

### `DEMICR0010` — Sheut the Living Shadow (`HERO · Lv6 · Intensidad 2/4 ACTIVA`)
- **Diagnóstico visual:** Muestra un cuerpo relleno de "piel de nebulosa espacial genérica" en pose rígida sin acción de habilidad. Además su Skill real consiste en *mirar las 2 cartas superiores del mazo rival y elegir cuál queda arriba y cuál abajo*.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration matching demian-full.webp quality (clean expressive anime face, sculpted silver-dark hair locks, rich digital oil rendering), ZERO generic starry-nebula skin, ZERO comic outlines. Framing: poised 3/4 medium-close action shot angled over a carved black-stone ritual mirror basin. Subject: enigmatic noble Egyptian shadow-duelist clad in heavy midnight-indigo pleated linen cloak, beaten antique-gold collar, and dark obsidian gauntlets casting a long living shadow beside him, extending one hand over the dark water basin where two translucent golden card-tablets magically separate cleanly — one rising upward and one sinking below the surface reflection (unambiguous single directional 2/4 skill: hand -> water mirror -> separated fates). Environment: shadowy subterranean temple sanctuary lit by warm wall sconces and cool midnight indigo ambiance. Lighting: warm golden glow from the rising top card and cool violet underwater reflection sculpting his cloak, collar, and focused face.`

---

### `DEMICR0012` — Pharaoh of Day-Forthcoming / Demian (`HERO · Lv8 · Intensidad 1/4 LATENTE`)
- **Diagnóstico visual:** Buen parecido anime-painterly con `demian-full.webp` (solo sobra una marca extra bajo el ojo derecho), **pero viola `1/4 Latente`** porque su mano izquierda conjura un orbe púrpura gigante dentro de un círculo rúnico luminoso. Como Héroe sin Skill activa (`Vanilla`), no debe tener manos brillantes, círculos rúnicos ni vórtices.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration matching demian-full.webp 100% cleanly (NO black comic outlines, NO photorealistic pores, clean sculpted hair masses). Framing: commanding calm low-angle 3/4 thigh-up heroic portrait filling 75% of the horizontal window. Subject: Demian as Pharaoh of Day-Forthcoming — serene young prodigy with swept-back silver-white hair locks emerging from a raised heavy charcoal-black hoodie hood, glowing amethyst-violet anime eyes, SINGLE dark Egyptian Ankh mark centered on forehead and SINGLE Eye of Horus mark beneath his left eye ONLY (clean right cheek), one blue and one red stud earring, loose royal-purple folded trousers; standing in calm, motionless regal poise with both hands resting quietly at his sides holding an ordinary unlit dark-gold Egyptian emblem rod (STRICTLY 1/4 LATENT PRESENCE: ZERO glowing hands, ZERO conjured purple energy orbs, ZERO floating runes, ZERO magic circles). Environment: nocturnal Egyptian riverside temple ruins beside black mirror water, subtle purple mist low on the water, distant warm torchlight. Lighting: soft moonlit purple rim-light on hood and silver hair balanced by distant warm temple torchlight against deep indigo night.`

---

### `DEMICR0013` — Herald of the Duat (`HERO · Lv1 · Intensidad 2/4 ACTIVA`)
- **Diagnóstico visual:** Figura alada con rostro semi-realista occidental y brazos simétricamente abiertos en cruz con un halo estático; no comunica estética del Duat egipcio ni muestra acción direccional `2/4` (*barajar 1 carta del Arca al mazo*).
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration (Granblue / Final Fantasy painterly anime finish), ZERO Western realistic face, ZERO symmetrical T-pose, ZERO black comic outlines. Framing: dynamic asymmetrical 3/4 diagonal shot ascending slightly from the lower left. Subject: graceful winged Egyptian Duat messenger with refined anime features, dark bronze-lit skin, gold-banded ebony locks, draped in ivory and lapis-blue Archaic silk vestments with two sweeping sacred falcon wings of dark iridescent feathers tipped in beaten gold, leaning forward to guide ONE radiant golden papyrus spirit-scroll rising from dark Duat river water along a clean curving arc of violet-gold light into an open gilded shrine arch above (clear 2/4 directional skill: water ark -> ascending arc -> shrine). Environment: quiet nocturnal stone sanctuary colonnade reflected in dark water. Lighting: warm golden scroll arc and cool starry indigo moonlight sculpting feather layers and silk drapery.`

---

### `DEMICR0017` — Scribe of the Heka (`POWER-UP · Intensidad 4/4 MÁXIMA`)
- **Diagnóstico visual:** Encuadre de retrato de Héroe (un hombre encapuchado idéntico al de `DEMICR0005` y `DEMICR0023` ocupa la mitad izquierda) en lugar de hacer protagonista al hechizo/fenómeno `4/4` (*enviar 5 cartas del mazo al Arca para recuperar 1 Héroe*).
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration, magic-object protagonist (NO hero bust portrait, NO repeated hooded male character). Framing: monumental 4:3 macro-to-midground composition centered strictly on an ancient magical phenomenon filling 75% of the frame. Subject: a towering opened obsidian-and-gold Book of Heka hovering vertically over a glowing golden pool of the Duat, its pages erupting in a powerful luminous spiral as five golden papyrus scrolls plunge downward into the dark starry water while one radiant carved ivory-and-gold Hero medallion lifts cleanly into the golden vortex crest above (the spellbook and dual transformation flow are 100% the protagonist; at most one small shadowed silhouette of a scholar's hand or cloaked figure far in the dark background for scale). Environment: cavernous dark basalt Duat sanctuary vault. Lighting: blazing golden hieroglyph core contrasting sharply against deep nocturnal indigo shadows.`

---

### `DEMICR0018` — Zodiac of Dendera (`ALIGNER · Intensidad 3/4 TRANSFORMADORA — FALTANTE`)
- **Diagnóstico visual:** Archivo inexistente en la carpeta (`MISSING`). Necesita ser creado desde cero con dado d6 geométricamente perfecto.
- **Prompt Nuevo:**
  `Stylized anime-proportioned painted fantasy TCG illustration, lineless high-contrast digital painting, ZERO Arabic numerals or text, ZERO floating game UI. Framing: dramatic precision close-up angled over a nocturnal temple astrolabe altar filling 75% of the frame. Subject: a rotating circular black-basalt and hammered-gold Dendera Zodiac stone ring lifting a physical faceted sapphire-blue 6-sided gem die mid-turn — clearly displaying EXACTLY three non-repeating visible faces obeying real d6 geometry: TOP face = 6 inlaid round golden dot pips (two columns of 3), FRONT-LEFT face = 2 diagonal round golden pips, FRONT-RIGHT face = 4 square round golden pips (STRICTLY classic circular dot pips ONLY, never repeat a number, never put 1 next to 6 or 2 next to 5) — while four crisp golden celestial trajectory lines rotate around the zodiac disc to shift the die's orientation. Environment: quiet nocturnal stone sanctuary courtyard under deep midnight blue sky. Lighting: rich jewel-like internal sapphire glow, hammered-gold rim reflections, and crisp causal chiaroscuro.`

---

### `DEMICR0019` — Eclipse Hourglass (`ALIGNER · Intensidad 3/4 TRANSFORMADORA — FALTANTE`)
- **Diagnóstico visual:** Archivo inexistente en la carpeta (`MISSING`).
- **Prompt Nuevo:**
  `Stylized anime-proportioned painted fantasy TCG illustration, hyper-detailed mythic relic close-up, ZERO Arabic digits or written numbers, ZERO comic outlines. Framing: intimate low-angle close-up on a dark obsidian altar slab filling 75% of the horizontal window. Subject: an ornate Egyptian hourglass forged of hammered antique gold, lapis-lazuli filigree, and sleek obsidian falcon wings tilting mid-flip as glowing violet-gold star-sand cascades down onto a spinning translucent ruby-red 6-sided gem die directly below — showing EXACTLY three geometrically valid visible faces: TOP face = 1 single large golden center dot pip, FRONT-LEFT face = 3 diagonal golden dot pips, FRONT-RIGHT face = 2 diagonal golden dot pips (classic round dot pips ONLY, NO digits, NEVER put 1 adjacent to 6) — visibly caught mid-tilt in the falling sand stream. Environment: serene darkened Nile shrine beside black mirror water. Lighting: vivid ruby-gold refraction and luminous cascading sand glow illuminating hammered bronze textures out of velvety obsidian darkness.`

---

### `DEMICR0022` — Caravan of the Nile (`POWER-UP · Intensidad 4/4 MÁXIMA`)
- **Diagnóstico visual:** Barco oscuro iluminado por simples antorchas con brillo tenue; carece por completo de un fenómeno mágico `4/4` de alto contraste y parece una escena ambiental `1/4`.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration, high-contrast 4/4 Power-up spell spectacle, ZERO comic outlines, ZERO cluttered particle haze. Framing: sweeping dramatic low diagonal shot focused on magical energy over dark Nile waters. Subject: an ornate gilded ebony Nile sacred barque surging forward on the river while its prow erupts into a towering translucent golden Heka beacon — lifting four radiant sapphire-and-gold spirit tablets out of dark swirling purple Duat water smoothly back into an open gilded ark-chest hovering above the deck, spilling intense golden light streaks across dark ripples and carved sails (small dark silhouettes of oarsmen stay understated for scale; the glowing beacon + returning golden tablets dominate 70% of contrast). Environment: nocturnal Nile ruins veiled in deep indigo night sky. Lighting: brilliant molten-gold beacon contrasting cleanly against deep velvety midnight-purple shadows and crisp water reflections.`

---

### `DEMICR0023` — Valley of the Kings Merchant (`POWER-UP · Intensidad 4/4 MÁXIMA`)
- **Diagnóstico visual:** Igual que `DEMICR0017`, usa al hombre encapuchado como retrato protagonista de `2/4` en el lado izquierdo, casi clonado de `DEMICR0005` y `DEMICR0017`, quitando protagonismo al fenómeno mágico `4/4`.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration, object/phenomenon-led 4/4 Power-up (NO close-up male merchant bust portrait, ZERO repeated hooded-scribe design). Framing: awe-inspiring centered low-angle shot focused on a monumental royal tomb coffer filling 75% of the horizontal window. Subject: an ancient cracked obsidian-and-lapis Royal Vault Coffer splitting wide open in a blinding golden light fissure on stone steps — pouring five golden Duat scroll streams into deep violet mist below while three luminous etched Hero medallions rise majestically upward from the burst of golden alchemy (a small, heavily shadowed hooded figure kneels far back on the lower-right temple step solely for scale). Environment: towering carved canyon tomb doors of the Valley of the Kings in deep night shadow. Lighting: dramatic high-contrast molten-gold vault light illuminating rough sandstone reliefs against pitch-indigo canyon darkness.`

---

### `DEMICR0024` — Restoration of Maat (`ALIGNER · Intensidad 3/4 TRANSFORMADORA`)
- **Diagnóstico visual:** Dado azul deforme con 6–7+ puntos apiñados/desalineados en la cara frontal; dado rojo impreciso; borde dividido rojo/azul cortado bruscamente en línea recta a mitad del marco con cajas teñidas rosa/celeste.
- **Prompt Rework (recomendado generar sin borde con Flujo B y montar el marco después):**
  `Full-bleed horizontal 4:3 stylized anime-proportioned painted fantasy TCG illustration (NO card frame, NO borders, NO Arabic numbers or text). Framing: balanced dynamic close-up over a circular temple balance altar filling 75% of the canvas. Subject: the radiant golden Ostrich Feather of Ma'at hovering at center above a tilted bronze-and-obsidian balance ring, lifting glowing golden scrolls up out of deep violet mist while reversing two large physical faceted gemstone 6-sided dice suspended on opposing trajectories — LEFT ruby-red die cleanly showing TOP = 3 diagonal gold pips, FRONT-LEFT = 1 center gold pip, FRONT-RIGHT = 2 diagonal gold pips; RIGHT sapphire-blue die cleanly showing TOP = 5 gold pips, FRONT-LEFT = 4 square gold pips, FRONT-RIGHT = 1 center gold pip (STRICTLY sharp evenly spaced circular dot pips ONLY, opposite faces sum to 7, zero malformed blobs). Environment: serene dark nocturnal stone sanctuary reflected in black water. Lighting: luminous white-gold Ma'at feather light and rich jewel-like ruby/sapphire refraction cutting clearly across deep midnight-indigo shadows.`

---

## 5. REWORKS OBLIGATORIOS — Mazo 2: School of the Silent Mirror

### `TAKENE0012` — Takeshi Grandmaster of the Mirror (`HERO · Lv8 · Intensidad 1/4 LATENTE`)
- **Diagnóstico visual:** Excelente parecido con `takeshi-full.webp` y anatomía limpia, **pero viola `1/4 Latente`** porque tiene un **vórtice verde giratorio envolviendo su cuerpo/brazo y cartas brillantes**, además de un **círculo gigante de runas luminosas en todo el suelo**.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration matching takeshi-full.webp 100% cleanly (clean sculpted black wavy hair locks with warm sun rim-light, crisp painted anime face and jaw, ZERO photorealistic skin pores, ZERO comic black ink outlines). Framing: commanding calm low-angle 3/4 thigh-up portrait filling 75% of the horizontal window. Subject: Takeshi, serene young martial grandmaster wearing a heavy textured slate-blue Mandarin-collar tunic with dark knotted frog-buttons and rolled cuffs over muscular forearms, loose dark charcoal trousers, standing in composed silent readiness gripping his unlit folded-steel katana calmly in its dark lacquered scabbard across his hip (STRICTLY 1/4 LATENT PRESENCE: ZERO swirling green energy vortices, ZERO glowing cards, ZERO giant glowing emerald floor runes or magic circles). Environment: tranquil polished circular stone courtyard inlaid with subtle dry tarnished brass rings, shadowed wooden pagoda eaves, orange-and-teal lotus banners, and towering bamboo forest bathed in warm morning sunbeams. Lighting: crisp natural diagonal morning sunlight piercing emerald bamboo shade, sculpting silk/linen folds cleanly.`

---

### `TAKENE0017` — Tea House Merchant (`POWER-UP · Intensidad 4/4 MÁXIMA`)
- **Diagnóstico visual:** Anatomía correcta y buena luz de farol vs. luna, **pero hay 0% magia o fenómeno sobrenatural**: parece una escena mundana de un vendedor sirviendo té junto a pergaminos normales (nivel `1/4` NPC en vez de `4/4` Power-up).
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration, 4/4 magical-phenomenon focus (NO mundane portrait of a merchant dominating the frame). Framing: intimate atmospheric close-up across an antique carved cedar counter filling 75% of the horizontal frame. Subject: an ornate open brass-and-lacquer merchant chest resting on the counter beside a steaming celadon matcha bowl — erupting with luminous jade-and-gold illusion wisps swirling upward out of the rising tea steam to materialize three floating glowing emerald-bordered phantom Hero card seals suspended right above the chest, casting bright emerald light across wood grain and porcelain (a calm traveling merchant sits far in soft background lantern shadow watching silently, subordinated to the magical phenomenon). Environment: cozy night wooden tea-pavilion gallery framed by moonlit dark bamboo outside. Lighting: high-contrast interplay between warm amber hanging-lantern light and vivid translucent emerald-gold card-seal luminescence.`

---

### `TAKENE0018` — Breath of Alignment (`ALIGNER · Intensidad 3/4 TRANSFORMADORA`)
- **Diagnóstico visual:** Dado azul tiene `1` adyacente a `6` (caras opuestas en un d6, imposible); dado rojo repite `5` en cara superior y deformaciones en caras frontales (~`5`/`6` chuecos).
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration matching the official Aligner border framing (or generate art-only full-bleed 4:3 if needed), ZERO comic outlines, ZERO Arabic digits or UI text. Framing: macro-medium shot hovering right over a tranquil mossy temple basin filling 75% of the horizontal window. Subject: two large sharp physical gemstone 6-sided pipped dice caught rotating mid-air along a sleek curved wind-ribbon — LEFT ruby-red die cleanly angled showing TOP = 4 square golden pips, FRONT-LEFT = 2 diagonal golden pips, FRONT-RIGHT = 1 single center golden pip; RIGHT sapphire-blue die cleanly angled showing TOP = 5 golden pips, FRONT-LEFT = 3 diagonal golden pips, FRONT-RIGHT = 1 single center golden pip (STRICTLY crisp circular inlaid pips obeying opposite-faces-sum-to-7: NEVER place 1 next to 6 or 2 next to 5, NEVER repeat a pip count on the same die) — softly spun by one clean translucent emerald wind ribbon carrying three golden bamboo leaves. Environment: shadowed bamboo pavilion illuminated by crisp diagonal sunrise rays. Lighting: rich internal ruby/sapphire refraction and warm directional sunlight.`

---

### `TAKENE0019` — Inverted Tide (`ALIGNER · Intensidad 3/4 TRANSFORMADORA`)
- **Diagnóstico visual:** El dado azul está biselado/torcido geométricamente y coloca `2` adyacente a `5` (caras opuestas en d6). Además, ambos dados están quietos sobre piedras secas con un reflejo normal en el agua: falta el momento `3/4 Transformadora` que ilustre *invertir/intercambiar los valores del Dado Rojo y el Dado Azul*.
- **Prompt Rework:**
  `Stylized anime-proportioned painted fantasy TCG illustration, ZERO comic outlines, ZERO Arabic numbers. Framing: eye-level macro shot skimming the dark mirror meniscus of a moonlit stone pool filling 75% of the frame. Subject: a translucent crimson-ruby 6-sided gem die (LEFT) and a deep sapphire-blue 6-sided gem die (RIGHT) caught right at the instant of swapping positions above swirling concentric ripples — two clean translucent arcs of jade moonlit water visually invert their colors and trajectories mid-air while their clean reflections flip vertically in the dark pond below — LEFT ruby die cleanly showing TOP = 2 diagonal gold pips, FRONT-LEFT = 3 diagonal gold pips, FRONT-RIGHT = 1 center pip; RIGHT sapphire die cleanly showing TOP = 6 inlaid gold pips (two neat rows of 3), FRONT-LEFT = 4 square gold pips, FRONT-RIGHT = 2 diagonal gold pips (STRICTLY geometrically valid d6 cubes with even circular dot pips ONLY, NO skewed edges, NO 2 adjacent to 5). Environment: quiet nocturnal bamboo sanctuary pond under silver moonlight. Lighting: crisp cool moonlight plus soft emerald ripple caustics reflecting off faceted gemstone dice.`

---

## 6. REWORKS OBLIGATORIOS — Mazo 3: The Strategy - Corporate Tech

### `KEFLAT0004` — Data Analyst (`HERO · Lv2 · Intensidad 1/4 LATENTE`)
- **Diagnóstico visual:** Aparece con **ambas manos alzadas lanzando/manipulando una esfera holográfica brillante rodeada de anillos y tarjetas UI flotantes** — viola por completo la regla `1/4 Latente` (sin Skill) y suma ruido de interfaz (`UI`). Además repite exactamente el mismo rostro/gafas/pelo que `0006`, `0007` y `0010`.
- **Prompt Rework:**
  `Stylized anime-proportioned painted sci-fi fantasy TCG illustration (Arknights / Granblue / Final Fantasy VII Remake painted character art, clean anime features, ZERO comic black ink outlines, ZERO photorealistic skin). Framing: calm 3/4 medium-close portrait angled beside a dark glass atrium window filling 75% of the frame. Subject: poised female Neo-Human tactician in her twenties with neatly tucked auburn bob hair, sleek rectangular rimless silver glasses, wearing a tailored charcoal-navy corporate trench vest over a crisp high-collar shirt — standing calmly in 1/4 latent readiness with one hand resting thoughtfully near her chin holding an inactive folded slate folio under her arm (STRICTLY 1/4 LATENT PRESENCE: ZERO glowing hands, ZERO hovering hologram spheres, ZERO floating charts, UI panels, or spell beams). Environment: monumental dark steel-and-glass corporate command rotunda overlooking deep dusk city silhouettes through panoramic rain-streaked glass. Lighting: cool twilight dusk sky-glow through tall windows casting subtle cyan glass highlights across her shoulders and lens edge.`

---

### `KEFLAT0005` — Grid Recon (`HERO · Lv2 · Intensidad 2/4 ACTIVA`)
- **Diagnóstico visual:** Agachado inmóvil mirando paneles lejanos sin acción de Skill ni trayectoria `origen → objetivo` (`2/4 Activa`).
- **Prompt Rework:**
  `Stylized anime-proportioned painted sci-fi fantasy TCG illustration (Arknights / Final Fantasy VII Remake painterly aesthetic), ZERO black comic outlines, ZERO static crouch. Framing: dynamic diagonal 3/4 medium action shot from high steel catwalks looking toward foreground grid node. Subject: agile young Neo-Human recon specialist with swept dark-teal hair, illuminated amber-cyan tactical visor-goggles, and charcoal field jacket with crimson piping — firing one crisp focused cobalt-cyan scanner pulse beam directly out of her forearm wrist-emitter onto an encrypted crystal data-relay spire ahead, causing captured translucent blue shard-lines to snap visibly back toward her visor (unambiguous single directional 2/4 skill: wrist-emitter -> laser beam -> relay target). Environment: soaring dark steel atrium trusses and dusk twilight glass skyline. Lighting: causal bright cyan pulse illumination across her gauntlet, visor, and jacket folds against deep cool architectural shadows.`

---

### `KEFLAT0006` — Pulse Tactician (`HERO · Lv3 · Intensidad 1/4 LATENTE`)
- **Diagnóstico visual:** Violación grave de `1/4 Latente`: empuja ambas manos hacia adelante con una **palma brillando intensamente, un vórtice enorme de cintas de energía cian envolviéndole el torso y cristales flotando**. Además repite la cara/pelo/gafas clonadas de `0004`, `0007` y `0010`.
- **Prompt Rework:**
  `Stylized anime-proportioned painted sci-fi fantasy TCG illustration (FFVII Remake / Arknights painterly finish), ZERO black comic outlines, ZERO glowing palms or swirling energy ribbons. Framing: grounded, calm 3/4 thigh-up guard stance filling 75% of the horizontal window. Subject: composed young Neo-Human duel tactician with slicked-back silver-streaked ash hair (NO glasses, distinct facial silhouette from 0004/0007), wearing a long tailored cobalt-and-brushed-silver high-collar coat and insulated leather tactical gloves, standing quietly at attention with his arms lowered calmly at his sides carrying a sleek unpowered folded prism-baton along his hip (STRICTLY 1/4 LATENT PRESENCE: ZERO glowing hands, ZERO energy vortices around torso, ZERO floating crystals). Environment: darkened polished obsidian duel court ringed by recessed matte metal lines and cool indirect skylight from high glass bays. Lighting: soft natural overcast daylight filtering from high glass atrium skylights onto coat folds and silver trim.`

---

### `KEFLAT0018` — Algorithmic Shift (`ALIGNER · Intensidad 3/4 TRANSFORMADORA`)
- **Diagnóstico visual:** El dado azul muestra `4` puntos en la cara superior **Y** `4` puntos en la cara frontal derecha (caras repetidas imposibles en un d6), con refracción confusa en la cara izquierda y sensación estática en la abrazadera.
- **Prompt Rework:**
  `Stylized anime-proportioned painted sci-fi fantasy TCG illustration, hyper-clean physical gem geometry, ZERO comic outlines, ZERO floating Arabic numerals or UI text. Framing: dynamic diagonal macro shot inside a high-precision dark titanium gimbal ring filling 75% of the window. Subject: one luminous faceted sapphire-blue 6-sided gem die caught mid-rotation inside spinning chrome laser calipers — cleanly displaying EXACTLY three distinct, non-repeating visible faces with crisp inlaid silver round dot pips obeying standard d6 geometry: TOP face = 4 square silver pips, FRONT-LEFT face = 6 neat silver pips (two columns of 3), FRONT-RIGHT face = 2 diagonal silver pips (STRICTLY classic circular dot pips ONLY, never duplicate any face, never put 1 next to 6 or 2 next to 5) — while two clean curved laser-cyan arcs push opposite corners of the cube to snap it cleanly into a higher alignment. Environment: dark obsidian optical chamber with subtle cool depth-of-field hardware. Lighting: rich jewel-like internal sapphire glow and clean directional cyan caliper highlights.`

---

### `KEFLAT0019` — Calibration Core (`ALIGNER · Intensidad 3/4 TRANSFORMADORA`)
- **Diagnóstico visual:** El dado azul coloca `1` arriba adyacente a `6` en la cara frontal izquierda (viola `1+6=7`); el dado rojo repite disposiciones irregulares de `5` puntos en las dos caras laterales visibles.
- **Prompt Rework:**
  `Stylized anime-proportioned painted sci-fi fantasy TCG illustration, crisp jewel-like d6 die accuracy, ZERO comic outlines, ZERO written digits. Framing: dramatic macro-medium close-up inside a brushed-titanium and brass armillary core filling 75% of the window. Subject: concentric precision brass-and-steel gyroscope rings visibly rotating to swap and calibrate two crisp translucent 6-sided gem dice caught mid-spin — LEFT ruby-red die cleanly showing TOP = 1 single large center gold pip, FRONT-LEFT = 2 diagonal gold pips, FRONT-RIGHT = 3 diagonal gold pips; RIGHT sapphire-blue die cleanly showing TOP = 5 neat silver pips, FRONT-LEFT = 4 square silver pips, FRONT-RIGHT = 1 single center silver pip (STRICTLY crisp round dot pips ONLY obeying opposite-faces-sum-to-7: NEVER place 1 next to 6 or 2 next to 5, zero duplicated faces) — traced by clean crimson and cobalt orbital light trails inside the rings. Environment: dark obsidian glass calibration chamber. Lighting: jewel-like ruby and sapphire internal refraction gleaming on brushed brass rings against deep velvet shadows.`

---

## 7. Anexo Opcional — Cartas `MINOR` Recomendadas Si Quieres 100% Perfección

Estas **no son obligatorias** (son jugables y visualmente limpias tal como están), pero si deseas elevar las más cercanas al límite a `PASS` perfecto:

1. **`TAKENE0021` (Stone Lantern Monk):** Tiene una ligera costura horizontal de brillo en el marco lateral dorado (~60% de altura) y rostro cercano al fotorrealismo. *(Basta igualar el marco PNG al convertir a `.webp`.)*
2. **`TAKENE0003`, `0005`, `0013` (`2/4 Activa` en Silent Mirror):** Pose algo estática/guardia; en una futura pasada se pueden reencuadrar mostrando el lanzamiento del kunai (`0003`), el impulso de viento (`0005`) o el retorno mágico de un aliado (`0013`).
3. **`TAKENE0022` (Kyoto Silk Merchant, `4/4`):** Hacer que el rollo de seda dorado y los sellos arcanos de intercambio brillen con más foco protagonístico mientras la mercader queda más pequeña/retraída en penumbra.
4. **`KEFLAT0016` (`Hostile Takeover`), `0017` (`Corporate Broker`), `0022` (`Procurement Broker`) (`4/4`):** Dar el 75% del protagonismo al fenómeno del intercambio/posesión (maletín con cartas/sellos o anillos de captura) en lugar de un retrato 3/4 de cuerpo entero, y quitar el pequeño vaso junto al maletín en `KEFLAT0017`.
5. **`DEMICR0003` (`Obelisk Watcher` · `2/4`), `0008` (`Temple Priest of Maat` · `2/4`), `0011` (`Anubis Mirror of the Scales` · `2/4`):** En `0011` añadir un espejo de agua oscura reflectante para justificar el nombre *"Mirror of the Scales"*, y en `0003`/`0008` acentuar la dirección `origen → objetivo` de la luz hacia el aliado/balanza.
