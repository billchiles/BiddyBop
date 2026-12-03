/// Overcall Bid Functions: refiners, applicability checks, and related helpers.

import {
  type AppliesWhenResult, type BiddingSystem, type Call, type CallEvidence, type CallRefinementResult,
  type AuctionEvalContext, type RuleEvalContext, type NaturalSuitRebidTreatment, type SandwichResponseKind,
  type SandwichOvercallerTreatment, type SandwichOvercallerAdvanceKind
} from './bidding-types';
import { getCardsForSuit, hasPreemptSuitQuality, hasExceptionalFiveCardSuitQuality, SUITS, type Suit } from './cards';
import { cheapestBidInStrainAfter, getOpeningCallInfo, isCallAvailableInAuction,
         parseSuitBid, getResponderCall, responseJump, isContractBid, type ParsedSuitBid } from './auction';
import { guaranteedFitRequirement, hasBasicSuitStopper, evaluateNtProtection } from './common-rule-helpers';

///
//// Direct overcall Pass
///

/// The shared direct Pass retains its unchanged DONT-on evidence and wording, but the
/// DONT-off defense of a 1NT opening uses its own natural Pass declaration instead.
export function refineSharedDirectOvercallPass (calls: Call[], context: RuleEvalContext,
                                                system: BiddingSystem): CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const naturalOneNt = opening?.call === '1NT' && !system.dont;
  return { calls: naturalOneNt ? [] : calls, telemetryLines: [] };
}

//// Natural defense to an opposing strong 1NT
///

/// A natural direct 2X over opposing 1NT promises the named suit, not a DONT relay or
/// second suit. A suit must satisfy both the HCP floor and the shared honor standard.
export function naturalOneNtDefenseSuitApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.level !== 2 || bid.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: requires a natural two-level suit call.'] };
  }
  const suit = bid.strain as Suit;
  const length = context.handFacts.lengths[suit];
  const hcp = context.handFacts.hcp;
  const good = hasPreemptSuitQuality(context.hand, suit);
  const soundSuit = length >= 6 && good;
  const enoughHcp = hcp >= 7;
  const passed = soundSuit && enoughHcp;
  return {
    success: passed,
    telemetryLines: [`${passed ? 'PASS' : 'FAIL'}: natural defense of 1NT requires ` +
      `7+ HCP (actual ${hcp}), 6+ ${suit} (actual ${length}), and sound honors ` +
      `(${good ? 'met' : 'not met'}).`],
    callEvidence: {
      naturalOvercallSuit: [{ call, level: 2, length, good, passed: soundSuit,
        ...getOvercallHonorEvidence(context, suit, good) }],
      naturalOvercallStrength: { hcp, passed: enoughHcp, exceptionalSeven: false, min: 7 },
    },
  };
}

/// The counterfactual DONT note comes from the existing DONT predicates, not an
/// independent explanation-side evaluator or an active DONT alternative.
export function naturalOneNtDefenseComparisonEvidence (call: Call, context: RuleEvalContext):
    CallEvidence | undefined {
  const dontCalls: Call[] = ['Double', '2C', '2D', '2H', '2S'];
  for (const dontCall of dontCalls) {
    if (dontCall === call) continue;
    const check = dontCall === 'Double' ? dontSingleSuitDoubleApplies(dontCall, context)
      : dontCall === '2S' ? dontSpadeOvercallApplies(dontCall, context)
      : dontTwoSuitOvercallApplies(dontCall, context);
    if (!check.success) continue;
    const shape = check.callEvidence?.dontInitial;
    const suits = shape?.twoSuits ?? (shape?.singleSuit === null ||
      shape?.singleSuit === undefined ? [] : [shape.singleSuit]);
    if (suits.length === 0) continue;
    return { dontComparison: { call: dontCall, suits } };
  }
  return undefined;
}


//// Natural Suit Overcalls
///

/// refineSimpleSuitOvercall keeps only the cheapest natural suit overcall.  A one-level
/// bid needs a good five-card suit or any six-card suit; a two-level bid needs a good
/// five-card-or-longer suit.  Jump overcalls have separate meanings.
export function refineSimpleSuitOvercall (calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  if (opening === undefined || opening.substring(1) === 'NT') {
    return { calls: [], telemetryLines: ['A one-level suit opening is required.'] };
  }
  const parsedOpening = parseSuitBid(opening);
  if (parsedOpening === null) {
    return { calls: [], telemetryLines: ['No contract opening was found.'] };
  }
  const suitChecks: NonNullable<CallEvidence['naturalOvercallSuit']> = [];
  const economical = economicalSuitOvercalls(calls, parsedOpening, [parsedOpening.strain as Suit]);
  const qualifying = economical.filter((call) => {
    const bid = parseSuitBid(call)!;
    const suit = bid.strain as Suit;
    const length = context.handFacts.lengths[suit];
    const good = hasPreemptSuitQuality(context.hand, suit);
    const passed = bid.level === 1 ? length >= 6 || (length >= 5 && good) :
      length >= 5 && good;
    suitChecks.push({ call, level: bid.level as 1 | 2, length, good, passed,
      ...getOvercallHonorEvidence(context, suit, good) });
    return passed;
  });
  return { calls: qualifying, telemetryLines: [
    'Keep non-jump suits: good five cards or six-plus at level one; good five-plus at level two.',
  ], callEvidence: { naturalOvercallSuit: suitChecks } };
}

/// The declaration establishes natural response meaning. Exclude the naturally named suits
/// and use the actual response contract, not the compact partnership auction.
export function refineSandwichSuitOvercall (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const response = getResponderCall(context.dealer, context.auction);
  const opened = opening === null ? null : parseSuitBid(opening.call);
  const responded = response === null ? null : parseSuitBid(response);
  if (opened === null || responded === null || opened.strain === 'NT') {
    return { calls: [], telemetryLines: ['Requires a suit opening and a contract response.'] };
  }
  const opposingSuits = [opened.strain];
  if (responded.strain !== 'NT' && responded.strain !== opened.strain) opposingSuits.push(responded.strain);
  return { calls: economicalSuitOvercalls(calls, responded, opposingSuits, 3),
    telemetryLines: [opposingSuits.length === 2 ? 'Keep economical natural bids in the two unbid suits.' :
      'Keep economical natural bids in the three unbid suits.'] };
}

/// Select the economical natural calls by physical bid order alone, excluding the opposing suits.
function economicalSuitOvercalls (calls: Call[], contract: NonNullable<ReturnType<typeof parseSuitBid>>,
                                  opposingSuits: Suit[], maxLevel = 2): Call[] {
  return calls.filter((call) => {
    const bid = parseSuitBid(call);
    return bid !== null && bid.strain !== 'NT' && !opposingSuits.includes(bid.strain) &&
      bid.level <= maxLevel && cheapestBidInStrainAfter(contract, bid.strain) === call;
  });
}

/// Actual HCP and good suit quality apply to every initial sandwich natural suit bid.
/// The declaration supplies the public response kind; no private response qualification is used.
export function sandwichSuitOvercallApplies (call: Call, context: RuleEvalContext,
    kind: SandwichResponseKind = 'naturalOneLevelNewSuit'): AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.strain === 'NT' || (bid.level !== 1 && bid.level !== 2 && bid.level !== 3)) {
    return { success: false, telemetryLines: ['FAIL: requires an economical suit at the selected level.'] };
  }
  const suit = bid.strain;
  const length = context.handFacts.lengths[suit];
  const hcp = context.handFacts.hcp;
  const good = hasPreemptSuitQuality(context.hand, suit);
  const exceptionalFive = hasExceptionalFiveCardSuitQuality(context.hand, suit);
  const honors = getOvercallHonorEvidence(context, suit, good);
  if (kind === 'naturalOneLevelNewSuit') {
    const requiredLength = bid.level === 1 || exceptionalFive ? 5 : 6;
    const min = bid.level === 1 ? 10 : length === 5 ? 14 : 11;
    const passed = good && length >= requiredLength;
    const enoughHcp = hcp >= min;
    return { success: passed && enoughHcp, telemetryLines: [
      `${passed ? 'PASS' : 'FAIL'}: ${call} requires a good ${bid.level === 1 ? '5+' : '6+ or exceptional five'}-card suit; actual ${length}.`,
      `${enoughHcp ? 'PASS' : 'FAIL'}: ${call} requires ${min}+ HCP; actual ${hcp}.`,
    ], callEvidence: {
      naturalOvercallSuit: [{ call, level: bid.level, length, good, passed, exceptionalFive,
        requiredLength, ...honors }],
      naturalOvercallStrength: { hcp, passed: enoughHcp, min },
    } };
  }
  if (kind === 'naturalNonjumpTwoLevelNewSuit' || kind === 'naturalInvitation' || kind === 'naturalWeakJumpShift') {
    const { min, requiredLength, sixCardsRequired } = sandwichHigherSuitRequirements(kind, bid.level, length, exceptionalFive);
    const passed = good && length >= requiredLength;
    const enoughHcp = hcp >= min;
    return { success: passed && enoughHcp, telemetryLines: [
      `${passed ? 'PASS' : 'FAIL'}: ${call} requires ${sixCardsRequired ? 'a good 6+ suit' : 'a good 6+ or exceptional five-card suit'}; actual ${length}.`,
      `${enoughHcp ? 'PASS' : 'FAIL'}: ${call} requires ${min}+ HCP; actual ${hcp}.`,
    ], callEvidence: {
      naturalOvercallSuit: [{ call, level: bid.level, length, good, passed, exceptionalFive,
        requiredLength, sixCardsRequired, ...honors }],
      naturalOvercallStrength: { hcp, passed: enoughHcp, min },
    } };
  }
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const opened = opening === null ? null : parseSuitBid(opening.call);
  if (opened === null || opened.strain === 'NT' ||
      (kind !== 'naturalOneNt' && kind !== 'naturalSimpleRaise')) {
    return { success: false, telemetryLines: ['FAIL: unsupported sandwich context.'] };
  }
  const openerLength = context.handFacts.lengths[opened.strain];
  const needsAceOrKing = kind === 'naturalSimpleRaise' && bid.level === 2 && length === 5;
  const hasAceOrKing = honors.honors.includes('A') || honors.honors.includes('K');
  const requiredLength = kind === 'naturalOneNt' ? (exceptionalFive ? 5 : 6) : bid.level === 2 ? 5 : 6;
  const shortnessRequired = kind === 'naturalOneNt' || bid.level === 3 || needsAceOrKing;
  const short = openerLength <= 2;
  const min = kind === 'naturalOneNt' ? (length <= 5 ? 14 : length === 6 ? 12 : length === 7 ? 11 : 10) :
    bid.level === 3 ? sandwichThreeLevelRaiseMinimum(opened.strain, openerLength) :
      (opened.strain === 'D' ? 11 : 10) + (length === 5 ? 1 : 0);
  const passed = good && length >= requiredLength && (!needsAceOrKing || hasAceOrKing);
  const enoughHcp = hcp >= min;
  const requirements: NonNullable<CallEvidence['requirements']> = [];
  if (shortnessRequired) requirements.push({ kind: 'openerSuitLength', actual: openerLength, max: 2, passed: short });
  return { success: passed && enoughHcp && (!shortnessRequired || short), telemetryLines: [
    `${passed ? 'PASS' : 'FAIL'}: ${call} requires good honors and ${requiredLength}+ cards` +
      (needsAceOrKing ? ' including an ace or king' : '') + `; actual ${length}.`,
    `${enoughHcp ? 'PASS' : 'FAIL'}: ${call} requires ${min}+ HCP; actual ${hcp}.`,
    ...(shortnessRequired ? [`${short ? 'PASS' : 'FAIL'}: at most two cards in opener's suit; actual ${openerLength}.`] : []),
  ], callEvidence: {
    naturalOvercallSuit: [{ call, level: bid.level, length, good, passed, exceptionalFive,
      requiredLength, needsAceOrKing, ...honors }],
    naturalOvercallStrength: { hcp, passed: enoughHcp, min }, requirements,
  } };
}

/// A strong nonconforming hand or an exceptional five-card suit just below the selected
/// three-level length requirement needs judgment. Constructive candidates suppress this boundary.
export function sandwichSimpleRaiseBoundaryApplies (context: RuleEvalContext): AppliesWhenResult {
  const { hcp, lengths } = context.handFacts;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const response = getResponderCall(context.dealer, context.auction);
  const opened = opening === null ? null : parseSuitBid(opening.call);
  const responded = response === null ? null : parseSuitBid(response);
  if (opened === null || opened.strain === 'NT' || responded === null) return { success: false, telemetryLines: ['FAIL: unsupported sandwich context.'] };
  const openerSuit = opened.strain;
  const exceptional = lengths[openerSuit] <= 2 && hcp >= sandwichThreeLevelRaiseMinimum(openerSuit, lengths[openerSuit]) &&
    SUITS.some((suit) => suit !== openerSuit && lengths[suit] === 5 &&
      cheapestBidInStrainAfter(responded, suit) === `3${suit}` &&
      hasExceptionalFiveCardSuitQuality(context.hand, suit));
  return { success: hcp >= 18 || exceptional,
    telemetryLines: ['Strong or exceptional five-card three-level competition requires judgment.'] };
}

/// A three-level overcall after a simple raise costs more with two cards in opener's suit.
function sandwichThreeLevelRaiseMinimum (openingSuit: Suit, openerLength: number): number {
  return (openingSuit === 'H' ? 12 : 13) + (openerLength >= 2 ? 1 : 0);
}

/// Judgment boundary for known two-level new-suit and selected higher responses.
/// The matching declaration establishes their public meaning. Single new-suit jumps are
/// natural here; double jumps are splinters and do not name a naturally held suit.
/// The Standard requirements are also indicators of unusual hands against an established
/// game force, not positive intervention criteria in those auctions.
export function sandwichHigherResponseBoundaryApplies (context: RuleEvalContext): AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const response = getResponderCall(context.dealer, context.auction);
  const opened = opening === null ? null : parseSuitBid(opening.call);
  const responded = response === null ? null : parseSuitBid(response);
  if (opening === null || response === null || !isContractBid(opening.call) || !isContractBid(response) ||
      opened === null || opened.strain === 'NT' || responded === null) {
    return { success: false, telemetryLines: ['FAIL: requires a known sandwich response.'] };
  }
  const opposingSuits: Suit[] = [opened.strain];
  if (responded.strain !== 'NT' && responded.strain !== opened.strain && responseJump(opening.call, response) <= 1) {
    opposingSuits.push(responded.strain);
  }
  const { hcp, lengths } = context.handFacts;
  const exceptionalDefense = hcp >= 13 && opposingSuits.some((suit) => lengths[suit] >= 5 &&
    hasExceptionalFiveCardSuitQuality(context.hand, suit));
  const substantialCompetition = SUITS.some((suit) => {
    if (opposingSuits.includes(suit)) return false;
    const cheapest = cheapestBidInStrainAfter(responded, suit);
    if (cheapest === null) return false;
    const bid = parseSuitBid(cheapest);
    if (bid === null) return false;
    const length = lengths[suit];
    const good = hasPreemptSuitQuality(context.hand, suit);
    const exceptional = hasExceptionalFiveCardSuitQuality(context.hand, suit);
    if (bid.level === 2) {
      const { min, requiredLength } = sandwichHigherSuitRequirements('naturalNonjumpTwoLevelNewSuit', 2, length, exceptional);
      return good && length >= requiredLength && hcp >= min;
    }
    if (bid.level === 3) return hcp >= 15 && (good && length >= 6 || exceptional && length === 5);
    return bid.level >= 4 && hcp >= 15 && good && length >= 6;
  });
  return { success: exceptionalDefense || substantialCompetition,
    telemetryLines: [
      `${exceptionalDefense ? 'PASS' : 'FAIL'}: concentrated honors in an opposing natural suit may warrant defensive judgment.`,
      `${substantialCompetition ? 'PASS' : 'FAIL'}: substantial suit strength may warrant competition outside the selected treatments.`,
    ] };
}

/// Only called for the declared economical levels of the two-level response and higher natural treatments.
function sandwichHigherSuitRequirements (kind: SandwichResponseKind, level: number, length: number,
                                          exceptionalFive: boolean) {
  const sixCardsRequired = level === 3 || kind !== 'naturalNonjumpTwoLevelNewSuit';
  const requiredLength = sixCardsRequired || !exceptionalFive ? 6 : 5;
  const min = level === 3 ? 15 : kind === 'naturalWeakJumpShift' ? 12 : length === 5 ? 16 : 13;
  return { min, requiredLength, sixCardsRequired };
}

/// Record which honors were held when the existing suitability check ran.
/// The caller supplies that result; this helper does not decide whether the suit qualifies.
function getOvercallHonorEvidence (context: RuleEvalContext, suit: Suit, good: boolean) {
  const honors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
    context.hand.cards.some((card) => card.suit === suit && card.rank === rank));
  const topThree = honors.filter((rank) => rank === 'A' || rank === 'K' || rank === 'Q').length;
  const qualityStandard = !good ? null :
    topThree >= 2 ? 'twoTopThree' as const : 'threeTopFive' as const;
  return { honors, qualityStandard };
}

/// A one-level overcall normally shows 8–17 HCP.  Cohen allows an exceptional
/// 7-HCP overcall with an unusually good lead-directing suit, such as AK1098.
/// Since vulnerability is not modeled, keep the 7-HCP exception deliberately narrow.
export function naturalOneLevelSuitOvercallApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.level !== 1 || bid.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: requires a natural one-level suit call.'] };
  }
  const hcp = context.handFacts.hcp;
  const cards = getCardsForSuit(context.hand, bid.strain as Suit);
  const topHonors = cards.filter((card) => ['A', 'K', 'Q'].includes(card.rank)).length;
  const exceptionalSeven = hcp === 7 && cards.length >= 5 && topHonors >= 2 &&
    cards.some((card) => card.rank === 'T');
  const passed = (hcp >= 8 && hcp <= 17) || exceptionalSeven;
  return {
    success: passed,
    telemetryLines: [`${passed ? 'PASS' : 'FAIL'}: one-level overcall normally needs 8–17 HCP; ` +
      `hand has ${hcp}. The 7-HCP excellent-suit exception ${exceptionalSeven ? 'applies' : 'does not apply'}.`],
    callEvidence: { naturalOvercallStrength: { hcp, passed, exceptionalSeven, min: 8 } },
  };
}

/// At the two level Cohen recommends near-opening strength and a sound suit.
/// The trainer requires 12 HCP for five cards, but allows a lower HCP floor for a
/// genuinely longer good suit: 11 with six, 10 with seven, 9 with eight or more.
/// These are deterministic length-based exceptions, not vulnerability judgments.
export function naturalTwoLevelSuitOvercallApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.level !== 2 || bid.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: requires a natural two-level suit call.'] };
  }
  const hcp = context.handFacts.hcp;
  const length = context.handFacts.lengths[bid.strain];
  const min = length >= 8 ? 9 : length === 7 ? 10 : length === 6 ? 11 : 12;
  const passed = hcp >= min && hcp <= 17;
  return {
    success: passed,
    telemetryLines: [`${passed ? 'PASS' : 'FAIL'}: natural two-level overcall requires ` +
      `${min}–17 HCP with this ${length}-card suit; hand has ${hcp}.`],
    callEvidence: { naturalOvercallStrength: { hcp, passed, exceptionalSeven: false, min } },
  };
}

/// refineWeakTwoSuitOvercall selects the cheapest natural suit overcall after an opposing weak two.
/// A two-level action needs a good 5+ card suit; a three-level action needs a good 6+ card suit.
export function refineWeakTwoSuitOvercall (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const parsedOpening = opening === undefined ? null : parseSuitBid(opening);
  if (opening === undefined || parsedOpening === null ||
      ! ['2D', '2H', '2S'].includes(opening)) {
    return { calls: [], telemetryLines: ['Requires an opposing weak-two opening.'] };
  }
  const suitChecks: NonNullable<CallEvidence['weakTwoSuit']> = [];
  const qualifying = calls.filter((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT' || bid.strain === parsedOpening.strain) {
      return false;
    }
    const suit = bid.strain as Suit;
    const cheapestCall = cheapestBidInStrainAfter(parsedOpening, bid.strain);
    const isCheapest = cheapestCall === call;
    const requiredLength = bid.level === 2 ? 5 : bid.level === 3 ? 6 : 0;
    const length = context.handFacts.lengths[suit];
    const good = hasPreemptSuitQuality(context.hand, suit);
    const passed = isCheapest && requiredLength !== 0 && length >= requiredLength && good;
    suitChecks.push({ call, length, requiredLength, good, cheapestCall, isCheapest, passed,
      ...getOvercallHonorEvidence(context, suit, good) });
    return passed;
  });
  return {
    calls: qualifying,
    telemetryLines: [
      'Keep the cheapest natural suit overcall: good 5+ cards at level two, good 6+ at level three.',
    ],
    callEvidence: { weakTwoSuit: suitChecks },
  };
}

/// refinePreemptiveJumpOvercall selects a jump bid for the overcaller, with a good six-,
/// seven-, or eight-card suit at level 2, 3, or 4. The bid must exceed the cheapest bid in that suit.
export function refinePreemptiveJumpOvercall (calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const parsedOpening = opening === undefined ? null : parseSuitBid(opening);
  if (parsedOpening === null || parsedOpening.level !== 1 || parsedOpening.strain === 'NT') {
    return { calls: [], telemetryLines: ['Requires a one-level suit opening.'] };
  }
  const suitChecks: NonNullable<CallEvidence['jumpOvercallSuit']> = [];
  const qualifying = calls.filter((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT' || bid.strain === parsedOpening.strain ||
        bid.level < 2 || bid.level > 4) {
      return false;
    }
    const cheapest = cheapestBidInStrainAfter(parsedOpening, bid.strain);
    const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
    if (parsedCheapest === null || bid.level <= parsedCheapest.level) {
      return false;
    }
    const suit = bid.strain as Suit;
    const length = context.handFacts.lengths[suit];
    const requiredLength = bid.level + 4;
    const good = hasPreemptSuitQuality(context.hand, suit);
    const passed = length === requiredLength && good;
    suitChecks.push({ call, length, requiredLength, good, passed,
      ...getOvercallHonorEvidence(context, suit, good) });
    return passed;
  });
  return { calls: qualifying, telemetryLines: [
    'Jump in a different suit: good six cards at two, seven at three, eight at four.',
  ], callEvidence: { jumpOvercallSuit: suitChecks } };
}

///
//// Preemptive Jump Overcall -- After Advancer's Forcing New Suit
///

/// The forcing-new-suit advance is economical (not a jump), no higher than three,
/// and distinct from both opener's suit and the preempt suit.  Both intervening
/// opponents passed.  This is separate from the non-jump overcaller-rebid family.
type JumpOvercallForcingAdvance = {
  suit: Suit;
  advanceSuit: Suit;
  overcallLevel: 2 | 3;
  advanceBid: NonNullable<ReturnType<typeof parseSuitBid>>;
};

/// After a weak jump overcall, the new suit forces one more call but does not
/// promise game.  Raise a known fit when economical/safe; otherwise repeat the
/// preempt suit at its cheapest level.  NT, second suits, and unusual high-level
/// choices remain outside this limited treatment.
export function jumpOvercallForcingAdvanceRebidApplies (
    call: Call, context: RuleEvalContext, treatment: 'support' | 'repeat'): AppliesWhenResult {
  const info = getJumpOvercallForcingAdvance(context);
  if (info === null) return { success: false, telemetryLines: [
    'FAIL: requires a genuine two-/three-level jump overcall, a non-jump forcing new ' +
    'suit advance no higher than three, and both intervening opponents passing.',
  ] };
  const ownLength = context.handFacts.lengths[info.suit];
  const hcp = context.handFacts.hcp;
  const preemptive = ownLength === info.overcallLevel + 4 &&
    (info.overcallLevel !== 2 || hcp >= 5) && hcp <= (info.overcallLevel === 2 ? 11 : 9) &&
    hasPreemptSuitQuality(context.hand, info.suit);
  const raise = cheapestBidInStrainAfter(info.advanceBid, info.advanceSuit);
  const support = usefulJumpOvercallAdvanceSupport(context, info, raise);
  const repeat = cheapestBidInStrainAfter(info.advanceBid, info.suit);
  const success = preemptive && (treatment === 'support' ?
    support && call === raise : !support && call === repeat &&
    (parseSuitBid(repeat!)?.level ?? 8) <= 4);
  return { success, telemetryLines: [
    `${preemptive ? 'PASS' : 'FAIL'}: original preempt needs a good ` +
      `${info.overcallLevel + 4}-card suit and limited HCP.`,
    `${support ? 'PASS' : 'FAIL'}: support for advancer's forcing suit ` +
      'meets the required strength for the cheapest raise.',
    `${success ? 'PASS' : 'FAIL'}: ${treatment === 'support' ? 'raise' : 'return to'} ` +
      'the suit at the cheapest legal level; do not Pass the one-round force.',
  ] };
}

/// When no selected natural description applies, explain the outstanding one-round
/// force instead of using a generic Pass or treating lack of a bid as agreement to stop.
export function jumpOvercallForcingAdvanceBoundaryApplies (context: RuleEvalContext):
    AppliesWhenResult {
  const success = getJumpOvercallForcingAdvance(context) !== null;
  return { success, telemetryLines: [success ?
    'PASS: forcing advance after a preemptive jump overcall may need judgment beyond ' +
      'the selected natural replies.' :
    'FAIL: not a forcing new-suit advance after a preemptive jump overcall.'] };
}

function getJumpOvercallForcingAdvance (context: RuleEvalContext):
    JumpOvercallForcingAdvance | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || opening === null ||
      context.auction.length !== opening.index + 5 ||
      context.auction[opening.index + 2] !== 'Pass' ||
      context.auction[opening.index + 4] !== 'Pass') return null;
  const openingBid = parseSuitBid(opening.call);
  const overcallCall = context.auction[opening.index + 1];
  const overcallBid = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  const advanceCall = context.auction[opening.index + 3];
  const advanceBid = advanceCall === undefined ? null : parseSuitBid(advanceCall);
  if (openingBid === null || openingBid.level !== 1 || openingBid.strain === 'NT' ||
      overcallBid === null || overcallBid.strain === 'NT' ||
      overcallBid.strain === openingBid.strain ||
      (overcallBid.level !== 2 && overcallBid.level !== 3) ||
      advanceBid === null || advanceBid.strain === 'NT' || advanceBid.level > 3 ||
      advanceBid.strain === overcallBid.strain ||
      advanceBid.strain === openingBid.strain) return null;
  const cheapestOvercall = cheapestBidInStrainAfter(openingBid, overcallBid.strain);
  const cheapestOvercallBid = cheapestOvercall === null ? null : parseSuitBid(cheapestOvercall);
  if (cheapestOvercallBid === null || overcallBid.level <= cheapestOvercallBid.level ||
      cheapestBidInStrainAfter(overcallBid, advanceBid.strain) !== advanceCall) return null;
  return { suit: overcallBid.strain as Suit, advanceSuit: advanceBid.strain as Suit,
           overcallLevel: overcallBid.level as 2 | 3, advanceBid };
}

/// A three-level raise describes an eight-card fit.  At the four level, require
/// better fit/playing strength: four trumps, A/K, or QJ in advancer's suit.
/// Three small cards alone must not drive the weak preempter to four of a new suit.
function usefulJumpOvercallAdvanceSupport (context: RuleEvalContext,
                                          info: JumpOvercallForcingAdvance,
                                          raise: Call | null): boolean {
  if (raise === null) return false;
  const bid = parseSuitBid(raise);
  const length = context.handFacts.lengths[info.advanceSuit];
  if (bid === null || bid.level > 4 || length < 3) return false;
  if (bid.level <= 3) return true;
  const honors = getCardsForSuit(context.hand, info.advanceSuit).map((card) => card.rank);
  return length >= 4 || honors.includes('A') || honors.includes('K') ||
    (honors.includes('Q') && honors.includes('J'));
}

///
//// Natural Notrump Overcalls
///

/// naturalNotrumpOvercallApplies checks balanced shape and A, Kx, Qxx, or Jxxx in opener's suit.
/// Direct 1NT and weak-two 2NT use 15–18 HCP; sandwich 1NT uses 16–18 and a second stopper.
export function naturalNotrumpOvercallApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const parsed = opening === undefined ? null : parseSuitBid(opening);
  if (parsed === null || parsed.strain === 'NT' ||
      (call === '1NT' && parsed.level !== 1) ||
      (call === '2NT' && ! ['2D', '2H', '2S'].includes(opening ?? '')) ||
      (call !== '1NT' && call !== '2NT')) {
    return { success: false,
             telemetryLines: ['FAIL: unsupported natural notrump overcall context.'] };
  }
  const stopper = hasBasicSuitStopper(context, parsed.strain as Suit);
  const points = context.handFacts.hcp;
  const sandwich = context.stage === 'sandwichOvercalling';
  const min = sandwich ? 16 : 15;
  const strength = points >= min && points <= 18;
  const balanced = context.handFacts.balanced;
  const response = sandwich ? getResponderCall(context.dealer, context.auction) : null;
  const responseBid = response === null ? null : parseSuitBid(response);
  const responseSuit = responseBid !== null && responseBid.strain !== 'NT' ? responseBid.strain : null;
  const responseStopper = responseSuit !== null && hasBasicSuitStopper(context, responseSuit);
  return {
    success: strength && balanced && stopper && (!sandwich || responseStopper),
    telemetryLines: [
      `${strength ? 'PASS' : 'FAIL'}: ${call} overcall requires ${min}-18 HCP; hand has ${points}.`,
      `${balanced ? 'PASS' : 'FAIL'}: ${call} overcall needs balanced distribution.`,
      `${stopper ? 'PASS' : 'FAIL'}: ${call} overcall needs A, Kx, Qxx, or Jxxx in ` +
        `opener's ${parsed.strain} suit.`,
      ...(sandwich ? [`${responseStopper ? 'PASS' : 'FAIL'}: ${call} also needs a stopper in responder's ${responseSuit} suit.`] : []),
    ],
    callEvidence: { requirements: [
      { kind: 'hcp', actual: points, min, max: 18, passed: strength },
      { kind: 'balanced', actual: balanced, passed: balanced },
      { kind: 'stopper', suit: parsed.strain as Suit, passed: stopper },
      ...(sandwich && responseSuit !== null ? [{ kind: 'stopper' as const, suit: responseSuit,
        passed: responseStopper }] : []),
    ] },
  };
}

///
//// Natural sandwich suit and takeout Double -- Overcaller's second call

/// Public physical advance information used for economical rebids. The caller's
/// auction-context match establishes that substantive actions are reviewed and natural.
type SandwichOvercallerAdvance = {
  // Natural opposing suits named before advancer describes NT.
  opposingSuits: Suit[];
  responseBid: ParsedSuitBid;
  overcallBid: ParsedSuitBid | null;
  advance: Call;
  advanceBid: ParsedSuitBid | null;
  responderRebid: Call;
  advanceKind: SandwichOvercallerAdvanceKind;
  simpleRaise: boolean;
  oneLevelNewSuit: boolean;
  latest: ParsedSuitBid;
};

/// Select only the reviewed physical call. The rule context establishes the public meaning
/// of each prior call; the selection uses no cards from an earlier bidder.
export function refineSandwichOvercallerRebid (calls: Call[], context: AuctionEvalContext,
    treatment: SandwichOvercallerTreatment): CallRefinementResult {
  const info = getSandwichOvercallerAdvance(context);
  if (info === null) return { calls: [], telemetryLines: ['No reviewed natural continuation at this level.'] };
  const wanted = sandwichOvercallerRebidTarget(info, treatment);
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: [wanted === null ? 'No reviewed natural continuation at this level.' :
      `Keep ${wanted} after ${info.advance} and responder's ${info.responderRebid}.`] };
}

/// The original direct thresholds are reused for quiet major raises, natural independent
/// suit support/repeat and 1NT invitations. Competitive fit and Double meanings differ.
export function sandwichOvercallerRebidApplies (call: Call, context: RuleEvalContext,
    treatment: SandwichOvercallerTreatment): AppliesWhenResult {
  const info = getSandwichOvercallerAdvance(context);
  if (info === null || sandwichOvercallerRebidTarget(info, treatment) !== call) {
    return { success: false, telemetryLines: ['Not this reviewed sandwich overcaller continuation.'] };
  }
  const facts = context.handFacts;
  const hcp = facts.hcp;
  const points = facts.totalPointsWShortage;
  const own = info.overcallBid?.strain;
  const partner = info.advanceBid?.strain;
  const requirements: NonNullable<CallEvidence['requirements']> = [];
  let passCeiling: number | undefined;
  let passValuation: 'hcp' | 'shortage' | undefined;
  const checkHcp = (min?: number, max?: number) => {
    requirements.push({ kind: 'hcp', actual: hcp, min, max,
      passed: (min === undefined || hcp >= min) && (max === undefined || hcp <= max) });
  };
  const checkPoints = (min?: number, max?: number) => {
    requirements.push({ kind: 'totalPoints', actual: points, hcp, min, max, valuation: 'shortage',
      passed: (min === undefined || points >= min) && (max === undefined || points <= max) });
  };
  const checkLength = (suit: Suit, min?: number, max?: number) => {
    const actual = facts.lengths[suit];
    requirements.push({ kind: 'suitLength', suit, actual, min, max,
      passed: (min === undefined || actual >= min) && (max === undefined || actual <= max) });
  };
  const ntProtection = treatment === 'inviteNt' && own !== undefined && own !== 'NT' ?
    evaluateNtProtection(context, info.opposingSuits, own) : undefined;
  let possible = true;
  switch (treatment) {
    case 'competeMajor':
      checkLength(own as Suit, 6);
      requirements.push(guaranteedFitRequirement(context, own as Suit, 3, 9));
      checkPoints(12);
      break;
    case 'inviteMajor':
      checkHcp(14, 15);
      checkLength(own as Suit, 5);
      requirements.push(guaranteedFitRequirement(context, own as Suit, 3, 8));
      break;
    case 'gameMajor':
      checkHcp(16);
      checkLength(own as Suit, 6);
      requirements.push(guaranteedFitRequirement(context, own as Suit, 3, 8));
      break;
    case 'supportNewSuit':
      checkHcp(13);
      requirements.push(guaranteedFitRequirement(context, partner as Suit, 6, 9));
      break;
    case 'repeatOwnSuit':
      checkHcp(14);
      checkLength(own as Suit, 6);
      checkLength(partner as Suit, undefined, 2);
      requirements.push({ kind: 'goodSuitQuality', suit: own as Suit,
        passed: hasPreemptSuitQuality(context.hand, own as Suit) });
      break;
    case 'inviteNt':
      checkHcp(15, 16);
      // Advancer's natural 1NT has already promised stoppers in all opposing suits.
      // Responder's physical Pass leaves that promise applicable to this invitation.
      break;
    case 'pass':
      passValuation = 'hcp';
      switch (info.advanceKind) {
        case 'raise':
          if (info.oneLevelNewSuit) passCeiling = info.overcallBid?.level === 1 ? 13 : 15;
          else if (info.responseBid.level === 1 || info.simpleRaise) passCeiling = 15;
          else passCeiling = 17;
          // An otherwise qualifying nine-trump major competition displaced above three
          // requires judgment, not an automatic Pass or a promoted bid at four.
          if (info.oneLevelNewSuit && info.responderRebid !== 'Pass' &&
              (own === 'H' || own === 'S') && facts.lengths[own] >= 6 && points >= 12 &&
              cheapestBidInStrainAfter(info.latest, own) !== `3${own}`) possible = false;
          break;
        case 'newSuit': passCeiling = 12; break;
        case 'oneNt': passCeiling = 14; break;
        case 'threeNt': passCeiling = 17; break;
        case 'minimumTakeout': passValuation = 'shortage'; passCeiling = 15; break;
        case 'jumpTakeout':
        case 'freeTakeout': passValuation = 'shortage'; passCeiling = 16; break;
        case 'pass': passCeiling = 17; break;
        case 'other': possible = false; break;
      }
      if (passValuation === 'hcp') checkHcp(undefined, passCeiling);
      else checkPoints(undefined, passCeiling);
      break;
  }
  const success = possible && requirements.every((item) => item.passed) &&
    (ntProtection === undefined || ntProtection.passed);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${treatment} after ${info.advanceKind}, ${hcp} HCP and ${points} shortage points.`,
  ], callEvidence: { requirements, ...(ntProtection === undefined ? {} : { ntProtection }),
    sandwichOvercallerRebid: {
    treatment, advanceKind: info.advanceKind, advance: info.advance, responderRebid: info.responderRebid,
    hcp, shortagePoints: points, passCeiling, passValuation,
  } } };
}

/// Use the latest actual contract for economy, but interpret advancer's jump against
/// the contract that existed BEFORE the advance. A later responder bid cannot turn
/// a compulsory advance into a jump or remove its original public promise.
function sandwichOvercallerRebidTarget (info: SandwichOvercallerAdvance,
    treatment: SandwichOvercallerTreatment): Call | null {
  const own = info.overcallBid?.strain;
  const partner = info.advanceBid?.strain;
  const quiet = info.responderRebid === 'Pass';
  const major = own === 'H' || own === 'S';
  const cheapest = (strain: Suit): Call | null => {
    const call = cheapestBidInStrainAfter(info.latest, strain);
    return call !== null && (parseSuitBid(call)?.level ?? 8) <= 3 ? call : null;
  };
  switch (treatment) {
    case 'competeMajor':
      return info.oneLevelNewSuit && info.advanceKind === 'raise' && !quiet && major &&
        cheapest(own) === `3${own}` ? `3${own}` : null;
    case 'inviteMajor':
      return info.oneLevelNewSuit && info.advanceKind === 'raise' && quiet && major &&
        info.overcallBid?.level === 1 && info.advance === `2${own}` && cheapest(own) === `3${own}` ? `3${own}` : null;
    case 'gameMajor':
      return info.oneLevelNewSuit && info.advanceKind === 'raise' && quiet && major ? `4${own}` : null;
    case 'supportNewSuit':
      return info.advanceKind === 'newSuit' && partner !== undefined && partner !== 'NT' ? cheapest(partner) : null;
    case 'repeatOwnSuit':
      return info.advanceKind === 'newSuit' && own !== undefined && own !== 'NT' ? cheapest(own) : null;
    case 'inviteNt': return info.advanceKind === 'oneNt' && quiet ? '2NT' : null;
    case 'pass':
      // A Pass of the outstanding Double might convert it to penalties, not decline an advance.
      return info.advanceKind === 'other' || (info.advanceKind === 'threeNt' && !quiet) ? null : 'Pass';
  }
}

/// Actual +7 sandwich context; the matcher has separately established natural calls or
/// physical Passes. Do not reconstruct this from compact partnership bids or private hands.
function getSandwichOvercallerAdvance (context: AuctionEvalContext): SandwichOvercallerAdvance | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'sandwichOvercallerRebid' || opening === null ||
      !/^1[CDHS]$/.test(opening.call) || context.auction.length !== opening.index + 7 ||
      context.auction[opening.index + 1] !== 'Pass') return null;
  const i = opening.index;
  const response = context.auction[i + 2];
  const overcall = context.auction[i + 3];
  const openerRebid = context.auction[i + 4];
  const advance = context.auction[i + 5];
  const responderRebid = context.auction[i + 6];
  const responseBid = parseSuitBid(response);
  const overcallBid = parseSuitBid(overcall);
  const advanceBid = parseSuitBid(advance);
  const beforeAdvance = context.auction.slice(0, i + 5).reverse().find(isContractBid);
  const latest = [...context.auction].reverse().find(isContractBid);
  if (responseBid === null || beforeAdvance === undefined || latest === undefined ||
      (overcall !== 'Double' && (overcallBid === null || overcallBid.strain === 'NT'))) return null;
  const simpleRaise = responseBid.level === 2 && responseBid.strain === opening.call[1];
  const oneLevelNewSuit = responseBid.level === 1 && responseBid.strain !== 'NT' &&
    responseBid.strain !== opening.call[1];
  let advanceKind: SandwichOvercallerAdvanceKind = 'other';
  if (advance === 'Pass') {
    if (overcall !== 'Double' || openerRebid !== 'Pass') advanceKind = 'pass';
  } else if (advanceBid !== null) {
    if (overcall === 'Double' && advanceBid.strain !== 'NT') {
      const economical = cheapestBidInStrainAfter(parseSuitBid(beforeAdvance)!, advanceBid.strain);
      const level = economical === null ? undefined : parseSuitBid(economical)?.level;
      if (advance === economical) advanceKind = openerRebid === 'Pass' ? 'minimumTakeout' : 'freeTakeout';
      else if (openerRebid === 'Pass' && level !== undefined && advanceBid.level === level + 1) advanceKind = 'jumpTakeout';
    } else if (overcallBid !== null) {
      if (advanceBid.strain === overcallBid.strain) advanceKind = 'raise';
      else if (advance === '1NT') advanceKind = 'oneNt';
      else if (advance === '3NT') advanceKind = 'threeNt';
      else if (advanceBid.strain !== 'NT') advanceKind = 'newSuit';
    }
  }
  const opposingSuits = [parseSuitBid(opening.call), responseBid, parseSuitBid(openerRebid)]
    .flatMap((bid) => bid !== null && bid.strain !== 'NT' ? [bid.strain] : []);
  return { opposingSuits: [...new Set(opposingSuits)], responseBid, overcallBid, advance, advanceBid, responderRebid, advanceKind,
    simpleRaise, oneLevelNewSuit, latest: parseSuitBid(latest)! };
}

//// Natural Suit Overcall -- Responses to Advancer's First Call
///
/// Model overcaller's second call only after a non-jump natural one- or two-level overcall of
/// an opposing one-level suit opening. Both players on the opening side must pass. The
/// initial advance is classified against the *actual* bidding space: a cuebid is artificial,
/// and a new suit is forcing here only when advancer had to bid at level two or three.
type SuitOvercallerAdvance = {
  opening: Suit;
  suit: Suit;
  level: 1 | 2;
  advance: Call;
  advanceKind: 'simpleRaise' | 'weakJumpRaise' | 'supportCuebid' |
    'nonforcingNewSuit' | 'forcingNewSuit' | 'oneNt' | 'twoNt' | 'threeNt';
  advanceSuit: Suit | null;
  advanceBid: NonNullable<ReturnType<typeof parseSuitBid>>;
};

/// The shared bid selector below keeps one physical-auction definition for each continuation.
/// Each treatment retains a separate BidRule and user-facing meaning; boundaries apply only
/// when none of the selected descriptive actions can be recommended.
export function naturalSuitOvercallerRebidApplies (
    call: Call, context: RuleEvalContext, treatment: NaturalSuitRebidTreatment): AppliesWhenResult {
  const info = getSuitOvercallerAdvance(context);
  if (info === null) return { success: false, telemetryLines: [
    'FAIL: requires a natural non-jump suit overcall, modeled advance, and opposing Passes.',
  ] };
  const hcp = context.handFacts.hcp;
  const ownLength = context.handFacts.lengths[info.suit];
  const other = info.advanceSuit;
  const support = other === null ? 0 : context.handFacts.lengths[other];
  const cheapest = (suit: Suit): Call | null =>
    cheapestBidInStrainAfter(info.advanceBid, suit);
  const major = info.suit === 'H' || info.suit === 'S';
  const stopped = hasBasicSuitStopper(context, info.opening);
  const balanced = context.handFacts.balancedOrSemiBalanced;
  const bid = parseSuitBid(call);
  const secondSuit = treatment === 'new-second-suit' && bid !== null && bid.strain !== 'NT' ?
    bid.strain as Suit : null;
  const secondSuitLength = secondSuit === null ? 0 : context.handFacts.lengths[secondSuit];
  // These requirements are recorded from the same tests that qualify the call. They
  // let explanations discuss the actual threshold without maintaining another rule table.
  let minHcp: number | undefined;
  let maxHcp: number | undefined;
  let minOvercallLength: number | undefined;
  let minSupport: number | undefined;
  let minSecondSuitLength: number | undefined;
  let success = false;
  switch (treatment) {
    case 'raise-pass':
      if (info.advanceKind === 'simpleRaise' && major) {
        maxHcp = info.level === 1 ? 13 : 15;
      } else if (info.advanceKind === 'weakJumpRaise') {
        maxHcp = 15;
      }
      success = (info.advanceKind === 'simpleRaise' &&
                   (hcp <= (info.level === 1 ? 13 : 15) || ! major)) ||
        (info.advanceKind === 'weakJumpRaise' && hcp <= 15);
      success = success && call === 'Pass';
      break;
    case 'raise-invite':
      minHcp = 14;
      maxHcp = 15;
      minOvercallLength = 5;
      success = info.advanceKind === 'simpleRaise' && info.level === 1 && major &&
        hcp >= minHcp && hcp <= maxHcp && ownLength >= minOvercallLength &&
        call === cheapest(info.suit);
      break;
    case 'raise-game':
      minHcp = 16;
      minOvercallLength = 6;
      success = info.advanceKind === 'simpleRaise' && major &&
        ownLength >= minOvercallLength && hcp >= minHcp && call === `4${info.suit}`;
      break;
    case 'cue-return':
      if (major) maxHcp = info.level === 1 ? 13 : 15;
      success = info.advanceKind === 'supportCuebid' &&
        (hcp <= (info.level === 1 ? 13 : 15) || ! major) &&
        call === cheapest(info.suit);
      break;
    case 'cue-invite':
      minHcp = 14;
      maxHcp = 15;
      success = info.advanceKind === 'supportCuebid' && info.level === 1 && major &&
        hcp >= minHcp && hcp <= maxHcp && call === `3${info.suit}` &&
        cheapest(info.suit) === `2${info.suit}`;
      break;
    case 'cue-game':
      minHcp = 16;
      // Advancer's limit-or-better support cuebid establishes a major fit.
      minOvercallLength = 5;
      success = info.advanceKind === 'supportCuebid' && major &&
        ownLength >= minOvercallLength && hcp >= minHcp && call === `4${info.suit}`;
      break;
    case 'new-pass':
      maxHcp = 12;
      success = info.advanceKind === 'nonforcingNewSuit' && hcp <= maxHcp && call === 'Pass';
      break;
    case 'new-support':
      minSupport = 3;
      if (info.advanceKind === 'nonforcingNewSuit') minHcp = 13;
      success = (info.advanceKind === 'nonforcingNewSuit' && hcp >= 13 ||
                 info.advanceKind === 'forcingNewSuit') && support >= minSupport &&
        other !== null && call === cheapest(other) &&
        (other === 'H' || other === 'S' ||
         parseSuitBid(call)?.level !== undefined && parseSuitBid(call)!.level <= 3);
      break;
    case 'new-repeat':
      minOvercallLength = 6;
      if (info.advanceKind === 'nonforcingNewSuit') minHcp = 14;
      success = (info.advanceKind === 'forcingNewSuit' ||
                 info.advanceKind === 'nonforcingNewSuit' && hcp >= 14) &&
        support < 3 && ownLength >= minOvercallLength && call === cheapest(info.suit);
      break;
    case 'new-nt':
      if (call === '2NT') { minHcp = 13; maxHcp = 15; }
      if (call === '3NT') minHcp = 16;
      success = info.advanceKind === 'forcingNewSuit' && support < 3 &&
        ownLength < 6 && balanced && stopped &&
        ((call === '2NT' && minHcp !== undefined && maxHcp !== undefined &&
          hcp >= minHcp && hcp <= maxHcp &&
          cheapestBidInStrainAfter(info.advanceBid, 'NT') === '2NT') ||
         (call === '3NT' && minHcp !== undefined && hcp >= minHcp &&
          (cheapestBidInStrainAfter(info.advanceBid, 'NT') === '2NT' ||
           cheapestBidInStrainAfter(info.advanceBid, 'NT') === '3NT')));
      break;
    case 'new-second-suit': {
      minHcp = 15;
      const requiredSecondSuitLength = 5;
      minSecondSuitLength = requiredSecondSuitLength;
      success = info.advanceKind === 'forcingNewSuit' && support < 3 && ownLength < 6 &&
        hcp >= minHcp && SUITS.some((suit) => suit !== info.suit && suit !== info.opening &&
          suit !== other && context.handFacts.lengths[suit] >= requiredSecondSuitLength &&
          call === cheapest(suit) && (parseSuitBid(call)?.level ?? 8) <= 3);
      break;
    }
    case 'nt-pass':
      if (info.advanceKind === 'oneNt') maxHcp = 14;
      if (info.advanceKind === 'twoNt') maxHcp = info.level === 1 ? 13 : 14;
      success = call === 'Pass' && (info.advanceKind === 'threeNt' ||
        info.advanceKind === 'oneNt' && hcp <= 14 ||
        info.advanceKind === 'twoNt' && hcp <= (info.level === 1 ? 13 : 14));
      break;
    case 'nt-invite':
      minHcp = 15;
      maxHcp = 16;
      success = info.advanceKind === 'oneNt' && hcp >= minHcp && hcp <= maxHcp &&
        call === '2NT';
      break;
    case 'nt-game':
      if (info.advanceKind === 'oneNt') minHcp = 17;
      if (info.advanceKind === 'twoNt') minHcp = info.level === 1 ? 14 : 15;
      success = ((info.advanceKind === 'oneNt' && hcp >= 17) ||
        (info.advanceKind === 'twoNt' && hcp >= (info.level === 1 ? 14 : 15))) &&
        call === '3NT';
      break;
  }
  // Give only the failed requirement for the student's actual attempted call.
  // A mismatched auction context or unrelated rule is not a rejection explanation.
  // Partner's natural NT advance promises balance and the earlier opposing stoppers.
  const ntProtection = (treatment === 'nt-invite' && info.advanceKind === 'oneNt' && call === '2NT' ||
    treatment === 'nt-game' && (info.advanceKind === 'oneNt' || info.advanceKind === 'twoNt') && call === '3NT') ?
    evaluateNtProtection(context, [info.opening], info.suit) : undefined;
  if (ntProtection !== undefined) success = success && ntProtection.passed;
  let rejection: 'strength' | 'overcallLength' | 'support' | 'preferSupport' |
    'preferRepeat' | 'balanced' | 'stopper' | 'secondSuitLength' | 'forcingPass' |
    undefined;
  if (! success) {
    const forced = info.advanceKind === 'supportCuebid' ||
      info.advanceKind === 'forcingNewSuit';
    const attempted = treatment === 'raise-pass' && call === 'Pass' &&
      (info.advanceKind === 'simpleRaise' || info.advanceKind === 'weakJumpRaise') ||
      treatment === 'raise-invite' && info.advanceKind === 'simpleRaise' &&
        info.level === 1 && major && call === cheapest(info.suit) ||
      treatment === 'raise-game' && info.advanceKind === 'simpleRaise' &&
        major && call === `4${info.suit}` ||
      treatment === 'cue-return' && info.advanceKind === 'supportCuebid' &&
        call === cheapest(info.suit) ||
      treatment === 'cue-invite' && info.advanceKind === 'supportCuebid' &&
        major && call === `3${info.suit}` && cheapest(info.suit) === `2${info.suit}` ||
      treatment === 'cue-game' && info.advanceKind === 'supportCuebid' &&
        major && call === `4${info.suit}` ||
      treatment === 'new-pass' && info.advanceKind === 'nonforcingNewSuit' && call === 'Pass' ||
      treatment === 'new-support' && other !== null &&
        (info.advanceKind === 'nonforcingNewSuit' || info.advanceKind === 'forcingNewSuit') &&
        call === cheapest(other) ||
      treatment === 'new-repeat' &&
        (info.advanceKind === 'nonforcingNewSuit' || info.advanceKind === 'forcingNewSuit') &&
        call === cheapest(info.suit) ||
      treatment === 'new-nt' && info.advanceKind === 'forcingNewSuit' &&
        (call === '2NT' || call === '3NT') ||
      treatment === 'new-second-suit' && info.advanceKind === 'forcingNewSuit' &&
        secondSuit !== null && secondSuit !== info.suit && secondSuit !== info.opening &&
        secondSuit !== other && call === cheapest(secondSuit) && (bid?.level ?? 8) <= 3 ||
      treatment === 'nt-pass' && call === 'Pass' &&
        (info.advanceKind === 'oneNt' || info.advanceKind === 'twoNt') ||
      treatment === 'nt-invite' && info.advanceKind === 'oneNt' && call === '2NT' ||
      treatment === 'nt-game' &&
        (info.advanceKind === 'oneNt' || info.advanceKind === 'twoNt') && call === '3NT';
    if (call === 'Pass' && forced && treatment === 'new-pass') {
      rejection = 'forcingPass';
    } else if (attempted) {
      if (minHcp !== undefined && hcp < minHcp ||
          maxHcp !== undefined && hcp > maxHcp) {
        rejection = 'strength';
      } else if (minSupport !== undefined && support < minSupport) {
        rejection = 'support';
      } else if (minOvercallLength !== undefined && ownLength < minOvercallLength) {
        rejection = 'overcallLength';
      } else if ((treatment === 'new-repeat' || treatment === 'new-nt' ||
                  treatment === 'new-second-suit') && support >= 3) {
        rejection = 'preferSupport';
      } else if ((treatment === 'new-nt' || treatment === 'new-second-suit') && ownLength >= 6) {
        rejection = 'preferRepeat';
      } else if (treatment === 'new-nt' && ! balanced) {
        rejection = 'balanced';
      } else if (treatment === 'new-nt' && ! stopped) {
        rejection = 'stopper';
      } else if (minSecondSuitLength !== undefined && secondSuitLength < minSecondSuitLength) {
        rejection = 'secondSuitLength';
      }
    }
  }
  return {
    success,
    telemetryLines: [success ?
      `PASS: selected ${treatment} continuation after advancer's ${info.advanceKind}.` :
      `FAIL: ${treatment} does not qualify with ${hcp} HCP and ${ownLength} ${info.suit}.`],
    callEvidence: { ...(ntProtection === undefined ? {} : { ntProtection }),
      naturalSuitOvercallerRebid: {
      treatment, advanceKind: info.advanceKind, overcallSuit: info.suit, overcallLevel: info.level,
      advanceSuit: other, openingSuit: info.opening, hcp, overcallLength: ownLength, support,
      balanced, openerStopper: stopped, secondSuit, secondSuitLength,
      minHcp, maxHcp, minOvercallLength, minSupport, minSecondSuitLength, rejection,
    } },
  };
}

export function naturalSuitOvercallerRebidBoundaryApplies (
    context: RuleEvalContext, kind: 'supportCuebid' | 'forcingNewSuit' | 'nonforcing'):
    AppliesWhenResult {
  const info = getSuitOvercallerAdvance(context);
  const success = info !== null && (kind === 'nonforcing' ?
    ['simpleRaise', 'weakJumpRaise', 'nonforcingNewSuit', 'oneNt', 'twoNt']
      .includes(info.advanceKind) : info.advanceKind === kind);
  return { success, telemetryLines: [success ?
    `No selected ${kind} continuation; further judgment is outside this modeled branch.` :
    `No ${kind} boundary in this natural suit-overcall auction.`] };
}

function getSuitOvercallerAdvance (context: AuctionEvalContext): SuitOvercallerAdvance | null {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || info === null ||
      context.auction.length !== info.index + 5 ||
      context.auction[info.index + 2] !== 'Pass' ||
      context.auction[info.index + 4] !== 'Pass') return null;
  const openingBid = parseSuitBid(info.call);
  const overcallCall = context.auction[info.index + 1] ?? 'Pass';
  const overcall = parseSuitBid(overcallCall);
  const advance = context.auction[info.index + 3] ?? 'Pass';
  const advanceBid = parseSuitBid(advance);
  if (openingBid === null || openingBid.level !== 1 || openingBid.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' ||
      (overcall.level !== 1 && overcall.level !== 2) ||
      cheapestBidInStrainAfter(openingBid, overcall.strain) !== overcallCall ||
      advanceBid === null) return null;
  const opening = openingBid.strain as Suit;
  const suit = overcall.strain as Suit;
  const level = overcall.level as 1 | 2;
  let advanceKind: SuitOvercallerAdvance['advanceKind'] | null = null;
  let advanceSuit: Suit | null = null;
  if (advanceBid.strain === 'NT') {
    if (advance === '1NT' && level === 1) advanceKind = 'oneNt';
    if (advance === '2NT') advanceKind = 'twoNt';
    if (advance === '3NT') advanceKind = 'threeNt';
  } else if (advanceBid.strain === suit) {
    if (advanceBid.level === level + 1) advanceKind = 'simpleRaise';
    if (level === 1 && advanceBid.level === 3) advanceKind = 'weakJumpRaise';
  } else if (advanceBid.strain === opening &&
             cheapestBidInStrainAfter(overcall, opening) === advance) {
    advanceKind = 'supportCuebid';
  } else if (advanceBid.strain !== opening && advanceBid.strain !== suit &&
             cheapestBidInStrainAfter(overcall, advanceBid.strain) === advance) {
    advanceKind = advanceBid.level === 1 && level === 1 ?
      'nonforcingNewSuit' : 'forcingNewSuit';
    advanceSuit = advanceBid.strain as Suit;
  }
  return advanceKind === null ? null :
    { opening, suit, level, advance, advanceKind, advanceSuit, advanceBid };
}

///
//// Natural suit overcall -- Advancer after responder acts
///
/// A second competitive context, separate from the responder-Pass family above. Distinguish
/// responder's simple raise, natural new suit/NT, and negative Double. Advancer's cuebid
/// shows support, while a responsive Double requests a choice of unbid suits.
type ContestedSuitAdvance = {
  opening: Suit;
  suit: Suit;
  level: 1 | 2;
  responderKind: 'raise' | 'natural' | 'negativeDouble';
  responderSuit: Suit | null;
  advanceKind: 'simpleRaise' | 'weakJumpRaise' | 'supportCuebid' |
    'nonforcingNewSuit' | 'forcingNewSuit' | 'responsiveDouble' |
    'oneNt' | 'twoNt' | 'threeNt' | 'strengthRedouble';
  advanceSuit: Suit | null;
  lastBid: NonNullable<ReturnType<typeof parseSuitBid>>;
};

type ContestedSuitTreatment = 'raise-pass' | 'raise-invite' | 'raise-game' |
  'cue-return' | 'cue-game' | 'new-pass' | 'new-support' | 'new-repeat' |
  'new-nt' | 'new-second-suit' | 'responsive-suit' | 'responsive-repeat' |
  'nt-pass' | 'nt-invite' | 'nt-game';

export function contestedSuitOvercallerRebidApplies (
    call: Call, context: RuleEvalContext, treatment: ContestedSuitTreatment): AppliesWhenResult {
  const info = getContestedSuitAdvance(context);
  if (info === null || context.auction[context.auction.length - 1] !== 'Pass') {
    return { success: false, telemetryLines: [
      'FAIL: requires a modeled competitive advance followed by opener Pass.',
    ] };
  }
  const hcp = context.handFacts.hcp;
  const ownLength = context.handFacts.lengths[info.suit];
  const support = info.advanceSuit === null ? 0 : context.handFacts.lengths[info.advanceSuit];
  const cheapest = (suit: Suit | 'NT'): Call | null => cheapestBidInStrainAfter(info.lastBid, suit);
  const major = info.suit === 'H' || info.suit === 'S';
  const game = `4${info.suit}`;
  const stopped = hasBasicSuitStopper(context, info.opening) &&
    (info.responderSuit === null || hasBasicSuitStopper(context, info.responderSuit));
  const secondSuit = treatment === 'new-second-suit' &&
    parseSuitBid(call)?.strain !== 'NT' && parseSuitBid(call) !== null ?
    parseSuitBid(call)!.strain as Suit : null;
  const secondSuitLength = secondSuit === null ? 0 : context.handFacts.lengths[secondSuit];
  const unbid = SUITS.filter((suit) => suit !== info.opening && suit !== info.suit);
  const eligibleResponsiveSuits = unbid.filter((suit) => context.handFacts.lengths[suit] >= 4);
  const preferredResponsiveCall = eligibleResponsiveSuits.map((suit) => cheapest(suit))
    .filter((bid): bid is Call => bid !== null)
    .sort((a, b) => {
      const first = parseSuitBid(a)!;
      const second = parseSuitBid(b)!;
      return first.level - second.level || SUITS.indexOf(second.strain as Suit) -
        SUITS.indexOf(first.strain as Suit);
    })[0] ?? null;
  let minHcp: number | undefined;
  let maxHcp: number | undefined;
  let minOvercallLength: number | undefined;
  let minSupport: number | undefined;
  let minSecondSuitLength: number | undefined;
  let success = false;
  switch (treatment) {
    case 'raise-pass':
      success = call === 'Pass' && (info.advanceKind === 'simpleRaise' &&
        (hcp <= (info.level === 1 ? 13 : 15) || ! major) ||
        info.advanceKind === 'weakJumpRaise' && hcp <= 15);
      break;
    case 'raise-invite':
      minHcp = 14; maxHcp = 15; minOvercallLength = 5;
      success = info.advanceKind === 'simpleRaise' && info.level === 1 && major &&
        hcp >= 14 && hcp <= 15 && ownLength >= 5 &&
        cheapest(info.suit) === `3${info.suit}` && call === `3${info.suit}`;
      break;
    case 'raise-game':
      minHcp = 16; minOvercallLength = 6;
      success = info.advanceKind === 'simpleRaise' && major && ownLength >= 6 &&
        hcp >= 16 && call === game && cheapest(info.suit) !== null &&
        (parseSuitBid(cheapest(info.suit)!)?.level ?? 8) <= 4;
      break;
    case 'cue-return':
      success = info.advanceKind === 'supportCuebid' &&
        (hcp <= (info.level === 1 ? 13 : 15) || ! major ||
         hcp <= 15 && (parseSuitBid(cheapest(info.suit)!)?.level ?? 8) >= 3) &&
        call === cheapest(info.suit);
      break;
    case 'cue-game':
      minHcp = 16; minOvercallLength = 5;
      success = info.advanceKind === 'supportCuebid' && major && ownLength >= 5 &&
        hcp >= 16 && call === game && (parseSuitBid(cheapest(info.suit)!)?.level ?? 8) <= 4;
      break;
    case 'new-pass':
      success = info.advanceKind === 'nonforcingNewSuit' && hcp <= 12 && call === 'Pass';
      break;
    case 'new-support':
      minSupport = 3;
      if (info.advanceKind === 'nonforcingNewSuit') minHcp = 13;
      success = (info.advanceKind === 'forcingNewSuit' ||
        info.advanceKind === 'nonforcingNewSuit' && hcp >= 13) &&
        info.advanceSuit !== null && support >= 3 &&
        call === cheapest(info.advanceSuit) &&
        (info.advanceSuit === 'H' || info.advanceSuit === 'S' ||
         (parseSuitBid(call)?.level ?? 8) <= 3);
      break;
    case 'new-repeat':
      minOvercallLength = 6;
      if (info.advanceKind === 'nonforcingNewSuit') minHcp = 14;
      success = (info.advanceKind === 'forcingNewSuit' ||
        info.advanceKind === 'nonforcingNewSuit' && hcp >= 14) &&
        support < 3 && ownLength >= 6 && call === cheapest(info.suit);
      break;
    case 'new-nt':
      if (call === '2NT') { minHcp = 13; maxHcp = 15; }
      if (call === '3NT') minHcp = 16;
      success = info.advanceKind === 'forcingNewSuit' && support < 3 &&
        ownLength < 6 && context.handFacts.balancedOrSemiBalanced && stopped &&
        ((call === '2NT' && hcp >= 13 && hcp <= 15 && cheapest('NT') === '2NT') ||
         (call === '3NT' && hcp >= 16 &&
          (cheapest('NT') === '2NT' || cheapest('NT') === '3NT')));
      break;
    case 'new-second-suit':
      minHcp = 15; minSecondSuitLength = 5;
      success = info.advanceKind === 'forcingNewSuit' && support < 3 &&
        ownLength < 6 && hcp >= 15 && SUITS.some((suit) =>
          suit !== info.opening && suit !== info.suit &&
          suit !== info.advanceSuit && suit !== info.responderSuit &&
          context.handFacts.lengths[suit] >= 5 && call === cheapest(suit) &&
          (parseSuitBid(call)?.level ?? 8) <= 3);
      break;
    case 'responsive-suit':
      success = info.advanceKind === 'responsiveDouble' && preferredResponsiveCall !== null &&
        call === preferredResponsiveCall;
      break;
    case 'responsive-repeat':
      success = info.advanceKind === 'responsiveDouble' && ownLength >= 6 &&
        ! SUITS.some((suit) => suit !== info.opening && suit !== info.suit &&
          context.handFacts.lengths[suit] >= 4) && call === cheapest(info.suit);
      break;
    case 'nt-pass':
      success = call === 'Pass' && (info.advanceKind === 'threeNt' ||
        info.advanceKind === 'oneNt' && hcp <= 14 ||
        info.advanceKind === 'twoNt' && hcp <= (info.level === 1 ? 13 : 14));
      break;
    case 'nt-invite':
      minHcp = 15; maxHcp = 16;
      success = info.advanceKind === 'oneNt' && hcp >= 15 && hcp <= 16 &&
        call === '2NT' && cheapest('NT') === '2NT';
      break;
    case 'nt-game':
      minHcp = info.advanceKind === 'oneNt' ? 17 : info.level === 1 ? 14 : 15;
      success = call === '3NT' && ((info.advanceKind === 'oneNt' && hcp >= 17) ||
        (info.advanceKind === 'twoNt' && hcp >= (info.level === 1 ? 14 : 15)));
      break;
  }
  // Only diagnose attempted calls in the appropriate auction. Other bidding choices
  // may be judgment calls; absence of a qualifying rule is not proof they are wrong.
  // Partner's natural NT advance promises balance and the earlier opposing stoppers.
  const ntProtection = (treatment === 'nt-invite' && info.advanceKind === 'oneNt' && call === '2NT' ||
    treatment === 'nt-game' && (info.advanceKind === 'oneNt' || info.advanceKind === 'twoNt') && call === '3NT') ?
    evaluateNtProtection(context, [info.opening, ...(info.responderSuit === null ? [] : [info.responderSuit])], info.suit) : undefined;
  if (ntProtection !== undefined) success = success && ntProtection.passed;
  let rejection: 'strength' | 'support' | 'length' | 'balanced' | 'stopper' |
    'preferFit' | 'preferRepeat' | 'upLine' | undefined;
  if (!success) {
    const cueGameAttempt = treatment === 'cue-game' && info.advanceKind === 'supportCuebid' &&
      major && call === game;
    const simpleGameAttempt = treatment === 'raise-game' && info.advanceKind === 'simpleRaise' &&
      major && call === game;
    if (cueGameAttempt || simpleGameAttempt) {
      rejection = hcp < 16 ? 'strength' : ownLength < (cueGameAttempt ? 5 : 6) ? 'length' : undefined;
    } else if (treatment === 'raise-invite' && info.advanceKind === 'simpleRaise' &&
               call === `3${info.suit}` && major && info.level === 1) {
      rejection = hcp < 14 || hcp > 15 ? 'strength' : ownLength < 5 ? 'length' : undefined;
    } else if (treatment === 'new-support' && info.advanceSuit !== null &&
               call === cheapest(info.advanceSuit) &&
               ['forcingNewSuit', 'nonforcingNewSuit'].includes(info.advanceKind)) {
      rejection = support < 3 ? 'support' : hcp < (minHcp ?? 0) ? 'strength' : undefined;
    } else if (treatment === 'new-repeat' && call === cheapest(info.suit) &&
               ['forcingNewSuit', 'nonforcingNewSuit'].includes(info.advanceKind)) {
      rejection = support >= 3 ? 'preferFit' : ownLength < 6 ? 'length' :
        hcp < (minHcp ?? 0) ? 'strength' : undefined;
    } else if ((treatment === 'new-nt' || treatment === 'new-second-suit') &&
               info.advanceKind === 'forcingNewSuit' &&
               (treatment === 'new-nt' ? call === '2NT' || call === '3NT' :
                secondSuit !== null && call === cheapest(secondSuit))) {
      rejection = support >= 3 ? 'preferFit' : ownLength >= 6 ? 'preferRepeat' :
        treatment === 'new-nt' ?
          !context.handFacts.balancedOrSemiBalanced ? 'balanced' : !stopped ? 'stopper' :
          hcp < (minHcp ?? 0) || hcp > (maxHcp ?? Infinity) ? 'strength' : undefined :
          secondSuitLength < 5 ? 'length' : hcp < 15 ? 'strength' : undefined;
    } else if (treatment === 'responsive-suit' && info.advanceKind === 'responsiveDouble' &&
               parseSuitBid(call)?.strain !== 'NT' && parseSuitBid(call) !== null &&
               unbid.includes(parseSuitBid(call)!.strain as Suit)) {
      const bidSuit = parseSuitBid(call)!.strain as Suit;
      rejection = context.handFacts.lengths[bidSuit] < 4 ? 'length' :
        preferredResponsiveCall !== null && call !== preferredResponsiveCall ? 'upLine' : undefined;
    } else if (treatment === 'nt-invite' && info.advanceKind === 'oneNt' && call === '2NT') {
      rejection = hcp < 15 || hcp > 16 ? 'strength' : undefined;
    } else if (treatment === 'nt-game' && call === '3NT' &&
               (info.advanceKind === 'oneNt' || info.advanceKind === 'twoNt')) {
      rejection = hcp < (info.advanceKind === 'oneNt' ? 17 : info.level === 1 ? 14 : 15) ?
        'strength' : undefined;
    }
  }
  return { success, telemetryLines: [success ?
    `PASS: selected ${treatment} after responder's ${info.responderKind} and advancer's ${info.advanceKind}.` :
    `FAIL: ${treatment} is not supported with ${hcp} HCP in this auction.`],
    callEvidence: { ...(ntProtection === undefined ? {} : { ntProtection }),
      contestedSuitOvercallerRebid: {
      treatment, responderKind: info.responderKind, advanceKind: info.advanceKind,
      overcallSuit: info.suit, openingSuit: info.opening, responderSuit: info.responderSuit,
      overcallLevel: info.level, advanceSuit: info.advanceSuit,
      hcp, overcallLength: ownLength, support, balanced: context.handFacts.balancedOrSemiBalanced,
      stopped, stoppedSuits: [info.opening, ...(info.responderSuit === null ? [] : [info.responderSuit])]
        .filter((suit, index, suits) => suits.indexOf(suit) === index)
        .map((suit) => ({ suit, stopped: hasBasicSuitStopper(context, suit) })),
      secondSuit, secondSuitLength, preferredResponsiveCall,
      selectedSuitLength: parseSuitBid(call)?.strain !== 'NT' && parseSuitBid(call) !== null ?
        context.handFacts.lengths[parseSuitBid(call)!.strain as Suit] : 0,
      minHcp, maxHcp, minOvercallLength, minSupport, minSecondSuitLength, rejection,
    } },
  };
}

export function contestedSuitOvercallerBoundaryApplies (
    context: RuleEvalContext, kind: 'forcing' | 'redouble' | 'nonforcing' | 'furtherCompetition'):
    AppliesWhenResult {
  const info = getContestedSuitAdvance(context);
  const finalPass = context.auction[context.auction.length - 1] === 'Pass';
  const success = info !== null && (kind === 'furtherCompetition' ? ! finalPass : finalPass &&
    (kind === 'forcing' ? ['supportCuebid', 'forcingNewSuit', 'responsiveDouble']
      .includes(info.advanceKind) : kind === 'redouble' ?
      info.advanceKind === 'strengthRedouble' :
      ['simpleRaise', 'weakJumpRaise', 'nonforcingNewSuit', 'oneNt', 'twoNt']
        .includes(info.advanceKind)));
  return { success, telemetryLines: [success ?
    `Further ${kind} decisions are not reliably determined by the selected competitive rules.` :
    'Not a selected competitive overcaller judgment boundary.'] };
}

function getContestedSuitAdvance (context: AuctionEvalContext): ContestedSuitAdvance | null {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || info === null ||
      context.auction.length !== info.index + 5) return null;
  const openingBid = parseSuitBid(info.call);
  const overcallCall = context.auction[info.index + 1] ?? 'Pass';
  const overcall = parseSuitBid(overcallCall);
  if (openingBid === null || openingBid.level !== 1 || openingBid.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' ||
      (overcall.level !== 1 && overcall.level !== 2) ||
      cheapestBidInStrainAfter(openingBid, overcall.strain) !== overcallCall) return null;
  const responderCall = context.auction[info.index + 2] ?? 'Pass';
  const responderBid = parseSuitBid(responderCall);
  const opening = openingBid.strain as Suit;
  const suit = overcall.strain as Suit;
  const level = overcall.level as 1 | 2;
  let responderKind: ContestedSuitAdvance['responderKind'];
  let responderSuit: Suit | null = null;
  if (responderCall === 'Double') {
    responderKind = 'negativeDouble';
  } else if (responderBid !== null && responderBid.strain === opening &&
             cheapestBidInStrainAfter(overcall, opening) === responderCall) {
    responderKind = 'raise';
  } else if (responderBid !== null && (responderBid.strain === 'NT' ||
             responderBid.strain !== suit && responderBid.strain !== opening) &&
             (responderBid.strain === 'NT' ||
              cheapestBidInStrainAfter(overcall, responderBid.strain) === responderCall)) {
    responderKind = 'natural';
    responderSuit = responderBid.strain === 'NT' ? null : responderBid.strain as Suit;
  } else return null;
  const advanceCall = context.auction[info.index + 3] ?? 'Pass';
  const lastBid = responderBid ?? overcall;
  const advanceBid = parseSuitBid(advanceCall);
  let advanceKind: ContestedSuitAdvance['advanceKind'] | null = null;
  let advanceSuit: Suit | null = null;
  if (advanceBid !== null && advanceBid.strain === suit) {
    const cheapest = cheapestBidInStrainAfter(lastBid, suit);
    const cheapestParsed = cheapest === null ? null : parseSuitBid(cheapest);
    if (advanceCall === cheapest) advanceKind = 'simpleRaise';
    if (level === 1 && cheapestParsed !== null &&
        advanceBid.level === cheapestParsed.level + 1) advanceKind = 'weakJumpRaise';
  } else if (advanceBid !== null && advanceBid.strain === opening &&
             advanceCall === cheapestBidInStrainAfter(lastBid, opening)) {
    advanceKind = 'supportCuebid';
  } else if (advanceBid !== null && advanceBid.strain === 'NT') {
    if (advanceCall === '1NT') advanceKind = 'oneNt';
    if (advanceCall === '2NT') advanceKind = 'twoNt';
    if (advanceCall === '3NT') advanceKind = 'threeNt';
  } else if (advanceBid !== null && advanceBid.strain !== opening &&
             advanceBid.strain !== suit && advanceBid.strain !== responderSuit &&
             advanceCall === cheapestBidInStrainAfter(lastBid, advanceBid.strain)) {
    advanceKind = advanceBid.level === 1 ? 'nonforcingNewSuit' : 'forcingNewSuit';
    advanceSuit = advanceBid.strain as Suit;
  } else if (advanceCall === 'Double' && responderKind === 'raise') {
    advanceKind = 'responsiveDouble';
  } else if (advanceCall === 'Redouble' && responderKind === 'negativeDouble') {
    advanceKind = 'strengthRedouble';
  }
  if (advanceKind === null) return null;
  return { opening, suit, level, responderKind, responderSuit, advanceKind,
           advanceSuit, lastBid: advanceBid ?? lastBid };
}

///
//// Natural 1NT overcall -- Responder interferes naturally
///
/// These limited signoffs and invitations do not re-enable Stayman or transfers after
/// responder has introduced a natural suit.
export function contestedOneNtOvercallerRebidApplies (
    call: Call, context: RuleEvalContext, system: BiddingSystem,
    treatment: 'pass' | 'invite-accept' | 'invite-decline'): AppliesWhenResult {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || info === null ||
      context.auction.length !== info.index + 5 ||
      context.auction[info.index + 1] !== '1NT' ||
      context.auction[info.index + 4] !== 'Pass') {
    return { success: false, telemetryLines: [] };
  }
  const opening = parseSuitBid(info.call);
  const response = parseSuitBid(context.auction[info.index + 2] ?? 'Pass');
  const advance = context.auction[info.index + 3];
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      response === null || response.level !== 2 || response.strain === 'NT' ||
      response.strain === opening.strain ||
      cheapestBidInStrainAfter({ level: 1, strain: 'NT' }, response.strain) !==
        context.auction[info.index + 2] ||
      (advance !== 'Pass' && advance !== '2NT')) {
    return { success: false, telemetryLines: [] };
  }
  // The natural overcall still shows 15-18 HCP.  The selected 1NT response agreement
  // changes what advancer promises with 2NT, so the borderline acceptance strength shifts.
  // Passing when advancer also Passes is not an HCP-based invitation decision.
  const responseStrengthCutoffHcp = system.oneNtOpening === '15-17' ? 16 : 17;
  const hcp = context.handFacts.hcp;
  const success = treatment === 'pass' ? advance === 'Pass' && call === 'Pass' :
    treatment === 'invite-decline' ? advance === '2NT' && call === 'Pass' &&
      hcp <= responseStrengthCutoffHcp :
    advance === '2NT' && call === '3NT' && hcp >= responseStrengthCutoffHcp;
  return { success, telemetryLines: [success ?
    'PASS: limited natural continuation after interference over our 1NT overcall.' :
    'FAIL: no selected natural continuation after this interference.'],
    callEvidence: { ntOvercallerRebid: {
      kind: 'interfered', treatment, advance, hcp, cutoff: responseStrengthCutoffHcp,
      originalSuit: opening.strain as Suit, responderSuit: response.strain as Suit,
      // The selected invitation continuation is strength-based; it does not test a stopper.
    } },
  };
}

export function contestedOneNtOvercallerBoundaryApplies (context: RuleEvalContext):
    AppliesWhenResult {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  const opening = info === null ? null : parseSuitBid(info.call);
  const responder = info === null ? null : parseSuitBid(context.auction[info.index + 2] ?? 'Pass');
  const advance = info === null ? null : context.auction[info.index + 3];
  const success = context.stage === 'overcallerRebid' && info !== null &&
    context.auction.length === info.index + 5 && opening !== null &&
    opening.level === 1 && opening.strain !== 'NT' &&
    context.auction[info.index + 1] === '1NT' && responder !== null &&
    responder.level === 2 && responder.strain !== 'NT' &&
    (advance === 'Pass' || advance === '2NT');
  return { success, telemetryLines: [success ?
    'Additional competitive 1NT-overcall bidding needs partnership judgment.' :
    'Not a modeled natural 1NT competition.'] };
}

///
//// Natural 1NT Overcall -- Advancer's Systems-On Responses
///

/// A natural 1NT overcall after a one-level suit opening uses the same response agreements as
/// a 1NT opening. This is overcaller's first rebid, with the opening side having passed twice.
/// Do not let these conventions survive further competition or an opposing 1NT opening (DONT).

/// The compulsory Stayman answer is the same as for a 1NT opening: hearts first with both majors.
export function refineNaturalOneNtOvercallStayman (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  if (getNaturalOneNtOvercallAdvance(context) !== '2C') {
    return { calls: [], telemetryLines: [] };
  }
  const wanted: Call = context.handFacts.lengths.H >= 4 ? '2H' :
    context.handFacts.lengths.S >= 4 ? '2S' : '2D';
  return { calls: calls.filter((call) => call === wanted), telemetryLines: [],
    callEvidence: { overcallerStaymanReply: {
      heartsLength: context.handFacts.lengths.H,
      spadesLength: context.handFacts.lengths.S,
      selectedReply: wanted,
    } },
  };
}

/// Transfers are compulsory regardless of the overcaller's strength; superaccepts are not modeled.
export function refineNaturalOneNtOvercallJacoby (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const wanted: Call | null = advance === '2D' ? '2H' : advance === '2H' ? '2S' : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [] };
}

export function refineNaturalOneNtOvercallTexas (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const wanted: Call | null = advance === '4D' ? '4H' : advance === '4H' ? '4S' : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [] };
}

/// A direct natural 1NT overcall shows 15–18 HCP; its 2NT/4NT invitation boundary
/// follows advancer's selected opening-response agreement. The sandwich 1NT promises
/// 16–18 HCP and its 2NT invitation has a fixed 17-HCP boundary. Both choices qualify
/// at the applicable borderline.
export function naturalOneNtOvercallerInvitationApplies (
  _call: Call, context: RuleEvalContext, system: BiddingSystem,
  invitation: '2NT' | '4NT', accept: boolean): AppliesWhenResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  // The invitation boundary is distinct from the minimum HCP promised by the overcall.
  const sandwich = context.stage === 'sandwichOvercallerRebid';
  const invitationBorderlineHcp = sandwich || system.oneNtOpening === '16-18' ? 17 : 16;
  const hcp = context.handFacts.hcp;
  const strengthApplies = accept ? hcp >= invitationBorderlineHcp :
    hcp <= invitationBorderlineHcp;
  const success = advance === invitation && strengthApplies;
  return { success, telemetryLines: [success ?
    `PASS: ${hcp} HCP permits ${accept ? 'accepting' : 'declining'} the ${invitation} invitation.` :
    `FAIL: ${invitation} ${accept ? 'acceptance' : 'decline'} does not qualify at ${hcp} HCP.`],
    callEvidence: { ntOvercallerRebid: { kind: 'invitation', treatment: accept ? 'accept' : 'decline',
      advance, hcp, cutoff: invitationBorderlineHcp, invitation,
      ...(sandwich ? { sandwich: true as const } : {}) } },
  };
}

/// A good six-card minor invitation is accepted only with a fitting top honor in that minor.
export function naturalOneNtOvercallerMinorInvitationApplies (
  _call: Call, context: RuleEvalContext, accept: boolean): AppliesWhenResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const minor: Suit | null = advance === '3C' ? 'C' : advance === '3D' ? 'D' : null;
  const topHonor = minor !== null && getCardsForSuit(context.hand, minor).some((card) =>
    card.rank === 'A' || card.rank === 'K' || card.rank === 'Q');
  const success = minor !== null && (accept ? topHonor : ! topHonor);
  return { success, telemetryLines: [success ?
    `PASS: ${accept ? 'accept' : 'decline'} 3${minor} with${topHonor ? '' : 'out'} a fitting A/K/Q.` :
    'FAIL: the natural minor invitation or required fitting-honor condition is absent.'],
    callEvidence: minor === null ? undefined : { ntOvercallerRebid: {
      kind: 'minor', treatment: accept ? 'accept' : 'decline', advance, minor, topHonor,
      hcp: context.handFacts.hcp,
    } },
  };
}

/// With natural 3M (Jacoby off), select 3NT on doubleton support or major game with 3+ support.
/// With Jacoby on, direct 3M shows slam interest; four of that major is the bounded next call.
export function naturalOneNtOvercallerThreeMajorApplies (
  call: Call, context: RuleEvalContext, system: BiddingSystem): AppliesWhenResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const suit: Suit | null = advance === '3H' ? 'H' : advance === '3S' ? 'S' : null;
  const support = suit === null ? 0 : context.handFacts.lengths[suit];
  const success = suit !== null && (system.jacobyTransfers
    ? call === `4${suit}` :
    (support === 2 && call === '3NT') || (support >= 3 && call === `4${suit}`));
  return { success, telemetryLines: [success ?
    `PASS: 3${suit} continuation with ${support}-card support.` :
    'FAIL: no matching selected three-major continuation.'],
    callEvidence: suit === null ? undefined : { ntOvercallerRebid: {
      kind: 'major', treatment: system.jacobyTransfers ? 'slam-interest' : 'natural',
      advance, hcp: context.handFacts.hcp, major: suit, support,
    } },
  };
}

/// Natural game placement after advancer's 3M, regardless of actual overcaller support.
export function naturalOneNtOvercallerThreeMajorPublicMeaning (calls: Call[],
    context: AuctionEvalContext, system: BiddingSystem): { calls: Call[] } {
  const advance = getNaturalOneNtOvercallAdvance(context);
  return { calls: advance !== '3H' && advance !== '3S' ? [] : calls.filter((call) =>
    call === `4${advance[1]}` || (!system.jacobyTransfers && call === '3NT')) };
}

export function naturalOneNtOvercallerSignoffApplies (
  _call: Call, context: RuleEvalContext, system: BiddingSystem): AppliesWhenResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const success = isNaturalOneNtOvercallerSignoff(advance, context, system);
  return { success, telemetryLines: [success ?
    `PASS: ${advance} is a natural signoff under these agreements.` :
    'FAIL: no matching natural signoff, or the call has an artificial meaning.'] };
}

/// Public replies have these meanings even when the actual overcaller lacks the required
/// hand. Keep the existing direct interpretation unchanged; these are reviewed sandwich replies.
export function naturalSandwichOneNtOvercallerPublicMeaning (calls: Call[],
    context: AuctionEvalContext, system: BiddingSystem,
    treatment: 'stayman' | '2NT' | 'minor' | 'signoff'): { calls: Call[] } {
  if (context.stage !== 'sandwichOvercallerRebid') return { calls: [] };
  const advance = getNaturalOneNtOvercallAdvance(context);
  const matches = treatment === 'stayman' ? advance === '2C' :
    treatment === '2NT' ? advance === '2NT' :
    treatment === 'minor' ? advance === '3C' || advance === '3D' :
    isNaturalOneNtOvercallerSignoff(advance, context, system);
  return { calls: matches ? calls : [] };
}

function isNaturalOneNtOvercallerSignoff (advance: Call | null, context: AuctionEvalContext,
    system: BiddingSystem): boolean {
  return advance === '3NT' ||
    (context.stage === 'overcallerRebid' && (advance === '6NT' || advance === '7NT')) ||
    (!system.jacobyTransfers && (advance === '2H' || advance === '2S')) ||
    (!system.texasTransfers && (advance === '4H' || advance === '4S'));
}

/// Gerber and forcing 5NT require further ace or slam responses outside the chosen depth.
export function naturalOneNtOvercallerSlamBoundaryApplies (
  context: RuleEvalContext): AppliesWhenResult {
  const advance = getNaturalOneNtOvercallAdvance(context);
  const success = advance === '4C' || advance === '5NT';
  return { success, telemetryLines: [success ?
    'This artificial slam continuation is outside the modeled response family.' :
    'No unsupported ace inquiry or forcing 5NT response in this auction.'] };
}
/// Return advancer's first call when both opponents Pass after the natural direct or sandwich 1NT.
function getNaturalOneNtOvercallAdvance (context: AuctionEvalContext): Call | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const bid = opening === null ? null : parseSuitBid(opening.call);
  if (opening === null || bid === null || bid.level !== 1 || bid.strain === 'NT') return null;
  // The auction-context matcher establishes the public natural sandwich 1NT meaning.
  if (context.stage === 'sandwichOvercallerRebid') {
    const i = opening.index;
    return context.auction.length === i + 7 && context.auction[i + 1] === 'Pass' &&
      context.auction[i + 3] === '1NT' && context.auction[i + 4] === 'Pass' &&
      context.auction[i + 6] === 'Pass' ? context.auction[i + 5] ?? null : null;
  }
  if (context.stage !== 'overcallerRebid' || context.auction.length !== opening.index + 5 ||
      context.auction[opening.index + 1] !== '1NT' ||
      context.auction[opening.index + 2] !== 'Pass' ||
      context.auction[opening.index + 4] !== 'Pass') {
    return null;
  }
  return context.auction[opening.index + 3] ?? null;
}

/// Stayman after the natural 2NT overcall uses ordinary 3D/3H/3S replies, showing hearts first
/// when the overcaller holds both four-card majors.
export function refineWeakTwoTwoNtStaymanReply (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  if (getWeakTwoTwoNtConventionCall(context) !== '3C') {
    return { calls: [], telemetryLines: [] };
  }
  const wanted: Call = context.handFacts.lengths.H >= 4 ? '3H'
    : context.handFacts.lengths.S >= 4 ? '3S' : '3D';
  return { calls: calls.filter((call) => call === wanted), telemetryLines: [],
    callEvidence: { overcallerStaymanReply: {
      heartsLength: context.handFacts.lengths.H,
      spadesLength: context.handFacts.lengths.S,
      selectedReply: wanted,
    } },
  };
}

/// Complete the basic 3D/3H Jacoby transfer after a natural 2NT overcall of a weak two.
export function refineWeakTwoTwoNtJacobyCompletion (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const response = getWeakTwoTwoNtConventionCall(context);
  const wanted: Call | null = response === '3D' ? '3H' : response === '3H' ? '3S' : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [] };
}

/// Complete the basic 4D/4H Texas transfer after a natural 2NT overcall of a weak two.
export function refineWeakTwoTwoNtTexasCompletion (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const response = getWeakTwoTwoNtConventionCall(context);
  const wanted: Call | null = response === '4D' ? '4H' : response === '4H' ? '4S' : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [] };
}

/// A natural game or partscore chosen by advancer is a signoff, not a Stayman,
/// Jacoby, or Texas request. Inspect the agreement so identical calls cannot be
/// treated as both artificial transfers and natural signoffs.
export function weakTwoTwoNtNaturalSignoffApplies (
    call: Call, context: RuleEvalContext, system: BiddingSystem): AppliesWhenResult {
  const advance = getWeakTwoTwoNtConventionCall(context);
  const natural = advance === '3NT' ||
    (! system.jacobyTransfers && (advance === '3H' || advance === '3S')) ||
    (! system.texasTransfers && (advance === '4H' || advance === '4S'));
  const success = call === 'Pass' && natural;
  return { success, telemetryLines: [success ?
    `PASS: ${advance} is a natural signoff after 2NT under these agreements.` :
    'FAIL: not a natural signoff, or advancer made a conventional request.'] };
}

/// getWeakTwoTwoNtConventionCall identifies advancer's call after partner's natural 2NT
/// overcall of a weak two, provided responder and opener both pass as expected.
function getWeakTwoTwoNtConventionCall (context: AuctionEvalContext): Call | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || opening === null ||
      ! ['2D', '2H', '2S'].includes(opening.call) ||
      context.auction.length !== opening.index + 5 ||
      context.auction[opening.index + 1] !== '2NT' ||
      context.auction[opening.index + 2] !== 'Pass' ||
      context.auction[opening.index + 4] !== 'Pass') {
    return null;
  }
  return context.auction[opening.index + 3] ?? null;
}

///
//// Selected Rebids after Defending a Weak Two
///

/// The opening side must pass twice. Keep these classifications separate from
/// one-level defenses: the opening level changes the meaning of economical advances.
type WeakTwoDefenseAdvance = {
  opening: Suit;
  defense: 'Double' | 'suit';
  overcallSuit: Suit | null;
  kind: 'minimumSuit' | 'jumpSuit' | 'cuebid' | 'twoNt' | 'threeNt' |
    'majorGame' | 'simpleRaise' | 'forcingNewSuit';
  advanceSuit: Suit | null;
  lastBid: NonNullable<ReturnType<typeof parseSuitBid>>;
};

/// Weak-two Double rebids distinguish the involuntary minimum suit response from
/// constructive jumps, natural notrump, and forcing cuebids. In particular an
/// 18+ HCP Double is never silently passed after a weak minimum advance.
type WeakTwoDoublerAction = 'minimum-pass' | 'jump-pass' | 'jump-game' | 'minimum-raise' |
  'nt-pass' | 'nt-game' | 'game-pass' | 'cue-suit' | 'cue-nt' |
  'strong-suit' | 'strong-nt';

export function weakTwoDoublerRebidApplies (
    call: Call, context: RuleEvalContext, action: WeakTwoDoublerAction): AppliesWhenResult {
  const info = getWeakTwoDefenseAdvance(context);
  if (info === null || info.defense !== 'Double') return { success: false, telemetryLines: [
    'FAIL: requires a weak-two takeout Double, supported advance, and opposing Passes.',
  ] };
  const hcp = context.handFacts.hcp;
  const ordinary = hcp < 18 && context.handFacts.totalPointsWShortage >= 13 &&
    SUITS.filter((suit) => suit !== info.opening).every((suit) =>
      context.handFacts.lengths[suit] >= 3);
  const strong = hcp >= 18;
  const suit = info.advanceSuit;
  const support = suit === null ? 0 : context.handFacts.lengths[suit];
  const cheapest = (strain: Suit | 'NT') => cheapestBidInStrainAfter(info.lastBid, strain);
  const suitRebid = suit === null ? null : cheapest(suit);
  const unbid = SUITS.filter((candidate) => candidate !== info.opening);
  const strongSuit = unbid.some((candidate) =>
    context.handFacts.lengths[candidate] >= 5 &&
    (context.handFacts.lengths[candidate] >= 6 || hasPreemptSuitQuality(context.hand, candidate)) &&
    cheapest(candidate) === call && (parseSuitBid(call)?.level ?? 8) <= 3);
  const stopper = hasBasicSuitStopper(context, info.opening);
  const gameMinHcp = 16;
  const strongMinHcp = 18;
  const strongThreeNtMinHcp = 21;
  const cueNtMinHcp = 14;
  const jumpGameMinSupport = 4;
  let success = false;
  if (ordinary || strong) switch (action) {
    case 'minimum-pass':
      success = ordinary && info.kind === 'minimumSuit' && call === 'Pass';
      break;
    case 'jump-pass':
      success = ordinary && info.kind === 'jumpSuit' && hcp <= 15 && call === 'Pass';
      break;
    case 'jump-game':
      success = info.kind === 'jumpSuit' && suit !== null && support >= jumpGameMinSupport &&
        (suit === 'H' || suit === 'S') && (strong || ordinary && hcp >= gameMinHcp) &&
        call === `4${suit}`;
      break;
    case 'minimum-raise':
      success = info.kind === 'minimumSuit' && strong && support >= jumpGameMinSupport &&
        (suit === 'H' || suit === 'S') && suitRebid === call &&
        (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'nt-pass':
      success = info.kind === 'twoNt' && ordinary && hcp <= 14 && call === 'Pass';
      break;
    case 'nt-game':
      success = info.kind === 'twoNt' && (strong || ordinary && hcp >= 15) &&
        call === '3NT';
      break;
    case 'game-pass':
      success = (info.kind === 'threeNt' || info.kind === 'majorGame') && call === 'Pass';
      break;
    case 'cue-suit':
      success = info.kind === 'cuebid' && unbid.some((candidate) =>
        context.handFacts.lengths[candidate] >= 4 && cheapest(candidate) === call &&
        (parseSuitBid(call)?.level ?? 8) <= 3);
      break;
    case 'cue-nt':
      success = info.kind === 'cuebid' && call === '3NT' &&
        context.handFacts.balancedOrSemiBalanced && stopper && hcp >= cueNtMinHcp;
      break;
    case 'strong-suit':
      success = strong && (info.kind === 'minimumSuit' || info.kind === 'jumpSuit') && strongSuit;
      break;
    case 'strong-nt':
      success = strong && (info.kind === 'minimumSuit' || info.kind === 'jumpSuit') &&
        context.handFacts.balanced && stopper &&
        ((call === '2NT' && hcp >= 18 && hcp <= 21 && cheapest('NT') === '2NT') ||
         (call === '3NT' && hcp >= strongThreeNtMinHcp && cheapest('NT') !== null &&
          (parseSuitBid(cheapest('NT')!)?.level ?? 8) <= 3));
      break;
  }
  const ntProtection = action === 'nt-game' && info.kind === 'twoNt' && call === '3NT' ?
    evaluateNtProtection(context, [info.opening], null) : undefined;
  if (ntProtection !== undefined) success = success && ntProtection.passed;
  let rejection: 'strength' | 'support' | 'shape' | 'stopper' | undefined;
  if (!success) {
    if (action === 'jump-game' && info.kind === 'jumpSuit' && suit !== null &&
        call === `4${suit}`) rejection = support < jumpGameMinSupport ? 'support' :
      !strong && hcp < gameMinHcp ? 'strength' : undefined;
    else if (action === 'minimum-raise' && info.kind === 'minimumSuit' &&
             call === suitRebid && suit !== null) rejection = support < jumpGameMinSupport ? 'support' :
      !strong ? 'strength' : undefined;
    else if (action === 'strong-suit' &&
             ['minimumSuit', 'jumpSuit'].includes(info.kind) && !strong && strongSuit)
      rejection = 'strength';
    else if (action === 'strong-nt' && ['minimumSuit', 'jumpSuit'].includes(info.kind) &&
             (call === '2NT' || call === '3NT')) rejection =
      !context.handFacts.balanced ? 'shape' : !stopper ? 'stopper' : 'strength';
    else if (action === 'cue-nt' && info.kind === 'cuebid' && call === '3NT') rejection =
      !context.handFacts.balancedOrSemiBalanced ? 'shape' : !stopper ? 'stopper' :
      hcp < cueNtMinHcp ? 'strength' : undefined;
  }
  return { success, telemetryLines: [success ?
    `PASS: ${action} after a ${ordinary ? 'support-oriented' : 'strong'} weak-two Double.` :
    `FAIL: ${action} does not fit this weak-two Double and advance.`],
    callEvidence: { ...(ntProtection === undefined ? {} : { ntProtection }),
      weakTwoDefenseRebid: {
      defense: 'Double', action, advanceKind: info.kind, openingSuit: info.opening,
      advanceSuit: suit, hcp, supportPoints: context.handFacts.totalPointsWShortage,
      support, ownLength: 0, ordinary, strong,
      balanced: context.handFacts.balanced, stopped: stopper,
      minHcp: action === 'jump-game' ? gameMinHcp :
        action === 'cue-nt' ? cueNtMinHcp :
        action === 'strong-nt' && call === '3NT' ? strongThreeNtMinHcp :
        ['minimum-raise', 'strong-suit', 'strong-nt'].includes(action) ? strongMinHcp : undefined,
      minSupport: action === 'jump-game' || action === 'minimum-raise'
        ? jumpGameMinSupport : undefined,
      rejection,
    } },
  };
}

/// The two-level overcall is natural and not forcing. A simple raise or 3NT may
/// be accepted, while a cuebid or a forcing new suit requires a real response.
type WeakTwoSuitAction = 'raise-pass' | 'raise-game' | 'nt-pass' | 'nt-game' |
  'game-pass' | 'cue-return' | 'cue-game' |
  'new-support' | 'new-repeat' | 'new-nt';

export function weakTwoSuitOvercallerRebidApplies (
    call: Call, context: RuleEvalContext, action: WeakTwoSuitAction): AppliesWhenResult {
  const info = getWeakTwoDefenseAdvance(context);
  if (info === null || info.defense !== 'suit' || info.overcallSuit === null) {
    return { success: false, telemetryLines: [
      'FAIL: requires a natural two-level overcall of a weak two and opposing Passes.',
    ] };
  }
  const ownSuit = info.overcallSuit;
  const ownLength = context.handFacts.lengths[ownSuit];
  const hcp = context.handFacts.hcp;
  const support = info.advanceSuit === null ? 0 : context.handFacts.lengths[info.advanceSuit];
  const cheapest = (suit: Suit | 'NT') => cheapestBidInStrainAfter(info.lastBid, suit);
  const gameMinHcp = 16;
  const ntMinHcp = 15;
  const gameMinLength = action === 'cue-game' ? 5 : 6;
  const newSupportMin = 3;
  let success = false;
  switch (action) {
    case 'raise-pass':
      success = info.kind === 'simpleRaise' && call === 'Pass' &&
        (hcp <= 15 || ownLength < 6);
      break;
    case 'raise-game':
      success = info.kind === 'simpleRaise' && hcp >= gameMinHcp &&
        ownLength >= gameMinLength &&
        (ownSuit === 'H' || ownSuit === 'S') && call === `4${ownSuit}`;
      break;
    case 'nt-pass':
      success = info.kind === 'twoNt' && hcp <= 14 && call === 'Pass';
      break;
    case 'nt-game':
      success = info.kind === 'twoNt' && hcp >= ntMinHcp && call === '3NT';
      break;
    case 'game-pass':
      success = info.kind === 'threeNt' && call === 'Pass';
      break;
    case 'cue-return':
      success = info.kind === 'cuebid' && hcp <= 15 &&
        cheapest(ownSuit) === call && (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'cue-game':
      // Advancer's cuebid promises a fit; five trumps suffice with upper-range values.
      success = info.kind === 'cuebid' && hcp >= gameMinHcp &&
        ownLength >= gameMinLength &&
        (ownSuit === 'H' || ownSuit === 'S') && call === `4${ownSuit}`;
      break;
    case 'new-support':
      success = info.kind === 'forcingNewSuit' && support >= newSupportMin &&
        info.advanceSuit !== null && cheapest(info.advanceSuit) === call &&
        (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'new-repeat':
      success = info.kind === 'forcingNewSuit' && ownLength >= gameMinLength &&
        cheapest(ownSuit) === call && (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'new-nt':
      success = info.kind === 'forcingNewSuit' && hcp >= ntMinHcp &&
        context.handFacts.balancedOrSemiBalanced &&
        hasBasicSuitStopper(context, info.opening) && call === '3NT';
      break;
  }
  const stopper = hasBasicSuitStopper(context, info.opening);
  const ntProtection = action === 'nt-game' && info.kind === 'twoNt' && call === '3NT' ?
    evaluateNtProtection(context, [info.opening], ownSuit) : undefined;
  if (ntProtection !== undefined) success = success && ntProtection.passed;
  let rejection: 'strength' | 'length' | 'support' | 'shape' | 'stopper' | undefined;
  if (!success) {
    if ((action === 'cue-game' && info.kind === 'cuebid' ||
         action === 'raise-game' && info.kind === 'simpleRaise') && call === `4${ownSuit}`) {
      rejection = hcp < gameMinHcp ? 'strength' :
        ownLength < gameMinLength ? 'length' : undefined;
    } else if (action === 'new-support' && info.kind === 'forcingNewSuit' &&
               info.advanceSuit !== null && call === cheapest(info.advanceSuit)) {
      rejection = support < newSupportMin ? 'support' : undefined;
    } else if (action === 'new-repeat' && info.kind === 'forcingNewSuit' &&
               call === cheapest(ownSuit)) {
      rejection = ownLength < gameMinLength ? 'length' : undefined;
    } else if (action === 'new-nt' && info.kind === 'forcingNewSuit' && call === '3NT') {
      rejection = hcp < ntMinHcp ? 'strength' :
        !context.handFacts.balancedOrSemiBalanced ? 'shape' : !stopper ? 'stopper' : undefined;
    }
  }
  return { success, telemetryLines: [success ?
    `PASS: selected ${action} after a natural weak-two-defense overcall.` :
    `FAIL: no selected ${action} in this weak-two-defense auction.`],
    callEvidence: { ...(ntProtection === undefined ? {} : { ntProtection }),
      weakTwoDefenseRebid: {
      defense: 'suit', action, advanceKind: info.kind, openingSuit: info.opening,
      advanceSuit: info.advanceSuit, overcallSuit: ownSuit,
      hcp, supportPoints: context.handFacts.totalPointsWShortage,
      support, ownLength, ordinary: false, strong: false,
      balanced: context.handFacts.balancedOrSemiBalanced, stopped: stopper,
      minHcp: ['raise-game', 'cue-game'].includes(action) ? gameMinHcp :
        ['nt-game', 'new-nt'].includes(action) ? ntMinHcp : undefined,
      minSupport: action === 'new-support' ? newSupportMin : undefined,
      minOwnLength: ['raise-game', 'cue-game', 'new-repeat'].includes(action)
        ? gameMinLength : undefined,
      rejection,
    } },
  };
}

/// Boundaries at the selected rebid depth are explicit when the available space
/// or partner's forcing call prevents a reliable natural continuation.
export function weakTwoDefenseBoundaryApplies (
    context: RuleEvalContext, defense: 'Double' | 'suit', forcing: boolean): AppliesWhenResult {
  const info = getWeakTwoDefenseAdvance(context);
  const isForcing = defense === 'Double' ? info?.kind === 'cuebid' :
    info?.kind === 'cuebid' || info?.kind === 'forcingNewSuit';
  const success = info !== null && info.defense === defense && isForcing === forcing;
  return { success, telemetryLines: [success ?
    'This next choice depends on playing strength, fit, and available bidding room.' :
    'No matching weak-two defensive continuation boundary.'] };
}

function getWeakTwoDefenseAdvance (context: RuleEvalContext): WeakTwoDefenseAdvance | null {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || info === null ||
      ! ['2D', '2H', '2S'].includes(info.call) ||
      context.auction.length !== info.index + 5 ||
      context.auction[info.index + 2] !== 'Pass' ||
      context.auction[info.index + 4] !== 'Pass') return null;
  const opening = parseSuitBid(info.call)!;
  const defenseCall = context.auction[info.index + 1] ?? 'Pass';
  const defenseBid = parseSuitBid(defenseCall);
  const advance = context.auction[info.index + 3] ?? 'Pass';
  const bid = parseSuitBid(advance);
  if (bid === null) return null;
  const doubled = defenseCall === 'Double';
  if (! doubled && (defenseBid === null || defenseBid.level !== 2 ||
      defenseBid.strain === 'NT' ||
      cheapestBidInStrainAfter(opening, defenseBid.strain) !== defenseCall)) return null;
  const openingSuit = opening.strain as Suit;
  const overcallSuit = doubled ? null : defenseBid!.strain as Suit;
  let kind: WeakTwoDefenseAdvance['kind'] | null = null;
  let advanceSuit: Suit | null = null;
  if (advance === '2NT') kind = 'twoNt';
  if (advance === '3NT') kind = 'threeNt';
  if (bid.strain !== 'NT') {
    const suit = bid.strain as Suit;
    if (doubled) {
      if (suit === openingSuit &&
          cheapestBidInStrainAfter(opening, suit) === advance) kind = 'cuebid';
      if (suit !== openingSuit) {
        const cheapest = cheapestBidInStrainAfter(opening, suit);
        const cheapestLevel = cheapest === null ? null : parseSuitBid(cheapest)?.level;
        if (advance === cheapest) kind = 'minimumSuit';
        if (cheapestLevel !== undefined && cheapestLevel !== null &&
            bid.level === cheapestLevel + 1 && bid.level <= 3) kind = 'jumpSuit';
        if (bid.level === 4 && (suit === 'H' || suit === 'S')) kind = 'majorGame';
        advanceSuit = suit;
      }
    } else if (suit === overcallSuit && bid.level === 3) {
      kind = 'simpleRaise';
      advanceSuit = suit;
    } else if (suit === openingSuit &&
               cheapestBidInStrainAfter(defenseBid!, suit) === advance) {
      kind = 'cuebid';
    } else if (suit !== openingSuit && suit !== overcallSuit &&
               cheapestBidInStrainAfter(defenseBid!, suit) === advance) {
      kind = 'forcingNewSuit';
      advanceSuit = suit;
    }
  }
  return kind === null ? null : { opening: openingSuit,
    defense: doubled ? 'Double' : 'suit', overcallSuit,
    kind, advanceSuit, lastBid: bid };
}

///
////
//// DONT-off natural defense -- Overcaller continuations
///

/// A competitive raise and an independently playable new suit are nonforcing
/// offers to play after a natural two-level overcall of strong 1NT. Read only
/// the calls and their selected meanings, never advancer's hidden hand.
interface NaturalOneNtDefenseRebid {
  overcallSuit: Suit;
  advance: Call;
  advanceKind: 'competitiveRaise' | 'independentNewSuit' | 'pass' | 'other';
  responderAction: 'pass' | 'negativeDouble' | 'naturalSuit';
  openerCompeted: boolean;
}

/// Pass after either modeled nonforcing advance whenever opener also Passes.
/// No extra HCP, suit-support, or exceptional-game test applies.
export function naturalOneNtDefenseRebidPassApplies(call: Call, context: RuleEvalContext,
    kind: 'competitiveRaise' | 'independentNewSuit'): AppliesWhenResult {
  const continuation = getNaturalOneNtDefenseRebid(context);
  const success = call === 'Pass' && continuation !== null &&
    continuation.advanceKind === kind && !continuation.openerCompeted;
  return { success,
    telemetryLines: [success ?
      'PASS: advancer made a nonforcing natural action and opener passed.' :
      'FAIL: requires the selected nonforcing advance and opener Pass.'],
    callEvidence: !success || continuation === null ? undefined : {
      naturalOneNtDefenseRebid: {
        overcallSuit: continuation.overcallSuit, advance: continuation.advance,
        advanceKind: kind, responderAction: continuation.responderAction,
      },
    },
  };
}

/// When opener competes, or advancer Passed/used an unmodeled call, choosing
/// whether to bid, defend, or Pass requires judgment. In particular, Pass after
/// responder's Double may leave the original overcall doubled.
export function naturalOneNtDefenseRebidBoundaryApplies(context: RuleEvalContext):
    AppliesWhenResult {
  const continuation = getNaturalOneNtDefenseRebid(context);
  const success = continuation !== null && (continuation.openerCompeted ||
    continuation.advanceKind === 'pass' || continuation.advanceKind === 'other');
  return { success, telemetryLines: [success ?
    'PASS: overcaller faces later competition or an unmodeled advancer action.' :
    'FAIL: no selected DONT-off overcaller judgment boundary.'] };
}

/// Classify the physical five-call round. Responder's negative Double consumes
/// no level; a natural two-level suit changes the cheapest legal new-suit call.
function getNaturalOneNtDefenseRebid(context: RuleEvalContext):
    NaturalOneNtDefenseRebid | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || opening === null ||
      opening.call !== '1NT' || context.auction.length !== opening.index + 5) return null;
  const overcallCall = context.auction[opening.index + 1];
  const responderCall = context.auction[opening.index + 2];
  const advanceCall = context.auction[opening.index + 3];
  const openerCall = context.auction[opening.index + 4];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  if (overcall === null || overcall.level !== 2 || overcall.strain === 'NT' ||
      responderCall === undefined || advanceCall === undefined || openerCall === undefined) {
    return null;
  }

  let responderAction: NaturalOneNtDefenseRebid['responderAction'];
  let responderSuit: Suit | null = null;
  let lastContract = overcall;
  if (responderCall === 'Pass') {
    responderAction = 'pass';
  } else if (responderCall === 'Double') {
    responderAction = 'negativeDouble';
  } else {
    const response = parseSuitBid(responderCall);
    if (response === null || response.level !== 2 || response.strain === 'NT' ||
        !isCallAvailableInAuction(responderCall,
          context.auction.slice(0, opening.index + 2))) return null;
    responderAction = 'naturalSuit';
    responderSuit = response.strain as Suit;
    lastContract = response;
  }

  if (!isCallAvailableInAuction(advanceCall, context.auction.slice(0, opening.index + 3))) {
    return null;
  }
  const advance = parseSuitBid(advanceCall);
  const suit = overcall.strain as Suit;
  let advanceKind: NaturalOneNtDefenseRebid['advanceKind'] = 'other';
  if (advanceCall === 'Pass') {
    advanceKind = 'pass';
  } else if (advance !== null && advance.strain === suit && advance.level === 3) {
    advanceKind = 'competitiveRaise';
  } else if (advance !== null && advance.strain !== 'NT' && advance.strain !== suit &&
             advance.strain !== responderSuit && advance.level === 2 &&
             cheapestBidInStrainAfter(lastContract, advance.strain) === advanceCall) {
    advanceKind = 'independentNewSuit';
  }
  return { overcallSuit: suit, advance: advanceCall, advanceKind,
    responderAction, openerCompeted: openerCall !== 'Pass' };
}

//// DONT over a Strong 1NT
///

/// The compact DONT treatment in this app uses shape and suit quality rather than trying to
/// model vulnerability.  A one-suited hand has exactly one 6+ card suit and no second 4-card suit.

/// In this compact DONT treatment, Double shows a good one-suited club, diamond, or heart hand.
/// Direct 2S handles the ordinary one-suited spade hand; stronger spade distinctions are deferred.
export function dontSingleSuitDoubleApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getDontSingleSuit(context);
  const success = context.handFacts.hcp >= 7 && suit !== null && suit !== 'S';
  return {
    success,
    telemetryLines: [success ?
      `PASS: DONT Double shows the one-suited ${suit} hand.` :
      'FAIL: DONT Double needs 7+ HCP and one good 6+ card non-spade suit.'],
    callEvidence: { dontInitial: dontInitialEvidence(context, suit, null) },
  };
}

/// 2C/2D/2H show the named lower suit plus exactly one higher suit, normally at least 5-4.
export function dontTwoSuitOvercallApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const shape = call === '2C' ? getDontTwoSuits(context, 'C', ['D', 'H', 'S']) :
    call === '2D' ? getDontTwoSuits(context, 'D', ['H', 'S']) :
    call === '2H' ? getDontTwoSuits(context, 'H', ['S']) : null;
  const success = context.handFacts.hcp >= 7 && shape !== null;
  return {
    success,
    telemetryLines: [success ?
      `PASS: DONT ${call} shows ${shape[0]} plus ${shape[1]}.` :
      `FAIL: DONT ${call} needs 7+ HCP and the modeled 5-4-or-better two-suit shape.`],
    callEvidence: { dontInitial: dontInitialEvidence(context, null, shape) },
  };
}

/// Direct 2S is the app's ordinary one-suited spade action: 7+ HCP and a good 6+ card suit.
export function dontSpadeOvercallApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getDontSingleSuit(context);
  const success = context.handFacts.hcp >= 7 && suit === 'S';
  return {
    success,
    telemetryLines: [success ?
      'PASS: direct 2S shows the ordinary one-suited spade DONT hand.' :
      'FAIL: direct DONT 2S needs 7+ HCP and one good 6+ card spade suit.'],
    callEvidence: { dontInitial: dontInitialEvidence(context, suit, null) },
  };
}

/// After advancer makes the basic DONT relay/pass-or-correct call and opener passes, the
/// overcaller either accepts that strain or names the concealed suit.  Game-inquiry continuations
/// and responder interference are intentionally outside this compact treatment.
export function refineDontOvercallerCorrection (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || opening === null || opening.call !== '1NT' ||
      context.auction.length !== opening.index + 5 ||
      context.auction[opening.index + 2] !== 'Pass' ||
      context.auction[opening.index + 4] !== 'Pass') {
    return { calls: [], telemetryLines: [] };
  }
  const overcall = context.auction[opening.index + 1];
  const advance = context.auction[opening.index + 3];
  let target: Call | null = null;
  if (overcall === 'Double' && advance === '2C') {
    const suit = getDontSingleSuit(context);
    target = suit === null ? null : suit === 'C' ? 'Pass' : `2${suit}` as Call;
  } else if (overcall === '2C' && advance === '2D') {
    const shape = getDontTwoSuits(context, 'C', ['D', 'H', 'S']);
    const higher = shape?.[1];
    target = higher === undefined ? null : higher === 'D' ? 'Pass' : `2${higher}` as Call;
  } else if (overcall === '2D' && advance === '2H') {
    const shape = getDontTwoSuits(context, 'D', ['H', 'S']);
    const higher = shape?.[1];
    target = higher === undefined ? null : higher === 'H' ? 'Pass' : '2S';
  } else if (overcall === '2H' && advance === '2S') {
    target = getDontTwoSuits(context, 'H', ['S']) === null ? null : 'Pass';
  }
  return { calls: target === null ? [] : calls.filter((call) => call === target),
           telemetryLines: [] };
}
/// Identify the suit of a qualifying DONT one-suited hand.
function getDontSingleSuit (context: RuleEvalContext): Suit | null {
  const longSuits = SUITS.filter((suit) => context.handFacts.lengths[suit] >= 6);
  if (longSuits.length !== 1) return null;
  const suit = longSuits[0]!;
  if (SUITS.some((other) => other !== suit && context.handFacts.lengths[other] >= 4) ||
      ! hasPreemptSuitQuality(context.hand, suit)) {
    return null;
  }
  return suit;
}

/// A DONT two-suiter has exactly two suits of at least four cards, at least nine cards between
/// them, and useful honor concentration in a five-card-or-longer member of the pair.
function getDontTwoSuits (context: RuleEvalContext, lowerSuit: Suit,
                          higherSuits: readonly Suit[]): [Suit, Suit] | null {
  const fourCardSuits = SUITS.filter((suit) => context.handFacts.lengths[suit] >= 4);
  if (fourCardSuits.length !== 2 || ! fourCardSuits.includes(lowerSuit)) return null;
  const higherSuit = fourCardSuits.find((suit) => higherSuits.includes(suit));
  if (higherSuit === undefined ||
      context.handFacts.lengths[lowerSuit] + context.handFacts.lengths[higherSuit] < 9) {
    return null;
  }
  const quality = [lowerSuit, higherSuit].some((suit) =>
    context.handFacts.lengths[suit] >= 5 && hasPreemptSuitQuality(context.hand, suit));
  return quality ? [lowerSuit, higherSuit] : null;
}

/// Capture the actual eligibility decisions for the initial DONT call. Explanations use
/// these observations rather than making their own independent bidding-rule decisions.
function dontInitialEvidence(context: RuleEvalContext, singleSuit: Suit | null,
                             twoSuits: [Suit, Suit] | null):
    NonNullable<CallEvidence['dontInitial']> {
  const qualitySuits = SUITS.filter((suit) =>
    context.handFacts.lengths[suit] >= 5 && hasPreemptSuitQuality(context.hand, suit));
  return {
    hcp: context.handFacts.hcp,
    lengths: { ...context.handFacts.lengths },
    qualitySuits,
    qualityHonors: qualitySuits.map((suit) => ({ suit,
      ...getOvercallHonorEvidence(context, suit, true) })),
    singleSuit,
    twoSuits,
  };
}

///
//// Takeout Double -- Doubler's Second Call
///
/// Distinguish an ordinary takeout hand from an 18+ HCP strong Double. The original
/// Double does not encode a rule ID in the auction; its hand requirements must be checked
/// again before choosing an ordinary Pass or a stronger description. Weak-two defenses
/// and later rounds of competition are reviewed separately.
type DoublerAdvance = {
  opening: Suit;
  kind: 'minimumSuit' | 'jumpSuit' | 'cuebid' | 'oneNt' | 'twoNt' |
    'threeNt' | 'majorGame' | 'competitiveSuit' | 'responsiveDouble' | 'escape';
  suit: Suit | null;
  lastBid: NonNullable<ReturnType<typeof parseSuitBid>>;
  responderActed: boolean;
};

type DoublerRebidTreatment = 'minimum-pass' | 'minimum-raise' | 'maximum-raise' |
  'jump-pass' | 'jump-game' | 'cue-suit' | 'cue-nt' |
  'nt-pass' | 'nt-invite' | 'nt-game' | 'game-pass' |
  'strong-suit' | 'strong-nt' | 'strong-fit' |
  'competitive-pass' | 'competitive-raise' | 'responsive-suit' | 'escape-pass';

export function takeoutDoublerRebidApplies (
    call: Call, context: RuleEvalContext, treatment: DoublerRebidTreatment): AppliesWhenResult {
  const info = getDoublerAdvance(context);
  if (info === null) return { success: false, telemetryLines: [
    'FAIL: not a supported one-level takeout Double followed by a modeled advance and Pass.',
  ] };
  const hcp = context.handFacts.hcp;
  const ordinary = hcp < 18 && context.handFacts.totalPointsWShortage >= 13 &&
    SUITS.filter((suit) => suit !== info.opening).every((suit) =>
      context.handFacts.lengths[suit] >= 3);
  const strong = hcp >= 18;
  if (! ordinary && ! strong) return { success: false, telemetryLines: [
    'FAIL: the hand does not meet the ordinary or strong takeout-Double requirements.',
  ] };
  const points = context.handFacts.totalPointsWShortage;
  const support = info.suit === null ? 0 : context.handFacts.lengths[info.suit];
  const unbid = SUITS.filter((suit) => suit !== info.opening);
  const cheapest = (suit: Suit | 'NT') => cheapestBidInStrainAfter(info.lastBid, suit);
  const suitBid = info.suit === null ? null : cheapest(info.suit);
  const suitLevel = suitBid === null ? 8 : parseSuitBid(suitBid)?.level ?? 8;
  const major = info.suit === 'H' || info.suit === 'S';
  const bestFit = [...unbid].sort((a, b) =>
    context.handFacts.lengths[b] - context.handFacts.lengths[a] ||
    (a === 'H' && b === 'S' ? -1 : a === 'S' && b === 'H' ? 1 : 0))[0];
  const fitCall = bestFit === undefined ? null : cheapest(bestFit);
  const naturalSuit = unbid.find((suit) =>
    context.handFacts.lengths[suit] >= 5 &&
    (context.handFacts.lengths[suit] >= 6 || hasPreemptSuitQuality(context.hand, suit)) &&
    cheapest(suit) === call);
  const stopped = hasBasicSuitStopper(context, info.opening);
  let success = false;
  switch (treatment) {
    case 'minimum-pass':
      success = info.kind === 'minimumSuit' && ordinary && points <= 15 && call === 'Pass';
      break;
    case 'minimum-raise':
      success = info.kind === 'minimumSuit' && ordinary && points >= 16 && points <= 18 &&
        support >= 4 && suitLevel <= 3 && call === suitBid;
      break;
    case 'maximum-raise':
      // Advancer's cheapest response can be nearly worthless. With four-card major support,
      // 19+ support points invite at three, even on a strong 18–21 HCP Double.
      success = info.kind === 'minimumSuit' && (ordinary || strong && hcp <= 21) &&
        points >= 19 && support >= 4 && major &&
        suitLevel === 2 && call === `3${info.suit}`;
      break;
    case 'jump-pass':
      success = info.kind === 'jumpSuit' && ordinary && points <= 16 && call === 'Pass';
      break;
    case 'jump-game':
      success = info.kind === 'jumpSuit' && major && support >= 4 &&
        (strong || ordinary && points >= 17) && suitLevel <= 4 &&
        call === `4${info.suit}`;
      break;
    case 'cue-suit':
      success = info.kind === 'cuebid' && fitCall === call && bestFit !== undefined &&
        context.handFacts.lengths[bestFit] >= 4 &&
        (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'cue-nt':
      success = info.kind === 'cuebid' &&
        ! unbid.some((suit) => context.handFacts.lengths[suit] >= 4) &&
        context.handFacts.balancedOrSemiBalanced && stopped &&
        ((call === '2NT' && hcp <= 16 && cheapest('NT') === '2NT') ||
         (call === '3NT' && hcp >= 17 && cheapest('NT') !== null &&
          (parseSuitBid(cheapest('NT')!)?.level ?? 8) <= 3));
      break;
    case 'nt-pass':
      success = ordinary && call === 'Pass' &&
        (info.kind === 'oneNt' && hcp <= 14 ||
         info.kind === 'twoNt' && hcp <= 14);
      break;
    case 'nt-invite':
      success = ordinary && info.kind === 'oneNt' && hcp >= 15 && hcp <= 16 &&
        call === '2NT' && cheapest('NT') === '2NT';
      break;
    case 'nt-game':
      success = info.kind === 'oneNt' && (strong || ordinary && hcp >= 17) &&
        call === '3NT' || info.kind === 'twoNt' &&
        (strong || ordinary && hcp >= 15) && call === '3NT';
      break;
    case 'game-pass':
      success = (info.kind === 'threeNt' || info.kind === 'majorGame') &&
        call === 'Pass';
      break;
    case 'strong-suit':
      success = strong && ! info.responderActed &&
        (info.kind === 'minimumSuit' || info.kind === 'jumpSuit') &&
        naturalSuit !== undefined &&
        (info.suit === null || support < 3 || info.responderActed) &&
        (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'strong-nt':
      success = strong && ! info.responderActed &&
        (info.kind === 'minimumSuit' || info.kind === 'jumpSuit') &&
        context.handFacts.balanced && stopped &&
        ((call === '1NT' && hcp >= 19 && hcp <= 20 && cheapest('NT') === '1NT') ||
         (call === '2NT' && hcp >= 21 && hcp <= 22 && cheapest('NT') !== null &&
          (parseSuitBid(cheapest('NT')!)?.level ?? 8) <= 2) ||
         (call === '3NT' && hcp >= 23 && cheapest('NT') !== null &&
          (parseSuitBid(cheapest('NT')!)?.level ?? 8) <= 3));
      break;
    case 'strong-fit':
      // Direct game opposite a potentially zero-HCP minimum response needs an
      // exceptional strong Double, not just any 18+ HCP takeout Double.
      success = info.kind === 'minimumSuit' && hcp >= 22 &&
        support >= 4 && major && suitLevel <= 2 && call === `4${info.suit}`;
      break;
    case 'competitive-pass':
      success = info.responderActed && info.kind === 'competitiveSuit' && ordinary &&
        points <= 16 && call === 'Pass';
      break;
    case 'competitive-raise':
      success = info.responderActed && info.kind === 'competitiveSuit' &&
        info.suit !== null && support >= 4 && major && hcp >= 16 &&
        suitLevel <= 4 && call === `4${info.suit}`;
      break;
    case 'responsive-suit':
      success = info.kind === 'responsiveDouble' && fitCall === call &&
        bestFit !== undefined && context.handFacts.lengths[bestFit] >= 3 &&
        (parseSuitBid(call)?.level ?? 8) <= 3;
      break;
    case 'escape-pass':
      success = info.kind === 'escape' && ordinary && call === 'Pass';
      break;
  }
  // Preserve the exact hand facts and tested decision, including rejections.
  // Text explanations consume this evidence rather than reimplementing eligibility.
  // Partner's natural NT advance promises balance and the earlier opposing stoppers.
  const ntProtection = (treatment === 'nt-invite' && info.kind === 'oneNt' && call === '2NT' ||
    treatment === 'nt-game' && (info.kind === 'oneNt' || info.kind === 'twoNt') && call === '3NT') ?
    evaluateNtProtection(context, [info.opening], null) : undefined;
  if (ntProtection !== undefined) success = success && ntProtection.passed;
  let rejection: 'strength' | 'support' | 'shape' | 'stopper' | 'forcing' | undefined;
  if (!success) {
    if (info.kind === 'minimumSuit' && call === 'Pass' && treatment === 'minimum-pass' &&
        ordinary && points > 15) rejection = 'strength';
    else if (info.kind === 'minimumSuit' && call === suitBid &&
             treatment === 'minimum-raise') {
      rejection = support < 4 ? 'support' : 'strength';
    } else if (info.kind === 'minimumSuit' && major && call === `3${info.suit}` &&
               treatment === 'maximum-raise') {
      rejection = support < 4 ? 'support' : 'strength';
    } else if (info.kind === 'minimumSuit' && major && call === `4${info.suit}` &&
               treatment === 'strong-fit') {
      rejection = support < 4 ? 'support' : 'strength';
    } else if (info.kind === 'jumpSuit' && treatment === 'jump-pass' && call === 'Pass' &&
               ordinary && points > 16) rejection = 'strength';
    else if (info.kind === 'cuebid' && treatment === 'cue-suit' && call === fitCall &&
             bestFit !== undefined && context.handFacts.lengths[bestFit] < 4) {
      rejection = 'support';
    } else if ((treatment === 'strong-nt' || treatment === 'cue-nt') &&
               (call === '1NT' || call === '2NT' || call === '3NT') &&
               (info.kind === 'minimumSuit' || info.kind === 'jumpSuit' ||
                info.kind === 'cuebid')) {
      rejection = !context.handFacts.balancedOrSemiBalanced ? 'shape' :
        !stopped ? 'stopper' : 'strength';
    }
  }
  return { success, telemetryLines: [success ?
    `PASS: ${treatment} after a ${ordinary ? 'support-oriented' : 'strong'} takeout Double.` :
    `FAIL: ${treatment} does not fit the Double, advance, and hand strength/shape.`],
    callEvidence: { ...(ntProtection === undefined ? {} : { ntProtection }),
      takeoutDoublerRebid: {
      treatment, advanceKind: info.kind, openingSuit: info.opening,
      partnerSuit: info.suit, hcp, supportPoints: points, support,
      ordinary, strong, balanced: context.handFacts.balanced,
      stopped, chosenFit: bestFit ?? null,
      chosenFitLength: bestFit === undefined ? 0 : context.handFacts.lengths[bestFit],
      bidSuitLength: parseSuitBid(call)?.strain !== 'NT' &&
        parseSuitBid(call) !== null ?
        context.handFacts.lengths[parseSuitBid(call)!.strain as Suit] : 0,
      rejection,
    } },
  };
}

export function takeoutDoublerBoundaryApplies (
    context: RuleEvalContext, kind: 'forcing' | 'strong' | 'ordinary'): AppliesWhenResult {
  const info = getDoublerAdvance(context);
  const forcing = info?.kind === 'cuebid' || info?.kind === 'responsiveDouble';
  const success = info !== null && (kind === 'forcing' ? forcing :
    ! forcing && (kind === 'strong' ? context.handFacts.hcp >= 18 :
                  context.handFacts.hcp < 18));
  return { success, telemetryLines: [success ?
    `No selected ${kind} rebid; further fit, strength, or strain judgment is required.` :
    `Not a ${kind} takeout-Doubler boundary.`] };
}

/// The opponents may compete again after advancer's action. No generic higher-level
/// Doubler action is safe here, especially when advancer's call was forcing.
export function takeoutDoublerFurtherCompetitionBoundaryApplies (
    context: RuleEvalContext): AppliesWhenResult {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  const opening = info === null ? null : parseSuitBid(info.call);
  const last = info === null ? null : context.auction[info.index + 4];
  const success = context.stage === 'overcallerRebid' && info !== null &&
    context.auction.length === info.index + 5 && opening !== null &&
    opening.level === 1 && opening.strain !== 'NT' &&
    context.auction[info.index + 1] === 'Double' &&
    context.auction[info.index + 3] !== 'Pass' && last !== null &&
    last !== undefined && last !== 'Pass' && (parseSuitBid(last) !== null || last === 'Double');
  return { success, telemetryLines: [success ?
    'Further opponent competition after the takeout Double needs separate judgment.' :
    'No additional opposing competition in this Doubler-rebid auction.'] };
}

function getDoublerAdvance (context: RuleEvalContext): DoublerAdvance | null {
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'overcallerRebid' || info === null ||
      context.auction.length !== info.index + 5 ||
      context.auction[info.index + 1] !== 'Double' ||
      context.auction[info.index + 4] !== 'Pass') return null;
  const opening = parseSuitBid(info.call);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT') return null;
  const response = context.auction[info.index + 2] ?? 'Pass';
  const responseBid = parseSuitBid(response);
  const advance = context.auction[info.index + 3] ?? 'Pass';
  const bid = parseSuitBid(advance);
  const last = responseBid ?? opening;
  const openingSuit = opening.strain as Suit;
  const responderActed = response !== 'Pass';
  let kind: DoublerAdvance['kind'] | null = null;
  let suit: Suit | null = null;

  if (response === 'Pass') {
    if (bid !== null && bid.strain === 'NT') {
      if (advance === '1NT') kind = 'oneNt';
      if (advance === '2NT') kind = 'twoNt';
      if (advance === '3NT') kind = 'threeNt';
    } else if (bid !== null && bid.strain === opening.strain &&
               cheapestBidInStrainAfter(opening, bid.strain) === advance) {
      kind = 'cuebid';
    } else if (bid !== null && bid.strain !== 'NT' && bid.strain !== opening.strain) {
      suit = bid.strain as Suit;
      const cheapest = cheapestBidInStrainAfter(opening, bid.strain);
      const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
      if (advance === cheapest) kind = 'minimumSuit';
      if (parsedCheapest !== null && bid.level === parsedCheapest.level + 1 &&
          bid.level <= 3) kind = 'jumpSuit';
      if (bid.level === 4 && (suit === 'H' || suit === 'S')) kind = 'majorGame';
    }
  } else if (response === 'Redouble') {
    if (bid !== null && bid.strain !== 'NT' && bid.strain !== opening.strain &&
        cheapestBidInStrainAfter(opening, bid.strain) === advance) {
      kind = 'escape';
      suit = bid.strain as Suit;
    }
  } else if (responseBid !== null &&
             (responseBid.strain === opening.strain || responseBid.strain === 'NT' ||
              cheapestBidInStrainAfter(opening, responseBid.strain) === response)) {
    if (advance === 'Double' && responseBid.strain === opening.strain) {
      kind = 'responsiveDouble';
    } else if (bid !== null && bid.strain === opening.strain &&
               cheapestBidInStrainAfter(responseBid, opening.strain) === advance) {
      kind = 'cuebid';
    } else if (bid !== null && bid.strain !== 'NT' &&
               bid.strain !== opening.strain &&
               bid.strain !== responseBid.strain &&
               cheapestBidInStrainAfter(responseBid, bid.strain) === advance) {
      kind = 'competitiveSuit';
      suit = bid.strain as Suit;
    }
  }
  return kind === null ? null : {
    opening: openingSuit, kind, suit, lastBid: bid ?? last,
    responderActed,
  };
}

///
//// Takeout Doubles
///

/// Sandwich Doubles promise support for every unbid suit. After a new suit, four in both;
/// after natural 1NT or a simple raise, three in all three and four in an unbid major.
export function sandwichTakeoutDoubleApplies (_call: Call, context: RuleEvalContext,
    kind: SandwichResponseKind = 'naturalOneLevelNewSuit'): AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const response = getResponderCall(context.dealer, context.auction);
  const opened = opening === null ? null : parseSuitBid(opening.call);
  const responded = response === null ? null : parseSuitBid(response);
  if (opened === null || responded === null || opened.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: requires a natural suit opening.'] };
  }
  const twoUnbid = kind === 'naturalOneLevelNewSuit';
  const unbid = SUITS.filter((suit) => suit !== opened.strain && (!twoUnbid || suit !== responded.strain));
  const minSupport = twoUnbid ? 4 : 3;
  const testedLengths = unbid.map((suit) => ({ suit, actual: context.handFacts.lengths[suit] }));
  const shortSuits = testedLengths.filter(({ actual }) => actual < minSupport).map(({ suit }) => suit);
  const support = shortSuits.length === 0;
  const hcp = context.handFacts.hcp;
  const openerLength = context.handFacts.lengths[opened.strain];
  const min = twoUnbid ? 12 : kind === 'naturalOneNt' ? 13 : opened.strain === 'C' ? 12 :
    (opened.strain === 'H' ? 12 : 13) + (openerLength >= 2 ? 1 : 0);
  const enoughHcp = hcp >= min;
  const majors = testedLengths.filter(({ suit }) => suit === 'H' || suit === 'S');
  const majorSupport = majors.some(({ actual }) => actual >= 4);
  const short = openerLength <= 2;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: hcp, min, passed: enoughHcp },
    { kind: 'unbidSuitSupport', min: minSupport, shortSuits, testedLengths, passed: support },
  ];
  if (!twoUnbid) requirements.push(
    { kind: 'openerSuitLength', actual: openerLength, max: 2, passed: short },
    { kind: 'suitLength', suitGroup: 'major', testedLengths: majors, min: 4, passed: majorSupport });
  return { success: support && enoughHcp && (twoUnbid || short && majorSupport), telemetryLines: [
    `${enoughHcp ? 'PASS' : 'FAIL'}: sandwich Double needs ${min}+ HCP; actual ${hcp}.`,
    `${support ? 'PASS' : 'FAIL'}: need ${twoUnbid ? 'four' : 'three'} cards in each unbid suit (${testedLengths.map(({ suit, actual }) => `${suit}=${actual}`).join(', ')}).`,
    ...(!twoUnbid ? [
      `${short ? 'PASS' : 'FAIL'}: at most two cards in opener's suit; actual ${openerLength}.`,
      `${majorSupport ? 'PASS' : 'FAIL'}: four cards in an unbid major.`] : []),
  ], callEvidence: { requirements } };
}

/// ordinaryTakeoutDoubleApplies checks the ordinary takeout double (not the strong-hand
/// exception): 13+ shortage-adjusted points, fewer than 18 HCP, and 3+ cards in each unbid suit.
///
export function ordinaryTakeoutDoubleApplies (_call: Call, context: RuleEvalContext):
     AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const parsed = opening === undefined ? null : parseSuitBid(opening);
  if (parsed === null || parsed.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: requires a natural suit opening.'] };
  }
  const unbid = SUITS.filter((suit) => suit !== parsed.strain);
  const shortSuits = unbid.filter((suit) => context.handFacts.lengths[suit] < 3);
  const support = shortSuits.length === 0;
  const points = context.handFacts.totalPointsWShortage;
  const hcp = context.handFacts.hcp;
  return {
    success: support && points >= 13 && hcp < 18,
    telemetryLines: [
      `${points >= 13 ? 'PASS' : 'FAIL'}: ${points} total points with shortage; need at least 13.`,
      `${support ? 'PASS' : 'FAIL'}: need three cards in each unbid suit (${unbid.map((suit) =>
        `${suit}=${context.handFacts.lengths[suit]}`).join(', ')}).`,
      `${hcp < 18 ? 'PASS' : 'FAIL'}: 18+ HCP uses the strong-double rule.`,
    ],
    callEvidence: { requirements: [
      { kind: 'totalPoints', actual: points, hcp, min: 13, valuation: 'shortage',
        passed: points >= 13 },
      { kind: 'unbidSuitSupport', min: 3, shortSuits, passed: support },
      { kind: 'hcp', actual: hcp, max: 17, passed: hcp < 18 },
    ] },
  };
}

///
//// Fourth-seat balancing after one-level suit opening, Pass, Pass
/// The stage is identified by the physical auction in getNextBiddingRuleStage.  These helpers never
/// reuse direct-seat jump meanings or impose direct-seat opening strength.


/// Cheapest non-jump suit only.  At level one a six-card suit may compensate for
/// modest honor quality; bidding at level two always requires a good five-plus-card suit.
export function refineBalancingSuitBid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const openingSuit = getBalancingOpeningSuit(context);
  if (openingSuit === null) return { calls: [], telemetryLines: ['Not a suit balancing auction.'] };
  const opening = { level: 1, strain: openingSuit };
  const suitChecks: NonNullable<CallEvidence['balancingSuit']> = [];
  const qualifying = calls.filter((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT' || bid.strain === openingSuit ||
        cheapestBidInStrainAfter(opening, bid.strain) !== call) return false;
    const suit = bid.strain as Suit;
    const length = context.handFacts.lengths[suit];
    const good = hasPreemptSuitQuality(context.hand, suit);
    const passed = bid.level === 1 ? length >= 6 || (length >= 5 && good) :
      length >= 5 && good;
    if (bid.level === 1 || bid.level === 2) {
      suitChecks.push({ call, level: bid.level, length, good, passed,
        ...getOvercallHonorEvidence(context, suit, good) });
    }
    return passed;
  });
  return { calls: qualifying, telemetryLines: [
    'Only the cheapest new-suit call; good five cards or six at level one, ' +
    'and good five-plus cards at level two.',
  ], callEvidence: { balancingSuit: suitChecks } };
}

export function balancingOneNtApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getBalancingOpeningSuit(context);
  const { hcp, balanced } = context.handFacts;
  const stopper = suit !== null && hasBasicSuitStopper(context, suit);
  const strength = hcp >= 12 && hcp <= 15;
  const success = call === '1NT' && suit !== null && strength && balanced && stopper;
  return { success, telemetryLines: [
    `${strength ? 'PASS' : 'FAIL'}: balancing 1NT needs 12–15 HCP; has ${hcp}.`,
    `${balanced ? 'PASS' : 'FAIL'}: natural balancing 1NT requires a balanced hand.`,
    `${stopper ? 'PASS' : 'FAIL'}: must hold a stopper in opener's suit.`,
  ], callEvidence: suit === null || call !== '1NT' ? undefined : { requirements: [
    { kind: 'hcp', actual: hcp, min: 12, max: 15, passed: strength },
    { kind: 'balanced', actual: balanced, passed: balanced },
    { kind: 'stopper', passed: stopper },
  ] } };
}

export function balancingTakeoutDoubleApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getBalancingOpeningSuit(context);
  if (call !== 'Double' || suit === null) return { success: false, telemetryLines: ['Not a balancing Double.'] };
  const { hcp, lengths, totalPointsWShortage } = context.handFacts;
  const shortSuits = SUITS.filter((unbid) => unbid !== suit && lengths[unbid] < 3);
  const support = shortSuits.length === 0;
  const short = lengths[suit] <= 2;
  const eligible = hcp >= 8 && hcp < 16 && totalPointsWShortage >= 10;
  return { success: support && short && eligible, telemetryLines: [
    `${eligible ? 'PASS' : 'FAIL'}: 8–15 HCP and at least 10 total points with shortage; ` +
      `hand has ${hcp} HCP and ${totalPointsWShortage} total points.`,
    `${short ? 'PASS' : 'FAIL'}: at most two cards in opener's suit.`,
    `${support ? 'PASS' : 'FAIL'}: at least three cards in each unbid suit.`,
  ], callEvidence: { requirements: [
    { kind: 'hcp', actual: hcp, min: 8, max: 15, passed: hcp >= 8 && hcp < 16 },
    { kind: 'totalPoints', actual: totalPointsWShortage, hcp, min: 10,
      valuation: 'shortage', passed: totalPointsWShortage >= 10 },
    { kind: 'openerSuitLength', actual: lengths[suit], max: 2, passed: short },
    { kind: 'unbidSuitSupport', min: 3, shortSuits, passed: support },
  ] } };
}

export function balancingStrongDoubleApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getBalancingOpeningSuit(context);
  if (call !== 'Double' || suit === null) return { success: false, telemetryLines: ['Not a balancing Double.'] };
  const { hcp, lengths } = context.handFacts;
  // Strong Double is flexible but not an automatic penalty-style double with a long
  // holding in opener's suit. Strong defensive hands with four-plus there need judgment.
  const eligible = hcp >= 16 && lengths[suit] <= 3;
  return { success: eligible, telemetryLines: [
    `${hcp >= 16 ? 'PASS' : 'FAIL'}: strong balancing Double requires 16+ HCP.`,
    `${lengths[suit] <= 3 ? 'PASS' : 'FAIL'}: opener-suit length must be at most three.`,
  ], callEvidence: { requirements: [
    { kind: 'hcp', actual: hcp, min: 16, passed: hcp >= 16 },
    { kind: 'openerSuitLength', actual: lengths[suit], max: 3, passed: lengths[suit] <= 3 },
  ] } };
}

export function balancingPassApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suit = getBalancingOpeningSuit(context);
  if (call !== 'Pass' || suit === null) return { success: false, telemetryLines: ['Not a balancing Pass.'] };
  const { hcp, lengths } = context.handFacts;
  const count = lengths[suit];
  // Pass intentionally coexists with marginal competing calls, unlike a pure fallback.
  // Better defensive holdings in opener's suit widen the eligible Pass range.
  const eligible = hcp <= 9 || (hcp <= 12 && count >= 3) ||
    (hcp <= 14 && count >= 4);
  const reason = hcp <= 9 ? 'weak' : eligible ? 'defend' : null;
  return { success: eligible, telemetryLines: [
    `${eligible ? 'PASS' : 'FAIL'}: ${hcp} HCP, ${count} card(s) in opener's suit; ` +
      'Pass remains a reasonable defensive or weak-hand choice.',
  ], callEvidence: { balancingPass: { hcp, openerSuitLength: count, reason } } };
}
/// Identify opener's suit in a fourth-seat balancing auction.
function getBalancingOpeningSuit (context: RuleEvalContext): Suit | null {
  if (context.stage !== 'balancing') return null;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const bid = opening === null ? null : parseSuitBid(opening.call);
  if (opening === null || bid === null || bid.level !== 1 || bid.strain === 'NT' ||
      context.auction.length !== opening.index + 3 ||
      context.auction[opening.index + 1] !== 'Pass' ||
      context.auction[opening.index + 2] !== 'Pass') return null;
  return bid.strain;
}
