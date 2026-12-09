import {
  computeMatchState,
  getAvailableBatters,
  getEligibleBowlers,
  validateAndBuildBall,
  validateOpenersSelection,
} from '../engine/cricketEngine.js';

function makeMatch(overrides = {}) {
  return {
    id: 'm1',
    matchCode: 'AB23CD',
    status: 'live',
    venue: 'Central Ground',
    settings: {
      teamAName: 'Strikers',
      teamBName: 'Royals',
      oversPerInnings: 2,
      playersPerTeam: 4,
      maxOversPerBowler: 1,
      ...(overrides.settings || {}),
    },
    teams: overrides.teams || {
      A: [
        { id: 'a1', name: 'Aarav' },
        { id: 'a2', name: 'Bharat' },
        { id: 'a3', name: 'Chetan' },
        { id: 'a4', name: 'Dev' },
      ],
      B: [
        { id: 'b1', name: 'Eshan' },
        { id: 'b2', name: 'Farhan' },
        { id: 'b3', name: 'Gaurav' },
        { id: 'b4', name: 'Harsh' },
      ],
    },
    toss: overrides.toss || {
      calledByTeam: 'A',
      call: 'heads',
      result: 'heads',
      winnerTeam: 'A',
      decision: 'bat',
    },
    inningsConfig: overrides.inningsConfig || [
      { strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' },
      null,
    ],
  };
}

function bowl(match, balls, input) {
  const res = validateAndBuildBall(match, balls, input);
  if (!res.valid) throw new Error(res.error);
  return { ball: res.ball, celebration: res.celebration, balls: [...balls, res.ball] };
}

describe('cricketEngine pure rules', () => {
  test('1. Wide adds 1 run, is not legal, not credited to batter, and keeps strike', () => {
    const match = makeMatch();
    const { balls } = bowl(match, [], { extraType: 'wide', extraRuns: 1 });
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(1);
    expect(inn.legalBalls).toBe(0);
    expect(inn.extras.wides).toBe(1);
    expect(inn.strikerId).toBe('a1');
    expect(inn.battingCard[0].balls).toBe(0);
    expect(inn.bowlingCard[0].runs).toBe(1);
  });

  test('2. Wide with odd extra runs rotates strike', () => {
    const match = makeMatch();
    const { balls } = bowl(match, [], { extraType: 'wide', extraRuns: 2 });
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(2);
    expect(inn.legalBalls).toBe(0);
    expect(inn.strikerId).toBe('a2');
  });

  test('3. No ball adds 1 run, is not legal, and batter scores off bat', () => {
    const match = makeMatch();
    let { balls, celebration } = bowl(match, [], { extraType: 'noball', extraRuns: 1, runsOffBat: 4 });
    expect(celebration.type).toBe('four');
    let inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(5);
    expect(inn.legalBalls).toBe(0);
    expect(inn.extras.noBalls).toBe(1);
    expect(inn.battingCard[0].runs).toBe(4);
    expect(inn.battingCard[0].fours).toBe(1);
    expect(inn.bowlingCard[0].runs).toBe(5);
    expect(inn.strikerId).toBe('a1');

    ({ balls } = bowl(match, balls, { extraType: 'noball', extraRuns: 1, runsOffBat: 1 }));
    inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(7);
    expect(inn.strikerId).toBe('a2');
  });

  test('4. Bye adds to team total and extras, counts ball faced, not batter or bowler runs', () => {
    const match = makeMatch();
    const { balls } = bowl(match, [], { extraType: 'bye', extraRuns: 1 });
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(1);
    expect(inn.legalBalls).toBe(1);
    expect(inn.extras.byes).toBe(1);
    expect(inn.battingCard[0].runs).toBe(0);
    expect(inn.battingCard[0].balls).toBe(1);
    expect(inn.bowlingCard[0].runs).toBe(0);
    expect(inn.strikerId).toBe('a2');
  });

  test('5. Leg bye adds to team total, counts ball faced, and never triggers boundary celebration', () => {
    const match = makeMatch();
    const { balls, celebration } = bowl(match, [], { extraType: 'legbye', extraRuns: 4 });
    expect(celebration).toBeNull();
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(4);
    expect(inn.legalBalls).toBe(1);
    expect(inn.extras.legByes).toBe(4);
    expect(inn.battingCard[0].runs).toBe(0);
    expect(inn.battingCard[0].balls).toBe(1);
    expect(inn.bowlingCard[0].runs).toBe(0);
    expect(inn.strikerId).toBe('a1');
  });

  test('6. Strike rotates on odd runs (1, 3) and stays on even runs (2, 4, 6)', () => {
    const match = makeMatch();
    let balls = [];
    ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    expect(computeMatchState(match, balls).currentInnings.strikerId).toBe('a2');
    ({ balls } = bowl(match, balls, { runsOffBat: 2 }));
    expect(computeMatchState(match, balls).currentInnings.strikerId).toBe('a2');
    ({ balls } = bowl(match, balls, { runsOffBat: 3 }));
    expect(computeMatchState(match, balls).currentInnings.strikerId).toBe('a1');
    ({ balls } = bowl(match, balls, { runsOffBat: 4 }));
    expect(computeMatchState(match, balls).currentInnings.strikerId).toBe('a1');
    ({ balls } = bowl(match, balls, { runsOffBat: 6 }));
    expect(computeMatchState(match, balls).currentInnings.strikerId).toBe('a1');
  });

  test('7. Strike changes automatically at the end of every over and prompts next bowler', () => {
    const match = makeMatch();
    let balls = [];
    for (let i = 0; i < 6; i += 1) {
      ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    }
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.oversText).toBe('1.0');
    expect(inn.strikerId).toBe('a2');
    expect(inn.nonStrikerId).toBe('a1');
    expect(inn.needsNextBowler).toBe(true);
  });

  test('8. Maiden over credited on 6 legal balls with 0 bowler runs (even with a bye)', () => {
    const match = makeMatch();
    let balls = [];
    for (let i = 0; i < 5; i += 1) {
      ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    }
    ({ balls } = bowl(match, balls, { extraType: 'bye', extraRuns: 1 }));
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.bowlingCard[0].maidens).toBe(1);
    expect(inn.bowlingCard[0].runs).toBe(0);
  });

  test('9. Wicket on the last ball of an over prompts next batter & next bowler and swaps strike', () => {
    const match = makeMatch();
    let balls = [];
    for (let i = 0; i < 5; i += 1) {
      ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    }
    ({ balls } = bowl(match, balls, { wicket: { type: 'bowled' } }));
    let inn = computeMatchState(match, balls).currentInnings;
    expect(inn.oversText).toBe('1.0');
    expect(inn.needsNextBatter).toBe(true);
    expect(inn.needsNextBowler).toBe(true);

    // Assign next batter a3 and next bowler b2
    balls[balls.length - 1].nextBatterId = 'a3';
    balls[balls.length - 1].nextBowlerId = 'b2';
    inn = computeMatchState(match, balls).currentInnings;
    // On ball 6, a1 was out -> a3 took a1's slot -> over end swapped a3 & a2 -> a2 is on strike!
    expect(inn.strikerId).toBe('a2');
    expect(inn.nonStrikerId).toBe('a3');
    expect(inn.bowlerId).toBe('b2');
  });

  test('10. Each wicket type (bowled, caught, c & b, lbw, stumped, hitwicket) formats dismissal & credits bowler', () => {
    const match = makeMatch({
      settings: { oversPerInnings: 5, playersPerTeam: 8, maxOversPerBowler: 3 },
      teams: {
        A: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'].map((id) => ({ id, name: id.toUpperCase() })),
        B: ['b1', 'b2', 'b3', 'b4'].map((id) => ({ id, name: id.toUpperCase() })),
      },
    });
    let balls = [];
    ({ balls } = bowl(match, balls, { wicket: { type: 'bowled' } }));
    balls[balls.length - 1].nextBatterId = 'a3';
    ({ balls } = bowl(match, balls, { wicket: { type: 'caught', fielderId: 'b2' } }));
    balls[balls.length - 1].nextBatterId = 'a4';
    ({ balls } = bowl(match, balls, { wicket: { type: 'caught', fielderId: 'b1' } }));
    balls[balls.length - 1].nextBatterId = 'a5';
    ({ balls } = bowl(match, balls, { wicket: { type: 'lbw' } }));
    balls[balls.length - 1].nextBatterId = 'a6';
    ({ balls } = bowl(match, balls, { wicket: { type: 'stumped', fielderId: 'b4' } }));
    balls[balls.length - 1].nextBatterId = 'a7';
    ({ balls } = bowl(match, balls, { wicket: { type: 'hitwicket' } }));

    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.wickets).toBe(6);
    expect(inn.bowlingCard[0].wickets).toBe(6);
    expect(inn.battingCard[0].dismissalText).toBe('b B1');
    expect(inn.battingCard[2].dismissalText).toBe('c B2 b B1');
    expect(inn.battingCard[3].dismissalText).toBe('c & b B1');
    expect(inn.battingCard[4].dismissalText).toBe('lbw b B1');
    expect(inn.battingCard[5].dismissalText).toBe('st B4 b B1');
    expect(inn.battingCard[6].dismissalText).toBe('hit wicket b B1');
  });

  test('11. Run out allows dismissing non-striker, records fielder, and is NOT credited to bowler', () => {
    const match = makeMatch();
    const { balls } = bowl(match, [], {
      wicket: { type: 'runout', dismissedPlayerId: 'a2', fielderId: 'b3' },
    });
    balls[0].nextBatterId = 'a3';
    const inn = computeMatchState(match, balls).currentInnings;
    expect(inn.wickets).toBe(1);
    expect(inn.bowlingCard[0].wickets).toBe(0);
    expect(inn.strikerId).toBe('a1');
    expect(inn.nonStrikerId).toBe('a3');
    const a2 = inn.battingCard.find((b) => b.playerId === 'a2');
    expect(a2.dismissalText).toBe('run out (Gaurav)');
  });

  test('12. On a no ball, all non-runout dismissals are rejected; runout is allowed', () => {
    const match = makeMatch();
    for (const wt of ['bowled', 'caught', 'lbw', 'stumped', 'hitwicket']) {
      const bad = validateAndBuildBall(match, [], {
        extraType: 'noball',
        extraRuns: 1,
        wicket: { type: wt },
      });
      expect(bad.valid).toBe(false);
    }
    const good = validateAndBuildBall(match, [], {
      extraType: 'noball',
      extraRuns: 1,
      runsOffBat: 1,
      wicket: { type: 'runout', dismissedPlayerId: 'a1', fielderId: 'b2' },
    });
    expect(good.valid).toBe(true);
  });

  test('13. Bowler cannot bowl two consecutive overs and cannot exceed maxOversPerBowler', () => {
    const match = makeMatch({ settings: { oversPerInnings: 4, maxOversPerBowler: 1 } });
    let balls = [];
    for (let i = 0; i < 6; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    const eligible = getEligibleBowlers(match, balls, 1).map((p) => p.id);
    expect(eligible).not.toContain('b1');
    expect(eligible).toContain('b2');

    const match2 = makeMatch({ settings: { oversPerInnings: 4, maxOversPerBowler: 2 } });
    let balls2 = [];
    for (let i = 0; i < 6; i += 1) ({ balls: balls2 } = bowl(match2, balls2, { runsOffBat: 0 }));
    const eligible2 = getEligibleBowlers(match2, balls2, 1).map((p) => p.id);
    expect(eligible2).not.toContain('b1'); // bowled consecutive over
  });

  test('14. Multiple undos restore exact previous score, batters, strike, and bowler', () => {
    const match = makeMatch();
    let balls = [];
    for (let i = 0; i < 5; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    ({ balls } = bowl(match, balls, { runsOffBat: 4 }));
    balls[5].nextBowlerId = 'b2';
    ({ balls } = bowl(match, balls, { runsOffBat: 6 }));

    let inn = computeMatchState(match, balls).currentInnings;
    expect(inn.totalRuns).toBe(15);
    expect(inn.oversText).toBe('1.1');
    expect(inn.bowlerId).toBe('b2');

    // Undo ball 7 and ball 6
    const afterUndo = balls.slice(0, 5);
    inn = computeMatchState(match, afterUndo).currentInnings;
    expect(inn.totalRuns).toBe(5);
    expect(inn.oversText).toBe('0.5');
    expect(inn.bowlerId).toBe('b1');
    expect(inn.strikerId).toBe('a2');
  });

  test('15. Innings ends automatically when all out (playersPerTeam - 1 wickets)', () => {
    const match = makeMatch({ settings: { oversPerInnings: 5, playersPerTeam: 3, maxOversPerBowler: 2 } });
    let balls = [];
    ({ balls } = bowl(match, balls, { wicket: { type: 'bowled' } }));
    balls[0].nextBatterId = 'a3';
    ({ balls } = bowl(match, balls, { wicket: { type: 'lbw' } }));
    const state = computeMatchState(match, balls);
    expect(state.innings[0].isCompleted).toBe(true);
    expect(state.innings[0].endReason).toBe('all_out');
    expect(state.currentInningsNumber).toBe(2);
  });

  test('16. Innings ends automatically when overs are finished', () => {
    const match = makeMatch({ settings: { oversPerInnings: 1, playersPerTeam: 4, maxOversPerBowler: 1 } });
    let balls = [];
    for (let i = 0; i < 6; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    const state = computeMatchState(match, balls);
    expect(state.innings[0].isCompleted).toBe(true);
    expect(state.innings[0].endReason).toBe('overs_finished');
    expect(state.chase.target).toBe(7);
    expect(state.chase.ballsLeft).toBe(6);
  });

  test('17. Target chased in 2nd innings ends match with won by wickets & chase metrics', () => {
    const match = makeMatch({
      settings: { oversPerInnings: 1, playersPerTeam: 4, maxOversPerBowler: 1 },
      inningsConfig: [
        { strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' },
        { strikerId: 'b1', nonStrikerId: 'b2', bowlerId: 'a1' },
      ],
    });
    let balls = [];
    for (let i = 0; i < 6; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    ({ balls } = bowl(match, balls, { runsOffBat: 4 }));

    let state = computeMatchState(match, balls);
    expect(state.chase.runsNeeded).toBe(3);
    expect(state.chase.ballsLeft).toBe(5);

    ({ balls } = bowl(match, balls, { runsOffBat: 6 }));
    state = computeMatchState(match, balls);
    expect(state.isMatchCompleted).toBe(true);
    expect(state.result.marginType).toBe('wickets');
    expect(state.result.marginValue).toBe(3);
    expect(state.result.winnerName).toBe('Royals');
  });

  test('18. Defending team wins by runs when 2nd innings finishes short', () => {
    const match = makeMatch({
      settings: { oversPerInnings: 1, playersPerTeam: 4, maxOversPerBowler: 1 },
      inningsConfig: [
        { strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' },
        { strikerId: 'b1', nonStrikerId: 'b2', bowlerId: 'a1' },
      ],
    });
    let balls = [];
    ({ balls } = bowl(match, balls, { runsOffBat: 6 }));
    for (let i = 0; i < 5; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    for (let i = 0; i < 6; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    const state = computeMatchState(match, balls);
    expect(state.isMatchCompleted).toBe(true);
    expect(state.result.marginType).toBe('runs');
    expect(state.result.marginValue).toBe(5);
    expect(state.result.winnerName).toBe('Strikers');
  });

  test('19. Tie result when both innings end level', () => {
    const match = makeMatch({
      settings: { oversPerInnings: 1, playersPerTeam: 4, maxOversPerBowler: 1 },
      inningsConfig: [
        { strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' },
        { strikerId: 'b1', nonStrikerId: 'b2', bowlerId: 'a1' },
      ],
    });
    let balls = [];
    for (let i = 0; i < 12; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 1 }));
    const state = computeMatchState(match, balls);
    expect(state.isMatchCompleted).toBe(true);
    expect(state.result.marginType).toBe('tie');
    expect(state.result.summaryText).toBe('Match Tied!');
  });

  test('20. Detects 50 milestone and hat-trick celebrations cleanly', () => {
    const match = makeMatch({
      settings: { oversPerInnings: 5, playersPerTeam: 5, maxOversPerBowler: 5 },
      teams: {
        A: ['a1', 'a2', 'a3', 'a4', 'a5'].map((id) => ({ id, name: id })),
        B: ['b1', 'b2', 'b3', 'b4', 'b5'].map((id) => ({ id, name: id })),
      },
    });
    let balls = [];
    for (let i = 0; i < 6; i += 1) ({ balls } = bowl(match, balls, { runsOffBat: 6 })); // a1 = 36
    balls[5].nextBowlerId = 'b2'; // over 1 ends, b2 bowls over 2 (and strike swapped to a2)
    ({ balls } = bowl(match, balls, { runsOffBat: 1 })); // a2 gives strike back to a1
    ({ balls } = bowl(match, balls, { runsOffBat: 6 })); // a1 = 42
    ({ balls } = bowl(match, balls, { runsOffBat: 6 })); // a1 = 48
    const hit50 = bowl(match, balls, { runsOffBat: 4 }); // a1 = 52
    balls = hit50.balls;
    expect(hit50.celebration.milestone).toBe(50);

    // Finish over 2 with 2 dot balls, then b1 takes a 3-ball hat-trick in over 3
    ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    ({ balls } = bowl(match, balls, { runsOffBat: 0 }));
    balls[balls.length - 1].nextBowlerId = 'b1';
    ({ balls } = bowl(match, balls, { wicket: { type: 'bowled' } }));
    balls[balls.length - 1].nextBatterId = 'a3';
    ({ balls } = bowl(match, balls, { wicket: { type: 'lbw' } }));
    balls[balls.length - 1].nextBatterId = 'a4';
    const hat = bowl(match, balls, { wicket: { type: 'caught', fielderId: 'b2' } });
    expect(hat.celebration.hatTrick).toBe(true);
  });

  test('21. Available batters and openers validation reject duplicates and wrong-team players', () => {
    const match = makeMatch();
    const available = getAvailableBatters(match, [], 1).map((p) => p.id);
    expect(available).toEqual(['a3', 'a4']);
    expect(validateOpenersSelection(match, 1, { strikerId: 'a1', nonStrikerId: 'a1', bowlerId: 'b1' }).valid).toBe(false);
    expect(validateOpenersSelection(match, 1, { strikerId: 'a1', nonStrikerId: 'b1', bowlerId: 'b2' }).valid).toBe(false);
    expect(validateOpenersSelection(match, 1, { strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' }).valid).toBe(true);
  });
});
