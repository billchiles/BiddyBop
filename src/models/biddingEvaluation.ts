/// Bidding-rule selection, user-call feedback, and next-turn interaction status.
/// Rule evaluation is shared by the feedback and status operations; neither mutates the auction.
///
import { type AdvancerCallContext, type AuctionContext, type BidRule, type Call,
         type HandConstraint, type PointRange, type TotalPointsRange, type SuitLengthConstraint,
         type BiddingSystem, type HandShapeConstraint, type AuctionEvalContext, type RuleEvalContext,
         type CallRefinementResult, type CallCategory,
         type SandwichInterference, type SandwichResponseKind, type SandwichOpenerRebidKind, type SandwichAdvancerCallKind, type SandwichResponderRebidKind, type AppliesWhenResult, type CallEvidence, type BidStage, type ResponderCallContext, oneNtResponseHcpShift }
  from './bidding-types';
import { getHandFacts, type Board, type HandFacts, type Suit, type Seat } from './cards';
import { auctionIsComplete, getNextBiddingRuleStage, getNextSeat, getOpeningCallInfo,
         getOpeningPartnershipCalls, getPartnerOpeningCall, getResponderCall,
         getStrainFromSuitBid, isLegalCall, isContractBid, parseSuitBid, responseJump,
         getAdvancerCallKindForOpenerRebid, getDirectInterference,
         getOpponentNaturallyBidSuitsForOpenerRebid, getSandwichCallForOpenerRebid, getPartnerOneNtSuitInterference,
         getSeatAtOffset, getPartnerSeat, responderPreviouslyPassed, isMajorOneNtForcing,
         cheapestBidInStrainAfter }
  from './auction';
import { OpeningBidRules } from './opening-rules';
import { ResponseBidRules } from './responding-rules';
import { OpenerRebidRules } from './opener-rebidding-rules';
import { ResponderRebidRules } from './responder-rebidding-rules';
import { twoOverOneOpenerPlacedGame } from './responder-rebidding-functions';
import { OvercallRules } from './overcalling-rules';
import { AdvanceRules } from './advancing-rules';
import { hasBasicSuitStopper } from './common-rule-helpers';

///
//// Bidding Input
///

export function normalizeCallInput (input: string): Call | null {
  const trimmed = input.trim().toUpperCase();
  if (trimmed === '') return null;
  if (trimmed === 'P' || trimmed === 'PASS') {
    return 'Pass';
  }
  if (trimmed === 'X' || trimmed === 'DOUBLE') {
    return 'Double';
  }
  if (trimmed === 'XX' || trimmed === 'REDOUBLE') {
    return 'Redouble';
  }
  if (isContractBid(trimmed as Call)) {
    return trimmed as Call;
  }
  return null;
}

///
//// Public Evaluation API
///

/// Aggregate rule evaluation for the next bidder, given the actual auction and agreements.
/// Includes qualifying rules and diagnostics for rules that did not qualify.
export interface CurrentContextEvalResult {
  // Rules qualifying after agreement, auction context, candidate-call, hand, and suppression
  // checks. Includes applicable scope boundaries, which do not produce concrete calls.
  applicableRules: BidRule[];
  // Details of considered rules (including unsuccessful matches), their generated calls,
  // qualification flags, and per-rule explanations. Initial context-filter failures are excluded.
  ruleDiagnostics: RuleEvalResult[];
  // Human-readable trace for diagnostics, not a mutable global report.
  telemetryLines: string[];
}

/// Student-call assessment adds the actual submitted call and the rules whose qualifying
/// candidate calls match it. No single 'best bid' is imposed on the student.
export interface BidEvalResult extends CurrentContextEvalResult {
  normalizedCall: Call | null;
  // Applicable concrete-call rules matching the submitted call; excludes scope boundaries.
  userCallMatchingRules: BidRule[];
  // The outstanding forcing obligation that the user's Pass violates when no bidding rule
  // supports that Pass.  Null means no such violation was established, not necessarily that Pass is
  // appropriate.
  forceViolatedByPass: OutstandingForce | null;
}

/// An outstanding one-round or game-forcing obligation established by the public meanings of calls
/// already made in the auction.  These meanings depend on the auction and partnership agreements.
/// Used for instructional feedback without prescribing a particular continuation or restricting
/// legal calls.
export type OutstandingForce = {
  kind: 'gameForce' | 'oneRoundForce';
  // Modeled stage in which the outstanding forcing call was made.
  lastStage: BidStage;
  // The seat making the forcing call; the obligation belongs to this partnership.
  forcingSeat: Seat;
};

/// Diagnostic outcome of one rule after agreement and auction-context filtering.
/// Each rule can refine into multiple concrete candidate calls, not all of which qualify.
export interface RuleEvalResult {
  rule: BidRule;
  // Each generated legal call and its hand-specific qualification result.
  candidates: CandidateCallMatch[];
  // True when at least one candidate qualifies, or a scopeBoundary's predicate succeeds.
  // Later cross-rule suppressions can turn this false even after an initial match.
  ruleApplies: boolean;
  // Detailed rule-specific trace, including unsuccessful candidate checks.
  telemetryLines: string[];
  callEvidence?: CallEvidence;
}

/// One candidate call generated from a rule, after auction-dependent refinement.
export interface CandidateCallMatch {
  rule: BidRule;
  call: Call;
  // Whether this call satisfies the rule for the current hand, after suppressions.
  ruleApplies: boolean;
  telemetryLines: string[];
  callEvidence?: CallEvidence;
}


/// Select and assess bidding rules for the next physical turn, without a student call.
/// "Current context" is the full auction, the hand of the next bidder, and the agreements.
///
/// Rule-selection flow:
///   1. Derive the next seat, hand, and modeled bidding-rule stage from the auction.
///   2. Select the rule bucket for that stage (empty when there is no modeled stage).
///   3. Filter rules by the partnership's selected bidding agreements.
///   4. Filter rules by auction-context conditions.
///   5. For every surviving rule, generate/refine candidate calls, check legal availability
///      and hand-specific appliesWhen requirements, and retain diagnostics for every candidate.
///   6. Apply cross-rule suppressions (convenient minors, Pass/NT fallbacks, conventions,
///      major responses, and scope boundaries) to reconcile overlapping rules.
///   7. Present results in descending priority.rank (a meaningful bidding preference),
///      without dropping lower-ranked bids or preferring any equal-ranked alternative.
///

/// evaluateUserCall judges one submitted call against the rules selected for the next bidder's
/// actual context.  Match the call against qualifying candidate calls (not merely a rule's declared
/// calls), retain alternative qualified bids and all diagnostics, and report why a call did not
/// match.  Uses evaluateCurrentContextRules, so student feedback and turn-status checks apply the
/// same agreement, auction-context, hand, and suppression decisions.
///
export function evaluateUserCall (inputCall: Call, board: Board, auction: Call[],
                                  system: BiddingSystem): BidEvalResult {
  // first get all the rules for the current auction stage and series of calls and bidding system
  const currentRules = evaluateCurrentContextRules(board, auction, system);
  // for each rule, if a rule has any potential calls it produced match the user's input, save it
  const matchingRulesForUserCall: BidRule[] = [];
  for (const ruleResult of currentRules.ruleDiagnostics) {
    if (ruleResult.candidates.some((candidate) => candidate.ruleApplies && 
                                                  candidate.call === inputCall)) {
      matchingRulesForUserCall.push(ruleResult.rule);
    }
  }
  // write debugging telemetry if any applicable rules were scope boundary demarcations
  const boundary = currentRules.applicableRules.find((rule) => rule.kind === 'scopeBoundary');
  const telemetryLines = [
    `evaluateUserCall: ${inputCall}; stage=${getNextBiddingRuleStage(board.dealer, auction, system)}.`,
    ...currentRules.telemetryLines,
    matchingRulesForUserCall.length === 0
      ? boundary === undefined
        ? `User call ${inputCall} did not satisfy any currently applicable rule.`
        : `Scope boundary ${boundary.id} applies; ${inputCall} is not judged by a candidate rule.`
      : `User call ${inputCall} satisfied ${matchingRulesForUserCall.length} rule(s).`,
  ];
  // see if user passed when there was a force obligation pending
  const passForce = inputCall === 'Pass' && matchingRulesForUserCall.length === 0
    ? getForceViolatedByPass(board.dealer, auction, system) : null;
  // done
  return {
    ...currentRules,
    normalizedCall: inputCall,
    userCallMatchingRules: matchingRulesForUserCall,
    forceViolatedByPass: passForce,
    telemetryLines,
  };
} //evaluateUserCall()

/// getForceViolatedByPass identifies a forcing obligation that the user's entered Pass violates.
/// The caller has established that no bidding rule supports the Pass.  For responder rebids,
/// recognize both unanswered one-round forces and outstanding game forces.  At other stages, limit
/// the assessment to partner's natural game-forcing bid immediately followed by an opponent's Pass.
/// This narrower assessment avoids rejecting Pass in situations requiring additional judgment, such
/// as converting a takeout Double to penalties.  The result provides instructional feedback and
/// does not affect call legality.
///
function getForceViolatedByPass (dealer: Seat, auction: Call[], system: BiddingSystem):
    OutstandingForce | null {
  const force = getOutstandingForce(dealer, auction, system);
  if (force === null) return null;
  // A one-round force requires partner to act; either member of a partnership can be bound
  // by a game force. Never attribute an opponent's obligation to the current bidder.
  const seat = getNextSeat(dealer, auction);
  const partner = getPartnerSeat(seat);
  if (force.forcingSeat !== partner &&
      (force.kind !== 'gameForce' || force.forcingSeat !== seat)) return null;
  if (getNextBiddingRuleStage(dealer, auction, system) === 'responderRebid') return force;
  // Do not extend the general explanation to earlier game forces or artificial calls.
  const partnerCall = auction.at(-2);
  if (force.kind !== 'gameForce' || force.forcingSeat !== partner ||
      auction.at(-1) !== 'Pass' || partnerCall === undefined || !isContractBid(partnerCall)) return null;
  const context = makeAuctionPublicContext(dealer, auction.slice(0, -2), system);
  const meaning = getCallPublicMeaning(partnerCall, context, system);
  return meaning.status === 'known' && meaning.categories.includes('natural') &&
    meaning.categories.includes('gameForcing') ? force : null;
}

///
//// Next bidding-turn status
///

/// What feedback the trainer can give for the next physical bidding turn.  This status never
/// controls auction entry: every legal call is allowed in New Deal, even when the app cannot
/// evaluate it.  Only real auction completion or the recorded end of a Test Deal disables user call
/// entry.
export type BiddingTurnStatus =
  // Actual bridge auction ended (four opening Passes or three Passes after a contract).
  | { kind: 'auctionComplete' }
  // A modeled stage has at least one concrete candidate bid that qualifies for this hand.
  | { kind: 'supported'; stage: BidStage }
  // A rule explicitly explains why the trainer cannot select further calls here.
  | { kind: 'scopeBoundary'; stage: BidStage; rule: BidRule }
  // A modeled stage exists, but no concrete rule or explanatory boundary qualifies.
  // Treat this as a missing rule treatment, not successful termination.
  | { kind: 'noApplicableRule'; stage: BidStage; hasAuctionTreatment: boolean }
  // No modeled bidding-rule stage exists for this physical turn.
  | { kind: 'noModeledStage' }
  ;

/// getBiddingTurnStatus classifies rule feedback for the next turn, without limiting the user's
/// ability to bid.  Stage selection and rule qualification are separate: a recognized stage can
/// still have no qualifying bid.  Scope boundaries explain judgment limits but do not end the
/// auction.
///
export function getBiddingTurnStatus (board: Board, auction: Call[],
                                      system: BiddingSystem): BiddingTurnStatus {
  if (auctionIsComplete(auction)) return { kind: 'auctionComplete' };
  const stage = getNextBiddingRuleStage(board.dealer, auction, system);
  if (stage === null) return { kind: 'noModeledStage' };
  // do any rules for the next stage produce calls
  const currentRules = evaluateCurrentContextRules(board, auction, system);
  if (getApplicableCandidateCalls(currentRules).length > 0) return { kind: 'supported', stage };
  // did we hit a judgment boundary
  const boundary = currentRules.applicableRules.find((rule) => rule.kind === 'scopeBoundary');
  if (boundary !== undefined) return { kind: 'scopeBoundary', stage, rule: boundary };
  return { kind: 'noApplicableRule', stage, hasAuctionTreatment: currentRules.ruleDiagnostics.some(
    ({ rule }) => rule.kind !== 'scopeBoundary') };
}

/// evaluateCurrentContextRules selects and evaluates rules, reconciles competing candidates,
/// ranks the results, and collects diagnostics and telemetry.  Neither auction nor UI state changes.
/// evaluateUserCall uses this evaluation to assess student input; getBiddingTurnStatus uses it
/// to identify supported calls, boundaries, and missing treatments.
///
export function evaluateCurrentContextRules (board: Board, auction: Call[],
                                             agreements: BiddingSystem): CurrentContextEvalResult {
  const context = makeRuleEvalContext(board, auction, agreements);
  const telemetryLines: string[] = [];
  telemetryLines.push(`evaluateCurrentContextRules: ${context.seat}; stage=${context.stage}.`);
  const activeRules = getActiveAgreementRules(context.stage, agreements);
  let ruleDiagnostics = evaluateRules(activeRules, context, agreements);
  //
  // Opening rules have a few relationships that cannot be expressed by evaluating each rule
  // independently, for example, whether to choose a convenient minor or 1NT.
  if (context.stage === 'opening') {
    ruleDiagnostics = maybeSuppressConvenientMinor(ruleDiagnostics);
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics,
      'open-pass-no-qualifying-action');
  }
  if (context.stage === 'overcalling') {
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics,
      'overcall-pass-no-qualifying-action');
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics,
      'overcall-pass-natural-vs-1nt');
  }
  if (context.stage === 'sandwichOvercalling') {
    // Every initial sandwich Pass is a fallback; the matched scope boundaries are
    // specifically for this auction. No rule IDs or ordering are needed to reconcile them.
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics);
  }
  if (context.stage === 'sandwichAdvancing') {
    const interference = getSandwichInterference(context, agreements);
    if (interference === 'takeoutDouble') 
      ruleDiagnostics = maybeSuppressMinimumTakeoutAdvance(ruleDiagnostics);
    // Only these reviewed optional advances have fallback Passes; outstanding Doubles
    // do not declare a Pass, and quiet NT convention completions have other semantics.
    if (interference === 'suitOvercall' || interference === 'takeoutDouble') {
      ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics);
    }
  }
  if (context.stage === 'openerRebid' &&
      getSandwichCallForOpenerRebid(context.dealer, context.auction) !== null) {
    const response = getSandwichResponseInfo(context, agreements);
    const interference = getSandwichInterference(context, agreements);
    // Every modeled Pass in these reviewed competitive opener contexts is a fallback.
    // Quiet signoffs and invitation decisions retain their own independent semantics.
    if (response !== null && ! response.categories.includes('gameForcing') &&
        (interference === 'suitOvercall' || interference === 'takeoutDouble' || 
         interference === 'ntOvercall')) {
      ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics);
    }
  }
  if (context.stage === 'sandwichOvercallerRebid') {
    // Only the natural-suit/Double fallback is suppressed; later NT invitations retain independent Pass.
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics, 
                                                          'overcaller-rebid-sandwich-pass');
  }
  if (context.stage === 'responderRebid' && getSandwichInterference(context, agreements) !== 'none') {
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics,
      'responder-rebid-sandwich-pass-after-opener-pass');
  }
  // When responding to a natural notrump opening, a preferred suit action makes direct Pass/notrump
  // only a fallback bid.  Derive partner's opening only for this response-stage behavior.
  const partnerOpeningCall = context.stage === 'responding'
    ? getPartnerOpeningCall(context.dealer, context.auction, context.seat)
    : null;
  const sharedOneNtResponse = ruleDiagnostics.some((result) =>
    result.rule.auctionContext?.partnerNaturalOneNt === true);
  const weakTwoTwoNtResponse = ruleDiagnostics.some((result) =>
    result.rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo === true);
  if (sharedOneNtResponse || weakTwoTwoNtResponse || partnerOpeningCall === '2NT') {
    ruleDiagnostics = maybeSuppressTransfersForStayman(ruleDiagnostics); // jacoby vs stayman
    ruleDiagnostics = maybeSuppressOneFiveOrMoreMajorTransfer(ruleDiagnostics, context, agreements);
    ruleDiagnostics = maybeSuppressJacobyForDirectMajorSlam(ruleDiagnostics);
    ruleDiagnostics = maybeSuppressJacobyForMajorGame(ruleDiagnostics); // jacoby vs major game (and texas)
    // Apply fallback suppression last, after the other suppressors settle the supported suit
    // responses. This processing dependency is independent of rule declaration order.
    ruleDiagnostics = maybeSuppressNtResponseFallback(ruleDiagnostics); // fallback pass or NT
  }
  // Suppress 1NT when one of a major is better.
  if (context.stage === 'responding') {
    ruleDiagnostics = maybeSuppress1NTWhenMajorSupport(ruleDiagnostics);
    ruleDiagnostics = maybeSuppressPassWithoutOtherAction(ruleDiagnostics,
      'respond-over-1nt-pass-no-constructive-action');
  }
  ruleDiagnostics = maybeSuppressScopeBoundaryWhenBidApplies(ruleDiagnostics);
  //
  // Rank expresses a bidding preference if it is present.  Equal-ranked and unranked rules do not
  // have any implied ordering among themselves, but unranked rules have implied zero rank.
  ruleDiagnostics.sort((left, right) => (right.rule.priority?.rank ?? 0) - 
                                        (left.rule.priority?.rank ?? 0));
  const applicableRules = ruleDiagnostics.filter((result) => result.ruleApplies)
                                         .map((result) => result.rule);
  for (const ruleResult of ruleDiagnostics) {
    telemetryLines.push(...ruleResult.telemetryLines);
  }
  telemetryLines.push(`Applicable rule count: ${applicableRules.length}.`);
  return { applicableRules, ruleDiagnostics, telemetryLines };
} // evaluateCurrentContextRules()

/// getApplicableCandidateCalls collects the actual legal calls that qualified in a rule-selection
/// result.  Scope boundaries are intentionally excluded because they describe judgment limits
/// rather than recommend calls.  explanations.ts calls this many places.
///
export function getApplicableCandidateCalls (result: CurrentContextEvalResult): CandidateCallMatch[] {
  const candidates: CandidateCallMatch[] = [];
  for (const ruleResult of result.ruleDiagnostics) {
    for (const candidate of ruleResult.candidates) {
      if (candidate.ruleApplies) {
        candidates.push(candidate);
      }
    }
  }
  return candidates;
}

///
//// Forcing obligations
///

/// Completed auctions can leave a publicly established force unanswered.  Competition may require
/// judgment; this information never grades or blocks a legal competitive Pass, Double, or bid.
export type UnfulfilledAuctionForce =
  // With intervening competition, report prior commitment rather than a required action.
  | { kind: 'gameForce'; interveningCompetition: boolean }
  | { kind: 'oneRoundForce'; interveningCompetition: false };


/// getUnfulfilledForceAtAuctionEnd reviews only publicly established forcing commitments when the
/// legal auction is over.  Do not infer a required bid after interference or treat a doubled
/// competing contract as evidence that the partnership should have bid higher.
///
export function getUnfulfilledForceAtAuctionEnd 
    (dealer: Seat, auction: Call[], system: BiddingSystem): UnfulfilledAuctionForce | null {
  if (! auctionIsComplete(auction)) return null;
  const lastNonPassIndex = auction.findLastIndex((call) => call !== 'Pass');
  if (lastNonPassIndex < 0) return null;
  const beforeLastPass = auction.slice(0, -1);
  if (getOutstandingForce(dealer, beforeLastPass, system)?.kind === 'gameForce') {
    return { kind: 'gameForce', interveningCompetition: false };
  }
  // Opponent interference suspends a recommendation, not the prior game-forcing promise.  Warn
  // conservatively only when the final contract is an undoubled partscore, rather than guessing
  // about competitive games or whether defending a doubled contract was preferable.
  if (getOutstandingForce(dealer, beforeLastPass, system, true)?.kind === 'gameForce') {
    const lastSuitNtBidIndex = auction.findLastIndex((call) => parseSuitBid(call) !== null);
    if (lastSuitNtBidIndex >= 0 && lastNonPassIndex === lastSuitNtBidIndex &&
        ! isGameContract(auction[lastSuitNtBidIndex]!)) {
      return { kind: 'gameForce', interveningCompetition: true };
    }
    return null;
  }
  // A one-round forcing bid followed by three Passes was unanswered by partner.  Exclude Doubles
  // and Redoubles because leaving a Double in for penalties can be appropriate.  Neither opponent
  // intervened.  Auction length check defensively ensures three passes follow last non-pass call.
  if (lastNonPassIndex !== auction.length - 4) return null; 
  const lastNonPass = auction[lastNonPassIndex];
  if (! isContractBid(lastNonPass)) return null;
  const context = makeAuctionPublicContext(dealer, auction.slice(0, lastNonPassIndex), system);
  const meaning = getCallPublicMeaning(lastNonPass, context, system);
  if (meaning.status === 'known' && meaning.categories.includes('forcing') &&
      ! meaning.categories.includes('gameForcing')) {
    return { kind: 'oneRoundForce', interveningCompetition: false };
  }
  return null;
} // getUnfulfilledForceAtAuctionEnd()


/// Public interpretation of an actual call; categories are usable only when declarations agree.
export type CallPublicMeaning =
  // Reviewed public declarations establish a consistent meaning.
  | { status: 'known'; categories: CallCategory[] }
  // No reviewed declaration establishes a meaning; this is not a nonforcing interpretation.
  | { status: 'unknown'; categories: [] }
  // Public declarations conflict; private hand qualification cannot resolve the conflict.
  | { status: 'ambiguous'; categories: [] };


/// getOutstandingForce examines prior calls to find an unfulfilled one-round or game-forcing public
/// obligation belonging to either partnership.  A one-round force is fulfilled when partner makes a
/// call other than Pass, while a game force is fulfilled when either partner places the contract at
/// game.  Return the most recent unfulfilled game force, or an unanswered one-round force if there
/// is no outstanding game force.
///
/// Normally disregard a forcing obligation if either opponent subsequently makes a call other than
/// Pass, since competition can change what the partnership should do.  When
/// gameForceIgnoresInterference is true, retain unfulfilled game-forcing commitments despite
/// subsequent opposing action.  This supports auction-end feedback saying there was an obligation,
/// but the partnership isn't necessarily obligated to continue bidding.  Return null if the auction
/// is complete or no qualifying obligation remains.
///
/// Search for outstanding forcing obligations of either partnership, regardless of whose
/// turn it is.  The returned forcingSeat identifies the player who established the force.
/// Callers evaluating a submitted Pass must determine whether the obligation applies to
/// the current bidder, while callers providing general auction guidance can explain
/// obligations belonging to either partnership.
///
export function getOutstandingForce (dealer: Seat, auction: Call[], system: BiddingSystem,
                                     gameForceIgnoresInterference = false) :    
      OutstandingForce | null {
  if (auction.length === 0 || auctionIsComplete(auction)) return null;
  const lastIndex = auction.length - 1;
  let oneRound: OutstandingForce | null = null;
  // Cache by physical call index for this traversal only, including subsequent game-placement
  // checks. The prefix before each call determines its original public context and meaning.
  const meanings = new Map<number, { context: AuctionEvalContext; meaning: CallPublicMeaning }>();
  for (let index = lastIndex; index >= 0; index -= 1) {
    const call = auction[index];
    if (call === undefined || call === 'Pass') continue;
    const forceSeat = getSeatAtOffset(dealer, index);
    const partner = getPartnerSeat(forceSeat);
    const subsequent = auction.slice(index + 1);
    const opponentActed = subsequent.some((later, offset) => later !== 'Pass' &&
      getSeatAtOffset(dealer, index + offset + 1) !== forceSeat &&
      getSeatAtOffset(dealer, index + offset + 1) !== partner);
    if (opponentActed && ! gameForceIgnoresInterference) continue;
    // Despite opponent interference, still look for a game-force
    const { context, meaning } = getCallMeaningForGOF(index, dealer, auction, system, meanings);
    if (context.stage === null || meaning.status !== 'known' || isGamePlacement(call, meaning)) continue;
    if (meaning.categories.includes('gameForcing')) {
      // Only our partnership's public game placement satisfies its game commitment.
      const reachedGame = subsequent.some((later, offset) => {
        const laterIndex = index + offset + 1;
        const seat = getSeatAtOffset(dealer, laterIndex);
        if ((seat !== forceSeat && seat !== partner) || !isGameContract(later)) return false;
        const laterInfo = getCallMeaningForGOF(laterIndex, dealer, auction, system, meanings);
        if (isGamePlacement(later, laterInfo.meaning)) return true;
        // A known conventional or ambiguous call cannot use an unsupported-game fallback.
        if (laterInfo.meaning.status !== 'unknown') return false;
        // The original natural 2/1 response is already publicly game forcing. Recognize
        // opener's immediate natural game rebid using the same interpretation as responder's
        // reached-game Pass rule, even if opener's own rules do not describe that rebid.
        if (context.stage === 'responding' && meaning.categories.includes('natural') &&
            system.twoLevelNewSuitResponse === 'twoOverOne' && laterIndex === index + 2 &&
            twoOverOneOpenerPlacedGame(dealer, auction.slice(0, laterIndex + 1))) return true;
        // Other unsupported game placements still require a prior public natural denomination.
        return inferNaturalGamePlacement(later, laterIndex, dealer, auction, system, meanings);
      });
      if (!reachedGame) return {kind: 'gameForce', lastStage: context.stage, forcingSeat: forceSeat};
    }
    // Only the last call (or one following opponent Pass) can carry a one-round
    // obligation. Once partner has acted, the individual force has been satisfied.
    if (oneRound === null && (index === lastIndex ||
        (index === lastIndex - 1 && auction[lastIndex] === 'Pass' &&
          getSeatAtOffset(dealer, lastIndex) !== partner)) &&
        meaning.categories.includes('forcing')) {
      oneRound = { kind: 'oneRoundForce', lastStage: context.stage, forcingSeat: forceSeat };
    }
  }
  return oneRound;
} //getOutstandingForce()

/// isGamePlacement returns true if the call's public meaning establishes a game contract or higher.
/// Reaching the level of game does not necessarily place the contract there, for example, cue bids.
/// Texas transfer requests, conventional 3NT strength descriptions (jacoby 2nt response), and
/// control bids do not satisfy a game force, whereas completing a Texas transfer does.
///
function isGamePlacement (call: Call, meaning: CallPublicMeaning): boolean {
  if (!isGameContract(call) || meaning.status !== 'known') return false;
  return meaning.categories.includes('natural') || meaning.categories.includes('signoff') ||
    meaning.categories.includes('gamePlacement');
}

function isGameContract (call: Call): boolean {
  const bid = parseSuitBid(call);
  return bid !== null && (bid.strain === 'NT' ? bid.level >= 3 :
    bid.strain === 'H' || bid.strain === 'S' ? bid.level >= 4 : bid.level >= 5);
}
  
/// inferNaturalGamePlacement returns true if a bid whose public meaning is unknown can reasonably
/// be inferred to place the contract at game.  Recognize only 3NT after a natural 2NT bid or four
/// of a major previously bid naturally by the partnership.  The prior natural bid may have been
/// made by either partner and need not have been the immediately preceding partnership bid.
/// getOutstandingForce has already established that the current bid's public meaning is unknown.
/// This inference determines whether a game force has been fulfilled without establishing a public
/// meaning for the bid itself.
///
function inferNaturalGamePlacement
    (call: Call, index: number, dealer: Seat, auction: Call[],
     system: BiddingSystem,
     meaningCache: Map<number, { context: AuctionEvalContext;
                                 meaning: CallPublicMeaning }>): boolean {
  const game = parseSuitBid(call);
  if (game === null || (call !== '3NT' &&
      (game.level !== 4 || (game.strain !== 'H' && game.strain !== 'S')))) return false;
  const seat = getSeatAtOffset(dealer, index);
  const partner = getPartnerSeat(seat);
  // Look for a prior natural bid in the appropriate denomination by either partner.
  return auction.slice(0, index).some((previous, previousIndex) => {
    if (call === '3NT' ? previous !== '2NT' :
        parseSuitBid(previous)?.strain !== game.strain) return false;
    const previousSeat = getSeatAtOffset(dealer, previousIndex);
    if (previousSeat !== seat && previousSeat !== partner) return false;
    // Determine and cache the prior call's public meaning if not already available.
    const { meaning } =
      getCallMeaningForGOF(previousIndex, dealer, auction, system, meaningCache);
    return meaning.status === 'known' && meaning.categories.includes('natural');
  });
} //inferNaturalGamePlacement()

/// getCallMeaningForGOF returns the public context and meaning of the call at index, interpreting
/// it using the auction immediately preceding that call.  Reuse or populate the caller's cache,
/// which must correspond to the same dealer, auction, and bidding agreements.
///
function getCallMeaningForGOF
    (index: number, dealer: Seat, auction: Call[], system: BiddingSystem,
     meaningCache: Map<number, { context: AuctionEvalContext;
                                 meaning: CallPublicMeaning }>) :
    { context: AuctionEvalContext; meaning: CallPublicMeaning } {
  let info = meaningCache.get(index);
  if (info === undefined) {
    const context = makeAuctionPublicContext(dealer, auction.slice(0, index), system);
    info = { context, meaning: getCallPublicMeaning(auction[index]!, context, system) };
    meaningCache.set(index, info);
  }
  return info;
}

///
//// Evaluation context and stage rule selection
///

/// makeRuleEvalContext derives rule inputs from the board and auction.  The caller supplies the
/// board and authoritative full auction; model code derives the acting seat, hand, and stage.
/// More specific auction facts are queried from auction.ts only by rules/evaluator code that needs
/// them rather than being precomputed into every RuleEvalContext.
///
export function makeRuleEvalContext (board: Board, auction: Call[],
                                     system: BiddingSystem): RuleEvalContext {
  const context = makeAuctionPublicContext (board.dealer, auction, system);
  const hand = board.deal[context.seat];
  return { ...context, hand, handFacts: getHandFacts(hand) };
}

/// makeAuctionPublicContext derives the acting seat and modeled stage from public auction
/// information alone.  This also supports interpreting an earlier call without access to its
/// bidder's hand.
///
export function makeAuctionPublicContext (dealer: Seat, auction: Call[],
                                          system: BiddingSystem): AuctionEvalContext {
  return { dealer, seat: getNextSeat(dealer, auction),
           stage: getNextBiddingRuleStage(dealer, auction, system), auction };
}

/// getRulesForStage returns the rule collection associated with a bidding stage without filtering
/// by agreements or auction context.  Shared collections may contain rules for several related
/// stages.  The statistics generator also uses this function directly to measure coverage
/// independently of agreements.  A missing stage deliberately selects no rules; termination policy
/// is handled separately.
///
export function getRulesForStage (stage: BidStage | null): BidRule[] {
  switch (stage) {
    case 'opening':
      return OpeningBidRules;
    case 'responding':
      return ResponseBidRules;
    case 'openerRebid':
      return OpenerRebidRules;
    case 'overcalling':
    case 'balancing':
    case 'overcallerRebid':
    case 'sandwichOvercalling':
    case 'sandwichOvercallerRebid':
      return OvercallRules;
    case 'advancing':
    case 'sandwichAdvancing':
      return AdvanceRules;
    case 'responderRebid':
      return ResponderRebidRules;
    case null:
      return [];
  }
}

///
//// Public call meaning
///

/// The result of filtering a rule's declared calls using only the auction and agreements.
interface RuleAuctionCalls {
  // Calls still available for rule-specific selection, in declaration order.
  calls: Call[];
  // Declared calls excluded for illegality, not for a change in bidding meaning.  Used for telemetry.
  illegalCalls: Call[];
  // Natural opposing suits relevant to this rule's competitive rebid treatment.  Opener's private
  // evaluation also uses these suits to determine whether natural NT candidates have stoppers.
  opponentSuits: Suit[];
}

/// getCallPublicMeaning determines what a call communicates under the partnership agreements and
/// the auction immediately preceding that call.  Do not evaluate private hand requirements,
/// candidate preferences, suppressors or hand-specific evidence.  Rules with a callRefinement or
/// appliesWhen function must supply deriveCallPublicMeaning to determine which of their declared
/// calls carry the rule's meaning using public information alone.  Otherwise, skip the rule.
///
export function getCallPublicMeaning (call: Call, context: AuctionEvalContext,
                                      system: BiddingSystem): CallPublicMeaning {
  if (! isLegalCall(call, context.auction)) {
    return { status: 'unknown', categories: [] };
  }
  const rules = getActiveAgreementRules(context.stage, system);
  const meanings: CallCategory[][] = [];
  for (const rule of rules) {
    if (rule.kind === 'scopeBoundary' || rule.calls === undefined ||
        rule.callCategory === undefined || ! rule.calls.includes(call) ||
        ! auctionContextRuleMatches(rule.auctionContext, context, system)) {
      continue;
    }
    const { calls: availableCalls } = getRuleCallsForAuction(rule, context, system);
    if (! availableCalls.includes(call)) continue;
    const ruleMeaningFunct = rule.deriveCallPublicMeaning;
    if (ruleMeaningFunct !== undefined) {
      if (! ruleMeaningFunct(availableCalls, context, system).calls.includes(call)) continue;
    } else if (rule.callRefinement !== undefined || typeof rule.appliesWhen === 'function') {
      continue;
    }
    meanings.push(rule.callCategory);
  }
  if (meanings.length === 0) return { status: 'unknown', categories: [] };
  return combinePublicCallCategories(meanings);
} //getCallPublicMeaning()

/// getActiveAgreementRules returns the rules for a bidding stage that are enabled by the
/// partnership agreements.  No auction-context or hand requirements have been evaluated.
///
function getActiveAgreementRules (stage: BidStage | null, system: BiddingSystem): BidRule[] {
  return getRulesForStage(stage).filter((rule) =>
    rule.agreement === undefined ||
    system[rule.agreement.setting] === rule.agreement.value);
}

/// combinePublicCallCategories returns the combined public meaning of a call from all rules that
/// describe it, or an ambiguous meaning if their categories conflict.  All rules must agree on
/// forcing status and whether the call places the contract at game.  Natural and conventional
/// categories are mutually exclusive ('ambiguous'), as are invitational and signoff categories.
/// Otherwise, merge the categories, allowing one rule to supply information omitted by another.
///
function combinePublicCallCategories (meanings: CallCategory[][]): CallPublicMeaning {
  const forceKind = (categories: CallCategory[]) => 
    categories.includes('gameForcing') ? 'gameForcing' :
      categories.includes('forcing') ? 'forcing' : 'none';
  const first = meanings[0]!;
  // flatten all category arrays into one, new set uniquifies keeping first occurrence order
  const categories = [...new Set(meanings.flat())];
  if (meanings.some((meaning) => forceKind(meaning) !== forceKind(first)) ||
      (categories.includes('natural') && categories.includes('conventional')) ||
      (categories.includes('invitational') && categories.includes('signoff')) ||
      (categories.includes('gamePlacement') && meanings.some((meaning) =>
        ! meaning.includes('gamePlacement')))) {
    return { status: 'ambiguous', categories: [] };
  }
  return { status: 'known', categories };
}

///
//// Individual rule and candidate evaluation
///

/// evaluateRules filters the supplied rules by auction context and evaluates each matching rule
/// against the bidder's hand.  The caller is responsible for selecting rules by stage and agreements.
/// Tests may supply their own rule collections to exercise auction matching and evaluation
/// independently of normal rule selection.
///
export function evaluateRules (rules: BidRule[], context: RuleEvalContext,
                               system: BiddingSystem): RuleEvalResult[] {
  return rules
    .filter((rule) => auctionContextRuleMatches(rule.auctionContext, context, system))
    .map((rule) => evaluateRule(rule, context, system));
}

/// evaluateRule determines which of a rule's candidate calls qualify given the bidder's hand,
/// auction, and partnership agreements.  The rule applies if at least one candidate qualifies or if
/// its scope boundary condition is satisfied.  Return the candidate evaluations, supporting
/// evidence, and telemetry.  The caller has already matched the rule to the auction context.
///
function evaluateRule (rule: BidRule, context: RuleEvalContext,
                       system: BiddingSystem): RuleEvalResult {
  const telemetryLines: string[] = [];
  const candidates: CandidateCallMatch[] = [];
  telemetryLines.push(`Rule ${rule.id}: ${rule.title}.`);
  // Scope boundary rules establish limitations on bidding guidance without proposing calls.
  if (rule.kind === 'scopeBoundary') {
    const result = rule.scopeBoundaryWhen === undefined
      ? { success: true, telemetryLines: ['Scope boundary applies to this auction context.'] }
      : rule.scopeBoundaryWhen(context, system);
    telemetryLines.push(...result.telemetryLines.map((line) => `  ${line}`));
    telemetryLines.push(result.success
      ? '  PASS: scope boundary reached; no candidate call is created.'
      : '  FAIL: scope boundary does not apply to this hand.');
    return { rule, candidates, ruleApplies: result.success, telemetryLines };
  }
  // Determine the legal and contextually appropriate calls after any rule-specific refinement.
  const callResult = getRuleCalls(rule, context, system);
  const calls = callResult.calls;
  telemetryLines.push(...callResult.telemetryLines.map((line) => `  ${line}`));
  if (calls.length === 0) {
    telemetryLines.push('  FAIL: rule has no calls after call refinement.');
    return { rule, candidates, ruleApplies: false, telemetryLines,
      callEvidence: callResult.callEvidence };
  }
  telemetryLines.push(`  Rule has ${calls.length} candidate call(s): ${calls.join(', ')}.`);
  // Evaluate each candidate against the bidder's hand and retain failures for explanations.
  for (const call of calls) {
    const candidate = evaluateCandidateCall(rule, call, context, system);
    candidates.push(candidate);
    for (const line of candidate.telemetryLines) {
      telemetryLines.push(`  ${line}`);
    }
  }
  const ruleApplies = candidates.some((candidate) => candidate.ruleApplies);
  if (ruleApplies) {
    telemetryLines.push('  SUCCESS: at least one call candidate matched.');
  } else {
    telemetryLines.push('  FAIL: no call candidate matched.');
  }
  return { rule, candidates, ruleApplies: ruleApplies, telemetryLines,
    callEvidence: callResult.callEvidence };
} //evaluateRule()

/// getRuleCalls prepares the candidates for private hand evaluation.  First apply auction-based
/// restrictions, then require stoppers for NT candidates from opener rebid rules permitted in
/// competition.  Apply any rule-specific refinement only after these exclusions, so the refiner
/// can consider alternatives rather than selecting a call that must subsequently be discarded.
///
function getRuleCalls (rule: BidRule, context: RuleEvalContext,
                       system: BiddingSystem): CallRefinementResult {
  const { calls, illegalCalls, opponentSuits } = getRuleCallsForAuction(rule, context, system);
  const telemetryLines = illegalCalls.length === 0 ? [] :
    [`Unavailable in this auction: ${illegalCalls.join(', ')}.`];
  let available = calls;
  // Opener must stop the relevant natural opposing suits before refinement.  Responder's NT
  // stopper requirements are evaluated later, where failed candidates retain structured evidence.
  if (context.stage === 'openerRebid' && opponentSuits.length > 0) {
    available = calls.filter((call) => {
      const bid = parseSuitBid(call);
      return bid === null || bid.strain !== 'NT' ||
        opponentSuits.every((suit) => hasBasicSuitStopper(context, suit));
    });
  }
  if (rule.callRefinement === undefined || available.length === 0) {
    return { calls: available, telemetryLines };
  }
  const refined = rule.callRefinement(available, context, system);
  // A refiner should select from the offered candidates, not introduce new or illegal calls.
  return {
    calls: refined.calls.filter((call) => available.includes(call)),
    telemetryLines: [...telemetryLines, ...refined.telemetryLines],
    callEvidence: refined.callEvidence,
  };
}

/// getRuleCallsForAuction determines which declared calls remain legal and retain their intended
/// bidding meanings given the auction and agreements.  Both public interpretation and private
/// evaluation use these exclusions before rule-specific selection.  No hand facts are considered.
///
function getRuleCallsForAuction (rule: BidRule, context: AuctionEvalContext,
                                 system: BiddingSystem): RuleAuctionCalls {
  if (rule.calls === undefined) {
    return { calls: [], illegalCalls: [], opponentSuits: [] };
  }
  const legalCalls: Call[] = [];
  const illegalCalls: Call[] = [];
  for (const call of rule.calls) {
    if (isLegalCall(call, context.auction)) {
      legalCalls.push(call);
    } else {
      illegalCalls.push(call);
    }
  }
  const available = filterOpenerGameForceCompetitionCalls(rule, legalCalls, context, system);
  // Only one rebid stage can apply.  The opener helper also checks the individual rule's
  // permission to apply after interference.
  const opponentSuits = context.stage === 'responderRebid'
    ? getSandwichResponderOpponentSuits(context, system)
    : getCompetitiveOpenerRebidOpponentSuits(rule, context, system);
  // Exclude bids in natural opposing suits because they would no longer describe
  // the bidder's own suits naturally.  Preserve NT and non-contract calls.
  const calls = opponentSuits.length === 0 ? available : 
    available.filter((call) => {const bid = parseSuitBid(call);
                                return bid === null || bid.strain === 'NT' || 
                                       ! opponentSuits.includes(bid.strain);});
  return { calls, illegalCalls, opponentSuits };
}

/// filterOpenerGameForceCompetitionCalls restricts the supplied legal candidate calls of opener
/// rebid rules that allow interference when advancer's intervention is classified as 'other'.
/// Return calls unchanged in all other contexts.  If responder's call is not naturally
/// game-forcing, or advancer's intervention is neither Double nor the cheapest bid in a new side
/// suit through the three level, return no candidates.  Otherwise, retain only suit bids that can
/// still describe opener's shape.  Exclude NT, non-contract calls, and bids in advancer's strain
/// without assuming that advancer's bid was natural.
///
function filterOpenerGameForceCompetitionCalls (rule: BidRule, calls: Call[],
    context: AuctionEvalContext, system: BiddingSystem): Call[] {
  if (context.stage !== 'openerRebid' || rule.auctionContext?.openerRebidAfterInterference !== true) 
    return calls;
  const action = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  if (action === null || getSandwichInterference(context, system) !== 'other') return calls;
  const info = getSandwichResponseInfo(context, system);
  if (info === null || !info.categories.includes('gameForcing') ||
      !info.categories.includes('natural') || info.categories.includes('conventional')) return [];
  const bid = parseSuitBid(action);
  if (action !== 'Double' && (bid === null || bid.strain === 'NT' || bid.level > 3 ||
      bid.strain === info.opened.strain || bid.strain === info.responded.strain ||
      cheapestBidInStrainAfter(info.responded, bid.strain) !== action)) return [];
  return calls.filter((call) => {
    const candidate = parseSuitBid(call);
    return candidate !== null && candidate.strain !== 'NT' && candidate.strain !== bid?.strain;
  });
}

/// getCompetitiveOpenerRebidOpponentSuits identifies the natural opposing suits that constrain
/// candidate calls of an opener rebid rule declaring openerRebidAfterInterference.  A natural
/// sandwich overcall supplies its named suit; otherwise use the natural opposing suits identified
/// in the direct competitive auction.
///
function getCompetitiveOpenerRebidOpponentSuits (rule: BidRule, context: AuctionEvalContext,
                                                 system: BiddingSystem): Suit[] {
  if (context.stage !== 'openerRebid' ||
      rule.auctionContext?.openerRebidAfterInterference !== true) {
    return [];
  }
  const action = getSandwichCallForOpenerRebid(context.dealer, context.auction);
  if (action !== null && getSandwichInterference(context, system) === 'suitOvercall') {
    const bid = parseSuitBid(action);
    if (bid !== null && bid.strain !== 'NT') return [bid.strain];
  }
  return getOpponentNaturallyBidSuitsForOpenerRebid(context.dealer, context.auction);
}

/// getSandwichResponderOpponentSuits returns the distinct suits bid naturally by the opponents
/// before responder's rebid in a sandwich auction.  These suits constrain responder's natural suit
/// candidates and establish stopper requirements for NT candidates.  Include both the sandwich
/// overcall and advancer's subsequent natural suit bid, but exclude artificially named suits and
/// suits merely implied by a takeout Double.  Return an empty array if the current stage is not
/// responderRebid or there has been no sandwich interference.
///
function getSandwichResponderOpponentSuits (context: AuctionEvalContext, system: BiddingSystem): Suit[] {
  // check auction context
  if (context.stage !== 'responderRebid') return [];
  const interference = getSandwichInterference(context, system);
  if (interference === 'none') return [];
  // get opening info to index appropriate seats
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null) return [];
  // collect result info
  const suits: Suit[] = [];
  if (interference === 'suitOvercall') {
    const bid = parseSuitBid(context.auction[opening.index + 3]!);
    if (bid !== null && bid.strain !== 'NT') suits.push(bid.strain);
  }
  if (getSandwichAdvancerCallKind(context, system) === 'naturalSuit') {
    const bid = parseSuitBid(context.auction[opening.index + 5]!);
    if (bid !== null && bid.strain !== 'NT' && !suits.includes(bid.strain)) suits.push(bid.strain);
  }
  return suits;
}


/// evaluateCandidateCall determines whether a candidate call of an auction-matched rule qualifies
/// given the bidder's hand.  Evaluate the rule's appliesWhen constraint, if present, and any
/// additional competitive hand requirements.  Return the qualification result, telemetry, and
/// structured evidence for explaining the call, whether it qualifies or fails.
///
function evaluateCandidateCall (rule: BidRule, call: Call, context: RuleEvalContext,
                                system: BiddingSystem): CandidateCallMatch {
  const telemetryLines: string[] = [];
  telemetryLines.push(`evaluateCandidateCall: Candidate ${call}.`);
  const appliesWhen = rule.appliesWhen;
  // Even an unconditional call can need observation evidence for teaching.
  // Do not skip the evidence phase merely because appliesWhen is absent.
  let result: AppliesWhenResult;
  if (appliesWhen === undefined) {
    telemetryLines.push('PASS: no appliesWhen constraint.');
    result = { success: true, telemetryLines: [] };
  } else if (typeof appliesWhen === 'function') {
    result = appliesWhen(call, context, system);
  } else {
    result = evaluateHandConstraint(appliesWhen, call, context, system);
  }
  if (context.stage === 'responderRebid' && parseSuitBid(call)?.strain === 'NT' &&
      getSandwichInterference(context, system) !== 'none') {
    const checks = getSandwichResponderOpponentSuits(context, system).map((suit) =>
      ({ kind: 'stopper' as const, suit, passed: hasBasicSuitStopper(context, suit) }));
    if (checks.length > 0) {
      result = { ...result, success: result.success && checks.every((check) => check.passed),
        telemetryLines: [...result.telemetryLines, ...checks.map((check) =>
          `${check.passed ? 'PASS' : 'FAIL'}: basic stopper in opposing ${check.suit}.`)],
        callEvidence: {...result.callEvidence, 
                       requirements: [...(result.callEvidence?.requirements ?? []), ...checks] } };
    }
  }
  telemetryLines.push(...result.telemetryLines);
  if (appliesWhen !== undefined) {
    if (result.success) {
      telemetryLines.push(`PASS: ${call} satisfies appliesWhen.`);
    } else {
      telemetryLines.push(`FAIL: ${call} does not satisfy appliesWhen.`);
    }
  }
  // Preserve evidence from appliesWhen, including for rejected calls. An optional
  // rule-declared builder adds observations without making another eligibility decision.
  const additionalEvidence = rule.callEvidenceBuilder?.(call, context, system);
  const evidence = additionalEvidence === undefined ? result.callEvidence
    : { ...result.callEvidence, ...additionalEvidence };
  return { rule, call, ruleApplies: result.success, telemetryLines,
           callEvidence: evidence };
}

///
//// Cross-rule suppression -- Pass and scope boundaries
///

/// maybeSuppressPassWithoutOtherAction suppresses fallback Pass candidates when another qualifying
/// non-Pass call exists.  Fallback Pass calls exist to avoid duplicating the suit, support, and
/// convention requirements in various Pass rules.  If passRuleId is supplied, consider only Pass
/// candidates from that rule.  Otherwise, treat all qualifying Pass candidates as fallbacks and
/// suppress them also when a scope boundary applies.  Modify and return the supplied rule
/// diagnostics, preserving suppressed candidates and recording the reason for suppression in their
/// evidence and telemetry.
///
function maybeSuppressPassWithoutOtherAction (ruleDiagnostics: RuleEvalResult[],
                                              passRuleId?: string): RuleEvalResult[] {
  // Select the qualifying fallback Pass rules.  If no rule ID is supplied, the caller asserts that
  // every qualifying Pass candidate is a fallback.  THIS IS CODED WEIRD, should just check for
  // passRuleID and return it before looping.
  const passResults = ruleDiagnostics.filter((result) => result.ruleApplies &&
    (passRuleId === undefined ? 
      result.candidates.some((candidate) => candidate.call === 'Pass' && candidate.ruleApplies) : 
      result.rule.id === passRuleId));
  if (passResults.length === 0) return ruleDiagnostics;
  const constructiveCallApplies = ruleDiagnostics.some((result) =>
    result.candidates.some((candidate) => candidate.ruleApplies && candidate.call !== 'Pass'));
  // A selected judgment boundary must also outrank the ordinary fallback Pass.
  const boundaryApplies = passRuleId === undefined && ruleDiagnostics.some((result) =>
    result.rule.kind === 'scopeBoundary' && result.ruleApplies);
  if (!constructiveCallApplies && !boundaryApplies) return ruleDiagnostics;
  const suppressionLine = constructiveCallApplies ?
    'SUPPRESSED: a constructive call qualifies instead of fallback Pass.' :
    'SUPPRESSED: the hand requires competitive judgment instead of fallback Pass.';
  for (const passResult of passResults) {
    for (const candidate of passResult.candidates) {
      if (candidate.call === 'Pass' && candidate.ruleApplies) {
        candidate.ruleApplies = false;
        candidate.callEvidence = { ...candidate.callEvidence,
          fallbackPassSuppression: constructiveCallApplies ? 'constructiveCall' : 'scopeBoundary' };
        candidate.telemetryLines.push(suppressionLine);
      }
    }
    passResult.ruleApplies = passResult.candidates.some((candidate) => candidate.ruleApplies);
    passResult.telemetryLines.push(`  ${suppressionLine}`);
  }
  return ruleDiagnostics;
}

/// A qualifying sandwich single-jump invitation replaces the compulsory minimum
/// fallback. Use evaluated candidates, not a duplicate strength/fit predicate.
function maybeSuppressMinimumTakeoutAdvance (ruleDiagnostics: RuleEvalResult[]): RuleEvalResult[] {
  const invitation = ruleDiagnostics.find(({ rule }) => rule.id === 'advance-sandwich-takeout-invitational-jump');
  if (invitation?.candidates.some((candidate) => candidate.ruleApplies) !== true) return ruleDiagnostics;
  const minimum = ruleDiagnostics.find(({ rule }) => rule.id === 'advance-sandwich-takeout-minimum-suit');
  if (minimum === undefined || !minimum.ruleApplies) return ruleDiagnostics;
  const line = 'SUPPRESSED: a qualifying single-jump invitation replaces the compulsory minimum fallback.';
  for (const candidate of minimum.candidates) {
    if (candidate.ruleApplies) {
      candidate.ruleApplies = false;
      candidate.telemetryLines.push(line);
    }
  }
  minimum.ruleApplies = false;
  minimum.telemetryLines.push(`  ${line}`);
  return ruleDiagnostics;
}

/// A scope boundary is explanatory fallback, not a competing bid rule.  If any concrete modeled
/// call applies to the hand, suppress the boundary so normal bidding guidance wins.
function maybeSuppressScopeBoundaryWhenBidApplies (ruleDiagnostics: RuleEvalResult[]): RuleEvalResult[] {
  const concreteRuleApplies = ruleDiagnostics.some((result) =>
    result.rule.kind !== 'scopeBoundary' && result.ruleApplies &&
    result.candidates.some((candidate) => candidate.ruleApplies));
  if (! concreteRuleApplies) return ruleDiagnostics;
  for (const result of ruleDiagnostics) {
    if (result.rule.kind === 'scopeBoundary' && result.ruleApplies) {
      result.ruleApplies = false;
      result.telemetryLines.push('  SUPPRESSED: a concrete modeled call applies to this hand.');
    }
  }
  return ruleDiagnostics;
}

///
//// Cross-rule suppression -- Opening and 1NT response choices
///

/// maybeSuppressConvenientMinor takes all applicable rules for current auction and responder's hand
/// and removes a declarative qualifying convenient-minor opening when an already-evaluated natural
/// 1NT or 2NT opening applies.  We can't cause this mutual exclusion declaratively only, while some
/// better bids do naturally eliminate the fallback convenient minor.  Both the rule-level and
/// candidate-level applicability flags are changed so downstream code sees the convenient-minor
/// rule consistently as no longer applicable.
///
function maybeSuppressConvenientMinor (ruleDiagnostics: RuleEvalResult[]): RuleEvalResult[] {
  const convenientMinorResult = ruleDiagnostics.find((result) =>
    result.rule.id === 'open-convenient-minor' && result.ruleApplies);
  if (convenientMinorResult === undefined) {
    return ruleDiagnostics;
  }
  // We have a convenient minor, so see if there's a NT that trumps the minor rule :-).
  let naturalNtCall: Call | null = null;
  for (const result of ruleDiagnostics) {
    if (! result.rule.callCategory?.includes('natural')) {
      continue;
    }
    const ntCandidate = result.candidates.find((candidate) =>
      candidate.ruleApplies && (candidate.call === '1NT' || candidate.call === '2NT'));
    if (ntCandidate !== undefined) {
      naturalNtCall = ntCandidate.call;
      break;
    }
  }
  if (naturalNtCall === null) {
    return ruleDiagnostics;
  }
  // Telemetry
  const suppressionLine =
    `SUPPRESSED: ${naturalNtCall} applies to this hand, so do not use a convenient minor.`;
  // Supress convenient minor
  convenientMinorResult.ruleApplies = false;
  convenientMinorResult.telemetryLines.push(`  ${suppressionLine}`);
  for (const candidate of convenientMinorResult.candidates) {
    if (candidate.ruleApplies) {
      candidate.ruleApplies = false;
      candidate.telemetryLines.push(suppressionLine);
      candidate.callEvidence = { ...candidate.callEvidence, suppressedBy: naturalNtCall };
    }
  }
  convenientMinorResult.callEvidence = {
    ...convenientMinorResult.callEvidence, suppressedBy: naturalNtCall,
  };
  return ruleDiagnostics;
} // maybeSuppressConvenientMinor()

/// The complete natural-1NT response-family routing map lives with the declarations in
/// natural-1nt-partner-calls.ts.  The suppressors below each own only one cross-rule overlap.
///
/// maybeSuppressTransfersForStayman resolves the 5-4-major overlap between ordinary Stayman and a
/// Jacoby transfer.  With enough strength and 5-4 majors, the replying hand uses Stayman first to
/// look for the four-card-major fit rather than forcing it.  With 5-3 or 5-5 majors, Stayman does
/// not qualify without a four-card major, so the transfer remains available.
///
/// agreement.setting === 'jacobyTransfers' by itself does not mean a rule is a Jacoby transfer;
/// it only means that rule's meaning depends on whether Jacoby transfers are enabled.  For example,
/// the direct strong 3H/3S rule also uses that setting.  A Jacoby transfer is therefore identified
/// here by the enabled jacobyTransfers agreement plus the conventional call category.
///
function maybeSuppressTransfersForStayman (ruleDiagnostics: RuleEvalResult[]):
    RuleEvalResult[] {
  const staymanResult = ruleDiagnostics.find((result) =>
    result.ruleApplies && result.rule.agreement?.setting === 'stayman' &&
    result.rule.agreement.value);
  if (staymanResult === undefined) {
    return ruleDiagnostics;
  }
  const staymanCandidate = staymanResult.candidates.find((candidate) => candidate.ruleApplies)!;

  for (const result of ruleDiagnostics) {
    const isJacobyTransfer =
      result.rule.agreement?.setting === 'jacobyTransfers' && result.rule.agreement.value &&
      result.rule.callCategory?.includes('conventional');
    if (! result.ruleApplies || ! isJacobyTransfer) {
      continue;
    }
    const suppressionLine =
      `SUPPRESSED: ${staymanCandidate.call} Stayman is preferred with 5-4 majors, ` +
      'so do not use the Jacoby transfer.';
    result.ruleApplies = false;
    result.telemetryLines.push(`  ${suppressionLine}`);
    for (const candidate of result.candidates) {
      if (candidate.ruleApplies) {
        suppressForResponseSelection(candidate, 'staymanOverJacoby', staymanCandidate.call);
        candidate.telemetryLines.push(suppressionLine);
      }
    }
  }
  return ruleDiagnostics;
} // maybeSuppressTransfersForStayman()

/// maybeSuppressOneFiveOrMoreMajorTransfer removes one Jacoby transfer when the replying hand has
/// 5+ cards in each major and the bidding sequence gives one transfer a preferred meaning for this
/// strength.
///
/// This transfer ordering is separate from ordinary natural-suit ordering.  When only natural suit
/// bids are available by partnership agreement, bidding guidelines commonly use up-the-line choices
/// with four-card suits and down-the-line preferences with five-card suits.  With transfers,
/// however, the first artificial bid can instead be chosen to preserve a particular rebid level and
/// thereby communicate strength.
///
/// After 1NT, 8-9 HCP (7-8 with 16-18) starts with the heart transfer so the replying hand
/// can bid 2S invitationally; 10+ (9+ with 16-18) starts with the spade transfer
/// so a later 3H is game forcing.  After 2NT, 4+ HCP is already
/// game going, so start with the heart transfer and preserve 3S to show the second major.
///
/// Weak 5-5 hands are intentionally left unresolved.  Modern transfer methods commonly use a
/// five-card-major response even with fewer than eight points because the major may play better
/// than leaving the contract in 1NT.  Some bidding
/// methods instead use garbage/crawling Stayman with suitable weak two-major shapes.  For now,
/// don't compare the two major-suit qualities, and both weak transfer choices remain available.
///
function maybeSuppressOneFiveOrMoreMajorTransfer (ruleDiagnostics: RuleEvalResult[],
                                                context: RuleEvalContext, system: BiddingSystem):
    RuleEvalResult[] {
  if (context.handFacts.lengths.H < 5 || context.handFacts.lengths.S < 5) {
    return ruleDiagnostics;
  }
  // Use the shared quiet natural 1NT context for openings and both kinds of overcall.
  const partnerOpeningCall = getPartnerOpeningCall(context.dealer, context.auction, context.seat);
  let preferredTransfer: Call | null = null;
  if (matchesPartnerNaturalOneNt(context, system)) {
    const shift = oneNtResponseHcpShift(system, context);
    if (context.handFacts.hcp >= 8 - shift && context.handFacts.hcp <= 9 - shift) {
      preferredTransfer = '2D'; // Transfer to hearts, then show spades at the two level.
    } else if (context.handFacts.hcp >= 10 - shift) {
      preferredTransfer = '2H'; // Transfer to spades, then show hearts at the three level.
    }
  } else if (partnerOpeningCall === '2NT' && context.handFacts.hcp >= 4) {
    preferredTransfer = '3D'; // Transfer to hearts, then 3S shows the second major below 3NT.
  }
  if (preferredTransfer === null) {
    return ruleDiagnostics;
  }
  // and one is a preferred suit by bidding instructional materials
  const jacobyResults = ruleDiagnostics.filter((result) =>
    result.ruleApplies && result.rule.agreement?.setting === 'jacobyTransfers' &&
    result.rule.agreement.value && result.rule.callCategory?.includes('conventional'));
  const preferredExists = jacobyResults.some((result) =>
    result.candidates.some((candidate) =>
      candidate.ruleApplies && candidate.call === preferredTransfer));
  if (! preferredExists) {
    return ruleDiagnostics;
  }

  for (const result of jacobyResults) {
    let suppressed = false;
    for (const candidate of result.candidates) {
      if (! candidate.ruleApplies || candidate.call === preferredTransfer) {
        continue;
      }
      const suppressionLine =
        `SUPPRESSED: with 5-5 majors, ${preferredTransfer} is the preferred first transfer ` +
        'for this strength.';
      suppressForResponseSelection(candidate, 'fiveFiveTransferOrder', preferredTransfer);
      candidate.telemetryLines.push(suppressionLine);
      result.telemetryLines.push(`  ${suppressionLine}`);
      suppressed = true;
    }
    if (suppressed) {
      result.ruleApplies = result.candidates.some((candidate) => candidate.ruleApplies);
    }
  }
  return ruleDiagnostics;
} // maybeSuppressOneFiveOrMoreMajorTransfer()

/// maybeSuppressJacobyForDirectMajorSlam resolves the overlap between an ordinary Jacoby transfer
/// and our direct 3H/3S slam-interest treatment.  With Jacoby transfers enabled, a direct 3M shows
/// 16+ HCP, a 6+ card major, and no four-card other major.  When that stronger treatment applies,
/// do not also present the ordinary lower-level Jacoby transfer as an equal first action.
///
/// agreement.setting === 'jacobyTransfers' alone does not identify a Jacoby transfer: the direct
/// 3H/3S rule also depends on that agreement.  The transfer rule is the conventional one; the
/// direct 3M slam-interest rule is natural and game forcing.
///
function maybeSuppressJacobyForDirectMajorSlam (ruleDiagnostics: RuleEvalResult[]) :
      RuleEvalResult[] {
  const majorSlamResult = ruleDiagnostics.find((result) =>
    result.ruleApplies && result.rule.agreement?.setting === 'jacobyTransfers' &&
    result.rule.agreement.value && result.rule.callCategory?.includes('gameForcing') &&
    ! result.rule.callCategory?.includes('conventional') &&
    result.candidates.some((candidate) =>
      candidate.ruleApplies && (candidate.call === '3H' || candidate.call === '3S')));
  if (majorSlamResult === undefined) {
    return ruleDiagnostics;
  }
  // The preceding result check guarantees this direct slam candidate qualifies.
  const majorSlamCandidate = majorSlamResult.candidates.find((candidate) =>
    candidate.ruleApplies && (candidate.call === '3H' || candidate.call === '3S'))!;
  // Suppress the competing ordinary Jacoby transfer.
  for (const result of ruleDiagnostics) {
    const isJacobyTransfer = result.rule.agreement?.setting === 'jacobyTransfers' &&
                             result.rule.agreement.value && 
                             result.rule.callCategory?.includes('conventional');
    if (! result.ruleApplies || ! isJacobyTransfer) {
      continue;
    }
    // got the jacoby rule
    const suppressionLine =
      `SUPPRESSED: ${majorSlamCandidate.call} is the preferred direct major slam-interest ` +
      'response, so do not use the ordinary Jacoby transfer.';
    for (const candidate of result.candidates) {
      if (candidate.ruleApplies) {
        suppressForResponseSelection(candidate, 'majorSlamOverJacoby', majorSlamCandidate.call);
        candidate.telemetryLines.push(suppressionLine);
      }
    }
    result.ruleApplies = result.candidates.some((candidate) => candidate.ruleApplies);
    result.telemetryLines.push(`  ${suppressionLine}`);
  }
  return ruleDiagnostics;
} // maybeSuppressJacobyForDirectMajorSlam()



/// maybeSuppressJacobyForMajorGame resolves the game-only overlap between Jacoby and the system's
/// direct 6+ major game route.  With Texas enabled, that route is a four-level Texas transfer.
/// Without Texas, 4H/4S are natural game signoffs instead.  In either treatment, a game-only hand
/// uses the direct game route rather than first making the lower-level Jacoby transfer.
///
/// The major-game rules themselves exclude another four-card or longer major: 6-4 hands start with
/// Stayman, while two 5+ card majors use a lower-level transfer sequence to describe both suits.
/// Jacoby remains available for weaker/invitational hands and stronger hands needing bidding room.
/// See natural-1nt-partner-calls.ts for the full major-shape routing map.
///
function maybeSuppressJacobyForMajorGame (ruleDiagnostics: RuleEvalResult[]):
    RuleEvalResult[] {
  // The Texas-on and Texas-off rules are alternative direct major-game routes.
  // Match these specific rules, not unrelated declarations that may use the same agreement.
  const majorGameResult = ruleDiagnostics.find((result) =>
    result.ruleApplies && (
      result.rule.id === 'respond-to-1nt-w/-4h-4s-natural-game' ||
      result.rule.id === 'respond-to-1nt-w/-texas-transfer-to-hearts' ||
      result.rule.id === 'respond-to-1nt-w/-texas-transfer-to-spades' ||
      result.rule.id === 'respond-to-2nt-w/-4h-4s-natural-game' ||
      result.rule.id === 'respond-to-2nt-w/-texas-transfer-to-hearts' ||
      result.rule.id === 'respond-to-2nt-w/-texas-transfer-to-spades'));
  if (majorGameResult === undefined) {
    return ruleDiagnostics;
  }
  // ruleApplies guarantees at least one candidate qualified.
  const majorGameCandidate = majorGameResult.candidates.find((candidate) => candidate.ruleApplies)!;
  // We have the system's direct major-game route, so see if a competing Jacoby transfer applies.
  for (const result of ruleDiagnostics) {
    const isJacobyTransfer = result.rule.agreement?.setting === 'jacobyTransfers' &&
                             result.rule.agreement.value && 
                             result.rule.callCategory?.includes('conventional');
    if (! result.ruleApplies || ! isJacobyTransfer) {
      continue;
    }
    const suppressionLine =
      `SUPPRESSED: ${majorGameCandidate.call} is the preferred direct major-game route, ` +
      'so do not use the Jacoby transfer.';
    for (const candidate of result.candidates) {
      if (candidate.ruleApplies) {
        suppressForResponseSelection(candidate, 'majorGameOverJacoby', majorGameCandidate.call);
        candidate.telemetryLines.push(suppressionLine);
      }
    }
    // Keep the rule-level match consistent with surviving candidates.
    result.ruleApplies = result.candidates.some((candidate) => candidate.ruleApplies);
    result.telemetryLines.push(`  ${suppressionLine}`);
  }
  return ruleDiagnostics;
} // maybeSuppressJacobyForMajorGame()



/// maybeSuppressNtResponseFallback takes all applicable rules for the current auction and replying
/// hand and removes a direct Pass or natural notrump response when a preferred suit response
/// should come first.  This keeps the point-range NT ladder declarative while resolving Stayman,
/// transfer, natural-major, and no-convention natural-minor choices.
///
/// With Jacoby transfers available, the replying hand first shows a five-card-or-longer major and
/// then describes strength:
///   0-7 + 5-card major -> transfer, then pass
///   8-9 + 5-card major -> transfer, then bid 2NT
///   10+ + 5-card major -> transfer, then bid 3NT or otherwise describe the hand
///
/// The following examples assume the standard 15-17 opening agreement. Using rule
/// agreements rather than testing IDs gives a clean result consistent with bidding books:
///    Jacoby ON:
///       1NT + 5 HCP + 5S-3-3-2  -> 2H transfer      (Pass removed)
///       1NT + 8 HCP + 5S-3-3-2  -> 2H transfer      (2NT removed)
///       1NT + 10 HCP + 5S-3-3-2 -> 2H transfer      (3NT removed)
///       1NT + 16 HCP + 5S-3-3-2 -> 2H transfer      (4NT removed)
///    Jacoby OFF:
///       1NT + 5 HCP + 5S-3-3-2  -> 2S natural       (Pass removed)
///       1NT + 8 HCP + 5S-3-3-2  -> 2NT              (correctly remains)
///       1NT + 10 HCP + 5S-3-3-2 -> 3S natural       (3NT removed)
///
/// See natural-1nt-partner-calls.ts for the complete response-family routing map; this function
/// owns only the Pass/notrump fallback suppression.
///
function maybeSuppressNtResponseFallback (ruleDiagnostics: RuleEvalResult[]) :
    RuleEvalResult[] {
  // Collect all qualifying suit responses controlled by Stayman, Jacoby, or Texas,
  // including natural 3C/3D treatments when those conventions are disabled. No one
  // response becomes preferred just because its rule is declared first.
  const suitCalls = [...new Set(ruleDiagnostics.flatMap((result) => {
    const setting = result.rule.agreement?.setting;
    if (!result.ruleApplies || (setting !== 'stayman' &&
        setting !== 'jacobyTransfers' && setting !== 'texasTransfers')) return [];
    return result.candidates.filter((candidate) => candidate.ruleApplies &&
      isContractBid(candidate.call) && getStrainFromSuitBid(candidate.call) !== 'NT')
      .map((candidate) => candidate.call);
  }))];
  if (suitCalls.length === 0) {
    return ruleDiagnostics;
  }
  // A qualifying suit action makes Pass or a direct notrump response only a fallback.
  for (const result of ruleDiagnostics) {
    let suppressed = false;
    for (const candidate of result.candidates) {
      const isNtFallback = candidate.call === 'Pass' ||
        (isContractBid(candidate.call) && getStrainFromSuitBid(candidate.call) === 'NT');
      if (! candidate.ruleApplies || ! isNtFallback) {
        continue;
      }
      const suppressionLine =
        `SUPPRESSED: qualifying suit responses (${suitCalls.join(', ')}) take precedence ` +
        `over direct ${candidate.call}.`;
      candidate.callEvidence = { ...candidate.callEvidence,
        responseSelection: { reason: 'suitBeforeNaturalNt', preferredCalls: suitCalls } };
      candidate.ruleApplies = false;
      candidate.telemetryLines.push(suppressionLine);
      result.telemetryLines.push(`  ${suppressionLine}`);
      suppressed = true;
    }
    // Keep the rule-level qualification consistent with its surviving candidates.
    if (suppressed) {
      result.ruleApplies = result.candidates.some((candidate) => candidate.ruleApplies);
    }
  }
  return ruleDiagnostics;
} // maybeSuppressNtResponseFallback()

/// Preserve the actual convention or suit-response selection before disqualifying a
/// previously valid candidate; a failed hand test must never get this evidence.
function suppressForResponseSelection (candidate: CandidateCallMatch,
    reason: Exclude<NonNullable<CallEvidence['responseSelection']>['reason'],
      'suitBeforeNaturalNt'>, preferredCall: Call): void {
  if (!candidate.ruleApplies) return;
  candidate.callEvidence = { ...candidate.callEvidence,
    responseSelection: { reason, preferredCall } };
  candidate.ruleApplies = false;
}

/// maybeSuppress1NTWhenMajorSupport takes all applicable rules for current auction and responder's
/// hand and removes the no-support 1NT response when responder already has a qualifying one-level
/// new-suit response.  After 1H, four or more spades are shown with 1S; the 1NT response is the
/// fallback when that preferred one-level response is unavailable.
///
function maybeSuppress1NTWhenMajorSupport (ruleDiagnostics: RuleEvalResult[]) :
      RuleEvalResult[] {
  const newSuitResult = ruleDiagnostics.find((result) =>
    result.rule.id === 'respond-to-major-w/o-support-new-suit-one-level' &&
    result.ruleApplies);
  if (newSuitResult === undefined) { // don't suppress anything, no valid one suit bid found
    return ruleDiagnostics;
  }
  const newSuitCandidate = newSuitResult.candidates.find(
    (candidate) => candidate.ruleApplies)!;
  const oneNtResult = ruleDiagnostics.find((result) =>
    (result.rule.id === 'respond-to-major-w/o-support-1nt-twooverone' ||
     result.rule.id === 'respond-to-major-w/o-support-1nt-standard') &&
    result.ruleApplies);
  if (oneNtResult === undefined) {
    return ruleDiagnostics;
  }
  const suppressionLine = // telemetry, not user facing
    `SUPPRESSED: ${newSuitCandidate.call} is the preferred one-level new-suit response, ` +
    'so do not use fallback 1NT.';
  oneNtResult.ruleApplies = false;
  oneNtResult.callEvidence = { ...oneNtResult.callEvidence, suppressedBy: newSuitCandidate.call };
  oneNtResult.telemetryLines.push(`  ${suppressionLine}`);
  for (const candidate of oneNtResult.candidates) {
    if (candidate.ruleApplies) {
      candidate.ruleApplies = false;
      candidate.telemetryLines.push(suppressionLine);
    }
  }
  return ruleDiagnostics;
} // maybeSuppress1NTWhenMajorSupport()


///
//// Evaluate Hand Constraints against Calls
///

/// evaluateHandConstraint evaluates rule.appliesWhen's declarative hand constraints against a call.
///
function evaluateHandConstraint (constraint: HandConstraint, call: Call,
                                 context: RuleEvalContext, system: BiddingSystem)
                                : AppliesWhenResult {
  const telemetryLines: string[] = [];
  const requirements: NonNullable<CallEvidence['requirements']> = [];
  let pass = true;
  if (constraint.hcp !== undefined) {
    const shift = constraint.hcpRelativeToOneNtOpening
      ? oneNtResponseHcpShift(system, context) : 0;
    // Shift the one-notrump response ranges without producing impossible negative HCP limits.
    const range = { min: constraint.hcp.min === undefined ? undefined :
                      Math.max(0, constraint.hcp.min - shift),
                    max: constraint.hcp.max === undefined ? undefined : constraint.hcp.max - shift };
    const result = testPointRange(context.handFacts.hcp, range, 'HCP');
    telemetryLines.push(result.telemetryLine);
    requirements.push({ kind: 'hcp', actual: context.handFacts.hcp,
      min: range.min, max: range.max, passed: result.pass });
    pass = pass && result.pass;
  }
  if (constraint.totalPoints !== undefined) {
    const result = testTotalPointsRange(context, constraint.totalPoints);
    telemetryLines.push(...result.telemetryLines);
    requirements.push({ kind: 'totalPoints', actual: result.actual,
      hcp: constraint.totalPoints.valuation === 'shortage' ? context.handFacts.hcp : undefined,
      min: constraint.totalPoints.min, max: constraint.totalPoints.max,
      valuation: constraint.totalPoints.valuation ?? 'length', passed: result.pass });
    pass = pass && result.pass;
  }
  if (constraint.suitLengths !== undefined) {
    for (const suitLength of constraint.suitLengths) {
      const result = testSuitLengths(suitLength, call, context.handFacts);
      telemetryLines.push(result.telemetryLine);
      if (suitLength.suit === 'major' &&
          suitLength.exact === 4) {
        // Preserve the special Stayman observation; do not choose one arbitrary major.
        requirements.push({ kind: 'fourCardMajor', passed: result.pass });
      } else {
        // Either-major/minor requirements test both suits. A failure cannot be assigned
        // to the first suit, and both actual lengths remain available for explanations.
        const group = suitLength.suit === 'major' || suitLength.suit === 'minor' ?
          suitLength.suit : undefined;
        const testedLengths = group === 'major' ?
          [{ suit: 'H' as Suit, actual: context.handFacts.lengths.H },
           { suit: 'S' as Suit, actual: context.handFacts.lengths.S }] :
          group === 'minor' ?
          [{ suit: 'C' as Suit, actual: context.handFacts.lengths.C },
           { suit: 'D' as Suit, actual: context.handFacts.lengths.D }] : undefined;
        requirements.push({ kind: 'suitLength', suit: result.suit, suitGroup: group,
          testedLengths, actual: result.actualLength, exact: suitLength.exact,
          min: suitLength.min, max: suitLength.max, passed: result.pass });
      }
      pass = pass && result.pass;
    }
  }
  if (constraint.shape !== undefined) {
    const result = testHandShape(constraint.shape, call, context.handFacts);
    telemetryLines.push(...result.telemetryLines);
    if (constraint.shape.balanced === true) {
      const balanced = result.checks.find((check) => check.property === 'balanced');
      requirements.push({ kind: 'balanced', actual: context.handFacts.balanced,
        passed: balanced?.passed === true });
    }
    // Describe the rebid distribution requirement independently of other tests in the
    // same shape declaration (for example, no singleton). Do not depend on rule IDs.
    if (context.stage === 'openerRebid') {
      const rebidShape = constraint.shape.balanced === false &&
        constraint.shape.balancedOrSemiBalanced === true ? 'semiBalancedOnly' :
        constraint.shape.balanced === true ? 'balanced' :
        constraint.shape.balancedOrSemiBalanced === true ? 'balancedOrSemiBalanced' : null;
      if (rebidShape !== null) {
        const shapePass = result.checks.filter((check) =>
          check.property === 'balanced' || check.property === 'balancedOrSemiBalanced')
          .every((check) => check.passed);
        requirements.push({ kind: 'rebidShape', shape: rebidShape, passed: shapePass });
      }
    }
    if (constraint.shape.noFourCardMajor === true) {
      const noMajor = !context.handFacts.hasFourCardMajor;
      requirements.push({ kind: 'noFourCardMajor', actual: noMajor, passed: noMajor });
    }
    // Retain each independently tested property, including conditions that don't have
    // an existing specialized learner-facing representation.
    for (const check of result.checks) {
      requirements.push({ kind: 'shapeProperty', ...check });
    }
    pass = pass && result.pass;
  }
  if (constraint.supportLength !== undefined) {
    const result = testSupportLength(constraint.supportLength, context, system);
    telemetryLines.push(result.telemetryLine);
    // No partner suit means the constraint failed without a measurable holding.
    // Record that outcome rather than omit evidence or assign an invented suit.
    const supportSuit = getSupportSuitForStage(context, system);
    requirements.push({ kind: 'partnerSupport', suit: supportSuit ?? undefined,
      actual: supportSuit === null ? undefined : context.handFacts.lengths[supportSuit],
      min: constraint.supportLength.min, max: constraint.supportLength.max,
      passed: result.pass });
    pass = pass && result.pass;
  }
  return { success: pass, telemetryLines,
    callEvidence: requirements.length > 0 ? { requirements } : undefined };
} //evaluateHandConstraint()

function testPointRange (value: number, range: PointRange, label: string)
                           : { pass: boolean; telemetryLine: string } {
  if (range.min !== undefined && value < range.min) {
    return { pass: false, telemetryLine: `FAIL: ${label} ${value} < minimum ${range.min}.` };
  }
  if (range.max !== undefined && value > range.max) {
    return { pass: false, telemetryLine: `FAIL: ${label} ${value} > maximum ${range.max}.` };
  }
  return { pass: true, telemetryLine: `PASS: ${label} ${value} is in range.` };
}

function testTotalPointsRange (context: RuleEvalContext, range: TotalPointsRange) :
     { pass: boolean; telemetryLines: string[]; actual: number } {
  const useShortage = range.valuation === 'shortage';
  const value = useShortage ? context.handFacts.totalPointsWShortage
                            : context.handFacts.totalPointsWLength;
  const label = useShortage ? 'total points with shortage' : 'total points with length';
  const result = testPointRange(value, range, label);
  return { pass: result.pass, telemetryLines: [result.telemetryLine], actual: value };
}

/// testSuitLengths compares one declared suit-length constraint with the bidder's hand.  When the
/// constraint omits a suit, getSuitsForLengthTesting binds it to the candidate call's suit.
///
function testSuitLengths (constraint: SuitLengthConstraint, call: Call, handFacts: HandFacts)
                         : { pass: boolean; telemetryLine: string; suit?: Suit; actualLength?: number } {
  const targetSuits = getSuitsForLengthTesting(constraint, call);
  if (targetSuits.length === 0) {
    return { pass: false, 
             telemetryLine: `FAIL: no target suit for suit length constraint on call ${call}.` };
  }
  // See if hand has length is listed suits
  for (const suit of targetSuits) {
    const length = handFacts.lengths[suit];
    if (constraint.exact !== undefined && length !== constraint.exact) {
      continue;
    }
    if (constraint.min !== undefined && length < constraint.min) {
      continue;
    }
    if (constraint.max !== undefined && length > constraint.max) {
      continue;
    }
    return { pass: true, suit, actualLength: length,
             telemetryLine: `PASS: ${suit} length ${length} satisfies suit length constraint.` };
  }
  // Categorical constraints are OR tests: failure of both doesn't identify either
  // as the failed suit. The evidence collector records both actual lengths.
  const first = constraint.suit === 'major' || constraint.suit === 'minor' ?
    undefined : targetSuits[0];
  return { pass: false, suit: first,
           actualLength: first === undefined ? undefined : handFacts.lengths[first],
           telemetryLine: `FAIL: no target suit satisfied suit length constraint for call ${call}.` };
}

/// getSuitsForLengthTesting returns the suit(s) tested by one suit-length constraint.  A named
/// suit/major/minor is explicit; an omitted suit means the candidate call's suit.
///
function getSuitsForLengthTesting (constraint: SuitLengthConstraint, call: Call): Suit[] {
  if (constraint.suit === 'major') return ['H', 'S'];
  if (constraint.suit === 'minor') return ['C', 'D'];
  if (constraint.suit !== undefined) { // there is a specified suit
    if (constraint.suit === 'NT') return []; // probably an erroneous rule
    return [constraint.suit];
  }
  if (isContractBid(call)) {
    const callSuit = getStrainFromSuitBid(call);
    if (callSuit !== 'NT') { // Can't specify lengths for NT, so likely erroneous rule
      return [callSuit];
    }
  }
  return [];
}

/// testHandShape checks handFacts against the rule's balanced/distribution-shape constraints.
///
function testHandShape (shape: HandShapeConstraint, call: Call, 
                        handFacts: HandFacts): { pass: boolean; telemetryLines: string[];
                        checks: { property: keyof HandShapeConstraint; actual: boolean | number;
                          required: boolean | number; passed: boolean }[] } {
  const telemetryLines: string[] = [];
  const checks: { property: keyof HandShapeConstraint; actual: boolean | number;
    required: boolean | number; passed: boolean }[] = [];
  let pass = true;
  if (shape.balanced !== undefined) {
    const thisPass = handFacts.balanced === shape.balanced;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: balanced is ${handFacts.balanced}.`);
    checks.push({ property: 'balanced', actual: handFacts.balanced,
      required: shape.balanced, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.balancedOrSemiBalanced !== undefined) {
    const thisPass = handFacts.balancedOrSemiBalanced === shape.balancedOrSemiBalanced;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: balancedOrSemiBalanced is ` +
                        `${handFacts.balancedOrSemiBalanced}.`);
    checks.push({ property: 'balancedOrSemiBalanced', actual: handFacts.balancedOrSemiBalanced,
      required: shape.balancedOrSemiBalanced, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.noVoid !== undefined) {
    const thisPass = shape.noVoid ? handFacts.voidCount === 0 : true;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: void count is ${handFacts.voidCount}.`);
    checks.push({ property: 'noVoid', actual: handFacts.voidCount === 0,
      required: shape.noVoid, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.noSingleton !== undefined) {
    const thisPass = shape.noSingleton ? handFacts.singletonCount === 0 : true;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: singleton count is ${handFacts.singletonCount}.`);
    checks.push({ property: 'noSingleton', actual: handFacts.singletonCount === 0,
      required: shape.noSingleton, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.maxDoubletons !== undefined) {
    const thisPass = handFacts.doubletonCount <= shape.maxDoubletons;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: doubleton count is ${handFacts.doubletonCount}.`);
    checks.push({ property: 'maxDoubletons', actual: handFacts.doubletonCount,
      required: shape.maxDoubletons, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.noFourCardMajor !== undefined) {
    const thisPass = shape.noFourCardMajor ? ! handFacts.hasFourCardMajor : true;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: hasFourCardMajor is ${handFacts.hasFourCardMajor}.`);
    checks.push({ property: 'noFourCardMajor', actual: !handFacts.hasFourCardMajor,
      required: shape.noFourCardMajor, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.noFourCardOtherMajor !== undefined) {
    let noOther = ! handFacts.hasFourCardMajor;
    if (isContractBid(call)) {
      const callSuit = getStrainFromSuitBid(call); // isContractBid propagates call is SuitBid
      if (callSuit === 'H') {
        noOther = handFacts.lengths.S < 4;
      } else if (callSuit === 'S') {
        noOther = handFacts.lengths.H < 4;
      }
    }
    const thisPass = noOther;
    // const thisPass = noFourCardOtherMajorMatches(call, handFacts);
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: noFourCardOtherMajor for ${call}.`);
    checks.push({ property: 'noFourCardOtherMajor', actual: noOther,
      required: shape.noFourCardOtherMajor, passed: thisPass });
    pass = pass && thisPass;
  }
  if (shape.noFiveCardMajor !== undefined) {
    const thisPass = shape.noFiveCardMajor ? ! handFacts.hasFiveCardMajor : true;
    telemetryLines.push(`${thisPass ? 'PASS' : 'FAIL'}: hasFiveCardMajor is ${handFacts.hasFiveCardMajor}.`);
    checks.push({ property: 'noFiveCardMajor', actual: !handFacts.hasFiveCardMajor,
      required: shape.noFiveCardMajor, passed: thisPass });
    pass = pass && thisPass;
  }
  return { pass, telemetryLines, checks };
} //testHandShape()

///
//// Hand constraints -- Partner support
///

/// testSupportLength compares the bidder's holding in partner's relevant naturally bid suit with
/// the declared range.  While responding this is opener's suit; on opener's rebid it is responder's
/// suit.  supportLength does not choose how total points are valued.
///
function testSupportLength (supportLength: PointRange, context: RuleEvalContext, system: BiddingSystem) :
      { pass: boolean; telemetryLine: string } {
  const supportSuit = getSupportSuitForStage(context, system);
  if (supportSuit === null) {
    return {pass: false,
            telemetryLine: 'FAIL: no partner suit is available for supportLength constraint.',};
  }
  return testPointRange(context.handFacts.lengths[supportSuit], supportLength,
                        `${supportSuit} support length`);
}

function getSupportSuitForStage (context: AuctionEvalContext, system: BiddingSystem): Suit | null {
  if (context.stage === 'responding') {
    const opening = getPartnerOpeningCall(context.dealer, context.auction, context.seat);
    if (opening === null) {
      return null;
    }
    const strain = getStrainFromSuitBid(opening);
    return strain === 'NT' ? null : strain;
  }

  if (context.stage === 'openerRebid') {
    const responderCall = getResponderCall(context.dealer, context.auction);
    if (responderCall === null || ! isContractBid(responderCall)) {
      return null;
    }
    const strain = getStrainFromSuitBid(responderCall);
    return strain === 'NT' ? null : strain;
  }

  if (context.stage === 'advancing' || context.stage === 'sandwichAdvancing') {
    const sandwich = context.stage === 'sandwichAdvancing';
    if (sandwich && getSandwichInterference(context, system) !== 'suitOvercall') return null;
    const opening = getOpeningCallInfo(context.dealer, context.auction);
    const overcall = opening === null ? undefined : context.auction[opening.index + (sandwich ? 3 : 1)];
    if (overcall === undefined || ! isContractBid(overcall)) {
      return null;
    }
    const strain = getStrainFromSuitBid(overcall);
    return strain === 'NT' ? null : strain;
  }

  return null;
}

///
//// Auction context matching -- interpreting rule declarations against the actual auction
///

/// auctionContextRuleMatches decides only whether a rule belongs to the current auction; hand
/// qualification and call refinement are separate responsibilities.  Exact auction declarations
/// stay literal, while opener/responder fields provide explicit semantic constraints.
///
function auctionContextRuleMatches (ruleContext: AuctionContext | undefined,
                               evalContext: AuctionEvalContext,
                               system: BiddingSystem): boolean {
  if (ruleContext === undefined) {
    return true;
  }
  // Check explicit constraints before any special matcher can return early.
  if (ruleContext.stage !== undefined && ruleContext.stage !== evalContext.stage) return false;
  const sandwich = ruleContext.sandwichInterference;
  if (sandwich !== undefined && sandwich !== 'ignored') {
    const conditions = Array.isArray(sandwich) ? sandwich : [sandwich];
    const actual = getSandwichInterference(evalContext, system);
    if (! conditions.some((condition) => condition === 'ignored' ||
        (condition === 'present' ? actual !== 'none' : actual === condition))) return false;
  }
  if (ruleContext.sandwichResponseKind !== undefined || ruleContext.sandwichResponseGameForcing !== undefined) {
    const info = getSandwichResponseInfo(evalContext, system);
    if (info === null) return false;
    const kinds = ruleContext.sandwichResponseKind;
    if (kinds !== undefined && (Array.isArray(kinds) ? !kinds.includes(info.kind) : kinds !== info.kind)) {
      return false;
    }
    if (ruleContext.sandwichResponseGameForcing !== undefined &&
        info.categories.includes('gameForcing') !== ruleContext.sandwichResponseGameForcing) return false;
  }
  if (ruleContext.sandwichOpenerRebidKind !== undefined) {
    const kinds = ruleContext.sandwichOpenerRebidKind;
    const actual = getSandwichOpenerRebidKind(evalContext, system);
    if (actual === null || (Array.isArray(kinds) ? !kinds.includes(actual) : actual !== kinds)) return false;
  }
  if (ruleContext.sandwichAdvancerCallKind !== undefined) {
    const kinds = ruleContext.sandwichAdvancerCallKind;
    const actual = getSandwichAdvancerCallKind(evalContext, system);
    if (actual === null || (Array.isArray(kinds) ? !kinds.includes(actual) : actual !== kinds)) return false;
  }
  if (ruleContext.sandwichResponderRebidKind !== undefined) {
    const kinds = ruleContext.sandwichResponderRebidKind;
    const actual = getSandwichResponderRebidKind(evalContext, system);
    if (actual === null || (Array.isArray(kinds) ? !kinds.includes(actual) : actual !== kinds)) return false;
  }
  if (ruleContext.responderRebidAfterSandwich !== undefined &&
      getSandwichInterference(evalContext, system) !== 'none') {
    const openerKind = getSandwichOpenerRebidKind(evalContext, system);
    if ((openerKind !== 'naturalSuit' && openerKind !== 'naturalNotrump') ||
        getSandwichAdvancerCallKind(evalContext, system) !== 'pass') return false;
    const response = getSandwichResponseInfo(evalContext, system);
    // The agreement setting alone cannot establish a game force (e.g. a passed responder).
    if (response === null || response.categories.includes('gameForcing') !==
        (ruleContext.responderRebidAfterSandwich === 'gameForcing')) return false;
  }
  if (ruleContext.partnerNaturalOneNt === true) {
    return matchesPartnerNaturalOneNt(evalContext, system);
  }
  if (ruleContext.partnerNaturalOneNtAfterSuitInterference === true) {
    return getPartnerOneNtSuitInterference(evalContext.dealer, evalContext.auction,
      system) !== null;
  }
  if (ruleContext.partnerNaturalTwoNtOverWeakTwo === true) {
    return matchesPartnerNaturalTwoNtOverWeakTwo(evalContext);
  }
  if (ruleContext.naturalOneNtOvercallerRebid === true) {
    const opening = getOpeningCallInfo(evalContext.dealer, evalContext.auction);
    if (opening === null || !/^1[CDHS]$/.test(opening.call)) return false;
    // Preserve direct diagnostics even when a quiet-auction refiner later fails.
    if (evalContext.stage === 'overcallerRebid') {
      return getDirectInterference(evalContext.dealer, evalContext.auction) === 'notrumpOvercall';
    }
    return evalContext.stage === 'sandwichOvercallerRebid' &&
      getSandwichInterference(evalContext, system) === 'ntOvercall' &&
      evalContext.auction.length === opening.index + 7 &&
      evalContext.auction[opening.index + 4] === 'Pass' &&
      evalContext.auction[opening.index + 6] === 'Pass';
  }
  if (ruleContext.stage !== evalContext.stage) {
    return false;
  }

  const interference = getDirectInterference(evalContext.dealer, evalContext.auction);
  // In competitive opener rebid auctions, require the rule to explicitly allow interference or
  // declare the interference condition it matches.
  if (evalContext.stage === 'openerRebid' && interference !== 'none' &&
      ruleContext.openerRebidAfterInterference !== true &&
      ruleContext.interference === undefined) {
    return false;
  }
  // When advancer makes a call other than Pass, rules declaring openerRebidAfterInterference
  // must also specify the applicable advancer call conditions.
  const advancerKind = evalContext.stage === 'openerRebid'
    ? getAdvancerCallKindForOpenerRebid(evalContext.dealer, evalContext.auction) : null;
  if (evalContext.stage === 'openerRebid' && interference !== 'none' &&
      ruleContext.openerRebidAfterInterference === true && advancerKind !== null &&
      advancerKind !== 'pass' && ruleContext.advancerCall === undefined) {
    return false;
  }
  if (ruleContext.interference !== undefined && ruleContext.interference !== interference) {
    return false;
  }

  const actualAuction = getRuleAuction(evalContext);
  const actualOpening = actualAuction[0];
  if (ruleContext.openerRebidCall !== undefined &&
      (evalContext.stage !== 'responderRebid' ||
       actualAuction[2] !== ruleContext.openerRebidCall)) {
    return false;
  }
  if (ruleContext.openerRepeatedOpeningSuitAtTwo === true &&
      (evalContext.stage !== 'responderRebid' || actualAuction.length !== 3 ||
       actualOpening === undefined || ! isContractBid(actualOpening) ||
       ! /^1[CDHS]$/.test(actualOpening) ||
       actualAuction[2] !== `2${actualOpening.substring(1)}`)) {
    return false;
  }
  if (ruleContext.openerRaiseResponderMajorTo !== undefined) {
    const originalResponse = getResponderCall(evalContext.dealer, evalContext.auction);
    const raise = actualAuction[2];
    if (evalContext.stage !== 'responderRebid' ||
        (originalResponse !== '1H' && originalResponse !== '1S') ||
        raise !== `${ruleContext.openerRaiseResponderMajorTo}${originalResponse.substring(1)}`) {
      return false;
    }
  }
  if (ruleContext.openerCalls !== undefined &&
      (actualOpening === undefined || ! ruleContext.openerCalls.includes(actualOpening))) {
    return false;
  }
  if (ruleContext.openerStrain !== undefined &&
      (actualOpening === undefined ||
       ! openerStrainMatches(ruleContext.openerStrain, actualOpening))) {
    return false;
  }
  if (ruleContext.openerLevel !== undefined) {
    if (actualOpening === undefined || ! isContractBid(actualOpening) ||
        Number(actualOpening.substring(0, 1)) !== ruleContext.openerLevel) {
      return false;
    }
  }

  if (ruleContext.auction !== undefined) {
    if (ruleContext.auction.length !== actualAuction.length) {
      return false;
    }

    for (let index = 0; index < ruleContext.auction.length; index += 1) {
      const ruleCall = ruleContext.auction[index];
      const actualCall = actualAuction[index];
      if (ruleCall === undefined || actualCall === undefined) {
        return false;
      }
      if (ruleCall !== actualCall) {
        return false;
      }
    }
  }

  if (ruleContext.responderCall !== undefined) {
    // responderCall describes responder's physical first action, including Pass.  The compact
    // partnership auction intentionally omits Passes, so use the physical-auction helper here
    // rather than assuming actualAuction[1] exists.
    const actualResponse = getResponderCall(evalContext.dealer, evalContext.auction);
    if (actualOpening === undefined || actualResponse === null ||
        ! responderCallMatches(ruleContext.responderCall, actualOpening, actualResponse, evalContext)) {
      return false;
    }
  }
  if (ruleContext.responderPreviouslyPassed !== undefined &&
      ruleContext.responderPreviouslyPassed !==
        responderPreviouslyPassed(evalContext.dealer, evalContext.auction)) {
    return false;
  }
  if (ruleContext.majorOneNtForcing !== undefined &&
      ruleContext.majorOneNtForcing !==
        isMajorOneNtForcing(evalContext.dealer, evalContext.auction, system)) {
    return false;
  }
  if (ruleContext.advancerCall !== undefined &&
      ! advancerCallMatches(ruleContext.advancerCall, evalContext)) {
    return false;
  }

  return true;
} //auctionContextRuleMatches()

/// Interpret opener's actual second call for subsequent sandwich decisions.
/// Each public interpretation uses a strictly shorter prefix, never a private hand.
export function getSandwichOpenerRebidKind (context: AuctionEvalContext,
    system: BiddingSystem): SandwichOpenerRebidKind | null {
  const index = getSandwichContinuationOpeningIndex(context, 5);
  return index === null ? null : getSandwichContinuationCallKind(context, system, index + 4);
}

/// Interpret advancer's actual second call at +6 or +7.
export function getSandwichAdvancerCallKind (context: AuctionEvalContext,
    system: BiddingSystem): SandwichAdvancerCallKind | null {
  const index = getSandwichContinuationOpeningIndex(context, 6);
  return index === null ? null : getSandwichContinuationCallKind(context, system, index + 5);
}

/// Interpret responder's actual second call at +7.
export function getSandwichResponderRebidKind (context: AuctionEvalContext,
    system: BiddingSystem): SandwichResponderRebidKind | null {
  const index = getSandwichContinuationOpeningIndex(context, 7);
  return index === null ? null : getSandwichContinuationCallKind(context, system, index + 6);
}

/// These classifications are meaningful only in the physical sandwich continuation.
function getSandwichContinuationOpeningIndex (context: AuctionEvalContext, minimumOffset: 5 | 6 | 7): number | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const offset = context.stage === 'sandwichAdvancing' ? 5 : context.stage === 'responderRebid' ? 6 :
    context.stage === 'sandwichOvercallerRebid' ? 7 : 0;
  if (opening === null || offset < minimumOffset || context.auction.length !== opening.index + offset ||
      context.auction[opening.index + 1] !== 'Pass' || context.auction[opening.index + 3] === 'Pass') return null;
  return opening.index;
}

// Repeated prior classifications share only the public auction/agreement snapshot.
const sandwichContinuationKinds = new WeakMap<AuctionEvalContext, {
  key: string; kinds: Map<number, SandwichOpenerRebidKind>;
}>();

function getSandwichContinuationCallKind (context: AuctionEvalContext, system: BiddingSystem,
    index: number): SandwichOpenerRebidKind | null {
  const call = context.auction[index];
  if (call === undefined) return null;
  if (call === 'Pass') return 'pass';
  const bid = parseSuitBid(call);
  if (bid === null) return 'other';
  const key = `${context.dealer}:${context.auction.join(',')}:${JSON.stringify(system)}`;
  let cached = sandwichContinuationKinds.get(context);
  if (cached === undefined || cached.key !== key) {
    cached = { key, kinds: new Map() };
    sandwichContinuationKinds.set(context, cached);
  }
  const previous = cached.kinds.get(index);
  if (previous !== undefined) return previous;
  const meaning = getCallPublicMeaning(call,
    makeAuctionPublicContext(context.dealer, context.auction.slice(0, index), system), system);
  const kind = meaning.status !== 'known' || !meaning.categories.includes('natural') ||
    meaning.categories.includes('conventional') ? 'other' :
    bid.strain === 'NT' ? 'naturalNotrump' : 'naturalSuit';
  cached.kinds.set(index, kind);
  return kind;
}

/// Classify the actual fourth-seat call by public auction facts, independent of hand eligibility.
/// Interpret responder's call against its strictly shorter prefix, so rule matching cannot
/// recurse into the same sandwich auction. Unsupported substantive calls are never none.
export function getSandwichInterference (context: AuctionEvalContext,
                                         system: BiddingSystem): SandwichInterference {
  const { dealer, auction } = context;
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null || ! /^1[CDHS]$/.test(opening.call) ||
      auction[opening.index + 1] !== 'Pass') return 'none';
  const response = auction[opening.index + 2];
  const action = auction[opening.index + 3];
  if (response === undefined || !isContractBid(response) || action === undefined ||
      action === 'Pass') return 'none';
  if (!isLegalCall(action, auction.slice(0, opening.index + 3))) return 'other';
  const info = getSandwichResponseInfo(context, system);
  if (info === null || !info.categories.includes('natural') ||
      info.categories.includes('conventional') || info.categories.includes('gameForcing')) return 'other';
  const { kind, opened, responded } = info;
  const twoLevelCompetition = kind === 'naturalOneLevelNewSuit' || kind === 'naturalOneNt';
  if (action === 'Double') return twoLevelCompetition || kind === 'naturalSimpleRaise'
    ? 'takeoutDouble' : 'other';
  if (action === '1NT') return kind === 'naturalOneLevelNewSuit' ? 'ntOvercall' : 'other';
  const bid = parseSuitBid(action);
  if (bid === null || bid.strain === 'NT' || bid.strain === opened.strain ||
      bid.strain === responded.strain || cheapestBidInStrainAfter(responded, bid.strain) !== action) return 'other';
  if (twoLevelCompetition) return bid.level <= 2 ? 'suitOvercall' : 'other';
  if (kind === 'naturalNonjumpTwoLevelNewSuit' || kind === 'naturalSimpleRaise') return bid.level <= 3 ? 'suitOvercall' : 'other';
  // Only selected natural invitations and weak single jump shifts permit these interventions.
  return (kind === 'naturalInvitation' && bid.level === 3 ||
    kind === 'naturalWeakJumpShift' && bid.level <= 3) ? 'suitOvercall' : 'other';
}

/// Interpret responder's actual first contract against its shorter physical auction prefix.
/// Return the kind and the public facts needed to distinguish natural invitations, weak
/// shifts and established forces. Unknown or ambiguous meanings do not enter a kind.
export function getSandwichResponseInfo (context: AuctionEvalContext, system: BiddingSystem) {
  const { dealer, auction } = context;
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null || !/^1[CDHS]$/.test(opening.call) ||
      auction[opening.index + 1] !== 'Pass') return null;
  const response = auction[opening.index + 2];
  if (response === undefined || !isContractBid(response)) return null;
  const prefix = auction.slice(0, opening.index + 2);
  const meaning = getCallPublicMeaning(response, makeAuctionPublicContext(dealer, prefix, system), system);
  if (meaning.status !== 'known') return null;
  const opened = parseSuitBid(opening.call)!;
  const responded = parseSuitBid(response)!;
  const jump = responseJump(opening.call, response);
  const newSuit = responded.strain !== 'NT' && responded.strain !== opened.strain;
  const natural = meaning.categories.includes('natural') && !meaning.categories.includes('conventional');
  let kind: SandwichResponseKind = 'otherResponse';
  if (natural) {
    if (newSuit && responded.level === 1 && jump === 0) kind = 'naturalOneLevelNewSuit';
    else if (newSuit && responded.level === 2 && jump === 0) kind = 'naturalNonjumpTwoLevelNewSuit';
    else if (response === '1NT') kind = 'naturalOneNt';
    else if (responded.strain === opened.strain && responded.level === 2) kind = 'naturalSimpleRaise';
    else if (meaning.categories.includes('invitational') &&
        (responded.strain === opened.strain && responded.level === 3 ||
         response === '2NT' && (opened.strain === 'C' || opened.strain === 'D'))) kind = 'naturalInvitation';
    else if (newSuit && jump === 1 && meaning.categories.includes('signoff')) kind = 'naturalWeakJumpShift';
    else if (meaning.categories.includes('signoff') && (response === '3NT' ||
        responded.level === 4 && responded.strain === opened.strain &&
        (opened.strain === 'H' || opened.strain === 'S'))) kind = 'naturalGamePlacement';
  }
  if (kind === 'otherResponse' && meaning.categories.includes('gameForcing')) kind = 'higherGameForcingResponse';
  return { kind, categories: meaning.categories, opened, responded, jump, newSuit };
}

/// Shared ordinary natural 1NT calls require an actual opposing Pass after partner’s bid.
/// The sandwich branch additionally checks the reviewed public meaning of the intervention.
function matchesPartnerNaturalOneNt (context: AuctionEvalContext, system: BiddingSystem): boolean {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null) {
    return false;
  }
  if (context.stage === 'responding') {
    return opening.call === '1NT' &&
      context.auction.length === opening.index + 2 &&
      context.auction[opening.index + 1] === 'Pass';
  }
  if (context.stage === 'sandwichAdvancing') {
    return context.auction.length === opening.index + 5 &&
      context.auction[opening.index + 4] === 'Pass' &&
      getSandwichInterference(context, system) === 'ntOvercall';
  }
  if (context.stage !== 'advancing' || context.auction.length !== opening.index + 3) {
    return false;
  }
  const openerBid = getStrainFromSuitBid(opening.call);
  return opening.call.startsWith('1') && openerBid !== 'NT' &&
    context.auction[opening.index + 1] === '1NT' &&
    context.auction[opening.index + 2] === 'Pass';
}

/// matchesPartnerNaturalTwoNtOverWeakTwo identifies the compact systems-on context after a
/// natural 2NT overcall of an opposing weak 2D/2H/2S opening and responder's Pass.
function matchesPartnerNaturalTwoNtOverWeakTwo (context: AuctionEvalContext): boolean {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  return context.stage === 'advancing' && opening !== null &&
    ['2D', '2H', '2S'].includes(opening.call) &&
    context.auction.length === opening.index + 3 &&
    context.auction[opening.index + 1] === '2NT' &&
    context.auction[opening.index + 2] === 'Pass';
}

function responderCallMatches (constraint: ResponderCallContext, openingCall: Call,
                               responseCall: Call, context: AuctionEvalContext): boolean {
  if (! isContractBid(openingCall)) {
    return false;
  }
  if (responseCall === 'Pass') {
    return constraint.kind === 'pass' && constraint.level === undefined &&
      constraint.jump === undefined && constraint.opponentSuit === undefined;
  }
  if (responseCall === 'Double' || responseCall === 'Redouble') {
    const kind = responseCall === 'Double' ? 'double' : 'redouble';
    return (constraint.kind === undefined || constraint.kind === kind) &&
      constraint.level === undefined && constraint.jump === undefined &&
      constraint.opponentSuit === undefined;
  }
  if (! isContractBid(responseCall)) {
    return false;
  }

  const openingStrain = getStrainFromSuitBid(openingCall);
  const responseStrain = getStrainFromSuitBid(responseCall);
  const responseLevel = Number(responseCall.substring(0, 1));
  const kind = responseStrain === 'NT' ? 'notrump'
    : responseStrain === openingStrain ? 'raise' : 'newSuit';

  if (constraint.kind !== undefined && constraint.kind !== kind) {
    return false;
  }
  if (constraint.strain !== undefined) {
    if (constraint.strain === 'major' && responseStrain !== 'H' && responseStrain !== 'S') {
      return false;
    }
    if (constraint.strain === 'minor' && responseStrain !== 'C' && responseStrain !== 'D') {
      return false;
    }
    if (constraint.strain !== 'major' && constraint.strain !== 'minor' &&
        constraint.strain !== responseStrain) {
      return false;
    }
  }
  if (constraint.level !== undefined && constraint.level !== responseLevel) {
    return false;
  }
  if (constraint.jump !== undefined &&
      constraint.jump !== responseJump(openingCall, responseCall)) {
    return false;
  }
  if (constraint.opponentSuit !== undefined) {
    const opening = getOpeningCallInfo(context.dealer, context.auction);
    const opponentCall = opening === null ? undefined : context.auction[opening.index + 1];
    const opponentBid = opponentCall === undefined ? null : parseSuitBid(opponentCall);
    const matchesOpponentSuit = opponentBid !== null && opponentBid.strain !== 'NT' &&
      responseStrain === opponentBid.strain;
    if (constraint.opponentSuit !== matchesOpponentSuit) {
      return false;
    }
  }
  return true;
}

function advancerCallMatches (constraint: AdvancerCallContext,
                              context: AuctionEvalContext): boolean {
  const kind = getAdvancerCallKindForOpenerRebid(context.dealer, context.auction);
  if (kind === null) return false;
  if (constraint.kind !== undefined) {
    const kinds = Array.isArray(constraint.kind) ? constraint.kind : [constraint.kind];
    if (! kinds.includes(kind)) return false;
  }
  if (constraint.level !== undefined) {
    const opening = getOpeningCallInfo(context.dealer, context.auction);
    const advanceCall = opening === null ? undefined : context.auction[opening.index + 3];
    const advance = advanceCall === undefined ? null : parseSuitBid(advanceCall);
    if (advance === null || advance.level !== constraint.level) return false;
  }
  return true;
}

/// getRuleAuction derives the compact uncontested partnership auction from the authoritative physical auction.
/// Opponent passes stay in context.auction; an AuctionContext.auction declaration matches this compact sequence literally.
///
function getRuleAuction (context: AuctionEvalContext): Call[] {
  if (context.stage === 'opening') {
    return [];
  }
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null) {
    return [];
  }
  return getOpeningPartnershipCalls(context.dealer, context.auction, opening.seat);
}

function openerStrainMatches(openerStrain: AuctionContext['openerStrain'], call: Call): boolean {
  if (openerStrain === undefined) {
    return false;
  }

  if (isContractBid(call) !== true) {
    return false;
  }

  const callSuit = getStrainFromSuitBid(call);

  if (openerStrain === 'suit') {
    return callSuit !== 'NT';
  }

  if (openerStrain === 'major') {
    return callSuit === 'H' || callSuit === 'S';
  }

  if (openerStrain === 'minor') {
    return callSuit === 'C' || callSuit === 'D';
  }

  return callSuit === openerStrain;
}
