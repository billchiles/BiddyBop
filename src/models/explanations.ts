/// Student-facing call explanations grounded in evidence produced by the bidding rules.
/// The qualification and selection decisions remain in their existing rule functions.

import { STRAIN_ORDER, type CallEvidence, type BidRule, type BidStage, type Call } from './bidding-types';
import { getApplicableCandidateCalls, type BidEvalResult, type BiddingTurnStatus,
         type CandidateCallMatch, type OutstandingForce, type RuleEvalResult } from './biddingEvaluation';
import type { HandFacts, Seat } from './cards';

///
//// Call feedback assembly
///
/// Bidding rules decide qualification and record the facts. These pure functions
/// assemble the student-facing feedback, while React handles display and input.

const EXPLANATION_HEADING_MARKER = '------------';

/// Keep heading construction and recognition coordinated for feedback routing and scrolling.
export function formatExplanationHeading (heading: string): string {
  return `${EXPLANATION_HEADING_MARKER} ${heading} ${EXPLANATION_HEADING_MARKER}`;
}

export function isExplanationHeading (line: string): boolean {
  return line.startsWith(`${EXPLANATION_HEADING_MARKER} `);
}

export interface BidExplanationRequest {
  title: string;
  call: Call;
  status: BiddingTurnStatus;
  result: BidEvalResult | null;
  handFacts: HandFacts;
  auctionLength: number;
  previewLines: string[];
  seatLabel: string;
  recordedUnjudged: boolean;
}

/// All failed-call reasons are collected exactly once per evaluated user call.
/// The same collection decides feedback routing, wording and boundary guidance.
export function getBidExplanationLines(request: BidExplanationRequest): string[] {
  const { title, call, status, result, handFacts, auctionLength,
    previewLines, seatLabel, recordedUnjudged } = request;
  const stage = 'stage' in status ? status.stage : null;
  const reasons = result === null || result.userCallMatchingRules.length > 0
    ? [] : collectBidFailureLines(result, handFacts, stage);
  // Preserve specific explanations and judgment boundaries. Only supplement otherwise generic
  // feedback on a supported turn with the reviewed natural game-forcing Pass assessment.
  if (reasons.length === 0 && status.kind === 'supported' && stage !== 'responderRebid' &&
      result !== null && result.forceViolatedByPass?.kind === 'gameForce') {
    reasons.push("Partner's natural bid establishes a game force. Pass does not satisfy that obligation.");
  }
  if (result !== null && (status.kind === 'supported' || reasons.length > 0)) {
    return buildEvaluatedExplanationLines(title, result, handFacts, auctionLength, status, reasons);
  }
  if (previewLines.some(isExplanationHeading)) {
    return [...previewLines, recordedUnjudged
      ? `${seatLabel} entered ${call}, as recorded for this practice auction.`
      : `${seatLabel} entered ${call}. The app did not judge whether this was the best call.`];
  }
  return buildUnjudgedCallExplanation(title, call, status);
}

/// The same hand-specific explanation is used for a student's supported call
/// and a substituted recorded call within a practice deal.
export function getMatchedCallExplanationLines(result: BidEvalResult, rule: BidRule,
    handFacts: HandFacts, auctionLength: number): string[] {
  const lines: string[] = [];
  appendMatchedCallExplanation(lines, result, rule, handFacts, auctionLength);
  return lines;
}

/// Avoid repeating evidence for the same call and rule, or general guidance for the same rule.
export function getRecordedCallExplanationLines(enteredResult: BidEvalResult | null,
    recordedResult: BidEvalResult | null, status: BiddingTurnStatus,
    handFacts: HandFacts, auctionLength: number): string[] {
  const matched = recordedResult?.userCallMatchingRules ?? [];
  if (recordedResult !== null && matched.length > 0) {
    const explained = enteredResult === null || status.kind !== 'supported' ? [] :
      enteredResult.userCallMatchingRules.length > 0
        ? getApplicableCandidateCalls(enteredResult).filter((item) => item.call === enteredResult.normalizedCall)
        : getTopPriorityComparisonCandidates(enteredResult);
    const lines = ['Reason for the recorded call:'];
    for (const rule of matched) {
      if (explained.some((item) => item.rule.id === rule.id && item.call === recordedResult.normalizedCall)) continue;
      const includeRuleExplanation = !explained.some((item) => item.rule.id === rule.id);
      const candidate = getApplicableCandidateCalls(recordedResult).find((item) =>
        item.rule.id === rule.id && item.call === recordedResult.normalizedCall);
      appendMatchedCallExplanation(lines, recordedResult, rule, handFacts, auctionLength,
        includeRuleExplanation, includeRuleExplanation ? undefined : candidate);
    }
    return lines.length === 1 ? ['The recorded call was already explained above.'] : lines;
  }
  if (recordedResult !== null && status.kind === 'supported') {
    return ['This recorded continuation is not supported by an applicable rule ' +
      'under the current bidding configuration.'];
  }
  return ['The app does not evaluate the recorded call in this bidding context.'];
}

/// Rule meaning and guidance are also used when previewing an unjudged turn.
export function getRuleExplanationLines(rule: BidRule, handFacts?: HandFacts,
    auctionLength?: number): string[] {
  const lines: string[] = [];
  appendRuleExplanation(lines, rule, handFacts, auctionLength);
  return lines;
}



/// Explain only a call that passed its individual requirements and was then removed
/// by an actual response-selection decision. Verify the preferred call still qualifies.
export function getResponseSelectionFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const supported = getApplicableCandidateCalls(result);
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies &&
      item.callEvidence?.responseSelection !== undefined);
    const selection = candidate?.callEvidence?.responseSelection;
    if (selection === undefined) continue;
    const preferredCalls = selection.reason === 'suitBeforeNaturalNt'
      ? selection.preferredCalls : [selection.preferredCall];
    if (!preferredCalls.every((call) => supported.some((item) => item.call === call))) continue;
    const id = `[${diagnostic.rule.id}]`;
    const preferredRule = selection.reason === 'suitBeforeNaturalNt' ? undefined :
      supported.find((item) => item.call === selection.preferredCall)?.rule;
    switch (selection.reason) {
      case 'staymanOverJacoby':
        return [`Your Jacoby transfer has enough cards in its major, but with five cards in ` +
          `one major and four in the other, ${selection.preferredCall} Stayman explores both ` +
          `major-suit fits first ${id}.`];
      case 'fiveFiveTransferOrder':
        return [`With at least five cards in each major, ${selection.preferredCall} is the ` +
          `first transfer selected for this strength; it preserves the appropriate ` +
          `invitational or game-forcing continuation ${id}.`];
      case 'majorSlamOverJacoby':
        return [`Your ordinary Jacoby transfer meets its suit requirement, but ` +
          `${selection.preferredCall} directly describes a strong, long-major hand with ` +
          `slam interest under the selected agreement ${id}.`];
      case 'majorGameOverJacoby':
        return [`Your Jacoby transfer meets its suit requirement, but ` +
          `${selection.preferredCall} is the selected direct route to major game with this ` +
          `hand, ${preferredRule?.agreement?.setting === 'texasTransfers' &&
            preferredRule.agreement.value === true ? 'using Texas' : 'bidding game naturally'} ${id}.`];
      case 'suitBeforeNaturalNt':
        return [`${selection.preferredCalls.join(' or ')} ${selection.preferredCalls.length === 1 ?
          'is a qualifying suit response that takes' :
          'are qualifying suit responses that take'} precedence over direct ` +
          `${result.normalizedCall} in this auction ${id}.`];
    }
  }
  return [];
}

/// A preferred response should explain why a genuinely qualifying alternative was set
/// aside. The evaluator, not this explanation, records the selection decision.
export function getResponseSelectionSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!result.userCallMatchingRules.some((item) => item.id === rule.id) ||
      result.normalizedCall === null) return [];
  const selection = result.ruleDiagnostics.flatMap(({ candidates }) => candidates)
    .find((candidate) => {
      const choice = candidate.callEvidence?.responseSelection;
      return candidate.ruleApplies === false && choice !== undefined &&
        (choice.reason === 'fiveFiveTransferOrder' || choice.reason === 'staymanOverJacoby') &&
        choice.preferredCall === result.normalizedCall;
    })?.callEvidence?.responseSelection;
  if (selection === undefined) return [];
  if (selection.reason === 'staymanOverJacoby') {
    return [`With five cards in one major and four in the other, Stayman explores both ` +
      `major-suit fits before a transfer commits to one major [${rule.id}].`];
  }
  const continuation = result.normalizedCall === '2D'
    ? 'After partner completes the heart transfer, 2S can invite game.'
    : result.normalizedCall === '2H'
      ? 'After partner completes the spade transfer, 3H is game forcing.'
      : result.normalizedCall === '3D'
        ? 'After partner completes the heart transfer, 3S shows the second major below 3NT.'
        : null;
  if (continuation === null) return [];
  return [`With at least five cards in each major, start with ${result.normalizedCall} ` +
    `to preserve the appropriate second-suit continuation. ${continuation} [${rule.id}].`];
}

/// A conventional response imposes an obligation only when the actual current
/// auction has a qualifying continuation for that conventional treatment.
export function getConventionalForcingPassFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  const qualified = getApplicableCandidateCalls(result);
  const find = (ids: string[]): CandidateCallMatch | undefined =>
    qualified.find((item) => ids.includes(item.rule.id));
  // These exact IDs select the initial conventional replies, not later continuations
  // using the same agreement.  Coordinate with the declarations in opener-rebidding-rules.ts.
  const stayman = find([
    'opener-rebid-deny-major-after-nt-stayman',
    'opener-rebid-show-hearts-after-nt-stayman',
    'opener-rebid-show-spades-after-nt-stayman',
  ]);
  if (stayman !== undefined) {
    return [`Responder's Stayman inquiry is forcing; opener must show or deny a ` +
      `four-card major. ${stayman.call} is supported with this hand ` +
      `[${stayman.rule.id}].`];
  }
  const transfer = find([
    'opener-rebid-complete-jacoby-after-nt',
    'opener-rebid-complete-texas-after-nt',
  ]);
  const convention = transfer === undefined ? null : notrumpTransferConvention(transfer.rule);
  if (transfer !== undefined && convention !== null) {
    return [`Responder's ${convention} ` +
      `transfer is forcing; opener must complete it with ${transfer.call} rather than Pass ` +
      `[${transfer.rule.id}].`];
  }
  // The exact waiting-response ID selects the specific 2C treatment in responding-rules.ts.
  const strongTwoC = find(['respond-to-2c-w/-2d-waiting']);
  if (strongTwoC !== undefined) {
    return [`The strong artificial 2C opening requires a response. ${strongTwoC.call} ` +
      `is an available waiting bid; Pass does not answer opener's force ` +
      `[${strongTwoC.rule.id}].`];
  }
  return [];
}


function collectBidFailureLines(result: BidEvalResult, handFacts: HandFacts,
    stage: BidStage | null): string[] {
  const ntInvitation = getOpenerNtInvitationFailureLines(result);
  if (ntInvitation.length > 0) return ntInvitation;
  const ntGame = getOpenerNaturalOneNtGameFailureLines(result);
  if (ntGame.length > 0) return ntGame;
  const minorPlacement = getMinorRaisePlacementFailureLines(result);
  if (minorPlacement.length > 0) return minorPlacement;
  // Natural opener rebid descriptions may apply in both uncontested and competitive auctions.
  // A rejected call must not inherit forcing, signoff, or invitation guidance from the
  // uncontested auction when interference has changed that guidance.
  if (result.ruleDiagnostics.some(({ rule, candidates }) =>
      candidates.some((candidate) => candidate.callEvidence?.openerSandwichContinuation !== undefined) ||
      (rule.auctionContext?.stage === 'openerRebid' &&
       rule.auctionContext.sandwichResponseKind !== undefined &&
       rule.auctionContext.sandwichResponseKind !== 'naturalOneLevelNewSuit' &&
       rule.auctionContext.sandwichInterference !== 'none' &&
       rule.kind === 'scopeBoundary'))) {
    return getOpenerSandwichContinuationFailureLines(result);
  }
  return [
    ...getOpeningRequirementFailureLines(result),
    ...getOpeningSelectionFailureLines(result),
    ...getPreemptOpeningFailureLines(result),
    ...getTakeoutDoubleFailureLines(result),
    ...getBalancingDoubleFailureLines(result),
    ...getBalancingCallFailureLines(result),
    ...getNaturalOvercallFailureLines(result),
    ...getNaturalOneNtDefensePassFailureLines(result),
    ...getCompetitiveOvercallPassExplanationLines(result),
    ...getWeakTwoOvercallFailureLines(result),
    ...getDontInitialFailureLines(result),
    ...getJumpOvercallFailureLines(result),
    ...getMinorResponseFailureLines(result),
    ...getMajorSupportFailureLines(result),
    ...getMajorNoSupportFailureLines(result),
    ...getMajorDirectThreeNtFailureLines(result),
    ...getResponderJumpShiftFailureLines(result),
    ...getCompetitiveResponseFailureLines(result),
    ...getWeakTwoResponseFailureLines(result),
    ...getThreeLevelPreemptResponseFailureLines(result),
    ...getJumpResponseFailureLines(result),
    ...getNaturalAdvanceFailureLines(result),
    ...getNaturalOneNtAdvanceFailureLines(result),
    ...getTakeoutAdvanceFailureLines(result),
    ...getNotrumpPartnerResponseFailureLines(result),
    ...getResponseSelectionFailureLines(result),
    ...getConventionalForcingPassFailureLines(result),
    ...getStrongTwoCResponseFailureLines(result),
    ...getDontAdvanceFailureLines(result),
    ...getJumpAdvanceFailureLines(result),
    ...getCompetitiveRaiseAdvanceFailureLines(result),
    ...getCompetitiveNaturalAdvanceFailureLines(result),
    ...getNegativeDoubleAdvanceFailureLines(result),
    ...getNaturalSuitOvercallerRebidFailureLines(result),
    ...getSandwichOvercallerRebidFailureLines(result),
    ...getOvercallerForcingAdvancePassFailureLines(result),
    ...getContestedSuitOvercallerRebidFailureLines(result),
    ...getTakeoutDoublerRebidFailureLines(result),
    ...getOneNtOvercallerRebidFailureLines(result),
    ...getOvercallerConventionFailureLines(result),
    ...getWeakTwoDefenseRebidFailureLines(result),
    ...getDefensiveNtProtectionFailureLines(result),
    ...getOpenerWeakTwoInquiryRebidFailureLines(result),
    ...getOpenerForcingRebidPassFailureLines(result),
    ...getOpenerOneNtRebidFailureLines(result),
    ...getOpenerOneLevelNewSuitRebidFailureLines(result),
    ...getOpenerTwoLevelNewSuitRebidFailureLines(result),
    ...getNaturalResponderRebidFailureLines(result),
    ...getResponderForcingPassFailureLines(result, stage),
    ...getConventionalResponderRebidFailureLines(result),
    ...getResponderSimpleRaiseFailureLines(result, handFacts),
    ...getOpenerRaiseRebidFailureLines(result, handFacts),
    ...getOpenerConventionalRebidFailureLines(result),
    ...getOpenerGameResponseRebidFailureLines(result),
    ...getOpenerNegativeDoubleRebidFailureLines(result, handFacts),
    ...getOpenerForcingCompetitionRebidFailureLines(result),
    ...getOpenerOneNtInterferenceFailureLines(result),
    ...getOpenerJumpOvercallRebidFailureLines(result),
    ...getOpenerArtificialSupportRebidFailureLines(result, handFacts),
    ...getOpenerCompetitiveNaturalNtRebidFailureLines(result, handFacts),
    ...getOpenerWeakCompetitiveRebidFailureLines(result, handFacts),
    ...getOpenerThreeLevelGameForceRebidFailureLines(result),
  ];
}

function buildEvaluatedExplanationLines(title: string, result: BidEvalResult,
    handFacts: HandFacts, auctionLength: number, status: BiddingTurnStatus,
    reasons: string[]): string[] {
  const lines: string[] = [title];
  const candidates = getApplicableCandidateCalls(result);
  const scopeBoundary = result.applicableRules.find((rule) => rule.kind === 'scopeBoundary');
  if (scopeBoundary !== undefined && candidates.length === 0 && reasons.length === 0) {
    lines.push('Choosing a bid here requires additional judgment.');
    if (status.kind === 'scopeBoundary') lines.push(...getScopeBoundaryExplanationLines(status));
    else appendRuleExplanation(lines, scopeBoundary);
    lines.push('  The app cannot reliably recommend a particular bid here.');
  } else if (result.userCallMatchingRules.length === 0) {
    if (reasons.length > 0) {
      const selectedAlternative = result.ruleDiagnostics.some((diagnostic) =>
        diagnostic.candidates.some((candidate) =>
          candidate.call === result.normalizedCall &&
          candidate.callEvidence?.responseSelection !== undefined));
      lines.push(selectedAlternative
        ? 'Why another response takes precedence under the selected agreements:'
        : failureHeading(status, result.normalizedCall ?? 'Pass'));
      lines.push(...reasons);
    } else {
      lines.push('This call does not match a recommendation for this hand and auction. ' +
        'It is not necessarily a wrong bridge call.');
    }
    const comparisonCandidates = getTopPriorityComparisonCandidates(result);
    if (comparisonCandidates.length > 0) {
      lines.push('');
      lines.push(comparisonCandidates.length === 1
        ? 'Supported bidding guidance for comparison:'
        : 'Equally ranked supported bidding guidance for comparison (no preference implied by order):');
      appendComparisonExplanations(lines, result, comparisonCandidates, handFacts, auctionLength);
    } else if (reasons.length > 0 && scopeBoundary === undefined) {
      // These exact IDs identify the shared weak responder Pass treatments, for which a failed
      // requirement does not necessarily make Pass wrong after competition.  Coordinate the
      // treatment identities with their declarations in responding-rules.ts.
      const weakPass = result.normalizedCall === 'Pass' && result.ruleDiagnostics.some(
        ({ rule }) => rule.id === 'respond-to-minor-w/-pass-0-5' ||
          rule.id === 'respond-to-major-w/-pass-0-5' ||
          rule.id === 'respond-to-major-w/-support-pass-0-5');
      lines.push(weakPass
        ? 'The failed weak-Pass requirement does not establish a better bid. Pass may still ' +
          'be reasonable after competition; this auction requires further judgment.'
        : 'The failed requirement does not establish a better call; ' +
          'the app has no qualifying recommendation for this hand and auction.');
    }
  } else {
    lines.push('Why this call fits:');
    for (const rule of result.userCallMatchingRules) {
      appendMatchedCallExplanation(lines, result, rule, handFacts, auctionLength);
    }
  }
  // A failed, *tested* call is specific evidence; the scope boundary is separate.
  if (scopeBoundary !== undefined && candidates.length === 0 && reasons.length > 0) {
    lines.push('');
    lines.push('Additional auction guidance:');
    if (status.kind === 'scopeBoundary') lines.push(...getScopeBoundaryExplanationLines(status));
    else appendRuleExplanation(lines, scopeBoundary);
    lines.push('  This explanation does not recommend Pass.');
  }
  // Rule guidance already ends with a blank line; don't add a second one.
  if (lines[lines.length - 1] !== '') lines.push('');
  lines.push('Calls supported for this hand:');
  if (candidates.length === 0) {
    lines.push('- none');
  } else {
    for (const candidate of candidates) {
      lines.push(`- ${candidate.call}: ${candidateTitle(candidate)} [${candidate.rule.id}]`);
    }
    const tiedAlternatives = candidates.some((candidate, index) =>
      candidates.slice(index + 1).some((other) =>
        candidate.call !== other.call &&
        (candidate.rule.priority?.rank ?? 0) === (other.rule.priority?.rank ?? 0)));
    if (tiedAlternatives) {
      lines.push('Calls with the same priority, including unranked alternatives, are not ' +
        'listed in preference order. Choosing between them may require judgment.');
    }
  }
  return lines;
}

/// Both the preview and the recorded unjudged call use the evaluated boundary evidence.
export function getScopeBoundaryExplanationLines (
    status: Extract<BiddingTurnStatus, { kind: 'scopeBoundary' }>): string[] {
  const lines: string[] = [];
  const evidence = status.naturalResponderRebid;
  const range = evidence?.minimumNtStrength;
  if (evidence !== undefined && range !== undefined) {
    lines.push(`Your ${evidence.hcp} HCP opposite opener's ${range.openerMin}–${range.openerMax} HCP ` +
      `give the partnership ${range.combinedMin}–${range.combinedMax} HCP.  Slam may be worth investigating.`);
  }
  appendRuleExplanation(lines, status.rule);
  return lines;
}

/// Explain the already evaluated alternative without changing the student's result or auction.
function appendComparisonExplanations(lines: string[], result: BidEvalResult,
    candidates: CandidateCallMatch[], handFacts: HandFacts, auctionLength: number): void {
  const explainedRuleIds = new Set<string>();
  const applicable = getApplicableCandidateCalls(result);
  for (const candidate of candidates) {
    const comparisonResult: BidEvalResult = {
      ...result,
      normalizedCall: candidate.call,
      userCallMatchingRules: applicable.filter((item) => item.call === candidate.call).map((item) => item.rule),
      forceViolatedByPass: null,
    };
    if (lines[lines.length - 1] !== '' && explainedRuleIds.size > 0) lines.push('');
    appendMatchedCallExplanation(lines, comparisonResult, candidate.rule, handFacts, auctionLength,
      !explainedRuleIds.has(candidate.rule.id), candidate);
    explainedRuleIds.add(candidate.rule.id);
  }
}

/// Keep each distinct qualifying call and rule at the highest supported priority.
/// Equal-ranked candidates do not acquire a preference from their display order.
function getTopPriorityComparisonCandidates(result: BidEvalResult): CandidateCallMatch[] {
  const candidates = getApplicableCandidateCalls(result);
  if (candidates.length === 0) return [];
  const highestRank = Math.max(...candidates.map((item) => item.rule.priority?.rank ?? 0));
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = `${candidate.call}:${candidate.rule.id}`;
    if ((candidate.rule.priority?.rank ?? 0) !== highestRank || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function failureHeading(status: BiddingTurnStatus, call: Call): string {
  if (call === 'Double') return 'Why this Double does not meet the selected requirements:';
  const stage = status.kind === 'supported' || status.kind === 'scopeBoundary' ||
    status.kind === 'noApplicableRule' ? status.stage : null;
  switch (stage) {
    case 'opening': return 'Why this opening does not meet the selected requirements:';
    case 'responding': return 'Why this response does not meet the selected requirements:';
    case 'sandwichOvercalling':
    case 'overcalling': return call === 'Pass' ? 'Why Pass is not recommended for this hand:' :
      'Why this overcall does not meet the selected requirements:';
    case 'balancing': return 'Why this balancing call does not meet the selected requirements:';
    case 'sandwichAdvancing':
    case 'advancing': return 'Why this advance does not meet the selected requirements:';
    case 'openerRebid': return 'Why this opener rebid does not meet the selected requirements:';
    case 'responderRebid': return 'Why this responder rebid does not meet the selected requirements:';
    case 'sandwichOvercallerRebid':
    case 'overcallerRebid': return 'Why this overcaller rebid does not meet the selected requirements:';
    case null: return 'Why this call does not meet the selected requirements:';
  }
}

function buildUnjudgedCallExplanation(title: string, call: Call,
                                      status: BiddingTurnStatus): string[] {
  const lines = [title];
  switch (status.kind) {
    case 'scopeBoundary':
      lines.push(`The app cannot judge ${call} at this auction-specific decision boundary.`);
      lines.push(...getScopeBoundaryExplanationLines(status));
      lines.push('This explanation does not recommend Pass or another particular call.');
      break;
    case 'noApplicableRule':
      lines.push(status.hasAuctionTreatment
        ? 'The app has no bidding rule that identifies an appropriate call for your hand. ' +
          'This is a limitation of the bidding guidance, not an indication that you should Pass.'
        : 'The app does not teach bids in this auction context. Your call was not judged. ' +
          'The absence of a rule does not recommend Pass or another call.');
      break;
    case 'noModeledStage':
      lines.push(`No bidding guidance for this turn. The app did not judge ${call}. ` +
        'A later turn may still have guidance.');
      break;
    case 'auctionComplete':
      lines.push('The bridge auction is complete; no further calls are evaluated.');
      break;
    case 'supported':
      lines.push(`The app did not evaluate ${call} at this turn.`);
      break;
  }
  return lines;
}

/// Attribute an outstanding force to the partnership that made it. A next-seat
/// prompt may appear while the opponents are deciding their own call.
/// This is advisory feedback, not a new eligibility or forcing test.
export function getOutstandingForceGuidance(
    force: OutstandingForce, nextSeat: Seat): string[] {
  const northSouth = force.forcingSeat === 'N' || force.forcingSeat === 'S';
  const nextIsNorthSouth = nextSeat === 'N' || nextSeat === 'S';
  const partnership = northSouth ? 'North–South' : 'East–West';
  const nextName = nextSeat === 'N' ? 'North' : nextSeat === 'E' ? 'East' :
    nextSeat === 'S' ? 'South' : 'West';
  const attribution = nextIsNorthSouth === northSouth
    ? `${partnership} has an outstanding forcing obligation:`
    : `${partnership} has an outstanding forcing obligation; it does not ` +
      `require ${nextName} to bid:`;
  if (force.lastStage === 'balancing') {
    return ['', attribution, 'The balancing Double asks partner to act after the opponents ' +
      'have had their opportunity. Partner normally selects an unbid suit; ' +
      'passing for penalties requires exceptional defensive values. ' +
      'The app does not teach the later continuation.'];
  }
  if (force.lastStage === 'sandwichOvercalling' && force.kind === 'oneRoundForce') {
    return ['', attribution, 'The sandwich takeout Double asks partner to choose an unbid ' +
      'suit if the opponents Pass. Leaving the Double in for penalties requires exceptional ' +
      'defensive judgment; the app does not teach that decision.'];
  }
  if (force.kind === 'gameForce') {
    return ['', attribution, 'A game-forcing call commits that partnership to continue toward ' +
      'game, absent substantive opposing interference. The app does not teach every later ' +
      'continuation; a practice exercise ending does not cancel the game force.'];
  }
  if (force.lastStage === 'responding' || force.lastStage === 'responderRebid') {
    return ['', attribution, "Opener's next rebid (if the opponents Pass):",
      "Responder's call is forcing for one round. Opener must bid again. " +
      'The app does not teach every subsequent call.'];
  }
  const bidder = force.lastStage === 'opening' || force.lastStage === 'openerRebid'
    ? 'Opener' : (force.lastStage === 'advancing' || force.lastStage === 'sandwichAdvancing') ? 'Advancer' : 'Overcaller';
  return ['', attribution, `${bidder}'s call is forcing for one round. Partner must act if the ` +
    'opponents do not interfere. The app does not teach every subsequent call.'];
}

function appendMatchedCallExplanation(lines: string[], result: BidEvalResult, rule: BidRule,
                                      handFacts: HandFacts, auctionLength: number,
                                      includeRuleExplanation = true,
                                      introducedCandidate?: CandidateCallMatch): void {
  const candidate = result.ruleDiagnostics.find((item) => item.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  const evidenceLines: string[] = [];
  appendMatchedCallEvidence(evidenceLines, result, rule, handFacts, candidate);
  // A comparison needs an identifiable call even when its evidence is generic or absent.
  // Do not restore a redundant title for ordinary successful-call feedback.
  if (introducedCandidate !== undefined) {
    lines.push(evidenceLines.length === 0
      ? `${introducedCandidate.call}: ${candidateTitle(introducedCandidate)} [${rule.id}]`
      : `${introducedCandidate.call}:`);
  }
  lines.push(...evidenceLines);
  if (includeRuleExplanation) {
    const hasRuleId = (introducedCandidate !== undefined && evidenceLines.length === 0) ||
      evidenceLines.some((line) => line.includes(`[${rule.id}]`));
    const naturalRebid = candidate?.callEvidence?.naturalResponderRebid;
    const guidanceRule = naturalRebid?.sandwichCall !== undefined &&
      naturalRebid.kind === 'majorOneNt' && naturalRebid.decision === 'passSecond'
      ? { ...rule, guidance: ['After the opponent’s intervention, opener is not obligated to rebid solely because of a ' +
        'forcing 1NT response.  This reviewed natural second suit promises four cards.'] } : rule;
    appendRuleExplanation(lines, guidanceRule, handFacts, auctionLength, !hasRuleId,
      candidate?.callEvidence);
  }
}

/// The same stored hand evidence explains an entered call, comparison, or practice continuation.
function appendMatchedCallEvidence(lines: string[], result: BidEvalResult, rule: BidRule,
    handFacts: HandFacts, competitiveOpener: CandidateCallMatch | undefined): void {
  if (competitiveOpener?.callEvidence?.openerNtInvitation !== undefined) {
    lines.push(...getOpenerNtInvitationLines(competitiveOpener));
    return;
  }
  if (competitiveOpener?.rule.kind === 'openerRebid' && competitiveOpener.callEvidence?.ntProtection !== undefined) {
    lines.push(...getOpenerNaturalOneNtGameLines(competitiveOpener));
    return;
  }
  if (competitiveOpener?.callEvidence?.minorRaisePlacement !== undefined) {
    lines.push(...getMinorRaisePlacementLines(competitiveOpener));
    return;
  }
  if (competitiveOpener?.callEvidence?.openerSandwichContinuation !== undefined) {
    lines.push(...getOpenerSandwichContinuationLines(competitiveOpener));
    return;
  }
  const handEvidence = getOpeningRequirementSupportLine(result, rule);
  if (handEvidence !== null) lines.push(handEvidence);
  lines.push(...getOpeningSelectionSupportLines(result, rule));
  const preempt = getPreemptOpeningSupportLine(result, rule);
  if (preempt !== null) lines.push(preempt);
  const callEvidenceLine = getTakeoutDoubleSupportLine(result, rule) ??
    getBalancingDoubleSupportLine(result, rule) ??
    getBalancingCallSupportLine(result, rule) ??
    getDirectOvercallPassSupportLine(result, rule) ??
    getDontInitialSupportLine(result, rule) ??
    getWeakTwoOvercallSupportLine(result, rule) ??
    getNaturalOvercallSupportLine(result, rule) ??
    getJumpOvercallSupportLine(result, rule);
  if (callEvidenceLine !== null) lines.push(callEvidenceLine);
  const dontComparison = getNaturalOneNtDefenseDontComparisonLine(result, rule);
  if (dontComparison !== null) lines.push(dontComparison);
  lines.push(...getMinorResponseSupportLines(result, rule));
  lines.push(...getMajorSupportLines(result, rule));
  lines.push(...getMajorNoSupportLines(result, rule));
  lines.push(...getMajorDirectThreeNtLines(result, rule));
  lines.push(...getResponderJumpShiftLines(result, rule));
  lines.push(...getCompetitiveResponseLines(result, rule));
  lines.push(...getNaturalNewSuitOvercallLines(result, rule));
  lines.push(...getWeakTwoResponseLines(result, rule));
  lines.push(...getThreeLevelPreemptResponseLines(result, rule));
  lines.push(...getJumpResponseLines(result, rule));
  lines.push(...getCompetitiveResponseAlternativeLines(result, rule));
  lines.push(...getStage6BCompetitiveAlternativeLines(result, rule));
  lines.push(...getNaturalAdvanceLines(result, rule));
  lines.push(...getNaturalOneNtAdvanceLines(result, rule));
  lines.push(...getTakeoutAdvanceLines(result, rule));
  lines.push(...getNotrumpPartnerResponseLines(result, rule));
  lines.push(...getWeakTwoTwoNtAdvanceAlternativeLines(result, rule));
  lines.push(...getResponseSelectionSupportLines(result, rule));
  lines.push(...getStrongTwoCResponseLines(result, rule));
  lines.push(...getResponderPreemptiveAdvanceLines(result, rule));
  lines.push(...getDontAdvanceLines(result, rule));
  lines.push(...getJumpAdvanceLines(result, rule));
  lines.push(...getJumpAdvanceAlternativeLines(result, rule));
  lines.push(...getCompetitiveRaiseAdvanceLines(result, rule));
  lines.push(...getCompetitiveNaturalAdvanceLines(result, rule));
  lines.push(...getNegativeDoubleAdvanceLines(result, rule));
  lines.push(...getNaturalOneNtDefenseRebidLines(result, rule));
  lines.push(...getNaturalSuitOvercallerRebidLines(result, rule));
  lines.push(...getSandwichOvercallerRebidLines(result, rule));
  lines.push(...getContestedSuitOvercallerRebidLines(result, rule));
  lines.push(...getTakeoutDoublerRebidLines(result, rule));
  lines.push(...getTakeoutDoublerAlternativeLines(result, rule));
  lines.push(...getOvercallerStaymanRebidLines(result, rule));
  lines.push(...getOneNtOvercallerRebidLines(result, rule));
  lines.push(...getWeakTwoDefenseRebidLines(result, rule));
  if (competitiveOpener?.callEvidence?.ntProtection !== undefined)
    lines.push(...getNtProtectionSupportLines(competitiveOpener, 'Advancer', 'natural NT advance'));
  lines.push(...getOpenerOneNtRebidLines(result, rule));
  lines.push(...getOpenerOneNtInterferenceLines(result, rule));
  lines.push(...getOpenerJumpOvercallRebidLines(result, rule));
  lines.push(...getOpenerTwoLevelNewSuitRebidLines(result, rule));
  lines.push(...getOpenerOneLevelNewSuitRebidLines(result, rule));
  lines.push(...getNaturalResponderRebidLines(result, rule, handFacts));
  if (rule.auctionContext?.responderRebidAfterSandwich !== undefined) {
    const stoppers = competitiveOpener?.callEvidence?.requirements?.filter((check) =>
      check.kind === 'stopper' && check.passed) ?? [];
    if (stoppers.length > 0) lines.push(`Your hand also has the basic stopper${stoppers.length === 1 ? '' : 's'} ` +
      `required in the naturally bid opposing suit${stoppers.length === 1 ? '' : 's'} [${rule.id}].`);
  }
  lines.push(...getConventionalResponderRebidLines(result, rule));
  lines.push(...getResponderSimpleRaiseSupportLines(result, rule, handFacts));
  lines.push(...getOpenerRaiseRebidLines(result, rule, handFacts));
  lines.push(...getOpenerConventionalRebidLines(result, rule, handFacts));
  lines.push(...getOpenerStrongTwoCRebidLines(result, rule, handFacts));
  lines.push(...getOpenerWeakTwoInquiryRebidLines(result, rule));
  lines.push(...getOpenerGameResponseRebidLines(result, rule, handFacts));
  lines.push(...getOpenerNegativeDoubleRebidLines(result, rule, handFacts));
  lines.push(...getOpenerForcingCompetitionRebidLines(result, rule, handFacts));
  lines.push(...getOpenerArtificialSupportRebidLines(result, rule, handFacts));
  lines.push(...getOpenerCompetitiveNaturalNtRebidLines(result, rule, handFacts));
  lines.push(...getOpenerWeakCompetitiveRebidLines(result, rule, handFacts));
  lines.push(...getOpenerThreeLevelGameForceRebidLines(result, rule, handFacts));
}

/// Add the actual hand valuation only where it explains a light one-level opening.  The
/// rule still qualifies on total points; this advice does not make Pass a modeled candidate.
/// The exact IDs select the two ordinary suit openings, not the separate Guideline of 20.
/// Coordinate this guidance and its 12-point threshold with those rules in opening-rules.ts.
function appendRuleExplanation (lines: string[], rule: BidRule, handFacts?: HandFacts,
                                auctionLength?: number, includeRuleId = true,
                                callEvidence?: CallEvidence): void {
  const idSuffix = includeRuleId ? ` [${rule.id}]` : '';
  if (rule.meaning !== undefined && rule.meaning !== '') {
    lines.push(`  Meaning: ${rule.meaning}${idSuffix}`);
  }
  if ((rule.id === 'open-five-card-major' || rule.id === 'open-convenient-minor') &&
      handFacts !== undefined && handFacts.hcp < 12 && handFacts.totalPointsWLength >= 12) {
    lines.push(`  Hand value: ${handFacts.hcp} HCP + ${handFacts.lengthPoints} length ` +
      `point${handFacts.lengthPoints === 1 ? '' : 's'} = ` +
      `${handFacts.totalPointsWLength} total points with length. This meets the ` +
      '12-point minimum with length included for an ordinary one-level suit opening.');
    lines.push('  This is a light opening. Some players prefer at least 12 HCP and might ' +
      'Pass; the selected opening treatment counts HCP plus length points.');
    if (auctionLength !== undefined && auctionLength <= 1) {
      const twoLongest = Object.values(handFacts.lengths).sort((a, b) => b - a);
      const longest = twoLongest[0] ?? 0;
      const secondLongest = twoLongest[1] ?? 0;
      const ruleOf20 = handFacts.hcp + longest + secondLongest;
      lines.push(`  Guideline of 20: ${handFacts.hcp} + ${longest} + ${secondLongest} ` +
        `= ${ruleOf20} (${ruleOf20 >= 20 ? 'meets' : 'below'} 20). ` +
        'This is a separate opening-hand guideline.');
    }
  }
  if (rule.guidance !== undefined && rule.guidance.length > 0) {
    lines.push('  ---');
    lines.push('  General rule guidance (not specific to your hand):');
    // Some rules have guidance but no separate Meaning; keep one identifiable rule reference.
    const guidanceId = rule.meaning === undefined || rule.meaning === '' ? idSuffix : '';
    for (const [index, guidanceLine] of rule.guidance.entries()) {
      // Choose the authored variant from the evaluated partner 1NT promise, never from its wording.
      const text = typeof guidanceLine === 'string' ? guidanceLine :
        callEvidence?.sandwichPartnerOneNt === undefined ? guidanceLine.general : guidanceLine.sandwichOneNt;
      lines.push(`  ${text}${index === 0 ? guidanceId : ''}`);
    }
    lines.push('');
  }
}

/// findCallDiagnostic retrieves the evaluation result for a rule and its candidate evaluation
/// for the specified call, defaulting to the entered call.  The diagnostic may exist without a
/// corresponding candidate, and the candidate may have qualified or failed.
///
function findCallDiagnostic (result: BidEvalResult, ruleId: string,
                             targetCall: Call | null = result.normalizedCall) {
  const diagnostic = result.ruleDiagnostics.find(({ rule }) => rule.id === ruleId);
  const candidate = diagnostic?.candidates.find(({ call }) => call === targetCall);
  return { diagnostic, candidate };
}

///
//// Opening bid explanations
///

/// Return a short hand-specific line only for a qualifying rule that supplied evidence.
/// Rule meaning, guidance, and ID remain in the existing explanation builder.
export function getOpeningRequirementSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (!isNaturalNtOrStrongTwoClubOpening(rule)) return null;
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return null;
  const checks = openingChecks(candidate);
  if (checks === null) return null;
  if (checks.fiveCardMajor !== undefined) {
    return `Your balanced hand has ${checks.hcp.actual} HCP and a five-card major, ` +
      'meeting the selected 5-card major 1NT upgrade.';
  }
  if (checks.balanced !== undefined) {
    return `Your hand has ${checks.hcp.actual} HCP (within ${hcpRangeText(checks.hcp)}) ` +
      'and is balanced.';
  }
  return `Your hand has ${checks.hcp.actual} HCP, meeting the ` +
    `${hcpRangeText(checks.hcp)} requirement.`;
}

/// Explain the specific requirements for an unsupported notrump or strong 2C opening. Do not infer
/// rejection from absent rules; only candidates actually checked by the evaluator are used.
export function getOpeningRequirementFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length !== 0) return [];
  const call: Call | null = result.normalizedCall;
  if (call !== '1NT' && call !== '2NT' && call !== '2C') return [];
  const lines: string[] = [];
  for (const { rule } of result.ruleDiagnostics) {
    if (!isNaturalNtOrStrongTwoClubOpening(rule)) continue;
    const { candidate } = findCallDiagnostic(result, rule.id);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const checks = openingChecks(candidate);
    if (checks === null) continue;
    const requirement = `${hcpRangeText(checks.hcp)}` +
      (checks.balanced !== undefined ? ' and balanced distribution' : '') +
      (checks.fiveCardMajor !== undefined ? ' and a five-card major' : '');
    const actual = `This hand has ${checks.hcp.actual} HCP` +
      (checks.balanced !== undefined ?
        (checks.balanced.actual ? ' and is balanced' : ' and is not balanced') : '') +
      (checks.fiveCardMajor !== undefined ?
        (checks.fiveCardMajor.actual ? ', with a five-card major' : ', without a five-card major') : '') +
      '.';
    const treatment = checks.fiveCardMajor !== undefined
      ? 'The optional 5-card major 1NT upgrade' : `${call} opening`;
    lines.push(`${treatment} requires ${requirement} [${rule.id}]. ${actual}`);
  }
  return lines;
}







/// Opening selection and natural-notrump precedence are decisions, not failed hand tests.
/// Show the relevant decision only for the student's call, or for a competing opening.
/// The exact ordinary suit-opening IDs exclude the Guideline of 20, which shares selection
/// evidence.  The convenient-minor ID identifies the specific treatment suppressed by natural NT.
export function getOpeningSelectionSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (rule.id === 'open-five-card-major' || rule.id === 'open-convenient-minor') {
    const diagnostic = result.ruleDiagnostics.find(({ rule: item }) => item.id === rule.id);
    const selection = diagnostic?.callEvidence?.openingSelection;
    if (selection === undefined || selection.call !== result.normalizedCall) return [];
    return [openingSelectionText(selection) + ` [${rule.id}]`];
  }
  if (isNaturalNtOpening(rule)) {
    const minor = result.ruleDiagnostics.find(({ rule: item }) => item.id === 'open-convenient-minor');
    if (minor?.callEvidence?.suppressedBy !== result.normalizedCall ||
        minor.callEvidence.openingSelection === undefined) return [];
    return [
      `A convenient-minor opening was also possible: ` +
        `${openingSelectionText(minor.callEvidence.openingSelection)} [${minor.rule.id}]`,
      `${result.normalizedCall} takes precedence because it describes both strength and ` +
        'balanced distribution more precisely.',
    ];
  }
  return [];
}

/// Only explain selection or qualifications when actual evaluated opening candidates establish
/// the alternative. An absent candidate alone is not evidence that the student's call is wrong.
/// The exact IDs select the ordinary suit-opening alternatives in major-before-minor order.
/// Coordinate the convenient-minor strength messages with convenientMinorOpeningValuesApply().
export function getOpeningSelectionFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  if (entered === null) return [];
  for (const ruleId of ['open-five-card-major', 'open-convenient-minor']) {
    const diagnostic = result.ruleDiagnostics.find(({ rule }) => rule.id === ruleId);
    const selection = diagnostic?.callEvidence?.openingSelection;
    if (diagnostic === undefined || selection === undefined ||
        !diagnostic.rule.calls?.includes(entered)) continue;
    const qualified = diagnostic.candidates.find(({ call }) => call === selection.call);
    if (qualified === undefined) continue;
    if (qualified.ruleApplies && entered !== selection.call) {
      return [openingSelectionText(selection) + ` [${ruleId}]`];
    }
    const suppressedBy = qualified.callEvidence?.suppressedBy;
    if (suppressedBy !== undefined) {
      return [
        `${openingSelectionText(selection)} [${ruleId}]`,
        `${suppressedBy} takes precedence because it describes both strength and ` +
          'balanced distribution more precisely.',
      ];
    }
    if (ruleId === 'open-convenient-minor' && entered === selection.call) {
      const facts = qualified.callEvidence?.convenientMinor;
      if (facts === undefined) continue;
      if (facts.balanced && facts.hcp < 12 && facts.totalPoints >= 12) {
        return [`Your balanced hand has ${facts.hcp} HCP and ${facts.totalPoints} points with ` +
          'length included. A convenient-minor opening requires at least 12 HCP ' +
          `when balanced [${ruleId}].`];
      }
      if (facts.totalPoints < 12) {
        return [`A convenient-minor opening requires at least 12 points with length included; ` +
          `your hand has ${facts.totalPoints} [${ruleId}].`];
      }
      if (facts.hcp > 21) {
        return [`A convenient-minor opening in this treatment is limited to 21 HCP; ` +
          `your hand has ${facts.hcp} [${ruleId}].`];
      }
    }
  }
  return [];
}



/// Recognize the opening treatments from their declared calls and public categories.
/// The actual strength and shape requirements come from the evaluated candidate.
function isNaturalNtOrStrongTwoClubOpening(rule: BidRule): boolean {
  return isNaturalNtOpening(rule) || (rule.kind === 'openingBid' &&
    rule.calls?.includes('2C') === true && rule.callCategory?.includes('conventional') === true &&
    rule.callCategory.includes('forcing'));
}

function isNaturalNtOpening(rule: BidRule): boolean {
  return rule.kind === 'openingBid' && rule.callCategory?.includes('natural') === true &&
    (rule.calls?.includes('1NT') === true || rule.calls?.includes('2NT') === true);
}

const PREEMPT_SUIT_QUALITY = 'at least two of A/K/Q or three of A/K/Q/J/10';
type Requirement = NonNullable<CallEvidence['requirements']>[number];

/// Explain one supported preempt from its evaluated strength, length, and suit-quality checks.
/// Other supported openings remain visible in the existing supported-calls list.
export function getPreemptOpeningSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (rule.kind !== 'openingBid') return null;
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true || result.normalizedCall === null) return null;
  const quality = diagnostic?.callEvidence?.preemptSuitQuality?.find(
    ({ call }) => call === result.normalizedCall);
  const checks = candidate.callEvidence?.requirements;
  const length = checks?.find((check) => check.kind === 'suitLength');
  const strength = checks?.find((check) => check.kind === 'hcp' || check.kind === 'totalPoints');
  if (quality?.passed !== true || length?.kind !== 'suitLength' ||
      strength === undefined || (strength.kind !== 'hcp' && strength.kind !== 'totalPoints')) {
    return null;
  }
  const valuation = strength.kind === 'totalPoints' ? strength.valuation ?? 'length' : null;
  const honors = quality.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const topThree = quality.honors.filter((rank) =>
    rank === 'A' || rank === 'K' || rank === 'Q').length;
  const standard = topThree >= 2 ? 'at least two of A/K/Q' :
    'at least three of A/K/Q/J/10';
  return `Your ${length.actual} ${suitPlural(result.normalizedCall)} contain ${honors}, ` +
    `meeting the preempt suit-quality requirement (${standard}). With ` +
    `${strengthValue(strength, valuation)}, your hand meets the ` +
    `${strengthRange(strength, valuation)} requirement [${rule.id}].`;
}

/// Explain only the student's attempted preempt and only failures the evaluator actually checked.
/// A suit-quality failure removes the candidate before strength and length are tested.
export function getPreemptOpeningFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length !== 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  const lines: string[] = [];
  for (const diagnostic of result.ruleDiagnostics) {
    if (diagnostic.rule.kind !== 'openingBid' || diagnostic.rule.calls?.includes(entered) !== true) continue;
    const quality = diagnostic.callEvidence?.preemptSuitQuality?.find(
      ({ call }) => call === entered);
    if (quality === undefined) continue;
    if (!quality.passed) {
      lines.push(`A ${entered} preempt requires a suit with ${PREEMPT_SUIT_QUALITY}. ` +
        `Your ${suitName(entered)} suit does not meet that requirement [${diagnostic.rule.id}].`);
      continue;
    }
    const candidate = diagnostic.candidates.find(({ call }) => call === entered);
    if (candidate === undefined || candidate.ruleApplies) continue;
    for (const check of candidate.callEvidence?.requirements ?? []) {
      if (check.passed) continue;
      if (check.kind === 'suitLength') {
        const required = check.exact !== undefined ? `exactly ${check.exact}` :
          check.min !== undefined ? `at least ${check.min}` :
          check.max !== undefined ? `at most ${check.max}` : null;
        if (required !== null) {
          lines.push(`A ${entered} opening requires ${required} ${suitPlural(entered)}; ` +
            `your hand has ${check.actual} [${diagnostic.rule.id}].`);
        }
      } else if (check.kind === 'hcp' || check.kind === 'totalPoints') {
        const valuation = check.kind === 'totalPoints' ? check.valuation ?? 'length' : null;
        lines.push(`A ${entered} preempt requires ${strengthRange(check, valuation)}; ` +
          `your hand has ${strengthValue(check, valuation)} [${diagnostic.rule.id}].`);
        // The exact weak-three ID selects the special comparison with a qualifying one-level
        // opening in the same suit.  Coordinate this with that rule's total-point ceiling.
        if (check.kind === 'totalPoints' && diagnostic.rule.id === 'open-weak-three' &&
            getApplicableCandidateCalls(result).some(({ call }) =>
              call === `1${entered[1]}`)) {
          lines.push(`An opening of 1${entered[1]} qualifies with this hand; the ` +
            `three-level preempt exceeds its strength limit [${diagnostic.rule.id}].`);
        }
      }
    }
  }
  return lines;
}











function openingChecks(candidate: CandidateCallMatch | undefined): {
  hcp: Extract<NonNullable<CallEvidence['requirements']>[number], { kind: 'hcp' }>;
  balanced: Extract<NonNullable<CallEvidence['requirements']>[number], { kind: 'balanced' }> | undefined;
  fiveCardMajor: Extract<NonNullable<CallEvidence['requirements']>[number], { kind: 'fiveCardMajor' }> | undefined;
} | null {
  const evidence = candidate?.callEvidence?.requirements;
  const hcp = evidence?.find((check) => check.kind === 'hcp');
  if (hcp?.kind !== 'hcp') return null;
  const balanced = evidence?.find((check) => check.kind === 'balanced');
  const fiveCardMajor = evidence?.find((check) => check.kind === 'fiveCardMajor');
  return {
    hcp,
    balanced: balanced?.kind === 'balanced' ? balanced : undefined,
    fiveCardMajor: fiveCardMajor?.kind === 'fiveCardMajor' ? fiveCardMajor : undefined,
  };
}

function openingSelectionText(selection: NonNullable<CallEvidence['openingSelection']>): string {
  switch (selection.reason) {
    case 'only-major':
      return `Open your five-card or longer major, ${selection.call}.`;
    case 'longer-major':
      return `With two majors of at least five cards, open the longer one: ${selection.call}.`;
    case 'equal-majors':
      return `With equally long five-card or longer majors, open the higher-ranking suit: ${selection.call}.`;
    case 'three-card-diamonds':
      return 'With four cards in each major, only two clubs and three diamonds, choose 1D as the convenient minor if no natural NT opening qualifies.';
    case 'longer-minor':
      return `With no five-card major, open the longer minor: ${selection.call}.`;
    case 'equal-four-minors':
      return `With four cards in each minor, open ${selection.call}.`;
    case 'equal-three-minors':
      return `With three cards in each minor, open ${selection.call}.`;
    case 'equal-long-minors':
      return `With equally long minors of at least five cards, open ${selection.call}.`;
  }
}

///
//// Takeout Double explanations
///

/// These IDs distinguish the ordinary and shape-breaking strong direct takeout treatments,
/// which share the same call and public category.  Coordinate getTakeoutDoubleSupportLine(),
/// getTakeoutDoubleFailureLines(), and the natural overcall comparisons with these declarations.
const DIRECT_ORDINARY_DOUBLE_ID = 'overcall-takeout-double-with-unbid-suit-support';
const ORDINARY_TAKEOUT_DOUBLE_IDS = [
  DIRECT_ORDINARY_DOUBLE_ID,
  'overcall-weak-two-takeout-double-with-unbid-suit-support',
];
const STRONG_TAKEOUT_DOUBLE_IDS = [
  'overcall-takeout-double-strong-hand',
  'overcall-weak-two-takeout-double-strong-hand',
];

/// Give actual hand evidence for the qualifying treatment, without reporting failures of
/// another takeout-Double rule when this one succeeds.
export function getTakeoutDoubleSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (result.normalizedCall !== 'Double') return null;
  const { candidate } = findCallDiagnostic(result, rule.id, 'Double');
  if (candidate?.ruleApplies !== true) return null;
  const requirements = candidate.callEvidence?.requirements ?? [];
  if (isSandwichTakeoutDouble(rule)) {
    const hcp = requirements.find((item) => item.kind === 'hcp');
    const support = requirements.find((item) => item.kind === 'unbidSuitSupport');
    if (hcp?.kind !== 'hcp' || support?.kind !== 'unbidSuitSupport' ||
        !hcp.passed || !support.passed || support.testedLengths === undefined) return null;
    const testedLengths = support.testedLengths;
    const lengths = testedLengths.map(({ suit, actual }) =>
      `${actual} ${suitPlural(`1${suit}` as Call)}`).join(' and ');
    const alternatives = getApplicableCandidateCalls(result).filter((item) =>
      item.rule.auctionContext?.stage === 'sandwichOvercalling' &&
      item.callEvidence?.naturalOvercallStrength !== undefined);
    const comparisons = alternatives.map(({ call }) => {
      const isMajor = call.endsWith('H') || call.endsWith('S');
      const otherMajor = testedLengths.some(({ suit }) =>
        (suit === 'H' || suit === 'S') && !call.endsWith(suit));
      return `${call} also qualifies and shows your own ${suitPlural(call)}. ` +
        (isMajor ? 'Showing a good long major economically can be especially descriptive.' :
          otherMajor ? 'Double is attractive because partner can show a fit in the unbid major.' :
            rule.auctionContext?.sandwichResponseKind === 'naturalOneLevelNewSuit' ? 'Double lets partner choose either unbid suit.' :
              'Double lets partner choose an unbid suit.');
    });
    const nt = findNaturalNtOvercallCandidate(result, 'sandwichOvercalling', '1NT');
    if (nt?.ruleApplies === true) comparisons.push('1NT also qualifies and describes the balanced hand with two stoppers.');
    const shortness = requirements.find((item) => item.kind === 'openerSuitLength');
    const extra = shortness?.kind === 'openerSuitLength' ?
      `You have ${shortness.actual} cards in opener's suit, at least three in all unbid suits, and four in an unbid major. ` : '';
    const cost = rule.auctionContext?.sandwichResponseKind === 'naturalSimpleRaise' ?
      (!testedLengths.some(({ suit }) => suit === 'S') ? ' Every takeout suit costs at least the three level.' :
        !testedLengths.some(({ suit }) => suit === 'C') ? ' Every unbid suit remains available at the two level.' :
          ' Some unbid suits require partner to bid at the three level.') : '';
    return `Your ${hcp.actual} HCP meet the ${hcp.min}-HCP minimum, and you have ${lengths}. ` +
      extra + `Double asks partner to choose an unbid suit.${cost}${comparisons.length === 0 ? '' : ' ' + comparisons.join(' ')} [${rule.id}]`;
  }
  if (ORDINARY_TAKEOUT_DOUBLE_IDS.includes(rule.id)) {
    const points = requirements.find((item) => item.kind === 'totalPoints');
    const hcp = requirements.find((item) => item.kind === 'hcp');
    const support = requirements.find((item) => item.kind === 'unbidSuitSupport');
    if (points?.kind !== 'totalPoints' || hcp?.kind !== 'hcp' ||
        support?.kind !== 'unbidSuitSupport' || !points.passed || !support.passed) return null;
    const shortage = points.actual - hcp.actual;
    const valuation = `Your ${hcp.actual} HCP` +
      (shortage > 0 ? ` plus ${shortage} shortage point${shortage === 1 ? '' : 's'}` : '') +
      ` give ${points.actual} total points with shortage`;
    const notrump = getApplicableCandidateCalls(result).find(({ rule, call }) =>
      (call === '1NT' || call === '2NT') && isNaturalNtOvercall(rule, 'overcalling', call))?.call ?? null;
    const suit = getApplicableCandidateCalls(result).find(({ rule, call }) =>
      isEconomicalDirectSuitOvercall(rule, call))?.call ?? null;
    const comparison = notrump !== null
      ? ` ${notrump} also qualifies and directly describes your balanced hand and ` +
        `stopper; Double asks partner to choose an unbid suit instead.`
      : suit !== null
        ? ` ${suit} also qualifies and shows your own ${suitPlural(suit)}; ` +
          `Double instead lets partner choose among the unbid suits.` : '';
    return `${valuation}, meeting the ${points.min}-point minimum. You have at least ` +
      `three cards in each unbid suit.${comparison} [${rule.id}]`;
  }
  if (STRONG_TAKEOUT_DOUBLE_IDS.includes(rule.id)) {
    const hcp = requirements.find((item) => item.kind === 'hcp');
    if (hcp?.kind !== 'hcp' || !hcp.passed) return null;
    const notrump = getApplicableCandidateCalls(result).find(({ rule, call }) =>
      (call === '1NT' || call === '2NT') && isNaturalNtOvercall(rule, 'overcalling', call))?.call ?? null;
    const comparison = notrump !== null
      ? `${notrump} also qualifies and directly describes your balanced hand and stopper. ` +
        `Double instead begins a strong-hand sequence. `
      : rule.auctionContext?.openerLevel === 1
        ? 'A direct suit overcall would understate your strength, while a jump overcall ' +
          'would promise a weak preemptive hand. '
        : 'A natural suit overcall would understate your strength. ';
    return `With ${hcp.actual} HCP, your hand meets the ${hcp.min}+ HCP strong-hand takeout ` +
      `Double requirement. This treatment does not require support for every unbid suit. ` +
      comparison + `Double first, then describe your hand on a later turn [${rule.id}].`;
  }
  return null;
}

/// Explain a Double only when the ordinary and strong treatments have actually been checked
/// in the current auction. An unsupported Double in some other context is not this treatment.
export function getTakeoutDoubleFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Double' || result.userCallMatchingRules.length !== 0) return [];
  const sandwich = result.ruleDiagnostics.filter(({ rule }) => isSandwichTakeoutDouble(rule))
    .flatMap(({ candidates }) => candidates).find(({ call }) => call === 'Double');
  if (sandwich !== undefined) {
    const checks = sandwich.callEvidence?.requirements ?? [];
    const hcp = checks.find((item) => item.kind === 'hcp');
    const support = checks.find((item) => item.kind === 'unbidSuitSupport');
    const lines: string[] = [];
    if (hcp?.kind === 'hcp' && !hcp.passed) lines.push(`BiddyBop uses ${hcp.min} HCP as the minimum for this sandwich takeout Double; ` +
      `you have ${hcp.actual} HCP [${sandwich.rule.id}].`);
    if (support?.kind === 'unbidSuitSupport' && !support.passed) lines.push(`This sandwich takeout ` +
      `Double treatment requires ${support.min === 4 ? 'four cards in both' : 'three cards in all three'} unbid suits; you are short in ${suitNames(support.shortSuits)} ` +
      `[${sandwich.rule.id}].`);
    const shortness = checks.find((item) => item.kind === 'openerSuitLength');
    if (shortness?.kind === 'openerSuitLength' && !shortness.passed) lines.push(
      `This sandwich takeout Double treatment requires at most two cards in opener's suit; you have ${shortness.actual}. ` +
      (shortness.actual === 3 ? 'Experienced players sometimes Double with three, depending on strength and remaining distribution. ' : '') +
      `[${sandwich.rule.id}].`);
    const major = checks.find((item) => item.kind === 'suitLength');
    if (major?.kind === 'suitLength' && !major.passed) lines.push(
      `This treatment requires four cards in at least one unbid major [${sandwich.rule.id}].`);
    return lines;
  }
  const ordinary = ORDINARY_TAKEOUT_DOUBLE_IDS.map((id) => findCallDiagnostic(result, id, 'Double').candidate)
    .find((candidate) => candidate !== undefined);
  const strong = STRONG_TAKEOUT_DOUBLE_IDS.map((id) => findCallDiagnostic(result, id, 'Double').candidate)
    .find((candidate) => candidate !== undefined);
  if (ordinary === undefined || strong === undefined ||
      ordinary.ruleApplies || strong.ruleApplies) return [];
  const checks = ordinary.callEvidence?.requirements ?? [];
  const points = checks.find((item) => item.kind === 'totalPoints');
  const support = checks.find((item) => item.kind === 'unbidSuitSupport');
  const strongHcp = strong.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
  if (points?.kind !== 'totalPoints' || support?.kind !== 'unbidSuitSupport' ||
      strongHcp?.kind !== 'hcp') return [];
  const lines: string[] = [];
  if (!points.passed) {
    lines.push(`BiddyBop uses at least ${points.min} total points with shortage for an ordinary takeout Double; ` +
      `you have ${points.actual} [${ordinary.rule.id}].`);
  }
  if (!support.passed) {
    lines.push(`This ordinary takeout Double treatment requires at least three cards in each unbid suit; ` +
      `your hand is short in ${suitNames(support.shortSuits)} [${ordinary.rule.id}].`);
    if (points.passed && !strongHcp.passed) {
      lines.push(`The strong-hand exception does not require this distribution, but needs ` +
        `at least ${strongHcp.min} HCP; your hand has ${strongHcp.actual} [${strong.rule.id}].`);
    }
  }
  return lines;
}

/// Find an actually qualifying alternative from the specified rule families.
function qualifyingOvercallAlternative(result: BidEvalResult, ruleIds: string[],
                                     excluded: Call): Call | null {
  const candidate = getApplicableCandidateCalls(result).find((item) =>
    ruleIds.includes(item.rule.id) && item.call !== excluded);
  return candidate?.call ?? null;
}

function isSandwichTakeoutDouble (rule: BidRule): boolean {
  return rule.kind === 'overcall' && rule.auctionContext?.stage === 'sandwichOvercalling' &&
    rule.calls?.includes('Double') === true;
}

function suitNames(suits: Extract<Requirement, { kind: 'unbidSuitSupport' }>['shortSuits']): string {
  const names = suits.map((suit) => {
    switch (suit) {
      case 'C': return 'clubs';
      case 'D': return 'diamonds';
      case 'H': return 'hearts';
      case 'S': return 'spades';
    }
  });
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return names.join(', ');
}

///
//// Balancing Double explanations
///

/// getBalancingDoubleSupportLine() and getBalancingDoubleFailureLines() use these exact IDs
/// to distinguish the two balancing Double treatments.  Both propose the same call and
/// have the same public category.
const BALANCING_ORDINARY_ID = 'balance-takeout-double';
const BALANCING_STRONG_ID = 'balance-strong-double';

/// Explain the balancing treatment that qualified, rather than failures of the other
/// Double treatment. The separate balancing tests use different strength thresholds.
export function getBalancingDoubleSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (result.normalizedCall !== 'Double') return null;
  const { candidate } = findCallDiagnostic(result, rule.id, 'Double');
  if (candidate?.ruleApplies !== true) return null;
  const checks = candidate.callEvidence?.requirements ?? [];
  const hcp = checks.find((item) => item.kind === 'hcp');
  const opener = checks.find((item) => item.kind === 'openerSuitLength');
  if (hcp?.kind !== 'hcp' || opener?.kind !== 'openerSuitLength' ||
      !hcp.passed || !opener.passed) return null;
  if (rule.id === BALANCING_ORDINARY_ID) {
    const points = checks.find((item) => item.kind === 'totalPoints');
    const support = checks.find((item) => item.kind === 'unbidSuitSupport');
    if (points?.kind !== 'totalPoints' || support?.kind !== 'unbidSuitSupport' ||
        !points.passed || !support.passed) return null;
    const shortage = points.actual - hcp.actual;
    const valuation = `Your ${hcp.actual} HCP` +
      (shortage > 0 ? ` plus ${shortage} shortage point${shortage === 1 ? '' : 's'}` : '') +
      ` give ${points.actual} total points with shortage`;
    return `${valuation}, meeting the ${points.min}-point minimum; your HCP also fall in the ` +
      `${hcp.min}–${hcp.max} range. You have at most two cards in opener's suit ` +
      `and at least three cards in each unbid suit. Compared with a Double in the seat ` +
      `immediately after opener, the balancing seat can act with less strength [${rule.id}].`;
  }
  if (rule.id === BALANCING_STRONG_ID) {
    return `Your ${hcp.actual} HCP meet the ${hcp.min}+ HCP requirement for a strong balancing ` +
      `Double, and you have at most three cards in opener's suit. This treatment does ` +
      `not require support for every unbid suit [${rule.id}].`;
  }
  return null;
}

/// Explain only requirements actually tested for this Double. No balancing diagnostics
/// are used to judge Doubles in the seat immediately after opener or other auctions.
export function getBalancingDoubleFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Double' || result.userCallMatchingRules.length !== 0) return [];
  const { candidate: ordinary } = findCallDiagnostic(result, BALANCING_ORDINARY_ID, 'Double');
  const { candidate: strong } = findCallDiagnostic(result, BALANCING_STRONG_ID, 'Double');
  if (ordinary === undefined || strong === undefined ||
      ordinary.ruleApplies || strong.ruleApplies) return [];
  const checks = ordinary.callEvidence?.requirements ?? [];
  const hcp = checks.find((item) => item.kind === 'hcp');
  const points = checks.find((item) => item.kind === 'totalPoints');
  const opener = checks.find((item) => item.kind === 'openerSuitLength');
  const support = checks.find((item) => item.kind === 'unbidSuitSupport');
  const strongChecks = strong.callEvidence?.requirements ?? [];
  const strongOpener = strongChecks.find((item) => item.kind === 'openerSuitLength');
  const strongHcp = strongChecks.find((item) => item.kind === 'hcp');
  if (hcp?.kind !== 'hcp' || points?.kind !== 'totalPoints' ||
      opener?.kind !== 'openerSuitLength' || support?.kind !== 'unbidSuitSupport' ||
      strongOpener?.kind !== 'openerSuitLength') return [];
  const lines: string[] = [];
  if (!hcp.passed || !points.passed) {
    lines.push(`BiddyBop uses ${strengthRange(hcp)} and at least ${points.min} total ` +
      `points with shortage for an ordinary balancing Double; your hand has ${hcp.actual} HCP and ${points.actual} total points ` +
      `[${ordinary.rule.id}].`);
  }
  if (!opener.passed) {
    lines.push(`This ordinary balancing Double treatment allows at most two cards in opener's suit; ` +
      `your hand has ${opener.actual} [${ordinary.rule.id}].`);
  }
  if (!support.passed) {
    lines.push(`This ordinary balancing Double treatment requires at least three cards in every unbid ` +
      `suit; your hand has fewer than three ${suitNames(support.shortSuits)} ` +
      `[${ordinary.rule.id}].`);
  }
  // When ordinary strength suffices, a separate reminder about the 16-HCP exception
  // adds little. Mention the strong treatment only when the hand is actually strong.
  if (strongHcp?.passed === true && !strongOpener.passed) {
    lines.push(`This strong balancing Double treatment requires no more than three cards in opener's ` +
      `suit; your hand has ${strongOpener.actual} [${strong.rule.id}].`);
  }
  return lines;
}

///
//// Balancing natural suit, 1NT, and Pass explanations
///

/// The refiner records each considered natural suit call, including those it removed.
/// Qualification strength is checked separately on surviving calls.
/// Give the hand-specific justification for the matched balancing treatment.
export function getBalancingCallSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  const { check, candidate, hcp } = balancingSuitEvidence(result, rule.id);
  if (check !== undefined) {
    if (candidate?.ruleApplies !== true || hcp === undefined) return null;
    const suit = result.normalizedCall;
    if (check.level === 1) {
      const honors = overcallHonorText(check);
      const suitReason = check.length >= 6
        ? 'The six-card-or-longer suit qualifies by length alone. '
        : honors === null ? '' : `${honors}. `;
      return `Your ${hcp.actual} HCP and ${check.length} ${suitPlural(suit ?? check.call)} qualify for ${suit}. ` +
        suitReason +
        'Balancing may be lighter than overcalling in the seat immediately after opener. ' +
        'The balancing bidder’s partner should expect that lighter strength ' +
        `[${rule.id}].`;
    }
    const honors = overcallHonorText(check);
    if (honors === null) return null;
    return `Your ${hcp.actual} HCP and ${check.length} ${suitPlural(suit ?? check.call)} qualify for ${suit}; ` +
      `${honors}. A two-level balancing suit bid requires at least ${hcp.min} HCP and a good suit of five or ` +
      `more cards [${rule.id}].`;
  }
  if (isNaturalNtOvercall(rule, 'balancing', '1NT')) {
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findCallDiagnostic(result, rule.id, '1NT').candidate);
    if (candidate?.ruleApplies !== true || hcp === undefined ||
        balanced?.passed !== true || stopper?.passed !== true) return null;
    const defensivePass = getApplicableCandidateCalls(result).some(({ call, callEvidence }) =>
      call === 'Pass' && callEvidence?.balancingPass !== undefined);
    const comparison = defensivePass
      ? ' Pass is also a supported defensive choice; 1NT keeps your partnership in the ' +
        'auction rather than defending the opening suit.' : '';
    return `Your ${hcp.actual} HCP and balanced distribution qualify for natural balancing 1NT. ` +
      `You have a stopper in ${namedStopperSuit(stopper)}. Balancing 1NT ` +
      `shows ${strengthRange(hcp)}, less than a natural 1NT overcall in the seat immediately ` +
      `after opener.${comparison} [${rule.id}]`;
  }
  const pass = candidate?.callEvidence?.balancingPass;
  if (candidate?.ruleApplies === true && pass !== undefined && pass.reason !== null) {
    if (pass.reason === 'weak') {
      return `With ${pass.hcp} HCP, Pass is supported rather than reopening the auction ` +
        `[${rule.id}].`;
    }
    const notrump = findNaturalNtOvercallCandidate(result, 'balancing', '1NT');
    const comparison = notrump?.ruleApplies === true
      ? ' Natural 1NT also qualifies, with a balanced hand and opener-suit stopper, ' +
        'but it competes rather than defending the existing contract.' : '';
    return `With ${pass.hcp} HCP and ${pass.openerSuitLength} cards in opener's suit, ` +
      `Pass is a supported defensive choice. Reopening may help the opponents ` +
      `find a better contract.${comparison} [${rule.id}]`;
  }
  return null;
}

/// Explain only the attempted balancing call. An untested call or absent refinement is not
/// evidence that the student's bid is wrong.
export function getBalancingCallFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  if (entered === '1NT') {
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findNaturalNtOvercallCandidate(result, 'balancing', '1NT'));
    if (candidate === undefined || candidate.ruleApplies || hcp === undefined ||
        balanced === undefined || stopper === undefined) return [];
    const lines: string[] = [];
    if (!hcp.passed) lines.push(`Balancing 1NT requires ${strengthRange(hcp)}; you have ${hcp.actual} ` +
      `[${candidate.rule.id}].`);
    if (!balanced.passed) lines.push(`Balancing 1NT requires a balanced hand ` +
      `[${candidate.rule.id}].`);
    if (!stopper.passed) lines.push(`Balancing 1NT requires a stopper in ` +
      `${namedStopperSuit(stopper)}; your hand lacks one ` +
      `[${candidate.rule.id}].`);
    return lines;
  }
  if (entered === 'Pass') return [];
  for (const { rule, callEvidence } of result.ruleDiagnostics) {
    if (callEvidence?.balancingSuit === undefined || rule.calls?.includes(entered) !== true) continue;
    const ruleId = rule.id;
    const { check, candidate, hcp } = balancingSuitEvidence(result, ruleId);
    if (check === undefined) continue;
    const lines: string[] = [];
    if (!check.passed) {
      if (check.length < 5) {
        lines.push(`Your ${check.length} ${suitPlural(entered)} fall short of the five-card minimum ` +
          `for a natural ${entered} balance [${ruleId}].`);
      } else if (!check.good) {
        lines.push(`Your ${check.length} ${suitPlural(entered)} do not meet the suit-quality ` +
          `standard used here (two of A/K/Q or three of A/K/Q/J/10) for this ${check.level}-level ` +
          `balance${check.level === 1 ? '; six cards would also qualify by length' : ''} ` +
          `[${ruleId}].`);
      }
    }
    if (candidate?.ruleApplies === false && hcp !== undefined && !hcp.passed) {
      lines.push(`BiddyBop uses ${strengthRange(hcp)} for a ${check.level}-level balancing suit bid; you have ${hcp.actual} HCP. ` +
        `Borderline balancing decisions depend on the auction and playing strength [${ruleId}].`);
    }
    return lines;
  }
  return [];
}

function balancingSuitEvidence(result: BidEvalResult, ruleId: string) {
  const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
  const check = diagnostic?.callEvidence?.balancingSuit?.find(
    (item) => item.call === result.normalizedCall);
  const hcp = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
  return { check, candidate, hcp: hcp?.kind === 'hcp' ? hcp : undefined };
}


///
//// Direct overcall Pass explanation
///

/// getCompetitiveOvercallPassExplanationLines() uses the shared direct Pass ID only when
/// its fallback was suppressed.  DONT-off natural defense has separate Pass feedback.
const DIRECT_OVERCALL_PASS_ID = 'overcall-pass-no-qualifying-action';
/// Natural suit defense of 1NT is the DONT-off overcall treatment, not a DONT continuation.
function isNaturalOneNtDefenseSuit (rule: BidRule): boolean {
  return rule.kind === 'overcall' && rule.auctionContext?.stage === 'overcalling' &&
    rule.agreement?.setting === 'dont' && rule.agreement.value === false &&
    rule.callCategory?.includes('natural') === true;
}

/// A direct Pass is a fallback when no evaluated competitive action qualifies.
/// Strength alone is not sufficient reason to bid or sufficient evidence of weakness.
export function getDirectOvercallPassSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  const stage = rule.auctionContext?.stage;
  if (rule.kind !== 'overcall' || rule.fallbackPass === undefined ||
      (stage !== 'overcalling' && stage !== 'sandwichOvercalling') ||
      result.normalizedCall !== 'Pass') return null;
  const { candidate } = findCallDiagnostic(result, rule.id, 'Pass');
  if (candidate?.ruleApplies !== true || getApplicableCandidateCalls(result).some(
      (item) => item.call !== 'Pass')) return null;
  const hcp = candidate.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
  if (hcp?.kind !== 'hcp' || !hcp.passed) {
    if (stage !== 'sandwichOvercalling') return null;
    return `Your hand has no suitable competitive action in this treatment. ` +
      `Pass is supported; partner has not bid, so you are not obliged to compete [${rule.id}].`;
  }
  return `With ${hcp.actual} HCP, none of the evaluated competitive actions qualifies ` +
    `for your hand. Pass is supported; partner has not bid, so you are not obliged ` +
    `to compete [${rule.id}].`;
}

/// When a natural two-level suit overcall qualifies, a student's conservative Pass
/// remains a legal judgment choice, even though it is not a qualifying equal alternative.
export function getNaturalOneNtDefensePassFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  const natural = getApplicableCandidateCalls(result).find((item) =>
    isNaturalOneNtDefenseSuit(item.rule));
  if (natural === undefined) return [];
  return [`Your hand qualifies for natural ${natural.call} over the opposing strong 1NT. ` +
    `A cautious Pass can be reasonable with vulnerability or defensive considerations ` +
    `the app does not account for [${natural.rule.id}].`];
}

/// getCompetitiveOvercallPassExplanationLines explains the qualifying competitive alternatives
/// to an unsupported Pass while acknowledging that Pass may still be a reasonable judgment choice.
function getCompetitiveOvercallPassExplanationLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  // Direct-seat feedback requires an actually suppressed fallback Pass; sandwich feedback
  // also covers hands that exceed the fallback Pass rule's strength limit.
  const pass = result.ruleDiagnostics.find(({ rule, candidates }) =>
    rule.kind === 'overcall' && rule.fallbackPass !== undefined &&
    (rule.auctionContext?.stage === 'sandwichOvercalling' ||
      (rule.id === DIRECT_OVERCALL_PASS_ID && candidates.some((candidate) => candidate.call === 'Pass' &&
        candidate.callEvidence?.fallbackPassSuppression === 'constructiveCall'))));
  if (pass === undefined) return [];
  const alternatives = [...new Set(getApplicableCandidateCalls(result).map(({ call }) => call)
    .filter((call) => call !== 'Pass'))];
  if (alternatives.length === 0) return [];
  return [`Your hand qualifies for ${alternatives.join(' or ')} ` +
    `${pass.rule.auctionContext?.stage === 'overcalling' ? 'over the opening bid' : 'in the sandwich seat'}. ` +
    `Experienced players may still choose a cautious Pass based on vulnerability and other ` +
    `aspects of competitive judgment beyond the app’s guidance [${pass.rule.id}].`];
}

//// DONT-off natural defense comparisons
///

/// Show a conventional call only when the existing DONT predicate actually qualified
/// and it differs from the selected natural-defense call. This is explanatory, not an offer.
export function getNaturalOneNtDefenseDontComparisonLine(result: BidEvalResult, rule: BidRule):
    string | null {
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return null;
  const comparison = candidate.callEvidence?.dontComparison;
  if (comparison === undefined) return null;
  const suits = comparison.suits.map((suit) => `1${suit}` as Call);
  const showing = suits.length === 1 ? `one good long ${suitName(suits[0])} suit` :
    `${suitPlural(suits[0])} and ${suitPlural(suits[1])}`;
  return `With DONT enabled, this hand would qualify for ${comparison.call}, showing ` +
    `${showing}. This is a comparison, not an available call with DONT off [${rule.id}].`;
}

///
//// Natural suit and 1NT overcall explanations
///

/// An economical direct suit overcall (including weak-two defense) is natural but not
/// a preemptive signoff.  Restrict the comparison to a suit call in the direct seat.
function isEconomicalDirectSuitOvercall (rule: BidRule, call: Call): boolean {
  return rule.kind === 'overcall' && rule.auctionContext?.stage === 'overcalling' &&
    rule.callCategory?.includes('natural') === true && !rule.callCategory.includes('signoff') &&
    !(rule.agreement?.setting === 'dont' && rule.agreement.value === true) && /^[1-7][CDHS]$/.test(call);
}

const SIMPLE_OVERCALL_SUIT_QUALITY = 'two of A/K/Q or three of A/K/Q/J/10';

/// Show honors actually recorded by a qualifying suit-quality check.
/// A six-card one-level action may qualify by length alone, with no honor standard.
function overcallHonorText(evidence: { honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null }): string | null {
  if (evidence.qualityStandard === null) return null;
  const honors = evidence.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const standard = evidence.qualityStandard === 'twoTopThree' ?
    'two of A/K/Q' : 'three of A/K/Q/J/10';
  return `${honors} meet the ${standard} honor standard`;
}

/// Explain only the matching natural-overcall rule, never a different meaning of the same call.
export function getNaturalOvercallSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (rule.auctionContext?.stage === 'sandwichOvercalling' && rule.callCategory?.includes('natural') === true &&
      result.normalizedCall !== '1NT') {
    const { check, candidate, strength } = naturalSuitOvercallEvidence(result, rule.id);
    if (check === undefined || candidate?.ruleApplies !== true || strength === undefined) return null;
    const honors = overcallHonorText(check);
    const quality = check.needsAceOrKing === true ? `${honors ?? 'good honors'}, including an ace or king` :
      check.level === 2 && check.length === 5
      ? `${check.honors.join(', ')} meet the exceptional-five standard (three of A/K/Q/J, including two of A/K/Q)`
      : honors ?? 'the suit meets the good-honor standard';
    const double = getApplicableCandidateCalls(result).find(({ rule, call }) =>
      isSandwichTakeoutDouble(rule) && call === 'Double');
    const support = double?.callEvidence?.requirements?.find((item) => item.kind === 'unbidSuitSupport');
    const otherMajor = support?.kind === 'unbidSuitSupport' && support.testedLengths?.some(({ suit }) =>
      (suit === 'H' || suit === 'S') && !check.call.endsWith(suit)) === true;
    const comparison = double?.ruleApplies === true ? ' Takeout Double also qualifies, giving partner a ' +
      'choice between the unbid suits.' + (check.call.endsWith('H') || check.call.endsWith('S')
        ? ' Showing your good long major economically is particularly descriptive.'
        : otherMajor ? ' Double may help locate a major-suit fit instead of committing to your minor.' : '') : '';
    return `Your ${strength.hcp} HCP meet the ${strength.min}-HCP minimum, and your ` +
      `${check.length}-card ${suitName(check.call)} suit qualifies: ${quality}. ` +
      `This economical natural overcall is nonforcing.` +
      (candidate.callEvidence?.requirements?.some((item) => item.kind === 'openerSuitLength') ?
        ` Your shortness in opener's suit also meets the requirement.` : '') + `${comparison} [${rule.id}]`;
  }
  if (isNaturalNtOvercall(rule, 'sandwichOvercalling', '1NT')) {
    const { candidate, hcp, balanced, stoppers } = naturalNtOvercallEvidence(
      findCallDiagnostic(result, rule.id, '1NT').candidate);
    if (candidate?.ruleApplies !== true || hcp === undefined || balanced?.passed !== true ||
        stoppers.length !== 2 || !stoppers.every((stopper) => stopper.passed)) return null;
    const double = getApplicableCandidateCalls(result).find(({ rule, call }) =>
      isSandwichTakeoutDouble(rule) && call === 'Double')?.call;
    const comparison = double === 'Double' ? ' Double also qualifies, asking partner to choose ' +
      'an unbid suit instead of describing your balanced hand and both stoppers.' : '';
    return `Your ${hcp.actual} HCP and balanced distribution meet the ${strengthRange(hcp)} requirement. ` +
      `You have basic stoppers in ${stoppers.map(namedStopperSuit).join(' and ')}. ` +
      `This natural 1NT overcall uses a fixed range.${comparison} [${rule.id}]`;
  }
  if (result.normalizedCall !== null && isEconomicalDirectSuitOvercall(rule, result.normalizedCall)) {
    const { check, candidate, strength } = naturalSuitOvercallEvidence(result, rule.id);
    if (check === undefined || candidate?.ruleApplies !== true) return null;
    if (isNaturalOneNtDefenseSuit(rule) && strength?.passed === true) {
      const honors = overcallHonorText(check);
      if (honors === null) return null;
      return `Your ${strength.hcp} HCP meet the ${strength.min}-HCP minimum. Your ${check.length}-card ` +
        `${suitName(result.normalizedCall ?? check.call)} suit has the required length; ${honors}. ` +
        `This natural two-level overcall offers the named suit as trumps; it does not ` +
        `promise another suit [${rule.id}].`;
    }
    // Compare only the ordinary direct takeout Double, not the shape-breaking strong treatment.
    const double = qualifyingOvercallAlternative(result, [DIRECT_ORDINARY_DOUBLE_ID],
      result.normalizedCall ?? check.call);
    const jump = getApplicableCandidateCalls(result).find((item) =>
      findCallDiagnostic(result, item.rule.id, item.call).diagnostic?.callEvidence?.jumpOvercallSuit?.some(
        ({ call, passed }) => call === item.call && passed) === true &&
      item.call[1] === check.call[1] && item.call !== check.call);
    const comparison = double === 'Double'
      ? ` A takeout Double also qualifies, inviting partner to choose among unbid ` +
        `suits; ${check.call} instead shows your own ${suitPlural(check.call)}.` : '';
    const jumpComparison = jump !== undefined
      ? ` ${jump.call} is also supported as a weak jump overcall, taking away more ` +
        `bidding room; ${check.call} introduces the suit economically.` : '';
    if (check.level === 1 && strength !== undefined) {
      const strengthText = strength.exceptionalSeven
        ? `Your ${strength.hcp} HCP qualify under the excellent-suit exception to the normal 8–17 ` +
          'HCP range. '
        : `Your ${strength.hcp} HCP meet the normal 8–17 HCP range. `;
      const honors = overcallHonorText(check);
      const qualifyingReason = check.length >= 6
        ? 'qualifies by length alone, without requiring honor quality' +
          (honors === null ? '' : `; ${honors} too`)
        : honors === null ? 'meets the suit-quality requirement' :
          `qualifies because ${honors}`;
      return strengthText + `Your ${check.length}-card ${suitName(result.normalizedCall ?? check.call)} ` +
        `suit ${qualifyingReason}. ` +
        `A one-level overcall does not promise opening strength.${comparison}` +
        `${jumpComparison} [${rule.id}]`;
    }
    if (check.level === 2 && strength?.passed === true) {
      const honors = overcallHonorText(check);
      return `Your ${strength.hcp} HCP and ${check.length}-card ` +
        `${suitName(result.normalizedCall ?? check.call)} suit meet the ${strength.min}–17 HCP ` +
        `requirement for this natural two-level overcall. ${honors}.${comparison}${jumpComparison} ` +
        `[${rule.id}]`;
    }
    return null;
  }
  if (isNaturalNtOvercall(rule, 'overcalling', '1NT')) {
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findCallDiagnostic(result, rule.id, '1NT').candidate);
    if (candidate?.ruleApplies !== true || hcp === undefined ||
        balanced?.passed !== true || stopper?.passed !== true) return null;
    const double = qualifyingOvercallAlternative(result,
      [...ORDINARY_TAKEOUT_DOUBLE_IDS, ...STRONG_TAKEOUT_DOUBLE_IDS], '1NT');
    const comparison = double === 'Double'
      ? ' Takeout Double also qualifies, but asks partner to choose an unbid suit ' +
        'rather than describing your balanced hand and stopper directly.' : '';
    return `Your ${hcp.actual} HCP and balanced distribution meet the ${strengthRange(hcp)} ` +
      `requirement for a natural 1NT overcall. You have a stopper in ` +
      `${namedStopperSuit(stopper)}.${comparison} [${rule.id}]`;
  }
  return null;
}

/// Only describe checks actually made for the entered natural non-jump overcall.
/// Refined-out jump bids belong to other rules and must not inherit these requirements.
export function getNaturalOvercallFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  if (entered === '1NT') {
    const sandwich = findNaturalNtOvercallCandidate(result, 'sandwichOvercalling', '1NT');
    if (sandwich !== undefined) {
      const lines: string[] = [];
      const { hcp, balanced, stoppers } = naturalNtOvercallEvidence(sandwich);
      if (hcp?.passed === false) lines.push(`Natural sandwich 1NT requires ${strengthRange(hcp)}; ` +
        `you have ${hcp.actual} [${sandwich.rule.id}].`);
      if (balanced?.passed === false) lines.push(`Natural sandwich 1NT requires balanced distribution ` +
        `[${sandwich.rule.id}].`);
      for (const stopper of stoppers.filter((item) => !item.passed)) {
        lines.push(`Natural sandwich 1NT requires a stopper in both opposing suits; ` +
          `you lack one in ${namedStopperSuit(stopper)} [${sandwich.rule.id}].`);
      }
      return lines;
    }
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findNaturalNtOvercallCandidate(result, 'overcalling', '1NT'));
    if (candidate === undefined || candidate.ruleApplies || hcp === undefined ||
        balanced === undefined || stopper === undefined) return [];
    const lines: string[] = [];
    if (!hcp.passed) lines.push(`A natural 1NT overcall requires ${strengthRange(hcp)}; your hand has ` +
      `${hcp.actual} [${candidate.rule.id}].`);
    if (!balanced.passed) lines.push(`A natural 1NT overcall requires balanced distribution ` +
      `[${candidate.rule.id}].`);
    if (!stopper.passed) lines.push(`A natural 1NT overcall requires a stopper in ` +
      `${namedStopperSuit(stopper)}; your hand lacks one ` +
      `[${candidate.rule.id}].`);
    return lines;
  }
  for (const { rule } of result.ruleDiagnostics) {
    if (rule.auctionContext?.stage !== 'sandwichOvercalling') continue;
    const ruleId = rule.id;
    const { check, candidate, strength } = naturalSuitOvercallEvidence(result, ruleId);
    if (check === undefined) continue;
    const lines: string[] = [];
    if (!check.passed) {
      const standard = check.sixCardsRequired === true ? 'a good six-card or longer suit' :
        rule.auctionContext?.sandwichResponseKind === 'naturalSimpleRaise' ?
        (check.level === 3 ? 'a good six-card or longer suit' :
          'a good six-card or longer suit, or a good five-card suit including an ace or king') :
        check.level === 1 ? `a good five-card or longer suit (${SIMPLE_OVERCALL_SUIT_QUALITY})` :
          `a good six-card or longer suit, or an exceptional five-card suit with three of A/K/Q/J including two of A/K/Q`;
      lines.push(`BiddyBop uses ${standard} for natural sandwich ${entered}; your suit has ${check.length} ` +
        `cards and honors ${check.honors.length === 0 ? 'none of A/K/Q/J/10' : check.honors.join(', ')} [${ruleId}].`);
    }
    if (strength?.passed === false) lines.push(`BiddyBop uses ${strength.min} HCP as the minimum for this sandwich overcall ` +
      `with your suit length; you have ${strength.hcp} HCP. ` +
      (strength.hcp === strength.min - 1 ? 'Suit quality, playing strength and vulnerability can influence borderline competitive decisions. ' : '') +
      `[${ruleId}].`);
    const shortness = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'openerSuitLength');
    if (shortness?.kind === 'openerSuitLength' && !shortness.passed) lines.push(
      `This selected overcall treatment requires at most two cards in opener's suit; you have ${shortness.actual} [${ruleId}].`);
    return lines;
  }
  for (const { rule } of result.ruleDiagnostics) {
    if (!isEconomicalDirectSuitOvercall(rule, entered) || rule.calls?.includes(entered) !== true) continue;
    const ruleId = rule.id;
    const { check, candidate, strength } = naturalSuitOvercallEvidence(result, ruleId);
    if (check === undefined) continue;
    const lines: string[] = [];
    if (isNaturalOneNtDefenseSuit(rule)) {
      if (check.length < 6) {
        lines.push(`This natural defense of strong 1NT uses a six-card minimum for ${entered}; you have ` +
          `${check.length} cards [${ruleId}].`);
      }
      if (!check.good) {
        lines.push(`Your ${suitPlural(entered)} do not meet BiddyBop's sound-suit standard ` +
          `(${SIMPLE_OVERCALL_SUIT_QUALITY}) [${ruleId}].`);
      }
      if (strength?.passed === false) {
        lines.push(`BiddyBop uses at least ${strength.min} HCP for this natural defense; you have ` +
          `${strength.hcp} [${ruleId}].`);
      }
      return lines;
    }
    if (!check.passed) {
      if (check.length < 5) {
        lines.push(`Your ${check.length} ${suitPlural(entered)} fall short of the five-card ` +
          `minimum for a natural ${entered} overcall [${ruleId}].`);
      } else if (!check.good) {
        lines.push(`Your ${check.length} ${suitPlural(entered)} do not meet the suit-quality ` +
          `standard used here (${SIMPLE_OVERCALL_SUIT_QUALITY}) for a natural ${entered} overcall` +
          `${check.level === 1 ? '; six cards would also qualify by length' : ''} ` +
          `[${ruleId}].`);
      }
    }
    if (candidate?.ruleApplies === false && check.level === 1 &&
        strength?.passed === false) {
      lines.push(`BiddyBop uses 8–17 HCP for its ordinary natural one-level overcall; you have ` +
        `${strength.hcp}. At 7 HCP the trainer permits an unusually good suit with at least ` +
        `two of A/K/Q and the 10 [${ruleId}].`);
    }
    if (candidate?.ruleApplies === false && check.level === 2 &&
        strength?.passed === false) {
      lines.push(`BiddyBop uses ${strength.min}–17 HCP for this natural two-level overcall with a ${check.length}-card suit; ` +
        `you have ${strength.hcp} HCP. ` +
        (strength.hcp === strength.min - 1 ? 'Suit texture, playing strength and vulnerability can influence borderline decisions. ' : '') +
        `[${ruleId}].`);
    }
    return lines;
  }
  return [];
}

function naturalSuitOvercallEvidence(result: BidEvalResult, ruleId: string) {
  const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
  const check = diagnostic?.callEvidence?.naturalOvercallSuit?.find(
    (item) => item.call === result.normalizedCall) ??
    candidate?.callEvidence?.naturalOvercallSuit?.find(
      (item) => item.call === result.normalizedCall);
  return { check, candidate, strength: candidate?.callEvidence?.naturalOvercallStrength };
}

/// Locate the actual evaluated natural notrump call in the specified initial overcall stage.
/// The same printed call has different strength and stopper requirements in different stages.
function findNaturalNtOvercallCandidate (result: BidEvalResult,
    stage: 'overcalling' | 'sandwichOvercalling' | 'balancing', call: '1NT' | '2NT'):
    CandidateCallMatch | undefined {
  return result.ruleDiagnostics.filter(({ rule }) => isNaturalNtOvercall(rule, stage, call))
    .flatMap(({ candidates }) => candidates).find((candidate) => candidate.call === call);
}

function isNaturalNtOvercall (rule: BidRule, stage: 'overcalling' | 'sandwichOvercalling' | 'balancing',
    call: '1NT' | '2NT'): boolean {
  return rule.kind === 'overcall' && rule.auctionContext?.stage === stage &&
    rule.callCategory?.includes('natural') === true && rule.calls?.includes(call) === true;
}

/// Preserve all evaluated stoppers: sandwich 1NT checks two opposing suits rather than one.
function naturalNtOvercallEvidence (candidate: CandidateCallMatch | undefined) {
  const checks = candidate?.callEvidence?.requirements;
  const hcp = checks?.find((item) => item.kind === 'hcp');
  const balanced = checks?.find((item) => item.kind === 'balanced');
  const stopper = checks?.find((item) => item.kind === 'stopper');
  return {
    candidate,
    hcp: hcp?.kind === 'hcp' ? hcp : undefined,
    balanced: balanced?.kind === 'balanced' ? balanced : undefined,
    stopper: stopper?.kind === 'stopper' ? stopper : undefined,
    stoppers: checks?.filter((item): item is Extract<Requirement, { kind: 'stopper' }> =>
      item.kind === 'stopper') ?? [],
  };
}

///
//// Natural defenses against opposing weak-two openings
///

const WEAK_TWO_HONORS = '2 of top 3 honors or 3 of top 5 honors';

/// Use only rule/refiner decisions and point checks that were actually evaluated.
export function getWeakTwoOvercallSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  const { choice, candidate, hcp, points } = weakTwoSuitEvidence(result, rule.id);
  if (choice !== undefined) {
    if (choice.passed !== true || candidate?.ruleApplies !== true ||
        hcp?.passed !== true || points?.passed !== true) return null;
    const lengthPoints = points.actual - hcp.actual;
    const lengthText = `${lengthPoints} length point${lengthPoints === 1 ? '' : 's'}`;
    const economical = choice.call.startsWith('3')
      ? `${choice.call} is the cheapest available ${suitName(choice.call)} bid. ` : '';
    const level = choice.call.startsWith('2') ? 'two' : 'three';
    const honors = overcallHonorText(choice);
    if (honors === null) return null;
    return `Your ${choice.length}-card ${suitName(choice.call)} suit qualifies because ${honors}. ` +
      `You have ${hcp.actual} HCP ` +
      `plus ${lengthText}, totaling ${points.actual} points. ` + economical +
      `That meets the ${points.min}-point and ${choice.requiredLength}-card requirements ` +
      `for a natural ${level}-level overcall [${rule.id}].`;
  }
  if (isNaturalNtOvercall(rule, 'overcalling', '2NT')) {
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findCallDiagnostic(result, rule.id, '2NT').candidate);
    if (candidate?.ruleApplies !== true || hcp?.passed !== true ||
        balanced?.passed !== true || stopper?.passed !== true) return null;
    const doubleAlsoFits = result.ruleDiagnostics.some(({ rule: other, candidates }) =>
      other.kind === 'overcall' &&
      candidates.some(({ call, ruleApplies }) => call === 'Double' && ruleApplies));
    return `Your balanced hand has ${hcp.actual} HCP and a stopper in ` +
      `${namedStopperSuit(stopper)}, meeting the ${strengthRange(hcp)} requirements for a natural ` +
      '2NT overcall. ' + (doubleAlsoFits
        ? 'Although a takeout Double also qualifies, 2NT directly describes your ' +
          'balanced hand and stopper. ' : '') + `[${rule.id}]`;
  }
  return null;
}

/// Report only the checks that actually ran for the student's attempted call.
/// Refinement can reject a suit before HCP and total points are tested.
export function getWeakTwoOvercallFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length !== 0) return [];
  const entered = result.normalizedCall;
  if (entered === '2NT') {
    const { candidate, hcp, balanced, stopper } = naturalNtOvercallEvidence(
      findNaturalNtOvercallCandidate(result, 'overcalling', '2NT'));
    if (candidate === undefined || candidate.ruleApplies ||
        hcp === undefined || balanced === undefined || stopper === undefined) return [];
    const lines: string[] = [];
    if (!hcp.passed) lines.push(`Natural 2NT over a weak two requires ${strengthRange(hcp)}; ` +
      `your hand has ${hcp.actual} [${candidate.rule.id}].`);
    if (!balanced.passed) lines.push(`Natural 2NT over a weak two requires balanced ` +
      `distribution [${candidate.rule.id}].`);
    if (!stopper.passed) lines.push(`Natural 2NT over a weak two requires a ` +
      `stopper in ${namedStopperSuit(stopper)}; your hand lacks one [${candidate.rule.id}].`);
    return lines;
  }
  for (const { rule: { id }, callEvidence } of result.ruleDiagnostics) {
    if (callEvidence?.weakTwoSuit === undefined) continue;
    const { choice, candidate, hcp, points } = weakTwoSuitEvidence(result, id);
    if (choice === undefined) continue;
    if (!choice.isCheapest) {
      if (choice.cheapestCall === null) continue;
      const cheaper = choice.cheapestCall;
      const supported = result.ruleDiagnostics.some(({ candidates }) =>
        candidates.some(({ call, ruleApplies }) => call === cheaper && ruleApplies));
      return [`Over this opening, ${cheaper} is the cheapest available ` +
        `${suitName(choice.call)} bid. ${choice.call} is a jump, rather than ` +
        (supported
          ? `the natural ${cheaper} non-jump overcall supported with this hand. `
          : 'a natural non-jump overcall. ') +
        `This jump requires additional bidding judgment [${id}].`];
    }
    const lines: string[] = [];
    if (choice.length < choice.requiredLength) {
      lines.push(`A natural ${choice.call} overcall after a weak two requires at least ` +
        `${choice.requiredLength} ${suitPlural(choice.call)}; you have ${choice.length} ` +
        `[${id}].`);
    }
    if (!choice.good) {
      lines.push(`Your ${choice.length}-card ${suitName(choice.call)} suit does not meet ` +
        `the suit-quality requirement (${WEAK_TWO_HONORS}) [${id}].`);
    }
    if (candidate?.ruleApplies === false && hcp?.passed === false) {
      lines.push(`A natural ${choice.call} overcall of a weak two requires no more ` +
        `than ${hcp.max} HCP; you have ${hcp.actual} [${id}].`);
    }
    if (candidate?.ruleApplies === false && points?.passed === false) {
      lines.push(`A natural ${choice.call} overcall of a weak two requires at least ` +
        `${points.min} points including length; your hand has ${points.actual} ` +
        `[${id}].`);
    }
    return lines;
  }
  return [];
}

function weakTwoSuitEvidence(result: BidEvalResult, id: string) {
  const { diagnostic, candidate } = findCallDiagnostic(result, id);
  const choice = diagnostic?.callEvidence?.weakTwoSuit?.find(
    ({ call }) => call === result.normalizedCall);
  const checks = candidate?.callEvidence?.requirements;
  const hcp = checks?.find((item) => item.kind === 'hcp');
  const points = checks?.find((item) => item.kind === 'totalPoints');
  return { choice, candidate,
    hcp: hcp?.kind === 'hcp' ? hcp : undefined,
    points: points?.kind === 'totalPoints' ? points : undefined };
}


///
//// Initial DONT overcalls, distinct from partner's DONT advances
///

const DONT_HONORS = '2 of top 3 honors or 3 of top 5 honors';
const DONT_NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven',
                      'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];

/// Use the shape and honor observations captured by the actual applicability function.
export function getDontInitialSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  const { candidate } = findCallDiagnostic(result, rule.id);
  const info = candidate?.callEvidence?.dontInitial;
  if (candidate?.ruleApplies !== true || info === undefined) return null;
  if (info.singleSuit !== null) {
    const suit = info.singleSuit;
    const quality = info.qualityHonors.find((item) => item.suit === suit);
    const honors = quality === undefined ? null : overcallHonorText(quality);
    if (honors === null) return null;
    const evidence = `Your ${dontNumber(info.lengths[suit])} ${dontSuit(suit)} qualify because ` +
      `${honors}. You have ${info.hcp} HCP. `;
    if (candidate.call === 'Double') {
      return evidence + 'With one long non-spade suit and no second four-card suit, Double ' +
        `describes this hand. It is artificial, not a penalty Double [${rule.id}].`;
    }
    if (candidate.call === '2S') {
      return evidence + 'With one long spade suit and no second four-card suit, natural ' +
        `2S describes this hand rather than the artificial Double [${rule.id}].`;
    }
  }
  if (info.twoSuits !== null) {
    const [lower, higher] = info.twoSuits;
    const quality = info.twoSuits.find((suit) => info.qualitySuits.includes(suit));
    if (quality === undefined) return null;
    const qualityHonors = info.qualityHonors.find((item) => item.suit === quality);
    const honors = qualityHonors === undefined ? null : overcallHonorText(qualityHonors);
    if (honors === null) return null;
    const meaning = candidate.call === '2C'
      ? 'Bid 2C to show clubs and an unspecified higher suit.'
      : candidate.call === '2D'
      ? 'Bid 2D to show diamonds and an unspecified major.'
      : 'Bid 2H to show both majors.';
    return `Your ${dontNumber(info.lengths[lower])} ${dontSuit(lower)} and ` +
      `${dontNumber(info.lengths[higher])} ${dontSuit(higher)} meet the two-suit shape ` +
      `requirement. The ${dontSuit(quality)} qualify because ${honors}. ` +
      `Your ${info.hcp} HCP satisfy the 7-HCP minimum. ` +
      `${meaning} [${rule.id}]`;
  }
  return null;
}

/// Report only the rejected DONT call's own checks, and cite an alternative only if it
/// actually survives evaluation. No separate DONT qualification algorithm lives here.
export function getDontInitialFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length !== 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  const diagnostic = result.ruleDiagnostics.find(({ candidates }) => candidates.some(({ call, callEvidence }) =>
    call === entered && callEvidence?.dontInitial !== undefined));
  const candidate = diagnostic?.candidates.find(({ call }) => call === entered);
  const info = candidate?.callEvidence?.dontInitial;
  if (candidate === undefined || candidate.ruleApplies || info === undefined ||
      diagnostic === undefined) return [];
  const lines: string[] = [];
  if (info.hcp < 7) {
    lines.push(`With ${info.hcp} HCP, ${entered} falls below the 7-HCP minimum ` +
      `[${diagnostic.rule.id}].`);
  }
  const suits = ['C', 'D', 'H', 'S'] as const;
  if (entered === 'Double' || entered === '2S') {
    const long = suits.filter((suit) => info.lengths[suit] >= 6);
    const secondFour = long.length === 1 && suits.some((suit) =>
      suit !== long[0] && info.lengths[suit] >= 4);
    if (entered === 'Double' && info.singleSuit === 'S') {
      lines.push('With the DONT convention, Double promises one good long club, diamond ' +
        `or heart suit. A one-suited spade hand uses natural 2S [${diagnostic.rule.id}].`);
    } else if (entered === '2S' && info.lengths.S < 6) {
      lines.push(`With the DONT convention, natural 2S requires six or more spades; ` +
        `you have ${dontNumber(info.lengths.S)} [${diagnostic.rule.id}].`);
    } else if (long.length === 0) {
      lines.push(`With the DONT convention, ${entered} requires one good suit of six or ` +
        `more cards; your longest is ${Math.max(...Object.values(info.lengths))} ` +
        `[${diagnostic.rule.id}].`);
    } else if (long.length === 1 && !info.qualitySuits.includes(long[0]!)) {
      lines.push(`Your ${dontNumber(info.lengths[long[0]!])} ${dontSuit(long[0]!)} do ` +
        `not meet the suit-quality requirement (${DONT_HONORS}) ` +
        `[${diagnostic.rule.id}].`);
    } else if (secondFour) {
      lines.push(`With the DONT convention, ${entered} promises a one-suited hand. ` +
        `You have a second suit of four or more cards [${diagnostic.rule.id}].`);
    } else if (long.length > 1) {
      lines.push(`With the DONT convention, ${entered} promises only one long suit; ` +
        `you have ${long.length} suits of six or more cards [${diagnostic.rule.id}].`);
    }
  } else {
    const lower = entered === '2C' ? 'C' : entered === '2D' ? 'D' : 'H';
    const eligibleHigher = entered === '2C' ? (['D', 'H', 'S'] as const) :
      entered === '2D' ? (['H', 'S'] as const) : (['S'] as const);
    const higher = eligibleHigher.find((suit) => info.lengths[suit] >= 4);
    const four = suits.filter((suit) => info.lengths[suit] >= 4);
    const meaning = entered === '2C' ? 'clubs and a higher suit' :
      entered === '2D' ? 'diamonds and a major' : 'both majors';
    const opening = `With the DONT convention, ${entered} ` +
      `${entered === '2H' ? 'promises' : 'shows'} ${meaning}, at least 5–4. `;
    if (info.lengths[lower] < 4 || higher === undefined) {
      const actual = entered === '2H' && info.lengths.H >= 4
        ? `You have ${dontNumber(info.lengths.H)} hearts but only ` +
          `${dontNumber(info.lengths.S)} spades.`
        : `You have ${dontNumber(info.lengths[lower])} ${dontSuit(lower)} and ` +
          `${higher === undefined ? 'no qualifying four-card higher suit' : 'a higher suit'}.`;
      lines.push(opening + actual + ` [${diagnostic.rule.id}]`);
    } else if (four.length !== 2) {
      lines.push(opening + `You have ${four.length} suits of four or more cards; ` +
        `exactly two are required [${diagnostic.rule.id}].`);
    } else if (info.lengths[lower] + info.lengths[higher] < 9) {
      lines.push(opening + `Your ${dontNumber(info.lengths[lower])} ${dontSuit(lower)} ` +
        `and ${dontNumber(info.lengths[higher])} ${dontSuit(higher)} total only ` +
        `${info.lengths[lower] + info.lengths[higher]} cards; nine are required ` +
        `[${diagnostic.rule.id}].`);
    } else if (!info.qualitySuits.includes(lower) && !info.qualitySuits.includes(higher)) {
      lines.push(opening + `Neither suit meets the suit-quality requirement ` +
        `(${DONT_HONORS}) [${diagnostic.rule.id}].`);
    }
  }
  const alternative = getApplicableCandidateCalls(result).find(({ rule, call, callEvidence }) =>
    rule.id !== diagnostic.rule.id && call !== entered && callEvidence?.dontInitial !== undefined);
  if (alternative !== undefined) {
    const otherCall = alternative.call;
    const name = otherCall === 'Double' ? 'the one-suited DONT Double' :
      otherCall === '2S' ? 'natural DONT 2S' : `the ${otherCall} treatment`;
    lines.push(`Your hand instead qualifies for ${name} [${alternative.rule.id}].`);
  }
  return lines;
}

function dontNumber(n: number): string {
  return DONT_NUMBERS[n] ?? String(n);
}

function dontSuit(suit: 'C' | 'D' | 'H' | 'S'): string {
  return suitPlural(`1${suit}` as Call);
}

///
//// Preemptive jump-overcall explanations
///

const JUMP_OVERCALL_HONORS = 'at least two of the top three honors (A/K/Q) or ' +
  'three of the top five (A/K/Q/J/10)';

/// Explain an actual qualifying jump, not an economical natural overcall at the same level.
export function getJumpOvercallSupportLine(result: BidEvalResult, rule: BidRule): string | null {
  if (result.normalizedCall === null) return null;
  const { check, candidate, hcp } = jumpOvercallEvidence(result, rule.id);
  if (check?.passed !== true || candidate?.ruleApplies !== true || hcp?.passed !== true) {
    return null;
  }
  const range = strengthRange(hcp);
  const economical = getApplicableCandidateCalls(result).find((item) =>
    isEconomicalDirectSuitOvercall(item.rule, item.call) &&
    item.call[1] === result.normalizedCall?.[1] &&
    item.call !== result.normalizedCall);
  const comparison = economical === undefined ? '' :
    ` ${economical.call} also qualifies, showing your ${suitPlural(economical.call)} ` +
    `economically and leaving partner more room to bid.`;
  const honors = overcallHonorText(check);
  if (honors === null) return null;
  return `${result.normalizedCall} is a jump overcall: a cheaper bid in that suit was available. ` +
    `Your ${check.requiredLength}-card ${suitName(result.normalizedCall)} suit qualifies because ${honors}. ` +
    `Your ${hcp.actual} HCP meet the ${range} ` +
    `requirement. This jump is preemptive, showing limited strength and taking away ` +
    `bidding room from the opponents.${comparison} [${rule.id}]`;
}

/// A refinement failure can establish suit length or quality; HCP is explained only if the
/// call survived refinement and the ordinary requirement test actually ran.
export function getJumpOvercallFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  for (const { rule, callEvidence } of result.ruleDiagnostics) {
    if (callEvidence?.jumpOvercallSuit === undefined || rule.calls?.includes(entered) !== true) continue;
    const ruleId = rule.id;
    const { check, candidate, hcp } = jumpOvercallEvidence(result, ruleId);
    // A non-jump never reaches the jump-specific suitability checks.
    if (check === undefined) continue;
    if (check.length !== check.requiredLength) {
      return [`A weak ${entered} jump overcall requires exactly ${check.requiredLength} ` +
        `${suitPlural(entered)}; your hand has ${check.length} [${ruleId}].`];
    }
    if (!check.good) {
      return [`A weak ${entered} jump overcall requires ${JUMP_OVERCALL_HONORS} ` +
        `in the suit. Your ${suitName(entered)} suit does not meet that requirement [${ruleId}].`];
    }
    if (candidate?.ruleApplies === false && hcp?.passed === false) {
      return [`A weak ${entered} jump overcall requires ${strengthRange(hcp)}; ` +
        `your hand has ${hcp.actual} HCP [${ruleId}].`];
    }
  }
  return [];
}



function jumpOvercallEvidence(result: BidEvalResult, ruleId: string) {
  const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
  const check = diagnostic?.callEvidence?.jumpOvercallSuit?.find(
    ({ call }) => call === result.normalizedCall);
  const hcp = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
  return { check, candidate, hcp: hcp?.kind === 'hcp' ? hcp : undefined };
}

///
//// Responses to one-level minor openings
///

/// Supply actual hand facts and the relevant selection principle, leaving the full partnership
/// meaning and forcing obligation to the matching rule's existing meaning and guidance.
export function getMinorResponseSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  const shortMinor = shortMinorResponseRequirements(candidate);
  if (shortMinor !== undefined) {
    const { length, strength, ntShape } = shortMinor;
    const suit = length.suit === 'D' ? 'diamonds' : 'clubs';
    const force = rule.callCategory?.includes('gameForcing') === true ? 'forces the partnership to game' : 'forces opener to bid once';
    return [`Your ${strength.actual} HCP warrant a forcing continuation.  You have no ordinary four-card new suit, and ` +
      (ntShape === undefined ? 'your strength exceeds the ordinary direct 3NT response range. ' :
        'your distribution does not qualify for an ordinary balanced NT response. ') +
      `Bid your three ${suit} to keep the auction open.  This response ${force}.  ` +
      `If opener raises, remember that an eight-card fit is not necessarily established [${rule.id}].`];
  }
  const selection = diagnostic?.callEvidence?.minorResponseSelection;
  if (selection !== undefined) {
    const lines: string[] = [];
    if (hcp !== undefined) {
      lines.push(`Your ${hcp.actual} HCP meet the ${hcp.min}-HCP minimum for a one-level new-suit response ` +
        `[${rule.id}].`);
    }
    // The strength explanation already identifies the rule when that line is present.
    const ruleId = lines.length === 0 ? ` [${rule.id}]` : '';
    lines.push(minorSuitSelectionText(selection, result.normalizedCall) + ruleId);
    const jumpAlternative = qualifyingResponderJumpShift(result, rule);
    if (jumpAlternative !== null) lines.push(jumpAlternative);
    return lines;
  }
  if (isOneLevelMinorResponse(rule) && candidate.call.endsWith('NT') &&
      rule.callCategory?.includes('natural') === true && hcp !== undefined) {
    return [`Your ${hcp.actual} HCP and balanced hand with no four-card major meet the ` +
      `${strengthRange(hcp)} requirements for ${result.normalizedCall} after a minor opening ` +
      `[${rule.id}].`];
  }
  const clubLength = minorRequirement(candidate, 'suitLength');
  if (isNaturalTwoClubResponseToOneDiamond(rule) && hcp !== undefined &&
      clubLength?.actual !== undefined && clubLength.min !== undefined) {
    return [`Your ${hcp.actual} HCP and ${clubLength.actual} clubs meet the ${strengthRange(hcp)} ` +
      `and ${clubLength.min}-card suit requirements ` +
      `for 2C under the selected ${rule.callCategory?.includes('gameForcing') === true ?
        'two-over-one game-forcing' : 'Standard forcing'} treatment [${rule.id}].`];
  }
  const support = minorRequirement(candidate, 'minorSupport');
  if (support !== undefined && hcp !== undefined) {
    if (minorRequirement(candidate, 'noFourCardMajor') !== undefined) {
      return [`Your ${hcp.actual} HCP and ${support.actual}-card ` +
        `${support.suit === 'C' ? 'club' : 'diamond'} support qualify for this ` +
        `${rule.callCategory?.includes('invitational') === true ? 'invitational' : 'minimum'} minor raise. ` +
        `The treatment requires no four-card major. ` +
        minorResponseFitText(support.suit, support.actual) + ` [${rule.id}].`];
    }
    const newSuit = minorRequirement(candidate, 'suitLength');
    if (newSuit !== undefined) {
      return [`With ${hcp.actual} HCP, ${support.actual}-card support for partner's ` +
        `${support.suit === 'C' ? 'clubs' : 'diamonds'}, and a ${newSuit.actual}-card new suit, ` +
        `start with a forcing ${result.normalizedCall} response and show the minor support later. ` +
        minorResponseFitText(support.suit, support.actual) + ` [${rule.id}].`];
    }
  }
  if (isOneLevelMinorResponse(rule) && candidate.call === 'Pass' && hcp !== undefined) {
    return [`With ${hcp.actual} HCP, you are below the 6-HCP minimum for an ordinary ` +
      `response to a minor opening [${rule.id}].`];
  }
  return [];
}

/// Convenient-minor openings promise at least three cards; diamonds are usually four or longer.
function minorResponseFitText(suit: 'C' | 'D', support: number): string {
  const name = suit === 'D' ? 'diamonds' : 'clubs';
  return `Opener promises at least three ${name}, so your ${support} guarantee at least ${support + 3} combined ${name}.` +
    (suit === 'D' ? ` Opener usually has four or more diamonds, so the fit is often ${support + 4} or longer.` : '');
}

/// Describe only the attempted response and its actual evaluated requirements or refinement.
/// An eliminated suit isn't assigned an HCP failure when it never reached that check.
export function getMinorResponseFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  const lines: string[] = [];
  const newSuit = result.ruleDiagnostics.find((item) =>
    item.callEvidence?.minorResponseSelection !== undefined);
  const selection = newSuit?.callEvidence?.minorResponseSelection;
  if (selection !== undefined && newSuit?.rule.calls?.includes(entered)) {
    const considered = selection.considered.find(({ call }) => call === entered);
    if (considered !== undefined && considered.length < 4) {
      lines.push(`An ordinary one-level new-suit response requires at least four cards in the bid suit; ` +
        `you have ${considered.length} [${newSuit.rule.id}].`);
    } else if (considered !== undefined && !selection.retainedCalls.includes(entered) &&
               selection.preferredCall !== null) {
      const selected = newSuit.candidates.find(({ call }) => call === selection.preferredCall);
      if (selected?.ruleApplies === true) {
        lines.push(minorSuitSelectionText(selection, entered) + ` [${newSuit.rule.id}]`);
      }
    } else {
      const candidate = newSuit.candidates.find(({ call }) => call === entered);
      const hcp = candidate === undefined ? undefined : minorRequirement(candidate, 'hcp');
      if (hcp?.passed === false) {
        lines.push(`A one-level new-suit response requires at least ${hcp.min} HCP; ` +
          `you have ${hcp.actual} [${newSuit.rule.id}].`);
      }
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    const ruleId = diagnostic.rule.id;
    const candidate = diagnostic.candidates.find((item) => item.call === entered);
    if (candidate?.ruleApplies !== false) continue;
    const shortMinor = shortMinorResponseRequirements(candidate);
    if (shortMinor !== undefined) {
      const { length, strength, noMajor, unpassed, ntShape } = shortMinor;
      if (!length.passed) continue;
      if (!unpassed.passed) lines.push(`The short minor fallback is for an unpassed responder [${ruleId}].`);
      if (!strength.passed) lines.push(`The three-card minor fallback requires ${strength.min}+ HCP; you have ${strength.actual} [${ruleId}].`);
      if (!noMajor.passed) lines.push(`Respond in your four-card or longer major instead of using the short minor fallback [${ruleId}].`);
      if (ntShape?.passed === false && noMajor.passed) {
        lines.push(`Your balanced ${strength.actual} HCP qualify for the ordinary direct 3NT response; a short minor is unnecessary [${ruleId}].`);
      }
      continue;
    }
    const hcp = minorRequirement(candidate, 'hcp');
    const support = minorRequirement(candidate, 'minorSupport');
    const noMajor = minorRequirement(candidate, 'noFourCardMajor');
    const balanced = minorRequirement(candidate, 'balanced');
    const suitLength = minorRequirement(candidate, 'suitLength');
    // Strong minor support via a new suit has separate general guidance.  Diagnose only
    // natural NT, ordinary raises, Pass, and the direct natural 2C treatments here.
    const raise = support !== undefined && noMajor !== undefined;
    const twoClubs = isNaturalTwoClubResponseToOneDiamond(diagnostic.rule);
    const naturalNt = entered.endsWith('NT') && diagnostic.rule.callCategory?.includes('natural') === true;
    if (!twoClubs && (!isOneLevelMinorResponse(diagnostic.rule) ||
        (!raise && !naturalNt && entered !== 'Pass'))) continue;
    if (hcp?.passed === false) {
      lines.push(`${entered} under this treatment requires ${strengthRange(hcp)}; ` +
        `you have ${hcp.actual} HCP [${ruleId}].`);
    }
    if (support?.passed === false) {
      lines.push(`Raising partner's ${support.suit === 'C' ? 'clubs' : 'diamonds'} here requires ` +
        `at least ${support.min}-card support; you have ${support.actual} [${ruleId}].`);
    }
    if (noMajor?.passed === false) {
      lines.push(`With a four-card major, respond in that major before choosing ` +
        `${raise ? 'a minor raise' : 'notrump'} [${ruleId}].`);
    }
    if (balanced?.passed === false) {
      lines.push(`${entered} as a natural notrump response requires a balanced hand ` +
        `[${ruleId}].`);
    }
    if (suitLength?.passed === false && suitLength.min !== undefined && twoClubs) {
      lines.push(`An ordinary natural 2C response to 1D requires at least ${suitLength.min} clubs; ` +
        `you have ${suitLength.actual} [${ruleId}].`);
    }
  }
  return lines;
}

function isOneLevelMinorResponse (rule: BidRule): boolean {
  return rule.kind === 'responseBid' && rule.auctionContext?.stage === 'responding' &&
    rule.auctionContext.openerLevel === 1 && rule.auctionContext.openerStrain === 'minor';
}

/// The natural 2C response to 1D has distinct Standard and 2/1 strength requirements.
function isNaturalTwoClubResponseToOneDiamond (rule: BidRule): boolean {
  return rule.kind === 'responseBid' && rule.auctionContext?.stage === 'responding' &&
    rule.auctionContext.auction?.length === 1 && rule.auctionContext.auction[0] === '1D' &&
    rule.calls?.includes('2C') === true && rule.agreement?.setting === 'twoLevelNewSuitResponse';
}

/// Recognize the fallback by its auction and evaluated requirements, not its rule ID.
/// The same evidence serves successful and unsuccessful calls; no private bid flag is retained.
function shortMinorResponseRequirements (candidate: CandidateCallMatch) {
  const auction = candidate.rule.auctionContext;
  const length = minorRequirement(candidate, 'suitLength');
  const strength = minorRequirement(candidate, 'hcp');
  const noMajor = minorRequirement(candidate, 'noFourCardMajor');
  const unpassed = minorRequirement(candidate, 'responderPreviouslyPassed');
  if (auction?.stage !== 'responding' || auction.auction?.length !== 1 ||
      !((auction.auction[0] === '1C' && candidate.call === '1D' && length?.suit === 'D') ||
        (auction.auction[0] === '1D' && candidate.call === '2C' && length?.suit === 'C')) ||
      length?.exact !== 3 || strength?.min === undefined ||
      noMajor === undefined || unpassed === undefined) return undefined;
  const ntShape = candidate.callEvidence?.requirements?.find((item) =>
    item.kind === 'shapeProperty' && item.property === 'balanced' && item.required === false);
  return { length, strength, noMajor, unpassed, ntShape };
}

function minorRequirement<K extends Requirement['kind']>(candidate: CandidateCallMatch,
                                                         kind: K): Extract<Requirement, { kind: K }> | undefined {
  return candidate.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: K }> => item.kind === kind);
}



function minorSuitSelectionText(
  selection: NonNullable<CallEvidence['minorResponseSelection']>, entered: Call): string {
  const preferred = selection.preferredCall;
  if (preferred === null) return 'No four-card new suit is available at the one level.';
  if (selection.reason === 'equal-four-majors') {
    return `With two four-card majors, respond up the line: 1H before 1S. ` +
      `${entered === preferred ? 'Both are supported.' : 'Your 1S is supported, but 1H comes first.'}`;
  }
  if (selection.reason === 'equal-long-majors') {
    return `With equally long majors of at least five cards, bid the higher-ranking suit ` +
      `first: ${preferred}.`;
  }
  if (selection.reason === 'longer-major') {
    return `With both majors at least four cards, bid the longer major first: ${preferred}.`;
  }
  if (selection.reason === 'major-first') {
    if (selection.longerDiamondAlternative && entered === '1D') {
      return `A longer diamond suit also permits 1D as an alternative with minimum responding ` +
        `values, but ${preferred} is preferred to search for a major-suit fit.`;
    }
    return `Show a four-card-or-longer major first to look for a major-suit fit: ${preferred}.` +
      (selection.longerDiamondAlternative ? ' A longer 1D is also supported as an alternative.' : '');
  }
  return `Respond in a longest available new suit of at least four cards: ${preferred}.`;
}

///
//// Strong support for partner's one-level major
///

/// These exact IDs distinguish the two new-suit routes and the specific Jacoby, splinter,
/// weak game, and exceptional limit-raise treatments.  Coordinate strongMajorSupportLines(),
/// strongMajorSupportFailureLines(), majorOpeningForResponse(), and getMajorSupportLines()
/// with those declarations; the failure loop also preserves their teaching order.
const STRONG_MAJOR_NEW_SUIT_IDS = [
  'respond-to-major-w/-three-card-support-13plus-bid-new-suit-then-raise',
  'respond-to-major-w/-four-card-support-13plus-bid-new-suit-then-raise',
];
const STRONG_MAJOR_JACOBY_ID = 'respond-to-major-w/-support-jacoby-2nt-agreement';
const STRONG_MAJOR_SPLINTER_ID = 'respond-to-major-w/-support-splinter';
const STRONG_MAJOR_PREEMPT_ID = 'respond-to-major-w/-support-preemptive-game-raise';
const STRONG_MAJOR_LIMIT_FALLBACK_ID = 'respond-to-major-w/-support-long-fit-13-limit-raise-fallback';
const STRONG_MAJOR_IDS = [
  ...STRONG_MAJOR_NEW_SUIT_IDS, STRONG_MAJOR_JACOBY_ID, STRONG_MAJOR_SPLINTER_ID,
  STRONG_MAJOR_PREEMPT_ID, STRONG_MAJOR_LIMIT_FALLBACK_ID,
];





/// Return additional instruction only when the actual call qualified under its strong-support rule.
function strongMajorSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!STRONG_MAJOR_IDS.includes(rule.id)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const points = minorRequirement(candidate, 'totalPoints');
  const support = minorRequirement(candidate, 'partnerSupport');
  if (points === undefined || support === undefined) return [];
  const opener = majorOpeningForResponse(result);
  if (opener === null) return [];
  const major = majorSuitName(opener[1] as 'H' | 'S');
  const call = result.normalizedCall;
  if (call === null) return [];
  const value = supportPointText(points);
  if (STRONG_MAJOR_NEW_SUIT_IDS.includes(rule.id)) {
    const route = diagnostic?.callEvidence?.majorGameForceNewSuit;
    const selected = route?.considered.find((item) => item.call === call);
    if (selected === undefined || !route?.retainedCalls.includes(call)) return [];
    const first = `${call} begins the game-forcing support sequence; later raise partner's ` +
      `${major} to at least game. Your initial new-suit bid does not yet show the major fit.`;
    if (route.reason === 'three-card-minor-fallback') {
      return [`With ${value} and ${support.actual} ${major}, no new suit meets the normal ` +
        `response-length requirements. The ${call} response on just three ` +
        `${call[1] === 'C' ? 'clubs' : 'diamonds'} is a rare fallback, not a routine ` +
        `promise of four cards. ${first} The trainer includes this judgment-dependent ` +
        `option for educational value; it cannot guarantee this is the right choice. ` +
        `Use it only if you judge that this hand and auction merit it [${rule.id}].`];
    }
    return [`With ${value} and ${support.actual} ${major}, your ${selected.length}-card ` +
      `new suit qualifies for ${call} (at least ${selected.requiredLength} cards). ${first} ` +
      `[${rule.id}].`];
  }
  if (rule.id === STRONG_MAJOR_JACOBY_ID) {
    const splinter = result.ruleDiagnostics.find(({ rule: otherRule }) =>
      otherRule.id === STRONG_MAJOR_SPLINTER_ID);
    const splinterCall = splinter?.candidates.find((item) => item.ruleApplies)?.call;
    return [`With ${value} and ${support.actual} ${major}, ${call} is the agreed ` +
      `Jacoby 2NT response: an artificial game-forcing raise, not an offer to play in ` +
      `notrump. It promises at least four trumps and asks opener to describe their hand ` +
      `before choosing the final contract.` +
      (splinterCall === undefined ? '' : ` ${splinterCall} is also supported and ranked ahead ` +
        `of Jacoby 2NT because the splinter immediately shows shortness.`) + ` [${rule.id}].`];
  }
  if (rule.id === STRONG_MAJOR_SPLINTER_ID) {
    const short = minorRequirement(candidate, 'suitLength');
    if (short === undefined) return [];
    const shortSuit = ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' } as const)[
      call[1] as 'C' | 'D' | 'H' | 'S'];
    if (shortSuit === undefined) return [];
    const alternative = result.ruleDiagnostics.some(({ rule: otherRule, candidates }) =>
      (STRONG_MAJOR_NEW_SUIT_IDS.includes(otherRule.id) ||
       otherRule.id === STRONG_MAJOR_JACOBY_ID) &&
      candidates.some((item) => item.ruleApplies));
    return [`With ${value}, ${support.actual} ${major}, and ` +
      `${short.actual === 0 ? `a void in ${shortSuit}` : `a singleton in ${shortSuit}`}, ` +
      `${call} is a splinter: an artificial double jump showing game-forcing ${major} ` +
      `support and shortness in ${shortSuit}, not a ${shortSuit} suit. ` +
      (alternative ? 'It takes preference over another qualifying game-force route ' +
        'because it describes your shortness immediately. ' : '') + `[${rule.id}].`];
  }
  if (rule.id === STRONG_MAJOR_PREEMPT_ID) {
    return [`With ${value} and ${support.actual} ${major}, a direct ${call} is a weak, ` +
      `nonforcing preemptive raise to game. Your long trump fit makes it harder for ` +
      `the opponents to compete; this bid does not promise game-forcing strength ` +
      `[${rule.id}].`];
  }
  if (rule.id === STRONG_MAJOR_LIMIT_FALLBACK_ID) {
    if (diagnostic?.callEvidence?.longMajorLimitFallback?.reason !== 'qualified') return [];
    return [`With ${value} and ${support.actual} ${major}, you have game-going support ` +
      `values, but no suitable new-suit response to start the agreed game-forcing ` +
      `sequence. The usual limit raise (${opener}–${call}) shows 11–12 support points; ` +
      `this exceptional ${call} is a conservative, nonforcing invitation with 13. ` +
      `Opener may Pass or accept with extra values [${rule.id}].`];
  }
  return [];
}

/// Diagnose only the attempted treatment. An agreement-disabled rule cannot establish a
/// failure, and a refiner's excluded call is not misreported as having failed a hand constraint.
function strongMajorSupportFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  const lines: string[] = [];
  const opener = majorOpeningForResponse(result);
  // The three-card and four-card game-force rules can reject the same new-suit length.
  // Report that one hand fact once; leave other rule-specific failures independent.
  let reportedNewSuitLengthFailure = false;
  if (entered === '2NT' && opener !== null &&
      result.ruleDiagnostics.some(({ rule }) => rule.id === STRONG_MAJOR_NEW_SUIT_IDS[1]) &&
      !result.ruleDiagnostics.some(({ rule }) => rule.id === STRONG_MAJOR_JACOBY_ID)) {
    lines.push(`You appear to have bid Jacoby 2NT, but it is not your game-force major-support agreement. ` +
      `With game-forcing support, the agreed route is to bid a qualifying new suit ` +
      `and later raise opener's ${majorSuitName(opener[1] as 'H' | 'S')} to game ` +
      `[${STRONG_MAJOR_NEW_SUIT_IDS[1]}].`);
  }
  for (const ruleId of STRONG_MAJOR_IDS) {
    // A constructive major-game response after a jump overcall needs only three trumps.
    // Do not substitute the separate weak game's five-trump failure for this auction.
    if (ruleId === STRONG_MAJOR_PREEMPT_ID &&
        result.ruleDiagnostics.some(({ rule, candidates }) => isNaturalJumpOvercallResponse(rule) &&
          candidates.some((item) => item.call === entered && item.call[0] === '4'))) continue;
    const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
    if (diagnostic === undefined || !diagnostic.rule.calls?.includes(entered)) continue;
    // The narrow 13-point fallback only describes direct 3M, never an unrelated 3M splinter.
    if (ruleId === STRONG_MAJOR_LIMIT_FALLBACK_ID &&
        (opener === null || entered !== `3${opener[1]}`)) continue;
    const points = candidate === undefined ? undefined : minorRequirement(candidate, 'totalPoints');
    const support = candidate === undefined ? undefined : minorRequirement(candidate, 'partnerSupport');
    const short = candidate === undefined ? undefined : minorRequirement(candidate, 'suitLength');
    if (ruleId === STRONG_MAJOR_LIMIT_FALLBACK_ID) {
      const fallback = diagnostic.callEvidence?.longMajorLimitFallback;
      // Only identify an available game force when the special fallback's 13-point, 6+ support
      // requirements were actually established by a companion evaluated response.
      const ordinary = findCallDiagnostic(result, 'respond-to-major-w/-support-limit-raise-four-card');
      const ordinaryPoints = ordinary.candidate === undefined ? undefined :
        minorRequirement(ordinary.candidate, 'totalPoints');
      const ordinarySupport = ordinary.candidate === undefined ? undefined :
        minorRequirement(ordinary.candidate, 'partnerSupport');
      if (fallback?.reason === 'new-suit-available' && ordinaryPoints?.actual === 13 &&
          ordinarySupport?.actual !== undefined && ordinarySupport.actual >= 6) {
        const alternative = fallback.alternativeCalls.join(' or ');
        lines.push(`The ordinary 11–12-support-point limit raise (${opener}–${entered}) ` +
          `invites game and lets opener Pass. With 13 support points, the selected ` +
          `treatment instead offers ${alternative} to start a game-forcing sequence.` +
          (fallback.alternativeIsRareThreeCardMinor
            ? ` This is a rare three-card-minor fallback, exposed for judgment and learning; ` +
              `the trainer cannot guarantee it is the best practical choice.`
            : ` That makes the direct invitation too conservative under this treatment.`) +
          ` [${ruleId}].`);
      } else if (fallback?.reason === 'shortness' && ordinaryPoints?.actual === 13 &&
                 ordinarySupport?.actual !== undefined && ordinarySupport.actual >= 6) {
        lines.push(`The exceptional 13-point ${entered} limit-raise fallback does not ` +
          `apply with an outside singleton or void; that shortness calls for separate ` +
          `game-going judgment [${ruleId}].`);
      }
      if (candidate?.ruleApplies === false && points?.passed === false &&
          support?.passed !== false) {
        lines.push(`This exceptional ${entered} limit raise requires exactly 13 support ` +
          `points; you have ${points.actual} [${ruleId}].`);
      }
      continue;
    }
    if (STRONG_MAJOR_NEW_SUIT_IDS.includes(ruleId)) {
      const route = diagnostic.callEvidence?.majorGameForceNewSuit;
      const considered = route?.considered.find(({ call }) => call === entered);
      if (considered !== undefined && !route?.retainedCalls.includes(entered)) {
        if (considered.length < considered.requiredLength && !reportedNewSuitLengthFailure) {
          // The refiner may retain a suit even when this hand fails the 13-point game force.
          // Name alternatives only if the complete bidding evaluation qualified them.
          const alternatives = [...new Set(getApplicableCandidateCalls(result)
            .filter(({ rule }) => STRONG_MAJOR_NEW_SUIT_IDS.includes(rule.id))
            .map(({ call }) => call))].filter((call) => call !== entered);
          const alternative = alternatives.join(' or ');
          const otherRoute = alternative === '' ? '' :
            route?.reason === 'three-card-minor-fallback'
              ? ` The exceptional three-card-minor response (${alternative}) is offered ` +
                `for judgment, not guaranteed as the best choice.`
              : ` A normally qualifying new-suit response (${alternative}) is available instead.`;
          lines.push(`${entered} normally needs at least ${considered.requiredLength} cards in ` +
            `the new suit; you have ${considered.length}.${otherRoute} [${ruleId}].`);
          reportedNewSuitLengthFailure = true;
        }
        continue;
      }
    }
    if (candidate?.ruleApplies !== false) continue;
    if (support?.passed === false) {
      const count = support.min === 3 ? 'three' : support.min === 4 ? 'four' :
        support.min === 5 ? 'five' : `${support.min}`;
      const amount = `${support.min === support.max ? 'exactly' : 'at least'} ${count} trumps`;
      lines.push(`${entered} under this support treatment requires ${amount}; ` +
        `you have ${support.actual} [${ruleId}].`);
    } else if (points?.passed === false) {
      const amount = points.min === undefined ? `at most ${points.max}` :
        points.max === undefined ? `at least ${points.min}` : `${points.min}–${points.max}`;
      lines.push(`${entered} under this treatment requires ${amount} support points; ` +
        `you have ${points.actual} [${ruleId}].`);
    } else if (short?.passed === false && ruleId === STRONG_MAJOR_SPLINTER_ID) {
      lines.push(`A ${entered} splinter requires a singleton or void in the bid suit; ` +
        `you have ${short.actual} cards there [${ruleId}].`);
    }
  }
  return lines;
}

function majorSuitName(suit: 'H' | 'S'): string {
  return suit === 'H' ? 'hearts' : 'spades';
}

function majorOpeningForResponse(result: BidEvalResult): '1H' | '1S' | null {
  const check = result.ruleDiagnostics
    .filter(({ rule }) => STRONG_MAJOR_IDS.includes(rule.id))
    .flatMap(({ candidates }) => candidates)
    .flatMap(({ callEvidence }) => callEvidence?.requirements ?? [])
    .find((item) => item.kind === 'partnerSupport' &&
      (item.suit === 'H' || item.suit === 'S'));
  if (check?.kind !== 'partnerSupport' || check.suit === undefined) return null;
  return check.suit === 'H' ? '1H' : '1S';
}

///
//// Responses supporting partner's one-level major
///

/// These IDs select the ordinary major-support routes and the separate weak no-fit Pass.
/// Coordinate getMajorSupportLines() and getMajorSupportFailureLines() with their declarations;
/// the three-card routes distinguish forcing 1NT, nonforcing 1NT, and showing spades first.
const BASIC_MAJOR_SUPPORT_IDS = [
  'respond-to-major-w/-support-pass-0-5',
  'respond-to-major-w/-pass-0-5',
  'respond-to-major-w/-support-simple-raise',
  'respond-to-major-w/-support-limit-raise-four-card',
  'respond-to-major-w/-support-limit-raise-three-card',
  'respond-to-major-w/-support-limit-raise-three-card-nonforcing-1nt-fallback',
  'respond-to-major-w/-support-limit-raise-three-card-new-suit-first',
];
const THREE_CARD_MAJOR_ROUTE_IDS = [
  'respond-to-major-w/-support-limit-raise-three-card',
  'respond-to-major-w/-support-limit-raise-three-card-nonforcing-1nt-fallback',
  'respond-to-major-w/-support-limit-raise-three-card-new-suit-first',
];

function supportPointText(points: Extract<Requirement, { kind: 'totalPoints' }>): string {
  if (points.hcp === undefined) return `${points.actual} support points`;
  const shortage = points.actual - points.hcp;
  if (shortage === 0) return `${points.hcp} HCP, giving ${points.actual} support points`;
  return `${points.hcp} HCP plus ${shortage} shortage ${shortage === 1 ? 'point' : 'points'}, ` +
    `giving ${points.actual} support points`;
}

/// Explain the actual successful support route; keep its full meaning and forcing status in the
/// rule declaration rather than inferring them from a generic call category.
export function getMajorSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (STRONG_MAJOR_IDS.includes(rule.id)) return strongMajorSupportLines(result, rule);
  if (!BASIC_MAJOR_SUPPORT_IDS.includes(rule.id)) return [];
  const { candidate, diagnostic } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const points = minorRequirement(candidate, 'totalPoints');
  const support = minorRequirement(candidate, 'partnerSupport');
  const hcp = minorRequirement(candidate, 'hcp');
  if (rule.id === 'respond-to-major-w/-pass-0-5' && hcp !== undefined) {
    return [`With ${hcp.actual} HCP and fewer than three trumps, you lack the 6 HCP ` +
      `for an ordinary response [${rule.id}].`];
  }
  if (points === undefined || support === undefined) return [];
  if (rule.id === 'respond-to-major-w/-support-pass-0-5') {
    return [`With ${supportPointText(points)} and ${support.actual} trumps, ` +
      `Pass is supported because you have no more than 5 support points [${rule.id}].`];
  }
  if (rule.id === 'respond-to-major-w/-support-simple-raise') {
    return [`Your hand has ${supportPointText(points)} and ${support.actual} trumps, qualifying ` +
      `for the 6–10-point simple raise. Opener may Pass this nonforcing response [${rule.id}].`];
  }
  if (rule.id === 'respond-to-major-w/-support-limit-raise-four-card') {
    return [`Your hand has ${supportPointText(points)} and ${support.actual} trumps, qualifying ` +
      `for the 11–12-point invitational limit raise. Opener may Pass with minimum values ` +
      `or bid game with extras [${rule.id}].`];
  }
  if (!THREE_CARD_MAJOR_ROUTE_IDS.includes(rule.id)) return [];
  const route = diagnostic?.callEvidence?.majorSupportRoute;
  if (route?.reason === 'spades-first' && result.normalizedCall === '1S') {
    return [`With ${supportPointText(points)} and exactly three hearts, you have ` +
      `invitational heart support. Show your ${route.spadeLength}-card spade suit with ` +
      `forcing 1S first, then invite in hearts after opener rebids [${rule.id}].`];
  }
  if (route?.reason === 'one-nt-fallback' && result.normalizedCall === '1NT') {
    const forcing = rule.id === 'respond-to-major-w/-support-limit-raise-three-card';
    return [`With ${supportPointText(points)} and exactly three trumps, use 1NT before ` +
      `showing invitational support. ${forcing
        ? 'Under the forcing 1NT agreement, opener must bid again if there is no interference.'
        : route.responderPreviouslyPassed === true
          ? 'As a previously passed hand, your 1NT is nonforcing; opener may Pass. If opener continues, you can invite later.'
          : 'Under the nonforcing 1NT agreement, opener may Pass; if opener continues, you can invite later.'} ` +
      `[${rule.id}].`];
  }
  return [];
}

/// Diagnose only the entered simple/limit major raise or a modeled three-card support route.
/// An excluded 1NT route is not called a failed hand requirement; the spade-first selection is
/// recorded by its refiner and the alternative supported 1S is shown separately.
export function getMajorSupportFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const entered = result.normalizedCall;
  const lines: string[] = strongMajorSupportFailureLines(result);
  const supportedSpadesFirst = getApplicableCandidateCalls(result).some((item) =>
    item.call === '1S' &&
    item.rule.id === 'respond-to-major-w/-support-limit-raise-three-card-new-suit-first');
  for (const ruleId of BASIC_MAJOR_SUPPORT_IDS) {
    const { candidate, diagnostic } = findCallDiagnostic(result, ruleId);
    if (candidate === undefined && entered === '1NT' && supportedSpadesFirst &&
        ruleId === 'respond-to-major-w/-support-limit-raise-three-card-nonforcing-1nt-fallback' &&
        diagnostic?.callEvidence?.majorSupportRoute?.reason === 'spades-first') {
      lines.push(`With four or more spades after partner opens 1H, respond 1S first ` +
        `and plan an invitational heart raise later [${ruleId}].`);
      continue;
    }
    if (candidate?.ruleApplies !== false) continue;
    const points = minorRequirement(candidate, 'totalPoints');
    const support = minorRequirement(candidate, 'partnerSupport');
    const hcp = minorRequirement(candidate, 'hcp');
    if (points?.passed === false) {
      const fallback = result.ruleDiagnostics.find(({ rule }) =>
        rule.id === STRONG_MAJOR_LIMIT_FALLBACK_ID)?.callEvidence?.longMajorLimitFallback;
      const specialized13PointExplanation = ruleId === 'respond-to-major-w/-support-limit-raise-four-card' &&
        points.actual === 13 && support?.actual !== undefined && support.actual >= 6 &&
        (fallback?.reason === 'new-suit-available' || fallback?.reason === 'shortness');
      if (!specialized13PointExplanation) {
        lines.push(`${entered} under this treatment requires ${strengthRange(points, 'support')}; your hand has ${points.actual} support points [${ruleId}].`);
      }
    }
    if (support?.passed === false) {
      const range = support.min === support.max ? `exactly ${support.min}` :
        support.max !== undefined ? `${support.min ?? 0}–${support.max}` :
        `at least ${support.min}`;
      lines.push(`${entered} under this treatment requires ${range} cards in partner's major; ` +
        `you have ${support.actual} [${ruleId}].`);
    }
    if (hcp?.passed === false) {
      lines.push(`Pass under this weak-response treatment requires at most 5 HCP; ` +
        `your hand has ${hcp.actual} [${ruleId}].`);
    }
  }
  return lines;
}

/// Explain direct 3NT after a major opening using the evaluated flat-hand checks.
/// An alternative new-suit route is mentioned only if it actually qualifies.
/// The exact direct-3NT and three-card new-suit route IDs select the intended comparison,
/// not every natural game bid or every game-forcing suit response.
export function getMajorDirectThreeNtLines(result: BidEvalResult, rule: BidRule): string[] {
  if (rule.id !== 'respond-to-major-w/-3nt-flat-13-15') return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  const support = minorRequirement(candidate, 'partnerSupport');
  const shape = minorRequirement(candidate, 'fourThreeThreeThree');
  const otherMajor = minorRequirement(candidate, 'suitLength');
  if (hcp?.passed !== true || support?.passed !== true || shape?.passed !== true ||
      otherMajor?.passed !== true || support.suit === undefined ||
      support.actual === undefined) return [];
  const major = suitPlural(`1${support.suit}` as Call);
  const alternatives = getApplicableCandidateCalls(result).filter((item) =>
    item.rule.id === 'respond-to-major-w/-three-card-support-13plus-bid-new-suit-then-raise' &&
    item.call !== result.normalizedCall).map((item) => item.call);
  const otherRoute = alternatives.length === 0 ? '' :
    ` A game-forcing ${alternatives.join(' or ')} response also qualifies; ` +
    `that new-suit route can be followed by a raise of opener's ${major} to game.`;
  return [`Your ${hcp.actual} HCP, ${shape.distribution} distribution, and exactly ` +
    `${support.actual} ${major} meet the requirements for direct 3NT. This shows ` +
    `a very flat, game-going hand with at least an eight-card fit in ${major}; ` +
    `opener may Pass or continue in ${major}.${otherRoute} [${rule.id}].`];
}

/// Explain only failed requirements of an attempted direct 3NT after a major opening.
/// Shape and support decisions are preserved by the bidding rule, not redone here.
/// The exact direct-3NT and Jacoby IDs identify this specific flat-hand/fit comparison.
export function getMajorDirectThreeNtFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== '3NT' || result.userCallMatchingRules.length > 0) return [];
  const ruleId = 'respond-to-major-w/-3nt-flat-13-15';
  const { candidate } = findCallDiagnostic(result, ruleId);
  if (candidate?.ruleApplies !== false) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  const support = minorRequirement(candidate, 'partnerSupport');
  const otherMajor = minorRequirement(candidate, 'suitLength');
  const shape = minorRequirement(candidate, 'fourThreeThreeThree');
  // Most weak or strong hands have enough information in the general meaning and
  // supported alternatives; reserve this diagnostic for a genuine 13–15 HCP near miss.
  if (hcp?.passed !== true) return [];
  if (support?.passed === false && support.suit !== undefined &&
      support.actual !== undefined) {
    const jacoby = getApplicableCandidateCalls(result).some((item) =>
      item.rule.id === 'respond-to-major-w/-support-jacoby-2nt-agreement' &&
      item.call === '2NT');
    return [`Direct 3NT requires exactly three ${suitPlural(`1${support.suit}` as Call)} ` +
      `in support of opener; you have ${support.actual}.` +
      (jacoby ? ' Jacoby 2NT also qualifies with your game-forcing support.' : '') +
      ` [${ruleId}].`];
  }
  if (otherMajor?.passed === false && otherMajor.suit !== undefined &&
      otherMajor.actual !== undefined) {
    return [`Direct 3NT does not allow four cards in the other major; ` +
      `you have ${otherMajor.actual} ${suitPlural(`1${otherMajor.suit}` as Call)} ` +
      `[${ruleId}].`];
  }
  if (shape?.passed === false) {
    return [`Direct 3NT requires 4-3-3-3 distribution; ` +
      `your hand is ${shape.distribution} [${ruleId}].`];
  }
  return [];
}

///
//// Responses to a major opening without support
///

/// These exact IDs limit the feedback to the six ordinary no-fit responses, excluding
/// jump shifts and fit-showing routes.  Coordinate getMajorNoSupportLines() and
/// getMajorNoSupportFailureLines() with the declarations and their failure order.
const MAJOR_NO_SUPPORT_IDS = [
  'respond-to-major-w/o-support-new-suit-one-level',
  'respond-to-major-w/o-support-new-suit-two-level-standard',
  'respond-to-major-w/o-support-new-suit-two-level-two-over-one',
  'respond-to-major-w/o-support-1nt-twooverone',
  'respond-to-major-w/o-support-1nt-passed-hand',
  'respond-to-major-w/o-support-1nt-standard',
];



/// A refiner orders legitimate two-level suit candidates without rejecting the others. Report
/// that decision only after the evaluator confirms which candidate calls actually qualified.


/// Give positive explanations for actual qualifying calls, including the selected forcing
/// obligation. Do not infer a game force from a Standard new-suit response.
export function getMajorNoSupportLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!MAJOR_NO_SUPPORT_IDS.includes(rule.id)) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  const support = minorRequirement(candidate, 'partnerSupport');
  if (hcp === undefined || support === undefined) return [];
  const entered = result.normalizedCall;
  if (entered === '1S') {
    const suit = minorRequirement(candidate, 'suitLength');
    if (suit === undefined) return [];
    const suppressedOneNt = result.ruleDiagnostics.find((item) =>
      (item.rule.id === MAJOR_NO_SUPPORT_IDS[3] || item.rule.id === MAJOR_NO_SUPPORT_IDS[5]) &&
      item.callEvidence?.suppressedBy === entered);
    const lines = [`With ${hcp.actual} HCP, ${suit.actual} spades, and no heart fit, ` +
      `respond 1S. This natural new-suit response is forcing for one round, not to game. ` +
      `Opener must bid again without interference.` +
      (suppressedOneNt === undefined ? '' : ' Show the four-card-or-longer spade suit before using 1NT.') +
      ` [${rule.id}].`];
    const jumpAlternative = qualifyingResponderJumpShift(result, rule);
    if (jumpAlternative !== null) lines.push(jumpAlternative);
    return lines;
  }
  if (entered !== null && entered[0] === '2') {
    const suit = minorRequirement(candidate, 'suitLength');
    if (suit === undefined) return [];
    const gameForce = rule.callCategory?.includes('gameForcing') === true;
    const lines = [`With ${hcp.actual} HCP, ${suit.actual} cards in your new suit, ` +
      `and no fit for opener's major, ${entered} meets the ` +
      `${gameForce ? '2/1 game-forcing' : 'Standard'} natural two-level response requirements. ` +
      (gameForce
        ? 'The partnership is committed to bidding at least game.'
        : 'Opener must bid again without interference, but the partnership is not committed to game.') +
      ` [${rule.id}].`];
    const preference = twoLevelNewSuitPreference(result, rule.id);
    if (preference !== null) lines.push(`${preference} [${rule.id}].`);
    return lines;
  }
  const passedHand = minorRequirement(candidate, 'responderPreviouslyPassed')?.required === true;
  const forcing = rule.callCategory?.includes('forcing') === true;
  const semiForcing = !passedHand && !forcing && hcp.max === 12;
  const treatment = passedHand ? 'previously passed hand' : forcing ? 'forcing 1NT' :
    semiForcing ? '2/1 semi-forcing 1NT' : 'Standard nonforcing 1NT';
  const obligation = forcing
    ? 'Opener must bid again if the opponents do not interfere.'
    : semiForcing
      ? 'Opener may Pass with a suitable balanced minimum; otherwise opener can describe their hand.'
      : 'Opener may Pass.';
  return [`With ${hcp.actual} HCP and no major-suit fit, 1NT qualifies under the ` +
    `${treatment} treatment (${hcp.min}–${hcp.max} HCP). ${obligation} ` +
    `1NT does not necessarily promise a balanced hand. [${rule.id}].`];
}

/// Explain only the attempted no-support treatment, using evaluated requirements rather than
/// repeating the rule logic. Support-based routes retain their own explanations.
export function getMajorNoSupportFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  const lines: string[] = [];
  for (const ruleId of MAJOR_NO_SUPPORT_IDS) {
    const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
    if (diagnostic === undefined) continue;
    if (entered === '1NT' && diagnostic.callEvidence?.suppressedBy !== undefined) {
      lines.push(`After partner opens 1H, a qualifying ${diagnostic.callEvidence.suppressedBy} ` +
        `response shows your spades before the fallback 1NT. [${ruleId}].`);
      continue;
    }
    if (candidate?.ruleApplies !== false) continue;
    const hcp = minorRequirement(candidate, 'hcp');
    const support = minorRequirement(candidate, 'partnerSupport');
    const suit = minorRequirement(candidate, 'suitLength');
    const unpassed = minorRequirement(candidate, 'responderPreviouslyPassed');
    // Three or more trumps belongs to the separate major-support response families.
    if (support?.actual !== undefined && support.actual > 2) continue;
    if (unpassed?.required === true && !unpassed.passed) continue;
    if (unpassed?.passed === false) {
      lines.push(diagnostic.rule.callCategory?.includes('gameForcing') === true
        ? `A previously passed responder cannot establish a 2/1 game force with ${entered}. ` +
          `That natural response needs a different passed-hand judgment [${ruleId}].`
        : `Because you Passed before partner opened, 1NT is not forcing. ` +
          `Use the passed-hand treatment when it qualifies [${ruleId}].`);
      continue;
    }
    if (suit?.passed === false) {
      lines.push(`${entered} under this natural new-suit treatment requires at least ` +
        `${suit.min} cards in the bid suit; you have ${suit.actual} [${ruleId}].`);
    } else if (hcp?.passed === false) {
      const range = hcp.max === undefined ? `${hcp.min}+` : `${hcp.min}–${hcp.max}`;
      const alternative = diagnostic.rule.callCategory?.includes('gameForcing') === true && hcp.actual >= 6 &&
        hcp.actual <= 12
        ? ' A qualifying 1NT response may describe this lower-strength hand under the selected agreement.'
        : '';
      lines.push(`${entered} under this treatment requires ${range} HCP; ` +
        `you have ${hcp.actual}.${alternative} [${ruleId}].`);
    }
  }
  return lines;
}


function twoLevelNewSuitPreference(result: BidEvalResult, ruleId: string): string | null {
  const { diagnostic } = findCallDiagnostic(result, ruleId);
  const selection = diagnostic?.callEvidence?.majorNoSupportNewSuit;
  if (selection === undefined) return null;
  const qualified = selection.orderedCalls.filter((call) =>
    diagnostic?.candidates.some((item) => item.call === call && item.ruleApplies));
  if (qualified.length < 2) return null;
  const preferred = qualified[0];
  const chosen = result.normalizedCall;
  const preferredLength = selection.considered.find(({ call }) => call === preferred)?.length;
  const other = chosen === preferred ? qualified[1] : chosen;
  const otherLength = selection.considered.find(({ call }) => call === other)?.length;
  if (preferredLength === undefined || otherLength === undefined) return null;
  if (preferredLength > otherLength) {
    return `Both ${preferred} and ${other} qualify. The longer new suit (${preferred}) ` +
      `comes first; ${other} remains a supported alternative.`;
  }
  if (preferredLength >= 5) {
    return `Both ${preferred} and ${other} qualify with equal length of at least five cards. ` +
      `Bid the higher-ranking suit (${preferred}) first; ${other} remains supported.`;
  }
  return `Both ${preferred} and ${other} qualify as four-card new suits. ` +
    `Bid up the line (${preferred} first); ${other} remains supported.`;
}

///
//// Responses after a strong artificial 2C opening
///
/// Responses to a strong artificial 2C opening: distinguish the waiting bid from
/// positive suit and balanced responses. Check only facts supplied by the evaluator.
///
export function getStrongTwoCResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isStrongTwoCResponse(rule)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true || result.normalizedCall === null) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  if (candidate.call === '2D') {
    const positives = result.ruleDiagnostics
      .filter(({ rule: item }) => isStrongTwoCResponse(item) &&
        item.callCategory?.includes('gameForcing') === true)
      .flatMap(({ rule: item, candidates, callEvidence }) =>
        candidates.filter((item) => item.ruleApplies)
          .map((candidate) => ({ rule: item, candidate, evidence: callEvidence })));
    if (positives.length === 0) {
      const positiveSuit = result.ruleDiagnostics.find((item) =>
        item.callEvidence?.strongTwoCPositiveSuit !== undefined);
      const positiveNt = result.ruleDiagnostics.find(({ rule: item }) =>
        isStrongTwoCResponse(item) && item.calls?.includes('2NT') === true)
        ?.candidates.find((item) => item.call === '2NT');
      const ntHcp = positiveNt === undefined ? undefined : minorRequirement(positiveNt, 'hcp');
      const balanced = positiveNt === undefined ? undefined : minorRequirement(positiveNt, 'balanced');
      const suitChecks = positiveSuit?.callEvidence?.strongTwoCPositiveSuit?.considered;
      if (ntHcp === undefined || ntHcp.passed === false || balanced?.passed !== false ||
          suitChecks === undefined || suitChecks.length === 0 ||
          positiveSuit?.candidates.some((item) => item.ruleApplies) === true) return [];
      return [`With ${ntHcp.actual} HCP but no qualifying positive suit response and ` +
        `unbalanced distribution, 2D waiting keeps the auction open without claiming ` +
        `a suit or natural notrump shape [${rule.id}].`];
    }
    // Several positive suits can qualify at the same rank. Cite them all; the
    // candidate-call order is not a bidding preference.
    const highestRank = Math.max(...positives.map(({ rule: item }) => item.priority?.rank ?? 0));
    const preferred = positives.filter(({ rule: item }) =>
      (item.priority?.rank ?? 0) === highestRank);
    const positiveSuits = preferred.filter(({ evidence }) =>
      evidence?.strongTwoCPositiveSuit !== undefined).flatMap(({ candidate: item, evidence }) => {
        const holding = evidence?.strongTwoCPositiveSuit?.considered.find(
          ({ call }) => call === item.call);
        return holding === undefined ? [] :
          [`${item.call} (${holding.length}-card ${suitName(item.call)} suit)`];
      });
    if (positiveSuits.length > 0) {
      const alternatives = positiveSuits.length > 1
        ? ' Choose between these suits using their lengths, quality, and judgment; ' +
          'their listing order does not imply a preference.' : '';
      return [`The artificial 2D waiting response is supported, but ${positiveSuits.join(' and ')} ` +
        `${positiveSuits.length === 1 ? 'also qualifies as a positive response' :
          'also qualify as positive responses'}. Positive suit responses rank ahead because ` +
        `they show good suits and game-going values immediately.${alternatives} ` +
        `[${preferred.find(({ evidence }) => evidence?.strongTwoCPositiveSuit !== undefined)!.rule.id}].`];
    }
    const preferredNt = preferred.find(({ candidate: item }) => item.call === '2NT');
    if (preferredNt === undefined) return [];
    return [`The artificial 2D waiting response is supported, but positive 2NT also qualifies ` +
      `with your balanced hand. The higher-priority 2NT immediately shows your ` +
      `game-going values [${preferredNt.rule.id}].`];
  }
  if (hcp === undefined) return [];
  if (candidate.call === '2NT') {
    const balanced = minorRequirement(candidate, 'balanced');
    if (balanced?.passed !== true) return [];
    const positiveSuit = result.ruleDiagnostics.find((item) =>
      item.callEvidence?.strongTwoCPositiveSuit !== undefined);
    const otherSuits = positiveSuit?.candidates.filter((item) => item.ruleApplies)
      .map((item) => item.call) ?? [];
    const lines = [`With ${hcp.actual} HCP and balanced distribution, 2NT is a natural positive
      response to the strong 2C opening. It forces the partnership to game
      [${rule.id}].`.replace(/\s+/g, ' ')];
    if (otherSuits.length > 0) {
      lines.push(`Natural ${otherSuits.join(' or ')} also ${otherSuits.length === 1 ?
        'qualifies' : 'qualify'}, immediately showing a good five-card-or-longer suit. ` +
        'This treatment ranks the descriptive suit response higher, while 2NT ' +
        `emphasizes balanced distribution; both are supported choices ` +
        `[${positiveSuit!.rule.id}].`);
    }
    return lines;
  }
  const evidence = diagnostic?.callEvidence?.strongTwoCPositiveSuit;
  const suit = evidence?.considered.find(({ call }) => call === result.normalizedCall);
  if (suit === undefined || !suit.quality || suit.qualityStandard === null ||
      hcp.passed !== true) return [];
  const honors = suit.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const standard = suit.qualityStandard === 'twoTopThree'
    ? 'two of A/K/Q' : 'three of A/K/Q/J/10';
  const otherPositiveSuits = diagnostic?.candidates.filter(({ call, ruleApplies }) =>
    ruleApplies && call !== result.normalizedCall).map(({ call }) => call) ?? [];
  const alternatives = otherPositiveSuits.length > 0
    ? ` Other positive suit responses also qualify (${otherPositiveSuits.join(', ')}). ` +
      'Choose among these suits using length, quality, and judgment; their ' +
      'listing order does not imply a preference.' : '';
  const positiveNt = result.ruleDiagnostics.find(({ rule: item }) =>
    isStrongTwoCResponse(item) && item.calls?.includes('2NT') === true)
    ?.candidates.some((item) => item.call === '2NT' && item.ruleApplies);
  const balancedAlternative = positiveNt === true
    ? ' Positive 2NT also qualifies with this balanced hand, but the natural suit ' +
      'response ranks higher because it describes your good suit immediately.' : '';
  return [`Your ${hcp.actual} HCP meet the ${hcp.min}-HCP minimum, and your
    ${suit.length} ${suitPlural(result.normalizedCall)} contain ${honors}, satisfying the
    suit-quality standard of ${standard}. Natural ${result.normalizedCall} is a
    game-forcing positive response. Artificial 2D waiting also qualifies, but
    does not describe your suit immediately.${alternatives}${balancedAlternative}
    [${rule.id}].`.replace(/\s+/g, ' ')];
}

export function getStrongTwoCResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  const diagnostic = result.ruleDiagnostics.find((item) =>
    item.callEvidence?.strongTwoCPositiveSuit !== undefined);
  const suit = diagnostic?.callEvidence?.strongTwoCPositiveSuit?.considered.find(
    ({ call: tested }) => tested === call);
  if (suit !== undefined && diagnostic !== undefined) {
    const id = `[${diagnostic.rule.id}]`;
    if (suit.length < 5) return [`A positive natural ${call} response to strong 2C
      requires at least five ${suitPlural(call)}; you have ${suit.length}.
      Artificial 2D remains a waiting response ${id}.`.replace(/\s+/g, ' ')];
    if (!suit.quality) return [`Your ${suit.length}-card ${suitPlural(call)}
      do not meet the positive-suit honor requirement (2 of top 3 honors or
      3 of top 5 honors). You can respond with the artificial 2D waiting
      bid instead ${id}.`.replace(/\s+/g, ' ')];
    const hcp = diagnostic?.candidates.find(({ call: tested }) => tested === call);
    const check = hcp === undefined ? undefined : minorRequirement(hcp, 'hcp');
    if (check !== undefined && !check.passed) {
      return [`A positive natural ${call} response to strong 2C requires
        at least ${check.min} HCP; you have ${check.actual}. The artificial 2D waiting
        bid remains available ${id}.`.replace(/\s+/g, ' ')];
    }
  }
  const twoNt = call === '2NT' ?
    result.ruleDiagnostics.find(({ rule }) => isStrongTwoCResponse(rule) &&
      rule.calls?.includes('2NT') === true)?.candidates.find((item) => item.call === call) : undefined;
  if (twoNt === undefined || twoNt.ruleApplies) return [];
  const strength = minorRequirement(twoNt, 'hcp');
  if (strength !== undefined && !strength.passed) {
    return [`The positive 2NT response to strong 2C needs at least ${strength.min} HCP;
      you have ${strength.actual} [${twoNt.rule.id}].`.replace(/\s+/g, ' ')];
  }
  const balanced = minorRequirement(twoNt, 'balanced');
  if (balanced !== undefined && !balanced.passed) {
    return ['The positive 2NT response to strong 2C requires balanced distribution ' +
      `[${twoNt.rule.id}].`];
  }
  return [];
}

function isStrongTwoCResponse (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'responseBid' && context?.stage === 'responding' &&
    context.interference === 'none' && context.openerCalls?.length === 1 &&
    context.openerCalls[0] === '2C';
}

///
//// Weak and strong responder jump shifts
///

/// Explain a qualifying jump shift using the evaluator's refinement and strength decisions.
/// The chosen agreement defines whether the jump is preemptive or a game force.
export function getResponderJumpShiftLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null || !isQuietResponderJumpShift(rule)) return [];
  const { selection, candidate, hcp, suit } = jumpShiftDiagnostic(result, rule.id);
  if (selection?.selectedCall !== result.normalizedCall || candidate?.ruleApplies !== true ||
      hcp?.passed !== true || suit === undefined) return [];
  const call = result.normalizedCall;
  const ordinary = selection.ordinaryCall;
  const ordinaryQualifies = ordinary !== undefined && result.ruleDiagnostics.some((diagnostic) =>
    diagnostic.candidates.some((item) => item.call === ordinary && item.ruleApplies));
  if (selection.treatment === 'weak') {
    const lines = [`With ${hcp.actual} HCP and ${suit.length} ${suitPlural(call)}, ` +
      `${call} qualifies as a weak jump shift under the selected agreement. The jump ` +
      `immediately shows limited strength and a long suit; it is preemptive and ` +
      `nonforcing, so opener may Pass [${rule.id}].`];
    if (ordinaryQualifies) {
      lines.push(`A natural ${ordinary} response also qualifies, but the jump shows your ` +
        `weak long-suit hand immediately [${rule.id}].`);
    }
    const alternatives = selection.considered.filter((item) =>
      item.call !== call && item.length >= 6);
    if (alternatives.length > 0) {
      const shorter = alternatives.some((item) => item.length < suit.length);
      lines.push(shorter
        ? `More than one six-card-or-longer new suit is available. ${call} shows the longest first ` +
          `[${rule.id}].`
        : `With equally long qualifying new suits, ${call} is the higher-ranking choice ` +
          `[${rule.id}].`);
    }
    return lines;
  }
  const lines = [`With ${hcp.actual} HCP, ${suit.length} ${suitPlural(call)}, and ` +
    `${suit.suitHcp} HCP in the bid suit, ${call} qualifies as a classic strong jump shift. ` +
    `It promises a strong suit (at least 5 HCP in that suit), establishes a game force, ` +
    `and expresses slam interest. Neither partner should Pass below game [${rule.id}].`];
  if (ordinaryQualifies) {
    lines.push(`A natural ${ordinary} response also qualifies, but the jump immediately ` +
      `communicates the exceptional strength and game commitment [${rule.id}].`);
  }
  return lines;
}

/// Compare a supported ordinary response with the same-suit jump shift only when
/// that jump really qualified and outranks the ordinary call. Its refiner already
/// established suit quality, length and whether this is the weak or strong treatment.
function qualifyingResponderJumpShift(result: BidEvalResult, ordinaryRule: BidRule): string | null {
  const ordinaryCall = result.normalizedCall;
  if (ordinaryCall === null) return null;
  for (const diagnostic of result.ruleDiagnostics) {
    if (!isQuietResponderJumpShift(diagnostic.rule)) continue;
    const selection = diagnostic?.callEvidence?.jumpShift;
    if (selection?.ordinaryCall !== ordinaryCall || selection.selectedCall === null ||
        (diagnostic?.rule.priority?.rank ?? 0) <= (ordinaryRule.priority?.rank ?? 0)) continue;
    const jump = diagnostic?.candidates.find((item) =>
      item.call === selection.selectedCall && item.ruleApplies);
    const chosen = selection.considered.find((item) => item.call === jump?.call);
    if (jump === undefined || chosen === undefined) continue;
    const kind = selection.treatment === 'weak'
      ? 'a weak, nonforcing preemptive jump shift'
      : 'a classic strong, game-forcing jump shift with slam interest';
    return `${ordinaryCall} remains a supported natural response. Your ${selection.selectedCall} ` +
      `also qualifies with ${chosen.length} ${suitPlural(selection.selectedCall)} and is ` +
      `preferred under the selected agreement: it immediately shows ${kind} ` +
      `[${diagnostic!.rule.id}].`;
  }
  return null;
}

/// Diagnose only an actually attempted single jump covered by the selected agreement.
/// When refinement discarded the call, rely on its recorded reason rather than retesting hands.
export function getResponderJumpShiftFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    if (!isQuietResponderJumpShift(diagnostic.rule)) continue;
    const ruleId = diagnostic.rule.id;
    const { selection, candidate, hcp, support, suit } = jumpShiftDiagnostic(result, ruleId);
    if (selection === undefined || suit === undefined) continue;
    const weak = selection.treatment === 'weak';
    const kind = weak ? 'weak' : 'classic strong';
    const minLength = weak ? 6 : 5;
    // A candidate's HCP requirement was actually evaluated only after refinement retained it.
    if (hcp?.passed === false) {
      const range = hcp.max === undefined ? `at least ${hcp.min}` : `${hcp.min}–${hcp.max}`;
      return [`A ${kind} jump shift to ${entered} requires ${range} HCP; ` +
        `you have ${hcp.actual} [${ruleId}].`];
    }
    if (support?.passed === false) {
      return [`A weak ${entered} jump shift after a major opening is reserved for hands ` +
        `with at most two cards in opener's major; you have ${support.actual}. ` +
        `With three-card or longer support, consider a qualifying raise instead [${ruleId}].`];
    }
    if (suit.length < minLength) {
      return [`A ${kind} jump shift to ${entered} requires at least ${minLength} ` +
        `${suitPlural(entered)}; you have ${suit.length} [${ruleId}].`];
    }
    if (!weak && selection.reason === 'two-long-suits') {
      return [`With two five-card-or-longer new suits, the selected classic strong ` +
        `jump-shift treatment calls for a natural response first, normally in the ` +
        `higher-ranking suit, so both suits can be described later [${ruleId}].`];
    }
    if (!weak && selection.reason === 'insufficient-suit-hcp' && suit.suitHcp < 5) {
      return [`Classic strong jump shifts require at least 17 HCP overall and at least ` +
        `5 HCP in the bid suit. Your hand has ${selection.hcp} HCP overall and ` +
        `${suit.suitHcp} in ${suitName(entered)} [${ruleId}].`];
    }
    if (selection.selectedCall !== null && selection.selectedCall !== entered) {
      const preferred = selection.considered.find(({ call }) => call === selection.selectedCall);
      if (preferred !== undefined) {
        const reason = preferred.length > suit.length
          ? `the longer qualifying suit (${preferred.length} cards versus ${suit.length})`
          : 'the higher-ranking of equally long qualifying suits';
        return [`Both ${entered} and ${selection.selectedCall} have sufficient suit length ` +
          `for the weak jump-shift treatment, but the selected treatment favors ` +
          `${selection.selectedCall}: ${reason} [${ruleId}].`];
      }
    }
    if (candidate?.ruleApplies === false) continue;
  }
  return [];
}




/// Only quiet jump shifts use the selected jump-shift agreement; competition has separate instruction.
function isQuietResponderJumpShift (rule: BidRule): boolean {
  return rule.kind === 'responseBid' && rule.auctionContext?.stage === 'responding' &&
    rule.auctionContext.interference === 'none' && rule.agreement?.setting === 'jumpShift';
}

function jumpShiftDiagnostic(result: BidEvalResult, ruleId: string) {
  const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
  const selection = diagnostic?.callEvidence?.jumpShift;
  const hcp = candidate === undefined ? undefined : minorRequirement(candidate, 'hcp');
  const support = candidate === undefined ? undefined : minorRequirement(candidate, 'partnerSupport');
  const suit = selection?.considered.find(({ call }) => call === result.normalizedCall);
  return { diagnostic, selection, candidate, hcp, support, suit };
}

///
//// Natural defense of 1NT -- Quiet natural advance explanations

/// Explain the exact selected evidence. The Rule of 10 is an independent-suit
/// quality test, not an HCP substitute or an invitation to game.
export function getNaturalOneNtAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const evidence = candidate.callEvidence?.naturalOneNtAdvance;
  if (evidence === undefined) return [];
  const id = `[${rule.id}]`;
  if (evidence.kind === 'pass') {
    const doubled = evidence.responderAction === 'negativeDouble' ?
      ` Responder's negative Double may leave partner's overcall doubled if opener Passes.` : '';
    return [`Partner's natural 2${evidence.partnerSuit} overcall is nonforcing. Your ` +
      `${evidence.hcp} HCP and ${evidence.support} trumps offer no qualifying ` +
      `competitive raise or independent economical new suit, so Pass is supported ${id}.` +
      doubled];
  }
  if (evidence.kind === 'raise') {
    return [`You hold ${evidence.support} ${suitPlural(`1${evidence.partnerSuit}` as Call)} ` +
      `and ${evidence.hcp} HCP, giving ${evidence.supportPoints} total points with shortage. ` +
      `Your ${result.normalizedCall} raise is competitive and nonforcing, not an invitation ` +
      `to game; partner may Pass ${id}.`];
  }
  if (evidence.offeredLength === undefined || evidence.suitQuality === undefined) return [];
  const responderSuit = evidence.responderSuit === undefined ? '' :
    ` Responder's natural ${suitPlural(`1${evidence.responderSuit}` as Call)} are ` +
    `not a suit to bid as your own new suit.`;
  return [`Your ${evidence.hcp} HCP meet the 7-HCP minimum. Your ` +
    `${evidence.offeredLength} ${suitPlural(result.normalizedCall)} have suit-quality score ` +
    `${evidence.suitQuality} and meet the preempt-honor test, while you have only ` +
    `${evidence.support} ${evidence.support === 1 ? 'card' : 'cards'} in partner's suit. ` +
    `${result.normalizedCall} is a natural, ` +
    `nonforcing offer to play in your independent suit, not a relay or game try ${id}.` +
    responderSuit];
}

/// A rejected concrete advance reports the actually tested failure. Pass can still
/// be a reasonable judgment call even when the model identifies a constructive bid.
export function getNaturalOneNtAdvanceFailureLines(result: BidEvalResult): string[] {
  const entered = result.normalizedCall;
  if (entered === null || result.userCallMatchingRules.length > 0) return [];
  for (const { rule, candidates } of result.ruleDiagnostics) {
    const candidate = candidates.find((item) => item.call === entered);
    const id = rule.id;
    const e = candidate?.callEvidence?.naturalOneNtAdvance;
    if (e === undefined || candidate?.ruleApplies !== false) continue;
    if (entered === 'Pass' && e.kind === 'pass') {
      const alternative = getApplicableCandidateCalls(result).find((item) =>
        item.callEvidence?.naturalOneNtAdvance !== undefined && item.call !== 'Pass');
      if (alternative !== undefined) {
        return [`Passing a natural overcall can be reasonable, but your hand meets the ` +
          `selected conditions for ${alternative.call}. The fallback Pass rule does not ` +
          `qualify when a constructive advance applies [${id}].`];
      }
      return [`Your ${e.hcp} HCP and ${e.support} trumps call for further competitive ` +
        `judgment beyond the app's ordinary Pass treatment [${id}].`];
    }
    if (e.kind === 'raise' && entered[0] === '3') {
      return [`Your ${e.support} trumps, ${e.hcp} HCP and ${e.supportPoints} total points ` +
        `with shortage do not meet the selected competitive raise: exactly three trumps ` +
        `need 6–9 HCP and 7–10 points with shortage; four or more trumps need 4–9 HCP ` +
        `and 4–10 points with shortage [${id}].`];
    }
    if (e.kind === 'newSuit' && e.offeredSuit !== undefined &&
        e.offeredLength !== undefined && e.suitQuality !== undefined) {
      const failed = [
        ...(e.hcp < 7 ? [`at least 7 HCP (you have ${e.hcp})`] : []),
        ...(e.offeredLength < 6 ? [`six cards (you have ${e.offeredLength})`] : []),
        ...(e.suitQuality < 10 ? [`suit-quality score 10 (you have ${e.suitQuality})`] : []),
        ...(e.preemptQuality === false ? ['the preempt-honor-quality test'] : []),
        ...(e.support > 1 ? [`at most one ${suitPlural(`1${e.partnerSuit}` as Call)} ` +
          `in support of partner (you have ${e.support})`] : []),
      ];
      if (failed.length > 0) {
        return [`The independent nonforcing ${entered} offer requires ${failed.join(', ')} ` +
          `[${id}].`];
      }
    }
  }
  return [];
}

//// Advancing natural suit overcalls after responder Pass
///

/// The quiet and contested direct advances share auctionContext and some call categories.
/// getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() use these exact IDs
/// to select the quiet treatments and retain their failure-explanation order.
const QUIET_NATURAL_ADVANCE_RULE_IDS = [
  'advance-one-level-suit-overcall-pass',
  'advance-one-level-suit-overcall-simple-raise',
  'advance-one-level-suit-overcall-preemptive-raise',
  'advance-one-level-suit-overcall-support-cuebid',
  'advance-one-level-suit-overcall-one-notrump',
  'advance-one-level-suit-overcall-two-notrump',
  'advance-one-level-suit-overcall-new-suit-at-one-level',
  'advance-one-level-suit-overcall-new-suit-at-two-level',
  'advance-one-level-suit-overcall-three-notrump',
  'advance-two-level-suit-overcall-pass',
  'advance-two-level-suit-overcall-simple-raise',
  'advance-two-level-suit-overcall-support-cuebid',
  'advance-two-level-suit-overcall-two-notrump',
  'advance-two-level-suit-overcall-new-suit-at-two-level',
  'advance-two-level-suit-overcall-new-suit-at-three-level',
  'advance-two-level-suit-overcall-three-notrump',
];



/// Describe why a *qualifying* alternative to Pass is available using the checks
/// recorded by that rule. Do not infer points, fit, or suit length from auction alone.
function supportedAdvanceAlternative(result: BidEvalResult): { call: Call; evidence: string } | null {
  const candidate = result.ruleDiagnostics.flatMap(({ candidates }) => candidates)
    .find((item) => item.ruleApplies && item.call !== 'Pass');
  if (candidate === undefined) return null;
  const hcp = minorRequirement(candidate, 'hcp');
  const points = minorRequirement(candidate, 'totalPoints');
  const support = minorRequirement(candidate, 'partnerSupport');
  const length = minorRequirement(candidate, 'suitLength');
  const balanced = minorRequirement(candidate, 'balanced');
  const stopper = minorRequirement(candidate, 'stopper');
  const facts: string[] = [];
  if (points?.passed) {
    facts.push(`${points.actual} total points with ${points.valuation ?? 'length'}`);
  } else if (hcp?.passed) {
    facts.push(`${hcp.actual} HCP`);
  }
  if (support?.passed && support.suit !== undefined) {
    facts.push(`${support.actual} cards supporting partner's ${suitPlural(`1${support.suit}` as Call)}`);
  }
  if (length?.passed && length.suit !== undefined) {
    facts.push(`${length.actual} ${suitPlural(`1${length.suit}` as Call)}`);
  }
  if (balanced?.passed) facts.push('balanced distribution');
  if (stopper?.passed && stopper.suit !== undefined) {
    facts.push(`a stopper in ${suitPlural(`1${stopper.suit}` as Call)}`);
  }
  const details = facts.length <= 2 ? facts.join(' and ') :
    `${facts.slice(0, -1).join(', ')}, and ${facts[facts.length - 1]}`;
  return { call: candidate.call, evidence: details === '' ? '' : ` Your hand has ${details}.` };
}

/// Describe only a qualifying honor test preserved by an advancing refiner.
/// A two-level new suit has no honor requirement under these treatments.
function advancingHonorText(evidence: { honors?: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard?: 'twoTopThree' | 'threeTopFive' | null } | undefined,
    call: Call): string | null {
  if (evidence?.qualityStandard === undefined || evidence.qualityStandard === null ||
      evidence.honors === undefined) return null;
  const honors = evidence.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const requirement = evidence.qualityStandard === 'twoTopThree' ?
    'two of A/K/Q' : 'three of A/K/Q/J/10';
  return `Your ${suitPlural(call)} contain ${honors}, meeting the requirement for ${requirement}.`;
}

/// Describe the actual failed honor test without re-testing suit quality.
function advancingHonorFailureText(evidence: { honors?: ('A' | 'K' | 'Q' | 'J' | 'T')[]; length?: number },
    call: Call): string {
  const honors = evidence.honors?.map((rank) => rank === 'T' ? '10' : rank).join('-') ?? '';
  const held = honors.length === 0 ? 'no A/K/Q/J/10 honors' : honors;
  const holding = evidence.length === undefined ? suitPlural(call) :
    `${evidence.length} ${suitPlural(call)}`;
  return `Your ${holding} contain ${held}; the sound-suit standard used here is ` +
    'two of A/K/Q or three of A/K/Q/J/10';
}

/// Use the exact qualifying candidate and its evaluated requirements to explain the
/// particular advance.  Rule meaning/guidance still follows in the ordinary UI path.
export function getNaturalAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (isSandwichSuitAdvanceRule(rule)) return getSandwichSuitAdvanceLines(result, rule);
  if (!QUIET_NATURAL_ADVANCE_RULE_IDS.includes(rule.id) || result.normalizedCall === null) return [];
  const { candidate, diagnostic } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const hcp = minorRequirement(candidate, 'hcp');
  const points = minorRequirement(candidate, 'totalPoints');
  const support = minorRequirement(candidate, 'partnerSupport');
  const length = minorRequirement(candidate, 'suitLength');
  const balanced = minorRequirement(candidate, 'balanced');
  const stopper = minorRequirement(candidate, 'stopper');
  if (call === 'Pass') {
    const decision = candidate.callEvidence?.advancePass;
    if (decision === undefined) return [];
    return [`Partner's natural suit overcall is nonforcing. With ${decision.hcp} HCP ` +
      'and no qualifying constructive advance under this treatment, Pass is reasonable ' + id + '.'];
  }
  if (points !== undefined && support !== undefined) {
    const suit = support.suit === undefined ? 'partner’s suit' :
      ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[support.suit]);
    const base = `With ${points.actual} total points with shortage and ${support.actual} ${suit}, `;
    if (rule.callCategory?.includes('conventional') === true) {
      return [base + `${call} qualifies as an artificial strong raise of partner's overcall. ` +
        `You are bidding opener's suit, not promising that suit; the cuebid shows ` +
        `invitational-or-better support and forces partner to bid again ${id}.`];
    }
    if (rule.callCategory?.includes('signoff') === true) {
      const simple = result.ruleDiagnostics.some(({ rule: item, candidates }) =>
        QUIET_NATURAL_ADVANCE_RULE_IDS.includes(item.id) &&
        item.callCategory?.includes('natural') === true &&
        item.callCategory.includes('signoff') === false &&
        candidates.some((bid) => bid.ruleApplies && bid.call === `2${call.slice(1)}` &&
          minorRequirement(bid, 'partnerSupport') !== undefined));
      return [base + `${call} is a weak preemptive jump raise. Four or more trumps ` +
        `let you take away bidding room; the jump does not promise extra strength ${id}.` +
        (simple ? ' A simple raise also qualifies, but conveys less preemptive pressure.' : '')];
    }
    if (rule.callCategory?.includes('natural') === true) {
      const jumpCall = `3${call.slice(1)}` as Call;
      const alternative = call[0] === '2'
        ? result.ruleDiagnostics.find(({ rule: item, candidates }) =>
          QUIET_NATURAL_ADVANCE_RULE_IDS.includes(item.id) &&
          item.callCategory?.includes('signoff') === true &&
          candidates.some((item) => item.call === jumpCall && item.ruleApplies &&
            minorRequirement(item, 'partnerSupport') !== undefined))
        : undefined;
      const comparison = alternative === undefined ? '' :
        ` ${jumpCall} also qualifies and ranks ahead with your ${support.actual}-card fit: ` +
        'the preemptive jump takes away more bidding room. Your simple raise remains sound.';
      return [base + `${call} qualifies as a constructive, nonforcing raise. ` +
        `Partner may Pass; this is ${call[0] === '3' ? 'a single raise of a two-level overcall' :
          'not the stronger forcing cuebid'}.` + comparison + ` ${id}.`];
    }
  }
  if (hcp !== undefined && balanced?.passed === true && stopper?.passed === true) {
    const openerSuit = stopper.suit === undefined ? 'opener’s suit' :
      ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[stopper.suit]);
    const intent = call === '3NT' ? 'bids game' : call === '2NT' ? 'invites game' :
      'is a natural, nonforcing advance';
    return [`With ${hcp.actual} HCP, balanced distribution, and a stopper in ${openerSuit}, ` +
      `${call} ${intent}. The stopper matters because the opponents opened that suit ${id}.`];
  }
  if (hcp !== undefined && length !== undefined) {
    const forcing = rule.callCategory?.includes('forcing') === true;
    const quality = call[0] === '3'
      ? advancingHonorText(diagnostic?.callEvidence?.advanceNewSuitQuality?.considered.find(
        (item) => item.call === call), call) : null;
    if (call[0] === '3' && quality === null) return [];
    return [`With ${hcp.actual} HCP and ${length.actual} ${suitPlural(call)}, ${call} ` +
      `qualifies as an economical natural new-suit advance. It is ` +
      `${forcing ? 'forcing for one round: partner must bid again' :
        'nonforcing: partner may Pass'}.${quality === null ? '' : ` ${quality}`} ${id}`];
  }
  return [];
}

/// Report only a check the evaluator actually failed for the student's entered
/// call. Do not manufacture a rejection from an untested, filtered-out rule.
export function getNaturalAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  const sandwichLines = getSandwichSuitAdvanceFailureLines(result);
  if (sandwichLines.length > 0) return sandwichLines;
  for (const ruleId of QUIET_NATURAL_ADVANCE_RULE_IDS) {
    const { diagnostic, candidate } = findCallDiagnostic(result, ruleId);
    if (diagnostic === undefined) continue;
    if (entered === 'Pass' && candidate?.ruleApplies === false) {
      const decision = candidate.callEvidence?.advancePass;
      if (decision === undefined) continue;
      const alternative = supportedAdvanceAlternative(result);
      if (alternative !== null) {
        return [`Partner's natural overcall is nonforcing, so Pass may still be a judgment ` +
          `decision. The selected rules also support ${alternative.call}.` +
          `${alternative.evidence} This is why the weak Pass treatment does not qualify ` +
          `[${ruleId}].`];
      }
      if (decision.hcp > 10) {
        return [`The weak Pass treatment is limited to at most 10 HCP; you have ` +
          `${decision.hcp}. That does not, by itself, establish another recommended call ` +
          `[${ruleId}].`];
      }
      continue;
    }
    if (entered[0] === '3' && candidate === undefined) {
      const checked = diagnostic.callEvidence?.advanceNewSuitQuality?.considered.find(
        (item) => item.call === entered);
      if (checked?.economical === true && checked.length < 5) {
        return [`An economical three-level new-suit advance to ${entered} requires ` +
          `at least five ${suitPlural(entered)}; you have ${checked.length} [${ruleId}].`];
      }
      if (checked?.economical === true && !checked.qualityPassed) {
        return [`${advancingHonorFailureText(checked, entered)} ` +
          `[${ruleId}].`];
      }
    }
    if (candidate === undefined || candidate.ruleApplies) continue;
    const checks = candidate.callEvidence?.requirements ?? [];
    const support = checks.find((check) => check.kind === 'partnerSupport');
    const points = checks.find((check) => check.kind === 'totalPoints');
    const length = checks.find((check) => check.kind === 'suitLength');
    const hcp = checks.find((check) => check.kind === 'hcp');
    const balanced = checks.find((check) => check.kind === 'balanced');
    const stopper = checks.find((check) => check.kind === 'stopper');
    if (support?.kind === 'partnerSupport' && !support.passed) {
      return [`${entered} under this raise treatment requires at least ${support.min} ` +
        `trumps in partner's suit; you have ${support.actual} [${ruleId}].`];
    }
    if (points?.kind === 'totalPoints' && !points.passed) {
      return [`${entered} under this raise treatment requires ` +
        `${strengthRange(points, 'shortage')}; ` +
        `you have ${points.actual} total points with shortage [${ruleId}].`];
    }
    if (length?.kind === 'suitLength' && !length.passed) {
      return [`This natural ${entered} advance treatment uses at least ${length.min} ` +
        `${suitPlural(entered)}; you have ${length.actual} [${ruleId}].`];
    }
    if (hcp?.kind === 'hcp' && !hcp.passed) {
      return [`The selected ${entered} treatment uses ${hcpRangeText(hcp)}; ` +
        `your hand has ${hcp.actual} HCP [${ruleId}].`];
    }
    if (balanced?.kind === 'balanced' && !balanced.passed) {
      return [`A natural ${entered} advance requires balanced distribution; ` +
        `this hand is not balanced [${ruleId}].`];
    }
    if (stopper?.kind === 'stopper' && !stopper.passed) {
      const suit = stopper.suit === undefined ? 'opener’s suit' :
        ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[stopper.suit]);
      return [`A natural ${entered} advance requires a stopper in ${suit}, ` +
        `which this hand lacks [${ruleId}].`];
    }
  }
  return [];
}


//// Natural sandwich suit advances

/// Sandwich suit advances have distinct meanings from the direct advance rules. Use the
/// declared stage/interference and evaluated requirements rather than rule-ID name patterns.
function isSandwichSuitAdvanceRule(rule: BidRule): boolean {
  return rule.kind === 'advance' && rule.auctionContext?.stage === 'sandwichAdvancing' &&
    rule.auctionContext.sandwichInterference === 'suitOvercall';
}

function getSandwichSuitAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  const call = result.normalizedCall;
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (call === null || candidate?.ruleApplies !== true) return [];
  const id = `[${rule.id}]`;
  if (call === 'Pass') return [`Partner's natural sandwich overcall is nonforcing. ` +
    `No selected constructive advance qualifies, so Pass is reasonable ${id}.`];
  const fit = minorRequirement(candidate, 'guaranteedFit');
  const points = minorRequirement(candidate, 'totalPoints');
  if (fit !== undefined && points !== undefined) {
    const suit = suitPlural(call);
    return [`You have ${points.actual} total points with shortage and ${fit.ownLength} ${suit}. ` +
      `Partner has promised at least ${fit.partnerMinimum}, guaranteeing at least ${fit.combinedMinimum} trumps. ` +
      `${call} is the cheapest available raise and is natural and nonforcing, not an invitation ${id}.`];
  }
  const hcp = minorRequirement(candidate, 'hcp');
  const length = minorRequirement(candidate, 'suitLength');
  if (hcp !== undefined && length !== undefined) {
    const honors = advancingHonorText(candidate.callEvidence?.advanceNewSuitQuality?.considered.find(
      (item) => item.call === call), call);
    return [`With ${hcp.actual} HCP and ${length.actual} ${suitPlural(call)}, ${call} qualifies ` +
      `as an economical natural new-suit advance. Partner may Pass.${honors === null ? '' : ` ${honors}`} ${id}.`];
  }
  const stoppers = candidate.callEvidence?.requirements?.filter((check) => check.kind === 'stopper' && check.passed) ?? [];
  if (hcp !== undefined && minorRequirement(candidate, 'balanced')?.passed === true && stoppers.length > 0) {
    const suits = stoppers.map((check) => check.kind === 'stopper' && check.suit !== undefined ?
      suitPlural(`1${check.suit}` as Call) : 'the opposing suit').join(', ');
    const raise = result.ruleDiagnostics.flatMap(({ candidates }) => candidates).find((item) =>
      item.call !== call && item.ruleApplies && minorRequirement(item, 'guaranteedFit')?.passed === true);
    return [`With ${hcp.actual} HCP, balanced distribution and basic stoppers in ${suits}, ` +
      `${call} is ${call === '3NT' ? 'a natural game' : 'natural and nonforcing'}.` +
      (raise === undefined ? '' : ` ${raise.call} also qualifies and describes your known fit.`) + ` ${id}.`];
  }
  return [];
}

/// Explain the actual rejected checks, without importing the direct weak-Pass ceiling.
function getSandwichSuitAdvanceFailureLines(result: BidEvalResult): string[] {
  const call = result.normalizedCall;
  if (call === null) return [];
  for (const { rule, candidates } of result.ruleDiagnostics) {
    if (!isSandwichSuitAdvanceRule(rule)) continue;
    const candidate = candidates.find((item) => item.call === call && !item.ruleApplies);
    if (candidate === undefined) continue;
    const id = `[${rule.id}]`;
    if (call === 'Pass') {
      const alternative = supportedAdvanceAlternative(result);
      if (alternative !== null) return [`Partner's natural sandwich overcall is nonforcing, so a cautious Pass ` +
        `can still be a judgment choice. The selected treatments support ${alternative.call}.${alternative.evidence} ${id}.`];
      continue;
    }
    const support = minorRequirement(candidate, 'partnerSupport');
    const fit = minorRequirement(candidate, 'guaranteedFit');
    const points = minorRequirement(candidate, 'totalPoints');
    if (support?.passed === false && fit !== undefined) return [`${call} requires at least ${support.min} ` +
      `trumps in partner's suit for this treatment. You have ${fit.ownLength}; partner promises at least ${fit.partnerMinimum}, ` +
      `guaranteeing only ${fit.combinedMinimum} rather than the ${fit.required}-card fit BiddyBop uses here ${id}.`];
    if (points?.passed === false) return [`The selected ${call} raise uses ${strengthRange(points, 'shortage')}; ` +
      `you have ${points.actual} total points with shortage ${id}.`];
    const hcp = minorRequirement(candidate, 'hcp');
    const length = minorRequirement(candidate, 'suitLength');
    if (hcp?.passed === false) return [`The selected ${call} treatment uses ${hcpRangeText(hcp)}; you have ${hcp.actual} HCP. ` +
      (length !== undefined && hcp.min !== undefined && hcp.actual < hcp.min ?
        'Suit length and playing strength can influence competitive new-suit decisions. ' : '') + `${id}.`];
    if (length?.passed === false) return [`This selected ${call} treatment requires a six-card or longer suit; you have ${length.actual} ${suitPlural(call)} ${id}.`];
    if (minorRequirement(candidate, 'goodSuitQuality')?.passed === false) return [
      `${advancingHonorFailureText(candidate.callEvidence?.advanceNewSuitQuality?.considered.find((item) => item.call === call) ?? {}, call)} ${id}.`];
    if (minorRequirement(candidate, 'balanced')?.passed === false) return [`Natural ${call} requires balanced distribution ${id}.`];
    const missing = candidate.callEvidence?.requirements?.flatMap((check) =>
      check.kind === 'stopper' && !check.passed && check.suit !== undefined ? [suitPlural(`1${check.suit}` as Call)] : []) ?? [];
    if (missing.length > 0) return [`Natural ${call} requires basic stoppers in all opposing naturally named suits. ` +
      `You lack a stopper in ${missing.join(', ')} ${id}.`];
  }
  return [];
}

//// Competitive responder's first action after interference
///
/// Explain a qualifying response after interference from recorded suit and
/// strength promises, especially artificial Doubles, Jordan 2NT, and Redouble.
export function getCompetitiveResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isCompetitiveResponderRule(rule)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const facts = candidate.callEvidence?.competitiveResponse;
  const id = `[${rule.id}]`;
  const interference = rule.auctionContext?.interference;
  const natural = rule.callCategory?.includes('natural') === true;
  if (interference === 'takeoutDouble' && candidate.call === '1NT' && natural) {
    const hcp = minorRequirement(candidate, 'hcp');
    const balanced = minorRequirement(candidate, 'balanced');
    if (hcp?.kind !== 'hcp' || !hcp.passed || balanced?.passed !== true) return [];
    return [`Your balanced hand has ${hcp.actual} HCP, within the ${hcpRangeText(hcp)} ` +
      `range for natural, nonforcing 1NT. Their takeout Double named no suit, so no ` +
      `opponent-suit stopper is required ${id}.`];
  }
  if (interference === 'takeoutDouble' && candidate.call[0] === '1' &&
      natural && rule.callCategory?.includes('forcing') === true) {
    const hcp = minorRequirement(candidate, 'hcp');
    const length = minorRequirement(candidate, 'suitLength');
    if (hcp?.kind !== 'hcp' || !hcp.passed || hcp.min === undefined ||
        length?.kind !== 'suitLength' || !length.passed ||
        length.actual === undefined || length.min === undefined) return [];
    return [`Your ${hcp.actual} HCP meet the ${hcp.min}-HCP minimum, and your ` +
      `${length.actual} ${suitPlural(candidate.call)} meet the ${length.min}-card ` +
      `new-suit requirement. Natural ${candidate.call} forces opener to bid again ${id}.`];
  }
  const value = candidate.callEvidence?.competitiveTwoLevelNewSuit;
  if (interference === 'takeoutDouble' && value !== undefined) {
    const honors = value.honors.length > 0 ? ` (headed by ${value.honors.join('-')})` : '';
    return [`Your ${value.hcp} HCP are within the ${value.minHcp}–${value.maxHcp} HCP range. ` +
      `Your ${value.length} ${suitPlural(candidate.call)}${honors} satisfy the ` +
      `six-card and suit-quality requirements. Natural ${candidate.call} is nonforcing ${id}.`];
  }
  if (interference === 'notrumpOvercall' && value !== undefined) {
    if (!value.quality || value.qualityStandard === null) return [];
    const honors = value.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
    const standard = value.qualityStandard === 'twoTopThree'
      ? 'two of A/K/Q' : 'three of A/K/Q/J/10';
    return [`Your ${value.hcp} HCP fall within the ${value.minHcp}–${value.maxHcp} HCP range, ` +
      `and your ${value.length} ${suitPlural(candidate.call)} contain ${honors}, meeting ` +
      `the requirement for ${standard}. Natural ${candidate.call} is nonforcing ` +
      `after the opponent's 1NT overcall ${id}.`];
  }
  if (interference === 'takeoutDouble' && diagnostic?.callEvidence?.jumpShift !== undefined) {
    const selected = diagnostic?.callEvidence?.jumpShift;
    const chosen = selected?.considered.find((item) => item.call === candidate.call);
    const hcp = minorRequirement(candidate, 'hcp');
    if (selected?.selectedCall !== candidate.call || chosen === undefined ||
        hcp?.kind !== 'hcp' || !hcp.passed) return [];
    return [`Your ${hcp.actual} HCP fall within the ${hcp.min}–${hcp.max} HCP range, ` +
      `and your ${chosen.length} ${suitPlural(candidate.call)} meet the six-card minimum. ` +
      `The jump to ${candidate.call} is weak and nonforcing, not the uncontested ` +
      `strong jump-shift treatment ${id}.`];
  }
  if (interference === 'suitOvercall' && natural && rule.callCategory?.includes('signoff') === true) {
    const support = minorRequirement(candidate, 'partnerSupport');
    const points = minorRequirement(candidate, 'totalPoints');
    if (support?.kind !== 'partnerSupport' || support.actual === undefined ||
        !support.passed || points?.kind !== 'totalPoints' || !points.passed) return [];
    return [`Your ${support.actual} ${suitPlural(candidate.call)} and ${points.actual} ` +
      `total points with shortage meet the four-card support and nine-point maximum ` +
      `for a weak preemptive raise. ${candidate.call} takes away bidding room without ` +
      `inviting game ${id}.`];
  }
  if ((interference === 'takeoutDouble' || interference === 'notrumpOvercall') &&
      natural && rule.callCategory?.includes('signoff') === true && facts?.maxSupportPoints !== undefined) {
    if (facts?.partnerSuit === undefined || facts.partnerSupport === undefined ||
        facts.supportPoints === undefined || facts.minPartnerSupport === undefined) return [];
    const points = `${facts.supportPoints} total ${facts.supportPoints === 1 ? 'point' : 'points'} ` +
      `with shortage (${facts.hcp} HCP)`;
    const pointsVerb = facts.supportPoints === 1 ? 'meets' : 'meet';
    return [`Your ${facts.partnerSupport} ${suitPlural(`1${facts.partnerSuit}` as Call)} ` +
      `meet the ${facts.minPartnerSupport}-card support minimum. Your ${points} ` +
      `${pointsVerb} the weak-raise limits (0–6 HCP, at most nine support points). ` +
      `${candidate.call} is a nonforcing preemptive raise, not an invitation ${id}.`];
  }
  if (interference === 'suitOvercall' && natural && candidate.call.endsWith('NT')) {
    const hcp = minorRequirement(candidate, 'hcp');
    const balanced = minorRequirement(candidate, 'balanced');
    const stopper = minorRequirement(candidate, 'stopper');
    const call = result.normalizedCall;
    if (hcp === undefined || balanced?.passed !== true ||
        stopper?.passed !== true || stopper.suit === undefined || call === null) return [];
    if (call === '3NT' && hcp.min === 16 && hcp.max === 16) {
      return [`Your balanced 16-HCP hand has a stopper in the opponents' ${suitPlural(`1${stopper.suit}` as Call)}. ` +
        `No selected forcing suit response, negative Double or support cuebid qualifies, and you have no known major fit. ` +
        `Although ordinary direct 3NT shows 13–15 HCP, placing game is reasonable in this exceptional competitive situation. ` +
        `The overcall does not rule out slam; this is a practical choice rather than a precise strength guarantee ${id}.`];
    }
    const meaning = call === '1NT' ? 'nonforcing' :
      call === '2NT' ? 'invitational and nonforcing' : 'a game bid';
    return [`Your balanced hand has ${hcp.actual} HCP and a stopper in the opponents' ` +
      `${suitPlural(`1${stopper.suit}` as Call)}, meeting the ${hcpRangeText(hcp)} ` +
      `requirement for natural ${call}. This bid is ${meaning} ${id}.`];
  }
  if (candidate.call === 'Double') {
    if (facts?.unbidSuits === undefined || facts.minHcp === undefined) return [];
    const suits = facts.unbidSuits.map(({ suit, length, exact }) =>
      `${length} ${suitPlural(`1${suit}` as Call)}${exact === undefined ? '' : ' (exactly four required)'}`);
    const onlySuit = facts.unbidSuits[0];
    const promised = facts.unbidSuits.length === 1 && onlySuit !== undefined ?
      `${onlySuit.exact === undefined ? `at least ${onlySuit.min}` :
        `exactly ${onlySuit.exact}`} cards in ${suitPlural(`1${onlySuit.suit}` as Call)}` :
      facts.unbidSuits.every((item) => item.suit === 'H' || item.suit === 'S') ?
        'the shown holdings in both unbid majors' :
        'the shown holdings in both unbid minors';
    return [`With ${facts.hcp} HCP and ${suits.join(' and ')}, Double meets the ` +
      `${facts.minHcp}-HCP requirement and promises ${promised}. It is a negative, ` +
      `not a penalty, Double ${id}.`];
  }
  if (candidate.call === 'Redouble') {
    const hcp = candidate.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    if (hcp?.kind !== 'hcp') return [];
    const jordan = result.ruleDiagnostics.find((entry) =>
      entry.rule.auctionContext?.interference === 'takeoutDouble' &&
      entry.rule.callCategory?.includes('conventional') === true && entry.rule.calls?.includes('2NT') === true)
      ?.candidates.some((item) => item.ruleApplies === true);
    return [`With ${hcp.actual} HCP, Redouble shows strength without promising or ` +
      'denying support and may lead to penalizing the opponents if they bid. ' +
      (jordan === true
        ? 'Jordan 2NT also qualifies with this hand and describes the fit; unlike Redouble, ' +
          'Jordan requires opener to bid again. '
        : '') +
      `If the next opponent Passes, opener may Pass too, leaving the original doubler to act ${id}.`];
  }
  if (rule.callCategory?.includes('conventional') !== true || facts?.supportPoints === undefined ||
      facts.partnerSupport === undefined || facts.partnerSuit === undefined) return [];
  const suit = suitPlural(`1${facts.partnerSuit}` as Call);
  if (candidate.call === '2NT' && rule.callCategory?.includes('conventional') === true) {
    const redouble = result.ruleDiagnostics.find((entry) =>
      entry.rule.auctionContext?.interference === 'takeoutDouble' && entry.rule.calls?.includes('Redouble') === true)
      ?.candidates.some((item) => item.ruleApplies === true);
    return [`With ${facts.supportPoints} total points with shortage (${facts.hcp} HCP) ` +
      `and ${facts.partnerSupport} ${suit}, Jordan 2NT is an artificial limit-raise-or-better ` +
      `response, not natural notrump. ${redouble === true ?
        'Redouble also qualifies to show general strength, but Jordan identifies the fit. ' : ''}` +
      `It forces partner to continue ${id}.`];
  }
  return [`With ${facts.supportPoints} total points with shortage and ` +
    `${facts.partnerSupport} ${suit}, this cuebid artificially shows strong support, ` +
    `not a natural suit. Partner must bid again ${id}.`];
}

/// Only direct interference after a one-level suit opening belongs to these explanations.
function isCompetitiveResponderRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'responseBid' && context?.stage === 'responding' && context.openerLevel === 1 &&
    (context.interference === 'takeoutDouble' || context.interference === 'suitOvercall' ||
      context.interference === 'jumpSuitOvercall' || context.interference === 'notrumpOvercall');
}

/// Explain a qualifying natural new-suit response after a non-jump suit overcall.
/// HCP comes from the candidate's actual requirement check; length and the special
/// four-card exception come from the rule's recorded refinement, not a second test.
export function getNaturalNewSuitOvercallLines(result: BidEvalResult, rule: BidRule): string[] {
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  const considered = diagnostic?.callEvidence?.competitiveNewSuit?.considered.find((item) =>
    item.call === candidate.call);
  if (hcp?.kind !== 'hcp' || !hcp.passed || hcp.min === undefined ||
      considered === undefined) return [];
  const strength = `Your ${hcp.actual} HCP meet the ${hcp.min}-HCP minimum`;
  const length = `${considered.length} ${suitPlural(candidate.call)}`;
  const id = `[${rule.id}]`;
  if (candidate.call[0] === '1' && considered.minimum === 4) {
    const fit = considered.length === 4 ? 'meet' : 'exceed';
    return [`${strength}, and your ${length} ${fit} the four-card major minimum ` +
      `allowed after a 1D overcall of partner's minor. Natural ${candidate.call} ` +
      `forces one round ${id}.`];
  }
  const description = `${strength}, and your ${length} meet the ` +
    `${considered.minimum}-card new-suit requirement for ${candidate.call}.`;
  if (rule.callCategory?.includes('gameForcing') === true) {
    return [`${description} This natural three-level response forces to game ${id}.`];
  }
  if (candidate.call[0] === '2') {
    return [`${description} This natural response forces one round, but does not ` +
      `establish a game force even with a 2/1 agreement ${id}.`];
  }
  return [`${description} This natural response forces one round ${id}.`];
}

/// Compare competing descriptions only when every referenced call actually
/// qualifies for this hand. A supported alternative is not necessarily wrong.


/// Explain selected genuine overlaps in competitive responder's first action.
/// The bidding evaluator supplies the qualified alternatives; this adds no new rules.
/// The exact IDs below identify deliberately compared competitive treatments; the
/// jump-overcall examples also depend on the specific call/ID pairs.  Coordinate changes
/// to those treatment identities with the corresponding declarations in responding-rules.ts.
export function getCompetitiveResponseAlternativeLines(result: BidEvalResult, rule: BidRule): string[] {
  const call = result.normalizedCall;
  if (call === null || !result.userCallMatchingRules.some((item) => item.id === rule.id)) return [];
  const negativeId = 'respond-over-suit-negative-double';
  const naturalId = 'respond-over-suit-new-suit-one-level';
  const redoubleId = 'respond-after-double-redouble-values';
  const doubledNaturalId = 'respond-after-double-new-suit-one-level';
  if (rule.id === negativeId && call === 'Double') {
    const naturalCalls: Call[] = ['1H', '1S'];
    const alternatives = naturalCalls.filter((item) => qualifiedResponse(result, naturalId, item));
    if (alternatives.length > 0) {
    const suits = findCallDiagnostic(result, negativeId, 'Double').candidate
      ?.callEvidence?.competitiveResponse?.unbidSuits;
    if (suits === undefined) return [];
    return [`Natural ${alternatives.join(' or ')} also ${alternatives.length === 1 ? 'qualifies' : 'qualify'}, ` +
      `but ${call} describes both unbid majors (${suits.map((item) =>
        `${item.length} ${suitPlural(`1${item.suit}` as Call)}`).join(' and ')}) ` +
      `rather than choosing one suit immediately [${rule.id}].`];
    }
  }
  if (rule.id === naturalId && (call === '1H' || call === '1S') &&
      qualifiedResponse(result, negativeId, 'Double')) {
    return [`${call} is a supported natural, forcing suit response. Negative Double also ` +
      `qualifies here and describes the holdings in both unbid majors, rather than ` +
      `starting with just ${suitPlural(call)} [${negativeId}].`];
  }
  // A two-level natural suit and the Double may both qualify after a suit overcall.
  // Describe only the suits actually promised by the evaluated negative Double.
  const naturalTwoId = 'respond-over-suit-new-suit-two-level';
  const doubleSuits = result.ruleDiagnostics.find(({ rule: item }) => item.id === negativeId)
    ?.candidates.find((item) => item.call === 'Double' && item.ruleApplies)
    ?.callEvidence?.competitiveResponse?.unbidSuits;
  const doubleSuitText = doubleSuits?.map((item) =>
    suitPlural(`1${item.suit}` as Call)).join(' and ');
  const doubleRequirements = doubleSuits?.map((item) =>
    `${item.exact === undefined ? `at least ${item.min}` : `exactly ${item.exact}`} ` +
    `cards in ${suitPlural(`1${item.suit}` as Call)}`).join(' and ');
  if (rule.id === naturalTwoId && doubleRequirements !== undefined &&
      qualifiedResponse(result, negativeId, 'Double')) {
    return [`${call} is a natural, one-round forcing suit response. Negative Double also ` +
      `qualifies, promising ${doubleRequirements} without choosing ` +
      `this natural suit immediately [${negativeId}].`];
  }
  if (rule.id === negativeId && call === 'Double' && doubleSuitText !== undefined) {
    const alternatives = (['2C', '2D', '2H', '2S'] as Call[]).filter((item) =>
      qualifiedResponse(result, naturalTwoId, item));
    if (alternatives.length > 0) {
      return [`${alternatives.join(' or ')} also ${alternatives.length === 1 ?
        'qualifies' : 'qualify'} as a natural forcing suit response. Negative Double ` +
        `instead shows the ${doubleSuitText} holdings without selecting one suit ` +
        `immediately [${rule.id}].`];
    }
  }
  // Competition changes a jump shift to a weak, preemptive treatment.
  const weakTwoId = 'respond-after-double-new-suit-two-level';
  const weakJumpId = 'respond-after-double-weak-jump-shift';
  if (rule.id === weakTwoId && call[0] === '2') {
    const jump = `3${call.slice(1)}` as Call;
    if (qualifiedResponse(result, weakJumpId, jump)) {
      return [`Both ${call} and ${jump} qualify. ${call} is an economical natural, ` +
        `nonforcing new suit; the weak ${jump} jump shift takes away more bidding ` +
        `room. It does not promise extra strength [${weakJumpId}].`];
    }
  }
  if (rule.id === weakJumpId && call[0] === '3') {
    const economical = `2${call.slice(1)}` as Call;
    if (qualifiedResponse(result, weakTwoId, economical)) {
      return [`Both ${economical} and ${call} qualify. The natural ${economical} ` +
        `keeps bidding low; the weak, nonforcing ${call} jump shift is preemptive ` +
        `and consumes more room [${weakTwoId}].`];
    }
  }
  if (rule.id === 'respond-after-double-natural-1nt' && call === '1NT') {
    const alternative = result.ruleDiagnostics.find((entry) =>
      entry.rule.id === 'respond-after-double-new-suit-one-level')
      ?.candidates.find((item) => item.call === '1S' && item.ruleApplies);
    if (alternative !== undefined) {
      const length = minorRequirement(alternative, 'suitLength');
      if (length?.kind === 'suitLength' && length.actual !== undefined) {
        return [`Natural 1S also qualifies with your ${length.actual} spades and forces ` +
          `opener to bid again. Your 1NT instead shows a balanced, limited-strength ` +
          `hand and allows opener to Pass [respond-after-double-new-suit-one-level].`];
      }
    }
  }
  const preemptiveId = 'respond-over-suit-preemptive-jump-raise';
  if (rule.id === preemptiveId && qualifiedResponse(result, preemptiveId, call) &&
      getApplicableCandidateCalls(result).some((item) => item.call === 'Pass')) {
    return [`Pass also qualifies with this hand. ${call} instead uses the known ` +
      `trump fit for a weak preemptive raise, taking away bidding room without ` +
      `promising an invitation. Vulnerability and playing strength affect the ` +
      `tactical choice [${preemptiveId}].`];
  }
  if (call === 'Pass') {
    const jump = getApplicableCandidateCalls(result).find((item) =>
      item.rule.id === preemptiveId && item.call !== 'Pass');
    if (jump !== undefined) {
      return [`Pass is supported, but ${jump.call} also qualifies as a weak, ` +
        `preemptive raise using the known trump fit. It sacrifices bidding room ` +
        `for the opponents rather than promising extra strength [${preemptiveId}].`];
    }
  }
  if (rule.id === doubledNaturalId && call === '1S' &&
      qualifiedResponse(result, redoubleId, 'Redouble')) {
    return [`Redouble also qualifies to show general strength, but natural 1S immediately ` +
      `identifies your spade suit and forces opener to bid again [${redoubleId}].`];
  }
  if (rule.id === redoubleId && call === 'Redouble' &&
      qualifiedResponse(result, doubledNaturalId, '1S')) {
    return [`Natural 1S is also supported and immediately shows the spade suit, while ` +
      `Redouble shows general strength without identifying a suit [${doubledNaturalId}].`];
  }
  const threeCallRules: { call: Call; id: string }[] = [
    { call: '3C', id: 'respond-over-jump-new-suit-three-level' },
    { call: '3S', id: 'respond-over-jump-support-cuebid-major' },
    { call: '4H', id: 'respond-over-jump-major-game-constructive' },
  ];
  if (threeCallRules.some((item) => item.call === call && item.id === rule.id) &&
      threeCallRules.every((item) => qualifiedResponse(result, item.id, item.call))) {
    return [`All three continuations qualify: 3C naturally shows the long club suit ` +
      `and forces to game; 3S artificially shows game-going support for opener's ` +
      `hearts; 4H bids the major-suit game directly. Your ${call} is a supported ` +
      `way to describe this hand, emphasizing a different feature than the ` +
      `other choices [${rule.id}].`];
  }
  return [];
}

/// Add only evaluator-confirmed alternatives omitted from existing competitive comparisons.
/// Keep the earlier Redouble and three-way jump-overcall messages unchanged.
/// The exact IDs select particular cuebid, natural suit, Jordan, NT, and simple-raise
/// alternatives rather than generic calls with the same printed bid.  Coordinate their
/// identities with the declarations in responding-rules.ts.
export function getStage6BCompetitiveAlternativeLines(result: BidEvalResult, rule: BidRule): string[] {
  const call = result.normalizedCall;
  if (call === null || !result.userCallMatchingRules.some((item) => item.id === rule.id)) return [];
  const cueId = 'respond-over-suit-support-cuebid';
  const suitId = 'respond-over-suit-new-suit-one-level';
  const jordanId = 'respond-after-double-jordan-2nt-support';
  const doubledSuitId = 'respond-after-double-new-suit-one-level';
  const ntId = 'respond-after-double-natural-1nt';
  const raiseId = 'respond-to-major-w/-support-simple-raise';
  const supported = getApplicableCandidateCalls(result);

  if (rule.id === cueId) {
    const majors = (['1H', '1S'] as Call[]).filter((bid) =>
      qualifiedResponse(result, suitId, bid));
    if (majors.length > 0) {
      return [`Natural ${majors.join(' or ')} also ${majors.length === 1 ? 'qualifies' : 'qualify'} ` +
        `to show ${majors.length === 1 ? 'a major suit' : 'the major suits'} immediately. ` +
        `${call} instead artificially emphasizes invitational-or-better support ` +
        `for opener's suit [${suitId}].`];
    }
  }
  if (rule.id === suitId && (call === '1H' || call === '1S')) {
    const cue = supported.find((item) => item.rule.id === cueId);
    if (cue !== undefined) {
      return [`Artificial ${cue.call} also qualifies to show invitational-or-better ` +
        `support for opener's suit. Natural ${call} instead describes your ` +
        `${suitPlural(call)} immediately and forces one round [${cueId}].`];
    }
  }
  if (rule.id === doubledSuitId && call === '1S' &&
      qualifiedResponse(result, jordanId, '2NT')) {
    const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === jordanId)
      ?.candidates.find((item) => item.call === '2NT' && item.ruleApplies);
    const facts = candidate?.callEvidence?.competitiveResponse;
    if (facts?.partnerSuit !== undefined && facts.partnerSupport !== undefined &&
        facts.supportPoints !== undefined) {
      return [`Jordan 2NT also qualifies with ${facts.supportPoints} total points with shortage ` +
        `and ${facts.partnerSupport} ${suitPlural(`1${facts.partnerSuit}` as Call)}. ` +
        `It emphasizes opener's fit, whereas natural 1S describes your spades ` +
        `and forces one round [${jordanId}].`];
    }
  }
  if (rule.id === jordanId && call === '2NT' &&
      qualifiedResponse(result, doubledSuitId, '1S')) {
    const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === doubledSuitId)
      ?.candidates.find((item) => item.call === '1S' && item.ruleApplies);
    const length = candidate === undefined ? undefined : minorRequirement(candidate, 'suitLength');
    if (length?.kind === 'suitLength' && length.actual !== undefined) {
      return [`Natural 1S also qualifies with your ${length.actual} spades, showing that ` +
        `suit immediately and forcing one round. Jordan 2NT instead emphasizes ` +
        `your invitational-or-better support for opener [${doubledSuitId}].`];
    }
  }
  if (rule.id === ntId && call === '1NT') {
    const raise = supported.find((item) => item.rule.id === raiseId &&
      (item.call === '2H' || item.call === '2S'));
    if (raise !== undefined) {
      return [`${raise.call} also qualifies as a nonforcing simple raise showing ` +
        `opener's major-suit fit. Natural 1NT instead emphasizes balanced, limited ` +
        `values; it does not deny three-card support [${raiseId}].`];
    }
  }
  if (rule.id === raiseId && (call === '2H' || call === '2S') &&
      qualifiedResponse(result, ntId, '1NT')) {
    return [`Natural 1NT also qualifies to show balanced, limited values and allows ` +
      `opener to Pass. ${call} instead identifies your major-suit fit; it is also ` +
      `nonforcing [${ntId}].`];
  }
  return [];
}

/// The remaining exact IDs select particular failed competitive routes in teaching order;
/// coordinate them with the corresponding declarations.  General negative Double,
/// Redouble, and artificial support failures use the actual call and evaluated evidence.
export function getCompetitiveResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  if (result.normalizedCall === '1NT') {
    const { candidate: ntAfterDouble } = findCallDiagnostic(result, 'respond-after-double-natural-1nt');
    if (ntAfterDouble !== undefined && !ntAfterDouble.ruleApplies) {
      const hcp = minorRequirement(ntAfterDouble, 'hcp');
      const balanced = minorRequirement(ntAfterDouble, 'balanced');
      const id = '[respond-after-double-natural-1nt]';
      if (hcp?.kind === 'hcp' && !hcp.passed) {
        return [`Natural 1NT after a takeout Double requires ${hcpRangeText(hcp)}; ` +
          `you have ${hcp.actual} HCP ${id}.`];
      }
      if (balanced?.kind === 'balanced' && !balanced.passed) {
        return [`Natural 1NT after a takeout Double requires a balanced hand; ` +
          `yours is unbalanced ${id}.`];
      }
    }
  }
  const { candidate: oneLevel } = findCallDiagnostic(result, 'respond-after-double-new-suit-one-level');
  if (oneLevel !== undefined && !oneLevel.ruleApplies) {
    const hcp = minorRequirement(oneLevel, 'hcp');
    const length = minorRequirement(oneLevel, 'suitLength');
    const id = '[respond-after-double-new-suit-one-level]';
    if (hcp?.kind === 'hcp' && !hcp.passed) {
      return [`Natural ${oneLevel.call} after a takeout Double needs ${hcpRangeText(hcp)}; ` +
        `you have ${hcp.actual} HCP ${id}.`];
    }
    if (length?.kind === 'suitLength' && !length.passed &&
        length.min !== undefined && length.actual !== undefined) {
      return [`Natural ${oneLevel.call} after a takeout Double requires at least ` +
        `${length.min} ${suitPlural(oneLevel.call)}; you have ${length.actual} ${id}.`];
    }
  }
  const weakTwoIds = [
    'respond-after-double-new-suit-two-level',
    'respond-over-1nt-new-suit-two-level',
  ];
  for (const id of weakTwoIds) {
    const { candidate } = findCallDiagnostic(result, id);
    const facts = candidate?.callEvidence?.competitiveTwoLevelNewSuit;
    if (candidate === undefined || candidate.ruleApplies || facts === undefined) continue;
    const entered = candidate.call;
    if (facts.hcp < facts.minHcp || facts.hcp > facts.maxHcp) {
      return [`Natural ${entered} requires ${facts.minHcp}–${facts.maxHcp} HCP; ` +
        `you have ${facts.hcp} HCP [${id}].`];
    }
    if (facts.length < facts.minLength) {
      return [`Natural ${entered} requires at least ${facts.minLength} ` +
        `${suitPlural(entered)}; you have ${facts.length} [${id}].`];
    }
    if (!facts.quality) {
      return [`Your ${facts.length} ${suitPlural(entered)} lack the required suit ` +
        `honors (two of A/K/Q or three of A/K/Q/J/10) [${id}].`];
    }
  }
  // A rejected jump shift can disappear during refinement, but its actual
  // suit length is still recorded among the considered jump bids.
  const jumpId = 'respond-after-double-weak-jump-shift';
  const jump = result.ruleDiagnostics.find((entry) => entry.rule.id === jumpId)
    ?.callEvidence?.jumpShift;
  const jumpedSuit = jump?.considered.find((item) => item.call === result.normalizedCall);
  if (jumpedSuit !== undefined) {
    if (jumpedSuit.length < 6) {
      return [`Weak ${jumpedSuit.call} after a takeout Double requires at least six ` +
        `${suitPlural(jumpedSuit.call)}; you have ${jumpedSuit.length} [${jumpId}].`];
    }
    if (jump !== undefined && (jump.hcp < 4 || jump.hcp > 7)) {
      return [`Weak ${jumpedSuit.call} after a takeout Double requires 4–7 HCP; ` +
        `you have ${jump.hcp} [${jumpId}].`];
    }
    if (jump !== undefined && jump.selectedCall !== null) {
      return [`The weak jump-shift treatment selects ${jump.selectedCall} from your ` +
        `qualifying long suits, rather than ${jumpedSuit.call} [${jumpId}].`];
    }
  }
  const preemptiveIds = [
    'respond-over-suit-preemptive-jump-raise',
    'respond-after-double-weak-jump-raise',
    'respond-over-1nt-preemptive-jump-raise',
  ];
  for (const id of preemptiveIds) {
    const { candidate } = findCallDiagnostic(result, id);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const support = minorRequirement(candidate, 'partnerSupport');
    const points = minorRequirement(candidate, 'totalPoints');
    const facts = candidate.callEvidence?.competitiveResponse;
    if (support?.kind === 'partnerSupport' && !support.passed &&
        support.min !== undefined && support.actual !== undefined) {
      return [`The weak preemptive ${candidate.call} raise requires at least ` +
        `${support.min} trumps; you have ${support.actual} [${id}].`];
    }
    if (points?.kind === 'totalPoints' && !points.passed && points.max !== undefined) {
      return [`The weak preemptive ${candidate.call} raise permits at most ` +
        `${points.max} total points with shortage; you have ${points.actual} [${id}].`];
    }
    if (facts === undefined || facts.partnerSupport === undefined ||
        facts.minPartnerSupport === undefined) continue;
    if (facts.partnerSupport < facts.minPartnerSupport) {
      return [`The weak preemptive ${candidate.call} raise requires at least ` +
        `${facts.minPartnerSupport} ${suitPlural(`1${facts.partnerSuit}` as Call)}; ` +
        `you have ${facts.partnerSupport} [${id}].`];
    }
    if (facts.maxHcp !== undefined && facts.hcp > facts.maxHcp) {
      return [`The weak preemptive ${candidate.call} raise permits at most ` +
        `${facts.maxHcp} HCP; you have ${facts.hcp} [${id}].`];
    }
    if (facts.maxSupportPoints !== undefined && facts.supportPoints !== undefined &&
        facts.supportPoints > facts.maxSupportPoints) {
      return [`The weak preemptive ${candidate.call} raise permits at most ` +
        `${facts.maxSupportPoints} total points with shortage; you have ` +
        `${facts.supportPoints} [${id}].`];
    }
  }
  // For a 16-count, explain the exceptional NT treatment before reporting the
  // ordinary 13–15 limit.  Evidence identifies the treatment without a new ID dependency.
  if (result.normalizedCall === '3NT') {
    const exceptional = result.ruleDiagnostics.flatMap((entry) => entry.candidates).find((candidate) => {
      const strength = minorRequirement(candidate, 'hcp');
      return isCompetitiveResponderRule(candidate.rule) && candidate.call === '3NT' &&
        strength?.min === 16 && strength.max === 16 && strength.passed;
    });
    if (exceptional !== undefined && !exceptional.ruleApplies) {
      const id = `[${exceptional.rule.id}]`;
      const stopper = minorRequirement(exceptional, 'stopper');
      const balanced = minorRequirement(exceptional, 'balanced');
      const support = minorRequirement(exceptional, 'partnerSupport');
      if (balanced?.passed === false) return [`The exceptional 16-HCP 3NT response requires balanced distribution ${id}.`];
      if (stopper?.passed === false && stopper.suit !== undefined) {
        return [`The exceptional 16-HCP 3NT response requires a stopper in the opponents' ${suitPlural(`1${stopper.suit}` as Call)}; your hand lacks one ${id}.`];
      }
      if (support?.passed === false) return [`With a known major fit, the exceptional 16-HCP 3NT treatment does not apply; describe the fit instead ${id}.`];
      return [`The exceptional 16-HCP 3NT treatment is for hands without a suitable forcing alternative.  A natural forcing suit, negative Double or support cuebid is available instead ${id}.`];
    }
  }
  const { candidate: nt } = findCallDiagnostic(result, 'respond-over-suit-natural-notrump');
  if (nt !== undefined && !nt.ruleApplies) {
    const hcp = minorRequirement(nt, 'hcp');
    const balanced = minorRequirement(nt, 'balanced');
    const stopper = minorRequirement(nt, 'stopper');
    const entered = result.normalizedCall;
    const id = '[respond-over-suit-natural-notrump]';
    if (hcp !== undefined && !hcp.passed) {
      return [`Natural ${entered} requires ${hcpRangeText(hcp)}; you have ${hcp.actual} HCP ${id}.`];
    }
    if (balanced !== undefined && !balanced.passed) {
      return [`Natural ${entered} requires a balanced hand; yours is not balanced ${id}.`];
    }
    if (stopper !== undefined && !stopper.passed && stopper.suit !== undefined) {
      return [`Natural ${entered} requires a stopper in the opponents' ` +
        `${suitPlural(`1${stopper.suit}` as Call)}; your hand lacks one ${id}.`];
    }
  }
  const newSuit = result.ruleDiagnostics.find(({ rule }) =>
    rule.id === 'respond-over-suit-new-suit-two-level');
  const checked = newSuit?.callEvidence?.competitiveNewSuit?.considered.find((item) =>
    item.call === result.normalizedCall && item.length < item.minimum);
  if (checked !== undefined && getApplicableCandidateCalls(result).some((item) =>
      item.call === 'Double' && item.rule.id === 'respond-over-suit-negative-double')) {
    return [`Natural ${checked.call} needs at least ${checked.minimum} ${suitPlural(checked.call)}; ` +
      `you have ${checked.length}. Negative Double instead shows the required unbid-suit holdings ` +
      `[${newSuit!.rule.id}].`];
  }
  for (const diagnostic of result.ruleDiagnostics) {
    if (!isCompetitiveResponderRule(diagnostic.rule)) continue;
    const id = diagnostic.rule.id;
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const facts = candidate.callEvidence?.competitiveResponse;
    const entered = result.normalizedCall;
    if (candidate.call === 'Double' && entered === 'Double' && facts !== undefined) {
      if (facts.minHcp !== undefined && facts.hcp < facts.minHcp) {
        return [`Negative Double requires at least ${facts.minHcp} HCP; you have ${facts.hcp} [${id}].`];
      }
      for (const suit of facts.unbidSuits ?? []) {
        if (suit.length < suit.min || (suit.exact !== undefined && suit.length !== suit.exact)) {
          const requirement = suit.exact === undefined ? `at least ${suit.min}` : `exactly ${suit.exact}`;
          return [`Negative Double requires ${requirement} ${suitPlural(`1${suit.suit}` as Call)}; ` +
            `you have ${suit.length} [${id}].`];
        }
      }
    }
    if (candidate.call === 'Redouble' && entered === 'Redouble') {
      const hcp = candidate.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
      if (hcp?.kind === 'hcp' && !hcp.passed) {
        return [`Strength-showing Redouble requires at least ${hcp.min} HCP; you have ${hcp.actual} [${id}].`];
      }
    }
    if (facts !== undefined && candidate.rule.callCategory?.includes('conventional') === true &&
        candidate.call !== 'Double' && candidate.call !== 'Redouble') {
      if (facts.minPartnerSupport !== undefined && facts.partnerSupport !== undefined &&
          facts.partnerSupport < facts.minPartnerSupport) {
        return [`This artificial support bid requires at least ${facts.minPartnerSupport} ` +
          `cards in partner's ${suitPlural(`1${facts.partnerSuit}` as Call)}; you have ` +
          `${facts.partnerSupport} [${id}].`];
      }
      if (facts.minSupportPoints !== undefined && facts.supportPoints !== undefined &&
          facts.supportPoints < facts.minSupportPoints) {
        return [`This artificial support bid requires at least ${facts.minSupportPoints} ` +
          `total points with shortage; you have ${facts.supportPoints} [${id}].`];
      }
    }
  }
  return [];
}



function qualifiedResponse(result: BidEvalResult, ruleId: string, call: Call): boolean {
  return result.ruleDiagnostics.some(({ rule, candidates }) =>
    rule.id === ruleId && candidates.some((item) => item.call === call && item.ruleApplies));
}

///
//// Responses to a weak-two opening: strength and suit choices
///
/// Explain Pass, raises, inquiries, and new suits over partner's weak two
/// from the evaluated fit and Guideline-of-17 evidence.
export function getWeakTwoResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isWeakTwoResponse(rule)) return [];
  const { entry, candidate, facts } = weakTwoResponseDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true || facts === undefined) return [];
  const id = `[${rule.id}]`;
  const suit = suitPlural(`1${facts.openingSuit}` as Call);
  if (candidate.call === 'Pass') {
    return [`You have ${facts.support} ${suit}. ${guidelineOf17Explanation(facts)}, ` +
      `below 17. Pass leaves the weak two in place; unusual playing strength still calls ` +
      `for judgment ${id}.`];
  }
  if (candidate.call[0] === '3' && rule.callCategory?.includes('signoff') === true) {
    return [`With exactly three ${suit}, your partnership has at least nine trumps. ` +
      `${guidelineOf17Explanation(facts)}, below 17. This raise furthers the preempt; ` +
      `it is nonforcing and opener normally Passes ${id}.`];
  }
  if (candidate.call[0] === '4' && rule.callCategory?.includes('signoff') === true) {
    const major = facts.openingSuit === 'H' || facts.openingSuit === 'S';
    return [`Your ${facts.support} ${suit} give the partnership at least ten trumps. ` +
      (major
        ? 'The raise may be a further preempt or an attempt to make game. '
        : 'This is a further preempt, not a game contract in a minor. ') +
      `Opener is not required to bid again ${id}.`];
  }
  if (candidate.call === '2NT') {
    const newSuitEntry = result.ruleDiagnostics.find(({ rule: other }) =>
      isWeakTwoResponse(other) && other.callCategory?.includes('natural') === true &&
      other.callCategory.includes('forcing'));
    const newSuit = newSuitEntry?.candidates.find((item) => item.ruleApplies);
    return [`${guidelineOf17Explanation(facts)}, meeting 17. ` +
      `Artificial 2NT investigates game by asking opener about strength and features; ` +
      `it is not an offer to play in notrump ${id}.`,
    ...(newSuit === undefined ? [] : [
      `Natural ${newSuit.call} also qualifies as a forcing response, describing your good ` +
      `five-card-or-longer ${suitPlural(newSuit.call)} immediately. Both calls are supported: ` +
      `2NT asks about opener's hand, while ${newSuit.call} describes your suit ` +
      `[${newSuit.rule.id}].`])];
  }
  const selection = entry?.callEvidence?.weakTwoNewSuit;
  const chosen = selection?.considered.find((item) => item.call === result.normalizedCall);
  if (chosen === undefined || !chosen.quality || chosen.qualityStandard === null ||
      selection?.selected !== result.normalizedCall) return [];
  const honors = chosen.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const standard = chosen.qualityStandard === 'twoTopThree'
    ? 'two of A/K/Q' : 'three of A/K/Q/J/10';
  const twoNt = result.ruleDiagnostics.find(({ rule: other }) =>
    isWeakTwoResponse(other) && other.calls?.includes('2NT') === true)
    ?.candidates.some(({ ruleApplies }) => ruleApplies);
  return [`${guidelineOf17Explanation(facts)}, meeting 17. Your ${chosen.length} ` +
    `${suitPlural(result.normalizedCall!)} contain ${honors}, satisfying the ` +
    `suit-quality standard of ${standard}. ${result.normalizedCall} is natural and ` +
    `forcing one round. ` +
    (twoNt ? 'Artificial 2NT also qualifies; it asks about opener’s strength and features, ' +
      `while ${result.normalizedCall} describes your good suit immediately. Both calls ` +
      'are supported. ' : '') +
    `[${rule.id}].`];
}

export function getWeakTwoResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  for (const entry of result.ruleDiagnostics) {
    if (!isWeakTwoResponse(entry.rule)) continue;
    const id = entry.rule.id;
    const { candidate, facts } = weakTwoResponseDiagnostic(result, id);
    if (entry.callEvidence?.weakTwoNewSuit !== undefined) {
      const choice = entry?.callEvidence?.weakTwoNewSuit;
      const checked = choice?.considered.find((item) => item.call === call);
      if (checked === undefined) continue;
      if (!checked.economical) return [`${call} is above the cheapest available bid in ` +
        `that suit after opener's weak two [${id}].`];
      if (checked.length < 5) return [`A forcing new-suit response requires at least five ` +
        `${suitPlural(call)}; you have ${checked.length} [${id}].`];
      if (!checked.quality) return [`Your ${checked.length}-card ${suitPlural(call)} lack ` +
        `the required suit quality (2 of top 3 honors or 3 of top 5 honors) [${id}].`];
      if (choice?.selected !== null && choice?.selected !== call) {
        return [`With more than one good new suit, ${choice?.selected} comes first ` +
          `by length and suit rank [${id}].`];
      }
    }
    if (candidate === undefined || candidate.ruleApplies || facts === undefined) continue;
    if (candidate.call === 'Pass' && call === 'Pass') {
      if (facts.support > 2) return [`The weak-two Pass requires at most two ` +
        `${suitPlural(`1${facts.openingSuit}` as Call)}; you have ${facts.support} [${id}].`];
      if (facts.guideline >= 17) return [`${guidelineOf17Explanation(facts)}, reaching ` +
        `the threshold for investigating game rather than automatically Passing [${id}].`];
    }
    if (candidate.call[0] === '3' && entry.rule.callCategory?.includes('signoff') === true &&
        call === candidate.call) {
      if (facts.support !== 3) return [`This preemptive raise needs exactly three trumps; ` +
        `you have ${facts.support} [${id}].`];
      if (facts.guideline >= 17) return [`${guidelineOf17Explanation(facts)}, ` +
        `so a game investigation may be more suitable than this weak raise [${id}].`];
    }
    if (candidate.call[0] === '4' && entry.rule.callCategory?.includes('signoff') === true &&
        call === candidate.call && facts.support < 4) {
      return [`The four-level raise needs at least four trumps; you have ` +
        `${facts.support} [${id}].`];
    }
    if (candidate.call === '2NT' && call === '2NT' && facts.guideline < 17) {
      return [`${guidelineOf17Explanation(facts)}, below the 17 required for ` +
        `the forcing 2NT inquiry [${id}].`];
    }
    if (entry.callEvidence?.weakTwoNewSuit !== undefined && call === candidate.call && facts.guideline < 17) {
      return [`${guidelineOf17Explanation(facts)}, below the 17 required for ` +
        `this forcing new-suit response [${id}].`];
    }
  }
  return [];
}

/// Quiet responses to any weak two share the same declared opening-call set.
function isWeakTwoResponse (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'responseBid' && context?.stage === 'responding' &&
    context.interference === 'none' && context.openerCalls?.every((call) =>
      call === '2D' || call === '2H' || call === '2S') === true && context.openerCalls.length > 0;
}

///
//// Responses to partner's three-level preempt
///
/// Describe the actual trump fit or good new suit, and identify a supported alternative
/// without claiming that the structural checks estimate how many tricks can be taken.
export function getThreeLevelPreemptResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isThreeLevelPreemptResponse(rule) || result.normalizedCall === null)
    return [];
  const { diagnostic: entry, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const id = `[${rule.id}]`;
  const fit = candidate.callEvidence?.threeLevelPreemptResponse;
  if (candidate.call === 'Pass' && fit !== undefined) {
    const newSuitEntry = result.ruleDiagnostics.find((item) =>
      item.callEvidence?.threeLevelPreemptNewSuit !== undefined);
    const newSuit = newSuitEntry?.candidates.find((item) => item.ruleApplies);
    return [`You have ${fit.support} ${suitPlural(`1${fit.openingSuit}` as Call)} ` +
      `opposite opener's promised seven-card suit. Pass qualifies structurally with ` +
      `two or fewer trumps, but this does not establish that game is unlikely ${id}.`,
    ...(newSuit === undefined ? [] : [
      `Natural ${newSuit.call} also qualifies, showing your good long suit and forcing ` +
      `one round. Pass and ${newSuit.call} are both supported for your hand; ` +
      `deciding whether to pursue game requires playing-trick judgment ` +
      `[${newSuit.rule.id}].`])];
  }
  if (candidate.call[0] === '4' && fit !== undefined) {
    return [`Your ${fit.support} ${suitPlural(`1${fit.openingSuit}` as Call)} ` +
      `combine with opener's promised seven to give at least ${fit.support + 7} ` +
      `trumps. Raising to ${result.normalizedCall} is nonforcing; in a major it ` +
      `may also be the game contract ${id}.`];
  }
  const selection = entry?.callEvidence?.threeLevelPreemptNewSuit;
  const chosen = selection?.considered.find(({ call }) => call === result.normalizedCall);
  if (chosen === undefined || !chosen.quality || chosen.qualityStandard === null ||
      !chosen.economical || !chosen.belowGame ||
      chosen.length < chosen.minLength || selection?.selected !== result.normalizedCall) return [];
  const honors = chosen.honors.map((rank) => rank === 'T' ? '10' : rank).join('-');
  const standard = chosen.qualityStandard === 'twoTopThree'
    ? 'two of A/K/Q' : 'three of A/K/Q/J/10';
  const pass = result.ruleDiagnostics.find(({ rule: other }) =>
    isThreeLevelPreemptResponse(other) && other.calls?.includes('Pass') === true)
    ?.candidates.find((item) => item.call === 'Pass' && item.ruleApplies);
  return [`Your ${chosen.length} ${suitPlural(result.normalizedCall)} contain ${honors}, ` +
    `meeting the ${standard} honor requirement for this ${chosen.minLength}-card-minimum ` +
    `response. Natural ${result.normalizedCall} is forcing one round, showing game ` +
    `interest; actual game prospects require playing-trick judgment ${id}.`,
  ...(pass !== undefined ? [
    `Pass also qualifies under the two-or-fewer-trumps structural check, but ` +
    `${result.normalizedCall} describes your good long suit. That Pass check alone ` +
    `does not establish Pass as the better choice ` +
    `[${pass.rule.id}].`] : [])];
}

/// Explain only an attempted three-level-preempt response that failed its evaluated checks.
export function getThreeLevelPreemptResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  const candidates = result.ruleDiagnostics.filter(({ rule }) => isThreeLevelPreemptResponse(rule))
    .flatMap(({ candidates }) => candidates.filter((item) => item.call === call));
  const passCandidate = candidates.find((item) => item.call === 'Pass');
  const passFacts = passCandidate?.callEvidence?.threeLevelPreemptResponse;
  if (call === 'Pass' && passFacts !== undefined && passFacts.support > 2 &&
      passCandidate?.ruleApplies === false) {
    return [`This structural Pass treatment requires at most two ` +
      `${suitPlural(`1${passFacts.openingSuit}` as Call)}; you have ` +
      `${passFacts.support} [${passCandidate.rule.id}].`];
  }
  const raiseCandidate = candidates.find((item) => item.call[0] === '4' &&
    item.callEvidence?.threeLevelPreemptResponse !== undefined);
  const raiseFacts = raiseCandidate?.callEvidence?.threeLevelPreemptResponse;
  if (raiseFacts !== undefined && raiseFacts.support < 3 &&
      raiseCandidate?.ruleApplies === false) {
    return [`Raising partner's three-level preempt to ${call} needs at least ` +
      `three ${suitPlural(`1${raiseFacts.openingSuit}` as Call)} opposite the ` +
      `promised seven-card suit; you have ${raiseFacts.support} ` +
      `[${raiseCandidate.rule.id}].`];
  }
  const entry = result.ruleDiagnostics.find((item) =>
    item.callEvidence?.threeLevelPreemptNewSuit !== undefined);
  const selection = entry?.callEvidence?.threeLevelPreemptNewSuit;
  const chosen = selection?.considered.find((item) => item.call === call);
  if (chosen === undefined || entry === undefined) return [];
  const id = `[${entry.rule.id}]`;
  if (!chosen.economical) return [`${call} is not the cheapest legal bid in that ` +
    `new suit after opener's three-level preempt ${id}.`];
  if (!chosen.belowGame) return [`${call} reaches game in that suit. This treatment ` +
    `covers only natural forcing new suits below game ${id}.`];
  if (chosen.length < chosen.minLength) return [`A natural forcing ${call} response ` +
    `needs at least ${chosen.minLength} ${suitPlural(call)}; you have ` +
    `${chosen.length} ${id}.`];
  if (!chosen.quality) return [`Your ${chosen.length} ${suitPlural(call)} do not ` +
    `meet the suit honor requirement (two of A/K/Q or three of A/K/Q/J/10) ${id}.`];
  if (selection?.selected !== null && selection?.selected !== call) {
    return [`Of the qualifying new suits, this treatment selects ${selection?.selected} ` +
      `by length and suit rank instead of ${call} ${id}.`];
  }
  return [];
}

function isThreeLevelPreemptResponse (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'responseBid' && context?.stage === 'responding' &&
    context.interference === 'none' && context.openerLevel === 3 && context.openerStrain === 'suit';
}

///
/// Responder's natural choices when an opponent makes a preemptive jump overcall.
///
export function getJumpResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isNaturalJumpOvercallResponse(rule) || result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const id = `[${rule.id}]`;
  if (candidate.call[0] === '4') {
    const points = minorRequirement(candidate, 'totalPoints');
    const support = minorRequirement(candidate, 'partnerSupport');
    if (points?.kind !== 'totalPoints' || !points.passed || points.min === undefined ||
        support?.kind !== 'partnerSupport' || !support.passed ||
        support.actual === undefined || support.min === undefined) return [];
    return [`Your ${points.actual} total points with shortage meet the ${points.min}-point ` +
      `minimum, and your ${support.actual} ${suitPlural(result.normalizedCall)} meet the ` +
      `${support.min}-card support requirement. ${result.normalizedCall} bids game ` +
      `constructively, rather than as a weak preemptive game raise ${id}.`];
  }
  const facts = candidate.callEvidence?.jumpResponseNotrump;
  if (facts !== undefined) {
    const description = result.normalizedCall === '2NT'
      ? 'a natural, invitational 2NT' : 'natural 3NT at game';
    return [`With ${facts.hcp} HCP, balanced distribution, and a stopper in ` +
      `${suitPlural(`1${facts.opponentSuit}` as Call)}, this is ${description}. ` +
      `It is not an artificial support raise ${id}.`];
  }
  const support = minorRequirement(candidate, 'partnerSupport');
  if (support !== undefined) {
    const points = minorRequirement(candidate, 'totalPoints');
    if (points === undefined) return [];
    return [`With ${points.actual} total points with shortage and ` +
      `${support.actual} ${suitPlural(`1${support.suit}` as Call)}, this is the cheapest ` +
      `available raise after the opponent's preempt. It is nonforcing, not a ` +
      `strength-showing jump raise ${id}.`];
  }
  const hcp = minorRequirement(candidate, 'hcp');
  const length = minorRequirement(candidate, 'suitLength');
  if (hcp === undefined || length === undefined) return [];
  const three = rule.callCategory?.includes('gameForcing') === true;
  return [`With ${hcp.actual} HCP and ${length.actual} ${suitPlural(result.normalizedCall)}, ` +
    `${result.normalizedCall} is a natural new suit at the cheapest available level. ` +
    (three ? 'At the three level it forces to game. ' : 'At the two level it forces one round. ') +
    `[${rule.id}].`];
}

export function getJumpResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    if (!isNaturalJumpOvercallResponse(diagnostic.rule)) continue;
    const id = diagnostic.rule.id;
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    if (candidate === undefined || candidate.ruleApplies) continue;
    if (candidate.call[0] === '4') {
      const points = minorRequirement(candidate, 'totalPoints');
      const support = minorRequirement(candidate, 'partnerSupport');
      const failed: string[] = [];
      if (points?.kind === 'totalPoints' && !points.passed && points.min !== undefined) {
        failed.push(`Constructive ${result.normalizedCall} requires at least ${points.min} ` +
          `total points with shortage; you have ${points.actual} [${id}].`);
      }
      if (support?.kind === 'partnerSupport' && !support.passed && support.min !== undefined) {
        failed.push(`Constructive ${result.normalizedCall} requires at least ${support.min} ` +
          `trumps in opener's major; you have ${support.actual} [${id}].`);
      }
      if (failed.length > 0) return failed;
      continue;
    }
    const facts = candidate.callEvidence?.jumpResponseNotrump;
    if (facts !== undefined) {
      if (facts.hcp < facts.minHcp || facts.hcp > facts.maxHcp) {
        return [`Natural ${result.normalizedCall} requires ${facts.minHcp}–${facts.maxHcp} HCP; ` +
          `you have ${facts.hcp} [${id}].`];
      }
      if (!facts.balanced) return [`Natural ${result.normalizedCall} requires ` +
        `balanced distribution [${id}].`];
      if (!facts.stopper) return [`Natural ${result.normalizedCall} requires ` +
        `a stopper in the opponent's ${suitPlural(`1${facts.opponentSuit}` as Call)} [${id}].`];
      continue;
    }
    const hcp = minorRequirement(candidate, 'hcp');
    const length = minorRequirement(candidate, 'suitLength');
    const points = minorRequirement(candidate, 'totalPoints');
    const support = minorRequirement(candidate, 'partnerSupport');
    if (hcp !== undefined && !hcp.passed) {
      return [`This natural new-suit response requires at least ${hcp.min} HCP; ` +
        `you have ${hcp.actual} [${id}].`];
    }
    if (length !== undefined && !length.passed) {
      return [`This natural new-suit response requires at least ${length.min} ` +
        `${suitPlural(result.normalizedCall)}; you have ${length.actual} [${id}].`];
    }
    if (points !== undefined && !points.passed) {
      return [`The nonforcing three-level raise requires ${strengthRange(points, 'shortage')}; ` +
        `you have ${points.actual} [${id}].`];
    }
    if (support !== undefined && !support.passed) {
      return [`This raise needs at least ${support.min} trumps; ` +
        `you have ${support.actual} [${id}].`];
    }
  }
  return [];
}

/// Natural responses to a jump overcall exclude the artificial cuebid, Double, and Pass.
function isNaturalJumpOvercallResponse (rule: BidRule): boolean {
  return rule.kind === 'responseBid' && rule.auctionContext?.stage === 'responding' &&
    rule.auctionContext.interference === 'jumpSuitOvercall' &&
    rule.callCategory?.includes('natural') === true;
}

function weakTwoResponseDiagnostic(result: BidEvalResult, id: string) {
  const { diagnostic: entry, candidate } = findCallDiagnostic(result, id);
  return { entry, candidate, facts: candidate?.callEvidence?.weakTwoResponse };
}

function guidelineOf17Explanation(facts: NonNullable<CallEvidence['weakTwoResponse']>): string {
  return `Guideline of 17 (HCP plus the number of cards you hold in opener's suit): ` +
    `${facts.hcp} + ${facts.support} = ${facts.guideline}`;
}

///
//// Advancing outstanding or displaced takeout Doubles
///

/// The direct quiet and contested takeout advances share broad auctionContext declarations.
/// getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() select these exact quiet
/// treatments; sandwich advances have their own explicit context.
const QUIET_TAKEOUT_ADVANCE_RULE_IDS = [
  'advance-takeout-double-minimum-suit',
  'advance-takeout-double-invitational-jump',
  'advance-takeout-double-strong-cuebid',
  'advance-takeout-double-one-notrump',
  'advance-takeout-double-two-notrump',
  'advance-takeout-double-three-notrump',
  'advance-takeout-double-major-game',
  'advance-weak-two-double-direct-major-game',
];



/// Convey the meaning of the selected treatment and its actual evaluated qualification.
/// The refiner and hand predicate, not this function, determine which calls survive.
export function getTakeoutAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isInitialTakeoutAdvance(rule) || result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const points = minorRequirement(candidate, 'totalPoints');
  const length = minorRequirement(candidate, 'suitLength');
  const hcp = minorRequirement(candidate, 'hcp');
  const balanced = minorRequirement(candidate, 'balanced');
  const stopper = minorRequirement(candidate, 'stopper');
  const choice = diagnostic?.callEvidence?.takeoutSuitSelection;
  if (call === 'Pass' && isSandwichTakeoutAdvance(rule)) return [
    `Opener has displaced partner's Double, so you no longer have to bid. ` +
    `No selected constructive free advance qualifies; Pass is reasonable ${id}.`];
  if (isSandwichTakeoutAdvance(rule) && choice?.sandwich?.outstanding === false) {
    const fit = minorRequirement(candidate, 'guaranteedFit');
    if (fit === undefined || points === undefined) return [];
    return [`You are free to Pass after opener's intervening bid. With ${points.actual} total points with length ` +
      `and ${fit.ownLength} ${suitPlural(call)} opposite a public minimum of ${fit.partnerMinimum}, you have ` +
      `at least ${fit.combinedMinimum} trumps. ${call} is a constructive, economical natural advance; partner may Pass ${id}.`];
  }
  if (choice?.jump === 0) {
    if (points === undefined) return [];
    const selected = choice.considered.find((item) => item.call === call);
    if (selected === undefined) return [];
    const fallback = selected.length === 3 && !choice.hasFourCardUnbidSuit;
    const forcedThree = choice.openingLevel === 2 && call[0] === '3';
    const sandwich = choice.sandwich;
    const base = `Partner's takeout Double normally asks you to choose a suit, even with ` +
      `no HCP. With ${points.actual} total points with length and ${selected.length} ` +
      `${suitPlural(call)}, ${call} is a natural, nonforcing response at the cheapest level; ` +
      `partner may Pass ${id}.`;
    const special = fallback
      ? ' No four-card unbid suit is available, so this three-card suit is a necessary fallback, ' +
        'not a promise of four cards.'
      : sandwich !== undefined && call[0] === '3'
        ? ` Responder's ${sandwich.doubledContract} remains doubled; bidding space forces the minimum response to three, not an invitation.`
        : forcedThree
        ? ' After the weak-two opening, bidding space forces this cheapest suit response to ' +
          `the three level; it can show as many as ${points.max} total points with length ` +
          'without becoming an invitation.'
        : '';
    const first = choice.retainedCalls[0];
    const preference = first !== undefined && first !== call &&
      choice.retainedCalls.includes(call) ?
      ` ${first} is also supported and is preferred by the selected suit-length/tie-breaking order.` : '';
    const minimumFallback = sandwich !== undefined && points.actual >= 9 ?
      ' The selected treatment has no qualifying invitation for this hand and auction; an economical response is still necessary.' : '';
    return [base + special + preference + minimumFallback];
  }
  if (choice?.jump === 1) {
    const selected = choice.considered.find((item) => item.call === call);
    if (points === undefined || selected === undefined) return [];
    const fit = minorRequirement(candidate, 'guaranteedFit');
    const fitText = fit === undefined ? '' : ` Partner promises at least ${fit.partnerMinimum} cards in the suit, ` +
      `guaranteeing at least ${fit.combinedMinimum} trumps.`;
    return [`With ${points.actual} total points with length and ${selected.length} ` +
      `${suitPlural(call)}, ${call} is an invitational jump above the cheapest ` +
      `${selected.cheapest ?? 'available'} response in that suit. It shows more strength ` +
      `than the minimum response but is not forcing: partner may Pass ${id}.` + fitText];
  }
  if (rule.callCategory?.includes('conventional') === true) {
    if (points === undefined) return [];
    return [`With ${points.actual} total points with length, ${call} qualifies as a strong ` +
      `artificial cuebid of opener's suit. It does not promise that suit or support for any ` +
      `one unbid suit. Partner must bid again, but the cuebid alone does not force to game ${id}.`];
  }
  if (call.endsWith('NT') && hcp !== undefined && balanced?.passed === true &&
      stopper?.passed === true) {
    const openingSuit = stopper.suit === undefined ? 'opener’s suit' :
      ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[stopper.suit]);
    const meaning = call === '1NT' ? 'natural and nonforcing' :
      call === '2NT' ? 'natural and invitational; partner may Pass or bid game' :
      'a natural game bid, not a request for partner to bid again';
    return [`With ${hcp.actual} HCP, a balanced hand, and a stopper in ${openingSuit}, ` +
      `${call} is ${meaning}. The stopper protects against a lead in opener's suit ${id}.`];
  }
  if (diagnostic?.callEvidence?.takeoutMajorGame !== undefined && points !== undefined) {
    const selected = diagnostic.callEvidence.takeoutMajorGame.considered.find(
      (item) => item.call === call);
    const actualLength = length?.actual ?? selected?.length;
    if (actualLength === undefined) return [];
    return [`With ${points.actual} total points with length and ${actualLength} ` +
      `${suitPlural(call)}, ${call} is a natural game signoff, not a forcing request ` +
      `to describe your hand further. It assumes partner has the normal takeout-Double ` +
      `support for unbid suits; a strong off-shape Double may require judgment ${id}.`];
  }
  return [];
}

/// When an unsupported call was actually evaluated, explain the decisive failed check.
/// Filtered-out suit bids use selection evidence instead of invented hand requirements.
export function getTakeoutAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  const takeoutRules = result.ruleDiagnostics.filter(({ rule }) =>
    isInitialTakeoutAdvance(rule));
  if (takeoutRules.length === 0) return [];
  if (takeoutRules.some(({ rule }) => rule.auctionContext?.sandwichInterference === 'takeoutDouble')) {
    return getSandwichTakeoutAdvanceFailureLines(result, entered);
  }
  if (entered === 'Pass') {
    const minimum = takeoutRules.find(({ callEvidence }) =>
      callEvidence?.takeoutSuitSelection?.jump === 0);
    // The minimum-suit refiner records a selection only when the opponent
    // actually Passed after partner's Double. In contested auctions this rule
    // declaration is still present, but the mandatory-response reason is false.
    if (minimum === undefined) return [];
    return [`After partner's takeout Double and the opponent's Pass, you normally must ` +
      `choose an unbid suit, even with zero HCP. Passing instead leaves the opponent ` +
      `playing a doubled contract, a penalty-conversion judgment that this treatment ` +
      `does not teach [${minimum.rule.id}].`];
  }
  // Prefer evaluated strength, shape, and stopper failures over another rule's
  // refiner excluding the same call for being a different kind of bid.
  for (const { rule } of takeoutRules) {
    if (rule.calls?.includes(entered) !== true) continue;
    const { candidate } = findCallDiagnostic(result, rule.id);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const requirements = candidate.callEvidence?.requirements ?? [];
    const points = requirements.find((item) => item.kind === 'totalPoints');
    const hcp = requirements.find((item) => item.kind === 'hcp');
    const balanced = requirements.find((item) => item.kind === 'balanced');
    const stopper = requirements.find((item) => item.kind === 'stopper');
    if (points?.kind === 'totalPoints' && !points.passed) {
      return [`${entered} under this treatment requires ` +
        `${strengthRange(points, points.valuation ?? 'length')}; ` +
        `you have ${points.actual} [${rule.id}].`];
    }
    if (hcp?.kind === 'hcp' && !hcp.passed) {
      return [`Natural ${entered} after partner's Double requires ${hcpRangeText(hcp)}; ` +
        `your hand has ${hcp.actual} HCP [${rule.id}].`];
    }
    if (balanced?.kind === 'balanced' && !balanced.passed) {
      return [`Natural ${entered} requires a balanced hand, but this hand is not ` +
        `balanced [${rule.id}].`];
    }
    if (stopper?.kind === 'stopper' && !stopper.passed) {
      const suit = stopper.suit === undefined ? 'opener’s suit' :
        ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[stopper.suit]);
      return [`Natural ${entered} requires a stopper in ${suit}; this hand lacks one ` +
        `[${rule.id}].`];
    }
  }
  // A candidate may have been removed as a non-economical or non-single-jump
  // call. Explain a jump in its own terms before considering minimum-bid rules.
  const jumpRule = takeoutRules.find(({ callEvidence }) =>
    callEvidence?.takeoutSuitSelection?.jump === 1);
  const jumpChoice = jumpRule?.callEvidence?.takeoutSuitSelection;
  const jumpConsidered = jumpChoice?.considered.find((item) => item.call === entered);
  if (jumpRule !== undefined && jumpConsidered !== undefined && !jumpConsidered.eligible &&
      jumpConsidered.cheapest !== null && jumpConsidered.cheapest !== entered) {
    if (jumpConsidered.length < 4) {
      return [`An invitational jump in ${suitPlural(entered)} requires at least four cards; ` +
        `you have ${jumpConsidered.length} [${jumpRule.rule.id}].`];
    }
    return [`${entered} is not the single-jump invitation in ` +
      `${suitPlural(entered)}. That bid is one level above the cheapest ` +
      `${jumpConsidered.cheapest} response [${jumpRule.rule.id}].`];
  }
  for (const { rule } of takeoutRules) {
    if (rule.calls?.includes(entered) !== true) continue;
    const { diagnostic } = findCallDiagnostic(result, rule.id);
    const selection = diagnostic?.callEvidence?.takeoutSuitSelection;
    const considered: NonNullable<CallEvidence['takeoutSuitSelection']>['considered'][number] |
      undefined = selection?.considered.find((item) => item.call === entered);
    if (considered !== undefined && !considered.eligible) {
      if (considered.cheapest === null) continue;
      if (considered.length < 4 && selection?.jump === 1) {
        return [`The invitational ${entered} jump requires at least four ` +
          `${suitPlural(entered)}; you have ${considered.length} [${rule.id}].`];
      }
      if (considered.length < 4 && selection?.jump === 0) {
        return [`A cheapest-level response to partner's takeout Double normally uses ` +
          `four or more cards in the suit. A three-card fallback is permitted only when ` +
          `there is no four-card unbid suit [${rule.id}].`];
      }
      if (selection !== undefined && selection.jump === 0 &&
          considered.cheapest !== entered) {
        return [`The natural minimum response in ${suitPlural(entered)} is ` +
          `${considered.cheapest}, not ${entered} [${rule.id}].`];
      }
      if (selection !== undefined && selection.jump === 1 &&
          considered.cheapest !== null) {
        return [`An invitational jump is one level above the cheapest ` +
          `${considered.cheapest} bid in that suit; ${entered} is not that jump [${rule.id}].`];
      }
    }
    const major = diagnostic?.callEvidence?.takeoutMajorGame?.considered.find(
      (item) => item.call === entered);
    if (major !== undefined && !major.eligible && major.length < 5) {
      return [`A direct ${entered} game after partner's Double requires at least ` +
        `five ${suitPlural(entered)}; you have ${major.length} [${rule.id}].`];
    }
  }
  return [];
}

/// Use the shared takeout selection and requirement evidence, but distinguish the
/// outstanding Double from optional competition and the app's selected thresholds.
function getSandwichTakeoutAdvanceFailureLines(result: BidEvalResult, entered: Call): string[] {
  const rules = result.ruleDiagnostics.filter(({ rule }) => isSandwichTakeoutAdvance(rule));
  const minimum = rules.find(({ rule }) =>
    rule.auctionContext?.sandwichOpenerRebidKind === 'pass' &&
    rule.callCategory?.includes('invitational') !== true);
  if (entered === 'Pass') {
    if (minimum !== undefined) return [`Partner's takeout Double of responder's contract is still outstanding. ` +
      `You normally must select a suit even with zero HCP; passing for penalties requires judgment [${minimum.rule.id}].`];
    const free = rules.find(({ rule }) => rule.calls?.includes('Pass') === true);
    const alternative = supportedAdvanceAlternative(result);
    return free !== undefined && alternative !== null ? [`Opener's bid removed the obligation to respond, ` +
      `so a cautious Pass may still be reasonable. BiddyBop's selected treatment supports ${alternative.call}.${alternative.evidence} [${free.rule.id}].`] : [];
  }
  for (const { rule, candidates } of rules) {
    const candidate = candidates.find((item) => item.call === entered && !item.ruleApplies);
    if (candidate === undefined) continue;
    const id = `[${rule.id}]`;
    const points = minorRequirement(candidate, 'totalPoints');
    if (points?.passed === false) return [`BiddyBop's selected ${entered} treatment uses ${strengthRange(points, 'length')}; ` +
      `you have ${points.actual} total points with length. Actual playing strength and competitive judgment can differ ${id}.`];
    const hcp = minorRequirement(candidate, 'hcp');
    if (hcp?.passed === false) return [`BiddyBop's invitation requires ${hcpRangeText(hcp)} in addition to length points; ` +
      `you have ${hcp.actual} HCP. This floor is a teaching constraint ${id}.`];
    const fit = minorRequirement(candidate, 'guaranteedFit');
    if (fit?.passed === false) return [`You have ${fit.ownLength} ${suitPlural(entered)} and partner promises at least ${fit.partnerMinimum}, ` +
      `guaranteeing only ${fit.combinedMinimum} trumps. BiddyBop requires eight for this voluntary advance; ` +
      `in practice suit quality and judgment may permit competition with less certainty ${id}.`];
    if (rule.id === minimum?.rule.id) {
      const invitation = rules.find(({ callEvidence }) => callEvidence?.takeoutSuitSelection?.jump === 1);
      const alternative = invitation?.candidates.find((item) => item.ruleApplies);
      if (alternative !== undefined) return [`${entered} is economical, but ${alternative.call} qualifies as an invitation, ` +
        `so BiddyBop prefers showing your extra values ${id}.`];
    }
  }
  for (const { rule, callEvidence } of rules) {
    const choice = callEvidence?.takeoutSuitSelection;
    const considered = choice?.considered.find((item) => item.call === entered);
    if (choice === undefined || considered === undefined || considered.eligible || considered.cheapest === null) continue;
    const level = Number(considered.cheapest[0]) + choice.jump;
    if (Number(entered[0]) !== level) continue;
    if (choice.jump === 1 || !choice.sandwich?.outstanding) {
      return [`${entered} needs at least four cards and a guaranteed eight-card fit for this voluntary advance; ` +
        `you have ${considered.length} ${suitPlural(entered)} [${rule.id}].`];
    }
    if (considered.length < 4) return [`Choose a four-card or longer unbid suit when available; ` +
      `a three-card fallback is allowed only when no four-card unbid suit is available [${rule.id}].`];
  }
  return [];
}


function isInitialTakeoutAdvance (rule: BidRule): boolean {
  return isSandwichTakeoutAdvance(rule) || QUIET_TAKEOUT_ADVANCE_RULE_IDS.includes(rule.id);
}

function isSandwichTakeoutAdvance (rule: BidRule): boolean {
  return rule.kind === 'advance' && rule.auctionContext?.stage === 'sandwichAdvancing' &&
    rule.auctionContext.sandwichInterference === 'takeoutDouble';
}

///
//// Natural notrump partner responses and advances
///





/// Shared natural 1NT candidate titles use the evaluated HCP requirement.  The title itself
/// is independent of the strength range; omit a wholly unrestricted HCP requirement.
function candidateTitle (candidate: CandidateCallMatch): string {
  const title = candidate.rule.title;
  if (candidate.rule.auctionContext?.partnerNaturalOneNt !== true) return title;
  const hcp = minorRequirement(candidate, 'hcp');
  if (hcp === undefined || (hcp.max === undefined && (hcp.min === undefined || hcp.min === 0))) return title;
  return `${title} (${hcpRangeText(hcp)})`;
}

/// The same 1NT treatments explain opening responses and advances after a natural 1NT
/// overcall. Describe the actual selected meaning without assuming how partner reached 1NT.
export function getNotrumpPartnerResponseLines(result: BidEvalResult, rule: BidRule): string[] {
  if (rule.auctionContext?.partnerNaturalOneNtAfterSuitInterference === true) {
    return oneNtInterferencePartnerLines(result, rule);
  }
  const isOneNt = rule.auctionContext?.partnerNaturalOneNt === true;
  const isTwoNtOpening = isTwoNtOpeningResponse(rule);
  const isTwoNt = rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo === true || isTwoNtOpening;
  if ((!isOneNt && !isTwoNt) || result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const hcp = minorRequirement(candidate, 'hcp');
  const balanced = minorRequirement(candidate, 'balanced');
  const fourCardMajor = minorRequirement(candidate, 'fourCardMajor');
  const lengths = candidate.callEvidence?.requirements?.filter((item) => item.kind === 'suitLength') ?? [];
  const heldSuitLength = lengths.find((item) => item.min !== undefined)?.actual;
  const sandwich = candidate.callEvidence?.sandwichPartnerOneNt;
  const points = hcp === undefined ? '' : `With ${hcp.actual} HCP, `;
  const promise = sandwich === undefined ? '' :
    `Partner's natural sandwich 1NT overcall promises ${sandwich.minHcp}–${sandwich.maxHcp} HCP. `;
  const ntLevel = isOneNt ? '1NT' : '2NT';
  if (rule.agreement?.setting === 'stayman' && rule.agreement.value === true) {
    if (fourCardMajor?.passed !== true) return [];
    return [`${promise}${points}your four-card major qualifies for ${call} Stayman. This artificial ` +
      `inquiry asks partner to show a four-card major; partner must answer ${id}.`];
  }
  const convention = notrumpTransferConvention(rule);
  if (convention !== null) {
    const target = notrumpTransferTarget(call);
    const targetLength = lengths.find((item) => item.suit === target && item.min !== undefined)?.actual;
    if (target === null || targetLength === undefined) return [];
    const suit = target === 'H' ? 'hearts' : 'spades';
    const destination = `${call[0]}${target}`;
    return [`${promise}${points}your ${targetLength}-card ${suit} suit qualifies for the ${convention} ` +
      `transfer ${call}. This call is artificial: it asks partner to bid ${destination}, ` +
      `rather than describing the suit bid. Partner must complete the transfer ${id}.`];
  }
  if (isOneNt && (call === '3C' || call === '3D') &&
      rule.callCategory?.includes('natural') === true &&
      rule.callCategory.includes('invitational')) {
    if (hcp === undefined || heldSuitLength === undefined) return [];
    return [`${promise}With ${hcp.actual} HCP and ${heldSuitLength} ${suitPlural(call)}, ${call} is a ` +
      `natural invitation. The suit has at least two of A/K/Q, providing enough quality ` +
      `to describe the long minor instead of simply inviting with 2NT ${id}.`];
  }
  if (call === 'Pass') {
    return [`${promise}${points}${balanced?.actual === true ? 'your balanced hand' : 'your hand'} ` +
      `qualifies for Pass of partner's natural ${ntLevel}. This is a weak signoff; ` +
      `a qualifying major-suit convention may describe some weak hands better ${id}.`];
  }
  if (call === '2NT' && isOneNt) {
    const shape = balanced?.actual === false
      ? ' Under the selected agreements, the natural invitation remains available even without balanced shape.'
      : '';
    return [`${promise}With ${hcp?.actual} HCP (in the selected ${hcp === undefined ? '' : hcpRangeText(hcp)} ` +
      `range), ${call} is a natural invitation to 3NT, not a game force. ` +
      `Partner can Pass with a minimum or bid game with extra values.${shape} ${id}`];
  }
  if (call === '3NT') {
    if (isTwoNtOpening && candidate.callEvidence?.requirements?.some((item) =>
        item.kind === 'shapeProperty' && item.property === 'noVoid') === true) {
      if (hcp?.passed !== true) return [];
      return [`${promise}Your ${hcp.actual} HCP meet the ${hcpRangeText(hcp)} requirement for ` +
        `natural 3NT after partner's 20–21 HCP 2NT opening. This places the ` +
        `partnership in game; balanced distribution is not required, but the hand ` +
        `must have no void under this treatment ${id}.`];
    }
    const context = isTwoNtOpening
      ? 'After a 20–21 HCP 2NT opening, this places the partnership in game without requiring opener to choose.'
      : isTwoNt
        ? 'After partner’s 2NT overcall, there is no lower natural notrump invitation; this treatment bids game directly.'
        : 'This places the partnership in game, rather than inviting partner to decide.';
    return [`${promise}With ${hcp?.actual} HCP, within ${hcp === undefined ? 'the required range' : hcpRangeText(hcp)}, ` +
      `and balanced distribution, 3NT is a natural game ` +
      `response to partner's ${ntLevel}. ${context} ${id}`];
  }
  if (call === '4NT') {
    return [`${promise}With ${hcp?.actual} HCP and balanced distribution, 4NT is a quantitative ` +
      `small-slam invitation, not Blackwood. Partner may Pass or continue with extra values ${id}.`];
  }
  if (call === '5NT') {
    return [`${promise}With ${hcp?.actual} HCP and balanced distribution, 5NT invites grand slam ` +
      `while forcing at least a small slam. Partner must continue ${id}.`];
  }
  if (call === '6NT' || call === '7NT') {
    return [`${promise}With ${hcp?.actual} HCP and balanced distribution, ${call} is a direct ` +
      `${call === '6NT' ? 'small' : 'grand'}-slam signoff ${id}.`];
  }
  const minor = candidate.callEvidence?.naturalTwoNtMinor;
  if (minor !== undefined) {
    const disabledConvention = minor.suit === 'C' ? 'Stayman' : 'Jacoby transfers';
    return [`${promise}With ${disabledConvention} disabled, ${call} is a natural, game-forcing ` +
      `response rather than an artificial convention. Your ${minor.hcp} HCP, ` +
      `${minor.length} ${suitPlural(call)}, and unbalanced distribution meet the ` +
      `requirements for this minor-suit response ${id}.`];
  }
  // These rules use the -4c-gerber suffix to identify this specific ace inquiry,
  // not every artificial 4C call.  Coordinate with the 1NT and 2NT response declarations.
  if (call === '4C' && rule.id.endsWith('-4c-gerber')) {
    return [`${promise}With ${hcp?.actual} HCP, 4♣ is the specialized Gerber ace inquiry, not ` +
      `a natural club bid. Use it when ace information is the remaining slam decision ${id}.`];
  }
  if (call.endsWith('H') || call.endsWith('S')) {
    const suit = call.endsWith('H') ? 'hearts' : 'spades';
    const length = heldSuitLength === undefined ? '' : `${heldSuitLength}-card `;
    if (rule.callCategory?.includes('gameForcing') === true &&
        rule.agreement?.setting === 'jacobyTransfers' && rule.agreement.value === true) {
      return [`${promise}${points}your ${length}${suit} suit qualifies for a direct ${call} with slam ` +
        `interest. With transfers available, this is a stronger action than the routine transfer ${id}.`];
    }
    if (rule.callCategory?.includes('gameForcing') === true) {
      return [`${promise}${points}your ${length}${suit} suit qualifies for natural ${call}. With ` +
        `Jacoby transfers off, this is a game-forcing new-suit response ${id}.`];
    }
    if (call === '4H' || call === '4S') {
      return [`${promise}${points}your ${length}${suit} suit qualifies for natural ${call}, a game ` +
        `signoff under the selected treatment without Texas transfers ${id}.`];
    }
    return [`${promise}${points}your ${length}${suit} suit qualifies for natural ${call}, a weak ` +
      `nonforcing signoff with Jacoby transfers disabled ${id}.`];
  }
  return [];
}

/// Compare the two genuinely qualifying ways to show a major after a natural 2NT
/// overcall of a weak two.  Texas commits to game; Jacoby initially stops below it.
/// When Texas is disabled, the natural four-level game is a different available route.
export function getWeakTwoTwoNtAdvanceAlternativeLines(result: BidEvalResult,
                                                        rule: BidRule): string[] {
  if (rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo !== true ||
      result.normalizedCall === null ||
      !result.userCallMatchingRules.some((item) => item.id === rule.id)) return [];
  const call = result.normalizedCall;
  const convention = notrumpTransferConvention(rule);
  const target = convention !== null ? notrumpTransferTarget(call) :
    call === '4H' ? 'H' : call === '4S' ? 'S' : null;
  if (target === null) return [];
  const major = target === 'H' ? 'hearts' : 'spades';
  const transferStrain = target === 'H' ? 'D' : 'H';
  const supported = getApplicableCandidateCalls(result).filter((item) =>
    item.rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo === true);
  const jacoby = supported.find((item) => item.call === `3${transferStrain}` &&
    notrumpTransferConvention(item.rule) === 'Jacoby');
  const game = supported.find((item) =>
    (item.call === `4${transferStrain}` && notrumpTransferConvention(item.rule) === 'Texas') ||
    (item.call === `4${target}` && item.rule.agreement?.setting === 'texasTransfers' &&
      item.rule.agreement.value === false && item.rule.callCategory?.includes('natural') === true &&
      item.rule.callCategory.includes('signoff')));
  if (jacoby === undefined || game === undefined ||
      !((jacoby.rule.id === rule.id && jacoby.call === call) ||
        (game.rule.id === rule.id && game.call === call))) return [];
  const gameAction = notrumpTransferConvention(game.rule) === 'Texas'
    ? `${game.call} is an artificial Texas transfer to 4${target}, committing to game`
    : `${game.call} is a natural game signoff in ${major} without Texas`;
  return [`Both Jacoby ${jacoby.call} and ${game.call} qualify. ` +
    `Jacoby ${jacoby.call} first asks partner to bid 3${target}; ` +
    `${gameAction}. The Jacoby call itself does not commit to game ` +
    `[${jacoby.rule.id}; ${game.rule.id}].`];
}

/// Report the tested requirement most useful to the entered call. A call suppressed by a
/// better descriptive route is not treated as having failed a hand requirement.
export function getNotrumpPartnerResponseFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  for (const { rule, candidates } of result.ruleDiagnostics) {
    const afterInterference = rule.auctionContext?.partnerNaturalOneNtAfterSuitInterference === true;
    if (rule.auctionContext?.partnerNaturalOneNt !== true && !isTwoNtOpeningResponse(rule) &&
        rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo !== true && !afterInterference) continue;
    const candidate = candidates.find(({ call }) => call === entered);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const facts = candidate.callEvidence?.naturalTwoNtMinor;
    if (facts !== undefined) {
      const id = `[${rule.id}]`;
      if (!facts.strengthQualified) {
        return [`Natural ${entered} after 2NT requires at least ${facts.minHcp} HCP; ` +
          `you have ${facts.hcp} HCP ${id}.`];
      }
      if (!facts.lengthQualified) {
        return [`Natural ${entered} after 2NT requires at least ${facts.minLength} ` +
          `${suitPlural(entered)}; you have ${facts.length} ${id}.`];
      }
      if (!facts.unbalanced) {
        return [`Natural ${entered} after 2NT requires an unbalanced hand; yours ` +
          `is balanced ${id}.`];
      }
      if (facts.hasPreferredMajor) {
        const preferred = getApplicableCandidateCalls(result).find((item) =>
          item.call !== entered && isTwoNtOpeningResponse(item.rule) &&
          ((item.rule.agreement?.setting === 'stayman' && item.rule.agreement.value === true) ||
            notrumpTransferConvention(item.rule) !== null ||
            item.call.endsWith('H') || item.call.endsWith('S')));
        if (preferred !== undefined) {
          return [`Although your ${facts.hcp} HCP and ${facts.length} ` +
            `${suitPlural(entered)} meet the natural minor requirements, ` +
            `${preferred.call} also qualifies as a preferred major-suit route ` +
            `under this treatment ${id}.`];
        }
      }
      continue;
    }
    const checks = candidate.callEvidence?.requirements;
    if (checks === undefined) continue;
    const id = `[${rule.id}]`;
    const hcp = checks.find((item) => item.kind === 'hcp');
    if (hcp?.kind === 'hcp' && !hcp.passed) {
      if (afterInterference) {
        const judgment = entered === 'Pass'
          ? ' Pass may still be reasonable, but the app cannot reliably recommend it from strength alone.'
          : '';
        return [`After natural suit interference over partner's 1NT, ${entered} requires ` +
          `${hcpRangeText(hcp)} in this case; you have ${hcp.actual} HCP.` +
          `${judgment} ${id}`];
      }
      const sandwich = candidate.callEvidence?.sandwichPartnerOneNt;
      const context = sandwich === undefined ? 'Under this notrump-response treatment,' :
        `Opposite partner’s ${sandwich.minHcp}–${sandwich.maxHcp} HCP sandwich 1NT,`;
      return [`${context} ${entered} requires ` +
        `${hcpRangeText(hcp)}; you have ${hcp.actual} HCP ${id}.`];
    }
    const noVoid = checks.find((item) => item.kind === 'shapeProperty' && item.property === 'noVoid');
    if (noVoid?.passed === false && isTwoNtOpeningResponse(rule) && entered === '3NT') {
      return [`Your void calls for additional strain judgment. Partner's 2NT shows strong balanced ` +
        `values, but does not promise a stopper in every suit. BiddyBop does not automatically ` +
        `choose 3NT with a void ${id}.`];
    }
    const fourCard = checks.find((item) => item.kind === 'fourCardMajor');
    if (fourCard?.kind === 'fourCardMajor' && !fourCard.passed) {
      return [`Stayman ${entered} asks for a four-card major; your hand has no ` +
        `four-card major ${id}.`];
    }
    const length = checks.find((item) => item.kind === 'suitLength' && !item.passed);
    if (length?.kind === 'suitLength') {
      const suit = length.suit === undefined ? 'the required suit' :
        ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' }[length.suit]);
      const amount = length.exact !== undefined ? `exactly ${length.exact}` :
        length.min !== undefined ? `at least ${length.min}` :
        length.max !== undefined ? `at most ${length.max}` : 'the required number of';
      if (length.suitGroup !== undefined && length.testedLengths?.length === 2) {
        const holdings = length.testedLengths.map(({ suit: heldSuit, actual }) =>
          `${actual} ${({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' } as const)[heldSuit]}`)
          .join(' and ');
        return [`This ${entered} treatment requires ${amount} cards in at least one ` +
          `${length.suitGroup} suit; you have ${holdings} ${id}.`];
      }
      if (length.actual === undefined) continue;
      if (afterInterference && entered === 'Double') {
        return [`This takeout Double asks partner to help choose an unbid suit and requires ` +
          `${amount} ${suit}; you have ${length.actual} ${id}.`];
      }
      return [`${entered} requires ${amount} ${suit} under this selected treatment; ` +
        `you have ${length.actual} ${id}.`];
    }
    const quality = checks.find((item) => item.kind === 'topThreeHonors');
    if (quality?.kind === 'topThreeHonors' && !quality.passed) {
      if (afterInterference) {
        return [`Natural ${entered} requires at least two of A/K/Q in ${suitPlural(entered)}; ` +
          `your suit does not meet that honor requirement ${id}.`];
      }
      return [`The natural ${entered} minor-suit invitation requires at least two ` +
        `of A/K/Q in the bid minor ${id}.`];
    }
    const balance = checks.find((item) => item.kind === 'balanced');
    if (balance?.kind === 'balanced' && !balance.passed) {
      return [`The natural ${entered} response requires balanced distribution ` +
        `under the selected treatment; your hand is not balanced ${id}.`];
    }
    const stopper = checks.find((item) => item.kind === 'stopper' && !item.passed);
    if (afterInterference && stopper?.kind === 'stopper' && stopper.suit !== undefined) {
      const suit = { C: 'club', D: 'diamond', H: 'heart', S: 'spade' }[stopper.suit];
      return [`Natural ${entered} requires a ${suit} stopper after the opponent's suit bid; ` +
        `your hand lacks one ${id}.`];
    }
  }
  return [];
}

function isTwoNtOpeningResponse (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'responseBid' && context?.stage === 'responding' &&
    context.interference === 'none' && context.auction?.length === 1 &&
    context.auction[0] === '2NT';
}

function notrumpTransferConvention (rule: BidRule): 'Jacoby' | 'Texas' | null {
  if (rule.agreement?.value !== true || rule.callCategory?.includes('conventional') !== true) return null;
  return rule.agreement.setting === 'jacobyTransfers' ? 'Jacoby' :
    rule.agreement.setting === 'texasTransfers' ? 'Texas' : null;
}

/// Initial Jacoby and Texas transfers use diamonds to show hearts and hearts to show spades.
function notrumpTransferTarget (call: Call): 'H' | 'S' | null {
  return call.endsWith('D') ? 'H' : call.endsWith('H') ? 'S' : null;
}

/// The same natural-interference rules serve responses and advances.  Use only their
/// recorded checks; do not infer the unbid suits or repeat qualification decisions here.
function oneNtInterferencePartnerLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const hcp = minorRequirement(candidate, 'hcp');
  if (hcp === undefined) return [];
  const conventions = 'Natural suit interference turns off ordinary Stayman and transfers.';
  if (call === 'Pass') {
    return [`With ${hcp.actual} HCP, Pass qualifies in the selected ${hcpRangeText(hcp)} ` +
      `range after the opponent competes over partner's 1NT. Partner's natural 1NT ` +
      `does not oblige you to bid. ${conventions} ${id}`];
  }
  if (call === 'Double') {
    const lengths = candidate.callEvidence?.requirements?.filter(
      (item) => item.kind === 'suitLength') ?? [];
    const holdings = lengths.flatMap((item) =>
      item.suit === undefined || item.min === undefined ? [] :
      [`${item.actual} ${({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[item.suit]}`]);
    if (holdings.length === 0) return [];
    const shortness = lengths.find((item) => item.max === 2 && item.suit !== undefined);
    const shortnessLine = shortness?.suit === undefined ? '' :
      ` You have ${shortness.actual} ${({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[shortness.suit]}, ` +
      `meeting the two-card maximum in the opponent's suit.`;
    const alternative = result.ruleDiagnostics.flatMap((item) => item.candidates)
      .find((item) => item.ruleApplies && item.call !== 'Double' &&
        item.rule.auctionContext?.partnerNaturalOneNtAfterSuitInterference === true &&
        item.call !== 'Pass');
    const preference = alternative === undefined ? '' :
      ` Natural ${alternative.call} also qualifies and is preferred as a more descriptive action.`;
    return [`With ${hcp.actual} HCP and ${holdings.join(' and ')}, Double shows ` +
      `takeout support of at least four cards in the requested unbid ` +
      `${holdings.length === 1 ? 'suit' : 'suits'}. This takeout Double asks partner to ` +
      `bid again and help choose a strain; it is not a penalty Double.${shortnessLine}` +
      `${preference} ${id}`];
  }
  if (call === '2NT' || call === '3NT') {
    const balanced = minorRequirement(candidate, 'balanced');
    const stopper = minorRequirement(candidate, 'stopper');
    if (balanced?.passed !== true || stopper?.passed !== true || stopper.suit === undefined) return [];
    const suit = { C: 'club', D: 'diamond', H: 'heart', S: 'spade' }[stopper.suit];
    const purpose = call === '2NT'
      ? 'a natural invitation: partner may Pass or bid 3NT with extra values'
      : 'a natural game signoff';
    return [`With ${hcp.actual} HCP, balanced shape, and a ${suit} stopper, ${call} is ` +
      `${purpose}. ${conventions} ${id}`];
  }
  const length = minorRequirement(candidate, 'suitLength');
  const quality = minorRequirement(candidate, 'topThreeHonors');
  if (length === undefined || quality?.passed !== true) return [];
  const purpose = call.startsWith('2')
    ? 'It is nonforcing; partner may Pass.'
    : 'It describes a good suit when the economical bid is at the three level.';
  return [`With ${hcp.actual} HCP and ${length.actual} ${suitPlural(call)}, ${call} ` +
    `qualifies as an economical natural suit bid. Your suit contains at least two of ` +
    `A/K/Q. ${purpose} ${conventions} ${id}`];
}

///
//// Limited Pass after responder's preemptive jump
///

/// The exact ID selects the limited Pass after responder's preemptive jump, not other
/// nonforcing competitive Pass treatments with the same broad auction context.
export function getResponderPreemptiveAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (rule.id !== 'advance-after-responder-preemptive-jump-pass' ||
      result.normalizedCall !== 'Pass') return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const hcp = minorRequirement(candidate, 'hcp');
  if (hcp === undefined) return [];
  return [`Responder's preemptive jump has taken away bidding space. Partner's natural ` +
    `overcall or takeout Double does not require you to bid. With ${hcp.actual} HCP, ` +
    `Pass is supported by the selected treatment, although fit, playing strength, and ` +
    `vulnerability can affect the competitive decision [${rule.id}].`];
}


///
//// DONT and preemptive jump-overcall advances
///

/// The refiner's result, not a second DONT decision tree, establishes the action.
export function getDontAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  const choice = diagnostic?.callEvidence?.dontAdvance;
  if (choice === undefined || candidate?.ruleApplies !== true ||
      choice.selectedCall !== result.normalizedCall) return [];
  return [dontAdvanceExplanation(choice) + ` [${rule.id}]`];
}

export function getDontAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const diagnostic = result.ruleDiagnostics.find((item) => item.callEvidence?.dontAdvance !== undefined);
  const choice = diagnostic?.callEvidence?.dontAdvance;
  if (diagnostic === undefined || choice === undefined || result.normalizedCall === choice.selectedCall ||
      !['Pass', '2C', '2D', '2H', '2S'].includes(result.normalizedCall)) return [];
  return [`After partner's ${choice.partnerCall} DONT call, the selected basic ` +
    `pass-or-correct treatment chooses ${choice.selectedCall} instead of ` +
    `${result.normalizedCall}. ${dontAdvanceExplanation(choice)} [${diagnostic.rule.id}]`];
}



/// Compare the supported Pass and major-game advance after a seven-card three-level
/// jump overcall.  A structural fit and point guideline do not prove ten tricks.
export function getJumpAdvanceAlternativeLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null ||
      rule.auctionContext?.interference !== 'jumpSuitOvercall' ||
      !result.userCallMatchingRules.some((item) => item.id === rule.id)) return [];
  const passCandidate = getApplicableCandidateCalls(result).find((item) =>
    item.call === 'Pass' && item.callEvidence?.jumpAdvance?.passReason === 'limited-no-fit');
  const info = passCandidate?.callEvidence?.jumpAdvance;
  if (passCandidate === undefined || info?.overcallLevel !== 3 ||
      (info.trumpSuit !== 'H' && info.trumpSuit !== 'S')) return [];
  const gameCall = `4${info.trumpSuit}` as Call;
  const gameDiagnostic = result.ruleDiagnostics.find(({ rule: item, callEvidence }) =>
    item.calls?.includes(gameCall) === true && item.callCategory?.includes('signoff') === true &&
    callEvidence?.jumpAdvance?.trumpSuit === info.trumpSuit);
  const gameCandidate = gameDiagnostic?.candidates.find((item) =>
    item.call === gameCall && item.ruleApplies);
  const gameInfo = gameCandidate?.callEvidence?.jumpAdvance ??
    gameDiagnostic?.callEvidence?.jumpAdvance;
  const points = gameCandidate === undefined ? undefined :
    minorRequirement(gameCandidate, 'totalPoints');
  if (gameCandidate === undefined || gameInfo?.overcallLevel !== 3 ||
      gameInfo.trumpSuit !== info.trumpSuit || points?.passed !== true ||
      points.valuation !== 'shortage') return [];
  const fit = 7 + gameInfo.support;
  if (rule.id === passCandidate.rule.id && result.normalizedCall === 'Pass') {
    return [`Natural ${gameCall} also qualifies: your ${points.actual} total points with ` +
      `shortage and ${gameInfo.support} ${suitPlural(gameCall)} meet the game guideline, ` +
      `giving at least ${fit} combined trumps. Pass leaves partner's nonforcing preempt ` +
      `in place. Neither the fit nor the point guideline guarantees ten tricks; ` +
      `playing strength and vulnerability matter [${gameCandidate.rule.id}].`];
  }
  if (rule.id === gameCandidate.rule.id &&
      result.normalizedCall === gameCall) {
    return [`Pass also qualifies with ${info.hcp} HCP and ${info.support} ` +
      `${suitPlural(gameCall)} because partner's three-level jump is nonforcing. ` +
      `${gameCall} commits to game with ${points.actual} total points with shortage ` +
      `and at least ${fit} trumps. This does not guarantee ten tricks; playing ` +
      `strength and vulnerability matter [${passCandidate.rule.id}].`];
  }
  return [];
}

/// Positive instructions use the checks and retained choices on the actual selected rule.
export function getJumpAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null || rule.auctionContext?.interference !== 'jumpSuitOvercall') return [];
  const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === rule.id);
  const { candidate, evidence, considered } = jumpAdvanceEvidence(diagnostic, result.normalizedCall);
  if (candidate?.ruleApplies !== true || evidence === undefined) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const points = minorRequirement(candidate, 'totalPoints');
  const hcp = minorRequirement(candidate, 'hcp');
  if (call === 'Pass') {
    if (evidence.passReason === 'four-level') {
      return [`Partner's four-level jump overcall is already a high preempt. ` +
        `Pass is the normal signoff under this treatment, even with ${evidence.hcp} HCP ${id}.`];
    }
    if (evidence.passReason === 'limited-no-fit') {
      return [`Partner's preemptive ${evidence.overcallLevel}${evidence.trumpSuit} ` +
        `is nonforcing. With ${evidence.hcp} HCP and ${evidence.support} trumps, ` +
        `Pass leaves partner's long-suit preempt in place ${id}.`];
    }
    return [];
  }
  if (rule.callCategory?.includes('forcing') === true) {
    if (hcp === undefined || considered === undefined || !considered.qualityPassed) return [];
    const honorText = advancingHonorText(considered, call);
    if (honorText === null) return [];
    return [`With ${hcp.actual} HCP and ${considered.length} ${suitPlural(call)}, ` +
      `${call} qualifies as an economical new-suit advance. ${honorText} ` +
      `It forces partner to bid again; this is not a weak preference after a preempt ${id}.`];
  }
  if (points === undefined || considered === undefined) return [];
  if (call === `4${evidence.trumpSuit}` && (evidence.trumpSuit === 'H' || evidence.trumpSuit === 'S')) {
    const partnerLength = evidence.overcallLevel === 2 ? 6 : 7;
    return [`With ${points.actual} total points with shortage and ${evidence.support} ${suitPlural(call)}, ` +
      `${call} bids natural game. Partner's preempt typically shows ${partnerLength} trumps, ` +
      `so the combined fit is substantial. This is a game signoff, not a slam invitation ${id}.`];
  }
  const combined = evidence.overcallLevel === 2 ? 6 + evidence.support : 7 + evidence.support;
  return [`With ${points.actual} total points with shortage and ${evidence.support} ${suitPlural(call)}, ` +
    `${call} raises partner's weak preempt competitively. Your partnership expects about ` +
    `${combined} trumps; the raise takes away opponents' bidding room rather than inviting ` +
    `game. Partner may Pass ${id}.`];
}

/// Explain a tested strength/length failure, or a filtered-out suit/quality decision.
/// Never infer that a illegal call failed a hand requirement.
export function getJumpAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    if (diagnostic.rule.auctionContext?.interference !== 'jumpSuitOvercall') continue;
    const ruleId = diagnostic.rule.id;
    const { candidate, evidence, considered } = jumpAdvanceEvidence(diagnostic, entered);
    if (evidence === undefined) continue;
    const id = `[${ruleId}]`;
    if (entered === 'Pass' &&
        evidence.passReason === null) {
      return [`Partner's preempt is nonforcing, but this limited-hand Pass treatment ` +
        `does not qualify with ${evidence.hcp} HCP and ${evidence.support} trumps ${id}.`];
    }
    if (considered === undefined) continue;
    if (considered.requiredLength !== undefined &&
        considered.length < considered.requiredLength) {
      return [`${entered} requires at least ${considered.requiredLength} trumps in ` +
        `partner's preemptive suit; you have ${considered.length} ${id}.`];
    }
    if (candidate?.ruleApplies === false) {
      const points = minorRequirement(candidate, 'totalPoints');
      if (points !== undefined && !points.passed) {
        return [`${entered} under this treatment requires ` +
          `${strengthRange(points, 'shortage')}; ` +
          `you have ${points.actual} total points with shortage ${id}.`];
      }
      const hcp = minorRequirement(candidate, 'hcp');
      if (hcp !== undefined && !hcp.passed) {
        return [`A forcing new-suit advance of ${entered} requires ${hcpRangeText(hcp)}; ` +
          `you have ${hcp.actual} HCP ${id}.`];
      }
      const length = minorRequirement(candidate, 'suitLength');
      if (length !== undefined && !length.passed) {
        return [`The new-suit ${entered} advance requires at least ${length.min} ` +
          `${suitPlural(entered)}; you have ${length.actual} ${id}.`];
      }
    }
    if (considered.economical === false) {
      return [`${entered} is not an economical non-jump new-suit advance at or below ` +
        `the three level after partner's preempt ${id}.`];
    }
    if (considered.qualityPassed === false) {
      return [`${advancingHonorFailureText(considered, entered)} ${id}.`];
    }
  }
  return [];
}

function dontAdvanceExplanation(choice: NonNullable<CallEvidence['dontAdvance']>): string {
  switch (choice.reason) {
    case 'single-suit-relay':
      return 'Partner’s DONT Double shows one long, undisclosed suit. 2♣ is an artificial ' +
        'relay asking partner to name that suit; it does not promise clubs.';
    case 'club-fit':
      return `Partner's DONT 2♣ shows clubs and a higher-ranking suit. With ` +
        `${choice.clubLength} clubs, Pass accepts the known club suit.`;
    case 'ask-higher-suit':
      return `Partner's DONT 2♣ shows clubs and a higher-ranking suit. With only ` +
        `${choice.clubLength} clubs, 2♦ is the artificial pass-or-correct request for ` +
        `partner's other suit; it does not promise diamonds.`;
    case 'diamond-fit':
      return `Partner's DONT 2♦ shows diamonds and a major. With ${choice.diamondLength} ` +
        `diamonds, Pass accepts diamonds under this treatment.`;
    case 'ask-major':
      return `Partner's DONT 2♦ shows diamonds and a major. With ${choice.diamondLength} ` +
        `diamonds and your major-suit holdings (${choice.heartLength} hearts and ` +
        `${choice.spadeLength} spades), 2♥ asks partner to Pass with hearts or correct ` +
        `to 2♠ with spades; 2♥ does not necessarily promise hearts.`;
    case 'heart-preference':
      return `Partner's DONT 2♥ shows both majors. With ${choice.heartLength} hearts and ` +
        `${choice.spadeLength} spades, Pass prefers hearts under this treatment.`;
    case 'spade-preference':
      return `Partner's DONT 2♥ shows both majors. With ${choice.spadeLength} spades and ` +
        `${choice.heartLength} hearts, 2♠ prefers spades; partner has already shown spades.`;
    case 'natural-spades':
      return `Partner's direct DONT 2♠ is natural, showing a one-suited spade hand. ` +
        `Pass leaves that nonforcing contract in place.`;
  }
}

function jumpAdvanceEvidence (diagnostic: RuleEvalResult | undefined, call: Call) {
  const candidate = diagnostic?.candidates.find((item) => item.call === call);
  const evidence = candidate?.callEvidence?.jumpAdvance ?? diagnostic?.callEvidence?.jumpAdvance;
  const considered = evidence?.considered?.find((item) => item.call === call);
  return { candidate, evidence, considered };
}

///
//// Competitive advances after responder raises opener
///

/// These prefixes identify the rules for an opposing responder raise; auctionContext
/// does not distinguish that action from the quiet and other contested advances.
/// Keep the prefixes coordinated with the corresponding advancing-rules.ts declarations.
const COMPETITIVE_RAISE_PREFIXES = [
  'advance-one-level-suit-overcall-after-responder-raise-',
  'advance-two-level-suit-overcall-after-responder-raise-',
  'advance-takeout-double-after-responder-raise-',
];
/// This shared natural NT rule covers both ordinary raises and natural responder actions.
/// Its competitiveNotrump evidence is also used after negative Doubles, so keep this
/// identity coordinated with the shared rule rather than routing by that evidence alone.
const COMPETITIVE_NT_ID = 'advance-after-responder-action-natural-notrump';

type CompetitiveAdvanceFamily = 'responderRaise' | 'responderNatural' | 'negativeDouble';

/// Explain only the selected rule and facts evaluated for this particular call.
export function getCompetitiveRaiseAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if ((!competitiveRaiseRule(rule.id) && rule.id !== COMPETITIVE_NT_ID) ||
      result.normalizedCall === null) return [];
  const { candidate, diagnostic } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const id = `[${rule.id}]`;
  const call = result.normalizedCall;
  const checks = candidate.callEvidence?.requirements ?? [];
  const points = checks.find((item) => item.kind === 'totalPoints');
  const support = checks.find((item) => item.kind === 'partnerSupport');
  const hcp = checks.find((item) => item.kind === 'hcp');
  if (call === 'Pass') {
    const decision = candidate.callEvidence?.competitiveRaisePass;
    if (decision === undefined) return [];
    const opening = decision.partnerAction === 'takeoutDouble' ?
      `Responder's raise removes the ordinary obligation to bid after partner's takeout Double.` :
      `Partner's natural overcall is nonforcing, and responder has raised opener.`;
    return [`${opening} With ${decision.hcp} HCP and no qualifying competitive ` +
      `raise, natural new suit, or responsive Double under this treatment, Pass is reasonable ${id}.`];
  }
  if (call === 'Double') {
    const choice = candidate.callEvidence?.responsiveDouble;
    if (choice === undefined) return [];
    const suits = choice.unbidSuits.filter((item) => item.length >= 4)
      .map((item) => ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[item.suit]);
    const suitText = suits.length === 2 ? suits.join(' and ') :
      suits.slice(0, -1).join(', ') + ', and ' + suits[suits.length - 1];
    const supportText = choice.partnerSupport === undefined ? '' :
      ` and only ${choice.partnerSupport} cards in partner's overcalled suit`;
    return [`With ${choice.points} total points with length, four or more cards in ` +
      `${suitText}${supportText}, your Double is responsive, not a penalty Double. ` +
      `It asks partner to help choose a suitable unbid suit rather than guessing one ${id}.`];
  }
  if (rule.id === COMPETITIVE_NT_ID) {
    if (hcp === undefined || candidate.callEvidence?.competitiveNotrump?.levelAllowed !== true) return [];
    const stopped = checks.flatMap((item) => item.kind === 'stopper' && item.passed ?
      [item.suit === undefined ? 'opener’s suit' :
        ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[item.suit]] : []);
    const message = call === '3NT' ? 'a natural game bid' :
      call === '2NT' ? 'a natural game invitation' : 'a natural, nonforcing advance';
    return [`With ${hcp.actual} HCP, balanced shape, and ${stopped.length === 1 ? 'a stopper' : 'stoppers'} ` +
      `in ${stopped.join(' and ')}, ${call} qualifies as ${message}. The stoppers protect ` +
      `against leads in the opponents' naturally bid suits ${id}.`];
  }
  if (rule.callCategory?.includes('conventional') === true) {
    if (points === undefined) return [];
    if (support !== undefined) {
      return [`With ${strengthValue(points, points.valuation ?? 'length')} and ${support.actual} cards in partner's ` +
        `overcalled suit, ${call} is an artificial strong raise, not a natural bid in opener's suit. ` +
        `It forces partner to bid again ${id}.`];
    }
    return [`With ${strengthValue(points, points.valuation ?? 'length')}, ${call} is a strong artificial ` +
      `cuebid of opener's suit after partner's takeout Double. It does not promise a ` +
      `particular trump fit; partner must bid again ${id}.`];
  }
  if (points !== undefined && support !== undefined &&
      rule.callCategory?.includes('natural') === true) {
    return [competitiveAdvanceRaiseLine(call, points, support, rule, 'responderRaise')];
  }
  const newSuit = diagnostic?.callEvidence?.competitiveRaiseNewSuit;
  if (newSuit !== undefined) {
    return competitiveAdvanceNewSuitLines(call, candidate, newSuit, 'responderRaise');
  }
  return [];
}

/// Failure messages come from the exact evaluated candidate or a decision retained by
/// its refiner. Do not treat a filtered-out rule as a tested strength failure.
export function getCompetitiveRaiseAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    const ruleId = diagnostic.rule.id;
    if (!competitiveRaiseRule(ruleId) && ruleId !== COMPETITIVE_NT_ID) continue;
    const candidate = diagnostic.candidates.find((item) => item.call === entered);
    if (candidate?.ruleApplies === true) continue;
    if (entered === 'Pass' && candidate !== undefined) {
      const decision = candidate.callEvidence?.competitiveRaisePass;
      if (decision === undefined) continue;
      const alternative = supportedAdvanceAlternative(result);
      if (alternative !== null) {
        return [`Pass is not obligatory after responder's raise. The selected rules also ` +
          `support ${alternative.call} as a competitive action.` +
          `${alternative.evidence} Pass remains a judgment decision [${ruleId}].`];
      }
      if (decision.partnerAction === 'overcall' && decision.hcp > 10) {
        return [`The weak Pass treatment after a natural overcall is limited to 10 HCP; ` +
          `you have ${decision.hcp}. That alone does not establish another supported ` +
          `bid [${ruleId}].`];
      }
      continue;
    }
    if (entered === 'Double' && candidate !== undefined) {
      const check = candidate.callEvidence?.responsiveDouble;
      if (check === undefined) continue;
      if (check.points < check.min || (check.max !== undefined && check.points > check.max)) {
        return [`A responsive Double under this treatment requires ` +
          `${check.max === undefined ? `at least ${check.min}` : `${check.min}–${check.max}`} ` +
          `length-adjusted points; you have ${check.points} [${ruleId}].`];
      }
      if (check.partnerSupport !== undefined && check.partnerSupport >= 3) {
        return [`This responsive Double requires fewer than three cards in partner's ` +
          `overcalled suit; you have ${check.partnerSupport}. A Double would incorrectly ` +
          `ask partner to select an unbid suit [${ruleId}].`];
      }
      const five = check.unbidSuits.find((item) => item.length >= 5);
      if (five !== undefined) {
        const alternative = result.ruleDiagnostics
          .filter((item) => item.callEvidence?.competitiveRaiseNewSuit !== undefined)
          .flatMap((item) => item.candidates)
          .find((item) => item.ruleApplies && item.call[1] === five.suit);
        if (alternative !== undefined) {
          return [`Your five-card ${suitName(alternative.call)} suit supports the natural ` +
            `${alternative.call} advance instead of a responsive Double under the selected ` +
            `treatment [${ruleId}].`];
        }
        return [`The selected responsive-Double treatment excludes hands with a five-card ` +
          `unbid suit. You have ${five.length} cards in that suit [${ruleId}].`];
      }
      const short = check.unbidSuits.filter((item) => item.length < 4);
      if (short.length > 0) {
        return [`A responsive Double requires at least two unbid suits with four or more ` +
          `cards under this treatment; your hand does not have that shape [${ruleId}].`];
      }
    }
    if (entered[0] === '3' && candidate === undefined) {
      const checked = diagnostic.callEvidence?.competitiveRaiseNewSuit?.considered
        .find((item) => item.call === entered);
      if (checked?.economical === true && checked.length < 5) {
        return [`An economical three-level ${entered} advance requires five or more ` +
          `${suitPlural(entered)}; you have ${checked.length} [${ruleId}].`];
      }
      if (checked?.economical === true && !checked.qualityPassed) {
        return [`${advancingHonorFailureText(checked, entered)} [${ruleId}].`];
      }
    }
    if (candidate === undefined) continue;
    if (ruleId === COMPETITIVE_NT_ID) {
      const evidence = candidate.callEvidence;
      if (evidence?.competitiveNotrump?.levelAllowed === false) {
        return [`The natural ${entered} advance is not available at this level ` +
          `of the opponents' auction [${ruleId}].`];
      }
      const failed = evidence?.requirements?.find((item) => !item.passed);
      if (failed?.kind === 'hcp') {
        return [`Natural ${entered} requires ${hcpRangeText(failed)}; ` +
          `you have ${failed.actual} HCP [${ruleId}].`];
      }
      if (failed?.kind === 'balanced') {
        return [`Natural ${entered} requires a balanced hand, which you do not have ` +
          `[${ruleId}].`];
      }
      if (failed?.kind === 'stopper') {
        const suit = failed.suit === undefined ? 'the opponents’ suit' :
          ({ C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' })[failed.suit];
        return [`Natural ${entered} requires a stopper in ${suit}, which your hand ` +
          `lacks [${ruleId}].`];
      }
      continue;
    }
    const failure = competitiveAdvanceRequirementFailureLine(candidate, entered, 'responderRaise');
    if (failure !== null) return [failure];
  }
  return [];
}


function competitiveRaiseRule(ruleId: string): boolean {
  return COMPETITIVE_RAISE_PREFIXES.some((prefix) => ruleId.startsWith(prefix));
}

///
//// Competitive advances after responder bids naturally
///

/// These prefixes identify an opposing natural new suit or natural NT action, not a
/// raise or negative Double.  Keep them coordinated with advancing-rules.ts.
const COMPETITIVE_NATURAL_PREFIXES = [
  'advance-suit-overcall-after-responder-natural-action-',
  'advance-one-level-suit-overcall-after-responder-natural-action-',
  'advance-two-level-suit-overcall-after-responder-natural-action-',
  'advance-takeout-double-after-responder-natural-action-',
];

/// Positive messages rely on the evaluated rule, not independent hand checks.
export function getCompetitiveNaturalAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!competitiveNaturalRule(rule.id) || result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const checks = candidate.callEvidence?.requirements ?? [];
  const points = checks.find((item) => item.kind === 'totalPoints');
  const support = checks.find((item) => item.kind === 'partnerSupport');
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  if (call === 'Pass') {
    const choice = candidate.callEvidence?.competitiveNaturalPass;
    if (choice === undefined) return [];
    const context = choice.partnerAction === 'takeoutDouble' ?
      `Responder's natural bid removes the usual obligation to answer partner's takeout Double.` :
      `Partner's natural suit overcall is nonforcing, and responder has bid naturally.`;
    const alternatives = choice.partnerAction === 'overcall' ?
      'raise, natural new-suit, or notrump advance' :
      'natural new-suit or notrump advance';
    return [`${context} With ${choice.hcp} HCP and no qualifying ${alternatives}, ` +
      `Pass is reasonable under this treatment ${id}.`];
  }
  if (rule.callCategory?.includes('conventional') === true) {
    if (points === undefined) return [];
    if (support !== undefined) {
      return [`With ${strengthValue(points, points.valuation ?? 'length')} and ${support.actual} cards in partner's ` +
        `overcalled suit, ${call} is an artificial strong raise, forcing for one round. ` +
        `You are not showing ${suitPlural(call)} because that is the opponents' opening suit ${id}.`];
    }
    return [`With ${strengthValue(points, points.valuation ?? 'length')}, ${call} is a strong artificial ` +
      `cuebid of opener's suit. It does not show that suit or promise one particular ` +
      `unbid-suit fit; partner must bid again ${id}.`];
  }
  if (points !== undefined && support !== undefined &&
      rule.callCategory?.includes('natural') === true) {
    return [competitiveAdvanceRaiseLine(call, points, support, rule, 'responderNatural')];
  }
  const newSuit = diagnostic?.callEvidence?.competitiveNaturalNewSuit;
  if (newSuit !== undefined) {
    return competitiveAdvanceNewSuitLines(call, candidate, newSuit, 'responderNatural');
  }
  return [];
}

/// On an unsupported call, discuss only the applicable rule that actually tested it.
/// Refiner exclusions use preserved suit-choice evidence rather than recalculated rules.
export function getCompetitiveNaturalAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    const ruleId = diagnostic.rule.id;
    if (!competitiveNaturalRule(ruleId)) continue;
    const candidate = diagnostic.candidates.find((item) => item.call === entered);
    if (candidate?.ruleApplies === true) continue;
    if (entered === 'Pass' && candidate !== undefined) {
      const choice = candidate.callEvidence?.competitiveNaturalPass;
      if (choice === undefined) continue;
      const alternative = supportedAdvanceAlternative(result);
      if (alternative !== null) {
        return [`Responder's natural bid does not oblige you to bid. The selected rules ` +
          `also support ${alternative.call} as a constructive advance.` +
          `${alternative.evidence} Pass may still be reasonable with other judgment factors ` +
          `[${ruleId}].`];
      }
      if (choice.partnerAction === 'overcall' && choice.hcp > 10) {
        return [`The limited Pass treatment after a natural overcall allows at most ` +
          `10 HCP; you have ${choice.hcp}. This does not by itself establish ` +
          `another supported call [${ruleId}].`];
      }
      if (choice.partnerAction === 'takeoutDouble' && choice.lengthPoints > 11) {
        return [`The limited Pass treatment after partner's takeout Double allows ` +
          `at most 11 length-adjusted points; you have ${choice.lengthPoints}. ` +
          `That alone does not establish another supported bid [${ruleId}].`];
      }
      continue;
    }
    if (entered[0] === '3' && candidate === undefined) {
      const considered = diagnostic.callEvidence?.competitiveNaturalNewSuit?.considered
        .find((item) => item.call === entered);
      if (considered?.economical !== true) continue;
      if (considered.length < 5) {
        return [`An economical three-level ${entered} new-suit advance requires ` +
          `at least five ${suitPlural(entered)}; you have ${considered.length} [${ruleId}].`];
      }
      if (considered.qualityPassed === false) {
        return [`${advancingHonorFailureText(considered, entered)} [${ruleId}].`];
      }
      continue;
    }
    if (candidate === undefined) continue;
    const failure = competitiveAdvanceRequirementFailureLine(candidate, entered, 'responderNatural');
    if (failure !== null) return [failure];
  }
  return [];
}

function competitiveNaturalRule(ruleId: string): boolean {
  return COMPETITIVE_NATURAL_PREFIXES.some((prefix) => ruleId.startsWith(prefix));
}

///
//// Competitive advances after negative Doubles and Redoubles
///

/// Explain the actual qualifying treatment, not every alternative that was considered.
export function getNegativeDoubleAdvanceLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  const escape = diagnostic?.callEvidence?.redoubledTakeoutEscape;
  if (candidate?.ruleApplies !== true ||
      (!negativeDoubleAdvanceRule(rule.id) && escape === undefined)) return [];
  const call = result.normalizedCall;
  const id = `[${rule.id}]`;
  const hcp = minorRequirement(candidate, 'hcp');
  const points = minorRequirement(candidate, 'totalPoints');
  const support = minorRequirement(candidate, 'partnerSupport');
  const length = minorRequirement(candidate, 'suitLength');

  if (escape !== undefined) {
    const considered = escape.considered.find((item) => item.call === call);
    if (considered === undefined || points === undefined) return [];
    const fallback = considered.length === 3 ?
      `With no four-card unbid suit, this three-card ${suitPlural(call)} response is ` +
        `the fallback; it does not promise four cards.` :
      `Your ${considered.length} ${suitPlural(call)} provide a possible contract strain.`;
    return [`Responder's Redouble shows strength for the opponents. With ` +
      `${strengthValue(points, points.valuation ?? 'length')}, ${call} is a weak, natural escape ` +
      `at the cheapest level. ${fallback} It is not an invitation to game ${id}.`];
  }
  if (call === 'Pass') {
    const pass = candidate.callEvidence?.negativeDoublePass;
    if (pass === undefined) return [];
    return [`Responder's negative Double is artificial and does not oblige you to bid ` +
      `after partner's natural overcall. With ${pass.hcp} HCP and no qualifying ` +
      `constructive raise, natural new suit, or notrump advance, Pass is reasonable ${id}.`];
  }
  if (points !== undefined && support !== undefined &&
      rule.callCategory?.includes('natural') === true) {
    return [competitiveAdvanceRaiseLine(call, points, support, rule, 'negativeDouble')];
  }
  if (rule.callCategory?.includes('conventional') === true && support !== undefined) {
    if (points === undefined) return [];
    return [`With ${strengthValue(points, points.valuation ?? 'length')} and ${support.actual} trumps, ${call} ` +
      `is an artificial strong raise of partner's suit. It bids the opponents' opening ` +
      `suit, not a natural suit of your own, and forces partner to bid again. ` +
      `It describes your fit more precisely than a general strength-showing Redouble ${id}.`];
  }
  if (call.endsWith('NT')) {
    const stopper = candidate.callEvidence?.requirements?.find((check) =>
      check.kind === 'stopper');
    if (hcp === undefined || stopper?.kind !== 'stopper' || !stopper.passed) return [];
    const meaning = call === '2NT' ? 'a natural game invitation' :
      'a natural, nonforcing notrump advance';
    return [`With ${hcp.actual} HCP, balanced distribution, and a stopper in opener's ` +
      `${stopper.suit === undefined ? 'suit' : suitPlural(`1${stopper.suit}`)}, ` +
      `${call} qualifies as ${meaning}. This gives partner more information ` +
      `than a general strength-showing Redouble ${id}.`];
  }
  if (call[0] === '2' && rule.callCategory?.includes('natural') === true &&
      diagnostic?.callEvidence?.negativeDoubleNewSuit !== undefined) {
    if (hcp === undefined || length === undefined) return [];
    return [`With ${hcp.actual} HCP and ${length.actual} ${suitPlural(call)}, ` +
      `${call} is a natural economical new-suit advance, forcing partner to bid again. ` +
      `It avoids the suit suggested by responder's negative Double ${id}.`];
  }
  if (call === 'Redouble') {
    const decision = candidate.callEvidence?.negativeDoubleRedouble;
    if (decision === undefined) return [];
    return [`With ${decision.hcp} HCP and no more descriptive qualifying support ` +
      `cuebid, natural notrump, or side-suit advance, Redouble shows general values. ` +
      `It does not promise a specific suit or a fit and is not a penalty Double ${id}.`];
  }
  return [];
}

/// Use evaluated failures and the refining decisions that actually removed a call.
/// A legal Pass after the opponents Redouble is not automatically a bad bridge judgment.
export function getNegativeDoubleAdvanceFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const entered = result.normalizedCall;
  const escape = result.ruleDiagnostics.find((item) => item.callEvidence?.redoubledTakeoutEscape !== undefined);
  const escapeDecision = escape?.callEvidence?.redoubledTakeoutEscape;
  if (entered === 'Pass' && escape !== undefined && escapeDecision !== undefined) {
    return [`Pass may be a good bid after the opponents Redouble partner's takeout ` +
      `Double, but that decision depends on defensive and other judgment factors the ` +
      `trainer cannot confirm here. A weak economical suit escape may also be available ` +
      `[${escape.rule.id}].`];
  }
  if (escape !== undefined && escapeDecision !== undefined && entered !== 'Pass') {
    const considered = escapeDecision.considered.find((item) => item.call === entered);
    if (considered !== undefined && !considered.eligible) {
      if (considered.length < 4 &&
          (escapeDecision.hasFourCardUnbidSuit || considered.length < 3)) {
        return [`The weak escape to ${entered} requires at least four cards in that suit, ` +
          `or three when no four-card unbid suit exists. You have ${considered.length} ` +
          `${suitPlural(entered)} [${escape.rule.id}].`];
      }
      if (considered.cheapest !== entered) {
        return [`A weak suit escape must be made at the cheapest legal level in that suit; ` +
          `${entered} is not the economical call [${escape.rule.id}].`];
      }
    }
    const candidate = escape.candidates.find((item) => item.call === entered);
    const points = candidate === undefined ? undefined : minorRequirement(candidate, 'totalPoints');
    if (points !== undefined && !points.passed) {
      return [`The weak suit escape allows at most eight length-adjusted points; ` +
        `your hand has ${points.actual}. Stronger decisions require additional judgment ` +
        `[${escape.rule.id}].`];
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    if (!negativeDoubleAdvanceRule(diagnostic.rule.id)) continue;
    const id = `[${diagnostic.rule.id}]`;
    const candidate = diagnostic.candidates.find((item) => item.call === entered);
    if (candidate?.ruleApplies === true) continue;
    if (entered === 'Pass' && candidate !== undefined) {
      const pass = candidate.callEvidence?.negativeDoublePass;
      if (pass === undefined) continue;
      const alternative = supportedAdvanceAlternative(result);
      if (alternative !== null) {
        return [`Partner's natural overcall is nonforcing, but the selected rules ` +
          `also support ${alternative.call} as a constructive advance.` +
          `${alternative.evidence} Pass may still be reasonable with other judgment factors ${id}.`];
      }
      if (pass.hcp >= 10) {
        return [`The limited Pass treatment after responder's negative Double calls ` +
          `for fewer than 10 HCP; you have ${pass.hcp}. This does not necessarily ` +
          `establish a better call that the app can recommend ${id}.`];
      }
      continue;
    }
    if (entered === 'Redouble' && candidate !== undefined) {
      const decision = candidate.callEvidence?.negativeDoubleRedouble;
      if (decision === undefined) continue;
      if (decision.hcp < 10) {
        return [`A strength-showing Redouble requires at least 10 HCP; you have ` +
          `${decision.hcp} ${id}.`];
      }
      const alternative = result.ruleDiagnostics.flatMap((item) => item.candidates)
        .find((item) => item.ruleApplies && item.call !== 'Redouble');
      if (alternative !== undefined) {
        return [`You have the strength to Redouble, but ${alternative.call} qualifies ` +
          `as a more descriptive advance under the selected treatment ${id}.`];
      }
      return [`Redouble with ${decision.hcp} HCP is reserved for hands without a ` +
        `more descriptive support, notrump, or new-suit action ${id}.`];
    }
    if (entered[0] === '2' && candidate === undefined &&
        diagnostic.callEvidence?.negativeDoubleNewSuit !== undefined) {
      const considered = diagnostic.callEvidence.negativeDoubleNewSuit.considered.find((item) => item.call === entered);
      if (considered !== undefined && considered.impliedByDouble) {
        return [`Responder's negative Double suggests ${suitPlural(entered)} in ` +
          `this auction. The selected natural new-suit advance does not use that suit ` +
          `${id}.`];
      }
      continue;
    }
    if (candidate === undefined) continue;
    const support = minorRequirement(candidate, 'partnerSupport');
    if (support !== undefined && !support.passed) {
      return [`${entered} requires at least ${support.min} cards in partner's ` +
        `overcalled suit; you have ${support.actual} ${id}.`];
    }
    const hcp = minorRequirement(candidate, 'hcp');
    if (hcp !== undefined && !hcp.passed) {
      return [`${entered} requires ${hcpRangeText(hcp)}; you have ${hcp.actual} HCP ${id}.`];
    }
    const points = minorRequirement(candidate, 'totalPoints');
    if (points !== undefined && !points.passed) {
      return [`${entered} requires ${strengthRange(points, 'support')}; you have ${points.actual} support points ${id}.`];
    }
    const length = minorRequirement(candidate, 'suitLength');
    if (length !== undefined && !length.passed) {
      return [`${entered} requires at least ${length.min} ${suitPlural(entered)}; ` +
        `you have ${length.actual} ${id}.`];
    }
    if (entered.endsWith('NT') && candidate.callEvidence?.competitiveNotrump !== undefined) {
      const checks = candidate.callEvidence?.requirements ?? [];
      const shape = checks.find((check) => check.kind === 'balanced');
      const stopper = checks.find((check) => check.kind === 'stopper');
      if (shape?.kind === 'balanced' && !shape.passed) {
        return [`A natural notrump advance requires balanced distribution; ` +
          `your hand is not balanced ${id}.`];
      }
      if (stopper?.kind === 'stopper' && !stopper.passed) {
        return [`A natural notrump advance requires a stopper in ${namedStopperSuit(stopper)}, ` +
          `which your hand lacks ${id}.`];
      }
    }
  }
  return [];
}


/// The sentinel identifies the opposing responder's negative Double, not advancer's call.
/// Keep the three natural-overcall prefixes and this sentinel coordinated with the
/// corresponding rule declarations in advancing-rules.ts.
function negativeDoubleAdvanceRule(ruleId: string): boolean {
  return ruleId.includes('-after-negative-double-') && (
    ruleId.startsWith('advance-suit-overcall-') ||
    ruleId.startsWith('advance-one-level-suit-overcall-') ||
    ruleId.startsWith('advance-two-level-suit-overcall-'));
}

/// All three competitive families share the natural raise requirements.  Keep the
/// auction-specific instructional distinction in the final clause, not in the qualification.
function competitiveAdvanceRaiseLine (call: Call, points: Extract<Requirement, { kind: 'totalPoints' }>,
    support: Extract<Requirement, { kind: 'partnerSupport' }>, rule: BidRule,
    family: CompetitiveAdvanceFamily): string {
  const id = `[${rule.id}]`;
  const base = `With ${strengthValue(points, points.valuation ?? 'length')} and ${support.actual} trumps, ${call} `;
  if (rule.callCategory?.includes('signoff') === true) {
    const purpose = family === 'responderRaise' ?
      `It takes away bidding room rather than inviting game; the jump does not promise extra strength` :
      family === 'responderNatural' ? `The purpose is to consume bidding room, not to invite game` :
        `It takes bidding space away from the opponents rather than inviting game; partner may Pass`;
    return `${base}is a weak preemptive jump raise. ${purpose} ${id}.`;
  }
  const purpose = family === 'responderRaise' ?
    `of partner's overcall. Partner may Pass; this is not the stronger artificial cuebid` :
    family === 'responderNatural' ? `of partner's suit overcall. Partner may Pass` :
      `of partner's overcall. Partner may Pass`;
  return `${base}is a constructive, nonforcing raise ${purpose} ${id}.`;
}

/// The two ordinary competitive new-suit families use the same requirements and
/// three-level honor test; their refiners record the observations separately.
function competitiveAdvanceNewSuitLines (call: Call, candidate: CandidateCallMatch,
    evidence: NonNullable<CallEvidence['competitiveRaiseNewSuit']>,
    family: 'responderRaise' | 'responderNatural'): string[] {
  const length = minorRequirement(candidate, 'suitLength');
  const hcp = minorRequirement(candidate, 'hcp');
  const points = minorRequirement(candidate, 'totalPoints');
  const strength = hcp !== undefined ? `${hcp.actual} HCP` :
    points !== undefined ? strengthValue(points, points.valuation ?? 'length') : null;
  if (length === undefined || strength === null) return [];
  const quality = call[0] === '3' ?
    advancingHonorText(evidence.considered.find((item) => item.call === call), call) : null;
  if (call[0] === '3' && quality === null) return [];
  const forcing = candidate.rule.callCategory?.includes('forcing') === true;
  const description = family === 'responderRaise' ? 'qualifies as' : 'is';
  return [`With ${strength} and ${length.actual} ${suitPlural(call)}, ${call} ` +
    `${description} an economical natural new-suit advance.${quality === null ? '' : ` ${quality}`} ` +
    (forcing ? `It forces partner to bid again` : `It is nonforcing: partner may Pass`) +
    ` [${candidate.rule.id}].`];
}

/// Preserve the first failed requirement in the existing support/strength/length order.
function competitiveAdvanceRequirementFailureLine (candidate: CandidateCallMatch, entered: Call,
    family: 'responderRaise' | 'responderNatural'): string | null {
  const checks = candidate.callEvidence?.requirements ?? [];
  const support = checks.find((item) => item.kind === 'partnerSupport' && !item.passed);
  const strength = checks.find((item) =>
    (item.kind === 'hcp' || item.kind === 'totalPoints') && !item.passed);
  const length = checks.find((item) => item.kind === 'suitLength' && !item.passed);
  const id = `[${candidate.rule.id}]`;
  if (support?.kind === 'partnerSupport') {
    return `${entered} ${family === 'responderRaise' ? 'needs' : 'requires'} at least ${support.min} cards in partner's ` +
      `overcalled suit; you have ${support.actual} ${id}.`;
  }
  if (strength?.kind === 'hcp') {
    return `${entered} requires ${hcpRangeText(strength)}; ` +
      `${family === 'responderRaise' ? 'your hand has' : 'you have'} ${strength.actual} HCP ${id}.`;
  }
  if (strength?.kind === 'totalPoints') {
    const valuation = strength.valuation === 'shortage' ? 'support' : 'length-adjusted';
    return `${entered} requires ${strengthRange(strength, valuation)}; ` +
      `you have ${strength.actual} ${valuation} points ${id}.`;
  }
  if (length?.kind === 'suitLength') {
    return `${entered} requires at least ${length.min} ${suitPlural(entered)}; ` +
      `you have ${length.actual} ${id}.`;
  }
  return null;
}


/// Compare actual qualifying suit and notrump descriptions, without choosing a winner.
function getTakeoutDoublerAlternativeLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate: chosen } = findCallDiagnostic(result, rule.id);
  const selected = chosen?.callEvidence?.takeoutDoublerRebid;
  if (chosen?.ruleApplies !== true || selected === undefined) return [];
  const other = getApplicableCandidateCalls(result).find((item) => {
    if (item.call === result.normalizedCall) return false;
    const treatment = item.callEvidence?.takeoutDoublerRebid?.treatment;
    return (selected.treatment === 'strong-nt' &&
        (treatment === 'strong-suit' || treatment === 'maximum-raise')) ||
      ((selected.treatment === 'strong-suit' || selected.treatment === 'maximum-raise') &&
        treatment === 'strong-nt');
  });
  const alternate = other?.callEvidence?.takeoutDoublerRebid;
  if (other === undefined || alternate === undefined) return [];
  const natural = selected.treatment === 'strong-nt' ? other : chosen;
  const naturalFacts = selected.treatment === 'strong-nt' ? alternate : selected;
  const nt = selected.treatment === 'strong-nt' ? chosen : other;
  const suitDescription = naturalFacts.treatment === 'maximum-raise' ?
    `${naturalFacts.support}-card support for partner's major and invites game` :
    `your ${naturalFacts.bidSuitLength}-card natural suit`;
  return [`Both ${natural.call} and ${nt.call} qualify. ${natural.call} shows ` +
    `${suitDescription}; ${nt.call} shows a balanced hand with a stopper in opener's ` +
    `suit. Strain selection remains a bridge judgment [${rule.id}].`];
}

/// Use the hand facts evaluated by the Stayman refiner for its actual selected reply.
export function getOvercallerStaymanRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  const facts = candidate?.callEvidence?.overcallerStaymanReply ??
    diagnostic?.callEvidence?.overcallerStaymanReply;
  if (candidate?.ruleApplies !== true || facts === undefined ||
      facts.selectedReply !== candidate.call) return [];
  const id = `[${rule.id}]`;
  if (candidate.call.endsWith('D')) {
    return [`Your ${facts.heartsLength} hearts and ${facts.spadesLength} spades ` +
      `include neither four-card major, so ${candidate.call} denies one ${id}.`];
  }
  if (candidate.call.endsWith('H')) {
    return [`Your ${facts.heartsLength} hearts qualify for the ${candidate.call} Stayman ` +
      `reply.${facts.spadesLength >= 4 ? ' With both four-card majors, show hearts first.' :
        ''} ${id}`];
  }
  return [`Your ${facts.spadesLength} spades and ${facts.heartsLength} hearts qualify ` +
    `for ${candidate.call}: show spades when you do not have four hearts ${id}.`];
}

///
/// Takeout-Doubler rebids: interpret the actual evaluated strength, shortage-adjusted
/// points, fit, stopper, and forcing context. Do not re-evaluate eligibility here.
///
/// Explain how the original takeout Doubler responds to partner's advance,
/// using the hand and fit facts attached to the qualifying rebid.
export function getTakeoutDoublerRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  const decision = candidate?.callEvidence?.takeoutDoublerRebid;
  if (candidate?.ruleApplies !== true || decision === undefined) return [];
  const { treatment, hcp, supportPoints, support, partnerSuit,
          chosenFit, chosenFitLength, bidSuitLength } = decision;
  const suit = partnerSuit === null ? 'partner’s suit' :
    suitPlural(`1${partnerSuit}` as Call);
  const id = `[${rule.id}]`;
  switch (treatment) {
    case 'minimum-pass':
      return [`Advancer's cheapest suit response may show almost no strength. Your ` +
        `${supportPoints} total points with shortage are in the 13–15 minimum range, ` +
        `so Pass is supported rather than assuming game ${id}.`];
    case 'minimum-raise':
      return [`After a minimum response, ${supportPoints} total points with shortage ` +
        `and ${support} ${suit} support an economical, constructive raise. This shows ` +
        `16–18 total points with shortage, not a game force. Advancer may Pass ${id}.`];
    case 'maximum-raise':
      return [`With ${supportPoints} total points with shortage, ${hcp} HCP, ` +
        `and ${support} ${suit}, the jump to ${result.normalizedCall} is a strong ` +
        `game invitation. Advancer's earlier minimum response could have been made ` +
        `with very few points; partner may decline. Direct game requires greater ` +
        `strength under this treatment ${id}.`];
    case 'strong-fit':
      return [`Your ${hcp} HCP and ${support}-card fit justify an exceptional direct ` +
        `major game after partner's potentially very weak minimum response. The ordinary ` +
        `19+ total-points-with-shortage jump to three merely invites; this 22+ HCP treatment ` +
        `bids game immediately ${id}.`];
    case 'jump-pass':
      return [`Advancer's jump response already invites game. With ${supportPoints} ` +
        `total points with shortage, your ordinary Double is too weak to accept ` +
        `that invitation, so Pass is supported ${id}.`];
    case 'jump-game':
      return [`Partner's jump response is invitational. Your ${hcp} HCP and ` +
        `${support} ${suit} support accepting it at major-suit game ${id}.`];
    case 'cue-suit':
      return [`Partner's artificial cuebid shows strong values and requires another ` +
        `call. With ${chosenFitLength} ${chosenFit === null ? 'cards in the selected suit' :
          suitPlural(`1${chosenFit}` as Call)}, you show your best available unbid ` +
        `suit economically. The cuebid was not a natural request to play opener's suit ${id}.`];
    case 'cue-nt':
      return [`Advancer's artificial cuebid requires a reply. With ${hcp} HCP, ` +
        `suitable balanced or semi-balanced shape, and a stopper in opener's suit, ` +
        `${result.normalizedCall} describes notrump rather than an unbid-suit fit ${id}.`];
    case 'strong-suit':
      return [`With ${hcp} HCP and ${bidSuitLength} ${suitPlural(result.normalizedCall)}, ` +
        `Double followed by a natural suit shows a substantially stronger hand than ` +
        `a routine takeout Double. The suit meets the required length and ` +
        `applicable honor-quality tests ${id}.`];
    case 'strong-nt':
      return [`With ${hcp} HCP, balanced distribution, and a stopper in opener's ` +
        `suit, Double followed by ${result.normalizedCall} describes your extra ` +
        `notrump strength rather than a minimum takeout hand ${id}.`];
    case 'nt-pass':
      return [`Partner's natural notrump advance is nonforcing. With ${hcp} HCP, ` +
        `you can stop rather than accepting an invitation or raising to game ${id}.`];
    case 'nt-invite':
      return [`Partner's natural 1NT was nonforcing. Your ${hcp} HCP support a ` +
        `2NT invitation with the selected partnership suit protection, which partner may decline ${id}.`];
    case 'nt-game':
      return [`With ${hcp} HCP, you have enough additional strength to ` +
        `bid natural 3NT with the selected partnership suit protection after partner's notrump advance ${id}.`];
    case 'game-pass':
      return [`Advancer already chose game. Pass accepts that natural game ` +
        `without inventing a slam invitation ${id}.`];
    case 'responsive-suit':
      return [`Partner's responsive Double asks you to select an unbid suit. ` +
        `Your ${chosenFitLength} ${chosenFit === null ? 'cards in the selected suit' :
          suitPlural(`1${chosenFit}` as Call)} identify the economical available ` +
        `choice; this is not a penalty Double ${id}.`];
    case 'competitive-pass':
      return [`Responder has competed, so advancer's natural suit bid was voluntary. ` +
        `With ${supportPoints} total points with shortage, Pass can be reasonable ` +
        `because partner was not forced to bid ${id}.`];
    case 'competitive-raise':
      return [`After responder's competition, your ${hcp} HCP and ${support}-card ` +
        `major fit support the selected game raise ${id}.`];
    case 'escape-pass':
      return [`After responder's strength-showing Redouble, advancer has chosen a ` +
        `weak natural escape. Pass accepts that choice; no penalty treatment is ` +
        `implied ${id}.`];
  }
  return [];
}

export function getTakeoutDoublerRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  // A strong Double followed by an involuntary minimum advance needs another description.
  // Do not make that claim at an unsupported bidding or judgment boundary.
  if (result.normalizedCall === 'Pass') {
    const strong = getApplicableCandidateCalls(result).filter((item) => {
      const facts = item.callEvidence?.takeoutDoublerRebid;
      return item.call !== 'Pass' && facts?.strong === true &&
        facts.advanceKind === 'minimumSuit';
    });
    const first = strong[0];
    const facts = first?.callEvidence?.takeoutDoublerRebid;
    if (facts !== undefined && first !== undefined) {
      const calls = [...new Set(strong.map((item) => item.call))].join(' and ');
      return [`Advancer's cheapest suit reply may be compulsory with very few points. ` +
        `With ${facts.hcp} HCP, your strong takeout Double needs a further description: ` +
        `${calls} ${strong.length === 1 ? 'qualifies' : 'qualify'} for this hand rather than ` +
        `Pass [${first.rule.id}].`];
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find(({ call }) =>
      call === result.normalizedCall);
    const evidence = candidate?.callEvidence?.takeoutDoublerRebid;
    if (candidate === undefined || candidate.ruleApplies || evidence?.rejection === undefined) continue;
    const { treatment, rejection, hcp, supportPoints, support } = evidence;
    const id = `[${diagnostic.rule.id}]`;
    if (rejection === 'support') {
      return [`This takeout-Doubler raise requires four-card trump support; ` +
        `you have ${support} ${id}.`];
    }
    if (rejection === 'shape') {
      return [`This natural notrump rebid requires balanced or suitable ` +
        `semi-balanced distribution ${id}.`];
    }
    if (rejection === 'stopper') {
      return [`This natural notrump rebid requires a stopper in opener's suit ${id}.`];
    }
    if (rejection === 'strength') {
      if (treatment === 'maximum-raise') return [`Inviting at the three level ` +
        `needs 19+ total points with shortage with fewer than 22 HCP; ` +
        `you have ${supportPoints} support points and ${hcp} HCP ${id}.`];
      if (treatment === 'strong-fit') return [`Direct major game opposite ` +
        `advancer's possibly very weak minimum response requires 22+ HCP and ` +
        `four-card support. You have ${hcp} HCP; the jump to three may be ` +
        `an appropriate invitation ${id}.`];
      if (treatment === 'minimum-pass') return [`With ${supportPoints} ` +
        `total points with shortage, this is no longer the 13–15-point minimum ` +
        `Pass treatment ${id}.`];
      if (treatment === 'minimum-raise') return [`The constructive raise ` +
        `requires 16–18 total points with shortage; you have ` +
        `${supportPoints} ${id}.`];
      if (treatment === 'jump-pass') return [`With ${supportPoints} ` +
        `total points with shortage, the ordinary minimum Pass treatment does not ` +
        `support declining partner's jump invitation ${id}.`];
    }
  }
  return [];
}

///
//// Competitive natural suit-overcaller rebids after responder acts
///

/// Explain the chosen call from the same HCP, fit and forcing tests that qualified it.
/// Opponent bids and advancer's conventional calls retain their distinct meanings.
export function getContestedSuitOvercallerRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const { candidate } = findCallDiagnostic(result, rule.id);
  const decision = candidate?.callEvidence?.contestedSuitOvercallerRebid;
  if (candidate?.ruleApplies !== true || decision === undefined) return [];
  const { treatment, advanceKind, hcp, overcallSuit, overcallLength,
    advanceSuit, support, openingSuit, selectedSuitLength,
    secondSuit, secondSuitLength, stoppedSuits } = decision;
  const own = suitPlural(`1${overcallSuit}` as Call);
  const partnerSuit = advanceSuit === null ? '' : suitPlural(`1${advanceSuit}` as Call);
  const id = `[${rule.id}]`;
  switch (treatment) {
    case 'raise-pass':
      return [advanceKind === 'weakJumpRaise' ?
        `Partner's jump raise is preemptive, not forcing. With ${hcp} HCP, ` +
          `Pass keeps the contract in partner's chosen suit ${id}.` :
        `Partner's competitive raise is nonforcing. With ${hcp} HCP and ` +
          `${overcallLength} ${own}, Pass accepts this level rather than ` +
          `promising extras or forcing partner higher ${id}.`];
    case 'raise-invite':
      return [`After the competitive raise, your ${hcp} HCP and ${overcallLength} ${own} ` +
        `support a further invitation at the three level. Partner may Pass ${id}.`];
    case 'raise-game':
      return [`After the competitive raise, your ${hcp} HCP and six-card ` +
        `${own} meet the selected direct major-game requirements ${id}.`];
    case 'cue-return': {
      const forcedToGame = result.normalizedCall === `4${overcallSuit}`;
      return [`Partner's artificial cuebid of opener's ${suitPlural(`1${openingSuit}` as Call)} ` +
        `shows strong support and forces a reply. Your ${hcp} HCP and ` +
        `${overcallLength} ${own} support the economical return to your suit. ` +
        (forcedToGame ? 'The cheapest available return is already at game; this is ' +
          'not a separate claim of exceptional strength. ' :
          'Partner may bid again after this natural reply. ') + id];
    }
    case 'cue-game':
      return [`Partner's artificial support cuebid establishes at least an eight-card ` +
        `${own} fit. Your ${hcp} HCP and ${overcallLength}-card major meet the ` +
        `${decision.minHcp}+ HCP and five-card requirement to bid game rather than return ` +
        `economically ${id}.`];
    case 'new-pass':
      return [`Partner's one-level new suit is natural and nonforcing even after ` +
        `responder's action. With ${hcp} HCP, Pass accepts that choice ${id}.`];
    case 'new-support':
      return [`Partner's natural new suit promises five or more ${partnerSuit}; ` +
        `your ${support}-card support establishes an eight-card fit. ` +
        (advanceKind === 'forcingNewSuit' ?
          `Raising answers the one-round force ${id}.` :
          `Your ${hcp} HCP justify bidding again after a nonforcing advance ${id}.`)];
    case 'new-repeat':
      return [`With ${overcallLength} ${own} and fewer than three cards in partner's ` +
        `new suit, repeating your overcall ` +
        (advanceKind === 'forcingNewSuit' ? 'answers the one-round force' :
          `shows extra values (${hcp} HCP) after a nonforcing advance`) + ` ${id}.`];
    case 'new-nt':
      return [`Partner's natural new suit forces one reply. With ${hcp} HCP, ` +
        `balanced or semi-balanced shape, no known fit, and fewer than six ${own}, ` +
        `you choose ${candidate.call} rather than repeat your suit. ` +
        `Your hand has stoppers in the opponents' naturally bid suits ` +
        `(${stoppedSuits.map(({ suit }) => suitPlural(`1${suit}` as Call)).join(' and ')}) ${id}.`];
    case 'new-second-suit':
      return [`After partner's forcing new suit, your ${hcp} HCP and ` +
        `${secondSuitLength} ${secondSuit === null ? 'cards in another suit' :
          suitPlural(`1${secondSuit}` as Call)} permit a natural second-suit rebid. ` +
        `You have no three-card fit for partner and fewer than six ${own} ${id}.`];
    case 'responsive-suit':
      return [`Partner's responsive Double is takeout-oriented, asking for an ` +
        `unbid suit rather than penalties. Your ${selectedSuitLength} ` +
        `${suitPlural(result.normalizedCall!)} meet the four-card requirement. ` +
        `${result.normalizedCall} is the cheapest available four-card choice; ` +
        `bid up the line when both unbid suits can be shown at the same level ${id}.`];
    case 'responsive-repeat':
      return [`Partner's responsive Double asks for an unbid suit, but you lack ` +
        `four cards in either. Your ${overcallLength} ${own} support repeating ` +
        `the original six-card overcall rather than inventing an unbid fit ${id}.`];
    case 'nt-pass':
      return [advanceKind === 'threeNt' ?
        `Partner's natural 3NT chooses game. Pass leaves that contract in place ${id}.` :
        `Partner's natural notrump advance is nonforcing. With ${hcp} HCP, ` +
        `Pass accepts that choice rather than inviting or bidding game ${id}.`];
    case 'nt-invite':
      return [`Partner's natural 1NT is nonforcing. With ${hcp} HCP, your 2NT ` +
        `rebid invites game with the selected partnership suit protection; partner can decline ${id}.`];
    case 'nt-game':
      return [`After partner's natural ${advanceKind === 'oneNt' ? '1NT' : '2NT'}, ` +
        `your ${hcp} HCP and partnership suit protection meet the selected requirements for 3NT ${id}.`];
  }
  return [];
}

/// Give a specific reason only for an attempted call whose contested treatment was tested.
export function getContestedSuitOvercallerRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find(({ call }) => call === result.normalizedCall);
    const evidence = candidate?.callEvidence?.contestedSuitOvercallerRebid;
    if (candidate === undefined || candidate.ruleApplies || evidence?.rejection === undefined) continue;
    const { treatment, rejection, hcp, overcallLength, support,
      selectedSuitLength, minHcp, maxHcp, minSupport, preferredResponsiveCall,
      advanceSuit, stoppedSuits } = evidence;
    const id = `[${diagnostic.rule.id}]`;
    switch (rejection) {
      case 'strength':
        if (treatment === 'cue-game' || treatment === 'raise-game') {
          return [`Direct major game here requires at least ${minHcp} HCP; you have ${hcp} ${id}.`];
        }
        return [`This ${treatment.replaceAll('-', ' ')} rebid requires ` +
          `${naturalSuitRebidStrengthText(minHcp, maxHcp)}; you have ${hcp} HCP ${id}.`];
      case 'support':
        return [`Supporting partner's ${advanceSuit === null ? 'new suit' :
          suitPlural(`1${advanceSuit}` as Call)} requires ${minSupport ?? 3} cards; ` +
          `you have ${support} ${id}.`];
      case 'length':
        if (treatment === 'cue-game') {
          return [`Bidding major game after partner's support cuebid requires at least ` +
            `five trumps; you have ${overcallLength} ${id}.`];
        }
        if (treatment === 'responsive-suit') {
          return [`Answering a responsive Double in this unbid suit requires four cards; ` +
            `you have ${selectedSuitLength} ${id}.`];
        }
        return [`This natural ${treatment.replaceAll('-', ' ')} needs more cards in ` +
          `the selected suit (you have ${selectedSuitLength || overcallLength}) ${id}.`];
      case 'balanced':
        return [`This natural notrump rebid requires balanced or semi-balanced ` +
          `distribution ${id}.`];
      case 'stopper': {
        const missing = stoppedSuits.filter(({ stopped }) => !stopped)
          .map(({ suit }) => suitPlural(`1${suit}` as Call));
        return [`This natural notrump rebid requires a stopper in ` +
          `${missing.join(' and ')}; your hand lacks it ${id}.`];
      }
      case 'preferFit':
        return [`You have ${support} cards in partner's five-card new suit. ` +
          `The selected treatment supports that known fit first ${id}.`];
      case 'preferRepeat':
        return [`Your original overcall was a six-card or longer suit. ` +
          `The selected treatment repeats it rather than promising a second suit or notrump ${id}.`];
      case 'upLine':
        return [`After partner's responsive Double, bid the cheaper suitable unbid suit ` +
          `when both four-card suits are available at the same level. ` +
          `${preferredResponsiveCall} is the economical choice ${id}.`];
    }
  }
  return [];
}

///
/// //// Natural 1NT overcaller and selected weak-two defensive rebids
///

/// Keep accepted-call explanations tied to facts returned by the evaluator.
/// Compulsory Stayman and transfers retain their existing brief rule meanings.
export function getOneNtOvercallerRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  const f = candidate?.callEvidence?.ntOvercallerRebid;
  if (candidate?.ruleApplies !== true || f === undefined) return [];
  const id = `[${rule.id}]`;
  if (f.kind === 'interfered') {
    if (f.treatment === 'pass') return [
      `Responder has competed naturally in ${suitPlural(`1${f.responderSuit}` as Call)}. ` +
      `Advancer's Pass does not invite game. With ${f.hcp} HCP, you may also Pass ` +
      `rather than bid solely because the 1NT overcall was strong ${id}.`];
    return [f.treatment === 'invite-accept' ?
      `Advancer's 2NT is invitational after responder's natural interference. ` +
        `Your ${f.hcp} HCP meet the ${f.cutoff}+ HCP acceptance threshold for 3NT ${id}.` :
      `Advancer's 2NT invites game after interference. With ${f.hcp} HCP, ` +
        `you may decline at the selected ${f.cutoff}-HCP boundary ${id}.`];
  }
  if (f.kind === 'invitation') {
    const slam = f.invitation === '4NT';
    if (f.sandwich === true) return [
      `Your sandwich 1NT overcall promises 16–18 HCP, and partner's natural 2NT invites game. ` +
      `With ${f.hcp} HCP, ${f.treatment === 'accept' ? 'accept with 3NT' : 'decline by Passing'} ${id}.` +
      (f.hcp === f.cutoff ? ' Both choices are supported at the borderline.' : '')];
    return [`Advancer's natural ${f.invitation} is a ${slam ? 'quantitative small-slam' : 'game'} ` +
      `invitation. Your 1NT overcall still shows 15–18 HCP, but the selected ` +
      `1NT agreement puts this invitation boundary at ${f.cutoff} HCP. ` +
      `With ${f.hcp} HCP, ${f.treatment === 'accept' ?
        `accept with ${slam ? '6NT' : '3NT'}` : 'decline by Passing'} ${id}.` +
      (f.hcp === f.cutoff ? ' Both choices are supported at the borderline.' : '')];
  }
  if (f.kind === 'minor') {
    const minor = suitPlural(`1${f.minor}` as Call);
    return [f.topHonor ?
      `Partner's natural three-level ${minor} bid invites game with a good six-card suit. ` +
        `You have an A, K, or Q in ${minor}; accept with 3NT ${id}.` :
      `Partner's natural three-level ${minor} bid is invitational, not forcing. ` +
        `Without an A, K, or Q in ${minor}, Pass accepts partner's suit ${id}.`];
  }
  if (f.kind === 'major') {
    const major = suitPlural(`1${f.major}` as Call);
    if (f.treatment === 'slam-interest') return [
      `With Jacoby transfers on, advancer's direct three-level ${major} shows slam ` +
      `interest. Four ${major} is the bounded response; further slam exploration ` +
      `is beyond the selected treatment ${id}.`];
    return [`With Jacoby transfers off, partner's three-level ${major} is natural and forcing. ` +
      `Your ${f.support}-card support ${f.support === 2 ?
        'makes 3NT the selected choice without claiming a major fit' :
        `supports game in ${major} with a known eight-card fit`} ${id}.`];
  }
  return [];
}

/// Rejected actions are explained only when a tested condition actually failed.
export function getOneNtOvercallerRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    const c = diagnostic.candidates.find(({ call }) => call === result.normalizedCall);
    const f = c?.callEvidence?.ntOvercallerRebid;
    if (c === undefined || c.ruleApplies || f === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    if (f.kind === 'invitation' && f.advance === f.invitation && f.cutoff !== undefined) {
      if (f.sandwich === true) {
        if (f.treatment === 'accept' && f.hcp < f.cutoff)
          return [`Your sandwich 1NT promises 16–18 HCP. Accepting the 2NT invitation requires ` +
            `${f.cutoff}+ HCP; you have ${f.hcp} ${id}.`];
        if (f.treatment === 'decline' && f.hcp > f.cutoff)
          return [`Your sandwich 1NT promises 16–18 HCP. Declining the 2NT invitation is supported ` +
            `through ${f.cutoff} HCP; you have ${f.hcp} ${id}.`];
      }
      if (f.treatment === 'accept' && f.hcp < f.cutoff)
        return [`Accepting the ${f.invitation} invitation requires at least ${f.cutoff} HCP; ` +
          `you have ${f.hcp} ${id}.`];
      if (f.treatment === 'decline' && f.hcp > f.cutoff)
        return [`Declining this invitation is supported through ${f.cutoff} HCP; ` +
          `you have ${f.hcp} ${id}.`];
    }
    if (f.kind === 'minor' && f.advance === `3${f.minor}`) {
      if (f.treatment === 'accept' && !f.topHonor)
        return [`Accepting the minor invitation at 3NT requires an A, K, or Q in ` +
          `partner's long minor; your hand has none ${id}.`];
      if (f.treatment === 'decline' && f.topHonor)
        return [`The selected treatment accepts the minor invitation at 3NT ` +
          `with a fitting A, K, or Q ${id}.`];
    }
    if (f.kind === 'major' && f.treatment === 'natural') {
      if (result.normalizedCall === `4${f.major}` && (f.support ?? 0) < 3)
        return [`Natural major game requires three-card support for partner's ` +
          `five-card ${suitPlural(`1${f.major}` as Call)}; you have ${f.support} ${id}.`];
      if (result.normalizedCall === '3NT' && f.support !== 2)
        return [`The selected 3NT continuation requires exactly two cards in ` +
          `partner's major; you have ${f.support} ${id}.`];
    }
  }
  return [];
}

/// A natural notrump overcaller must answer advancer's actual Stayman or transfer
/// request. Only a qualifying conventional continuation can establish that duty.
export function getOvercallerConventionFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const selected = getApplicableCandidateCalls(result).find(({ rule }) =>
    rule.kind === 'overcallerRebid' && rule.callCategory?.includes('conventional') === true &&
    rule.agreement?.value === true && (rule.agreement.setting === 'stayman' ||
      rule.agreement.setting === 'jacobyTransfers' || rule.agreement.setting === 'texasTransfers'));
  if (selected === undefined) return [];
  const id = `[${selected.rule.id}]`;
  if (selected.rule.agreement?.setting === 'stayman') {
    const shown = selected.call.endsWith('D') ? 'denies a four-card major' :
      selected.call.endsWith('H') ? 'shows at least four hearts' : 'shows four spades without four hearts';
    return [`Advancer's Stayman inquiry requires a reply. ${selected.call} ${shown}; ` +
      `${result.normalizedCall} is not the selected answer for this hand ${id}.`];
  }
  return [`Advancer's ${selected.rule.agreement?.setting === 'jacobyTransfers' ? 'Jacoby' : 'Texas'} transfer ` +
    `requires completion at ${selected.call}, rather than ${result.normalizedCall}. ` +
    `The transfer is compulsory under the selected agreement ${id}.`];
}

/// Keep the chosen continuation after weak-two interference tied to the
/// evaluated defense and advance, including artificial notrump inquiries.
export function getWeakTwoDefenseRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (result.normalizedCall === null) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  const f = candidate?.callEvidence?.weakTwoDefenseRebid;
  if (candidate?.ruleApplies !== true || f === undefined) return [];
  const id = `[${rule.id}]`;
  const partner = f.advanceSuit === null ? 'partner’s suit' :
    suitPlural(`1${f.advanceSuit}` as Call);
  const own = f.overcallSuit === undefined ? '' : suitPlural(`1${f.overcallSuit}` as Call);
  if (f.defense === 'Double') {
    switch (f.action) {
      case 'minimum-pass': return [`Partner's cheapest suit reply to a weak-two ` +
        `takeout Double may be compulsory and very weak. With an ordinary Double ` +
        `and ${f.hcp} HCP, Pass is supported ${id}.`];
      case 'jump-pass': return [`Partner's jump suit advance invites game. ` +
        `Your ${f.hcp} HCP do not qualify for game ${id}.`];
      case 'jump-game': return [`Partner's invitational jump shows additional values. ` +
        `Your ${f.hcp} HCP and ${f.support}-card ${partner} accept at major game ${id}.`];
      case 'minimum-raise': return [`A strong ${f.hcp}-HCP Double and ${f.support}-card ` +
        `${partner} justify the economical raise after partner's minimum response ${id}.`];
      case 'nt-pass': return [`Partner's natural 2NT invites game. With ${f.hcp} HCP, ` +
        `your ordinary Double can decline ${id}.`];
      case 'nt-game': return [`Partner's natural 2NT invites game; your ${f.hcp} HCP ` +
        `and the selected partnership suit protection qualify for accepting at 3NT ${id}.`];
      case 'game-pass': return [`Partner has placed the contract in natural game; ` +
        `Pass accepts that choice ${id}.`];
      case 'cue-suit': return [`Partner's artificial cuebid of opener's weak-two suit ` +
        `requires another call. Your economical unbid-suit reply shows four-card ` +
        `or longer length, not a fit in opener's suit ${id}.`];
      case 'cue-nt': return [`Partner's artificial cuebid forces a reply. Your ${f.hcp} HCP, ` +
        `balanced or semi-balanced shape, and stopper in opener's suit support 3NT ${id}.`];
      case 'strong-suit': return [`Double followed by your natural suit shows a strong ` +
        `${f.hcp}-HCP hand with a good five-card or longer suit, not an ordinary ` +
        `minimum takeout Double ${id}.`];
      case 'strong-nt': return [`Your strong ${f.hcp}-HCP Double followed by natural notrump ` +
        `shows a balanced hand with a stopper in opener's weak-two suit ${id}.`];
    }
  }
  switch (f.action) {
    case 'raise-pass': return [`Partner's simple raise of ${own} is nonforcing. ` +
      `Your ${f.hcp} HCP and ${f.ownLength} ${own} support Pass ${id}.`];
    case 'raise-game': return [`Your ${f.hcp} HCP and six-card ${own} support game ` +
      `after partner's constructive raise ${id}.`];
    case 'nt-pass': return [`Partner's natural 2NT invites game; ${f.hcp} HCP ` +
      `support declining by Passing ${id}.`];
    case 'nt-game': return [`With ${f.hcp} HCP and selected partnership suit protection, ` +
      `accept partner's natural 2NT invitation at 3NT ${id}.`];
    case 'game-pass': return [`Partner chose natural 3NT game. Pass accepts ${id}.`];
    case 'cue-return': return [`Partner's artificial support cuebid forces one reply. ` +
      `With ${f.hcp} HCP, the economical return to ${own} answers that force ${id}.`];
    case 'cue-game': return [`Partner's strong support cuebid establishes a major fit. ` +
      `Your ${f.hcp} HCP and ${f.ownLength} ${own} meet the ${f.minHcp}+ HCP and five-card ` +
      `requirements for major game ${id}.`];
    case 'new-support': return [`Partner's new suit forces a reply. Your ${f.support} ` +
      `cards in ${partner} establish an eight-card fit; the economical raise answers ` +
      `that force ${id}.`];
    case 'new-repeat': return [`Partner's new suit forces a reply; your ${f.ownLength} ` +
      `${own} support a natural six-card repeat ${id}.`];
    case 'new-nt': return [`Partner's new suit forces a reply. With ${f.hcp} HCP, ` +
      `balanced or semi-balanced shape, and a stopper in opener's suit, 3NT ` +
      `describes your hand ${id}.`];
  }
  return [];
}

export function getWeakTwoDefenseRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  if (result.normalizedCall === 'Pass') {
    // These exact IDs distinguish the forcing boundaries from the ordinary judgment
    // boundaries with the same auction context and no qualifying descriptive reply.
    // Keep these references coordinated with the two declarations in overcalling-rules.ts.
    const forcingBoundary = getApplicableCandidateCalls(result).length === 0
      ? result.applicableRules.find((rule) =>
        rule.id === 'overcaller-rebid-weak-two-suit-forcing-boundary' ||
        rule.id === 'overcaller-rebid-weak-two-double-forcing-boundary') : undefined;
    if (forcingBoundary !== undefined) {
      const advance = result.ruleDiagnostics.flatMap((item) => item.candidates)
        .find((item) => item.callEvidence?.weakTwoDefenseRebid !== undefined)
        ?.callEvidence?.weakTwoDefenseRebid?.advanceKind;
      const obligation = forcingBoundary.auctionContext?.interference === 'takeoutDouble'
        ? `Advancer's artificial cuebid is forcing after your takeout Double.`
        : advance === 'forcingNewSuit'
          ? `Advancer's natural new suit is forcing for one round.`
          : `Advancer's artificial support cuebid is forcing.`;
      return [`${obligation} Pass cannot satisfy that force. No selected descriptive ` +
        `rebid qualifies; choosing another bid requires partnership judgment ` +
        `[${forcingBoundary.id}].`];
    }
    const continuation = getApplicableCandidateCalls(result).find((item) => {
      const facts = item.callEvidence?.weakTwoDefenseRebid;
      return item.call !== 'Pass' && facts?.defense === 'Double' &&
        facts.strong && facts.advanceKind === 'minimumSuit';
    });
    const facts = continuation?.callEvidence?.weakTwoDefenseRebid;
    if (facts !== undefined && continuation !== undefined) {
      return [`Partner's cheapest suit advance after a weak-two takeout Double may be ` +
        `compulsory and very weak. Your ${facts.hcp} HCP are strong-Doubler values, ` +
        `so Pass would conceal that strength; ${continuation.call} qualifies as a ` +
        `continuation [${continuation.rule.id}].`];
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    const c = diagnostic.candidates.find(({ call }) => call === result.normalizedCall);
    const f = c?.callEvidence?.weakTwoDefenseRebid;
    if (c === undefined || c.ruleApplies || f?.rejection === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    switch (f.rejection) {
      case 'strength': {
        if (f.minHcp === undefined) continue;
        const length = f.action === 'raise-game' && f.minOwnLength !== undefined &&
          f.overcallSuit !== undefined
          ? ` and at least ${f.minOwnLength} ${suitPlural(`1${f.overcallSuit}` as Call)}` : '';
        return [`${result.normalizedCall} requires at least ${f.minHcp} HCP${length}; ` +
          `your hand has ${f.hcp} HCP ${id}.`];
      }
      case 'support': return [f.minSupport === undefined
        ? `This raise requires support in partner's suit; you have ${f.support} ${id}.`
        : `This raise requires at least ${f.minSupport} cards in partner's suit; ` +
          `you have ${f.support} ${id}.`];
      case 'length': {
        if (f.minOwnLength === undefined) continue;
        const ownSuit = f.overcallSuit === undefined ? 'your original suit' :
          suitPlural(`1${f.overcallSuit}` as Call);
        return [`${result.normalizedCall} requires at least ${f.minOwnLength} ` +
          `cards in ${ownSuit}; you have ${f.ownLength} ${id}.`];
      }
      case 'shape': return [`Natural notrump here needs balanced or semi-balanced ` +
        `distribution ${id}.`];
      case 'stopper': return [`This natural notrump rebid requires a stopper in ` +
        `opener's weak-two suit ${id}.`];
    }
  }
  return [];
}

///
//// DONT-off natural 1NT defense -- Overcaller rebid explanations
///

/// The positive Pass rests on advancer's nonforcing promise and opener's Pass.
/// It does not require overcaller to inspect advancer's cards or discover a fit.
export function getNaturalOneNtDefenseRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const evidence = candidate.callEvidence?.naturalOneNtDefenseRebid;
  if (evidence === undefined) return [];
  const previous = evidence.responderAction === 'negativeDouble' ?
    ' Responder previously made a negative Double, but advancer’s new bid is nonforcing.' :
    evidence.responderAction === 'naturalSuit' ?
    ' Responder also bid a natural suit, but advancer’s bid remains nonforcing.' : '';
  if (evidence.advanceKind === 'competitiveRaise') {
    return [`Your natural 2${evidence.overcallSuit} overcall was raised to ${evidence.advance}. ` +
      `This is a competitive, nonforcing raise, not a game invitation. ` +
      `Opener Passed, so you may Pass without any additional HCP or fit test.${previous} ` +
      `[${rule.id}]`];
  }
  return [`After your natural 2${evidence.overcallSuit} overcall, advancer offered ` +
    `${evidence.advance} as an independently playable, nonforcing suit. ` +
    `This is not a DONT relay or forcing correction. With opener Passed, you may Pass ` +
    `even without cards in advancer's suit.${previous} [${rule.id}]`];
}

///
//// Natural suit overcaller rebids after uncontested advances
///

/// Interpret the choice made by the evaluator, including the requirement that actually
/// distinguishes an ordinary rebid from an invitation, game, or a forced reply.
/// A supported forced reply after an advance explains why overcaller cannot Pass.
/// Use the current qualifying rule and its advance kind, not a general auction
/// force scan that might belong to the opposing partnership.
export function getOvercallerForcingAdvancePassFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  for (const selected of getApplicableCandidateCalls(result)) {
    const id = selected.rule.id;
    const natural = selected.callEvidence?.naturalSuitOvercallerRebid;
    const contested = selected.callEvidence?.contestedSuitOvercallerRebid;
    const weakTwo = selected.callEvidence?.weakTwoDefenseRebid;
    const doubler = selected.callEvidence?.takeoutDoublerRebid;
    let obligation: string | null = null;
    if (natural?.advanceKind === 'supportCuebid' ||
        contested?.advanceKind === 'supportCuebid' ||
        weakTwo?.advanceKind === 'cuebid' || doubler?.advanceKind === 'cuebid') {
      obligation = `Advancer's cuebid is artificial and forcing; it does not ` +
        `offer to play in the opponents' suit.`;
    } else if (natural?.advanceKind === 'forcingNewSuit' ||
               contested?.advanceKind === 'forcingNewSuit' ||
               weakTwo?.advanceKind === 'forcingNewSuit' ||
               // The jump-overcall replies do not record advanceKind evidence.  This
               // prefix identifies the forcing new-suit replies, not all jump-overcall rebids.
               id.startsWith('overcaller-rebid-jump-new-suit-')) {
      obligation = `Advancer's natural new suit is forcing for one round.`;
    } else if (contested?.advanceKind === 'responsiveDouble' ||
               doubler?.advanceKind === 'responsiveDouble') {
      obligation = `Advancer's responsive Double asks for a takeout description, ` +
        `not a penalty Pass.`;
    }
    if (obligation !== null) {
      return [`${obligation} ${selected.call} is an available descriptive reply; ` +
        `Pass does not answer partner's request [${id}].`];
    }
  }
  return [];
}

/// Sandwich rebids use the recorded requirements and advance meaning, not a direct
/// new-suit force or a strong shape-breaking takeout Double.
function getSandwichOvercallerRebidLines (result: BidEvalResult, rule: BidRule): string[] {
  const { candidate } = findCallDiagnostic(result, rule.id);
  const e = candidate?.callEvidence?.sandwichOvercallerRebid;
  if (candidate?.ruleApplies !== true || e === undefined) return [];
  const id = `[${rule.id}]`;
  const fit = minorRequirement(candidate, 'guaranteedFit');
  const fitText = fit === undefined ? '' : ` Partner promises at least ${fit.partnerMinimum} cards in the suit; ` +
    `your ${fit.ownLength} guarantee at least ${fit.combinedMinimum} combined trumps.`;
  switch (e.treatment) {
    case 'competeMajor': return [`With ${e.shortagePoints} total points with shortage, ${result.normalizedCall} competes rather than invites.${fitText} ${id}`];
    case 'inviteMajor': return [`Your ${e.hcp} HCP qualify for a voluntary invitation after partner’s undisturbed major raise.${fitText} ${id}`];
    case 'gameMajor': return [`Your ${e.hcp} HCP and long major qualify for game after partner’s nonforcing support.${fitText} ${id}`];
    case 'supportNewSuit': return [`Your ${e.hcp} HCP provide extra strength for an economical raise.${fitText} Partner’s new suit was nonforcing ${id}.`];
    case 'repeatOwnSuit': return [`With ${e.hcp} HCP, concentrated honors in your six-card or longer overcall suit, and fewer than three cards in partner’s suit, you can repeat your own suit economically. Partner’s new suit was nonforcing ${id}.`];
    case 'inviteNt': return [`Your ${e.hcp} HCP opposite partner’s balanced 8–11 HCP and the selected partnership suit protection qualify for a natural invitation ${id}.`];
    case 'pass': {
      const strength = e.passValuation === 'shortage' ? `${e.shortagePoints} total points with shortage` : `${e.hcp} HCP`;
      let why: string;
      switch (e.advanceKind) {
        case 'minimumTakeout': why = 'Partner’s economical compulsory response may contain zero HCP, even when it costs three of a suit.'; break;
        case 'jumpTakeout': why = 'Partner’s single-jump advance invited game and promised additional values; you decline the invitation.'; break;
        case 'freeTakeout': why = 'Partner was no longer obliged to bid; the free advance is constructive and nonforcing.'; break;
        case 'newSuit': why = 'Partner’s independent natural new suit is nonforcing, even at the two level.'; break;
        case 'oneNt': why = 'Partner’s natural 1NT shows balanced constructive values and stoppers, not a force.'; break;
        case 'threeNt': why = 'Partner has placed a natural notrump game.'; break;
        case 'raise': why = 'Partner’s economical raise is nonforcing, not an invitation.'; break;
        default: why = 'Partner actually Passed; no additional strength or fit was promised.'; break;
      }
      const choice = e.advance === 'Pass' || e.responderRebid !== 'Pass' ? 'you can defend the opposing contract' : 'you can accept partner’s proposed contract';
      return [`${why} With ${strength} and no selected constructive continuation, ${choice} ${id}.`];
    }
  }
  return [];
}

function getSandwichOvercallerRebidFailureLines (result: BidEvalResult): string[] {
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    const e = candidate?.callEvidence?.sandwichOvercallerRebid;
    if (candidate === undefined || candidate.ruleApplies || e === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    const fit = minorRequirement(candidate, 'guaranteedFit');
    if (fit !== undefined && !fit.passed) return [`Your ${fit.ownLength} cards and partner’s public minimum guarantee only ${fit.combinedMinimum} trumps. BiddyBop uses a known ${fit.required}-card fit for this treatment; distribution, working honors, vulnerability and the auction can justify a different choice ${id}.`];
    const failed = candidate.callEvidence?.requirements?.find((item) => !item.passed);
    if (failed?.kind === 'hcp' || failed?.kind === 'totalPoints') {
      const valuation = failed.kind === 'totalPoints' ? failed.valuation : undefined;
      return [`BiddyBop uses ${strengthRange(failed, valuation)} for this selected treatment; you have ${strengthValue(failed, valuation)}. Borderline competitive decisions depend on hand and auction judgment ${id}.`];
    }
    if (failed?.kind === 'suitLength') return [`This selected treatment requires ${failed.max === undefined ? `at least ${failed.min}` : `at most ${failed.max}`} cards in ${suitPlural(`1${failed.suit}` as Call)}; you have ${failed.actual}. Suit length and playing strength require judgment ${id}.`];
    if (failed?.kind === 'goodSuitQuality') return [`BiddyBop requires concentrated honors (${PREEMPT_SUIT_QUALITY}) for this independent repeat. Experienced players also judge suit texture and playing strength ${id}.`];
    if (result.normalizedCall === 'Pass' && getApplicableCandidateCalls(result).some(({ call }) => call !== 'Pass')) {
      return [`A constructive continuation qualifies instead of fallback Pass. A cautious Pass may still be reasonable in competitive bridge ${id}.`];
    }
  }
  return [];
}

/// Explain the selected rebid after a natural suit overcall from its evaluated
/// strength, suit-length, support, and stopper evidence; do not reselect a call.
export function getNaturalSuitOvercallerRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const decision = candidate.callEvidence?.naturalSuitOvercallerRebid;
  if (decision === undefined) return [];
  const { treatment, advanceKind, hcp, overcallSuit, overcallLevel, overcallLength,
          advanceSuit, support, openingSuit, secondSuit, secondSuitLength,
          minHcp, maxHcp } = decision;
  const own = suitPlural(`1${overcallSuit}` as Call);
  const partners = advanceSuit === null ? '' : suitPlural(`1${advanceSuit}` as Call);
  const opening = suitPlural(`1${openingSuit}` as Call);
  const strength = naturalSuitRebidStrengthText(minHcp, maxHcp);
  const id = `[${rule.id}]`;
  switch (treatment) {
    case 'raise-pass':
      return [advanceKind === 'weakJumpRaise'
        ? `Advancer's jump raise is preemptive, not an invitation. With ${hcp} HCP, ` +
          `you do not have the extra strength to overrule this signoff (${strength}). ` +
          `Pass is supported ${id}.`
        : `Advancer's simple raise shows a fit and is nonforcing. With ${hcp} HCP ` +
          `and ${overcallLength} ${own}, ${strength === '' ?
            'Pass accepts the minor-suit raise without promising another bid' :
            `you are within the ${strength} range for Pass`}. ` +
          `${overcallSuit === 'H' || overcallSuit === 'S' ?
            overcallLevel === 1 ?
              'A game invitation needs 14–15 HCP; direct game also needs six trumps and 16+ HCP.' :
              'Further bidding after this two-level overcall may need additional game judgment.' :
            'Further game exploration needs judgment beyond this minor-suit treatment.'} ${id}`];
    case 'raise-invite':
      return [`Advancer's simple raise shows a fit but does not force another call. ` +
        `Your ${hcp} HCP and ${overcallLength} ${own} meet the ${strength} invitation ` +
        `and five-card requirement. ${candidate.call} asks partner to judge game; ` +
        `the selected direct game needs 16+ HCP and six trumps ${id}.`];
    case 'raise-game':
      return [`Advancer has raised your overcall, establishing a trump fit. With ${hcp} HCP ` +
        `and ${overcallLength} ${own}, you meet the ${minHcp}+ HCP and six-card requirements ` +
        `for direct major-suit game rather than inviting ${id}.`];
    case 'cue-return':
      return [`Advancer's artificial cuebid of opener's ${opening} shows strong support ` +
        `and forces one reply, but not game. With ${hcp} HCP and ${overcallLength} ${own}, ` +
        `the economical return to your suit ${strength === '' ?
          'is a natural description of the selected minor-suit treatment' :
          `shows the ${strength} minimum range`}. ` +
        `It answers the force; partner can still bid again ${id}.`];
    case 'cue-invite':
      return [`Advancer's support cuebid is forcing for one round, not to game. ` +
        `With ${hcp} HCP, you meet the ${strength} extra-strength range for a ` +
        `jump invitation in ${own}; partner decides whether to continue to game ${id}.`];
    case 'cue-game':
      return [`Advancer's cuebid promises support and requires a reply. Your ${hcp} HCP ` +
        `and ${overcallLength} ${own} meet the ${minHcp}+ HCP and five-card requirements ` +
        `for accepting the strong support cuebid at major-suit game ${id}.`];
    case 'new-pass':
      return [`Advancer's one-level new suit is natural and nonforcing, promising at least ` +
        `five cards. With ${hcp} HCP (${strength}), you may Pass instead of describing ` +
        `extra strength. A raise under this treatment needs three-card support and 13+ HCP; ` +
        `a six-card repeat needs 14+ HCP ${id}.`];
    case 'new-support':
      return [`Partner's new suit promises at least five ${partners}. Your ${support}-card ` +
        `support establishes an eight-card or longer fit. ${advanceKind === 'forcingNewSuit' ?
          `This raise satisfies the one-round force; ${hcp} HCP is not a separate ` +
          'minimum for that reply' :
          `Your ${hcp} HCP meet the ${strength} requirement to raise a nonforcing advance`}. ${id}`];
    case 'new-repeat':
      return [`You have ${overcallLength} ${own} but only ${support} ${partners} for ` +
        `advancer's new suit. Repeating your six-card overcall ` +
        `${advanceKind === 'forcingNewSuit' ?
          'satisfies the one-round force without claiming a fit for partner' :
          `shows the extra ${strength} needed after a nonforcing new suit`} ${id}.`];
    case 'new-nt':
      return [`Partner's new suit forces one reply. You have ${hcp} HCP (${strength}), ` +
        `balanced or semi-balanced shape, fewer than six ${own}, no three-card fit ` +
        `for partner, and a stopper in opener's ${opening}. ` +
        `${candidate.call} describes that hand in notrump rather than repeating your ` +
        `suit or promising support ${id}.`];
    case 'new-second-suit':
      return [`After partner's forcing new suit, you have ${hcp} HCP (${strength}), ` +
        `only ${support} cards in partner's suit, and fewer than six ${own}. ` +
        `Your ${secondSuitLength} ${secondSuit === null ? 'cards in a second suit' :
          suitPlural(`1${secondSuit}` as Call)} meet the five-card requirement to ` +
        `show a second natural suit rather than promise a fit or repeat your overcall ${id}.`];
    case 'nt-pass':
      return [advanceKind === 'threeNt'
        ? `Advancer's 3NT is a natural game signoff, not an invitation. Pass leaves that ` +
          `contract in place ${id}.`
        : `Advancer's natural ${advanceKind === 'oneNt' ? '1NT' : '2NT'} is nonforcing${
          advanceKind === 'twoNt' ? ' and invitational' : ''}. With ${hcp} HCP, ` +
          `you are within the ${strength} range for declining further bidding. ` +
          `${advanceKind === 'oneNt' ?
            '15–16 HCP is the 2NT invitation range; 17+ HCP is the game threshold, with suitable partnership protection also required.' :
            `More strength is needed to accept the 2NT invitation${
              overcallLevel === 1 ? ' (14+ HCP)' : ' (15+ HCP)'}.`} ${id}`];
    case 'nt-invite':
      return [`Advancer's natural 1NT shows 8–11 HCP and is nonforcing. ` +
        `Your ${hcp} HCP meet the ${strength} range to invite with 2NT, ` +
        `with the selected partnership protection; Pass is the minimum treatment through 14 HCP, and game needs 17+ HCP and protection. ` +
        `Partner may decline ${id}.`];
    case 'nt-game':
      return [`Advancer's natural ${advanceKind === 'oneNt' ? '1NT' : '2NT'} ` +
        `${advanceKind === 'twoNt' ? 'invites game' : 'is nonforcing'}. ` +
        `With ${hcp} HCP and the selected partnership protection, you meet the requirements for 3NT, ` +
        `rather than stopping below game ${id}.`];
  }
}

/// Spell out an evaluator-recorded strength range; do not infer qualifications from
/// the selected bid or reconstruct the bidding decision in the explanation layer.
function naturalSuitRebidStrengthText(min: number | undefined, max: number | undefined): string {
  if (min !== undefined && max !== undefined) return `${min}–${max} HCP`;
  if (min !== undefined) return `${min}+ HCP`;
  if (max !== undefined) return `at most ${max} HCP`;
  return '';
}

/// A rejected alternative should name the requirement that actually failed. Never
/// treat an unmodeled bid as incorrect just because no matching rule supplied evidence.
export function getNaturalSuitOvercallerRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  // When an eligible forced reply is available, the specific continuation teaches
  // the same obligation better than the generic failed-Pass rule.
  if (result.normalizedCall === 'Pass' &&
      getOvercallerForcingAdvancePassFailureLines(result).length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const decision = candidate.callEvidence?.naturalSuitOvercallerRebid;
    if (decision?.rejection === undefined) continue;
    const { rejection, treatment, advanceKind, hcp, overcallSuit, overcallLength,
            advanceSuit, support, secondSuit, secondSuitLength, minHcp, maxHcp,
            minOvercallLength, minSupport, minSecondSuitLength, openingSuit } = decision;
    const own = suitPlural(`1${overcallSuit}` as Call);
    const partners = advanceSuit === null ? '' : suitPlural(`1${advanceSuit}` as Call);
    const strength = naturalSuitRebidStrengthText(minHcp, maxHcp);
    let explanation: string;
    switch (rejection) {
      case 'strength':
        explanation = `${result.normalizedCall} under the selected ${treatment} treatment ` +
          `requires ${strength}; you have ${hcp} HCP.`;
        if ((treatment === 'raise-invite' || treatment === 'cue-invite') &&
            maxHcp !== undefined && hcp > maxHcp) {
          explanation += ` This is too strong for the invitation, but direct game ` +
            `still requires 16+ HCP and six ${own}.`;
        } else if (treatment === 'new-nt' && result.normalizedCall === '2NT' &&
                   maxHcp !== undefined && hcp > maxHcp) {
          explanation += ' The higher 3NT treatment needs 16+ HCP, suitable shape, ' +
            'a stopper in opener’s suit, and no better described fit.';
        }
        break;
      case 'support':
        explanation = `Raising partner's ${partners} requires at least ${minSupport} cards; ` +
          `you have ${support}.`;
        break;
      case 'overcallLength':
        explanation = `${result.normalizedCall} here requires at least ` +
          `${minOvercallLength} ${own}; you have ${overcallLength}.`;
        break;
      case 'preferSupport':
        explanation = `You have ${support} ${partners} for partner's five-card new suit. ` +
          `The selected treatment supports that known fit before ${
            treatment === 'new-repeat' ? 'repeating the overcall' :
            treatment === 'new-nt' ? 'rebidding notrump' : 'showing a second suit'}.`;
        break;
      case 'preferRepeat':
        explanation = `You have ${overcallLength} ${own}. The selected treatment ` +
          `repeats the six-card overcall before describing ${
            treatment === 'new-nt' ? 'a notrump hand' : 'another suit'}.`;
        break;
      case 'balanced':
        explanation = 'This natural notrump rebid requires a balanced or semi-balanced hand.';
        break;
      case 'stopper':
        explanation = `This natural notrump rebid needs a stopper in opener's ` +
          `${suitPlural(`1${openingSuit}` as Call)}.`;
        break;
      case 'secondSuitLength':
        explanation = `Showing ${secondSuit === null ? 'a second suit' :
          suitPlural(`1${secondSuit}` as Call)} requires ${minSecondSuitLength} cards; ` +
          `you have ${secondSuitLength}.`;
        break;
      case 'forcingPass':
        explanation = `${advanceKind === 'supportCuebid' ?
          "Partner's support cuebid" : "Partner's new suit"} is forcing for one round. ` +
          'Pass cannot satisfy that obligation, even if the app has no suitable natural rebid to recommend.';
        break;
    }
    return [`${explanation} [${diagnostic.rule.id}]`];
  }
  return [];
}


///
//// Opener's first rebid after responder's 1NT over a one-level suit opening
///

/// Explain the selected hand description, and important nearby choices, from evaluated facts.
/// A second qualifying rebid is still a legitimate description, not a mistake in the exercise.
export function getOpenerOneNtRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isOpenerOneNtRebidRule(rule)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const facts = candidate.callEvidence?.openerOneNtRebid;
  if (facts === undefined) return [];
  const { hcp, totalPoints, lengthPoints, openingLength, rebidLength,
          openingSuit, rebidSuit, balanced,
          previouslyPassed, forcingOneNt } = facts;
  const own = suitPlural(`1${openingSuit}` as Call);
  const second = rebidSuit === null ? '' : suitPlural(`1${rebidSuit}` as Call);
  const selected = candidate.call;
  const sameSuit = rebidSuit === openingSuit;
  const secondSuit = rebidSuit !== null && !sameSuit;
  const fallback = diagnostic?.callEvidence?.openerOneNtFallback;
  const id = `[${rule.id}]`;
  const requirements = candidate.callEvidence?.requirements ?? [];
  const hcpCheck = requirements.find((item) => item.kind === 'hcp');
  const totalCheck = requirements.find((item) => item.kind === 'totalPoints' && item.passed);
  const totalRange = totalCheck?.kind === 'totalPoints' &&
    totalCheck.min !== undefined && totalCheck.max !== undefined ?
    `${totalCheck.min}–${totalCheck.max}` : null;
  const totalRequirement = totalRange === null ? 'the required strength range' :
    `the ${totalRange}-point range`;
  const pointsExplanation = `${totalPoints} total points with length (${hcp} HCP` +
    (lengthPoints > 0 ?
      ` + ${lengthPoints} length point${lengthPoints === 1 ? '' : 's'}` : '') + ')';
  const levelComparison = `An ordinary two-level repeat needs 12–16 points and six ${own}; ` +
    'the jump to three needs 17–18 points and six.';
  const supportedOthers = result.ruleDiagnostics.flatMap((item) => item.candidates)
    .filter((other) => other.ruleApplies && other.call !== selected &&
      isOpenerOneNtRebidRule(other.rule));
  const otherDescription = supportedOthers.length === 0 ? '' :
    ` Other qualifying descriptions include ${[...new Set(supportedOthers.map((item) => item.call))]
      .slice(0, 3).join(', ')}; the app does not treat this as the only sound rebid.`;

  if (selected === 'Pass' && (openingSuit === 'C' || openingSuit === 'D')) {
    return [`Responder's 1NT over a minor is nonforcing. With ${pointsExplanation} and ` +
      `${balanced ? 'balanced' : 'semi-balanced'} shape, you meet ${totalRequirement} ` +
      `for leaving partner in 1NT. A stronger 18–19 HCP balanced hand can invite ` +
      `with 2NT; a six-card minor may be rebid rather than passed.${otherDescription} ${id}`];
  }
  if (selected === 'Pass') {
    return [`${previouslyPassed ? 'Responder previously Passed, so 1NT is nonforcing even ' +
      'under the forcing-1NT agreement.' : 'The selected 1NT response is nonforcing.'} ` +
      `Your ${hcp} HCP and balanced minimum shape satisfy the conservative 12–13 HCP ` +
      `Pass treatment. With a six-card major you could describe your long suit; ` +
      `under an unpassed forcing-1NT agreement Pass would not be permitted.${otherDescription} ${id}`];
  }
  if (sameSuit && selected[0] === '2') {
    return [`Your ${openingLength} ${own} and ${pointsExplanation} meet the six-card ` +
      `requirement and ${totalRequirement} for an economical ${selected} rebid. ` +
      `You are describing extra suit length without the strength promised by a jump rebid. ` +
      `${forcingOneNt ? 'This also satisfies responder’s one-round forcing 1NT.' :
        'Responder may Pass this nonforcing rebid.'}${otherDescription} ${id}`];
  }
  // A manufactured minor is not an ordinary lower-ranking second suit.
  if (fallback !== undefined) {
    return [`Responder's unpassed 1NT over a major is forcing under the selected agreement, ` +
      `so you cannot Pass. With ${hcp} HCP and ${openingLength} ${own}, no ordinary ` +
      `six-card repeat, economical four-card second suit, strength-qualified reverse, ` +
      `or 18–19 HCP natural 2NT qualifies for your hand. ` +
      `${selected} is ${fallback === 'two-card-club' ?
        'the rare educational fallback on only two clubs because neither minor has three' :
        `a manufactured ${rebidLength}-card minor fallback`}. ` +
      `It fulfills the force but does not promise a normal four-card minor or a known fit; ` +
      `responder must account for this possibility.${otherDescription} ${id}`];
  }
  if (secondSuit && selected[0] === '2' &&
      STRAIN_ORDER.indexOf(rebidSuit) < STRAIN_ORDER.indexOf(openingSuit)) {
    return [`With ${openingLength} ${own}, ${rebidLength} ${second}, and ${pointsExplanation}, ` +
      `you meet ${totalRequirement} to show an economical second suit. ` +
      `Because ${selected} is lower-ranking than your opening suit, partner can return ` +
      `to ${own} at the two level; this is not a reverse.${otherDescription} ${id}`];
  }
  if (secondSuit && selected[0] === '2' &&
      STRAIN_ORDER.indexOf(rebidSuit) > STRAIN_ORDER.indexOf(openingSuit)) {
    return [`Your ${openingLength} ${own} and ${rebidLength} ${second} satisfy the ` +
      `five-card opening-suit and four-card new-suit requirements. With ${pointsExplanation}, ` +
      `you meet ${totalRequirement} for a reverse. ` +
      `After ${selected}, responder must bid at the three level to give a simple ` +
      `preference back to ${own}; the rebid therefore promises extra strength and ` +
      `forces another call.${otherDescription} ${id}`];
  }
  if (sameSuit && selected[0] === '3') {
    return [`With ${openingLength} ${own} and ${pointsExplanation}, ${selected} is the ` +
      `${totalRange === null ? 'medium-strength' : `${totalRange}-point`} invitational jump repeat. ` +
      `${levelComparison} ` +
      `It describes a stronger long-suit hand, not a natural notrump rebid, which uses ` +
      `HCP and balanced shape.${otherDescription} ${id}`];
  }
  if (selected === '2NT') {
    return [`Your ${hcp} HCP meet the ${hcpCheck?.kind === 'hcp' ?
      `${hcpCheck.min}–${hcpCheck.max}` : '18–19'} HCP natural 2NT invitation. ` +
      `Your hand is ${balanced ? 'balanced' : 'semi-balanced'}; unlike a jump repeat ` +
      `of ${own}, this rebid uses HCP, not length points. Partner may Pass or bid game ` +
      `according to their strength. This invitation does not establish protection in every suit.${otherDescription} ${id}`];
  }
  if (secondSuit && selected[0] === '3' &&
      STRAIN_ORDER.indexOf(rebidSuit) < STRAIN_ORDER.indexOf(openingSuit)) {
    return [`You have ${openingLength} ${own}, ${rebidLength} ${second}, and ` +
      `${pointsExplanation}. The jump shift ${selected} requires ${totalRequirement} ` +
      `and at least four cards in the second suit. It goes beyond an ` +
      `economical description and establishes a forcing continuation.${otherDescription} ${id}`];
  }
  if (selected === '3NT') {
    return getOpenerNaturalOneNtGameLines(candidate);
  }
  if (sameSuit && rule.callCategory?.includes('signoff') === true) {
    return [`Your ${openingLength} ${own} and ${pointsExplanation} meet the ` +
      `seven-card requirement and ${totalRequirement} for ${selected}. This bids game ` +
      `directly on the long opening suit instead of merely inviting with a ` +
      `three-level jump repeat.${otherDescription} ${id}`];
  }
  return [];
}

/// Explain a weak-two opener's answer to responder's forcing 2NT inquiry using evidence
/// from the rule that qualified that actual rebid, not a new interpretation of the hand.
export function getOpenerWeakTwoInquiryRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const candidate = result.ruleDiagnostics.find((item) => item.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  const facts = candidate?.callEvidence?.weakTwoInquiryRebid;
  if (candidate === undefined || facts === undefined) return [];
  const { hcp, openingSuit, openingLength } = facts;
  const own = suitPlural(`1${openingSuit}` as Call);
  const id = `[${rule.id}]`;
  if (candidate.call === `3${openingSuit}`) {
    if (facts.minimum) {
      return [`Your ${hcp} HCP are in the 5–8 HCP minimum range. ${candidate.call} repeats ` +
        `your ${openingLength} ${own} after responder's forcing 2NT inquiry ${id}.`];
    }
    if (facts.maximum && !facts.hasSideFeature && !facts.solidOpeningSuit) {
      return [`Your ${hcp} HCP are in the 9–11 HCP maximum range, but you have neither ` +
        `a side ace or king nor AKQJ in your ${own}. ${candidate.call} therefore repeats ` +
        `your opening suit as the fallback reply ${id}.`];
    }
    return [];
  }
  if (candidate.call !== '3NT') {
    if (!facts.maximum || facts.featureSuit === null || facts.featureHonor === null) return [];
    const feature = facts.featureHonor === 'A' ? 'ace' : 'king';
    const shown = suitPlural(`1${facts.featureSuit}` as Call);
    return [`Your ${hcp} HCP are in the 9–11 HCP maximum range. The ${feature} of ` +
      `${shown} allows ${candidate.call} to show your cheapest available side feature; ` +
      `this does not promise natural length in ${shown} ${id}.`];
  }
  if (!facts.maximum || !facts.solidOpeningSuit) return [];
  return [`Your ${hcp} HCP are in the 9–11 HCP maximum range, and your ` +
    `${openingLength} ${own} contain AKQJ. ${candidate.call} describes this solid ` +
    `opening suit without promising a balanced hand ${id}.`];
}

/// When a weak-two opener repeats the suit instead of an actually qualifying maximum-hand
/// feature or solid-suit reply, identify that supported alternative without rechecking the hand.
export function getOpenerWeakTwoInquiryRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const alternative = getApplicableCandidateCalls(result).find((candidate) =>
    candidate.callEvidence?.weakTwoInquiryRebid !== undefined &&
    candidate.call !== `3${candidate.callEvidence.weakTwoInquiryRebid.openingSuit}`);
  const facts = alternative?.callEvidence?.weakTwoInquiryRebid;
  if (alternative === undefined || facts === undefined ||
      result.normalizedCall !== `3${facts.openingSuit}`) return [];
  const own = suitPlural(`1${facts.openingSuit}` as Call);
  const id = `[${alternative.rule.id}]`;
  if (alternative.call !== '3NT') {
    if (facts.featureSuit === null || facts.featureHonor === null) return [];
    const feature = facts.featureHonor === 'A' ? 'ace' : 'king';
    const shown = suitPlural(`1${facts.featureSuit}` as Call);
    return [`With ${facts.hcp} HCP and the ${feature} of ${shown}, your hand qualifies ` +
      `for the ${alternative.call} side-feature reply. Repeating ${own} is the reply for a ` +
      `minimum hand, or a maximum lacking both a side feature and a solid opening suit ${id}.`];
  }
  if (!facts.solidOpeningSuit) return [];
  return [`With ${facts.hcp} HCP and AKQJ in your ${own}, your hand qualifies for ` +
    `the special ${alternative.call} solid-suit reply. Repeating ${own} is reserved ` +
    `for a minimum hand or a maximum without another descriptive reply ${id}.`];
}

/// Give only failed checks of the particular attempted rebid. Missing a refiner-generated
/// candidate is not proof that a student's judgment call is wrong.
/// A forcing waiting response, weak-two inquiry, or natural new-suit response
/// obliges opener to describe the hand. Only a qualifying current rebid can
/// establish this duty; nonforcing raises and scope boundaries do not.
export function getOpenerForcingRebidPassFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  const selected = getApplicableCandidateCalls(result).find((candidate) =>
    isStrongTwoCRebidRule(candidate.rule) ||
    candidate.callEvidence?.weakTwoInquiryRebid !== undefined ||
    isPreemptNewSuitRebidRule(candidate.rule));
  if (selected === undefined) return [];
  const id = `[${selected.rule.id}]`;
  if (isStrongTwoCRebidRule(selected.rule) && !isStrongTwoCWaitingRebidRule(selected.rule)) {
    return [`Responder's positive response to your strong 2C opening has established a ` +
      `game force. Pass is not a signoff; ${selected.call} is supported by this hand ${id}.`];
  }
  if (isStrongTwoCWaitingRebidRule(selected.rule)) {
    return [`Responder's 2D is a waiting response to your strong 2C opening, not a ` +
      `diamond signoff. You must continue; ${selected.call} describes your hand ${id}.`];
  }
  if (selected.callEvidence?.weakTwoInquiryRebid !== undefined) {
    return [`Responder's 2NT is a forcing inquiry after your weak two. ` +
      `You must answer; ${selected.call} is supported by this hand ${id}.`];
  }
  return [`Responder's natural new suit after your preempt forces one reply. ` +
    `${selected.call} describes your fit or returns economically to your opening suit; ` +
    `Pass does not satisfy the force ${id}.`];
}

/// Only the executable strong 2C waiting and positive-response families, not scope boundaries.
function isStrongTwoCRebidRule (rule: BidRule): boolean {
  return isStrongTwoCWaitingRebidRule(rule) ||
    (rule.kind === 'openerRebid' && rule.auctionContext?.stage === 'openerRebid' &&
     rule.auctionContext.openerCalls?.length === 1 && rule.auctionContext.openerCalls[0] === '2C');
}

function isStrongTwoCWaitingRebidRule (rule: BidRule): boolean {
  const auction = rule.auctionContext?.auction;
  return rule.kind === 'openerRebid' && rule.auctionContext?.stage === 'openerRebid' &&
    auction?.length === 2 && auction[0] === '2C' && auction[1] === '2D';
}

/// Positive support rules alone constrain the response to a new suit at the given level.
function isStrongTwoCPositiveSupportRule (rule: BidRule, level: 2 | 3): boolean {
  const response = rule.auctionContext?.responderCall;
  return isStrongTwoCRebidRule(rule) && response?.kind === 'newSuit' && response.level === level;
}

function isPreemptNewSuitRebidRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.responderCall?.kind === 'newSuit' && context.openerCalls !== undefined &&
    context.openerCalls.length > 0 && context.openerCalls.every((call) =>
      call === '2D' || call === '2H' || call === '2S' ||
      call === '3C' || call === '3D' || call === '3H' || call === '3S');
}

/// Diagnose unsupported opener rebids while respecting whether responder's
/// earlier 1NT was forcing or nonforcing under the selected agreement.
export function getOpenerOneNtRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  // A genuine one-round force rules out Pass even though the agreement suppresses
  // the ordinary nonforcing Pass candidate before its hand tests.
  if (result.normalizedCall === 'Pass') {
    const forcing = result.ruleDiagnostics.flatMap((item) => item.candidates)
      .find((item) => item.callEvidence?.openerOneNtRebid?.forcingOneNt === true);
    if (forcing !== undefined) {
      return ['Responder’s unpassed 1NT response is forcing under the selected agreement. ' +
        'Pass cannot satisfy that obligation; if no natural rebid fits, opener may need ' +
        'the selected manufactured minor fallback.'];
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    if (!isOpenerOneNtRebidRule(diagnostic.rule)) continue;
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const facts = candidate.callEvidence?.openerOneNtRebid;
    if (facts === undefined) continue;
    // Choose the requirement this rebid explanation can actually teach. A failed
    // unrelated shape property must not displace the tested rebid-shape requirement.
    const checks = candidate.callEvidence?.requirements ?? [];
    const failed = checks.find((item) => item.kind === 'hcp' && !item.passed) ??
      checks.find((item) => item.kind === 'totalPoints' && !item.passed) ??
      checks.find((item) => item.kind === 'suitLength' && !item.passed) ??
      checks.find((item) => item.kind === 'rebidShape' && !item.passed) ??
      checks.find((item) => item.kind === 'responderPreviouslyPassed' && !item.passed);
    if (failed === undefined) continue;
    let text: string;
    switch (failed.kind) {
      case 'hcp':
      case 'totalPoints': {
        const measure = failed.kind === 'hcp' ? 'HCP' : 'total points';
        const direction = failed.min !== undefined && failed.actual < failed.min ?
          'too few' : 'too many';
        const required = failed.min !== undefined && failed.max !== undefined ?
          `${failed.min}–${failed.max}` : failed.min !== undefined ?
          `at least ${failed.min}` : `at most ${failed.max}`;
        text = `${result.normalizedCall} requires ${required} ${measure}; you have ` +
          `${failed.actual}, ${direction} for this particular treatment.`;
        if (failed.kind === 'totalPoints') {
          text += ` That valuation includes ${facts.lengthPoints} length ` +
            `point${facts.lengthPoints === 1 ? '' : 's'} in addition to HCP.`;
        }
        break;
      }
      case 'suitLength': {
        const suit = failed.suit === undefined ? '' : suitPlural(`1${failed.suit}` as Call);
        const threshold = failed.min ?? failed.exact;
        text = `${result.normalizedCall} requires at least ${threshold} ${suit}; ` +
          `this hand has ${failed.actual}.`;
        break;
      }
      case 'rebidShape':
        text = failed.shape === 'balanced' ?
          'This rebid requires a strictly balanced hand.' :
          failed.shape === 'semiBalancedOnly' ?
          'This 3NT treatment requires semi-balanced shape, but not strictly balanced shape.' :
          'This natural notrump rebid requires balanced or semi-balanced shape.';
        break;
      case 'responderPreviouslyPassed':
        text = 'This special Pass treatment requires that responder previously Passed; ' +
          'otherwise 1NT remains forcing under this agreement.';
        break;
      default:
        continue;
    }
    return [`${text} [${diagnostic.rule.id}]`];
  }
  return [];
}


/// Recognize ordinary one-level suit opener rebids after responder's natural 1NT.  Some of
/// these rules also apply after sandwich interference.  The distinct competitive treatments
/// share openerOneNtRebid evidence but declare sandwichResponseKind instead of this response
/// context; they have their own explanations and must not enter the ordinary comparison list.
function isOpenerOneNtRebidRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && (context.openerStrain === 'minor' || context.openerStrain === 'major') &&
    context.responderCall?.kind === 'notrump' && context.responderCall.level === 1 &&
    context.sandwichResponseKind === undefined;
}


///
//// Opener's first rebid after a forcing one-level new-suit response
///

/// Describe why this particular rebid fits the hand, distinguishing normal descriptions,
/// stronger invitations, and game-forcing treatments. Do not choose among other valid calls.
export function getOpenerOneLevelNewSuitRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isOpenerOneLevelNewSuitRule(rule)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const facts = candidate.callEvidence?.openerOneLevelNewSuitRebid;
  if (facts === undefined) return [];
  if (facts.sandwichCall !== undefined) return getOpenerSandwichRebidLines(result, candidate, facts);
  const { openingSuit, responseSuit, openingLength, responseSupport, rebidSuit, rebidLength,
          hcp, lengthPoints, shortagePoints } = facts;
  const own = suitPlural(`1${openingSuit}` as Call);
  const partner = suitPlural(`1${responseSuit}` as Call);
  const other = rebidSuit === null ? '' : suitPlural(`1${rebidSuit}` as Call);
  const id = rule.id;
  const call = candidate.call;
  const categories = rule.callCategory ?? [];
  const raise = rebidSuit === responseSuit;
  const repeat = rebidSuit === openingSuit;
  const secondSuit = rebidSuit !== null && !raise && !repeat;
  const fallback = diagnostic?.callEvidence?.openerFiveCardMinorFallback;
  const points = candidate.callEvidence?.requirements?.find((item) =>
    item.kind === 'totalPoints');
  const valuation = points?.kind === 'totalPoints' ?
    (points.valuation === 'shortage' ?
      `${points.actual} total points with shortage (${hcp} HCP + ${shortagePoints} ` +
      `shortage point${shortagePoints === 1 ? '' : 's'})` :
      `${points.actual} total points with length (${hcp} HCP + ${lengthPoints} ` +
      `length point${lengthPoints === 1 ? '' : 's'})`) :
    `${hcp} HCP`;
  const forcing = `Responder's one-level new suit is forcing for one round, so opener must bid again.`;
  let explanation: string;
  if (fallback !== undefined) {
    if (fallback !== 'eligible') return [];
    explanation = `This is the rare five-card minor fallback: your ${openingLength} ${own} would ` +
      `normally be too short for a simple repeat, which promises six. The one-round force ` +
      `cannot be Passed, and you have no suitable four-card support, economical second ` +
      `suit, or suitable natural 1NT rebid. Responder needs three ${own} to guarantee an ` +
      `eight-card fit here. The app includes this unusual fallback for educational value; ` +
      `real-life judgment remains important.`;
  } else if (call === '1NT') {
    explanation = `Your balanced ${hcp}-HCP hand qualifies for natural 1NT (12–14 HCP). ` +
      `With only ${responseSupport} ${partner}, you lack the usual four-card raise. ` +
      (openingSuit === 'C' || openingSuit === 'D' ?
        `You also have no four-card second suit available at the one level; ` +
        `such a suit should normally be shown before 1NT.` :
        `This describes your minimum without suggesting four-card spade support.`);
  } else if (call === '2NT') {
    explanation = `Your ${hcp} HCP and balanced shape meet the 18–19 HCP natural 2NT rebid. ` +
      `You have ${responseSupport} ${partner}, fewer than the four needed for the normal ` +
      `raise. Unlike a six-card jump repeat or support raise, this rebid is judged by HCP, ` +
      `not length or shortage points. It invites game rather than promising a fit.`;
  } else if (raise && call[0] === '2') {
    explanation = `Your ${responseSupport} ${partner} provide four-card or longer support, ` +
      `and ${valuation} meet the 12–16 total points with shortage required for a simple raise to ${call}. ` +
      `With 17–18 total points with shortage, opener could make the invitational jump raise; ` +
      `19–21 qualifies for the selected direct game raise.`;
  } else if (raise && categories.includes('invitational')) {
    explanation = `With ${responseSupport} ${partner} and ${valuation}, you meet the ` +
      `four-card support and 17–18 total points with shortage required for the invitational ${call}. ` +
      `A simple raise shows only 12–16; direct game requires 19–21 under these rules.`;
  } else if (raise && categories.includes('signoff')) {
    explanation = `You have ${responseSupport} ${partner} and ${valuation}, satisfying ` +
      `the four-card support and 19–21 total points with shortage required to bid ${call} directly. ` +
      `This places the partnership in game rather than making the weaker invitational jump raise.`;
  } else if (repeat && categories.includes('invitational')) {
    explanation = `Your ${openingLength} ${own} and ${valuation} meet the six-card ` +
      `and 17–18 total-point requirements for a jump repeat to ${call}. ` +
      `An economical repeat shows only 12–16 points; this jump invites game rather ` +
      `than establishing a game force.`;
  } else if (repeat && call[0] === '2') {
    explanation = `Your ${openingLength} ${own} and ${valuation} meet the six-card ` +
      `and 12–16 total-point requirements for the economical ${call} repeat. ` +
      `That describes your longer opening suit while fulfilling the one-round force. ` +
      `A jump repeat would require 17–18 total points.`;
  } else if (secondSuit && categories.includes('natural') && categories.includes('forcing')) {
    explanation = `Your ${openingLength} ${own}, ${rebidLength} ${other}, and ${valuation} ` +
      `meet the five-card opening suit, four-card second suit, and 17–21 total-point ` +
      `requirements. This reverse (the second-suit bid forces responder to the three ` +
      `level to return to ${own}) shows extra strength and is forcing.`;
  } else if (secondSuit && categories.includes('natural') && !categories.includes('gameForcing')) {
    explanation = `Your ${openingLength} ${own}, ${rebidLength} ${other}, and ` +
      `${valuation} support ` +
      `the cheapest natural ${call} rebid. This is not a reverse: responder can ` +
      `return to ${own} at the two level. Unlike a reverse, it does not promise ` +
      `17 or more total points.`;
  } else if (secondSuit && categories.includes('natural') && categories.includes('gameForcing')) {
    explanation = `Your ${rebidLength} ${other} and ${valuation} meet this ` +
      `maximum-strength, 19–21 total-point natural jump shift to ${call}. ` +
      `A cheaper non-reverse bid in the same suit would show it without promising ` +
      `these maximum values. This jump establishes a game force.`;
  } else if (repeat && categories.includes('signoff')) {
    explanation = `Your ${openingLength} ${own} and ${valuation} meet the ` +
      `seven-card and 19–21 total-point requirements for game in opener's long suit. ` +
      `The direct ${call} does more than invite with a three-level jump repeat.`;
  } else if (secondSuit && categories.includes('conventional') && categories.includes('gameForcing')) {
    explanation = `Your ${responseSupport} ${partner} and ${valuation} support ` +
      `a game-forcing splinter. The ${rebidLength === 0 ? 'void' : 'singleton'} in ` +
      `${other} is shown by artificial ${call}; it does not promise a second suit. ` +
      `This specialized option is presented behind ordinary natural descriptions.`;
  } else {
    return [];
  }
  if (raise && openingSuit === 'C' && responseSuit === 'D') {
    explanation += ' Responder normally shows four or more diamonds, but may have bid with a three-card diamond suit.';
  }
  const alternatives = [...new Set(result.ruleDiagnostics.flatMap((item) => item.candidates)
    .filter((item) => item.ruleApplies && item.call !== call &&
      isOpenerOneLevelNewSuitRule(item.rule)).map((item) => item.call))];
  let comparison = '';
  const repeatCall = `2${openingSuit}` as Call;
  const secondCall: Call | null = openingSuit === 'D' && responseSuit === 'H' ? '2C' :
    openingSuit === 'H' && responseSuit === 'S' ? '2D' : null;
  if (secondCall !== null && (call === repeatCall || call === secondCall) &&
      alternatives.includes(call === repeatCall ? secondCall : repeatCall)) {
    comparison = ` Repeating ${repeatCall} emphasizes your six-card ${own}, while ` +
      `${secondCall} introduces your four-card second suit. Both describe minimum ` +
      `hands without promising extra strength${call === repeatCall ?
        `; ${secondCall} is not a reverse` : ''}.`;
  }
  const remaining = alternatives.filter((item) =>
    comparison === '' || (item !== repeatCall && item !== secondCall));
  const comparisons = remaining.length === 0 ? '' :
    ` Other supported rebids include ${remaining.slice(0, 3).join(', ')}; ` +
    `the practice call need not be the only sound choice.`;
  return [`${forcing} ${explanation}${comparison}${comparisons} [${id}]`];
}

/// Explain the same natural descriptions in the actual interrupted-force auction.
/// The rule and recorded evidence establish the treatment; no new hand test is made here.
function getOpenerSandwichRebidLines (result: BidEvalResult, candidate: CandidateCallMatch,
    facts: NonNullable<CallEvidence['openerOneLevelNewSuitRebid']>): string[] {
  const { openingSuit, openingLength, responseSuit, responseSupport, rebidSuit,
    rebidLength, hcp, sandwichCall } = facts;
  const own = suitPlural(`1${openingSuit}` as Call);
  const partner = suitPlural(`1${responseSuit}` as Call);
  const checks = candidate.callEvidence?.requirements ?? [];
  const points = checks.find((item) => item.kind === 'totalPoints');
  const valuation = points?.kind === 'totalPoints'
    ? `${points.actual} total points with ${points.valuation ?? 'length'}` : `${hcp} HCP`;
  const categories = candidate.rule.callCategory ?? [];
  const prefix = `The opposing ${sandwichCall} interrupts the original one-round force; opener is free to Pass.`;
  // The explanation addresses the actual call and its public meaning, not its rule ID.
  const call = candidate.call;
  let explanation: string;
  if (call === 'Pass') {
    explanation = `Your ${valuation} fit the minimum fallback range, and no selected natural rebid qualifies.` +
      (sandwichCall === 'Double' ? ` Passing leaves responder's 1${responseSuit} contract doubled; ` :
        ` Passing leaves the opponent's contract in place; `) +
      'the auction can still continue.';
  } else if (call === '1NT' || call === '2NT') {
    const stoppers = checks.flatMap((item) => item.kind === 'stopper' && item.passed && item.suit !== undefined
      ? [suitPlural(`1${item.suit}` as Call)] : []).join(' and ');
    explanation = `Your balanced ${hcp}-HCP hand with ${responseSupport} ${partner} and ` +
      `basic stopper${sandwichCall === 'Double' ? 's' : ''} in ${stoppers} qualifies for natural ${call} ` +
      `(${call === '1NT' ? '12–14' : '18–19'} HCP). ` +
      (sandwichCall === 'Double' ? 'The takeout Double implies both unbid suits. ' : '') +
      (categories.includes('invitational') ? 'This rebid invites game.' : 'This describes minimum balanced values.');
  } else if (rebidSuit === responseSuit) {
    explanation = `Your ${responseSupport} ${partner} and ${valuation} support ${call}. ` +
      (openingSuit === 'C' && responseSuit === 'D' ?
        'Responder normally shows four or more diamonds, but may have bid with a three-card diamond suit. ' :
        'Responder has shown at least four cards, so you have an eight-card or longer fit. ') +
      (categories.includes('invitational') ? 'This is a voluntary jump raise inviting game.' :
        categories.includes('signoff') ? 'These maximum support values qualify for game.' :
        'This is an economical nonforcing raise.');
  } else if (rebidSuit === openingSuit) {
    const quality = checks.some((item) => item.kind === 'goodSuitQuality' && item.passed);
    explanation = `Your ${openingLength} ${own} and ${valuation} qualify for ${call}. ` +
      (categories.includes('invitational') ? 'The two-level repeat is still available, so this voluntary jump invites game.' :
        categories.includes('signoff') ? 'Your long suit and maximum values qualify for game.' :
        quality ? 'The two-level repeat is blocked; your good six-card or longer suit qualifies for this economical, nonforcing competitive repeat, not an invitation.' :
        'This economical repeat promises at least six cards and is nonforcing.');
  } else if (rebidSuit !== null) {
    const other = suitPlural(`1${rebidSuit}` as Call);
    explanation = `Your ${openingLength} ${own}, ${rebidLength} ${other}, and ${valuation} qualify for ${call}. ` +
      (categories.includes('forcing') ? 'The original reverse is still legal, and your first suit is longer. ' +
        'This genuine strength-showing reverse establishes a new one-round force.' :
        'The ordinary economical second-suit bid remains available; it is natural and nonforcing.');
  } else {
    return [];
  }
  const alternatives = [...new Set(getApplicableCandidateCalls(result)
    .filter((item) => item.call !== call).map((item) => item.call))];
  const comparison = alternatives.length === 0 ? '' :
    ` Other supported descriptions include ${alternatives.slice(0, 3).join(', ')}.`;
  return [`${prefix} ${explanation}${comparison} [${candidate.rule.id}]`];
}

/// Reuse the existing opener evidence and tested requirements in competition. The
/// physical intervention changes the explanation of the original force, not the hand facts.
function getOpenerSandwichContinuationLines (candidate: CandidateCallMatch): string[] {
  const evidence = candidate.callEvidence;
  const facts = evidence?.openerSandwichContinuation;
  if (evidence === undefined || facts === undefined) return [];
  const { action, response, openingSuit, lengths, hcp } = facts;
  const checks = evidence.requirements ?? [];
  const categories = candidate.rule.callCategory ?? [];
  const gameForce = evidence.openerTwoLevelNewSuitRebid?.agreement === 'twoOverOne' ||
    evidence.openerConventionalRebid !== undefined;
  const oneRound = evidence.openerTwoLevelNewSuitRebid?.agreement === 'standard' ||
    evidence.openerOneNtRebid?.forcingOneNt === true;
  const prefix = gameForce ? `Responder established a game force before the opposing ${action}. ` +
    'The intervention does not erase that earlier commitment.' : oneRound ?
    `The opposing ${action} interrupts responder's original one-round force; opener need not manufacture a rebid.` :
    `Responder's ${response} was nonforcing; the opposing ${action} changes the available competitive choices.`;
  const points = checks.find((item) => item.kind === 'totalPoints' && item.passed);
  const value = points?.kind === 'totalPoints' ?
    `${points.actual} total points with ${points.valuation ?? 'length'}` : `${hcp} HCP`;
  const call = candidate.call;
  let description: string;
  if (call === 'Pass') {
    description = `Your ${value} fit the selected minimum fallback range, and no constructive rebid qualifies. ` +
      (action === 'Double' ? `Pass leaves responder's ${response} doubled.` :
        `Pass leaves the opponent's ${action} contract in place rather than accepting responder's contract.`) +
      ' The auction can still continue.';
  } else if (call.endsWith('NT')) {
    const stoppers = checks.flatMap((item) => item.kind === 'stopper' && item.passed && item.suit !== undefined ?
      [suitPlural(`1${item.suit}` as Call)] : []).join(' and ');
    const shape = checks.find((item) => item.kind === 'rebidShape' && item.passed);
    const shapeText = shape?.kind === 'rebidShape' && shape.shape === 'balanced' ? 'balanced' :
      shape?.kind === 'rebidShape' && shape.shape === 'semiBalancedOnly' ? 'semi-balanced (not strictly balanced)' :
      'balanced or semi-balanced';
    description = `Your ${value}, ${shapeText} distribution and basic stopper in ${stoppers} qualify for natural ${call}. ` +
      (categories.includes('invitational') ? 'This is an invitation to game.' :
        categories.includes('signoff') ? 'This places the partnership in game.' : 'This describes the minimum balanced range.');
    if (response === '1NT' && call === '2NT' && categories.includes('invitational'))
      description += ' The invitation does not establish protection in every suit.';
  } else {
    const suit = call.slice(-1) as keyof typeof lengths;
    const own = suitPlural(`1${openingSuit}` as Call);
    const named = suitPlural(`1${suit}` as Call);
    description = `Your ${lengths[suit]} ${named} and ${value} qualify for ${call}. `;
    if (response === `2${openingSuit}` && suit === openingSuit && call[0] === '3') {
      const promised = suit === 'C' ? 5 : suit === 'D' ? 4 : 3;
      description += `Responder promises at least ${promised} ${own}, giving at least ` +
        `${lengths[suit] + promised} combined trumps. This is competitive and nonforcing, not a game invitation.`;
    } else if (categories.includes('signoff')) {
      description += 'This is a natural game placement, not a new artificial or slam-investigation response.';
    } else if (gameForce) {
      description += 'This describes fit or shape in the established game force without promising traditional reverse strength.';
    } else if (suit === openingSuit && categories.includes('invitational')) {
      description += 'The ordinary lower repeat remains available, so this is a voluntary invitation rather than a displaced rebid.';
    } else if (suit === openingSuit && categories.includes('forcing')) {
      description += 'This voluntary stronger repeat creates a new one-round force.';
    } else if (categories.includes('forcing')) {
      description += `Your ${lengths[openingSuit]} ${own} are longer than your second suit. ` +
        'The original reverse remains legal and establishes a new one-round force.';
    } else {
      description += 'The original natural descriptive bid remains available and is nonforcing.';
    }
  }
  return [`${prefix} ${description} [${candidate.rule.id}]`];
}

/// Explain evaluated competitive requirements rather than the quiet auction's obligation.
function getOpenerSandwichContinuationFailureLines (result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const attempted = result.normalizedCall;
  if (attempted === 'Pass') {
    const candidates = getApplicableCandidateCalls(result);
    if (candidates.length > 0) {
      const supported = [...new Set(candidates.map((item) => item.call))].join(', ');
      const gameForce = candidates.some((item) => item.callEvidence?.openerTwoLevelNewSuitRebid?.agreement === 'twoOverOne' ||
        item.callEvidence?.openerConventionalRebid !== undefined);
      return [gameForce ? `Responder has established a game force; ${supported} describe the hand within it. ` +
        'Competitive Pass or defending instead requires judgment.' :
        `The selected fallback Pass does not apply because ${supported} qualify. ` +
        'Experienced players may still Pass depending on competitive judgment.'];
    }
  }
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === attempted && !item.ruleApplies &&
      item.callEvidence?.openerSandwichContinuation !== undefined);
    const failed = candidate?.callEvidence?.requirements?.find((item) => !item.passed);
    if (failed === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    if (failed.kind === 'hcp' || failed.kind === 'totalPoints') {
      const unit = failed.kind === 'hcp' ? 'HCP' : `total points with ${failed.valuation ?? 'length'}`;
      return [`The selected ${attempted} treatment uses ${strengthRange(failed, failed.kind === 'totalPoints' ? failed.valuation : undefined)}; ` +
        `you have ${failed.actual} ${unit} ${id}.`];
    }
    if (failed.kind === 'stopper' && failed.suit !== undefined) {
      return [`Natural ${attempted} requires a basic stopper in ${suitPlural(`1${failed.suit}` as Call)}, the opponent’s actual suit; your holding does not qualify ${id}.`];
    }
    if (failed.kind === 'suitLength' || failed.kind === 'partnerSupport') {
      if (failed.actual !== undefined && failed.min !== undefined && failed.actual < failed.min) {
        const suit = failed.suit === undefined ? 'the required suit' : suitPlural(`1${failed.suit}` as Call);
        return [`This selected ${attempted} treatment requires at least ${failed.min} cards in ${suit}; you have ${failed.actual} ${id}.`];
      }
    }
    if (failed.kind === 'balanced' || failed.kind === 'rebidShape') {
      return [`Your distribution does not meet the selected natural ${attempted} shape requirement ${id}.`];
    }
  }
  return [];
}

/// Report only a requirement actually failed by the student's attempted rebid, or a
/// documented refiner decision. An absent candidate is not proof that a bridge bid is wrong.
export function getOpenerOneLevelNewSuitRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const family = result.ruleDiagnostics.filter((item) =>
    isOpenerOneLevelNewSuitRule(item.rule));
  if (family.length === 0) return [];
  if (result.normalizedCall === 'Pass') {
    const competitive = family.some((item) => item.candidates.some((candidate) =>
      candidate.callEvidence?.openerOneLevelNewSuitRebid?.sandwichCall !== undefined));
    if (competitive) {
      const alternatives = [...new Set(getApplicableCandidateCalls(result)
        .filter((item) => item.call !== 'Pass').map((item) => item.call))];
      return alternatives.length === 0 ? [] :
        [`The intervention interrupts the one-round force, so Pass is legal. The selected natural ` +
          `description${alternatives.length === 1 ? '' : 's'} ${alternatives.join(', ')} ` +
          `${alternatives.length === 1 ? 'qualifies' : 'qualify'}; ` +
          'the app reserves fallback Pass for a minimum with no qualifying description. ' +
          'A more cautious Pass can still be a judgment choice.'];
    }
    return [`Responder's one-level new-suit response is forcing for one round. ` +
      `Opener must make another call if the opponents Pass; an awkward hand or an ` +
      `auction requiring additional judgment does not cancel that obligation.`];
  }
  for (const diagnostic of family) {
    const candidate = diagnostic.candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies);
    if (candidate === undefined) continue;
    const facts = candidate.callEvidence?.openerOneLevelNewSuitRebid;
    if (facts === undefined) continue;
    const checks = candidate.callEvidence?.requirements ?? [];
    if (facts.sandwichCall !== undefined) {
      const missing = checks.flatMap((item) => item.kind === 'stopper' && !item.passed
        ? [item.suit === undefined ? 'the opposing suit' : suitPlural(`1${item.suit}` as Call)] : []);
      if (missing.length > 0) return [`Natural ${result.normalizedCall} requires a basic stopper ` +
        `in ${missing.join(' and ')} here; your hand lacks it. [${diagnostic.rule.id}]`];
      const quality = checks.find((item) => item.kind === 'goodSuitQuality' && !item.passed);
      if (quality !== undefined) return [`The displaced three-level repeat requires a good six-card ` +
        `or longer suit (two of A/K/Q or three of A/K/Q/J/10); your suit lacks that honor quality. [${diagnostic.rule.id}]`];
    }
    // Choose an understood failure by its meaning, not its position in the evidence array.
    const failed = checks.find((item) => item.kind === 'hcp' && !item.passed) ??
      checks.find((item) => item.kind === 'totalPoints' && !item.passed) ??
      checks.find((item) => item.kind === 'partnerSupport' && !item.passed) ??
      checks.find((item) => item.kind === 'suitLength' && !item.passed) ??
      checks.find((item) => item.kind === 'rebidShape' && !item.passed) ??
      checks.find((item) => item.kind === 'balanced' && !item.passed);
    let explanation: string | null = null;
    if (failed?.kind === 'hcp' || failed?.kind === 'totalPoints') {
      const valuation = failed.kind === 'totalPoints' ? failed.valuation ?? 'length' : null;
      const unit = failed.kind === 'hcp' ? 'HCP' : `total points with ${valuation}`;
      const direction = failed.min !== undefined && failed.actual < failed.min ? 'below' : 'above';
      const breakdown = failed.kind === 'totalPoints' && valuation === 'shortage' &&
        failed.hcp !== undefined ?
        ` (${failed.hcp} HCP + ${failed.actual - failed.hcp} shortage points)` : '';
      explanation = `${result.normalizedCall} requires ${strengthRange(failed, valuation)}; ` +
        `you have ${failed.actual} ${unit}${breakdown}, ${direction} the requirement.`;
    } else if (failed?.kind === 'partnerSupport' && failed.actual !== undefined) {
      const required = failed.min !== undefined && failed.actual < failed.min ?
        `at least ${failed.min}` : failed.max !== undefined && failed.actual > failed.max ?
        `at most ${failed.max}` : null;
      if (required !== null) {
        explanation = `${result.normalizedCall} requires ${required} cards supporting ` +
          `responder's ${suitPlural(`1${facts.responseSuit}` as Call)}; ` +
          `you have ${failed.actual}.`;
      }
    } else if (failed?.kind === 'suitLength' && failed.actual !== undefined) {
      const required = failed.exact !== undefined ? `exactly ${failed.exact}` :
        failed.min !== undefined && failed.actual < failed.min ? `at least ${failed.min}` :
        failed.max !== undefined && failed.actual > failed.max ? `at most ${failed.max}` : null;
      if (required !== null) {
        const suit = failed.suit === undefined ? 'the tested suit' :
          suitPlural(`1${failed.suit}` as Call);
        const count = failed.exact ?? (failed.min !== undefined && failed.actual < failed.min ?
          failed.min : failed.max);
        explanation = `${result.normalizedCall} requires ${required} ${count === 1 ? 'card' : 'cards'} ` +
          `in ${suit}; you have ${failed.actual}.`;
        if (facts.sandwichCall !== undefined && facts.rebidSuit === facts.openingSuit &&
            failed.suit === facts.openingSuit && failed.min === 6 && failed.actual === 5) {
          explanation += ' This treatment promises six cards; experienced players sometimes ' +
            'repeat a good five-card suit when no better description is available.';
        }
      }
    } else if (failed?.kind === 'balanced') {
      explanation = `${result.normalizedCall} requires a balanced hand; your hand is not balanced.`;
    } else if (failed?.kind === 'rebidShape') {
      const required = failed.shape === 'semiBalancedOnly' ?
        'semi-balanced but not strictly balanced' : failed.shape === 'balancedOrSemiBalanced' ?
        'balanced or semi-balanced' : 'balanced';
      explanation = `${result.normalizedCall} requires ${required} distribution; ` +
        'your hand does not qualify.';
    }
    if (explanation === null && candidate.callEvidence?.openerMinorOneNtSecondSuitAvailable === true &&
        result.normalizedCall === '1NT') {
      explanation = 'Opener has an economical four-card second suit to show at the one ' +
        'level, so this selected 1NT treatment does not apply.';
    }
    if (explanation !== null) return [`${explanation} [${diagnostic.rule.id}]`];
  }
  const fallback = family.find((item) =>
    item.callEvidence?.openerFiveCardMinorFallback !== undefined);
  const reason = fallback?.callEvidence?.openerFiveCardMinorFallback;
  if ((result.normalizedCall === '2C' || result.normalizedCall === '2D') &&
      (reason === 'support-or-notrump' || reason === 'economical-second-suit')) {
    const why = reason === 'support-or-notrump' ?
      'four-card support or a qualifying natural 1NT rebid' :
      'an economical four-card second suit';
    return [`The rare five-card minor repeat is a fallback only when opener has no ` +
      `normal descriptive rebid. Your hand qualifies for ${why} instead. ` +
      `[${fallback?.rule.id}]`];
  }
  return [];
}



/// Include ordinary executable rebids and the dedicated sandwich family, including its
/// scope boundary.  The exceptional quiet strong-minor boundary does not belong to this
/// explanation family; it has its own judgment guidance.
function isOpenerOneLevelNewSuitRule(rule: BidRule): boolean {
  const context = rule.auctionContext;
  return context?.stage === 'openerRebid' &&
    (context.sandwichResponseKind === 'naturalOneLevelNewSuit' ||
     (rule.kind === 'openerRebid' && context.openerLevel === 1 &&
      (context.openerStrain === 'minor' || context.openerStrain === 'major') &&
      context.responderCall?.kind === 'newSuit' && context.responderCall.level === 1 &&
      context.responderCall.jump === 0 && context.sandwichResponseKind === undefined));
}

///
//// Opener's first rebid after a natural two-level new-suit response
///



/// Explain the actual qualifying bid, including its forcing implications under Standard or 2/1.
/// Several rebids can qualify simultaneously; do not turn the recorded call into the only answer.
export function getOpenerTwoLevelNewSuitRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  if (!isOpenerTwoLevelNewSuitRule(rule)) return [];
  const { diagnostic, candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const facts = candidate.callEvidence?.openerTwoLevelNewSuitRebid;
  if (facts === undefined) return [];
  const { openingSuit, responseSuit, openingLength, responseSupport, rebidSuit, rebidLength, hcp,
          totalLengthPoints, totalShortagePoints, lengthPoints, shortagePoints,
          agreement, balanced } = facts;
  const id = rule.id;
  const call = candidate.call;
  const categories = rule.callCategory ?? [];
  const repeat = rebidSuit === openingSuit;
  const raise = rebidSuit === responseSuit;
  const secondSuit = rebidSuit !== null && !repeat && !raise;
  const fallback = diagnostic?.callEvidence?.openerFiveCardMajorFallback;
  const opening = suitPlural(`1${openingSuit}` as Call);
  const response = suitPlural(`1${responseSuit}` as Call);
  const forcing = agreement === 'standard' ?
    `Responder's natural two-level new suit is forcing for one round, but not to game.` :
    `Responder's natural two-level new suit has already established a game force.`;
  const totalCheck = candidate.callEvidence?.requirements?.find(
    (item) => item.kind === 'totalPoints' && item.passed);
  const totalRange = totalCheck?.kind === 'totalPoints' &&
    totalCheck.min !== undefined && totalCheck.max !== undefined ?
    `${totalCheck.min}–${totalCheck.max}` : null;
  const totalRequirement = totalRange === null ? 'the required strength range' :
    `the ${totalRange}-point range`;
  const lengthValue = `${totalLengthPoints} total points with length (${hcp} HCP` +
    (lengthPoints > 0 ?
      ` + ${lengthPoints} length point${lengthPoints === 1 ? '' : 's'}` : '') + ')';
  const shortageValue = `${totalShortagePoints} total points with shortage (${hcp} HCP` +
    (shortagePoints > 0 ?
      ` + ${shortagePoints} shortage point${shortagePoints === 1 ? '' : 's'}` : '') + ')';
  const usesShortage = totalCheck?.kind === 'totalPoints' &&
    totalCheck.valuation === 'shortage';
  const value = usesShortage ? shortageValue : lengthValue;
  const isGame = call === '3NT' || call === '4H' || call === '4S' ||
    call === '5C' || call === '5D';
  let reason: string;

  if (fallback !== undefined) {
    if (fallback !== 'eligible') return [];
    reason = `The ordinary two-level repeat promises six ${opening}, but this hand has only ` +
      `${openingLength}. With minimum ${value}, no normal support, balanced notrump or ` +
      `economical second-suit rebid was available. This rare five-card fallback satisfies ` +
      `the one-round force; responder must not assume six ${opening}.`;
  } else if (repeat && call === '2D' && agreement === 'twoOverOne') {
    reason = `Your ${openingLength} diamonds satisfy the five-card requirement. Under 2/1, ` +
      `2D describes diamonds economically without promising a minimum or extra strength; ` +
      `the partnership is already committed to game.`;
  } else if (repeat && call[0] === '2') {
    const minimumLength = openingSuit === 'D' ? 5 : 6;
    reason = `Your ${openingLength} ${opening} meet the ${minimumLength}-card requirement for ` +
      `this economical repeat with ${value}.`;
    if (minimumLength === 5 && openingLength === 5) {
      reason += ` Normally 2D suggests six diamonds; a five-card repeat can be practical ` +
        `with a minimum hand when a four-card major would require a strong reverse. ` +
        `This rule does not require that all other descriptions be unavailable.`;
    } else if (agreement === 'standard') {
      reason += ` This is a minimum description rather than a strength-showing jump.`;
    } else {
      reason += ` The game force is already established, so an economical repeat need not ` +
        `describe a minimum hand.`;
    }
  } else if (secondSuit && agreement === 'standard' && categories.includes('forcing')) {
    reason = `With ${openingLength} ${opening}, ${rebidLength} cards in the second suit, ` +
      `and ${lengthValue}, you meet the Standard reverse requirements (${totalRequirement}, ` +
      `at least five ${opening}, and at least four cards in the second suit). ` +
      `The reverse (responder must bid at the three level to return to ${opening}) ` +
      `therefore shows extra strength in this non-game-forcing auction.`;
  } else if (secondSuit && agreement === 'twoOverOne' && openingSuit === 'D') {
    reason = `With fewer than five diamonds and four or more cards in this major, ` +
      `${call} shows the second suit economically. Although the same auction would be a ` +
      `strength-showing reverse in Standard, 2/1 has already established a game force; ` +
      `this rebid makes no extra-strength promise. With two four-card majors, hearts ` +
      `are shown before spades.`;
  } else if (secondSuit && (agreement === 'twoOverOne' || !categories.includes('gameForcing'))) {
    reason = `Your ${rebidLength}-card second suit meets the natural four-card requirement. ` +
      (agreement === 'standard'
        ? `With ${value}, this economical rebid does not force responder above two of ` +
          `${opening} to give preference, so no reverse strength is promised.`
        : `The already-established game force lets opener describe the suit at the ` +
          `cheapest available level, even if responder would need the three level to ` +
          `return to ${opening}. No traditional 17+ reverse strength is required.`);
  } else if (secondSuit && agreement === 'standard' && categories.includes('gameForcing')) {
    reason = `Your ${rebidLength}-card second suit and ${value} meet ${totalRequirement} ` +
      `for the maximum-strength jump-shift treatment. A cheaper natural rebid could show ` +
      `the second suit without advertising these extras; this jump establishes a game force.`;
  } else if (raise && call === '4H' && categories.includes('signoff') &&
             totalCheck?.kind === 'totalPoints' && totalCheck.max === 18) {
    // The medium-strength and maximum-strength heart game raises can both bid 4H.
    // The evaluated strength range distinguishes the two treatments.
    reason = `With ${shortageValue}, you meet ${totalRequirement} for this direct ` +
      `game raise. Your ${responseSupport} ${response} complete an eight-card fit with ` +
      `responder's promised five or more hearts. ${call} reaches game directly; ` +
      `it is not an invitation.`;
  } else if (raise) {
    const supportCheck = candidate.callEvidence?.requirements?.find((item) => item.kind === 'partnerSupport');
    const fitText = supportCheck?.kind === 'partnerSupport' && supportCheck.min !== undefined ?
      `Responder's ${response} and your ${responseSupport}-card support meet the ${supportCheck.min}-card support requirement.` :
      `Your ${responseSupport}-card ${response} support qualifies for the raise.`;
    if (categories.includes('signoff')) {
      reason = `${fitText} Your ${shortageValue} qualify for ${totalRequirement} ` +
        `for a direct game raise, rather than a minimum or invitational raise.`;
    } else if (categories.includes('invitational')) {
      reason = `${fitText} Your ${shortageValue} meet ${totalRequirement} ` +
        `for an invitation. ${call} invites five of the agreed minor; responder may ` +
        `still decide not to bid game.`;
    } else if (agreement === 'standard') {
      reason = `${fitText} Your ${shortageValue} satisfy ${totalRequirement} ` +
        `for a simple raise. This does not promise the extra strength for a jump raise.`;
    } else {
      reason = `${fitText} An economical raise shows support without consuming more ` +
        `bidding room. It does not limit opener's strength because game is already forced.`;
    }
    if (openingSuit === 'D' && responseSuit === 'C') {
      reason += ' Responder normally shows four or more clubs, but may have bid with a three-card club suit.';
    }
  } else if (repeat && call[0] === '3') {
    reason = `Your ${openingLength} ${opening} and ${value} meet the six-card requirement ` +
      `and ${totalRequirement} for a jump repeat. This stronger rebid contrasts with a ` +
      `minimum economical repeat. The jump is forcing for another round, but does not ` +
      `by itself establish a game force.`;
  } else if (call === '2NT') {
    const hcpCheck = candidate.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    const range = hcpCheck?.kind === 'hcp' ? strengthRange(hcpCheck) : 'minimum HCP';
    reason = agreement === 'standard'
      ? `Your ${hcp} HCP and ${balanced ? 'balanced' : 'unbalanced'} shape satisfy ` +
        `the natural ${range} 2NT rebid. This uses HCP, not length points, and ` +
        `does not establish a game force.`
      : `With ${hcp} HCP and balanced or semi-balanced shape, 2NT describes the ` +
        `hand economically. The game force already exists, so 2NT is not limited ` +
        `to 12–14 HCP` +
        (openingSuit === 'D' && responseSuit === 'C' ?
          `; in 1D–2C this treatment denies five diamonds and a four-card major.` : '.');
  } else if (call === '3NT') {
    reason = `Your ${hcp} HCP and balanced shape meet the natural 18–19 HCP ` +
      `3NT range. ${call} places the partnership in game rather than making a ` +
      `minimum-strength economical 2NT rebid.`;
  } else if (repeat && categories.includes('signoff')) {
    reason = `Your ${openingLength} ${opening} and ${value} meet the seven-card requirement ` +
      `and ${totalRequirement} for game. This bids game directly rather than repeating ` +
      `the long suit economically or inviting with a jump repeat.`;
  } else {
    return [];
  }
  const other = [...new Set(result.ruleDiagnostics.flatMap((item) => item.candidates)
    .filter((item) => item.ruleApplies && item.call !== call &&
      isOpenerTwoLevelNewSuitRule(item.rule)).map((item) => item.call))];
  let comparison = '';
  if ((call === '2S' || call === '3H') && openingSuit === 'S' &&
      responseSuit === 'H' &&
      other.includes(call === '2S' ? '3H' : '2S')) {
    comparison = ` Repeating 2S emphasizes your six-card spade suit, while 3H ` +
      `confirms an eight-card heart fit with responder's promised five or more ` +
      `hearts. Both are useful descriptions; ` +
      (agreement === 'standard'
        ? `responder's two-level new suit forced only one round, so 3H does ` +
          `not by itself establish a game force.`
        : `the 2/1 game force remains in effect whichever rebid you choose.`);
  } else if ((call === '2NT' || call === '3C') && openingSuit === 'D' &&
             responseSuit === 'C' && agreement === 'twoOverOne' &&
             other.includes(call === '2NT' ? '3C' : '2NT')) {
    comparison = ` The economical 2NT describes your balanced or semi-balanced ` +
      `hand in notrump, while 3C confirms support for responder's five-card-or-longer ` +
      `club suit. Neither changes the established 2/1 game force.`;
  }
  const compared = comparison === '' ? [] : openingSuit === 'S' ?
    ['2S', '3H'] : ['2NT', '3C'];
  const remaining = other.filter((item) => !compared.includes(item));
  const alternatives = remaining.length > 0 ?
    ` Other qualifying descriptions include ${remaining.slice(0, 3).join(', ')}; ` +
      `this need not be the only reasonable rebid.` : '';
  const obligation = agreement === 'twoOverOne' && isGame ?
    ` Game has now been reached, so the original game force is fulfilled.` : '';
  return [`${forcing} ${reason}${comparison}${alternatives}${obligation} [${id}]`];
}

/// A failed qualification is evidence only for the actual attempted call and a rule
/// that tested it. Refined-out bids cannot be blamed on untested hand requirements.
export function getOpenerTwoLevelNewSuitRebidFailureLines(result: BidEvalResult): string[] {
  const attempted = result.normalizedCall;
  if (attempted === null || result.userCallMatchingRules.length > 0) return [];
  const relevant = result.ruleDiagnostics.filter((item) =>
    isOpenerTwoLevelNewSuitRule(item.rule));
  if (relevant.length === 0) return [];
  if (attempted === 'Pass') {
    const gameForce = relevant.some((item) => item.rule.agreement?.setting === 'twoLevelNewSuitResponse' &&
      item.rule.agreement.value === 'twoOverOne');
    return [gameForce ?
      'Responder’s natural 2/1 response has already established a game force. Pass below ' +
      'game cannot satisfy that obligation.' :
      'Responder’s natural two-level new suit is forcing for one round. Opener must ' +
      'bid again when the opponents Pass, even with a minimum hand.'];
  }
  for (const diagnostic of relevant) {
    const candidate = diagnostic.candidates.find((item) =>
      item.call === attempted && !item.ruleApplies);
    if (candidate === undefined) continue;
    const facts = candidate.callEvidence?.openerTwoLevelNewSuitRebid;
    if (facts === undefined) continue;
    const checks = candidate.callEvidence?.requirements ?? [];
    // Choose an understood failure by its meaning, not its position in the evidence array.
    const failed = checks.find((item) => item.kind === 'hcp' && !item.passed) ??
      checks.find((item) => item.kind === 'totalPoints' && !item.passed) ??
      checks.find((item) => item.kind === 'partnerSupport' && !item.passed) ??
      checks.find((item) => item.kind === 'suitLength' && !item.passed) ??
      checks.find((item) => item.kind === 'rebidShape' && !item.passed) ??
      checks.find((item) => item.kind === 'balanced' && !item.passed);
    if (failed === undefined) continue;
    let explanation: string | null = null;
    if (failed.kind === 'hcp' || failed.kind === 'totalPoints') {
      const valuation = failed.kind === 'totalPoints' ? failed.valuation ?? 'length' : null;
      const unit = failed.kind === 'hcp' ? 'HCP' : `total points with ${valuation}`;
      const direction = failed.min !== undefined && failed.actual < failed.min ? 'below' : 'above';
      const breakdown = failed.kind === 'totalPoints' && valuation === 'shortage' &&
        failed.hcp !== undefined ?
        ` (${failed.hcp} HCP + ${failed.actual - failed.hcp} shortage points)` : '';
      explanation = `${attempted} requires ${strengthRange(failed, valuation)}; ` +
        `you have ${failed.actual} ${unit}${breakdown}, ${direction} the requirement.`;
    } else if (failed.kind === 'partnerSupport' && failed.actual !== undefined) {
      const required = failed.min !== undefined && failed.actual < failed.min ?
        `at least ${failed.min}` : failed.max !== undefined && failed.actual > failed.max ?
        `at most ${failed.max}` : null;
      if (required !== null) {
        explanation = `${attempted} requires ${required} cards supporting responder's ` +
          `${suitPlural(`1${facts.responseSuit}` as Call)}; you have ${failed.actual}.`;
      }
    } else if (failed.kind === 'suitLength' && failed.actual !== undefined) {
      const required = failed.exact !== undefined ? `exactly ${failed.exact}` :
        failed.min !== undefined && failed.actual < failed.min ? `at least ${failed.min}` :
        failed.max !== undefined && failed.actual > failed.max ? `at most ${failed.max}` : null;
      if (required !== null) {
        const suit = failed.suit === undefined ? 'the tested suit' :
          suitPlural(`1${failed.suit}` as Call);
        const count = failed.exact ?? (failed.min !== undefined && failed.actual < failed.min ?
          failed.min : failed.max);
        explanation = `${attempted} requires ${required} ${count === 1 ? 'card' : 'cards'} ` +
          `in ${suit}; you have ${failed.actual}.`;
      }
    } else if (failed.kind === 'balanced') {
      explanation = `${attempted} requires a balanced hand; your hand is not balanced.`;
    } else if (failed.kind === 'rebidShape') {
      const required = failed.shape === 'semiBalancedOnly' ?
        'semi-balanced but not strictly balanced' : failed.shape === 'balancedOrSemiBalanced' ?
        'balanced or semi-balanced' : 'balanced';
      explanation = `${attempted} requires ${required} distribution; ` +
        'your hand does not qualify.';
    }
    if (explanation === null) continue;
    return [`${explanation} [${diagnostic.rule.id}]`];
  }
  return [];
}


/// Recognize the ordinary natural two-level response family, including rules that can
/// also apply after sandwich interference.  Dedicated direct-interference continuations
/// have their own explanations and do not declare this response agreement and context.
function isOpenerTwoLevelNewSuitRule(rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && (context.openerStrain === 'minor' || context.openerStrain === 'major') &&
    context.responderCall?.kind === 'newSuit' && context.responderCall.level === 2 &&
    context.responderCall.jump === 0 && rule.agreement?.setting === 'twoLevelNewSuitResponse' &&
    (rule.agreement.value === 'standard' || rule.agreement.value === 'twoOverOne');
}

///
//// Responder's rebid after opener simply raises the one-level major response
///

/// Recognize executable continuations after opener's simple raise of responder's major.
function isResponderSimpleRaiseRule(rule: BidRule): boolean {
  return rule.kind === 'responderRebid' && rule.auctionContext?.stage === 'responderRebid' &&
    rule.auctionContext.openerRaiseResponderMajorTo === 2;
}

/// These comments explain evaluated calls; they do not change the point-range decisions.
export function getResponderSimpleRaiseSupportLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isResponderSimpleRaiseRule(rule)) return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const points = candidate.callEvidence?.requirements?.find((check) =>
    check.kind === 'totalPoints' && check.valuation === 'shortage');
  if (points?.kind !== 'totalPoints' || points.min === undefined || points.max === undefined) return [];
  const treatment = `The ${points.min}–${points.max} support-point treatment`;
  const decision = candidate.call === 'Pass'
    ? `${treatment} permits Pass; the one-round force is now satisfied.`
    : rule.callCategory?.includes('invitational') === true
      ? `${treatment} invites game; opener can accept or decline.`
      : `${treatment} recommends bidding game after the simple raise.`;
  return [`Your ${simpleRaiseValuation(facts)} ${decision} ` +
    `${simpleRaisePerspective(facts)} [${rule.id}]`];
}

/// Missing a fixed-range recommendation does not prove that a borderline Pass is wrong.
export function getResponderSimpleRaiseFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  for (const { rule, candidates } of result.ruleDiagnostics) {
    if (!isResponderSimpleRaiseRule(rule)) continue;
    const candidate = candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies);
    const points = candidate?.callEvidence?.requirements?.find((check) =>
      check.kind === 'totalPoints' && check.valuation === 'shortage');
    if (points?.kind !== 'totalPoints' || points.min === undefined || points.max === undefined) continue;
    const pass = result.normalizedCall === 'Pass'
      ? 'The first new-suit response has been answered, so Pass is legal. The app ' +
        'does not recommend it at this point range, but partscore can still ' +
        'be a reasonable judgment choice.'
      : 'This call is outside the selected support-point range.';
    return [`Your ${simpleRaiseValuation(facts)} The ${result.normalizedCall} ` +
      `treatment requires ${strengthRange(points, 'support')}. ${pass} ` +
      `${simpleRaisePerspective(facts)} [${rule.id}]`];
  }
  return [];
}





function simpleRaiseValuation(facts: HandFacts): string {
  const shortness = (['C', 'D', 'H', 'S'] as const)
    .filter((suit) => facts.lengths[suit] <= 2)
    .map((suit) => {
      const length = facts.lengths[suit];
      const bonus = length === 0 ? 5 : length === 1 ? 3 : 1;
      const shape = length === 0 ? 'void' : length === 1 ? 'singleton' : 'doubleton';
      return { bonus, description: `a ${shape} in ${suitPlural(`1${suit}` as Call)}` };
    });
  if (facts.shortPoints === 0) {
    return `${facts.hcp} HCP give ${facts.totalPointsWShortage} support points.`;
  }
  const singleShortness = shortness.length === 1 ? shortness[0] : undefined;
  const detail = singleShortness !== undefined ? ` for ${singleShortness.description}` :
    shortness.length > 0 ?
      ` (${shortness.map((item) => `${item.bonus} for ${item.description}`).join(', ')})` : '';
  return `${facts.hcp} HCP plus ${facts.shortPoints} shortage ` +
    `point${facts.shortPoints === 1 ? '' : 's'}${detail} give ` +
    `${facts.totalPointsWShortage} support points.`;
}

function simpleRaisePerspective(facts: HandFacts): string {
  const minimum = facts.totalPointsWShortage + 12;
  const maximum = facts.totalPointsWShortage + 16;
  return `Opener's simple raise shows 12–16 support points, suggesting about ` +
    `${minimum}–${maximum} combined support points, not combined HCP. The usual ` +
    'roughly 26-point guideline for major game is approximate, and shortness in ' +
    'opener’s original suit may count for less.';
}

///
//// Natural responder rebids after opener's first rebid
///

/// The rule evaluator records the decision and hand measurements.  Use those facts,
/// rather than an independent test of bidding eligibility, for teaching text.
export function getNaturalResponderRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (rule.auctionContext?.stage !== 'responderRebid') return [];
  const { candidate } = findCallDiagnostic(result, rule.id);
  if (candidate?.ruleApplies !== true) return [];
  const e = candidate.callEvidence?.naturalResponderRebid;
  const id = `[${rule.id}]`;
  const opposingStoppers = candidate.callEvidence?.requirements?.filter((check) => check.kind === 'stopper') ?? [];
  if (e?.kind === 'sandwich' && e.success) {
    const fit = minorRequirement(candidate, 'guaranteedFit');
    const fitText = fit === undefined ? '' : ` Partner promises at least ${fit.partnerMinimum} cards; ` +
      `your ${fit.ownLength} give at least ${fit.combinedMinimum} combined trumps.`;
    const stopped = opposingStoppers.length === 0 ? '' : ` You have the required basic opposing-suit stopper${opposingStoppers.length === 1 ? '' : 's'}.`;
    switch (e.decision) {
      case 'competitiveMajor': case 'simpleRaiseCompete':
        return [`With ${e.supportPoints} total points with shortage, ${result.normalizedCall} competes for the partscore, not an invitation.${fitText} ${id}`];
      case 'diamondPass': case 'diamondInvite':
        return [`Your ${e.supportPoints} total points with shortage support ${e.decision === 'diamondPass' ? 'stopping in diamonds' : 'a voluntary diamond invitation'}.${fitText} ${id}`];
      case 'diamondInviteNt': case 'diamondGameNt':
        return [`Your balanced ${e.hcp}-HCP hand ${e.decision === 'diamondInviteNt' ? 'invites notrump game' : 'places game in notrump'}.${stopped} ${id}`];
      case 'repeatMinorPass': case 'repeatMajorPass':
        return [`With ${e.lengthPoints} total points with length, you can accept opener’s six-card suit.${fitText} ${id}`];
      case 'repeatAfterPass':
        return [`Opener has not promised support. Your ${e.responseLength}-card original suit has concentrated honors and you have ${e.lengthPoints} total points with length; the economical repeat is natural and nonforcing ${id}.`];
      case 'passAfterPass':
        return [`Opener actually Passed, making no further suit or strength promise. Your limited values do not justify a selected further competitive action, so you can Pass ${id}.`];
      case 'delayedMajor':
        return [`You have ${e.openingLength} cards in opener’s major and ${e.supportPoints} total points with shortage. The initial 1NT concealed limit-raise support; this economical competitive action is nonforcing, not a voluntary jump invitation.${fitText} ${id}`];
      case 'simpleRaisePass':
        return [`Your ${e.supportPoints} total points with shortage are minimum raise values. Opener competed to three; Pass accepts the contract rather than declining an invitation ${id}.`];
      case 'acceptInvitationGame':
        return [`Opener accepted your invitation and placed a natural game. With your ordinary invitational values, Pass accepts the contract ${id}.`];
    }
  }
  if (e !== undefined && e.success) {
    switch (e.kind) {
      case 'economical':
        switch (e.decision) {
          case 'passSecond':
            return [`Opener's economical second suit does not promise extra strength. With ${e.lengthPoints} total points with length and ${e.rebidLength} cards in that suit, you can Pass ${id}.`];
          case 'preferOpening':
            return [`With ${e.lengthPoints} total points with length and ${e.openingLength} cards in opener's first suit, you can prefer opener's original suit over the second suit. This is nonforcing ${id}.`];
          case 'repeatResponse':
            return [`With ${e.responseLength} cards in your original suit and ${e.lengthPoints} total points with length, repeating it is a nonforcing natural signoff ${id}.`];
          case 'inviteNt':
            return [`Your balanced ${e.hcp}-HCP hand invites game with 2NT after opener's economical second suit; opener has not promised extra values ${id}.`];
          case 'gameNt':
            return [`Your balanced ${e.hcp}-HCP hand meets the game range and has the required stopper in the remaining unbid suit for 3NT ${id}.`];
          case 'inviteOpening': case 'inviteSecond': case 'majorSecondInvite':
            return [`Your ${e.supportPoints} shortage-adjusted support points and known fit support a nonforcing game invitation; partner may decline ${id}.`];
          case 'majorSecondGame':
            return [`Your ${e.supportPoints} support points and four-card fit for opener's newly shown major justify bidding game ${id}.`];
          case 'majorSecondPartscore':
            return [`With ${e.lengthPoints} total points with length and four-card support for opener's newly shown major, choose the economical partscore ${id}.`];
        }
        break;
      case 'majorOneNt':
        switch (e.decision) {
          case 'passMajor':
            return [`After your 1NT response, ${e.hcp} HCP and ${e.openingLength} cards in opener's major support stopping in that suit ${id}.`];
          case 'preferMajor':
            return [`After your 1NT response, ${e.hcp} HCP and ${e.openingLength} cards in opener's major support preferring that suit to the new minor.${e.forcingOneNt ? ' Under the forcing-1NT agreement, opener may have manufactured a shorter minor rather than showing a four-card suit.' : ''} ${id}`];
          case 'passSecond':
            return [e.sandwichCall !== undefined
              ? `After the opponent’s intervention, opener’s natural second suit promises four or more cards; your ${e.rebidLength} cards and ${e.hcp} HCP support accepting the known fit ${id}.`
              : `With ${e.hcp} HCP and ${e.rebidLength} cards in opener's second suit, you have the fit required by the selected 1NT-response agreement to Pass ${id}.`];
          case 'inviteMajor': case 'delayedLimitRaise':
            return [`Your ${e.supportPoints} support points show invitational strength with opener's major. This is not a game force; opener may decline ${id}.`];
          case 'longMinor':
            return [`Your minimum ${e.hcp}-HCP response includes a six-card minor; bidding it naturally avoids suggesting a stronger notrump hand ${id}.`];
          case 'inviteNt':
            return [`With ${e.hcp} HCP, balanced distribution, and at most two cards in opener's major, a natural 2NT invites game ${id}.`];
          case 'declineNt':
            return [`Opener's natural 2NT shows 18–19 HCP and invites game. Your balanced ${e.hcp}-HCP hand has ${e.openingLength} cards in opener's major, so Pass declines the invitation ${id}.`];
          case 'acceptNt':
            return [`Opener's natural 2NT shows 18–19 HCP. Your balanced ${e.hcp}-HCP hand and ${e.openingLength} cards in opener's major support choosing 3NT rather than a major-suit game ${id}.`];
          case 'gameMajorAfterNt':
            return [`Opener's natural 2NT shows 18–19 HCP. Your ${e.openingLength}-card support for ${e.openingSuit === 'H' ? 'hearts' : 'spades'} makes an eight-card fit, and ${e.supportPoints} total points with shortage qualify for major-suit game ${id}.`];
          case 'declineJumpMajor':
            return [`Opener's invitational jump to three of the original six-card major is not forcing. Your ${e.hcp} HCP and ${e.openingLength} cards in that major favor Pass and a partscore ${id}.`];
          case 'acceptJumpMajor':
            return [`Opener's jump repeat shows an invitational six-card major. Your ${e.hcp} HCP and ${e.openingLength}-card support establish an eight-card-or-longer fit and justify bidding game ${id}.`];
        }
        break;
      case 'minorOneNt':
        switch (e.decision) {
          case 'passRepeat': case 'passSecond': case 'preferOpening':
            return [`Your balanced 1NT response showed limited values. With ${e.hcp} HCP and a suitable fit, this nonforcing choice stops in opener's natural minor-suit contract ${id}.`];
          case 'decline2Nt':
            return [`Opener's 2NT is an invitation, not a force. Your balanced ${e.hcp}-HCP hand is at the minimum for declining ${id}.`];
          case 'accept2Nt':
            return [`Opener invited game with 2NT. Your balanced ${e.hcp}-HCP hand meets the selected 7–10 HCP acceptance range for 3NT ${id}.`];
          case 'declineJump':
            return [`Opener's six-card minor jump repeat is invitational. With ${e.hcp} HCP you may decline and Pass ${id}.`];
          case 'passGame':
            return [`Opener has already selected game. With ordinary ${e.hcp}-HCP responding values, Pass accepts that contract ${id}.`];
        }
        break;
      case 'twoOverOne':
        switch (e.decision) {
          case 'forcingNt':
            return [`Your balanced ${e.hcp}-HCP hand can describe its shape with natural 2NT without promising an unbid-suit stopper. ${e.knownMajorFit ? 'You also have three-card support for opener\'s known five-card major; that fit remains an alternative to explore.' : 'No eight-card fit with opener\'s major is known from your hand.'} This economical description does not limit your strength. The 2/1 game force remains active ${id}.`];
          case 'gameNt':
            return [`Your balanced ${e.hcp}-HCP hand has game values and the required unbid-suit stoppers for 3NT. ${e.knownMajorFit ? 'Three-card support for opener\'s five-card major also gives an eight-card fit worth considering.' : 'No eight-card opener-major fit is known.'} ${id}`];
          case 'openingMinorRaise': {
            const fit = minorRequirement(candidate, 'guaranteedFit');
            if (fit === undefined) return [];
            return [`Opener has shown at least ${fit.partnerMinimum} diamonds; your ${fit.ownLength} establish at least ${fit.combinedMinimum} combined trumps.  The economical 3D raise shows support without limiting strength and retains the existing game force, leaving room to investigate notrump or slam ${id}.`];
          }
          case 'openingSlowRaise':
            return [`Your ${e.supportPoints} support points and ${e.openingLength}-card support for opener's major qualify for a slower game-forcing raise. Instead of jumping directly to four of opener's major, it leaves room to consider controls and possible slam interest; opener must continue ${id}.`];
          case 'openingGame': case 'secondMajorGame':
            return [`A known major fit and ${e.supportPoints} support points permit a natural game placement. The original 2/1 game force is satisfied ${id}.`];
          case 'repeatResponse':
            return [`With ${e.responseLength} cards in your original response suit, repeating it describes the length without limiting strength while remaining game forcing under 2/1 ${id}.`];
          case 'passReachedGame':
            return [`Opener has already bid a natural game. The 2/1 game force is fulfilled, so Pass does not violate the agreement ${id}.`];
        }
        break;
      case 'negativeDouble': {
        const range = e.minimumNtStrength;
        if (range !== undefined) return [`Your balanced ${e.hcp}-HCP hand opposite opener's public ${range.openerMin}–${range.openerMax} HCP gives ${range.combinedMin}–${range.combinedMax} combined HCP.  Opener's natural 1NT also promises an opposing-suit stopper; with no known major fit, 3NT places game ${id}.`];
        return [`Your balanced ${e.hcp}-HCP hand and basic outside stoppers support natural 3NT after opener's minimum implied-minor rebid.  You have no known major fit; notrump game requires fewer tricks than minor game ${id}.`];
      }
      case 'minorOneLevel': {
        const range = e.minimumNtStrength;
        if (range !== undefined) return [`Your balanced ${e.hcp}-HCP hand opposite opener's ${range.openerMin}–${range.openerMax} HCP gives ${range.combinedMin}–${range.combinedMax} combined HCP, enough for 3NT ${id}.`];
        return [`Your balanced ${e.hcp}-HCP hand and stoppers in both unbid majors support 3NT after opener's ${e.openerRebid === '2C' ? 'club repeat' : 'diamond raise'}. ` +
          (e.openerRebid === '2D' && e.responseLength === 3 ? 'Your three diamonds do not guarantee an eight-card fit. ' : '') + id];
      }
      case 'standardTwoLevel':
        switch (e.decision) {
          case 'repeatResponse':
            return [`With ${e.hcp} HCP and ${e.responseLength} cards in your response suit, repeating it at the three level is nonforcing: the Standard two-level response forced opener to bid only once ${id}.`];
          case 'passRaise':
            return [`Opener raised your suit, and your ${e.supportPoints} support points are minimum values. Under Standard, opener has satisfied the one-round force; you may Pass this partscore ${id}.`];
          case 'preferDiamonds':
            return [`With ${e.hcp} HCP and ${e.openingLength} diamonds, prefer opener's repeated five-card-or-longer diamonds. This is nonforcing after the Standard one-round force has been satisfied ${id}.`];
          case 'passNt': case 'gameNt': {
            const range = e.minimumNtStrength;
            if (range === undefined) return e.decision === 'gameNt' && e.openingSuit === 'D' && e.responseSuit === 'C' &&
              (e.openerRebid === '2D' || e.openerRebid === '3C') ?
              [`Your balanced ${e.hcp}-HCP hand and basic stoppers in both unbid majors support 3NT after opener's ${e.openerRebid === '2D' ? 'diamond repeat' : 'club raise'}.  Notrump game requires fewer tricks than a minor game ${id}.`] : [];
            const strength = `Your balanced ${e.hcp}-HCP hand opposite opener's ${range.openerMin}–${range.openerMax} HCP ` +
              `2NT rebid gives the partnership ${range.combinedMin}–${range.combinedMax} HCP.`;
            return [strength + (e.decision === 'passNt' ?
              ` Standard does not force game, so Pass is reasonable; with marginal game values, 3NT can also deserve consideration ${id}.` :
              ` You have game values, so you can choose 3NT ${id}.`)];
          }
          case 'majorGame':
            return [`Opener raised your heart suit, confirming a fit. Your ${e.supportPoints} support points qualify for game rather than stopping in partscore ${id}.`];
          case 'passGame':
            return [`Opener has already placed the contract in 3NT. With ${e.hcp} HCP, Pass accepts the game rather than suggesting extra strength ${id}.`];
        }
        break;
      case 'strongSecondSuit':
        if (e.decision === 'gameNt') {
          return [`Opener's ${e.forceKind === 'reverse' ? 'reverse forces you to bid again but does not by itself force game' : 'strong jump shift commits the partnership to game'}. Your balanced ${e.hcp}-HCP hand and the stopper in the unbid suit support 3NT ${id}.`];
        }
        return [`Opener's ${e.forceKind === 'reverse' ? 'reverse is forcing for one round' : 'strong jump shift is game forcing'}. With ${e.supportPoints} support points and a fit for the shown major, you can choose major-suit game ${id}.`];
      case 'strongJumpShift': {
        const fit = minorRequirement(candidate, 'guaranteedFit');
        const fitText = fit === undefined ? '' : `Opener has promised at least ${fit.partnerMinimum} ` +
          `${suitPlural(`1${fit.suit}` as Call)}. Your ${fit.ownLength} cards establish a fit of at least ${fit.combinedMinimum} cards. `;
        if (e.decision === 'passGame') {
          return [fitText + `Opener has already reached game. With ${e.hcp} HCP and ` +
            `${fit === undefined ? 'balanced distribution' : 'a known fit'}, Pass accepts the game; ` +
            `the strong jump shift's game force has been fulfilled ${id}.`];
        }
        if (e.decision === 'gameNt') {
          return [`Your balanced ${e.hcp}-HCP hand can place the contract in 3NT opposite opener's ` +
            `2NT rebid. Your strong jump shift already forced game; further slam exploration requires judgment ${id}.`];
        }
        if (e.decision === 'majorFit') {
          return [fitText + `${result.normalizedCall} confirms the fit economically while preserving ` +
            `room for slam exploration. Your strong jump shift already forced game, so opener must ` +
            `continue. Further slam exploration requires judgment ${id}.`];
        }
        // Mention the economical fit-showing alternative only when it actually qualified.
        const economical = getApplicableCandidateCalls(result).find((item) =>
          fit !== undefined && item.call === `3${fit.suit}` &&
          item.callEvidence?.naturalResponderRebid?.kind === 'strongJumpShift' &&
          item.callEvidence.naturalResponderRebid.decision === 'majorFit')?.call;
        const alternative = economical !== undefined
          ? ` An economical ${economical} would also show the fit while leaving more room for slam exploration.` : '';
        return [fitText + (e.openerRebid === '3NT'
          ? `You can choose major-suit game instead of opener's 3NT.`
          : `Your strong jump shift already forced game, so ${result.normalizedCall} is a natural game placement.`) +
          alternative + ` Further slam exploration requires judgment ${id}.`];
      }
    }
  }
  // The remaining ordinary 1NT/2NT cases have declarative conditions rather than
  // a dedicated appliesWhen function; qualify them from the rule result, not guessed ranges.
  const chosen = result.normalizedCall;
  const context = rule.auctionContext;
  // The heart-fit comparisons are specific to the reviewed 1H–1S–2H auction.
  const repeatedHearts = result.ruleDiagnostics.some(({ rule }) =>
    isRepeatedHeartResponderRule(rule) && rule.calls?.includes('3H') === true);
  const repeatComparison = (context.openerRepeatedOpeningSuitAtTwo === true &&
    (chosen === '2NT' || chosen === '3NT' || chosen === '3S')) ||
    (isRepeatedHeartResponderRule(rule) && (chosen === '3H' || chosen === '4H'));
  if (repeatedHearts && repeatComparison) {
    const supported = result.ruleDiagnostics.flatMap((item) => item.candidates)
      .filter((item) => item.ruleApplies && item.call !== chosen)
      .map((item) => item.call);
    if ((chosen === '2NT' && supported.includes('3H')) ||
        (chosen === '3H' && supported.includes('2NT'))) {
      return [`Your balanced ${facts.hcp}-HCP hand can invite 3NT with 2NT, while ` +
        `3H invites game in the known eight-card heart fit (opener has six or more, ` +
        `and you have ${facts.lengths.H}). The heart fit often favors the suit invitation ${id}.`];
    }
    if ((chosen === '3S' && supported.includes('3H')) ||
        (chosen === '3H' && supported.includes('3S'))) {
      return [`With ${facts.lengths.S} spades, 3S invites game by emphasizing your ` +
        `own long suit, while 3H invites in the known eight-card heart fit ` +
        `(opener has six or more hearts, and you have ${facts.lengths.H}). ` +
        `Either invitation can be reasonable ${id}.`];
    }
    if ((chosen === '3NT' && supported.includes('4H')) ||
        (chosen === '4H' && supported.includes('3NT'))) {
      return [`Your balanced ${facts.hcp}-HCP hand can choose 3NT as a legitimate ` +
        `game, while 4H uses the known eight-card heart fit (opener has six or ` +
        `more hearts, and you have ${facts.lengths.H}). The established major ` +
        `fit usually makes 4H attractive, although 3NT can be reasonable ${id}.`];
    }
  }
  const oneLevelMajorResponse = context.responderCall?.kind === 'newSuit' &&
    context.responderCall.level === 1 && context.responderCall.jump === 0 &&
    context.responderCall.strain === 'major';
  if (oneLevelMajorResponse && context.openerRebidCall === '1NT' &&
      (chosen === '2NT' || chosen === '3NT')) {
    const invitation = chosen === '2NT';
    const fiveCardMajor = facts.lengths.H === 5 || facts.lengths.S === 5;
    const base = `Your balanced ${facts.hcp}-HCP hand ${invitation ? 'invites game with 2NT' : 'places game in 3NT'} opposite opener's 12–14 HCP 1NT rebid.`;
    return [base + (fiveCardMajor ?
      ' A five-card responder major may conceal an eight-card fit; many partnerships use New Minor Forcing to investigate three-card opener support. That convention and its follow-up auction are not included in the app.' : '') + ` ${id}`];
  }
  if (oneLevelMajorResponse && context.openerRebidCall === '2NT' &&
      (chosen === '3H' || chosen === '3S')) {
    return [`Your five-card major is not yet known to have an eight-card fit. Showing it at the three level asks opener to choose between major game with three-card support and 3NT; this is forcing to game ${id}.`];
  }
  if (oneLevelMajorResponse && context.openerRebidCall === '2NT' &&
      (chosen === '4H' || chosen === '4S')) {
    return [`With ${facts.lengths.H >= 6 ? facts.lengths.H : facts.lengths.S} cards in your major, an eight-card fit is assured opposite balanced opener; place game in the major ${id}.`];
  }
  return [];
}

/// The explicitly reviewed partnership auction, also applicable in selected competition.
function isRepeatedHeartResponderRule(rule: BidRule): boolean {
  const auction = rule.auctionContext?.auction;
  return rule.kind === 'responderRebid' && auction?.length === 3 &&
    auction[0] === '1H' && auction[1] === '1S' && auction[2] === '2H';
}

/// Explain only the specific requirement of a tested, rejected natural rebid.
export function getNaturalResponderRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  if (result.normalizedCall === 'Double' && result.ruleDiagnostics.some(({ rule }) =>
      rule.auctionContext?.stage === 'responderRebid' &&
      (rule.auctionContext.sandwichOpenerRebidKind !== undefined ||
       rule.auctionContext.sandwichResponseGameForcing !== undefined))) {
    return ['Reopening Doubles in this sandwich auction require partnership and defensive judgment. ' +
      'A cooperative takeout Double and a penalty-oriented Double can have different meanings; BiddyBop does not evaluate this choice.'];
  }
  for (const diagnostic of result.ruleDiagnostics) {
    if (diagnostic.rule.auctionContext?.stage !== 'responderRebid') continue;
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall);
    if (candidate === undefined || candidate.ruleApplies) continue;
    const e = candidate.callEvidence?.naturalResponderRebid;
    const id = `[${diagnostic.rule.id}]`;
    const failedStopper = candidate.callEvidence?.requirements?.find((check) => check.kind === 'stopper' && !check.passed);
    if (failedStopper?.kind === 'stopper' && failedStopper.suit !== undefined) {
      return [`This competitive notrump treatment requires a basic stopper in ${suitPlural(`1${failedStopper.suit}` as Call)}; your hand lacks one ${id}.`];
    }
    if (e?.kind === 'sandwich') {
      if (e.displacedAction === true) return [`Your hand may justify further competition, but the economical action is no longer available at the reviewed level. Further judgment is needed ${id}.`];
      const fit = minorRequirement(candidate, 'guaranteedFit');
      if (fit !== undefined && !fit.passed) return [`Partner’s public minimum and your ${fit.ownLength} cards guarantee only ${fit.combinedMinimum} trumps. BiddyBop uses a known ${fit.required}-card fit for this treatment. Experienced players may make different competitive choices based on working honors, distribution, vulnerability and the auction ${id}.`];
      const failed = candidate.callEvidence?.requirements?.find((check) => !check.passed);
      if (failed?.kind === 'hcp' || failed?.kind === 'totalPoints') return [`BiddyBop uses ${strengthRange(failed, failed.kind === 'totalPoints' ? failed.valuation : undefined)} for this selected treatment; you have ${strengthValue(failed, failed.kind === 'totalPoints' ? failed.valuation : undefined)}. Borderline competitive choices depend on hand and auction judgment ${id}.`];
      if (failed?.kind === 'suitLength') return [`This selected natural continuation requires ${failed.min === failed.max ? `exactly ${failed.min}` : failed.max === undefined ? `at least ${failed.min}` : `${failed.min}–${failed.max}`} cards in ${suitPlural(`1${failed.suit}` as Call)}; you have ${failed.actual} ${id}.`];
      if (failed?.kind === 'goodSuitQuality') return [`BiddyBop uses concentrated honors (${PREEMPT_SUIT_QUALITY}) for an independent competitive suit repeat. Suit texture and playing strength require judgment ${id}.`];
      if (failed?.kind === 'balanced') return [`This selected notrump continuation requires a balanced hand ${id}.`];
      if (result.normalizedCall === 'Pass' && getApplicableCandidateCalls(result).some(({ call }) => call !== 'Pass')) return [`A constructive action qualifies instead of fallback Pass. A cautious Pass may still be reasonable in competitive bridge ${id}.`];
    }
    if (e === undefined) continue;
    if (e.kind === 'standardTwoLevel') {
      if (e.hcp < 11) return [`This Standard continuation requires at least 11 HCP; you have ${e.hcp} ${id}.`];
      if (e.decision === 'repeatResponse' && e.responseLength < 6) {
        return [`Repeating your response suit nonforcing requires six cards; you have ${e.responseLength} ${id}.`];
      }
      if (e.decision === 'passNt' && !e.balanced) {
        return [`Passing opener's minimum 2NT rebid requires balanced distribution in this selected Standard treatment ${id}.`];
      }
      if (e.decision === 'passNt' && e.hcp > 12) {
        return [`Your ${e.hcp} HCP exceed the selected 11–12 HCP minimum range for passing 2NT; consider game ${id}.`];
      }
      if (e.decision === 'gameNt' && e.hcp < 13) {
        return [`This selected 3NT placement needs at least 13 HCP; you have ${e.hcp} ${id}.`];
      }
      continue;
    }
    if (e.kind === 'majorOneNt' &&
        (e.decision === 'declineNt' || e.decision === 'acceptNt' ||
         e.decision === 'gameMajorAfterNt' || e.decision === 'declineJumpMajor' ||
         e.decision === 'acceptJumpMajor')) {
      const ntChoice = e.decision === 'declineNt' || e.decision === 'acceptNt' ||
        e.decision === 'gameMajorAfterNt';
      if (e.openerRebid !== (ntChoice ? 'ntInvite' : 'jumpRepeat')) continue;
      const failed = candidate.callEvidence?.requirements?.find((item) => !item.passed);
      if (failed === undefined) continue;
      if (failed.kind === 'hcp') {
        return [`${result.normalizedCall} after opener's ${ntChoice ? '2NT' : 'three-level major'} invitation requires ${strengthRange(failed)}; you have ${failed.actual} HCP ${id}.`];
      }
      if (failed.kind === 'balanced') {
        return [`${result.normalizedCall} after opener's 2NT invitation requires balanced distribution; your hand is not balanced ${id}.`];
      }
      if (failed.kind === 'suitLength') {
        const needed = failed.exact !== undefined ? `exactly ${failed.exact}` :
          failed.min !== undefined ? `at least ${failed.min}` : `at most ${failed.max}`;
        return [`${result.normalizedCall} requires ${needed} cards in opener's ${e.openingSuit === 'H' ? 'hearts' : 'spades'}; you have ${failed.actual} ${id}.`];
      }
      if (failed.kind === 'totalPoints') {
        return [`${result.normalizedCall} after opener's 2NT invitation requires 11–12 total points with shortage; you have ${failed.actual} ${id}.`];
      }
      continue;
    }
    if (e.kind === 'strongSecondSuit') {
      if (e.decision === 'gameNt') {
        if (!e.balanced) return [`3NT after this strong second suit requires balanced distribution ${id}.`];
        if (e.missingStoppers?.length) {
          return [`3NT requires a stopper in the unbid suit; your hand lacks one in ${e.missingStoppers.join(' and ')} ${id}.`];
        }
      }
      if (e.decision === 'majorGame' && e.rebidLength < 4 &&
          (e.forceKind === 'reverse' || e.openingLength < 3)) {
        return [`This major-suit game needs a known fit, normally four cards in opener's new major ${id}.`];
      }
      continue;
    }
    if (e.kind === 'strongJumpShift') {
      const hcp = minorRequirement(candidate, 'hcp');
      if (hcp !== undefined && !hcp.passed) {
        if (hcp.max !== undefined && hcp.actual > hcp.max) {
          return [`Opener has already reached game, so Pass does not violate the game force. With ` +
            `${hcp.actual} HCP, deciding whether to stop or explore slam requires further judgment ${id}.`];
        }
        return [`Your original strong jump shift promised at least ${hcp.min} HCP; you have ${hcp.actual} ${id}.`];
      }
      const fit = minorRequirement(candidate, 'guaranteedFit');
      if (fit !== undefined) {
        const suit = suitPlural(`1${fit.suit}` as Call);
        if (fit.partnerMinimum === 0) {
          return [`Opener has not promised length in ${suit}. Choosing game on your own suit's ` +
            `playing strength without a known fit requires further judgment ${id}.`];
        }
        if (!fit.passed) {
          const treatment = e.decision === 'majorFit' ? 'three-level fit confirmation' : 'major-suit game';
          return [`Opener has promised at least ${fit.partnerMinimum} ${suit}, and you have ` +
            `${fit.ownLength}. That guarantees only ${fit.combinedMinimum} cards; the selected ` +
            `${treatment} requires a known eight-card fit ${id}.`];
        }
        // A legal change between already-bid major games is not merely fulfilling a game force.
        if (e.decision === 'majorGame') {
          return [`Opener has already chosen a major game. Selecting between the major contracts ` +
            `requires further judgment ${id}.`];
        }
      }
      if (e.knownMajorFit === true) {
        const games = [...new Set(getApplicableCandidateCalls(result).filter(({ call }) =>
          call === '4H' || call === '4S').map(({ call }) => call))];
        return [`A known eight-card major fit favors ${games.length > 0 ? games.join(' or ') : 'major-suit game'} ` +
          `over the selected notrump placement. Other strain choices require judgment ${id}.`];
      }
      if (!e.balanced) {
        return [`The selected notrump game treatment requires balanced distribution; your hand is not balanced ${id}.`];
      }
      continue;
    }
    if (e.kind !== 'twoOverOne' ||
        (e.decision !== 'forcingNt' && e.decision !== 'gameNt')) continue;
    if (!e.balanced) return [`Natural ${result.normalizedCall} in this 2/1 auction requires a balanced hand ${id}.`];
    if (e.hcp < 13 || e.hcp > 16) {
      return [`This selected 2/1 notrump continuation requires 13–16 HCP; you have ${e.hcp} ${id}.`];
    }
    const repeatedMajor = (e.openingSuit === 'H' || e.openingSuit === 'S') &&
      e.openerRebid === `2${e.openingSuit}` && e.openingLength >= 2;
    if (repeatedMajor) {
      const fitCalls = [...new Set(getApplicableCandidateCalls(result).filter((item) => {
        const decision = item.callEvidence?.naturalResponderRebid;
        return decision?.kind === 'twoOverOne' &&
          (decision.decision === 'openingGame' || decision.decision === 'openingSlowRaise');
      }).map((item) => item.call))];
      if (fitCalls.length > 0) {
        const major = suitPlural(`1${e.openingSuit}` as Call);
        return [`Opener's ${e.openerRebid} rebid shows at least six ${major}. Your ` +
          `${e.openingLength} ${major} establish a fit of at least ` +
          `${6 + e.openingLength} cards, so the selected guidance favors ` +
          `${fitCalls.join(' or ')} rather than natural ` +
          `${result.normalizedCall}. This preference ` +
          `does not mean notrump is always wrong ${id}.`];
      }
    }
    if (e.decision === 'forcingNt') {
      return [`Natural 2NT remains game forcing and does not require an unbid-suit stopper. This selected continuation also requires an appropriate opener rebid and no two-card fit after opener repeats a six-card major ${id}.`];
    }
    if (e.missingStoppers?.length) {
      return [`3NT requires a stopper in each unbid suit; your hand lacks a stopper in ${e.missingStoppers.join(' and ')} [${diagnostic.rule.id}].`];
    }
    return [];
  }
  return [];
}

/// An evaluated responder Pass can break a publicly established force even when
/// the available natural rebids require further judgment.
export function getResponderForcingPassFailureLines(result: BidEvalResult,
    stage: BidStage | null): string[] {
  if (stage !== 'responderRebid' || result.forceViolatedByPass === null) return [];
  if (result.forceViolatedByPass.kind === 'gameForce') {
    return ['The partnership has established a game force but has not yet bid ' +
      'at game level, so responder cannot Pass here.'];
  }
  return ["Opener's preceding forcing rebid requires responder to bid again. " +
    'Pass cannot satisfy the one-round force.'];
}

///
//// Conventional responder rebids and major game-try decisions
///

/// Use the actual candidate evidence; the rule's ordinary meaning and guidance
/// remain visible below this hand-specific teaching sentence.
export function getConventionalResponderRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === rule.id);
  const candidate = diagnostic?.candidates.find((item) =>
    item.call === result.normalizedCall && item.ruleApplies);
  const e = candidate?.callEvidence?.conventionalResponderRebid;
  if (e === undefined || !e.success) return [];
  const id = `[${rule.id}]`;
  switch (e.kind) {
    case 'majorGameTry': {
      const answer = e.decision === 'accept' ? 'accept with four' : 'decline at three';
      if (e.helpSuit === null) {
        return [`Your ${e.supportPoints} support points ${answer} of the agreed major. Opener's 2NT was a balanced game invitation.${e.supportPoints === 8 ? ' With eight points both answers are judgment choices.' : ''} ${id}`];
      }
      return [`Your ${e.supportPoints} support points ${answer} of the agreed major after opener's help-suit try in ${suitPlural(`1${e.helpSuit}` as Call)}. ${e.supportPoints === 8 ?
        (e.usefulHelp ? 'Useful honor strength or shortness in that suit favors game.' :
          'Without useful honors or shortness in that suit, stopping below game is reasonable.') :
        (e.decision === 'accept' ? 'Your upper-range support values justify game.' :
          'Your minimum support values favor partscore.')} ${id}`];
    }
    case 'ntConvention': {
      const fit = e.fitFound && e.major !== null;
      if (e.decision === 'stayman2NtGameNt') {
        return [`Stayman did not establish an eight-card major-suit fit. With ${e.hcp} HCP, ` +
          `no void and no five-card major to explore, choose 3NT ${id}.`];
      }
      if (e.decision.startsWith('stayman')) {
        return [`Stayman ${fit ? `found a major-suit fit in ${e.major === 'H' ? 'hearts' : 'spades'}` :
          'did not establish an eight-card major-suit fit'}. With ${e.hcp} HCP, ${e.decision.includes('Invite') ?
          'invite game' : 'choose game'} in ${fit ? 'the agreed major' : 'notrump'}. ${id}`];
      }
      if (e.decision === 'transferPass') {
        return [`Opener completed the transfer to ${e.major === 'H' ? 'hearts' : 'spades'}; your ${e.majorLength}-card major and ${e.hcp} HCP favor playing there at the current level ${id}.`];
      }
      if (e.decision === 'transferInviteMajor') {
        return [`Your ${e.majorLength}-card ${e.major === 'H' ? 'heart' : 'spade'} suit establishes a major fit. With ${e.hcp} HCP, invite game at the three level ${id}.`];
      }
      if (e.decision === 'transferGameMajor') {
        return [`Your ${e.majorLength}-card ${e.major === 'H' ? 'heart' : 'spade'} suit and ${e.hcp} HCP support major game. Under these agreements, the natural four-level continuation is available without a Texas transfer ${id}.`];
      }
      return [`You have ${e.hcp} HCP, ${e.balanced ? 'balanced' : 'semi-balanced'} distribution and exactly five cards in the transferred ${e.major === 'H' ? 'heart' : 'spade'} suit. ${e.decision === 'transferInviteNt' ?
        '2NT invites game' : '3NT offers game'} while allowing opener to choose the major with three-card support ${id}.`];
    }
    case 'strongTwoC':
      if (e.decision === 'passMinimumNt') {
        return [`After the waiting 2D, opener's balanced 2NT rebid shows 22–24 HCP and is not forcing. With only ${e.hcp} HCP, Pass is reasonable ${id}.`];
      }
      if (e.decision === 'gameMinimumNt') {
        return [`Your balanced ${e.hcp}-HCP hand has enough for 3NT opposite opener's 22–24 HCP 2NT rebid; the waiting 2D did not deny useful values ${id}.`];
      }
      if (e.decision === 'positiveMajorGame') {
        return [`Your positive response showed ${e.majorLength} cards in ${e.major === 'H' ? 'hearts' : 'spades'}, and opener raised that major to establish a fit. With ${e.hcp} HCP, place the game in the agreed suit ${id}.`];
      }
      return [`Opener has already reached natural 3NT after strong 2C. Your ${e.hcp}-HCP hand can accept that game; stronger holdings may deserve slam investigation ${id}.`];
    case 'majorSupport':
      if (e.decision.startsWith('jacoby2NT')) {
        return [`Your Jacoby 2NT established a game force and ${e.majorLength}-card support for opener's ${e.major === 'H' ? 'hearts' : 'spades'}. ${e.openerRebid === '3NT' ?
          "Opener's 3NT describes medium strength by agreement; it is not a notrump contract to Pass." :
          e.openerRebid === `4${e.major}` ? 'Opener has already placed the contract in major game.' :
            "Opener's descriptive rebid requires a reply."} ${e.decision.endsWith('returnToGame') ?
          'Return to the agreed major with ordinary game-going values.' : 'You may Pass the agreed major game.'} ${id}`];
      }
      return [`Your splinter showed ${e.majorLength}-card support for opener's ${e.major === 'H' ? 'hearts' : 'spades'} and established a game force. ${e.decision.endsWith('passGame') ?
        'Opener has already bid major game, so Pass is permitted.' :
        "Opener's continuation remains forcing; choose four of the agreed major with ordinary game-going values."} ${id}`];
    case 'openerSplinter':
      return [`Opener's splinter showed support for your ${e.major === 'H' ? 'heart' : 'spade'} suit and shortness in ${suitPlural(`1${e.shortSuit}` as Call)}; the short-suit bid is not natural. With ${e.supportPoints} support points, return to major game. Honors opposite opener's shortness may be less useful for slam ${id}.`];
  }
}

/// Explain a forcing Pass only when the evaluator has actually qualified a
/// competing conventional continuation in this auction.
export function getConventionalResponderRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const qualified = result.ruleDiagnostics.flatMap((diagnostic) => diagnostic.candidates
    .filter((candidate) => candidate.ruleApplies &&
      candidate.callEvidence?.conventionalResponderRebid?.success === true));
  if (result.normalizedCall === 'Pass') {
    const candidate = qualified.find((item) => {
      const family = item.callEvidence?.conventionalResponderRebid?.kind;
      return family === 'majorGameTry' || family === 'majorSupport' || family === 'openerSplinter';
    });
    const e = candidate?.callEvidence?.conventionalResponderRebid;
    if (e?.kind === 'majorGameTry') {
      return [`Opener's game try requires a reply in the agreed ${e.major === 'H' ? 'heart' : 'spade'} suit. With ${e.supportPoints} support points, choose three or four of that suit [${candidate!.rule.id}].`];
    }
    if (e?.kind === 'majorSupport') {
      if (e.decision.startsWith('jacoby2NT') && e.openerRebid === '3NT') {
        return [`Opener's 3NT after Jacoby 2NT is artificial medium-strength information, not a signoff. The agreed major remains trump, and responder still owes a reply [${candidate!.rule.id}].`];
      }
      return [`Opener's descriptive rebid is not a signoff in the agreed major. The ${e.decision.startsWith('jacoby2NT') ? 'Jacoby 2NT' : 'splinter'} treatment requires a reply [${candidate!.rule.id}].`];
    }
    if (e?.kind === 'openerSplinter') {
      return [`Opener's splinter is a forcing description of shortness in ${suitPlural(`1${e.shortSuit}` as Call)}, not a natural signoff. Return to the agreed major rather than Pass [${candidate!.rule.id}].`];
    }
    // An invitational or game-going convention continuation is supported by the
    // candidate's evaluated hand, not by assuming that Pass is always wrong.
    const ntCandidate = qualified.find((item) => {
      const evidence = item.callEvidence?.conventionalResponderRebid;
      return evidence?.kind === 'ntConvention' && evidence.decision !== 'transferPass';
    });
    const nt = ntCandidate?.callEvidence?.conventionalResponderRebid;
    if (nt !== undefined && ntCandidate !== undefined) {
      const invitation = nt.decision.includes('Invite');
      const level = invitation ? 'invite game' : 'bid game';
      const id = `[${ntCandidate.rule.id}]`;
      if (nt.decision.startsWith('stayman')) {
        if (nt.fitFound && nt.major !== null) {
          return [`Stayman found an eight-card ${nt.major === 'H' ? 'heart' : 'spade'} fit. With ${nt.hcp} HCP, this hand qualifies to ${level} in that major rather than Pass ${id}.`];
        }
        return [`Stayman did not find a major fit. With ${nt.hcp} HCP, the supported ${ntCandidate.call} continuation ${invitation ? 'invites' : 'bids'} notrump game rather than Pass ${id}.`];
      }
      if (nt.decision.startsWith('transfer')) {
        if (nt.decision.endsWith('Major')) {
          return [`The completed transfer and your ${nt.majorLength}-card ${nt.major === 'H' ? 'heart' : 'spade'} suit establish a major fit. With ${nt.hcp} HCP, ${ntCandidate.call} ${invitation ? 'invites' : 'bids'} game instead of stopping in partscore ${id}.`];
        }
        return [`With a ${nt.balanced ? 'balanced' : 'semi-balanced'} ${nt.hcp}-HCP hand and five ${nt.major === 'H' ? 'hearts' : 'spades'} after the transfer, ${ntCandidate.call} ${invitation ? 'invites' : 'offers'} notrump game while allowing opener to choose the major with three-card support ${id}.`];
      }
    }
  }
  // A tested near miss can be explained without inferring an unsupported rule.
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies &&
      item.callEvidence?.conventionalResponderRebid !== undefined);
    const e = candidate?.callEvidence?.conventionalResponderRebid;
    if (e === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    if (e.kind === 'majorGameTry' && e.supportPoints >= 6 && e.supportPoints <= 10) {
      return [`With ${e.supportPoints} support points, ${e.helpSuit === null ?
        'opener\'s balanced 2NT invitation leaves judgment at eight points' :
        `the ${suitPlural(`1${e.helpSuit}` as Call)} help-suit try ${e.usefulHelp ? 'has useful support' : 'lacks useful support'}`}. The selected guidance does not support ${result.normalizedCall} here ${id}.`];
    }
    if (e.kind === 'ntConvention' && e.decision === 'stayman2NtGameNt' &&
        !e.fitFound && (e.noVoid === false || e.noFiveCardMajor === false)) {
      const reasons: string[] = [];
      if (e.noVoid === false) reasons.push('A void calls for additional strain judgment.');
      if (e.noFiveCardMajor === false) reasons.push('Stayman has not resolved the possible fit in your five-card-or-longer major.');
      return [`${reasons.join(' ')} This 3NT continuation is not automatically selected ${id}.`];
    }
    if (e.kind === 'ntConvention' && e.decision === 'transferGameNt' &&
        e.balancedOrSemiBalanced !== undefined &&
        (!e.balancedOrSemiBalanced || e.noOtherFour === false)) {
      return [`After a 2NT transfer, offering 3NT requires balanced or semi-balanced shape ` +
        `and fewer than four cards in the other major. ${!e.balancedOrSemiBalanced ?
          'Your shape requires further judgment.' : 'Your other major remains to be explored.'} ${id}.`];
    }
    if (e.kind === 'ntConvention' && e.decision.startsWith('stayman') && !e.fitFound &&
        (result.normalizedCall === '3H' || result.normalizedCall === '3S' ||
         result.normalizedCall === '4H' || result.normalizedCall === '4S')) {
      return [`Stayman did not establish an eight-card major-suit fit, so the selected major raise is not supported ${id}.`];
    }
    if (e.kind === 'strongTwoC' && e.decision === 'passMinimumNt' && e.hcp > 2) {
      return [`Opener's balanced 2NT rebid shows 22–24 HCP. The selected Pass treatment requires at most 2 HCP; you have ${e.hcp} ${id}.`];
    }
  }
  return [];
}

///
//// Opener's rebid after responder raises the original suit
///

/// Describe only the evaluated protection and strength, keeping promised and actual
/// stoppers separate.  A partial queen may need help; a long suit is not a sure trick count.
function getOpenerNtInvitationLines (candidate: CandidateCallMatch): string[] {
  const e = candidate.callEvidence?.openerNtInvitation;
  const protection = candidate.callEvidence?.ntProtection;
  const hcp = minorRequirement(candidate, 'hcp');
  if (e === undefined || protection === undefined || hcp === undefined) return [];
  const id = `[${candidate.rule.id}]`;
  const route = e.longMinor && !e.ordinary ? `${e.openingLength} ${suitPlural(`1${e.openingSuit}` as Call)} ` +
    'headed by AKQJ and basic stoppers in every outside suit' :
    e.ordinaryShapeRequired ? 'suitable NT shape and selected suit protection' : 'selected partnership suit protection';
  const lines = [`Responder's natural 2NT shows 11–12 HCP and balanced distribution.  ` +
    `Your ${hcp.actual} HCP meet the ${strengthRange(hcp)} range; ${route} qualifies for 3NT ${id}.`];
  const laterStoppers: string[] = [];
  for (const check of candidate.callEvidence?.requirements ?? []) {
    if (check.kind === 'stopper' && check.passed && check.suit !== undefined)
      laterStoppers.push(`You also have a basic stopper in ${suitPlural(`1${check.suit}` as Call)}, ` +
        `the suit introduced after responder's NT bid ${id}.`);
  }
  lines.push(...getNtProtectionSupportLines(candidate, 'Responder', 'competitive 2NT', laterStoppers));
  return lines;
}

function getOpenerNtInvitationFailureLines (result: BidEvalResult): string[] {
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall &&
      !item.ruleApplies && item.callEvidence?.openerNtInvitation !== undefined);
    const e = candidate?.callEvidence?.openerNtInvitation;
    const protection = candidate?.callEvidence?.ntProtection;
    if (candidate === undefined || e === undefined || protection === undefined) continue;
    const id = `[${candidate.rule.id}]`;
    const lines: string[] = [];
    const hcp = minorRequirement(candidate, 'hcp');
    if (hcp !== undefined && !hcp.passed) lines.push(`This acceptance requires ${strengthRange(hcp)}; you have ${hcp.actual} HCP ${id}.`);
    for (const check of candidate.callEvidence?.requirements ?? []) {
      if (check.kind === 'stopper' && !check.passed && check.suit !== undefined)
        lines.push(`The opponent introduced ${suitPlural(`1${check.suit}` as Call)} after responder's NT bid.  ` +
          `Your own basic stopper is required ${id}.`);
    }
    if (!e.ordinary && !e.longMinor) {
      if (e.ordinaryShapeRequired && !e.noVoid) lines.push(`Responder has not promised protection for your void; ` +
        `this treatment does not recommend NT with a void ${id}.`);
      else if (e.ordinaryShapeRequired && !e.ordinaryShape) lines.push(`The ordinary acceptance requires balanced or semi-balanced shape ${id}.`);
      lines.push(...getNtProtectionFailureLines(candidate, 'responder'));
      if (e.longMinorAllowed && e.openingLength >= 7 && !e.ordinaryShape)
        lines.push(`The narrow long-minor exception requires AKQJ, no void and basic stoppers in every outside suit.  ` +
          `Other suit quality, entries and partner's unpromised honors require judgment ${id}.`);
    }
    if (lines.length > 0) return lines;
  }
  return [];
}

/// Explain strong game placement using the stored requirements and public promises.
function getOpenerNaturalOneNtGameLines (candidate: CandidateCallMatch): string[] {
  const hcp = minorRequirement(candidate, 'hcp');
  if (hcp === undefined) return [];
  const id = `[${candidate.rule.id}]`;
  const laterStoppers = (candidate.callEvidence?.requirements ?? []).flatMap((check) =>
    check.kind === 'stopper' && check.passed && check.suit !== undefined ?
      [`You have a basic stopper in ${suitPlural(`1${check.suit}` as Call)}, ` +
        `the suit introduced after responder's NT bid ${id}.`] : []);
  return [`Responder's natural 1NT shows 6–10 HCP and balanced distribution. ` +
    `Your ${hcp.actual} HCP meet the ${strengthRange(hcp)} range; semi-balanced (not strictly balanced) shape and selected ` +
    `partnership suit protection qualify for natural 3NT ${id}.`,
    ...getNtProtectionSupportLines(candidate, 'Responder', 'competitive 1NT', laterStoppers)];
}

/// Use the same stored checks for rejected calls, including sandwich continuations.
function getOpenerNaturalOneNtGameFailureLines (result: BidEvalResult): string[] {
  if (result.normalizedCall !== '3NT' || result.userCallMatchingRules.length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === '3NT' && !item.ruleApplies &&
      item.rule.kind === 'openerRebid' && item.callEvidence?.ntProtection !== undefined &&
      item.callEvidence.openerNtInvitation === undefined);
    if (candidate === undefined) continue;
    const id = `[${candidate.rule.id}]`;
    const lines: string[] = [];
    for (const check of candidate.callEvidence?.requirements ?? []) {
      if (check.passed) continue;
      if (check.kind === 'hcp') lines.push(`This game placement requires ${strengthRange(check)}; you have ${check.actual} HCP ${id}.`);
      if (check.kind === 'rebidShape') lines.push(`This game placement requires semi-balanced but not strictly balanced shape ${id}.`);
      if (check.kind === 'stopper' && check.suit !== undefined)
        lines.push(`The opponent introduced ${suitPlural(`1${check.suit}` as Call)} after responder's NT bid; ` +
          `your own basic stopper is required ${id}.`);
    }
    lines.push(...getNtProtectionFailureLines(candidate, 'responder'));
    if (lines.length > 0) return lines;
  }
  return [];
}

/// The defensive family explanations still describe their original strength requirements.
function getDefensiveNtProtectionFailureLines (result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  return result.ruleDiagnostics.flatMap(({ candidates }) => candidates.filter((candidate) =>
    candidate.call === result.normalizedCall && !candidate.ruleApplies &&
    candidate.callEvidence?.openerNtInvitation === undefined &&
    candidate.callEvidence?.ntProtection !== undefined).flatMap((candidate) =>
      getNtProtectionFailureLines(candidate, 'advancer')));
}

/// Report the stored protection assessment; partner's bid is not evidence about a hidden hand.
function getNtProtectionSupportLines (candidate: CandidateCallMatch, partnerName: 'Responder' | 'Advancer',
    partnerCall: string, additionalLines: string[] = []): string[] {
  const protection = candidate.callEvidence?.ntProtection;
  if (protection === undefined) return [];
  const id = `[${candidate.rule.id}]`;
  const lines: string[] = [];
  const own = protection.holdings.filter((holding) => holding.ownStopper)
    .map((holding) => suitPlural(`1${holding.suit}` as Call));
  const partner = protection.holdings.filter((holding) => holding.partnerStopper)
    .map((holding) => suitPlural(`1${holding.suit}` as Call));
  const missing = protection.holdings.filter((holding) => !holding.ownStopper && !holding.partnerStopper);
  if (own.length > 0) lines.push(`Your basic stoppers: ${own.join(', ')} ${id}.`);
  if (partner.length > 0) lines.push(`${partnerName}'s ${partnerCall} promised protection in ${partner.join(' and ')}; ` +
    `you need not duplicate that stopper ${id}.`);
  lines.push(...additionalLines);
  if (protection.excludedSuit !== null) lines.push(`Your long ${suitPlural(`1${protection.excludedSuit}` as Call)} ` +
    `are a possible source of tricks, not a guaranteed running suit ${id}.`);
  for (const holding of missing) lines.push(`Your ${holding.partialQueen ? 'Qx partial stopper' : `${holding.length}-card unstopped holding`} ` +
    `in ${suitPlural(`1${holding.suit}` as Call)} may need help from ${partnerName.toLowerCase()}.  ` +
    `The selected treatment allows this one weakness; balance alone does not promise specific honors ${id}.`);
  return lines;
}

/// A failed protection check is a teaching constraint, not proof that NT cannot make.
function getNtProtectionFailureLines (candidate: CandidateCallMatch, partnerName: 'responder' | 'advancer'): string[] {
  const protection = candidate.callEvidence?.ntProtection;
  if (protection === undefined || protection.passed) return [];
  const id = `[${candidate.rule.id}]`;
  const lines: string[] = [];
  const missing = protection.holdings.filter((holding) => !holding.ownStopper && !holding.partnerStopper);
  for (const holding of missing.filter((holding) => holding.length <= 2 && !holding.partialQueen))
    lines.push(`Your ${holding.length === 0 ? 'void' : holding.length === 1 ? 'singleton' : 'doubleton'} ` +
      `in ${suitPlural(`1${holding.suit}` as Call)} lacks a basic stopper or a public stopper promise from ${partnerName} ${id}.`);
  if (missing.length > 1) lines.push(`The selected treatment permits at most one unstopped assessed suit; ` +
    `${missing.map((holding) => suitPlural(`1${holding.suit}` as Call)).join(' and ')} lack established protection ${id}.`);
  return lines;
}

/// Explain the actual qualified path; a strong long minor is a potential trick source,
/// not a promise that every card will cash or that partner has the missing honors.
function getMinorRaisePlacementLines (candidate: CandidateCallMatch): string[] {
  const e = candidate.callEvidence?.minorRaisePlacement;
  const points = minorRequirement(candidate, 'totalPoints');
  const hcp = minorRequirement(candidate, 'hcp');
  if (e === undefined || points === undefined || hcp === undefined) return [];
  const id = `[${candidate.rule.id}]`;
  const strength = `Your ${hcp.actual} HCP and ${points.actual} total points with ${points.valuation} `;
  if (e.kind === 'minor') {
    const fit = minorRequirement(candidate, 'guaranteedFit');
    if (fit === undefined) return [];
    return [`${strength} meet the selected minor-game strength requirement.  Partner promises at least ` +
      `${fit.partnerMinimum} ${suitPlural(`1${fit.suit}` as Call)}; your ${fit.ownLength} guarantee ` +
      `at least ${fit.combinedMinimum} trumps.  Your shortness adds offensive value in the known fit.  ` +
      `${candidate.call} is a natural game placement; eleven tricks and control of fast losers still require judgment ${id}.`];
  }
  const stopped = e.outside.filter((holding) => holding.stopped)
    .map((holding) => suitPlural(`1${holding.suit}` as Call)).join(', ');
  const route = e.ordinary ? 'balanced or semi-balanced shape and the selected outside-suit protection' :
    `${e.minorLength} ${suitPlural(`1${e.suit}` as Call)} headed by AKQJ and basic protection in every outside suit.  ` +
    'The strong long minor is a potential source of tricks despite the unusual distribution';
  return [`${strength} qualify for game with ${route}.  Basic stoppers: ${stopped}.  ` +
    `3NT needs nine tricks, not eleven.  Stoppers are approximations; the missing honors and entries ` +
    `in partner's hand are not promised by the raise ${id}.`];
}

/// Report the attempted placement's actual failed checks, including why neither NT path
/// qualifies, rather than assuming the rejected call is always wrong in bridge.
function getMinorRaisePlacementFailureLines (result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0) return [];
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === result.normalizedCall &&
      !item.ruleApplies && item.callEvidence?.minorRaisePlacement !== undefined);
    const e = candidate?.callEvidence?.minorRaisePlacement;
    if (candidate === undefined || e === undefined) continue;
    const reasons: string[] = [];
    const id = `[${candidate.rule.id}]`;
    const hcp = minorRequirement(candidate, 'hcp');
    const points = minorRequirement(candidate, 'totalPoints');
    if (hcp !== undefined && !hcp.passed) reasons.push(`The selected treatment requires ${strengthRange(hcp)}; you have ${hcp.actual} HCP ${id}.`);
    if (points !== undefined && !points.passed) reasons.push(`The selected treatment requires ${strengthRange(points, points.valuation)}; ` +
      `you have ${points.actual} total points with ${points.valuation} ${id}.`);
    if (e.kind === 'minor') {
      const fit = minorRequirement(candidate, 'guaranteedFit');
      if (fit !== undefined && !fit.passed) reasons.push(`Your ${fit.ownLength} cards plus partner's public minimum of ` +
        `${fit.partnerMinimum} guarantee only ${fit.combinedMinimum} trumps; this treatment requires ${fit.required} ${id}.`);
      if (!e.shortness) reasons.push(`The distributional minor-game treatment requires a singleton or void ${id}.`);
    } else {
      if (!e.noVoid) reasons.push(`Your void has no stopper of its own; the natural minor raise has not promised one in that suit.  ` +
        `BiddyBop does not recommend 3NT here with a void ${id}.`);
      else if (!e.ordinary && !e.longMinor) {
        if (!e.ordinaryShape) reasons.push(`The ordinary 3NT treatment requires balanced or semi-balanced shape ${id}.`);
        if (e.outside.filter((holding) => holding.stopped).length < 2) reasons.push(`The ordinary treatment requires basic stoppers in at least two outside suits ${id}.`);
        const weakDoubletons = e.outside.filter((holding) => holding.length === 2 && !holding.stopped)
          .map((holding) => suitPlural(`1${holding.suit}` as Call));
        if (weakDoubletons.length > 0) reasons.push(`Your outside doubleton in ${weakDoubletons.join(' and ')} lacks the selected basic stopper ${id}.`);
        if (e.longMinorAllowed && e.minorLength >= 7) {
          const missing = e.outside.filter((holding) => !holding.stopped)
            .map((holding) => suitPlural(`1${holding.suit}` as Call));
          reasons.push('The narrow long-minor exception requires seven or more cards headed by AKQJ and basic protection in every outside suit.  ' +
            (!e.solid ? 'Your minor lacks at least one of these top honors.  ' : '') +
            (missing.length > 0 ? `Outside protection is missing in ${missing.join(' and ')}.  ` : '') +
            `A less solid suit or reliance on partner for a stopper or entry requires judgment ${id}.`);
        }
      }
      const opponentStopper = minorRequirement(candidate, 'stopper');
      if (opponentStopper !== undefined && !opponentStopper.passed && opponentStopper.suit !== undefined)
        reasons.push(`The competitive treatment also requires a basic stopper in the opponent's ${suitPlural(`1${opponentStopper.suit}` as Call)} ${id}.`);
    }
    return reasons;
  }
  return [];
}

/// Natural simple and limit raises, including their ordinary rules reused in competition.
function isOpenerRaiseRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && (context.openerStrain === 'minor' || context.openerStrain === 'major') &&
    context.responderCall?.kind === 'raise' &&
    ((context.responderCall.level === 2 && context.responderCall.jump === 0) ||
     (context.responderCall.level === 3 && context.responderCall.jump === 1));
}


/// A matched rule supplies the meaning; these actual hand facts explain its qualification.
export function getOpenerRaiseRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isOpenerRaiseRule(rule)) return [];
  const candidate = result.ruleDiagnostics.find((item) => item.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  if (candidate === undefined) return [];
  const id = rule.id;
  const call = candidate.call;
  const suitLength = facts.lengths[call.slice(-1) as keyof HandFacts['lengths']];
  const valuation = openerRaiseValue(rule, facts);
  const major = rule.auctionContext?.openerStrain === 'major';
  const limit = rule.auctionContext?.responderCall?.level === 3;
  const categories = rule.callCategory ?? [];
  let reason: string;
  if (!major && !limit && call === 'Pass') {
    reason = 'Responder’s natural raise to two of the minor is nonforcing. ' +
      'With 12–16 length-adjusted points, stopping in the partscore is reasonable.';
  } else if (!major && !limit && categories.includes('invitational')) {
    reason = 'With 17–18 length-adjusted points, raising the agreed minor to three ' +
      'invites game. Responder can decline; 3NT is normally the more attractive minor-fit game.';
  } else if (!major && limit && call === 'Pass') {
    reason = 'Responder’s natural jump raise to three of the minor invites game. ' +
      'A 12–13-point minimum can decline and stop at the three level.';
  } else if (major && limit && call === 'Pass') {
    reason = 'Responder’s jump raise invites game with approximately 11–12 support points. ' +
      'At 12–13 support points, declining is legitimate; at exactly 13 the game ' +
      'raise also qualifies, so working honors and trump texture matter.';
  } else if (major && limit && categories.includes('signoff')) {
    reason = 'Responder has invited major-suit game. At 14 or more support points ' +
      'the app accepts; exactly 13 is a judgment boundary where Pass also qualifies. ' +
      'Shortage is relevant because the major fit is established.';
  } else if (major && !limit && call === 'Pass') {
    reason = 'Responder’s simple raise shows limited support and is not forcing. ' +
      'With 12–16 support points, opener need not continue toward game.';
  } else if (isOpenerVoluntaryThreeMajorRaise(rule)) {
    reason = `With ${suitLength} trumps and 17–18 support points, voluntary ${call} ` +
      'after two opponent Passes invites game. Responder may Pass or bid four; ' +
      'this is not the obstructive competitive treatment.';
  } else if (major && !limit && categories.includes('natural') && !categories.includes('invitational') && !categories.includes('signoff')) {
    reason = `With ${suitLength} trumps and 12–16 support points, ${call} ` +
      'after the opponent’s intervention is competitive or obstructive, not ' +
      'a game invitation. With no opponent intervention, the app instead ' +
      'requires 17–18 support points for a voluntary invitational 3-major.';
  } else if (major && !limit && call !== '2NT' && categories.includes('invitational') && categories.includes('forcing')) {
    reason = `Your ${suitLength}-card ${suitPlural(call)} meets the three-card ` +
      'minimum for a natural help-suit game try, with 17–18 support points. ' +
      'Responder should look for working honors or useful shortness there before ' +
      'deciding on game. The app does not determine that this is the best help suit.';
  } else if (major && !limit && call === '2NT') {
    reason = 'The balanced 17–18 HCP hand qualifies for a natural 2NT game try. ' +
      'This treatment uses HCP, not shortage points; responder may decline or accept ' +
      'the invitation, with the agreed major still a possible final contract.';
  } else if (major && !limit && categories.includes('signoff')) {
    reason = 'With 19+ shortage-adjusted support points and the major fit known, ' +
      'the app bids game directly rather than inviting. Very strong hands may ' +
      'still have slam ambitions requiring additional bidding judgment.';
  } else if (major && !limit && categories.includes('conventional')) {
    reason = `Your ${suitLength === 0 ? 'void' : 'singleton'} in ${suitPlural(call)}, ` +
      'five or more trumps and 19+ support points permit an artificial game-forcing ' +
      'splinter. This names shortness, not a natural second suit; further slam ' +
      'exploration needs additional partnership judgment.';
  } else {
    return [];
  }
  const alternatives = [...new Set(result.ruleDiagnostics.flatMap((item) =>
    item.candidates.filter((other) => other.ruleApplies && other.call !== call &&
      isOpenerRaiseRule(other.rule)).map((other) => other.call)))];
  const choices = alternatives.length === 0 ? '' :
    ` Also supported: ${alternatives.slice(0, 3).join(', ')}. The app does not require ` +
    'one unique choice when their conditions overlap.';
  return [`Your hand has ${valuation}. ${reason}${choices} [${id}]`];
}

/// Give a specific failure only when the same auction generated a rejected candidate.
export function getOpenerRaiseRebidFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    const rule = diagnostic.rule;
    if (!isOpenerRaiseRule(rule) ||
        rule.appliesWhen === undefined || typeof rule.appliesWhen === 'function') continue;
    const candidate = diagnostic.candidates.find((item) =>
      item.call === call && !item.ruleApplies);
    if (candidate === undefined) continue;
    const limits = rule.appliesWhen;
    const points = limits.totalPoints;
    const actual = points?.valuation === 'shortage' ? facts.totalPointsWShortage :
      facts.totalPointsWLength;
    if (points !== undefined &&
        ((points.min !== undefined && actual < points.min) ||
         (points.max !== undefined && actual > points.max))) {
      const required = points.min !== undefined && points.max !== undefined
        ? `${points.min}–${points.max}`
        : points.min !== undefined ? `at least ${points.min}` : `at most ${points.max}`;
      const measure = points.valuation === 'shortage' ? 'support points' : 'total points';
      const contest = isOpenerVoluntaryThreeMajorRaise(rule)
        ? ' Without opponent competition, a voluntary three-level raise is an invitation, ' +
          'not a minimum-strength obstructive action.' : '';
      return [`${call} requires ${required} ${measure}; your hand has ` +
        `${openerRaiseValue(rule, facts)}.${contest} [${rule.id}]`];
    }
    const hcp = limits.hcp;
    if (hcp !== undefined &&
        ((hcp.min !== undefined && facts.hcp < hcp.min) ||
         (hcp.max !== undefined && facts.hcp > hcp.max))) {
      const required = hcp.min !== undefined && hcp.max !== undefined
        ? `${hcp.min}–${hcp.max}`
        : hcp.min !== undefined ? `at least ${hcp.min}` : `at most ${hcp.max}`;
      return [`${call} requires ${required} HCP; you have ${facts.hcp}. [${rule.id}]`];
    }
    const length = call.endsWith('NT') ? null :
      facts.lengths[call.slice(-1) as keyof HandFacts['lengths']];
    if (length !== null && limits.supportLength?.min !== undefined &&
        length < limits.supportLength.min) {
      return [`${call} requires at least ${limits.supportLength.min} cards in the ` +
        `agreed suit; you have ${length}. [${rule.id}]`];
    }
    if (length !== null && limits.suitLengths?.[0]?.min !== undefined &&
        length < limits.suitLengths[0].min) {
      return [`${call} requires at least ${limits.suitLengths[0].min} cards in ` +
        `${suitPlural(call)}; you have ${length}. [${rule.id}]`];
    }
    if (limits.shape?.balanced === true && !facts.balanced) {
      return [`${call} requires a balanced hand; yours is not balanced. [${rule.id}]`];
    }
    if (limits.shape?.balancedOrSemiBalanced === false && facts.balancedOrSemiBalanced) {
      return [`${call} requires strongly unbalanced shape; yours is too balanced ` +
        `for that treatment. [${rule.id}]`];
    }
  }
  return [];
}

/// A voluntary three-major invitation differs from both the competitive raise and help-suit try.
function isOpenerVoluntaryThreeMajorRaise (rule: BidRule): boolean {
  const categories = rule.callCategory ?? [];
  return isOpenerRaiseRule(rule) && rule.auctionContext?.openerStrain === 'major' &&
    rule.auctionContext.responderCall?.level === 2 && categories.includes('invitational') &&
    !categories.includes('forcing');
}

function openerRaiseValue(rule: BidRule, facts: HandFacts): string {
  if (rule.calls?.length === 1 && rule.calls[0] === '2NT') {
    return `${facts.hcp} HCP with balanced shape`;
  }
  const majorFit = rule.auctionContext?.openerStrain === 'major';
  const bonus = majorFit ? facts.shortPoints : facts.lengthPoints;
  const label = majorFit ? 'shortage' : 'length';
  const total = majorFit ? facts.totalPointsWShortage : facts.totalPointsWLength;
  return `${total} total points with ${label} (${facts.hcp} HCP + ${bonus} ` +
    `${label} point${bonus === 1 ? '' : 's'})`;
}

///
//// Opener explanations after Jacoby 2NT, responder splinters, and jump shifts
///

function isOpenerConventionalRule (rule: BidRule): boolean {
  return isOpenerJacobyRule(rule) || isOpenerSplinterResponseRule(rule) || isOpenerJumpShiftRule(rule);
}

function isOpenerJacobyRule (rule: BidRule): boolean {
  return rule.kind === 'openerRebid' && rule.auctionContext?.stage === 'openerRebid' &&
    rule.agreement?.setting === 'majorGameForceWithSupport' && rule.agreement.value === 'jacoby2NT';
}

function isOpenerSplinterResponseRule (rule: BidRule): boolean {
  const response = rule.auctionContext?.responderCall;
  return rule.kind === 'openerRebid' && rule.auctionContext?.stage === 'openerRebid' &&
    rule.agreement?.setting === 'splinters' && rule.agreement.value === true &&
    response?.kind === 'newSuit' && response.jump === 2;
}

function isOpenerJumpShiftRule (rule: BidRule): boolean {
  return rule.kind === 'openerRebid' && rule.auctionContext?.stage === 'openerRebid' &&
    rule.agreement?.setting === 'jumpShift';
}

/// A Jacoby new-suit description can name either minor, unlike the agreed-major strength rebids.
function isOpenerJacobySideSuitRule (rule: BidRule, level: 3 | 4): boolean {
  return isOpenerJacobyRule(rule) && rule.calls?.includes(`${level}C`) === true &&
    rule.calls.includes(`${level}D`);
}

function isOpenerSplinterControlRule (rule: BidRule): boolean {
  return isOpenerSplinterResponseRule(rule) && rule.callCategory?.includes('conventional') === true;
}

/// Describe opener's qualifying continuation after Jacoby 2NT, a splinter, or
/// a strong jump shift without changing the established forcing obligation.
export function getOpenerConventionalRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isOpenerConventionalRule(rule)) return [];
  const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((entry) => entry.ruleApplies && entry.call === result.normalizedCall);
  const info = candidate?.callEvidence?.openerConventionalRebid;
  if (info === undefined || candidate === undefined) return [];
  const call = candidate.call;
  const suitLength = info.bidSuitLength;
  const openingLength = facts.lengths[info.openingSuit];
  const splinterSuit = info.responseSuit === null ? 'the splinter suit'
    : suitPlural(`1${info.responseSuit}` as Call);
  const jacoby = isOpenerJacobyRule(rule);
  const splinter = isOpenerSplinterResponseRule(rule);
  let reason: string;
  if (jacoby && call[0] === '3' && info.bidSuit !== null && info.bidSuit !== info.openingSuit) {
    reason = `With ${facts.hcp} HCP and a ${suitLength === 0 ? 'void' : 'singleton'} in ` +
      `${suitPlural(call)}, describe shortness first. Jacoby 2NT has already ` +
      'established the major fit and forced game; this new-suit rebid is artificial.';
  } else if (jacoby && call[0] === '4' && info.bidSuit !== null && info.bidSuit !== info.openingSuit) {
    reason = `Your ${suitLength} ${suitPlural(call)} contain ` +
      `${info.topFourHonors} of A/K/Q/J. The four-level side-suit treatment ` +
      'requires at least five cards and two of those honors. It remains a ' +
      'legitimate alternative when a three-level shortness description also qualifies.';
  } else if (jacoby && call === `4${info.openingSuit}`) {
    reason = `With ${facts.hcp} HCP and no singleton or void, ${call} is ` +
      'the minimum (up to 13 HCP) fast-arrival rebid after Jacoby 2NT. ' +
      'Responder has already forced game; opener is not inviting it.';
  } else if (jacoby && call === '3NT') {
    reason = `With ${facts.hcp} HCP and no singleton or void, 3NT ` +
      'conventionally shows the medium 14–15 HCP opener. This is NOT a proposal ' +
      'to play notrump; the major remains agreed trump and responder must reply.';
  } else if (jacoby && call === `3${info.openingSuit}`) {
    reason = `With ${facts.hcp} HCP and no shortness, three of the agreed ` +
      'major shows strong 16–21 HCP and slam interest. Responder cannot Pass ' +
      'below game after the Jacoby 2NT game force.';
  } else if (splinter && !isOpenerSplinterControlRule(rule)) {
    const diagnostic = result.ruleDiagnostics.find((item) =>
      isOpenerSplinterControlRule(item.rule));
    const control = diagnostic?.callEvidence?.openerSplinterControl;
    const actualControl = diagnostic?.candidates.find((item) => item.ruleApplies);
    reason = `Responder's splinter shows a game-forcing major fit and shortness in ` +
      `${splinterSuit}. Choosing ${call} keeps the agreed major as trump. `;
    if (control !== undefined && control.workingHcp < control.requiredWorkingHcp) {
      reason += `Your ${facts.hcp} HCP include ${control.wastedHcp} K/Q/J points in ` +
        `${splinterSuit}; discounting them leaves ${control.workingHcp} working HCP, ` +
        `below the ${control.requiredWorkingHcp} needed to investigate slam with a ` +
        'control bid. This hand supports game rather than a control-bidding try.';
    } else if (actualControl !== undefined) {
      reason += `${actualControl.call} is also a supported control-bidding alternative, ` +
        'but the splinter does not require a slam investigation.';
    } else {
      reason += 'No control rebid qualifies under the selected treatment; ' +
        'the splinter does not require a slam investigation.';
    }
  } else if (splinter && isOpenerSplinterControlRule(rule)) {
    reason = `Responder's splinter shows shortness in ${splinterSuit}. ` +
      `Your ${facts.hcp} HCP minus ${info.splinterWastedHcp} K/Q/J points ` +
      `there give ${info.splinterWorkingHcp} working HCP (15+ required). ` +
      `Your ${info.sideControl ?? 'control'} in ${suitPlural(call)} is the ` +
      'cheapest available side-suit control below game. This explores slam; ' +
      'four of the major remains a legitimate game choice.';
  } else if (isOpenerJumpShiftRule(rule) && call === 'Pass') {
    reason = `Responder's weak jump shift promises a six-card-or-longer suit ` +
      'with approximately 4–7 HCP and is nonforcing. Passing with your ' +
      `${facts.hcp} HCP respects that preemptive signoff; exceptional ` +
      'continuations remain matters of judgment.';
  } else if (isOpenerJumpShiftRule(rule) && info.bidSuit !== null && info.bidSuit === info.responseSuit) {
    reason = `Responder's strong jump shift already forces game and shows ` +
      'five or more cards. Your ' +
      `${info.responseSupport} ${info.responseSuit === null ? 'support cards' : suitPlural(`1${info.responseSuit}` as Call)} ` +
      'meet the three-card support requirement. An economical raise shows ' +
      'the fit without consuming unnecessary bidding space.';
  } else if (isOpenerJumpShiftRule(rule) && info.bidSuit === info.openingSuit) {
    reason = `Your ${openingLength} ${suitPlural(`1${info.openingSuit}` as Call)} ` +
      'meet the six-card requirement for an economical repeat. The strong ' +
      'jump shift already forces game; this does not show a minimum or invite Pass.';
  } else if (isOpenerJumpShiftRule(rule) && info.bidSuit !== null) {
    reason = `Your ${suitLength} ${suitPlural(call)} meet the four-card ` +
      'second-suit requirement. The strong jump shift has already forced game, ' +
      'so an economical second-suit bid needs no traditional reverse strength.';
  } else if (isOpenerJumpShiftRule(rule) && call.endsWith('NT')) {
    reason = `With ${facts.hcp} HCP and balanced or semi-balanced shape, ` +
      `${call} describes your hand economically. Responder's strong jump ` +
      'shift already forces game; this is not a partscore signoff.';
  } else {
    return [];
  }
  const others = [...new Set(result.ruleDiagnostics.flatMap((entry) =>
    entry.candidates.filter((other) => other.ruleApplies && other.call !== call &&
      isOpenerConventionalRule(other.rule)).map((other) => other.call)))];
  return [`${reason}${others.length > 0 ? ` Other qualifying calls: ${others.slice(0, 3).join(', ')}.` : ''} ` +
    `[${rule.id}]`];
}

/// Hand-specific rebids after strong 2C, without changing the selection rules.
/// The natural-suit refiner has already selected the longest eligible suit.
export function getOpenerStrongTwoCRebidLines(result: BidEvalResult, rule: BidRule,
    facts: HandFacts): string[] {
  if (!isStrongTwoCRebidRule(rule)) return [];
  const selected = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  if (selected === undefined) return [];
  const id = `[${rule.id}]`;
  if (isStrongTwoCPositiveSupportRule(rule, 2)) {
    const suit = selected.call.slice(-1) as 'H' | 'S';
    const support = facts.lengths[suit];
    return [`Your ${support} ${suitPlural(selected.call)} support responder's promised ` +
      `five-card-or-longer major, giving a fit of at least ${support + 5} cards. ` +
      `${selected.call} shows this fit economically; the positive response already ` +
      `forces game ${id}.`];
  }
  if (isStrongTwoCPositiveSupportRule(rule, 3)) {
    const suit = selected.call.slice(-1) as 'C' | 'D';
    const support = facts.lengths[suit];
    return [`Your unbalanced hand has ${support} ${suitPlural(selected.call)} ` +
      `opposite responder's promised five or more, giving a ` +
      `fit of at least ${support + 5} cards. With no five-card side suit, ${selected.call} ` +
      `shows the fit rather than a natural notrump rebid. Game is already forced ${id}.`];
  }
  if (!isStrongTwoCWaitingRebidRule(rule)) {
    const majorSupport = result.ruleDiagnostics.find((entry) =>
      isStrongTwoCPositiveSupportRule(entry.rule, 2))
      ?.candidates.find((item) => item.call === '3H' || item.call === '3S');
    const majorSuit = majorSupport?.call.slice(-1) as 'H' | 'S' | undefined;
    const majorName = majorSuit === 'H' ? 'heart' : 'spade';
    const noMajorFit = majorSuit === undefined ? '' :
      ` You have ${facts.lengths[majorSuit]} ${majorName}` +
      `${facts.lengths[majorSuit] === 1 ? '' : 's'}, short of the three-card ` +
      `support needed to raise responder's major.`;
    if (selected.call.endsWith('NT')) {
      return [`Your ${facts.hcp} HCP and balanced shape meet the 22–24 HCP range ` +
        `for a natural ${selected.call} rebid.${noMajorFit} Responder's positive ` +
        `bid has already forced game; this is not a signoff ${id}.`];
    }
    const suit = selected.call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    return [`With ${facts.hcp} HCP and an unbalanced hand, ${selected.call} shows ` +
      `your longest eligible natural suit (${facts.lengths[suit]} ` +
      `${suitPlural(selected.call)}) economically.${noMajorFit} ` +
      `Responder's positive bid has already forced game ${id}.`];
  }
  if (selected.call.endsWith('NT')) {
    const requirement = typeof rule.appliesWhen === 'function' ? undefined :
      rule.appliesWhen?.hcp;
    return [`Your balanced ${facts.hcp}-HCP hand meets the ${requirement !== undefined ?
      `${requirement.min}–${requirement.max}` : 'specified'} HCP range for ${selected.call} ` +
      `after the 2D waiting response ${id}.`];
  }
  const suit = selected.call.slice(-1) as 'C' | 'D' | 'H' | 'S';
  const longSuit = facts.lengths[suit];
  const others = (['C', 'D', 'H', 'S'] as const).filter((other) =>
    other !== suit && facts.lengths[other] >= 5);
  const sameLength = others.filter((other) => facts.lengths[other] === longSuit);
  const comparison = sameLength.length > 0 ?
    `Tied with ${sameLength.map((other) => `${facts.lengths[other]} ${suitPlural(`1${other}` as Call)}`).join(' and ')}, ` +
      `${suitPlural(selected.call)} are higher-ranking under this treatment.` :
    others.length > 0 ?
      `That is longer than your ${others.map((other) =>
        `${facts.lengths[other]} ${suitPlural(`1${other}` as Call)}`).join(' and ')}.` :
      'No other suit has five or more cards.';
  return [`With ${facts.hcp} HCP and an unbalanced hand after the 2D waiting response, ` +
    `your ${longSuit} ${suitPlural(selected.call)} are your longest suit. ` +
    `${comparison} ${selected.call} shows it naturally and remains forcing ${id}.`];
}

/// Forcing obligations are certain even where the best rebid still needs judgment.
export function getOpenerConventionalRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  if (result.normalizedCall !== 'Pass') {
    const shortness = result.ruleDiagnostics.find((item) =>
      isOpenerJacobySideSuitRule(item.rule, 3));
    const shortnessCandidate = shortness?.candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies);
    const length = shortnessCandidate?.callEvidence?.openerConventionalRebid?.bidSuitLength;
    if (length !== undefined && length > 1) {
      const supported = getApplicableCandidateCalls(result).find((item) =>
        isOpenerJacobySideSuitRule(item.rule, 3));
      return [`After Jacoby 2NT, ${result.normalizedCall} promises a singleton or void ` +
        `in ${suitPlural(result.normalizedCall)}. You have ${length} cards there, ` +
        `not the required shortness.${supported === undefined ? '' :
          ` ${supported.call} shows your actual shortness.`} [${shortness!.rule.id}].`];
    }
    const sideSuit = result.ruleDiagnostics.find((item) =>
      isOpenerJacobySideSuitRule(item.rule, 4));
    const sideCandidate = sideSuit?.candidates.find((item) =>
      item.call === result.normalizedCall && !item.ruleApplies);
    const side = sideCandidate?.callEvidence?.openerJacobySideSuit;
    if (side !== undefined && (side.length < 5 || side.topFourHonors < 2)) {
      const supported = getApplicableCandidateCalls(result)[0];
      return [`After Jacoby 2NT, ${result.normalizedCall} requires five or more ` +
        `cards and at least two of A/K/Q/J in ${suitPlural(result.normalizedCall)}. ` +
        `You have ${side.length} cards and ${side.topFourHonors} of those honors.` +
        (supported === undefined ? '' : ` ${supported.call} qualifies for this hand.`) +
        ` [${sideSuit!.rule.id}].`];
    }
    const controlDiagnostic = result.ruleDiagnostics.find((item) =>
      isOpenerSplinterControlRule(item.rule));
    const control = controlDiagnostic?.callEvidence?.openerSplinterControl;
    const attempted = controlDiagnostic?.rule.calls?.includes(result.normalizedCall);
    const game = getApplicableCandidateCalls(result).find((item) =>
      isOpenerSplinterResponseRule(item.rule) && !isOpenerSplinterControlRule(item.rule));
    if (control !== undefined && attempted === true && game !== undefined) {
      const id = `[${controlDiagnostic!.rule.id}]`;
      if (control.workingHcp < control.requiredWorkingHcp) {
        return [`After responder's splinter, the control-bidding slam try requires ` +
          `${control.requiredWorkingHcp} working HCP. Discounting ${control.wastedHcp} ` +
          `K/Q/J points in responder's short ${suitPlural(`1${control.splinterSuit}` as Call)} ` +
          `leaves ${control.workingHcp}; ${game.call} is supported instead ${id}.`];
      }
      if (control.cheapestCall !== null &&
          control.qualifyingControls.includes(result.normalizedCall) &&
          control.cheapestCall !== result.normalizedCall) {
        return [`After responder's splinter, ${result.normalizedCall} shows a side-suit ` +
          `control, but ${control.cheapestCall} is the cheapest qualifying control ` +
          `below game. ${game.call} also remains a game choice ${id}.`];
      }
    }
    for (const diagnostic of result.ruleDiagnostics) {
      if (!isOpenerJacobyRule(diagnostic.rule) || isOpenerJacobySideSuitRule(diagnostic.rule, 3) ||
          isOpenerJacobySideSuitRule(diagnostic.rule, 4)) continue;
      const candidate = diagnostic.candidates.find((item) =>
        item.call === result.normalizedCall && !item.ruleApplies);
      const facts = candidate?.callEvidence?.openerConventionalRebid;
      if (facts === undefined) continue;
      const id = `[${diagnostic.rule.id}]`;
      if (facts.shortSuits.length > 0) {
        const suit = facts.shortSuits[0]!;
        return [`After Jacoby 2NT, ${result.normalizedCall} describes strength with no ` +
          `singleton or void. Your shortness in ${suitPlural(`1${suit}` as Call)} should ` +
          `be shown first ${id}.`];
      }
      const hcp = candidate?.callEvidence?.requirements?.find((item) =>
        item.kind === 'hcp');
      if (hcp?.kind === 'hcp' && !hcp.passed) {
        return [`With no singleton or void, ${result.normalizedCall} after Jacoby 2NT ` +
          `requires ${strengthRange(hcp)}; you have ${hcp.actual} HCP ${id}.`];
      }
    }
    return [];
  }
  const rules = result.ruleDiagnostics.map((entry) => entry.rule);
  if (rules.some(isOpenerJacobyRule)) {
    return ['Jacoby 2NT has forced game and confirmed the major fit. Pass cannot ' +
      'satisfy that obligation; opener must describe the hand or bid game.'];
  }
  if (rules.some(isOpenerSplinterResponseRule)) {
    return ['Responder’s splinter has forced game. Pass is not supported; opener ' +
      'can choose major-suit game or explore slam with a qualifying control.'];
  }
  if (rules.some((rule) => isOpenerJumpShiftRule(rule) && rule.agreement?.value === 'strong')) {
    return ['The selected strong jump-shift agreement forces game. Opener must ' +
      'continue; an economical shape or fit rebid does not deny strength.'];
  }
  return [];
}

///
//// Opener's rebid after responder has bid a natural game
///

/// Ordinary natural 3NT responses and the preemptive major game raise, not dedicated
/// competitive notrump responses with different instructional meanings.
function isOpenerGameResponseRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && context.sandwichInterference === 'none' &&
    context.interference === undefined &&
    (isOpenerNaturalThreeNtResponseRule(rule) ||
     (context.openerStrain === 'major' && context.responderCall?.kind === 'raise' &&
      context.responderCall.level === 4 && context.responderCall.jump === 2));
}

function isOpenerNaturalThreeNtResponseRule (rule: BidRule): boolean {
  const response = rule.auctionContext?.responderCall;
  return response?.kind === 'notrump' && response.level === 3;
}

/// Distinguish accepting an already-bid natural game from describing extra
/// strength or exploring slam; a game response is not always a new force.
export function getOpenerGameResponseRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isOpenerGameResponseRule(rule)) return [];
  const matched = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  if (matched === undefined) return [];
  const call = matched.call;
  let reason: string;
  const response = rule.auctionContext?.responderCall;
  if (response?.kind === 'notrump' && call === 'Pass' &&
      rule.auctionContext?.openerStrain === 'minor') {
    reason = `Your ${facts.hcp} HCP and responder's natural 3NT game response ` +
      'allow Pass. Responder has shown about 13–15 balanced HCP; the partnership ' +
      'has reached game. A strong opener may also invite 6NT with quantitative ' +
      '4NT, but does not have to investigate slam.';
  } else if (response?.kind === 'notrump' && call === 'Pass') {
    const majorCall = result.ruleDiagnostics.find((entry) =>
      isOpenerGameResponseRule(entry.rule) &&
      isOpenerNaturalThreeNtResponseRule(entry.rule) &&
      entry.rule.calls?.includes('4H') === true)
      ?.candidates.find((item) => item.ruleApplies)?.call;
    const fit = majorCall === undefined ? 'an eight-card or longer fit' :
      `${facts.lengths[majorCall.slice(-1) as 'H' | 'S']} ${suitPlural(majorCall)} ` +
      'opposite three-card support';
    reason = `Your ${facts.hcp} HCP allow Pass at responder's natural 3NT. ` +
      'Under the selected agreement, responder has 13–15 HCP, 4-3-3-3 shape ' +
      `and exactly three cards in the opening major, giving ${fit}. ` +
      'Four of the major is also supported; 3NT can be the better game on some hands.';
  } else if (call === '4H' || call === '4S') {
    const major = call.slice(-1) as 'H' | 'S';
    reason = `Your ${facts.lengths[major]} ${suitPlural(call)} opposite ` +
      'responder’s promised three-card support create at least an eight-card fit. ' +
      `With ${facts.hcp} HCP, ${call} chooses major-suit game instead of ` +
      '3NT. Pass at 3NT remains a legitimate alternative.';
  } else if (call === '4NT') {
    const checked = matched.callEvidence?.requirements?.find((item) =>
      item.kind === 'hcp');
    if (checked?.kind !== 'hcp') return [];
    reason = `Your ${checked.actual} HCP meet the ${checked.min}–${checked.max} ` +
      'HCP requirement for a quantitative slam invitation. Responder\'s ' +
      `13–15 HCP suggest ${checked.actual + 13}–${checked.actual + 15} combined HCP. ` +
      'About 33 combined HCP is a useful 6NT guideline, not a guarantee of ' +
      'twelve tricks. 4NT invites 6NT; responder may Pass. This is NOT ' +
      'Blackwood and does not ask for aces. Pass at 3NT remains supported.';
  } else if (response?.kind === 'raise' && call === 'Pass') {
    reason = `Your ${facts.hcp} HCP do not turn responder's preemptive 4-major ` +
      'raise into a slam invitation. It promises at least five-card major ' +
      'support and fewer than ten shortage-adjusted support points. ' +
      'Pass accepts the placed game; exceptional slam exploration requires judgment beyond the app’s guidance.';
  } else {
    return [];
  }
  const others = [...new Set(result.ruleDiagnostics.flatMap((entry) =>
    entry.candidates.filter((item) => item.ruleApplies && item.call !== call &&
      isOpenerGameResponseRule(item.rule)).map((item) => item.call)))];
  return [`${reason}${others.length === 0 ? '' :
    ` Other qualifying calls: ${others.join(', ')}.`} [${rule.id}]`];
}

export function getOpenerGameResponseRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  if (result.normalizedCall === '4NT') {
    const attempted = result.ruleDiagnostics.find((entry) =>
      isOpenerGameResponseRule(entry.rule) && entry.rule.calls?.includes('4NT') === true)
      ?.candidates.find((item) => item.call === '4NT' && !item.ruleApplies);
    const check = attempted?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    if (attempted !== undefined && check?.kind === 'hcp' && !check.passed) {
      return [`You have ${check.actual} HCP; a quantitative 4NT invitation to 6NT ` +
        `requires ${check.min}–${check.max} HCP. This bid is not Blackwood. ` +
        `[${attempted.rule.id}]`];
    }
  }
  if ((result.normalizedCall === '4H' || result.normalizedCall === '4S') &&
      result.ruleDiagnostics.some(({ rule }) => isOpenerGameResponseRule(rule) &&
        isOpenerNaturalThreeNtResponseRule(rule) && rule.auctionContext?.openerStrain === 'minor' &&
        rule.calls?.includes('Pass') === true)) {
    return [`After a minor opening and natural 3NT response, no major-suit fit ` +
      'has been established. The app recommends Pass or, with extra strength, a ' +
      'quantitative 4NT instead.'];
  }
  return [];
}

///
//// Competitive opener rebids after responder's negative Double
///

/// Negative Double responses to a natural suit overcall, not doubles of NT interference.
function isOpenerNegativeDoubleContext (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return context?.stage === 'openerRebid' && context.openerLevel === 1 &&
    context.openerStrain === 'suit' && context.interference === 'suitOvercall' &&
    context.sandwichInterference === 'none' && context.responderCall?.kind === 'double';
}

function isOpenerNegativeDoubleRule (rule: BidRule): boolean {
  return rule.kind === 'openerRebid' && isOpenerNegativeDoubleContext(rule);
}

/// The candidate was already qualified by the auction context, refiner, and hand tests.
export function getOpenerNegativeDoubleRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isOpenerNegativeDoubleRule(rule)) return [];
  const match = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((entry) => entry.ruleApplies && entry.call === result.normalizedCall);
  if (match === undefined) return [];
  const call = match.call;
  const support = facts.totalPointsWShortage;
  const supportLine = `${facts.hcp} HCP + ${facts.shortPoints} shortage ` +
    `point${facts.shortPoints === 1 ? '' : 's'} = ${support} support points.`;
  const isSuit = /^[1-7][CDHS]$/.test(call);
  const suit = isSuit ? call.slice(-1) as 'C' | 'D' | 'H' | 'S' : null;
  const length = suit === null ? 0 : facts.lengths[suit];
  const categories = rule.callCategory ?? [];
  const points = typeof rule.appliesWhen === 'function' ? undefined : rule.appliesWhen?.totalPoints;
  const quiet = rule.auctionContext?.advancerCall?.kind === 'pass';
  let reason: string;
  if (isSuit && quiet && points?.valuation === 'shortage' && !categories.includes('invitational') && !categories.includes('signoff') && !categories.includes('forcing')) {
    reason = `Your ${supportLine} With ${length} ${suitPlural(call)}, ` +
      'show the four-card-or-longer suit implied by the negative Double ' +
      'as cheaply as possible. Responder asked about unbid suits, not penalties.';
  } else if (categories.includes('invitational')) {
    reason = `Your ${supportLine} With ${length} ${suitPlural(call)}, ` +
      'the 17–18-point jump below game invites responder to consider game. ' +
      'This differs from the minimum economical fit bid.';
  } else if (categories.includes('signoff') && points?.max !== undefined) {
    reason = `Your ${supportLine} With ${length} trumps in the implied major, ` +
      `${call} reaches game after the higher overcall consumed the lower jump. ` +
      'It is a game bid, not an invitation asking partner to bid game.';
  } else if (categories.includes('signoff')) {
    reason = `Your ${supportLine} The ${length}-card implied-major fit ` +
      'and 19+ support points justify bidding major-suit game. This can remain ' +
      'the selected game action when advancer competes further.';
  } else if (categories.includes('forcing')) {
    reason = `Your ${supportLine} With ${length} cards in the implied minor, ` +
      'the jump shows strong support while staying below the four level. ' +
      'It does not assume eleven tricks are available for five of a minor.';
  } else if (isSuit && !quiet && points?.valuation === 'shortage') {
    reason = `Your ${supportLine} With ${length} ${suitPlural(call)}, ` +
      'this is the cheapest still-descriptive bid after advancer acted. ' +
      'Competition consumed bidding space; a three-level rebid need not have ' +
      'the invitational meaning of an uncontested jump.';
  } else if (isSuit) {
    reason = `Your ${facts.totalPointsWLength} length-adjusted points include ` +
      `${facts.hcp} HCP; your ${length}-card opening suit can be repeated ` +
      'when no four-card implied-suit fit qualifies. The app uses the ' +
      'cheapest available repeat below game.';
  } else if (call.endsWith('NT')) {
    reason = `Your balanced ${facts.hcp}-HCP hand qualifies for natural ${call}. ` +
      'The normal 1NT (12–14 HCP) or 2NT (18–19 HCP) level must still be ' +
      'available, and the app requires basic stoppers in all suits the ' +
      'opponents have bid naturally. No implied four-card fit or six-card ' +
      'opening-suit repeat takes precedence.';
  } else if (call === 'Pass') {
    reason = `Your ${supportLine} Advancer has intervened, and no selected ` +
      'implied-suit fit, six-card repeat, or natural notrump rebid remains. ' +
      'Pass is a practical minimum action; responder has another turn. ' +
      'This does not turn the negative Double into a penalty Double.';
  } else {
    return [];
  }
  return [`${reason} [${rule.id}]`];
}

/// Show only a relevant failed point test, or an unfulfilled negative-Double force.
export function getOpenerNegativeDoubleRebidFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  const negativeDoubleRules = result.ruleDiagnostics.filter((entry) =>
    isOpenerNegativeDoubleRule(entry.rule));
  if (call === 'Pass' && result.ruleDiagnostics.some((entry) =>
      isOpenerNegativeDoubleContext(entry.rule) && entry.rule.auctionContext?.advancerCall?.kind === 'pass' &&
      (entry.rule.kind === 'scopeBoundary' || (entry.rule.kind === 'openerRebid' &&
       entry.rule.callCategory?.includes('invitational') !== true &&
       entry.rule.callCategory?.includes('signoff') !== true &&
       entry.rule.callCategory?.includes('forcing') !== true)))) {
    const selected = getApplicableCandidateCalls(result).filter((item) =>
      item.call !== 'Pass' && isOpenerNegativeDoubleRule(item.rule));
    const first = selected[0];
    if (first !== undefined) {
      const calls = [...new Set(selected.map((item) => item.call))];
      return ['Responder’s negative Double is takeout, not penalty. With advancer ' +
        `Passing, opener must respond. ${calls.join(' or ')} ${calls.length === 1 ? 'is a' : 'are'} ` +
        `qualifying descriptive ${calls.length === 1 ? 'bid' : 'bids'} for this hand; ` +
        `Pass does not satisfy the force. [${first.rule.id}]`];
    }
    return ['Responder’s negative Double is takeout, not penalty. With advancer ' +
      'Passing, opener must respond, but no selected descriptive rebid qualifies. ' +
      'Choosing the continuation needs further partnership judgment.'];
  }
  for (const entry of negativeDoubleRules) {
    const limits = entry.rule.appliesWhen;
    if (limits === undefined || typeof limits === 'function' ||
        limits.totalPoints === undefined) continue;
    const candidate = entry.candidates.find((item) =>
      item.call === call && !item.ruleApplies);
    if (candidate === undefined) continue;
    const check = limits.totalPoints;
    const actual = check.valuation === 'shortage' ?
      facts.totalPointsWShortage : facts.totalPointsWLength;
    if ((check.min === undefined || actual >= check.min) &&
        (check.max === undefined || actual <= check.max)) continue;
    const range = check.min === undefined ? `at most ${check.max}` :
      check.max === undefined ? `at least ${check.min}` :
      `${check.min}–${check.max}`;
    const label = check.valuation === 'shortage' ? 'support points' : 'total points';
    return [`${call} under [${entry.rule.id}] requires ${range} ${label}; ` +
      `this hand has ${actual}. The auction and the promised implied-suit fit ` +
      'must also qualify.'];
  }
  return [];
}

///
//// Opener after a competitive game-forcing three-level new suit
///

/// The dedicated competitive three-level game force, including its judgment boundary.
function isOpenerThreeLevelGameForceContext (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return context?.stage === 'openerRebid' && context.openerLevel === 1 &&
    context.sandwichInterference === 'none' && context.interference === 'suitOvercall' &&
    context.responderCall?.kind === 'newSuit' && context.responderCall.level === 3 &&
    context.responderCall.opponentSuit === false;
}

export function getOpenerThreeLevelGameForceRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.ruleApplies && item.call === result.normalizedCall);
  const info = candidate?.callEvidence?.openerThreeLevelGameForceRebid;
  if (candidate === undefined || info === undefined) return [];
  const responseSuit = suitPlural(`1${info.responderSuit}` as Call);
  const openingSuit = suitPlural(`1${info.openingSuit}` as Call);
  const opponentSuitDescription = info.opponentSuits.map((suit) =>
    suitPlural(`1${suit}` as Call)).join(' and ');
  const opponentAction = info.advancerCall === 'Pass' ? '' :
    ` Advancer's ${info.advancerCall} does not change the game-going strength ` +
    'partner has already shown.';
  const promise = `Partner's natural three-level ${responseSuit} response promises ` +
    `at least five ${responseSuit} and 13+ HCP; it is game forcing.${opponentAction}`;
  let decision: string;
  if (candidate.call === `4${info.responderSuit}`) {
    decision = `Your ${info.responseSupport} ${responseSuit} give at least the ` +
      `required three-card support for partner's five-card-or-longer major. ` +
      `${candidate.call} places the partnership in its known major-suit game.`;
  } else if (candidate.call === `4${info.openingSuit}`) {
    decision = `Your ${info.openingLength} ${openingSuit} and ${facts.hcp} HCP + ` +
      `${facts.lengthPoints} length points = ${facts.totalPointsWLength} meet the ` +
      'six-card and 15-point tests for game in your opening major after further ' +
      `opponent competition. The rule does not separately test ${openingSuit} honor quality.`;
  } else if (candidate.call === '3NT') {
    decision = `Your ${facts.balanced ? 'balanced' : 'semi-balanced'} shape and ` +
      `a stopper in the opponent's ${opponentSuitDescription} support 3NT. ` +
      `With ${info.responseSupport} ${responseSuit}, there is no selected major-fit ` +
      'route ahead of 3NT; a minor fit need not displace a stopped notrump game.';
  } else {
    return [];
  }
  return [`${promise} ${decision} [${rule.id}]`];
}

/// Negative feedback uses the tested candidate's auction context and observations.
/// An unsupported Pass after further opposing competition may be sound bridge judgment.
export function getOpenerThreeLevelGameForceRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  const isFamily = result.ruleDiagnostics.some((entry) =>
    entry.rule.kind === 'scopeBoundary' && isOpenerThreeLevelGameForceContext(entry.rule));
  if (!isFamily) return [];
  const diagnostic = result.ruleDiagnostics.find((entry) =>
    entry.rule.kind === 'openerRebid' && isOpenerThreeLevelGameForceContext(entry.rule) &&
    entry.rule.calls?.length === 1 && entry.rule.calls[0] === '3NT');
  const info = diagnostic?.candidates[0]?.callEvidence?.openerThreeLevelGameForceRebid;
  if (call === 'Pass') {
    return [info?.advancerCall === 'Pass'
      ? 'Partner\'s natural three-level new suit promises 13+ HCP and is game forcing. ' +
        'With advancer Passing, the selected rules do not support stopping below game.'
      : 'Partner\'s natural three-level new suit promised game-going values, but ' +
        'further opposition may make defending or bidding on a judgment decision. ' +
        'The app cannot confirm Pass here.'];
  }
  if (call === '3NT' && info !== undefined) {
    const unstopped = info.unstoppedSuits;
    if (unstopped.length > 0) {
      const names = unstopped.map((suit) => suitPlural(`1${suit}` as Call)).join(' and ');
      return [`The selected 3NT route needs a basic stopper in the opponent's ` +
        `${names}; your hand does not supply one. [${diagnostic?.rule.id}]`];
    }
    const tested = diagnostic?.candidates.find((candidate) =>
      candidate.call === call && !candidate.ruleApplies);
    if (tested !== undefined) {
      return [`3NT requires balanced or semi-balanced shape and no known ` +
        `three-card fit for a responder major. These requirements are not both ` +
        `met by your hand. [${diagnostic?.rule.id}]`];
    }
  }
  for (const entry of result.ruleDiagnostics) {
    const candidate: RuleEvalResult['candidates'][number] | undefined = entry.candidates.find((item) =>
      item.call === call && !item.ruleApplies &&
      item.callEvidence?.openerThreeLevelGameForceRebid !== undefined);
    if (candidate === undefined) continue;
    const facts: CallEvidence['openerThreeLevelGameForceRebid'] = candidate.callEvidence?.openerThreeLevelGameForceRebid;
    if (facts === undefined) continue;
    // The opening-major game rule declares both major-suit game calls.  Only explain
    // its hand requirements for a call in opener's original major.
    if (entry.rule.auctionContext?.openerStrain === 'major') {
      if (call !== `4${facts.openingSuit}`) continue;
      return [`${call} in the original major requires at least six ` +
        `${suitPlural(`1${facts.openingSuit}` as Call)} and 15 length-adjusted points. ` +
        'The app cannot confirm this game bid for the present hand.'];
    }
    if (entry.rule.calls?.includes('4H') === true && entry.rule.calls.includes('4S') &&
        (facts.responderSuit === 'H' || facts.responderSuit === 'S') &&
        call === `4${facts.responderSuit}`) {
      return [`Raising responder's major to game requires three cards in that major; ` +
        `opener has ${facts.responseSupport}. [${entry.rule.id}]`];
    }
  }
  return [];
}

///
//// Opener after weak, nonforcing competitive responses
///

/// Explain the precise weak response and the valuation used for opener's minimum Pass.
export function getOpenerWeakCompetitiveRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.ruleApplies && item.call === result.normalizedCall);
  const info = candidate?.callEvidence?.openerWeakCompetitiveRebid;
  if (candidate === undefined || info === undefined) return [];
  const suit = info.responseSuit === null ? '' :
    suitPlural(`1${info.responseSuit}` as Call);
  const openingSuit = suitPlural(`1${info.openingSuit}` as Call);
  const interference = rule.auctionContext?.interference;
  const response = rule.auctionContext?.responderCall;
  const isRaise = interference !== 'takeoutDouble' && response?.kind === 'raise';
  const pointValue = isRaise
    ? `${facts.hcp} HCP + ${facts.shortPoints} shortage ` +
      `point${facts.shortPoints === 1 ? '' : 's'} = ${facts.totalPointsWShortage} support points`
    : facts.hcp < 12
      ? `${facts.hcp} HCP + ${facts.lengthPoints} length points = ` +
        `${facts.totalPointsWLength} opening points`
      : `${facts.hcp} HCP`;
  let promise: string;
  let decision: string;
  if (interference === 'suitOvercall' && isRaise) {
    promise = `Partner's ${info.responseCall} is a weak, preemptive raise: four or ` +
      `more ${openingSuit} and fewer than 10 shortage-adjusted support points. ` +
      'It is not an invitational limit raise.';
    decision = 'The selected 12–15 support-point minimum allows Pass; game is not automatic.';
  } else if (interference === 'notrumpOvercall' && isRaise) {
    promise = `After the opposing natural 1NT, partner's ${info.responseCall} ` +
      `is a weak jump raise with 0–6 HCP, at most nine support points, and substantial ${openingSuit} support.`;
    decision = 'The selected 12–15 support-point minimum accepts this nonforcing raise.';
  } else if (interference === 'notrumpOvercall' && response?.kind === 'newSuit') {
    promise = `After the opposing natural 1NT, partner's ${info.responseCall} ` +
      `shows a good six-card-or-longer ${suit} suit with 5–9 HCP; it is nonforcing.`;
    decision = `Your minimum values permit Pass to play in partner's ${suit}. ` +
      'A natural two-level response here is not an uncontested 2/1 game force.';
  } else if (interference === 'takeoutDouble' && info.responseCall === '1NT') {
    promise = `After the opposing takeout Double, partner's natural 1NT ` +
      'shows 6–9 HCP and balanced shape; it is nonforcing.';
    decision = `Your ${facts.balanced ? 'balanced' : 'semi-balanced'} shape and minimum ` +
      'values allow Pass. No opposing suit was named, so responder did not promise a stopper.';
  } else if (interference === 'takeoutDouble' && response?.kind === 'newSuit' && response.level === 2) {
    promise = `After the opposing takeout Double, partner's natural ${info.responseCall} ` +
      `shows a good six-card-or-longer ${suit} suit and 5–9 HCP. It is nonforcing, ` +
      'not an uncontested forcing two-level response.';
    decision = 'Your minimum opening values allow Pass rather than inventing a rebid.';
  } else if (interference === 'takeoutDouble' && response?.kind === 'newSuit' && response.level === 3) {
    promise = `After the opposing takeout Double, partner's ${info.responseCall} ` +
      `is a weak jump shift: a six-card-or-longer ${suit} suit with 4–7 HCP, nonforcing.`;
    decision = 'Your minimum opening values allow Pass; this is not a strong jump shift.';
  } else if (interference === 'takeoutDouble' && response?.kind === 'raise') {
    promise = `After the opposing takeout Double, partner's ${info.responseCall} ` +
      `is a weak, preemptive raise with 0–6 HCP and at least four ${openingSuit} ` +
      '(five clubs when opening clubs), not an invitational limit raise.';
    decision = 'The selected 12–14-HCP minimum allows Pass, without requiring game.';
  } else {
    return [];
  }
  return [`${promise} Your hand has ${pointValue}. ${decision} [${rule.id}]`];
}

/// A stronger opener's Pass may still be sensible; report only why the selected
/// deterministic minimum treatment does not confirm it, not that bridge Pass is wrong.
export function getOpenerWeakCompetitiveRebidFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall !== 'Pass' || result.userCallMatchingRules.length > 0) return [];
  for (const entry of result.ruleDiagnostics) {
    const rejected = entry.candidates.find((candidate) =>
      candidate.call === 'Pass' && !candidate.ruleApplies &&
      candidate.callEvidence?.openerWeakCompetitiveRebid !== undefined);
    if (rejected === undefined) continue;
    const id = entry.rule.id;
    const context = entry.rule.auctionContext;
    if (context?.interference === 'takeoutDouble') {
      if (context.responderCall?.kind === 'notrump' && !facts.balancedOrSemiBalanced &&
          (facts.hcp <= 14 || facts.totalPointsWLength >= 12)) {
        return [`The selected Pass [${id}] after natural 1NT needs balanced or semi-balanced ` +
          'opener shape. A more distributional hand needs judgment; Pass is not necessarily wrong.'];
      }
      if (facts.hcp > 14) {
        return [`The selected minimum Pass [${id}] applies through 14 HCP (or to a ` +
          `lighter opening qualified by length points); you have ${facts.hcp} HCP. ` +
          'With extras, Pass or bidding on requires judgment.'];
      }
      if (facts.hcp < 12 && facts.totalPointsWLength < 12) {
        return [`The selected minimum Pass [${id}] requires a legitimate opening. Your ` +
          `${facts.hcp} HCP + ${facts.lengthPoints} length points = ` +
          `${facts.totalPointsWLength}, below the 12-point opening minimum.`];
      }
      continue;
    }
    if (context?.responderCall?.kind === 'raise') {
      return [`The selected minimum Pass [${id}] uses 12–15 support points. ` +
        `Your ${facts.hcp} HCP + ${facts.shortPoints} shortage points = ` +
        `${facts.totalPointsWShortage}. Further bidding—or Pass with extras—needs judgment.`];
    }
    if (context?.interference === 'notrumpOvercall' && context.responderCall?.kind === 'newSuit') {
      return [`The selected minimum Pass [${id}] accepts 12–15 HCP or a lighter opening ` +
        `with 12–15 length-adjusted points. Your hand has ${facts.hcp} HCP + ` +
        `${facts.lengthPoints} length points = ${facts.totalPointsWLength}. ` +
        'With extras, Pass can still be right but is not automatically confirmed.'];
    }
  }
  return [];
}

///
//// Opener after natural notrump responses in competition
///

/// Dedicated natural NT response continuations after a direct suit overcall.
function isOpenerCompetitiveNaturalNtRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && context.openerStrain === 'suit' &&
    context.sandwichInterference === 'none' && context.interference === 'suitOvercall' &&
    context.responderCall?.kind === 'notrump';
}

/// Explain the natural responder notrump promise, then the opener's actual hand and decision.
/// Passing over an opposing raise is distinct from agreeing to play partner's 1NT.
export function getOpenerCompetitiveNaturalNtRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  if (!isOpenerCompetitiveNaturalNtRule(rule)) return [];
  const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  if (candidate?.callEvidence?.openerNtInvitation !== undefined) return getOpenerNtInvitationLines(candidate);
  const info = candidate?.callEvidence?.openerCompetitiveNaturalNtRebid;
  if (candidate === undefined || info === undefined) return [];
  const own = suitPlural(`1${info.openingSuit}` as Call);
  const opponent = suitPlural(`1${info.opponentSuit}` as Call);
  const strength = facts.hcp < 12
    ? `Your ${facts.hcp} HCP + ${facts.lengthPoints} length points = ` +
      `${facts.totalPointsWLength} opening points; this is a legitimate lighter opening, ` +
      'not a strong notrump hand.'
    : `Your hand has ${facts.hcp} HCP.`;
  const responderRange = info.responseCall === '1NT' ? '6–10' :
    info.responseCall === '2NT' ? '11–12' : '13–15';
  const jordanNote = info.responseCall === '2NT'
    ? ' This is natural, not Jordan 2NT (an artificial limit-or-better raise after a takeout Double).'
    : info.responseCall === '1NT'
      ? ' This response is nonforcing, even if an uncontested major-opening 1NT would be forcing.'
      : '';
  const promise = `Partner's ${info.responseCall} is natural: ${responderRange} HCP, balanced ` +
    `distribution, and a stopper in the overcalled ${opponent}.${jordanNote}`;
  let decision: string;
  if (info.responseCall === '1NT' && candidate.call === 'Pass') {
    decision = info.currentContract === '1NT'
      ? `Your ${facts.balanced ? 'balanced' : 'semi-balanced'} shape and minimum ` +
        'strength support Pass, leaving partner in 1NT.'
      : `Advancer has raised the opponents to ${info.currentContract}. With ` +
        `${facts.balanced ? 'balanced' : 'semi-balanced'} shape and minimum strength, ` +
        'Pass declines to compete further; it does not leave partner playing 1NT.';
  } else if (info.responseCall === '1NT' && candidate.call === `2${info.openingSuit}`) {
    decision = `Your ${info.openingLength} ${own} and ${facts.hcp} HCP + ` +
      `${facts.lengthPoints} length points = ${facts.totalPointsWLength} total points ` +
      `meet the selected six-card and 12–16-point tests. ${candidate.call} describes ` +
      'the long opening suit rather than settling in 1NT.';
  } else if (info.responseCall === '1NT' && candidate.call === '2NT') {
    decision = `Your ${facts.balanced ? 'balanced' : 'semi-balanced'} 18–19-HCP hand ` +
      'qualifies for a natural 2NT invitation. Responder may Pass with minimum values ' +
      'or continue toward game with maximum values. The invitation does not establish protection in every suit.';
  } else if (info.responseCall === '1NT' && candidate.call === '3NT') {
    return getOpenerNaturalOneNtGameLines(candidate);
  } else if (info.responseCall === '2NT' && candidate.call === 'Pass') {
    decision = 'Pass declines the natural 2NT game invitation. The selected acceptance ' +
      'starts at 14 HCP; this hand has insufficient HCP for that automatic game action.';
  } else if (info.responseCall === '3NT' && candidate.call === 'Pass') {
    decision = 'Responder has already chosen game. With ordinary opening strength, ' +
      'Pass leaves 3NT in place; extra slam exploration is not automatic.';
  } else {
    return [];
  }
  return [`${promise} ${strength} ${decision} [${rule.id}]`];
}

/// Explain only a failed requirement of an actual candidate; extra-strength hands may still
/// merit bridge judgment rather than an absolute rejection of Pass or 3NT.
export function getOpenerCompetitiveNaturalNtRebidFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  if (result.ruleDiagnostics.some(({ rule }) => isOpenerCompetitiveNaturalNtRule(rule) &&
      rule.auctionContext?.responderCall?.level === 2 && rule.calls?.includes('3NT') === true)) {
    const ntInvitation = getOpenerNtInvitationFailureLines(result);
    if (ntInvitation.length > 0) return ntInvitation;
  }
  for (const entry of result.ruleDiagnostics) {
    if (!isOpenerCompetitiveNaturalNtRule(entry.rule)) continue;
    const candidate = entry.candidates.find((item) =>
      item.call === call && !item.ruleApplies &&
      item.callEvidence?.openerCompetitiveNaturalNtRebid !== undefined);
    if (candidate === undefined) continue;
    const info = candidate.callEvidence?.openerCompetitiveNaturalNtRebid;
    if (info === undefined) continue;
    if (call === 'Pass') {
      const maxHcp = info.responseCall === '1NT' ? 14 :
        info.responseCall === '2NT' ? 13 : 17;
      if (facts.hcp >= 12 && facts.hcp > maxHcp) {
        return [`The selected Pass after natural ${info.responseCall} covers ` +
          `12–${maxHcp} HCP or a lighter length-qualified opening; you have ${facts.hcp} HCP. ` +
          'Other choices may require additional judgment.'];
      }
      if (facts.hcp < 12 && facts.totalPointsWLength < 12) {
        return [`With ${facts.hcp} HCP + ${facts.lengthPoints} length points = ` +
          `${facts.totalPointsWLength} opening points, this hand does not meet the ` +
          '12-point light-opening minimum for the selected Pass treatment.'];
      }
      if (info.responseCall === '1NT' && !facts.balancedOrSemiBalanced) {
        return ['The selected minimum Pass after natural 1NT requires balanced or ' +
          'semi-balanced opener shape; this hand is more distributional.'];
      }
      continue;
    }
    if (info.responseCall === '1NT' && entry.rule.calls?.includes('2C') === true &&
        facts.lengths[info.openingSuit] < 6) {
      return [`${call} requires at least six ${suitPlural(`1${info.openingSuit}` as Call)}; ` +
        `you have ${facts.lengths[info.openingSuit]}. ` +
        'Repeating the opening suit here is a natural length description.'];
    }
    const constraint = entry.rule.appliesWhen;
    if (constraint === undefined || typeof constraint === 'function') continue;
    const hcp = constraint.hcp;
    if (hcp !== undefined && ((hcp.min !== undefined && facts.hcp < hcp.min) ||
        (hcp.max !== undefined && facts.hcp > hcp.max))) {
      const required = hcp.min !== undefined && hcp.max !== undefined
        ? `${hcp.min}–${hcp.max}` : hcp.min !== undefined
          ? `at least ${hcp.min}` : `at most ${hcp.max}`;
      return [`${call} under [${entry.rule.id}] requires ${required} HCP; ` +
        `you have ${facts.hcp}. A hand above the selected range may need further judgment.`];
    }
    if (constraint.totalPoints !== undefined) {
      const min = constraint.totalPoints.min;
      const max = constraint.totalPoints.max;
      const total = facts.totalPointsWLength;
      if ((min !== undefined && total < min) || (max !== undefined && total > max)) {
        return [`${call} under [${entry.rule.id}] requires ${min}–${max} ` +
          `length-adjusted points; ${facts.hcp} HCP + ${facts.lengthPoints} length points ` +
          `= ${total}.`];
      }
    }
    if (constraint.shape?.balancedOrSemiBalanced === true &&
        !facts.balancedOrSemiBalanced) {
      return [`${call} under [${entry.rule.id}] requires balanced or semi-balanced ` +
        'shape, which this hand lacks.'];
    }
    if (constraint.shape?.balanced === false && facts.balanced) {
      return [`${call} under [${entry.rule.id}] requires semi-balanced but ` +
        'not strictly balanced shape.'];
    }
  }
  return [];
}

///
//// Opener after interference over a 1NT opening
///

/// The candidate's own qualification supplies the decision; its evidence supplies
/// the actual stopper, fit and strength facts. Preserve DONT-on explanations,
/// while a DONT-off negative Double uses the natural opposing suit's meaning.
export function getOpenerOneNtInterferenceLines(result: BidEvalResult, rule: BidRule): string[] {
  const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === rule.id);
  const candidate = diagnostic?.candidates.find((item) =>
    item.call === result.normalizedCall && item.ruleApplies);
  if (candidate === undefined) return [];
  const e = (candidate.callEvidence ?? diagnostic?.callEvidence)?.openerOneNtInterference;
  if (e === undefined) return [];
  const opponents = e.opponentSuits.map((suit) => suitPlural(`1${suit}` as Call)).join(' and ');
  const responseSuit = e.responseSuit === null ? '' : suitPlural(`1${e.responseSuit}` as Call);
  const id = `[${rule.id}]`;
  switch (e.treatment) {
    case 'doubleFit':
      if (!e.dontDefense && e.fitSuit !== null) {
        const naturalSuit = e.opponentSuits[0];
        const fit = suitPlural(`1${e.fitSuit}` as Call);
        const promised = naturalSuit === 'C' || naturalSuit === 'D'
          ? 'at least four cards in both majors' : `at least four ${fit}`;
        return [`Responder's negative Double of the natural 2${naturalSuit} overcall ` +
          `promises ${promised}. Your ${e.fitLength} ${fit} provide the required fit, ` +
          `so ${candidate.call} shows that major economically ${id}.`];
      }
      return [`Responder's takeout Double of the natural spade overcall promises at least four hearts. Your ${e.fitLength} hearts establish an eight-card fit; show it with ${candidate.call} ${id}.`];
    case 'doubleNt':
      if (!e.dontDefense) {
        const naturalSuit = e.opponentSuits[0];
        return [`Responder's negative Double after the natural 2${naturalSuit} overcall ` +
          `shows support in the unbid major(s). You have no four-card fit in a promised ` +
          `major. With ${e.hcp} HCP and a stopper in the opposing ${opponents}, ` +
          `${candidate.call} describes your ${candidate.call === '2NT' ? 'minimum or middle' : 'maximum'} ` +
          `notrump opening ${id}.`];
      }
      return [`Responder's takeout Double promises at least four hearts, but you have fewer than four. With ${e.hcp} HCP and a stopper in the opposing ${opponents}, ${candidate.call} describes your ${candidate.call === '2NT' ? 'minimum or middle' : 'maximum'} notrump opening ${id}.`];
    case 'naturalPass':
      return [`Responder's ${e.response} is natural and nonforcing. With ${e.hcp} HCP${e.responseLevel === 3 ? ` and no complete set of stoppers in ${opponents}` : ''}, Pass accepts partner's ${responseSuit} rather than inventing a game bid ${id}.`];
    case 'majorRaise':
      return [`Responder's ${e.response} shows ${responseSuit} naturally. Your ${e.support}-card support and ${e.hcp} HCP permit ${candidate.call === `3${e.responseSuit}` ? 'an invitation' : 'game'} in the agreed major ${id}.`];
    case 'naturalThreeNt':
      if (!e.dontDefense) {
        return [`Responder's ${e.response} is a constructive, nonforcing natural ` +
          `${responseSuit} bid after the opponent's natural suit overcall. ` +
          `Your hand stops the opposing ${opponents}; without a preferred major fit, ` +
          `3NT is supported ${id}.`];
      }
      return [`Responder's ${e.response} is a constructive natural ${responseSuit} bid. The opponent's ${e.opponentSuits.length === 2 ? 'DONT 2H shows both majors' : '2S shows spades'}, and your hand has stoppers in ${opponents}; with no preferred major fit, 3NT is supported ${id}.`];
  }
}

/// A missing tested stopper or a forcing takeout Double is informative. Do not
/// infer rejection from a call that never survived its auction-specific refiner.
export function getOpenerOneNtInterferenceFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const call = result.normalizedCall;
  for (const diagnostic of result.ruleDiagnostics) {
    const candidate = diagnostic.candidates.find((item) => item.call === call &&
      !item.ruleApplies && item.callEvidence?.openerOneNtInterference !== undefined);
    const e = candidate?.callEvidence?.openerOneNtInterference;
    if (e === undefined) continue;
    const id = `[${diagnostic.rule.id}]`;
    if (call === '3NT' && e.missingStoppers.length > 0 &&
        (e.treatment === 'naturalThreeNt' || e.treatment === 'doubleNt')) {
      const promised = e.opponentSuits.map((suit) => suitPlural(`1${suit}` as Call)).join(' and ');
      const missing = e.missingStoppers.map((suit) => suitPlural(`1${suit}` as Call)).join(' and ');
      return [`This 3NT treatment needs stoppers in ${promised}; your hand lacks a stopper in ${missing} ${id}.`];
    }
    if (e.treatment === 'majorRaise' && (e.responseSuit === 'H' || e.responseSuit === 'S') &&
        (call === `4${e.responseSuit}` || (e.responseLevel === 2 && call === `3${e.responseSuit}`)) &&
        e.support < 3) {
      return [`Raising responder's ${suitPlural(`1${e.responseSuit}` as Call)} requires at least three-card support; you have ${e.support} ${id}.`];
    }
  }
  if (call === 'Pass') {
    const fit = result.ruleDiagnostics.find((item) =>
      item.callEvidence?.openerOneNtInterference?.treatment === 'doubleFit');
    const e = fit?.callEvidence?.openerOneNtInterference;
    if (e?.treatment === 'doubleFit' && e.fitSuit !== null) {
      return [`Responder's Double is a takeout request, not penalty. You have a four-card ${suitPlural(`1${e.fitSuit}` as Call)} fit and must respond; Pass does not describe it [${fit!.rule.id}].`];
    }
  }
  return [];
}

///
//// Opener after artificial support bids in competition
///

/// Explain a qualifying opener call after partner's artificial support bid or the opponents'
/// artificial cuebid of our agreed suit.  Qualification remains with the evaluated rule.
export function getOpenerArtificialSupportRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  const candidate = result.ruleDiagnostics.find((entry) => entry.rule.id === rule.id)
    ?.candidates.find((item) => item.call === result.normalizedCall && item.ruleApplies);
  const info = candidate?.callEvidence?.openerArtificialSupportRebid;
  if (candidate === undefined || info === undefined) return [];

  const points = facts.totalPointsWShortage;
  const suit = suitPlural(`1${info.openingSuit}` as Call);
  const length = info.openingLength;
  const isMinor = info.openingSuit === 'C' || info.openingSuit === 'D';
  const jordan = rule.auctionContext?.interference === 'takeoutDouble';
  const opponentCuebid = rule.auctionContext?.advancerCall?.kind === 'cuebid';
  const requiredPartnerSupport = jordan
    ? info.openingSuit === 'C' ? 5 : info.openingSuit === 'D' ? 4 : 3
    : isMinor ? 4 : 3;
  const context = opponentCuebid
    ? `Advancer's ${info.advancerCall ?? 'cuebid'} names our agreed ${suit} artificially; ` +
      'the opponents are not proposing to play in our suit.'
    : jordan
      ? `Partner's ${info.responderCall} is artificial Jordan 2NT after the takeout Double: ` +
        `10+ shortage-adjusted support points and at least ${requiredPartnerSupport} ${suit}. ` +
        'It is not a natural or Jacoby notrump response.'
      : `Partner's ${info.responderCall} cuebids the opponent's suit artificially: ` +
        `11+ shortage-adjusted support points and at least ${requiredPartnerSupport} ${suit}. ` +
        'This is a limit-or-better raise, not a natural new suit.';
  const strength = `Your ${facts.hcp} HCP plus ${facts.shortPoints} shortage ` +
    `point${facts.shortPoints === 1 ? '' : 's'} give ${points} support points, ` +
    `with ${length} ${suit}.`;
  let decision: string;
  if (!opponentCuebid && !jordan && candidate.call[0] === '3') {
    decision = `${candidate.call} shows the selected 12–13-point minimum. ` +
      'Responder can continue with stronger values.';
  } else if (!opponentCuebid && !jordan && candidate.call[0] === '4') {
    decision = `${candidate.call} reaches major-suit game with at least 14 opener ` +
      'support points opposite the stronger 11+ support-point cuebid.';
  } else if (jordan && candidate.call[0] === '3') {
    decision = `${candidate.call} shows the selected 12–14-point minimum. ` +
      'Responder can decide whether to bid game.';
  } else if (jordan && candidate.call[0] === '4') {
    decision = `${candidate.call} reaches major-suit game with at least 15 opener ` +
      'support points opposite Jordan’s 10+ support-point raise.';
  } else if (opponentCuebid && candidate.call === 'Pass') {
    decision = 'A 12–16-point opener may Pass the opponents’ artificial cuebid ' +
      'and defend rather than manufacture another bid.';
  } else if (opponentCuebid && candidate.call !== 'Pass') {
    decision = candidate.call === '3NT'
      ? 'The selected 19+-point 3NT action also requires balanced or semi-balanced ' +
        'distribution and a basic stopper in every naturally bid opponent suit; ' +
        'the artificial cuebid itself does not introduce a natural opponent suit.'
      : `${candidate.call} bids the agreed major game with at least 19 support points ` +
        'after the opponents’ artificial cuebid.';
  } else {
    return [];
  }
  return [`${context} ${strength} ${decision} [${rule.id}]`];
}

/// Give a hand-specific point-range failure only for an actual rejected candidate.
/// Passing our partner's artificial forcing raise is a separate, clear obligation.
export function getOpenerArtificialSupportRebidFailureLines(
    result: BidEvalResult, facts: HandFacts): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  if (call === 'Pass' && result.ruleDiagnostics.some((entry) =>
      entry.rule.auctionContext?.advancerCall?.kind !== 'cuebid' &&
      entry.candidates.some((candidate) => candidate.callEvidence?.openerArtificialSupportRebid !== undefined))) {
    return ['Partner’s support cuebid or Jordan 2NT is an artificial forcing raise. ' +
      'Opener must describe the hand; Pass does not satisfy that obligation.'];
  }
  for (const entry of result.ruleDiagnostics) {
    const candidate = entry.candidates.find((item) =>
      item.call === call && !item.ruleApplies &&
      item.callEvidence?.openerArtificialSupportRebid !== undefined);
    if (candidate === undefined) continue;
    const range = entry.rule.appliesWhen;
    if (range !== undefined && typeof range !== 'function' &&
        range.totalPoints !== undefined && range.totalPoints.valuation === 'shortage') {
      const { min, max } = range.totalPoints;
      const actual = facts.totalPointsWShortage;
      if ((min !== undefined && actual < min) || (max !== undefined && actual > max)) {
        const required = min === undefined ? `at most ${max}` :
          max === undefined ? `at least ${min}` : `${min}–${max}`;
        return [`${call} under [${entry.rule.id}] requires ${required} support points; ` +
          `you have ${actual}. This does not rule out other bridge choices.`];
      }
    }
    const openingSuit = candidate.callEvidence?.openerArtificialSupportRebid?.openingSuit;
    if (entry.rule.auctionContext?.advancerCall?.kind === 'cuebid' && openingSuit !== undefined &&
        call === (openingSuit === 'H' || openingSuit === 'S' ? `4${openingSuit}` : '3NT') &&
        facts.totalPointsWShortage < 19) {
      return [`${call} under [${entry.rule.id}] requires at least 19 support points; ` +
        `you have ${facts.totalPointsWShortage}. Further competition may need judgment.`];
    }
  }
  return [];
}

///
//// Opener after a forcing new-suit response in competition
///

/// Immediate continuation of a natural two-level response over a suit overcall.
/// The minimum support rule provides the one-round forcing failure even with no candidates.
function isOpenerImmediateForcingSupportRule (rule: BidRule): boolean {
  const context = rule.auctionContext;
  const points = typeof rule.appliesWhen === 'function' ? undefined : rule.appliesWhen?.totalPoints;
  return rule.kind === 'openerRebid' && context?.stage === 'openerRebid' &&
    context.openerLevel === 1 && context.openerStrain === 'suit' && context.sandwichInterference === 'none' &&
    context.interference === 'suitOvercall' && context.responderCall?.kind === 'newSuit' &&
    context.responderCall.level === 2 && context.responderCall.opponentSuit === false &&
    context.advancerCall === undefined && points?.valuation === 'shortage' &&
    rule.callCategory?.includes('invitational') !== true && rule.callCategory?.includes('signoff') !== true;
}

/// Describe opener's rebid after a forcing response and further competition using
/// the response's actual promise and opener's evaluated fit, shape, and values.
export function getOpenerForcingCompetitionRebidLines(
    result: BidEvalResult, rule: BidRule, facts: HandFacts): string[] {
  const matched = result.ruleDiagnostics.find((item) => item.rule.id === rule.id)
    ?.candidates.find((item) => item.ruleApplies && item.call === result.normalizedCall);
  const info = matched?.callEvidence?.openerCompetitiveForcingRebid;
  if (matched === undefined || info === undefined) return [];
  const call = matched.call;
  const ntHcpRequirement = matched.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: 'hcp' }> =>
      item.kind === 'hcp' && item.passed);
  const naturalNtStrength = ntHcpRequirement === undefined ?
    `Your balanced ${facts.hcp}-HCP hand qualifies for natural ${call}.` :
    `Your balanced hand has ${ntHcpRequirement.actual} HCP, meeting the ` +
      `${strengthRange(ntHcpRequirement)} requirement for natural ${call}.`;
  const shortageRequirement = matched.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: 'totalPoints' }> =>
      item.kind === 'totalPoints' && item.valuation === 'shortage' && item.passed);
  const supportPoints = shortageRequirement?.actual ?? facts.totalPointsWShortage;
  const shortageRange = shortageRequirement === undefined ? '' :
    ` meet the ${strengthRange(shortageRequirement, 'shortage')} requirement`;
  const shortageBreakdown = shortageRequirement?.hcp === undefined ? '' :
    ` (${shortageRequirement.hcp} HCP + ${supportPoints - shortageRequirement.hcp} shortage ` +
      `point${supportPoints - shortageRequirement.hcp === 1 ? '' : 's'})`;
  const supportFit = `${info.responseSupport} cards in responder’s ${suitPlural(`1${info.responseSuit}` as Call)}`;
  const stopperHoldings = info.opponentStoppers.filter((item) => item.passed).map((item) =>
    `${suitPlural(`1${item.suit}` as Call)} (${item.holding})`);
  const stopperEvidence = stopperHoldings.length === 0 ||
    stopperHoldings.length !== info.opponentStoppers.length
    ? 'A basic stopper is required in every naturally bid opponent suit.'
    : `Your ${stopperHoldings.length === 1 ? 'holding' : 'holdings'} in ` +
      `${stopperHoldings.join(' and ')} ${stopperHoldings.length === 1 ? 'meets' : 'meet'} ` +
      `the app’s basic stopper standard.`;
  const lengthRequirement = matched.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: 'totalPoints' }> =>
      item.kind === 'totalPoints' && item.valuation === 'length' && item.passed);
  const lengthPoints = lengthRequirement?.actual ?? facts.totalPointsWLength;
  const lengthStrength = lengthRequirement === undefined ?
    `Your ${lengthPoints} total points with length` :
    `Your ${lengthPoints} total points with length meet the ` +
      `${strengthRange(lengthRequirement, 'length')} requirement`;
  const shape = info.rebidSuit === null ? '' :
    `${info.rebidLength} ${suitPlural(call)}`;
  const rebidLengthRequirement = matched.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: 'suitLength' }> =>
      item.kind === 'suitLength' && item.suit === info.rebidSuit && item.passed);
  const rebidHolding = rebidLengthRequirement?.min === undefined ?
    `Your ${shape} describe the bid suit` :
    `Your ${shape} meet the ${rebidLengthRequirement.min}-card ` +
      `${info.rebidSuit === info.openingSuit ? 'repeat' : 'second-suit'} requirement`;
  // A competitive reverse can separately test the first and second suits.
  const openingLengthRequirement = matched.callEvidence?.requirements?.find(
    (item): item is Extract<Requirement, { kind: 'suitLength' }> =>
      item.kind === 'suitLength' && item.suit === info.openingSuit && item.passed);
  const openingHolding = openingLengthRequirement?.min === undefined ? '' :
    ` Your ${info.openingLength} ${suitPlural(`1${info.openingSuit}` as Call)} meet the ` +
      `${openingLengthRequirement.min}-card opening-suit requirement.`;
  const responseMeaning = info.responseLevel === 2
    ? 'Responder showed 5+ cards and 10+ HCP in a natural two-level suit, forcing one round but not necessarily to game.'
    : `Responder showed ${info.responseMinLength}+ cards and 6+ HCP in a natural ` +
      'one-level new suit, forcing one round.';
  const categories = rule.callCategory ?? [];
  const raise = info.rebidSuit === info.responseSuit;
  const repeat = info.rebidSuit === info.openingSuit;
  const secondSuit = info.rebidSuit !== null && !raise && !repeat;
  let reason: string;
  if (!info.afterAdvancerAction && raise && !categories.includes('invitational') && !categories.includes('signoff')) {
    reason = `Your ${supportPoints} total points with shortage${shortageRange}, and your ` +
      `${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'This minimum raise confirms a fit without treating the forcing response as game forcing.';
  } else if (!info.afterAdvancerAction && repeat) {
    reason = `${lengthStrength}. ${rebidHolding}. ` +
      `The economical repeat ${call} shows opener's long suit; responder can still bid again.`;
  } else if (!info.afterAdvancerAction && secondSuit && !categories.includes('forcing')) {
    reason = `${lengthStrength}. ${rebidHolding}. ${call} describes an economical ` +
      'natural second suit without promising reverse strength.';
  } else if (!info.afterAdvancerAction && secondSuit && categories.includes('forcing')) {
    reason = `${lengthStrength}. ${rebidHolding}. ${call} is a strength-showing, ` +
      'forcing natural reverse rather than an economical minimum rebid.';
  } else if (!info.afterAdvancerAction && call === '2NT') {
    reason = `${naturalNtStrength} ${stopperEvidence} This is a natural ` +
      'opener rebid, not an artificial response.';
  } else if (!info.afterAdvancerAction && raise && categories.includes('invitational')) {
    reason = `Your ${supportPoints} total points with shortage${shortageRange}, and your ` +
      `${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'Four of a minor remains below game: this is a constructive invitation, ' +
      'and responder may Pass or continue toward five of the minor.';
  } else if (!info.afterAdvancerAction && raise && categories.includes('signoff') && shortageRequirement?.max === 18) {
    reason = `Your ${supportPoints} total points with shortage${shortageBreakdown}${shortageRange}, ` +
      `and your ${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'Four of a major is game, not a below-game invitation.';
  } else if (!info.afterAdvancerAction && call === '3NT') {
    reason = `${naturalNtStrength} ${stopperEvidence} This reaches game even ` +
      'though responder’s competitive two-level new suit was forcing for one round, ' +
      'not necessarily to game.';
  } else if (!info.afterAdvancerAction && raise && categories.includes('signoff')) {
    reason = `Your ${supportPoints} total points with shortage${shortageBreakdown}${shortageRange}, ` +
      `and your ${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'With maximum values, opener can bid game: four of a major needs ten tricks; ' +
      'five of a minor needs eleven.';
  } else if (info.afterAdvancerAction && raise && !categories.includes('signoff')) {
    reason = `Your ${supportPoints} total points with shortage${shortageRange}, and your ` +
      `${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'Advancer has competed, so the app uses the cheapest available natural ' +
      'raise below game rather than preserving an old jump.';
  } else if (info.afterAdvancerAction && repeat) {
    reason = `${lengthStrength}. ${rebidHolding}. ${call} is the cheapest ` +
      'still-available opening-suit repeat through the three level; competition ' +
      'does not automatically turn a blocked partscore rebid into game.';
  } else if (info.afterAdvancerAction && secondSuit && !categories.includes('forcing')) {
    reason = `${lengthStrength}. ${rebidHolding}. ${call} remains an economical ` +
      'natural second-suit rebid; further competition has not changed it into ' +
      'a strength-showing reverse or automatic game bid.';
  } else if (info.afterAdvancerAction && secondSuit && categories.includes('forcing')) {
    reason = `${lengthStrength}. ${rebidHolding}.${openingHolding} ` +
      `${call} remains a strength-showing, forcing reverse because the same bid ` +
      'is available; the app does not promote a blocked reverse one level higher.';
  } else if (info.afterAdvancerAction && call.endsWith('NT')) {
    reason = `${naturalNtStrength} ${stopperEvidence} The bid remains at its ` +
      'normal strength-defined level after advancer competes; an unavailable ' +
      'NT rebid is not moved one level higher just because of competition.';
  } else if (info.afterAdvancerAction && raise && categories.includes('signoff')) {
    reason = `Your ${supportPoints} total points with shortage${shortageBreakdown}${shortageRange}, ` +
      `and your ${supportFit} meet the ${info.requiredSupport}-card support requirement for ${call}. ` +
      'With maximum values and responder’s forcing suit established, opener ' +
      'can still bid the appropriate game despite further competition.';
  } else if (info.afterAdvancerAction && call === 'Pass') {
    const minimumPoints = matched.callEvidence?.requirements?.find(
      (item): item is Extract<Requirement, { kind: 'totalPoints' }> =>
        item.kind === 'totalPoints' && item.passed);
    const valuation = minimumPoints?.valuation ?? 'length';
    const minimumRange = minimumPoints === undefined ? '' :
      minimumPoints.min !== undefined && minimumPoints.max !== undefined
        ? `${minimumPoints.min}–${minimumPoints.max}`
        : minimumPoints.min !== undefined ? `at least ${minimumPoints.min}`
        : `at most ${minimumPoints.max}`;
    const minimumStrength = minimumPoints === undefined ? 'With minimum values' :
      `Your ${minimumPoints.actual} total points with ${valuation} are within ` +
      `the ${minimumRange} minimum-Pass range`;
    reason = `${minimumStrength}. Advancer’s competing bid removes opener’s ` +
      'immediate obligation to rebid when no selected natural continuation ' +
      'qualifies. Pass does not change what responder originally promised; ' +
      'responder has another opportunity to act.';
  } else {
    return [];
  }
  return [`${responseMeaning} ${reason} [${rule.id}]`];
}

/// Explain only requirements that were actually checked for the rejected candidate.
/// Different kinds and repeated suit lengths are chosen explicitly, not by their array order.
export function getOpenerForcingCompetitionRebidFailureLines(result: BidEvalResult): string[] {
  if (result.normalizedCall === null || result.userCallMatchingRules.length > 0) return [];
  const call = result.normalizedCall;
  if (call === 'Pass' && result.ruleDiagnostics.some((entry) =>
      isOpenerImmediateForcingSupportRule(entry.rule))) {
    return ['Responder’s natural two-level new suit after the overcall is forcing ' +
      'for one round. With advancer Passing, opener must rebid; the selected ' +
      'agreement does not necessarily force game.'];
  }
  for (const entry of result.ruleDiagnostics) {
    const rejected = entry.candidates.find((candidate) =>
      candidate.call === call && !candidate.ruleApplies &&
      candidate.callEvidence?.openerCompetitiveForcingRebid !== undefined);
    const requirements = rejected?.callEvidence?.requirements ?? [];
    const failedHcp = requirements.find((item): item is Extract<Requirement, { kind: 'hcp' }> =>
      item.kind === 'hcp' && !item.passed);
    const failedPoints = requirements.find((item): item is Extract<Requirement, { kind: 'totalPoints' }> =>
      item.kind === 'totalPoints' && !item.passed);
    const failedLengths = requirements.filter((item): item is Extract<Requirement, { kind: 'suitLength' }> =>
      item.kind === 'suitLength' && !item.passed);
    const failedSupport = requirements.find((item): item is Extract<Requirement, { kind: 'partnerSupport' }> =>
      item.kind === 'partnerSupport' && !item.passed);
    const failedBalance = requirements.find((item): item is Extract<Requirement, { kind: 'balanced' }> =>
      item.kind === 'balanced' && !item.passed);
    const reasons: string[] = [];
    if (failedHcp !== undefined) {
      reasons.push(`requires ${strengthRange(failedHcp)}, but you have ${failedHcp.actual} HCP`);
    }
    if (failedPoints !== undefined) {
      const valuation = failedPoints.valuation ?? 'length';
      const breakdown = valuation === 'shortage' && failedPoints.hcp !== undefined
        ? ` (${failedPoints.hcp} HCP + ${failedPoints.actual - failedPoints.hcp} shortage ` +
          `point${failedPoints.actual - failedPoints.hcp === 1 ? '' : 's'})`
        : '';
      reasons.push(`requires ${strengthRange(failedPoints, valuation)}, but you have ` +
        `${failedPoints.actual} total points with ${valuation}${breakdown}`);
    }
    for (const length of failedLengths) {
      if (length.suit === undefined || length.actual === undefined || length.min === undefined) {
        continue;
      }
      reasons.push(`requires at least ${length.min} ${suitPlural(`1${length.suit}` as Call)}, ` +
        `but you have ${length.actual}`);
    }
    if (failedSupport !== undefined && failedSupport.actual !== undefined &&
        failedSupport.min !== undefined) {
      const suit = failedSupport.suit === undefined ? 'responder’s suit'
        : `responder’s suit (${suitPlural(`1${failedSupport.suit}` as Call)})`;
      reasons.push(`requires at least ${failedSupport.min} cards supporting ${suit}, ` +
        `but you have ${failedSupport.actual}`);
    }
    if (failedBalance !== undefined) {
      reasons.push('requires a balanced hand, but yours is not balanced');
    }
    if (reasons.length > 0) {
      return [`${call} does not qualify: it ${reasons.join('; it also ')}. [${entry.rule.id}]`];
    }
  }
  return [];
}


///
//// Opener after a preemptive jump overcall and advancer Pass
///

/// The jump-overcall refiner selects one descriptive action before qualification.
/// Its rule-level evidence remains available even when the refiner removed a
/// different candidate; use it only to describe the tested selected action.
export function getOpenerJumpOvercallRebidLines(result: BidEvalResult, rule: BidRule): string[] {
  const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === rule.id);
  const candidate = diagnostic?.candidates.find((item) =>
    item.call === result.normalizedCall && item.ruleApplies);
  if (candidate === undefined) return [];
  const e = (candidate.callEvidence ?? diagnostic?.callEvidence)?.openerJumpOvercallRebid;
  if (e === undefined || e.selectedCall !== candidate.call) return [];
  const own = suitPlural(`1${e.openingSuit}` as Call);
  const opponent = suitPlural(`1${e.opponentSuit}` as Call);
  const shown = e.responseSuit === null ? '' : suitPlural(`1${e.responseSuit}` as Call);
  const id = `[${rule.id}]`;
  if (e.kind === 'supportCuebid') {
    return [`Responder's ${e.responseCall} cuebids the opponent's ${opponent} artificially to promise strong ${own} support. Return to the agreed major at ${candidate.call}; the cuebid did not show ${opponent} ${id}.`];
  }
  if (e.kind === 'raise') {
    return [`Responder's three-level ${own} raise is nonforcing. Your ${e.supportPoints} support points ${candidate.call === 'Pass' ? 'allow Pass rather than pushing to game' : 'support bidding major game'} ${id}.`];
  }
  if (e.kind === 'notrumpTwo') {
    return [`Responder's natural 2NT is invitational and already promises a ${opponent} stopper. With ${e.hcp} HCP, you ${candidate.call === 'Pass' ? 'decline' : 'accept'} the invitation ${id}.`];
  }
  if (e.kind === 'notrumpThree') {
    return [`Responder has already bid natural 3NT. Your ${e.hcp} HCP do not require further bidding over this game signoff ${id}.`];
  }
  if (e.kind === 'negativeDouble') {
    if (e.selectedSuit !== null && e.selectedSuit !== e.openingSuit) {
      return [`Responder's negative Double asks for the unbid suits. Your ${e.selectedLength} ${suitPlural(`1${e.selectedSuit}` as Call)} justify showing the available fit with ${candidate.call} ${id}.`];
    }
    if (e.selectedSuit === e.openingSuit) {
      return [`Responder's negative Double is forcing. With no four-card implied-suit fit but ${e.openingLength} ${own}, repeat your opening suit at ${candidate.call} ${id}.`];
    }
    return [`Responder's negative Double is forcing. Without a four-card implied-suit fit, your ${e.hcp}-HCP notrump hand stops the opponent's ${opponent}; describe it with ${candidate.call} ${id}.`];
  }
  if (e.kind === 'newSuitTwo' || e.kind === 'newSuitThree') {
    const force = e.kind === 'newSuitThree' ? 'game forcing' : 'forcing for one round';
    const lead = `Responder's ${e.responseCall} shows natural ${shown} and is ${force}.`;
    if (e.selectedSuit === e.responseSuit) {
      return [`${lead} Your ${e.responseSupport}-card support establishes a fit; raise to ${candidate.call} ${id}.`];
    }
    if (e.selectedSuit === e.openingSuit) {
      return [`${lead} With ${e.openingLength} ${own} and no earlier eligible fit, repeat your opening suit at ${candidate.call} ${id}.`];
    }
    if (e.selectedSuit !== null) {
      return [`${lead} Your ${e.selectedLength} ${suitPlural(`1${e.selectedSuit}` as Call)} allow the economical second-suit description ${candidate.call} ${id}.`];
    }
    return [`${lead} Your ${e.hcp}-HCP balanced or semi-balanced hand stops the opponent's ${opponent}, supporting natural ${candidate.call} ${id}.`];
  }
  return [];
}

export function getOpenerJumpOvercallRebidFailureLines(result: BidEvalResult): string[] {
  if (result.userCallMatchingRules.length > 0 || result.normalizedCall === null) return [];
  const call = result.normalizedCall;
  const considered = result.ruleDiagnostics.filter((item) =>
    item.rule.kind === 'openerRebid' &&
    item.callEvidence?.openerJumpOvercallRebid !== undefined);
  // Cite the rule that actually qualified the selected alternative, not an
  // unrelated suit rule whose refiner returned no calls.
  const diagnostic = considered.find((item) => item.candidates.some((candidate) =>
    candidate.ruleApplies)) ??
    considered.find((item) => call === '3NT' &&
      item.rule.calls?.includes('3NT') === true) ??
    considered[0];
  const evidence = diagnostic?.callEvidence?.openerJumpOvercallRebid ??
    result.ruleDiagnostics.flatMap((item) => item.candidates)
      .find((item) => item.callEvidence?.openerJumpOvercallRebid !== undefined)
      ?.callEvidence?.openerJumpOvercallRebid;
  if (evidence === undefined) return [];
  const e = evidence;
  const id = diagnostic === undefined ? '' : ` [${diagnostic.rule.id}]`;
  const forcing = e.kind === 'negativeDouble' || e.kind === 'newSuitTwo' ||
    e.kind === 'newSuitThree' || e.kind === 'supportCuebid';
  if (call === 'Pass' && forcing) {
    return [`Responder's ${e.kind === 'negativeDouble' ? 'negative Double' :
      `${e.responseCall} ${e.kind === 'supportCuebid' ? 'artificial support cuebid' : 'natural new suit'}`} is ${e.kind === 'newSuitThree' || e.kind === 'supportCuebid' ? 'game forcing' : 'forcing for one round'}. Pass does not satisfy the force; ${e.selectedCall === null ? 'a further bid needs partnership judgment' : `${e.selectedCall} is a selected descriptive reply`}${id}.`];
  }
  if (call === '3NT' && e.kind === 'supportCuebid' &&
      e.selectedCall === `4${e.openingSuit}` &&
      getApplicableCandidateCalls(result).some((item) => item.call === e.selectedCall)) {
    return [`Responder's ${e.responseCall} is an artificial, game-forcing cuebid ` +
      `showing support for your ${suitPlural(`1${e.openingSuit}` as Call)}. ` +
      `${e.selectedCall} is the selected major-suit game; ${call} does not describe ` +
      `that agreed fit${id}.`];
  }
  if (call === '3NT' && e.kind === 'notrumpTwo' && e.selectedCall === 'Pass' &&
      e.hcp <= 13 && getApplicableCandidateCalls(result).some((item) =>
        item.call === 'Pass' && item.callEvidence?.openerJumpOvercallRebid !== undefined)) {
    return [`Responder's natural 2NT invites game. With ${e.hcp} HCP, you are below ` +
      `the 14-HCP minimum for accepting with 3NT; Pass declines the invitation${id}.`];
  }
  if (call === '3NT' && forcing && !e.stopped) {
    return [`A natural 3NT opener rebid after ${e.responseCall} requires a stopper ` +
      `in the opponent's ${suitPlural(`1${e.opponentSuit}` as Call)}; ` +
      `your hand has no such stopper${id}.`];
  }
  if (e.kind === 'supportCuebid' && e.selectedCall !== null &&
      call === `4${e.opponentSuit}`) {
    return [`Responder's cuebid names the opponent's ${suitPlural(`1${e.opponentSuit}` as Call)} artificially; it supports opener's ${suitPlural(`1${e.openingSuit}` as Call)}. The selected game is ${e.selectedCall}, not the opponent's suit${id}.`];
  }
  return [];
}

///
//// Shared suit, stopper, and strength wording
///

function suitName(call: Call): string {
  switch (call[1]) {
    case 'C': return 'club';
    case 'D': return 'diamond';
    case 'H': return 'heart';
    case 'S': return 'spade';
    default: return 'bid';
  }
}

function namedStopperSuit(check: Extract<Requirement, { kind: 'stopper' }>): string {
  return check.suit === undefined ? "opener's suit" : suitPlural(`1${check.suit}` as Call);
}

function strengthValue(check: Extract<Requirement, { kind: 'hcp' | 'totalPoints' }>,
                       valuation: 'length' | 'shortage' | null = null): string {
  const units = check.kind === 'hcp' ? 'HCP' :
    valuation === 'length' ? 'total points with length' :
    valuation === 'shortage' ? 'total points with shortage' : 'total points';
  return `${check.actual} ${units}`;
}

function strengthRange(check: Extract<Requirement, { kind: 'hcp' | 'totalPoints' }>,
                       valuation: 'length' | 'shortage' | 'support' | 'length-adjusted' | null = null): string {
  const units = check.kind === 'hcp' ? 'HCP' :
    valuation === 'length' ? 'total points with length' :
    valuation === 'shortage' ? 'total points with shortage' :
    valuation === 'support' ? 'support points' :
    valuation === 'length-adjusted' ? 'length-adjusted points' : 'total points';
  if (check.min !== undefined && check.max !== undefined) {
    return `${check.min}–${check.max} ${units}`;
  }
  if (check.min !== undefined) return `at least ${check.min} ${units}`;
  if (check.max !== undefined) return `at most ${check.max} ${units}`;
  return `the required ${units}`;
}

function hcpRangeText(check: Extract<NonNullable<CallEvidence['requirements']>[number], { kind: 'hcp' }>): string {
  if (check.min !== undefined && check.max === check.min) return `${check.min} HCP`;
  if (check.min !== undefined && check.max !== undefined) return `${check.min}–${check.max} HCP`;
  if (check.min !== undefined) return `at least ${check.min} HCP`;
  if (check.max !== undefined) return `at most ${check.max} HCP`;
  return 'the required HCP range';
}

function suitPlural(call: Call): string {
  switch (call[1]) {
    case 'C': return 'clubs';
    case 'D': return 'diamonds';
    case 'H': return 'hearts';
    case 'S': return 'spades';
    default: return 'suit cards';
  }
}
