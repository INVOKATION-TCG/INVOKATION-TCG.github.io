import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ARENA_STAGES, getArenaStageForMatch } from '../src/config/stages.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STAGES_DIR = path.resolve(__dirname, '../../../assets/Stages');

describe('2.5D Arena Stages (#51, #52)', () => {
  it('references existing asset files for every Book 1 stage profile', () => {
    for (const stage of Object.values(ARENA_STAGES)) {
      expect(stage.filename.length).toBeGreaterThan(0);
      if (stage.assetGroup === 'stage') {
        expect(fs.existsSync(path.join(STAGES_DIR, stage.filename))).toBe(true);
      }
    }
  });

  it('maps Station 0 tutorials and all Book 1 opponent decks to their respective 2.5D stages', () => {
    expect(getArenaStageForMatch('gladiators-heart', 'tut_1_columns').id).toBe('station0_sanctuary');
    expect(getArenaStageForMatch('gladiators-heart').id).toBe('station1_carl_house');
    expect(getArenaStageForMatch('mages-wisdom').id).toBe('station0_sanctuary');
    expect(getArenaStageForMatch('takeshi-neo-blade').id).toBe('station2_first_rounds');
    expect(getArenaStageForMatch('kefla-atlantean-tide').id).toBe('station2_top8');
    expect(getArenaStageForMatch('amazonica-force').id).toBe('station3_grand_final');
    expect(getArenaStageForMatch('demian-crimson-pact').id).toBe('station4_mirror');
    expect(getArenaStageForMatch('unknown-deck').id).toBe('colosseum_default');
  });
});
