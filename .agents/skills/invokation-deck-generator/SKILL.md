---
name: invokation-deck-generator
description: >-
  Genera nuevos mazos de cartas para el universo InvoKation (Biblia Visual +
  ilustraciones con Nano Banana / image-generator), respetando la identidad
  visual maestra anime-painterly de InvoKation y la estructura de las biblias
  del proyecto.
---

# Generador de Mazos InvoKation (Nano Banana)

Este skill guía la creación de **nuevos mazos** (para nuevos personajes, facciones o temáticas) dentro del universo **InvoKation**, asegurando coherencia con la identidad visual maestra ([1_ID VISUAL INVOKATION.docx](file:///d:/Games/ideas%20etapa%202/Biblia%20visual%20Invokation/1_ID%20VISUAL%20INVOKATION.docx)) y generando sus ilustraciones mediante el subagente `image-generator` (Nano Banana).

---

## 1. Reglas Inquebrantables de Identidad Visual (Base InvoKation)

Toda carta generada debe cumplir con la dirección artística principal del proyecto:

* **Estilo:** Ilustración premium para TCG de fantasía épica con sensibilidad anime (**anime-painterly**).
  * *Sí:* Line art fino o parcialmente integrado, contornos selectivos, sombras profundas y modeladas, transiciones de luz suaves, texturas pictóricas sutiles, volumen 3D.
  * *No:* Cel shading plano tipo captura de anime, hiperrealismo fotográfico, ni estética genérica de IA.
* **Personajes:** Anatomía anime estilizada pero creíble; rostro limpio y expresivo; ojos detallados (no exageradamente grandes); cabello en grandes masas y mechones intencionales; manos coherentes; silueta inmediatamente reconocible; ropa/armadura elaborada pero estructuralmente comprensible.
* **Iluminación Causal:** Cada escena debe tener una fuente de luz principal clara (sol, luna, magia, fuego, artefacto, etc.). Las sombras, reflejos y luces secundarias deben derivar lógicamente de esa fuente. Nada brilla "porque sí".
* **Color Dirigido:** 1–2 colores dominantes + colores secundarios complementarios + pequeños acentos de alto contraste. Evitar que todos los colores tengan la misma intensidad.
* **Composición para TCG:** Jerarquía clara (`sujeto principal → acción/magia → entorno → elementos secundarios`), uso de diagonales, capas (`foreground / midground / background`) y espacio negativo controlado. Debe leerse bien reducida al tamaño de una carta.

---

## 2. Flujo de Trabajo para Crear un Nuevo Mazo

### Paso 1: Definir el Concepto y ADN del Mazo
Antes de generar imágenes, define junto al usuario (o a partir de su brief):
1. **Nombre del Mazo y Personaje(s) Principal(es).**
2. **Lore / ADN Narrativo:** Origen, motivación, código moral o conflicto (ej. en *Gladiadores*: *Gladiatori di Cuore* vs *Barbari*; en *Mago*: *Saggezza del Mago*, sabiduría antes que espectáculo).
3. **Paleta de Color Propia:** 1–2 tonos dominantes + acento característico.
4. **Fuentes de Luz Típicas:** Qué ilumina naturalmente sus escenas.
5. **Vestimenta, Armas y Entorno:** Materiales, siluetas y escenarios recurrentes.

### Paso 2: Documentar la Biblia Visual del Mazo
Crea un documento de referencia para el mazo (por ejemplo `Biblia_Visual_<NombreMazo>.md` o `.docx` en el workspace) siguiendo la estructura de las biblias existentes (`Biblia Mago.docx`, `Biblia Visual Amazonas.docx`, `Biblia_Visual_Gladiadores_InvoKation.docx`):
1. **Función y Principio Rector** (complementa a `1_ID VISUAL INVOKATION.docx`).
2. **ADN Narrativo y Arquetipos/Facciones**.
3. **Dirección Artística Específica** (actitud, lenguaje corporal, nivel de detalle).
4. **Paleta e Iluminación Causal**.
5. **Diseño de Personajes, Armas y Entorno**.

### Paso 3: Redactar Prompts para Nano Banana (`image-generator`)
Para cada carta del mazo, construye un prompt estructurado que combine la base InvoKation + la Biblia del Mazo + la escena concreta de la carta.

#### Plantilla de Prompt Base (usar con `image-generator`)
```text
Premium epic fantasy TCG card illustration, anime-painterly style (NOT flat cel-shading, NOT photorealistic). Selective fine lineart integrated into rich digital painting, modeled 3D shadows, subtle painterly textures.

Deck / Theme: [Nombre del Mazo y Principio Rector]
Subject: [Personaje/criatura: edad, rasgos, expresión, pose dinámica y narrativa, silueta clara, anatomía anime estilizada y creíble, manos coherentes, cabello en mechones intencionales].
Outfit & Gear: [Armadura/ropa estructuralmente comprensible, armas características, materiales creíbles].
Action / Magic: [Acción principal o efecto mágico/elemental integrado con la escena].
Environment: [Entorno en capas foreground / midground / background, profundidad atmosférica, espacio negativo controlado].
Lighting: Causal lighting from [fuente de luz principal], logical secondary reflections and shadows.
Color Palette: Dominant [1-2 colores dominantes], complementary [secundarios], high-contrast accents in [acento].
Composition: Dramatic diagonal / clear focal hierarchy readable at trading card size.
```

### Paso 4: Generar las Cartas con `image-generator`
1. Invoca el subagente `image-generator` pasando el prompt completo, indicando el nombre de la carta y pidiendo que guarde el resultado en una ruta organizada (ej. `mazos/<nombre-mazo>/<nombre-carta>.png`).
2. Revisa que la imagen generada cumpla con:
   * Legibilidad en tamaño carta.
   * Coherencia anatómica (manos, rostro, armas).
   * Iluminación causal y paleta dirigida del mazo.
3. Si una carta se desvía hacia cel-shading plano o hiperrealismo, ajusta el prompt reforzando `anime-painterly digital painting, selective lineart` y regenera.
