/// Opener rebidding after selected opponent interference test deals.
///
/// `import type` is erased by TypeScript when JavaScript is emitted. Although
/// test-deals-registry.ts imports these values, this type import creates no runtime cycle.
///
import type { RuleTestDeal } from './test-deals-registry';

/// These deals exercise selected opener continuations after interference: reviewed natural
/// responses, artificial competitive calls, and the first advancer-action families.  Advancer
/// competition is included only where opener's continuation has been explicitly modeled.
export const OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS: RuleTestDeal[] = [
  //// Natural 1NT overcall -- Minimum opener rebid
  {
    description: '1H-(1NT)-2D-(Pass)-Pass: nine HCP plus three heart length points give ' +
                 'a legitimate 1H opening, but this is still a minimum after the weak 2D response.',
    practiceAuction: ['1H', '1NT', '2D', 'Pass', 'Pass'],
    practiceGuidance: [{ auctionIndex: 0, seat: 'N', text: 'Nine HCP and a seven-card heart ' +
      'suit give twelve opening points including length; this is not a strong opener.' }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '1NT', ruleIds: ['overcall-natural-1nt-with-stopper'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-over-1nt-new-suit-two-level'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-opponent-1nt-weak-new-suit',
    ] }],
    north: { S: 'K42', H: 'KQJ9876', D: '73', C: '5' },
    east: { S: 'AQ96', H: 'A53', D: 'K54', C: 'KJ9' },
    south: { S: 'T83', H: '2', D: 'AJT962', C: 'QT2' },
    west: { S: 'J75', H: 'T4', D: 'Q8', C: 'A87643' },
  },
  //// Additional competition after responder acts
  // Opener must account for advancer acting after responder has already bid.
  {
    description: '1H-(2D)-3C-(3D)-3NT: responder\'s 3C remains game-forcing when the opponents ' +
                 'raise diamonds; opener has a genuine diamond stopper and no major fit.',
    practiceAuction: ['1H', '2D', '3C', '3D', '3NT'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['overcall-simple-suit-at-two-level'] }],
    expectedResponseCalls: [{ call: '3C', ruleIds: ['respond-over-suit-new-suit-three-level'] }],
    expectedAdvanceCalls: [{ call: '3D', ruleIds: [
      'advance-two-level-suit-overcall-after-responder-natural-action-simple-raise',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-overcall-three-level-forcing-response',
    ] }],
    north: { S: 'Q83', H: 'A8754', D: 'AQ', C: '952' },
    east: { S: 'AK64', H: '2', D: 'KJT987', C: '64' },
    south: { S: 'J52', H: 'KT', D: '2', C: 'AKQT873' },
    west: { S: 'T97', H: 'QJ963', D: '6543', C: 'J' },
  },
  {
    description: '1D-(1S)-2D-(3D)-Pass: advancer cuebids diamonds artificially to show strong ' +
                 'spade support. A minimum diamond opener can defend rather than bid again.',
    dealer: 'N', practiceAuction: ['1D', '1S', '2D', '3D', 'Pass'],
    practiceGuidance: [{ auctionIndex: 4, seat: 'N', text: 'West\'s 3D is an artificial spade ' +
      'support cuebid, not a natural contract. Minimum opener need not bid again.' }],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedAdvanceCalls: [{ call: '3D', ruleIds: [
      'advance-one-level-suit-overcall-after-responder-raise-support-cuebid',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-advancer-support-cuebid',
    ] }],
    north: { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' },
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    south: { S: '43', H: '985', D: '96532', C: 'AQ2' },
    west: { S: 'T95', H: 'KQJT', D: 'KT', C: 'JT75' },
  },
  {
    description: '1H-(Double)-2H-(3H)-Pass: advancer cuebids opener\'s suit artificially ' +
                 'after a takeout Double, not to play hearts. Minimum opener can defend.',
    dealer: 'N', practiceAuction: ['1H', 'Double', '2H', '3H', 'Pass'],
    practiceGuidance: [{ auctionIndex: 2, seat: 'S', text: 'Five low hearts support ' +
      'a simple, nonforcing 2H. A weak preemptive 3H is also a competitive option, ' +
      'but is not a stronger limit raise; weigh vulnerability and outside tricks.' }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: [
      'overcall-takeout-double-with-unbid-suit-support',
    ] }],
    expectedResponseCalls: [{ call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] }],
    expectedAdvanceCalls: [{ call: '3H', ruleIds: [
      'advance-takeout-double-after-responder-raise-strong-cuebid',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-advancer-support-cuebid',
    ] }],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'A984', H: '2', D: 'KJ82', C: 'K976' },
    south: { S: '53', H: '87543', D: '764', C: 'AJ2' },
    west: { S: 'QJT6', H: 'QJ', D: 'AT9', C: 'QT83' },
  },
  {
    description: '1D-(1S)-1NT-(2S)-Pass: after a natural 1NT response and an opposing spade ' +
                 'raise, a minimum semi-balanced opener can defend rather than overbid.',
    dealer: 'N', practiceAuction: ['1D', '1S', '1NT', '2S', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-over-suit-natural-notrump'] }],
    expectedAdvanceCalls: [{ call: '2S', ruleIds: [
      'advance-one-level-suit-overcall-after-responder-natural-action-simple-raise',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-overcall-natural-1nt-minimum',
    ] }],
    north: { S: '82', H: 'A435', D: 'AKJ74', C: 'Q3' },
    east: { S: 'AQJ96', H: '762', D: '82', C: 'K96' },
    south: { S: 'KT7', H: 'QJ8', D: 'T93', C: 'T724' },
    west: { S: '543', H: 'KT9', D: 'Q65', C: 'AJ85' },
  },
  //// Natural forcing one-level response after interference
  {
    description: '1C-(1D)-1H-(Pass)-1S: responder kept a natural forcing one-level meaning, so ' +
                 'opener can still show four spades economically.',
    practiceAuction: ['1C', '1D', '1H', 'Pass', '1S'],
    practiceGuidance: [
      { auctionIndex: 0, seat: 'N', text: 'North opens the five-card club suit; ' +
        'four spades are not sufficient to open 1S.' },
      { auctionIndex: 1, seat: 'E', text: 'East has seven diamonds but enough honor strength ' +
        'and outside values for a natural overcall rather than a weak jump.' },
      { auctionIndex: 4, seat: 'N', text: 'East’s interference did not cancel South’s forcing ' +
        'one-level 1H response. North can now show four spades at the cheapest level.' },
    ],
    expectedOpeningCalls: [
      { call: '1C', ruleIds: ['open-convenient-minor'] },
    ],
    expectedOvercallCalls: [
      { call: '1D', ruleIds: ['overcall-simple-suit-at-one-level'] },
    ],
    expectedResponseCalls: [
      { call: '1H', ruleIds: ['respond-over-suit-new-suit-one-level'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-suit-overcall-after-responder-natural-action-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '1S', ruleIds: ['opener-rebid-second-suit-after-minor-one-level-new-suit'] },
    ],
    north: { S: 'AK64', H: '2', D: '963', C: 'KQ972' },
    east: { S: 'T2', H: 'KQ', D: 'AKQT872', C: 'J3' },
    south: { S: 'J873', H: 'AT96', D: '54', C: 'A84' },
    west: { S: 'Q95', H: 'J87543', D: 'J', C: 'T65' },
  },
  {
    description: '1H-(Double)-1S-(Pass)-1NT: the forcing natural one-level response keeps its ' +
                 'ordinary meaning, so a minimum balanced opener can still rebid 1NT.',
    dealer: 'N',
    practiceAuction: ['1H', 'Double', '1S', 'Pass', '1NT'],
    expectedOpeningCalls: [
      { call: '1H', ruleIds: ['open-five-card-major'] },
    ],
    expectedOvercallCalls: [
      { call: 'Double', ruleIds: ['overcall-takeout-double-with-unbid-suit-support'] },
    ],
    expectedResponseCalls: [
      { call: '1S', ruleIds: ['respond-after-double-new-suit-one-level'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-takeout-double-after-responder-natural-action-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '1NT', ruleIds: ['opener-rebid-1nt-after-major-one-level-new-suit'] },
    ],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'AQJ4', H: '2', D: 'K874', C: 'QJ86' },
    south: { S: 'T986', H: 'QJ5', D: 'AJ6', C: 'A73' },
    west: { S: '53', H: '8743', D: 'T92', C: 'KT92' },
  },
  //// Negative Double -- Opener shows responder's implied suit
  {
    description: '1D-(1S)-Double-(Pass)-2H: minimum opener shows four hearts economically after ' +
                 'responder’s negative Double.',
    practiceAuction: ['1D', '1S', 'Double', 'Pass', '2H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-suit-overcall-after-negative-double-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2H', ruleIds: ['opener-rebid-implied-suit-after-negative-double-minimum'] },
    ],
    north: { S: '943', H: 'KQ84', D: 'AJ74', C: 'A8' },
    east: { S: 'AQJT86', H: '32', D: '5', C: 'KQJ6' },
    south: { S: '75', H: 'AJT6', D: 'Q93', C: 'T954' },
    west: { S: 'K2', H: '975', D: 'KT862', C: '732' },
  },
  {
    description: '1D-(1S)-Double-(Pass)-3H: medium opener jumps one level in responder’s implied ' +
                 'major after the negative Double.',
    practiceAuction: ['1D', '1S', 'Double', 'Pass', '3H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-suit-overcall-after-negative-double-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3H', ruleIds: ['opener-rebid-jump-implied-suit-after-negative-double-medium'] },
    ],
    north: { S: 'K43', H: 'AQJ8', D: 'A8742', C: '9' },
    east: { S: 'AQJT86', H: '32', D: '5', C: 'KQJ6' },
    south: { S: '75', H: 'KT76', D: 'Q93', C: 'AT54' },
    west: { S: '92', H: '954', D: 'KJT6', C: '8732' },
  },
  {
    description: '1D-(1S)-Double-(Pass)-4H: maximum opener bids game with the implied heart fit.',
    practiceAuction: ['1D', '1S', 'Double', 'Pass', '4H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-suit-overcall-after-negative-double-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '4H', ruleIds: ['opener-rebid-game-major-after-negative-double-maximum'] },
    ],
    north: { S: 'K43', H: 'AKQ8', D: 'AK742', C: 'Q' },
    east: { S: 'AQJT86', H: '63', D: '5', C: 'KJ76' },
    south: { S: '75', H: 'JT75', D: 'Q93', C: 'AT54' },
    west: { S: '92', H: '942', D: 'JT86', C: '9832' },
  },
  //// 1NT opening -- Opener after responder bids over interference
  {
    description: '1NT-(DONT 2H)-2NT-(Pass)-3NT: a maximum 1NT opener accepts responder’s natural ' +
                 'invitation with both DONT majors stopped.',
    practiceAuction: ['1NT', '2H', '2NT', 'Pass', '3NT'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [
      { call: '2NT', ruleIds: ['respond-after-dont-majors-2nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3NT', ruleIds: ['opener-rebid-3nt-after-1nt-2nt-invitation'] },
    ],
    north: { S: 'A62', H: 'K43', D: 'AQ4', C: 'A853' },
    east: { S: 'T953', H: 'AQ765', D: 'T98', C: 'K' },
    south: { S: 'KQ4', H: 'JT98', D: 'J52', C: 'J76' },
    west: { S: 'J87', H: '2', D: 'K763', C: 'QT942' },
  },
  {
    description: '1NT-(DONT 2H)-3NT-(Pass)-Pass: responder’s natural game signoff keeps its ordinary ' +
                 'meaning after the selected interference.',
    practiceAuction: ['1NT', '2H', '3NT', 'Pass', 'Pass'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [
      { call: '3NT', ruleIds: ['respond-after-dont-majors-3nt'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-nt-natural-nt-signoff'] },
    ],
    north: { S: 'A62', H: 'K43', D: 'AQ4', C: 'A853' },
    east: { S: 'T953', H: 'AQ765', D: 'T98', C: 'K' },
    south: { S: 'KQ4', H: 'JT98', D: 'K52', C: 'J76' },
    west: { S: 'J87', H: '2', D: 'J763', C: 'QT942' },
  },
  //// One-level suit opening -- Opener after responder acts in competition
  {
    description: '1H-(2D)-2H-(Pass)-Pass: the ordinary simple raise keeps its meaning after a ' +
                 'natural overcall, so a minimum opener can still stop at two hearts.',
    practiceAuction: ['1H', '2D', '2H', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['overcall-simple-suit-at-two-level'] }],
    expectedResponseCalls: [
      { call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-two-level-suit-overcall-after-responder-raise-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'K83', H: 'AQJ74', D: 'AT4', C: '95' },
    east: { S: 'AQT', H: '62', D: 'KQJ985', C: '73' },
    south: { S: 'J976', H: 'KT9', D: '763', C: 'A82' },
    west: { S: '542', H: '853', D: '2', C: 'KQJT64' },
  },
  {
    description: '1H-(1S)-2C-(Pass)-2NT: responder’s competitive 2C is forcing one round but ' +
                 'not game forcing; a minimum balanced opener with a spade stopper rebids 2NT.',
    practiceAuction: ['1H', '1S', '2C', 'Pass', '2NT'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [
      { call: '2C', ruleIds: ['respond-over-suit-new-suit-two-level'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-suit-overcall-after-responder-natural-action-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '2NT', ruleIds: ['opener-rebid-2nt-after-overcall-two-level-new-suit'] },
    ],
    north: { S: 'K72', H: 'AKT94', D: 'QJ3', C: '83' },
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    south: { S: 'T9', H: 'QJ', D: 'AT97', C: 'AQJT5' },
    west: { S: '543', H: '853', D: 'K6542', C: '72' },
  },
  {
    description: '1H-(Double)-2H-(Pass)-Pass: a simple raise keeps its ordinary 6-10 meaning ' +
                 'after a takeout Double, so a minimum opener may Pass.',
    practiceAuction: ['1H', 'Double', '2H', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [
      { call: 'Double', ruleIds: ['overcall-takeout-double-with-unbid-suit-support'] },
    ],
    expectedResponseCalls: [
      { call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-takeout-double-after-responder-raise-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'AQJ4', H: '2', D: 'K874', C: 'QJ86' },
    south: { S: 'T986', H: 'QJ5', D: 'A96', C: '973' },
    west: { S: '53', H: '8743', D: 'JT2', C: 'AKT2' },
  },
  {
    description: '1H-(Double)-1NT-(Pass)-Pass: responder’s 1NT is natural and nonforcing, so ' +
                 'a minimum opener does not manufacture another bid.',
    practiceAuction: ['1H', 'Double', '1NT', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [
      { call: 'Double', ruleIds: ['overcall-takeout-double-with-unbid-suit-support'] },
    ],
    expectedResponseCalls: [
      { call: '1NT', ruleIds: ['respond-after-double-natural-1nt'] },
    ],
    expectedAdvanceCalls: [
      { call: 'Pass', ruleIds: ['advance-takeout-double-after-responder-natural-action-pass'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-double-natural-1nt-minimum'] },
    ],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'AQJ4', H: '2', D: 'K874', C: 'QJ86' },
    south: { S: 'T986', H: 'QJ5', D: 'A96', C: '973' },
    west: { S: '53', H: '8743', D: 'JT2', C: 'AKT2' },
  },
  //// Opener after advancer raises or bids naturally
  {
    description: '1S-(2H)-2S-(3H)-Pass: after both sides find fits, a minimum opener can defend ' +
                 'rather than manufacture another spade bid.',
    dealer: 'N',
    practiceAuction: ['1S', '2H', '2S', '3H', 'Pass'],
    expectedOpeningCalls: [{ call: '1S', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-simple-suit-at-two-level'] }],
    expectedResponseCalls: [
      { call: '2S', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [
      { call: '3H', ruleIds: ['advance-two-level-suit-overcall-after-responder-raise-simple-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'AKJ74', H: 'K82', D: 'Q93', C: '65' },
    east: { S: 'Q3', H: 'AQJ965', D: 'K86', C: '72' },
    south: { S: '852', H: '3', D: 'T742', C: 'AKT84' },
    west: { S: 'T96', H: 'T74', D: 'AJ5', C: 'QJ93' },
  },
  {
    description: '1H-(Double)-2H-(2S)-Pass: advancer’s natural spade competition does not make ' +
                 'responder’s simple heart raise forcing.',
    dealer: 'N',
    practiceAuction: ['1H', 'Double', '2H', '2S', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [
      { call: 'Double', ruleIds: ['overcall-takeout-double-with-unbid-suit-support'] },
    ],
    expectedResponseCalls: [
      { call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [
      { call: '2S', ruleIds: ['advance-takeout-double-after-responder-raise-new-suit-two-level'] },
    ],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'A984', H: '2', D: 'KJ82', C: 'K976' },
    south: { S: '3', H: '87543', D: '764', C: 'AQJ2' },
    west: { S: 'QJT65', H: 'QJ', D: 'AT9', C: 'T83' },
  },
  {
    description: '1D-(1S)-Double-(2S)-3D: after advancer raises, a minimum opener without the ' +
                 'implied heart fit can still describe a six-card diamond suit.',
    dealer: 'N',
    practiceAuction: ['1D', '1S', 'Double', '2S', '3D'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: '2S', ruleIds: ['advance-one-level-suit-overcall-after-negative-double-simple-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3D', ruleIds: ['opener-rebid-repeat-opening-suit-after-negative-double'] },
    ],
    north: { S: 'A97', H: '87', D: 'QJ9865', C: 'K3' },
    east: { S: 'KQJ52', H: 'AJT96', D: 'A2', C: '7' },
    south: { S: '86', H: 'KQ42', D: '4', C: 'QJ9852' },
    west: { S: 'T43', H: '53', D: 'KT73', C: 'AT64' },
  },
  {
    description: '1D-(1S)-Double-(2S)-3H: medium opener keeps competing in responder’s implied ' +
                 'major, but the opponent raise has consumed the old jump step.',
    dealer: 'N',
    practiceAuction: ['1D', '1S', 'Double', '2S', '3H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: '2S', ruleIds: ['advance-one-level-suit-overcall-after-negative-double-simple-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '3H', ruleIds: ['opener-rebid-implied-suit-after-negative-double-competition-medium'] },
    ],
    rejectedOpenerRebidCalls: ['4H'],
    north: { S: 'Q4', H: 'AK25', D: 'AQJT8', C: '52' },
    east: { S: 'KJT63', H: '84', D: '542', C: 'AK8' },
    south: { S: 'A87', H: 'T763', D: 'K6', C: 'T964' },
    west: { S: '925', H: 'QJ9', D: '973', C: 'QJ73' },
  },
  {
    description: '1D-(1S)-Double-(2S)-4H: maximum opener still drives to game after advancer ' +
                 'raises the overcall.',
    dealer: 'N',
    practiceAuction: ['1D', '1S', 'Double', '2S', '4H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [
      { call: '2S', ruleIds: ['advance-one-level-suit-overcall-after-negative-double-simple-raise'] },
    ],
    expectedOpenerRebidCalls: [
      { call: '4H', ruleIds: ['opener-rebid-game-major-after-negative-double-maximum'] },
    ],
    rejectedOpenerRebidCalls: ['3H'],
    north: { S: 'Q4', H: 'AK25', D: 'AQJT86', C: '2' },
    east: { S: 'KJT63', H: '84', D: '542', C: 'AK8' },
    south: { S: 'A87', H: 'T763', D: 'K', C: 'T9654' },
    west: { S: '925', H: 'QJ9', D: '973', C: 'QJ73' },
  },
  {
    description: '1H-(1S)-2H-(3C)-Pass: advancer introduces a natural suit, but a minimum opener ' +
                 'can still defend rather than manufacture another heart bid.',
    dealer: 'N',
    practiceAuction: ['1H', '1S', '2H', '3C', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [
      { call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [{ call: '3C', ruleIds: [
      'advance-one-level-suit-overcall-after-responder-raise-new-suit-three-level',
    ] }],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'K72', H: 'AQ964', D: 'K53', C: '83' },
    east: { S: 'QJT86', H: 'J72', D: '8', C: 'A964' },
    south: { S: '543', H: '853', D: 'Q7642', C: 'K2' },
    west: { S: 'A9', H: 'KT', D: 'AJT9', C: 'QJT75' },
  },
  {
    description: '1D-(1S)-2D-(Double)-Pass: a responsive Double does not force a minimum opener ' +
                 'to compete again.',
    dealer: 'N',
    practiceAuction: ['1D', '1S', '2D', 'Double', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedAdvanceCalls: [{ call: 'Double', ruleIds: [
      'advance-one-level-suit-overcall-after-responder-raise-responsive-double',
    ] }],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-minor-simple-raise'] },
    ],
    north: { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' },
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    south: { S: '543', H: '985', D: '6532', C: 'AQ2' },
    west: { S: 'T9', H: 'KQJT', D: 'KT9', C: 'JT75' },
  },
  {
    description: '1H-(Double)-2H-(Double)-Pass: 2H remains a defensible cautious raise ' +
                 'with six weak trumps after the takeout Double; advancer’s responsive ' +
                 'Double asks for a strain, and minimum opener Passes.',
    dealer: 'N',
    practiceAuction: ['1H', 'Double', '2H', 'Double', 'Pass'],
    practiceGuidance: [{ auctionIndex: 2, seat: 'S', text: '3H would be a WEAK ' +
      'preemptive jump raise in this competitive auction, not a strong limit raise. ' +
      'With six low hearts but limited tricks outside trumps, a cautious 2H is also ' +
      'defensible; vulnerability and playing strength affect the judgment.' }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: [
      'overcall-takeout-double-with-unbid-suit-support',
    ] }],
    expectedResponseCalls: [
      { call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] },
    ],
    expectedAdvanceCalls: [{ call: 'Double', ruleIds: [
      'advance-takeout-double-after-responder-raise-responsive-double',
    ] }],
    expectedOpenerRebidCalls: [
      { call: 'Pass', ruleIds: ['opener-rebid-pass-after-major-simple-raise'] },
    ],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'A984', H: '2', D: 'KJ82', C: 'K976' },
    south: { S: '53', H: 'J87543', D: '64', C: 'AJ2' },
    west: { S: 'QJT6', H: 'Q', D: 'AT97', C: 'QT83' },
  },
  //// Forcing natural response with further advancer competition
  {
    description: '1C-(1D)-1H-(1S)-Pass: responder’s one-level heart bid was forcing, but ' +
                 'advancer’s natural spade bid removes the obligation to manufacture a rebid ' +
                 'when a minimum opener has no selected descriptive continuation.',
    dealer: 'N', practiceAuction: ['1C', '1D', '1H', '1S', 'Pass'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1D', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-over-suit-new-suit-one-level'] }],
    expectedAdvanceCalls: [{ call: '1S', ruleIds: [
      'advance-suit-overcall-after-responder-natural-action-new-suit-one-level',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-forcing-response-advancer-competition-minimum',
    ] }],
    north: { S: '9753', H: 'A7', D: 'AJ', C: 'AJ943' },
    east: { S: 'KQ', H: '843', D: 'KT8754', C: '72' },
    south: { S: 'T', H: 'KJT95', D: 'Q932', C: 'K86' },
    west: { S: 'AJ8642', H: 'Q62', D: '6', C: 'QT5' },
  },
  {
    description: '1H-(1S)-2C-(2D)-3C: responder’s competitive 2C promises five or more clubs, ' +
                 'so three-card opener support is enough to raise naturally after advancer bids.',
    dealer: 'N', practiceAuction: ['1H', '1S', '2C', '2D', '3C'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-over-suit-new-suit-two-level'] }],
    expectedAdvanceCalls: [{ call: '2D', ruleIds: [
      'advance-suit-overcall-after-responder-natural-action-new-suit-two-level',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: [
      'opener-rebid-support-after-forcing-response-advancer-competition',
    ] }],
    north: { S: 'T', H: 'AJ854', D: 'QJ52', C: 'KT6' },
    east: { S: 'KQJ96', H: '9732', D: 'K86', C: '2' },
    south: { S: '8432', H: 'KQ6', D: 'A', C: 'J9874' },
    west: { S: 'A75', H: 'T', D: 'T9743', C: 'AQ53' },
  },
  {
    description: '1H-(2D)-2S-(3D)-3S: responder’s forcing 2S promises five or more spades, so ' +
                 'opener can support with three cards at the cheapest level advancer leaves.',
    dealer: 'N', practiceAuction: ['1H', '2D', '2S', '3D', '3S'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['overcall-simple-suit-at-two-level'] }],
    expectedResponseCalls: [{ call: '2S', ruleIds: ['respond-over-suit-new-suit-two-level'] }],
    expectedAdvanceCalls: [{ call: '3D', ruleIds: [
      'advance-two-level-suit-overcall-after-responder-natural-action-simple-raise',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3S', ruleIds: [
      'opener-rebid-support-after-forcing-response-advancer-competition',
    ] }],
    north: { S: 'K832', H: 'AQJ74', D: 'AT', C: '95' },
    east: { S: 'AQT', H: '62', D: 'KQJ985', C: '73' },
    south: { S: 'J9764', H: '85', D: '4', C: 'AKQ64' },
    west: { S: '5', H: 'KT93', D: '7632', C: 'JT82' },
  },
  {
    description: '1C-(Double)-1H-(1S)-1NT: the one-level heart response remains forcing, and a ' +
                 'minimum balanced opener can still make the original natural 1NT rebid when ' +
                 'the opponents’ natural spade suit is stopped.',
    dealer: 'N', practiceAuction: ['1C', 'Double', '1H', '1S', '1NT'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: [
      'overcall-takeout-double-with-unbid-suit-support',
    ] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-after-double-new-suit-one-level'] }],
    expectedAdvanceCalls: [{ call: '1S', ruleIds: [
      'advance-takeout-double-after-responder-natural-action-new-suit-one-level',
    ] }],
    expectedOpenerRebidCalls: [{ call: '1NT', ruleIds: [
      'opener-rebid-nt-after-forcing-response-advancer-competition',
    ] }],
    north: { S: 'AK', H: 'T96', D: 'KT4', C: 'A9874' },
    east: { S: 'QT8', H: 'A54', D: 'A9876', C: 'Q2' },
    south: { S: 'J3', H: 'Q8732', D: 'QJ', C: 'KJ65' },
    west: { S: '976542', H: 'KJ', D: '532', C: 'T3' },
  },
  //// Negative Double with additional competitive contexts
  {
    description: '1H-(1S)-Double-(Pass)-2C: with both majors already named, responder’s negative ' +
                 'Double implies the minors and opener shows a four-card club fit economically.',
    dealer: 'N', practiceAuction: ['1H', '1S', 'Double', 'Pass', '2C'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: [
      'advance-suit-overcall-after-negative-double-pass',
    ] }],
    expectedOpenerRebidCalls: [{ call: '2C', ruleIds: [
      'opener-rebid-implied-suit-after-negative-double-minimum',
    ] }],
    north: { S: '2', H: 'AKJ84', D: 'K73', C: 'Q862' },
    east: { S: 'AQT965', H: '732', D: 'A8', C: 'J5' },
    south: { S: '874', H: 'Q6', D: 'QJ95', C: 'AKT4' },
    west: { S: 'KJ3', H: 'T95', D: 'T642', C: '973' },
  },
  {
    description: '1D-(1S)-Double-(2D)-2H: advancer’s strong support cuebid does not erase the ' +
                 'cheap heart fit responder’s negative Double already showed.',
    dealer: 'N', practiceAuction: ['1D', '1S', 'Double', '2D', '2H'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [{ call: '2D', ruleIds: [
      'advance-suit-overcall-after-negative-double-support-cuebid',
    ] }],
    expectedOpenerRebidCalls: [{ call: '2H', ruleIds: [
      'opener-rebid-implied-suit-after-negative-double-competition-minimum',
    ] }],
    north: { S: '43', H: 'AQ84', D: 'AJ742', C: 'Q8' },
    east: { S: 'AKJT86', H: '32', D: 'T5', C: 'J76' },
    south: { S: '75', H: 'JT96', D: 'Q93', C: 'KT95' },
    west: { S: 'Q92', H: 'K75', D: 'K86', C: 'A432' },
  },
  {
    description: '1C-(1S)-Double-(2D)-2H: advancer can introduce a natural side suit, while ' +
                 'opener still shows responder’s implied four-card heart fit economically.',
    dealer: 'N', practiceAuction: ['1C', '1S', 'Double', '2D', '2H'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [{ call: '2D', ruleIds: [
      'advance-suit-overcall-after-negative-double-new-suit-two-level',
    ] }],
    expectedOpenerRebidCalls: [{ call: '2H', ruleIds: [
      'opener-rebid-implied-suit-after-negative-double-competition-minimum',
    ] }],
    north: { S: '43', H: 'KQ84', D: 'Q3', C: 'AJ742' },
    east: { S: 'AKJT86', H: '932', D: '752', C: '6' },
    south: { S: '75', H: 'AJT6', D: 'J94', C: 'KT95' },
    west: { S: 'Q92', H: '75', D: 'AKT86', C: 'Q83' },
  },
  {
    description: '1D-(1S)-Double-(3S)-Pass: advancer’s preemptive raise consumes the cheap ' +
                 'continuations, so a minimum opener without an implied fit or other selected ' +
                 'description can Pass and leave responder another turn.',
    dealer: 'N', practiceAuction: ['1D', '1S', 'Double', '3S', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-suit-negative-double'] }],
    expectedAdvanceCalls: [{ call: '3S', ruleIds: [
      'advance-one-level-suit-overcall-after-negative-double-preemptive-raise',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-negative-double-competition-minimum',
    ] }],
    north: { S: '74', H: 'KQ3', D: 'AJT86', C: 'Q82' },
    east: { S: 'AKJT9', H: '76', D: 'K4', C: 'J965' },
    south: { S: 'Q3', H: 'AJT8', D: 'Q93', C: 'KT74' },
    west: { S: '8652', H: '9542', D: '752', C: 'A3' },
  },
  //// Natural notrump response -- Selected opener continuation
  {
    description: '1D-(1S)-1NT-(Pass)-Pass: responder’s 1NT is natural, balanced, and stopped; ' +
                 'a minimum semi-balanced opener can leave the contract there.',
    practiceAuction: ['1D', '1S', '1NT', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['overcall-simple-suit-at-one-level'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-over-suit-natural-notrump'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: [
      'advance-suit-overcall-after-responder-natural-action-pass',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-overcall-natural-1nt-minimum',
    ] }],
    north: { S: '872', H: 'A43', D: 'AKJ74', C: 'Q3' },
    east: { S: 'AQJ96', H: '762', D: '8', C: 'K964' },
    south: { S: 'KT5', H: 'QJ8', D: 'Q95', C: 'JT85' },
    west: { S: '43', H: 'KT95', D: 'T632', C: 'A72' },
  },
  //// Game-forcing three-level response after a suit overcall
  {
    description: '1H-(2D)-3C-(Pass)-3NT: responder’s three-level club bid is game forcing, ' +
                 'and a balanced opener with the diamond stopper can place the contract in 3NT.',
    practiceAuction: ['1H', '2D', '3C', 'Pass', '3NT'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['overcall-simple-suit-at-two-level'] }],
    expectedResponseCalls: [{ call: '3C', ruleIds: [
      'respond-over-suit-new-suit-three-level',
    ] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: [
      'advance-suit-overcall-after-responder-natural-action-pass',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-overcall-three-level-forcing-response',
    ] }],
    north: { S: 'K83', H: 'AJ874', D: 'AT4', C: '95' },
    east: { S: 'AQT', H: '62', D: 'KQJ985', C: '73' },
    south: { S: 'J97', H: 'KT', D: '632', C: 'AKQ84' },
    west: { S: '6542', H: 'Q953', D: '7', C: 'JT62' },
  },
  //// 1NT opening -- Selected responses after DONT (2H shows both majors).
  // Natural minor responses and stopped notrump are selected; an unagreed Double
  // or spade cuebid does not masquerade as a natural takeout action.
  {
    description: '1NT-(DONT 2H)-3C-(Pass)-3NT: a constructive club suit, not a ' +
                 'spade takeout Double, leads opener to game with both major stoppers.',
    practiceAuction: ['1NT', '2H', '3C', 'Pass', '3NT'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [{ call: '3C', ruleIds: [
      'respond-after-dont-majors-natural-minor',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-1nt-interference-natural-suit',
    ] }],
    north: { S: 'AK62', H: 'K53', D: 'AQ4', C: '853' },
    east: { S: 'JT74', H: 'AQJT9', D: 'JT9', C: '2' },
    south: { S: 'Q85', H: '72', D: 'K83', C: 'KQ974' },
    west: { S: '93', H: '864', D: '7652', C: 'AJT6' },
  },
  {
    description: '1NT-(DONT 2H)-3D-(Pass)-3NT: a good long minor and 10+ HCP ' +
                 'allow a constructive natural response; opener stops both majors.',
    practiceAuction: ['1NT', '2H', '3D', 'Pass', '3NT'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [{ call: '3D', ruleIds: [
      'respond-after-dont-majors-natural-minor',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-1nt-interference-natural-suit',
    ] }],
    north: { S: 'A62', H: 'K53', D: 'A853', C: 'AQ4' },
    east: { S: 'J874', H: 'AQJT9', D: '2', C: 'JT9' },
    south: { S: 'QT5', H: '72', D: 'KQT974', C: 'K3' },
    west: { S: 'K93', H: '864', D: 'J6', C: '87652' },
  },
  {
    description: '1NT-(DONT 2H)-3C-(Pass)-Pass: constructive natural clubs ' +
                 'can be passed by a minimum opener missing the heart stopper.',
    practiceAuction: ['1NT', '2H', '3C', 'Pass', 'Pass'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [{ call: '3C', ruleIds: [
      'respond-after-dont-majors-natural-minor',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-pass-after-1nt-interference-natural-suit',
    ] }],
    north: { S: 'AK853', H: '53', D: 'A42', C: 'A62' },
    east: { S: 'QJT9', H: 'AQJT8', D: '985', C: '4' },
    south: { S: '64', H: 'K94', D: 'Q76', C: 'KQJT8' },
    west: { S: '72', H: '762', D: 'KJT3', C: '9753' },
  },
  {
    description: '1NT-(DONT 2H)-3D-(Pass)-3NT: a maximum opener ' +
                 'with both major stoppers chooses game after a good natural minor.',
    practiceAuction: ['1NT', '2H', '3D', 'Pass', '3NT'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [{ call: '3D', ruleIds: [
      'respond-after-dont-majors-natural-minor',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-1nt-interference-natural-suit',
    ] }],
    north: { S: 'A853', H: 'K53', D: 'A62', C: 'AQ4' },
    east: { S: 'QJT9', H: 'AQJT8', D: '4', C: '985' },
    south: { S: 'K64', H: '94', D: 'KQJT8', C: 'J76' },
    west: { S: '72', H: '762', D: '9753', C: 'KT32' },
  },
  {
    description: '1NT-(DONT 2H)-3C-(Pass)-3NT: responder is constructive with good clubs ' +
                 'and 10+ HCP, and opener has the stoppers in both DONT majors.',
    practiceAuction: ['1NT', '2H', '3C', 'Pass', '3NT'],
    requiredSystem: { dont: true },
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-dont-majors'] }],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedResponseCalls: [{ call: '3C', ruleIds: [
      'respond-after-dont-majors-natural-minor',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-3nt-after-1nt-interference-natural-suit',
    ] }],
    north: { S: 'A62', H: 'K53', D: 'AQ4', C: 'A853' },
    east: { S: 'J953', H: 'AQJT9', D: 'JT9', C: 'T' },
    south: { S: 'K84', H: '72', D: 'K86', C: 'KQJ76' },
    west: { S: 'QT7', H: '864', D: '7532', C: '942' },
  },

  //// After a preemptive jump overcall -- Selected opener rebids
  // Responder acts over a jump overcall; opener makes the first selected continuation.
  {
    description: '1H-(2S)-3H-(Pass)-Pass: a minimum opener accepts responder\'s nonforcing ' +
                 'three-level raise rather than pushing to game.',
    practiceAuction: ['1H', '2S', '3H', 'Pass', 'Pass'],
    expectedResponseCalls: [{ call: '3H', ruleIds: ['respond-over-jump-raise-cheapest-to-three'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-after-jump-overcall-nonforcing-pass',
    ] }],
    north: { S: '872', H: 'AKT96', D: 'AQ3', C: '54' },
    east: { S: 'AQJ965', H: '43', D: '84', C: 'T97' },
    south: { S: 'T4', H: '752', D: 'KJ952', C: 'A62' },
    west: { S: 'K3', H: 'QJ8', D: 'T76', C: 'KQJ83' },
  },
  {
    description: '1C-(2D)-2S-(Pass)-3S: responder\'s forcing five-card spade suit ' +
                 'needs only three-card opener support to establish a fit.',
    practiceAuction: ['1C', '2D', '2S', 'Pass', '3S'],
    expectedResponseCalls: [{ call: '2S', ruleIds: ['respond-over-jump-new-suit-two-level'] }],
    expectedOpenerRebidCalls: [{ call: '3S', ruleIds: [
      'opener-rebid-after-jump-overcall-natural-suit',
    ] }],
    north: { S: 'K72', H: 'A43', D: '83', C: 'AQJ74' },
    east: { S: '84', H: 'T65', D: 'KQJT97', C: '92' },
    south: { S: 'AJ963', H: 'K87', D: '42', C: 'K86' },
    west: { S: 'QT5', H: 'QJ92', D: 'A65', C: 'T53' },
  },
  {
    description: '1S-(3H)-Double-(Pass)-3S: without a four-card minor fit, opener ' +
                 'can repeat six spades instead of inventing a negative-Double fit.',
    practiceAuction: ['1S', '3H', 'Double', 'Pass', '3S'],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-jump-negative-double'] }],
    expectedOpenerRebidCalls: [{ call: '3S', ruleIds: [
      'opener-rebid-after-jump-overcall-natural-suit',
    ] }],
    north: { S: 'AKJ754', H: '82', D: 'AQ3', C: '65' },
    east: { S: '83', H: 'QJT9765', D: '87', C: 'A2' },
    south: { S: '6', H: 'A43', D: 'KT942', C: 'KQ43' },
    west: { S: 'QT92', H: 'K', D: 'J65', C: 'JT987' },
  },
  {
    description: '1H-(2S)-3S-(Pass)-4H: the support cuebid shows hearts, not ' +
                 'spades; opener returns directly to major game.',
    practiceAuction: ['1H', '2S', '3S', 'Pass', '4H'],
    expectedResponseCalls: [{ call: '3S', ruleIds: [
      'respond-over-jump-support-cuebid-major',
    ] }],
    expectedOpenerRebidCalls: [{ call: '4H', ruleIds: [
      'opener-rebid-after-jump-overcall-major-game',
    ] }],
    practiceGuidance: [{ auctionIndex: 4, seat: 'N',
      text: 'South cuebid East\'s spades artificially to promise heart support. ' +
            'North places the partnership in the agreed heart game.' }],
    north: { S: '872', H: 'AKT96', D: 'AQ3', C: '54' },
    east: { S: 'AQJ965', H: '43', D: '84', C: 'T97' },
    south: { S: '4', H: 'Q752', D: 'KJ92', C: 'AKQJ' },
    west: { S: 'KT3', H: 'J8', D: 'T765', C: '8632' },
  },
  {
    description: '1H-(2S)-2NT-(Pass)-Pass: responder has 11 balanced HCP, no heart fit, ' +
                 'a spade stopper, and no qualifying negative Double; minimum opener declines the invitation.',
    practiceAuction: ['1H', '2S', '2NT', 'Pass', 'Pass'],
    expectedResponseCalls: [{ call: '2NT', ruleIds: [
      'respond-over-jump-natural-notrump',
    ] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: [
      'opener-rebid-after-jump-overcall-nonforcing-pass',
    ] }],
    north: { S: '872', H: 'AKT96', D: 'AQ3', C: '54' },
    east: { S: 'AQJ965', H: '43', D: '4', C: 'JT97' },
    south: { S: 'KT4', H: 'Q2', D: 'K9768', C: 'K62' },
    west: { S: '3', H: 'J758', D: 'JT52', C: 'AQ83' },
  },
  {
    description: '1H-(2S)-3C-(Pass)-3NT: game-forcing natural clubs opposite a ' +
                 'balanced opener with a spade stopper make 3NT a descriptive game.',
    practiceAuction: ['1H', '2S', '3C', 'Pass', '3NT'],
    expectedResponseCalls: [{ call: '3C', ruleIds: [
      'respond-over-jump-new-suit-three-level',
    ] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: [
      'opener-rebid-after-jump-overcall-natural-nt',
    ] }],
    north: { S: 'A3', H: 'AKT96', D: 'Q84', C: '754' },
    east: { S: 'KQJ965', H: '43', D: 'K6', C: 'T86' },
    south: { S: 'T7', H: 'Q7', D: 'AJ92', C: 'KQJ93' },
    west: { S: '842', H: 'J852', D: 'T753', C: 'A2' },
  },
  {
    description: '1S-(3H)-Double-(Pass)-4C: opener has four clubs, so the negative ' +
                 'Double finds an economical minor fit even though the call is at level four.',
    practiceAuction: ['1S', '3H', 'Double', 'Pass', '4C'],
    expectedResponseCalls: [{ call: 'Double', ruleIds: ['respond-over-jump-negative-double'] }],
    expectedOpenerRebidCalls: [{ call: '4C', ruleIds: [
      'opener-rebid-after-jump-overcall-natural-suit',
    ] }],
    north: { S: 'AKJ75', H: '82', D: '63', C: 'KQ72' },
    east: { S: '83', H: 'QJT9765', D: 'K7', C: 'T4' },
    south: { S: 'Q64', H: 'A3', D: 'AQT4', C: 'AJ93' },
    west: { S: 'T92', H: 'K4', D: 'J9852', C: '865' },
  },
  //// Opening 1NT -- Natural defense continuations with DONT disabled
  {
    description: 'After natural 2H, responder Doubles for spades and advancer raises 3H; ' +
                 'the 1NT opener can still show the known spade fit at 3S.',
    dealer: 'N', requiredSystem: { dont: false },
    practiceAuction: ['1NT', '2H', 'Double', '3H', '3S'],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['overcall-natural-suit-vs-1nt'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: [
      'partner-of-1nt-after-interference-negative-double'] }],
    expectedAdvanceCalls: [{ call: '3H', ruleIds: [
      'advance-natural-vs-1nt-competitive-raise'] }],
    expectedOpenerRebidCalls: [{ call: '3S', ruleIds: [
      'opener-rebid-dont-off-fit-after-1nt-interference-double'] }],
    north: { S: 'AK63', H: '73', D: 'A43', C: 'A975' },
    east: { S: '94', H: 'KQJT96', D: 'KT6', C: '82' },
    south: { S: 'QJ52', H: 'A5', D: 'Q752', C: 'T43' },
    west: { S: 'T87', H: '842', D: 'J98', C: 'KQJ6' },
  },
  {
    description: 'After natural 2C, responder bids a nonforcing 2H; the middle 1NT opener ' +
                 'can invite with three-card heart support at 3H.',
    dealer: 'N', requiredSystem: { dont: false },
    practiceAuction: ['1NT', '2C', '2H', 'Pass', '3H'],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedOvercallCalls: [{ call: '2C', ruleIds: ['overcall-natural-suit-vs-1nt'] }],
    expectedResponseCalls: [{ call: '2H', ruleIds: [
      'partner-of-1nt-after-interference-natural-suit-two-level'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: [
      'advance-natural-vs-1nt-pass'] }],
    expectedOpenerRebidCalls: [{ call: '3H', ruleIds: [
      'opener-rebid-raise-major-after-1nt-interference-natural-suit'] }],
    north: { S: 'K976', H: 'K86', D: 'AQ6', C: 'A42' },
    east: { S: 'Q8', H: '53', D: '985', C: 'KQJT96' },
    south: { S: 'T543', H: 'AQJT9', D: 'KJ7', C: '8' },
    west: { S: 'AJ2', H: '742', D: 'T432', C: '753' },
  },
  {
    description: 'After natural 2S and responder negative Double promising hearts, ' +
                 'advancer Passes and the opener shows four hearts economically at 3H.',
    dealer: 'N', requiredSystem: { dont: false },
    practiceAuction: ['1NT', '2S', 'Double', 'Pass', '3H'],
    expectedOpeningCalls: [{ call: '1NT', ruleIds: ['open-1nt-balanced-15-17'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['overcall-natural-suit-vs-1nt'] }],
    expectedResponseCalls: [{ call: 'Double', ruleIds: [
      'partner-of-1nt-after-interference-negative-double'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: [
      'advance-natural-vs-1nt-pass'] }],
    expectedOpenerRebidCalls: [{ call: '3H', ruleIds: [
      'opener-rebid-dont-off-fit-after-1nt-interference-double'] }],
    north: { S: 'AT6', H: 'A652', D: 'A64', C: 'K73' },
    east: { S: 'KQJ742', H: 'KJ', D: '52', C: 'J64' },
    south: { S: '95', H: 'Q873', D: 'KQT8', C: 'Q92' },
    west: { S: '83', H: 'T94', D: 'J973', C: 'AT85' },
  },
  //// Opener after sandwich interference following a natural one-level new suit
  {
    description: '1C Pass 1H 1S 2H: Original motivating natural 2H raise; the overcall interrupts the force, but the four-card fit still supports a minimum raise. East raises spades economically with three-card support; South competes with nine hearts; West competes to 3S with a guaranteed nine-card spade fit, not an invitation.',
    practiceAuction: ['1C', 'Pass', '1H', '1S', '2H', '2S', '3H', '3S'],
    expectedOvercallerRebidCalls: [{ call: '3S', ruleIds: ['overcaller-rebid-sandwich-compete-major'] }],
    rejectedOvercallerRebidCalls: ['Pass', '4S'],
    expectedResponderRebidCalls: [{ call: '3H', ruleIds: ['responder-rebid-sandwich-competitive-major-raise'] }],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['sandwich-overcall-simple-suit-at-one-level'] }],
    expectedOpenerRebidCalls: [{ call: '2H', ruleIds: ['opener-rebid-simple-raise-after-minor-one-level-new-suit'] }],
    expectedAdvanceCalls: [{ call: '2S', ruleIds: ['advance-sandwich-suit-simple-raise-to-two'] }],
    north: { S: 'AQ9', H: 'AQJ9', D: '75', C: 'J874' },
    east: { S: '843', H: 'T', D: 'AJT9', C: 'QT653' },
    south: { S: '2', H: 'K8742', D: '6432', C: 'A92' },
    west: { S: 'KJT765', H: '653', D: 'KQ8', C: 'K' },
  },
  {
    description: '1C Pass 1H 2D Pass: Minimum opener Passes rather than repeat five cards or manufacture a rebid after a natural overcall. East has four diamonds and supports West to three.',
    practiceAuction: ['1C', 'Pass', '1H', '2D', 'Pass', '3D'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['sandwich-overcall-simple-suit-at-two-level'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-one-level-new-suit'] }],
    expectedAdvanceCalls: [{ call: '3D', ruleIds: ['advance-sandwich-suit-simple-raise-to-three'] }],
    north: { S: 'QT84', H: '62', D: 'K4', C: 'KQJ73' },
    east: { S: 'A52', H: 'QJT3', D: 'T632', C: '92' },
    south: { S: '93', H: 'AK975', D: '75', C: 'T864' },
    west: { S: 'KJ76', H: '84', D: 'AQJ98', C: 'A5' },
  },
  {
    description: '1D Pass 1S Double Pass 2C: Minimum opener Passes after the sandwich takeout Double, leaving responder’s contract doubled; East chooses clubs with only three HCP.',
    practiceAuction: ['1D', 'Pass', '1S', 'Double', 'Pass', '2C'],
    expectedAdvanceCalls: [{ call: '2C', ruleIds: ['advance-sandwich-takeout-minimum-suit'] }],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-one-level-new-suit'] }],
    north: { S: 'AK8', H: 'J54', D: 'AT742', C: '85' },
    east: { S: '6543', H: '76', D: 'Q95', C: 'J976' },
    south: { S: 'JT972', H: 'Q92', D: 'KJ', C: 'AQ4' },
    west: { S: 'Q', H: 'AKT83', D: '863', C: 'KT32' },
  },
  {
    description: '1D Pass 1S Double Pass 3C: East has invitational values and a guaranteed eight-card club fit, so jumps. South has minimum values; West declines the invitational advance.',
    practiceAuction: ['1D', 'Pass', '1S', 'Double', 'Pass', '3C', 'Pass', 'Pass'],
    expectedOvercallerRebidCalls: [{ call: 'Pass', ruleIds: ['overcaller-rebid-sandwich-pass'] }],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-sandwich-pass-after-opener-pass'] }],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-one-level-new-suit'] }],
    expectedAdvanceCalls: [{ call: '3C', ruleIds: ['advance-sandwich-takeout-invitational-jump'] }],
    rejectedAdvanceCalls: ['2C', 'Pass'],
    north: { S: 'AK8', H: 'J54', D: 'AT742', C: '85' },
    east: { S: '6543', H: 'Q7', D: 'Q95', C: 'AJ97' },
    south: { S: 'JT972', H: '962', D: 'KJ', C: 'Q64' },
    west: { S: 'Q', H: 'AKT83', D: '863', C: 'KT32' },
  },
  {
    description: '1H Pass 1S 1NT Pass Pass: Minimum opener Passes after the strong natural sandwich 1NT; East can sign off with five HCP and a weak long minor.',
    practiceAuction: ['1H', 'Pass', '1S', '1NT', 'Pass', 'Pass'],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: ['respond-to-1nt-w/-pass-0-7-weak'] }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-major-w/o-support-new-suit-one-level'] }],
    expectedOvercallCalls: [{ call: '1NT', ruleIds: ['sandwich-overcall-natural-1nt-with-stoppers'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-one-level-new-suit'] }],
    north: { S: 'KT3', H: 'KT873', D: 'QJ76', C: 'Q' },
    east: { S: '65', H: 'A65', D: 'T8', C: 'JT9875' },
    south: { S: 'J874', H: 'J4', D: 'K532', C: 'K64' },
    west: { S: 'AQ92', H: 'Q92', D: 'A94', C: 'A32' },
  },
  {
    description: '1C Pass 1H Double: Opener can describe either the four-card spade suit with 1S or the six-card club suit with 2C; both are economical natural rebids.',
    practiceAuction: ['1C', 'Pass', '1H', 'Double', '1S'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: '1S', ruleIds: ['opener-rebid-second-suit-after-minor-one-level-new-suit'] },
      { call: '2C', ruleIds: ['opener-rebid-repeat-minor-after-minor-one-level-new-suit'] }],
    north: { S: 'A632', H: '', D: 'K52', C: 'KT9865' },
    east: { S: 'J84', H: 'AJ32', D: 'T6', C: '7432' },
    south: { S: 'Q9', H: 'KQ8764', D: '974', C: 'QJ' },
    west: { S: 'KT75', H: 'T95', D: 'AQJ83', C: 'A' },
  },
  {
    description: '1D Pass 1H Double 3D: A voluntary three-level jump repeat is invitational because the cheaper repeat remains legal.',
    practiceAuction: ['1D', 'Pass', '1H', 'Double', '3D'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: '3D', ruleIds: ['opener-rebid-jump-repeat-minor-after-minor-one-level-new-suit'] }],
    north: { S: 'AT2', H: 'A9', D: 'QJ87643', C: 'A' },
    east: { S: 'J4', H: 'QT85', D: '2', C: 'Q98432' },
    south: { S: '9753', H: 'KJ743', D: 'K95', C: '6' },
    west: { S: 'KQ86', H: '62', D: 'AT', C: 'KJT75' },
  },
  {
    description: '1C Pass 1S 2D 3C: Good six-card minor and extra values justify a displaced three-level repeat; this is competitive, not invitational. East competes with four diamonds; neither three-level call is an invitation.',
    practiceAuction: ['1C', 'Pass', '1S', '2D', '3C', '3D'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['sandwich-overcall-simple-suit-at-two-level'] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: ['opener-rebid-competitive-minor-repeat-after-sandwich'] }],
    expectedAdvanceCalls: [{ call: '3D', ruleIds: ['advance-sandwich-suit-competitive-raise-to-three'] }],
    north: { S: 'AQT', H: 'K95', D: '5', C: 'KQ7543' },
    east: { S: '75', H: 'QJ6', D: '8642', C: 'AT92' },
    south: { S: 'K8642', H: 'A743', D: 'J3', C: '86' },
    west: { S: 'J93', H: 'T82', D: 'AKQT97', C: 'J' },
  },
  {
    description: '1H Pass 1S Double 2C: Show an unchanged lower-ranking four-card second suit after a major opening.',
    practiceAuction: ['1H', 'Pass', '1S', 'Double', '2C'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-major-w/o-support-new-suit-one-level'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: '2C', ruleIds: ['opener-rebid-second-suit-after-sandwich-major-opening'] }],
    north: { S: 'Q2', H: 'A7432', D: '82', C: 'AJT2' },
    east: { S: '63', H: 'KQT98', D: 'A963', C: '86' },
    south: { S: 'K98754', H: 'J', D: 'J54', C: 'Q94' },
    west: { S: 'AJT', H: '65', D: 'KQT7', C: 'K753' },
  },
  {
    description: '1C Pass 1H 1S 2D: A genuine reverse remains available and establishes a new one-round force. East raises spades economically, interrupting the reverse’s immediate force.',
    practiceAuction: ['1C', 'Pass', '1H', '1S', '2D', '2S'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['sandwich-overcall-simple-suit-at-one-level'] }],
    expectedOpenerRebidCalls: [{ call: '2D', ruleIds: ['opener-rebid-reverse-after-minor-one-level-new-suit'] }],
    expectedAdvanceCalls: [{ call: '2S', ruleIds: ['advance-sandwich-suit-simple-raise-to-two'] }],
    north: { S: '', H: 'J9', D: 'KJ96', C: 'AKQJ764' },
    east: { S: 'QJT9', H: '86', D: 'AT5', C: '8532' },
    south: { S: '86', H: 'A732', D: 'Q8742', C: 'T9' },
    west: { S: 'AK75432', H: 'KQT54', D: '3', C: '' },
  },
  {
    description: '1D Pass 1H 1S 1NT: The minimum natural 1NT rebid is still legal and the actual opposing suit is stopped.',
    practiceAuction: ['1D', 'Pass', '1H', '1S', '1NT'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['sandwich-overcall-simple-suit-at-one-level'] }],
    expectedOpenerRebidCalls: [{ call: '1NT', ruleIds: ['opener-rebid-1nt-after-sandwich-one-level-new-suit'] }],
    north: { S: 'AJ84', H: 'JT', D: 'AJT3', C: 'QJ3' },
    east: { S: '652', H: '8', D: 'Q7642', C: '9765' },
    south: { S: '3', H: 'AQ762', D: '985', C: 'AKT2' },
    west: { S: 'KQT97', H: 'K9543', D: 'K', C: '84' },
  },
  {
    description: '1C Pass 1S Double 1NT: The minimum balanced NT rebid has basic stoppers in both suits implied by the takeout Double.',
    practiceAuction: ['1C', 'Pass', '1S', 'Double', '1NT'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-two-unbid-suits'] }],
    expectedOpenerRebidCalls: [{ call: '1NT', ruleIds: ['opener-rebid-1nt-after-sandwich-one-level-new-suit'] }],
    north: { S: 'AK8', H: 'Q85', D: 'KT2', C: '9874' },
    east: { S: 'QJ2', H: '43', D: '9864', C: 'AJ32' },
    south: { S: '9754', H: '972', D: 'J5', C: 'KQT6' },
    west: { S: 'T63', H: 'AKJT6', D: 'AQ73', C: '5' },
  },
  {
    description: '1C Pass 1H 1S 2NT: A natural invitational 2NT rebid shows 18–19 HCP and required stoppers.',
    practiceAuction: ['1C', 'Pass', '1H', '1S', '2NT'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1H', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '1S', ruleIds: ['sandwich-overcall-simple-suit-at-one-level'] }],
    expectedOpenerRebidCalls: [{ call: '2NT', ruleIds: ['opener-rebid-2nt-after-sandwich-one-level-new-suit'] }],
    north: { S: 'K742', H: 'AJ', D: 'A62', C: 'AQ32' },
    east: { S: '3', H: '94', D: 'K87543', C: 'K875' },
    south: { S: 'A95', H: 'QT8765', D: '9', C: '964' },
    west: { S: 'QJT86', H: 'K32', D: 'QJT', C: 'JT' },
  },
  {
    description: '1D Pass 1S 2C 4S: Four-card major support and maximum shortage-adjusted values justify a direct game raise.',
    practiceAuction: ['1D', 'Pass', '1S', '2C', '4S'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1S', ruleIds: ['respond-to-minor-w/-new-suit-one-level-priority'] }],
    expectedOvercallCalls: [{ call: '2C', ruleIds: ['sandwich-overcall-simple-suit-at-two-level'] }],
    expectedOpenerRebidCalls: [{ call: '4S', ruleIds: ['opener-rebid-major-game-raise-after-sandwich-minor-opening'] }],
    north: { S: 'AJT8', H: 'AQT', D: 'AJT543', C: '' },
    east: { S: '973', H: '32', D: 'Q62', C: 'QT972' },
    south: { S: 'K654', H: '85', D: 'K987', C: '843' },
    west: { S: 'Q2', H: 'KJ9764', D: '', C: 'AKJ65' },
  },
  //// Opener after sandwich interference following the remaining response kinds
  {
    description: '1H Pass 1NT 2D Pass: The forcing 1NT obligation is interrupted; a minimum opener need not manufacture a minor. East also Passes because West’s natural overcall is nonforcing; South can defend with minimum values.',
    practiceAuction: ['1H', 'Pass', '1NT', '2D', 'Pass', 'Pass', 'Pass'],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-sandwich-pass-after-opener-pass'] }],
    requiredSystem: { majorOneNtResponse: 'forcing' },
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-major-w/o-support-1nt-twooverone'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['sandwich-overcall-suit-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-1nt'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: ['advance-sandwich-suit-pass'] }],
    north: { S: 'J64', H: 'AKQJ8', D: 'T', C: '9543' },
    east: { S: 'AQ2', H: '7432', D: '4', C: 'QJT76' },
    south: { S: '983', H: 'T6', D: 'K97652', C: 'K2' },
    west: { S: 'KT75', H: '95', D: 'AQJ83', C: 'A8' },
  },
  {
    description: '1C Pass 1NT Double Pass 2H: Minimum opener Passes over the takeout Double, leaving 1NT doubled; East must choose an unbid suit. West accepts the compulsory response without assuming constructive strength.',
    practiceAuction: ['1C', 'Pass', '1NT', 'Double', 'Pass', '2H', 'Pass', 'Pass'],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-sandwich-pass-after-opener-pass'] }],
    expectedOvercallerRebidCalls: [{ call: 'Pass', ruleIds: ['overcaller-rebid-sandwich-pass'] }],
    expectedAdvanceCalls: [{ call: '2H', ruleIds: ['advance-sandwich-takeout-minimum-suit'] }],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-1nt'] }],
    north: { S: 'J986', H: 'AK8', D: 'Q94', C: 'Q82' },
    east: { S: 'K5', H: 'Q732', D: '52', C: 'KT754' },
    south: { S: 'QT4', H: 'T96', D: 'JT73', C: 'A63' },
    west: { S: 'A732', H: 'J54', D: 'AK86', C: 'J9' },
  },
  {
    description: '1C Pass 1NT Double 2C: A six-card opening minor can still be shown economically over Double.',
    practiceAuction: ['1C', 'Pass', '1NT', 'Double', '2C'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '2C', ruleIds: ['opener-rebid-minor-repeat-after-sandwich-1nt'] }],
    north: { S: 'K', H: 'T95', D: '853', C: 'AKJT97' },
    east: { S: '965', H: 'K8432', D: '76', C: 'Q62' },
    south: { S: 'AJ2', H: 'A6', D: 'JT942', C: '854' },
    west: { S: 'QT8743', H: 'QJ7', D: 'AKQ', C: '3' },
  },
  {
    description: '1C Pass 1NT Double 3C Pass: The voluntary jump repeat invites game; East may Pass freely after North bids again.',
    practiceAuction: ['1C', 'Pass', '1NT', 'Double', '3C', 'Pass'],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: ['advance-sandwich-takeout-free-pass'] }],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: ['opener-rebid-minor-jump-repeat-after-sandwich-1nt'] }],
    north: { S: '954', H: 'QT', D: 'K', C: 'AKQ8765' },
    east: { S: 'AT32', H: '52', D: '98754', C: 'T2' },
    south: { S: 'K6', H: '987', D: 'QJT6', C: 'J943' },
    west: { S: 'QJ87', H: 'AKJ643', D: 'A32', C: '' },
  },
  {
    description: '1H Pass 1NT Double 2D 2S: Show a real lower-ranking five-card second suit over the takeout Double; East freely advances with a guaranteed spade fit.',
    practiceAuction: ['1H', 'Pass', '1NT', 'Double', '2D', '2S'],
    expectedAdvanceCalls: [{ call: '2S', ruleIds: ['advance-sandwich-takeout-free-suit'] }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-major-w/o-support-1nt-standard'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '2D', ruleIds: ['opener-rebid-second-suit-after-sandwich-1nt'] }],
    north: { S: '', H: 'AK953', D: 'K9852', C: 'T53' },
    east: { S: 'QT743', H: 'JT642', D: '', C: 'KJ6' },
    south: { S: '962', H: 'Q8', D: 'AT74', C: 'Q972' },
    west: { S: 'AKJ85', H: '7', D: 'QJ63', C: 'A84' },
  },
  {
    description: '1C Pass 1NT 2S 2NT: Natural 18-HCP rebid with a spade stopper, rather than a routine escape over Double.',
    practiceAuction: ['1C', 'Pass', '1NT', '2S', '2NT'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '2NT', ruleIds: ['opener-rebid-2nt-after-sandwich-1nt'] }],
    north: { S: 'K853', H: 'KQ3', D: 'KQ5', C: 'AJ9' },
    east: { S: '', H: 'T975', D: 'T432', C: '87653' },
    south: { S: 'J97', H: 'AJ4', D: 'J987', C: 'K42' },
    west: { S: 'AQT642', H: '862', D: 'A6', C: 'QT' },
  },
  {
    description: '1C Pass 1NT 2S 3NT: Strong semi-balanced opener has suitable protection and the later spade stopper; play game.',
    practiceAuction: ['1C', 'Pass', '1NT', '2S', '3NT', 'Pass', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-minor-w/-1nt'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: ['opener-rebid-3nt-after-sandwich-minor-1nt'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: ['advance-sandwich-suit-pass'] }],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-pass-after-minor-1nt-game'] }],
    expectedOvercallerRebidCalls: [{ call: 'Pass', ruleIds: ['overcaller-rebid-sandwich-pass'] }],
    north: { S: 'K853', H: 'KQ', D: 'KQ', C: 'AKJ98' },
    east: { S: '', H: 'T9753', D: 'T5432', C: '653' },
    south: { S: 'J97', H: 'AJ4', D: 'J987', C: '742' },
    west: { S: 'AQT642', H: '862', D: 'A6', C: 'QT' },
  },
  {
    description: '1H Pass 1NT 2D 2S: An unchanged reverse shows extra strength, a longer first suit, and a new one-round force.',
    practiceAuction: ['1H', 'Pass', '1NT', '2D', '2S'],
    requiredSystem: { majorOneNtResponse: 'forcing' },
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '1NT', ruleIds: ['respond-to-major-w/o-support-1nt-twooverone'] }],
    expectedOvercallCalls: [{ call: '2D', ruleIds: ['sandwich-overcall-suit-after-natural-1nt'] }],
    expectedOpenerRebidCalls: [{ call: '2S', ruleIds: ['opener-rebid-reverse-after-major-1nt'] }],
    north: { S: 'AKJ7', H: 'KQT97', D: 'K9', C: '86' },
    east: { S: 'Q986', H: 'A632', D: '874', C: '93' },
    south: { S: '432', H: 'J8', D: 'Q6', C: 'QJT742' },
    west: { S: 'T5', H: '54', D: 'AJT532', C: 'AK5' },
  },
  {
    description: '1H Pass 2H 2S 3H: Six hearts opposite a simple raise give nine or more trumps; 3H is competitive, not invitational. South accepts the competitive partscore; West chooses to defend rather than compete again without support from East.',
    practiceAuction: ['1H', 'Pass', '2H', '2S', '3H', 'Pass', 'Pass', 'Pass'],
    expectedOvercallerRebidCalls: [{ call: 'Pass', ruleIds: ['overcaller-rebid-sandwich-pass'] }],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-sandwich-pass-competitive-major-raise'] }],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major', 'open-guideline-of-20'] }],
    expectedResponseCalls: [{ call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '3H', ruleIds: ['opener-rebid-competitive-major-raise-after-sandwich-simple-raise'] }],
    north: { S: '6', H: 'AK9542', D: 'T6', C: 'KT74' },
    east: { S: 'Q97', H: 'QJ3', D: '983', C: 'QJ63' },
    south: { S: 'T432', H: 'T76', D: 'AKJ7', C: '52' },
    west: { S: 'AKJ85', H: '8', D: 'Q542', C: 'A98' },
  },
  {
    description: '1C Pass 2C 2H 3C: Four clubs opposite five or more establish a guaranteed nine-card competitive fit.',
    practiceAuction: ['1C', 'Pass', '2C', '2H', '3C'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['sandwich-overcall-suit-at-two-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: ['opener-rebid-competitive-minor-raise-after-sandwich-simple-raise'] }],
    north: { S: 'AQ86', H: 'K983', D: 'Q', C: 'J965' },
    east: { S: 'T753', H: 'A2', D: 'KT982', C: '83' },
    south: { S: 'K42', H: '4', D: '764', C: 'AQT742' },
    west: { S: 'J9', H: 'QJT765', D: 'AJ53', C: 'K' },
  },
  {
    description: '1D Pass 2D 2H 3D: Five diamonds opposite four or more establish a guaranteed nine-card competitive fit.',
    practiceAuction: ['1D', 'Pass', '2D', '2H', '3D'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['sandwich-overcall-suit-at-two-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '3D', ruleIds: ['opener-rebid-competitive-minor-raise-after-sandwich-simple-raise'] }],
    north: { S: 'AK82', H: 'J5', D: 'AJ974', C: 'Q2' },
    east: { S: 'T764', H: 'T874', D: '53', C: 'J85' },
    south: { S: 'Q53', H: 'A6', D: 'QT86', C: '9764' },
    west: { S: 'J9', H: 'KQ932', D: 'K2', C: 'AKT3' },
  },
  {
    description: '1S Pass 2S 3H Pass: Minimum opener with only five spades does not promote an ordinary raise into competitive 3S.',
    practiceAuction: ['1S', 'Pass', '2S', '3H', 'Pass'],
    expectedOpeningCalls: [{ call: '1S', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '2S', ruleIds: ['respond-to-major-w/-support-simple-raise'] }],
    expectedOvercallCalls: [{ call: '3H', ruleIds: ['sandwich-overcall-suit-at-three-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-major-simple-raise'] }],
    north: { S: 'AKQJ8', H: '92', D: 'JT5', C: '952' },
    east: { S: '5432', H: 'Q53', D: 'A874', C: 'KJ' },
    south: { S: 'T96', H: '74', D: 'Q32', C: 'AT764' },
    west: { S: '7', H: 'AKJT86', D: 'K96', C: 'Q83' },
  },
  {
    description: '1D Pass 2D 3C Pass: Four diamonds guarantee only eight trumps; the selected competitive re-raise requires nine.',
    practiceAuction: ['1D', 'Pass', '2D', '3C', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOvercallCalls: [{ call: '3C', ruleIds: ['sandwich-overcall-suit-at-three-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-minor-simple-raise'] }],
    north: { S: 'Q852', H: 'AK9', D: 'K765', C: '75' },
    east: { S: 'JT3', H: '7654', D: 'AJ2', C: 'Q93' },
    south: { S: 'K94', H: 'JT8', D: 'QT943', C: '86' },
    west: { S: 'A76', H: 'Q32', D: '8', C: 'AKJT42' },
  },
  {
    description: '1H Pass 2H 2S 4H: Game-going values opposite the established heart fit qualify for 4H.',
    practiceAuction: ['1H', 'Pass', '2H', '2S', '4H'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '2H', ruleIds: ['respond-to-major-w/-support-simple-raise'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '4H', ruleIds: ['opener-rebid-major-game-after-sandwich-simple-raise'] }],
    north: { S: 'A6', H: 'AJT96', D: 'Q2', C: 'AK52' },
    east: { S: 'JT842', H: '83', D: 'KT53', C: 'T3' },
    south: { S: '3', H: 'KQ752', D: '974', C: 'J876' },
    west: { S: 'KQ975', H: '4', D: 'AJ86', C: 'Q94' },
  },
  {
    description: '1D Pass 2D Double 5D: A known eleven-card fit and shortage-adjusted strength qualify for minor game.',
    practiceAuction: ['1D', 'Pass', '2D', 'Double', '5D'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOvercallCalls: [{ call: 'Double', ruleIds: ['sandwich-overcall-takeout-double-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '5D', ruleIds: ['opener-rebid-minor-game-after-sandwich-simple-raise'] }],
    north: { S: 'A93', H: 'A', D: 'AKJ9654', C: 'JT' },
    east: { S: 'T865', H: 'J8763', D: 'T', C: '974' },
    south: { S: 'KJ7', H: 'T42', D: 'Q872', C: 'K86' },
    west: { S: 'Q42', H: 'KQ95', D: '3', C: 'AQ532' },
  },
  {
    description: '1D Pass 2D 2H 3NT: Maximum opening values, suitable shape and a heart stopper justify natural 3NT.',
    practiceAuction: ['1D', 'Pass', '2D', '2H', '3NT'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2D', ruleIds: ['respond-to-minor-w/-raise-to-two'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['sandwich-overcall-suit-at-two-after-simple-raise'] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: ['opener-rebid-3nt-after-sandwich-minor-simple-raise'] }],
    north: { S: 'AQ97', H: 'A97', D: 'AQ53', C: 'KT' },
    east: { S: 'T62', H: '8', D: '98742', C: 'Q532' },
    south: { S: '54', H: 'T62', D: 'KJT6', C: 'A976' },
    west: { S: 'KJ83', H: 'KQJ543', D: '', C: 'J84' },
  },
  {
    description: '1H Pass 2C 2S 3C: Four clubs support the natural two-level response; the original Standard force was interrupted.',
    practiceAuction: ['1H', 'Pass', '2C', '2S', '3C'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-major-w/-three-card-support-13plus-bid-new-suit-then-raise'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: ['opener-rebid-support-after-sandwich-two-level-new-suit'] }],
    north: { S: 'Q8', H: 'AKT54', D: 'K7', C: 'T982' },
    east: { S: 'T642', H: 'Q96', D: 'Q54', C: '753' },
    south: { S: '3', H: 'J82', D: 'T9632', C: 'AKQJ' },
    west: { S: 'AKJ975', H: '73', D: 'AJ8', C: '64' },
  },
  {
    description: '1D Pass 2C 2H Pass: Three clubs do not support a normal raise; the minimum opener has no suitable natural rebid.',
    practiceAuction: ['1D', 'Pass', '2C', '2H', 'Pass'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-two-level-new-suit'] }],
    rejectedOpenerRebidCalls: ['3C'],
    north: { S: 'Q65', H: '96', D: 'QJ865', C: 'AKT' },
    east: { S: '983', H: '853', D: 'T3', C: 'Q9853' },
    south: { S: 'AKT', H: 'T7', D: 'A74', C: 'J7642' },
    west: { S: 'J742', H: 'AKQJ42', D: 'K92', C: '' },
  },
  {
    description: '1H Pass 2C 2S Pass: The original Standard one-round force is interrupted; no suitable natural minimum rebid survives.',
    practiceAuction: ['1H', 'Pass', '2C', '2S', 'Pass'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-major-w/o-support-new-suit-two-level-standard'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-two-level-new-suit'] }],
    north: { S: 'Q63', H: 'AKT63', D: '9653', C: 'A' },
    east: { S: '874', H: '985', D: '742', C: '7543' },
    south: { S: 'T2', H: 'J2', D: 'AJT', C: 'KQT982' },
    west: { S: 'AKJ95', H: 'Q74', D: 'KQ8', C: 'J6' },
  },
  {
    description: '1D Pass 2C 2S 2NT: Natural minimum balanced 2NT with a spade stopper.',
    practiceAuction: ['1D', 'Pass', '2C', '2S', '2NT'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: '2NT', ruleIds: ['opener-rebid-2nt-after-sandwich-two-level-new-suit'] }],
    north: { S: 'A8', H: 'J85', D: 'K8754', C: 'KJ7' },
    east: { S: 'T542', H: 'A9643', D: '92', C: 'T9' },
    south: { S: '', H: '2', D: 'AJT63', C: 'AQ86543' },
    west: { S: 'KQJ9763', H: 'KQT7', D: 'Q', C: '2' },
  },
  {
    description: '1H Pass 2C 2S 5C: Maximum support values qualify for game in responder’s natural minor.',
    practiceAuction: ['1H', 'Pass', '2C', '2S', '5C'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-major-w/-four-card-support-13plus-bid-new-suit-then-raise'] }],
    expectedOvercallCalls: [{ call: '2S', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: '5C', ruleIds: ['opener-rebid-game-support-after-sandwich-major-two-level-new-suit'] }],
    north: { S: '', H: 'AKJT874', D: 'A4', C: 'K973' },
    east: { S: '542', H: '5', D: 'KT97652', C: 'T6' },
    south: { S: 'QJ87', H: 'Q962', D: '', C: 'QJ852' },
    west: { S: 'AKT963', H: '3', D: 'QJ83', C: 'A4' },
  },
  {
    description: '1C Pass 2NT 3S 3NT: Accept a natural invitation with suitable protection, then play game.',
    practiceAuction: ['1C', 'Pass', '2NT', '3S', '3NT', 'Pass', 'Pass', 'Pass'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] }],
    expectedOvercallCalls: [{ call: '3S', ruleIds: ['sandwich-overcall-suit-after-natural-invitation'] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: ['opener-rebid-3nt-after-sandwich-minor-2nt'] }],
    expectedAdvanceCalls: [{ call: 'Pass', ruleIds: ['advance-sandwich-suit-pass'] }],
    expectedResponderRebidCalls: [{ call: 'Pass', ruleIds: ['responder-rebid-sandwich-pass-invitation-game'] }],
    expectedOvercallerRebidCalls: [{ call: 'Pass', ruleIds: ['overcaller-rebid-sandwich-pass'] }],
    north: { S: 'K65', H: 'QT8', D: 'K6', C: 'AQ964' },
    east: { S: '42', H: '9653', D: '532', C: 'T753' },
    south: { S: 'T3', H: 'K42', D: 'AQJT4', C: 'J82' },
    west: { S: 'AQJ987', H: 'AJ7', D: '897', C: 'K' },
  },
  {
    description: '1D Pass 3D 3S 3NT: Accept a natural minor limit raise with a genuine spade stopper.',
    practiceAuction: ['1D', 'Pass', '3D', '3S', '3NT'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '3D', ruleIds: ['respond-to-minor-w/-limit-raise'] }],
    expectedOvercallCalls: [{ call: '3S', ruleIds: ['sandwich-overcall-suit-after-natural-invitation'] }],
    expectedOpenerRebidCalls: [{ call: '3NT', ruleIds: ['opener-rebid-3nt-after-sandwich-minor-limit-raise'] }],
    north: { S: 'K65', H: 'T84', D: 'AK942', C: 'A6' },
    east: { S: '42', H: '9653', D: 'T75', C: '5432' },
    south: { S: 'T3', H: 'KQ2', D: 'QJ83', C: 'QJT8' },
    west: { S: 'AQJ987', H: 'AJ7', D: '6', C: 'K97' },
  },
  {
    description: '1C Pass 2NT 3S Pass: Declining the natural invitation now leaves the opponents in 3S, not the partnership in 2NT.',
    practiceAuction: ['1C', 'Pass', '2NT', '3S', 'Pass'],
    expectedOpeningCalls: [{ call: '1C', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2NT', ruleIds: ['respond-to-minor-w/-2nt'] }],
    expectedOvercallCalls: [{ call: '3S', ruleIds: ['sandwich-overcall-suit-after-natural-invitation'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-natural-invitation'] }],
    north: { S: 'T65', H: 'KT8', D: '86', C: 'AKQ94' },
    east: { S: '42', H: 'Q653', D: '532', C: 'T753' },
    south: { S: 'K3', H: '942', D: 'AQJT4', C: 'J82' },
    west: { S: 'AQJ987', H: 'AJ7', D: 'K97', C: '6' },
  },
  {
    description: '1S Pass 3D 3H Pass: The weak jump shift is nonforcing; no selected competitive action is necessary.',
    practiceAuction: ['1S', 'Pass', '3D', '3H', 'Pass'],
    requiredSystem: { jumpShift: 'weak' },
    expectedOpeningCalls: [{ call: '1S', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '3D', ruleIds: ['respond-to-major-w-weak-jump-shift-modern'] }],
    expectedOvercallCalls: [{ call: '3H', ruleIds: ['sandwich-overcall-suit-after-weak-jump-shift'] }],
    expectedOpenerRebidCalls: [{ call: 'Pass', ruleIds: ['opener-rebid-pass-after-sandwich-weak-jump-shift'] }],
    north: { S: 'AKQT962', H: 'T864', D: '2', C: 'K' },
    east: { S: 'J853', H: '3', D: 'KQ8', C: 'T9754' },
    south: { S: '', H: 'Q2', D: 'AJT9654', C: '8632' },
    west: { S: '74', H: 'AKJ975', D: '73', C: 'AQJ' },
  },
  {
    description: '1H Pass 3H 3S 4H: Accept the limit raise in game despite the natural sandwich overcall.',
    practiceAuction: ['1H', 'Pass', '3H', '3S', '4H'],
    expectedOpeningCalls: [{ call: '1H', ruleIds: ['open-five-card-major'] }],
    expectedResponseCalls: [{ call: '3H', ruleIds: ['respond-to-major-w/-support-limit-raise-four-card'] }],
    expectedOvercallCalls: [{ call: '3S', ruleIds: ['sandwich-overcall-suit-after-natural-invitation'] }],
    expectedOpenerRebidCalls: [{ call: '4H', ruleIds: ['opener-rebid-game-raise-after-major-limit-raise'] }],
    north: { S: 'Q4', H: 'AQ862', D: '74', C: 'KQ52' },
    east: { S: 'T6', H: 'JT5', D: 'T9652', C: 'T98' },
    south: { S: '832', H: 'K943', D: 'KJ3', C: 'A73' },
    west: { S: 'AKJ975', H: '7', D: 'AQ8', C: 'J64' },
  },
  {
    description: '1D Pass 2C 2H 3C: Four clubs support responder’s natural 2C response to 1D.',
    practiceAuction: ['1D', 'Pass', '2C', '2H', '3C'],
    expectedOpeningCalls: [{ call: '1D', ruleIds: ['open-convenient-minor'] }],
    expectedResponseCalls: [{ call: '2C', ruleIds: ['respond-to-1d-w/-2c-standard'] }],
    expectedOvercallCalls: [{ call: '2H', ruleIds: ['sandwich-overcall-suit-at-two-after-two-level-new-suit'] }],
    expectedOpenerRebidCalls: [{ call: '3C', ruleIds: ['opener-rebid-simple-raise-after-minor-standard-two-level-new-suit'] }],
    north: { S: 'Q65', H: '96', D: 'QJ86', C: 'AKT3' },
    east: { S: '983', H: '853', D: 'T35', C: 'Q985' },
    south: { S: 'AKT', H: 'T7', D: 'A74', C: 'J7642' },
    west: { S: 'J742', H: 'AKQJ42', D: 'K92', C: '' },
  },
];
