export const RULES_PRESETS = Object.freeze({
  ICC_T20: Object.freeze({
    oversPerInnings: 20,
    ballsPerOver: 6,
    playersPerSide: 11,
    maxOversPerBowler: 4,
    wideRuns: 1,
    noBallRuns: 1,
    freeHitOnNoBall: true,
  }),
  BOX_CRICKET: Object.freeze({
    oversPerInnings: 6,
    ballsPerOver: 6,
    playersPerSide: 8,
    maxOversPerBowler: 2,
    wideRuns: 1,
    noBallRuns: 1,
    freeHitOnNoBall: false,
  }),
});
