/// Functions for advancer after partner's overcall or takeout double.

import { type AppliesWhenResult, type Call, type CallEvidence, type CallRefinementResult,
         type AuctionEvalContext, type RuleEvalContext, type SuitBid } from './bidding-types';
import { cheapestBidInStrainAfter, getDirectInterference, getOpeningCallInfo,
         parseSuitBid, isLegalCall, responseJump, type ParsedSuitBid } from './auction';
import { getNegativeDoubleImpliedSuits, guaranteedFitRequirement, hasBasicSuitStopper } from './common-rule-helpers';
import { getCardsForSuit, hasPreemptSuitQuality, SUITS, type Suit } from './cards';


//// DONT advances after the opponents pass

/// Basic DONT advances are pass-or-correct decisions after responder passes.  This compact
/// treatment omits game inquiries and all continuations after responder competes.
export function refineDontAdvance (calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'advancing' || opening === null || opening.call !== '1NT' ||
      context.auction.length !== opening.index + 3 ||
      context.auction[opening.index + 2] !== 'Pass') {
    return { calls: [], telemetryLines: [] };
  }
  const overcall = context.auction[opening.index + 1];
  let target: Call | null = null;
  let reason: NonNullable<CallEvidence['dontAdvance']>['reason'] = 'single-suit-relay';
  const lengths = context.handFacts.lengths;
  if (overcall === 'Double') {
    target = '2C';
  } else if (overcall === '2C') {
    target = lengths.C >= 3 ? 'Pass' : '2D';
    reason = lengths.C >= 3 ? 'club-fit' : 'ask-higher-suit';
  } else if (overcall === '2D') {
    const preferMajors = lengths.H >= 4 && lengths.S >= 4;
    target = lengths.D >= 3 && ! preferMajors ? 'Pass' : '2H';
    reason = target === 'Pass' ? 'diamond-fit' : 'ask-major';
  } else if (overcall === '2H') {
    target = lengths.S > lengths.H ? '2S' : 'Pass';
    reason = target === '2S' ? 'spade-preference' : 'heart-preference';
  } else if (overcall === '2S') {
    target = 'Pass';
    reason = 'natural-spades';
  }
  return { calls: target === null ? [] : calls.filter((call) => call === target),
    telemetryLines: [],
    callEvidence: target === null || overcall === undefined ? undefined : {
      dontAdvance: { partnerCall: overcall, selectedCall: target, reason,
        clubLength: lengths.C, diamondLength: lengths.D,
        heartLength: lengths.H, spadeLength: lengths.S },
    } };
}



//// Natural advances of a strong 1NT overcall -- Selected responder actions

/// After natural 2X, responder may Pass, make a negative Double, or bid a legal
/// natural two-level suit. Reuse the quiet advance's hand thresholds, respecting
/// the bidding space and the suit responder has actually shown.
interface NaturalOneNtAdvanceDecision {
  partnerSuit: Suit;
  lastContract: ParsedSuitBid;
  responderAction: 'pass' | 'negativeDouble' | 'naturalSuit';
  responderSuit?: Suit;
  hcp: number;
  support: number;
  supportPoints: number;
  raise: boolean;
  newSuits: Call[];
  strongSupport: boolean;
  strongMisfit: boolean;
}

/// Keep only partner's three-level suit for a raise, or economical two-level
/// alternatives different from partner's suit. Hand eligibility is checked later.
export function refineNaturalOneNtAdvance(calls: Call[], context: RuleEvalContext,
    kind: 'raise' | 'newSuit'): CallRefinementResult {
  const decision = getNaturalOneNtAdvanceDecision(context);
  if (decision === null) return { calls: [], telemetryLines: [] };
  return { calls: calls.filter((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT') return false;
    if (!isLegalCall(call, context.auction)) return false;
    if (kind === 'raise') return bid.level === 3 && bid.strain === decision.partnerSuit;
    return bid.level === 2 && bid.strain !== decision.partnerSuit &&
      bid.strain !== decision.responderSuit &&
      cheapestBidInStrainAfter(decision.lastContract, bid.strain) === call;
  }), telemetryLines: [] };
}

/// The same assessment determines the constructive choices, fallback Pass, and
/// non-overlapping exceptional-hand boundaries. A qualifying bid never inherits Pass.
export function naturalOneNtAdvanceApplies(call: Call, context: RuleEvalContext,
    kind: 'pass' | 'raise' | 'newSuit'): AppliesWhenResult {
  const decision = getNaturalOneNtAdvanceDecision(context);
  if (decision === null) return { success: false, telemetryLines: [] };
  const bid = parseSuitBid(call);
  const newSuit = kind === 'newSuit' && bid !== null && bid.strain !== 'NT' &&
    bid.strain !== decision.partnerSuit && bid.strain !== decision.responderSuit &&
    bid.level === 2 && isLegalCall(call, context.auction) &&
    cheapestBidInStrainAfter(decision.lastContract, bid.strain) === call;
  const offeredSuit = newSuit && bid !== null ? bid.strain as Suit : null;
  const suitQuality = offeredSuit === null ? null : getIndependentSuitQuality(context, offeredSuit);
  const length = offeredSuit === null ? 0 : context.handFacts.lengths[offeredSuit];
  const independent = newSuit && offeredSuit !== null && decision.support <= 1 &&
    decision.hcp >= 7 && length >= 6 && suitQuality !== null && suitQuality.suitable;
  const raise = kind === 'raise' && bid !== null && bid.level === 3 &&
    bid.strain === decision.partnerSuit && decision.raise &&
    isLegalCall(call, context.auction);
  const pass = kind === 'pass' && call === 'Pass' && !decision.raise &&
    decision.newSuits.length === 0 && !decision.strongSupport && !decision.strongMisfit;
  const success = raise || independent || pass;
  const evidence: NonNullable<CallEvidence['naturalOneNtAdvance']> = {
    kind, partnerSuit: decision.partnerSuit, support: decision.support,
    hcp: decision.hcp, supportPoints: decision.supportPoints,
    responderAction: decision.responderAction, responderSuit: decision.responderSuit,
    offeredSuit: offeredSuit ?? undefined, offeredLength: offeredSuit === null ? undefined : length,
    suitQuality: suitQuality?.score, preemptQuality: suitQuality?.preemptQuality,
  };
  return { success, callEvidence: { naturalOneNtAdvance: evidence },
    telemetryLines: [`${success ? 'PASS' : 'FAIL'}: natural advance ${kind}; ` +
      `${decision.hcp} HCP, ${decision.supportPoints} total points with shortage, ` +
      `${decision.support} partner trumps${suitQuality === null ? '' :
        `, independent-suit quality ${suitQuality.score}`}.`] };
}

/// The judgment boundaries cannot coexist with a positive bid or fallback Pass.
/// A strong fit is not automatically a game invitation; a 13+ HCP misfit is
/// beyond the limited quiet-Pass treatment when no independent new suit qualifies.
export function naturalOneNtAdvanceBoundary(context: RuleEvalContext,
    kind: 'strongSupport' | 'strongMisfit'): AppliesWhenResult {
  const decision = getNaturalOneNtAdvanceDecision(context);
  const success = decision !== null && (kind === 'strongSupport' ?
    decision.strongSupport : decision.strongMisfit);
  return { success, telemetryLines: [success ?
    'PASS: hand requires competitive judgment beyond a quiet natural advance.' :
    'FAIL: no exceptional natural advance boundary.'] };
}

/// A higher responder call or unreviewed artificial action does not acquire a
/// Pass, Double, or new-suit meaning merely from its place in the auction.
export function naturalOneNtAdvanceUnsupportedResponderBoundary(context: RuleEvalContext):
    AppliesWhenResult {
  const auction = getNaturalOneNtAdvanceAuction(context);
  const success = auction !== null && getNaturalOneNtAdvanceDecision(context) === null;
  return { success, telemetryLines: [success ?
    'PASS: the responder action has no selected natural advance treatment.' :
    'FAIL: responder action is within the selected natural advance treatment.'] };
}

/// Read the physical fourth turn, not a compact partnership auction. Double
/// consumes no bidding level; a natural suit response changes the last contract.
function getNaturalOneNtAdvanceDecision(context: RuleEvalContext): NaturalOneNtAdvanceDecision | null {
  const auction = getNaturalOneNtAdvanceAuction(context);
  if (auction === null) return null;
  const { overcall, responderCall, responseIndex } = auction;
  let responderAction: NaturalOneNtAdvanceDecision['responderAction'];
  let responderSuit: Suit | undefined;
  let lastContract = overcall;
  if (responderCall === 'Pass') {
    responderAction = 'pass';
  } else if (responderCall === 'Double') {
    responderAction = 'negativeDouble';
  } else {
    const response = parseSuitBid(responderCall);
    if (response === null || response.level !== 2 || response.strain === 'NT' ||
        !isLegalCall(responderCall, context.auction.slice(0, responseIndex))) {
      return null;
    }
    responderAction = 'naturalSuit';
    responderSuit = response.strain as Suit;
    lastContract = response;
  }

  const partnerSuit = overcall.strain as Suit;
  const support = context.handFacts.lengths[partnerSuit];
  const hcp = context.handFacts.hcp;
  const supportPoints = context.handFacts.totalPointsWShortage;
  const raise = hcp < 10 && (support === 3 ?
    hcp >= 6 && supportPoints >= 7 && supportPoints <= 10 :
    support >= 4 && hcp >= 4 && supportPoints >= 4 && supportPoints <= 10);
  const newSuits = SUITS.flatMap((suit) => {
    if (suit === partnerSuit || suit === responderSuit || support > 1 || hcp < 7 ||
        context.handFacts.lengths[suit] < 6 || !getIndependentSuitQuality(context, suit).suitable) {
      return [];
    }
    const next = cheapestBidInStrainAfter(lastContract, suit);
    return next !== null && parseSuitBid(next)?.level === 2 &&
      isLegalCall(next, context.auction) ? [next] : [];
  });
  const strongSupport = support >= 3 && (supportPoints >= 11 || hcp >= 10);
  const strongMisfit = responderAction === 'pass' && support < 3 &&
    hcp >= 13 && newSuits.length === 0;
  return { partnerSuit, lastContract, responderAction, responderSuit, hcp, support,
    supportPoints, raise, newSuits, strongSupport, strongMisfit };
}

/// Identify the natural 1NT defense independently of responder's subsequent
/// action. Agreement gating belongs to the declaring rules, not this helper.
function getNaturalOneNtAdvanceAuction(context: AuctionEvalContext):
    { overcall: ParsedSuitBid; responderCall: Call; responseIndex: number } | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'advancing' || opening === null || opening.call !== '1NT' ||
      context.auction.length !== opening.index + 3) return null;
  const overcallCall = context.auction[opening.index + 1];
  const responderCall = context.auction[opening.index + 2];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  if (overcall === null || overcall.level !== 2 || overcall.strain === 'NT' ||
      responderCall === undefined) return null;
  return { overcall, responderCall, responseIndex: opening.index + 2 };
}

/// Klinger's suit-quality score counts length plus A/K/Q, and counts J or 10
/// only if a higher honor is in that suit. Also require existing preempt quality;
/// neither score nor length alone replaces the independent 7-HCP hand minimum.
function getIndependentSuitQuality(context: RuleEvalContext, suit: Suit):
    { score: number; preemptQuality: boolean; suitable: boolean } {
  const ranks = getCardsForSuit(context.hand, suit).map((card) => card.rank);
  const honors = ranks.filter((rank) => rank === 'A' || rank === 'K' || rank === 'Q');
  const jack = ranks.includes('J') && honors.length > 0 ? 1 : 0;
  const ten = ranks.includes('T') && (honors.length > 0 || ranks.includes('J')) ? 1 : 0;
  const score = ranks.length + honors.length + jack + ten;
  const preemptQuality = hasPreemptSuitQuality(context.hand, suit);
  return { score, preemptQuality, suitable: score >= 10 && preemptQuality };
}


//// Advances after a natural sandwich suit overcall

/// A sandwich raise is always economical in partner's actual strain. The declaration's
/// allowed levels and opener-rebid constraint distinguish ordinary and competitive raises.
export function refineSandwichSuitAdvanceRaise (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const info = getNaturalSuitOvercallForSandwichAdvancer(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.latestContract, info.overcall.strain) === call), telemetryLines: [] };
}

/// Evaluate the selected support/strength policy and the public minimum fit. The higher
/// three-card floor applies only to a competitive A/C three-level raise.
export function sandwichSuitAdvanceRaiseApplies (_call: Call, context: RuleEvalContext,
    minSupport: number, minPoints: number, threeCardMinPoints = minPoints): AppliesWhenResult {
  const info = getNaturalSuitOvercallForSandwichAdvancer(context);
  if (info === null) return { success: false, telemetryLines: ['FAIL: missing sandwich suit advance context.'] };
  const suit = info.overcall.strain as Suit;
  const support = context.handFacts.lengths[suit];
  const points = context.handFacts.totalPointsWShortage;
  const minimum = support === 3 ? threeCardMinPoints : minPoints;
  const fit = guaranteedFitRequirement(context, suit, info.partnerMinimum, minSupport + info.partnerMinimum);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'partnerSupport', suit, actual: support, min: minSupport, passed: support >= minSupport },
    { kind: 'totalPoints', actual: points, min: minimum, max: 10, valuation: 'shortage',
      passed: points >= minimum && points <= 10 },
    fit,
  ];
  return { success: requirements.every((check) => check.passed), callEvidence: { requirements },
    telemetryLines: [`Sandwich raise: ${support} trumps, ${points} shortage points, guaranteed ${fit.combinedMinimum} trumps.`] };
}

/// The public new-suit meaning is independent of the acting hand. Exclude every naturally
/// named opposing suit, including opener's subsequent natural second suit, and partner's suit.
export function refineSandwichSuitAdvanceNewSuit (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const info = getNaturalSuitOvercallForSandwichAdvancer(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    getAdvanceNewSuitCandidate(call, info.latestContract,
      [...info.opposingSuits, info.overcall.strain])?.economical === true), telemetryLines: [] };
}

/// Unlike the direct two-/three-level advance, the sandwich new suit is nonforcing.
export function sandwichSuitAdvanceNewSuitApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.strain === 'NT') return { success: false, telemetryLines: [] };
  const suit = bid.strain;
  const length = context.handFacts.lengths[suit];
  const hcp = context.handFacts.hcp;
  const minimum = 10;
  const good = hasPreemptSuitQuality(context.hand, suit);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: hcp, min: minimum, passed: hcp >= minimum },
    { kind: 'suitLength', suit, actual: length, min: 6, passed: length >= 6 },
    { kind: 'goodSuitQuality', suit, passed: good },
  ];
  return { success: requirements.every((check) => check.passed), callEvidence: { requirements,
      advanceNewSuitQuality: { considered: [{ call, length, economical: true, qualityPassed: good,
        ...getAdvancingSuitHonorEvidence(context, suit, true, good) }] } },
    telemetryLines: [`Sandwich new suit: ${hcp} HCP, ${length} cards, good suit ${good}.`] };
}

/// Natural NT after the reviewed sandwich overcall and opener action must stop all opposing
/// natural suits. A further natural NT call names no additional suit.
export function sandwichSuitAdvanceNtApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  const info = getNaturalSuitOvercallForSandwichAdvancer(context);
  if (info === null) return { success: false, telemetryLines: [] };
  const range = call === '1NT' && info.overcall.level === 1 ? { min: 8, max: 11 } :
    call === '3NT' && info.overcall.level === 2 ? { min: 14, max: 17 } : null;
  return evaluateNaturalAdvanceNtRequirements(context, range, info.opposingSuits);
}

/// Do not turn a substantial unsupported hand into automatic Pass. These are scope
/// indicators, not bids or a second evaluation of the constructive rules. A qualifying
/// concrete action takes precedence over the boundary in cross-rule suppression.
export function sandwichSuitAdvanceBoundary (context: RuleEvalContext): AppliesWhenResult {
  const info = getNaturalSuitOvercallForSandwichAdvancer(context);
  if (info === null) return { success: false, telemetryLines: [] };
  const facts = context.handFacts;
  const support = facts.lengths[info.overcall.strain as Suit];
  const points = facts.totalPointsWShortage;
  const cheapest = cheapestBidInStrainAfter(info.latestContract, info.overcall.strain);
  const cheapestLevel = cheapest === null ? 8 : parseSuitBid(cheapest)!.level;
  const strongSupport = support >= 3 && points >= 11;
  // Displaced fit competition is substantial even when values are not invitational.
  const lowerResponse = info.response.level === 1;
  const opponentsRaised = info.response.strain === info.opening.strain && info.response.level === 2;
  const minimumSupport = opponentsRaised || (!lowerResponse && info.openerAction !== 'Pass') ? 4 : 3;
  const minimumPoints = lowerResponse && info.openerAction !== 'Pass' ? (support === 3 ? 8 : 6) : 7;
  const displacedFit = cheapestLevel >= 4 && support >= minimumSupport && points >= minimumPoints;
  const longSuit = SUITS.some((suit) => {
    if (info.opposingSuits.includes(suit) || suit === info.overcall.strain) return false;
    // Use the earlier economical cost as well: an otherwise sound ten-HCP side suit
    // can be displaced beyond the selected two-level treatment by opener's actual rebid.
    const originallyCheapest = cheapestBidInStrainAfter(info.overcall, suit);
    const level = originallyCheapest === null ? 8 : parseSuitBid(originallyCheapest)!.level;
    return facts.lengths[suit] >= 6 && hasPreemptSuitQuality(context.hand, suit) &&
      facts.hcp >= (level <= 2 ? 10 : 12);
  });
  const strongNt = facts.balanced && facts.hcp >= (info.overcall.level === 1 ? 12 : 11) &&
    info.opposingSuits.every((suit) => hasBasicSuitStopper(context, suit));
  return { success: strongSupport || displacedFit || longSuit || strongNt,
    telemetryLines: [`Unsupported competitive advance: strong support ${strongSupport}, displaced fit ${displacedFit}, ` +
      `long suit ${longSuit}, strong stopped NT ${strongNt}.`] };
}

/// Extract the physical calls for already matched natural sandwich rules. The matcher
/// establishes the initial public response/overcall and the opener-rebid meaning; this
/// helper never assumes natural meaning for an unsupported or artificial call.
/// The public minimum is six at three or following a selected higher response (weak
/// jump shift or natural invitation); all other selected two-level bids may show five.
function getNaturalSuitOvercallForSandwichAdvancer (context: AuctionEvalContext): {
    opening: ParsedSuitBid; response: ParsedSuitBid; overcall: ParsedSuitBid; openerAction: Call;
    latestContract: ParsedSuitBid; opposingSuits: Suit[]; partnerMinimum: number } | null {
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'sandwichAdvancing' || openingInfo === null ||
      context.auction.length !== openingInfo.index + 5) return null;
  const responseCall = context.auction[openingInfo.index + 2];
  const overcallCall = context.auction[openingInfo.index + 3];
  const openerAction = context.auction[openingInfo.index + 4];
  const opening = parseSuitBid(openingInfo.call);
  const response = responseCall === undefined ? null : parseSuitBid(responseCall);
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  if (opening === null || opening.strain === 'NT' || response === null || overcall === null ||
      overcall.strain === 'NT' || openerAction === undefined) return null;
  const rebid = parseSuitBid(openerAction);
  if (openerAction !== 'Pass' && rebid === null) return null;
  const opposingSuits: Suit[] = [opening.strain];
  for (const bid of [response, rebid]) {
    if (bid !== null && bid.strain !== 'NT' && !opposingSuits.includes(bid.strain)) opposingSuits.push(bid.strain);
  }
  const higherResponse = responseJump(openingInfo.call, responseCall as SuitBid) > 0 ||
    (response.strain === 'NT' && response.level === 2);
  return { opening, response, overcall, openerAction, latestContract: rebid ?? overcall, opposingSuits,
    partnerMinimum: overcall.level >= 3 || higherResponse ? 6 : 5 };
}


//// Advances after a natural one-level suit overcall

/// Partner's natural suit overcall is not forcing.  With limited values and no available
/// constructive raise, natural new suit, or notrump advance, Pass.  Use the same auction/level
/// checks as the positive advancing rules.  Keep the alternative-action checks coordinated with
/// advance-one-level-suit-overcall-* and advance-two-level-suit-overcall-* simple/preemptive raises
/// rules, support cuebids, one-notrump, and new suits at levels one and two.  The Pass HCP ceiling
/// makes stronger NT and three-level new-suit treatments irrelevant to Pass qualification.
export function naturalSuitOvercallPassApplies (
    _call: Call, context: RuleEvalContext, level: 1 | 2): AppliesWhenResult {
  const info = getNaturalSuitOvercallForAdvancer(context, level);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: Pass needs a natural non-jump suit overcall and responder Pass.',
    ] };
  }
  const hcp = context.handFacts.hcp;
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  const supportPoints = context.handFacts.totalPointsWShortage;
  const hasRaise = level === 1 ?
    support >= 4 || (support >= 3 && supportPoints >= 6) :
    support >= 3 && supportPoints >= 7;
  const hasNotrump = level === 1 && hcp >= 8 && hcp <= 11 &&
    context.handFacts.balanced && hasBasicSuitStopper(context, info.opening.strain as Suit);
  const hasNewSuit = SUITS.some((suit) => {
    if (suit === info.opening.strain || suit === info.overcall.strain ||
        context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.overcall, suit);
    const bid = call === null ? null : parseSuitBid(call);
    return bid !== null && ((level === 1 && bid.level === 1 && hcp >= 8) ||
      (bid.level === 2 && hcp >= 10));
  });
  const success = hcp <= 10 && ! hasRaise && ! hasNotrump && ! hasNewSuit;
  return { success, telemetryLines: [success ?
    'PASS: limited strength with no qualifying raise, new suit, or notrump advance.' :
    'FAIL: stronger values or a constructive advance make this weak Pass inappropriate.'],
    callEvidence: { advancePass: { level, hcp, hasRaise, hasNotrump, hasNewSuit } } };
}

export function refineAdvancerRaise (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 1);
  return {
    calls: info === null ? [] : calls.filter((call) =>
      parseSuitBid(call)?.strain === info.overcall.strain),
    telemetryLines: [],
  };
}

export function refineAdvancerCuebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 1);
  return {
    calls: info === null ? [] : calls.filter((call) =>
      parseSuitBid(call)?.strain === info.opening.strain),
    telemetryLines: [],
  };
}

/// A natural new-suit advance is at the cheapest legal level for that suit.  In
/// particular, a 2-level call is not necessarily economical after every overcall.
export function refineAdvancerNewSuit (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 1);
  return {
    calls: info === null ? [] : calls.filter((call) => {
      const bid = parseSuitBid(call);
      return bid !== null && bid.strain !== 'NT' &&
        bid.strain !== info.opening.strain && bid.strain !== info.overcall.strain &&
        cheapestBidInStrainAfter(info.overcall, bid.strain) === call;
    }),
    telemetryLines: [],
  };
}

/// Natural notrump advances need an opener-suit stopper, balanced shape, and the
/// appropriate range; these are distinct from notrump responses to an opening bid.
export function naturalNotrumpAdvanceApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  return evaluateNaturalNotrumpAdvance(call, context, 1);
}


//// Advances after a natural two-level suit overcall

/// Second advancing family: non-jump natural two-level suit overcalls.  Raising
/// to the three level is a simple raise, not the weak jump raise used after 1-level overcalls.
export function refineAdvancerTwoLevelRaise (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 2);
  return {
    calls: info === null ? [] : calls.filter((call) =>
      parseSuitBid(call)?.strain === info.overcall.strain),
    telemetryLines: [],
  };
}

export function refineAdvancerTwoLevelCuebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 2);
  return {
    calls: info === null ? [] : calls.filter((call) =>
      cheapestBidInStrainAfter(info.overcall, info.opening.strain) === call),
    telemetryLines: [],
  };
}

/// At either the two or three level, the new suit must be the cheapest available
/// bid in that strain; a three-level five-card suit also needs concentrated honors.
export function refineAdvancerTwoLevelNewSuit (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getNaturalSuitOvercallForAdvancer(context, 2);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const candidate = getAdvanceNewSuitCandidate(call, info.overcall,
      [info.opening.strain, info.overcall.strain]);
    if (candidate === null) return [];
    const { bid, economical } = candidate;
    const qualityPassed = bid.level !== 3 ||
      hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit],
      economical, qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit,
        bid.level === 3, qualityPassed) }];
  });
  return {
    calls: considered.filter((item) => item.economical && item.qualityPassed)
      .map((item) => item.call),
    telemetryLines: [],
    callEvidence: { advanceNewSuitQuality: { considered } },
  };
}

/// Public economical new-suit advances do not depend on length or honor quality.
export function twoLevelOvercallNewSuitPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const info = getNaturalSuitOvercallForAdvancer(context, 2);
  return { calls: info === null ? [] : calls.filter((call) =>
    getAdvanceNewSuitCandidate(call, info.overcall,
      [info.opening.strain, info.overcall.strain])?.economical === true) };
}

/// Natural 2NT/3NT advances over a two-level suit overcall require the appropriate
/// strength, balanced shape, and a stopper in the opponents' opening suit.
export function naturalTwoLevelNotrumpAdvanceApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  return evaluateNaturalNotrumpAdvance(call, context, 2);
}


//// Shared natural suit-overcall advance checks

/// Keep NT strength, shape, and stopper evidence with the predicate that decides
/// qualification.  The explanation builder reads these checks without recomputing them.
function evaluateNaturalNotrumpAdvance (call: Call, context: RuleEvalContext,
                                       level: 1 | 2): AppliesWhenResult {
  const info = getNaturalSuitOvercallForAdvancer(context, level);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: natural NT advance requires an eligible natural suit overcall and responder Pass.',
    ] };
  }
  const range = level === 1 ?
    (call === '1NT' ? { min: 8, max: 11 } :
      call === '2NT' ? { min: 12, max: 14 } :
      call === '3NT' ? { min: 15, max: 18 } : null) :
    (call === '2NT' ? { min: 11, max: 13 } :
      call === '3NT' ? { min: 14, max: 17 } : null);
  return evaluateNaturalAdvanceNtRequirements(context, range, [info.opening.strain as Suit]);
}

/// Share the actual HCP, balance and stopper tests between direct and sandwich NT advances.
function evaluateNaturalAdvanceNtRequirements (context: RuleEvalContext,
    range: { min: number; max: number } | null, stopperSuits: Suit[]): AppliesWhenResult {
  const hcp = context.handFacts.hcp;
  const balanced = context.handFacts.balanced;
  const stoppers = stopperSuits.map((suit) => ({ kind: 'stopper' as const, suit,
    passed: hasBasicSuitStopper(context, suit) }));
  const stopper = stoppers.every((check) => check.passed);
  const strength = range !== null && hcp >= range.min && hcp <= range.max;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'balanced', actual: balanced, passed: balanced },
    ...stoppers,
  ];
  if (range !== null) {
    requirements.unshift({ kind: 'hcp', actual: hcp, min: range.min,
      max: range.max, passed: strength });
  }
  const success = strength && balanced && stopper;
  return { success, callEvidence: { requirements },
    telemetryLines: [success ? 'PASS: natural NT advance with range, shape, and stopper.' :
      stopperSuits.length === 1 ?
        'FAIL: natural NT advance needs the proper HCP, balanced shape, and opening-suit stopper.' :
        'FAIL: natural NT advance needs the proper HCP, balanced shape, and all opposing-suit stoppers.'] };
}

/// Advancer after a natural, non-jump suit overcall of the given level, with the
/// opponents' responder passing.  Support one-level suit openings and weak-two openings;
/// jump overcalls and responder interference are excluded.
///
function getNaturalSuitOvercallForAdvancer (context: AuctionEvalContext, level: 1 | 2):
    { opening: ParsedSuitBid; overcall: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'suitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 2] !== 'Pass') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  const weakTwoOpening = ['2D', '2H', '2S'].includes(openingInfo.call);
  if (opening === null || opening.strain === 'NT' ||
      (opening.level !== 1 && ! weakTwoOpening) ||
      overcall === null || overcall.level !== level || overcall.strain === 'NT' ||
      cheapestBidInStrainAfter(opening, overcall.strain) !== overcallCall) {
    return null;
  }
  return { opening, overcall };
}


//// Advances after a takeout Double and responder Pass

/// Public facts shared by ordinary and sandwich takeout suit advances. The direct
/// shape is not used as a guarantee (a strong direct Double can be off-shape).
type TakeoutDoubleAdvanceInfo = {
  opening: ParsedSuitBid;
  // Responder’s contract is doubled in a sandwich auction.
  doubledContract: ParsedSuitBid;
  latestContract: ParsedSuitBid;
  // Publicly promised suits still unbid after opener’s second action.
  unbidSuits: Suit[];
  // Individual guaranteed minima, not the doubler's actual hand or a guessed major.
  promisedMinimum: Record<Suit, number>;
  // Opener Passes (or responder Passes in the direct auction).
  outstanding: boolean;
  sandwich: boolean;
};

/// Select an unbid suit at the cheapest level (jump=0), or exactly one level
/// above it (jump=1). A weak three-card fallback is allowed only when there
/// is no four-card unbid suit; a jump always requires four cards.
export function refineTakeoutDoubleSuitAdvance (calls: Call[], context: RuleEvalContext,
                                                jump: 0 | 1): CallRefinementResult {
  const info = getTakeoutDoubleForAdvancer(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const { opening, latestContract, unbidSuits, outstanding, sandwich } = info;
  const hasFourCardUnbidSuit = unbidSuits.some((suit) => context.handFacts.lengths[suit] >= 4);
  const considered = calls.filter((call) => {
    if (!sandwich) return true;
    const bid = parseSuitBid(call);
    return bid !== null && bid.strain !== 'NT' && unbidSuits.includes(bid.strain);
  }).map((call) => {
    const bid = parseSuitBid(call);
    const suit = bid?.strain;
    const length = suit !== undefined && suit !== 'NT'
      ? context.handFacts.lengths[suit] : 0;
    const cheapest = suit !== undefined && suit !== 'NT'
      ? cheapestBidInStrainAfter(latestContract, suit) : null;
    const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
    const eligible = bid !== null && bid.strain !== 'NT' &&
      unbidSuits.includes(bid.strain) &&
      (length >= 4 || (outstanding && jump === 0 && !hasFourCardUnbidSuit && length === 3)) &&
      parsedCheapest !== null && bid.level === parsedCheapest.level + jump &&
      (outstanding || bid.level <= 2);
    return { call, length, cheapest, eligible };
  });
  const qualifying = considered.filter((item) => item.eligible).map((item) => item.call);
  // Length first; with equal four-card majors prefer H, with equal 5+ majors prefer S.
  qualifying.sort((left, right) => {
    const leftSuit = parseSuitBid(left)!.strain as Suit;
    const rightSuit = parseSuitBid(right)!.strain as Suit;
    const lengthDifference = context.handFacts.lengths[rightSuit] - context.handFacts.lengths[leftSuit];
    if (lengthDifference !== 0) return lengthDifference;
    if (sandwich && jump === 1) {
      const leftMajor = leftSuit === 'H' || leftSuit === 'S';
      const rightMajor = rightSuit === 'H' || rightSuit === 'S';
      if (leftMajor !== rightMajor) return leftMajor ? -1 : 1;
    }
    if (leftSuit === 'H' && rightSuit === 'S') return context.handFacts.lengths.H >= 5 ? 1 : -1;
    if (leftSuit === 'S' && rightSuit === 'H') return context.handFacts.lengths.S >= 5 ? -1 : 1;
    return 0;
  });
  return { calls: qualifying, telemetryLines: [], callEvidence: {
    takeoutSuitSelection: { jump, openingLevel: opening.level, hasFourCardUnbidSuit,
      considered, retainedCalls: qualifying,
      ...(sandwich ? { sandwich: {
        doubledContract: `${info.doubledContract.level}${info.doubledContract.strain}` as SuitBid, outstanding } } : {}) },
  } };
}

/// Without Lebensohl, a direct three-level suit after a weak-two Double can be forced by
/// bidding space, so allow 9-11 as well as 0-8 when the cheapest suit action is already at three.
/// Sandwich minimums also allow 9-11 as fallback when no invitation qualifies.
export function takeoutDoubleMinimumSuitAdvanceApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getTakeoutDoubleForAdvancer(context);
  const bid = parseSuitBid(call);
  const points = context.handFacts.totalPointsWLength;
  const directThreeLevel = info?.opening.level === 2 && bid?.level === 3;
  const max = info?.sandwich === true || directThreeLevel ? 11 : 8;
  const success = info !== null && info.outstanding && points <= max;
  return { success, callEvidence: { requirements: [
    { kind: 'totalPoints', actual: points, hcp: context.handFacts.hcp,
      min: 0, max, valuation: 'length', passed: success },
  ] }, telemetryLines: [success ?
    'PASS: cheapest suit advance has the modeled strength for this takeout-double auction.' :
    'FAIL: cheapest suit advance is too strong for the modeled non-jump range.'] };
}

export function refineTakeoutDoubleCuebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getTakeoutDoubleForAdvancer(context);
  const opening = info?.sandwich === false ? info.opening : null;
  return { calls: opening === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(opening, opening.strain) === call), telemetryLines: [] };
}

export function refineTakeoutDoubleMajorGame (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getTakeoutDoubleForAdvancer(context);
  const opening = info?.sandwich === false ? info.opening : null;
  if (opening === null) return { calls: [], telemetryLines: [] };
  const considered = calls.map((call) => {
    const bid = parseSuitBid(call);
    const length = bid?.strain === 'H' || bid?.strain === 'S'
      ? context.handFacts.lengths[bid.strain] : 0;
    const eligible = bid !== null && bid.level === 4 &&
      (bid.strain === 'H' || bid.strain === 'S') &&
      bid.strain !== opening.strain && length >= 5;
    return { call, length, eligible };
  });
  return { calls: considered.filter((item) => item.eligible).map((item) => item.call),
    telemetryLines: [], callEvidence: { takeoutMajorGame: { considered } } };
}

/// Natural notrump responses to a takeout double have a distinct strength ladder
/// and require a balanced hand with a stopper in the opponents' opening suit.
export function naturalTakeoutDoubleNotrumpAdvanceApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getTakeoutDoubleForAdvancer(context);
  const opening = info?.sandwich === false ? info.opening : null;
  const hcp = context.handFacts.hcp;
  const weakTwoOpening = opening?.level === 2;
  const range = call === '1NT' && !weakTwoOpening ? { min: 8, max: 11 } :
    call === '2NT' ? (weakTwoOpening ? { min: 11, max: 12 } : { min: 12, max: 13 }) :
    call === '3NT' ? (weakTwoOpening ? { min: 13, max: 15 } : { min: 14, max: 16 }) : null;
  const strength = range !== null && hcp >= range.min && hcp <= range.max;
  const balanced = context.handFacts.balanced;
  const openingSuit = opening?.strain as Suit | undefined;
  const stopper = openingSuit !== undefined && hasBasicSuitStopper(context, openingSuit);
  const success = opening !== null && strength && balanced && stopper;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'balanced', actual: balanced, passed: balanced },
    { kind: 'stopper', suit: openingSuit, passed: stopper },
  ];
  if (range !== null) requirements.unshift({ kind: 'hcp', actual: hcp,
    min: range.min, max: range.max, passed: strength });
  return { success, callEvidence: { requirements }, telemetryLines: [success ?
    'PASS: natural NT response to takeout double with range, shape, and stopper.' :
    'FAIL: takeout-double NT advance needs balanced shape, the context-specific HCP range, ' +
    'and a stopper.'] };
}

/// Public suit advances are selected by economy and actual named suits, without the
/// private hand's point count, fit or three-card fallback qualification.
export function refineSandwichTakeoutAdvancePublicMeaning (calls: Call[], context: AuctionEvalContext,
    jump: 0 | 1): CallRefinementResult {
  const info = getTakeoutDoubleForAdvancer(context);
  return { calls: info === null || !info.sandwich ? [] : calls.filter((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT' || !info.unbidSuits.includes(bid.strain)) return false;
    const cheapest = cheapestBidInStrainAfter(info.latestContract, bid.strain);
    return cheapest !== null && bid.level === parseSuitBid(cheapest)!.level + jump &&
      (info.outstanding || bid.level <= 2);
  }), telemetryLines: [] };
}

/// A/C invitations and constructive free advances require a fit guaranteed by the
/// doubler's public shape. The HCP floor applies only to the invitation.
export function sandwichTakeoutFitAdvanceApplies (call: Call, context: RuleEvalContext,
    invitation: boolean): AppliesWhenResult {
  const info = getTakeoutDoubleForAdvancer(context);
  const bid = parseSuitBid(call);
  if (info === null || !info.sandwich || bid === null || bid.strain === 'NT' ||
      !info.unbidSuits.includes(bid.strain) || info.outstanding !== invitation) {
    return { success: false, telemetryLines: [] };
  }
  const points = context.handFacts.totalPointsWLength;
  const hcp = context.handFacts.hcp;
  const min = invitation ? 9 : 6;
  const max = invitation ? 11 : 10;
  const fit = guaranteedFitRequirement(context, bid.strain, info.promisedMinimum[bid.strain], 8);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'totalPoints', actual: points, min, max, valuation: 'length', passed: points >= min && points <= max },
    fit,
  ];
  if (invitation) requirements.push({ kind: 'hcp', actual: hcp, min: 8, passed: hcp >= 8 });
  return { success: requirements.every((check) => check.passed), callEvidence: { requirements },
    telemetryLines: [`Sandwich takeout ${invitation ? 'invitation' : 'free advance'}: ${points} length points, ${hcp} HCP, guaranteed ${fit.combinedMinimum} trumps.`] };
}

/// An outstanding Double demands a response, but a strong hand or no three-card
/// option requires further judgment. Once displaced, recognize substantial hands
/// and otherwise constructive fits forced beyond our economical level coverage.
export function sandwichTakeoutAdvanceBoundary (context: RuleEvalContext): AppliesWhenResult {
  const info = getTakeoutDoubleForAdvancer(context);
  if (info === null || !info.sandwich) return { success: false, telemetryLines: [] };
  const points = context.handFacts.totalPointsWLength;
  const noSuit = info.unbidSuits.every((suit) => context.handFacts.lengths[suit] < 3);
  const displacedFit = !info.outstanding && points >= 6 && points <= 10 && info.unbidSuits.some((suit) => {
    const cheapest = cheapestBidInStrainAfter(info.latestContract, suit);
    return (cheapest === null || parseSuitBid(cheapest)!.level > 2) &&
      context.handFacts.lengths[suit] + info.promisedMinimum[suit] >= 8;
  });
  const strong = points >= (info.outstanding ? 12 : 11);
  return { success: strong || (info.outstanding && noSuit) || displacedFit,
    telemetryLines: [`Sandwich takeout boundary: strong ${strong}, no three-card suit ${noSuit}, displaced fit ${displacedFit}.`] };
}

/// Extract physical calls after the auction matcher establishes their public meanings.
/// The sandwich matcher excludes artificial/unsupported responder and opener actions.
function getTakeoutDoubleForAdvancer (context: AuctionEvalContext): TakeoutDoubleAdvanceInfo | null {
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const opening = parseSuitBid(openingInfo.call);
  if (opening === null || opening.strain === 'NT') return null;
  const promisedMinimum: Record<Suit, number> = { C: 0, D: 0, H: 0, S: 0 };
  if (context.stage === 'advancing') {
    if (getDirectInterference(context.dealer, context.auction) !== 'takeoutDouble' ||
        context.auction.length !== openingInfo.index + 3 ||
        context.auction[openingInfo.index + 1] !== 'Double' || context.auction[openingInfo.index + 2] !== 'Pass' ||
        (opening.level !== 1 && !['2D', '2H', '2S'].includes(openingInfo.call))) return null;
    return { opening, doubledContract: opening, latestContract: opening,
      unbidSuits: SUITS.filter((suit) => suit !== opening.strain), promisedMinimum,
      outstanding: true, sandwich: false };
  }
  if (context.stage !== 'sandwichAdvancing' || opening.level !== 1 ||
      context.auction.length !== openingInfo.index + 5 ||
      context.auction[openingInfo.index + 1] !== 'Pass' || context.auction[openingInfo.index + 3] !== 'Double') return null;
  const response = parseSuitBid(context.auction[openingInfo.index + 2]!);
  const action = context.auction[openingInfo.index + 4]!;
  const rebid = parseSuitBid(action);
  if (response === null || (action !== 'Pass' && rebid === null)) return null;
  const twoUnbid = response.strain !== 'NT' && response.strain !== opening.strain;
  const unbidSuits = SUITS.filter((suit) => suit !== opening.strain && suit !== response.strain && suit !== rebid?.strain);
  for (const suit of unbidSuits) {
    const otherMajor = (opening.strain === 'H' && suit === 'S') || (opening.strain === 'S' && suit === 'H');
    promisedMinimum[suit] = twoUnbid || otherMajor ? 4 : 3;
  }
  return { opening, doubledContract: response, latestContract: rebid ?? response, unbidSuits,
    promisedMinimum, outstanding: action === 'Pass', sandwich: true };
}


//// Advances after responder raises against a suit overcall

/// After a simple raise, Pass is appropriate only when advancer has no constructive support,
/// natural new suit, or responsive Double.  Keep support thresholds coordinated with
/// advance-one-level-suit-overcall-after-responder-raise-* raises and support cuebid rules.  The
/// new-suit helper tracks the corresponding economical new-suit rules; the responsive Double
/// predicate is shared with the positive rule.
export function overcallResponderRaisePassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, 1);
  if (info === null) {
    return { success: false, telemetryLines: ['FAIL: no supported overcall-and-raise auction.'] };
  }
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  const supportPoints = context.handFacts.totalPointsWShortage;
  const hasRaise = (support >= 4 && supportPoints <= 6) ||
    (support >= 3 && supportPoints >= 6);
  const hasResponsiveDouble = responsiveDoubleAfterOvercallRaiseApplies('Double', context).success;
  const hasNewSuit = hasQualifyingNewSuitAfterOvercallRaise(context, info);
  const success = context.handFacts.hcp <= 10 && ! hasRaise && ! hasResponsiveDouble &&
    !hasNewSuit;
  return { success, callEvidence: { competitiveRaisePass: {
    partnerAction: 'overcall', hcp: context.handFacts.hcp, hasRaise,
    hasResponsiveDouble, hasNewSuit } }, telemetryLines: [success ?
    'PASS: no preferred raise, natural new suit, or responsive double.' :
    'FAIL: a descriptive competitive action is available after responder raises.'] };
}

export function refineAdvancerRaiseAfterResponderRaise (
    calls: Call[], context: AuctionEvalContext, jump: 0 | 1): CallRefinementResult {
  return refineAdvancerRaiseAfterResponderRaiseForLevel(calls, context, jump, 1);
}

export function refineAdvancerTwoLevelRaiseAfterResponderRaise (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  return refineAdvancerRaiseAfterResponderRaiseForLevel(calls, context, 0, 2);
}

export function refineAdvancerCuebidAfterResponderRaise (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  return refineAdvancerCuebidAfterResponderRaiseForLevel(calls, context, 1);
}

export function refineAdvancerTwoLevelCuebidAfterResponderRaise (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  return refineAdvancerCuebidAfterResponderRaiseForLevel(calls, context, 2);
}

export function refineAdvancerNewSuitAfterResponderRaise (
    calls: Call[], context: RuleEvalContext, level: 2 | 3): CallRefinementResult {
  return refineAdvancerNewSuitAfterResponderRaiseForLevel(calls, context, level, 1);
}

export function refineAdvancerTwoLevelNewSuitAfterResponderRaise (
    calls: Call[], context: RuleEvalContext, level: 2 | 3): CallRefinementResult {
  return refineAdvancerNewSuitAfterResponderRaiseForLevel(calls, context, level, 2);
}

export function responsiveDoubleAfterOvercallRaiseApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  return responsiveDoubleAfterOvercallRaiseForLevel(context, 1, 7);
}

/// Keep support thresholds coordinated with advance-two-level-suit-overcall-after-responder-raise-*
/// raises and support cuebid rules.  The new-suit helper tracks the corresponding economical
/// new-suit rules; the responsive Double predicate is shared with the positive rule.
export function twoLevelOvercallResponderRaisePassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, 2);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: no supported two-level overcall-and-raise auction.',
    ] };
  }
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  const supportPoints = context.handFacts.totalPointsWShortage;
  const hasRaise = support >= 3 && supportPoints >= 7;
  const hasResponsiveDouble = responsiveDoubleAfterTwoLevelOvercallRaiseApplies('Double', context).success;
  const hasNewSuit = hasQualifyingNewSuitAfterOvercallRaise(context, info);
  const success = context.handFacts.hcp <= 10 && ! hasRaise && ! hasResponsiveDouble &&
    !hasNewSuit;
  return { success, callEvidence: { competitiveRaisePass: {
    partnerAction: 'overcall', hcp: context.handFacts.hcp, hasRaise,
    hasResponsiveDouble, hasNewSuit } }, telemetryLines: [success ?
    'PASS: no preferred raise, natural new suit, or responsive double.' :
    'FAIL: a descriptive competitive action is available after responder raises.'] };
}

export function responsiveDoubleAfterTwoLevelOvercallRaiseApplies (
    _call: Call, context: RuleEvalContext): AppliesWhenResult {
  return responsiveDoubleAfterOvercallRaiseForLevel(context, 2, 9);
}

function refineAdvancerRaiseAfterResponderRaiseForLevel (
    calls: Call[], context: AuctionEvalContext, jump: 0 | 1,
    overcallLevel: 1 | 2): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  if (info === null) return { calls: [], telemetryLines: [] };
  const cheapest = cheapestBidInStrainAfter(info.responderRaise, info.overcall.strain);
  const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
  return { calls: parsedCheapest === null ? [] : calls.filter((call) => {
    const bid = parseSuitBid(call);
    return bid !== null && bid.strain === info.overcall.strain &&
      bid.level === parsedCheapest.level + jump;
  }), telemetryLines: [] };
}

function refineAdvancerCuebidAfterResponderRaiseForLevel (
    calls: Call[], context: AuctionEvalContext, overcallLevel: 1 | 2): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.responderRaise, info.opening.strain) === call),
    telemetryLines: [] };
}

function refineAdvancerNewSuitAfterResponderRaiseForLevel (
    calls: Call[], context: RuleEvalContext, level: 2 | 3,
    overcallLevel: 1 | 2): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const candidate = getAdvanceNewSuitCandidate(call, info.responderRaise,
      [info.opening.strain, info.overcall.strain], level);
    if (candidate === null) return [];
    const { bid, economical } = candidate;
    const qualityPassed = level !== 3 || hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit], economical,
      qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit,
        level === 3, qualityPassed) }];
  });
  return { calls: considered.filter((item) => item.economical && item.qualityPassed)
    .map((item) => item.call), telemetryLines: [],
    callEvidence: { competitiveRaiseNewSuit: { considered } } };
}

/// A responder raise changes the cheapest available level but not the nature of a new suit.
export function advanceNewSuitAfterResponderRaisePublicMeaning (calls: Call[], context: AuctionEvalContext,
    level: 2 | 3, overcallLevel: 1 | 2): { calls: Call[] } {
  const info = getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  return { calls: info === null ? [] : calls.filter((call) =>
    getAdvanceNewSuitCandidate(call, info.responderRaise,
      [info.opening.strain, info.overcall.strain], level)?.economical === true) };
}

/// Responsive Double after a supported simple raise uses the same public auction recognizers.
export function responsiveDoublePublicMeaning (calls: Call[], context: AuctionEvalContext,
    overcallLevel: 1 | 2 | null): { calls: Call[] } {
  const info = overcallLevel === null ? getTakeoutDoubleWithResponderRaise(context) :
    getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  return { calls: info === null ? [] : calls };
}

function responsiveDoubleAfterOvercallRaiseForLevel (
    context: RuleEvalContext, overcallLevel: 1 | 2, minPoints: number): AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderRaise(context, overcallLevel);
  const unbidSuits = info === null ? [] : SUITS.filter((suit) =>
    suit !== info.opening.strain && suit !== info.overcall.strain);
  const support = info === null ? 0 : context.handFacts.lengths[info.overcall.strain as Suit];
  const points = context.handFacts.totalPointsWLength;
  const success = info !== null && support < 3 &&
    points >= minPoints && hasResponsiveShape(context, unbidSuits);
  return { success, callEvidence: info === null ? undefined : { responsiveDouble: {
    partnerAction: 'overcall', points, min: minPoints, partnerSupport: support,
    unbidSuits: unbidSuits.map((suit) => ({ suit, length: context.handFacts.lengths[suit] })),
    passed: success,
  } }, telemetryLines: [success ?
    `PASS: responsive double with ${minPoints}+ length points and both unbid suits.` :
    `FAIL: responsive double needs ${minPoints}+ length points, two four-card unbid suits, ` +
    'and no clear fit.'] };
}

/// Keep suit length, economical level, strength and suit quality coordinated with
/// advance-one-level-suit-overcall-after-responder-raise-new-suit-* and
/// advance-two-level-suit-overcall-after-responder-raise-new-suit-* rules.  These checks feed
/// overcallResponderRaisePassApplies and twoLevelOvercallResponderRaisePassApplies.
function hasQualifyingNewSuitAfterOvercallRaise (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; overcall: ParsedSuitBid; responderRaise: ParsedSuitBid },
): boolean {
  return SUITS.some((suit) => {
    if (suit === info.opening.strain || suit === info.overcall.strain ||
        context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.responderRaise, suit);
    const bid = call === null ? null : parseSuitBid(call);
    if (bid === null) return false;
    if (bid.level === 2) return context.handFacts.hcp >= 10;
    return bid.level === 3 && context.handFacts.hcp >= 12 &&
      hasPreemptSuitQuality(context.hand, suit);
  });
}


//// Advances after responder raises against a takeout Double

/// The below-12-point requirement complements advance-takeout-double-after-responder-raise-strong-cuebid.
/// The new-suit helper tracks the corresponding natural advances; the responsive Double
/// predicate is shared with the positive rule.
export function takeoutResponderRaisePassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getTakeoutDoubleWithResponderRaise(context);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: no supported takeout-double-and-raise auction.',
    ] };
  }
  const points = context.handFacts.totalPointsWLength;
  const hasResponsiveDouble = responsiveDoubleAfterTakeoutRaiseApplies('Double', context).success;
  const hasNewSuit = hasQualifyingNewSuitAfterTakeoutRaise(context, info);
  const success = points < 12 && ! hasResponsiveDouble && !hasNewSuit;
  return { success, callEvidence: { competitiveRaisePass: {
    partnerAction: 'takeoutDouble', hcp: context.handFacts.hcp, hasRaise: points >= 12,
    hasResponsiveDouble, hasNewSuit } }, telemetryLines: [success ?
    'PASS: responder’s raise removes the obligation to advance partner’s takeout double.' :
    'FAIL: values and shape support a descriptive competitive action.'] };
}

export function refineTakeoutNewSuitAfterResponderRaise (
    calls: Call[], context: RuleEvalContext, level: 2 | 3): CallRefinementResult {
  const info = getTakeoutDoubleWithResponderRaise(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.level !== level || bid.strain === 'NT' ||
        bid.strain === info.opening.strain) return [];
    const qualityPassed = level !== 3 || hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit],
      economical: cheapestBidInStrainAfter(info.responderRaise, bid.strain) === call,
      qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit,
        level === 3, qualityPassed) }];
  });
  return { calls: considered.filter((item) => item.economical && item.qualityPassed)
    .map((item) => item.call), telemetryLines: [],
    callEvidence: { competitiveRaiseNewSuit: { considered } } };
}

export function refineTakeoutCuebidAfterResponderRaise (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getTakeoutDoubleWithResponderRaise(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.responderRaise, info.opening.strain) === call),
    telemetryLines: [] };
}

export function responsiveDoubleAfterTakeoutRaiseApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getTakeoutDoubleWithResponderRaise(context);
  const points = context.handFacts.totalPointsWLength;
  const unbidSuits = info === null ? [] : SUITS.filter((suit) => suit !== info.opening.strain);
  const success = info !== null && points >= 6 && points <= 11 &&
    hasResponsiveShape(context, unbidSuits);
  return { success, callEvidence: info === null ? undefined : { responsiveDouble: {
    partnerAction: 'takeoutDouble', points, min: 6, max: 11,
    unbidSuits: unbidSuits.map((suit) => ({ suit, length: context.handFacts.lengths[suit] })),
    passed: success,
  } }, telemetryLines: [success ?
    'PASS: responsive double asks partner to choose among the unbid suits.' :
    'FAIL: responsive double needs 6-11 length points and at least two four-card unbid suits.'] };
}

/// Keep length, points, economical level and suit quality coordinated with the two
/// advance-takeout-double-after-responder-raise-new-suit-* rules used to exclude Pass.
function hasQualifyingNewSuitAfterTakeoutRaise (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; responderRaise: ParsedSuitBid },
): boolean {
  const points = context.handFacts.totalPointsWLength;
  return SUITS.some((suit) => {
    if (suit === info.opening.strain || context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.responderRaise, suit);
    const bid = call === null ? null : parseSuitBid(call);
    if (bid === null) return false;
    if (bid.level === 2) return points >= 6 && points <= 11;
    return bid.level === 3 && points >= 9 && points <= 11 &&
      hasPreemptSuitQuality(context.hand, suit);
  });
}


//// Shared shape checks after responder raises

function hasResponsiveShape (context: RuleEvalContext, unbidSuits: Suit[]): boolean {
  const fourCardSuits = unbidSuits.filter((suit) => context.handFacts.lengths[suit] >= 4);
  return fourCardSuits.length >= 2 &&
    unbidSuits.every((suit) => context.handFacts.lengths[suit] < 5);
}


//// Advances after a preemptive response

export function responderPreemptiveActionPassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const kind = getResponderPreemptiveAction(context);
  const success = kind !== null && context.handFacts.hcp <= 10;
  return { success, callEvidence: kind === null ? undefined : { requirements: [
    { kind: 'hcp', actual: context.handFacts.hcp, max: 10,
      passed: context.handFacts.hcp <= 10 },
  ] }, telemetryLines: [success ?
    'PASS: responder’s jump removes any obligation to advance with limited strength.' :
    'FAIL: no modeled responder jump or strength warrants a separate competitive judgment.'] };
}

export function responderPreemptiveActionBoundaryApplies (context: RuleEvalContext):
    AppliesWhenResult {
  const success = getResponderPreemptiveAction(context) !== null &&
    context.handFacts.hcp > 10;
  return { success, telemetryLines: [success ?
    'PASS: stronger advance over responder’s jump requires unmodeled competitive judgment.' :
    'FAIL: not an unresolved stronger response to a modeled preemptive jump.'] };
}

/// Identify responder actions for which this trainer has deliberately omitted the
/// subsequent competitive advance. Only the physical auction decides the boundary;
/// it never determines that Pass or any other legal call is preferred.
export function unsupportedResponderActionAdvanceBoundary (context: RuleEvalContext):
    AppliesWhenResult {
  if (context.stage !== 'advancing') return { success: false, telemetryLines: [] };
  const info = getOpeningCallInfo(context.dealer, context.auction);
  if (info === null || context.auction.length !== info.index + 3) {
    return { success: false, telemetryLines: [] };
  }
  const opening = parseSuitBid(info.call);
  const action = context.auction[info.index + 1];
  const responseCall = context.auction[info.index + 2];
  const response = responseCall === undefined ? null : parseSuitBid(responseCall);
  const interference = getDirectInterference(context.dealer, context.auction);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      response === null || responseCall === undefined) {
    return { success: false, telemetryLines: [] };
  }
  const overcall = action === undefined ? null : parseSuitBid(action);
  const naturalOvercall = interference === 'suitOvercall' && overcall !== null &&
    overcall.strain !== 'NT' && (overcall.level === 1 || overcall.level === 2) &&
    cheapestBidInStrainAfter(opening, overcall.strain) === action;
  const takeoutDouble = interference === 'takeoutDouble' && action === 'Double';
  if (! naturalOvercall && ! takeoutDouble) {
    return { success: false, telemetryLines: [] };
  }
  let reason: string | null = null;
  if (naturalOvercall && overcall !== null && response.strain === overcall.strain &&
      cheapestBidInStrainAfter(overcall, response.strain) === responseCall) {
    reason = 'artificial support cuebid';
  } else if (takeoutDouble && responseCall === '2NT') {
    reason = 'Jordan 2NT support raise';
  } else if (naturalOvercall && response.strain === 'NT' && response.level >= 2) {
    reason = 'higher natural notrump response';
  } else if (response.strain === opening.strain && response.level >= 4) {
    reason = 'high-level raise';
  }
  return { success: reason !== null, telemetryLines: [reason === null ?
    'FAIL: no identified omitted responder-action advance.' :
    `PASS: ${reason} requires an unmodeled competitive continuation.`] };
}

/// Responder's modeled preemptive jump raise or weak jump shift takes bidding room away.
/// This treatment stops with an ordinary weak Pass, or explains stronger judgment cases.
function getResponderPreemptiveAction (context: RuleEvalContext):
    'suitOvercall' | 'takeoutDouble' | null {
  if (context.stage !== 'advancing') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3) return null;
  const opening = parseSuitBid(openingInfo.call);
  const responderCall = context.auction[openingInfo.index + 2];
  const responder = responderCall === undefined ? null : parseSuitBid(responderCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      responder === null || responder.strain === 'NT') return null;
  const interference = getDirectInterference(context.dealer, context.auction);
  const overcallCall = context.auction[openingInfo.index + 1];
  if (overcallCall === undefined) return null;
  if (interference === 'suitOvercall') {
    const overcall = parseSuitBid(overcallCall);
    if (overcall === null || overcall.strain === 'NT' ||
        (overcall.level !== 1 && overcall.level !== 2) ||
        cheapestBidInStrainAfter(opening, overcall.strain) !== overcallCall ||
        responder.strain !== opening.strain) return null;
    const cheapest = cheapestBidInStrainAfter(overcall, opening.strain);
    const lowest = cheapest === null ? null : parseSuitBid(cheapest);
    return lowest !== null && responder.level === lowest.level + 1 ? 'suitOvercall' : null;
  }
  if (interference !== 'takeoutDouble' || overcallCall !== 'Double') return null;
  const cheapest = cheapestBidInStrainAfter(opening, responder.strain);
  const lowest = cheapest === null ? null : parseSuitBid(cheapest);
  return lowest !== null && responder.level === lowest.level + 1 ? 'takeoutDouble' : null;
}


//// Advances after responder acts naturally against a suit overcall

/// After responder bids naturally, prefer Pass only when advancer has no meaningful raise or
/// side-suit action in the available bidding space.  Keep support thresholds coordinated with
/// advance-*-suit-overcall-after-responder-natural-action-* simple/preemptive raises and support
/// cuebid rules.  The new-suit helper tracks economical new-suit rules; the NT qualification is
/// shared with the positive treatment.
export function overcallResponderNaturalActionPassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel(context);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: no supported natural responder action after a suit overcall.',
    ] };
  }
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  const supportPoints = context.handFacts.totalPointsWShortage;
  const hasSupportAction = info.overcall.level === 1 ?
    support >= 4 || (support >= 3 && supportPoints >= 6) :
    support >= 3 && supportPoints >= 7;
  const hasNewSuit = hasQualifyingNewSuitAfterResponderNaturalAction(context, info);
  const hasNotrump = naturalNotrumpAfterResponderActionApplies('1NT', context).success;
  const success = context.handFacts.hcp <= 10 && ! hasSupportAction &&
    ! hasNewSuit && ! hasNotrump;
  return { success, callEvidence: { competitiveNaturalPass: {
    partnerAction: 'overcall', hcp: context.handFacts.hcp,
    lengthPoints: context.handFacts.totalPointsWLength,
    hasRaise: hasSupportAction, hasNewSuit, hasNotrump,
  } }, telemetryLines: [success ?
    'PASS: responder has acted and no modeled natural competitive action is preferred.' :
    'FAIL: strength, fit, or a natural new suit supports a competitive action.'] };
}

export function refineAdvancerRaiseAfterResponderNaturalAction (
    calls: Call[], context: AuctionEvalContext, overcallLevel: 1 | 2, jump: 0 | 1):
    CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNaturalAction(context, overcallLevel);
  if (info === null) return { calls: [], telemetryLines: [] };
  const cheapest = cheapestBidInStrainAfter(info.responderAction, info.overcall.strain);
  const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
  return { calls: parsedCheapest === null ? [] : calls.filter((call) => {
    const bid = parseSuitBid(call);
    return bid !== null && bid.strain === info.overcall.strain &&
      bid.level === parsedCheapest.level + jump;
  }), telemetryLines: [] };
}

export function refineAdvancerCuebidAfterResponderNaturalAction (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.responderAction, info.opening.strain) === call),
    telemetryLines: [] };
}

export function refineAdvancerNewSuitAfterResponderNaturalAction (
    calls: Call[], context: RuleEvalContext, level: 1 | 2 | 3): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const candidate = getAdvanceNewSuitCandidate(call, info.responderAction,
      [info.opening.strain, info.overcall.strain, info.responderAction.strain], level);
    if (candidate === null) return [];
    const { bid, economical } = candidate;
    const qualityPassed = level !== 3 || hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit], economical,
      qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit,
        level === 3, qualityPassed) }];
  });
  return { calls: considered.filter((item) => item.economical && item.qualityPassed)
    .map((item) => item.call), telemetryLines: [],
    callEvidence: { competitiveNaturalNewSuit: { considered } } };
}


/// New suit after a natural responder action excludes all three named strains.
export function advanceNewSuitAfterNaturalActionPublicMeaning (calls: Call[], context: AuctionEvalContext,
    level: 1 | 2 | 3): { calls: Call[] } {
  const info = getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    getAdvanceNewSuitCandidate(call, info.responderAction,
      [info.opening.strain, info.overcall.strain, info.responderAction.strain], level)?.economical === true) };
}


//// Advances after responder acts naturally against a takeout Double

/// The 11-point ceiling complements advance-takeout-double-after-responder-natural-action-strong-cuebid.
/// The new-suit helper tracks the corresponding natural advances; NT qualification is shared.
export function takeoutResponderNaturalActionPassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getTakeoutDoubleWithResponderNaturalAction(context);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: no supported natural responder action after a takeout double.',
    ] };
  }
  const points = context.handFacts.totalPointsWLength;
  const hasNewSuit = hasQualifyingNewSuitAfterTakeoutResponderNaturalAction(context, info);
  const hasNotrump = naturalNotrumpAfterResponderActionApplies('1NT', context).success;
  const success = points <= 11 && ! hasNewSuit && ! hasNotrump;
  return { success, callEvidence: { competitiveNaturalPass: {
    partnerAction: 'takeoutDouble', hcp: context.handFacts.hcp,
    lengthPoints: points, hasRaise: false, hasNewSuit, hasNotrump,
  } }, telemetryLines: [success ?
    'PASS: responder has acted, so a weak hand need not advance the takeout double.' :
    'FAIL: values and a natural suit or strong cuebid support further action.'] };
}

export function refineTakeoutNewSuitAfterResponderNaturalAction (
    calls: Call[], context: RuleEvalContext, level: 1 | 2 | 3): CallRefinementResult {
  const info = getTakeoutDoubleWithResponderNaturalAction(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.level !== level || bid.strain === 'NT' ||
        bid.strain === info.opening.strain || bid.strain === info.responderAction.strain)
      return [];
    const qualityPassed = level !== 3 || hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit],
      economical: cheapestBidInStrainAfter(info.responderAction, bid.strain) === call,
      qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit,
        level === 3, qualityPassed) }];
  });
  return { calls: considered.filter((item) => item.economical && item.qualityPassed)
    .map((item) => item.call), telemetryLines: [],
    callEvidence: { competitiveNaturalNewSuit: { considered } } };
}

export function refineTakeoutCuebidAfterResponderNaturalAction (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const info = getTakeoutDoubleWithResponderNaturalAction(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.responderAction, info.opening.strain) === call),
    telemetryLines: [] };
}


//// Natural notrump advances after responder acts

/// Natural NT after responder acts remains descriptive rather than penalty-oriented.
/// A raised opening suit requires its stopper; two named natural suits require both.
/// Jump raises/shifts are deliberately excluded from these ordinary NT ranges.
export function naturalNotrumpAfterResponderActionApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const suitRaise = getNaturalSuitOvercallWithResponderRaise(context, 1) ??
    getNaturalSuitOvercallWithResponderRaise(context, 2);
  const suitNatural = getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel(context);
  const doubleRaise = getTakeoutDoubleWithResponderRaise(context);
  const doubleNatural = getTakeoutDoubleWithResponderNaturalAction(context);
  const info = suitRaise ?? suitNatural ?? doubleRaise ?? doubleNatural;
  const hcp = context.handFacts.hcp;
  const afterDouble = doubleRaise !== null || doubleNatural !== null;
  const rangeMatches = call === '1NT' ? hcp >= 8 && hcp <= 11 :
    call === '2NT' ? (afterDouble ? hcp >= 12 && hcp <= 13 : hcp >= 12 && hcp <= 14) :
    call === '3NT' && (afterDouble ? hcp >= 14 && hcp <= 16 : hcp >= 15 && hcp <= 18);
  const lastCall = context.auction[context.auction.length - 1];
  const lastBid = lastCall === undefined ? null : parseSuitBid(lastCall);
  const levelAllowed = lastBid !== null && isLegalCall(call, context.auction) &&
    (call !== '1NT' || lastBid.level === 1) &&
    (call !== '2NT' || lastBid.level <= 2) && lastBid.level <= 3;
  const opponentSuits = info === null ? [] : [info.opening.strain as Suit];
  if (suitNatural !== null && suitNatural.responderAction.strain !== 'NT') {
    opponentSuits.push(suitNatural.responderAction.strain as Suit);
  }
  if (doubleNatural !== null && doubleNatural.responderAction.strain !== 'NT') {
    opponentSuits.push(doubleNatural.responderAction.strain as Suit);
  }
  const stoppedSuits = opponentSuits.map((suit) =>
    ({ kind: 'stopper' as const, suit, passed: hasBasicSuitStopper(context, suit) }));
  const range = call === '1NT' ? { min: 8, max: 11 } : call === '2NT' ?
    (afterDouble ? { min: 12, max: 13 } : { min: 12, max: 14 }) :
    (afterDouble ? { min: 14, max: 16 } : { min: 15, max: 18 });
  const success = info !== null && levelAllowed && rangeMatches && context.handFacts.balanced &&
    stoppedSuits.every((item) => item.passed);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: hcp, min: range.min, max: range.max, passed: rangeMatches },
    { kind: 'balanced', actual: context.handFacts.balanced,
      passed: context.handFacts.balanced },
    ...stoppedSuits,
  ];
  return { success, callEvidence: info === null ? undefined : {
    requirements, competitiveNotrump: { levelAllowed },
  }, telemetryLines: [success ?
    'PASS: natural competitive NT with appropriate strength, shape, and opponent-suit stoppers.' :
    'FAIL: natural competitive NT needs a supported simple raise/natural action, legal level, ' +
    'balanced strength, and stoppers in every naturally named opponent suit.'] };
}


//// Shared auction and hand checks after responder acts

/// Keep suit length, economical level, strength and suit quality coordinated with
/// advance-suit-overcall-after-responder-natural-action-new-suit-* rules; these checks exclude Pass.
function hasQualifyingNewSuitAfterResponderNaturalAction (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; overcall: ParsedSuitBid; responderAction: ParsedSuitBid },
): boolean {
  return SUITS.some((suit) => {
    if (suit === info.opening.strain || suit === info.overcall.strain ||
        suit === info.responderAction.strain || context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.responderAction, suit);
    const bid = call === null ? null : parseSuitBid(call);
    if (bid === null) return false;
    if (bid.level === 1) return context.handFacts.hcp >= 8;
    if (bid.level === 2) return context.handFacts.hcp >= 10;
    return bid.level === 3 && context.handFacts.hcp >= 12 &&
      hasPreemptSuitQuality(context.hand, suit);
  });
}

function getNaturalSuitOvercallWithResponderNaturalActionAtEitherLevel (context: AuctionEvalContext):
    { opening: ParsedSuitBid; overcall: ParsedSuitBid; responderAction: ParsedSuitBid } | null {
  return getNaturalSuitOvercallWithResponderNaturalAction(context, 1) ??
    getNaturalSuitOvercallWithResponderNaturalAction(context, 2);
}

/// Responder has bid a natural new suit or 1NT after a natural, non-jump suit overcall
/// by advancer's partner.  Raises, cuebids, and other responder actions are handled by
/// other families or intentionally remain unsupported.
///
function getNaturalSuitOvercallWithResponderNaturalAction (
    context: AuctionEvalContext,
    overcallLevel: 1 | 2,
): { opening: ParsedSuitBid; overcall: ParsedSuitBid; responderAction: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'suitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3) {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const responderCall = context.auction[openingInfo.index + 2];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  const responderAction = responderCall === undefined ? null : parseSuitBid(responderCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.level !== overcallLevel || overcall.strain === 'NT' ||
      responderAction === null ||
      cheapestBidInStrainAfter(opening, overcall.strain) !== overcallCall) {
    return null;
  }
  const naturalOneNt = responderCall === '1NT' && overcallLevel === 1;
  const naturalNewSuit = responderAction.strain !== 'NT' &&
    responderAction.strain !== opening.strain && responderAction.strain !== overcall.strain &&
    cheapestBidInStrainAfter(overcall, responderAction.strain) === responderCall;
  return naturalOneNt || naturalNewSuit ? { opening, overcall, responderAction } : null;
}

/// Keep suit length, economical level, strength and suit quality coordinated with
/// advance-takeout-double-after-responder-natural-action-new-suit-* rules; these checks exclude
/// Pass.
function hasQualifyingNewSuitAfterTakeoutResponderNaturalAction (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; responderAction: ParsedSuitBid },
): boolean {
  const points = context.handFacts.totalPointsWLength;
  return SUITS.some((suit) => {
    if (suit === info.opening.strain || suit === info.responderAction.strain ||
        context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.responderAction, suit);
    const bid = call === null ? null : parseSuitBid(call);
    if (bid === null) return false;
    if (bid.level === 1 || bid.level === 2) return points >= 6 && points <= 11;
    return bid.level === 3 && points >= 9 && points <= 11 &&
      hasPreemptSuitQuality(context.hand, suit);
  });
}

/// Responder has bid an economical natural new suit or 1NT after advancer's partner
/// made a takeout double.  Because responder has acted, advancer is no longer compelled
/// to choose a suit with a weak hand.
///
function getTakeoutDoubleWithResponderNaturalAction (context: AuctionEvalContext):
    { opening: ParsedSuitBid; responderAction: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'takeoutDouble') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 1] !== 'Double') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const responderCall = context.auction[openingInfo.index + 2];
  const responderAction = responderCall === undefined ? null : parseSuitBid(responderCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      responderAction === null) {
    return null;
  }
  const naturalOneNt = responderCall === '1NT';
  const naturalNewSuit = responderAction.strain !== 'NT' &&
    responderAction.strain !== opening.strain &&
    cheapestBidInStrainAfter(opening, responderAction.strain) === responderCall;
  return naturalOneNt || naturalNewSuit ? { opening, responderAction } : null;
}

/// A simple raise by opener's partner changes advancer's obligations.  These helpers
/// recognize the real competitive auction instead of treating it like the earlier Pass cases.
///
function getNaturalSuitOvercallWithResponderRaise (context: AuctionEvalContext, overcallLevel: 1 | 2):
    { opening: ParsedSuitBid; overcall: ParsedSuitBid; responderRaise: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'suitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3) {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const responderCall = context.auction[openingInfo.index + 2];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  const responderRaise = responderCall === undefined ? null : parseSuitBid(responderCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.level !== overcallLevel || overcall.strain === 'NT' ||
      responderRaise === null || responderRaise.strain !== opening.strain ||
      cheapestBidInStrainAfter(opening, overcall.strain) !== overcallCall ||
      cheapestBidInStrainAfter(overcall, opening.strain) !== responderCall) {
    return null;
  }
  return { opening, overcall, responderRaise };
}

function getTakeoutDoubleWithResponderRaise (context: AuctionEvalContext):
    { opening: ParsedSuitBid; responderRaise: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'takeoutDouble') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 1] !== 'Double') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const responderCall = context.auction[openingInfo.index + 2];
  const responderRaise = responderCall === undefined ? null : parseSuitBid(responderCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      responderRaise === null || responderRaise.strain !== opening.strain ||
      cheapestBidInStrainAfter(opening, opening.strain) !== responderCall) {
    return null;
  }
  return { opening, responderRaise };
}


//// Advances after responder makes a negative Double

/// Keep support thresholds coordinated with advance-*-suit-overcall-after-negative-double-*
/// simple/preemptive raises and support cuebid rules.  The NT and new-suit helpers are also used by
/// strengthRedoubleAfterNegativeDoubleApplies.
export function overcallNegativeDoublePassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: no supported negative-Double auction after a natural suit overcall.',
    ] };
  }
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  const supportPoints = context.handFacts.totalPointsWShortage;
  const hasSupportAction = info.overcall.level === 1 ?
    support >= 4 || (support >= 3 && supportPoints >= 6) :
    support >= 3 && supportPoints >= 7;
  const hasNaturalNotrump = hasNaturalNotrumpAfterNegativeDouble(context, info);
  const hasNewSuit = hasSelectedNewSuitAfterNegativeDouble(context, info);
  const success = context.handFacts.hcp < 10 && ! hasSupportAction &&
    ! hasNaturalNotrump && ! hasNewSuit;
  return { success, telemetryLines: [success ?
    'PASS: responder’s negative Double leaves no preferred constructive advance.' :
    'FAIL: strength, fit, notrump shape, or a clear side suit supports another action.'],
    callEvidence: { negativeDoublePass: { hcp: context.handFacts.hcp,
      hasSupportAction, hasNaturalNotrump, hasNewSuit } } };
}

export function refineAdvancerRaiseAfterNegativeDouble (
    calls: Call[], context: AuctionEvalContext, overcallLevel: 1 | 2, jump: 0 | 1):
    CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context, overcallLevel);
  if (info === null) return { calls: [], telemetryLines: [] };
  const cheapest = cheapestBidInStrainAfter(info.overcall, info.overcall.strain);
  const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
  return { calls: parsedCheapest === null ? [] : calls.filter((call) => {
    const bid = parseSuitBid(call);
    return bid !== null && bid.strain === info.overcall.strain &&
      bid.level === parsedCheapest.level + jump;
  }), telemetryLines: [] };
}

export function refineAdvancerCuebidAfterNegativeDouble (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    cheapestBidInStrainAfter(info.overcall, info.opening.strain) === call),
    telemetryLines: [] };
}

export function naturalNotrumpAfterNegativeDoubleApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  if (info === null) {
    return { success: false, telemetryLines: [
      'FAIL: natural NT needs the supported negative-Double auction.',
    ] };
  }
  const balanced = context.handFacts.balanced;
  const stopped = hasBasicSuitStopper(context, info.opening.strain as Suit);
  const hcp = context.handFacts.hcp;
  const min = info.overcall.level === 1 ? (call === '1NT' ? 8 : 12) : 11;
  const max = info.overcall.level === 1 ? (call === '1NT' ? 11 : 14) : 13;
  const availableLevel = info.overcall.level === 1 ?
    call === '1NT' || call === '2NT' : call === '2NT';
  const success = availableLevel && hcp >= min && hcp <= max && balanced && stopped;
  return { success, telemetryLines: [success ?
    'PASS: natural NT advance has the modeled range, balance, and opener-suit stopper.' :
    'FAIL: natural NT needs the proper level, strength, balance, and opener-suit stopper.'],
    callEvidence: { requirements: [
      { kind: 'hcp', actual: hcp, min, max, passed: hcp >= min && hcp <= max },
      { kind: 'balanced', actual: balanced, passed: balanced },
      { kind: 'stopper', suit: info.opening.strain as Suit, passed: stopped },
    ], competitiveNotrump: { levelAllowed: availableLevel } } };
}

export function refineSelectedNewSuitAfterNegativeDouble (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const impliedSuits = getNegativeDoubleImpliedSuits(info.opening, info.overcall);
  const considered = calls.flatMap((call) => {
    const publicFacts = getNegativeDoubleNewSuitFacts(call, info.overcall, impliedSuits);
    if (publicFacts === null) return [];
    return [{ call, suit: publicFacts.suit, length: context.handFacts.lengths[publicFacts.suit],
      economical: publicFacts.economical, impliedByDouble: publicFacts.impliedByDouble }];
  });
  return { calls: considered.filter((item) => item.economical &&
    item.suit !== info.opening.strain && item.suit !== info.overcall.strain &&
    !item.impliedByDouble).map((item) => item.call), telemetryLines: [],
    callEvidence: { negativeDoubleNewSuit: { impliedSuits, considered } } };
}

/// A new suit is distinct from the opponents' named and implied negative-Double suits.
export function advanceNewSuitAfterNegativeDoublePublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  if (info === null) return { calls: [] };
  const impliedSuits = getNegativeDoubleImpliedSuits(info.opening, info.overcall);
  return { calls: calls.filter((call) => {
    const facts = getNegativeDoubleNewSuitFacts(call, info.overcall, impliedSuits);
    return facts !== null && facts.economical && !facts.impliedByDouble &&
      facts.suit !== info.opening.strain && facts.suit !== info.overcall.strain;
  }) };
}

function getNegativeDoubleNewSuitFacts (call: Call, overcall: ParsedSuitBid, impliedSuits: Suit[]):
    { suit: Suit; economical: boolean; impliedByDouble: boolean } | null {
  const bid = parseSuitBid(call);
  if (bid === null || bid.strain === 'NT') return null;
  const suit = bid.strain as Suit;
  return { suit, economical: bid.level === 2 && cheapestBidInStrainAfter(overcall, suit) === call,
    impliedByDouble: impliedSuits.includes(suit) };
}

/// A strength-showing Redouble is the fallback with values when support,
/// a stopped notrump call, and an eligible new suit are unavailable.
/// The alternative-action helpers track the corresponding positive support-cuebid,
/// natural-notrump and new-suit-two-level rules in advance-suit-overcall-after-negative-double-*;
/// Redouble excludes these stronger descriptive actions, not every possible raise.
export function strengthRedoubleAfterNegativeDoubleApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getNaturalSuitOvercallWithResponderNegativeDouble(context);
  if (info === null) return { success: false, telemetryLines: [
    'FAIL: Redouble requires the supported negative-Double auction.',
  ] };
  const hcp = context.handFacts.hcp;
  const hasSupportCuebid = hasStrongSupportCuebidAfterNegativeDouble(context, info);
  const hasNaturalNotrump = hasNaturalNotrumpAfterNegativeDouble(context, info);
  const hasNewSuit = hasSelectedNewSuitAfterNegativeDouble(context, info);
  const success = hcp >= 10 && ! hasSupportCuebid && ! hasNaturalNotrump && ! hasNewSuit;
  return { success, telemetryLines: [success ?
    'PASS: Redouble shows 10+ HCP when no clearer strong support, NT, or side-suit call applies.' :
    'FAIL: Redouble needs 10+ HCP and no preferred descriptive action.'],
    callEvidence: { negativeDoubleRedouble: { hcp, hasSupportCuebid,
      hasNaturalNotrump, hasNewSuit } } };
}

/// Keep suit length, HCP, economical level and exclusion of implied opponent suits coordinated with
/// advance-suit-overcall-after-negative-double-new-suit-two-level rule.
function hasSelectedNewSuitAfterNegativeDouble (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; overcall: ParsedSuitBid },
): boolean {
  const impliedSuits = getNegativeDoubleImpliedSuits(info.opening, info.overcall);
  return SUITS.some((suit) => {
    if (suit === info.opening.strain || suit === info.overcall.strain ||
        impliedSuits.includes(suit) || context.handFacts.lengths[suit] < 5) {
      return false;
    }
    const call = cheapestBidInStrainAfter(info.overcall, suit);
    const bid = call === null ? null : parseSuitBid(call);
    return bid !== null && bid.level === 2 && context.handFacts.hcp >= 10;
  });
}

/// Keep HCP ranges, balance and stopper requirements coordinated with
/// advance-suit-overcall-after-negative-double-natural-notrump rule.
function hasNaturalNotrumpAfterNegativeDouble (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; overcall: ParsedSuitBid },
): boolean {
  if (! context.handFacts.balanced ||
      ! hasBasicSuitStopper(context, info.opening.strain as Suit)) {
    return false;
  }
  const hcp = context.handFacts.hcp;
  if (info.overcall.level === 1) return hcp >= 8 && hcp <= 14;
  return hcp >= 11 && hcp <= 13;
}

/// Keep support length and support points coordinated with
/// advance-suit-overcall-after-negative-double-support-cuebid rule.
function hasStrongSupportCuebidAfterNegativeDouble (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; overcall: ParsedSuitBid },
): boolean {
  const support = context.handFacts.lengths[info.overcall.strain as Suit];
  return support >= 3 && context.handFacts.totalPointsWShortage >= 11;
}

/// Responder's negative Double after a natural suit overcall is artificial and does not
/// consume bidding space.  These helpers preserve the actual overcall level and let advancer
/// choose among support, notrump, a clear side suit, Pass, or a strength-showing Redouble.
///
function getNaturalSuitOvercallWithResponderNegativeDouble (
    context: AuctionEvalContext,
    overcallLevel?: 1 | 2,
): { opening: ParsedSuitBid; overcall: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'suitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 2] !== 'Double') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' ||
      (overcall.level !== 1 && overcall.level !== 2) ||
      (overcallLevel !== undefined && overcall.level !== overcallLevel) ||
      cheapestBidInStrainAfter(opening, overcall.strain) !== overcallCall) {
    return null;
  }
  return { opening, overcall };
}


//// Advance after responder Redoubles partner's takeout Double

/// When responder Redoubles partner's takeout Double, escape in the cheapest
/// practical unbid suit, preferring four cards and allowing a three-card fallback.
export function refineTakeoutEscapeAfterResponderRedouble (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const opening = getTakeoutDoubleWithResponderRedouble(context);
  if (opening === null) return { calls: [], telemetryLines: [] };
  const unbidSuits = SUITS.filter((suit) => suit !== opening.strain);
  const hasFourCardUnbidSuit = unbidSuits.some((suit) => context.handFacts.lengths[suit] >= 4);
  const considered = calls.flatMap((call) => {
    const bid = parseSuitBid(call);
    if (bid === null || bid.strain === 'NT') return [];
    const suit = bid.strain as Suit;
    const length = context.handFacts.lengths[suit];
    const cheapest = cheapestBidInStrainAfter(opening, suit);
    return [{ call, length, cheapest,
      eligible: suit !== opening.strain && cheapest === call &&
        (length >= 4 || (!hasFourCardUnbidSuit && length === 3)) }];
  });
  const qualifying = considered.filter((item) => item.eligible).map((item) => item.call);
  qualifying.sort((left, right) => {
    const leftSuit = parseSuitBid(left)!.strain as Suit;
    const rightSuit = parseSuitBid(right)!.strain as Suit;
    const lengthDifference =
      context.handFacts.lengths[rightSuit] - context.handFacts.lengths[leftSuit];
    if (lengthDifference !== 0) return lengthDifference;
    if (leftSuit === 'H' && rightSuit === 'S') return context.handFacts.lengths.H >= 5 ? 1 : -1;
    if (leftSuit === 'S' && rightSuit === 'H') return context.handFacts.lengths.S >= 5 ? -1 : 1;
    return 0;
  });
  return { calls: qualifying, telemetryLines: [],
    callEvidence: { redoubledTakeoutEscape: {
      openingSuit: opening.strain as Suit, hasFourCardUnbidSuit, considered,
      retainedCalls: qualifying,
    } } };
}

/// After responder Redoubles partner's takeout Double, an ordinary weak advancer should
/// escape economically rather than use the invitational jumps modeled after responder's Pass.
///
function getTakeoutDoubleWithResponderRedouble (context: RuleEvalContext): ParsedSuitBid | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'takeoutDouble') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 1] !== 'Double' ||
      context.auction[openingInfo.index + 2] !== 'Redouble') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  return opening !== null && opening.level === 1 && opening.strain !== 'NT' ? opening : null;
}


//// Advances after a preemptive jump overcall

/// Limited advancer values and insufficient fit favor Pass after a lower-level
/// jump. After a four-level preempt, Pass remains normal regardless of HCP.
export function jumpOvercallPassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getJumpOvercallForAdvancer(context);
  const hcp = context.handFacts.hcp;
  const support = info === null ? 0 : context.handFacts.lengths[info.overcall.strain as Suit];
  const success = info !== null && (info.overcall.level === 4 ||
    (hcp <= 11 && support < (info.overcall.level === 3 ? 4 : 3)));
  return { success, telemetryLines: [success ?
    'PASS: leave partner’s preempt in place.' :
    'FAIL: Pass requires a preemptive jump overcall with no preferred further action.'],
    callEvidence: info === null ? undefined : {
      jumpAdvance: { overcallLevel: info.overcall.level as 2 | 3 | 4,
        trumpSuit: info.overcall.strain as Suit, support, hcp,
        supportPoints: context.handFacts.totalPointsWShortage,
        passReason: info.overcall.level === 4 ? 'four-level' :
          success ? 'limited-no-fit' : null },
    } };
}

/// A two-level jump promises six trumps, so a modest raise with three-card support
/// competes at three.  After a seven-card three-level jump, require four trumps
/// for a conservative, preemptive minor-suit raise to four.
export function refineJumpOvercallRaise (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getJumpOvercallForAdvancer(context);
  if (info === null) {
    return { calls: [], telemetryLines: [] };
  }
  const suit = info.overcall.strain as Suit;
  const targetLevel = info.overcall.level + 1;
  const suitable = (info.overcall.level === 2 && context.handFacts.lengths[suit] >= 3) ||
    (info.overcall.level === 3 && (suit === 'C' || suit === 'D') &&
     context.handFacts.lengths[suit] >= 4);
  const requiredLength = info.overcall.level === 2 ? 3 : 4;
  const considered = calls.filter((call) => call === `${targetLevel}${suit}`)
    .map((call) => ({ call, length: context.handFacts.lengths[suit], requiredLength,
      eligible: suitable }));
  return { calls: considered.filter((item) => item.eligible).map((item) => item.call),
    telemetryLines: [], callEvidence: {
      jumpAdvance: { overcallLevel: info.overcall.level as 2 | 3 | 4,
        trumpSuit: suit, support: context.handFacts.lengths[suit],
        hcp: context.handFacts.hcp, supportPoints: context.handFacts.totalPointsWShortage,
        considered },
    } };
}

/// A major game needs a good trump fit and some useful values.  Partner's
/// two-level jump typically shows six trumps; a three-level jump shows seven.
export function refineJumpOvercallMajorGame (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getJumpOvercallForAdvancer(context);
  if (info === null || (info.overcall.strain !== 'H' && info.overcall.strain !== 'S')) {
    return { calls: [], telemetryLines: [] };
  }
  const suit = info.overcall.strain;
  const support = context.handFacts.lengths[suit];
  const requiredLength = info.overcall.level === 2 ? 4 : 3;
  const considered = calls.map((call) => ({ call, length: support, requiredLength,
    eligible: info.overcall.level !== 4 && support >= requiredLength &&
      call === `4${suit}` }));
  return { calls: considered.filter((item) => item.eligible).map((item) => item.call),
    telemetryLines: [], callEvidence: {
      jumpAdvance: { overcallLevel: info.overcall.level as 2 | 3 | 4,
        trumpSuit: suit, support, hcp: context.handFacts.hcp,
        supportPoints: context.handFacts.totalPointsWShortage, considered },
    } };
}

/// A new suit after a preempt is forcing, unlike a casual preference.
/// Require an economical call no higher than the three level and a good suit;
/// any jump-new-suit advance or four-level new suit remains unsupported.
export function refineJumpOvercallNewSuit (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getJumpOvercallForAdvancer(context);
  if (info === null) return { calls: [], telemetryLines: [] };
  const considered = calls.flatMap((call) => {
    const candidate = getAdvanceNewSuitCandidate(call, info.overcall,
      [info.opening.strain, info.overcall.strain]);
    if (candidate === null) return [];
    const { bid } = candidate;
    const economical = isJumpAdvanceEconomical(candidate);
    const qualityPassed = hasPreemptSuitQuality(context.hand, bid.strain as Suit);
    return [{ call, length: context.handFacts.lengths[bid.strain as Suit],
      economical, qualityPassed, eligible: economical && qualityPassed,
      ...getAdvancingSuitHonorEvidence(context, bid.strain as Suit, true, qualityPassed) }];
  });
  return { calls: considered.filter((item) => item.eligible).map((item) => item.call),
    telemetryLines: [], callEvidence: {
      jumpAdvance: { overcallLevel: info.overcall.level as 2 | 3 | 4,
        trumpSuit: info.overcall.strain as Suit,
        support: context.handFacts.lengths[info.overcall.strain as Suit],
        hcp: context.handFacts.hcp,
        supportPoints: context.handFacts.totalPointsWShortage, considered },
    } };
}

/// An economical new suit after a preemptive jump is forcing only through the three level.
export function jumpOvercallNewSuitPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const info = getJumpOvercallForAdvancer(context);
  if (info === null) return { calls: [] };
  return { calls: calls.filter((call) => {
    const candidate = getAdvanceNewSuitCandidate(call, info.overcall,
      [info.opening.strain, info.overcall.strain]);
    return candidate !== null && isJumpAdvanceEconomical(candidate);
  }) };
}

function isJumpAdvanceEconomical (candidate: { bid: ParsedSuitBid; economical: boolean }): boolean {
  return candidate.bid.level <= 3 && candidate.economical;
}

/// Keep public candidate eligibility and economy separate so rejected economical/quality evidence
/// can still be recorded by the ordinary refiners. An explicit level restricts the offered strain.
function getAdvanceNewSuitCandidate (call: Call, after: ParsedSuitBid,
    excluded: ParsedSuitBid['strain'][], level?: number):
    { bid: ParsedSuitBid; economical: boolean } | null {
  const bid = parseSuitBid(call);
  if (bid === null || bid.strain === 'NT' || excluded.includes(bid.strain) ||
      (level !== undefined && bid.level !== level)) return null;
  return { bid, economical: cheapestBidInStrainAfter(after, bid.strain) === call };
}

/// Retain actual honors alongside the existing suit-quality decision. A non-three-level
/// natural advance does not require concentrated honors, even if it happens to have them.
/// This helper supplies evidence only; it never changes rule qualification.
function getAdvancingSuitHonorEvidence (context: RuleEvalContext, suit: Suit,
    required: boolean, passed: boolean) {
  const honors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
    context.hand.cards.some((card) => card.suit === suit && card.rank === rank));
  const topThree = honors.filter((rank) => rank === 'A' || rank === 'K' || rank === 'Q').length;
  const qualityStandard = !required || !passed ? null :
    topThree >= 2 ? 'twoTopThree' as const : 'threeTopFive' as const;
  return { honors, qualityStandard };
}

/// Advances of partner's preemptive jump overcall are restricted to a one-level
/// suit opening, an actual jump in a different suit, and responder's Pass.
/// This is distinct from an economical two-level overcall.
function getJumpOvercallForAdvancer (context: AuctionEvalContext):
    { opening: ParsedSuitBid; overcall: ParsedSuitBid } | null {
  if (context.stage !== 'advancing' ||
      getDirectInterference(context.dealer, context.auction) !== 'jumpSuitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 3 ||
      context.auction[openingInfo.index + 2] !== 'Pass') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' || overcall.strain === opening.strain ||
      overcall.level < 2 || overcall.level > 4) {
    return null;
  }
  const cheapest = cheapestBidInStrainAfter(opening, overcall.strain);
  const parsedCheapest = cheapest === null ? null : parseSuitBid(cheapest);
  return parsedCheapest !== null && overcall.level > parsedCheapest.level ?
    { opening, overcall } : null;
}
