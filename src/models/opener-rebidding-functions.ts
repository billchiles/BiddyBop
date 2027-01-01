/// Opener-Rebid Functions: refiners, applicability checks, and related helpers.

import {
  STRAIN_ORDER, type AdvancerCallKind, type AppliesWhenResult, type BiddingSystem, type Call,
  type CallEvidence,
  type CallRefinementResult, type AuctionEvalContext, type RuleEvalContext, type SuitBid
} from './bidding-types';
import { getCardsForSuit, hasPreemptSuitQuality, hasSolidSuitTopHonors, SUITS, type Suit } from './cards';
import {
  cheapestBidInStrainAfter, cheapestNewSuitBid, compareSuitBids,
  getAdvancerCallKindForOpenerRebid, getDirectInterference, getOpeningCallInfo,
  getOpponentNaturallyBidSuitsForOpenerRebid, getSandwichCallForOpenerRebid, getResponderCall, isLegalCall,
  isContractBid,
  openerRebidIsReverse, parseSuitBid, responderPreviouslyPassed, type ParsedSuitBid
} from './auction';
import { getNegativeDoubleImpliedSuits, getOpenerOpeningBid, getResponderBid,
         getWeakTwoOpeningBid, guaranteedFitRequirement, hasBasicSuitStopper, evaluateNtProtection,
         orderMajorSuitCandidates }
  from './common-rule-helpers';



///
//// Opener Rebids After Notrump Openings
///

/// refineNtStaymanReply selects the reply one level above a natural 1NT or 2NT opening.
/// Separate declarative rules decide whether opener has no four-card major, hearts, or spades.
export function refineNtStaymanReply (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain !== 'NT' ||
      (opening.level !== 1 && opening.level !== 2) ||
      response.strain !== 'C' || response.level !== opening.level + 1) {
    return { calls: [], telemetryLines: ['This is not a 1NT/2NT Stayman auction.'] };
  }
  const level = opening.level + 1;
  return {
    calls: calls.filter((call) => parseSuitBid(call)?.level === level),
    telemetryLines: [`Stayman replies are at the ${level} level.`],
  };
}

/// Normal Jacoby completion is compulsory; this first treatment does not model superaccepts.
export function refineNtJacobyCompletion (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain !== 'NT' ||
      (opening.level !== 1 && opening.level !== 2) ||
      response.level !== opening.level + 1) {
    return { calls: [], telemetryLines: ['This is not a 1NT/2NT Jacoby transfer.'] };
  }
  const target = response.strain === 'D' ? 'H' : response.strain === 'H' ? 'S' : null;
  const wanted = target === null ? null : `${response.level}${target}` as SuitBid;
  return {
    calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: wanted === null ? ['Not a Jacoby transfer call.']
      : [`Complete the Jacoby transfer with ${wanted}.`],
  };
}

/// Texas over either natural notrump opening always completes at the four level.
export function refineNtTexasCompletion (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain !== 'NT' ||
      (opening.level !== 1 && opening.level !== 2) || response.level !== 4) {
    return { calls: [], telemetryLines: ['This is not a 1NT/2NT Texas transfer.'] };
  }
  const wanted: Call | null = response.strain === 'D' ? '4H'
    : response.strain === 'H' ? '4S' : null;
  return {
    calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: wanted === null ? ['Not a Texas transfer call.']
      : [`Complete the Texas transfer with ${wanted}.`],
  };
}

/// refineOpenerNtResponderMajorToGame keeps four of responder's natural three-level major
/// after a 1NT or 2NT opening.
export function refineOpenerNtResponderMajorToGame (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const response = getNaturalNtThreeMajorResponse(context);
  if (response === null) {
    return { calls: [], telemetryLines: ['No natural 1NT/2NT-3M auction is available.'] };
  }
  const wanted = `4${response.strain}` as SuitBid;
  return {
    calls: calls.filter((call) => call === wanted),
    telemetryLines: [`Keep the major game ${wanted} after responder's natural 3${response.strain}.`],
  };
}

/// refineOpenerNtMajorSlamControlBid keeps the cheapest side-suit control below game after a
/// direct 1NT-3M slam-interest response.  The agreed major is responder's six-card-or-longer suit.
/// Because the notrump opener is strictly balanced, the executable controls here are aces or kings.
///
export function refineOpenerNtMajorSlamControlBid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 1 || opening.strain !== 'NT' ||
      response.level !== 3 || (response.strain !== 'H' && response.strain !== 'S')) {
    return { calls: [], telemetryLines: ['No direct 1NT-3M slam-interest auction is available.'] };
  }
  const legalControls = openerNtMajorSlamControlPublicMeaning(calls, context).calls.filter((call) => {
    const cards = getCardsForSuit(context.hand, parseSuitBid(call)!.strain as Suit);
    // A natural 1NT opener has no singleton or void, so A/K are the relevant side-suit controls.
    return cards.some((card) => card.rank === 'A' || card.rank === 'K');
  });
  // Control-bid upward from the cheapest available suit.
  legalControls.sort((a, b) => compareSuitBids(parseSuitBid(a)!, parseSuitBid(b)!));
  const cheapestControl = legalControls[0];
  return {
    calls: cheapestControl === undefined ? [] : [cheapestControl],
    telemetryLines: [cheapestControl === undefined
      ? `No modeled side-suit A/K control is available below 4${response.strain}.`
      : `Use the cheapest available side-suit A/K control below game: ${cheapestControl}.`],
  };
}

/// Public controls are economical side suits below the agreed major game, even without A/K.
export function openerNtMajorSlamControlPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 1 || opening.strain !== 'NT' ||
      response.level !== 3 || (response.strain !== 'H' && response.strain !== 'S')) return { calls: [] };
  return { calls: calls.filter((call) => isPublicControlBid(call, response, response.strain as Suit)) };
}

function isPublicControlBid (call: Call, response: ParsedSuitBid, trump: Suit): boolean {
  const candidate = parseSuitBid(call);
  const game = parseSuitBid(`4${trump}` as SuitBid)!;
  return candidate !== null && candidate.strain !== 'NT' && candidate.strain !== trump &&
    candidate.strain !== response.strain && cheapestBidInStrainAfter(response, candidate.strain) === call &&
    compareSuitBids(candidate, game) < 0;
}

/// A natural 1NT-3m invitation asks whether opener holds one of A/K/Q in responder's good
/// six-card minor.  Holding the fitting top honor supports trying 3NT; otherwise play 3m.
export function openerNtMinorInvitationApplies (_call: Call, context: RuleEvalContext,
                                                accept: boolean): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 1 || opening.strain !== 'NT' ||
      response.level !== 3 || (response.strain !== 'C' && response.strain !== 'D')) {
    return { success: false, telemetryLines: ['FAIL: not a natural 1NT-3m invitation.'] };
  }
  const suit = response.strain as Suit;
  const hasTopHonor = getCardsForSuit(context.hand, suit).some((card) =>
    card.rank === 'A' || card.rank === 'K' || card.rank === 'Q');
  const success = accept ? hasTopHonor : ! hasTopHonor;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: opener ${accept ? 'accepts' : 'declines'} 1NT-3${suit} ` +
    `based on ${hasTopHonor ? 'holding' : 'not holding'} A/K/Q in responder's minor.`,
  ] };
}

/// A natural 3m response after 2NT is available only when that call is not Stayman or a Jacoby
/// transfer under the active agreements.  Opener's basic continuation is natural 3NT.
export function openerNtNaturalThreeMinorApplies (_call: Call, context: AuctionEvalContext,
                                                  system: BiddingSystem): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 2 || opening.strain !== 'NT') {
    return { success: false,
             telemetryLines: ['FAIL: responder has not made a natural forcing 3m response to 2NT.'] };
  }
  const naturalThreeClub = response.level === 3 && response.strain === 'C' && ! system.stayman;
  const naturalThreeDiamond = response.level === 3 && response.strain === 'D' &&
    ! system.jacobyTransfers;
  const success = naturalThreeClub || naturalThreeDiamond;
  return { success, telemetryLines: [success
    ? 'PASS: natural forcing 3m response to 2NT; 3NT is the basic continuation.'
    : 'FAIL: responder has not made a natural forcing 3m response to 2NT.'] };
}

/// Without Jacoby transfers, a direct 3H/3S response to 1NT or 2NT is natural and game forcing.
/// Opener chooses 3NT with exactly two-card support or four of responder's major with 3+ support.
export function openerNtNaturalThreeMajorApplies (_call: Call, context: RuleEvalContext,
                                                  minSupport: number, maxSupport?: number):
    AppliesWhenResult {
  const response = getNaturalNtThreeMajorResponse(context);
  if (response === null) {
    return { success: false, telemetryLines: ['FAIL: not a natural 1NT/2NT-3M response.'] };
  }
  const support = context.handFacts.lengths[response.strain];
  const supportApplies = support >= minSupport && (maxSupport === undefined || support <= maxSupport);
  return { success: supportApplies, telemetryLines: [
    `${supportApplies ? 'PASS' : 'FAIL'}: opener has ${support} ${response.strain}; ` +
    `this continuation needs ${minSupport}${maxSupport === undefined ? '+' : `-${maxSupport}`} support.`,
  ] };
}

/// Both the natural major game and 3NT are public destinations, independent of actual fit.
export function openerNtNaturalThreeMajorPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const response = getNaturalNtThreeMajorResponse(context);
  return { calls: response === null ? [] : calls.filter((call) =>
    call === '3NT' || call === `4${response.strain}`) };
}

/// With Jacoby transfers available, direct 1NT-3M shows a six-card-or-longer major with slam
/// interest.  Four of the major always remains available; middle-or-better opener strength can
/// cooperate with a side-suit control while retaining 4M as the judgment alternative.
export function openerNtDirectMajorSlamInterestApplies (_call: Call, context: RuleEvalContext,
                                                        system: BiddingSystem, cooperate: boolean):
    AppliesWhenResult {
  const isDirectSlamTry = getOpenerOpeningBid(context)?.level === 1 &&
    getNaturalNtThreeMajorResponse(context) !== null;
  const minimum = system.oneNtOpening === '15-17' ? 15 : 16;
  const strengthApplies = ! cooperate || context.handFacts.hcp >= minimum + 1;
  const success = isDirectSlamTry && strengthApplies;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: direct 1NT-3M slam interest; ` +
    `${cooperate ? `control cooperation needs ${minimum + 1}+ HCP` : '4M remains available'}.`,
  ] };
}

/// Recognize the public natural 1NT/2NT–3M response shape; the caller checks agreements.
function getNaturalNtThreeMajorResponse (context: AuctionEvalContext): (ParsedSuitBid & { strain: 'H' | 'S' }) | null {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  return opening !== null && opening.strain === 'NT' &&
    (opening.level === 1 || opening.level === 2) && response !== null && response.level === 3 &&
    (response.strain === 'H' || response.strain === 'S') ? { ...response, strain: response.strain } : null;
}

/// Natural NT game and slam signoffs require Pass, never acceptance of an invitation.
export function openerNtNotrumpSignoffApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const success = opening !== null && opening.strain === 'NT' &&
    (opening.level === 1 || opening.level === 2) &&
    (response === '3NT' || response === '6NT' || response === '7NT');
  return { success, telemetryLines: [success ? 'PASS: natural NT signoff.'
    : 'FAIL: responder has not made a natural NT signoff.'] };
}

/// A direct 4H/4S is a natural game signoff only when Texas is disabled.
export function openerNtNaturalMajorGameApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const success = opening !== null && opening.strain === 'NT' &&
    (opening.level === 1 || opening.level === 2) &&
    (response === '4H' || response === '4S');
  return { success, telemetryLines: [success ? 'PASS: natural major game signoff.'
    : 'FAIL: not a natural major game signoff.'] };
}

/// Without Jacoby, a natural weak major response to 1NT ends the auction at 2H/2S.
export function openerNtWeakMajorSignoffApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const success = opening !== null && opening.level === 1 && opening.strain === 'NT' &&
    (response === '2H' || response === '2S');
  return { success, telemetryLines: [success ? 'PASS: natural weak major signoff.'
    : 'FAIL: not a weak major signoff over 1NT.'] };
}

/// A natural 2NT response invites game after 1NT. The middle HCP is a judgment case:
/// keep both Pass and 3NT instead of forcing either choice on every balanced opener.
export function openerNtGameInvitationApplies (_call: Call, context: RuleEvalContext,
                                               system: BiddingSystem, accept: boolean):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const isInvitation = opening?.level === 1 && opening.strain === 'NT' && response === '2NT';
  const minimum = system.oneNtOpening === '15-17' ? 15 : 16;
  const hcp = context.handFacts.hcp;
  // At the middle value either action can be reasonable; upgrades below the range decline.
  const strengthApplies = accept ? hcp >= minimum + 1 : hcp <= minimum + 1;
  const success = isInvitation && strengthApplies;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: 1NT-2NT invitation: ${accept ? 'accept' : 'decline'} ` +
    `with ${hcp} HCP under the ${system.oneNtOpening} agreement.`,
  ] };
}

/// Quantitative 4NT invites a small slam, not Blackwood. A 21-HCP 2NT opener may
/// decline: opposite responder's 11-12 HCP, slam remains a judgment call.
export function openerNtQuantitativeInvitationApplies (_call: Call, context: RuleEvalContext,
                                                       system: BiddingSystem, accept: boolean):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const openingLevel = opening?.strain === 'NT' ? opening.level : null;
  if (response !== '4NT' || (openingLevel !== 1 && openingLevel !== 2)) {
    return { success: false, telemetryLines: ['FAIL: not a quantitative 4NT response to 1NT/2NT.'] };
  }
  const minimum = system.oneNtOpening === '15-17' ? 15 : 16;
  const hcp = context.handFacts.hcp;
  const strengthApplies = openingLevel === 1
    ? (accept ? hcp >= minimum + 1 : hcp <= minimum + 1)
    : (accept ? hcp >= 21 : hcp <= 21);
  return { success: strengthApplies, telemetryLines: [
    `${strengthApplies ? 'PASS' : 'FAIL'}: quantitative 4NT ${accept ? 'acceptance' : 'decline'} ` +
    `with a ${hcp}-HCP ${openingLevel}NT opener.`,
  ] };
}

///
//// Notrump Rebids After Opposing DONT or Natural Interference
///

/// After DONT-on 2S, responder's Double promises hearts; DONT-on 2H instead
/// shows both opposing majors and supports selected natural minor responses.
/// DONT-off natural 2X accepts negative Doubles promising the unbid major(s).
/// The same natural-suit continuation helpers now also cover DONT-off 2X interference.
interface OneNtInterferenceContinuation {
  opposingSuit: Suit;
  opponentSuits: Suit[];
  response: Call;
  advance: Call;
  naturalSuit: Suit | null;
  naturalLevel: number | null;
}

export function refineOneNtInterferenceDoubleFit (calls: Call[], context: RuleEvalContext,
    system: BiddingSystem):
    CallRefinementResult {
  const info = getOneNtInterferenceContinuation(context, system);
  if (info === null || info.response !== 'Double') return { calls: [], telemetryLines: [] };
  const fit = getOneNtDoubleFit(context, info, system);
  // A natural opposing 3X raise still permits a known fit at the three level.
  // Do not turn a four-level bid into an automatic game recommendation.
  const raised = !system.dont && info.advance === `3${info.opposingSuit}`;
  const bid = fit !== null && (info.advance === 'Pass' || raised) ?
    cheapestBidInStrainAfter({ level: raised ? 3 : 2, strain: info.opposingSuit }, fit) : null;
  const wanted = bid !== null && (info.advance === 'Pass' || bid.startsWith('3')) ? bid : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted &&
    isLegalCall(call, context.auction)), telemetryLines: [
      fit === null ? 'No four-card fit for responder\'s takeout Double.' :
      `Show the available four-card ${fit} fit at ${wanted}.`,
  ], callEvidence: oneNtInterferenceEvidence(context,
    system, 'doubleFit') };
}

export function oneNtInterferenceDoubleNtApplies (call: Call, context: RuleEvalContext,
                                                   system: BiddingSystem): AppliesWhenResult {
  const info = getOneNtInterferenceContinuation(context, system);
  const min = system.oneNtOpening === '15-17' ? 15 : 16;
  const hcp = context.handFacts.hcp;
  const fit = info === null ? null : getOneNtDoubleFit(context, info, system);
  const stopped = info !== null && hasBasicSuitStopper(context, info.opposingSuit);
  const success = info !== null && info.response === 'Double' && info.advance === 'Pass' &&
    fit === null && stopped && ((call === '2NT' && hcp <= min + 1) ||
                               (call === '3NT' && hcp >= min + 2));
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: no four-card takeout fit, stopper, and ` +
    `${call === '2NT' ? 'minimum/middle' : 'maximum'} NT opening strength.`,
  ], callEvidence: oneNtInterferenceEvidence(context, system, 'doubleNt') };
}

/// Coordinate natural response support, NT strength and stopper requirements with the other
/// oneNtInterferenceNatural*Applies functions and oneNtInterferenceScopeBoundaryApplies.
export function oneNtInterferenceNaturalPassApplies (_call: Call, context: RuleEvalContext,
                                                      system: BiddingSystem): AppliesWhenResult {
  const info = getOneNtInterferenceContinuation(context, system);
  const min = system.oneNtOpening === '15-17' ? 15 : 16;
  const suit = info?.naturalSuit;
  const hcp = context.handFacts.hcp;
  const support = suit === null || suit === undefined ? 0 : context.handFacts.lengths[suit];
  const isTwo = info?.naturalLevel === 2;
  const threeLevelMinor = info?.naturalLevel === 3 &&
    (suit === 'C' || suit === 'D') &&
    (!system.dont || info.opposingSuit === 'H');
  const opponentStopped = info?.opponentSuits.every((opponent) =>
    hasBasicSuitStopper(context, opponent)) ?? false;
  const strengthFits = (isTwo && (support <= 2 ||
    (suit !== 'H' && suit !== 'S') || (hcp === min && support === 3))) ||
    (threeLevelMinor && hcp === min && !opponentStopped);
  const success = info !== null && info.advance === 'Pass' && suit !== null &&
    strengthFits;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: nonforcing natural suit, ` +
    `${hcp} HCP and ${support}-card support; Pass only where no modeled improvement fits.`,
  ], callEvidence: oneNtInterferenceEvidence(context, system, 'naturalPass') };
}

/// Coordinate natural response support, NT strength and stopper requirements with the other
/// oneNtInterferenceNatural*Applies functions and oneNtInterferenceScopeBoundaryApplies.
export function oneNtInterferenceNaturalMajorRaiseApplies (call: Call,
    context: RuleEvalContext, system: BiddingSystem): AppliesWhenResult {
  const info = getOneNtInterferenceContinuation(context, system);
  const suit = info?.naturalSuit;
  const min = system.oneNtOpening === '15-17' ? 15 : 16;
  const hcp = context.handFacts.hcp;
  const support = suit === 'H' || suit === 'S' ? context.handFacts.lengths[suit] : 0;
  const isInviting = call === `3${suit}` && info?.naturalLevel === 2 &&
    support >= 3 && ((hcp === min && support >= 4) || hcp === min + 1 ||
                     (hcp === min + 2 && support === 3));
  const isGame = call === `4${suit}` && support >= 3 &&
    ((info?.naturalLevel === 2 && hcp === min + 2 && support >= 4) ||
     info?.naturalLevel === 3);
  const success = info !== null && info.advance === 'Pass' && (isInviting || isGame);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: natural major support with ${support} trumps, ` +
    `${hcp} HCP, and responder's ${info?.naturalLevel ?? '?'}-level action.`,
  ], callEvidence: oneNtInterferenceEvidence(context, system, 'majorRaise') };
}

/// Coordinate natural response support, NT strength and stopper requirements with the other
/// oneNtInterferenceNatural*Applies functions and oneNtInterferenceScopeBoundaryApplies.
export function oneNtInterferenceNaturalThreeNtApplies (_call: Call,
    context: RuleEvalContext, system: BiddingSystem): AppliesWhenResult {
  const info = getOneNtInterferenceContinuation(context, system);
  const suit = info?.naturalSuit;
  const majorFit = (suit === 'H' || suit === 'S') && context.handFacts.lengths[suit] >= 3;
  const stopped = info?.opponentSuits.every((suit) =>
    hasBasicSuitStopper(context, suit)) ?? false;
  const success = info !== null && info.advance === 'Pass' && info.naturalLevel === 3 &&
    !majorFit && stopped;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: constructive three-level natural response; ` +
    'prefer 3NT when the opposing suit is stopped and no major fit is present.',
  ], callEvidence: oneNtInterferenceEvidence(context, system, 'naturalThreeNt') };
}

/// For natural suit responses, keep unresolved-strain decisions coordinated with the
/// oneNtInterferenceNatural*Applies functions.
export function oneNtInterferenceScopeBoundaryApplies (context: RuleEvalContext,
    system: BiddingSystem): AppliesWhenResult {
  const info = getOneNtInterferenceContinuation(context, system);
  if (info === null) return { success: false, telemetryLines: [] };
  const fit = info.response === 'Double' ? getOneNtDoubleFit(context, info, system) : null;
  let success = false;
  if (info.response === 'Double') {
    // A concrete economical fit suppresses the opposing-raise judgment boundary.
    success = info.advance !== 'Pass' ||
      (fit === null && ! hasBasicSuitStopper(context, info.opposingSuit));
  } else if (info.naturalSuit !== null && info.advance !== 'Pass') {
    // A subsequent competitive raise after responder's natural suit requires judgment.
    success = true;
  } else if (info.naturalLevel === 3 && info.naturalSuit !== null) {
    const majorFit = (info.naturalSuit === 'H' || info.naturalSuit === 'S') &&
      context.handFacts.lengths[info.naturalSuit] >= 3;
    // An artificial DONT 2H names both majors; a natural 2X names only its
    // bid suit. Check exactly the opponent suits promised in the auction.
    const requiredSuits = info.opponentSuits;
    success = ! majorFit && requiredSuits.some((suit) => !hasBasicSuitStopper(context, suit));
  }
  return { success, telemetryLines: [success ? 'No deterministic natural strain or stopper.' :
    'A selected Pass, suit fit, or notrump description remains available.'] };
}

function oneNtInterferenceEvidence(context: RuleEvalContext, system: BiddingSystem,
    treatment: NonNullable<CallEvidence['openerOneNtInterference']>['treatment']):
    CallEvidence | undefined {
  const info = getOneNtInterferenceContinuation(context, system);
  if (info === null) return undefined;
  const opponentSuits = info.opponentSuits;
  const missingStoppers = opponentSuits.filter((suit) => !hasBasicSuitStopper(context, suit));
  const responseSuit = info.naturalSuit;
  const fitSuit = info.response === 'Double'
    ? getOneNtDoubleFit(context, info, system)
    : responseSuit === 'H' || responseSuit === 'S' ? responseSuit : null;
  return { openerOneNtInterference: {
    treatment, hcp: context.handFacts.hcp,
    minimumHcp: system.oneNtOpening === '15-17' ? 15 : 16,
    response: info.response, opponentSuits, missingStoppers,
    dontDefense: system.dont,
    responseSuit, responseLevel: info.naturalLevel,
    support: responseSuit === null ? 0 : context.handFacts.lengths[responseSuit],
    fitSuit, fitLength: fitSuit === null ? 0 : context.handFacts.lengths[fitSuit],
  } };
}

/// Choose the cheapest four-card major consistent with responder's
/// negative Double. Over natural minor interference, show hearts before
/// spades. The DONT-on 2S/Double treatment remains hearts-only.
function getOneNtDoubleFit (context: RuleEvalContext, info: OneNtInterferenceContinuation,
    system: BiddingSystem): Suit | null {
  if (system.dont) {
    return info.opposingSuit === 'S' && context.handFacts.lengths.H >= 4 ? 'H' : null;
  }
  const majors: Suit[] = info.opposingSuit === 'C' || info.opposingSuit === 'D'
    ? ['H', 'S'] : info.opposingSuit === 'H' ? ['S'] : ['H'];
  return majors.find((suit) => context.handFacts.lengths[suit] >= 4) ?? null;
}


/// Recognize the physical four-call opener turn after a 1NT opening.
/// Agreement-sensitive interpretation distinguishes DONT-on artificial suits
/// from the four natural 2X overcalls when DONT is disabled.
function getOneNtInterferenceContinuation (context: RuleEvalContext,
    system: BiddingSystem): OneNtInterferenceContinuation | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null || opening.call !== '1NT' ||
      context.auction.length !== opening.index + 4) return null;
  const overcall = parseSuitBid(context.auction[opening.index + 1] ?? 'Pass');
  const response = context.auction[opening.index + 2];
  const advance = context.auction[opening.index + 3];
  if (overcall === null || overcall.level !== 2 || overcall.strain === 'NT' ||
      (system.dont && overcall.strain !== 'H' && overcall.strain !== 'S') ||
      response === undefined || advance === undefined) return null;
  const responseBid = parseSuitBid(response);
  const naturalSuit = responseBid !== null && responseBid.strain !== 'NT' &&
    responseBid.strain !== overcall.strain ? responseBid.strain as Suit : null;
  const isDontMajors = system.dont && overcall.strain === 'H';
  const naturalResponse = naturalSuit !== null &&
    (responseBid?.level === 2 || responseBid?.level === 3) &&
    (!system.dont || !isDontMajors || (responseBid?.level === 3 &&
                                      (naturalSuit === 'C' || naturalSuit === 'D'))) &&
    cheapestBidInStrainAfter(overcall, naturalSuit) === response;
  const responseIsSupported = (response === 'Double' &&
      (!system.dont || overcall.strain === 'S')) || naturalResponse;
  if (!responseIsSupported) return null;
  const selectedRaise = advance === `3${overcall.strain}`;
  if (advance !== 'Pass' &&
      !(response === 'Double' && selectedRaise) &&
      !(!system.dont && naturalResponse && selectedRaise)) return null;
  const opponentSuits: Suit[] = isDontMajors ? ['H', 'S'] : [overcall.strain as Suit];
  return { opposingSuit: overcall.strain as Suit, opponentSuits, response, advance, naturalSuit,
    naturalLevel: naturalSuit === null ? null : responseBid!.level };
}


///
//// Opener Rebids After One-Level Suit Openings
///


//// Uncontested One-Level Suit Rebids

/// Collect the opener's hand and auction facts for rebids after a natural 1NT response.
/// This does not decide eligibility; appliesWhen and the candidate refiner do that.
/// Return evidence even for a rejected call so its explanation can use the same facts.
export function buildOpenerOneNtRebidEvidence (call: Call, context: RuleEvalContext,
                                               system: BiddingSystem): CallEvidence | undefined {
  const opening = getOpenerOpeningBid(context);
  if (context.stage !== 'openerRebid' || opening === null || opening.strain === 'NT' ||
      getResponderCall(context.dealer, context.auction) !== '1NT') {
    return undefined;
  }
  const openingSuit = opening.strain as Suit;
  const rebid = parseSuitBid(call);
  const rebidSuit = rebid !== null && rebid.strain !== 'NT' ? rebid.strain as Suit : null;
  const previouslyPassed = responderPreviouslyPassed(context.dealer, context.auction);
  return { ...buildOpenerSandwichContinuationEvidence(call, context), openerOneNtRebid: {
    openingSuit, openingLength: context.handFacts.lengths[openingSuit],
    rebidSuit, rebidLength: rebidSuit === null ? 0 : context.handFacts.lengths[rebidSuit],
    hcp: context.handFacts.hcp, totalPoints: context.handFacts.totalPointsWLength,
    lengthPoints: context.handFacts.lengthPoints,
    balanced: context.handFacts.balanced,
    balancedOrSemiBalanced: context.handFacts.balancedOrSemiBalanced,
    previouslyPassed,
    forcingOneNt: openingSuit !== 'C' && openingSuit !== 'D' &&
      system.majorOneNtResponse === 'forcing' && !previouslyPassed,
  } };
}

/// Preserve opener's hand and response-suit facts after a one-level new-suit response.
/// Qualification is handled by appliesWhen and callRefinement; this builder also records
/// evidence for unsuccessful candidates so their explanations can use the same facts.
export function buildOpenerOneLevelNewSuitRebidEvidence (call: Call, context: RuleEvalContext):
    CallEvidence | undefined {
  const opening = getOpenerOpeningBid(context);
  const responderCall = getResponderCall(context.dealer, context.auction);
  const response = responderCall === null ? null : parseSuitBid(responderCall);
  if (context.stage !== 'openerRebid' || opening === null || opening.strain === 'NT' ||
      response === null || response.strain === 'NT' || response.level !== 1) {
    return undefined;
  }
  const openingSuit = opening.strain as Suit;
  const responseSuit = response.strain as Suit;
  const rebid = parseSuitBid(call);
  const rebidSuit = rebid !== null && rebid.strain !== 'NT' ? rebid.strain as Suit : null;
  const sandwichCall = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  return { openerOneLevelNewSuitRebid: {
    ...(sandwichCall === null ? {} : { sandwichCall }),
    openingSuit, responseSuit, rebidSuit,
    openingLength: context.handFacts.lengths[openingSuit],
    responseSupport: context.handFacts.lengths[responseSuit],
    rebidLength: rebidSuit === null ? 0 : context.handFacts.lengths[rebidSuit],
    hcp: context.handFacts.hcp,
    lengthPoints: context.handFacts.lengthPoints,
    shortagePoints: context.handFacts.shortPoints,
    totalLengthPoints: context.handFacts.totalPointsWLength,
    totalShortagePoints: context.handFacts.totalPointsWShortage,
    balanced: context.handFacts.balanced,
  } };
}

/// Record opener's hand and response-suit facts after a natural two-level new-suit response.
/// The selected Standard or 2/1 agreement is already validated by rule selection.
/// This records evidence for rejected candidates too; it does not qualify the call.
export function buildOpenerTwoLevelNewSuitRebidEvidence (call: Call, context: RuleEvalContext,
                                                         system: BiddingSystem): CallEvidence | undefined {
  const opening = getOpenerOpeningBid(context);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const response = responseCall === null ? null : parseSuitBid(responseCall);
  if (context.stage !== 'openerRebid' || opening === null || opening.strain === 'NT' ||
      response === null || response.level !== 2 || response.strain === 'NT') {
    return undefined;
  }
  const openingSuit = opening.strain as Suit;
  const responseSuit = response.strain as Suit;
  const rebid = parseSuitBid(call);
  const rebidSuit = rebid === null || rebid.strain === 'NT' ? null : rebid.strain as Suit;
  const facts = context.handFacts;
  return { ...buildOpenerSandwichContinuationEvidence(call, context), openerTwoLevelNewSuitRebid: {
    agreement: system.twoLevelNewSuitResponse,
    openingSuit, responseSuit, rebidSuit,
    openingLength: facts.lengths[openingSuit], responseSupport: facts.lengths[responseSuit],
    rebidLength: rebidSuit === null ? 0 : facts.lengths[rebidSuit],
    hcp: facts.hcp, lengthPoints: facts.lengthPoints, shortagePoints: facts.shortPoints,
    totalLengthPoints: facts.totalPointsWLength,
    totalShortagePoints: facts.totalPointsWShortage,
    balanced: facts.balanced, balancedOrSemiBalanced: facts.balancedOrSemiBalanced,
  } };
}

/// Record Jacoby 2NT and jump-shift rebid facts for successful and rejected calls.
/// A rule's selected convention determines applicability; this only collects evidence.
export function buildOpenerConventionalRebidEvidence (
    call: Call, context: RuleEvalContext): CallEvidence | undefined {
  return buildOpenerConventionalRebidFacts(call, context, false);
}

/// For a splinter, discount K/Q/J honors located in responder's short suit.
/// Keep this builder explicit on splinter rules instead of recognizing their IDs.
export function buildOpenerSplinterRebidEvidence (
    call: Call, context: RuleEvalContext): CallEvidence | undefined {
  return buildOpenerConventionalRebidFacts(call, context, true);
}

/// Collect the shared conventional rebid facts without determining qualification.
function buildOpenerConventionalRebidFacts (
    call: Call, context: RuleEvalContext, splinter: boolean): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const original = getOpenerOpeningBid(context);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const response = responseCall === null ? null : parseSuitBid(responseCall);
  if (original === null || original.strain === 'NT') {
    return undefined;
  }
  const facts = context.handFacts;
  const openingSuit = original.strain as Suit;
  const responseSuit = response !== null && response.strain !== 'NT'
    ? response.strain as Suit : null;
  const rebid = parseSuitBid(call);
  const bidSuit = rebid !== null && rebid.strain !== 'NT' ? rebid.strain as Suit : null;
  const cards = bidSuit === null ? [] : getCardsForSuit(context.hand, bidSuit);
  const ranks = cards.map((card) => card.rank);
  const shortCards = responseSuit === null ? [] : getCardsForSuit(context.hand, responseSuit);
  const wasted = splinter
    ? shortCards.reduce((total, card) => total + (card.rank === 'K' ? 3 :
        card.rank === 'Q' ? 2 : card.rank === 'J' ? 1 : 0), 0)
    : 0;
  const sideControl = bidSuit === null ? null :
    ranks.includes('A') ? 'ace' :
    ranks.includes('K') ? 'king' :
    cards.length === 0 ? 'void' : cards.length === 1 ? 'singleton' : null;
  return { ...buildOpenerSandwichContinuationEvidence(call, context), openerConventionalRebid: {
    openingSuit, shortSuits: (['C', 'D', 'H', 'S'] as Suit[]).filter((suit) =>
      suit !== openingSuit && facts.lengths[suit] <= 1),
    responseSuit, bidSuit, bidSuitLength: cards.length,
    responseSupport: responseSuit === null ? 0 : facts.lengths[responseSuit],
    topFourHonors: ranks.filter((rank) =>
      rank === 'A' || rank === 'K' || rank === 'Q' || rank === 'J').length,
    splinterWastedHcp: wasted, splinterWorkingHcp: facts.hcp - wasted,
    sideControl,
  } };
}

/// refineOpenerLowerRankingSecondSuitRebid keeps only a natural lower-ranking second suit.
/// After 1C there is no lower-ranking suit; after 1D this resolves to 2C.  Higher-ranking
/// two-level calls are reverses and are deliberately left for the separate reverse rule.
///
export function refineOpenerLowerRankingSecondSuitRebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening is available for a second-suit rebid.'] };
  }
  const openingIndex = STRAIN_ORDER.indexOf(opening.strain);
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain) {
      return false;
    }
    return STRAIN_ORDER.indexOf(candidate.strain) < openingIndex &&
           cheapestNewSuitBid(opening, candidate.strain) === call;
  });
  return {
    calls: refined,
    telemetryLines: ['Keep only a cheapest lower-ranking second-suit rebid; exclude reverses.'],
  };
}

/// refineOpenerSplinterControlBid keeps the cheapest available side-suit control below four of the
/// agreed major when opener has slam-interest working values.  Working HCP discounts K/Q/J in
/// responder's splinter suit; the ace remains counted because the splinter does not distinguish a
/// singleton from a void, and an ace may not be a wasted high card against a void.  A control is A,
/// K, singleton, or void.
///
export function refineOpenerSplinterControlBid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null ||
      (opening.strain !== 'H' && opening.strain !== 'S') || response.strain === 'NT' ||
      response.strain === opening.strain) {
    return { calls: [], telemetryLines: ['No major-opening splinter auction is available.'] };
  }
  // Discount K/Q/J held opposite responder's announced shortness; keep the ace counted in this
  // deliberately simple approximation because the splinter does not distinguish singleton/void.
  const splinterSuit = response.strain as Suit;
  const wastedHcp = getCardsForSuit(context.hand, splinterSuit).reduce((total, card) => {
    if (card.rank === 'K') return total + 3;
    if (card.rank === 'Q') return total + 2;
    if (card.rank === 'J') return total + 1;
    return total;
  }, 0);
  const workingHcp = context.handFacts.hcp - wastedHcp;
  if (workingHcp < 15) {
    return { calls: [], telemetryLines: [
      `No splinter control bid: ${context.handFacts.hcp} HCP - ${wastedHcp} wasted K/Q/J points ` +
      `in ${splinterSuit} = ${workingHcp} working HCP; 15+ is the slam-interest threshold.`,
    ], callEvidence: { openerSplinterControl: {
      splinterSuit, wastedHcp, workingHcp, requiredWorkingHcp: 15,
      cheapestCall: null, qualifyingControls: [],
    } } };
  }
  // A control bid must be a side suit below game in the agreed major.  Exclude both the trump
  // suit and responder's already-announced splinter suit before examining opener's side suits.
  const legalControls = openerSplinterControlPublicMeaning(calls, context).calls.filter((call) => {
    const suit = parseSuitBid(call)!.strain as Suit;
    const cards = getCardsForSuit(context.hand, suit);
    // In opener's candidate side suit, A/K is a high-card control and singleton/void is a
    // shortness control.  The responder's splinter suit was excluded above.
    return cards.length <= 1 || cards.some((card) => card.rank === 'A' || card.rank === 'K');
  });
  // Control-bid upward from the cheapest available suit.
  legalControls.sort((a, b) => compareSuitBids(parseSuitBid(a)!, parseSuitBid(b)!));
  const cheapestControl = legalControls[0];
  return {
    calls: cheapestControl === undefined ? [] : [cheapestControl],
    telemetryLines: [
      `${workingHcp} working HCP after discounting K/Q/J in responder's ${splinterSuit} splinter.`,
      cheapestControl === undefined
        ? `No side-suit control is available below 4${opening.strain} under the selected treatment.`
        : `Use the cheapest available A/K/singleton/void control below game: ${cheapestControl}.`,
    ],
    callEvidence: { openerSplinterControl: {
      splinterSuit, wastedHcp, workingHcp, requiredWorkingHcp: 15,
      cheapestCall: cheapestControl ?? null, qualifyingControls: legalControls,
    } },
  };
}

/// A splinter control excludes the agreed trump suit and the publicly shown short suit.
export function openerSplinterControlPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null ||
      (opening.strain !== 'H' && opening.strain !== 'S') || response.strain === 'NT' ||
      response.strain === opening.strain) return { calls: [] };
  return { calls: calls.filter((call) => isPublicControlBid(call, response, opening.strain as Suit)) };
}

/// refineOpenerReverseRebid keeps cheapest new-suit rebids that force responder above two of
/// opener's first suit to give simple preference.  The rule's appliesWhen separately enforces the
/// strength promised by the configured treatment.
///
export function refineOpenerReverseRebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening and response are available for a reverse.'] };
  }
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    return candidate !== null && openerRebidIsReverse(opening, response, candidate);
  });
  return {
    calls: refined,
    telemetryLines: [
      "Keep only cheapest new-suit rebids that force responder above two of opener's first suit.",
    ],
  };
}

/// refineOpenerFiveCardMajorFallback allows a minimum Standard opener to repeat exactly five
/// cards only when a forcing two-level response leaves no descriptive rebid.  In particular,
/// a three-level lower second suit after 1S-2H is a strength-showing high reverse, not an
/// economical alternative for a minimum hand.
///
export function refineOpenerFiveCardMajorFallback (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null ||
      (opening.strain !== 'S' && opening.strain !== 'H') ||
      response.level !== 2 || response.strain === 'NT' ||
      context.handFacts.lengths[opening.strain] !== 5) {
    return { calls: [], telemetryLines: ['Five-card fallback requires a major opening and natural two-level response.'] };
  }
  // A known fit or an ordinary minimum balanced NT rebid takes precedence over the fallback.
  const responderSuit = response.strain as Suit;
  const minSupport = opening.strain === 'S' && responderSuit === 'H' ? 3 : 4;
  if (context.handFacts.lengths[responderSuit] >= minSupport ||
      (context.handFacts.balanced && context.handFacts.hcp >= 12 &&
       context.handFacts.hcp <= 14)) {
    return { calls: [], telemetryLines: ['Responder support or a minimum balanced 2NT rebid is available.'],
             callEvidence: { openerFiveCardMajorFallback: 'support-or-notrump' } };
  }
  // An economical natural second suit is available only if it does not force preference higher.
  const hasEconomicalSecondSuit = SUITS.some((suit) => {
    if (suit === opening.strain || suit === responderSuit ||
        context.handFacts.lengths[suit] < 4) {
      return false;
    }
    const cheapest = cheapestBidInStrainAfter(response, suit);
    const candidate = cheapest === null ? null : parseSuitBid(cheapest);
    return candidate !== null && ! openerRebidIsReverse(opening, response, candidate);
  });
  if (hasEconomicalSecondSuit) {
    return { calls: [], telemetryLines: ['An economical natural four-card second suit is available.'],
             callEvidence: { openerFiveCardMajorFallback: 'economical-second-suit' } };
  }
  // With no descriptive call, show the five-card major rather than promise reverse strength.
  const wantedCall = `2${opening.strain}` as SuitBid;
  return {
    calls: calls.filter((call) => call === wantedCall),
    telemetryLines: ['Minimum Standard fallback: five-card major repeat because no natural rebid fits.'],
    callEvidence: { openerFiveCardMajorFallback: 'eligible' },
  };
}

/// refineOpenerNonReverseNewSuitRebid keeps the cheapest natural new-suit rebids that are
/// not reverses.  Unlike a rank-only test, this correctly keeps 1C-1H-1S while rejecting
/// 1C-1H-2D, and it can also keep a lower-ranking two-level suit such as 1D-1H-2C.
///
export function refineOpenerNonReverseNewSuitRebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening and response are available for rebid.'] };
  }
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain ||
        candidate.strain === response.strain) {
      return false;
    }
    return cheapestBidInStrainAfter(response, candidate.strain) === call &&
           ! openerRebidIsReverse(opening, response, candidate);
  });
  return {
    calls: refined,
    telemetryLines: ['Keep cheapest natural second-suit rebids that are not reverses.'],
  };
}

/// refineOpenerNaturalJumpShiftRebid keeps a one-level jump in a new suit only when the
/// corresponding non-jump bid is not already a reverse.  For example 1C-1H-2S is a natural
/// maximum jump shift, while 1C-1H-3D is left to partnership agreement because 2D is a reverse.
///
export function refineOpenerNaturalJumpShiftRebid (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening and response are available for a jump shift.'] };
  }
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain ||
        candidate.strain === response.strain) {
      return false;
    }
    const cheapest = cheapestBidInStrainAfter(response, candidate.strain);
    if (cheapest === null) {
      return false;
    }
    const cheapestParsed = parseSuitBid(cheapest)!;
    return candidate.level === cheapestParsed.level + 1 &&
           ! openerRebidIsReverse(opening, response, cheapestParsed);
  });
  return {
    calls: refined,
    telemetryLines: ['Keep natural jump shifts whose non-jump new-suit bid is not a reverse.'],
  };
}

/// Preserve the ordinary invitational jump repeat, but not a repeat displaced to three
/// by sandwich interference. The two-level alternative must still be available.
export function refineOpenerVoluntaryJumpRepeat (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  if (opening !== null && opening.strain !== 'NT' &&
      getSandwichCallForOpenerRebid(context.dealer, context.auction) !== null &&
      ! isLegalCall(`2${opening.strain}` as SuitBid, context.auction)) {
    return { calls: [], telemetryLines: ['The two-level repeat is blocked; this is not a voluntary jump.'] };
  }
  return refineOpenerOpeningSuitToLevel(calls, context, 3);
}

export function refineOpenerOpeningSuitToLevel (calls: Call[], context: AuctionEvalContext,
                                                targetLevel: number): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening is available to rebid.'] };
  }
  const wantedCall = `${targetLevel}${opening.strain}` as SuitBid;
  return {
    calls: calls.filter((call) => call === wantedCall),
    telemetryLines: [`Keep opener's ${wantedCall} rebid.`],
  };
}

/// refineOpenerOpeningSuitAtCheapestLevel repeats opener's suit at its cheapest legal level after
/// responder's actual call.
///
export function refineOpenerOpeningSuitAtCheapestLevel (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening and response are available to repeat.'] };
  }
  const wantedCall = cheapestBidInStrainAfter(response, opening.strain);
  return {
    calls: wantedCall === null ? [] : calls.filter((call) => call === wantedCall),
    telemetryLines: wantedCall === null
      ? ["Opener's suit cannot be rebid legally after responder's call."]
      : [`Repeat opener's ${opening.strain} at the cheapest legal level: ${wantedCall}.`],
  };
}

/// refineOpenerNotrumpAtCheapestLevel keeps the cheapest legal notrump rebid after responder.
///
export function refineOpenerNotrumpAtCheapestLevel (
    calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const response = getResponderBid(context);
  if (response === null) {
    return { calls: [], telemetryLines: ['No responder bid is available for a notrump rebid.'] };
  }
  const wantedCall = cheapestBidInStrainAfter(response, 'NT');
  return {
    calls: wantedCall === null ? [] : calls.filter((call) => call === wantedCall),
    telemetryLines: wantedCall === null
      ? ['No legal notrump rebid is available.']
      : [`Use the cheapest legal notrump rebid: ${wantedCall}.`],
  };
}

/// refineOpenerResponderSuitToGame raises responder's natural suit to its normal game level.
///
export function refineOpenerResponderSuitToGame (calls: Call[], context: RuleEvalContext,
                                                   _system: BiddingSystem,
                                                   minimumSupport?: number):
    CallRefinementResult {
  const response = getResponderBid(context);
  if (response === null || response.strain === 'NT') {
    return { calls: [], telemetryLines: ['No responder suit is available to raise to game.'] };
  }
  const targetLevel = response.strain === 'H' || response.strain === 'S' ? 4 : 5;
  return refineOpenerRaiseResponderSuitToLevel(calls, context, targetLevel, minimumSupport);
}

/// A game raise names responder's actual natural suit, independent of private fit.
export function openerResponderSuitToGamePublicMeaning (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const response = getResponderBid(context);
  if (response === null || response.strain === 'NT') return { calls: [], telemetryLines: ['No responder suit to raise.'] };
  const level = response.strain === 'H' || response.strain === 'S' ? 4 : 5;
  return { ...openerRaiseResponderSuitPublicMeaning(calls, context, level),
    telemetryLines: ['Keep natural game in responder’s suit.'] };
}

/// A five-card natural two-level response needs only three-card support; a four-card
/// minor response needs four. The independent new-suit-then-raise support path may use
/// a three-card minor, so a minor raise there is descriptive, not always an eight-card fit.
export function openerTwoLevelRaiseApplies (_call: Call, context: RuleEvalContext,
    minPoints?: number, maxPoints?: number): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const required = normalResponseSupportMinimum(opening, response);
  const support = response?.strain === undefined || response.strain === 'NT' ? 0 :
    context.handFacts.lengths[response.strain];
  const points = context.handFacts.totalPointsWShortage;
  const success = opening !== null && response !== null && response.level === 2 &&
    support >= required && (minPoints === undefined || points >= minPoints) &&
    (maxPoints === undefined || points <= maxPoints);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${required}-card opener support required after the ` +
    `natural two-level response; actual support ${support}, total points with shortage ${points}.`,
  ],
    callEvidence: { requirements: [
      { kind: 'partnerSupport', suit: response?.strain as Suit | undefined,
        actual: support, min: required, passed: support >= required },
      { kind: 'totalPoints', actual: points, hcp: context.handFacts.hcp,
        min: minPoints, max: maxPoints, valuation: 'shortage',
        passed: (minPoints === undefined || points >= minPoints) &&
                (maxPoints === undefined || points <= maxPoints) },
    ] },
  };
}

/// refineOpenerRaiseResponderSuitToLevel keeps the raise of responder's natural suit to the
/// requested level.  Three-card support is enough for the normal five-card 2H response to 1S.
/// Other ordinary new-suit responses use four-card opener support.  Competitive callers
/// can pass an explicit minimum when the response itself promises five or more cards.
///
export function refineOpenerRaiseResponderSuitToLevel (calls: Call[], context: RuleEvalContext,
                                                       targetLevel: number,
                                                       minimumSupport?: number):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT' ||
      response.strain === 'NT' || response.strain === opening.strain) {
    return { calls: [], telemetryLines: ['No responder new suit is available to raise.'] };
  }
  const responseSuit = response.strain as Suit;
  const minSupport = minimumSupport ?? normalResponseSupportMinimum(opening, response);
  if (context.handFacts.lengths[responseSuit] < minSupport) {
    return {calls: [],
            telemetryLines: [
              `Responder's ${responseSuit} needs ${minSupport}+ cards of opener support; ` +
              `opener has ${context.handFacts.lengths[responseSuit]}.`,
            ],
    };
  }
  const wantedCall = `${targetLevel}${responseSuit}` as SuitBid;
  return {calls: openerRaiseResponderSuitPublicMeaning(calls, context, targetLevel).calls,
          telemetryLines: [`Raise responder's ${responseSuit} to ${wantedCall}.`],
  };
}// refineOpenerRaiseResponderSuitToLevel()

/// The printed raise is a public meaning regardless of actual opener support length.
export function openerRaiseResponderSuitPublicMeaning (calls: Call[], context: AuctionEvalContext,
    targetLevel: number): { calls: Call[] } {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT' ||
      response.strain === 'NT' || response.strain === opening.strain) return { calls: [] };
  return { calls: calls.filter((call) => call === `${targetLevel}${response.strain}`) };
}

/// refineOpenerRaiseResponderSuitOneLevel supports responder's natural forcing suit one level
/// above the actual response, preserving bidding room while satisfying the force economically.
///
export function refineOpenerRaiseResponderSuitOneLevel (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const response = getResponderBid(context);
  if (response === null || response.strain === 'NT') {
    return { calls: [], telemetryLines: ['No responder suit is available for a one-level raise.'] };
  }
  const responseSuit = response.strain as Suit;
  if (context.handFacts.lengths[responseSuit] < 3) {
    return { calls: [], telemetryLines: [
      `Responder's natural forcing suit needs three-card opener support; opener has ` +
        `${context.handFacts.lengths[responseSuit]}.`,
    ] };
  }
  const wantedCall = `${response.level + 1}${response.strain}` as SuitBid;
  return {
    calls: openerRaiseResponderSuitOneLevelPublicMeaning(calls, context).calls,
    telemetryLines: [`Raise responder's ${response.strain} one level to ${wantedCall}.`],
  };
}

export function openerRaiseResponderSuitOneLevelPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const response = getResponderBid(context);
  return { calls: response === null || response.strain === 'NT' ? [] :
    calls.filter((call) => call === `${response.level + 1}${response.strain}`) };
}

/// refineOpenerFourCardMajorUpTheLine keeps opener's cheapest four-card major rebids and orders
/// equal-length majors up the line.  This is the shared major-choice refinement for the Standard
/// and 2/1 continuations after 1D-2C; the rules separately decide whether the bid promises extra
/// strength or first denies five diamonds.
///
export function refineOpenerFourCardMajorUpTheLine (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const legalResult = refineOpenerNewSuitAtCheapestLevel(calls, context);
  let majors = legalResult.calls
    .map((call) => {
      const candidate = parseSuitBid(call)!;
      const suit = candidate.strain as Suit;
      return { call, suit, length: context.handFacts.lengths[suit] };
    })
    .filter((candidate) =>
      (candidate.suit === 'H' || candidate.suit === 'S') && candidate.length >= 4);
  if (majors.length > 1) {
    majors = orderMajorSuitCandidates(majors);
  }
  return {
    calls: majors.map((candidate) => candidate.call),
    telemetryLines: [
      ...legalResult.telemetryLines,
      'Keep four-card major rebids; with equal four-card majors, bid hearts before spades.',
    ],
  };
}

/// refineOpenerNewSuitAtCheapestLevel keeps opener's cheapest legal second-suit calls after
/// responder's actual call.  suitOrder can restrict the second suit to lower- or higher-ranking
/// than opener's first suit; higher is the reverse case (17+ points) in the current uncontested
/// rules.
///
export function refineOpenerNewSuitAtCheapestLevel (
    calls: Call[], context: AuctionEvalContext, suitOrder: 'any' | 'lower' | 'higher' = 'any'):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [], telemetryLines: ['No suit opening and response are available for rebid.'] };
  }
  const openingIndex = STRAIN_ORDER.indexOf(opening.strain);
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain ||
        candidate.strain === response.strain) {
      return false;
    }
    const candidateIndex = STRAIN_ORDER.indexOf(candidate.strain);
    if (suitOrder === 'lower' && candidateIndex >= openingIndex) {
      return false;
    }
    if (suitOrder === 'higher' && candidateIndex <= openingIndex) {
      return false;
    }
    return cheapestBidInStrainAfter(response, candidate.strain) === call;
  });
  return {
    calls: refined,
    telemetryLines: [`Keep cheapest ${suitOrder} new-suit rebids after responder's call.`],
  };
}

/// refineOpenerNewSuitByExtraLevels keeps opener new-suit calls a fixed number of levels above the
/// cheapest legal call after responder.  This covers strong jump shifts and opener-side splinters.
///
export function refineOpenerNewSuitByExtraLevels (
    calls: Call[], context: AuctionEvalContext, extraLevels: number,
    suitOrder: 'any' | 'lower' | 'higher', label: string): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT') {
    return { calls: [],
             telemetryLines: [`No suit opening and response are available for ${label}.`] };
  }
  const openingIndex = STRAIN_ORDER.indexOf(opening.strain);
  const refined = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain ||
        candidate.strain === response.strain) {
      return false;
    }
    const candidateIndex = STRAIN_ORDER.indexOf(candidate.strain);
    if (suitOrder === 'lower' && candidateIndex >= openingIndex) {
      return false;
    }
    if (suitOrder === 'higher' && candidateIndex <= openingIndex) {
      return false;
    }
    const cheapest = cheapestBidInStrainAfter(response, candidate.strain);
    if (cheapest === null) {
      return false;
    }
    const cheapestParsed = parseSuitBid(cheapest)!;
    return candidate.level === cheapestParsed.level + extraLevels;
  });
  return { calls: refined, telemetryLines: [`Keep only ${label} calls after responder's bid.`] };
}

/// refineForcingOneNtMinorFallback supplies the awkward rebid required by a completely forcing
/// 1NT response when opener has no normal descriptive rebid. Prefer the longer three-card-or-
/// longer minor, choosing clubs when equal. If neither minor has three cards, a two-card 2C
/// is permitted rather than passing a forcing response or falsely repeating a five-card major.
///
export function refineForcingOneNtMinorFallback (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  // A passed responder's 1NT is nonforcing, regardless of the configured agreement.
  if (responderPreviouslyPassed(context.dealer, context.auction)) {
    return { calls: [], telemetryLines: ['Passed-hand 1NT does not require a manufactured rebid.'] };
  }
  // Ensure our situation is suit opening followed by 1NT ...
  if (opening === null || response === null || opening.strain === 'NT' || response.strain !== 'NT') {
    return { calls: [], telemetryLines: ['Forcing-1NT minor fallback needs a major opening and 1NT.'] };
  }
  // if there are natural bids in this situation, don't look for rare minor bid ...
  const openingSuit = opening.strain as Suit;
  if (context.handFacts.lengths[openingSuit] >= 6) {
    return { calls: [], telemetryLines: ['Six-card opening major supplies a normal rebid.'] };
  }
  if (context.handFacts.hcp >= 18 && context.handFacts.hcp <= 19 &&
      context.handFacts.balancedOrSemiBalanced) {
    return { calls: [], telemetryLines: ['18-19 balanced/semi-balanced hand can rebid 2NT.'] };
  }
  // if a 4+ card suit ranked below the opening major, can bid it 2 level, so stop trying minor.
  const openingIndex = STRAIN_ORDER.indexOf(opening.strain);
  const hasNaturalLowerSecondSuit = SUITS.some((suit) =>
    suit !== openingSuit && STRAIN_ORDER.indexOf(suit) < openingIndex &&
    context.handFacts.lengths[suit] >= 4);
  if (hasNaturalLowerSecondSuit) {
    return { calls: [], telemetryLines: ['A natural lower-ranking four-card second suit is available.'] };
  }
  // If have points to reverse, and have reverse suit to bid, stop looking for minor
  const hasStrengthForReverse = context.handFacts.totalPointsWLength >= 17;
  const hasHigherSecondSuit = SUITS.some((suit) =>
    suit !== openingSuit && STRAIN_ORDER.indexOf(suit) > openingIndex &&
    context.handFacts.lengths[suit] >= 4);
  if (hasStrengthForReverse && hasHigherSecondSuit) {
    return { calls: [], telemetryLines: ['A strength-qualified reverse is available.'] };
  }
  // No descriptive rebid: use a three-card minor where one exists.
  const minorCandidates = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    return candidate !== null && candidate.level === 2 &&
           (candidate.strain === 'C' || candidate.strain === 'D') &&
           context.handFacts.lengths[candidate.strain] >= 3;
  });
  if (minorCandidates.length === 0) {
    const twoCardClubs = context.handFacts.lengths.C >= 2 && calls.includes('2C');
    return { calls: twoCardClubs ? ['2C'] : [], telemetryLines: [twoCardClubs
      ? 'Neither minor has three cards; the forcing-1NT fallback is 2C on two clubs.'
      : 'No eligible minor is available for the forcing-1NT fallback.'],
      callEvidence: twoCardClubs ? { openerOneNtFallback: 'two-card-club' } : undefined };
  }
  // With only one available minor, use it.  With both minors available, bid the longer one;
  let refined = minorCandidates;
  if (minorCandidates.length === 2) {
    if (context.handFacts.lengths.C > context.handFacts.lengths.D) {
      refined = ['2C'];
    } else if (context.handFacts.lengths.D > context.handFacts.lengths.C) {
      refined = ['2D'];
    } else {
      refined = ['2C']; // if equal len, convention is bid clubs
    }
  }
  return {
    calls: refined,
    telemetryLines: ['No normal rebid is available; manufacture the best three-card minor rebid.'],
    callEvidence: { openerOneNtFallback: 'three-card-minor' },
  };
}

/// A one-level new-suit response is forcing for one round. With exactly five cards in
/// the opening minor, a minimum opener may repeat it only when the ordinary descriptive
/// rebids are unavailable. This does not change the normal six-card repeat promise.
export function refineOpenerFiveCardMinorFallback (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 1 ||
      (opening.strain !== 'C' && opening.strain !== 'D') || response.level !== 1 ||
      response.strain === 'NT' || response.strain === opening.strain ||
      context.handFacts.lengths[opening.strain] !== 5) {
    return { calls: [], telemetryLines: ['Five-card minor fallback needs a minor opening and one-level new-suit response.'] };
  }
  const responderSuit = response.strain as Suit;
  if (context.handFacts.lengths[responderSuit] >= 4 ||
      (context.handFacts.balanced && context.handFacts.hcp >= 12 &&
       context.handFacts.hcp <= 14)) {
    return { calls: [], telemetryLines: ['Four-card responder support or a normal 1NT rebid is available.'],
      callEvidence: { openerFiveCardMinorFallback: 'support-or-notrump' } };
  }
  const anotherSuitAvailable = SUITS.some((suit) => {
    if (suit === opening.strain || suit === responderSuit ||
        context.handFacts.lengths[suit] < 4) return false;
    const cheapest = cheapestBidInStrainAfter(response, suit);
    const candidate = cheapest === null ? null : parseSuitBid(cheapest);
    return candidate !== null && ! openerRebidIsReverse(opening, response, candidate);
  });
  if (anotherSuitAvailable) {
    return { calls: [], telemetryLines: ['A natural economical four-card second suit is available.'],
      callEvidence: { openerFiveCardMinorFallback: 'economical-second-suit' } };
  }
  const wanted = `2${opening.strain}`;
  return { calls: calls.filter((call) => call === wanted), telemetryLines: [
    `One-round force with no normal minimum rebid: repeat five-card ${opening.strain}.`,
  ], callEvidence: { openerFiveCardMinorFallback: 'eligible' } };
}

/// A very strong six-card-minor opener may have no accurate natural rebid after a
/// forcing one-level major response. Explain the judgment rather than treating an
/// invitational 3m as an unrestricted maximum-strength recommendation.
export function openerExceptionalStrongMinorRebidBoundaryApplies (context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const success = opening !== null && response !== null && opening.level === 1 &&
    (opening.strain === 'C' || opening.strain === 'D') &&
    (response.strain === 'H' || response.strain === 'S') && response.level === 1 &&
    context.handFacts.hcp >= 19 && context.handFacts.lengths[opening.strain] >= 6;
  return { success, telemetryLines: [success
    ? 'Very strong opener with a long minor and a forcing one-level major response; natural strength descriptions may not fit.'
    : 'Not the exceptional strong-minor judgment situation.'] };
}

/// openerMinorOneLevelOneNtApplies uses the 12-14 HCP balanced rebid after a one-level new-suit
/// response.  Opener normally raises four-card support and shows another four-card suit at the one
/// level rather than hiding either feature in 1NT.
///
export function openerMinorOneLevelOneNtApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.strain === 'NT' || response.strain === 'NT') {
    return { success: false,
             telemetryLines: ['FAIL: 1NT rebid needs a minor opening and suit response.'] };
  }
  // Check the normal strength, shape, and responder-support limits first.
  const hcpApplies = context.handFacts.hcp >= 12 && context.handFacts.hcp <= 14;
  const balancedApplies = context.handFacts.balanced;
  const responseSuit = response.strain as Suit;
  const supportApplies = context.handFacts.lengths[responseSuit] < 4;
  // Do not hide a four-card second suit that opener can still show at the one level.
  const openingSuit = opening.strain as Suit;
  const sandwichCall = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  const sandwichBid = sandwichCall === null ? null : parseSuitBid(sandwichCall);
  const hasOneLevelSecondSuit = SUITS.some((suit) => {
    if (suit === openingSuit || suit === responseSuit || context.handFacts.lengths[suit] < 4) {
      return false;
    }
    const cheapest = cheapestBidInStrainAfter(response, suit);
    const parsed = cheapest === null ? null : parseSuitBid(cheapest);
    return parsed !== null && parsed.level === 1 &&
      (sandwichCall === null || (suit !== sandwichBid?.strain &&
        cheapest !== null && isLegalCall(cheapest, context.auction)));
  });
  const success = hcpApplies && balancedApplies && supportApplies && ! hasOneLevelSecondSuit;
  return {
    success,
    telemetryLines: [
      `${hcpApplies ? 'PASS' : 'FAIL'}: 1NT rebid needs 12-14 HCP; opener has ` +
        `${context.handFacts.hcp}.`,
      `${balancedApplies ? 'PASS' : 'FAIL'}: 1NT rebid needs a balanced hand.`,
      `${supportApplies ? 'PASS' : 'FAIL'}: responder's ${responseSuit} needs fewer than ` +
        'four-card support.',
      `${! hasOneLevelSecondSuit ? 'PASS' : 'FAIL'}: no four-card second suit is available at ` +
        'the one level.'],
    callEvidence: {
      requirements: [
        { kind: 'hcp', actual: context.handFacts.hcp, min: 12, max: 14,
          passed: hcpApplies },
        { kind: 'balanced', actual: context.handFacts.balanced, passed: balancedApplies },
        { kind: 'partnerSupport', suit: responseSuit,
          actual: context.handFacts.lengths[responseSuit], max: 3,
          passed: supportApplies },
      ],
      openerMinorOneNtSecondSuitAvailable: hasOneLevelSecondSuit,
    },
  };
}

/// openerLowerRankingSecondSuitApplies requires the ordinary 12-18 total-point range,
/// five or more cards in the opening minor, and four or more cards in the lower-ranking second suit.
export function openerLowerRankingSecondSuitApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  return openerSecondSuitApplies(call, context, 12, 18, 'lower-ranking second suit');
}

/// A genuine reverse requires extra strength; after sandwich interference the first
/// suit must also be longer than the second.
export function openerReverseApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  return openerSecondSuitApplies(call, context, 17, 21, 'reverse',
    getSandwichCallForOpenerRebid(context.dealer, context.auction) !== null);
}

export function openerSecondSuitApplies (call: Call, context: RuleEvalContext, minPoints: number,
                                         maxPoints: number, label: string,
                                         requireLongerFirstSuit = false): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const candidate = parseSuitBid(call);
  if (opening === null || opening.strain === 'NT' || candidate === null ||
      candidate.strain === 'NT' || candidate.strain === opening.strain) {
    return { success: false, telemetryLines: [`FAIL: ${label} needs two different suit bids.`] };
  }
  const openingSuit = opening.strain as Suit;
  const candidateSuit = candidate.strain as Suit;
  const points = context.handFacts.totalPointsWLength;
  const pointsApply = points >= minPoints && points <= maxPoints;
  const openingLength = context.handFacts.lengths[openingSuit];
  const secondLength = context.handFacts.lengths[candidateSuit];
  // In the reviewed sandwich reverse, opener's first suit must be longer than the second.
  const minimumOpeningLength = requireLongerFirstSuit ? Math.max(5, secondLength + 1) : 5;
  const openingLengthApplies = openingLength >= minimumOpeningLength;
  const secondSuitLengthApplies = context.handFacts.lengths[candidateSuit] >= 4;
  const success = pointsApply && openingLengthApplies && secondSuitLengthApplies;
  return {
    success,
    telemetryLines: [
      `${pointsApply ? 'PASS' : 'FAIL'}: ${label} needs ${minPoints}-${maxPoints} total points; ` +
        `opener has ${points}.`,
      `${openingLengthApplies ? 'PASS' : 'FAIL'}: opening ${openingSuit} needs ${minimumOpeningLength}+ cards; ` +
        `opener has ${context.handFacts.lengths[openingSuit]}.`,
      `${secondSuitLengthApplies ? 'PASS' : 'FAIL'}: rebid ${candidateSuit} needs 4+ cards; ` +
        `opener has ${context.handFacts.lengths[candidateSuit]}.`,
    ],
    callEvidence: { requirements: [
      { kind: 'totalPoints', actual: points, min: minPoints, max: maxPoints,
        valuation: 'length', passed: pointsApply },
      { kind: 'suitLength', suit: openingSuit,
        actual: openingLength, min: minimumOpeningLength,
        passed: openingLengthApplies },
      { kind: 'suitLength', suit: candidateSuit,
        actual: context.handFacts.lengths[candidateSuit], min: 4,
        passed: secondSuitLengthApplies },
    ] },
  };
}

/// After a natural 3NT response to a one-level suit opening, a strong opener can invite slam
/// with quantitative 4NT.  This chosen treatment keeps Pass available as the practical game
/// decision; 4NT is not Blackwood in this auction family.
export function openerSuitThreeNtQuantitativeApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const isSuitThreeNt = opening !== null && opening.level === 1 && opening.strain !== 'NT' &&
    response === '3NT';
  const hcp = context.handFacts.hcp;
  const hcpQualifies = hcp >= 18 && hcp <= 21;
  const success = isSuitThreeNt && hcpQualifies;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: quantitative 4NT after a one-level suit opening and ` +
    `natural 3NT response requires an 18-21 HCP opener.`,
  ], callEvidence: { requirements: [
    { kind: 'hcp', actual: hcp, min: 18, max: 21, passed: hcpQualifies },
  ] } };
}

/// A Jacoby 2NT four-level side-suit rebid shows a good five-card-or-longer suit.  This chosen
/// executable threshold is at least two of A/K/Q/J in the bid suit.
export function openerJacobyGoodSideSuitApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderCall(context.dealer, context.auction);
  const candidate = parseSuitBid(call);
  if (opening === null || (opening.strain !== 'H' && opening.strain !== 'S') ||
      response !== '2NT' || candidate === null || candidate.strain === 'NT' ||
      candidate.strain === opening.strain) {
    return { success: false, telemetryLines: ['FAIL: not a Jacoby 2NT side-suit rebid.'] };
  }
  const suit = candidate.strain as Suit;
  const cards = getCardsForSuit(context.hand, suit);
  const honorCount = cards.filter((card) =>
    card.rank === 'A' || card.rank === 'K' || card.rank === 'Q' || card.rank === 'J').length;
  const success = cards.length >= 5 && honorCount >= 2;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${suit} has ${cards.length} cards and ${honorCount} of A/K/Q/J; ` +
    'Jacoby side-suit rebid needs 5+ cards and at least two top-four honors.',
  ], callEvidence: { openerJacobySideSuit: {
    suit, length: cards.length, topFourHonors: honorCount,
  } } };
}

///
///
//// Opener Rebids After Sandwich Interference

/// The three-level minor repeat is competitive only when the normal two-level repeat is blocked.
export function refineOpenerDisplacedMinorRepeat (calls: Call[], context: AuctionEvalContext): CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || (opening.strain !== 'C' && opening.strain !== 'D') ||
      isLegalCall(`2${opening.strain}` as SuitBid, context.auction)) {
    return { calls: [], telemetryLines: ['No displaced economical minor repeat.'] };
  }
  return refineOpenerOpeningSuitToLevel(calls, context, 3);
}

/// A displaced repeat needs both sufficient length and good honors; its strength is not an invitation.
export function openerDisplacedMinorRepeatApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || bid.strain === 'NT') return { success: false, telemetryLines: ['FAIL: missing required auction context.'] };
  const suit = bid.strain;
  const points = context.handFacts.totalPointsWLength;
  const length = context.handFacts.lengths[suit];
  const quality = hasPreemptSuitQuality(context.hand, suit);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'totalPoints', actual: points, min: 16, max: 18, valuation: 'length', passed: points >= 16 && points <= 18 },
    { kind: 'suitLength', suit, actual: length, min: 6, passed: length >= 6 },
    { kind: 'goodSuitQuality', suit, passed: quality },
  ];
  return { success: requirements.every((requirement) => requirement.passed),
    telemetryLines: [`Displaced ${call}: ${points} total points with length, ${length} cards, good suit ${quality}.`],
    callEvidence: { requirements } };
}

/// The rule context establishes a natural one-level response and either a natural suit
/// intervention or takeout Double. Check stoppers privately; public NT meaning is independent.
export function openerSandwichNtApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const action = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  if (opening === null || opening.strain === 'NT' || response === null || response.strain === 'NT' ||
      action === null) return { success: false, telemetryLines: ['FAIL: missing required auction context.'] };
  const facts = context.handFacts;
  const minorMinimum = call === '1NT' && (opening.strain === 'C' || opening.strain === 'D');
  const min = call === '1NT' ? 12 : 18;
  const max = call === '1NT' ? 14 : 19;
  const base = minorMinimum ? openerMinorOneLevelOneNtApplies(call, context) : undefined;
  const requirements: NonNullable<CallEvidence['requirements']> = base?.callEvidence?.requirements ?? [
    { kind: 'hcp', actual: facts.hcp, min, max, passed: facts.hcp >= min && facts.hcp <= max },
    { kind: 'balanced', actual: facts.balanced, passed: facts.balanced },
    { kind: 'partnerSupport', suit: response.strain, actual: facts.lengths[response.strain], max: 3,
      passed: facts.lengths[response.strain] < 4 },
  ];
  // A takeout Double implies both unbid suits, but does not name either as a natural contract.
  const bid = parseSuitBid(action);
  const stopperSuits = action === 'Double' ? SUITS.filter((suit) => suit !== opening.strain && suit !== response.strain) :
    bid !== null && bid.strain !== 'NT' ? [bid.strain] : [];
  for (const suit of stopperSuits) {
    requirements.push({ kind: 'stopper', suit, passed: hasBasicSuitStopper(context, suit) });
  }
  return { success: (base === undefined || base.success) && stopperSuits.length > 0 &&
      requirements.every((requirement) => requirement.passed),
    telemetryLines: [...(base?.telemetryLines ?? []),
      `Competitive ${call}: ${facts.hcp} HCP, balanced ${facts.balanced}, stoppers ${stopperSuits.join(', ')}.`,
      ...requirements.filter((requirement) => requirement.kind === 'stopper').map((requirement) =>
        `${requirement.passed ? 'PASS' : 'FAIL'}: basic stopper in ${requirement.suit}.`)],
    callEvidence: { ...base?.callEvidence, requirements } };
}

/// Use shortage valuation when the specified response support is present; null uses length only.
/// Four cards remain the ordinary one-level new-suit support requirement.
/// Suppression of the minimum Pass or extra-value boundary uses evaluated constructive actions.
export function openerSandwichStrengthApplies (context: RuleEvalContext, minimum: boolean,
    responseSupport: number | null = 4): AppliesWhenResult {
  const response = getResponderBid(context);
  if (response === null) return { success: false, telemetryLines: ['FAIL: missing required auction context.'] };
  const facts = context.handFacts;
  const fit = responseSupport !== null && response.strain !== 'NT' &&
    facts.lengths[response.strain] >= responseSupport;
  const valuation = fit ? 'shortage' : 'length';
  const actual = fit ? facts.totalPointsWShortage : facts.totalPointsWLength;
  const min = minimum ? 12 : 17;
  const max = minimum ? 16 : undefined;
  const passed = actual >= min && (max === undefined || actual <= max);
  return { success: passed,
    telemetryLines: [`${passed ? 'PASS' : 'FAIL'}: ${actual} total points with ${valuation}; ` +
      `requires ${min}${max === undefined ? '+' : `–${max}`}.`],
    callEvidence: { requirements: [{ kind: 'totalPoints', actual, min, max, valuation,
      hcp: facts.hcp, passed }] } };
}

/// Auction facts for explaining opener rebids after sandwich interference, whether the rule
/// also applies without interference or is specific to competition.  The declarations establish
/// the response meaning; this builder does not test eligibility.
export function buildOpenerSandwichContinuationEvidence (_call: Call, context: RuleEvalContext): CallEvidence | undefined {
  const action = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  const response = getResponderCall(context.dealer, context.auction);
  const opening = getOpenerOpeningBid(context);
  if (action === null || response === null || opening === null || opening.strain === 'NT') return undefined;
  return { openerSandwichContinuation: { action, response, openingSuit: opening.strain,
    lengths: context.handFacts.lengths, hcp: context.handFacts.hcp } };
}

/// Use the normal responder-suit expectation for shortage valuation after sandwich interference,
/// not the direct-competition five-card promise.
export function openerSandwichTwoLevelStrengthApplies (context: RuleEvalContext, minimum: boolean): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  return openerSandwichStrengthApplies(context, minimum, normalResponseSupportMinimum(opening, response));
}

/// The ordinary 2H response to 1S shows five hearts; other natural responses normally show four.
function normalResponseSupportMinimum (opening: ParsedSuitBid | null, response: ParsedSuitBid | null): number {
  return opening?.strain === 'S' && response?.level === 2 && response.strain === 'H' ? 3 : 4;
}

/// A balanced 15-count can open 1D under the 16–18 1NT agreement.  Preserve the other
/// two-level response NT ranges and require a real stopper after sandwich competition.
export function openerStandardTwoLevelMinimumNtApplies (context: RuleEvalContext, system: BiddingSystem,
    treatment: 'quiet' | 'sandwich'): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const max = opening?.strain === 'D' && response?.level === 2 && response.strain === 'C' &&
    system.oneNtOpening === '16-18' ? 15 : 14;
  if (treatment === 'sandwich') {
    return openerSandwichNaturalNtApplies(context, 12, max, 'hcp', 'balanced');
  }
  const { hcp, balanced } = context.handFacts;
  const strengthPass = hcp >= 12 && hcp <= max;
  return { success: strengthPass && balanced, telemetryLines: [
    `${strengthPass ? 'PASS' : 'FAIL'}: ${hcp} HCP requires 12–${max}.`,
    `${balanced ? 'PASS' : 'FAIL'}: balanced is ${balanced}.`,
  ], callEvidence: { requirements: [
    { kind: 'hcp', actual: hcp, min: 12, max, passed: strengthPass },
    { kind: 'balanced', actual: balanced, passed: balanced },
    { kind: 'rebidShape', shape: 'balanced', passed: balanced },
    { kind: 'shapeProperty', property: 'balanced', actual: balanced, required: true, passed: balanced },
  ] } };
}

/// Retain the existing NT ranges and distribution tests, but require a basic stopper
/// in the actual natural sandwich overcall. Double is not a named opposing suit.
export function openerSandwichNaturalNtApplies (context: RuleEvalContext,
    min: number, max: number, valuation: 'hcp' | 'length',
    shape: 'balanced' | 'balancedOrSemiBalanced' | 'semiBalancedOnly'): AppliesWhenResult {
  const action = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  const bid = action === null ? null : parseSuitBid(action);
  if (bid === null || bid.strain === 'NT') return { success: false,
    telemetryLines: ['FAIL: no actual natural opposing suit for this NT treatment.'] };
  const facts = context.handFacts;
  const actual = valuation === 'hcp' ? facts.hcp : facts.totalPointsWLength;
  const shapePass = shape === 'balanced' ? facts.balanced :
    facts.balancedOrSemiBalanced && (shape !== 'semiBalancedOnly' || !facts.balanced);
  const stopped = hasBasicSuitStopper(context, bid.strain);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    valuation === 'hcp' ? { kind: 'hcp', actual, min, max, passed: actual >= min && actual <= max } :
      { kind: 'totalPoints', actual, min, valuation: 'length', passed: actual >= min },
    { kind: 'rebidShape', shape, passed: shapePass },
    { kind: 'stopper', suit: bid.strain, passed: stopped },
  ];
  if (valuation === 'length') requirements.push({ kind: 'hcp', actual: facts.hcp, max, passed: facts.hcp <= max });
  return { success: requirements.every((requirement) => requirement.passed),
    telemetryLines: [`Competitive NT: ${actual} ${valuation === 'hcp' ? 'HCP' : 'length points'}, ` +
      `${shape} ${shapePass}, basic stopper in ${bid.strain} ${stopped}.`],
    callEvidence: { requirements } };
}

//// Opener natural NT game placement after responder's NT

/// Strong semi-balanced game placement needs protection as well as strength.
/// A later opposing suit must be stopped by opener, not credited to responder.
export function openerNaturalOneNtGameApplies (context: RuleEvalContext,
    treatment: 'quiet' | 'direct' | 'sandwich'): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.strain === 'NT') return { success: false,
    telemetryLines: ['FAIL: no natural suit opening.'] };
  const f = context.handFacts;
  const { promised, laterSuits } = getOpenerNaturalNtStopperPromises(context, treatment);
  const protection = evaluateNtProtection(context, promised, opening.strain);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: f.hcp, min: 20, max: 21, passed: f.hcp >= 20 && f.hcp <= 21 },
    { kind: 'rebidShape', shape: 'semiBalancedOnly', passed: f.balancedOrSemiBalanced && !f.balanced },
    ...laterSuits.map((suit) => ({ kind: 'stopper' as const, suit,
      passed: hasBasicSuitStopper(context, suit) })),
  ];
  const success = requirements.every((check) => check.passed) && protection.passed &&
    (treatment !== 'sandwich' || laterSuits.length > 0);
  return { success, telemetryLines: [`${success ? 'PASS' : 'FAIL'}: ${f.hcp} HCP, ` +
    `semi-balanced=${f.balancedOrSemiBalanced && !f.balanced}, NT protection=${protection.passed}.`],
    callEvidence: { requirements, ntProtection: protection } };
}

//// Opener acceptance of a natural 2NT invitation

/// A natural 2NT response has promised balance, but only a competitive response
/// promises a stopper in the suit bid before it.  Preserve the old strength ranges.
export function openerNaturalTwoNtAcceptanceApplies (context: RuleEvalContext,
    treatment: 'quiet' | 'direct' | 'sandwich'): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.strain === 'NT') return { success: false,
    telemetryLines: ['FAIL: no natural suit opening.'] };
  const f = context.handFacts;
  const suit = opening.strain;
  const { promised, laterSuits } = getOpenerNaturalNtStopperPromises(context, treatment);
  const protection = evaluateNtProtection(context, promised, suit);
  const ordinaryShapeRequired = treatment !== 'direct';
  const ordinaryShape = f.balancedOrSemiBalanced;
  const noVoid = f.voidCount === 0;
  const ordinary = (!ordinaryShapeRequired || ordinaryShape && noVoid) && protection.passed;
  const longMinorAllowed = treatment === 'quiet';
  const openingLength = f.lengths[suit];
  const solid = hasSolidSuitTopHonors(context.hand, suit);
  const longMinor = longMinorAllowed && noVoid && openingLength >= 7 && solid &&
    protection.holdings.every((holding) => holding.ownStopper);
  const min = treatment === 'direct' ? 14 : 13;
  const max = treatment === 'direct' ? 18 : 21;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: f.hcp, min, max, passed: f.hcp >= min && f.hcp <= max },
    ...laterSuits.map((other) => ({ kind: 'stopper' as const, suit: other,
      passed: hasBasicSuitStopper(context, other) })),
  ];
  const success = requirements.every((check) => check.passed) && (ordinary || longMinor);
  return { success, telemetryLines: [`${success ? 'PASS' : 'FAIL'}: ${f.hcp} HCP, ` +
    `NT protection=${protection.passed}, ordinary=${ordinary}, long-minor=${longMinor}.`],
    callEvidence: { requirements, ntProtection: protection, openerNtInvitation: {
      ordinaryShapeRequired, ordinaryShape, noVoid, longMinorAllowed, longMinor,
      openingSuit: suit, openingLength, solid, ordinary,
    } } };
}


/// Separate the suits responder's natural competitive NT promised to stop from
/// opposing suits introduced later. Only the public auction supplies these facts.
function getOpenerNaturalNtStopperPromises (context: AuctionEvalContext,
    treatment: 'quiet' | 'direct' | 'sandwich'): { promised: Suit[]; laterSuits: Suit[] } {
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  const priorOvercall = treatment === 'direct' && openingInfo !== null ?
    parseSuitBid(context.auction[openingInfo.index + 1] ?? 'Pass') : null;
  const promised: Suit[] = priorOvercall !== null && priorOvercall.strain !== 'NT' ?
    [priorOvercall.strain] : [];
  const action = treatment === 'sandwich' ? getSandwichCallForOpenerRebid(context.dealer, context.auction) : null;
  const sandwich = action === null ? null : parseSuitBid(action);
  const laterSuits = treatment === 'sandwich' && sandwich !== null && sandwich.strain !== 'NT' ?
    [sandwich.strain] : treatment === 'direct' ?
      getOpponentNaturallyBidSuitsForOpenerRebid(context.dealer, context.auction).filter((other) =>
        !promised.includes(other)) : [];
  return { promised, laterSuits };
}


//// Opener game placement after natural minor raises

/// Normal strength-based game placement needs suitable NT shape and outside protection.
/// In a quiet auction only, a strong long minor can provide an alternative source of tricks.
export function openerMinorRaiseThreeNtApplies (context: RuleEvalContext, min: number,
    allowLongMinor: boolean): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  if (opening?.strain !== 'C' && opening?.strain !== 'D') return { success: false,
    telemetryLines: ['FAIL: no agreed opening minor.'] };
  const suit = opening.strain;
  const f = context.handFacts;
  const outside = SUITS.filter((other) => other !== suit).map((other) => ({
    suit: other, length: f.lengths[other], stopped: hasBasicSuitStopper(context, other),
  }));
  const minorLength = f.lengths[suit];
  const solid = hasSolidSuitTopHonors(context.hand, suit);
  const noVoid = f.voidCount === 0;
  const ordinaryShape = f.balancedOrSemiBalanced;
  const ordinary = noVoid && ordinaryShape && outside.filter((holding) => holding.stopped).length >= 2 &&
    outside.every((holding) => holding.length !== 2 || holding.stopped);
  // Do not assume that a natural raise promises a particular missing honor or entry.
  const longMinorAllowed = allowLongMinor && getDirectInterference(context.dealer, context.auction) === 'none' &&
    getSandwichCallForOpenerRebid(context.dealer, context.auction) === null;
  const longMinor = longMinorAllowed && noVoid && minorLength >= 7 && solid &&
    outside.every((holding) => holding.stopped);
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: f.hcp, max: 21, passed: f.hcp <= 21 },
    { kind: 'totalPoints', actual: f.totalPointsWLength, min, valuation: 'length',
      passed: f.totalPointsWLength >= min },
  ];
  // Rules specific to this sandwich auction may not declare openerRebidAfterInterference,
  // so check the opposing suit stopper explicitly.
  const sandwichCall = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  const opposing = sandwichCall === null ? null : parseSuitBid(sandwichCall);
  if (opposing !== null && opposing.strain !== 'NT') {
    requirements.push({ kind: 'stopper', suit: opposing.strain,
      passed: hasBasicSuitStopper(context, opposing.strain) });
  }
  const success = requirements.every((check) => check.passed) && (ordinary || longMinor);
  return { success, telemetryLines: [`${success ? 'PASS' : 'FAIL'}: ${f.totalPointsWLength} length points; ` +
    `ordinary NT=${ordinary}, long-minor NT=${longMinor}, no void=${noVoid}.`],
    callEvidence: { requirements, minorRaisePlacement: { kind: 'notrump', suit, minorLength, solid,
      ordinaryShape, noVoid, longMinorAllowed, outside, ordinary, longMinor } } };
}

/// Revalue a publicly established natural minor fit for suit game. Responder's minimum
/// support is five clubs or four diamonds; the actual responder hand is never consulted.
export function openerMinorRaiseGameApplies (context: RuleEvalContext, limit: boolean): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  if (opening?.strain !== 'C' && opening?.strain !== 'D') return { success: false,
    telemetryLines: ['FAIL: no agreed opening minor.'] };
  const f = context.handFacts;
  const minHcp = limit ? 13 : 16;
  const minPoints = limit ? 18 : 21;
  const shortness = f.singletonCount + f.voidCount > 0;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: f.hcp, min: minHcp, max: 21, passed: f.hcp >= minHcp && f.hcp <= 21 },
    { kind: 'totalPoints', actual: f.totalPointsWShortage, min: minPoints, valuation: 'shortage',
      passed: f.totalPointsWShortage >= minPoints },
    guaranteedFitRequirement(context, opening.strain, opening.strain === 'C' ? 5 : 4, 9),
  ];
  const success = shortness && requirements.every((check) => check.passed);
  return { success, telemetryLines: [`${success ? 'PASS' : 'FAIL'}: ${f.totalPointsWShortage} shortage points, ` +
    `known fit and shortness=${shortness}.`], callEvidence: { requirements,
    minorRaisePlacement: { kind: 'minor', shortness } } };
}

/// Game interest is not itself a game-placement recommendation. The shared boundary
/// suppression removes this guidance when an independently qualifying call exists.
export function openerMinorRaiseGameBoundaryApplies (context: RuleEvalContext, min: number): AppliesWhenResult {
  const success = context.handFacts.totalPointsWLength >= min;
  return { success, telemetryLines: [`Game interest after natural minor raise: ${success}.`] };
}

/// Responder promises five clubs or four diamonds. Require nine combined trumps,
/// not a hidden assumption that a convenient diamond opening promises four cards.
export function openerSandwichMinorRaiseApplies (call: Call, context: RuleEvalContext): AppliesWhenResult {
  const bid = parseSuitBid(call);
  if (bid === null || (bid.strain !== 'C' && bid.strain !== 'D')) return { success: false,
    telemetryLines: ['FAIL: no competitive minor raise.'] };
  const suit = bid.strain;
  const length = context.handFacts.lengths[suit];
  const min = suit === 'C' ? 4 : 5;
  const points = context.handFacts.totalPointsWLength;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'suitLength', suit, actual: length, min, passed: length >= min },
    { kind: 'totalPoints', actual: points, min: 12, max: 16, valuation: 'length',
      passed: points >= 12 && points <= 16 },
  ];
  return { success: requirements.every((requirement) => requirement.passed),
    telemetryLines: [`Competitive minor raise: ${length} cards (need ${min}), ${points} total points with length.`],
    callEvidence: { requirements } };
}

/// The minimum invitation-decline range is the existing quiet range, but a competitive
/// Pass leaves the opponent's contract. Stronger hands without game placement need judgment.
export function openerSandwichInvitationStrengthApplies (context: RuleEvalContext, minimum: boolean): AppliesWhenResult {
  const response = getResponderBid(context);
  if (response === null) return { success: false, telemetryLines: ['FAIL: no invitation.'] };
  const valuation = response.strain === 'NT' ? 'hcp' :
    response.strain === 'H' || response.strain === 'S' ? 'shortage' : 'length';
  const facts = context.handFacts;
  const actual = valuation === 'hcp' ? facts.hcp : valuation === 'shortage' ?
    facts.totalPointsWShortage : facts.totalPointsWLength;
  // A valid light opener also needs judgment if no selected decline or acceptance qualifies.
  const passed = minimum ? actual >= 12 && actual <= 13 : actual < 12 || actual >= 14;
  const requirements: NonNullable<CallEvidence['requirements']> = [valuation === 'hcp' ?
    { kind: 'hcp', actual, min: minimum ? 12 : undefined, max: minimum ? 13 : undefined, passed } :
    { kind: 'totalPoints', actual, valuation, min: minimum ? 12 : undefined,
      max: minimum ? 13 : undefined, passed }];
  return { success: passed, telemetryLines: [`Invitation: ${actual} ${valuation} points; ` +
    `${minimum ? 'minimum decline' : 'judgment boundary'} ${passed}.`], callEvidence: { requirements } };
}

//// Competitive Suit Rebids After a Negative Double
///

/// getOpenerNegativeDoubleInfo keeps the full competitive meaning of responder's negative Double
/// together for opener's second turn.  The implied suits come from the opening and overcall;
/// advancerKind records whether fourth hand Passed, supported the overcaller, described another
/// strain, or made one of the artificial actions already modeled by the advancing rules.
interface OpenerNegativeDoubleInfo {
  opening: ParsedSuitBid;
  overcall: ParsedSuitBid;
  impliedSuits: Suit[];
  advancerKind: AdvancerCallKind;
}

export function refineOpenerNegativeDoubleImpliedSuitRebid (
    calls: Call[], context: RuleEvalContext, strength: 'minimum' | 'medium' | 'maximum'):
    CallRefinementResult {
  const wanted = getOpenerNegativeDoubleImpliedSuitCall(context, strength);
  return {
    calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: wanted === null ? [
      `No selected ${strength} implied-suit rebid is available after the negative Double.`,
    ] : [
      `Negative-Double implied-suit fit: ${strength} opener selects ${wanted}.`,
    ],
  };
}

export function refineOpenerNegativeDoubleOpeningSuitRebid (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const wanted = getOpenerNegativeDoubleOpeningSuitCall(context);
  return {
    calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: wanted === null
      ? ['No selected six-card opening-suit repeat is available after the negative Double.']
      : [`Repeat opener's six-card suit economically with ${wanted}.`],
  };
}

export function openerNegativeDoubleNtApplies (
    call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const wanted = getOpenerNegativeDoubleNtCall(context);
  const success = wanted !== null && call === wanted;
  return {
    success,
    telemetryLines: [success
      ? `PASS: ${wanted} keeps the ordinary balanced range with all opponent suits stopped.`
      : 'FAIL: no selected natural NT rebid applies after the negative Double.'],
  };
}

/// openerNegativeDoubleCompetitionPassApplies keeps Pass as a real minimum action only after
/// advancer intervenes and no selected fit, six-card repeat, or natural NT description survives.
/// Responder still has another turn; this is not a conversion of the negative Double to penalty.
/// The selected-call helpers are shared with
/// opener-rebid-implied-suit-after-negative-double-competition-minimum,
/// opener-rebid-repeat-opening-suit-after-negative-double, and
/// opener-rebid-natural-nt-after-negative-double rules.  Keep the minimum support-point range
/// coordinated; Pass checks selected calls, not full rule qualification.
export function openerNegativeDoubleCompetitionPassApplies (
    _call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const info = getOpenerNegativeDoubleInfo(context);
  const points = context.handFacts.totalPointsWShortage;
  const noDescriptiveCall = info !== null && info.advancerKind !== 'pass' &&
    points >= 12 && points <= 16 &&
    getOpenerNegativeDoubleImpliedSuitCall(context, 'minimum') === null &&
    getOpenerNegativeDoubleOpeningSuitCall(context) === null &&
    getOpenerNegativeDoubleNtCall(context) === null;
  return {
    success: noDescriptiveCall,
    telemetryLines: [noDescriptiveCall
      ? 'PASS: advancer intervened and no selected minimum descriptive rebid remains.'
      : 'FAIL: Pass is not the selected negative-Double continuation for this hand.'],
  };
}

/// openerNegativeDoubleScopeBoundaryApplies marks a reviewed negative-Double continuation as a
/// fallback boundary.  The evaluator suppresses it whenever one of the concrete fit, long-suit,
/// NT, game, or minimum-Pass calls applies, so this reaches only the remaining judgment-heavy hand.
export function openerNegativeDoubleScopeBoundaryApplies (
    context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const success = getOpenerNegativeDoubleInfo(context) !== null;
  return {
    success,
    telemetryLines: [success
      ? 'PASS: reviewed negative-Double auction can use a scope boundary if no bid applies.'
      : 'FAIL: not a reviewed negative-Double opener continuation.'],
  };
}

/// openerSimpleRaiseContinuedCompetitionScopeBoundaryApplies identifies the medium-strength
/// simple-raise hands for which further competition has removed the trainer's ordinary game-try
/// structure.  These hands are strong enough to consider bidding again, but Pass versus competing
/// depends on shape, trump texture, honor location, vulnerability, and the level already reached.
export function openerSimpleRaiseContinuedCompetitionScopeBoundaryApplies (
    context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: no one-level suit opening for this boundary.'] };
  }
  const majorFit = opening.strain === 'H' || opening.strain === 'S';
  const points = majorFit
    ? context.handFacts.totalPointsWShortage
    : context.handFacts.totalPointsWLength;
  const success = points >= 17 && points <= 18;
  const label = majorFit ? 'shortage-adjusted' : 'length-adjusted';
  return {
    success,
    telemetryLines: [
      `${success ? 'PASS' : 'FAIL'}: ${points} ${label} points; boundary range is 17-18.`,
    ],
  };
}

/// getOpenerNegativeDoubleImpliedSuitCall implements the selected strength ladder for a known
/// implied-suit fit.  With advancer Pass, minimum opens the fit economically and medium jumps one
/// level.  Once advancer acts, minimum/medium hands use only a still-economical bid through the
/// three level; competition must not turn a vanished descriptive call into an automatic game.
/// Maximum values place an implied major in game.  With an implied minor and advancer Pass, a
/// strong jump below the four level describes the extra values without pretending five of a minor
/// is automatic.
function getOpenerNegativeDoubleImpliedSuitCall (
    context: RuleEvalContext, strength: 'minimum' | 'medium' | 'maximum'): SuitBid | null {
  const info = getOpenerNegativeDoubleInfo(context);
  if (info === null) return null;
  for (const suit of getOpenerNegativeDoubleFitSuits(context, info)) {
    const call = getOpenerNegativeDoubleSuitCall(context, info, suit, strength);
    if (call !== null) return call;
  }
  return null;
}

/// The strength ladder selects a public contract in each implied suit before private fit ordering.
export function openerNegativeDoubleSuitPublicMeaning (calls: Call[], context: AuctionEvalContext,
    strength: 'minimum' | 'medium' | 'maximum'): { calls: Call[] } {
  const info = getOpenerNegativeDoubleInfo(context);
  if (info === null) return { calls: [] };
  const publicCalls = info.impliedSuits.map((suit) =>
    getOpenerNegativeDoubleSuitCall(context, info, suit, strength));
  return { calls: calls.filter((call) => publicCalls.includes(call as SuitBid)) };
}

function getOpenerNegativeDoubleSuitCall (context: AuctionEvalContext, info: OpenerNegativeDoubleInfo,
    suit: Suit, strength: 'minimum' | 'medium' | 'maximum'): SuitBid | null {
  if (strength === 'maximum') {
    if (suit === 'H' || suit === 'S') {
      const game = `4${suit}` as SuitBid;
      if (isLegalCall(game, context.auction)) return game;
      return null;
    }
    if (info.advancerKind !== 'pass') return null;
    const cheapest = getCheapestAvailableSuitBidForOpener(context, suit, 3);
    const parsed = cheapest === null ? null : parseSuitBid(cheapest);
    if (parsed !== null && parsed.level + 1 <= 3) {
      return `${parsed.level + 1}${suit}` as SuitBid;
    }
    return null;
  }

  if (info.advancerKind !== 'pass') {
    const competitive = getCheapestAvailableSuitBidForOpener(context, suit, 3);
    if (competitive !== null) return competitive;
    return null;
  }

  const cheapest = getCheapestAvailableSuitBidForOpener(context, suit, 4);
  const parsed = cheapest === null ? null : parseSuitBid(cheapest);
  if (parsed === null) return null;
  if (strength === 'minimum') {
    if (parsed.level <= 3) return cheapest;
    return null;
  }
  const jumpLevel = parsed.level + 1;
  if (jumpLevel <= 3 || ((suit === 'H' || suit === 'S') && jumpLevel === 4)) {
    return `${jumpLevel}${suit}` as SuitBid;
  }
  return null;
}

/// getOpenerNegativeDoubleOpeningSuitCall keeps the ordinary six-card fallback only when opener
/// lacks a four-card implied-suit fit.  Competition may move that repeat upward, but this selected
/// treatment stops once repeating opener's suit would require the four level.
function getOpenerNegativeDoubleOpeningSuitCall (context: RuleEvalContext): SuitBid | null {
  const info = getOpenerNegativeDoubleInfo(context);
  if (info === null || getOpenerNegativeDoubleFitSuits(context, info).length > 0 ||
      context.handFacts.lengths[info.opening.strain as Suit] < 6) {
    return null;
  }
  return getCheapestAvailableSuitBidForOpener(context, info.opening.strain as Suit, 3);
}

/// getOpenerNegativeDoubleNtCall retains only the normal 12-14 1NT or 18-19 2NT description.
/// Do not promote an unavailable NT level after competition.  Opener also needs stoppers in every
/// suit the opponents have bid naturally, and NT is a fallback only without an implied-suit fit or
/// six-card opening-suit repeat.
function getOpenerNegativeDoubleNtCall (context: RuleEvalContext): SuitBid | null {
  const info = getOpenerNegativeDoubleInfo(context);
  if (info === null || ! context.handFacts.balanced ||
      getOpenerNegativeDoubleFitSuits(context, info).length > 0 ||
      context.handFacts.lengths[info.opening.strain as Suit] >= 6) {
    return null;
  }
  const opponentSuits = getOpponentNaturallyBidSuitsForOpenerRebid(context.dealer, context.auction);
  if (! opponentSuits.every((suit) => hasBasicSuitStopper(context, suit))) return null;
  const hcp = context.handFacts.hcp;
  const wanted = hcp >= 12 && hcp <= 14 ? '1NT' : hcp >= 18 && hcp <= 19 ? '2NT' : null;
  return wanted !== null && isLegalCall(wanted, context.auction) ? wanted : null;
}

/// getOpenerNegativeDoubleFitSuits returns the implied suits in which opener actually has the
/// four-card fit responder's Double asked opener to look for.  Prefer a longer fit; equal majors
/// use the existing major ordering, while equal minors are presented up the line.
function getOpenerNegativeDoubleFitSuits (
    context: RuleEvalContext, info: OpenerNegativeDoubleInfo): Suit[] {
  const fits = info.impliedSuits.map((suit) => ({ suit, length: context.handFacts.lengths[suit] }))
    .filter(({ length }) => length >= 4);
  if (fits.length > 1 && fits.every(({ suit }) => suit === 'H' || suit === 'S')) {
    return orderMajorSuitCandidates(fits).map(({ suit }) => suit);
  }
  fits.sort((left, right) => right.length - left.length ||
    STRAIN_ORDER.indexOf(left.suit) - STRAIN_ORDER.indexOf(right.suit));
  return fits.map(({ suit }) => suit);
}

/// getCheapestAvailableSuitBidForOpener finds the lowest legal bid in a particular strain from
/// opener's actual competitive position rather than measuring from responder's compact call.
function getCheapestAvailableSuitBidForOpener (
    context: AuctionEvalContext, suit: Suit, maximumLevel: number): SuitBid | null {
  for (let level = 1; level <= maximumLevel; level += 1) {
    const call = `${level}${suit}` as SuitBid;
    if (isLegalCall(call, context.auction)) return call;
  }
  return null;
}

function getOpenerNegativeDoubleInfo (context: AuctionEvalContext): OpenerNegativeDoubleInfo | null {
  if (context.stage !== 'openerRebid' ||
      getDirectInterference(context.dealer, context.auction) !== 'suitOvercall') {
    return null;
  }
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 4 ||
      context.auction[openingInfo.index + 2] !== 'Double') {
    return null;
  }
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
  const advancerKind = getAdvancerCallKindForOpenerRebid(context.dealer, context.auction);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' || advancerKind === null ||
      advancerKind === 'responsiveDouble' || advancerKind === 'other') {
    return null;
  }
  return {
    opening,
    overcall,
    impliedSuits: getNegativeDoubleImpliedSuits(opening, overcall),
    advancerKind,
  };
}

///
//// Competitive Suit Rebids After a Forcing Response
///

/// Preserve forcing-response evidence when opener rebids immediately after a suit overcall.
/// The rule's auction context establishes the competition stage; this builder does not
/// decide whether the candidate call qualifies.
export function buildOpenerOvercallTwoLevelNewSuitRebidEvidence (
    call: Call, context: RuleEvalContext): CallEvidence | undefined {
  return buildOpenerCompetitiveForcingRebidEvidence(call, context, false);
}

/// Preserve the same forcing-response facts after advancer has entered the competition.
/// Keeping this builder distinct records the additional opponent action explicitly.
export function buildOpenerForcingResponseAdvancerRebidEvidence (
    call: Call, context: RuleEvalContext): CallEvidence | undefined {
  return buildOpenerCompetitiveForcingRebidEvidence(call, context, true);
}

/// Share the hand and auction observations without relying on rule IDs for the distinction
/// between immediate overcall situations and later advancer competition.
function buildOpenerCompetitiveForcingRebidEvidence (
    call: Call, context: RuleEvalContext, afterAdvancerAction: boolean): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const first = getOpenerOpeningBid(context);
  const responderCall = getResponderCall(context.dealer, context.auction);
  const response = responderCall === null ? null : parseSuitBid(responderCall);
  if (first === null || first.strain === 'NT' ||
      response === null || response.strain === 'NT') {
    return undefined;
  }
  const openingSuit = first.strain as Suit;
  const responseSuit = response.strain as Suit;
  const interference = getDirectInterference(context.dealer, context.auction);
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  const firstOpponentCall = openingInfo === null ? undefined :
    context.auction[openingInfo.index + 1];
  const overcall = firstOpponentCall === undefined ? null : parseSuitBid(firstOpponentCall);
  // One-level natural responses after a Double need four cards. After an overcall,
  // five are normally needed, except a major over a 1D overcall of a minor opening.
  const fourCardOneLevel = interference === 'takeoutDouble' ||
    (interference === 'suitOvercall' &&
     (openingSuit === 'C' || openingSuit === 'D') && overcall?.strain === 'D' &&
     (responseSuit === 'H' || responseSuit === 'S'));
  const responseMinLength = response.level === 2 ? 5 : fourCardOneLevel ? 4 : 5;
  const rebid = parseSuitBid(call);
  const bidSuit = rebid !== null && rebid.strain !== 'NT' ? rebid.strain as Suit : null;
  return { openerCompetitiveForcingRebid: {
    openingSuit, responseSuit, responseLevel: response.level, responseMinLength,
    openingLength: context.handFacts.lengths[openingSuit],
    responseSupport: context.handFacts.lengths[responseSuit],
    requiredSupport: response.level === 2 ? 3 : 4,
    rebidSuit: bidSuit,
    rebidLength: bidSuit === null ? 0 : context.handFacts.lengths[bidSuit],
    afterAdvancerAction,
    opponentStoppers: call.endsWith('NT') ? getOpponentNaturallyBidSuitsForOpenerRebid(
      context.dealer, context.auction).map((suit) => ({
        suit,
        holding: getCardsForSuit(context.hand, suit).map((card) => card.rank).join(''),
        passed: hasBasicSuitStopper(context, suit),
      })) : [],
  } };
}

/// Record opponent suits and stoppers after responder's competitive three-level game force.
/// This builder provides facts for successful and rejected calls without deciding eligibility.
export function buildOpenerThreeLevelForcingRebidEvidence (
    _call: Call, context: RuleEvalContext): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const first = getOpenerOpeningBid(context);
  const firstInfo = getOpeningCallInfo(context.dealer, context.auction);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const response = responseCall === null ? null : parseSuitBid(responseCall);
  if (first === null || first.strain === 'NT' || response === null ||
      response.level !== 3 || response.strain === 'NT' || firstInfo === null) {
    return undefined;
  }
  const openingSuit = first.strain as Suit;
  const responderSuit = response.strain as Suit;
  const opponentSuits = getOpponentNaturallyBidSuitsForOpenerRebid(
    context.dealer, context.auction);
  return { openerThreeLevelGameForceRebid: {
    openingSuit, openingLength: context.handFacts.lengths[openingSuit],
    responderSuit, responseSupport: context.handFacts.lengths[responderSuit],
    advancerCall: context.auction[firstInfo.index + 3] ?? 'Pass',
    opponentSuits,
    unstoppedSuits: opponentSuits.filter((suit) => !hasBasicSuitStopper(context, suit)),
  } };
}

/// refineOpenerForcingResponseCompetitionSupport keeps a natural raise of responder's forcing suit
/// only through the three level.  Competition may make the old cheap raise unavailable, but moving
/// one level higher remains descriptive when it is still below game; a forced game-level decision
/// is left to the separate maximum rule or scope-boundary guidance.
export function refineOpenerForcingResponseCompetitionSupport (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null || context.handFacts.lengths[info.response.strain as Suit] < info.minimumSupport) {
    return { calls: [], telemetryLines: ['No supported forcing-response fit is available.'] };
  }
  const wanted = cheapestBidInStrainAfter(info.advance, info.response.strain);
  const parsed = wanted === null ? null : parseSuitBid(wanted);
  if (parsed === null || parsed.level > 3) {
    return { calls: [], telemetryLines: ['Competition has pushed the natural raise to game level.'] };
  }
  return {
    calls: calls.filter((call) => call === wanted),
    telemetryLines: [`Support responder at the cheapest available level with ${wanted}.`],
  };
}

/// refineOpenerForcingResponseCompetitionRepeat keeps a six-card opening suit at the cheapest
/// available level through three.  It deliberately does not promote a blocked partscore rebid into
/// a game-level decision merely because advancer consumed bidding space.
export function refineOpenerForcingResponseCompetitionRepeat (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null || context.handFacts.lengths[info.opening.strain as Suit] < 6) {
    return { calls: [], telemetryLines: ['No six-card opening suit is available to repeat.'] };
  }
  const wanted = cheapestBidInStrainAfter(info.advance, info.opening.strain);
  const parsed = wanted === null ? null : parseSuitBid(wanted);
  if (parsed === null || parsed.level > 3) {
    return { calls: [], telemetryLines: ['Competition has pushed the opening-suit rebid too high.'] };
  }
  return {
    calls: calls.filter((call) => call === wanted),
    telemetryLines: [`Repeat the six-card opening suit economically with ${wanted}.`],
  };
}

/// refineOpenerForcingResponseCompetitionGameRaise keeps only game in responder's natural suit
/// when opener has maximum values and the support promised by this competitive response family.
export function refineOpenerForcingResponseCompetitionGameRaise (
    calls: Call[], context: RuleEvalContext): CallRefinementResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null || context.handFacts.lengths[info.response.strain as Suit] < info.minimumSupport) {
    return { calls: [], telemetryLines: ['No maximum forcing-response fit is available.'] };
  }
  const targetLevel = info.response.strain === 'H' || info.response.strain === 'S' ? 4 : 5;
  const wanted = `${targetLevel}${info.response.strain}` as SuitBid;
  return {
    calls: calls.filter((call) => call === wanted),
    telemetryLines: [`Maximum opener places the supported responder suit in game at ${wanted}.`],
  };
}

/// openerForcingResponseCompetitionNtApplies retains only the ordinary balanced notrump ranges
/// whose original contract level is still available after advancer acts.  The evaluator's shared
/// competitive filter separately requires stoppers in every suit the opponents bid naturally.
export function openerForcingResponseCompetitionNtApplies (
    call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null || ! context.handFacts.balanced ||
      context.handFacts.lengths[info.response.strain as Suit] >= info.minimumSupport) {
    return { success: false, telemetryLines: ['FAIL: no balanced forcing-response NT rebid.'] };
  }
  const hcp = context.handFacts.hcp;
  let wanted: SuitBid | null = null;
  if (hcp >= 12 && hcp <= 14) {
    wanted = info.response.level === 1 ? '1NT' : '2NT';
  } else if (hcp >= 18 && hcp <= 19) {
    wanted = info.response.level === 1 ? '2NT' : '3NT';
  }
  const success = wanted !== null && call === wanted &&
    isLegalCall(wanted, context.auction);
  // Record the range belonging to this candidate, independently of the hand's HCP.
  // A blocked NT level or a missing stopper is filtered before this function runs.
  const minimumCall = info.response.level === 1 ? '1NT' : '2NT';
  const maximumCall = info.response.level === 1 ? '2NT' : '3NT';
  const requiredRange = call === minimumCall ? { min: 12, max: 14 } :
    call === maximumCall ? { min: 18, max: 19 } : null;
  const hcpRequirement = requiredRange === null ? undefined : {
    kind: 'hcp' as const, actual: hcp, min: requiredRange.min, max: requiredRange.max,
    passed: hcp >= requiredRange.min && hcp <= requiredRange.max,
  };
  return {
    success,
    telemetryLines: [success
      ? `PASS: ${wanted} retains the natural balanced range after advancer competes.`
      : 'FAIL: no available natural notrump rebid matches this strength and response level.'],
    callEvidence: hcpRequirement === undefined ? undefined :
      { requirements: [hcpRequirement] },
  };
}

/// openerForcingResponseCompetitionPassApplies keeps a genuine minimum Pass only when competition
/// has removed the selected descriptive continuations.  Responder still has another turn; this is
/// not a claim that the original forcing response was weak or that opener would Pass without the
/// intervening call.
/// The clear-continuation helper tracks the related support, repeat, second-suit and NT rules;
/// its descriptive-call checks are not a full re-evaluation of their separate strength constraints.
export function openerForcingResponseCompetitionPassApplies (
    _call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null) {
    return { success: false, telemetryLines: ['FAIL: not a reviewed forcing-response competition.'] };
  }
  const hasFit = context.handFacts.lengths[info.response.strain as Suit] >= info.minimumSupport;
  const valuation: 'length' | 'shortage' = hasFit ? 'shortage' : 'length';
  const points = hasFit
    ? context.handFacts.totalPointsWShortage
    : context.handFacts.totalPointsWLength;
  const pointRequirement = { kind: 'totalPoints' as const, actual: points,
    hcp: hasFit ? context.handFacts.hcp : undefined,
    min: 12, max: 16, valuation, passed: points >= 12 && points <= 16 };
  if (!pointRequirement.passed) {
    return {
      success: false,
      telemetryLines: [`FAIL: minimum Pass range is 12-16; hand has ${points}.`],
      callEvidence: { requirements: [pointRequirement] },
    };
  }
  const clearContinuation = hasClearForcingResponseCompetitionContinuation(context, info);
  return {
    success: ! clearContinuation,
    telemetryLines: [clearContinuation
      ? 'FAIL: a selected natural descriptive continuation remains available.'
      : 'PASS: competition removed the selected descriptive rebids; minimum opener may Pass.'],
    callEvidence: { requirements: [pointRequirement] },
  };
}

/// openerForcingResponseCompetitionScopeBoundaryApplies identifies extra-value hands after a
/// natural forcing responder suit where no concrete modeled action survives.  A concrete rule, if
/// one applies, suppresses this explanatory fallback in the evaluator.
export function openerForcingResponseCompetitionScopeBoundaryApplies (
    context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const info = getOpenerForcingResponseCompetitionInfo(context);
  if (info === null) {
    return { success: false, telemetryLines: ['FAIL: not a reviewed forcing-response competition.'] };
  }
  const hasFit = context.handFacts.lengths[info.response.strain as Suit] >= info.minimumSupport;
  const points = hasFit
    ? context.handFacts.totalPointsWShortage
    : context.handFacts.totalPointsWLength;
  const success = points >= 17;
  return {
    success,
    telemetryLines: [
      `${success ? 'PASS' : 'FAIL'}: extra-value boundary starts at 17; hand has ${points}.`,
    ],
  };
}

/// hasClearForcingResponseCompetitionContinuation mirrors only the concrete minimum continuations
/// declared for this family.  It is intentionally narrower than general bridge judgment: support, a
/// six-card opening suit, an unchanged economical second suit, or a natural balanced NT rebid.
/// Keep the support, repeat, second-suit and NT checks coordinated with
/// opener-rebid-{support,repeat,second-suit,nt}-after-forcing-response-advancer-competition rules.
/// This checks clear descriptions for minimum opener rather than each rule's full strength range.
function hasClearForcingResponseCompetitionContinuation (
    context: RuleEvalContext,
    info: { opening: ParsedSuitBid; response: ParsedSuitBid; advance: ParsedSuitBid;
            minimumSupport: number }): boolean {
  const responseSuit = info.response.strain as Suit;
  if (context.handFacts.lengths[responseSuit] >= info.minimumSupport) {
    const raise = cheapestBidInStrainAfter(info.advance, responseSuit);
    const parsedRaise = raise === null ? null : parseSuitBid(raise);
    if (parsedRaise !== null && parsedRaise.level <= 3) return true;
  }
  const openingSuit = info.opening.strain as Suit;
  if (context.handFacts.lengths[openingSuit] >= 6) {
    const repeat = cheapestBidInStrainAfter(info.advance, openingSuit);
    const parsedRepeat = repeat === null ? null : parseSuitBid(repeat);
    if (parsedRepeat !== null && parsedRepeat.level <= 3) return true;
  }
  const opponentSuits = getOpponentNaturallyBidSuitsForOpenerRebid(
    context.dealer, context.auction);
  for (const suit of SUITS) {
    if (suit === openingSuit || suit === responseSuit || opponentSuits.includes(suit) ||
        context.handFacts.lengths[suit] < 4) {
      continue;
    }
    const cheapest = cheapestBidInStrainAfter(info.response, suit);
    const candidate = cheapest === null ? null : parseSuitBid(cheapest);
    if (cheapest !== null && candidate !== null &&
        ! openerRebidIsReverse(info.opening, info.response, candidate) &&
        isLegalCall(cheapest, context.auction)) {
      return true;
    }
  }
  if (! context.handFacts.balanced || context.handFacts.hcp < 12 || context.handFacts.hcp > 14 ||
      context.handFacts.lengths[responseSuit] >= info.minimumSupport) {
    return false;
  }
  const ntCall = (info.response.level === 1 ? '1NT' : '2NT') as SuitBid;
  return isLegalCall(ntCall, context.auction) &&
    opponentSuits.every((suit) => hasBasicSuitStopper(context, suit));
}

/// getOpenerForcingResponseCompetitionInfo recognizes the reviewed continuation where responder
/// introduced a natural forcing suit and advancer then competed naturally.  The response meaning
/// comes from the interference family: one-level natural responses are forcing after either a suit
/// overcall or takeout Double, while a non-jump two-level response after a suit overcall is also
/// forcing one round and promises five or more cards.
function getOpenerForcingResponseCompetitionInfo (context: RuleEvalContext):
    { opening: ParsedSuitBid; response: ParsedSuitBid; advance: ParsedSuitBid;
      minimumSupport: number } | null {
  if (context.stage !== 'openerRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 4) return null;
  const opening = parseSuitBid(openingInfo.call);
  const overcallCall = context.auction[openingInfo.index + 1];
  const responseCall = context.auction[openingInfo.index + 2];
  const advanceCall = context.auction[openingInfo.index + 3];
  const response = responseCall === undefined ? null : parseSuitBid(responseCall);
  const advance = advanceCall === undefined ? null : parseSuitBid(advanceCall);
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      response === null || response.strain === 'NT' || advance === null ||
      response.strain === opening.strain) {
    return null;
  }
  const advancerKind = getAdvancerCallKindForOpenerRebid(context.dealer, context.auction);
  const interference = getDirectInterference(context.dealer, context.auction);
  if (interference === 'suitOvercall') {
    const overcall = overcallCall === undefined ? null : parseSuitBid(overcallCall);
    if (overcall === null || overcall.strain === 'NT' || response.strain === overcall.strain ||
        (response.level !== 1 && response.level !== 2) ||
        cheapestBidInStrainAfter(overcall, response.strain) !== responseCall ||
        (advancerKind !== 'raise' && advancerKind !== 'preemptiveRaise' &&
         advancerKind !== 'newSuit')) {
      return null;
    }
    return { opening, response, advance, minimumSupport: response.level === 2 ? 3 : 4 };
  }
  if (interference === 'takeoutDouble') {
    if (response.level !== 1 || cheapestBidInStrainAfter(opening, response.strain) !== responseCall ||
        advancerKind !== 'newSuit') {
      return null;
    }
    return { opening, response, advance, minimumSupport: 4 };
  }
  return null;
}

///
//// Other Competitive Suit Rebids
///

/// Collect the opening suit and responder's action for weak competitive Pass rebids.
/// This supports explanations of successful and rejected calls; it does not test eligibility.
export function buildOpenerWeakCompetitiveRebidEvidence (
    _call: Call, context: RuleEvalContext): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const first = getOpenerOpeningBid(context);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const response = responseCall === null ? null : parseSuitBid(responseCall);
  if (first === null || first.strain === 'NT' || responseCall === null) {
    return undefined;
  }
  const openingSuit = first.strain as Suit;
  const responseSuit = response !== null && response.strain !== 'NT' &&
    response.strain !== first.strain ? response.strain as Suit : null;
  return { openerWeakCompetitiveRebid: {
    openingSuit, responseCall, responseSuit,
  } };
}

/// Record facts after responder's support cuebid or Jordan 2NT, or advancer's
/// artificial support cuebid.  This supports explanations without testing eligibility.
export function buildOpenerArtificialSupportRebidEvidence (
    _call: Call, context: RuleEvalContext): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const first = getOpenerOpeningBid(context);
  const responderCall = getResponderCall(context.dealer, context.auction);
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (first === null || first.strain === 'NT' ||
      responderCall === null || openingInfo === null) {
    return undefined;
  }
  const openingSuit = first.strain as Suit;
  return { openerArtificialSupportRebid: {
    openingSuit,
    openingLength: context.handFacts.lengths[openingSuit],
    responderCall,
    advancerCall: context.auction[openingInfo.index + 3] ?? null,
  } };
}

/// Collect the competitive auction facts for opener after responder's natural NT call.
/// This builder supplies explanation evidence for qualifying and rejected candidates.
export function buildOpenerCompetitiveNaturalNtRebidEvidence (
    _call: Call, context: RuleEvalContext): CallEvidence | undefined {
  if (context.stage !== 'openerRebid') {
    return undefined;
  }
  const first = getOpenerOpeningBid(context);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  const opponentCall = openingInfo === null ? undefined : context.auction[openingInfo.index + 1];
  const opponentBid = opponentCall === undefined ? null : parseSuitBid(opponentCall);
  if (first === null || first.strain === 'NT' || responseCall === null ||
      openingInfo === null || opponentBid === null || opponentBid.strain === 'NT') {
    return undefined;
  }
  const openingSuit = first.strain as Suit;
  return { openerCompetitiveNaturalNtRebid: {
    openingSuit, openingLength: context.handFacts.lengths[openingSuit],
    opponentSuit: opponentBid.strain as Suit, responseCall,
    currentContract: context.auction.filter(isContractBid).slice(-1)[0] ?? responseCall,
  } };
}

/// Pass of a weak competitive response after a takeout Double is selected for a
/// 12–14-HCP minimum or a valid sub-12-HCP opening with 12+ length points.
/// For natural 1NT, shape remains essential; a long-suit opener need not play 1NT.
export function openerWeakAfterDoublePassApplies(
    _call: Call, context: RuleEvalContext, _system: BiddingSystem,
    requireNtShape = false): AppliesWhenResult {
  const facts = context.handFacts;
  const ordinary = facts.hcp >= 12 && facts.hcp <= 14;
  const light = facts.hcp < 12 && facts.totalPointsWLength >= 12;
  const shape = !requireNtShape || facts.balancedOrSemiBalanced;
  return { success: (ordinary || light) && shape, telemetryLines: [
    `${ordinary || light ? 'PASS' : 'FAIL'}: opener has ${facts.hcp} HCP + ` +
      `${facts.lengthPoints} length points = ${facts.totalPointsWLength}; ` +
      'minimum is 12–14 HCP or a length-qualified lighter opening.',
    `${shape ? 'PASS' : 'FAIL'}: ${requireNtShape
      ? 'natural 1NT Pass needs balanced or semi-balanced opener shape'
      : 'no additional shape test for this nonforcing action'}.`,
  ] };
}

/// Strong openers after a weak, nonforcing response need fit and game judgment.
/// The scope boundary is not a recommendation against Pass.
export function openerWeakAfterDoubleBoundaryApplies(
    context: RuleEvalContext, naturalOneNt = false): AppliesWhenResult {
  const facts = context.handFacts;
  const stronger = facts.hcp >= 15;
  const ntShapeJudgment = naturalOneNt && !facts.balancedOrSemiBalanced;
  return { success: stronger || ntShapeJudgment, telemetryLines: [
    `${stronger || ntShapeJudgment ? 'PASS' : 'FAIL'}: further judgment after weak response; ` +
      `${facts.hcp} HCP, shape ${facts.balancedOrSemiBalanced ? 'balanced/semi-balanced' : 'distributional'}.`,
  ] };
}

/// An opening with fewer than 12 HCP may be legitimate on length-adjusted 12+ points.
/// The natural-notrump responder ranges remain HCP ranges: do not misclassify
/// a light but length-qualified opener as a slam-strength hand after 2NT or 3NT.
export function openerCompetitiveNaturalNtPassApplies(
    context: RuleEvalContext, maximumHcp: number,
    requireSemiBalanced = false): AppliesWhenResult {
  const { hcp, lengthPoints, totalPointsWLength, balancedOrSemiBalanced } = context.handFacts;
  const ordinaryMinimum = hcp >= 12 && hcp <= maximumHcp;
  const lightOpening = hcp < 12 && totalPointsWLength >= 12;
  const shapeOkay = !requireSemiBalanced || balancedOrSemiBalanced;
  const success = (ordinaryMinimum || lightOpening) && shapeOkay;
  return { success, telemetryLines: [
    `${ordinaryMinimum || lightOpening ? 'PASS' : 'FAIL'}: natural notrump Pass accepts ` +
      `12–${maximumHcp} HCP or a length-qualified light opening; ` +
      `hand has ${hcp} HCP + ${lengthPoints} length points = ${totalPointsWLength} opening points.`,
    `${shapeOkay ? 'PASS' : 'FAIL'}: ${requireSemiBalanced ? 'balanced or semi-balanced shape required' :
       'no additional opener shape requirement'}.`,
  ] };
}

/// Only a minimum, nonforcing raise admits this defensive Pass. Passing an artificial
/// opponent cuebid does not suggest that our partnership will play in that suit.
export function openerSupportCuebidPassApplies (
    _call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const selected = openerAfterAdvancerSupportCuebid(context);
  const points = context.handFacts.totalPointsWShortage;
  return { success: selected && points >= 12 && points <= 16,
    telemetryLines: [selected
      ? `Opener has ${points} support points after opponent's artificial support cuebid.`
      : 'Not the selected simple-raise / artificial-advancer-cuebid auction.'] };
}

export function openerSupportCuebidGameApplies (
    call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const selected = openerAfterAdvancerSupportCuebid(context);
  const points = context.handFacts.totalPointsWShortage;
  const suit = opening?.strain;
  const correctGame = suit === 'H' || suit === 'S' ? call === `4${suit}` : call === '3NT';
  const opponentSuits = getOpponentNaturallyBidSuitsForOpenerRebid(context.dealer, context.auction);
  const stopped = opponentSuits.every((named) => hasBasicSuitStopper(context, named));
  const success = selected && correctGame && points >= 19 &&
    (suit === 'H' || suit === 'S' || (context.handFacts.balancedOrSemiBalanced && stopped));
  return { success, telemetryLines: [success
    ? 'Maximum opener can bid game after partner established a fit.'
    : 'No selected major game or stopped minor-fit 3NT continuation.'] };
}

export function openerSupportCuebidScopeBoundaryApplies (
    context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  return { success: openerAfterAdvancerSupportCuebid(context), telemetryLines: [
    'Artificial advancer cuebid after our simple raise: further bidding depends on fit, ' +
    'game prospects, and defensive judgment.'] };
}

/// Responder's game-forcing three-level suit survives a further opposing raise.
/// With 6+ cards in the opening major and 15+ length-adjusted points, game in that
/// major is the selected natural route; this does not test the major's honor texture.
export function openerThreeLevelForcingResponseOpeningMajorGameApplies (
    call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  const advanceKind = getAdvancerCallKindForOpenerRebid(context.dealer, context.auction);
  const selected = context.stage === 'openerRebid' && openingInfo !== null &&
    context.auction.length === openingInfo.index + 4 &&
    getDirectInterference(context.dealer, context.auction) === 'suitOvercall' &&
    (advanceKind === 'raise' || advanceKind === 'preemptiveRaise') &&
    opening !== null && (opening.strain === 'H' || opening.strain === 'S') &&
    response !== null && response.level === 3 && response.strain !== 'NT' &&
    response.strain !== opening.strain && call === `4${opening.strain}`;
  const goodLongMajor = selected && opening !== null &&
    context.handFacts.lengths[opening.strain as Suit] >= 6 &&
    context.handFacts.totalPointsWLength >= 15;
  return { success: goodLongMajor, telemetryLines: [goodLongMajor
    ? 'Six-card opening major and 15+ length-adjusted points support major-suit game.'
    : 'The selected major game needs six trumps and 15+ length-adjusted points.'] };
}

/// openerThreeLevelForcingResponseThreeNtApplies keeps a natural 3NT rebid after responder makes
/// the selected game-forcing three-level new-suit response to a two-level overcall.  Prefer a
/// known major fit; otherwise opener needs a balanced/semi-balanced hand and a stopper in every
/// naturally bid opponent suit.
export function openerThreeLevelForcingResponseThreeNtApplies (
    call: Call, context: RuleEvalContext, _system: BiddingSystem): AppliesWhenResult {
  const response = getResponderBid(context);
  if (call !== '3NT' || response === null || response.level !== 3 || response.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: not the selected three-level forcing response.'] };
  }
  const majorFit = (response.strain === 'H' || response.strain === 'S') &&
    context.handFacts.lengths[response.strain as Suit] >= 3;
  const opponentSuits = getOpponentNaturallyBidSuitsForOpenerRebid(
    context.dealer, context.auction);
  const stopped = opponentSuits.every((suit) => hasBasicSuitStopper(context, suit));
  const shapeOkay = context.handFacts.balancedOrSemiBalanced;
  const success = ! majorFit && shapeOkay && stopped;
  return {
    success,
    telemetryLines: [
      `${majorFit ? 'FAIL' : 'PASS'}: prefer the known major fit when opener has three-card support.`,
      `${shapeOkay ? 'PASS' : 'FAIL'}: 3NT needs balanced or semi-balanced shape.`,
      `${stopped ? 'PASS' : 'FAIL'}: 3NT needs every naturally bid opponent suit stopped.`,
    ],
  };
}

/// Advancer's cuebid is an artificial bid in opener's known suit after responder's
/// nonforcing simple raise.  This is not a natural contract in opener's suit.
function openerAfterAdvancerSupportCuebid (context: RuleEvalContext): boolean {
  if (context.stage !== 'openerRebid') return false;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null || context.auction.length !== openingInfo.index + 4) return false;
  const opening = parseSuitBid(openingInfo.call);
  const response = parseSuitBid(context.auction[openingInfo.index + 2] ?? 'Pass');
  const advance = context.auction[openingInfo.index + 3];
  const interference = getDirectInterference(context.dealer, context.auction);
  return opening !== null && opening.level === 1 && opening.strain !== 'NT' &&
    response !== null && response.strain === opening.strain && response.level === 2 &&
    (interference === 'suitOvercall' || interference === 'takeoutDouble') &&
    getAdvancerCallKindForOpenerRebid(context.dealer, context.auction) === 'cuebid' &&
    cheapestBidInStrainAfter(response, opening.strain) === advance;
}

///
//// Suit Rebids After a Preemptive Jump Overcall
///

/// Selected opener continuations after a natural jump overcall and advancer Pass.
/// The physical auction is checked here as well as in getNextBiddingRuleStage: do not infer these
/// meanings from a compact partnership auction that hides interference.
interface JumpOvercallContinuation {
  opening: ParsedSuitBid;
  overcall: ParsedSuitBid;
  response: Call;
  responseBid: ParsedSuitBid | null;
  kind: 'raise' | 'newSuitTwo' | 'newSuitThree' | 'negativeDouble' |
        'supportCuebid' | 'notrumpTwo' | 'notrumpThree' | 'majorGame';
}

export function refineJumpOvercallOpenerAction (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const wanted = getJumpOvercallOpenerAction(context);
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
    telemetryLines: [wanted === null
      ? 'No selected natural opener continuation; consult the auction-specific boundary.'
      : `Selected opener description after a jump overcall: ${wanted}.`],
    callEvidence: jumpOvercallRebidEvidence(context, wanted) };
}

export function jumpOvercallOpenerContinuationApplies (call: Call, context: RuleEvalContext,
    _system: BiddingSystem): AppliesWhenResult {
  const wanted = getJumpOvercallOpenerAction(context);
  const success = wanted !== null && wanted === call;
  return { success, telemetryLines: [success
    ? `PASS: ${call} matches the selected response to partner's action over the jump overcall.`
    : 'FAIL: this action does not match the selected continuation for the current hand.'],
    callEvidence: jumpOvercallRebidEvidence(context, wanted) };
}

export function jumpOvercallOpenerBoundaryApplies (context: RuleEvalContext,
    _system: BiddingSystem): AppliesWhenResult {
  const applies = getJumpOvercallContinuation(context) !== null;
  return { success: applies, telemetryLines: [applies
    ? 'PASS: selected jump-overcall auction needs guidance when no natural rebid qualifies.'
    : 'FAIL: not the selected jump-overcall continuation.'] };
}

/// Each selected family returns its descriptive bid, if one exists. A no-bid forcing
/// decision is handled by a scopeBoundary, never by a fabricated Pass.
function getJumpOvercallOpenerAction (context: RuleEvalContext): Call | null {
  const info = getJumpOvercallContinuation(context);
  if (info === null) return null;
  const { opening, overcall, responseBid, kind } = info;
  const openingSuit = opening.strain as Suit;
  const hcp = context.handFacts.hcp;
  const points = context.handFacts.totalPointsWShortage;
  const stopper = hasBasicSuitStopper(context, overcall.strain as Suit);
  const atMostThree = (suit: Suit): SuitBid | null => {
    const next = cheapestBidInStrainAfter(responseBid ?? overcall, suit);
    if (next === null) return null;
    const bid = parseSuitBid(next);
    return bid !== null && bid.level <= 3 && isLegalCall(next, context.auction)
      ? next : null;
  };
  if (kind === 'raise') {
    if (points <= 15) return 'Pass';
    if ((openingSuit === 'H' || openingSuit === 'S') && points >= 17) {
      return `4${openingSuit}` as SuitBid;
    }
    return null;
  }
  // The existing preemptive major-game signoff already supplies Pass for this auction.
  if (kind === 'majorGame') return null;
  if (kind === 'notrumpThree') return hcp <= 17 ? 'Pass' : null;
  if (kind === 'notrumpTwo') return hcp <= 13 ? 'Pass' : hcp <= 18 ? '3NT' : null;
  if (kind === 'supportCuebid') return `4${openingSuit}` as SuitBid;
  if (kind === 'negativeDouble') {
    const implied = getNegativeDoubleImpliedSuits(opening, overcall);
    const fit = implied.find((suit) => context.handFacts.lengths[suit] >= 4);
    if (fit !== undefined) {
      const bid = cheapestBidInStrainAfter(overcall, fit);
      const parsed = bid === null ? null : parseSuitBid(bid);
      if (bid === null || parsed === null || parsed.level > 4) return null;
      return isLegalCall(bid, context.auction) ? bid : null;
    }
    if (context.handFacts.lengths[openingSuit] >= 6) {
      const repeat = atMostThree(openingSuit);
      if (repeat !== null) return repeat;
    }
    return context.handFacts.balancedOrSemiBalanced && stopper && hcp >= 15 &&
      isLegalCall('3NT', context.auction) ? '3NT' : null;
  }
  if (responseBid === null || responseBid.strain === 'NT') return null;
  const responseSuit = responseBid.strain as Suit;
  const support = context.handFacts.lengths[responseSuit];
  if (kind === 'newSuitThree') {
    if ((responseSuit === 'H' || responseSuit === 'S') && support >= 3) {
      return `4${responseSuit}` as SuitBid;
    }
    if (context.handFacts.balancedOrSemiBalanced && stopper &&
        isLegalCall('3NT', context.auction)) return '3NT';
    if (responseSuit !== 'H' && responseSuit !== 'S' && support >= 4 &&
        !context.handFacts.balancedOrSemiBalanced && !stopper) {
      return `4${responseSuit}` as SuitBid;
    }
    return null;
  }
  // New suit at two is forcing for one round, but does not promise game values.
  if (support >= 3) {
    const raise = atMostThree(responseSuit);
    if (raise !== null) return raise;
  }
  if (context.handFacts.lengths[openingSuit] >= 6) {
    const repeat = atMostThree(openingSuit);
    if (repeat !== null) return repeat;
  }
  if (context.handFacts.balanced && stopper) {
    if (hcp >= 12 && hcp <= 14 && isLegalCall('2NT', context.auction)) return '2NT';
    if (hcp >= 18 && hcp <= 19 && isLegalCall('3NT', context.auction)) return '3NT';
  }
  const second = SUITS.filter((suit) => suit !== openingSuit && suit !== responseSuit &&
    suit !== overcall.strain && context.handFacts.lengths[suit] >= 4)
    .map((suit) => ({ suit, bid: atMostThree(suit) }))
    .filter((item) => {
      if (item.bid === null) return false;
      const bid = parseSuitBid(item.bid);
      return bid !== null && (bid.level <= 2 || hcp >= 17) &&
        (!openerRebidIsReverse(opening, responseBid, bid) || hcp >= 17);
    })
    .sort((a, b) => context.handFacts.lengths[b.suit] - context.handFacts.lengths[a.suit]);
  return second[0]?.bid ?? null;
}

function jumpOvercallRebidEvidence(context: RuleEvalContext, selectedCall: Call | null):
    CallEvidence | undefined {
  const info = getJumpOvercallContinuation(context);
  if (info === null) return undefined;
  const responseSuit = info.responseBid === null || info.responseBid.strain === 'NT'
    ? null : info.responseBid.strain as Suit;
  const selectedBid = selectedCall === null ? null : parseSuitBid(selectedCall);
  const selectedSuit = selectedBid === null || selectedBid.strain === 'NT'
    ? null : selectedBid.strain as Suit;
  return { openerJumpOvercallRebid: {
    kind: info.kind, openingSuit: info.opening.strain as Suit,
    opponentSuit: info.overcall.strain as Suit, responseSuit,
    responseCall: info.response, hcp: context.handFacts.hcp,
    supportPoints: context.handFacts.totalPointsWShortage,
    openingLength: context.handFacts.lengths[info.opening.strain as Suit],
    responseSupport: responseSuit === null ? 0 : context.handFacts.lengths[responseSuit],
    stopped: hasBasicSuitStopper(context, info.overcall.strain as Suit),
    selectedCall, selectedSuit,
    selectedLength: selectedSuit === null ? 0 : context.handFacts.lengths[selectedSuit],
  } };
}



/// Public natural NT descriptions/acceptance after a selected jump-overcall response.
export function jumpOvercallOpenerNtPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const info = getJumpOvercallContinuation(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    (call === '3NT' && ['notrumpTwo', 'negativeDouble', 'newSuitThree', 'newSuitTwo'].includes(info.kind)) ||
    (call === '2NT' && info.kind === 'newSuitTwo')) };
}

function getJumpOvercallContinuation (context: AuctionEvalContext): JumpOvercallContinuation | null {
  const first = getOpeningCallInfo(context.dealer, context.auction);
  if (first === null || context.auction.length !== first.index + 4 ||
      getDirectInterference(context.dealer, context.auction) !== 'jumpSuitOvercall' ||
      context.auction[first.index + 3] !== 'Pass') return null;
  const opening = parseSuitBid(first.call);
  const overcall = parseSuitBid(context.auction[first.index + 1] ?? 'Pass');
  const response = context.auction[first.index + 2];
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' || response === undefined) return null;
  const responseBid = parseSuitBid(response);
  if (response === 'Double') {
    return { opening, overcall, response, responseBid, kind: 'negativeDouble' };
  }
  if (responseBid === null) return null;
  let kind: JumpOvercallContinuation['kind'];
  if (response === '2NT') kind = 'notrumpTwo';
  else if (response === '3NT') kind = 'notrumpThree';
  else if (responseBid.strain === opening.strain && responseBid.level === 3) kind = 'raise';
  else if (responseBid.strain === opening.strain && responseBid.level === 4 &&
           (opening.strain === 'H' || opening.strain === 'S')) kind = 'majorGame';
  else if (responseBid.strain === overcall.strain && overcall.level === 2 &&
           (opening.strain === 'H' || opening.strain === 'S')) kind = 'supportCuebid';
  else if (responseBid.strain !== opening.strain &&
           responseBid.strain !== overcall.strain && responseBid.level === 2) kind = 'newSuitTwo';
  else if (responseBid.strain !== opening.strain &&
           responseBid.strain !== overcall.strain && responseBid.level === 3) kind = 'newSuitThree';
  else return null;
  return { opening, overcall, response, responseBid, kind };
}
//// Opener Rebids After a Strong Two-Club Opening
///

/// refineStrongTwoCUnbalancedSuitRebid chooses opener's longest five-card-or-longer suit after
/// 2C-2D.  Balanced hands use the separate notrump rebids.  Equal-length suits use the
/// higher-ranking suit, as in the chosen treatment.
export function refineStrongTwoCUnbalancedSuitRebid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 2 || opening.strain !== 'C' ||
      response.level !== 2 || response.strain !== 'D' || context.handFacts.balanced) {
    return {
      calls: [],
      telemetryLines: ['A natural strong-2C suit rebid needs 2C-2D and an unbalanced opener.'],
    };
  }

  const candidates: { call: Call; suit: Suit; length: number }[] = [];
  for (const call of strongTwoCWaitingSuitPublicMeaning(calls, context).calls) {
    const suit = parseSuitBid(call)!.strain as Suit;
    const length = context.handFacts.lengths[suit];
    if (length >= 5) {
      candidates.push({ call, suit, length });
    }
  }
  if (candidates.length === 0) {
    return { calls: [], telemetryLines: ['No five-card-or-longer natural suit is available.'] };
  }

  const longest = Math.max(...candidates.map((candidate) => candidate.length));
  const best = candidates.filter((candidate) => candidate.length === longest);
  best.sort((left, right) => STRAIN_ORDER.indexOf(right.suit) - STRAIN_ORDER.indexOf(left.suit));
  return {
    calls: [best[0]!.call],
    telemetryLines: [
      `Show opener's longest 5+ suit; equal lengths use the higher-ranking suit: ${best[0]!.call}.`,
    ],
  };
}

/// The waiting-response rebid shows an economical natural suit, not private longest-suit choice.
export function strongTwoCWaitingSuitPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || opening.level !== 2 || opening.strain !== 'C' ||
      response.level !== 2 || response.strain !== 'D') return { calls: [] };
  return { calls: calls.filter((call) => isEconomicalStrongTwoCSuit(call, response, false)) };
}

function isEconomicalStrongTwoCSuit (call: Call, response: ParsedSuitBid, positive: boolean): boolean {
  const bid = parseSuitBid(call);
  return bid !== null && bid.strain !== 'NT' &&
    (!positive || (bid.strain !== response.strain && bid.level <= 3)) &&
    cheapestBidInStrainAfter(response, bid.strain) === call;
}

/// Raise a positive major economically; responder has promised a five-card suit and game values.
export function strongTwoCPositiveMajorSupportApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getStrongTwoCPositiveResponse(context);
  const success = response !== null && response.level === 2 &&
    (response.strain === 'H' || response.strain === 'S') &&
    context.handFacts.lengths[response.strain] >= 3 && context.handFacts.hcp >= 22;
  return { success, telemetryLines: [success
    ? 'Positive five-card major plus three-card opener support establishes a game-forcing fit.'
    : 'No positive major with at least three-card opener support.'] };
}

/// With a positive minor, a four-card fit and unbalanced shape justify selected minor support.
/// Avoid automatically raising a balanced hand past 3NT or hiding opener's own five-card suit.
export function strongTwoCPositiveMinorSupportApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getStrongTwoCPositiveResponse(context);
  const otherLongSuit = response !== null && SUITS.some((suit) =>
    suit !== response.strain && context.handFacts.lengths[suit] >= 5);
  const success = response !== null && response.level === 3 &&
    (response.strain === 'C' || response.strain === 'D') &&
    !context.handFacts.balanced && !otherLongSuit &&
    context.handFacts.lengths[response.strain] >= 4 && context.handFacts.hcp >= 22;
  return { success, telemetryLines: [success
    ? 'An unbalanced opener with four-card minor support and no longer side suit can raise.'
    : 'Minor support needs four cards, unbalanced shape, and no five-card side suit.'] };
}

/// Natural 5+ suit descriptions remain available after positive responses, but only through the
/// three level. Do not invent a four-level new suit which bypasses the convenient 3NT contract.
/// With a major fit, support responder instead of obscuring the agreed trump suit.
export function refineStrongTwoCPositiveNewSuitRebid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const response = getStrongTwoCPositiveResponse(context);
  if (response === null || context.handFacts.balanced ||
      ((response.strain === 'H' || response.strain === 'S') &&
       context.handFacts.lengths[response.strain] >= 3)) {
    return { calls: [], telemetryLines: ['No unbalanced positive-response new-suit description.'] };
  }
  const available = strongTwoCPositiveSuitPublicMeaning(calls, context).calls.flatMap((call) => {
    const suit = parseSuitBid(call)!.strain as Suit;
    const length = context.handFacts.lengths[suit];
    return length >= 5 ? [{ call, suit, length }] : [];
  });
  if (available.length === 0) {
    return { calls: [], telemetryLines: ['No natural five-card suit can be shown through 3S.'] };
  }
  const longest = Math.max(...available.map((item) => item.length));
  const choices = available.filter((item) => item.length === longest);
  choices.sort((left, right) => STRAIN_ORDER.indexOf(right.suit) - STRAIN_ORDER.indexOf(left.suit));
  return { calls: [choices[0]!.call], telemetryLines: [
    `Show the longest available five-card suit economically: ${choices[0]!.call}.`,
  ] };
}

/// Positive responses retain the game force; a natural new suit stays economical through 3S.
export function strongTwoCPositiveSuitPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const response = getStrongTwoCPositiveResponse(context);
  return { calls: response === null ? [] : calls.filter((call) =>
    isEconomicalStrongTwoCSuit(call, response, true)) };
}

/// Only a minimum-range balanced strong opener makes a natural NT description after a positive
/// response. Extra balanced strength is genuine slam judgment, not an automatic higher NT bid.
export function strongTwoCPositiveBalancedNtApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getStrongTwoCPositiveResponse(context);
  const major = response?.strain === 'H' || response?.strain === 'S';
  const majorFit = major && context.handFacts.lengths[response.strain as Suit] >= 3;
  const success = response !== null && context.handFacts.balanced &&
    context.handFacts.hcp >= 22 && context.handFacts.hcp <= 24 && !majorFit &&
    strongTwoCPositiveNtPublicMeaning([call], context).calls.includes(call);
  return { success, telemetryLines: [success
    ? 'Minimum 22-24 balanced strong opening with no preferred positive-major fit.'
    : 'Not the economical 22-24 balanced NT description for this positive response.'] };
}

export function strongTwoCPositiveNtPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const response = getStrongTwoCPositiveResponse(context);
  const major = response?.strain === 'H' || response?.strain === 'S';
  return { calls: response === null ? [] : calls.filter((call) => call === (major ? '2NT' : '3NT')) };
}

/// With a game-forcing positive response, a hand outside these chosen natural descriptions
/// needs judgment about strain, controls, and slam prospects; the boundary is suppressed when
/// one of the modeled concrete rebids is available.
export function strongTwoCPositiveScopeBoundaryApplies (context: RuleEvalContext):
    AppliesWhenResult {
  const success = getStrongTwoCPositiveResponse(context) !== null;
  return { success, telemetryLines: [success
    ? 'Positive strong-2C response: describe naturally where modeled, otherwise assess slam and strain.'
    : 'Not a positive strong-2C response.'] };
}

/// The positive strong-2C responses are 2H/2S, 3C/3D, or balanced 2NT. A response of
/// 2D is waiting and retains its separate rebid treatment. Interference is excluded by the rules.
function getStrongTwoCPositiveResponse (context: AuctionEvalContext): ParsedSuitBid | null {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  if (opening?.level !== 2 || opening.strain !== 'C' || response === null) return null;
  if ((response.level === 2 && (response.strain === 'H' || response.strain === 'S' ||
       response.strain === 'NT')) ||
      (response.level === 3 && (response.strain === 'C' || response.strain === 'D'))) {
    return response;
  }
  return null;
}

///
//// Opener Rebids After Weak Preemptive Openings
///

/// refineWeakTwoFeatureRebid shows opener's cheapest side ace or king after responder's artificial
/// 2NT inquiry.  The bid is a feature message, not a promise of natural length in the side suit.
export function refineWeakTwoFeatureRebid (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const opening = getWeakTwoOpeningBid(context);
  const response = getResponderBid(context);
  if (opening === null || response === null || response.level !== 2 || response.strain !== 'NT') {
    return { calls: [], telemetryLines: ['No weak-two 2NT inquiry is available for a feature rebid.'] };
  }

  const features = calls.filter((call) => {
    const candidate = parseSuitBid(call);
    if (candidate === null || candidate.strain === 'NT' || candidate.strain === opening.strain ||
        cheapestBidInStrainAfter(response, candidate.strain) !== call) {
      return false;
    }
    const suit = candidate.strain as Suit;
    return getCardsForSuit(context.hand, suit).some((card) => card.rank === 'A' || card.rank === 'K');
  });
  features.sort((left, right) => compareSuitBids(parseSuitBid(left)!, parseSuitBid(right)!));
  const feature = features[0];
  return {
    calls: feature === undefined ? [] : [feature],
    telemetryLines: [
      feature === undefined
        ? 'No side ace or king is available to show after the 2NT inquiry.'
        : `Show the cheapest side ace-or-king feature: ${feature}.`,
    ],
  };
}

/// weakTwoRepeatAfterInquiryApplies rebids the opening suit after 2NT with a 5-8 minimum, or as the
/// conservative fallback for a 9-11 maximum with neither a side A/K feature nor a solid suit.
export function weakTwoRepeatAfterInquiryApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getWeakTwoOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: Weak-two repeat needs a weak-two opening.'] };
  }
  const suit = opening.strain as Suit;
  const facts = getWeakTwoInquiryRebidFacts(context, suit, _call);
  const maximumFallback = facts.maximum && !facts.solidOpeningSuit && !facts.hasSideFeature;
  const success = facts.minimum || maximumFallback;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: repeat the preempt with a 5-8 minimum or a 9-11 ` +
      `maximum lacking both a side A/K feature and the solid-suit 3NT message; HCP=` +
      `${facts.hcp}, side feature=${facts.hasSideFeature}, solid=${facts.solidOpeningSuit}.`,
  ], callEvidence: { weakTwoInquiryRebid: facts } };
}

/// weakTwoFeatureAfterInquiryApplies uses a 9-11 maximum with a side ace or king after 2NT.
export function weakTwoFeatureAfterInquiryApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getWeakTwoOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: Feature rebid needs a weak-two opening.'] };
  }
  const suit = opening.strain as Suit;
  const facts = getWeakTwoInquiryRebidFacts(context, suit, _call);
  const success = facts.maximum && !facts.solidOpeningSuit && facts.hasSideFeature;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: feature rebid needs 9-11 HCP, a side ace or king, and ` +
      `no solid-suit 3NT message; HCP=${facts.hcp}, side feature=${facts.hasSideFeature}, ` +
      `solid=${facts.solidOpeningSuit}.`,
  ], callEvidence: { weakTwoInquiryRebid: facts } };
}

/// weakTwoSolidThreeNtApplies uses AKQJ in the six-card preempt suit as the executable
/// approximation for the chosen special solid-suit 3NT rebid after the forcing 2NT inquiry.
export function weakTwoSolidThreeNtApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getWeakTwoOpeningBid(context);
  if (opening === null || opening.strain === 'NT') {
    return { success: false, telemetryLines: ['FAIL: Solid-suit 3NT needs a weak-two opening.'] };
  }
  const suit = opening.strain as Suit;
  const facts = getWeakTwoInquiryRebidFacts(context, suit, _call);
  const success = facts.maximum && facts.solidOpeningSuit;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: 3NT after the inquiry needs a 9-11 HCP maximum and ` +
      `AKQJ in the six-card ${suit} suit; HCP=${facts.hcp}, solid=${facts.solidOpeningSuit}.`,
  ], callEvidence: { weakTwoInquiryRebid: facts } };
}

/// Record the facts already used to qualify a weak-two inquiry rebid. The refiner has chosen
/// any side-feature call before this helper reads the ace or king in its named suit.
function getWeakTwoInquiryRebidFacts(context: RuleEvalContext, openingSuit: Suit, call: Call):
    NonNullable<CallEvidence['weakTwoInquiryRebid']> {
  const bid = parseSuitBid(call);
  const featureSuit = bid === null || bid.strain === 'NT' || bid.strain === openingSuit ?
    null : bid.strain as Suit;
  const honors = featureSuit === null ? [] : getCardsForSuit(context.hand, featureSuit);
  const featureHonor = honors.some((card) => card.rank === 'A') ? 'A' :
    honors.some((card) => card.rank === 'K') ? 'K' : null;
  const hcp = context.handFacts.hcp;
  return {
    openingSuit,
    openingLength: context.handFacts.lengths[openingSuit],
    hcp,
    minimum: hcp >= 5 && hcp <= 8,
    maximum: hcp >= 9 && hcp <= 11,
    solidOpeningSuit: hasSolidSuitTopHonors(context.hand, openingSuit),
    hasSideFeature: hasSideAceOrKing(context, openingSuit),
    featureSuit,
    featureHonor,
  };
}

/// openerPreemptRaisePassApplies accepts responder's nonforcing raise of the original preempt
/// suit, after both opponents Pass.  Only the selected three-/four-level raises are passable:
/// neither a 2NT inquiry nor a forcing new suit qualifies.
export function openerPreemptRaisePassApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const openingBid = opening === null ? null : parseSuitBid(opening.call);
  const response = getResponderCall(context.dealer, context.auction);
  const responseBid = response === null ? null : parseSuitBid(response);
  const weakTwo = opening !== null && ['2D', '2H', '2S'].includes(opening.call);
  const threeLevelPreempt = opening !== null && ['3C', '3D', '3H', '3S'].includes(opening.call);
  const supportedRaise = responseBid !== null && openingBid !== null &&
    responseBid.strain === openingBid.strain &&
    ((weakTwo && (responseBid.level === 3 || responseBid.level === 4)) ||
     (threeLevelPreempt && responseBid.level === 4));
  const success = opening !== null && context.auction.length === opening.index + 4 &&
    context.auction[opening.index + 1] === 'Pass' &&
    context.auction[opening.index + 3] === 'Pass' && supportedRaise;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: Pass after responder's nonforcing raise of the ` +
      'original weak-two or three-level preempt suit, with both opponents passing.',
  ] };
}

/// openerPreemptNewSuitRaiseApplies raises responder's forcing new suit with 3+ support.
export function openerPreemptNewSuitRaiseApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getResponderBid(context);
  const forcingResponse = preemptNewSuitResponseIsForcing(context);
  const support = response === null || response.strain === 'NT'
    ? 0 : context.handFacts.lengths[response.strain as Suit];
  const success = forcingResponse && support >= 3;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: raise responder's forcing new suit with 3+ support; ` +
      `opener has ${support}.`,
  ] };
}

/// openerPreemptNewSuitRepeatApplies returns to opener's preempt suit when a forcing new-suit
/// response does not find three-card support.
export function openerPreemptNewSuitRepeatApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getResponderBid(context);
  const forcingResponse = preemptNewSuitResponseIsForcing(context);
  const support = response === null || response.strain === 'NT'
    ? 0 : context.handFacts.lengths[response.strain as Suit];
  const success = forcingResponse && support <= 2;
  return { success, telemetryLines: [
    `${success ? 'APPLIES' : 'FAIL'}: with fewer than three cards in responder's forcing new suit, ` +
      `return to opener's preempt suit; support=${support}.`,
  ] };
}

function hasSideAceOrKing (context: RuleEvalContext, openingSuit: Suit): boolean {
  return SUITS.some((suit) => suit !== openingSuit &&
    getCardsForSuit(context.hand, suit).some((card) => card.rank === 'A' || card.rank === 'K'));
}

/// preemptNewSuitResponseIsForcing recognizes only the natural new-suit responses modeled in this
/// file: through the three level after a weak two, or below game in the new suit after a three-level
/// preempt.  This keeps opener's forcing rebids from leaking into unrelated auctions.
function preemptNewSuitResponseIsForcing (context: RuleEvalContext): boolean {
  const opening = getOpenerOpeningBid(context);
  const responseCall = getResponderCall(context.dealer, context.auction);
  const response = responseCall === null ? null : parseSuitBid(responseCall);
  if (opening === null || response === null || response.strain === 'NT' ||
      response.strain === opening.strain ||
      cheapestBidInStrainAfter(opening, response.strain) !== responseCall) {
    return false;
  }
  if (opening.level === 2 && opening.strain !== 'C' && opening.strain !== 'NT') {
    return response.level <= 3;
  }
  if (opening.level === 3 && opening.strain !== 'NT') {
    const gameLevel = response.strain === 'H' || response.strain === 'S' ? 4 : 5;
    return response.level < gameLevel;
  }
  return false;
}
