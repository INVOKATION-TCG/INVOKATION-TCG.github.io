import type { LocaleCode } from '../i18n/index.js';
import type { AiActionCalloutKind } from '../state/types.js';
import type { AvatarId } from './avatars.js';

type AiSpeakerId = Extract<
  AvatarId,
  'tree_guardian' | 'carl' | 'renn' | 'takeshi' | 'kefla' | 'lara' | 'demian'
>;

type LocalizedLine = Record<LocaleCode, string>;
type CharacterSpeechTable = Record<AiActionCalloutKind, LocalizedLine>;

const AI_SPEECH_LINES: Record<AiSpeakerId, CharacterSpeechTable> = {
  tree_guardian: {
    INVOKE: {
      en: 'Each step opens the next.',
      es: 'Cada paso abre el siguiente.',
      it: 'Ogni passo apre il successivo.'
    },
    DICE: {
      en: 'Order your own fortune.',
      es: 'Ordena tu propio azar.',
      it: 'Ordina il tuo stesso destino.'
    },
    MAP: {
      en: 'The Tree answers your direction.',
      es: 'El Árbol responde a tu dirección.',
      it: "L'Albero risponde alla tua direzione."
    },
    POWER: {
      en: 'Listen to the Sequence before you answer.',
      es: 'Escucha la secuencia antes de responder.',
      it: 'Ascolta la Sequenza prima di rispondere.'
    },
    SKILL: {
      en: 'Listen to the Sequence before you answer.',
      es: 'Escucha la secuencia antes de responder.',
      it: 'Ascolta la Sequenza prima di rispondere.'
    },
    ATTACK: {
      en: 'The Eighth Level calls!',
      es: '¡El Octavo Nivel llama!',
      it: "L'Ottavo Livello chiama!"
    },
    OTHER: {
      en: "Let us see how you order your path.",
      es: 'Veamos cómo ordenas tu camino.',
      it: 'Vediamo come ordini il tuo cammino.'
    }
  },
  carl: {
    INVOKE: {
      en: 'Forward, comrade!',
      es: '¡Adelante, compañero!',
      it: 'Avanti, compagno!'
    },
    DICE: {
      en: 'Let us set the route!',
      es: 'Ajustemos la ruta.',
      it: 'Correggiamo la rotta.'
    },
    MAP: {
      en: 'Let us find strength along the Paths!',
      es: 'Busquemos apoyo en los Caminos.',
      it: 'Cerchiamo sostegno nei Sentieri.'
    },
    POWER: {
      en: 'With an unyielding heart!',
      es: '¡Con el corazón firme!',
      it: 'Con cuore saldo!'
    },
    SKILL: {
      en: 'With an unyielding heart!',
      es: '¡Con el corazón firme!',
      it: 'Con cuore saldo!'
    },
    ATTACK: {
      en: 'One step closer to the summit!',
      es: '¡A un paso de la cima!',
      it: 'A un passo dalla vetta!'
    },
    OTHER: {
      en: "Let's test our mettle in the Arena!",
      es: '¡Vamos a darlo todo en la Arena!',
      it: "Mettiamoci alla prova nell'Arena!"
    }
  },
  renn: {
    INVOKE: {
      en: 'Check out this combo!',
      es: '¡Mira este combo!',
      it: 'Guarda questa combo!'
    },
    DICE: {
      en: 'Aligning the dice!',
      es: '¡Alineando los dados!',
      it: 'Allineando i dadi!'
    },
    MAP: {
      en: "I'm following a Path on the Map!",
      es: '¡Sigo una Vía del Mapa!',
      it: 'Seguo una Via della Mappa!'
    },
    POWER: {
      en: 'I respond in sequence!',
      es: '¡Respondo en Secuencia!',
      it: 'Rispondo in sequenza!'
    },
    SKILL: {
      en: 'I respond in sequence!',
      es: '¡Respondo en Secuencia!',
      it: 'Rispondo in sequenza!'
    },
    ATTACK: {
      en: 'Here comes the best part!',
      es: '¡Ahora viene lo mejor!',
      it: 'Ora arriva il bello!'
    },
    OTHER: {
      en: "Let's see what our decks draw today!",
      es: '¡Veamos qué sale de nuestros mazos hoy!',
      it: 'Vediamo cosa pescano i nostri mazzi oggi!'
    }
  },
  takeshi: {
    INVOKE: {
      en: 'A serene move.',
      es: 'Un movimiento sereno.',
      it: 'Una mossa serena.'
    },
    DICE: {
      en: 'Balance commands the roll.',
      es: 'El equilibrio manda.',
      it: "L'equilibrio comanda."
    },
    MAP: {
      en: 'I walk without forcing the water.',
      es: 'Camino sin forzar el agua.',
      it: "Cammino senza forzare l'acqua."
    },
    POWER: {
      en: 'Your own strength returns to you.',
      es: 'Tu propia fuerza regresa a ti.',
      it: 'La tua stessa forza torna da te.'
    },
    SKILL: {
      en: 'Your own strength returns to you.',
      es: 'Tu propia fuerza regresa a ti.',
      it: 'La tua stessa forza torna da te.'
    },
    ATTACK: {
      en: 'The mirror is complete.',
      es: 'El espejo está completo.',
      it: 'Lo specchio è completo.'
    },
    OTHER: {
      en: 'Breathe. Haste betrays your play.',
      es: 'Respira. La prisa revela tu jugada.',
      it: 'Respira. La fretta rivela la tua mossa.'
    }
  },
  kefla: {
    INVOKE: {
      en: 'Right on exact calculation.',
      es: 'Según el cálculo exacto.',
      it: 'Secondo il calcolo esatto.'
    },
    DICE: {
      en: 'Adjusting variables.',
      es: 'Corrigiendo variables.',
      it: 'Correggendo le variabili.'
    },
    MAP: {
      en: 'Optimizing deck assets.',
      es: 'Optimizando recursos del mazo.',
      it: 'Ottimizzando le risorse del mazzo.'
    },
    POWER: {
      en: 'Countermeasure executed.',
      es: 'Contramedida ejecutada.',
      it: 'Contromisura eseguita.'
    },
    SKILL: {
      en: 'Countermeasure executed.',
      es: 'Contramedida ejecutada.',
      it: 'Contromisura eseguita.'
    },
    ATTACK: {
      en: 'Statistically assured strike.',
      es: 'Victoria estadísticamente segura.',
      it: 'Colpo statisticamente certo.'
    },
    OTHER: {
      en: 'Probabilities calculated. Proceeding.',
      es: 'Probabilidades calculadas. Procediendo.',
      it: 'Probabilità calcolate. Procedo.'
    }
  },
  lara: {
    INVOKE: {
      en: 'The Order advances!',
      es: '¡La Orden avanza!',
      it: "L'Ordine avanza!"
    },
    DICE: {
      en: 'Every piece counts!',
      es: '¡Cada pieza cuenta!',
      it: 'Ogni pedina conta!'
    },
    MAP: {
      en: 'Nature clears the path!',
      es: '¡La naturaleza abre paso!',
      it: 'La natura apre la strada!'
    },
    POWER: {
      en: 'Golden Tide, answer the call!',
      es: '¡Marea Dorada, responde!',
      it: 'Marea Dorata, rispondi!'
    },
    SKILL: {
      en: 'Golden Tide, answer the call!',
      es: '¡Marea Dorada, responde!',
      it: 'Marea Dorata, rispondi!'
    },
    ATTACK: {
      en: 'This is what defines a champion!',
      es: '¡Esto define a una campeona!',
      it: 'Questo definisce una campionessa!'
    },
    OTHER: {
      en: "Ideas without conviction don't win tournaments. I'll prove it to you!",
      es: 'Las ideas sin convicción no ganan torneos. ¡Te lo voy a demostrar!',
      it: 'Le idee senza convinzione non vincono i tornei. Te lo dimostrerò!'
    }
  },
  demian: {
    INVOKE: {
      en: 'From the living shadow.',
      es: 'Desde la sombra viva.',
      it: "Dall'ombra vivente."
    },
    DICE: {
      en: 'The mirror shifts the course.',
      es: 'El espejo cambia el rumbo.',
      it: 'Lo specchio cambia la rotta.'
    },
    MAP: {
      en: 'Ancient memory awakens.',
      es: 'La memoria antigua despierta.',
      it: 'La memoria antica si risveglia.'
    },
    POWER: {
      en: 'Your weight upon the scales.',
      es: 'Tu peso en la balanza.',
      it: 'Il tuo peso sulla bilancia.'
    },
    SKILL: {
      en: 'Your weight upon the scales.',
      es: 'Tu peso en la balanza.',
      it: 'Il tuo peso sulla bilancia.'
    },
    ATTACK: {
      en: 'Time to cross the threshold.',
      es: 'Hora de cruzar el umbral.',
      it: 'Ora di varcare la soglia.'
    },
    OTHER: {
      en: 'No cameras, no crowd. Only your Name and shadow.',
      es: 'Sin cámaras ni público. Solo tu Nombre y tu sombra.',
      it: 'Niente telecamere né pubblico. Solo il tuo Nome e la tua ombra.'
    }
  }
};

function isAiSpeakerId(id: string): id is AiSpeakerId {
  return id in AI_SPEECH_LINES;
}

/** Returns a short localized in-character tactical line for the active AI opponent. */
export function getAiSpeechQuip(
  avatarId: string,
  kind: AiActionCalloutKind,
  locale: LocaleCode
): string {
  const speakerId: AiSpeakerId = isAiSpeakerId(avatarId) ? avatarId : 'renn';
  return AI_SPEECH_LINES[speakerId][kind][locale];
}
