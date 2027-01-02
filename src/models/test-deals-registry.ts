/// Rule-practice deal types, bucket registry, and exports.
/// Deal data lives in the stage/family `*-test-deals.ts` modules imported below.
/// 
/// Deal-data modules import RuleTestDeal using `import type`, which TypeScript erases
/// when emitting JavaScript. Their apparent imports back into this registry therefore
/// do not create runtime circular dependencies.
import type { BiddingSystem, Call } from './bidding-types';
import type { Seat } from './cards';
import type { Suit } from './cards';
import { OPENING_BID_TEST_DEALS } from './opening-test-deals';
import { ADVANCER_AFTER_ONE_LEVEL_SUIT_OVERCALL_TEST_DEALS,
         ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS,
         ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
         ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS,
         ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS,
         ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS,
         ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_OVERCALL_TEST_DEALS,
         ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_TAKEOUT_DOUBLE_TEST_DEALS,
         ADVANCER_AFTER_NEGATIVE_DOUBLE_TEST_DEALS,
         ADVANCER_AFTER_TAKEOUT_REDOUBLE_TEST_DEALS,
         ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS } from './advancing-test-deals';
import { DONT_1NT_DEFENSE_TEST_DEALS, NATURAL_1NT_DEFENSE_TEST_DEALS,
         NATURAL_1NT_DEFENSE_REBID_TEST_DEALS,
         SIMPLE_OVERCALL_TEST_DEALS,
         TAKEOUT_DOUBLE_TEST_DEALS, WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
         WEAK_TWO_REBID_TEST_DEALS,
         WEAK_TWO_DEFENSE_TEST_DEALS,
         NATURAL_1NT_OVERCALL_TEST_DEALS, NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
         NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS, CONTESTED_OVERCALL_REBID_TEST_DEALS,
         TAKEOUT_DOUBLER_REBID_TEST_DEALS,
         PREEMPTIVE_JUMP_OVERCALL_TEST_DEALS, BALANCING_TEST_DEALS } from './overcalling-test-deals';
import { RESPONSE_AFTER_MINOR_OPENING_TEST_DEALS,
         RESPONSE_AFTER_MAJOR_OPENING_TEST_DEALS,
         RESPONSE_AFTER_1NT_OPENING_TEST_DEALS,
         RESPONSE_AFTER_2NT_OPENING_TEST_DEALS,
         RESPONSE_TO_STRONG_2C_TEST_DEALS,
         RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS } from './responding-test-deals';
import { RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS,
         RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
         RESPONDER_AFTER_1NT_OVERCALL_TEST_DEALS,
         RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS } from './responding-after-overcall-test-deals';
import { OPENER_REBID_AFTER_MINOR_1NT_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_RAISE_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_2NT_TEST_DEALS,
         OPENER_REBID_AFTER_MINOR_3NT_TEST_DEALS } from './opener-rebidding-minor-test-deals';
import { OPENER_REBID_AFTER_MAJOR_1NT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_JACOBY_2NT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_SPLINTER_TEST_DEALS,
         OPENER_REBID_AFTER_JUMP_SHIFT_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_GAME_RESPONSE_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_LIMIT_RAISE_TEST_DEALS,
         OPENER_REBID_AFTER_MAJOR_SIMPLE_RAISE_TEST_DEALS } from './opener-rebidding-major-test-deals';
import { OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS,
         OPENER_REBID_AFTER_2NT_OPENING_TEST_DEALS } from './opener-rebidding-nt-test-deals';
import { RESPONDER_REBID_AFTER_MINIMUM_1NT_TEST_DEALS,
         RESPONDER_REBID_AFTER_NEGATIVE_DOUBLE_TEST_DEALS,
         RESPONDER_REBID_AFTER_MAJOR_RAISE_TEST_DEALS,
         RESPONDER_REBID_AFTER_REPEATED_HEARTS_TEST_DEALS,
         RESPONDER_REBID_AFTER_REPEATED_MINOR_TEST_DEALS,
         RESPONDER_REBID_AFTER_ECONOMICAL_SECOND_SUIT_TEST_DEALS,
         RESPONDER_REBID_AFTER_STRONG_SECOND_SUIT_TEST_DEALS,
         RESPONDER_REBID_AFTER_STRONG_2NT_TEST_DEALS,
         RESPONDER_REBID_AFTER_MAJOR_1NT_TEST_DEALS,
         RESPONDER_REBID_AFTER_MINOR_1NT_TEST_DEALS,
         RESPONDER_REBID_AFTER_STANDARD_TWO_LEVEL_TEST_DEALS,
         RESPONDER_REBID_AFTER_TWO_OVER_ONE_TEST_DEALS }
  from './responder-rebidding-test-deals';
import { RESPONDER_AFTER_NT_CONVENTIONS_TEST_DEALS,
         RESPONDER_AFTER_MAJOR_GAME_TRY_TEST_DEALS,
         RESPONDER_AFTER_STRONG_2C_AND_JACOBY_2NT_TEST_DEALS,
         RESPONDER_AFTER_SPLINTERS_TEST_DEALS } from './responder-rebidding-convention-test-deals';
import { OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS }
  from './opener-rebidding-after-interference-test-deals';

export interface RuleTestDeal {
  // Practice auction, hands, and guidance
  description: string;
  // Actual auction (including opponent passes) for manual practice.
  practiceAuction: Call[];
  north: Record<Suit, string>;
  south: Record<Suit, string>;
  // Competitive practice may fix either or both opposing hands when the setup needs them.
  // The authored practice corpus fixes all four hands with North dealing; independent
  // evaluator tests may omit opposing hands or the dealer.
  dealer?: Seat;
  west?: Record<Suit, string>;
  east?: Record<Suit, string>;
  // Sparse, chronologically ordered notes, revealed after the matching recorded call.
  // auctionIndex is zero-based in practiceAuction (including Passes); seat disambiguates
  // repeated turns by the same player. Notes do not change bidding eligibility.
  practiceGuidance?: { auctionIndex: number; seat: Seat; text: string }[];

  // Required partnership agreements
  requiredSystem?: Partial<BiddingSystem>;

  // Each expected call/rule pair is an assertion of what we should see.
  // Rejected calls must be absent from the final candidate list; they need not have been generated.
  // Call-order pairs require both calls to survive, with the first appearing before the second.
  // Opening expectations
  expectedOpeningCalls?: RuleTestExpectedCall[];
  rejectedOpeningCalls?: Call[];
  expectedOpeningCallOrder?: [Call, Call][];

  // Response expectations
  expectedResponseCalls?: RuleTestExpectedCall[];
  rejectedResponseCalls?: Call[];
  expectedResponseCallOrder?: [Call, Call][];

  // Opener-rebid expectations
  expectedOpenerRebidCalls?: RuleTestExpectedCall[];
  rejectedOpenerRebidCalls?: Call[];
  expectedOpenerRebidCallOrder?: [Call, Call][];

  // Responder-rebid expectations
  expectedResponderRebidCalls?: RuleTestExpectedCall[];
  rejectedResponderRebidCalls?: Call[];

  // Direct overcalling and balancing expectations
  // Explicitly recorded overcall expectations use the call at auction index 1.
  expectedOvercallCalls?: RuleTestExpectedCall[];
  rejectedOvercallCalls?: Call[];
  expectedOvercallCallOrder?: [Call, Call][];
  expectedBalancingCalls?: RuleTestExpectedCall[];
  rejectedBalancingCalls?: Call[];

  // Advancing expectations
  expectedAdvanceCalls?: RuleTestExpectedCall[];
  rejectedAdvanceCalls?: Call[];
  expectedAdvanceCallOrder?: [Call, Call][];

  // Overcaller-rebid expectations
  expectedOvercallerRebidCalls?: RuleTestExpectedCall[];
  rejectedOvercallerRebidCalls?: Call[];
  expectedOvercallerRebidCallOrder?: [Call, Call][];
}

export interface RuleTestExpectedCall {
  call: Call;
  ruleIds: string[];
}

/// Preserve existing array exports for the test runner and other consumers.
export {
  RESPONDER_AFTER_NT_CONVENTIONS_TEST_DEALS,
  RESPONDER_AFTER_MAJOR_GAME_TRY_TEST_DEALS,
  RESPONDER_AFTER_STRONG_2C_AND_JACOBY_2NT_TEST_DEALS,
  RESPONDER_AFTER_SPLINTERS_TEST_DEALS,
  RESPONDER_REBID_AFTER_MINIMUM_1NT_TEST_DEALS,
  RESPONDER_REBID_AFTER_NEGATIVE_DOUBLE_TEST_DEALS,
  RESPONDER_REBID_AFTER_MAJOR_RAISE_TEST_DEALS,
  RESPONDER_REBID_AFTER_REPEATED_HEARTS_TEST_DEALS,
  RESPONDER_REBID_AFTER_REPEATED_MINOR_TEST_DEALS,
  OPENING_BID_TEST_DEALS,
  ADVANCER_AFTER_ONE_LEVEL_SUIT_OVERCALL_TEST_DEALS,
  ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS,
  ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
  ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS,
  ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS,
  ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS,
  ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_OVERCALL_TEST_DEALS,
  ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_TAKEOUT_DOUBLE_TEST_DEALS,
  ADVANCER_AFTER_NEGATIVE_DOUBLE_TEST_DEALS,
  ADVANCER_AFTER_TAKEOUT_REDOUBLE_TEST_DEALS,
  ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS,
  DONT_1NT_DEFENSE_TEST_DEALS, NATURAL_1NT_DEFENSE_TEST_DEALS,
  NATURAL_1NT_DEFENSE_REBID_TEST_DEALS,
  SIMPLE_OVERCALL_TEST_DEALS,
  TAKEOUT_DOUBLE_TEST_DEALS,
  WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
  WEAK_TWO_REBID_TEST_DEALS,
  WEAK_TWO_DEFENSE_TEST_DEALS,
  NATURAL_1NT_OVERCALL_TEST_DEALS, NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
  NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS, CONTESTED_OVERCALL_REBID_TEST_DEALS,
         TAKEOUT_DOUBLER_REBID_TEST_DEALS,
  PREEMPTIVE_JUMP_OVERCALL_TEST_DEALS, BALANCING_TEST_DEALS,
  RESPONSE_AFTER_MINOR_OPENING_TEST_DEALS,
  RESPONSE_AFTER_MAJOR_OPENING_TEST_DEALS,
  RESPONSE_AFTER_1NT_OPENING_TEST_DEALS,
  RESPONSE_AFTER_2NT_OPENING_TEST_DEALS,
  RESPONSE_TO_STRONG_2C_TEST_DEALS,
  RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS,
  RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS,
  RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
  RESPONDER_AFTER_1NT_OVERCALL_TEST_DEALS,
  RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_1NT_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_RAISE_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_2NT_TEST_DEALS,
  OPENER_REBID_AFTER_MINOR_3NT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_1NT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_JACOBY_2NT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_SPLINTER_TEST_DEALS,
  OPENER_REBID_AFTER_JUMP_SHIFT_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_GAME_RESPONSE_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_LIMIT_RAISE_TEST_DEALS,
  OPENER_REBID_AFTER_MAJOR_SIMPLE_RAISE_TEST_DEALS,
  OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS,
  OPENER_REBID_AFTER_2NT_OPENING_TEST_DEALS,
  OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS,
};

/// Bucket order controls the Practice dropdown. Present opening, responding,
/// opener rebids, responder rebids, overcalling, then advancing in that order.
/// Preserve the order of buckets within each group. Each authored deal array
/// belongs in one bucket.
export const RULE_TEST_DEAL_BUCKETS = [
  { id: 'opening-bids', group: 'Opening', label: 'Opening selection',
    deals: OPENING_BID_TEST_DEALS },
  { id: 'response-after-suit-overcall', group: 'Responding',
    label: 'After natural suit overcall',
    deals: RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS },
  { id: 'response-after-takeout-double', group: 'Responding',
    label: 'After takeout double',
    deals: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS },
  { id: 'response-after-1nt-overcall', group: 'Responding',
    label: 'After natural 1NT overcall',
    deals: RESPONDER_AFTER_1NT_OVERCALL_TEST_DEALS },
  { id: 'response-after-jump-overcall', group: 'Responding',
    label: 'After preemptive jump overcall',
    deals: RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS },
  { id: 'response-minor-opening', group: 'Responding', label: 'Minor opening',
    deals: RESPONSE_AFTER_MINOR_OPENING_TEST_DEALS },
  { id: 'response-major-opening', group: 'Responding', label: 'Major opening',
    deals: RESPONSE_AFTER_MAJOR_OPENING_TEST_DEALS },
  { id: 'response-1nt-opening', group: 'Responding', label: '1NT opening',
    deals: RESPONSE_AFTER_1NT_OPENING_TEST_DEALS },
  { id: 'response-2nt-opening', group: 'Responding', label: '2NT opening',
    deals: RESPONSE_AFTER_2NT_OPENING_TEST_DEALS },
  { id: 'response-strong-2c', group: 'Responding', label: 'Strong 2C',
    deals: RESPONSE_TO_STRONG_2C_TEST_DEALS },
  { id: 'response-weak-preempt', group: 'Responding', label: 'Weak preempts',
    deals: RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS },
  { id: 'minor-1nt', group: 'Opener Rebids (5 bids)', label: 'Minor - 1NT response',
    deals: OPENER_REBID_AFTER_MINOR_1NT_TEST_DEALS },
  { id: 'opener-after-interference', group: 'Opener Rebids (5 bids)',
    label: 'After interference - selected',
    deals: OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS },
  { id: 'nt-1nt', group: 'Opener Rebids (5 bids)', label: '1NT opening - continuations',
    deals: OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS },
  { id: 'nt-2nt', group: 'Opener Rebids (5 bids)', label: '2NT opening - continuations',
    deals: OPENER_REBID_AFTER_2NT_OPENING_TEST_DEALS },
  { id: 'minor-raise', group: 'Opener Rebids (5 bids)', label: 'Minor - raise',
    deals: OPENER_REBID_AFTER_MINOR_RAISE_TEST_DEALS },
  { id: 'minor-2nt', group: 'Opener Rebids (5 bids)', label: 'Minor - 2NT response',
    deals: OPENER_REBID_AFTER_MINOR_2NT_TEST_DEALS },
  { id: 'minor-3nt', group: 'Opener Rebids (5 bids)', label: 'Minor - 3NT response',
    deals: OPENER_REBID_AFTER_MINOR_3NT_TEST_DEALS },
  { id: 'minor-one-level-new-suit', group: 'Opener Rebids (5 bids)', label: 'Minor - one-level new suit',
    deals: OPENER_REBID_AFTER_MINOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS },
  { id: 'minor-standard-two-level-new-suit', group: 'Opener Rebids (5 bids)',
    label: 'Minor - Standard two-level new suit',
    deals: OPENER_REBID_AFTER_MINOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS },
  { id: 'minor-two-over-one-new-suit', group: 'Opener Rebids (5 bids)',
    label: 'Minor - 2/1 two-level new suit',
    deals: OPENER_REBID_AFTER_MINOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS },
  { id: 'major-1nt', group: 'Opener Rebids (5 bids)', label: 'Major - 1NT response',
    deals: OPENER_REBID_AFTER_MAJOR_1NT_TEST_DEALS },
  { id: 'major-one-level-new-suit', group: 'Opener Rebids (5 bids)', label: 'Major - one-level new suit',
    deals: OPENER_REBID_AFTER_MAJOR_ONE_LEVEL_NEW_SUIT_TEST_DEALS },
  { id: 'major-standard-two-level-new-suit', group: 'Opener Rebids (5 bids)',
    label: 'Major - Standard two-level new suit',
    deals: OPENER_REBID_AFTER_MAJOR_STANDARD_TWO_LEVEL_NEW_SUIT_TEST_DEALS },
  { id: 'major-two-over-one-new-suit', group: 'Opener Rebids (5 bids)',
    label: 'Major - 2/1 two-level new suit',
    deals: OPENER_REBID_AFTER_MAJOR_TWO_OVER_ONE_NEW_SUIT_TEST_DEALS },
  { id: 'major-jacoby-2nt', group: 'Opener Rebids (5 bids)', label: 'Major - Jacoby 2NT',
    deals: OPENER_REBID_AFTER_MAJOR_JACOBY_2NT_TEST_DEALS },
  { id: 'major-splinter', group: 'Opener Rebids (5 bids)', label: 'Major - splinter',
    deals: OPENER_REBID_AFTER_MAJOR_SPLINTER_TEST_DEALS },
  { id: 'jump-shift', group: 'Opener Rebids (5 bids)', label: 'Jump shifts',
    deals: OPENER_REBID_AFTER_JUMP_SHIFT_TEST_DEALS },
  { id: 'major-simple-raise', group: 'Opener Rebids (5 bids)', label: 'Major - simple raise',
    deals: OPENER_REBID_AFTER_MAJOR_SIMPLE_RAISE_TEST_DEALS },
  { id: 'major-limit-raise', group: 'Opener Rebids (5 bids)', label: 'Major - limit raise',
    deals: OPENER_REBID_AFTER_MAJOR_LIMIT_RAISE_TEST_DEALS },
  { id: 'major-game-response', group: 'Opener Rebids (5 bids)', label: 'Major - game response',
    deals: OPENER_REBID_AFTER_MAJOR_GAME_RESPONSE_TEST_DEALS },
  { id: 'responder-rebid-after-nt-conventions', group: 'Responder Rebids (7 bids)',
    label: 'After Stayman and Jacoby transfers',
    deals: RESPONDER_AFTER_NT_CONVENTIONS_TEST_DEALS },
  { id: 'responder-rebid-after-strong-2c-and-jacoby-2nt', group: 'Responder Rebids (7 bids)',
    label: 'After strong 2C and Jacoby 2NT',
    deals: RESPONDER_AFTER_STRONG_2C_AND_JACOBY_2NT_TEST_DEALS },
  { id: 'responder-rebid-after-splinters', group: 'Responder Rebids (7 bids)',
    label: 'After splinters and control bids',
    deals: RESPONDER_AFTER_SPLINTERS_TEST_DEALS },
  { id: 'responder-rebid-after-major-game-try', group: 'Responder Rebids (7 bids)',
    label: 'After opener makes a major game try',
    deals: RESPONDER_AFTER_MAJOR_GAME_TRY_TEST_DEALS },
  { id: 'responder-rebid-after-two-over-one', group: 'Responder Rebids (7 bids)',
    label: 'After a 2/1 game-forcing new suit',
    deals: RESPONDER_REBID_AFTER_TWO_OVER_ONE_TEST_DEALS },
  { id: 'responder-rebid-after-standard-two-level', group: 'Responder Rebids (7 bids)',
    label: 'After a Standard two-level new suit',
    deals: RESPONDER_REBID_AFTER_STANDARD_TWO_LEVEL_TEST_DEALS },
  { id: 'responder-rebid-after-major-1nt', group: 'Responder Rebids (7 bids)',
    label: 'After responding 1NT to a major',
    deals: RESPONDER_REBID_AFTER_MAJOR_1NT_TEST_DEALS },
  { id: 'responder-rebid-after-negative-double', group: 'Responder Rebids (7 bids)',
    label: 'After negative Double and a minimum opener rebid',
    deals: RESPONDER_REBID_AFTER_NEGATIVE_DOUBLE_TEST_DEALS },
  { id: 'responder-rebid-after-1nt', group: 'Responder Rebids (7 bids)',
    label: 'After opener rebids 1NT',
    deals: RESPONDER_REBID_AFTER_MINIMUM_1NT_TEST_DEALS },
  { id: 'responder-rebid-after-major-raise', group: 'Responder Rebids (7 bids)',
    label: 'After opener raises major',
    deals: RESPONDER_REBID_AFTER_MAJOR_RAISE_TEST_DEALS },
  { id: 'responder-rebid-after-repeated-hearts', group: 'Responder Rebids (7 bids)',
    label: 'After opener repeats hearts',
    deals: RESPONDER_REBID_AFTER_REPEATED_HEARTS_TEST_DEALS },
  { id: 'responder-rebid-after-repeated-minor', group: 'Responder Rebids (7 bids)',
    label: 'After opener repeats a minor',
    deals: RESPONDER_REBID_AFTER_REPEATED_MINOR_TEST_DEALS },
  { id: 'responder-rebid-after-economical-second-suit', group: 'Responder Rebids (7 bids)',
    label: 'After opener shows a second suit',
    deals: RESPONDER_REBID_AFTER_ECONOMICAL_SECOND_SUIT_TEST_DEALS },
  { id: 'responder-rebid-after-strong-second-suit', group: 'Responder Rebids (7 bids)',
    label: 'After a reverse or strong jump shift',
    deals: RESPONDER_REBID_AFTER_STRONG_SECOND_SUIT_TEST_DEALS },
  { id: 'responder-rebid-after-strong-2nt', group: 'Responder Rebids (7 bids)',
    label: 'After opener rebids a strong 2NT',
    deals: RESPONDER_REBID_AFTER_STRONG_2NT_TEST_DEALS },
  { id: 'responder-rebid-after-minor-1nt', group: 'Responder Rebids (7 bids)',
    label: 'After responding 1NT to a minor',
    deals: RESPONDER_REBID_AFTER_MINOR_1NT_TEST_DEALS },
  { id: 'overcall-natural-1nt', group: 'Overcalling', label: 'Defense to strong 1NT',
    deals: [...NATURAL_1NT_DEFENSE_TEST_DEALS,
            ...DONT_1NT_DEFENSE_TEST_DEALS.filter((deal) =>
              deal.expectedAdvanceCalls === undefined)] },
  { id: 'fourth-seat-balancing', group: 'Overcalling', label: 'Fourth-seat balancing', deals: BALANCING_TEST_DEALS },
  { id: 'overcall-simple', group: 'Overcalling', label: 'Simple suit overcalls', deals: SIMPLE_OVERCALL_TEST_DEALS },
  { id: 'overcall-takeout-double', group: 'Overcalling', label: 'Takeout doubles', deals: TAKEOUT_DOUBLE_TEST_DEALS },
  { id: 'overcall-weak-two-defense', group: 'Overcalling', label: 'Defense to weak two openings', deals: WEAK_TWO_DEFENSE_TEST_DEALS },
  { id: 'overcall-weak-two-2nt', group: 'Overcalling', label: '2NT over weak two — systems on',
    deals: WEAK_TWO_2NT_CONTINUATION_TEST_DEALS },
  { id: 'overcall-weak-two-rebids', group: 'Overcalling',
    label: 'Weak-two defense continuations',
    deals: WEAK_TWO_REBID_TEST_DEALS },
  { id: 'overcall-1nt', group: 'Overcalling', label: 'Natural 1NT', deals: NATURAL_1NT_OVERCALL_TEST_DEALS },
  { id: 'overcall-1nt-rebid', group: 'Overcalling', label: 'Natural 1NT continuations',
    deals: NATURAL_1NT_OVERCALL_REBID_TEST_DEALS },
  { id: 'overcall-suit-rebid', group: 'Overcalling', label: 'Suit overcall continuations',
    deals: [...NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS,
            ...NATURAL_1NT_DEFENSE_REBID_TEST_DEALS,
            ...DONT_1NT_DEFENSE_TEST_DEALS.filter((deal) =>
              deal.expectedOvercallerRebidCalls !== undefined)] },
  { id: 'overcall-contested-rebid', group: 'Overcalling', label: 'Continuations after responder acts',
    deals: CONTESTED_OVERCALL_REBID_TEST_DEALS },
  { id: 'overcall-takeout-rebid', group: 'Overcalling', label: 'Takeout Double continuations',
    deals: TAKEOUT_DOUBLER_REBID_TEST_DEALS },
  { id: 'overcall-preemptive-jump', group: 'Overcalling', label: 'Preemptive jump overcalls', deals: PREEMPTIVE_JUMP_OVERCALL_TEST_DEALS },
  { id: 'advance-one-level-suit-overcall', group: 'Advancing',
    label: 'After natural one-level suit overcall',
    deals: ADVANCER_AFTER_ONE_LEVEL_SUIT_OVERCALL_TEST_DEALS },
  { id: 'advance-two-level-suit-overcall', group: 'Advancing',
    label: 'After two-level suit overcall',
    deals: [...ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS,
            ...DONT_1NT_DEFENSE_TEST_DEALS.filter((deal) =>
              deal.expectedAdvanceCalls !== undefined &&
              deal.expectedOvercallerRebidCalls === undefined)] },
  { id: 'advance-takeout-double', group: 'Advancing',
    label: 'After takeout double',
    deals: ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS },
  { id: 'advance-natural-1nt-overcall', group: 'Advancing',
    label: 'After natural 1NT overcall',
    deals: ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS },
  { id: 'advance-after-responder-raise-overcall', group: 'Advancing',
    label: 'After responder raises — suit overcall',
    deals: ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS },
  { id: 'advance-after-responder-raise-double', group: 'Advancing',
    label: 'After responder raises — takeout double',
    deals: ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS },
  { id: 'advance-after-responder-action-overcall', group: 'Advancing',
    label: 'After responder new suit/1NT — suit overcall',
    deals: ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_OVERCALL_TEST_DEALS },
  { id: 'advance-after-responder-action-double', group: 'Advancing',
    label: 'After responder new suit/1NT — takeout double',
    deals: ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_TAKEOUT_DOUBLE_TEST_DEALS },
  { id: 'advance-after-negative-double', group: 'Advancing',
    label: 'After responder negative Double',
    deals: ADVANCER_AFTER_NEGATIVE_DOUBLE_TEST_DEALS },
  { id: 'advance-after-takeout-redouble', group: 'Advancing',
    label: 'After responder Redouble',
    deals: ADVANCER_AFTER_TAKEOUT_REDOUBLE_TEST_DEALS },
  { id: 'advance-jump-overcall', group: 'Advancing',
    label: 'After preemptive jump overcall',
    deals: ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS },
] as const;

/// RuleTestDealBucketId includes every id declared in RULE_TEST_DEAL_BUCKETS.
/// In `typeof RULE_TEST_DEAL_BUCKETS[number]['id']`, `number` means any numeric array index,
/// so TypeScript considers every possible bucket element; `['id']` is an indexed property access
/// that extracts each element's `id` property.  `id` is not a TypeScript keyword: if the bucket
/// property were named `foo`, this expression would use `['foo']`.  Adding a bucket therefore
/// automatically adds its id to this type without maintaining a second list.
export type RuleTestDealBucketId = typeof RULE_TEST_DEAL_BUCKETS[number]['id'];

/// Bidding rules are grouped into logical buckets, such as opener rebids after a minor opening
/// and 1NT response or opener rebids after a major opening and simple raise. Each bucket owns
/// an array of practice deals filtered by the active bidding agreements.
export function getRulesBucketTestDeals (bucketId: RuleTestDealBucketId,
                                         system: BiddingSystem): RuleTestDeal[] {
  const bucket = RULE_TEST_DEAL_BUCKETS.find((item) => item.id === bucketId);
  return bucket === undefined ? [] :
    bucket.deals.filter((deal) => isPracticeDealCompatible(deal, system));
}

/// Keep active practice exercises under the same required-agreement filter as the deal selector.
export function isPracticeDealCompatible (deal: RuleTestDeal, system: BiddingSystem): boolean {
  const requiredSystem = deal.requiredSystem;
  if (requiredSystem === undefined) {
    return true;
  }
  return (Object.keys(requiredSystem) as (keyof BiddingSystem)[])
    .every((setting) => system[setting] === requiredSystem[setting]);
}
