import type { LocaleCode } from '../i18n/index.js';

export type AvatarId =
  | 'starter_1m'
  | 'starter_2f'
  | 'starter_3b'
  | 'starter_4w'
  | 'starter_5h'
  | 'carl'
  | 'renn'
  | 'takeshi'
  | 'kefla'
  | 'lara'
  | 'demian'
  | 'tree_guardian';

export interface AvatarDefinition {
  id: AvatarId;
  squareFile: string;
  portraitFile: string;
  name: Record<LocaleCode, string>;
  bio: Record<LocaleCode, string>;
}

export const AVATAR_CATALOG: readonly AvatarDefinition[] = [
  {
    id: 'starter_1m',
    squareFile: 'starter_1m.webp',
    portraitFile: 'starter_1m-full.webp',
    name: {
      en: 'Ignis Initiate',
      es: 'Iniciado del Fuego',
      it: 'Iniziato del Fuoco'
    },
    bio: {
      en: 'A bold young challenger guided by the Warrior path, eager to carve their own legend from the first invocation.',
      es: 'Un joven desafiante guiado por la Senda del Guerrero, decidido a forjar su propia leyenda desde la primera invocación.',
      it: 'Un giovane sfidante guidato dal Sentiero del Guerriero, deciso a forgiare la propria leggenda fin dalla prima evocazione.'
    }
  },
  {
    id: 'starter_2f',
    squareFile: 'starter_2f.webp',
    portraitFile: 'starter_2f-full.webp',
    name: {
      en: 'Verdant Seeker',
      es: 'Buscadora del Claro',
      it: 'Cercatrice del Bosco'
    },
    bio: {
      en: 'Attuned to the whispers of the Fifth Season, she reads shifting probabilities across every dice roll and column.',
      es: 'En sintonía con los susurros de la Quinta Estación, lee las probabilidades cambiantes en cada tirada y columna.',
      it: 'In sintonia con i sussurri della Quinta Stagione, legge le probabilità mutevoli di ogni tiro e colonna.'
    }
  },
  {
    id: 'starter_3b',
    squareFile: 'starter_3b.webp',
    portraitFile: 'starter_3b-full.webp',
    name: {
      en: 'Chrono Apprentice',
      es: 'Aprendiz del Tiempo',
      it: 'Apprendista del Tempo'
    },
    bio: {
      en: 'A quick-witted apprentice who treats every sequence as a puzzle waiting to be unlocked in reverse order.',
      es: 'Un aprendiz ingenioso que trata cada secuencia como un acertijo listo para resolverse en orden inverso.',
      it: 'Un apprendista brillante che affronta ogni sequenza come un enigma da risolvere in ordine inverso.'
    }
  },
  {
    id: 'starter_4w',
    squareFile: 'starter_4w.webp',
    portraitFile: 'starter_4w-full.webp',
    name: {
      en: 'Silver Herald',
      es: 'Heralda Plateada',
      it: 'Aralda d\'Argento'
    },
    bio: {
      en: 'Calm under pressure, she relies on patience and timely responses to turn defensive walls into decisive comebacks.',
      es: 'Serena bajo presión, confía en la paciencia y las respuestas oportunas para convertir su defensa en remontada.',
      it: 'Calma sotto pressione, si affida a pazienza e risposte puntuali per trasformare la difesa in rimonta.'
    }
  },
  {
    id: 'starter_5h',
    squareFile: 'starter_5h.webp',
    portraitFile: 'starter_5h-full.webp',
    name: {
      en: 'Dawn Wanderer',
      es: 'Viajero del Alba',
      it: 'Viandante dell\'Alba'
    },
    bio: {
      en: 'A traveler arriving at the Tree Sanctuary carrying an untested deck and an unshakable curiosity for Heka.',
      es: 'Un viajero recién llegado al Santuario del Árbol con un mazo por probar y una curiosidad inagotable por el Heka.',
      it: 'Un viandante giunto al Santuario dell\'Albero con un mazzo inesplorato e una curiosità instancabile.'
    }
  },
  {
    id: 'carl',
    squareFile: 'carl.webp',
    portraitFile: 'carl-full.webp',
    name: {
      en: 'Carl',
      es: 'Carl',
      it: 'Carl'
    },
    bio: {
      en: 'Commander of Gladiator\'s Heart. Relentless in the Arena, he climbs through disciplined Roman columns and fearless combat.',
      es: 'Portador de Corazón de Gladiador. Implacable en la Arena, avanza con columnas romanas disciplinadas y combate frontal.',
      it: 'Portatore di Cuore di Gladiatore. Implacabile nell\'Arena, avanza con colonne romane disciplinate e duelli leali.'
    }
  },
  {
    id: 'renn',
    squareFile: 'renn.webp',
    portraitFile: 'renn-full.webp',
    name: {
      en: 'Renn',
      es: 'Renn',
      it: 'Renn'
    },
    bio: {
      en: 'Scholar of Mage\'s Wisdom. A thoughtful tactician who bends dice fate, counters key spells, and commands the Ark.',
      es: 'Erudito de Sabiduría del Mago. Un estratega sereno que altera el destino de los dados y domina el Arca.',
      it: 'Studioso di Saggezza del Mago. Uno stratega riflessivo che piega il destino dei dadi e padroneggia l\'Arca.'
    }
  },
  {
    id: 'takeshi',
    squareFile: 'takeshi.webp',
    portraitFile: 'takeshi-full.webp',
    name: {
      en: 'Takeshi',
      es: 'Takeshi',
      it: 'Takeshi'
    },
    bio: {
      en: 'Grandmaster of the Silent Mirror. He turns an opponent\'s own strength against them through tempo, stillness, and Battle ambushes.',
      es: 'Gran Maestro del Espejo Silencioso. Usa la fuerza rival en su contra mediante serenidad, retornos y emboscadas en Batalla.',
      it: 'Gran Maestro dello Specchio Silenzioso. Ritorce la forza avversaria con quiete, ritorni in mano e imboscate in Battaglia.'
    }
  },
  {
    id: 'kefla',
    squareFile: 'kefla.webp',
    portraitFile: 'kefla-full.webp',
    name: {
      en: 'Kefla',
      es: 'Kefla',
      it: 'Kefla'
    },
    bio: {
      en: 'Architect of Corporate Strategy. Every turn is a calculated investment in counters, card economy, and precision lockdowns.',
      es: 'Arquitecta de Estrategia Corporativa. Cada turno es una inversión calculada en contadores, ventaja de mano y bloqueos.',
      it: 'Architetto di Strategia Aziendale. Ogni turno è un investimento calcolato tra segnalini, risorse e blocchi tattici.'
    }
  },
  {
    id: 'lara',
    squareFile: 'lara.webp',
    portraitFile: 'lara-full.webp',
    name: {
      en: 'Lara Costa',
      es: 'Lara Costa',
      it: 'Lara Costa'
    },
    bio: {
      en: 'Reigning Champion and leader of Amazonica Force. Swarms unyielding heroines to overwhelm challengers at the Now or Never! finals.',
      es: 'Campeona vigente y líder de Fuerza Amazónica. Despliega sinergias implacables en la gran final de Now or Never!.',
      it: 'Campionessa in carica e guida di Forza Amazzone. Travolge gli sfidanti con sinergie implacabili alle finali di Now or Never!.'
    }
  },
  {
    id: 'demian',
    squareFile: 'demian.webp',
    portraitFile: 'demian-full.webp',
    name: {
      en: 'Demian',
      es: 'Demian',
      it: 'Demian'
    },
    bio: {
      en: 'Wielder of Guardians of the Duat & Heka. Beneath the purple eclipse, he turns the Ark into an unstoppable engine of balance.',
      es: 'Portador de Guardianes de la Duat y Heka. Bajo el eclipse púrpura, transforma el Arca en un motor imparable de equilibrio.',
      it: 'Portatore di Guardiani della Duat e Heka. Sotto l\'eclissi viola, trasforma l\'Arca in un motore inarrestabile di equilibrio.'
    }
  },
  {
    id: 'tree_guardian',
    squareFile: 'tree_guardian.webp',
    portraitFile: 'tree_guardian-full.webp',
    name: {
      en: 'Tree Guardian',
      es: 'Guardián del Árbol',
      it: 'Guardiano dell\'Albero'
    },
    bio: {
      en: 'Ancient sentinel of the Fifth Season who welcomes initiates at Station 0 and reveals the true meaning of the Paths.',
      es: 'Centinela ancestral de la Quinta Estación que recibe a los iniciados en la Estación 0 y revela el sentido de las Sendas.',
      it: 'Antico custode della Quinta Stagione che accoglie gli iniziati alla Stazione 0 e svela il senso dei Sentieri.'
    }
  }
];

export const DEFAULT_PLAYER_AVATAR_ID: AvatarId = 'starter_1m';

export const ALL_AVATAR_IDS: readonly string[] = AVATAR_CATALOG.map((a) => a.id);

const AVATAR_BY_ID = new Map<string, AvatarDefinition>(AVATAR_CATALOG.map((a) => [a.id, a]));

export function getAvatarById(id: string): AvatarDefinition {
  return AVATAR_BY_ID.get(id) ?? AVATAR_CATALOG[0]!;
}

const DECK_TO_AI_AVATAR_ID: Record<string, AvatarId> = {
  'gladiators-heart': 'carl',
  'mages-wisdom': 'renn',
  'amazonica-force': 'lara',
  'takeshi-neo-blade': 'takeshi',
  'kefla-atlantean-tide': 'kefla',
  'demian-crimson-pact': 'demian'
};

export function getAiAvatarForDeck(deckId: string): AvatarDefinition {
  const mappedId = DECK_TO_AI_AVATAR_ID[deckId] ?? 'renn';
  return getAvatarById(mappedId);
}
