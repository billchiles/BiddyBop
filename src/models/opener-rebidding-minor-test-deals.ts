/// Opener rebidding minor test deals, kept separate from the bucket registry.
///
/// This file's deals exercise sequences of opening, responding, and opener-rebidding decisions
/// together.  Grouping these longer sequences under opener rebids lets users practice the auction
/// across multiple participating seats rather than practicing each bid in isolation.
///

/// `import type` is erased by TypeScript when JavaScript is emitted. Although
/// test-deals-registry.ts imports these values, this type import creates no runtime cycle.
///
import type { RuleTestDeal } from './test-deals-registry';

///
//// Opener rebids after a minor opening and 1NT response
///

export const OPENER_REBID_AFTER_MINOR_1NT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: "1C-1NT-Pass: minimum balanced opener with no more descriptive rebid accepts " +
                 "responder's 1NT.",
    practiceAuction: ['1C', 'Pass', '1NT', 'Pass', 'Pass'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-1nt'] },
    ],
    north: { S: 'AK2', H: 'Q42', D: 'J96', C: 'KJ75' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'J985', H: 'K763', D: 'QT2', C: 'A2' },
    west: { S: 'T43', H: 'AT9', D: 'A854', C: 'T83' },
  },
  {
    description: '1D-1NT-2D: 14 HCP / 16 total with six diamonds; repeat the long opening suit ' +
                 'descriptively.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-repeat-minor-after-minor-1nt'] },
    ],
    north: { S: 'A42', H: 'K4', D: 'AQJT92', C: '85' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'JT83', H: 'A762', D: '65', C: 'A72' },
    west: { S: 'K95', H: 'QT93', D: '84', C: 'KJT3' },
  },
  {
    description: '1D-1NT-2C: 15 HCP / 16 total, 5D-4C; show the lower-ranking second suit ' +
                 'economically without reversing.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2C'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2C', ruleIds: ['opener-rebid-lower-second-suit-after-minor-1nt'] },
    ],
    north: { S: 'A4', H: 'K2', D: 'AQJ92', C: 'JT52' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'K852', H: 'A743', D: 'T85', C: '87' },
    west: { S: 'JT93', H: 'QT96', D: '64', C: 'AK3' },
  },
  {
    description: "1D-1NT-2H: 16 HCP / 17 total, 5D-4H; the length point reaches this " +
                 "treatment's reverse threshold.",
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2H'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-reverse-after-minor-1nt'] },
    ],
    north: { S: 'AK', H: 'AQ42', D: 'QJ952', C: '85' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'J852', H: '973', D: 'A4', C: 'KT73' },
    west: { S: 'T943', H: 'KT6', D: 'T86', C: 'AJ2' },
  },
  {
    description: '1D-1NT-3D: 16 HCP / 18 total with six diamonds; length points reach the ' +
                 '17-18 total-point jump-repeat range.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '3D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3D', ruleIds: ['opener-rebid-jump-repeat-minor-after-minor-1nt'] },
    ],
    north: { S: 'AK', H: 'Q4', D: 'AQJ982', C: '852' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'JT84', H: 'AT76', D: '54', C: 'KJT' },
    west: { S: '9532', H: 'K932', D: 'T6', C: 'A73' },
  },
  {
    description: '1D-1NT-2NT: 18 HCP balanced; this 18-19 notrump rebid range is based on HCP, ' +
                 'not length points.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2NT'],
    requiredSystem: { oneNtOpening: '15-17' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2NT', ruleIds: ['opener-rebid-2nt-after-minor-1nt'] },
    ],
    north: { S: 'AK2', H: 'KQ4', D: 'QJ92', C: 'K85' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'JT93', H: '32', D: 'AT854', C: 'A2' },
    west: { S: '854', H: 'AT976', D: '6', C: 'JT73' },
  },
  {
    description: '1D-1NT-3C: 18 HCP / 19 total, 5D-4C; maximum values make the lower second ' +
                 'suit a natural jump shift.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '3C'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3C', ruleIds: ['opener-rebid-jump-shift-lower-suit-after-minor-1nt'] },
    ],
    north: { S: 'AK2', H: 'Q', D: 'AJ652', C: 'KJ85' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'J54', H: 'K7432', D: '84', C: 'T32' },
    west: { S: 'T983', H: 'AT96', D: 'QT9', C: 'A7' },
  },
  {
    description: '1D-1NT-3NT: 20 HCP, 6-3-2-2; semi-balanced rather than strict balanced, so ' +
                 'show the 20-21 range now.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-1nt'] },
    ],
    north: { S: 'AK', H: 'KQ', D: 'AQJ982', C: 'J85' },
    south: { S: 'Q76', H: 'J85', D: 'K73', C: 'Q964' },
    east: { S: 'JT53', H: 'AT63', D: 'T6', C: 'AT2' },
    west: { S: '9842', H: '9742', D: '54', C: 'K73' },
  },
  {
    description: '1D-1NT: 12 HCP / 14 total, 6-3-2-2; both Pass and 2D remain reasonable ' +
                 'choices.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-1nt'] },
      { call: '2D', ruleIds: ['opener-rebid-repeat-minor-after-minor-1nt'] },
    ],
    north: { S: 'A42', H: 'J4', D: 'KQT982', C: 'Q5' },
    south: { S: 'Q76', H: 'K85', D: '743', C: 'J964' },
    east: { S: 'K983', H: 'T9732', D: 'AJ', C: 'K7' },
    west: { S: 'JT5', H: 'AQ6', D: '65', C: 'AT832' },
  },
  {
    description: '1D-1NT: 20 HCP, 5-4-2-2; show the heart suit with a reverse rather than ' +
                 'place game in NT with an unprotected club doubleton.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '2H'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-reverse-after-minor-1nt'] },
    ],
    north: { S: 'A2', H: 'KQJ2', D: 'AKQJ9', C: '85' },
    south: { S: 'K76', H: '985', D: '743', C: 'QJ64' },
    east: { S: 'T9543', H: 'A76', D: '6', C: 'K972' },
    west: { S: 'QJ8', H: 'T43', D: 'T852', C: 'AT3' },
  },
  {
    description: '1D-1NT-5D: 16 HCP / 19 total with seven diamonds; maximum long-minor values ' +
                 'justify bidding game.',
    practiceAuction: ['1D', 'Pass', '1NT', 'Pass', '5D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5D', ruleIds: ['opener-rebid-game-minor-after-minor-1nt'] },
    ],
    north: { S: 'AK2', H: 'Q2', D: 'AQJ9876', C: '5' },
    south: { S: 'Q76', H: 'J85', D: 'K43', C: 'K964' },
    east: { S: 'JT53', H: 'T964', D: 'T5', C: 'AJ7' },
    west: { S: '984', H: 'AK73', D: '2', C: 'QT832' },
  },
];

///
//// Opener rebids after a minor opening and one-level new-suit response
///

export const OPENER_REBID_AFTER_MINOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1C-1H-1S: opener has only three clubs; show an economical four-card second ' +
                 'suit at the one level.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '1S'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '1S', ruleIds: ['opener-rebid-second-suit-after-minor-one-level-new-suit'] },
    ],
    // Show the available one-level second suit instead of falling back to 1NT.
    rejectedOpenerRebidCalls: ['1NT'],
    rejectedOpeningCalls: ['1D'],
    north: { S: 'AQJ2', H: 'Q42', D: 'K72', C: 'J85' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: '976', H: 'A8', D: 'A63', C: 'QT742' },
    west: { S: 'KT54', H: 'T953', D: 'JT9', C: 'AK' },
  },
  {
    description: '1C-1H-1NT: 13 HCP balanced, with neither four-card heart support nor another ' +
                 'suit available at the one level.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '1NT'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '1NT', ruleIds: ['opener-rebid-1nt-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK2', H: 'Q42', D: 'K72', C: 'J852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'T7654', H: 'T83', D: 'AT', C: 'AQ7' },
    west: { S: 'QJ9', H: 'A95', D: 'J963', C: 'KT4' },
  },
  {
    description: '1C-1H-2H: minimum values with four-card heart support; make the ordinary ' +
                 'simple raise.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2H'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-simple-raise-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK2', H: 'Q942', D: 'K72', C: '852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'QT97', H: 'A3', D: '96', C: 'KQT74' },
    west: { S: 'J654', H: 'T85', D: 'AJT3', C: 'AJ' },
  },
  {
    description: '1C-1H-2D: 17 HCP / 18 total, 5C-4D; this is a reverse because responder ' +
                 'must bid 3C to return to clubs.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2D'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-reverse-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK', H: 'Q2', D: 'AKJ2', C: 'T8752' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'QJ76', H: 'AT3', D: '973', C: 'KJ4' },
    west: { S: 'T9542', H: '9854', D: 'T6', C: 'AQ' },
  },
  {
    description: '1C-1H-3H: 15 HCP becomes 17 shortage points with two doubletons; jump raise ' +
                 'with medium support values.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '3H'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3H', ruleIds: ['opener-rebid-jump-raise-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AQ', H: 'AQ42', D: 'K2', C: 'T8752' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'KT975', H: 'T98', D: 'J3', C: 'KQ4' },
    west: { S: 'J642', H: '53', D: 'AT976', C: 'AJ' },
  },
  {
    description: '1C-1H-2S: 19 HCP / 20 total, 5C-4S; 1S was economical, so 2S is the natural ' +
                 'maximum jump shift.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2S'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2S', ruleIds: ['opener-rebid-jump-shift-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AKQ2', H: 'Q2', D: 'A2', C: 'KJ852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'J54', H: 'AT95', D: 'KT3', C: 'QT4' },
    west: { S: 'T976', H: '843', D: 'J976', C: 'A7' },
  },
  {
    description: '1C-1H-4H: 17 HCP becomes 19 shortage points with heart support; raise ' +
                 'responder to game.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '4H'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '4H', ruleIds: ['opener-rebid-game-raise-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK', H: 'AQ42', D: 'K2', C: 'J8752' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'JT976', H: '83', D: 'JT3', C: 'KQT' },
    west: { S: 'Q542', H: 'T95', D: 'A976', C: 'A4' },
  },
  {
    description: '1D-1H: 12 HCP / 14 total, 6D-4C; both 2D and economical 2C are reasonable ' +
                 'descriptive rebids.',
    practiceAuction: ['1D', 'Pass', '1H', 'Pass', '2C'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2C', ruleIds: ['opener-rebid-second-suit-after-minor-one-level-new-suit'] },
      { call: '2D', ruleIds: ['opener-rebid-repeat-minor-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'Q2', H: '4', D: 'KJT972', C: 'AQ85' },
    south: { S: '9843', H: 'KJ76', D: 'Q85', C: '96' },
    east: { S: 'T765', H: 'AT52', D: 'A43', C: 'K2' },
    west: { S: 'AKJ', H: 'Q983', D: '6', C: 'JT743' },
  },
  {
    description: '1C-1H-3C: 16 HCP / 18 total with six clubs; length points reach the medium ' +
                 'jump-repeat range.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '3C'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3C', ruleIds: ['opener-rebid-jump-repeat-minor-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AQ2', H: 'Q4', D: 'K2', C: 'AJT852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'KJ76', H: 'A98', D: 'J9763', C: '4' },
    west: { S: 'T954', H: 'T532', D: 'AT', C: 'KQ7' },
  },
  {
    description: '1C-1H-2NT: 18 HCP balanced with five clubs; the 18-19 NT rebid is based on ' +
                 'HCP, not length points.',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2NT'],
    requiredSystem: { oneNtOpening: '15-17' },
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2NT', ruleIds: ['opener-rebid-2nt-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK2', H: 'Q4', D: 'KJ2', C: 'KQ852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    east: { S: 'QT76', H: 'A9853', D: 'T6', C: 'T4' },
    west: { S: 'J954', H: 'T2', D: 'A973', C: 'AJ7' },
  },
  {
    description: '1D-1H-5D: 16 HCP / 19 total with seven diamonds; maximum long-minor values ' +
                 'justify bidding game.',
    practiceAuction: ['1D', 'Pass', '1H', 'Pass', '5D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5D', ruleIds: ['opener-rebid-game-in-minor-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK', H: 'Q2', D: 'AQJ9876', C: '85' },
    south: { S: 'Q76', H: 'KJ85', D: '43', C: 'Q964' },
    east: { S: 'JT94', H: 'A964', D: '52', C: 'A32' },
    west: { S: '8532', H: 'T73', D: 'KT', C: 'KJT7' },
  },
];

///
//// Opener rebids after 1D-2C in Standard
///

export const OPENER_REBID_AFTER_MINOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1D-2C-2D Standard: 14 HCP / 15 total, 5D-4H; Standard is forcing only one ' +
                 'round, so the minimum hand repeats diamonds rather than reverse.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2D'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-repeat-diamonds-after-minor-standard-two-level-new-suit'] },
    ],
    // This minimum must not make a Standard high reverse.
    rejectedOpenerRebidCalls: ['2H'],
    north: { S: 'A4', H: 'KJ42', D: 'KQJ92', C: '82' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'Q53', H: '965', D: '874', C: 'AKJT' },
    west: { S: 'JT986', H: 'AT7', D: 'T63', C: '74' },
  },
  {
    description: '1D-2C-2H Standard: 18 HCP / 19 total, 5D-4H; extra strength now supports the ' +
                 'reverse that the minimum hand could not make.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2H'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-reverse-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'A4', H: 'AKJ2', D: 'KQJ92', C: '82' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'QJT', H: 'T976', D: '74', C: 'KJT4' },
    west: { S: '98653', H: '54', D: 'T863', C: 'A7' },
  },
  {
    description: '1D-2C-2NT Standard: 14 HCP balanced, 4D-4S-3H-2C; show the minimum balanced ' +
                 'hand even though that conceals the four-card spade suit.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2NT'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2NT', ruleIds: ['opener-rebid-2nt-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'AQJ4', H: 'KJ2', D: 'QJ92', C: '82' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: '853', H: 'A976', D: 'K643', C: 'K7' },
    west: { S: 'T96', H: 'T54', D: 'T87', C: 'AJT4' },
  },
  {
    description: '1D-2C-2D Standard: minimum opener has five diamonds but only three clubs; repeat diamonds rather than raise clubs.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2D'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-repeat-diamonds-after-minor-standard-two-level-new-suit'] },
    ],
    rejectedOpenerRebidCalls: ['3C'],
    north: { S: 'A', H: 'KJ42', D: 'KJ972', C: 'T82' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'Q986', H: 'AT96', D: '643', C: 'AJ' },
    west: { S: 'JT543', H: '75', D: 'QT8', C: 'K74' },
  },
  {
    description: '1D-2C Standard: 17 length points and six diamonds support 3D; three clubs do not support 4C.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '3D'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3D', ruleIds: ['opener-rebid-jump-repeat-diamonds-after-minor-standard-two-level-new-suit'] },
    ],
    rejectedOpenerRebidCalls: ['4C'],
    north: { S: 'AQ4', H: '4', D: 'KQJ972', C: 'K82' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'T653', H: 'KT972', D: '8', C: 'A74' },
    west: { S: 'J98', H: 'AJ65', D: 'T643', C: 'JT' },
  },
  {
    description: '1D-2C-3NT Standard: 19 HCP balanced, 4D-4S-3H-2C; the strong balanced rebid ' +
                 'reaches game without inventing reverse strength or club support.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '3NT'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'AQJ4', H: 'KJ2', D: 'KJ92', C: 'A8' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'T985', H: 'T74', D: '73', C: 'KJ72' },
    west: { S: '63', H: 'A965', D: 'QT864', C: 'T4' },
  },
  {
    description: '1D-2C Standard: 19 length points and seven diamonds support 5D; three clubs do not support 5C.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '5D'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5D', ruleIds: ['opener-rebid-game-in-diamonds-after-minor-standard-two-level-new-suit'] },
    ],
    rejectedOpenerRebidCalls: ['5C'],
    north: { S: 'A4', H: 'K', D: 'KQJ9876', C: 'K84' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'QJT9', H: 'JT72', D: '43', C: 'AT7' },
    west: { S: '8653', H: 'A9654', D: 'T2', C: 'J2' },
  },
  {
    description: '1D-2C-3C Standard: four clubs support the natural response; five diamonds also permit 2D.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '3C'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-repeat-diamonds-after-minor-standard-two-level-new-suit'] },
      { call: '3C', ruleIds: ['opener-rebid-simple-raise-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'A', H: 'KJ4', D: 'KJ972', C: 'T842' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'Q986', H: 'AT96', D: '643', C: 'AJ' },
    west: { S: 'JT543', H: '752', D: 'QT8', C: 'K7' },
  },
  {
    description: '1D-2C-4C Standard: 18 shortage points with four clubs invite five of the minor.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '4C'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '4C', ruleIds: ['opener-rebid-jump-raise-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'AQ4', H: '4', D: 'KQJ97', C: 'K842' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'T653', H: 'KT972', D: '82', C: 'A7' },
    west: { S: 'J98', H: 'AJ65', D: 'T643', C: 'JT' },
  },
  {
    description: '1D-2C-5C Standard: 20 shortage points with four clubs justify a natural game raise.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '5C'],
    requiredSystem: { twoLevelNewSuitResponse: 'standard' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5C', ruleIds: ['opener-rebid-game-raise-after-minor-standard-two-level-new-suit'] },
    ],
    north: { S: 'A4', H: 'K', D: 'KQJ987', C: 'K874' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
    east: { S: 'QJT9', H: 'JT72', D: '643', C: 'AT' },
    west: { S: '8653', H: 'A9654', D: 'T2', C: 'J2' },
  },
];

///
//// Opener rebids after 1D-2C in 2/1
///

export const OPENER_REBID_AFTER_MINOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1D-2C-2D 2/1: 13 HCP, 5D-4H; with five or more diamonds, repeat diamonds ' +
                 'first without implying extra strength.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2D'],
    requiredSystem: { twoLevelNewSuitResponse: 'twoOverOne' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-two-over-one'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2D', ruleIds: ['opener-rebid-repeat-diamonds-after-minor-two-over-one-new-suit'] },
    ],
    north: { S: 'A82', H: 'KJ84', D: 'KQT95', C: '6' },
    south: { S: 'K63', H: 'Q72', D: 'J', C: 'AQJ952' },
    east: { S: 'Q975', H: 'T93', D: 'A4', C: 'KT74' },
    west: { S: 'JT4', H: 'A65', D: '87632', C: '83' },
  },
  {
    description: '1D-2C 2/1: 13 HCP, 4D-4H-4S; with fewer than five diamonds, show a four-card ' +
                 'major without reverse strength, hearts up the line before spades.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2H'],
    requiredSystem: { twoLevelNewSuitResponse: 'twoOverOne' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-two-over-one'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-major-after-minor-two-over-one-new-suit'] },
      { call: '2S', ruleIds: ['opener-rebid-major-after-minor-two-over-one-new-suit'] },
    ],
    north: { S: 'AQ84', H: 'KJ85', D: 'K742', C: '6' },
    south: { S: 'K63', H: 'Q72', D: 'J', C: 'AQJ952' },
    east: { S: 'T72', H: 'A4', D: '953', C: 'T8743' },
    west: { S: 'J95', H: 'T963', D: 'AQT86', C: 'K' },
  },
  {
    description: '1D-2C 2/1: 13 HCP, 4D-4C-3H-2S; 2NT is the usual economical description, ' +
                 'while 3C remains available when notrump is unattractive.',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2NT'],
    requiredSystem: { twoLevelNewSuitResponse: 'twoOverOne' },
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-to-1d-w/-2c-two-over-one'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2NT', ruleIds: ['opener-rebid-2nt-after-minor-two-over-one-new-suit'] },
      { call: '3C', ruleIds: ['opener-rebid-simple-raise-after-minor-two-over-one-new-suit'] },
    ],
    rejectedOpeningCalls: ['1C'],
    north: { S: '82', H: 'AKJ', D: 'KQ84', C: 'T843' },
    south: { S: 'K63', H: 'Q72', D: 'J', C: 'AQJ952' },
    east: { S: 'Q75', H: '864', D: 'AT52', C: 'K76' },
    west: { S: 'AJT94', H: 'T953', D: '9763', C: '' },
  },
];

///
//// Opener rebids after responder raises a minor opening
///

export const OPENER_REBID_AFTER_MINOR_RAISE_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1D-2D-Pass: a 13-total-point opener declines responder\'s minimum minor raise.',
    practiceAuction: ['1D', 'Pass', '2D', 'Pass', 'Pass'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-simple-raise'] },
    ],
    rejectedOpenerRebidCalls: ['3D', '3NT', '5D'],
    north: { S: 'K84', H: 'Q72', D: 'AJ92', C: 'K85' },
    south: { S: 'J6', H: '63', D: 'KQ74', C: 'QT943' },
    east: { S: 'AT95', H: 'JT94', D: 'T8', C: 'A76' },
    west: { S: 'Q732', H: 'AK85', D: '653', C: 'J2' },
  },
  {
    description: '1C-2C-3C: 16 HCP plus one club length point gives the medium 17-total-point ' +
                 'range, so opener invites game by raising the agreed minor.',
    practiceAuction: ['1C', 'Pass', '2C', 'Pass', '3C'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-to-minor-w/-raise-to-two'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3C', ruleIds: ['opener-rebid-raise-to-three-after-minor-simple-raise'] },
    ],
    rejectedOpenerRebidCalls: ['Pass', '3NT', '5C'],
    north: { S: 'AQ74', H: 'K72', D: '6', C: 'AQJ85' },
    south: { S: 'J82', H: '84', D: 'K72', C: 'KT974' },
    east: { S: '953', H: 'QJ95', D: 'AQ83', C: '32' },
    west: { S: 'KT6', H: 'AT63', D: 'JT954', C: '6' },
  },
  {
    description: '1D-2D-3NT: a 19-HCP balanced maximum usually chooses notrump game after ' +
                 'responder\'s minimum diamond raise.',
    practiceAuction: ['1D', 'Pass', '2D', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-simple-raise'] },
    ],
    rejectedOpenerRebidCalls: ['Pass', '3D', '5D'],
    north: { S: 'AQ3', H: 'K7', D: 'AQ84', C: 'KJ72' },
    south: { S: '865', H: '942', D: 'KJ63', C: 'Q85' },
    east: { S: 'KT74', H: 'A653', D: 'T97', C: 'T4' },
    west: { S: 'J92', H: 'QJT8', D: '52', C: 'A963' },
  },
  {
    description: 'A seven-card agreed minor and outside singleton diamond favor minor game; ' +
                 '3NT would need stopper and entry judgment beyond the selected treatment.',
    practiceAuction: ['1C', 'Pass', '2C', 'Pass', '5C'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-to-minor-w/-raise-to-two'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5C', ruleIds: ['opener-rebid-game-minor-after-minor-simple-raise'] },
    ],
    rejectedOpenerRebidCalls: ['Pass', '3C', '3NT'],
    north: { S: 'AQ4', H: 'K3', D: '6', C: 'AKJ9864' },
    south: { S: 'J82', H: 'Q74', D: 'A2', C: 'Q7532' },
    east: { S: 'T95', H: 'AJ98', D: 'Q9543', C: 'T' },
    west: { S: 'K763', H: 'T652', D: 'KJT87', C: '' },
  },
  {
    description: '1C-3C-Pass: a 12-total-point opener declines the 11-HCP minor limit raise.',
    practiceAuction: ['1C', 'Pass', '3C', 'Pass', 'Pass'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '3C', ruleIds: ['respond-to-minor-w/-limit-raise'] },
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-limit-raise'] },
    ],
    rejectedOpenerRebidCalls: ['3NT', '5C'],
    north: { S: 'K84', H: 'J72', D: 'A92', C: 'KJ85' },
    south: { S: '962', H: 'AQ8', D: 'K7', C: 'QT974' },
    east: { S: 'AJ53', H: '93', D: 'JT643', C: '62' },
    west: { S: 'QT7', H: 'KT654', D: 'Q85', C: 'A3' },
  },
  {
    description: '1D-3D-3NT: a useful 14-HCP opener accepts the diamond limit raise in the usual ' +
                 'notrump game.',
    practiceAuction: ['1D', 'Pass', '3D', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '3D', ruleIds: ['respond-to-minor-w/-limit-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-limit-raise'] },
    ],
    rejectedOpenerRebidCalls: ['Pass', '5D'],
    north: { S: 'K84', H: 'A72', D: 'QJ92', C: 'A85' },
    south: { S: 'Q62', H: 'KJ4', D: 'K8743', C: 'Q9' },
    east: { S: 'AJ97', H: '986', D: 'AT5', C: 'J73' },
    west: { S: 'T53', H: 'QT53', D: '6', C: 'KT642' },
  },
  {
    description: 'A seven-card agreed minor and outside singleton club favor minor game; ' +
                 '3NT would need stopper and entry judgment beyond the selected treatment.',
    practiceAuction: ['1D', 'Pass', '3D', 'Pass', '5D'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '3D', ruleIds: ['respond-to-minor-w/-limit-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '5D', ruleIds: ['opener-rebid-game-minor-after-minor-limit-raise'] },
    ],
    rejectedOpenerRebidCalls: ['Pass', '3NT'],
    north: { S: 'AQ4', H: 'K3', D: 'AKJ9864', C: '6' },
    south: { S: 'T82', H: 'Q74', D: 'QT753', C: 'AK' },
    east: { S: 'J73', H: 'A986', D: '', C: 'J97543' },
    west: { S: 'K965', H: 'JT52', D: '2', C: 'QT82' },
  },
  {
    description: '1D-3D-5D: Five-five minors, a heart void and a known nine-card diamond fit ' +
                 'justify considering minor game instead of an unprotected 3NT.',
    practiceAuction: ['1D', 'Pass', '3D', 'Pass', '5D'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '3D', ruleIds: ['respond-to-minor-w/-limit-raise'] }],
    expectedOpenerRebidCalls: [{ call: '5D', ruleIds: ['opener-rebid-game-minor-after-minor-limit-raise'] }],
    rejectedOpenerRebidCalls: ['3NT', 'Pass'],
    north: { S: 'K97', H: '', D: 'AJT65', C: 'AQ654' },
    east: { S: 'AQ42', H: 'J9732', D: '72', C: 'K7' },
    south: { S: 'JT8', H: 'AK', D: 'K943', C: 'JT93' },
    west: { S: '653', H: 'QT8654', D: 'Q8', C: '82' },
  },
  {
    description: '1C-2C-3NT: A seven-card AKQJ-headed club suit and basic outside stoppers ' +
                 'support 3NT despite the singleton ace; five clubs also qualifies.',
    practiceAuction: ['1C', 'Pass', '2C', 'Pass', '3NT'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-simple-raise'] },
      { call: '5C', ruleIds: ['opener-rebid-game-minor-after-minor-simple-raise'] },
    ],
    expectedOpenerRebidCallOrder: [['3NT', '5C']],
    rejectedOpenerRebidCalls: ['Pass', '3C'],
    north: { S: 'A', H: 'K7', D: 'Q82', C: 'AKQJ864' },
    east: { S: 'KJT85', H: 'T984', D: 'J954', C: '' },
    south: { S: 'Q73', H: 'Q3', D: 'A76', C: 'T9532' },
    west: { S: '9642', H: 'AJ652', D: 'KT3', C: '7' },
  },
];

///
//// Opener rebids after a natural invitational 2NT response to a minor opening
///

export const OPENER_REBID_AFTER_MINOR_2NT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1C-2NT-Pass: a 12-HCP opener declines responder\'s natural 11-HCP game invitation.',
    practiceAuction: ['1C', 'Pass', '2NT', 'Pass', 'Pass'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-2nt'] },
    ],
    rejectedOpenerRebidCalls: ['3NT'],
    north: { S: 'K83', H: 'Q72', D: 'A92', C: 'QJ85' },
    south: { S: 'AQ6', H: 'J84', D: 'KJ7', C: 'T964' },
    east: { S: 'JT95', H: '953', D: 'QT3', C: 'K72' },
    west: { S: '742', H: 'AKT6', D: '8654', C: 'A3' },
  },
  {
    description: '1D-2NT-3NT: at 13 HCP the invitation is a judgment case, so both Pass and 3NT ' +
                 'remain supported choices.',
    practiceAuction: ['1D', 'Pass', '2NT', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-2nt'] },
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-2nt'] },
    ],
    north: { S: 'K84', H: 'A72', D: 'KQ92', C: 'J85' },
    south: { S: 'AQ6', H: 'J84', D: 'J73', C: 'K964' },
    east: { S: 'JT75', H: 'KQ93', D: '654', C: 'Q2' },
    west: { S: '932', H: 'T65', D: 'AT8', C: 'AT73' },
  },
  {
    description: '1C-2NT-3NT: 11 balanced HCP with no four-card major or diamond suit ' +
                 'make responder\'s natural invitation apt; 14-HCP opener accepts.',
    practiceAuction: ['1C', 'Pass', '2NT', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-2nt'] },
    ],
    rejectedOpenerRebidCalls: ['Pass'],
    north: { S: 'K84', H: 'A72', D: 'Q92', C: 'KQ85' },
    south: { S: 'AQ6', H: 'KJ4', D: 'J73', C: 'T962' },
    east: { S: 'J72', H: 'T65', D: 'AT54', C: 'J73' },
    west: { S: 'T953', H: 'Q983', D: 'K86', C: 'A4' },
  },
  {
    description: '1C-2NT-3NT: responder is balanced with no four-card major or diamond suit. ' +
                 'The 16-HCP 3-2-2-6 opener accepts despite being unbalanced.',
    practiceAuction: ['1C', 'Pass', '2NT', 'Pass', '3NT'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-minor-2nt'] },
    ],
    rejectedOpenerRebidCalls: ['Pass'],
    north: { S: 'AK3', H: 'Q7', D: 'A9', C: 'QJ9864' },
    south: { S: 'QJ5', H: 'A84', D: 'KJ3', C: 'T532' },
    east: { S: '9764', H: 'T63', D: '765', C: 'AK7' },
    west: { S: 'T82', H: 'KJ952', D: 'QT842', C: '' },
  },
];

///
//// Opener rebids after responder places game in 3NT after a minor opening
///

export const OPENER_REBID_AFTER_MINOR_3NT_TEST_DEALS: RuleTestDeal[] = [
  {
    description: '1C-3NT-Pass: 14-HCP balanced responder places the contract in notrump game; ' +
                 'an ordinary 13-HCP opener respects the signoff.',
    practiceAuction: ['1C', 'Pass', '3NT', 'Pass', 'Pass'],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '3NT', ruleIds: ['respond-to-minor-w/-3nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-3nt'] },
    ],
    rejectedOpenerRebidCalls: ['4NT'],
    north: { S: 'K84', H: 'Q72', D: 'A92', C: 'KJ85' },
    south: { S: 'AQ6', H: 'KJ4', D: 'KJ7', C: 'T964' },
    east: { S: 'T97', H: 'T95', D: 'Q6543', C: 'A3' },
    west: { S: 'J532', H: 'A863', D: 'T8', C: 'Q72' },
  },
  {
    description: '1D-3NT: an 18-HCP 5-4-2-2 opener can either take the sure game or invite slam ' +
                 'quantitatively with 4NT; the slam try is presented ahead of Pass.',
    practiceAuction: ['1D', 'Pass', '3NT', 'Pass', '4NT'],
    expectedOpeningCalls: [
      { call: '1D', ruleIds: ['open-convenient-minor'] },
    ],
    expectedResponseCalls: [
      { call: '3NT', ruleIds: ['respond-to-minor-w/-3nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '4NT', ruleIds: ['opener-rebid-4nt-quantitative-after-suit-3nt'] },
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-3nt'] },
    ],
    expectedOpenerRebidCallOrder: [['4NT', 'Pass']],
    north: { S: 'AQ', H: 'KJ', D: 'AQJ84', C: 'J762' },
    south: { S: 'K73', H: 'AQ4', D: 'K62', C: 'Q853' },
    east: { S: 'J9865', H: 'T752', D: '3', C: 'K94' },
    west: { S: 'T42', H: '9863', D: 'T975', C: 'AT' },
  },
];
