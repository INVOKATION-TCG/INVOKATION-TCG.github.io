import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  CardCategory,
  CardDefinition,
  Civilization,
  DeckRecipe,
  HeroType,
  SkillZone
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
  'MAWIEN0034' // Magic of the Result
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
      else if (entry.name.toLowerCase().endsWith('.png')) found.add(entry.name);
    }
  };
  walk(ASSETS_DIR);
  return found;
}

function resolveArtwork(code: string, availablePngs: Set<string>): string {
  const direct = `${code}.png`;
  if (availablePngs.has(direct)) return direct;
  if (code.startsWith('MAWIEN')) {
    const itAlias = `MAWIIT${code.slice(6)}.png`;
    if (availablePngs.has(itAlias)) return itAlias;
  }
  return direct;
}

function normalizeHeroType(raw: string): HeroType | null {
  if (!raw || raw === 'N/A') return null;
  const match = /\(([A-Z]{3})\)/.exec(raw);
  if (match) return match[1] as HeroType;
  if (raw.toLowerCase().includes('herald') || raw.toLowerCase().includes('heerald')) return 'HRA';
  return null;
}

function normalizeCivilization(raw: string): Civilization | null {
  if (!raw || raw === 'N/A') return null;
  const match = /\(([A-Z]{3,4})\)/.exec(raw);
  return match ? (match[1] as Civilization) : null;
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
    { id: 'mages-wisdom', name: "Mage's Wisdom", file: 'Cards atributes.xlsx - Mages Wisdom.csv' }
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

  // Construct 38-card Alpha test decks (<= 3 copies per card name, 100% alphaImplemented)
  const alphaGladiators: DeckRecipe = {
    id: 'gladiators-heart-alpha',
    name: "Gladiator's Heart (Alpha)",
    cards: [
      { code: 'GLHEIT0008', quantity: 3 },
      { code: 'GLHEIT0009', quantity: 3 },
      { code: 'GLHEIT0010', quantity: 3 },
      { code: 'GLHEIT0006', quantity: 3 },
      { code: 'GLHEIT0007', quantity: 2 },
      { code: 'GLHEIT0030', quantity: 2 },
      { code: 'GLHEIT0005', quantity: 3 },
      { code: 'GLHEIT0029', quantity: 2 },
      { code: 'GLHEIT0022', quantity: 2 },
      { code: 'GLHEIT0027', quantity: 2 },
      { code: 'GLHEIT0001', quantity: 1 },
      { code: 'GLHEIT0026', quantity: 1 },
      { code: 'GLHEIT0024', quantity: 1 },
      { code: 'GLHEIT0002', quantity: 1 },
      { code: 'GLHEIT0034', quantity: 1 },
      { code: 'GLHEIT0020', quantity: 2 },
      { code: 'MAWIEN0025', quantity: 1 },
      { code: 'MAWIEN0031', quantity: 2 },
      { code: 'MAWIIT0036', quantity: 1 },
      { code: 'MAWIEN0032', quantity: 1 },
      { code: 'GLHEIT0018', quantity: 1 }
    ]
  };

  const alphaMages: DeckRecipe = {
    id: 'mages-wisdom-alpha',
    name: "Mage's Wisdom (Alpha)",
    cards: [
      { code: 'MAWIEN0005', quantity: 3 },
      { code: 'MAWIEN0006', quantity: 3 },
      { code: 'MAWIEN0007', quantity: 3 },
      { code: 'MAWIEN0008', quantity: 2 },
      { code: 'MAWIEN0009', quantity: 2 },
      { code: 'MAWIEN0001', quantity: 2 },
      { code: 'MAWIEN0021', quantity: 2 },
      { code: 'MAWIEN0011', quantity: 3 },
      { code: 'MAWIEN0022', quantity: 2 },
      { code: 'MAWIEN0012', quantity: 2 },
      { code: 'MAWIEN0023', quantity: 1 },
      { code: 'MAWIEN0013', quantity: 2 },
      { code: 'MAWIEN0030', quantity: 2 },
      { code: 'MAWIEN0025', quantity: 2 },
      { code: 'MAWIEN0029', quantity: 2 },
      { code: 'MAWIEN0020', quantity: 1 },
      { code: 'MAWIEN0031', quantity: 2 },
      { code: 'MAWIIT0036', quantity: 1 },
      { code: 'MAWIEN0032', quantity: 1 }
    ]
  };

  for (const deck of [alphaGladiators, alphaMages, ...officialDecks]) {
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
    JSON.stringify([alphaGladiators, alphaMages, ...officialDecks], null, 2) + '\n',
    'utf-8'
  );

  console.log(
    `Generated ${cardsOut.length} unique cards (${cardsOut.filter((c) => c.alphaImplemented).length} Alpha-implemented) and 4 deck recipes.`
  );
}

main();
