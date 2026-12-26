import type { LocaleCode } from '../i18n/index.js';
import type { AvatarId } from './avatars.js';

export type DialogueTiming = 'PRE_MATCH' | 'MID_MATCH' | 'POST_MATCH';

export interface DialogueLine {
  speakerId: AvatarId;
  side: 'left' | 'right';
  text: Record<LocaleCode, string>;
}

export interface DialogueScene {
  id: string;
  timing: DialogueTiming;
  stageLabel?: Record<LocaleCode, string>;
  lines: readonly DialogueLine[];
}

export const STORY_DIALOGUE_SCENES: Record<string, DialogueScene> = {
  station0_intro: {
    id: 'station0_intro',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · The Tree Sanctuary',
      es: 'Estación 0 · Santuario del Árbol',
      it: 'Stagione 0 · Santuario dell’Albero'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Searching outside means waiting for the perfect card to fall on its own. Invoking means shaping the step already in your hand — from Level 1 to the Eighth Level.',
          es: 'Buscar afuera es esperar que la carta perfecta caiga sola. Invocar es darle forma al paso que ya tienes en la mano: un Héroe Nivel 1 abre la puerta al 2… hasta el Octavo Nivel.',
          it: 'Cercare fuori significa aspettare che la carta perfetta cada da sola. Evocare è dare forma al passo che hai già in mano: dal Livello 1 fino all’Ottavo Livello.'
        }
      },
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'The Blue Die is your expansion; the Red Die does not come to stop you, but to give you structure. With an Aligner, chance stops ruling you and answers your direction.',
          es: 'El Dado Azul es tu expansión; el Dado Rojo no viene a frenarte, sino a darte estructura. Con un Alineador, el azar deja de mandarte y obedece a tu dirección.',
          it: 'Il Dado Blu è la tua espansione; il Dado Rosso non viene per fermarti, ma per darti struttura. Con un Allineatore, il caso smette di comandarti e segue la tua direzione.'
        }
      },
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'An isolated card is merely intention; a Sequence is a living dialogue. When your rival responds, the last action resolves first. Listen before striking.',
          es: 'Una carta aislada es solo intención; una secuencia es un diálogo vivo. Cuando el rival responde, la última acción resuelve primero. Escucha antes de golpear.',
          it: 'Una carta isolata è solo intenzione; una Sequenza è un dialogo vivo. Quando l’avversario risponde, l’ultima azione si risolve per prima. Ascolta prima di colpire.'
        }
      },
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Four paths, four directions. Every time you close a route on the Hero’s Map, you discover that the limit forces you to see a play that did not exist before.',
          es: 'Cuatro caminos, cuatro direcciones. Cada vez que cierras una ruta del Mapa, descubres que el límite te obliga a ver una jugada que antes no existía.',
          it: 'Quattro sentieri, quattro direzioni. Ogni volta che chiudi un percorso della Mappa, scopri che il limite ti spinge a vedere una mossa che prima non esisteva.'
        }
      }
    ]
  },

  station0_tut1: {
    id: 'station0_tut1',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 1: Columns & Victory',
      es: 'Estación 0 · Lección 1: Columnas y Victoria',
      it: 'Stagione 0 · Lezione 1: Colonne e Vittoria'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Searching outside means waiting for the perfect card to fall on its own. Invoking means shaping the step already in your hand — start with a Level 1 Hero, then ascend Level 2 toward the Eighth Level!',
          es: 'Buscar afuera es esperar que la carta perfecta caiga sola. Invocar es darle forma al paso que ya tienes en la mano: comienza con un Héroe Nivel 1 y asciende al Nivel 2… rumbo al Octavo Nivel.',
          it: 'Cercare fuori significa aspettare che la carta perfetta cada da sola. Evocare è dare forma al passo che hai già in mano: inizia da un Eroe Livello 1 e sali al Livello 2 verso l’Ottavo Livello!'
        }
      }
    ]
  },

  station0_tut2: {
    id: 'station0_tut2',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 2: Dice & Aligners',
      es: 'Estación 0 · Lección 2: Dados y Alineadores',
      it: 'Stagione 0 · Lezione 2: Dadi e Allineatori'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'The Blue Die is your expansion; the Red Die gives you structure. With an Aligner, chance stops commanding you and obeys your direction.',
          es: 'El Dado Azul es tu expansión; el Dado Rojo no viene a frenarte, sino a darte estructura. Con un Alineador, el azar deja de mandarte y obedece a tu dirección.',
          it: 'Il Dado Blu è la tua espansione; il Dado Rosso ti dà struttura. Con un Allineatore, il caso smette di comandarti e segue la tua direzione.'
        }
      }
    ]
  },

  station0_tut3: {
    id: 'station0_tut3',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 3: Power-ups & LIFO',
      es: 'Estación 0 · Lección 3: Potenciadores y Secuencias',
      it: 'Stagione 0 · Lezione 3: Potenziamenti e Sequenze'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'An isolated card is merely intention; a Sequence is a living dialogue. Place Power-ups in the Power Area — when someone responds, the last action resolves first.',
          es: 'Una carta aislada es solo intención; una secuencia es un diálogo vivo. Activa un Potenciador en el Área de Poder: cuando el rival responde, la última acción resuelve primero.',
          it: 'Una carta isolata è solo intenzione; una Sequenza è un dialogo vivo. Attiva un Potenziamento nell’Area Potere: quando l’avversario risponde, l’ultima azione si risolve per prima.'
        }
      }
    ]
  },

  station0_tut4: {
    id: 'station0_tut4',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: "Season 0 · Lesson 4: The Hero's Map",
      es: 'Estación 0 · Lección 4: El Mapa del Héroe',
      it: "Stagione 0 · Lezione 4: La Mappa dell'Eroe"
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Four paths, four directions: Warrior, Merchant, Herald, and Mage. Open your Hero’s Map and walk one of its routes to turn limits into opportunity.',
          es: 'Cuatro caminos, cuatro direcciones: Guerrero, Mercader, Heraldo y Mago. Abre tu Mapa del Héroe y recorre una ruta para convertir el límite en jugada.',
          it: "Quattro sentieri, quattro direzioni: Guerriero, Mercante, Araldo e Mago. Apri la Mappa dell'Eroe e attiva un percorso per trasformare il limite in vantaggio."
        }
      }
    ]
  },

  station0_tut5: {
    id: 'station0_tut5',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 5: Battle & Alpha Force',
      es: 'Temporada 0 · Lección 5: Batalla y Fuerza del Alfa',
      it: 'Stagione 0 · Lezione 5: Battaglia e Forza Alfa'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Only the Alpha Hero at the summit of a Column fights and defends. Empower your warrior before entering Battle so your strike topples the rival summit into the Ark.',
          es: 'Solo el Héroe Alfa en la cima de una Columna combate y defiende. Refuerza su Fuerza antes de entrar en Batalla para derribar la cima rival hacia el Arca.',
          it: 'Solo l’Eroe Alfa in cima alla Colonna combatte e difende. Potenzia la sua Forza prima della Battaglia per abbattere la vetta rivale nell’Arca.'
        }
      }
    ]
  },

  station0_tut6: {
    id: 'station0_tut6',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 6: Hero Skills by Zone',
      es: 'Temporada 0 · Lección 6: Habilidades por Zona',
      it: 'Stagione 0 · Lezione 6: Abilità per Zona'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'A Hero’s voice changes with where it stands: Hand, Arena, or Ark. Use utility skills freely, but never burn the last living rung of your climb to Level 8.',
          es: 'La voz de un Héroe cambia según dónde habita: Mano, Arena o Arca. Usa sus habilidades con sabiduría, sin sacrificar jamás el último eslabón vivo de tu escalera al Nivel 8.',
          it: 'La voce di un Eroe cambia a seconda di dove si trova: Mano, Arena o Arca. Usa le abilità senza mai sacrificare l’ultimo gradino vivo verso il Livello 8.'
        }
      }
    ]
  },

  station0_tut7: {
    id: 'station0_tut7',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 7: Discontinuous Columns',
      es: 'Temporada 0 · Lección 7: Columnas Discontinuas',
      it: 'Stagione 0 · Lezione 7: Colonne Discontinue'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'A tower missing an inner stone cannot hold its crown. Repair the gap in your Discontinuous Column first, and the path to the Eighth Level opens again.',
          es: 'Una columna a la que le falta una piedra interna no puede sostener su corona. Repara primero la brecha de tu Columna Discontinua y el ascenso al Nivel 8 volverá a abrirse.',
          it: 'Una colonna priva di una pietra interna non può reggere la corona. Ripara prima il vuoto della Colonna Discontinua per riaprire l’ascesa al Livello 8.'
        }
      }
    ]
  },

  station0_tut8: {
    id: 'station0_tut8',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 8: Ark Synergies & Heka',
      es: 'Temporada 0 · Lección 8: Sinergias del Arca y Heka',
      it: 'Stagione 0 · Lezione 8: Sinergie dell’Arca e Heka'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'To the Guardians of the Duat, the Ark is not an end — it is a second hand waiting to awaken. Call back what rests in the Ark to continue your ascent.',
          es: 'Para los Guardianes de la Duat, el Arca no es un final: es una segunda mano aguardando despertar. Convoca lo que reposa en tu Arca para continuar el ascenso.',
          it: 'Per i Guardiani della Duat, l’Arca non è la fine: è una seconda mano pronta a risvegliarsi. Richiama ciò che riposa nell’Arca per proseguire l’ascesa.'
        }
      }
    ]
  },

  station0_tut9: {
    id: 'station0_tut9',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 9: Divination & Declaration',
      es: 'Temporada 0 · Lección 9: Adivinación y Declaración',
      it: 'Stagione 0 · Lezione 9: Divinazione e Dichiarazione'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'True divination does not guess — it arranges the stars first. Reorder the top of your deck, declare the True Name on top, and draw your prophecy into reality.',
          es: 'La verdadera adivinación no adivina: primero ordena las estrellas. Reordena el tope de tu mazo, declara el Nombre que colocaste arriba y roba tu profecía.',
          it: 'La vera divinazione non tira a indovinare: prima ordina le stelle. Riordina la cima del mazzo, dichiara il Nome in vetta e pesca la tua profezia.'
        }
      }
    ]
  },

  station0_tut10: {
    id: 'station0_tut10',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 10: Counters & Temporary Command',
      es: 'Temporada 0 · Lección 10: Contadores y Comando Temporal',
      it: 'Stagione 0 · Lezione 10: Segnalini e Comando Temporaneo'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Neo tacticians build momentum counter by counter and bend the rival’s own Alpha to their side. Accumulate power and seize temporary command of the enemy vanguard.',
          es: 'La estrategia Neo acumula impulso contador a contador y doblega al propio Alfa enemigo. Carga tu centinela y toma el comando temporal de la vanguardia rival.',
          it: 'La strategia Neo accumula slancio segnalino dopo segnalino e piega l’Alfa nemico. Carica la sentinella e prendi il comando temporaneo dell’avanguardia rivale.'
        }
      }
    ]
  },

  station0_tut11: {
    id: 'station0_tut11',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 0 · Lesson 11: Tactical Patience & All-In',
      es: 'Temporada 0 · Lección 11: Paciencia Táctica y All-In',
      it: 'Stagione 0 · Lezione 11: Pazienza Tattica e All-In'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'In InvoKation you have no Life Points to lose on an empty Arena. Against a towering Level 5 Alpha, wasting wildcards for a fragile Level 1 only feeds defeat — hold your strength, wait for the right turn, and strike All-In!',
          es: 'En InvoKation no tienes Puntos de Vida que perder con la Arena vacía. Frente a un imponente Alfa Nivel 5, gastar tus comodines para dejar un Nivel 1 débil solo alimenta su golpe: aguanta, guarda recursos y lanza todo en el turno All-In.',
          it: 'In InvoKation non hai Punti Vita da perdere a campo vuoto. Contro un imponente Alfa Livello 5, sprecare risorse per un fragile Livello 1 nutre solo il nemico: attendi il turno giusto e colpisci All-In!'
        }
      }
    ]
  },

  station1_carl_pre: {
    id: 'station1_carl_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: "Season 1 · Carl's House",
      es: 'Estación 1 · Casa de Carl',
      it: 'Stagione 1 · Casa di Carl'
    },
    lines: [
      {
        speakerId: 'carl',
        side: 'right',
        text: {
          en: 'Welcome to our table. Unlike the honorless Barbari who fight only for cruelty, the Gladiatori di Cuore stand together — gladiators first, channeling beast traits like Lionheart when it matters most.',
          es: 'Bienvenido a nuestra mesa. A diferencia de los Barbari sin honor, los Gladiatori di Cuore pelean en hermandad: gladiadores primero, rasgo de bestia como Corazón de León después.',
          it: 'Benvenuto al nostro tavolo. A differenza dei Barbari senza onore, i Gladiatori di Cuore lottano uniti: gladiatori prima, tratti come Cuore di Leone poi.'
        }
      },
      {
        speakerId: 'carl',
        side: 'right',
        text: {
          en: 'InvoKation looks like a game of cards and dice… but it is a challenge against the challenger inside you. Let us shuffle beneath the gaze of Maia and Mars!',
          es: 'InvoKation parece un juego de cartas y dados… pero es un desafío contra el desafiante que llevas dentro. Barajemos bajo la mirada de Maia y Marte.',
          it: 'InvoKation sembra un gioco di carte e dadi… ma è una sfida contro lo sfidante che porti dentro. Mescoliamo sotto lo sguardo di Maia e Marte.'
        }
      }
    ]
  },

  station1_carl_post: {
    id: 'station1_carl_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: "Season 1 · Carl's House",
      es: 'Estación 1 · Casa de Carl',
      it: 'Stagione 1 · Casa di Carl'
    },
    lines: [
      {
        speakerId: 'carl',
        side: 'right',
        text: {
          en: 'Even a Gladiator of the Heart begins with a Chained Slave — the same brotherhood who quietly feed dungeon beasts and dream of setting them free. Once you know who you fight for, no wound in the Arena is in vain.',
          es: 'Incluso un Gladiador de Corazón empieza con un Esclavo Encadenado: la misma hermandad que alimenta en secreto a las bestias de la mazmorra y sueña con liberarlas.',
          it: 'Anche un Gladiatore di Cuore inizia con uno Schiavo Incatenato: la stessa fratellanza che nutre in segreto le bestie delle segrete sognando di liberarle.'
        }
      }
    ]
  },

  station1_renn_pre: {
    id: 'station1_renn_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: "Season 1 · Carl's House",
      es: 'Estación 1 · Casa de Carl',
      it: 'Stagione 1 · Casa di Carl'
    },
    lines: [
      {
        speakerId: 'renn',
        side: 'right',
        text: {
          en: 'Carl and I tested new builds while Luna and Sarah watched from across the room — I even cracked a three-card booster pack! Ready to face Mage’s Wisdom?',
          es: 'Estuvimos probando mazos mientras Luna y Sarah miraban desde la sala… ¡hasta abrí un mini-sobre de tres cartas! ¿Listo contra Sabiduría del Mago?',
          it: 'Io e Carl abbiamo provato nuove liste mentre Luna e Sarah guardavano… ho persino aperto una mini-bustina da tre carte! Pronto contro Saggezza del Mago?'
        }
      }
    ]
  },

  station1_renn_post: {
    id: 'station1_renn_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: "Season 1 · Carl's House",
      es: 'Estación 1 · Casa de Carl',
      it: 'Stagione 1 · Casa di Carl'
    },
    lines: [
      {
        speakerId: 'renn',
        side: 'right',
        text: {
          en: 'Great match! You earned Wizard packs too — Sarah says with instincts like yours, the Now or Never! qualifiers won’t know what hit them.',
          es: '¡Gran partida! También desbloqueaste sobres de Mago: Sarah dice que con tu lectura de juego darás pelea en el torneo Now or Never!.',
          it: 'Ottima partita! Hai sbloccato anche le bustine del Mago: Sarah dice che con il tuo istinto farai strada al torneo Now or Never!.'
        }
      }
    ]
  },

  station2_takeshi_pre: {
    id: 'station2_takeshi_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 2 · Now or Never! Tournament',
      es: 'Estación 2 · Torneo Now or Never!',
      it: 'Stagione 2 · Torneo Now or Never!'
    },
    lines: [
      {
        speakerId: 'takeshi',
        side: 'right',
        text: {
          en: 'Your hand betrays your haste before the dice even hit the table.',
          es: 'Tu mano revela tu prisa antes de arrojar los dados.',
          it: 'La tua mano rivela la tua fretta ancor prima di lanciare i dadi.'
        }
      }
    ]
  },

  station2_takeshi_post: {
    id: 'station2_takeshi_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 2 · Now or Never! Tournament',
      es: 'Estación 2 · Torneo Now or Never!',
      it: 'Stagione 2 · Torneo Now or Never!'
    },
    lines: [
      {
        speakerId: 'takeshi',
        side: 'right',
        text: {
          en: 'Serenity is not standing still; it is knowing when there is no need to strike.',
          es: 'Serenidad no es quedarse quieto; es saber cuándo no hace falta atacar.',
          it: 'Serenità non è restare fermi; è sapere quando non serve attaccare.'
        }
      }
    ]
  },

  station2_kefla_pre: {
    id: 'station2_kefla_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 2 · Now or Never! Tournament',
      es: 'Estación 2 · Torneo Now or Never!',
      it: 'Stagione 2 · Torneo Now or Never!'
    },
    lines: [
      {
        speakerId: 'kefla',
        side: 'right',
        text: {
          en: 'Our promotional cards set the tempo of this bracket.',
          es: 'Nuestras cartas promocionales fijan el ritmo.',
          it: 'Le nostre carte promozionali dettano il ritmo del torneo.'
        }
      }
    ]
  },

  station2_kefla_post: {
    id: 'station2_kefla_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 2 · Now or Never! Tournament',
      es: 'Estación 2 · Torneo Now or Never!',
      it: 'Stagione 2 · Torneo Now or Never!'
    },
    lines: [
      {
        speakerId: 'kefla',
        side: 'right',
        text: {
          en: 'A creative player outweighs the entire tournament budget.',
          es: 'Un jugador creativo pesa más que el presupuesto del torneo.',
          it: 'Un giocatore creativo pesa più dell’intero budget del torneo.'
        }
      }
    ]
  },

  station3_lara_pre: {
    id: 'station3_lara_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 3 · Grand Final',
      es: 'Estación 3 · Gran Final',
      it: 'Stagione 3 · Gran Finale'
    },
    lines: [
      {
        speakerId: 'lara',
        side: 'right',
        text: {
          en: 'A Toy Soldier? Even the smallest piece upholds the Order. Now let us see your conviction!',
          es: '¿Un Soldado de Juguete? Hasta la pieza más pequeña sostiene a la Orden.',
          it: 'Un Soldatino Giocattolo? Perfino il pezzo più piccolo sostiene l’Ordine.'
        }
      }
    ]
  },

  station3_lara_post: {
    id: 'station3_lara_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 3 · Grand Final',
      es: 'Estación 3 · Gran Final',
      it: 'Stagione 3 · Gran Finale'
    },
    lines: [
      {
        speakerId: 'lara',
        side: 'right',
        text: {
          en: 'You earned the right to seek Amazonica packs. Still, you have not seen everything I can do.',
          es: 'Ganaste el derecho a buscar sobres de Amazonas. Aún no has visto todo de mí.',
          it: 'Hai guadagnato il diritto di cercare le bustine delle Amazzoni. Ma non hai ancora visto tutto di me.'
        }
      }
    ]
  },

  station4_demian_pre: {
    id: 'station4_demian_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 4 · The Mirror',
      es: 'Estación 4 · El Espejo',
      it: 'Stagione 4 · Lo Specchio'
    },
    lines: [
      {
        speakerId: 'demian',
        side: 'right',
        text: {
          en: 'No cameras, no applause. If the board seals at Level 5, do you freeze or reinvent yourself?',
          es: 'Sin cámaras ni aplausos. Si el tablero se sella en Nivel 5, ¿te paralizas o te reinventas?',
          it: 'Niente telecamere né applausi. Se il campo si sigilla al Livello 5, ti paralizzi o ti reinventi?'
        }
      }
    ]
  },

  station4_demian_post: {
    id: 'station4_demian_post',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 4 · The Mirror',
      es: 'Estación 4 · El Espejo',
      it: 'Stagione 4 · Lo Specchio'
    },
    lines: [
      {
        speakerId: 'demian',
        side: 'right',
        text: {
          en: 'When you stop fearing your shadow, it becomes your ally.',
          es: 'Cuando dejas de temerle a tu sombra, se vuelve tu aliada.',
          it: 'Quando smetti di temere la tua ombra, diventa la tua alleata.'
        }
      }
    ]
  },

  station5_epilogue: {
    id: 'station5_epilogue',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 5 · The Fifth Season',
      es: 'Estación 5 · Floración del Árbol',
      it: 'Stagione 5 · Fioritura dell’Albero'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'When you walk all four paths without surrendering, the limit transforms into creation. The blossom opening today heralds the dawn of the Fifth Season.',
          es: 'Cuando recorres los cuatro caminos sin rendirte, el límite se transforma en creación. La flor que brota hoy anuncia el comienzo de la Quinta Estación.',
          it: 'Quando percorri tutti e quattro i sentieri senza arrenderti, il limite si trasforma in creazione. Il fiore che sboccia oggi annuncia l’inizio della Quinta Stagione.'
        }
      }
    ]
  },

  station5_carl_pre: {
    id: 'station5_carl_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 5 · When the Tree Blooms',
      es: 'Estación 5 · Floración del Árbol',
      it: 'Stagione 5 · Fioritura dell’Albero'
    },
    lines: [
      {
        speakerId: 'carl',
        side: 'right',
        text: {
          en: 'The Tree of the Fifth Season is blooming — and my Gladiator’s Heart evolved alongside it! Let us test these new cards with everything we learned.',
          es: 'El Árbol de la Quinta Estación está floreciendo… ¡y Corazón de Gladiador evolucionó con él! Probemos estas cartas nuevas con todo lo aprendido.',
          it: 'L’Albero della Quinta Stagione sta fiorendo… e Cuore di Gladiatore si è evoluto con lui! Mettiamo alla prova le nuove carte.'
        }
      }
    ]
  },

  station5_renn_pre: {
    id: 'station5_renn_pre',
    timing: 'PRE_MATCH',
    stageLabel: {
      en: 'Season 5 · When the Tree Blooms',
      es: 'Estación 5 · Floración del Árbol',
      it: 'Stagione 5 · Fioritura dell’Albero'
    },
    lines: [
      {
        speakerId: 'renn',
        side: 'right',
        text: {
          en: 'I added new booster discoveries to Mage’s Wisdom! Beneath the Fifth Season’s canopy, every Path shines brighter.',
          es: '¡Sumé descubrimientos de nuevos sobres a Sabiduría del Mago! Bajo la copa de la Quinta Estación, cada Camino brilla distinto.',
          it: 'Ho unito nuove scoperte da bustina a Saggezza del Mago! Sotto la chioma della Quinta Stagione ogni Sentiero splende di più.'
        }
      }
    ]
  },

  station5_end_lara: {
    id: 'station5_end_lara',
    timing: 'POST_MATCH',
    stageLabel: {
      en: 'Season 5 · Epilogue',
      es: 'Estación 5 · Epílogo',
      it: 'Stagione 5 · Epilogo'
    },
    lines: [
      {
        speakerId: 'tree_guardian',
        side: 'right',
        text: {
          en: 'Your journey through Book 1 completes the circle — yet every blossom carries the seed of another season.',
          es: 'Tu viaje por el Libro 1 cierra el círculo… pero cada flor guarda la semilla de una nueva estación.',
          it: 'Il tuo viaggio nel Libro 1 chiude il cerchio… ma ogni fiore custodisce il seme di una nuova stagione.'
        }
      },
      {
        speakerId: 'lara',
        side: 'left',
        text: {
          en: 'Well played, Challenger… but you have not seen anything yet from me. Keep training — Book 2 awaits.',
          es: 'Bien jugado, Desafiante… pero aún no has visto nada de mí. Sigue entrenando: el Libro 2 espera.',
          it: 'Ben giocato, Sfidante… ma non hai ancora visto niente di me. Continua ad allenarti: il Libro 2 ti attende.'
        }
      }
    ]
  }
};

const DECK_PRE_MATCH_SCENE_ID: Record<string, string> = {
  'gladiators-heart': 'station1_carl_pre',
  'mages-wisdom': 'station1_renn_pre',
  'takeshi-neo-blade': 'station2_takeshi_pre',
  'kefla-atlantean-tide': 'station2_kefla_pre',
  'amazonica-force': 'station3_lara_pre',
  'demian-crimson-pact': 'station4_demian_pre'
};

export function getDialogueSceneById(id: string): DialogueScene | null {
  return STORY_DIALOGUE_SCENES[id] ?? null;
}

export function getPreMatchDialogueForDeck(aiDeckId: string): DialogueScene | null {
  const sceneId = DECK_PRE_MATCH_SCENE_ID[aiDeckId];
  return sceneId ? getDialogueSceneById(sceneId) : null;
}
