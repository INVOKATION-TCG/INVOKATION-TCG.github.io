import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_CIVILIZATIONS,
  ALL_HERO_TYPES,
  type CardCategory,
  type CardDefinition,
  type Civilization,
  type DeckRecipe,
  type HeroType,
  type SkillZone
} from '../src/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');
const RAW_DATA_DIR = path.join(REPO_ROOT, 'data', 'raw');
const ASSETS_DIR = path.join(REPO_ROOT, 'assets');
const OUT_DIR = path.join(__dirname, '..', 'src', 'data');

/**
 * Representative Alpha card subset implemented with full effect handlers in Stage 1.
 */
export const ALPHA_IMPLEMENTED_CODES = new Set<string>([
  // Gladiator's Heart Heroes (Lv1..Lv8 playable chain + triggers)
  'GLHEIT0008', // Chained Slave (Lv1, 8F, Vanilla)
  'GLHEIT0009', // Lion Cub (Lv1, 9F, Vanilla)
  'GLHEIT0010', // Dungeon Serpent (Lv1, 3F, Arena: destroy attacker on fall)
  'GLHEIT0006', // Captive Beasts (Lv2, 19F, Vanilla)
  'GLHEIT0007', // Short Sword Recruit (Lv2, 13F, Arena: draw 1 on fall)
  'GLHEIT0030', // Gladiator Lacertus (Lv2, 10F, Arena: send to Ark on opp invoke to destroy)
  'GLHEIT0005', // The Gladiator and the Tiger (Lv3, 24F, Vanilla)
  'GLHEIT0029', // Gladiator Raptus (Lv3, 20F, Arena: halve an Alpha Force)
  'GLHEIT0022', // Herald of Ego (Lv4, 0F, Arena: invoke from Ark +8F WHILE_ALPHA)
  'GLHEIT0027', // Gladiator Makarunga (Lv5, 43F, Arena: invoke Roman Beast/Warrior on defeat)
  'GLHEIT0001', // Gladiator Lionheart (Lv6, 56F, Arena: align Blue Die ±4)
  'GLHEIT0026', // Gladiator Ursarius (Lv7, 64F, Hand: discard to double Alphas' Force)
  'GLHEIT0024', // Gladiator Magnus Ippolito (Lv8, 76F, Hand: shuffle 2 Gladiators, draw 3)
  // Mage's Wisdom Heroes (Lv1..Lv8 playable chain + triggers + Ownership vs Command)
  'MAWIEN0005', // Wandering Mage (Lv1, 6F, Vanilla)
  'MAWIEN0006', // Fairy of the Glade (Lv1, 7F, Vanilla)
  'MAWIEN0007', // Mage of the Veiled Path (Lv2, 18F, Vanilla)
  'MAWIEN0008', // Keeper of the Sacred Oak (Lv2, 16F, Vanilla)
  'MAWIEN0009', // Fairy of the Still Spring (Lv3, 26F, Vanilla)
  'MAWIEN0001', // Apprentice Mage (Lv3, 22F, Hand: add Lv1 Celtic Hero + align ±1)
  'MAWIEN0021', // Herald of Light (Lv3, 0F, Arena: invoke from Ark, total no-attack restriction)
  'MAWIEN0011', // Druid of the Mist (Lv4, 38F, Vanilla)
  'MAWIEN0022', // Herald of Peace (Lv5, 0F, Arena: invoke from Challenger's Ark!)
  'MAWIEN0012', // Sage of the Ancient Runes (Lv6, 57F, Vanilla)
  'MAWIEN0023', // Herald of Chaos (Lv7, 0F, Arena: add 2 Heroes from Ark to each hand)
  'MAWIEN0013', // Druid of the Ancestral Forest (Lv8, 80F, Vanilla)
  // Power-ups
  'GLHEIT0002', // Gladiator's Frusta (Permanent: +5F and 2 attacks)
  'GLHEIT0034', // Gladiator's Manica (Permanent: 1/turn cannot fall; on Ark draw 1 discard 1)
  'GLHEIT0020', // Not a Chance (Non-permanent: negate & destroy Arena card; total no-Invoke)
  'MAWIEN0030', // Veto Power (Non-permanent: negate Power-up/Aligner underneath)
  'MAWIEN0025', // Merchant of Corinth (Non-permanent: add Lv1 Hero from deck)
  'MAWIEN0029', // Merchant of Manching (Non-permanent: draw 2, Challenger draws 1)
  'MAWIEN0020', // Harnessing Chance (Permanent: if all Alphas no-Skill, opp cannot attack)
  // Aligners
  'MAWIEN0031', // Unicorn's Gift (Change a red die to 1)
  'MAWIIT0036', // Between Two Rivers (Align a die ±2)
  'MAWIEN0032', // Trident of Alignment (Discard 1, align a die ±3)
  'GLHEIT0018', // Flipped Destiny (Flip red and blue dice)
  // Map
  'MAWIEN0035', // The Hero's Map
  // Stage 2 Heroes
  'GLHEIT0011', // Dweller of the Depths
  'GLHEIT0023', // Herald of Destiny
  'GLHEIT0025', // Gladiator Fiamma Rudis
  'GLHEIT0028', // Gladiator Adarma
  'MAWIEN0014', // Keeper of the Triskelion
  // Stage 2 Power-ups
  'GLHEIT0003', // Gladiator's Net
  'GLHEIT0004', // Gladiator's Resilience
  'GLHEIT0032', // Natural Selection
  'GLHEIT0035', // Gladiator's Pugio
  'GLHEIT0036', // Gladiator's Sica
  'GLHEIT0037', // Parma Shield
  'GLHEIT0038', // Merchant of Acalan
  'MAWIEN0002', // Chaos Spellbook
  'MAWIEN0015', // Mage's Word
  'MAWIEN0016', // Mist of Chaos
  'MAWIEN0017', // Hero's Oracle
  'MAWIEN0018', // Combat Magic
  'MAWIEN0019', // Energy in Motion
  'MAWIEN0024', // Merchant's Magic
  'MAWIEN0026', // Merchant of Karkamis
  'MAWIEN0027', // Merchant of the Rubicon
  'MAWIEN0028', // Merchant of Ostia
  // Stage 2 Aligners
  'GLHEIT0014', // Double-Edged Spear
  'MAWIEN0033', // The Paths of Destiny
  'MAWIEN0034', // Magic of the Result
  // Deck 3: Amazonica Force (Heroes)
  'AMFOIT0001', // Aurea Amazonica Archer
  'AMFOIT0002', // Little Amazonica
  'AMFOIT0003', // Young Amazonica
  'AMFOIT0004', // Amazonica Trainer
  'AMFOIT0005', // Newborn Amazonica Guardian
  'AMFOIT0006', // Amazonica Ice Master
  'AMFOIT0007', // Amazonica Fire Master
  'AMFOIT0010', // Toy Soldier
  'AMFOIT0013', // Toy Colonel
  'AMFOIT0021', // Herald of Miracle
  'AMFOIT0022', // Herald of Battle
  'AMFOIT0023', // Herald of Abundance
  'AMFOIT0024', // Toy Sergeant
  'AMFOIT0032', // Dancing Amazonica
  // Deck 3: Amazonica Force (Power-ups)
  'AMFOIT0008', // Amazonica Order
  'AMFOIT0009', // Amazonica War Cry
  'AMFOIT0014', // Amazonica Shield
  'AMFOIT0015', // Amazonica Spear
  'AMFOIT0016', // Return from the Afterlife
  'AMFOIT0018', // Merchant of Alexandria
  'AMFOIT0025', // Matriarchal Call
  'AMFOIT0026', // Amazonica Instinct
  // Deck 3: Amazonica Force (Aligners)
  'AMFOIT0031', // Amazonica Will
  // Deck 4: Takeshi - Neo-Tokyo Blade
  'TAKENE0001', 'TAKENE0002', 'TAKENE0003', 'TAKENE0004', 'TAKENE0005',
  'TAKENE0006', 'TAKENE0007', 'TAKENE0008', 'TAKENE0009', 'TAKENE0010',
  'TAKENE0011', 'TAKENE0012', 'TAKENE0013', 'TAKENE0014', 'TAKENE0015',
  'TAKENE0016', 'TAKENE0017', 'TAKENE0018', 'TAKENE0019', 'TAKENE0020', 'TAKENE0021', 'TAKENE0022',
  // Deck 5: Kefla - Atlantean Tide
  'KEFLAT0001', 'KEFLAT0002', 'KEFLAT0003', 'KEFLAT0004', 'KEFLAT0005',
  'KEFLAT0006', 'KEFLAT0007', 'KEFLAT0008', 'KEFLAT0009', 'KEFLAT0010',
  'KEFLAT0011', 'KEFLAT0012', 'KEFLAT0013', 'KEFLAT0014', 'KEFLAT0015',
  'KEFLAT0016', 'KEFLAT0017', 'KEFLAT0018', 'KEFLAT0019', 'KEFLAT0020', 'KEFLAT0021', 'KEFLAT0022',
  // Deck 6: Demian - Crimson Pact
  'DEMICR0001', 'DEMICR0002', 'DEMICR0003', 'DEMICR0004', 'DEMICR0005',
  'DEMICR0006', 'DEMICR0007', 'DEMICR0008', 'DEMICR0009', 'DEMICR0010',
  'DEMICR0011', 'DEMICR0012', 'DEMICR0013', 'DEMICR0014', 'DEMICR0015',
  'DEMICR0016', 'DEMICR0017', 'DEMICR0018', 'DEMICR0019', 'DEMICR0020', 'DEMICR0021', 'DEMICR0022',
  'DEMICR0023', 'DEMICR0024'
]);

function parseCsvRows(content: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      currentRow.push(currentField);
      if (currentRow.some((f) => f.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.trim().length > 0)) {
      rows.push(currentRow);
    }
  }

  const headers = rows[0]!.map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = (cols[idx] ?? '').trim();
    });
    return record;
  });
}

function collectArtworkFiles(): Set<string> {
  const found = new Set<string>();
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const lower = entry.name.toLowerCase();
        if (lower.endsWith('.webp') || lower.endsWith('.png')) found.add(entry.name);
      }
    }
  };
  walk(ASSETS_DIR);
  return found;
}

function resolveArtwork(code: string, availableFiles: Set<string>): string {
  const candidates = [`${code}.webp`, `${code}.png`];
  if (code.startsWith('MAWIEN')) {
    candidates.push(`MAWIIT${code.slice(6)}.webp`, `MAWIIT${code.slice(6)}.png`);
  }
  for (const candidate of candidates) {
    if (availableFiles.has(candidate)) return candidate;
  }
  return `${code}.webp`;
}

const VALID_HERO_TYPES = new Set<string>(ALL_HERO_TYPES);
const VALID_CIVILIZATIONS = new Set<string>(ALL_CIVILIZATIONS);

function normalizeHeroType(raw: string): HeroType | null {
  if (!raw || raw === 'N/A') return null;
  const match = /\(([A-Z]{3})\)/.exec(raw);
  let code = match ? match[1]! : raw.trim().toUpperCase();
  if (!VALID_HERO_TYPES.has(code)) {
    const lower = raw.toLowerCase();
    if (lower.includes('herald') || lower.includes('heerald')) code = 'HRA';
  }
  if (!VALID_HERO_TYPES.has(code)) {
    throw new Error(`Unknown HeroType in CSV: "${raw}"`);
  }
  return code as HeroType;
}

function normalizeCivilization(raw: string): Civilization | null {
  if (!raw || raw === 'N/A') return null;
  const match = /\(([A-Z]{3,4})\)/.exec(raw);
  let code = match ? match[1]! : raw.trim().toUpperCase();
  if (!VALID_CIVILIZATIONS.has(code) && raw.toLowerCase().includes('animalia')) {
    code = 'ANI';
  }
  if (!VALID_CIVILIZATIONS.has(code)) {
    throw new Error(`Unknown Civilization in CSV: "${raw}"`);
  }
  return code as Civilization;
}

function normalizeCategory(raw: string): CardCategory {
  const lower = raw.toLowerCase();
  if (lower === 'hero') return 'HERO';
  if (lower === 'power-up') return 'POWER_UP';
  if (lower === 'aligner') return 'ALIGNER';
  return 'MAP';
}

function parseSkillZone(text: string, hasSkill: boolean): SkillZone | null {
  if (!hasSkill) return null;
  const lower = text.trim().toLowerCase();
  if (lower.startsWith('hand:')) return 'HAND';
  if (lower.startsWith('arena:')) return 'ARENA';
  if (lower.startsWith('ark:')) return 'ARK';
  return 'ARENA';
}

function main() {
  const availablePngs = collectArtworkFiles();
  const csvFiles = [
    { id: 'gladiators-heart', name: "Gladiator's Heart", file: 'Cards atributes.xlsx - Gladiators Heart.csv' },
    { id: 'mages-wisdom', name: "Mage's Wisdom", file: 'Cards atributes.xlsx - Mages Wisdom.csv' },
    { id: 'amazonica-force', name: 'Amazonica Force', file: 'Cards atributes.xlsx - Amazonica Force.csv' },
    { id: 'takeshi-neo-blade', name: 'Silent Mirror', file: 'Cards atributes.xlsx - School of the Silent Mirror.csv' },
    { id: 'kefla-atlantean-tide', name: 'Corporate Strategy', file: 'Cards atributes.xlsx - The Strategy - Corporate Tech.csv' },
    { id: 'demian-crimson-pact', name: 'Guardians of the Duat', file: 'Cards atributes.xlsx - Guardians of the Duat & Heka.csv' }
  ];

  const cardMap = new Map<string, CardDefinition>();
  const officialDecks: DeckRecipe[] = [];

  for (const source of csvFiles) {
    const csvPath = path.join(RAW_DATA_DIR, source.file);
    const content = fs.readFileSync(csvPath, 'utf-8');
    const rows = parseCsvRows(content);
    const deckCards: Array<{ code: string; quantity: number }> = [];

    for (const row of rows) {
      const code = row['Code']!;
      const category = normalizeCategory(row['Category']!);
      const rawType = row['Type'] ?? '';
      const hasSkill = (row['Hero Skill?'] ?? '').toUpperCase() === 'YES';
      const level = row['Level'] && row['Level'] !== 'N/A' ? Number(row['Level']) : null;
      const force = row['Force'] && row['Force'] !== 'N/A' ? Number(row['Force']) : null;
      const text = row['ENG text'] ?? '';

      const def: CardDefinition = {
        code,
        name: row['Name']!,
        category,
        text,
        artworkFile: resolveArtwork(code, availablePngs),
        level,
        force,
        heroType: category === 'HERO' ? normalizeHeroType(rawType) : null,
        civilization: category === 'HERO' ? normalizeCivilization(row['Civilization'] ?? '') : null,
        hasSkill: category === 'HERO' ? hasSkill : false,
        skillZone: category === 'HERO' ? parseSkillZone(text, hasSkill) : null,
        isPermanent: category === 'POWER_UP' && rawType.toLowerCase() === 'permanent',
        alphaImplemented: ALPHA_IMPLEMENTED_CODES.has(code)
      };

      if (!cardMap.has(code)) {
        cardMap.set(code, def);
      }

      if (category !== 'MAP') {
        deckCards.push({ code, quantity: Number(row['Quantity'] ?? '1') });
      }
    }

    officialDecks.push({
      id: source.id,
      name: source.name,
      cards: deckCards
    });
  }

  for (const deck of officialDecks) {
    const total = deck.cards.reduce((sum, c) => sum + c.quantity, 0);
    if (total < 38 || total > 55) {
      throw new Error(`Invalid deck size for ${deck.id}: ${total}`);
    }
    for (const entry of deck.cards) {
      if (entry.quantity > 3) throw new Error(`Exceeds 3 copies: ${deck.id} -> ${entry.code}`);
      if (!cardMap.has(entry.code)) throw new Error(`Unknown code: ${entry.code}`);
    }
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cardsOut = Array.from(cardMap.values()).sort((a, b) => a.code.localeCompare(b.code));
  fs.writeFileSync(path.join(OUT_DIR, 'cards.json'), JSON.stringify(cardsOut, null, 2) + '\n', 'utf-8');
  fs.writeFileSync(
    path.join(OUT_DIR, 'decks.json'),
    JSON.stringify(officialDecks, null, 2) + '\n',
    'utf-8'
  );

  console.log(
    `Generated ${cardsOut.length} unique cards (${cardsOut.filter((c) => c.alphaImplemented).length} implemented) and ${officialDecks.length} deck recipes.`
  );
}

main();
