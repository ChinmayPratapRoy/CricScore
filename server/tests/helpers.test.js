import { generateMatchCode, isValidMatchCode, MATCH_CODE_ALPHABET } from '../engine/matchCode.js';
import { defaultMaxOversPerBowler, validateMatchSettings } from '../engine/matchSettings.js';
import { flipCoin, getFirstBattingTeam, resolveToss } from '../engine/toss.js';

describe('matchCode, toss, and settings helpers', () => {
  test('22. Match code generator avoids 0, O, 1, I and always produces valid 6-char codes', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateMatchCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidMatchCode(code)).toBe(true);
    }
    expect(MATCH_CODE_ALPHABET).toHaveLength(32);
    expect(isValidMatchCode('AB01CD')).toBe(false);
    expect(isValidMatchCode('ABOI23')).toBe(false);
  });

  test('23. Toss flipCoin and resolveToss map RNG 0/1 to heads/tails fairly', () => {
    expect(flipCoin(() => 0)).toBe('heads');
    expect(flipCoin(() => 1)).toBe('tails');

    const resA = resolveToss({ calledByTeam: 'A', call: 'heads' }, () => 0);
    expect(resA).toEqual({ calledByTeam: 'A', call: 'heads', result: 'heads', winnerTeam: 'A' });

    const resB = resolveToss({ calledByTeam: 'A', call: 'heads' }, () => 1);
    expect(resB).toEqual({ calledByTeam: 'A', call: 'heads', result: 'tails', winnerTeam: 'B' });

    expect(getFirstBattingTeam({ winnerTeam: 'A', decision: 'bat' })).toBe('A');
    expect(getFirstBattingTeam({ winnerTeam: 'A', decision: 'bowl' })).toBe('B');
    expect(getFirstBattingTeam({ winnerTeam: 'B', decision: 'bowl' })).toBe('A');
  });

  test('24. Crypto toss distribution across 200 flips includes both heads and tails', () => {
    let heads = 0;
    let tails = 0;
    for (let i = 0; i < 200; i += 1) {
      if (flipCoin() === 'heads') heads += 1;
      else tails += 1;
    }
    expect(heads).toBeGreaterThan(50);
    expect(tails).toBeGreaterThan(50);
  });

  test('25. Match settings validation enforces maxOvers * players >= overs and default ceil(overs/5)', () => {
    expect(defaultMaxOversPerBowler(2)).toBe(1);
    expect(defaultMaxOversPerBowler(10)).toBe(2);
    expect(defaultMaxOversPerBowler(11)).toBe(3);

    const impossible = validateMatchSettings({
      teamAName: 'A',
      teamBName: 'B',
      venue: 'Oval',
      oversPerInnings: 10,
      playersPerTeam: 2,
      maxOversPerBowler: 4,
    });
    expect(impossible.valid).toBe(false);

    const valid = validateMatchSettings({
      teamAName: 'A',
      teamBName: 'B',
      venue: 'Oval',
      oversPerInnings: 10,
      playersPerTeam: 2,
      maxOversPerBowler: 5,
    });
    expect(valid.valid).toBe(true);
  });

  test('26. Match settings validation blocks reducing players below joined count', () => {
    const res = validateMatchSettings(
      {
        teamAName: 'A',
        teamBName: 'B',
        venue: 'Oval',
        oversPerInnings: 10,
        playersPerTeam: 3,
        maxOversPerBowler: 4,
      },
      { minPlayersAllowed: 5 }
    );
    expect(res.valid).toBe(false);
  });
});
