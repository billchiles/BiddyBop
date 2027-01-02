/// Run saved practice deals through the production evaluator without changing bidding behavior.
/// Each stage tests the calls supported by specified rules and selected eliminations/orderings.
import { getTestedStages } from './stats';
import { getResponderStrongSecondSuit } from '../src/models/responder-rebidding-functions';
import { defaultBiddingSystem, type BidRule, type BiddingSystem, type Call, type CallCategory, type SuitBid, type BidStage, type SandwichInterference, type SandwichResponseKind } from '../src/models/bidding-types';
import { compareSuitBids, getAdvancerCallKindForOpenerRebid, getNextBiddingRuleStage,
         getDirectInterference, getPartnerOneNtSuitInterference,
         getRecordedPracticeCorrection, getNextSeat, getSeatAtOffset, isPracticeSequenceComplete, isLegalCall, auctionIsComplete, parseSuitBid, responseJump }
  from '../src/models/auction';
import { evaluateRules, evaluateUserCall, getApplicableCandidateCalls, makeRuleEvalContext, makeAuctionPublicContext, getCallPublicMeaning, getSandwichInterference, getSandwichResponseInfo, getSandwichOpenerRebidKind, evaluateCurrentContextRules, getBiddingTurnStatus, getOutstandingForce,
         getUnfulfilledForceAtAuctionEnd, normalizeCallInput,
         maybeSuppressFallbackPasses, type RuleEvalResult, type CandidateCallMatch } from '../src/models/biddingEvaluation';
import { getHandFacts, makeRuleTestBoard, type Suit, type Board } from '../src/models/cards';
import { getBidExplanationLines, getMatchedCallExplanationLines, getRecordedCallExplanationLines,
         getRuleExplanationLines, getOutstandingForceGuidance, getCompetitiveResponseAlternativeLines,
         getCompetitiveResponseLines, getStage6BCompetitiveAlternativeLines,
         getJumpResponseLines, getJumpResponseFailureLines,
         getNaturalNewSuitOvercallLines,
         getMinorResponseSupportLines, getMinorResponseFailureLines, getMajorNoSupportLines, getMajorSupportLines,
         getMajorDirectThreeNtLines, getMajorDirectThreeNtFailureLines,
         getNaturalAdvanceLines, getNaturalOneNtAdvanceLines,
         getTakeoutAdvanceFailureLines, getStrongTwoCResponseLines,
         getCompetitiveRaiseAdvanceLines, getCompetitiveRaiseAdvanceFailureLines,
         getCompetitiveNaturalAdvanceLines, getJumpAdvanceLines, getJumpAdvanceFailureLines,
         getJumpAdvanceAlternativeLines, getWeakTwoTwoNtAdvanceAlternativeLines,
         getOpeningRequirementFailureLines, getOpeningRequirementSupportLine,
         getPreemptOpeningSupportLine, getPreemptOpeningFailureLines,
         getNotrumpPartnerResponseLines, getNotrumpPartnerResponseFailureLines,
         getResponseSelectionFailureLines, getResponseSelectionSupportLines,
         getConventionalForcingPassFailureLines,
         getResponderForcingPassFailureLines, getOvercallerConventionFailureLines,
         getCompetitiveResponseFailureLines, getMajorSupportFailureLines,
         getOpenerConventionalRebidFailureLines, getStrongTwoCResponseFailureLines,
         getDontInitialSupportLine, getDontInitialFailureLines,
         getNaturalOvercallSupportLine, getNaturalOvercallFailureLines,
         getBalancingCallSupportLine, getBalancingCallFailureLines,
         getBalancingDoubleSupportLine, getDirectOvercallPassSupportLine,
         getJumpOvercallSupportLine,
         getWeakTwoOvercallSupportLine, getWeakTwoOvercallFailureLines,
         getNaturalOneNtDefenseRebidLines,
         getNaturalSuitOvercallerRebidLines, getNaturalSuitOvercallerRebidFailureLines,
         getNaturalResponderRebidLines, getNaturalResponderRebidFailureLines,
         getOpenerOneLevelNewSuitRebidLines, getOpenerOneLevelNewSuitRebidFailureLines,
         getOpenerTwoLevelNewSuitRebidLines,
         getConventionalResponderRebidLines, getConventionalResponderRebidFailureLines,
         getContestedSuitOvercallerRebidLines, getContestedSuitOvercallerRebidFailureLines,
         getTakeoutDoublerRebidLines, getTakeoutDoublerRebidFailureLines,
         getOneNtOvercallerRebidLines, getOneNtOvercallerRebidFailureLines,
         getOvercallerStaymanRebidLines,
         getWeakTwoDefenseRebidLines, getWeakTwoDefenseRebidFailureLines,
         getOpenerArtificialSupportRebidLines, getOpenerArtificialSupportRebidFailureLines,
         getOpenerCompetitiveNaturalNtRebidLines, getOpenerCompetitiveNaturalNtRebidFailureLines,
         getOpenerOneNtInterferenceLines, getOpenerOneNtInterferenceFailureLines,
         getOpenerJumpOvercallRebidLines, getOpenerJumpOvercallRebidFailureLines,
         getOpenerNegativeDoubleRebidFailureLines,
         getOpenerWeakCompetitiveRebidLines, getOpenerWeakCompetitiveRebidFailureLines,
         getOpenerThreeLevelGameForceRebidLines, getOpenerThreeLevelGameForceRebidFailureLines,
         getOpenerForcingRebidPassFailureLines, getOvercallerForcingAdvancePassFailureLines,
         getOpenerWeakTwoInquiryRebidLines, getOpenerWeakTwoInquiryRebidFailureLines,
         getWeakTwoResponseLines, getThreeLevelPreemptResponseLines,
         getThreeLevelPreemptResponseFailureLines }
  from '../src/models/explanations';
import { ResponseBidRules } from '../src/models/responding-rules';
import { OpenerRebidRules } from '../src/models/opener-rebidding-rules';
import { SIMPLE_OVERCALL_TEST_DEALS, TAKEOUT_DOUBLE_TEST_DEALS, NATURAL_1NT_OVERCALL_TEST_DEALS,
         NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS, CONTESTED_OVERCALL_REBID_TEST_DEALS,
         TAKEOUT_DOUBLER_REBID_TEST_DEALS, NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
         WEAK_TWO_REBID_TEST_DEALS }
  from '../src/models/overcalling-test-deals';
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
         ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS, DONT_1NT_DEFENSE_TEST_DEALS,
         NATURAL_1NT_DEFENSE_TEST_DEALS,
         WEAK_TWO_2NT_CONTINUATION_TEST_DEALS, WEAK_TWO_DEFENSE_TEST_DEALS,
         RESPONSE_AFTER_1NT_OPENING_TEST_DEALS,
         RESPONSE_AFTER_2NT_OPENING_TEST_DEALS,
         OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS,
         RESPONSE_AFTER_MAJOR_OPENING_TEST_DEALS,
         RESPONSE_TO_STRONG_2C_TEST_DEALS,
         RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS,
         RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS,
         RESPONDER_AFTER_1NT_OVERCALL_TEST_DEALS,
         RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
         RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS,
         OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS,
         RULE_TEST_DEAL_BUCKETS, getRulesBucketTestDeals, isPracticeDealCompatible, OPENING_BID_TEST_DEALS, BALANCING_TEST_DEALS,
         type RuleTestDeal }
  from '../src/models/test-deals-registry';


type ConventionSetting = 'stayman' | 'jacobyTransfers' | 'texasTransfers';
type ConventionValues = Pick<BiddingSystem, ConventionSetting>;

/// Representative agreements for checking whether the UI can safely offer each practice deal.
/// These are compatibility checks, not an exhaustive test of every convention combination.
const CONVENTION_CONFIGURATIONS: { name: string; settings: ConventionValues }[] = [
  { name: 'modern with Texas', settings: { stayman: true, jacobyTransfers: true, texasTransfers: true } },
  { name: 'modern without Texas', settings: { stayman: true, jacobyTransfers: true, texasTransfers: false } },
  { name: 'Stayman only', settings: { stayman: true, jacobyTransfers: false, texasTransfers: false } },
  { name: 'basic natural', settings: { stayman: false, jacobyTransfers: false, texasTransfers: false } },
];
const CONVENTION_SETTINGS: ConventionSetting[] = ['stayman', 'jacobyTransfers', 'texasTransfers'];

/// Existing convention-specific regression checks explicitly enable DONT; the app default is off.
const dontOnSystem: BiddingSystem = { ...defaultBiddingSystem, dont: true };

//// Test execution
/// Continue running independent test groups after an unexpected exception. Individual
/// assertion failures are already counted within their groups; preserve those counts.
function runAllRuleTests (): void {
  if (defaultBiddingSystem.dont) throw new Error('Natural 1NT defense must be the default.');
  const testGroups: (() => number)[] = [
    runMajorNoSupportAgreementTests,
    runBasicOpeningExplanationTests,
    runPreemptOpeningHonorEvidenceTests,
    runMixedRebidRegressionTests,
    runResponderAfterMinorJumpRepeatTests,
    runMinorRaisePlacementTests,
    runOpenerNaturalTwoNtAcceptanceTests,
    runDefensiveNtProtectionTests,
    runOpenerPassAfterPreemptRaiseTests,
    runStrongOpenerAfterMajorSimpleRaiseTests,
    runStrongTwoCFourFourFourOneBoundaryTests,
    runStrongTwoCPositiveSuitEvidenceTests,
    runPreemptResponseEvidenceTests,
    runResponderStrongAndSupportConventionTests,
    runAuctionHelperTests,
    runResponderNtConventionTests,
    runTwoNtNaturalResponseEvidenceTests,
    runNotrumpExplanationRuleIdentityTests,
    runInitialOvercallExplanationRuleIdentityTests,
    runInitialResponseExplanationRuleIdentityTests,
    runInitialAdvanceExplanationRuleIdentityTests,
    runCompetitiveAdvanceExplanationRuleIdentityTests,
    runOvercallerRebidExplanationRuleIdentityTests,
    runOpenerOneNtRebidExplanationRuleIdentityTests,
    runOpenerOneLevelNewSuitRebidExplanationRuleIdentityTests,
    runOpenerTwoLevelNewSuitRebidExplanationRuleIdentityTests,
    runResponderRebidExplanationRuleIdentityTests,
    runSpecializedOpenerRebidExplanationRuleIdentityTests,
    runOpenerRaiseAndConventionalRebidExplanationRuleIdentityTests,
    runOpenerCompetitiveRebidExplanationRuleIdentityTests,
    runTwoNtGamePlacementTests,
    runOpenerNaturalOneNtGameTests,
    runFallbackPassSuppressionTests,
    runOpeningPositionAndPassTests,
    runWeakTwoOpeningRangeTests,
    runWeakTwoInquiryExplanationTests,
    runAuctionContextTests,
    runPublicCallMeaningTests,
    runSandwichInfrastructureTests,
    runSandwichOneLevelNewSuitTests,
    runSandwichOneNtAndSimpleRaiseTests,
    runSandwichHigherResponseTests,
    runSandwichOpenerOneLevelNewSuitTests,
    runSandwichRemainingOpenerTests,
    runSandwichSuitAdvanceTests,
    runSandwichTakeoutAdvanceTests,
    runSandwichResponderRebidTests,
    runSandwichResponderSecondSuitGuidanceTests,
    runStandardDiamondRebidGuidanceTests,
    runNaturalTwoClubResponseTests,
    runShortMinorResponseTests,
    runExceptionalStrongSupportTests,
    runCompetitiveStrongResponderTests,
    runAuctionAppropriateFailureExplanationTests,
    runSandwichOvercallerRebidTests,
    runSandwichNaturalOneNtAdvanceTests,
    runSandwichNaturalOneNtRebidTests,
    runCompetitionBoundaryTests,
    runResponderInterferenceScopeBoundaryTests,
    runCompetitiveOpenerRebidBoundaryTests,
    runAdvancingBoundaryTests,
    runTakeoutAdvanceBoundaryTests,
    runTakeoutAdvancePassContextTests,
    runAdvancingSuitHonorEvidenceTests,
    runStage8CAlternativeAdvanceTests,
    runSharedOneNtAdvanceBoundaryTests,
    runOneNtLongMinorBoundaryTests,
    runResponderRaiseAdvanceBoundaryTests,
    runResponderNaturalActionAdvanceBoundaryTests,
    runNaturalActionPassLegalityTests,
    runResponderArtificialActionAdvanceBoundaryTests,
    runOneNtInterferencePartnerBoundaryTests,
    runOneNtInterferenceExplanationTests,
    runNaturalSuitOvercallerRebidExplanationTests,
    runNaturalResponderRebidTeachingTests,
    runConventionalResponderTeachingTests,
    runOpenerInterferenceTeachingTests,
    runOneNtInterferenceDoubleContinuityTests,
    runDontOffOpenerNegativeDoubleTests,
    runDontOffOpenerNaturalResponseTests,
    runBidExplanationDeliveryTests,
    runMajorSupportNewSuitRejectionTests,
    runRecordedCallFeedbackTests,
    runConventionalOpenerEvidenceTests,
    runConventionalRejectionFeedbackTests,
    runInitialResponseEvidenceTests,
    runMajorDirectThreeNtEvidenceTests,
    runNaturalCompetitiveRejectionFeedbackTests,
    runForcingContinuationPassTests,
    runPositiveAlternativeDeliveryTests,
    runNaturalOpenerRebidEvidenceTests,
    runRebidAlternativeFeedbackTests,
    runDirectOvercallAlternativeTests,
    runCompetitiveResponseAlternativesTests,
    runStage6BCompetitiveResponseTests,
    runCompetitiveBidExplanationTests,
    runWeakCompetitiveResponseEvidenceTests,
    runContestedSuitOvercallerRebidExplanationTests,
    runTakeoutDoublerRebidExplanationTests,
    runOvercallerRebidEvidenceTests,
    runOneNtAndWeakTwoRebidExplanationTests,
    runWeakTwoDefenseRebidRejectionEvidenceTests,
    runJumpOvercallAdvanceBoundaryTests,
    runJumpOvercallForcingAdvanceRebidTests,
    runWeakTwoOvercallExplanationTests,
    runDontInitialExplanationTests,
    runStage7ASuitHonorEvidenceTests,
    runStage7BOvercallAndBalancingExplanationTests,
    runDontOffNaturalOvercallTests,
    runDontOffQuietAdvanceTests,
    runDontOffResponderInterferenceAdvanceTests,
    runDontOffNaturalOvercallerRebidTests,
    runDontOffNaturalResponderTests,
    runDontBoundaryTests,
    runResponderRebidContextTests,
    runResponderMajorRaiseContextTests,
    runResponderRepeatedSuitContextTests,
    runResponderSecondSuitContextTests,
    runResponderStrongSecondSuitContextTests,
    runResponderStrongTwoNtContextTests,
    runResponderMajorOneNtContextTests,
    runResponderMajorOneNtStrongTests,
    runResponderInvitationExplanationTests,
    runResponderMinorOneNtAndPassedHandTests,
    runResponderStandardTwoLevelContextTests,
    runResponderTwoOverOneContextTests,
    runStrongNaturalResponderContinuationTests,
    runPracticeContinuationTests,
    runResponderAfterMajorGameTryTests,
    runResponderAfterOpenerSplinterTests,
    runResponderAfterStrongJumpShiftTests,
    runBiddingTurnStatusTests,
    runContinuousAuctionFeedbackTests,
    runUnmodeledDirectDefenseBoundaryTests,
    runLaterStageTerminationGuidanceTests,
    runCrossStageExplanationIntegrationTests,
    runCrossStageForceTests,
    runGameForceSatisfactionTests,
    runPublicForceIsolationTests,
    runEndingAndScopeStatusTests,
    runStrongMinorArtificialSupportTests,
    runBalancingAuctionAndDealTests,
    runRuleTests,
  ];
  let failureCount = 0;
  for (const run of testGroups) {
    try {
      failureCount += run();
    } catch (error) {
      failureCount += 1;
      console.error(`FAIL test group ${run.name}: ${String(error)}`);
    }
  }
  console.log(failureCount === 0 ? 'ZERO errors in all tests.' :
    `${failureCount} error${failureCount === 1 ? '' : 's'} in tests.`);
  if (failureCount !== 0) {
    throw new Error(`${failureCount} rule-test failure${failureCount === 1 ? '' : 's'}.`);
  }
}

/// Exercise declared fallback policies directly, including interactions that need not occur
/// in the current rule collections.
function runFallbackPassSuppressionTests (): number {
  function result (id: string, policy: BidRule['fallbackPass'], calls: Call[],
                   qualifies: boolean, kind: BidRule['kind'] = 'overcall'): RuleEvalResult {
    const rule: BidRule = { id, title: id, kind, calls };
    if (policy !== undefined) rule.fallbackPass = policy;
    return { rule, ruleApplies: qualifies, telemetryLines: ['initial'],
      candidates: calls.map((call) => ({ rule, call, ruleApplies: qualifies,
        telemetryLines: ['initial'], callEvidence: { suppressedBy: '1C' } })) };
  }
  let failures = 0;
  let checks = 0;
  for (const callApplies of [false, true]) {
    for (const boundaryApplies of [false, true]) {
      for (const reverse of [false, true]) {
        const callOnly = result('call-only', 'Call', ['Pass'], true);
        const callOrBoundary = result('call-or-boundary', 'CallOrScopeBoundary', ['Pass'], true);
        const intentional = result('intentional', undefined, ['Pass'], true);
        const rejected = result('rejected', 'CallOrScopeBoundary', ['Pass'], false);
        const alternative = result('alternative', undefined, ['Double'], callApplies);
        const boundary = result('boundary', undefined, [], boundaryApplies, 'scopeBoundary');
        const diagnostics = [callOnly, callOrBoundary, intentional, rejected, alternative, boundary];
        if (reverse) diagnostics.reverse();
        const returned = maybeSuppressFallbackPasses(diagnostics);
        const expected = [
          { diagnostic: callOnly, applies: !callApplies, reason: callApplies ? 'constructiveCall' : undefined },
          { diagnostic: callOrBoundary, applies: !callApplies && !boundaryApplies,
            reason: callApplies ? 'constructiveCall' : boundaryApplies ? 'scopeBoundary' : undefined },
          { diagnostic: intentional, applies: true, reason: undefined },
          { diagnostic: rejected, applies: false, reason: undefined },
        ];
        for (const { diagnostic, applies, reason } of expected) {
          const candidate = diagnostic.candidates[0]!;
          checks++;
          if (returned !== diagnostics || diagnostic.ruleApplies !== applies ||
              candidate.ruleApplies !== applies || candidate.callEvidence?.fallbackPassSuppression !== reason ||
              candidate.callEvidence?.suppressedBy !== '1C' ||
              candidate.telemetryLines.length !== (reason === undefined ? 1 : 2) ||
              diagnostic.telemetryLines.length !== (reason === undefined ? 1 : 2)) {
            failures++;
            console.error(`FAIL fallback Pass ${diagnostic.rule.id}: call=${callApplies}, boundary=${boundaryApplies}, reverse=${reverse}`);
          }
        }
        checks++;
        if (alternative.ruleApplies !== callApplies || boundary.ruleApplies !== boundaryApplies) {
          failures++;
          console.error('FAIL fallback Pass suppression changed an alternative or boundary.');
        }
      }
    }
  }
  const mixed = result('mixed', 'Call', ['Pass', '1S'], true);
  maybeSuppressFallbackPasses([mixed]);
  checks++;
  if (!mixed.ruleApplies || mixed.candidates[0]!.ruleApplies || !mixed.candidates[1]!.ruleApplies ||
      mixed.candidates[0]!.callEvidence?.fallbackPassSuppression !== 'constructiveCall') {
    failures++;
    console.error('FAIL fallback Pass suppression did not preserve a surviving candidate.');
  }
  console.log(`${failures} ***FAILURES***. Declarative fallback Pass suppression: ${checks} checks.`);
  return failures;
}

//// Practice-deal evaluation and shared helpers

/// Run all deals, including those requiring non-default partnership agreements.
/// Continue after individual failures so one run reports all recoverable regressions.
function runRuleTests (): number {
  let dealCount = 0;
  let positiveCount = 0;
  let eliminationCount = 0;
  let callOrderCount = 0;
  let recordedCallCount = 0;
  let failureCount = 0;
  for (const bucket of RULE_TEST_DEAL_BUCKETS) {
    for (const [index, deal] of bucket.deals.entries()) {
      dealCount += 1;
      let dealAssertionCount = 0;
      const failuresBeforeDeal = failureCount;
      const label = `${bucket.id} #${index + 1}: ${deal.description}`;
      const system: BiddingSystem = { ...defaultBiddingSystem, ...deal.requiredSystem };
      try {
        const { board } = makeRuleTestBoard(deal);
        // Student exercises start with North dealing and retain four explicitly authored hands.
        // Board construction also validates thirteen cards per hand and rejects duplicates.
        if (board.dealer !== 'N' || deal.east === undefined || deal.west === undefined) {
          failureCount += 1;
          console.error(`FAIL practice deal requires North dealer and four fixed hands\n${label}`);
        }
        for (const note of deal.practiceGuidance ?? []) {
          if (! Number.isInteger(note.auctionIndex) || note.auctionIndex < 0 ||
              note.auctionIndex >= deal.practiceAuction.length ||
              note.seat !== getSeatAtOffset(board.dealer, note.auctionIndex)) {
            failureCount += 1;
            console.error(`FAIL practice guidance does not identify a recorded turn\n${label}`);
          }
        }
        const stages = getTestedStages(deal);
        for (const stage of stages) {
          // An undeclared stage is normal: a response-only deal has no opener-rebid expectations.
          if (stage.expected === undefined && stage.rejected === undefined &&
              stage.order === undefined) {
            continue;
          }
          // Explicitly empty fields indicate incomplete test data, not an intentional omission.
          for (const [name, assertions] of [
            ['expected', stage.expected], ['rejected', stage.rejected], ['order', stage.order],
          ] as const) {
            if (assertions !== undefined && assertions.length === 0) {
              failureCount += 1;
              console.error(`FAIL malformed ${stage.name}: ${name} is explicitly empty\n${label}`);
            }
          }
          if ((stage.expected?.length ?? 0) + (stage.rejected?.length ?? 0) +
              (stage.order?.length ?? 0) === 0) {
            continue;
          }
          if (deal.practiceAuction.length <= stage.auctionLength) {
            failureCount += 1;
            console.error(`FAIL no recorded ${stage.name} call in practiceAuction\n${label}`);
            continue;
          }
          const auction = deal.practiceAuction.slice(0, stage.auctionLength);
          const inputCall = deal.practiceAuction[stage.auctionLength]!;
          const context = `${label}\n  ${stage.name}: ${auction.join(' ') || '(opening)'} -> ` +
                          `${inputCall}; system=${JSON.stringify(system)}`;
          try {
            const actualStage = getNextBiddingRuleStage(board.dealer, auction, system);
            if (actualStage !== stage.stage) {
              failureCount += 1;
              console.error(`FAIL expected ${stage.stage}, got ${actualStage}\n${context}`);
            }
            const result = evaluateUserCall(inputCall, board, auction, system);
            const candidates = getApplicableCandidateCalls(result);
            // Practice calls must themselves qualify, even when other alternatives are expected.
            recordedCallCount += 1;
            if (! candidates.some((candidate) => candidate.call === inputCall)) {
              failureCount += 1;
              console.error(`FAIL recorded practice call ${inputCall} does not qualify\n${context}`);
              console.error(`  Surviving: ${formatCandidates(candidates)}`);
            }
            for (const expected of stage.expected ?? []) {
              if (! Array.isArray(expected.ruleIds) || expected.ruleIds.length === 0) {
                failureCount += 1;
                console.error(`FAIL malformed ${stage.name}: ${expected.call} has no rule IDs\n${context}`);
                continue;
              }
              for (const ruleId of expected.ruleIds) {
                positiveCount += 1;
                dealAssertionCount += 1;
                if (! candidates.some((c) => c.call === expected.call && c.rule.id === ruleId)) {
                  failureCount += 1;
                  console.error(`FAIL expected ${expected.call} under ${ruleId}\n${context}`);
                  console.error(`  Surviving: ${formatCandidates(candidates)}`);
                }
              }
            }
            for (const call of stage.rejected ?? []) {
              eliminationCount += 1;
              dealAssertionCount += 1;
              if (candidates.some((candidate) => candidate.call === call)) {
                failureCount += 1;
                console.error(`FAIL rejected ${call} survived\n${context}`);
                console.error(`  Surviving: ${formatCandidates(candidates)}`);
              }
            }
            for (const [before, after] of stage.order ?? []) {
              callOrderCount += 1;
              dealAssertionCount += 1;
              const beforeIndex = candidates.findIndex((candidate) => candidate.call === before);
              const afterIndex = candidates.findIndex((candidate) => candidate.call === after);
              if (beforeIndex < 0 || afterIndex < 0 || beforeIndex >= afterIndex) {
                failureCount += 1;
                console.error(`FAIL call order: expected ${before} before ${after}\n${context}`);
                console.error(`  Surviving in order: ${formatCandidates(candidates)}`);
              }
            }
          } catch (error) {
            failureCount += 1;
            console.error(`FAIL could not evaluate ${stage.name}\n${context}\n  ${String(error)}`);
          }
        }
        if (dealAssertionCount === 0 && failureCount === failuresBeforeDeal) {
          failureCount += 1;
          console.error(`FAIL deal has no executable expectations\n${label}`);
        }
      } catch (error) {
        failureCount += 1;
        console.error(`FAIL could not construct ${label}: ${String(error)}`);
      }
    }
  }
  console.log(`${failureCount} ***FAILURES***. Primary: ${dealCount} deals; ` +
              `${positiveCount} positive, ${eliminationCount} elimination, ` +
              `${callOrderCount} call-order, ${recordedCallCount} recorded-call checks.`);
  console.log('  Runs practice deals through the production bidding evaluator, checking');
  console.log('  expected rules and calls, rejected alternatives, ranking, and auction calls.\n');
  // Independently verify that practice calls also work in representative dropdown configurations.
  const compatibilityFailures = runConventionCompatibilityChecks();
  return failureCount + compatibilityFailures;
}
/// Meta-test for requiredSystem: a deal offered by the dropdown must have a valid recorded call.
/// We re-evaluate recorded calls, not alternative/rejected/order assertions, which can vary by agreement.
function runConventionCompatibilityChecks (): number {
  let compatibleDeals = 0;
  let recordedCalls = 0;
  let failureCount = 0;
  for (const bucket of RULE_TEST_DEAL_BUCKETS) {
    for (const [index, deal] of bucket.deals.entries()) {
      const label = `${bucket.id} #${index + 1}: ${deal.description}`;
      try {
        const { board } = makeRuleTestBoard(deal);
        const stages = getTestedStages(deal);
        for (const configuration of CONVENTION_CONFIGURATIONS) {
          // Only test configurations in which this deal's requiredSystem permits it to appear.
          if (! matchesRequiredConventions(deal.requiredSystem, configuration.settings)) {
            continue;
          }
          compatibleDeals += 1;
          const system: BiddingSystem = {
            ...defaultBiddingSystem, ...deal.requiredSystem, ...configuration.settings,
          };
          for (const stage of stages) {
            if (stage.expected === undefined && stage.rejected === undefined &&
                stage.order === undefined) {
              continue;
            }
            if (deal.practiceAuction.length <= stage.auctionLength) {
              failureCount += 1;
              console.error(`FAIL compatibility: missing recorded ${stage.name} call\n${label}` +
                            `\n  configuration=${configuration.name}; system=${JSON.stringify(system)}`);
              continue;
            }
            const auction = deal.practiceAuction.slice(0, stage.auctionLength);
            const recordedCall = deal.practiceAuction[stage.auctionLength]!;
            const context = `${label}\n  ${stage.name}: ${auction.join(' ') || '(opening)'} -> ` +
                            `${recordedCall}; configuration=${configuration.name}; ` +
                            `system=${JSON.stringify(system)}`;
            try {
              const result = evaluateUserCall(recordedCall, board, auction, system);
              const candidates = getApplicableCandidateCalls(result);
              recordedCalls += 1;
              if (! candidates.some((candidate) => candidate.call === recordedCall)) {
                failureCount += 1;
                console.error(`FAIL compatibility: recorded ${recordedCall} does not qualify\n${context}`);
                console.error(`  Surviving: ${formatCandidates(candidates)}`);
              }
            } catch (error) {
              failureCount += 1;
              console.error(`FAIL compatibility: could not evaluate ${stage.name}\n${context}` +
                            `\n  ${String(error)}`);
            }
          }
        }
      } catch (error) {
        failureCount += 1;
        console.error(`FAIL compatibility: could not construct ${label}: ${String(error)}`);
      }
    }
  }
  console.log(`${failureCount} ***FAILURES***. Compatibility meta-check for the four ` +
              `Stayman/Jacoby/Texas setting combinations: ` +
              `${compatibleDeals} eligible deal/configuration runs, ` +
              `${recordedCalls} recorded practice-call checks.`);
  console.log('  Replays eligible practice auctions under four representative convention');
  console.log('  configurations to ensure their recorded calls remain valid.\n');
  console.log();
  return failureCount;
}
function matchesRequiredConventions (required: Partial<BiddingSystem> | undefined,
                                     settings: ConventionValues): boolean {
  return required === undefined || CONVENTION_SETTINGS.every((setting) =>
    required[setting] === undefined || required[setting] === settings[setting]);
}
function formatCandidates (candidates: CandidateCallMatch[]): string {
  return candidates.map((candidate) => `${candidate.call} [${candidate.rule.id}, ` +
    `rank ${candidate.rule.priority?.rank ?? 0}]`).join('; ') || '(none)';
}

//// Sandwich infrastructure

/// These physical auctions need not have qualified earlier calls. Test routing and public
/// classification independently of the earlier bidders' private hands.
function runSandwichInfrastructureTests (): number {
  const cases: { auction: Call[]; stage: BidStage | null; interference: SandwichInterference;
                 settings?: Partial<BiddingSystem> }[] = [
    { auction: ['1C', 'Pass', '1H'], stage: 'sandwichOvercalling', interference: 'none' },
    { auction: ['1H', 'Pass', '2C'], stage: 'sandwichOvercalling', interference: 'none' },
    { auction: ['1H', 'Pass', '2C'], stage: 'sandwichOvercalling', interference: 'none', settings: { twoLevelNewSuitResponse: 'twoOverOne' } },
    { auction: ['1H', 'Pass', '1NT'], stage: 'sandwichOvercalling', interference: 'none' },
    { auction: ['1H', 'Pass', '2H'], stage: 'sandwichOvercalling', interference: 'none' },
    { auction: ['1H', 'Pass', '2NT'], stage: 'sandwichOvercalling', interference: 'none', settings: { majorGameForceWithSupport: 'jacoby2NT' } },
    { auction: ['1C', 'Pass', '3C'], stage: 'sandwichOvercalling', interference: 'none' },
    { auction: ['1C', 'Pass', '1H', 'Pass'], stage: 'openerRebid', interference: 'none' },
    { auction: ['1C', 'Pass', '1H', '1S'], stage: 'openerRebid', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1S', 'Pass'], stage: 'sandwichAdvancing', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1S', 'Pass', 'Pass'], stage: 'responderRebid', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1S', 'Pass', 'Pass', '2H'], stage: 'sandwichOvercallerRebid', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1S', 'Pass', 'Pass', 'Pass'], stage: null, interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1S', '2H', 'Pass', 'Pass', '2S'], stage: null, interference: 'suitOvercall' },
    { auction: ['Pass', 'Pass', '1C', 'Pass', '1H', '1S'], stage: 'openerRebid', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '1H', '1NT'], stage: 'openerRebid', interference: 'ntOvercall' },
    { auction: ['1C', 'Pass', '1H', '1NT', 'Pass'], stage: 'sandwichAdvancing', interference: 'ntOvercall' },
    { auction: ['1C', 'Pass', '1H', 'Double'], stage: 'openerRebid', interference: 'takeoutDouble' },
    { auction: ['1C', 'Pass', '1H', 'Double', 'Pass'], stage: 'sandwichAdvancing', interference: 'takeoutDouble' },
    { auction: ['1C', 'Pass', '1H', 'Double', '2H'], stage: 'sandwichAdvancing', interference: 'takeoutDouble' },
    { auction: ['1H', 'Pass', '1NT', 'Double'], stage: 'openerRebid', interference: 'takeoutDouble', settings: { majorOneNtResponse: 'forcing' } },
    { auction: ['1H', 'Pass', '2H', 'Double'], stage: 'openerRebid', interference: 'takeoutDouble' },
    { auction: ['1C', 'Pass', '1H', '2S'], stage: 'openerRebid', interference: 'other' },
    { auction: ['1H', 'Pass', '2C', 'Double'], stage: 'openerRebid', interference: 'other' },
    { auction: ['1H', 'Pass', '2C', '2D'], stage: 'openerRebid', interference: 'suitOvercall', settings: { twoLevelNewSuitResponse: 'standard' } },
    { auction: ['1H', 'Pass', '2C', '2D'], stage: 'openerRebid', interference: 'other', settings: { twoLevelNewSuitResponse: 'twoOverOne' } },
    { auction: ['1H', 'Pass', '2NT', 'Double'], stage: 'openerRebid', interference: 'other', settings: { majorGameForceWithSupport: 'jacoby2NT' } },
    { auction: ['1C', 'Pass', '3C', '3D'], stage: 'openerRebid', interference: 'suitOvercall' },
    { auction: ['1D', 'Pass', '2NT', '3H'], stage: 'openerRebid', interference: 'suitOvercall' },
    { auction: ['1C', 'Pass', '2H', '2S'], stage: 'openerRebid', interference: 'suitOvercall', settings: { jumpShift: 'weak' } },
    { auction: ['1C', 'Pass', '2H', '2S'], stage: 'openerRebid', interference: 'other', settings: { jumpShift: 'strong' } },
    { auction: ['1NT', 'Pass', '2C'], stage: null, interference: 'none' },
    { auction: ['2H', 'Pass', '2S'], stage: null, interference: 'none' },
  ];
  let failures = 0;
  const { board } = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!);
  for (const test of cases) {
    for (const dealer of ['N', 'E', 'S', 'W'] as const) {
      for (const dont of [true, false]) {
        const system = { ...defaultBiddingSystem, ...test.settings, dont };
        const context = makeAuctionPublicContext(dealer, test.auction, system);
        const actual = getSandwichInterference(context, system);
        if (context.stage !== test.stage || actual !== test.interference) {
          failures++;
          console.error(`FAIL sandwich context ${test.auction.join(' ')}: ${context.stage}, ${actual}; expected ${test.stage}, ${test.interference}.`);
        }
        if (test.stage !== null && (test.stage.startsWith('sandwich') || test.interference !== 'none')) {
          const result = evaluateCurrentContextRules({ ...board, dealer }, test.auction, system);
          const responseKind = getSandwichResponseInfo(context, system)?.kind;
          const advance = test.stage === 'sandwichAdvancing' &&
            (['suitOvercall', 'takeoutDouble', 'ntOvercall'].includes(test.interference));
          const overcaller = test.stage === 'sandwichOvercallerRebid' &&
            (test.interference === 'suitOvercall' || test.interference === 'takeoutDouble');
          const initial = test.stage === 'sandwichOvercalling' && responseKind !== undefined;
          const responseInfo = getSandwichResponseInfo(context, system);
          const responder = test.stage === 'responderRebid' && responseInfo !== null;
          const opener = test.stage === 'openerRebid' && responseKind !== undefined &&
            (['suitOvercall', 'takeoutDouble', 'ntOvercall'].includes(test.interference) ||
             responseInfo?.categories.includes('gameForcing') === true ||
             responseKind === 'naturalGamePlacement' || responseKind === 'otherResponse');
          if (result.ruleDiagnostics.some(({ rule }) => {
              const kinds = rule.auctionContext?.sandwichResponseKind;
              const kindMatches = responseKind !== undefined &&
                (Array.isArray(kinds) ? kinds.includes(responseKind) : kinds === responseKind);
              if (advance) {
                if (test.interference === 'ntOvercall' && rule.auctionContext?.partnerNaturalOneNt === true) return false;
                return rule.auctionContext?.stage !== 'sandwichAdvancing' ||
                  rule.auctionContext.sandwichInterference !== test.interference;
              }
              if (overcaller) return rule.auctionContext?.stage !== 'sandwichOvercallerRebid' ||
                !rule.id.startsWith('overcaller-rebid-sandwich-');
              if (initial) return !kindMatches || rule.auctionContext?.stage !== 'sandwichOvercalling';
              if (responder) return rule.auctionContext?.stage !== 'responderRebid' ||
                !rule.id.startsWith('responder-rebid-sandwich-');
              if (opener && rule.auctionContext?.stage === 'openerRebid') {
                const interference = rule.auctionContext.sandwichInterference;
                const appliesInBothContexts = Array.isArray(interference) && interference.includes('none') &&
                  interference.includes(test.interference) && rule.auctionContext.responderCall !== undefined &&
                  (rule.auctionContext.openerRebidAfterInterference === true ||
                   responseInfo?.categories.includes('gameForcing') === true);
                return !kindMatches && !appliesInBothContexts;
              }
              return true;
            }) ||
              (!initial && !opener && !advance && !responder && !overcaller && result.applicableRules.length !== 0)) {
            failures++;
            console.error(`FAIL existing rule leaked into sandwich context ${test.auction.join(' ')}.`);
          }
        }
      }
    }
  }
  // Mock declarations exercise matching semantics independently of the production inventory.
  const constraints: (SandwichInterference | SandwichInterference[] | undefined)[] = [undefined, 'ignored', 'none',
    'present', 'suitOvercall', 'ntOvercall', 'takeoutDouble', 'other',
    ['none', 'suitOvercall'], ['takeoutDouble', 'ntOvercall'], ['ignored', 'other']];
  const rules: BidRule[] = constraints.map((constraint) => ({
    id: `test-sandwich-${constraint}`, title: 'Test sandwich context', kind: 'openerRebid',
    auctionContext: { stage: 'openerRebid', sandwichInterference: constraint }, calls: ['Pass'],
  }));
  const system = defaultBiddingSystem;
  for (const test of cases.filter((entry) => entry.stage === 'openerRebid')) {
    const agreements = { ...system, ...test.settings };
    const context = makeRuleEvalContext(board, test.auction, agreements);
    const actual = evaluateRules(rules, context, agreements).map(({ rule }) => rule.id).sort();
    const expected = constraints.filter((constraint) => constraint === undefined ||
      (Array.isArray(constraint) ? constraint : [constraint]).some((condition) =>
        condition === 'ignored' || condition === test.interference ||
        condition === 'present' && test.interference !== 'none'))
      .map((constraint) => `test-sandwich-${constraint}`).sort();
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      failures++;
      console.error(`FAIL sandwich matcher constraints after ${test.auction.join(' ')}.`);
    }
  }
  const specialRules: BidRule[] = [
    { id: 'test-nt-none', title: 'Shared NT without sandwich', kind: 'responseBid',
      auctionContext: { partnerNaturalOneNt: true, sandwichInterference: 'none' }, calls: ['Pass'] },
    { id: 'test-nt-present', title: 'Shared NT with sandwich', kind: 'responseBid',
      auctionContext: { partnerNaturalOneNt: true, sandwichInterference: 'present' }, calls: ['Pass'] },
    { id: 'test-nt-wrong-stage', title: 'Shared NT wrong stage', kind: 'responseBid',
      auctionContext: { partnerNaturalOneNt: true, stage: 'advancing' }, calls: ['Pass'] },
  ];
  const specialContext = makeRuleEvalContext(board, ['1NT', 'Pass'], system);
  const specialMatches = evaluateRules(specialRules, specialContext, system).map(({ rule }) => rule.id);
  if (JSON.stringify(specialMatches) !== JSON.stringify(['test-nt-none'])) {
    failures++;
    console.error('FAIL explicit constraints bypassed by shared NT context matcher.');
  }
  console.log(`${failures} ***FAILURES***. Sandwich infrastructure: ${cases.length * 8} routing and classification checks, plus matcher constraints.`);
  return failures;
}

//// Initial sandwich competition after a natural one-level new suit

/// Check all six public entry permutations, focused hand thresholds, and complete practice setup.
/// A synthetic threshold board need not have qualified earlier calls; the hand under test is
/// fixed and the other cards form a complete deal, so private prior-bid facts cannot change it.
function runSandwichOneLevelNewSuitTests (): number {
  const entries: { auction: Call[]; suits: Call[] }[] = [
    { auction: ['1C', 'Pass', '1D'], suits: ['1H', '1S'] },
    { auction: ['1C', 'Pass', '1H'], suits: ['1S', '2D'] },
    { auction: ['1C', 'Pass', '1S'], suits: ['2D', '2H'] },
    { auction: ['1D', 'Pass', '1H'], suits: ['1S', '2C'] },
    { auction: ['1D', 'Pass', '1S'], suits: ['2C', '2H'] },
    { auction: ['1H', 'Pass', '1S'], suits: ['2C', '2D'] },
  ];
  const system = defaultBiddingSystem;
  const allSuits: Call[] = ['1C', '1D', '1H', '1S', '2C', '2D', '2H', '2S'];
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich one-level new suit: ${message}`); }
  };
  for (const { auction, suits } of entries) {
    for (const dont of [true, false]) {
      const agreements = { ...system, dont };
      const context = makeAuctionPublicContext('N', auction, agreements);
      check(getSandwichResponseInfo(context, agreements)?.kind === 'naturalOneLevelNewSuit',
        `family after ${auction.join(' ')}`);
      for (const call of allSuits) {
        const meaning = getCallPublicMeaning(call, context, agreements);
        check(suits.includes(call) ? meaning.status === 'known' && meaning.categories.includes('natural') :
          meaning.status === 'unknown', `public suit meaning ${auction.join(' ')} -> ${call}`);
      }
      const double = getCallPublicMeaning('Double', context, agreements);
      const nt = getCallPublicMeaning('1NT', context, agreements);
      check(double.status === 'known' && double.categories.includes('forcing') &&
        double.categories.includes('conventional'), `public Double ${auction.join(' ')}`);
      check(nt.status === 'known' && nt.categories.includes('natural'), `public NT ${auction.join(' ')}`);
    }
  }
  const auction: Call[] = ['1C', 'Pass', '1H'];
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (west: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => west[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !west[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { W: { cards }, N: { cards: remaining.slice(0, 13) },
      E: { cards: remaining.slice(13, 26) }, S: { cards: remaining.slice(26) } } };
  };
  const cases: { name: string; west: Record<Suit, string>; call: Call; qualifies: boolean; hcp: number }[] = [
    { name: 'one-level exact minimum', west: { S: 'QJT86', H: 'K32', D: 'QJT', C: 'JT' }, call: '1S', qualifies: true, hcp: 10 },
    { name: 'one-level below minimum', west: { S: 'QJT86', H: 'K32', D: 'QJT', C: '98' }, call: '1S', qualifies: false, hcp: 9 },
    { name: 'poor six-card major', west: { S: 'J98765', H: 'AK3', D: 'QJ', C: 'K2' }, call: '1S', qualifies: false, hcp: 14 },
    { name: 'good six-card minor minimum', west: { S: 'J76', H: 'A5', D: 'KQJT42', C: '93' }, call: '2D', qualifies: true, hcp: 11 },
    { name: 'good six-card minor below', west: { S: '976', H: 'A5', D: 'KQJT42', C: '93' }, call: '2D', qualifies: false, hcp: 10 },
    { name: 'exceptional five minimum', west: { S: 'KT75', H: 'T95', D: 'AQJ83', C: 'A' }, call: '2D', qualifies: true, hcp: 14 },
    { name: 'exceptional five below', west: { S: 'KT75', H: 'T95', D: 'AQJ83', C: 'K' }, call: '2D', qualifies: false, hcp: 13 },
    { name: 'ordinary good five even with strength', west: { S: 'AK76', H: 'Q95', D: 'AQ983', C: 'K' }, call: '2D', qualifies: false, hcp: 18 },
    { name: 'double exact minimum', west: { S: 'KT62', H: 'A6', D: 'AJT9', C: '643' }, call: 'Double', qualifies: true, hcp: 12 },
    { name: 'double below minimum', west: { S: 'KT62', H: 'A6', D: 'AT98', C: '643' }, call: 'Double', qualifies: false, hcp: 11 },
    { name: 'strong shape-promising Double', west: { S: 'AKT6', H: 'A6', D: 'AKT9', C: '643' }, call: 'Double', qualifies: true, hcp: 18 },
    { name: 'strong natural major', west: { S: 'AKQJ8', H: 'AK3', D: 'J76', C: '92' }, call: '1S', qualifies: true, hcp: 18 },
    { name: 'double four-three shape', west: { S: 'KT6', H: 'A62', D: 'AJT9', C: '643' }, call: 'Double', qualifies: false, hcp: 12 },
    { name: 'NT minimum', west: { S: 'AK2', H: 'A74', D: 'Q9872', C: 'K6' }, call: '1NT', qualifies: true, hcp: 16 },
    { name: 'NT below minimum', west: { S: 'AK2', H: 'A74', D: 'J9872', C: 'K6' }, call: '1NT', qualifies: false, hcp: 15 },
    { name: 'NT maximum', west: { S: 'AK2', H: 'A74', D: 'A9872', C: 'K6' }, call: '1NT', qualifies: true, hcp: 18 },
    { name: 'NT above maximum', west: { S: 'AK2', H: 'A74', D: 'AJ872', C: 'K6' }, call: '1NT', qualifies: false, hcp: 19 },
    { name: 'NT missing club stopper', west: { S: 'AK2', H: 'AK4', D: 'Q9872', C: '76' }, call: '1NT', qualifies: false, hcp: 16 },
    { name: 'NT missing heart stopper', west: { S: 'AK2', H: '974', D: 'AQ872', C: 'K6' }, call: '1NT', qualifies: false, hcp: 16 },
    { name: 'strong nonconforming hand', west: { S: 'AKQ', H: 'AKJ', D: 'J76', C: '9876' }, call: 'Pass', qualifies: false, hcp: 18 },
    { name: '17-HCP nonconforming hand', west: { S: 'AKQ', H: 'AKJ', D: '976', C: '9876' }, call: 'Pass', qualifies: true, hcp: 17 },
  ];
  for (const test of cases) {
    const board = makeBoard(test.west);
    check(getHandFacts(board.deal.W).hcp === test.hcp, `${test.name}: authored HCP`);
    for (const oneNtOpening of ['15-17', '16-18'] as const) {
      const agreements = { ...system, oneNtOpening };
      const result = evaluateCurrentContextRules(board, auction, agreements);
      const candidates = getApplicableCandidateCalls(result);
      check(candidates.some(({ call }) => call === test.call) === test.qualifies,
        `${test.name} ${oneNtOpening}`);
      if (test.call !== 'Pass') {
        const checked = result.ruleDiagnostics.flatMap(({ candidates: examined }) => examined)
          .find(({ call }) => call === test.call);
        check(checked?.callEvidence !== undefined, `${test.name}: recorded eligibility evidence`);
      }
      const moved = evaluateCurrentContextRules(makeBoard(test.west, true), auction, agreements);
      check(JSON.stringify(result) === JSON.stringify(moved), `${test.name}: hidden-hand invariance`);
      const constructive = candidates.some(({ call }) => call !== 'Pass');
      check(!constructive || !candidates.some(({ call }) => call === 'Pass'), `${test.name}: fallback suppressed`);
      check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary') ===
        (test.hcp >= 18 && !constructive), `${test.name}: boundary only without constructive action`);
    }
  }
  // These real, fully authored boards exercise all preceding calls, not just West's expectations.
  const practice = [...SIMPLE_OVERCALL_TEST_DEALS, ...TAKEOUT_DOUBLE_TEST_DEALS,
    ...NATURAL_1NT_OVERCALL_TEST_DEALS].filter((deal) => deal.practiceAuction.slice(0, 3).join(' ') === '1C Pass 1H');
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const agreements = { ...system, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) {
      check(getApplicableCandidateCalls(evaluateCurrentContextRules(board,
        deal.practiceAuction.slice(0, index), agreements)).some((candidate) => candidate.call === call),
        `practice setup ${deal.description}: ${index} ${call}`);
    }
  }
  const doubleAuction: Call[] = [...auction, 'Double'];
  for (const prefix of [doubleAuction, [...doubleAuction, 'Pass'] as Call[]]) {
    const force = getOutstandingForce('N', prefix, system);
    check(force?.kind === 'oneRoundForce' && force.forcingSeat === 'W', 'outstanding sandwich Double');
  }
  check(getOutstandingForce('N', [...doubleAuction, '2H'], system) === null,
    'opener interference displaces immediate takeout force');
  check(getUnfulfilledForceAtAuctionEnd('N', [...doubleAuction, 'Pass', 'Pass', 'Pass'], system) === null,
    'penalty conversion is not a broken force');
  console.log(`${failures} ***FAILURES***. Initial sandwich new-suit competition: six public entries, ` +
    `${cases.length} threshold hands under both NT ranges, ${practice.length} complete practice setups, and force checks.`);
  return failures;
}

//// Initial sandwich competition after natural 1NT and simple raises

/// Public inventories and fixed complete synthetic deals protect the selected competition
/// thresholds. Other seats' cards are immaterial to the public promises or current eligibility.
function runSandwichOneNtAndSimpleRaiseTests (): number {
  const system = defaultBiddingSystem;
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich 1NT/raise: ${message}`); }
  };
  const board = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [board.deal.N, board.deal.E, board.deal.S, board.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (west: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => west[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !west[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { W: { cards }, N: { cards: remaining.slice(0, 13) },
      E: { cards: remaining.slice(13, 26) }, S: { cards: remaining.slice(26) } } };
  };
  const entries: { auction: Call[]; suits: Call[] }[] = [
    { auction: ['1C', 'Pass', '1NT'], suits: ['2D', '2H', '2S'] },
    { auction: ['1D', 'Pass', '1NT'], suits: ['2C', '2H', '2S'] },
    { auction: ['1H', 'Pass', '1NT'], suits: ['2C', '2D', '2S'] },
    { auction: ['1S', 'Pass', '1NT'], suits: ['2C', '2D', '2H'] },
    { auction: ['1C', 'Pass', '2C'], suits: ['2D', '2H', '2S'] },
    { auction: ['1D', 'Pass', '2D'], suits: ['2H', '2S', '3C'] },
    { auction: ['1H', 'Pass', '2H'], suits: ['2S', '3C', '3D'] },
    { auction: ['1S', 'Pass', '2S'], suits: ['3C', '3D', '3H'] },
  ];
  const allSuits: Call[] = ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'];
  for (const { auction, suits } of entries) {
    for (const dont of [true, false]) {
      for (const majorOneNtResponse of ['forcing', 'nonForcing'] as const) {
        const agreements = { ...system, dont, majorOneNtResponse };
        const context = makeAuctionPublicContext('N', auction, agreements);
        const expectedKind = auction[2] === '1NT' ? 'naturalOneNt' : 'naturalSimpleRaise';
        check(getSandwichResponseInfo(context, agreements)?.kind === expectedKind,
          `public response ${auction.join(' ')}`);
        for (const call of allSuits) {
          const meaning = getCallPublicMeaning(call, context, agreements);
          check((meaning.status === 'known' && meaning.categories.includes('natural')) === suits.includes(call),
            `public natural ${auction.join(' ')} ${call}`);
        }
        const double = getCallPublicMeaning('Double', context, agreements);
        check(double.status === 'known' && double.categories.includes('forcing') &&
          double.categories.includes('conventional'), `public takeout ${auction.join(' ')}`);
      }
    }
  }
  const cases: { auction: Call[]; west: Record<Suit, string>; call: Call; hcp: number; qualifies: boolean }[] = [
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AKJ64', H: 'JT', D: '96', C: 'AJ96' },
      call: '2S', hcp: 14, qualifies: true },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'KQJ65', H: 'K9', D: 'A32', C: '853' },
      call: '2S', hcp: 13, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'KJT954', H: '65', D: '4', C: 'AKJ5' },
      call: '2S', hcp: 12, qualifies: true },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AQT753', H: 'KT', D: 'JT8', C: 'J7' },
      call: '2S', hcp: 11, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AQT7653', H: 'K4', D: 'T4', C: 'Q3' },
      call: '2S', hcp: 11, qualifies: true },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AKT9864', H: '52', D: 'Q63', C: 'J' },
      call: '2S', hcp: 10, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AQT98643', H: 'A7', D: '', C: 'T85' },
      call: '2S', hcp: 10, qualifies: true },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AKJT9643', H: 'T3', D: 'JT3', C: '' },
      call: '2S', hcp: 9, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AQ532', H: '6', D: 'K65', C: 'AK54' },
      call: '2S', hcp: 16, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AKQT93', H: 'K96', D: 'QJ7', C: '2' },
      call: '2S', hcp: 15, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AJ8532', H: '8', D: 'AKT', C: 'QT7' },
      call: '2S', hcp: 14, qualifies: false },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'KQ', H: 'AQT65', D: 'T863', C: '32' },
      call: '2H', hcp: 11, qualifies: true },
    { auction: ['1C', 'Pass', '2C'], west: { S: '3', H: 'AKJ85', D: 'QT943', C: '74' },
      call: '2H', hcp: 10, qualifies: false },
    { auction: ['1C', 'Pass', '2C'], west: { S: '', H: 'AQ8742', D: 'QJ94', C: 'J52' },
      call: '2H', hcp: 10, qualifies: true },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'K762', H: 'KQ6432', D: '', C: 'J86' },
      call: '2H', hcp: 9, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'AQT85', H: 'K7', D: '62', C: 'QJ72' },
      call: '2S', hcp: 12, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'AQJ96', H: 'A876', D: '64', C: 'T7' },
      call: '2S', hcp: 11, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'AJT542', H: 'QT', D: '532', C: 'A2' },
      call: '2S', hcp: 11, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'KQJ965', H: '92', D: 'AT9', C: '32' },
      call: '2S', hcp: 10, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AQ653', H: 'J4', D: '982', C: 'KJ6' },
      call: '2S', hcp: 11, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AJT62', H: 'T5', D: 'A2', C: 'J942' },
      call: '2S', hcp: 10, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AJT932', H: 'JT8', D: 'J8', C: 'K7' },
      call: '2S', hcp: 10, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AJT963', H: 'T43', D: 'T6', C: 'AT' },
      call: '2S', hcp: 9, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'QJT63', H: '4', D: 'AKT54', C: 'K9' },
      call: '2S', hcp: 13, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AQT63', H: 'K97', D: '94', C: 'KJ9' },
      call: '2S', hcp: 13, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: '4', H: 'K8432', D: '6', C: 'AKQJ64' },
      call: '3C', hcp: 13, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: '8653', H: '73', D: 'Q', C: 'AKQJ85' },
      call: '3C', hcp: 12, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'J7', H: 'T54', D: 'A8', C: 'AKQ983' },
      call: '3C', hcp: 14, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'A', H: 'Q972', D: 'JT', C: 'KQJ873' },
      call: '3C', hcp: 13, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'K72', H: 'A', D: 'AJT542', C: 'T85' },
      call: '3D', hcp: 12, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: '52', H: 'J', D: 'KQJ753', C: 'A972' },
      call: '3D', hcp: 11, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'J85', H: 'AJ', D: 'AQJ654', C: 'T5' },
      call: '3D', hcp: 13, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'K86', H: 'Q3', D: 'AQJ952', C: '82' },
      call: '3D', hcp: 12, qualifies: false },
    { auction: ['1S', 'Pass', '2S'], west: { S: 'Q', H: 'KQJT42', D: 'J87', C: 'KJ6' },
      call: '3H', hcp: 13, qualifies: true },
    { auction: ['1S', 'Pass', '2S'], west: { S: '8', H: 'AKQ962', D: '32', C: 'KT64' },
      call: '3H', hcp: 12, qualifies: false },
    { auction: ['1S', 'Pass', '2S'], west: { S: '73', H: 'AKQJT4', D: '763', C: 'A3' },
      call: '3H', hcp: 14, qualifies: true },
    { auction: ['1S', 'Pass', '2S'], west: { S: '93', H: 'AKQJ42', D: 'K', C: 'T864' },
      call: '3H', hcp: 13, qualifies: false },
    { auction: ['1S', 'Pass', '2S'], west: { S: 'AK6', H: 'AKQT72', D: 'T84', C: '4' },
      call: '3H', hcp: 16, qualifies: false },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'AQJT85', H: '873', D: 'KT6', C: 'Q' },
      call: 'Double', hcp: 12, qualifies: true },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'KJT965', H: 'K76', D: 'A98', C: 'T' },
      call: 'Double', hcp: 11, qualifies: false },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'QJ653', H: 'QJ7', D: 'Q73', C: 'A4' },
      call: 'Double', hcp: 12, qualifies: true },
    { auction: ['1C', 'Pass', '2C'], west: { S: 'QJ982', H: '742', D: 'A82', C: 'AT' },
      call: 'Double', hcp: 11, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'A98764', H: 'AQ7', D: '9', C: 'K93' },
      call: 'Double', hcp: 13, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'KJT742', H: 'J85', D: '2', C: 'AQJ' },
      call: 'Double', hcp: 12, qualifies: false },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'AKQT8', H: 'AJT', D: '93', C: 'T53' },
      call: 'Double', hcp: 14, qualifies: true },
    { auction: ['1D', 'Pass', '2D'], west: { S: 'AQ754', H: 'K83', D: 'T6', C: 'AT7' },
      call: 'Double', hcp: 13, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'A98654', H: 'T', D: 'J74', C: 'AK6' },
      call: 'Double', hcp: 12, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'KJ9764', H: 'K', D: 'QJ4', C: 'J87' },
      call: 'Double', hcp: 11, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'Q6542', H: 'K5', D: 'A92', C: 'KJ8' },
      call: 'Double', hcp: 13, qualifies: true },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'AQ854', H: '63', D: 'J84', C: 'AJ7' },
      call: 'Double', hcp: 12, qualifies: false },
    { auction: ['1S', 'Pass', '2S'], west: { S: '2', H: 'AK6542', D: 'AQ2', C: '965' },
      call: 'Double', hcp: 13, qualifies: true },
    { auction: ['1S', 'Pass', '2S'], west: { S: '3', H: 'KQJT82', D: 'T82', C: 'AQ9' },
      call: 'Double', hcp: 12, qualifies: false },
    { auction: ['1S', 'Pass', '2S'], west: { S: 'Q3', H: 'QJT95', D: 'Q54', C: 'AKT' },
      call: 'Double', hcp: 14, qualifies: true },
    { auction: ['1S', 'Pass', '2S'], west: { S: 'A7', H: 'KJ954', D: 'QJ5', C: 'Q87' },
      call: 'Double', hcp: 13, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'Q432', H: 'A5', D: 'KT97', C: 'A62' },
      call: 'Double', hcp: 13, qualifies: true },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'KJ53', H: 'K2', D: 'AT97', C: 'J82' },
      call: 'Double', hcp: 12, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'AK8', H: '9', D: 'KJ976', C: 'AT97' },
      call: 'Double', hcp: 15, qualifies: false },
    { auction: ['1H', 'Pass', '1NT'], west: { S: 'KQ85', H: 'Q63', D: 'AJ3', C: 'A95' },
      call: 'Double', hcp: 16, qualifies: false },
    { auction: ['1H', 'Pass', '2H'], west: { S: 'KQ763', H: 'KQ', D: 'QJ73', C: 'Q6' },
      call: 'Double', hcp: 15, qualifies: false },
  ];
  for (const test of cases) {
    const board = makeBoard(test.west);
    const label = `${test.auction.join(' ')} ${test.call} ${JSON.stringify(test.west)}`;
    check(getHandFacts(board.deal.W).hcp === test.hcp, `${label}: authored HCP`);
    for (const majorOneNtResponse of ['forcing', 'nonForcing'] as const) {
      const agreements = { ...system, majorOneNtResponse };
      const result = evaluateCurrentContextRules(board, test.auction, agreements);
      const candidates = getApplicableCandidateCalls(result);
      check(candidates.some(({ call }) => call === test.call) === test.qualifies, label);
      const moved = evaluateCurrentContextRules(makeBoard(test.west, true), test.auction, agreements);
      check(JSON.stringify(result) === JSON.stringify(moved), `${label}: hidden-hand invariance`);
      check(!candidates.some(({ call }) => call !== 'Pass') || !candidates.some(({ call }) => call === 'Pass'),
        `${label}: fallback suppression`);
    }
  }
  const exceptional = makeBoard({ S: '74', H: 'AKJ95', D: 'A62', C: 'Q83' });
  const exceptionalAuction: Call[] = ['1S', 'Pass', '2S'];
  const boundary = evaluateCurrentContextRules(exceptional, exceptionalAuction, system);
  // A qualifying Double takes precedence over the exceptional-five judgment boundary.
  check(getApplicableCandidateCalls(boundary).some(({ call }) => call === 'Double'), 'constructive Double beats boundary');
  check(boundary.ruleDiagnostics.find(({ rule }) =>
    rule.id === 'sandwich-overcall-pass-after-simple-raise')?.candidates.find(({ call }) =>
    call === 'Pass')?.callEvidence?.fallbackPassSuppression === 'constructiveCall',
    'constructive Double suppresses qualifying fallback Pass even when a boundary also applies');
  const nonconforming = makeBoard({ S: '74', H: 'AKJ95', D: 'AQ62', C: '83' });
  const boundaryOnly = evaluateCurrentContextRules(nonconforming, exceptionalAuction, system);
  check(getApplicableCandidateCalls(boundaryOnly).length === 0 &&
    boundaryOnly.applicableRules.some(({ kind }) => kind === 'scopeBoundary'), 'exceptional five boundary beats Pass');
  check(boundaryOnly.ruleDiagnostics.find(({ rule }) =>
    rule.id === 'sandwich-overcall-pass-after-simple-raise')?.candidates.find(({ call }) =>
    call === 'Pass')?.callEvidence?.fallbackPassSuppression === 'scopeBoundary',
    'judgment boundary suppresses qualifying fallback Pass');
  const weak = makeBoard({ S: 'AKJ95', H: '64', D: '862', C: '973' });
  check(getApplicableCandidateCalls(evaluateCurrentContextRules(weak, ['1H', 'Pass', '2H'], system))
    .some(({ call }) => call === 'Pass'), 'ordinary weak hand supports Pass');
  // The original forcing 1NT obligation is displaced; a new takeout force belongs to West.
  const forcing = { ...system, majorOneNtResponse: 'forcing' as const };
  const response: Call[] = ['1H', 'Pass', '1NT'];
  check(getOutstandingForce('N', [...response, '2S'], forcing) === null,
    'natural intervention displaces forcing 1NT');
  for (const auction of [[...response, 'Double', 'Pass'], ['1S', 'Pass', '2S', 'Double', 'Pass']] as Call[][]) {
    const force = getOutstandingForce('N', auction, forcing);
    check(force?.kind === 'oneRoundForce' && force.forcingSeat === 'W', 'sandwich takeout force');
    const bid: Call = auction[0] === '1H' ? '2H' : '3S';
    check(getOutstandingForce('N', [...auction.slice(0, 4), bid], forcing) === null,
      'opener competition displaces takeout force');
  }
  const strong = makeBoard({ S: 'AKQ', H: 'AKJ', D: 'J76', C: '9876' });
  for (const auction of [['1H', 'Pass', '1NT'], ['1H', 'Pass', '2H']] as Call[][]) {
    const result = evaluateCurrentContextRules(strong, auction, system);
    check(getApplicableCandidateCalls(result).length === 0 &&
      result.applicableRules.some(({ kind }) => kind === 'scopeBoundary'), '18-HCP nonconforming boundary');
    const fallback = result.ruleDiagnostics.find(({ rule }) =>
      rule.id === (auction[2] === '1NT' ? 'sandwich-overcall-pass-after-natural-1nt' :
        'sandwich-overcall-pass-after-simple-raise'))?.candidates.find(({ call }) => call === 'Pass');
    check(fallback !== undefined && !fallback.ruleApplies &&
      fallback.callEvidence?.fallbackPassSuppression === undefined,
      'failed Pass hand qualification is not suppression');
  }
  const practice = [...SIMPLE_OVERCALL_TEST_DEALS, ...TAKEOUT_DOUBLE_TEST_DEALS].filter((deal) =>
    deal.expectedOvercallCalls?.some(({ ruleIds }) => ruleIds.some((id) =>
      id.endsWith('after-natural-1nt') || id.endsWith('after-simple-raise'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const agreements = { ...system, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) {
      check(getApplicableCandidateCalls(evaluateCurrentContextRules(board,
        deal.practiceAuction.slice(0, index), agreements)).some((candidate) => candidate.call === call),
        `practice setup ${deal.description}: ${index} ${call}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Sandwich natural 1NT and simple raises: eight public entries, ` +
    `${cases.length} threshold hands, boundary and isolation checks, ${practice.length} full practice setups.`);
  return failures;
}

//// Initial sandwich competition after two-level new suits and higher responses
/// Exercise public meaning under the active agreements and hand-specific thresholds separately.
function runSandwichHigherResponseTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich higher response: ${message}`); }
  };
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const weak = { ...standard, jumpShift: 'weak' as const };
  const jacoby = { ...standard, majorGameForceWithSupport: 'jacoby2NT' as const };
  const seed = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [seed.deal.N, seed.deal.E, seed.deal.S, seed.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (west: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => west[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !west[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { W: { cards }, N: { cards: remaining.slice(0, 13) },
      E: { cards: remaining.slice(13, 26) }, S: { cards: remaining.slice(26) } } };
  };
  const entries: { auction: Call[]; suits: Call[]; kind: SandwichResponseKind;
                   system: BiddingSystem; gameForcing?: boolean }[] = [];
  const twoLevel: { auction: Call[]; suits: Call[] }[] = [
    { auction: ['1D', 'Pass', '2C'], suits: ['2H', '2S'] },
    { auction: ['1H', 'Pass', '2C'], suits: ['2D', '2S'] },
    { auction: ['1H', 'Pass', '2D'], suits: ['2S', '3C'] },
    { auction: ['1S', 'Pass', '2C'], suits: ['2D', '2H'] },
    { auction: ['1S', 'Pass', '2D'], suits: ['2H', '3C'] },
    { auction: ['1S', 'Pass', '2H'], suits: ['3C', '3D'] },
  ];
  for (const entry of twoLevel) {
    entries.push({ ...entry, system: standard, kind: 'naturalNonjumpTwoLevelNewSuit' },
      { ...entry, suits: [], system: twoOverOne, kind: 'naturalNonjumpTwoLevelNewSuit', gameForcing: true });
  }
  const invitations: { auction: Call[]; suits: Call[] }[] = [
    { auction: ['1C', 'Pass', '3C'], suits: ['3D', '3H', '3S'] },
    { auction: ['1D', 'Pass', '3D'], suits: ['3H', '3S'] },
    { auction: ['1H', 'Pass', '3H'], suits: ['3S'] },
    { auction: ['1S', 'Pass', '3S'], suits: [] },
    { auction: ['1C', 'Pass', '2NT'], suits: ['3D', '3H', '3S'] },
    { auction: ['1D', 'Pass', '2NT'], suits: ['3C', '3H', '3S'] },
  ];
  for (const entry of invitations) entries.push({ ...entry, system: standard, kind: 'naturalInvitation' });
  const shifts: { auction: Call[]; suits: Call[] }[] = [
    { auction: ['1C', 'Pass', '2D'], suits: ['2H', '2S'] },
    { auction: ['1D', 'Pass', '2H'], suits: ['2S', '3C'] },
    { auction: ['1D', 'Pass', '3C'], suits: ['3H', '3S'] },
    { auction: ['1H', 'Pass', '2S'], suits: ['3C', '3D'] },
    { auction: ['1S', 'Pass', '3D'], suits: ['3H'] },
    { auction: ['1S', 'Pass', '3H'], suits: [] },
  ];
  for (const entry of shifts) {
    entries.push({ ...entry, system: weak, kind: 'naturalWeakJumpShift' },
      { ...entry, suits: [], system: { ...standard, jumpShift: 'strong' },
        kind: 'higherGameForcingResponse', gameForcing: true });
  }
  entries.push(
    { auction: ['1H', 'Pass', '2NT'], suits: [], system: jacoby, kind: 'higherGameForcingResponse', gameForcing: true },
    { auction: ['1H', 'Pass', '3S'], suits: [], system: { ...standard, splinters: true }, kind: 'higherGameForcingResponse', gameForcing: true },
    { auction: ['1S', 'Pass', '4C'], suits: [], system: { ...standard, splinters: true }, kind: 'higherGameForcingResponse', gameForcing: true },
    { auction: ['1C', 'Pass', '3NT'], suits: [], system: standard, kind: 'naturalGamePlacement' },
    { auction: ['1H', 'Pass', '3NT'], suits: [], system: standard, kind: 'naturalGamePlacement' },
    { auction: ['1S', 'Pass', '4S'], suits: [], system: standard, kind: 'naturalGamePlacement' },
    { auction: ['1C', 'Pass', '4NT'], suits: [], system: standard, kind: 'otherResponse' },
  );
  const allSuits: Call[] = ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S', '4C', '4D', '4H', '4S', '5C'];
  for (const entry of entries) {
    for (const dont of [true, false]) {
      const system = { ...entry.system, dont };
      const context = makeAuctionPublicContext('N', entry.auction, system);
      const info = getSandwichResponseInfo(context, system);
      const label = entry.auction.join(' ') + ' ' + entry.kind + ' ' + system.twoLevelNewSuitResponse;
      check(info?.kind === entry.kind && info.categories.includes('gameForcing') === (entry.gameForcing === true), label);
      for (const call of allSuits) {
        const meaning = getCallPublicMeaning(call, context, system);
        check((meaning.status === 'known' && meaning.categories.includes('natural')) === entry.suits.includes(call), `${label}: public ${call}`);
        if (isLegalCall(call, entry.auction)) {
          const next = makeAuctionPublicContext('N', [...entry.auction, call], system);
          check(getSandwichInterference(next, system) === (entry.suits.includes(call) ? 'suitOvercall' : 'other'),
            `${label}: interference ${call}`);
        }
      }
      for (const call of ['Double', '2NT', '3NT', '4NT'] as Call[]) {
        check(getCallPublicMeaning(call, context, system).status === 'unknown', `${label}: unsupported ${call}`);
      }
    }
  }
  const b: Call[] = ['1H', 'Pass', '2C'];
  const b3: Call[] = ['1S', 'Pass', '2H'];
  const invite: Call[] = ['1H', 'Pass', '3H'];
  const weak2: Call[] = ['1D', 'Pass', '2H'];
  const weak3: Call[] = ['1S', 'Pass', '3D'];
  const six = { S: 'AKJ975', H: '73', D: 'AJ8', C: '64' };
  const five = { S: 'AKJ95', H: 'Q74', D: 'KQ8', C: 'J6' };
  const three = { S: '73', H: '64', D: 'AKJ', C: 'AQJ975' };
  const ordinary = { S: 'K975', H: 'Q74', D: 'J83', C: 'Q64' };
  const cases: { name: string; auction: Call[]; system: BiddingSystem; west: Record<Suit, string>;
                 hcp: number; expected: Call | 'boundary' | 'unjudged' }[] = [
    { name: 'Standard six at two', auction: b, system: standard, west: six, hcp: 13, expected: '2S' },
    { name: 'Standard six below threshold', auction: b, system: standard, west: { ...six, D: 'A82' }, hcp: 12, expected: 'Pass' },
    { name: 'Standard exceptional five', auction: b, system: standard, west: five, hcp: 16, expected: '2S' },
    { name: 'Standard exceptional five below threshold', auction: b, system: standard, west: { ...five, C: '76' }, hcp: 15, expected: 'Pass' },
    { name: 'Standard good but not exceptional five', auction: b, system: standard, west: { ...five, S: 'AK975', H: 'QJ7' }, hcp: 16, expected: 'Pass' },
    { name: 'Standard six at three', auction: b3, system: standard, west: three, hcp: 15, expected: '3C' },
    { name: 'Standard six at three below threshold', auction: b3, system: standard, west: { ...three, D: 'AK8' }, hcp: 14, expected: 'Pass' },
    { name: 'Standard exceptional five at three is boundary', auction: b3, system: standard, west: { ...three, D: 'AKJ8', C: 'AQJ95' }, hcp: 15, expected: 'boundary' },
    { name: 'same hand against 2/1', auction: b, system: twoOverOne, west: six, hcp: 13, expected: 'boundary' },
    { name: 'ordinary 2/1 Pass', auction: b, system: twoOverOne, west: ordinary, hcp: 8, expected: 'Pass' },
    { name: 'strong defensive values not automatic boundary', auction: b, system: standard,
      west: { S: 'AKQ7', H: 'AQ7', D: 'KQ7', C: '876' }, hcp: 20, expected: 'Pass' },
    { name: 'exceptional opposing suit requires judgment', auction: b, system: standard,
      west: { S: '73', H: 'AKJ95', D: 'AQ8', C: '864' }, hcp: 14, expected: 'boundary' },
    { name: 'invitation at three', auction: invite, system: standard,
      west: { S: 'AKJ975', H: '7', D: 'AQ8', C: 'J64' }, hcp: 15, expected: '3S' },
    { name: 'invitation below threshold', auction: invite, system: standard,
      west: { S: 'AKJ975', H: '7', D: 'AQ8', C: '764' }, hcp: 14, expected: 'Pass' },
    { name: 'weak jump at two', auction: weak2, system: weak, west: { ...six, D: 'A82' }, hcp: 12, expected: '2S' },
    { name: 'weak jump at two below threshold', auction: weak2, system: weak, west: { ...six, D: 'K82' }, hcp: 11, expected: 'Pass' },
    { name: 'weak jump exceptional five not positive', auction: weak2, system: weak, west: five, hcp: 16, expected: 'boundary' },
    { name: 'weak jump at three', auction: weak3, system: weak, west: { S: '74', H: 'AKJ975', D: '73', C: 'AQJ' }, hcp: 15, expected: '3H' },
    { name: 'weak jump at three below threshold', auction: weak3, system: weak, west: { S: '74', H: 'AKJ975', D: '73', C: 'AQ8' }, hcp: 14, expected: 'Pass' },
    { name: 'strong jump no positive suit', auction: weak2, system: { ...standard, jumpShift: 'strong' }, west: six, hcp: 13, expected: 'boundary' },
    { name: 'Jacoby no positive suit', auction: ['1H', 'Pass', '2NT'], system: jacoby, west: three, hcp: 15, expected: 'boundary' },
    { name: 'splinter suit does not promise length', auction: ['1H', 'Pass', '3S'], system: { ...standard, splinters: true },
      west: { S: 'AKJ95', H: '74', D: 'KQ82', C: '83' }, hcp: 13, expected: 'Pass' },
    { name: 'four-level substantial suit boundary', auction: ['1S', 'Pass', '3S'], system: standard,
      west: { S: '4', H: 'AKQJ95', D: 'A83', C: 'J74' }, hcp: 15, expected: 'boundary' },
    { name: 'ordinary game placement Pass', auction: ['1H', 'Pass', '3NT'], system: standard, west: ordinary, hcp: 8, expected: 'Pass' },
    { name: 'Blackwood known but unsupported', auction: ['1H', 'Pass', '4NT'], system: standard, west: ordinary, hcp: 8, expected: 'boundary' },
    { name: 'Jacoby disabled unknown', auction: ['1H', 'Pass', '2NT'], system: standard, west: ordinary, hcp: 8, expected: 'unjudged' },
    { name: 'splinter disabled unknown', auction: ['1H', 'Pass', '3S'], system: { ...standard, splinters: false }, west: ordinary, hcp: 8, expected: 'unjudged' },
  ];
  for (const test of cases) {
    const board = makeBoard(test.west);
    check(getHandFacts(board.deal.W).hcp === test.hcp, `${test.name}: authored HCP`);
    const result = evaluateCurrentContextRules(board, test.auction, test.system);
    const calls = getApplicableCandidateCalls(result).map(({ call }) => call);
    const boundary = result.applicableRules.some(({ kind }) => kind === 'scopeBoundary');
    if (test.expected === 'boundary' || test.expected === 'unjudged') {
      check(calls.length === 0 && boundary === (test.expected === 'boundary'), test.name);
      if (test.expected === 'unjudged') check(result.ruleDiagnostics.length === 0, `${test.name}: no matching rules`);
    } else {
      check(calls.includes(test.expected) && !boundary, test.name);
      check((test.expected === 'Pass') === calls.includes('Pass'), `${test.name}: fallback suppression`);
    }
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.west, true), test.auction, test.system)),
      `${test.name}: hidden-hand invariance`);
  }
  const passedContext = makeAuctionPublicContext('N', ['Pass', 'Pass', '1H', 'Pass', '2C'], twoOverOne);
  check(getSandwichResponseInfo(passedContext, twoOverOne) === null, 'passed responder cannot establish a game force');
  const forceCases: { auction: Call[]; system: BiddingSystem; gameForce: boolean }[] = [
    { auction: ['1H', 'Pass', '2D', '2S'], system: standard, gameForce: false },
    { auction: ['1H', 'Pass', '2D', '2S'], system: twoOverOne, gameForce: true },
    { auction: ['1D', 'Pass', '2H', '2S'], system: weak, gameForce: false },
    { auction: ['1D', 'Pass', '2H', '2S'], system: { ...standard, jumpShift: 'strong' }, gameForce: true },
    { auction: ['1H', 'Pass', '2NT', '3C'], system: jacoby, gameForce: true },
    { auction: ['1C', 'Pass', '2NT', '3D'], system: standard, gameForce: false },
    { auction: ['1H', 'Pass', '3S', '4C'], system: { ...standard, splinters: true }, gameForce: true },
  ];
  for (const test of forceCases) {
    check(getOutstandingForce('N', test.auction, test.system) === null, 'interference suspends immediate guidance');
    const force = getOutstandingForce('N', test.auction, test.system, true);
    check((force?.kind === 'gameForce') === test.gameForce, `historical game force ${test.auction.join(' ')}`);
  }
  const practice = SIMPLE_OVERCALL_TEST_DEALS.filter((deal) => deal.expectedOvercallCalls?.some(({ ruleIds }) =>
    ruleIds.some((id) => id.endsWith('after-two-level-new-suit') || id.endsWith('after-higher-response') ||
      id.endsWith('after-natural-invitation') || id.endsWith('after-weak-jump-shift'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) {
      check(getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), system))
        .some((candidate) => candidate.call === call), `practice setup ${deal.description}: ${index} ${call}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Sandwich higher responses: ${entries.length} public entry/agreement cases, ` +
    `${cases.length} threshold hands, historical forces and ${practice.length} full practice setups.`);
  return failures;
}

//// Opener after sandwich interference following a natural one-level new suit

/// Protect the selected public meanings, actual economical levels, hand thresholds and forces.
function runSandwichOpenerOneLevelNewSuitTests (): number {
  const system = defaultBiddingSystem;
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich opener one-level response: ${message}`); }
  };
  // Independent inventory: i = invitational, f = one-round force, g = signoff/game.
  // Every other listed call is natural and nonforcing, including fallback Pass.
  const entries: [string, string][] = [
    ['1C Pass 1D 1H', 'Pass 1S 1NT 2C 2D 2NT:i 3C:i 3D:i'],
    ['1C Pass 1D 1S', 'Pass 1NT 2C 2D 2NT:i 3C:i 3D:i'],
    ['1C Pass 1D Double', 'Pass 1H 1S 1NT 2C 2D 2NT:i 3C:i 3D:i'],
    ['1C Pass 1D 1NT', 'Pass 2C 2D 3D:i'],
    ['1C Pass 1H 1S', 'Pass 1NT 2C 2D:f 2H 2NT:i 3C:i 3H:i 4H:g'],
    ['1C Pass 1H 2D', 'Pass 2H 2NT:i 3C 3H:i 4H:g'],
    ['1C Pass 1H Double', 'Pass 1S 1NT 2C 2D:f 2H 2NT:i 3C:i 3H:i 4H:g'],
    ['1C Pass 1H 1NT', 'Pass 2C 2H 3H:i 4H:g'],
    ['1C Pass 1S 2D', 'Pass 2H:f 2S 2NT:i 3C 3S:i 4S:g'],
    ['1C Pass 1S 2H', 'Pass 2S 2NT:i 3C 3S:i 4S:g'],
    ['1C Pass 1S Double', 'Pass 1NT 2C 2D:f 2H:f 2S 2NT:i 3C:i 3S:i 4S:g'],
    ['1C Pass 1S 1NT', 'Pass 2C 2S 3S:i 4S:g'],
    ['1D Pass 1H 1S', 'Pass 1NT 2C 2D 2H 2NT:i 3D:i 3H:i 4H:g'],
    ['1D Pass 1H 2C', 'Pass 2D 2H 2NT:i 3D:i 3H:i 4H:g'],
    ['1D Pass 1H Double', 'Pass 1S 1NT 2C 2D 2H 2NT:i 3D:i 3H:i 4H:g'],
    ['1D Pass 1H 1NT', 'Pass 2D 2H 3H:i 4H:g'],
    ['1D Pass 1S 2C', 'Pass 2D 2H:f 2S 2NT:i 3D:i 3S:i 4S:g'],
    ['1D Pass 1S 2H', 'Pass 2S 2NT:i 3D 3S:i 4S:g'],
    ['1D Pass 1S Double', 'Pass 1NT 2C 2D 2H:f 2S 2NT:i 3D:i 3S:i 4S:g'],
    ['1D Pass 1S 1NT', 'Pass 2D 2S 3S:i 4S:g'],
    ['1H Pass 1S 2C', 'Pass 2D 2H 2S 2NT:i 3H:i 3S:i 4H:g 4S:g'],
    ['1H Pass 1S 2D', 'Pass 2H 2S 2NT:i 3H:i 3S:i 4H:g 4S:g'],
    ['1H Pass 1S Double', 'Pass 1NT 2C 2D 2H 2S 2NT:i 3H:i 3S:i 4H:g 4S:g'],
    ['1H Pass 1S 1NT', 'Pass 2H 2S 3S:i 4H:g 4S:g'],
  ];
  const universe: Call[] = ['Pass', 'Double', 'Redouble', ...Array.from({ length: 7 }, (_, i) =>
    ['C', 'D', 'H', 'S', 'NT'].map((strain) => `${i + 1}${strain}` as SuitBid)).flat()];
  for (const [entry, expected] of entries) {
    const auction = entry.split(' ') as Call[];
    const expectedCategories = new Map(expected.split(' ').map((token) => {
      const [call, treatment] = token.split(':');
      const categories: CallCategory[] = ['natural'];
      if (treatment === 'i') categories.push('invitational');
      if (treatment === 'f') categories.push('forcing');
      if (treatment === 'g') categories.push('signoff');
      return [call, categories.sort()] as const;
    }));
    for (const dont of [true, false]) {
      const agreements = { ...system, dont };
      const context = makeAuctionPublicContext('N', auction, agreements);
      for (const call of universe) {
        const meaning = getCallPublicMeaning(call, context, agreements);
        const categories = expectedCategories.get(call);
        check(categories === undefined ? meaning.status === 'unknown' :
          meaning.status === 'known' && JSON.stringify([...meaning.categories].sort()) === JSON.stringify(categories),
          `${entry} -> ${call}: public meaning`);
      }
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (north: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => north[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !north[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich opener threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { N: { cards }, E: { cards: remaining.slice(0, 13) },
      S: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const a = '1C Pass 1H 1S';
  const b = '1C Pass 1S 2D';
  const d = '1C Pass 1S Double';
  const nt = '1D Pass 1H 1S';
  const cases: { name: string; entry: string; north: Record<Suit, string>; call: Call; qualifies: boolean;
                 boundary?: boolean }[] = [
    { name: 'minimum support 12', entry: a, north: { S: 'K93', H: 'AQ92', D: '75', C: 'Q874' }, call: '2H', qualifies: true },
    { name: 'support below 12', entry: a, north: { S: 'K93', H: 'AQ92', D: '75', C: 'J874' }, call: '2H', qualifies: false },
    { name: 'three-card support', entry: a, north: { S: 'K93', H: 'AQ9', D: '75', C: 'Q8742' }, call: '2H', qualifies: false },
    { name: '18 support jump', entry: a, north: { S: 'AQ9', H: 'AKJ9', D: '75', C: 'K874' }, call: '3H', qualifies: true },
    { name: '19 support game', entry: a, north: { S: 'AQ9', H: 'AKJ9', D: '75', C: 'A874' }, call: '4H', qualifies: true },
    { name: 'cheap repeat without good honors', entry: a, north: { S: 'A62', H: '73', D: 'K5', C: 'K98642' }, call: '2C', qualifies: true },
    { name: 'repeat below minimum', entry: a, north: { S: 'A62', H: '73', D: 'Q5', C: 'K98642' }, call: '2C', qualifies: false },
    { name: 'displaced exact 16', entry: b, north: { S: 'AQT', H: 'K95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: true },
    { name: 'displaced below 16', entry: b, north: { S: 'AQT', H: 'Q95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: false },
    { name: 'displaced poor honors', entry: b, north: { S: 'AQT', H: 'A95', D: '5', C: 'KJ7543' }, call: '3C', qualifies: false },
    { name: 'displaced exact 18', entry: b, north: { S: 'AKT', H: 'A95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: true },
    { name: 'displaced above 18', entry: b, north: { S: 'AKJ', H: 'A95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: false },
    { name: 'voluntary 17-point repeat', entry: d, north: { S: 'AQT', H: 'A95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: true },
    { name: 'voluntary below 17', entry: d, north: { S: 'AQT', H: 'K95', D: '5', C: 'KQ7543' }, call: '3C', qualifies: false },
    { name: 'reverse minimum', entry: a, north: { S: '4', H: 'A92', D: 'AQJ6', C: 'KQ876' }, call: '2D', qualifies: true },
    { name: 'reverse below minimum', entry: a, north: { S: '4', H: 'A92', D: 'AQJ6', C: 'KJ876' }, call: '2D', qualifies: false },
    { name: 'equal five-card reverse suits', entry: a, north: { S: '4', H: 'K2', D: 'AQJ96', C: 'KQ876' }, call: '2D', qualifies: false },
    { name: 'available stopped minimum NT despite blocked major', entry: nt, north: { S: 'AJ84', H: 'JT', D: 'AJT3', C: 'QJ3' }, call: '1NT', qualifies: true },
    { name: 'missing natural overcall stopper', entry: nt, north: { S: 'T984', H: 'KJ', D: 'AJT3', C: 'KQ3' }, call: '1NT', qualifies: false },
    { name: 'two implied stoppers after Double', entry: d, north: { S: 'AK8', H: 'Q85', D: 'KT2', C: '9874' }, call: '1NT', qualifies: true },
    { name: 'missing implied diamond stopper', entry: d, north: { S: 'AK8', H: 'Q85', D: 'T82', C: 'K874' }, call: '1NT', qualifies: false },
    { name: 'missing implied heart stopper', entry: d, north: { S: 'AK8', H: 'T85', D: 'KT2', C: 'Q874' }, call: '1NT', qualifies: false },
    { name: 'natural strong NT 18', entry: a, north: { S: 'K742', H: 'AJ', D: 'A62', C: 'AQ32' }, call: '2NT', qualifies: true },
    { name: 'natural strong NT 19', entry: a, north: { S: 'K742', H: 'AJ', D: 'A62', C: 'AQJ2' }, call: '2NT', qualifies: true },
    { name: 'natural strong NT below 18', entry: a, north: { S: 'K742', H: 'AT', D: 'A62', C: 'AQ32' }, call: '2NT', qualifies: false },
    { name: 'natural strong NT above 19', entry: a, north: { S: 'KJ42', H: 'AJ', D: 'A62', C: 'AQJ2' }, call: '2NT', qualifies: false },
    { name: 'minimum five-card repeat fallback Pass', entry: '1C Pass 1H 2D', north: { S: 'QT84', H: '62', D: 'K4', C: 'KQJ73' }, call: 'Pass', qualifies: true, boundary: false },
    { name: 'extra values no selected rebid', entry: '1C Pass 1H 2D', north: { S: 'KQ84', H: 'Q2', D: 'K4', C: 'KQJ73' }, call: 'Pass', qualifies: false, boundary: true },
    { name: 'constructive raise suppresses Pass', entry: a, north: { S: 'AQ9', H: 'AQJ9', D: '75', C: 'J874' }, call: 'Pass', qualifies: false, boundary: false },
    { name: 'opposing 1NT no routine 2NT', entry: '1C Pass 1H 1NT', north: { S: 'K742', H: 'AJ', D: 'A62', C: 'AQ32' }, call: '2NT', qualifies: false, boundary: true },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const board = makeBoard(test.north);
    const result = evaluateCurrentContextRules(board, auction, system);
    const supported = getApplicableCandidateCalls(result);
    check(supported.some((item) => item.call === test.call) === test.qualifies, test.name);
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.north, true), auction, system)),
      `${test.name}: private earlier-hand invariance`);
    if (test.boundary !== undefined) check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary') === test.boundary,
      `${test.name}: boundary`);
    check(!supported.some((item) => item.call !== 'Pass') || !supported.some((item) => item.call === 'Pass'),
      `${test.name}: fallback suppression`);
    check(supported.length === 0 || !result.applicableRules.some((rule) => rule.kind === 'scopeBoundary'),
      `${test.name}: boundary suppression`);
  }
  const reverse: Call[] = ['1C', 'Pass', '1H', '1S', '2D'];
  check(getOutstandingForce('N', reverse.slice(0, 4), system) === null, 'original force interrupted');
  for (const auction of [reverse, [...reverse, 'Pass'] as Call[]]) {
    const force = getOutstandingForce('N', auction, system);
    check(force?.kind === 'oneRoundForce' && force.forcingSeat === 'N', 'new reverse force');
  }
  check(getOutstandingForce('N', [...reverse, '2S'], system) === null, 'opposing bid displaces new force');
  const practice = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.filter((deal) =>
    deal.practiceAuction[1] === 'Pass' && deal.practiceAuction.length === 5 && deal.practiceAuction[3] !== 'Pass');
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const agreements = { ...system, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) {
      check(getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), agreements))
        .some((candidate) => candidate.call === call), `practice ${deal.description}: ${index} ${call}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Sandwich opener new-suit response: ${entries.length} public inventories, ` +
    `${cases.length} threshold hands, ${practice.length} complete practice setups, and force checks.`);
  return failures;
}


/// Reviewed opener continuations distinguish the original response promise, actual
/// opposing action, available natural descriptions, and historical forcing obligation.
function runSandwichRemainingOpenerTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich remaining opener: ${message}`); }
  };
  // i = invitational, f = one-round force, g = game placement, gf = game force.
  const entries: [string, string, Partial<BiddingSystem>?][] = [
    ['1C Pass 1NT 2D', 'Pass 2H:f 2S:f 2NT:i 3NT:g'],
    ['1C Pass 1NT 2H', 'Pass 2S:f 2NT:i 3NT:g'],
    ['1D Pass 1NT 2C', 'Pass 2D 2H:f 2S:f 2NT:i 3D:i 3NT:g'],
    ['1H Pass 1NT Double', 'Pass 2C 2D 2H 2S:f 3H:i 4H:g', { majorOneNtResponse: 'forcing' }],
    ['1H Pass 1NT 2C', 'Pass 2D 2H 2S:f 2NT:i 3H:i 4H:g'],
    ['1H Pass 1NT 2S', 'Pass 2NT:i 4H:g'],
    ['1S Pass 1NT 2H', 'Pass 2S 2NT:i 3S:i 4S:g'],
    ['1C Pass 2C 2D', 'Pass 3C 3NT:g 5C:g'],
    ['1D Pass 2D Double', 'Pass 3D 5D:g'],
    ['1D Pass 2D 3C', 'Pass 3D 3NT:g 5D:g'],
    ['1H Pass 2H 2S', 'Pass 3H 4H:g'],
    ['1H Pass 2H 3D', 'Pass 3H 4H:g'],
    ['1S Pass 2S Double', 'Pass 3S 4S:g'],
    ['1S Pass 2S 3H', 'Pass 3S 4S:g'],
    ['1D Pass 2C 2H', 'Pass 2S:f 2NT 3C 3NT:g 5C:g 5D:g'],
    ['1D Pass 2C 2S', 'Pass 2NT 3C 3NT:g 5C:g 5D:g'],
    ['1H Pass 2C 2D', 'Pass 2H 2S:f 2NT 3C 3H:f 3NT:g 4H:g 5C:g'],
    ['1H Pass 2D 3C', 'Pass 3D 3NT:g 4H:g 5D:g'],
    ['1H Pass 2D 2S', 'Pass 2NT 3C:f 3D 3NT:g 4H:g 5D:g'],
    ['1S Pass 2H 3C', 'Pass 3D:f 3H 3NT:g 4H:g 4S:g'],
    ['1H Pass 2C 2S', '3C:gf', { twoLevelNewSuitResponse: 'twoOverOne' }],
    ['1H Pass 2C Double', '2D:gf 2H:gf 2S:gf 3C:gf', { twoLevelNewSuitResponse: 'twoOverOne' }],
    ['1H Pass 2C 3S', '', { twoLevelNewSuitResponse: 'twoOverOne' }],
    ['1D Pass 2C Double', '2D:gf 2H:gf 2S:gf 3C:gf', { twoLevelNewSuitResponse: 'twoOverOne' }],
    ['1C Pass 2NT 3S', 'Pass 3NT:g'],
    ['1C Pass 3C 3D', 'Pass 3NT:g 5C:g'],
    ['1H Pass 3H 3S', 'Pass 4H:g'],
    ['1D Pass 2H 2S', 'Pass', { jumpShift: 'weak' }],
    ['1D Pass 2H 2S', '3C:gf 3D:gf 3H:gf', { jumpShift: 'strong' }],
    ['1H Pass 2NT Double', '4H:g', { majorGameForceWithSupport: 'jacoby2NT' }],
    ['1H Pass 3S Double', '4H:g'],
    ['1H Pass 3NT Double', ''],
    ['1H Pass 4H Double', ''],
    ['1C Pass 4NT Double', ''],
    ['1H Pass 2NT Double', '', { majorGameForceWithSupport: 'newSuitThenRaise' }],
  ];
  const universe: Call[] = ['Pass', 'Double', 'Redouble', ...Array.from({ length: 7 }, (_, i) =>
    ['C', 'D', 'H', 'S', 'NT'].map((strain) => `${i + 1}${strain}` as SuitBid)).flat()];
  for (const [entry, expected, settings] of entries) {
    const auction = entry.split(' ') as Call[];
    const expectedCategories = new Map(expected === '' ? [] : expected.split(' ').map((token) => {
      const [call, treatment] = token.split(':');
      const categories: CallCategory[] = ['natural'];
      if (treatment === 'i') categories.push('invitational');
      if (treatment === 'f') categories.push('forcing');
      if (treatment === 'g') categories.push('signoff');
      if (treatment === 'gf') categories.push('gameForcing');
      return [call, categories.sort()] as const;
    }));
    for (const dont of [true, false]) {
      const system = { ...defaultBiddingSystem, ...settings, dont };
      const context = makeAuctionPublicContext('N', auction, system);
      for (const call of universe) {
        const meaning = getCallPublicMeaning(call, context, system);
        const categories = expectedCategories.get(call);
        check(categories === undefined ? meaning.status === 'unknown' :
          meaning.status === 'known' && JSON.stringify([...meaning.categories].sort()) === JSON.stringify(categories),
          `${entry} -> ${call}: public meaning (${JSON.stringify(settings)})`);
      }
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (north: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => north[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !north[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich opener threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { N: { cards }, E: { cards: remaining.slice(0, 13) },
      S: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const cases: { entry: string; north: Record<Suit, string>; call: Call; qualifies: boolean;
                 settings?: Partial<BiddingSystem>; boundary?: boolean }[] = [
    { entry: '1C Pass 1NT 2S', north: { S: 'K853', H: 'KQ3', D: 'KQ5', C: 'AJ9' }, call: '2NT', qualifies: true },
    { entry: '1C Pass 1NT 2S', north: { S: '9853', H: 'AKQ', D: 'KQ5', C: 'KJ9' }, call: '2NT', qualifies: false },
    { entry: '1C Pass 1NT Double', north: { S: 'K853', H: 'KQ3', D: 'KQ5', C: 'AJ9' }, call: '2NT', qualifies: false },
    { entry: '1C Pass 1NT Double', north: { S: '954', H: 'QT', D: 'K', C: 'AKQ8765' }, call: '3C', qualifies: true },
    { entry: '1C Pass 1NT 2D', north: { S: '954', H: 'QT', D: 'K', C: 'AKQ8765' }, call: '3C', qualifies: false },
    { entry: '1C Pass 2C 2D', north: { S: 'A93', H: 'AQ92', D: '75', C: 'Q874' }, call: '3C', qualifies: true },
    { entry: '1C Pass 2C 2D', north: { S: 'A932', H: 'AQ92', D: '75', C: 'Q87' }, call: '3C', qualifies: false },
    { entry: '1D Pass 2D Double', north: { S: 'K93', H: 'AQ9', D: 'Q8742', C: '75' }, call: '3D', qualifies: true },
    { entry: '1D Pass 2D Double', north: { S: 'K932', H: 'AQ9', D: 'Q874', C: '75' }, call: '3D', qualifies: false },
    { entry: '1H Pass 2C 2D', north: { S: 'AKJ7', H: 'KQT97', D: 'K9', C: '86' }, call: '2S', qualifies: true },
    { entry: '1H Pass 2C 2D', north: { S: 'KJ87', H: 'KQT97', D: 'K9', C: '86' }, call: '2S', qualifies: false },
    { entry: '1H Pass 2C 2D', north: { S: 'KJ87', H: 'KQT97', D: 'K9', C: '86' }, call: '2S', qualifies: true,
      settings: { twoLevelNewSuitResponse: 'twoOverOne' } },
    { entry: '1H Pass 2C 3D', north: { S: 'KJ87', H: 'KQT97', D: 'K9', C: '86' }, call: 'Pass', qualifies: false,
      settings: { twoLevelNewSuitResponse: 'twoOverOne' }, boundary: true },
    { entry: '1C Pass 2NT 3S', north: { S: 'K65', H: 'Q98', D: 'K6', C: 'AJT94' }, call: '3NT', qualifies: true },
    { entry: '1C Pass 2NT 3S', north: { S: 'K65', H: 'Q98', D: '86', C: 'AKT94' }, call: 'Pass', qualifies: true },
    { entry: '1C Pass 2NT 3S', north: { S: '765', H: 'AQ8', D: '86', C: 'AKQ94' }, call: '3NT', qualifies: false, boundary: true },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const system = { ...defaultBiddingSystem, ...test.settings };
    const result = evaluateCurrentContextRules(makeBoard(test.north), auction, system);
    const supported = getApplicableCandidateCalls(result);
    check(supported.some((candidate) => candidate.call === test.call) === test.qualifies, `${test.entry} -> ${test.call} ${JSON.stringify(test.north)}`);
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.north, true), auction, system)),
      `${test.entry}: private earlier-hand invariance`);
    if (test.boundary !== undefined) check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary') === test.boundary,
      `${test.entry}: boundary`);
    check(!supported.some((candidate) => candidate.call !== 'Pass') || !supported.some((candidate) => candidate.call === 'Pass'),
      `${test.entry}: fallback suppression`);
    check(supported.length === 0 || !result.applicableRules.some((rule) => rule.kind === 'scopeBoundary'), `${test.entry}: boundary suppression`);
  }
  const standard: Call[] = ['1H', 'Pass', '2C', '2D'];
  const gameForcing: BiddingSystem = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' };
  check(getOutstandingForce('N', standard, defaultBiddingSystem) === null, 'Standard response force interrupted');
  check(getOutstandingForce('N', [...standard, '2S', 'Pass'], defaultBiddingSystem)?.kind === 'oneRoundForce', 'Standard reverse creates force');
  check(getOutstandingForce('N', standard, gameForcing, true)?.kind === 'gameForce', 'historical 2/1 game force');
  check(getOutstandingForce('N', [...standard, '2S', 'Pass'], gameForcing)?.kind === 'gameForce', '2/1 shape rebid preserves game force');
  console.log(`${failures} ***FAILURES***. Remaining sandwich opener rebids: ${entries.length} public inventories, ` +
    `${cases.length} threshold hands, private-hand invariance, and force checks.`);
  return failures;
}


//// Natural sandwich suit advances

/// Check the public inventory independently of hand suitability, and then use complete
/// threshold boards to test the actual advancing hand without requiring synthetic setup bids
/// to qualify. Authored practice auctions separately validate every preceding call.
function runSandwichSuitAdvanceTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich suit advance: ${message}`); }
  };
  const entries: [string, string, 'pass' | 'naturalSuit' | 'naturalNotrump' | 'other', Partial<BiddingSystem>?][] = [
    ['1C Pass 1D 1H Pass', 'Pass 1S 1NT 2H', 'pass'],
    ['1C Pass 1D 1S Pass', 'Pass 1NT 2H 2S', 'pass'],
    ['1C Pass 1H 1S Pass', 'Pass 1NT 2D 2S', 'pass'],
    ['1C Pass 1H 1S 1NT', 'Pass 2D 2S', 'naturalNotrump'],
    ['1C Pass 1H 1S 2C', 'Pass 2D 2S', 'naturalSuit'],
    ['1C Pass 1H 1S 2D', 'Pass 2S', 'naturalSuit'],
    ['1C Pass 1H 1S 3H', 'Pass 3S', 'naturalSuit'],
    ['1C Pass 1H 1S 2S', '', 'other'],
    ['1C Pass 1H 1S Double', '', 'other'],
    ['1C Pass 1H 2D Pass', 'Pass 2S 3D', 'pass'],
    ['1C Pass 1S 2D 3C', 'Pass 3D', 'naturalSuit'],
    ['1D Pass 1S 2C Pass', 'Pass 2H 3C', 'pass'],
    ['1H Pass 1NT 2D Pass', 'Pass 2S 3D 3NT', 'pass'],
    ['1H Pass 1NT 2D 2S', 'Pass 3D 3NT', 'naturalSuit', { majorOneNtResponse: 'forcing' }],
    ['1C Pass 1NT 2H 2S', 'Pass 3H 3NT', 'naturalSuit'],
    ['1H Pass 2C 2S Pass', 'Pass 3S', 'pass', { twoLevelNewSuitResponse: 'standard' }],
    ['1H Pass 2C 2S 3C', 'Pass 3S', 'naturalSuit', { twoLevelNewSuitResponse: 'standard' }],
    ['1H Pass 2C 2S 3C', '', 'naturalSuit', { twoLevelNewSuitResponse: 'twoOverOne' }],
    ['1H Pass 2H 2S Pass', 'Pass 3S', 'pass'],
    ['1H Pass 2H 2S 3H', 'Pass 3S', 'naturalSuit'],
    ['1H Pass 2H 2S 4H', 'Pass', 'naturalSuit'],
    ['1S Pass 2S 3H Pass', 'Pass', 'pass'],
    ['1D Pass 2H 2S Pass', 'Pass 3S', 'pass', { jumpShift: 'weak' }],
    ['1D Pass 2H 2S Pass', '', 'pass', { jumpShift: 'strong' }],
    ['1C Pass 3C 3D Pass', 'Pass', 'pass'],
    ['1C Pass 2NT 3S Pass', 'Pass', 'pass'],
    ['Pass Pass 1C Pass 1H 1S Pass', 'Pass 1NT 2D 2S', 'pass'],
  ];
  const universe: Call[] = ['Pass', 'Double', 'Redouble', ...Array.from({ length: 7 }, (_, i) =>
    ['C', 'D', 'H', 'S', 'NT'].map((strain) => `${i + 1}${strain}` as SuitBid)).flat()];
  for (const [entry, expected, openerKind, settings] of entries) {
    const auction = entry.split(' ') as Call[];
    const wanted = expected === '' ? [] : expected.split(' ');
    for (const dont of [true, false]) {
      const system = { ...defaultBiddingSystem, ...settings, dont };
      const context = makeAuctionPublicContext('N', auction, system);
      check(context.stage === 'sandwichAdvancing' &&
        getSandwichOpenerRebidKind(context, system) === openerKind, `${entry}: physical/public opener action`);
      for (const call of universe) {
        const meaning = getCallPublicMeaning(call, context, system);
        const categories = call === 'Pass' ? ['signoff'] : call === '3NT' ? ['natural', 'signoff'] : ['natural'];
        check(wanted.includes(call) ? meaning.status === 'known' &&
          JSON.stringify([...meaning.categories].sort()) === JSON.stringify(categories) : meaning.status === 'unknown',
          `${entry} -> ${call}: public inventory`);
      }
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (east: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => east[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !east[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich advance threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { E: { cards }, N: { cards: remaining.slice(0, 13) },
      S: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const quiet = '1C Pass 1H 1S Pass';
  const contested = '1C Pass 1H 1S 3H';
  const b = '1H Pass 2C 2S Pass';
  const d = '1H Pass 2H 2S Pass';
  const nt = '1H Pass 1NT 2D Pass';
  const cases: { name: string; entry: string; east: Record<Suit, string>; call: Call; qualifies: boolean;
                 settings?: Partial<BiddingSystem>; boundary?: boolean; fit?: [number, number] }[] = [
    { name: 'ordinary three-card minimum', entry: quiet, east: { S: '843', H: '84', D: 'A762', C: 'J932' }, call: '2S', qualifies: true, fit: [5, 8] },
    { name: 'ordinary below minimum', entry: quiet, east: { S: '843', H: '84', D: 'A762', C: 'T932' }, call: '2S', qualifies: false },
    { name: 'ordinary maximum', entry: quiet, east: { S: '843', H: '84', D: 'AK62', C: 'Q932' }, call: '2S', qualifies: true },
    { name: 'ordinary above maximum', entry: quiet, east: { S: '843', H: '84', D: 'AK62', C: 'K932' }, call: '2S', qualifies: false, boundary: true },
    { name: 'two-card insufficient fit', entry: quiet, east: { S: '84', H: '843', D: 'A762', C: 'K932' }, call: '2S', qualifies: false },
    { name: 'no voluntary jump raise', entry: quiet, east: { S: 'T843', H: '84', D: 'A762', C: 'J93' }, call: '3S', qualifies: false },
    { name: 'four-card competition six points', entry: contested, east: { S: 'T843', H: '84', D: 'A762', C: 'J93' }, call: '3S', qualifies: true, fit: [5, 9] },
    { name: 'three-card competition eight points', entry: contested, east: { S: '843', H: '84', D: 'AQ62', C: 'J932' }, call: '3S', qualifies: true, fit: [5, 8] },
    { name: 'three-card competition seven points', entry: contested, east: { S: '843', H: '84', D: 'AQ62', C: 'T932' }, call: '3S', qualifies: false },
    { name: 'C competitive three support eight points', entry: '1H Pass 1NT 2D 2S', east: { S: 'AQ62', H: '84', D: '843', C: 'J932' }, call: '3D', qualifies: true, fit: [5, 8] },
    { name: 'C competitive three support seven points', entry: '1H Pass 1NT 2D 2S', east: { S: 'AQ62', H: '84', D: '843', C: 'T932' }, call: '3D', qualifies: false },
    { name: 'C competitive four support six points', entry: '1H Pass 1NT 2D 2S', east: { S: 'A762', H: '84', D: 'T843', C: 'J93' }, call: '3D', qualifies: true, fit: [5, 9] },
    { name: 'B ordinary three support', entry: b, east: { S: '843', H: '84', D: 'AQ62', C: 'T932' }, call: '3S', qualifies: true, fit: [5, 8] },
    { name: 'B competing three support', entry: '1H Pass 2C 2S 3C', east: { S: '843', H: '84', D: 'AQ62', C: 'T932' }, call: '3S', qualifies: false },
    { name: 'B competing four support', entry: '1H Pass 2C 2S 3C', east: { S: '8432', H: '84', D: 'A762', C: 'Q93' }, call: '3S', qualifies: true, fit: [5, 9] },
    { name: 'D requires four trumps', entry: d, east: { S: '843', H: '84', D: 'AQ62', C: 'T932' }, call: '3S', qualifies: false },
    { name: 'D four trumps six points', entry: d, east: { S: 'T843', H: '84', D: 'A762', C: 'J93' }, call: '3S', qualifies: false },
    { name: 'D four trumps seven points', entry: d, east: { S: '8432', H: '84', D: 'A762', C: 'Q93' }, call: '3S', qualifies: true, fit: [5, 9] },
    { name: 'D no automatic game promotion', entry: '1H Pass 2H 2S 4H', east: { S: '8432', H: '84', D: 'A762', C: 'Q93' }, call: '4S', qualifies: false, boundary: true },
    { name: 'E promises six', entry: '1D Pass 2H 2S Pass', east: { S: '843', H: '84', D: 'AQ62', C: 'T932' }, call: '3S', qualifies: true, fit: [6, 9], settings: { jumpShift: 'weak' } },
    { name: 'A economical new suit exact ten', entry: '1H Pass 1S 2C Pass', east: { S: 'A62', H: '987', D: 'QJT972', C: 'K' }, call: '2D', qualifies: true },
    { name: 'A economical new suit nine', entry: '1H Pass 1S 2C Pass', east: { S: 'A62', H: '987', D: 'QJT972', C: 'Q' }, call: '2D', qualifies: false },
    { name: 'new suit five cards', entry: '1H Pass 1S 2C Pass', east: { S: 'A62', H: '987', D: 'QJT97', C: 'K3' }, call: '2D', qualifies: false },
    { name: 'new suit weak quality', entry: '1H Pass 1S 2C Pass', east: { S: 'AK2', H: 'Q87', D: 'J98762', C: 'K' }, call: '2D', qualifies: false },
    { name: 'unsupported three-level independent suit', entry: '1C Pass 1S 2D 3C', east: { S: '84', H: 'AKQ876', D: '84', C: 'K93' }, call: '3H', qualifies: false, boundary: true },
    { name: 'two-level side suit displaced to three', entry: '1C Pass 1H 1S 3H', east: { S: '84', H: '84', D: 'AKT876', C: 'K93' }, call: '3D', qualifies: false, boundary: true },
    { name: 'A 1NT minimum', entry: quiet, east: { S: '84', H: 'K82', D: 'Q762', C: 'K932' }, call: '1NT', qualifies: true },
    { name: 'A 1NT below minimum', entry: quiet, east: { S: '84', H: 'K82', D: 'J762', C: 'K932' }, call: '1NT', qualifies: false },
    { name: 'A 1NT maximum', entry: quiet, east: { S: '84', H: 'KJ2', D: 'A762', C: 'K932' }, call: '1NT', qualifies: true },
    { name: 'A 1NT above maximum', entry: quiet, east: { S: '84', H: 'KQ2', D: 'A762', C: 'K932' }, call: '1NT', qualifies: false, boundary: true },
    { name: 'A 1NT missing heart stopper', entry: quiet, east: { S: '84', H: '842', D: 'AK62', C: 'Q932' }, call: '1NT', qualifies: false },
    { name: 'A 1NT missing club stopper', entry: quiet, east: { S: '84', H: 'KJ2', D: 'AQ62', C: '9832' }, call: '1NT', qualifies: false },
    { name: 'A 1NT and fit both qualify', entry: quiet, east: { S: '843', H: 'K82', D: 'Q762', C: 'K93' }, call: '1NT', qualifies: true },
    { name: 'C natural game', entry: '1H Pass 1NT 2S Pass', east: { S: '54', H: 'K83', D: 'AKJ2', C: 'QJ82' }, call: '3NT', qualifies: true },
    { name: 'C natural game below minimum', entry: '1H Pass 1NT 2S Pass', east: { S: '54', H: 'K83', D: 'AKT2', C: 'QJ82' }, call: '3NT', qualifies: false, boundary: true },
    { name: 'C game both actual opposing suits stopped', entry: '1H Pass 1NT 2D 2S', east: { S: 'QJ83', H: 'K83', D: 'AKJ2', C: '82' }, call: '3NT', qualifies: true },
    { name: 'C game missing second-suit stopper', entry: '1H Pass 1NT 2D 2S', east: { S: '9873', H: 'KQ3', D: 'AKJ2', C: 'J2' }, call: '3NT', qualifies: false },
    { name: 'no ten-HCP ceiling on Pass', entry: quiet, east: { S: '84', H: 'AKJ82', D: 'QJ6', C: '932' }, call: 'Pass', qualifies: true, boundary: false },
    { name: 'unknown opener action boundary', entry: '1C Pass 1H 1S Double', east: { S: '843', H: '842', D: '8762', C: '932' }, call: 'Pass', qualifies: false, boundary: true },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const system = { ...defaultBiddingSystem, ...test.settings };
    const board = makeBoard(test.east);
    const result = evaluateCurrentContextRules(board, auction, system);
    const supported = getApplicableCandidateCalls(result);
    check(supported.some((item) => item.call === test.call) === test.qualifies, test.name);
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.east, true), auction, system)),
      `${test.name}: private earlier-hand invariance`);
    if (test.boundary !== undefined) check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary') === test.boundary,
      `${test.name}: judgment boundary`);
    if (test.fit !== undefined) {
      const candidate = result.ruleDiagnostics.flatMap(({ candidates }) => candidates)
        .find((item) => item.call === test.call && item.ruleApplies);
      const fit = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'guaranteedFit');
      check(fit?.kind === 'guaranteedFit' && fit.partnerMinimum === test.fit[0] && fit.combinedMinimum === test.fit[1],
        `${test.name}: public guaranteed fit`);
    }
    check(!supported.some((item) => item.call !== 'Pass') || !supported.some((item) => item.call === 'Pass'),
      `${test.name}: fallback suppression`);
    check(supported.length === 0 || !result.applicableRules.some((rule) => rule.kind === 'scopeBoundary'),
      `${test.name}: boundary suppression`);
    if (test.name === 'A 1NT and fit both qualify') check(supported.some((item) => item.call === '2S'), 'fit is independent of NT');
  }
  const nonforcing: Call[] = ['1H', 'Pass', '1S', '2C', 'Pass', '2D', 'Pass'];
  check(getOutstandingForce('N', nonforcing, defaultBiddingSystem) === null, 'sandwich new-suit advance is nonforcing');
  const reverse: Call[] = ['1C', 'Pass', '1H', '1S', '2D', '2S'];
  check(getOutstandingForce('N', reverse, defaultBiddingSystem) === null, 'natural advance interrupts opener reverse force');
  const practice = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).filter((deal) =>
    deal.expectedAdvanceCalls?.some(({ ruleIds }) => ruleIds.some((id) => id.startsWith('advance-sandwich-suit-'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) check(
      getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), system))
        .some((item) => item.call === call), `practice ${deal.description}: ${index} ${call}`);
  }
  console.log(`${failures} ***FAILURES***. Natural sandwich suit advances: ${entries.length} public inventories, ` +
    `${cases.length} threshold hands, ${practice.length} complete practice setups, and force checks.`);
  return failures;
}


//// Sandwich takeout advances

/// Public calls are independent of the hand. Threshold boards vary only the acting hand
/// and use complete card inventories; authored practice deals validate all setup bids.
function runSandwichTakeoutAdvanceTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich takeout advance: ${message}`); }
  };
  const entries: [string, string, string][] = [
    ['1C Pass 1H Double Pass', '1S 2D', '2S 3D'],
    ['1D Pass 1S Double Pass', '2C 2H', '3C 3H'],
    ['1H Pass 1NT Double Pass', '2C 2D 2S', '3C 3D 3S'],
    ['1C Pass 1NT Double Pass', '2D 2H 2S', '3D 3H 3S'],
    ['1S Pass 2S Double Pass', '3C 3D 3H', ''],
    ['1C Pass 2C Double Pass', '2D 2H 2S', ''],
    ['1C Pass 1H Double 2H', 'Pass 2S', ''],
    ['1H Pass 1NT Double 2D', 'Pass 2S', ''],
    ['1C Pass 1NT Double 3C', 'Pass', ''],
    ['1S Pass 2S Double 3S', 'Pass', ''],
    ['1C Pass 2C Double 3C', 'Pass', ''],
    ['1C Pass 2C Double 2D', '', ''],
    ['1C Pass 1H Double Redouble', '', ''],
    ['1H Pass 2C Double Pass', '', ''],
    ['Pass Pass 1C Pass 1H Double Pass', '1S 2D', '2S 3D'],
  ];
  const universe: Call[] = ['Pass', 'Double', 'Redouble', ...Array.from({ length: 7 }, (_, i) =>
    ['C', 'D', 'H', 'S', 'NT'].map((strain) => `${i + 1}${strain}` as SuitBid)).flat()];
  for (const [entry, ordinary, invitation] of entries) {
    const auction = entry.split(' ') as Call[];
    for (const dont of [true, false]) for (const majorOneNtResponse of ['nonForcing', 'forcing'] as const) {
      const system = { ...defaultBiddingSystem, dont, majorOneNtResponse };
      const context = makeAuctionPublicContext('N', auction, system);
      for (const call of universe) {
        const meaning = getCallPublicMeaning(call, context, system);
        const expected = invitation.split(' ').includes(call) ? ['invitational', 'natural'] :
          ordinary.split(' ').includes(call) ? (call === 'Pass' ? ['signoff'] : ['natural']) : [];
        check(expected.length === 0 ? meaning.status === 'unknown' : meaning.status === 'known' &&
          JSON.stringify([...meaning.categories].sort()) === JSON.stringify(expected), `${entry} -> ${call}: public inventory`);
      }
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (east: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => east[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !east[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich takeout advance threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { E: { cards }, N: { cards: remaining.slice(0, 13) },
      S: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const a = '1C Pass 1H Double Pass';
  const cMajor = '1H Pass 1NT Double Pass';
  const cMinor = '1C Pass 1NT Double Pass';
  const d = '1S Pass 2S Double Pass';
  const free = '1H Pass 1NT Double 2D';
  const cases: { name: string; entry: string; east: Record<Suit, string>;
    calls: Call[]; boundary?: boolean; fit?: [Call, number, number] }[] = [
    { name: 'zero HCP mandatory, both four-card suits', entry: a, east: { S: '8765', H: '84', D: '9762', C: '932' }, calls: ['1S', '2D'] },
    { name: 'three-card fallback', entry: a, east: { S: '843', H: '87654', D: '92', C: '763' }, calls: ['1S'] },
    { name: 'no three-card suit', entry: a, east: { S: '84', H: '87654', D: '92', C: '8763' }, calls: [], boundary: true },
    { name: 'four-card suit outranks three-card cheaper suit', entry: a, east: { S: '843', H: '8765', D: '9762', C: '93' }, calls: ['2D'] },
    { name: 'eight points minimum', entry: a, east: { S: 'KQ84', H: '842', D: 'K762', C: '93' }, calls: ['1S', '2D'] },
    { name: 'nine length eight HCP invitation and alternatives', entry: a, east: { S: 'KQ843', H: '84', D: 'K762', C: '93' }, calls: ['2S', '3D'], fit: ['2S', 4, 9] },
    { name: 'seven HCP nine length fallback', entry: a, east: { S: 'KQ8432', H: '84', D: 'Q76', C: '93' }, calls: ['1S'] },
    { name: 'eleven length invitation', entry: a, east: { S: 'AK843', H: '84', D: 'K762', C: '93' }, calls: ['2S', '3D'] },
    { name: 'twelve length boundary', entry: a, east: { S: 'AK843', H: '84', D: 'KJ62', C: '93' }, calls: [], boundary: true },
    { name: 'C other major guaranteed four, minor three', entry: cMajor, east: { S: 'KQ84', H: '84', D: 'KJ62', C: '932' }, calls: ['3S'], fit: ['3S', 4, 8] },
    { name: 'C minor opening no individual major guaranteed four', entry: cMinor, east: { S: 'KQ84', H: '84', D: 'KJ62', C: '932' }, calls: ['2D', '2S'] },
    { name: 'C minor opening five cards guarantees eight', entry: cMinor, east: { S: 'KQ843', H: '84', D: 'K762', C: '93' }, calls: ['3S'], fit: ['3S', 3, 8] },
    { name: 'D zero HCP three-level compulsory', entry: d, east: { S: '84', H: '8765', D: '9762', C: '932' }, calls: ['3D', '3H'] },
    { name: 'D eleven length points economical not jump', entry: d, east: { S: '84', H: 'AK843', D: 'K762', C: '93' }, calls: ['3D', '3H'] },
    { name: 'D twelve length boundary', entry: d, east: { S: '84', H: 'AK843', D: 'KJ62', C: '93' }, calls: [], boundary: true },
    { name: 'free advance six points with guaranteed fit', entry: free, east: { S: 'KJ84', H: '84', D: 'Q762', C: '932' }, calls: ['2S'], fit: ['2S', 4, 8] },
    { name: 'free five points Pass', entry: free, east: { S: 'KJ84', H: '84', D: 'J762', C: '932' }, calls: ['Pass'] },
    { name: 'free ten points', entry: free, east: { S: 'AQ84', H: '84', D: 'KJ62', C: '932' }, calls: ['2S'] },
    { name: 'free eleven points boundary', entry: free, east: { S: 'AK84', H: '84', D: 'KJ62', C: '932' }, calls: [], boundary: true },
    { name: 'free zero HCP Pass', entry: free, east: { S: '8765', H: '84', D: '9762', C: '932' }, calls: ['Pass'] },
    { name: 'free three-card no guarantee', entry: free, east: { S: 'KJ8', H: '84', D: 'Q762', C: '9632' }, calls: ['Pass'] },
    { name: 'fit displaced beyond two', entry: '1C Pass 1H Double 3H', east: { S: 'KJ84', H: '84', D: 'Q762', C: '932' }, calls: [], boundary: true },
    { name: 'D free Pass rather than compulsory three', entry: '1S Pass 2S Double 3S', east: { S: '84', H: '8765', D: '9762', C: '932' }, calls: ['Pass'] },
    { name: 'unsupported opener action', entry: '1C Pass 1H Double Redouble', east: { S: '8765', H: '84', D: '9762', C: '932' }, calls: [], boundary: true },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const system = defaultBiddingSystem;
    const board = makeBoard(test.east);
    const result = evaluateCurrentContextRules(board, auction, system);
    const supported = getApplicableCandidateCalls(result);
    check(JSON.stringify(supported.map((item) => item.call).sort()) === JSON.stringify([...test.calls].sort()),
      `${test.name}: expected ${test.calls.join(', ')}, got ${supported.map((item) => item.call).join(', ')}`);
    check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary') === (test.boundary === true), `${test.name}: boundary`);
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.east, true), auction, system)),
      `${test.name}: private earlier-hand invariance`);
    if (test.fit !== undefined) {
      const [call, partnerMinimum, combined] = test.fit;
      const fit = supported.find((item) => item.call === call)?.callEvidence?.requirements?.find((item) => item.kind === 'guaranteedFit');
      check(fit?.kind === 'guaranteedFit' && fit.partnerMinimum === partnerMinimum && fit.combinedMinimum === combined,
        `${test.name}: public guaranteed fit`);
    }
  }
  // An outstanding Double is compulsory but the resulting natural bid is not forcing.
  check(getOutstandingForce('N', a.split(' ') as Call[], defaultBiddingSystem)?.kind === 'oneRoundForce', 'outstanding Double');
  check(getOutstandingForce('N', free.split(' ') as Call[], defaultBiddingSystem) === null, 'displaced Double');
  for (const bid of ['1S', '2S'] as Call[]) check(getOutstandingForce('N', [...a.split(' ') as Call[], bid, 'Pass'],
    defaultBiddingSystem) === null, `${bid}: nonforcing advance`);
  const practice = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).filter((deal) =>
    deal.expectedAdvanceCalls?.some(({ ruleIds }) => ruleIds.some((id) => id.startsWith('advance-sandwich-takeout-'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) check(
      getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), system))
        .some((item) => item.call === call), `practice ${deal.description}: ${index} ${call}`);
  }
  console.log(`${failures} ***FAILURES***. Sandwich takeout advances: ${entries.length} public inventories, ` +
    `${cases.length} threshold hands, ${practice.length} complete practice setups, and force checks.`);
  return failures;
}


//// Responder's natural continuations after sandwich interference
function runSandwichResponderRebidTests (): number {
  let failures = 0;
  const check = (condition: boolean, label: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich responder: ${label}`); }
  };
  const a = '1C Pass 1H 1S 2H 2S';
  const quiet = '1C Pass 1H 1S 2H Pass';
  const diamonds = '1C Pass 1D 1S 2D Pass';
  const repeat = '1D Pass 1S Double Pass 2C';
  const delayed = '1H Pass 1NT Double 2D 2S';
  const d = '1H Pass 2H 2S Pass Pass';
  const system = defaultBiddingSystem;
  const publicCases: [string, Call, CallCategory[]][] = [
    [a, '3H', ['natural']], [a, '4H', []], [quiet, '3H', ['natural', 'invitational']],
    [quiet, '4H', ['natural', 'signoff']], [diamonds, '3D', ['natural', 'invitational']],
    [diamonds, '2NT', ['natural', 'invitational']], [repeat, '2S', ['natural']],
    [repeat, 'Pass', ['signoff']], ['1D Pass 1S Double Pass Pass', 'Pass', []],
    [delayed, '3H', ['natural']], ['1H Pass 1NT Double Pass Pass', '2H', []],
    [d, '3H', ['natural']], ['1H Pass 2H 2S 3H Pass', 'Pass', ['signoff']],
    ['1C Pass 1S 2D 3C 3D', '4C', []], ['1C Pass 1H 1S 2D 2S', 'Double', []],
    ['1C Pass 1H Double Redouble Pass', '2H', []],
  ];
  for (const [entry, call, categories] of publicCases) {
    for (const dont of [false, true]) {
      const agreements = { ...system, dont };
      const context = makeAuctionPublicContext('N', entry.split(' ') as Call[], agreements);
      const meaning = getCallPublicMeaning(call, context, agreements);
      check(categories.length === 0 ? meaning.status === 'unknown' : meaning.status === 'known' &&
        JSON.stringify([...meaning.categories].sort()) === JSON.stringify([...categories].sort()),
        `${entry} -> ${call}: public meaning`);
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (south: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => south[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !south[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich responder threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { S: { cards }, N: { cards: remaining.slice(0, 13) },
      E: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const fiveHearts = { S: '2', H: 'K8742', D: '6432', C: 'A92' };
  const fourHearts = { S: '82', H: 'K874', D: '6432', C: 'A92' };
  const goodSix = { S: 'KQJT87', H: '82', D: '643', C: '92' };
  const threeHearts = { S: '82', H: 'Q87', D: 'A643', C: 'KJ92' };
  const cases: { entry: string; south: Record<Suit, string>; yes: Call[]; no: Call[];
    settings?: Partial<BiddingSystem>; fit?: [Call, number, number]; boundary?: boolean }[] = [
    { entry: a, south: fiveHearts, yes: ['3H'], no: ['4H'], fit: ['3H', 4, 9] },
    { entry: a, south: fourHearts, yes: [], no: ['3H', '4H'], boundary: true },
    { entry: quiet, south: fiveHearts, yes: ['Pass'], no: ['3H', '4H'] },
    { entry: repeat, south: goodSix, yes: ['2S'], no: ['Pass', '3S'] },
    { entry: '1D Pass 1S Double Pass 3C', south: goodSix, yes: [], no: ['Pass', '3S'], boundary: true },
    { entry: '1D Pass 1S Double Pass Pass', south: goodSix, yes: [], no: ['Pass', '2S'], boundary: true },
    { entry: delayed, south: threeHearts, yes: ['3H'], no: ['4H'], fit: ['3H', 5, 8] },
    { entry: delayed, south: { S: '862', H: 'Q7', D: 'A643', C: 'KJ92' }, yes: [], no: ['3H'], boundary: true },
    { entry: d, south: fourHearts, yes: ['3H'], no: ['Pass'], fit: ['3H', 5, 9] },
    { entry: d, south: { S: '862', H: 'K87', D: '6432', C: 'A92' }, yes: ['Pass'], no: ['3H'] },
    { entry: '1H Pass 2H 2S 3H Pass', south: fourHearts, yes: ['Pass'], no: ['4H'] },
    { entry: '1S Pass 1NT Double 2C Pass', south: { S: 'Q2', H: 'J87', D: 'Q985', C: 'K842' },
      settings: { majorOneNtResponse: 'forcing' }, yes: ['Pass'], no: [] },
    { entry: '1C Pass 1S 2D 3C Pass', south: { S: 'K8642', H: 'A743', D: 'J3', C: '86' },
      yes: ['Pass'], no: ['4C'], fit: ['Pass', 6, 8] },
    { entry: '1C Pass 1S 2D 3C 3D', south: { S: 'K8642', H: 'A743', D: 'J3', C: '86' },
      yes: [], no: ['4C'], boundary: true },
    { entry: diamonds, south: { S: 'K82', H: 'Q87', D: 'AJ64', C: 'J92' }, yes: ['2NT', '3D'], no: ['3NT'] },
    { entry: diamonds, south: { S: '842', H: 'KQ7', D: 'AJ64', C: 'J92' }, yes: ['3D'], no: ['2NT', '3NT'] },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const agreements = { ...system, ...test.settings };
    const result = evaluateCurrentContextRules(makeBoard(test.south), auction, agreements);
    const candidates = getApplicableCandidateCalls(result);
    const calls = candidates.map((item) => item.call);
    check(test.yes.every((call) => calls.includes(call)) && test.no.every((call) => !calls.includes(call)),
      `${test.entry}: expected ${test.yes.join(', ')}; forbidden ${test.no.join(', ')}; actual ${calls.join(', ')}`);
    if (test.boundary === true) check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary'), `${test.entry}: scope boundary`);
    if (test.entry === diamonds) {
      // Unlike opener's shared pre-refinement filter, responder's stopper check must preserve
      // the evaluated NT candidate and its failed requirement for instructional feedback.
      const candidate = result.ruleDiagnostics.find(({ rule }) =>
        rule.id === 'responder-rebid-sandwich-diamond-invite-nt')
        ?.candidates.find(({ call }) => call === '2NT');
      const stopped = test.yes.includes('2NT');
      check(candidate !== undefined && candidate.ruleApplies === stopped &&
        candidate.callEvidence?.requirements?.some((requirement) =>
          requirement.kind === 'stopper' && requirement.suit === 'S' && requirement.passed === stopped) === true,
        `${test.entry}: retained NT candidate and stopper evidence`);
    }
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.south, true), auction, agreements)),
      `${test.entry}: private earlier-hand invariance`);
    if (test.fit !== undefined) {
      const [call, partnerMinimum, combined] = test.fit;
      const fit = candidates.find((item) => item.call === call)?.callEvidence?.requirements?.find((item) => item.kind === 'guaranteedFit');
      check(fit?.kind === 'guaranteedFit' && fit.partnerMinimum === partnerMinimum && fit.combinedMinimum === combined,
        `${test.entry}: guaranteed fit`);
    }
  }
  check(getOutstandingForce('N', '1C Pass 1H 1S 2D Pass'.split(' ') as Call[], system)?.kind === 'oneRoundForce', 'reverse remains forcing');
  check(getOutstandingForce('N', '1C Pass 1H 1S 2D 2S'.split(' ') as Call[], system) === null, 'reverse force interrupted');
  const gf = '1H Pass 2C 2S 3C Pass'.split(' ') as Call[];
  const gfSystem = { ...system, twoLevelNewSuitResponse: 'twoOverOne' as const };
  check(getOutstandingForce('N', gf, gfSystem, true)?.kind === 'gameForce', 'historical 2/1 game force');
  check(getCallPublicMeaning('Pass', makeAuctionPublicContext('N', gf, gfSystem), gfSystem).status === 'unknown', 'no game-force signoff below game');
  const practice = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).filter((deal) =>
    deal.expectedResponderRebidCalls?.some(({ ruleIds }) => ruleIds.some((id) => id.startsWith('responder-rebid-sandwich-'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const agreements = { ...system, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) check(
      getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), agreements))
        .some((item) => item.call === call), `practice ${deal.description}: ${index} ${call}`);
  }
  console.log(`${failures} ***FAILURES***. Sandwich responder rebids: ${publicCases.length} public meanings, ` +
    `${cases.length} threshold hands, ${practice.length} complete practice setups, and force checks.`);
  return failures;
}

/// An intervening call does not imply that the original 1NT response was forcing.
function runSandwichResponderSecondSuitGuidanceTests (): number {
  const { board } = makeRuleTestBoard({
    description: 'Natural second suit after sandwich intervention',
    practiceAuction: ['1S', 'Pass', '1NT', 'Double', '2C', 'Pass', 'Pass'],
    north: { S: 'AKJ84', H: 'Q65', D: 'A3', C: 'J63' },
    south: { S: 'Q2', H: 'J87', D: 'Q985', C: 'K842' },
  });
  const auction: Call[] = ['1S', 'Pass', '1NT', 'Double', '2C', 'Pass'];
  const cases: { auction: Call[]; board: Board; setting: BiddingSystem['majorOneNtResponse'] }[] = [
    { auction, board, setting: 'forcing' },
    { auction, board, setting: 'nonForcing' },
    { auction: ['Pass', 'Pass', ...auction], board: { ...board, dealer: 'S' }, setting: 'forcing' },
  ];
  let failures = 0;
  for (const test of cases) {
    const system = { ...defaultBiddingSystem, majorOneNtResponse: test.setting };
    const result = evaluateUserCall('Pass', test.board, test.auction, system);
    const rule = result.userCallMatchingRules.find(({ id }) =>
      id === 'responder-rebid-pass-second-suit-after-major-1nt');
    const facts = getHandFacts(test.board.deal.S);
    const lines = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, facts, test.auction.length);
    if (rule === undefined || !lines.some((line) => line.includes('four or more cards')) ||
        !lines.some((line) => line.includes('not obligated')) ||
        lines.some((line) => line.includes('original 1NT obligation') ||
          line.includes('released the original'))) {
      failures++;
      console.error(`FAIL natural second-suit guidance: ${test.auction.join(' ')}, ${test.setting}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Natural second-suit guidance after intervention: ${cases.length} cases.`);
  return failures;
}

/// Five diamonds are a permitted minimum rebid, even when a club raise also qualifies.
function runStandardDiamondRebidGuidanceTests (): number {
  const auction: Call[] = ['1D', 'Pass', '2C', 'Pass'];
  const { board } = makeRuleTestBoard({
    description: 'Standard minimum diamond rebid with an alternative club raise',
    practiceAuction: [...auction, '2D'],
    north: { S: 'A', H: 'KJ4', D: 'KJ972', C: 'T842' },
    south: { S: 'K72', H: 'Q83', D: 'A5', C: 'Q9653' },
  });
  const system = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const result = evaluateUserCall('2D', board, auction, system);
  const rule = result.userCallMatchingRules.find(({ id }) =>
    id === 'opener-rebid-repeat-diamonds-after-minor-standard-two-level-new-suit');
  const lines = rule === undefined ? [] :
    getMatchedCallExplanationLines(result, rule, getHandFacts(board.deal.N), auction.length);
  const failures = rule !== undefined && getApplicableCandidateCalls(result).some(({ call }) =>
    call === '3C') && lines.some((line) => line.includes('Five diamonds are also acceptable')) ? 0 : 1;
  if (failures !== 0) console.error('FAIL Standard diamond rebid guidance with alternative raise.');
  console.log(`${failures} ***FAILURES***. Standard five-card diamond rebid guidance.`);
  return failures;
}

/// The exceptional response must not lower ordinary length requirements or give opener
/// private knowledge of responder's short suit.
function runShortMinorResponseTests (): number {
  let failures = 0;
  let checks = 0;
  const check = (pass: boolean, message: string) => {
    checks++;
    if (!pass) {
      failures++;
      console.error(`FAIL short minor response: ${message}.`);
    }
  };
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const north = { S: 'K72', H: 'Q84', D: 'K5', C: 'A9762' };
  const strong = { S: 'A63', H: 'KJ7', D: 'AQ8', C: 'QJ54' };
  const cases = [
    { hand: strong, hcp: 17, yes: true },
    { hand: { ...strong, C: 'QT54' }, hcp: 16, yes: true },
    { hand: { ...strong, C: 'JT54' }, hcp: 15, yes: false },
    { hand: { ...strong, H: 'J97', C: 'QT54' }, hcp: 13, yes: false },
    { hand: { ...strong, H: 'T97', C: 'QT54' }, hcp: 12, yes: false },
    { hand: { ...strong, S: 'A653', C: 'QJ5' }, hcp: 17, yes: false },
    { hand: { ...strong, D: 'AQ83', C: 'QJ5' }, hcp: 17, yes: false },
    { hand: { ...strong, D: 'AQ', C: 'QJ854' }, hcp: 17, yes: false },
  ];
  const diamondId = 'respond-to-1c-w/-short-1d';
  const prefix: Call[] = ['1C', 'Pass'];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: 'Short diamond threshold',
      practiceAuction: [...prefix, '1D'], north, south: test.hand });
    check(getHandFacts(board.deal.S).hcp === test.hcp, `diamond fixture ${test.hcp} HCP`);
    for (const system of [standard, twoOverOne]) {
      const result = evaluateUserCall('1D', board, prefix, system);
      const matched = result.userCallMatchingRules.find(({ id }) => id === diamondId);
      check((matched !== undefined) === test.yes, `diamond fallback ${JSON.stringify(test.hand)}`);
      if (matched !== undefined) {
        check(getMinorResponseSupportLines(result, matched).some((line) =>
          line.includes('three diamonds') && line.includes('forcing')), 'positive fallback explanation');
        check(getMinorResponseFailureLines(result).length === 0, 'no contradictory four-card rejection');
      } else if (test.hand.D.length === 3 && test.hand.S.length < 4 && test.hcp >= 13) {
        check(getMinorResponseFailureLines(result).some((line) => line.includes('ordinary direct 3NT response')),
          'explain balanced hand in the ordinary NT range');
      }
      const publicMeaning = getCallPublicMeaning('1D', makeAuctionPublicContext('N', prefix, system), system);
      check(publicMeaning.status === 'known' && publicMeaning.categories.includes('forcing') &&
        !publicMeaning.categories.includes('gameForcing'), 'same public one-round force');
    }
  }
  const { board: unbalanced } = makeRuleTestBoard({ description: 'Unbalanced 13-HCP short minor',
    practiceAuction: [...prefix, '1D'], north: { S: 'K72', H: 'J76', D: 'Q5', C: 'AKT76' }, south: { S: '84', H: 'AQ', D: 'A83', C: 'QJ5432' } });
  check(evaluateUserCall('1D', unbalanced, prefix, standard).userCallMatchingRules.some(({ id }) =>
    id === diamondId), 'unbalanced 13-HCP fallback');
  const { board: passed } = makeRuleTestBoard({ description: 'Previously passed short minor responder',
    practiceAuction: ['Pass', 'Pass', '1C', 'Pass', '1D'], north: strong, south: north });
  check(!evaluateUserCall('1D', passed, ['Pass', 'Pass', '1C', 'Pass'], standard)
    .userCallMatchingRules.some(({ id }) => id === diamondId), 'passed-hand isolation');
  const { board: original } = makeRuleTestBoard({ description: 'Strong short diamond responder',
    practiceAuction: [...prefix, '1D'], north, south: strong });
  check(!evaluateUserCall('1D', original, ['1C', 'Double'], standard)
    .userCallMatchingRules.some(({ id }) => id === diamondId), 'direct competition isolation');
  const { board: otherPartner } = makeRuleTestBoard({ description: 'Hidden opener strength changes',
    practiceAuction: [...prefix, '1D'], north: { ...north, S: '972' }, south: strong });
  const ids = (board: Board) => getApplicableCandidateCalls(evaluateUserCall('1D', board, prefix, standard))
    .map(({ call, rule }) => [call, rule.id]);
  check(JSON.stringify(ids(original)) === JSON.stringify(ids(otherPartner)), 'hidden hand invariance');

  const clubPrefix: Call[] = ['1D', 'Pass'];
  const clubNorth = { S: 'K72', H: 'Q84', D: 'KJ95', C: 'A76' };
  const clubSouth = { S: 'A63', H: 'KJ7', D: 'AQ82', C: 'Q54' };
  const clubCases = [
    { hand: clubSouth, yes: true },
    { hand: { ...clubSouth, C: 'J54' }, yes: false },
    { hand: { ...clubSouth, S: 'A653', D: 'AQ8' }, yes: false },
    { hand: { ...clubSouth, D: 'AQ8', C: 'QT54' }, yes: false },
    { hand: { ...clubSouth, D: 'AQ832', C: 'Q4' }, yes: false },
  ];
  for (const test of clubCases) {
    const { board } = makeRuleTestBoard({ description: 'Short club threshold',
      practiceAuction: [...clubPrefix, '2C'], north: clubNorth, south: test.hand });
    for (const system of [standard, twoOverOne]) {
      const id = system.twoLevelNewSuitResponse === 'standard' ?
        'respond-to-1d-w/-short-2c-standard' : 'respond-to-1d-w/-short-2c-two-over-one';
      const result = evaluateUserCall('2C', board, clubPrefix, system);
      check(result.userCallMatchingRules.some((rule) => rule.id === id) === test.yes,
        `club fallback ${JSON.stringify(test.hand)}`);
      if (test.yes) check(getMinorResponseFailureLines(result).length === 0, 'no contradictory club rejection');
      const meaning = getCallPublicMeaning('2C', makeAuctionPublicContext('N', clubPrefix, system), system);
      check(meaning.status === 'known' && meaning.categories.includes(
        system.twoLevelNewSuitResponse === 'standard' ? 'forcing' : 'gameForcing'), 'club public force');
    }
  }
  const { board: raiseDiamond } = makeRuleTestBoard({ description: 'Normal opener support of short diamonds',
    practiceAuction: ['1C', 'Pass', '1D', 'Pass', '2D'],
    north: { S: 'K7', H: 'Q8', D: 'KJ95', C: 'A9762' }, south: { S: 'A63', H: 'KJ7', D: 'AQ8', C: 'QT54' } });
  const raise = evaluateUserCall('2D', raiseDiamond, ['1C', 'Pass', '1D', 'Pass'], standard);
  const rule = raise.userCallMatchingRules.find(({ id }) => id === 'opener-rebid-simple-raise-after-minor-one-level-new-suit');
  check(rule !== undefined && getOpenerOneLevelNewSuitRebidLines(raise, rule).some((line) =>
    line.includes('may have bid with a three-card diamond suit')), 'normal four-card support and accurate wording');
  const { board: raiseClub } = makeRuleTestBoard({ description: 'Normal opener support of short clubs',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '3C'], north: { S: 'K72', H: 'Q8', D: 'KJ95', C: 'A976' }, south: clubSouth });
  for (const system of [standard, twoOverOne]) {
    const result = evaluateUserCall('3C', raiseClub, ['1D', 'Pass', '2C', 'Pass'], system);
    const rule = result.userCallMatchingRules.find(({ id }) => id === (system.twoLevelNewSuitResponse === 'standard' ?
      'opener-rebid-simple-raise-after-minor-standard-two-level-new-suit' :
      'opener-rebid-simple-raise-after-minor-two-over-one-new-suit'));
    check(rule !== undefined && getOpenerTwoLevelNewSuitRebidLines(result, rule).some((line) =>
      line.includes('may have bid with a three-card club suit')), 'normal club support and accurate wording');
  }
  console.log(`${failures} ***FAILURES***. Short minor responses: ${checks} checks.\n`);
  return failures;
}

/// Strong support without a natural starting bid requires judgment, not an automatic ace ask.
/// Quiet minor continuations must use only public suit promises and responder's actual hand.
function runExceptionalStrongSupportTests (): number {
  let failures = 0;
  let checks = 0;
  const check = (pass: boolean, message: string) => {
    checks++;
    if (!pass) {
      failures++;
      console.error(`FAIL exceptional strong support: ${message}.`);
    }
  };
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const,
    majorGameForceWithSupport: 'newSuitThenRaise' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const minorNorth = { S: 'K72', H: 'Q84', D: 'KQ5', C: 'Q982' };
  const majorNorth = { S: 'K9872', H: 'A83', D: 'K95', C: 'Q4' };
  const boundaryCases = [
    { opening: '1C' as Call, north: minorNorth, south: { S: 'A63', H: 'KJ7', D: 'A8', C: 'KJ654' }, family: 'minor' },
    { opening: '1C' as Call, north: minorNorth, south: { S: 'AQ3', H: 'KJ7', D: 'A8', C: 'AKJ65' }, family: 'minor' },
    { opening: '1D' as Call, north: { S: 'K72', H: 'Q84', D: 'Q982', C: 'KQ5' },
      south: { S: 'A63', H: 'KJ7', D: 'KJ654', C: 'A8' }, family: 'minor' },
    { opening: '1S' as Call, north: majorNorth, south: { S: 'AQJ65', H: 'KJ74', D: 'Q2', C: '73' }, family: 'major' },
    { opening: '1S' as Call, north: majorNorth, south: { S: 'AQJT6', H: 'KQJ7', D: 'A2', C: 'K3' }, family: 'major' },
  ];
  for (const test of boundaryCases) {
    const auction: Call[] = [test.opening, 'Pass'];
    const { board } = makeRuleTestBoard({ description: 'Exceptional strong support',
      practiceAuction: auction, north: test.north, south: test.south });
    for (const system of [standard, twoOverOne]) {
      const status = getBiddingTurnStatus(board, auction, system);
      const id = `respond-to-${test.family}-boundary-exceptional-strong-support`;
      check(status.kind === 'scopeBoundary' && status.rule.id === id, `boundary ${test.opening}/${getHandFacts(board.deal.S).hcp}`);
      const result = evaluateUserCall('4NT', board, auction, system);
      check(getApplicableCandidateCalls(result).length === 0, 'no automatic Blackwood or other signoff');
      const meaning = getCallPublicMeaning('4NT', makeAuctionPublicContext('N', auction, system), system);
      check(meaning.status === 'known' && meaning.categories.includes('conventional') &&
        meaning.categories.includes('forcing'), 'Blackwood public meaning unchanged');
      const entered: Call = test.family === 'minor' ? (test.opening === '1C' ? '5C' : '5D') : '4S';
      const lines = getBidExplanationLines({ title: 'Review', call: entered, status,
        result: evaluateUserCall(entered, board, auction, system), handFacts: getHandFacts(board.deal.S),
        auctionLength: auction.length, previewLines: [], seatLabel: 'S', recordedUnjudged: false });
      check(lines.some((line) => line.includes('slam')) &&
        lines.some((line) => line.includes(test.family === 'minor' ? 'fewer than three' : 'Jacoby 2NT')),
        'boundary delivers instructional reasons');
      if (test.family === 'major') {
        const jacoby = { ...system, majorGameForceWithSupport: 'jacoby2NT' as const };
        const supported = evaluateUserCall('2NT', board, auction, jacoby);
        check(supported.userCallMatchingRules.some(({ id }) => id === 'respond-to-major-w/-support-jacoby-2nt-agreement') &&
          getBiddingTurnStatus(board, auction, jacoby).kind === 'supported', 'Jacoby remains available by agreement');
      }
    }
  }
  const { board: natural } = makeRuleTestBoard({ description: 'Strong hand with natural side suit',
    practiceAuction: ['1C', 'Pass', '1H'], north: minorNorth, south: { S: 'AQ3', H: 'KJ76', D: 'A8', C: 'AKJ6' } });
  check(evaluateUserCall('4NT', natural, ['1C', 'Pass'], standard).userCallMatchingRules.some(({ id }) =>
    id === 'respond-to-minor-w/-4nt-blackwood'), 'unrelated Blackwood qualification unchanged');
  const cases = [
    { auction: ['1C', 'Pass', '1D', 'Pass', '2C', 'Pass'] as Call[],
      north: { S: 'K72', H: 'Q8', D: 'K5', C: 'AJ9762' }, south: { S: 'A63', H: 'KJ7', D: 'AQ82', C: 'Q54' }, id: 'responder-rebid-3nt-after-minor-one-level-repeat' },
    { auction: ['1D', 'Pass', '2C', 'Pass', '2D', 'Pass'] as Call[],
      north: { S: 'K72', H: 'Q8', D: 'KJ965', C: 'A76' }, south: { S: 'A63', H: 'KJ7', D: 'AQ8', C: 'QT54' }, id: 'responder-rebid-standard-two-level-game-3nt-after-diamond-repeat' },
    { auction: ['1D', 'Pass', '2C', 'Pass', '3C', 'Pass'] as Call[],
      north: { S: 'K72', H: 'Q8', D: 'KJ95', C: 'A976' }, south: { S: 'A63', H: 'KJ7', D: 'AQ82', C: 'Q54' }, id: 'responder-rebid-standard-two-level-game-3nt-after-club-raise' },
  ];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: 'Natural minor-response notrump game',
      practiceAuction: [...test.auction, '3NT'], north: test.north, south: test.south });
    const result = evaluateUserCall('3NT', board, test.auction, standard);
    const rule = result.userCallMatchingRules.find(({ id }) => id === test.id);
    check(rule !== undefined && getNaturalResponderRebidLines(result, rule, getHandFacts(board.deal.S))
      .some((line) => line.includes('stoppers in both unbid majors')), `3NT and evidence ${test.id}`);
    const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', test.auction, standard), standard);
    check(meaning.status === 'known' && meaning.categories.includes('natural') &&
      meaning.categories.includes('signoff'), 'public natural game signoff');
    // Remove responder's heart stopper, while retaining ordinary game values.
    const { board: unstopped } = makeRuleTestBoard({ description: 'Missing major stopper',
      practiceAuction: [...test.auction, '3NT'], north: test.north,
      south: { ...test.south, H: 'JT7', S: 'AQ3' } });
    check(!evaluateUserCall('3NT', unstopped, test.auction, standard).userCallMatchingRules.some(({ id }) =>
      id === test.id), 'missing outside stopper disqualifies the selected 3NT');
    if (test.auction[0] === '1D') check(!evaluateUserCall('3NT', board, test.auction, twoOverOne)
      .userCallMatchingRules.some(({ id }) => id === test.id), 'Standard NT rule does not cross agreements');
  }
  const diamondPrefix: Call[] = ['1D', 'Pass', '2C', 'Pass', '2D', 'Pass'];
  const diamondId = 'responder-rebid-two-over-one-raise-opening-diamonds';
  const diamondNorth = { S: 'K73', H: 'KQ5', D: 'AQT95', C: '83' };
  const diamondSouth = { S: 'AQ', H: '87', D: 'KJ87', C: 'AQJ76' };
  for (const south of [diamondSouth, { ...diamondSouth, D: 'KJ8', C: 'AQJ976' },
      { ...diamondSouth, D: 'KJ', C: 'AQJT976' }]) {
    const { board } = makeRuleTestBoard({ description: 'Guaranteed fit for delayed diamond raise',
      practiceAuction: [...diamondPrefix, '3D'], north: diamondNorth, south });
    const result = evaluateUserCall('3D', board, diamondPrefix, twoOverOne);
    const matched = result.userCallMatchingRules.find(({ id }) => id === diamondId);
    check((matched !== undefined) === (south.D.length >= 3), `diamond fit with ${south.D.length} cards`);
    const fit = result.ruleDiagnostics.flatMap((item) => item.candidates).find((item) =>
      item.rule.id === diamondId && item.call === '3D')?.callEvidence?.requirements?.find((item) => item.kind === 'guaranteedFit');
    check(fit?.kind === 'guaranteedFit' && fit.partnerMinimum === 5 &&
      fit.combinedMinimum === 5 + south.D.length && fit.passed === (south.D.length >= 3),
      'structured public fit evidence');
    check(!evaluateUserCall('3D', board, diamondPrefix, standard).userCallMatchingRules.some(({ id }) => id === diamondId),
      'no game-forcing raise under Standard');
    if (matched !== undefined) check(getNaturalResponderRebidLines(result, matched, getHandFacts(board.deal.S))
      .some((line) => line.includes('existing game force')), 'forcing raise explanation');
  }
  const publicMeaning = getCallPublicMeaning('3D', makeAuctionPublicContext('N', diamondPrefix, twoOverOne), twoOverOne);
  check(publicMeaning.status === 'known' && publicMeaning.categories.includes('gameForcing'), 'public forcing diamond raise');
  check(getOutstandingForce('N', [...diamondPrefix, '3D', 'Pass'], twoOverOne)?.kind === 'gameForce',
    'game force remains outstanding');
  console.log(`${failures} ***FAILURES***. Exceptional strong support: ${checks} checks.\n`);
  return failures;
}

/// Exceptional competitive NT does not weaken normal suit or negative-Double lengths.
/// Verify selected negative-Double continuations and preserve the earlier game force
/// when the economical diamond raise is still available after sandwich interference.
function runCompetitiveStrongResponderTests (): number {
  let failures = 0;
  let checks = 0;
  const check = (pass: boolean, message: string) => {
    checks++;
    if (!pass) {
      failures++;
      console.error(`FAIL competitive strong responder: ${message}.`);
    }
  };
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const prefix: Call[] = ['1H', '1S'];
  const north = { S: '8', H: 'AKJ95', D: 'Q83', C: 'K762' };
  const south = { S: 'AQJ3', H: '62', D: 'AK74', C: 'Q85' };
  const exceptionalId = 'respond-over-suit-exceptional-16hcp-3nt';
  const ordinaryId = 'respond-over-suit-natural-notrump';
  const cases = [
    { hand: south, hcp: 16, exceptional: true, ordinary: false, alternative: null },
    { hand: { ...south, S: 'AQT3' }, hcp: 15, exceptional: false, ordinary: true, alternative: null },
    { hand: { ...south, C: 'QJ5' }, hcp: 17, exceptional: false, ordinary: false, alternative: null },
    { hand: { S: 'T943', H: 'Q2', D: 'AK74', C: 'AQJ' }, hcp: 16, exceptional: false, ordinary: false, alternative: null },
    { hand: { S: 'AQ3', H: '62', D: 'AK74', C: 'QJ85' }, hcp: 16, exceptional: false, ordinary: false, alternative: 'Double' },
    { hand: { S: 'AQ3', H: '62', D: 'AKJ74', C: 'Q85' }, hcp: 16, exceptional: false, ordinary: false, alternative: '2D' },
    { hand: { S: 'AQJ3', H: 'Q62', D: 'AK7', C: '853' }, hcp: 16, exceptional: false, ordinary: false, alternative: '2S' },
  ];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: 'Competitive NT threshold',
      practiceAuction: [...prefix, '3NT'], north, south: test.hand });
    check(getHandFacts(board.deal.S).hcp === test.hcp, `fixture strength ${test.hcp}`);
    for (const system of [standard, twoOverOne]) {
      const result = evaluateUserCall('3NT', board, prefix, system);
      const exceptional = result.userCallMatchingRules.find(({ id }) => id === exceptionalId);
      check((exceptional !== undefined) === test.exceptional, `exceptional 3NT ${JSON.stringify(test.hand)}`);
      check(result.userCallMatchingRules.some(({ id }) => id === ordinaryId) === test.ordinary, 'ordinary range unchanged');
      const candidates = getApplicableCandidateCalls(result);
      if (test.alternative !== null) check(candidates.some(({ call }) => call === test.alternative), 'retain forcing alternative');
      if (test.exceptional) {
        check(exceptional !== undefined && getCompetitiveResponseLines(result, exceptional).some((line) =>
          line.includes('ordinary direct 3NT shows 13–15 HCP') && line.includes('does not rule out slam')),
          'distinct exceptional success explanation');
        check(!candidates.some(({ call }) => call === 'Double' || call === '2D' || call === '2C'),
          'ordinary 4–3 negative Double and four-card competitive new suits remain unavailable');
      }
      if (!test.exceptional && !test.ordinary && test.alternative === null) {
        const status = getBiddingTurnStatus(board, prefix, system);
        check(status.kind === 'scopeBoundary' && status.rule.id === 'respond-over-suit-boundary-strong-hand',
          'strong judgment boundary');
        if (test.hcp === 16) check(getCompetitiveResponseFailureLines(result).some((line) =>
          line.includes('exceptional 16-HCP') && line.includes('lacks one')), 'specific missing-stopper feedback');
      }
      const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', prefix, system), system);
      check(meaning.status === 'known' && meaning.categories.includes('natural'), 'public NT meaning unchanged');
    }
  }
  const { board: jump } = makeRuleTestBoard({ description: 'Same strong hand after a jump overcall',
    practiceAuction: ['1H', '2S', '3NT'], north, south });
  const jumpStatus = getBiddingTurnStatus(jump, ['1H', '2S'], standard);
  check(jumpStatus.kind === 'scopeBoundary' && jumpStatus.rule.id === 'respond-over-jump-boundary-strong-hand',
    'jump overcall receives judgment rather than the exception');

  const continuationId = 'responder-rebid-game-3nt-after-negative-double';
  const ntPrefix: Call[] = ['1D', '1S', 'Double', 'Pass', '1NT', 'Pass'];
  const minorPrefix: Call[] = ['1H', '1S', 'Double', 'Pass', '2D', 'Pass'];
  const ntNorth = { S: 'K72', H: 'Q8', D: 'KJ95', C: 'A976' };
  const ntSouth = { S: 'A63', H: 'KJ74', D: 'AQ8', C: 'Q54' };
  const minorNorth = { S: 'K7', H: 'AKJ95', D: 'QJ95', C: '82' };
  const minorSouth = { S: 'A63', H: '62', D: 'AK84', C: 'KQT7' };
  for (const test of [
    { auction: ntPrefix, north: ntNorth, south: ntSouth, yes: true },
    { auction: ntPrefix, north: ntNorth, south: { ...ntSouth, C: 'KJ4' }, yes: true },
    { auction: ntPrefix, north: ntNorth, south: { ...ntSouth, C: 'KQJ' }, yes: false },
    { auction: minorPrefix, north: minorNorth, south: minorSouth, yes: true },
    { auction: minorPrefix, north: minorNorth, south: { ...minorSouth, S: 'T63', C: 'KQJ7' }, yes: false },
  ]) {
    const { board } = makeRuleTestBoard({ description: 'Selected negative Double continuation',
      practiceAuction: [...test.auction, '3NT'], north: test.north, south: test.south });
    for (const system of [standard, twoOverOne]) {
      check(getNextBiddingRuleStage(board.dealer, test.auction, system) === 'responderRebid', 'reviewed second turn');
      const result = evaluateUserCall('3NT', board, test.auction, system);
      const matched = result.userCallMatchingRules.find(({ id }) => id === continuationId);
      check((matched !== undefined) === test.yes, `natural game placement ${test.auction.join(' ')} ${JSON.stringify(test.south)}`);
      check(result.ruleDiagnostics.every(({ rule }) => rule.auctionContext?.interference === 'suitOvercall'),
        'no quiet responder-rebid rules leak into direct competition');
      if (matched !== undefined) check(getNaturalResponderRebidLines(result, matched, getHandFacts(board.deal.S)).some((line) =>
        line.includes(test.auction[4] === '1NT' ? 'combined HCP' : 'outside stoppers')), 'continuation explanation');
      else check(getBiddingTurnStatus(board, test.auction, system).kind === 'scopeBoundary', 'unresolved continuation boundary');
      const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', test.auction, system), system);
      check(meaning.status === 'known' && meaning.categories.includes('natural') && meaning.categories.includes('signoff'),
        'public game signoff');
    }
  }
  check(getNextBiddingRuleStage('N', ['1H', '1S', 'Double', '2S', '3D', 'Pass'], standard) === null,
    'no wider direct second-turn stage with advancer action');
  check(getNextBiddingRuleStage('N', ['1H', '1S', 'Double', 'Pass', '3D', 'Pass'], standard) === null,
    'no automatic game after a stronger jump rebid');
  check(getCallPublicMeaning('1NT', makeAuctionPublicContext('N', ntPrefix.slice(0, 4), standard), standard)
    .categories.includes('natural'), 'opener minimum NT is publicly natural');

  const diamondNorth = { S: 'K73', H: 'KQ5', D: 'AQT95', C: '83' };
  const diamondSouth = { S: 'AQ', H: '87', D: 'KJ87', C: 'AQJ76' };
  const quiet: Call[] = ['1D', 'Pass', '2C', 'Pass', '2D', 'Pass'];
  const sandwich: Call[] = ['1D', 'Pass', '2C', 'Double', '2D', 'Pass'];
  const { board: diamonds } = makeRuleTestBoard({ description: 'Unchanged forcing diamond raise',
    practiceAuction: [...quiet, '3D'], north: diamondNorth, south: diamondSouth });
  const diamondId = 'responder-rebid-two-over-one-raise-opening-diamonds';
  for (const auction of [quiet, sandwich]) {
    const result = evaluateUserCall('3D', diamonds, auction, twoOverOne);
    check(result.userCallMatchingRules.some(({ id }) => id === diamondId), 'same economical 2/1 diamond raise');
    check(!evaluateUserCall('3D', diamonds, auction, standard).userCallMatchingRules.some(({ id }) => id === diamondId),
      'no forcing Standard raise');
    check(getCallPublicMeaning('3D', makeAuctionPublicContext('N', auction, twoOverOne), twoOverOne)
      .categories.includes('gameForcing'), 'public game force retained');
    check(getOutstandingForce('N', [...auction, '3D', 'Pass'], twoOverOne)?.kind === 'gameForce',
      'outstanding game force retained');
  }
  check(!evaluateUserCall('3D', diamonds, ['1D', 'Pass', '2C', 'Double', '2D', '3D'], twoOverOne)
    .userCallMatchingRules.some(({ id }) => id === diamondId), 'no displaced diamond raise');

  const shortNorth = { S: 'K72', H: 'Q8', D: 'KJ95', C: 'A976' };
  for (const shortSouth of [{ S: 'A63', H: 'KJ7', D: 'AQ82', C: 'Q54' },
      { S: 'A63', H: 'KJ7', D: 'AQ8', C: 'QT54' }]) {
    const { board } = makeRuleTestBoard({ description: 'Short minor and subsequent interference',
      practiceAuction: ['1D', 'Pass', '2C', '2H', '3C'], north: shortNorth, south: shortSouth });
    for (const system of [standard, twoOverOne]) {
      check(evaluateUserCall('2C', board, ['1D', 'Pass'], system).userCallMatchingRules.length > 0,
        'quiet short or ordinary minor response qualifies');
      check(!evaluateUserCall('2C', board, ['1D', '1S'], system).userCallMatchingRules.some(({ id }) =>
        id === 'respond-over-suit-new-suit-two-level'), 'direct competitive club response still requires five');
      const response = getCallPublicMeaning('2C', makeAuctionPublicContext('N', ['1D', 'Pass'], system), system);
      check(response.status === 'known' && response.categories.includes(system.twoLevelNewSuitResponse === 'standard' ?
        'forcing' : 'gameForcing'), 'short and ordinary response have identical public meaning');
      check(evaluateUserCall('3C', board, ['1D', 'Pass', '2C', '2H'], system).userCallMatchingRules.some(({ id }) =>
        id === (system.twoLevelNewSuitResponse === 'standard' ? 'opener-rebid-simple-raise-after-minor-standard-two-level-new-suit' :
          'opener-rebid-simple-raise-after-minor-two-over-one-new-suit')), 'normal four-card opener support after intervention');
    }
  }
  console.log(`${failures} ***FAILURES***. Competitive strong responder: ${checks} checks.\n`);
  return failures;
}

/// Protect normal club length, strength, support and public forcing distinctions after 1D–2C.
function runNaturalTwoClubResponseTests (): number {
  let failures = 0;
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const north = { S: 'J875', H: 'KJ9', D: 'KQJ7', C: 'QJ' };
  const south = { S: 'T63', H: 'AQ7', D: 'AT6', C: 'AK83' };
  const cases = [
    { hand: { ...south, D: 'AT63', C: 'AK8' }, hcp: 17, standard: false, twoOverOne: false },
    { hand: { ...south, H: 'Q87', C: 'A483' }, hcp: 10, standard: false, twoOverOne: false },
    { hand: { ...south, H: '875' }, hcp: 11, standard: true, twoOverOne: false },
    { hand: { ...south, H: 'A87', C: 'A483' }, hcp: 12, standard: true, twoOverOne: false },
    { hand: { ...south, H: 'Q87' }, hcp: 13, standard: true, twoOverOne: true },
    { hand: south, hcp: 17, standard: true, twoOverOne: true },
    { hand: { ...south, S: 'T6', C: 'AK863' }, hcp: 17, standard: true, twoOverOne: true },
  ];
  for (const test of cases) {
    const auction: Call[] = ['1D', 'Pass'];
    const { board } = makeRuleTestBoard({ description: 'Natural two-club response threshold',
      practiceAuction: [...auction, '2C'], north, south: test.hand });
    for (const [system, expected, id] of [
      [standard, test.standard, 'respond-to-1d-w/-2c-standard'],
      [twoOverOne, test.twoOverOne, 'respond-to-1d-w/-2c-two-over-one'],
    ] as const) {
      const result = evaluateUserCall('2C', board, auction, system);
      if (getHandFacts(board.deal.S).hcp !== test.hcp ||
          result.userCallMatchingRules.some((rule) => rule.id === id) !== expected) {
        failures++;
        console.error(`FAIL ordinary 2C threshold: ${test.hcp} HCP, ${test.hand.C.length} clubs, ${system.twoLevelNewSuitResponse}.`);
      }
    }
  }
  const prefix: Call[] = ['1D', 'Pass', '2C', 'Pass'];
  const { board: fifteen } = makeRuleTestBoard({ description: 'Balanced 15-HCP diamond opener',
    practiceAuction: [...prefix, '2NT'],
    north: { S: 'AQ7', H: 'KJ9', D: 'AT86', C: 'J95' },
    south: { S: 'KT6', H: 'AQ7', D: 'K32', C: 'AK83' } });
  const alternate = { ...standard, oneNtOpening: '16-18' as const };
  if (evaluateUserCall('2NT', fifteen, prefix, standard).userCallMatchingRules.length !== 0 ||
      !evaluateUserCall('2NT', fifteen, prefix, alternate).userCallMatchingRules.some((rule) =>
        rule.id === 'opener-rebid-2nt-after-minor-standard-two-level-new-suit')) {
    failures++;
    console.error('FAIL agreement-dependent Standard minimum 2NT.');
  }
  const { board: strong } = makeRuleTestBoard({ description: 'Strong unbalanced diamond opener without club fit',
    practiceAuction: [...prefix, '5C'],
    north: { S: 'AQ4', H: '4', D: 'AKJ972', C: 'K82' },
    south: { S: 'K72', H: 'Q83', D: 'Q5', C: 'AJ653' } });
  const result = evaluateUserCall('5C', strong, prefix, standard);
  if (getApplicableCandidateCalls(result).length !== 0 ||
      !result.applicableRules.some((rule) =>
        rule.id === 'opener-rebid-boundary-exceptional-strong-after-minor-standard-two-level-new-suit')) {
    failures++;
    console.error('FAIL exceptional strong Standard diamond opener boundary.');
  }
  const support = result.ruleDiagnostics.find((item) =>
    item.rule.id === 'opener-rebid-game-raise-after-minor-standard-two-level-new-suit')
    ?.candidates.find((item) => item.call === '5C')?.callEvidence?.requirements
    ?.find((item) => item.kind === 'partnerSupport');
  if (support?.kind !== 'partnerSupport' || support.actual !== 3 || support.min !== 4 || support.passed) {
    failures++;
    console.error('FAIL structured insufficient club support evidence.');
  }
  console.log(`${failures} ***FAILURES***. Natural 1D–2C response and opener rebids.\n`);
  return failures;
}

/// Explain hand requirements only for calls that represent the treatment in this auction.
function runAuctionAppropriateFailureExplanationTests (): number {
  const cases: { deal: RuleTestDeal; intended: Call | null; unrelated: Call; requirement: string }[] = [
    { deal: {
      description: 'Opening-major game',
      practiceAuction: ['1H', '2D', '3C', '3D', '4H'],
      north: { S: 'Q83', H: 'A8754', D: 'AQ', C: '952' },
      south: { S: 'J52', H: 'KT', D: '2', C: 'AKQT873' },
      east: { S: 'AK64', H: '2', D: 'KJT987', C: '64' },
      west: { S: 'T97', H: 'QJ963', D: '6543', C: 'J' },
    }, intended: '4H', unrelated: '4S',
      requirement: "in the original major requires at least six hearts" },
    { deal: {
      description: 'Preemptive major game',
      practiceAuction: ['1H', '2S', 'Pass', '4S'],
      north: { S: '872', H: 'AKT96', D: 'AQ3', C: '54' },
      south: { S: 'T43', H: '8', D: 'T52', C: 'AKJ863' },
      east: { S: 'AQJ965', H: '43', D: '84', C: 'T97' },
      west: { S: 'K', H: 'QJ752', D: 'KJ976', C: 'Q2' },
    }, intended: '4S', unrelated: '4H',
      requirement: "requires at least 4 trumps in partner's preemptive suit" },
    { deal: {
      description: 'Agreed minor game',
      practiceAuction: ['1D', '1S', '2D', '3D', '3NT'],
      north: { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' },
      south: { S: '43', H: '985', D: '96532', C: 'AQ2' },
      east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
      west: { S: 'T95', H: 'KQJT', D: 'KT', C: 'JT75' },
    }, intended: '3NT', unrelated: '4H',
      requirement: "requires at least 19 support points" },
    { deal: {
      description: 'Weak-two takeout game',
      practiceAuction: ['2H', 'Double', 'Pass', '4S'],
      north: { S: '842', H: 'KQJ987', D: '73', C: 'KT' },
      south: { S: 'T53', H: 'AT', D: 'JT54', C: 'A975' },
      east: { S: 'AQJ6', H: '2', D: 'AK86', C: 'J863' },
      west: { S: 'K97', H: '6543', D: 'Q92', C: 'Q42' },
    }, intended: '4S', unrelated: '4H',
      requirement: "game after partner's Double requires at least five" },
    { deal: {
      description: 'Natural 1NT major raise',
      practiceAuction: ['1NT', '2C', '2H', 'Pass', '3H'],
      north: { S: 'AKQJ', H: 'T9', D: 'JT9', C: 'A854' },
      south: { S: '632', H: 'KQ642', D: 'K76', C: '32' },
      east: { S: '84', H: '73', D: 'A52', C: 'KQJT96' },
    }, intended: '3H', unrelated: '3S',
      requirement: "Raising responder's hearts requires at least three-card support" },
    { deal: {
      description: 'Natural 1NT minor response',
      practiceAuction: ['1NT', '2S', '3D', 'Pass', '4H'],
      north: { S: 'K75', H: 'AKQ7', D: 'J9', C: 'Q843' },
      south: { S: '82', H: 'J986', D: 'AKQ63', C: '72' },
      east: { S: 'AQJT96', H: 'T3', D: '752', C: '96' },
    }, intended: null, unrelated: '4H',
      requirement: "requires at least three-card support" },
  ];
  let failures = 0;
  let checks = 0;
  const system = defaultBiddingSystem;
  for (const test of cases) {
    const { board } = makeRuleTestBoard(test.deal);
    const auction = test.deal.practiceAuction.slice(0, -1);
    const seat = getNextSeat(board.dealer, auction);
    const handFacts = getHandFacts(board.deal[seat]);
    const status = getBiddingTurnStatus(board, auction, system);
    for (const call of [test.unrelated, test.intended]) {
      if (call === null) continue;
      checks++;
      const result = evaluateUserCall(call, board, auction, system);
      const lines = getBidExplanationLines({
        title: 'Review', call, status, result, handFacts, auctionLength: auction.length,
        previewLines: [], seatLabel: seat, recordedUnjudged: false,
      });
      const hasRequirement = lines.some((line) => line.includes(test.requirement));
      if (result.userCallMatchingRules.length !== 0 || hasRequirement !== (call === test.intended)) {
        failures++;
        console.error(`FAIL auction-appropriate feedback: ${test.deal.description}, ${call}.`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Auction-appropriate failure explanations: ${checks} calls.`);
  return failures;
}

//// Natural sandwich suit and takeout Double -- overcaller rebids

/// Exercise public meanings independently of private strength, exact competitive cutoffs,
/// and the complete authored auctions. Synthetic threshold hands need not justify earlier calls.
function runSandwichOvercallerRebidTests (): number {
  let failures = 0;
  const check = (condition: boolean, label: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich overcaller rebid: ${label}`); }
  };
  const system = defaultBiddingSystem;
  const compete = '1C Pass 1H 1S 2H 2S 3H';
  const quiet = '1C Pass 1H 1S Pass 2S Pass';
  const newSuit = '1H Pass 1S 2C Pass 2D Pass';
  const minimum = '1D Pass 1S Double Pass 2C Pass';
  const invitation = '1D Pass 1S Double Pass 3C Pass';
  const free = '1H Pass 1NT Double 2D 2S Pass';
  const costlyMinimum = '1S Pass 2S Double Pass 3H Pass';
  const defend = '1H Pass 2H 2S 3H Pass Pass';
  const nt = '1C Pass 1H 1S Pass 1NT Pass';
  const penalty = '1D Pass 1S Double Pass Pass 2S';
  const publicCases: [string, Call, CallCategory[]][] = [
    [compete, '3S', ['natural']], [compete, '4S', []], [quiet, '3S', ['natural', 'invitational']],
    [quiet, '4S', ['natural', 'signoff']], [quiet, 'Pass', ['signoff']],
    [newSuit, '3D', ['natural']], [newSuit, '3C', ['natural']], [newSuit, 'Pass', ['signoff']],
    [newSuit, '3NT', []], [minimum, 'Pass', ['signoff']], [minimum, '3C', []],
    [invitation, 'Pass', ['signoff']], [invitation, '4C', []], [free, 'Pass', ['signoff']],
    [costlyMinimum, 'Pass', ['signoff']], [costlyMinimum, '4H', []], [defend, 'Pass', ['signoff']],
    [penalty, 'Pass', []], [nt, '2NT', ['natural', 'invitational']], [nt, '3NT', []],
    ['1H Pass 1NT 2S Pass 3NT Pass', 'Pass', ['signoff']],
    ['1C Pass 1H 1S 2H 2S Double', 'Pass', []], ['1C Pass 1H 1S 2H 2S 4H', '4S', []],
  ];
  for (const [entry, call, categories] of publicCases) {
    for (const dont of [false, true]) {
      for (const prefix of ['', 'Pass ']) {
        const agreements = { ...system, dont };
        const context = makeAuctionPublicContext('N', (prefix + entry).split(' ') as Call[], agreements);
        const meaning = getCallPublicMeaning(call, context, agreements);
        check(categories.length === 0 ? meaning.status === 'unknown' : meaning.status === 'known' &&
          JSON.stringify([...meaning.categories].sort()) === JSON.stringify([...categories].sort()),
          `${prefix}${entry} -> ${call}: public meaning`);
      }
    }
  }
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (west: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => west[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !west[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich overcaller threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { W: { cards }, N: { cards: remaining.slice(0, 13) },
      E: { cards: remaining.slice(13, 26) }, S: { cards: remaining.slice(26) } } };
  };
  const six = { S: 'KJT765', H: '653', D: 'K8', C: 'K2' };
  const elevenPoints = { ...six, C: 'Q2' };
  const five = { S: 'KJT76', H: '653', D: 'K85', C: 'A2' };
  const thirteen = { S: 'KJT765', H: '653', D: 'AQ8', C: 'K' };
  const fourteen = { S: 'KJT765', H: '653', D: 'AQ8', C: 'A' };
  const sixteen = { S: 'AKJT76', H: '653', D: 'AQ8', C: 'Q' };
  const support = { S: 'Q', H: 'AJ4', D: 'K54', C: 'QJT765' };
  const repeat = { S: 'K9', H: 'AJ4', D: 'K5', C: 'QJT765' };
  const doubler = { S: 'Q', H: 'AKT83', D: '863', C: 'KT32' };
  const extraDoubler = { ...doubler, C: 'AT32' };
  const cases: { entry: string; west: Record<Suit, string>; yes: Call[]; no: Call[];
    settings?: Partial<BiddingSystem>; fit?: [Call, number, number]; advanceKind?: string; boundary?: boolean }[] = [
    { entry: compete, west: six, yes: ['3S'], no: ['Pass', '4S'], fit: ['3S', 3, 9] },
    { entry: compete, west: elevenPoints, yes: ['Pass'], no: ['3S', '4S'] },
    { entry: compete, west: five, yes: ['Pass'], no: ['3S', '4S'] },
    { entry: quiet, west: thirteen, yes: ['Pass'], no: ['3S', '4S'] },
    { entry: quiet, west: fourteen, yes: ['3S'], no: ['Pass', '4S'], fit: ['3S', 3, 9] },
    { entry: quiet, west: sixteen, yes: ['4S'], no: ['Pass', '3S'] },
    { entry: newSuit, west: support, yes: ['3D'], no: ['Pass', '3C'], fit: ['3D', 6, 9] },
    { entry: newSuit, west: { ...support, S: 'J' }, yes: ['Pass'], no: ['3D', '3C'] },
    { entry: newSuit, west: repeat, yes: ['3C'], no: ['Pass', '3D'] },
    { entry: newSuit, west: { ...repeat, C: 'QJ8765' }, yes: [], no: ['Pass', '3C'], boundary: true },
    { entry: minimum, west: doubler, yes: ['Pass'], no: ['3C'], advanceKind: 'minimumTakeout' },
    { entry: minimum, west: extraDoubler, yes: [], no: ['Pass', '3C'], boundary: true },
    { entry: invitation, west: extraDoubler, yes: ['Pass'], no: ['4C'], advanceKind: 'jumpTakeout' },
    { entry: invitation, west: { ...doubler, H: 'AKQ83' }, yes: [], no: ['Pass', '4C'], boundary: true },
    { entry: free, west: { S: 'AKJ85', H: '7', D: 'QJ63', C: 'Q84' }, yes: ['Pass'], no: ['3S'], advanceKind: 'freeTakeout' },
    { entry: free, west: { S: 'AKJ85', H: '7', D: 'QJ63', C: 'K84' }, yes: [], no: ['Pass', '3S'], boundary: true },
    { entry: costlyMinimum, west: { S: '76', H: 'KQ85', D: 'AJ64', C: 'A98' }, yes: ['Pass'], no: ['4H'], advanceKind: 'minimumTakeout' },
    { entry: penalty, west: doubler, yes: [], no: ['Pass', '3C'], boundary: true },
    { entry: defend, west: thirteen, yes: ['Pass'], no: ['3S', '4S'], advanceKind: 'pass' },
    { entry: nt, west: { S: 'AKQJ97', H: '9743', D: 'AJ', C: '4' }, yes: ['2NT'], no: ['Pass', '3NT'] },
    { entry: nt, west: fourteen, yes: ['Pass'], no: ['2NT', '3NT'] },
    { entry: '1C Pass 1H 1S 2H 2S Double', west: six, yes: [], no: ['Pass', '3S'], boundary: true },
    { entry: '1H Pass 2C 2S Pass 3S Pass', west: sixteen, settings: { twoLevelNewSuitResponse: 'standard' }, yes: ['Pass'], no: ['4S'] },
    { entry: '1D Pass 2H 2S Pass 3S Pass', west: sixteen, settings: { jumpShift: 'weak' }, yes: ['Pass'], no: ['4S'] },
  ];
  for (const test of cases) {
    const auction = test.entry.split(' ') as Call[];
    const agreements = { ...system, ...test.settings };
    const result = evaluateCurrentContextRules(makeBoard(test.west), auction, agreements);
    const candidates = getApplicableCandidateCalls(result);
    const calls = candidates.map((item) => item.call);
    check(test.yes.every((call) => calls.includes(call)) && test.no.every((call) => !calls.includes(call)),
      `${test.entry}: expected ${test.yes.join(', ')}; forbidden ${test.no.join(', ')}; actual ${calls.join(', ')}`);
    if (test.boundary === true) check(result.applicableRules.some((rule) => rule.kind === 'scopeBoundary'), `${test.entry}: boundary`);
    check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.west, true), auction, agreements)),
      `${test.entry}: private earlier-hand invariance`);
    if (test.fit !== undefined) {
      const [call, partnerMinimum, combined] = test.fit;
      const fit = candidates.find((item) => item.call === call)?.callEvidence?.requirements?.find((item) => item.kind === 'guaranteedFit');
      check(fit?.kind === 'guaranteedFit' && fit.partnerMinimum === partnerMinimum && fit.combinedMinimum === combined,
        `${test.entry}: guaranteed fit`);
    }
    if (test.advanceKind !== undefined) check(candidates.find((item) => item.call === 'Pass')?.callEvidence?.sandwichOvercallerRebid?.advanceKind === test.advanceKind,
      `${test.entry}: actual advance meaning`);
  }
  const practice = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).filter((deal) =>
    deal.expectedOvercallerRebidCalls?.some(({ ruleIds }) => ruleIds.some((id) => id.startsWith('overcaller-rebid-sandwich-'))));
  for (const deal of practice) {
    const board = makeRuleTestBoard(deal).board;
    const agreements = { ...system, ...deal.requiredSystem };
    for (const [index, call] of deal.practiceAuction.entries()) check(
      getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), agreements))
        .some((item) => item.call === call), `practice ${deal.description}: ${index} ${call}`);
  }
  console.log(`${failures} ***FAILURES***. Sandwich overcaller rebids: ${publicCases.length} public meanings, ` +
    `${cases.length} threshold hands, ${practice.length} complete practice setups and advance-meaning checks.`);
  return failures;
}

//// Natural sandwich 1NT advances

/// Verify the fixed range and ordinary convention meanings at +5 independently of earlier
/// private hands. Synthetic threshold hands are not claimed to qualify all setup calls.
function runSandwichNaturalOneNtAdvanceTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich 1NT advance: ${message}`); }
  };
  const quiet: Call[] = ['1C', 'Pass', '1H', '1NT', 'Pass'];
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (east: Record<Suit, string>, reverse = false): Board => {
    const cards = deck.filter((card) => east[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !east[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich 1NT threshold hand');
    if (reverse) remaining.reverse();
    return { dealer: 'N', deal: { E: { cards }, N: { cards: remaining.slice(0, 13) },
      S: { cards: remaining.slice(13, 26) }, W: { cards: remaining.slice(26) } } };
  };
  const balanced6 = { S: 'K65', H: '843', D: 'QJ82', C: '985' };
  const balanced7 = { ...balanced6, C: 'J85' };
  const balanced8 = { ...balanced6, C: 'Q85' };
  const balanced9 = { ...balanced6, C: 'K85' };
  const four6 = { ...balanced6, S: 'K765', D: 'QJ8' };
  const four7 = { ...four6, C: 'J85' };
  const twoMajors = { S: 'K8765', H: 'QJ843', D: '82', C: '9' };
  const major9 = { S: 'K65', H: 'AQ8765', D: '82', C: '98' };
  const minor7 = { S: 'J65', H: '843', D: '8', C: 'AQ9875' };
  const cases: { name: string; east: Record<Suit, string>; yes: Call[]; no: Call[];
    settings?: Partial<BiddingSystem>; boundary?: boolean }[] = [
    { name: 'six balanced', east: balanced6, yes: ['Pass'], no: ['2NT', '3NT'] },
    { name: 'seven balanced', east: balanced7, yes: ['2NT'], no: ['Pass', '3NT'] },
    { name: 'eight balanced', east: balanced8, yes: ['2NT'], no: ['Pass', '3NT'] },
    { name: 'nine balanced', east: balanced9, yes: ['3NT'], no: ['Pass', '2NT'] },
    { name: 'six four-card major', east: four6, yes: ['Pass'], no: ['2C', '2NT'] },
    { name: 'seven four-card major', east: four7, yes: ['2C'], no: ['Pass', '2NT'] },
    { name: 'weak unbalanced', east: { S: '65', H: 'A65', D: 'T8', C: 'JT9875' }, yes: ['Pass'], no: ['3C'] },
    { name: 'zero HCP heart transfer', east: { S: '765', H: '87654', D: '82', C: '985' }, yes: ['2D'], no: ['Pass', '2H'] },
    { name: 'zero HCP spade transfer', east: { S: '87654', H: '765', D: '82', C: '985' }, yes: ['2H'], no: ['Pass', '2D'] },
    { name: 'weak 5-5', east: twoMajors, yes: ['2D', '2H'], no: ['Pass', '2C'] },
    { name: 'invitational 5-5', east: { ...twoMajors, C: 'J' }, yes: ['2D'], no: ['2H', '2NT'] },
    { name: 'game-going 5-5', east: { ...twoMajors, C: 'K' }, yes: ['2H'], no: ['2D', '3NT'] },
    { name: 'five-four majors', east: { S: 'K8765', H: 'QJ84', D: '82', C: 'J9' }, yes: ['2C'], no: ['2H', '2NT'] },
    { name: 'Texas hearts', east: major9, yes: ['4D'], no: ['2D', '3NT'] },
    { name: 'Texas spades', east: { ...major9, S: major9.H, H: major9.S }, yes: ['4H'], no: ['2H', '3NT'] },
    { name: 'Texas off', east: major9, settings: { texasTransfers: false }, yes: ['4H'], no: ['2D', '4D'] },
    { name: 'Texas needs six', east: { S: 'K65', H: 'AQ876', D: '832', C: '98' }, yes: ['2D'], no: ['4D'] },
    { name: 'Texas other major', east: { S: 'K765', H: 'AQ8765', D: '82', C: '9' }, yes: ['2C'], no: ['4D'] },
    { name: 'natural weak major', east: { S: '765', H: '87654', D: '82', C: '985' }, settings: { jacobyTransfers: false }, yes: ['2H'], no: ['Pass', '2D'] },
    { name: 'natural forcing major', east: { S: 'K65', H: 'AQ876', D: '832', C: '98' }, settings: { jacobyTransfers: false }, yes: ['3H'], no: ['2H', '2D'] },
    { name: 'minor invitation', east: minor7, yes: ['3C'], no: ['Pass', '3NT'] },
    { name: 'minor below range', east: { ...minor7, S: '765' }, yes: ['Pass'], no: ['3C'] },
    { name: 'minor inadequate honors', east: { ...minor7, S: 'K65', C: 'AJ9875' }, yes: [], no: ['3C'] },
    { name: 'minor too short', east: { ...minor7, D: '82', C: 'AQ987' }, yes: [], no: ['3C'] },
    { name: 'unbalanced invitation conventions off', east: minor7, settings: { stayman: false, jacobyTransfers: false }, yes: ['2NT', '3C'], no: ['Pass'] },
    { name: 'long minor game judgment', east: { ...minor7, S: 'K65' }, yes: [], no: ['3C', '3NT', 'Pass'], boundary: true },
  ];
  const publicCases: [Call, CallCategory[]][] = [
    ['Pass', ['signoff']], ['2C', ['forcing', 'conventional']],
    ['2D', ['forcing', 'conventional']], ['2H', ['forcing', 'conventional']],
    ['2NT', ['natural', 'invitational']], ['3C', ['natural', 'invitational']],
    ['3D', ['natural', 'invitational']], ['3NT', ['natural', 'signoff']],
    ['3H', ['natural', 'gameForcing']], ['3S', ['natural', 'gameForcing']],
    ['4D', ['gameForcing', 'conventional']], ['4H', ['gameForcing', 'conventional']],
    ['4NT', ['natural', 'invitational']], ['5NT', ['forcing']],
  ];
  for (const range of ['15-17', '16-18'] as const) for (const dont of [false, true]) {
    const system = { ...defaultBiddingSystem, oneNtOpening: range, dont,
      stayman: true, jacobyTransfers: true, texasTransfers: true };
    for (const [call, categories] of publicCases) {
      for (const auction of [quiet, ['Pass', ...quiet] as Call[]]) {
        const context = makeAuctionPublicContext('N', auction, system);
        const meaning = getCallPublicMeaning(call, context, system);
        check(meaning.status === 'known' && JSON.stringify([...meaning.categories].sort()) ===
          JSON.stringify([...categories].sort()), `${auction.join(' ')} ${call}: public meaning`);
      }
    }
    for (const [call, categories] of [['2H', ['natural', 'signoff']], ['2S', ['natural', 'signoff']],
        ['3H', ['natural', 'gameForcing']], ['4H', ['natural', 'signoff']]] as [Call, CallCategory[]][]) {
      const natural = { ...system, jacobyTransfers: false, texasTransfers: false };
      const meaning = getCallPublicMeaning(call, makeAuctionPublicContext('N', quiet, natural), natural);
      check(meaning.status === 'known' && JSON.stringify([...meaning.categories].sort()) ===
        JSON.stringify([...categories].sort()), `${call}: convention-off public meaning`);
    }
    for (const test of cases) {
      const agreements = { ...system, ...test.settings };
      const result = evaluateCurrentContextRules(makeBoard(test.east), quiet, agreements);
      const candidates = getApplicableCandidateCalls(result);
      const calls = candidates.map((item) => item.call);
      check(test.yes.every((call) => calls.includes(call)) && test.no.every((call) => !calls.includes(call)),
        `${range} ${test.name}: expected ${test.yes.join(', ')}; forbidden ${test.no.join(', ')}; actual ${calls.join(', ')}`);
      check(candidates.every((item) => item.callEvidence?.sandwichPartnerOneNt?.minHcp === 16), `${test.name}: fixed partner range evidence`);
      // Verify that rendered guidance selects the overcall variant and retains common lines,
      // regardless of the opening 1NT agreement.
      const board = makeBoard(test.east);
      for (const call of test.yes) {
        const entered = evaluateUserCall(call, board, quiet, agreements);
        for (const rule of entered.userCallMatchingRules) {
          const lines = getMatchedCallExplanationLines(entered, rule, getHandFacts(board.deal.E), quiet.length);
          for (const line of rule.guidance ?? []) {
            if (typeof line === 'string') {
              check(lines.some((text) => text.includes(line)), `${test.name}: common guidance`);
            } else {
              check(lines.some((text) => text.includes(line.sandwichOneNt)) &&
                !lines.some((text) => text.includes(line.general)), `${test.name}: overcall guidance variant`);
            }
          }
        }
      }
      if (test.boundary === true) check(result.applicableRules.some((rule) =>
        rule.id === 'respond-to-1nt-boundary-game-going-long-minor'), `${test.name}: judgment boundary`);
      check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(makeBoard(test.east, true), quiet, agreements)),
        `${test.name}: private earlier-hand invariance`);
    }
    // Both opening agreements qualify this eight-HCP balanced hand.  Check the evaluated
    // strength in the supported-call title and the authored guidance in both contexts.
    const advanceBoard = makeBoard(balanced8);
    const responseBoard: Board = { ...advanceBoard, deal: { ...advanceBoard.deal,
      E: advanceBoard.deal.S, S: advanceBoard.deal.E } };
    for (const scenario of [
      { board: advanceBoard, auction: quiet, seat: 'E' as const, sandwich: true, hcp: '7–8 HCP' },
      { board: responseBoard, auction: ['1NT', 'Pass'] as Call[], seat: 'S' as const,
        sandwich: false, hcp: range === '15-17' ? '8–9 HCP' : '7–8 HCP' },
    ]) {
      const result = evaluateUserCall('2NT', scenario.board, scenario.auction, system);
      const rule = result.userCallMatchingRules.find((item) =>
        item.id === 'respond-to-1nt-w/-2nt-8-9-invitational');
      if (rule === undefined) {
        check(false, 'shared invitation for explanation checks');
        continue;
      }
      const handFacts = getHandFacts(scenario.board.deal[scenario.seat]);
      const lines = getBidExplanationLines({ title: 'Review', call: '2NT', result,
        status: getBiddingTurnStatus(scenario.board, scenario.auction, system), handFacts,
        auctionLength: scenario.auction.length, previewLines: [], seatLabel: scenario.seat,
        recordedUnjudged: false });
      const variant = rule.guidance?.find((line) => typeof line !== 'string');
      check(variant !== undefined && typeof variant !== 'string' &&
        lines.some((text) => text.includes(scenario.sandwich ? variant.sandwichOneNt : variant.general)) &&
        !lines.some((text) => text.includes(scenario.sandwich ? variant.general : variant.sandwichOneNt)),
        'shared invitation displays appropriate guidance variant');
      check(lines.some((line) => line.startsWith('- 2NT: ') && line.includes(`(${scenario.hcp})`)),
        'shared invitation title uses evaluated strength');
      // Arbitrary editorial wording must not change which guidance variant is selected.
      const edited = { ...rule, guidance: [{ general: 'General example text.',
        sandwichOneNt: 'Sandwich example text.' }, 'Common example text.'] };
      const editedLines = getMatchedCallExplanationLines(result, edited, handFacts, scenario.auction.length);
      check(editedLines.some((line) => line.includes(scenario.sandwich ?
          'Sandwich example text.' : 'General example text.')) &&
        !editedLines.some((line) => line.includes(scenario.sandwich ?
          'General example text.' : 'Sandwich example text.')) &&
        editedLines.some((line) => line.includes('Common example text.')),
        'guidance selection independent of authored wording');
    }
    for (const action of ['2H', 'Double'] as Call[]) {
      const auction = [...quiet.slice(0, 4), action];
      const result = evaluateCurrentContextRules(makeBoard(balanced7), auction, system);
      check(result.applicableRules.some((rule) => rule.id === 'advance-sandwich-1nt-interference-boundary') &&
        getApplicableCandidateCalls(result).length === 0 &&
        !result.ruleDiagnostics.some(({ rule }) => rule.auctionContext?.partnerNaturalOneNt === true),
        `${action}: interference excludes quiet responses`);
    }
    for (const call of ['2C', '2D', '2H', '4D', '4H', '2NT'] as Call[]) {
      const force = getOutstandingForce('N', [...quiet, call, 'Pass'], system);
      const expected = call === '2NT' ? null : call === '4D' ? 'gameForce' : 'oneRoundForce';
      check((force?.kind ?? null) === expected, `${call}: historical force`);
    }
    const practice = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).filter((deal) =>
      deal.practiceAuction[3] === '1NT' && deal.practiceAuction[1] === 'Pass' &&
      deal.expectedAdvanceCalls?.some(({ ruleIds }) => ruleIds.some((id) => id.startsWith('respond-to-1nt-w/-'))));
    for (const deal of practice) {
      const agreements = { ...system, ...deal.requiredSystem };
      const board = makeRuleTestBoard(deal).board;
      for (const [index, call] of deal.practiceAuction.entries()) check(
        getApplicableCandidateCalls(evaluateCurrentContextRules(board, deal.practiceAuction.slice(0, index), agreements))
          .some((item) => item.call === call), `practice ${deal.description}: ${index} ${call}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Sandwich natural 1NT advances: ${publicCases.length} public meanings, ` +
    `${cases.length} threshold hands under both ranges and DONT settings, practice and force checks.`);
  return failures;
}

//// Natural sandwich 1NT overcaller rebids

/// Test the quiet physical +7 reply and actual public obligations without deriving meaning
/// from earlier hands. Only the practice deals claim to qualify the complete setup auction.
function runSandwichNaturalOneNtRebidTests (): number {
  let failures = 0;
  const check = (condition: boolean, message: string) => {
    if (!condition) { failures++; console.error(`FAIL sandwich 1NT rebid: ${message}`); }
  };
  const quiet: Call[] = ['1C', 'Pass', '1H', '1NT', 'Pass'];
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = [source.deal.N, source.deal.E, source.deal.S, source.deal.W].flatMap((hand) => hand.cards);
  const makeBoard = (hand: Record<Suit, string>, auction: Call[], reverse = false): Board => {
    const cards = deck.filter((card) => hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid sandwich 1NT rebid hand');
    if (reverse) remaining.reverse();
    const seat = getNextSeat('N', auction);
    const deal = {} as Board['deal'];
    let offset = 0;
    for (const player of ['N', 'E', 'S', 'W'] as const) {
      if (player === seat) deal[player] = { cards };
      else { deal[player] = { cards: remaining.slice(offset, offset + 13) }; offset += 13; }
    }
    return { dealer: 'N', deal };
  };
  const minimum = { S: 'AQ92', H: 'Q92', D: 'A94', C: 'A32' };
  const middle = { ...minimum, C: 'AJ2' };
  const maximum = { ...minimum, C: 'AQ2' };
  const neitherMajor = { S: 'AQ9', H: 'Q92', D: 'A943', C: 'A32' };
  const hearts = { S: 'AQ9', H: 'Q932', D: 'A94', C: 'A32' };
  const bothMajors = { S: 'AQ92', H: 'Q932', D: 'A9', C: 'A32' };
  const noClubHonor = { ...minimum, D: 'AK4', C: 'J32' };
  const noDiamondHonor = { ...minimum, D: 'J94', C: 'AK2' };
  const doubletonHeart = { S: 'AQ92', H: 'Q9', D: 'A943', C: 'A32' };
  const doubletonSpade = { S: 'AQ', H: 'Q932', D: 'A94', C: 'A432' };
  const cases: { advance: Call; hand: Record<Suit, string>; calls: Call[];
    settings?: Partial<BiddingSystem>; boundary?: boolean }[] = [
    { advance: '2NT', hand: minimum, calls: ['Pass'] },
    { advance: '2NT', hand: middle, calls: ['Pass', '3NT'] },
    { advance: '2NT', hand: maximum, calls: ['3NT'] },
    { advance: '2C', hand: neitherMajor, calls: ['2D'] },
    { advance: '2C', hand: hearts, calls: ['2H'] },
    { advance: '2C', hand: minimum, calls: ['2S'] },
    { advance: '2C', hand: bothMajors, calls: ['2H'] },
    { advance: '2C', hand: minimum, calls: [], settings: { stayman: false }, boundary: true },
    { advance: '2D', hand: maximum, calls: ['2H'] },
    { advance: '2H', hand: minimum, calls: ['2S'] },
    { advance: '2D', hand: minimum, calls: [], settings: { jacobyTransfers: false }, boundary: true },
    { advance: '2H', hand: minimum, calls: ['Pass'], settings: { jacobyTransfers: false } },
    { advance: '2S', hand: minimum, calls: ['Pass'], settings: { jacobyTransfers: false } },
    { advance: '3C', hand: minimum, calls: ['3NT'] },
    { advance: '3C', hand: noClubHonor, calls: ['Pass'] },
    { advance: '3D', hand: minimum, calls: ['3NT'] },
    { advance: '3D', hand: noDiamondHonor, calls: ['Pass'] },
    { advance: '3H', hand: doubletonHeart, calls: ['3NT'], settings: { jacobyTransfers: false } },
    { advance: '3H', hand: minimum, calls: ['4H'], settings: { jacobyTransfers: false } },
    { advance: '3S', hand: doubletonSpade, calls: ['3NT'], settings: { jacobyTransfers: false } },
    { advance: '3S', hand: minimum, calls: ['4S'], settings: { jacobyTransfers: false } },
    { advance: '3H', hand: minimum, calls: [], boundary: true },
    { advance: '3NT', hand: minimum, calls: ['Pass'] },
    { advance: '4D', hand: minimum, calls: ['4H'] },
    { advance: '4H', hand: maximum, calls: ['4S'] },
    { advance: '4D', hand: minimum, calls: [], settings: { texasTransfers: false }, boundary: true },
    { advance: '4H', hand: minimum, calls: ['Pass'], settings: { texasTransfers: false } },
    { advance: '4S', hand: minimum, calls: ['Pass'], settings: { texasTransfers: false } },
    { advance: '4NT', hand: minimum, calls: [], boundary: true },
    { advance: '4C', hand: minimum, calls: [], boundary: true },
    { advance: '5NT', hand: minimum, calls: [], boundary: true },
  ];
  for (const range of ['15-17', '16-18'] as const) for (const dont of [true, false]) {
    const system = { ...defaultBiddingSystem, oneNtOpening: range, dont,
      stayman: true, jacobyTransfers: true, texasTransfers: true };
    for (const test of cases) {
      const agreements = { ...system, ...test.settings };
      for (const prefix of [[], ['Pass']] as Call[][]) {
        const auction: Call[] = [...prefix, ...quiet, test.advance, 'Pass'];
        const board = makeBoard(test.hand, auction);
        const result = evaluateCurrentContextRules(board, auction, agreements);
        const calls = [...new Set(getApplicableCandidateCalls(result).map((item) => item.call))].sort();
        const name = `${range} ${auction.join(' ')} (${getHandFacts(board.deal[getNextSeat('N', auction)]).hcp} HCP)`;
        check(JSON.stringify(calls) === JSON.stringify([...test.calls].sort()),
          `${name}: expected ${test.calls.join(', ')}; actual ${calls.join(', ')}`);
        const status = getBiddingTurnStatus(board, auction, agreements);
        check(status.kind === (test.boundary === true ? 'scopeBoundary' : 'supported'), `${name}: status`);
        check(JSON.stringify(result) === JSON.stringify(evaluateCurrentContextRules(
          makeBoard(test.hand, auction, true), auction, agreements)), `${name}: private hand isolation`);
        check(!result.ruleDiagnostics.some(({ rule }) => rule.auctionContext?.stage === 'overcallerRebid'),
          `${name}: direct-only rule isolation`);
        for (const call of test.calls) {
          const meaning = getCallPublicMeaning(call, makeAuctionPublicContext('N', auction, agreements), agreements);
          check(meaning.status === 'known', `${name}: public reply ${call}`);
          if (test.advance === '2NT') check(meaning.status === 'known' && meaning.categories.includes('signoff'), `${name}: nonforcing invitation reply`);
          if (test.advance === '2C') check(meaning.status === 'known' && meaning.categories.includes('conventional'), `${name}: artificial Stayman reply`);
          if ((test.advance === '4D' || test.advance === '4H') && agreements.texasTransfers) {
            check(meaning.status === 'known' && meaning.categories.includes('gamePlacement'), `${name}: Texas game placement`);
            const expectedForce = test.advance === '4D' ? 'gameForce' : 'oneRoundForce';
            check(getOutstandingForce('N', auction, agreements)?.kind === expectedForce &&
              getOutstandingForce('N', [...auction, call], agreements) === null,
              `${name}: Texas requires a response until completion`);
          }
          if ((test.advance === '3H' || test.advance === '3S') && !agreements.jacobyTransfers) {
            check(getOutstandingForce('N', auction, agreements)?.kind === 'gameForce' &&
              getOutstandingForce('N', [...auction, call], agreements) === null,
              `${name}: natural major game force satisfied`);
          }
          if ((test.advance === '2C' && agreements.stayman) ||
              ((test.advance === '2D' || test.advance === '2H') && agreements.jacobyTransfers)) {
            check(getOutstandingForce('N', auction, agreements)?.kind === 'oneRoundForce' &&
              getOutstandingForce('N', [...auction, call], agreements) === null,
              `${name}: one-round obligation satisfied`);
            check(getBiddingTurnStatus(board, [...auction, call, 'Pass'], agreements).kind === 'noModeledStage',
              `${name}: no general subsequent advance stage`);
          }
        }
      }
    }
    for (const auction of [
      ['1C', 'Pass', '1H', '1NT', '2C', '2D', 'Pass'],
      [...quiet, '2D', 'Double'], [...quiet, '2D', '2S'],
    ] as Call[][]) {
      const board = makeBoard(minimum, auction);
      const result = evaluateCurrentContextRules(board, auction, system);
      check(getApplicableCandidateCalls(result).length === 0 &&
        getBiddingTurnStatus(board, auction, system).kind === 'scopeBoundary' &&
        !result.ruleDiagnostics.some(({ rule }) => rule.auctionContext?.naturalOneNtOvercallerRebid === true),
        `${auction.join(' ')}: interruption excludes quiet replies and automatic Pass`);
    }
    const direct: Call[] = ['1C', '1NT', 'Pass', '2NT', 'Pass'];
    const result = evaluateCurrentContextRules(makeBoard(minimum, direct), direct, system);
    const directCalls = getApplicableCandidateCalls(result).map((item) => item.call);
    check(directCalls.includes('Pass') && directCalls.includes('3NT') === (range === '15-17') &&
      !result.ruleDiagnostics.some(({ rule }) => rule.id.startsWith('overcaller-rebid-1nt-sandwich-')),
      `${range}: direct invitation preserves configured threshold`);
  }
  console.log(`${failures} ***FAILURES***. Sandwich natural 1NT rebids: ${cases.length} threshold and convention cases, ` +
    'both opening ranges, DONT isolation, initial Passes, public replies, interrupted auctions and force checks.');
  return failures;
}

//// Public call meaning
/// Public interpretation has no Board argument. Exercise actual historical calls, including
/// calls which need not have qualified for the hand, independently of private strategy.
function runPublicCallMeaningTests (): number {
  const cases: { auction: Call[]; call: Call; settings?: Partial<BiddingSystem>;
                 expected: CallCategory[]; status?: 'unknown' | 'ambiguous' }[] = [
    { auction: [], call: '1C', expected: ['natural'] },
    { auction: ['1H', 'Pass'], call: '1S', expected: ['forcing', 'natural'] },
    { auction: ['1S', 'Pass'], call: '2C', expected: ['forcing', 'natural'] },
    { auction: ['1S', 'Pass'], call: '2C', settings: { twoLevelNewSuitResponse: 'twoOverOne' },
      expected: ['gameForcing', 'natural'] },
    { auction: ['1D', 'Pass'], call: '2C', settings: { twoLevelNewSuitResponse: 'twoOverOne' },
      expected: ['gameForcing', 'natural'] },
    { auction: ['Pass', 'Pass', '1S', 'Pass'], call: '1NT',
      settings: { majorOneNtResponse: 'forcing' }, expected: ['natural'] },
    { auction: ['1S', 'Pass'], call: '1NT', settings: { majorOneNtResponse: 'forcing' },
      expected: ['forcing', 'natural'] },
    { auction: ['Pass', 'Pass', '1S', 'Pass'], call: '2C',
      settings: { twoLevelNewSuitResponse: 'twoOverOne' }, expected: [], status: 'unknown' },
    { auction: ['Pass', 'Pass', '1D', 'Pass', '2C', 'Pass'], call: '2D',
      settings: { twoLevelNewSuitResponse: 'twoOverOne' }, expected: [], status: 'unknown' },
    { auction: ['1C', 'Pass', '1H', 'Pass'], call: '2D', expected: ['forcing', 'natural'] },
    { auction: ['1C', 'Pass', '1H', 'Pass'], call: '1S', expected: ['natural'] },
    { auction: ['1C', 'Pass'], call: '2H', settings: { jumpShift: 'weak' },
      expected: ['signoff', 'natural'] },
    { auction: ['1C', 'Pass'], call: '2H', settings: { jumpShift: 'strong' },
      expected: ['gameForcing', 'natural'] },
    { auction: ['1S', 'Pass'], call: '2NT', settings: { majorGameForceWithSupport: 'jacoby2NT' },
      expected: ['gameForcing', 'conventional'] },
    { auction: ['1S', 'Pass', '2NT', 'Pass'], call: '3NT',
      settings: { majorGameForceWithSupport: 'jacoby2NT' }, expected: ['gameForcing', 'conventional'] },
    { auction: ['1S', 'Pass', '2NT', 'Pass'], call: '4S',
      settings: { majorGameForceWithSupport: 'jacoby2NT' }, expected: ['signoff', 'natural'] },
    { auction: ['1NT', 'Pass'], call: '4D', expected: ['gameForcing', 'conventional'] },
    { auction: ['1NT', 'Pass', '4D', 'Pass'], call: '4H', expected: ['conventional', 'gamePlacement'] },
    { auction: ['1NT', 'Pass', '4D', 'Pass'], call: '4H', settings: { texasTransfers: false },
      expected: [], status: 'unknown' },
    { auction: ['1D', '1NT', 'Pass', '4D', 'Pass'], call: '4H',
      expected: ['conventional', 'gamePlacement'] },
    { auction: ['2H', '2NT', 'Pass', '4H', 'Pass'], call: '4S',
      expected: ['conventional', 'gamePlacement'] },
    { auction: ['1D', '1S', 'Pass'], call: '2D', expected: ['conventional', 'forcing'] },
    { auction: ['1H', '1S', 'Double', 'Pass'], call: '3C', expected: [], status: 'ambiguous' },
    { auction: ['1NT', 'Pass'], call: '7C', expected: [], status: 'unknown' },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const system = { ...defaultBiddingSystem, ...testCase.settings };
    const meaning = getCallPublicMeaning(testCase.call,
      makeAuctionPublicContext('N', testCase.auction, system), system);
    if (meaning.status !== (testCase.status ?? 'known') ||
        meaning.categories.length !== testCase.expected.length ||
        !testCase.expected.every((category) => (meaning.categories as CallCategory[]).includes(category))) {
      failures += 1;
      console.error(`FAIL public meaning ${testCase.auction.join(' ')} -> ${testCase.call}: ` +
        `${JSON.stringify(meaning)}, expected ${testCase.status ?? 'known'} ${testCase.expected.join(', ')}.`);
    }
  }
  // Same physical hands, different earlier pass history. Only the unpassed responder may
  // use the forcing 1NT support route or establish the modeled 2/1 game force.
  const { board } = makeRuleTestBoard({
    description: 'Three-card limit-raise route with forcing 1NT agreement.',
    north: { S: 'AQJ74', H: 'K63', D: 'Q4', C: 'J63' },
    south: { S: 'K82', H: 'QJ74', D: 'K85', C: 'Q84' },
    practiceAuction: ['1S', 'Pass', '1NT'],
  });
  const forcingSystem: BiddingSystem = { ...defaultBiddingSystem, majorOneNtResponse: 'forcing' };
  const forcingId = 'respond-to-major-w/-support-limit-raise-three-card';
  const fallbackId = 'respond-to-major-w/-support-limit-raise-three-card-nonforcing-1nt-fallback';
  const unpassed = evaluateUserCall('1NT', board, ['1S', 'Pass'], forcingSystem).userCallMatchingRules;
  const passedResult = evaluateUserCall('1NT', { ...board, dealer: 'S' },
    ['Pass', 'Pass', '1S', 'Pass'], forcingSystem);
  const passed = passedResult.userCallMatchingRules;
  if (!unpassed.some((rule) => rule.id === forcingId) || passed.some((rule) => rule.id === forcingId) ||
      !passed.some((rule) => rule.id === fallbackId)) {
    failures += 1;
    console.error('FAIL three-card limit raise must use nonforcing 1NT after responder previously passed.');
  }
  const fallback = passed.find((rule) => rule.id === fallbackId);
  if (fallback === undefined || !getMajorSupportLines(passedResult, fallback)
      .some((line) => line.includes('previously passed hand') && line.includes('nonforcing'))) {
    failures += 1;
    console.error('FAIL passed-hand 1NT support explanation should explain why the response is nonforcing.');
  }
  const { board: minorBoard } = makeRuleTestBoard({
    description: 'Natural 2/1 opener repeat requires unpassed responder.',
    north: { S: 'A4', H: 'KJ42', D: 'KQJ92', C: '82' },
    south: { S: 'K72', H: 'Q8', D: 'A5', C: 'QJ9653' },
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2D'],
  });
  const twoOverOne: BiddingSystem = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' };
  const repeatId = 'opener-rebid-repeat-diamonds-after-minor-two-over-one-new-suit';
  const ordinaryRepeat = evaluateUserCall('2D', minorBoard, ['1D', 'Pass', '2C', 'Pass'], twoOverOne)
    .userCallMatchingRules.some((rule) => rule.id === repeatId);
  const passedRepeat = evaluateUserCall('2D', { ...minorBoard, dealer: 'S' },
    ['Pass', 'Pass', '1D', 'Pass', '2C', 'Pass'], twoOverOne)
    .userCallMatchingRules.some((rule) => rule.id === repeatId);
  if (!ordinaryRepeat || passedRepeat) {
    failures += 1;
    console.error('FAIL modeled 2/1 opener repeat requires an unpassed responder.');
  }
  console.log(`${failures} ***FAILURES***. Public call meaning and passed-hand restrictions: ${cases.length + 3} checks.`);
  return failures;
}

//// Auction mechanics and opening bids

/// responseJump keeps the exact jump size instead of collapsing it to a boolean.  Test zero
/// explicitly so later code does not accidentally depend on numeric truthiness.
function runAuctionHelperTests (): number {
  const cases: { opening: SuitBid; response: SuitBid; expected: number }[] = [
    { opening: '1H', response: '1S', expected: 0 },
    { opening: '1S', response: '2H', expected: 0 },
    { opening: '1S', response: '3H', expected: 1 },
    { opening: '1H', response: '3S', expected: 2 },
  ];
  let failureCount = 0;
  for (const testCase of cases) {
    const actual = responseJump(testCase.opening, testCase.response);
    if (actual !== testCase.expected) {
      failureCount += 1;
      console.error(`FAIL responseJump(${testCase.opening}, ${testCase.response}) = ${actual}; ` +
                    `expected ${testCase.expected}.`);
    }
  }
  const comparisonCases: { lower: SuitBid; higher: SuitBid }[] = [
    { lower: '4D', higher: '4H' },
    { lower: '3S', higher: '4C' },
  ];
  for (const testCase of comparisonCases) {
    const lowerBid = parseSuitBid(testCase.lower)!;
    const higherBid = parseSuitBid(testCase.higher)!;
    if (compareSuitBids(lowerBid, higherBid) >= 0 || compareSuitBids(higherBid, lowerBid) <= 0 ||
        compareSuitBids(lowerBid, lowerBid) !== 0) {
      failureCount += 1;
      console.error(`FAIL compareSuitBids ordering for ${testCase.lower} and ${testCase.higher}.`);
    }
  }
  console.log(`${failureCount} ***FAILURES***. Auction helpers: ${cases.length} responseJump ` +
              `checks and ${comparisonCases.length} bid-order comparisons.`);
  console.log('  Verifies jump sizes (including zero) and correct suit-bid ordering.');
  console.log('  These are fundamental calculations used throughout the bidding rules.\n');
  return failureCount;
}
/// AuctionContext fields are explicit constraints: semantic opener fields can generalize an opening,
/// while auction remains literal and openerCalls can enumerate a small exact opening set.
function runAuctionContextTests (): number {
  const seedDeal = RULE_TEST_DEAL_BUCKETS[0]?.deals[0];
  if (seedDeal === undefined) {
    console.error('FAIL auction-context tests need at least one rule-test deal to build a board.');
    return 1;
  }
  const { board } = makeRuleTestBoard(seedDeal);
  const rules: BidRule[] = [
    {
      id: 'test-context-one-level-minor', kind: 'responseBid', title: 'test one-level minor context',
      auctionContext: { stage: 'responding', openerLevel: 1, openerStrain: 'minor' },
      calls: ['Pass'],
    },
    {
      id: 'test-context-one-level-major', kind: 'responseBid', title: 'test one-level major context',
      auctionContext: { stage: 'responding', openerLevel: 1, openerStrain: 'major' },
      calls: ['Pass'],
    },
    {
      id: 'test-context-weak-two-set', kind: 'responseBid', title: 'test weak-two opening set',
      auctionContext: { stage: 'responding', openerCalls: ['2D', '2H', '2S'] },
      calls: ['Pass'],
    },
    {
      id: 'test-context-strong-two-clubs', kind: 'responseBid', title: 'test strong 2C opening',
      auctionContext: { stage: 'responding', openerCalls: ['2C'] },
      calls: ['Pass'],
    },
    {
      id: 'test-context-literal-auction', kind: 'responseBid', title: 'test literal auction context',
      auctionContext: { stage: 'responding', auction: ['1C'], openerStrain: 'minor' },
      calls: ['Pass'],
    },
  ];
  const cases: { auction: Call[]; expected: string[]; rejected: string[] }[] = [
    { auction: ['1C', 'Pass'],
      expected: ['test-context-one-level-minor', 'test-context-literal-auction'],
      rejected: ['test-context-one-level-major', 'test-context-weak-two-set',
                 'test-context-strong-two-clubs'] },
    { auction: ['1D', 'Pass'], expected: ['test-context-one-level-minor'],
      rejected: ['test-context-literal-auction', 'test-context-one-level-major'] },
    { auction: ['1H', 'Pass'], expected: ['test-context-one-level-major'],
      rejected: ['test-context-one-level-minor'] },
    { auction: ['1S', 'Pass'], expected: ['test-context-one-level-major'],
      rejected: ['test-context-one-level-minor'] },
    { auction: ['2C', 'Pass'], expected: ['test-context-strong-two-clubs'],
      rejected: ['test-context-one-level-minor', 'test-context-one-level-major',
                 'test-context-weak-two-set', 'test-context-literal-auction'] },
    { auction: ['2D', 'Pass'], expected: ['test-context-weak-two-set'],
      rejected: ['test-context-strong-two-clubs', 'test-context-one-level-minor'] },
    { auction: ['2H', 'Pass'], expected: ['test-context-weak-two-set'],
      rejected: ['test-context-one-level-major'] },
    { auction: ['2S', 'Pass'], expected: ['test-context-weak-two-set'],
      rejected: ['test-context-one-level-major'] },
  ];
  let checkCount = 0;
  let failureCount = 0;
  for (const testCase of cases) {
    const context = makeRuleEvalContext(board, testCase.auction, defaultBiddingSystem);
    const matched = new Set(evaluateRules(rules, context, defaultBiddingSystem)
      .map((result) => result.rule.id));
    for (const ruleId of testCase.expected) {
      checkCount += 1;
      if (! matched.has(ruleId)) {
        failureCount += 1;
        console.error(`FAIL auction context ${testCase.auction.join(' ')} should match ${ruleId}.`);
      }
    }
    for (const ruleId of testCase.rejected) {
      checkCount += 1;
      if (matched.has(ruleId)) {
        failureCount += 1;
        console.error(`FAIL auction context ${testCase.auction.join(' ')} should reject ${ruleId}.`);
      }
    }
  }
  console.log(`${failureCount} ***FAILURES***. Auction context: ${checkCount} semantic/literal matching checks.`);
  console.log('  Verifies that mock rules match the correct opening level, suit, and auction');
  console.log('  sequence, without accidentally matching unrelated auctions.\n');
  return failureCount;
}
/// Opening fallback and position tests use direct evaluator checks instead of adding extra
/// practice deals solely to exercise all four seat positions.
function runOpeningPositionAndPassTests (): number {
  const ruleTwentyDeal = OPENING_BID_TEST_DEALS.find((deal) =>
    deal.expectedOpeningCalls?.some(({ ruleIds }) => ruleIds.includes('open-guideline-of-20')));
  if (ruleTwentyDeal === undefined) {
    console.error('FAIL missing representative Guideline-of-20 opening fixture.');
    return 1;
  }
  const { board: ruleTwentyBoard } = makeRuleTestBoard(ruleTwentyDeal);
  const { board: weakBoard } = makeRuleTestBoard({
    description: 'Balanced eight-HCP opening Pass fallback test hand.',
    practiceAuction: ['Pass'],
    north: { S: 'KJ74', H: 'Q82', D: 'J65', C: 'J94' },
    south: { S: 'A83', H: 'AK5', D: 'KQ4', C: 'A765' },
  });
  const positions: { dealer: typeof ruleTwentyBoard.dealer; auction: Call[] }[] = [
    { dealer: 'N', auction: [] },
    { dealer: 'W', auction: ['Pass'] },
    { dealer: 'S', auction: ['Pass', 'Pass'] },
    { dealer: 'E', auction: ['Pass', 'Pass', 'Pass'] },
  ];
  let checks = 0;
  let failures = 0;
  for (const [index, position] of positions.entries()) {
    const ruleTwentyCandidates = getApplicableCandidateCalls(evaluateUserCall('1S',
      { ...ruleTwentyBoard, dealer: position.dealer }, position.auction, defaultBiddingSystem));
    const ruleTwentyFound = ruleTwentyCandidates.some(({ call, rule }) =>
      call === '1S' && rule.id === 'open-guideline-of-20');
    const ordinaryOpeningFound = ruleTwentyCandidates.some(({ call, rule }) =>
      call === '1S' && rule.id === 'open-five-card-major');
    checks += 1;
    if (ruleTwentyFound !== (index < 2) || ! ordinaryOpeningFound ||
        ruleTwentyCandidates.some(({ call }) => call === 'Pass')) {
      failures += 1;
      console.error(`FAIL opening Rule of 20/Pass at position ${index + 1}.`);
      console.error(`  Surviving: ${formatCandidates(ruleTwentyCandidates)}`);
    }

    const weakCandidates = getApplicableCandidateCalls(evaluateUserCall('Pass',
      { ...weakBoard, dealer: position.dealer }, position.auction, defaultBiddingSystem));
    checks += 1;
    if (weakCandidates.length !== 1 || weakCandidates[0]?.call !== 'Pass' ||
        weakCandidates[0]?.rule.id !== 'open-pass-no-qualifying-action') {
      failures += 1;
      console.error(`FAIL opening Pass fallback at position ${index + 1}.`);
      console.error(`  Surviving: ${formatCandidates(weakCandidates)}`);
    }
  }

  // Eight hearts with AKJ and eight HCP: length points make 1H a regular opening, but an
  // aggressive 4H preempt is also available at a lower priority. Do not silently offer 3H.
  const { board: longHeartsBoard } = makeRuleTestBoard({
    description: 'Eight-card heart suit eligible for both an ordinary opening and a preempt.',
    practiceAuction: ['1H'],
    north: { S: '32', H: 'AKJ98765', D: 'T4', C: '2' },
    south: { S: 'AQJ', H: 'QT4', D: 'AK8', C: 'Q983' },
  });
  const heartCandidates = getApplicableCandidateCalls(evaluateUserCall('1H',
    longHeartsBoard, [], defaultBiddingSystem));
  checks += 1;
  const oneHeart = heartCandidates.findIndex(({ call }) => call === '1H');
  const fourHearts = heartCandidates.findIndex(({ call }) => call === '4H');
  if (oneHeart < 0 || fourHearts < 0 || oneHeart >= fourHearts ||
      heartCandidates.some(({ call }) => call === '3H')) {
    failures += 1;
    console.error('FAIL eight-heart hand should rank 1H ahead of 4H, without a modeled 3H.');
    console.error(`  Surviving: ${formatCandidates(heartCandidates)}`);
  }
  // A 6H/5S opening uses the longer major; existing practice deals cover 5-5 ties.
  const { board: sixFiveBoard } = makeRuleTestBoard({
    description: 'Longer heart major opening selection', practiceAuction: ['1H'],
    north: { S: 'KQJ95', H: 'AT9876', D: 'K', C: '2' },
    south: { S: 'A84', H: 'KQ5', D: 'J84', C: 'A763' },
  });
  const sixFive = evaluateUserCall('1H', sixFiveBoard, [], defaultBiddingSystem);
  const chosenMajor = sixFive.ruleDiagnostics.find(({ rule }) => rule.id === 'open-five-card-major');
  checks += 1;
  if (chosenMajor?.callEvidence?.openingSelection?.call !== '1H' ||
      !sixFive.userCallMatchingRules.some(({ id }) => id === 'open-five-card-major') ||
      getApplicableCandidateCalls(sixFive).some(({ call }) => call === '1S')) {
    failures += 1;
    console.error('FAIL 6H/5S opening should select hearts.');
  }
  // An eligible 1D convenient minor remains visible in diagnostics after 1NT displaces it.
  const { board: balancedNtBoard } = makeRuleTestBoard({
    description: 'Notrump displaces equal-four-card-minor opening', practiceAuction: ['1NT'],
    north: { S: 'Q8', H: 'KJ9', D: 'AJ84', C: 'KQ75' },
    south: { S: 'AJ7', H: 'Q73', D: 'KQ5', C: 'J842' },
  });
  const ntChoice = evaluateUserCall('1NT', balancedNtBoard, [], defaultBiddingSystem);
  const minor = ntChoice.ruleDiagnostics.find(({ rule }) => rule.id === 'open-convenient-minor');
  checks += 1;
  if (!ntChoice.userCallMatchingRules.some(({ id }) => id === 'open-1nt-balanced-15-17') ||
      minor?.callEvidence?.openingSelection?.call !== '1D' ||
      minor.callEvidence.suppressedBy !== '1NT' ||
      getApplicableCandidateCalls(ntChoice).some(({ call }) => call === '1D')) {
    failures += 1;
    console.error('FAIL notrump should suppress but retain the convenient-minor selection.');
  }
  console.log(`${failures} ***FAILURES***. Opening position, Pass, and preempt priority: ${checks} checks.`);
  console.log('  Tests first/second-seat Guideline of 20, opening Pass at all seats, and 1H vs 4H.\n');
  return failures;
}
/// Guard both weak-two strength boundaries and all three forcing-2NT inquiry rebid routes.
/// Same-suit card swaps retain valid 52-card deals without adding practice exercises.
function runWeakTwoOpeningRangeTests (): number {
  const feature = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((deal) =>
    deal.expectedOpenerRebidCalls?.some(({ ruleIds }) =>
      ruleIds.includes('opener-rebid-feature-after-weak-two-2nt-inquiry')));
  const solid = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((deal) =>
    deal.expectedOpenerRebidCalls?.some(({ ruleIds }) =>
      ruleIds.includes('opener-rebid-3nt-after-weak-two-2nt-inquiry')));
  if (feature === undefined || feature.west === undefined ||
      solid === undefined || solid.west === undefined) {
    console.error('FAIL missing fixed weak-two feature or solid-suit reference deal.');
    return 1;
  }
  const cases: { name: string; deal: RuleTestDeal; hcp: number; opening: Call;
    rebid: Call | null; rebidRule: string | null; oneLevelPreferred: boolean }[] = [
    {
      name: '8-HCP minimum with a side king',
      deal: { ...feature, north: { ...feature.north, S: 'KQT987' },
        west: { ...feature.west, S: 'J52' } },
      hcp: 8, opening: '2S', rebid: '3S',
      rebidRule: 'opener-rebid-repeat-after-weak-two-2nt-inquiry', oneLevelPreferred: false,
    },
    {
      name: '11-HCP maximum with a side king',
      deal: { ...feature, north: { ...feature.north, C: 'KQ' },
        south: { ...feature.south, C: 'J852' } },
      hcp: 11, opening: '2S', rebid: '3C',
      rebidRule: 'opener-rebid-feature-after-weak-two-2nt-inquiry', oneLevelPreferred: true,
    },
    {
      name: '11-HCP maximum without a side feature or solid suit',
      deal: { ...feature, north: { ...feature.north, S: 'AKQ987', C: 'Q5' },
        south: { ...feature.south, S: 'J3', C: 'KJ82' } },
      hcp: 11, opening: '2S', rebid: '3S',
      rebidRule: 'opener-rebid-repeat-after-weak-two-2nt-inquiry', oneLevelPreferred: true,
    },
    {
      name: '11-HCP maximum with a solid diamond suit',
      deal: { ...solid, north: { ...solid.north, S: 'J42' },
        west: { ...solid.west, S: 'T896' } },
      hcp: 11, opening: '2D', rebid: '3NT',
      rebidRule: 'opener-rebid-3nt-after-weak-two-2nt-inquiry', oneLevelPreferred: true,
    },
    {
      name: '12-HCP hand is too strong for a weak two',
      deal: { ...feature, north: { ...feature.north, S: 'AKQ987' },
        south: { ...feature.south, S: 'J3' } },
      hcp: 12, opening: '2S', rebid: null, rebidRule: null, oneLevelPreferred: true,
    },
  ];
  let failures = 0;
  let checks = 0;
  for (const item of cases) {
    const { board } = makeRuleTestBoard(item.deal);
    const northHcp = getHandFacts(board.deal.N).hcp;
    const choices = getApplicableCandidateCalls(
      evaluateUserCall(item.opening, board, [], defaultBiddingSystem));
    const preempt = choices.find(({ call, rule }) =>
      call === item.opening && rule.id === 'open-weak-two');
    const oneLevelCall = `1${item.opening[1]}` as Call;
    const oneLevelIndex = choices.findIndex(({ call }) => call === oneLevelCall);
    const twoLevelIndex = choices.findIndex(({ call }) => call === item.opening);
    checks += 1;
    if (northHcp !== item.hcp || (preempt !== undefined) !== (item.hcp <= 11) ||
        (oneLevelIndex >= 0) !== item.oneLevelPreferred ||
        (item.oneLevelPreferred && item.hcp <= 11 && oneLevelIndex >= twoLevelIndex)) {
      failures += 1;
      console.error(`FAIL weak-two opening boundary: ${item.name}; candidates: ${formatCandidates(choices)}.`);
    }
    if (item.rebid === null || item.rebidRule === null) continue;
    const auction: Call[] = [item.opening, 'Pass', '2NT', 'Pass'];
    const continuations = getApplicableCandidateCalls(
      evaluateUserCall(item.rebid, board, auction, defaultBiddingSystem));
    const inquiryChoices = continuations.filter(({ rule }) =>
      rule.id === 'opener-rebid-repeat-after-weak-two-2nt-inquiry' ||
      rule.id === 'opener-rebid-feature-after-weak-two-2nt-inquiry' ||
      rule.id === 'opener-rebid-3nt-after-weak-two-2nt-inquiry');
    checks += 1;
    if (inquiryChoices.length !== 1 || inquiryChoices[0]?.call !== item.rebid ||
        inquiryChoices[0].rule.id !== item.rebidRule) {
      failures += 1;
      console.error(`FAIL weak-two 2NT inquiry boundary: ${item.name}; ` +
        `candidates: ${formatCandidates(inquiryChoices)}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Weak-two opening and 2NT inquiry boundaries: ${checks} checks.\\n`);
  return failures;
}
/// Check the evidence and delivery of all three weak-two 2NT inquiry replies. Rejected
/// repeats must point to a qualified alternative rather than a hypothetical feature.
function runWeakTwoInquiryExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  const cases: { ruleId: string; call: Call; rejectedRepeat: Call | null }[] = [
    { ruleId: 'opener-rebid-repeat-after-weak-two-2nt-inquiry',
      call: '3H', rejectedRepeat: null },
    { ruleId: 'opener-rebid-feature-after-weak-two-2nt-inquiry',
      call: '3C', rejectedRepeat: '3S' },
    { ruleId: 'opener-rebid-3nt-after-weak-two-2nt-inquiry',
      call: '3NT', rejectedRepeat: '3D' },
  ];
  for (const test of cases) {
    checks++;
    const deal = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((item) =>
      item.expectedOpenerRebidCalls?.some((bid) =>
        bid.call === test.call && bid.ruleIds.includes(test.ruleId)));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL weak-two inquiry explanation: missing ${test.call} practice hand.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 4);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(test.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === test.ruleId);
    const choice = getApplicableCandidateCalls(result).find((item) =>
      item.rule.id === test.ruleId && item.call === test.call);
    const handFacts = getHandFacts(board.deal.N);
    const facts = choice?.callEvidence?.weakTwoInquiryRebid;
    const featured = facts?.featureSuit === null || facts?.featureSuit === undefined ?
      [] : board.deal.N.cards.filter((card) =>
        card.suit === facts.featureSuit && (card.rank === 'A' || card.rank === 'K'));
    const evidenceFits = facts !== undefined && facts.hcp === handFacts.hcp &&
      facts.openingSuit === auction[0]?.slice(1) &&
      facts.openingLength === handFacts.lengths[facts.openingSuit] &&
      facts.minimum === (handFacts.hcp >= 5 && handFacts.hcp <= 8) &&
      facts.maximum === (handFacts.hcp >= 9 && handFacts.hcp <= 11) &&
      (test.call !== '3H' || facts.minimum) &&
      (test.call !== '3C' || (facts.hasSideFeature && !facts.solidOpeningSuit &&
        facts.featureSuit === 'C' && featured.some((card) => card.rank === facts.featureHonor))) &&
      (test.call !== '3NT' || facts.solidOpeningSuit);
    const lines = rule === undefined ? [] : getOpenerWeakTwoInquiryRebidLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, handFacts, auction.length);
    const delivered = getBidExplanationLines({
      title: 'North bids', call: test.call, status: getBiddingTurnStatus(board, auction, system),
      result, handFacts, auctionLength: auction.length, previewLines: [],
      seatLabel: 'North', recordedUnjudged: false,
    });
    if (!evidenceFits || rule === undefined || lines.length === 0 ||
        lines.some((line) => !matched.includes(line) || !delivered.includes(line))) {
      failures++;
      console.error(`FAIL weak-two inquiry evidence or delivery for ${test.call}.`);
    }
    if (test.rejectedRepeat === null) continue;
    checks++;
    const rejected = evaluateUserCall(test.rejectedRepeat, board, auction, system);
    const reason = getOpenerWeakTwoInquiryRebidFailureLines(rejected);
    const rejectedDelivered = getBidExplanationLines({
      title: 'North bids', call: test.rejectedRepeat,
      status: getBiddingTurnStatus(board, auction, system), result: rejected,
      handFacts, auctionLength: auction.length, previewLines: [],
      seatLabel: 'North', recordedUnjudged: false,
    });
    const accepted = getApplicableCandidateCalls(rejected).find((item) =>
      item.rule.id === test.ruleId && item.call === test.call);
    if (rejected.userCallMatchingRules.length !== 0 || accepted === undefined ||
        reason.length === 0 || reason.some((line) => !rejectedDelivered.includes(line))) {
      failures++;
      console.error(`FAIL weak-two rejected-repeat evidence or delivery for ${test.rejectedRepeat}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Weak-two inquiry explanation evidence: ${checks} checks.\n`);
  return failures;
}

/// Confirm the actual qualifying honors are preserved and delivered for every preempt
/// level, including both permitted suit-quality standards. No wording is snapshotted.
function runPreemptOpeningHonorEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  const examples: { bucketId: string; call: Call; ruleId: string;
    standard: 'topThree' | 'topFive' }[] = [
    { bucketId: 'response-weak-preempt', call: '2H',
      ruleId: 'open-weak-two', standard: 'topThree' },
    { bucketId: 'overcall-weak-two-2nt', call: '2D',
      ruleId: 'open-weak-two', standard: 'topFive' },
    { bucketId: 'response-weak-preempt', call: '3H',
      ruleId: 'open-weak-three', standard: 'topThree' },
    { bucketId: 'response-weak-preempt', call: '4H',
      ruleId: 'open-four-level-preempt', standard: 'topThree' },
    { bucketId: 'response-weak-preempt', call: '5D',
      ruleId: 'open-five-level-minor-preempt', standard: 'topThree' },
  ];
  for (const example of examples) {
    checks++;
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === example.bucketId)
      ?.deals.find((item) => item.practiceAuction[0] === example.call);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing preempt honor example: ${example.bucketId} ${example.call}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.call, board, [], system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const quality = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId)
      ?.callEvidence?.preemptSuitQuality?.find((item) => item.call === example.call);
    const hand = board.deal.N;
    const handFacts = getHandFacts(hand);
    const honors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
      hand.cards.some((card) => card.suit === example.call[1] && card.rank === rank));
    const topThree = honors.filter((rank) =>
      rank === 'A' || rank === 'K' || rank === 'Q').length;
    const standard = topThree >= 2 ? 'topThree' : honors.length >= 3 ? 'topFive' : null;
    const line = rule === undefined ? null : getPreemptOpeningSupportLine(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, handFacts, 0);
    const delivered = getBidExplanationLines({
      title: 'North opens', call: example.call,
      status: getBiddingTurnStatus(board, [], system), result, handFacts,
      auctionLength: 0, previewLines: [], seatLabel: 'North', recordedUnjudged: false,
    });
    const renamed = renameExplanationTestRule(result, example.ruleId, 'renamed-opening-treatment');
    const renamedRule = renamed.userCallMatchingRules.find((item) => item.id === 'renamed-opening-treatment');
    const renamedLine = renamedRule === undefined ? null : getPreemptOpeningSupportLine(renamed, renamedRule);
    checks++;
    if (line === null || renamedLine !== line.replace(`[${example.ruleId}]`, '[renamed-opening-treatment]')) {
      failures++;
      console.error(`FAIL preempt explanation depends on rule ID: ${example.ruleId}.`);
    }
    if (rule === undefined || quality?.passed !== true ||
        quality.honors.join(',') !== honors.join(',') ||
        standard !== example.standard || line === null ||
        !matched.includes(line) || !delivered.includes(line)) {
      failures++;
      console.error(`FAIL preempt honor evidence/delivery: ${example.call} ${example.bucketId}.`);
    }
  }
  // A poor suit is removed by the refiner before a candidate is evaluated.  Preserve its
  // failure explanation even when the rule has a different ID.
  const poorSuit = makeRuleTestBoard({ description: 'Poor preempt suit',
    north: { S: 'AKQ', H: '987654', D: 'A2', C: '32' },
    south: { S: 'T53', H: 'AK2', D: 'T86', C: 'T854' },
    practiceAuction: [] }).board;
  const rejected = evaluateUserCall('2H', poorSuit, [], defaultBiddingSystem);
  const failureLines = getPreemptOpeningFailureLines(rejected);
  const renamedFailureLines = getPreemptOpeningFailureLines(renameExplanationTestRule(
    rejected, 'open-weak-two', 'renamed-opening-treatment'));
  checks++;
  if (failureLines.length === 0 || JSON.stringify(renamedFailureLines) !==
      JSON.stringify(failureLines.map((line) => line.replace('[open-weak-two]', '[renamed-opening-treatment]')))) {
    failures++;
    console.error('FAIL preempt refinement failure depends on rule ID or is missing.');
  }
  console.log(`${failures} ***FAILURES***. Preempt opening honor evidence: ${checks} checks.\n`);
  return failures;
}

/// The first instructional-explanation batch covers only basic opening requirements.
/// Inspect the evidence actually returned by the evaluator, not a second HCP/shape evaluator.
function runBasicOpeningExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  const make = (north: { S: string; H: string; D: string; C: string }) =>
    makeRuleTestBoard({ description: 'Basic opening explanation test', north,
      south: { S: 'T53', H: '954', D: 'T86', C: 'T853' },
      practiceAuction: [] }).board;
  const balanced16 = make({ S: 'AQ86', H: 'KJ7', D: 'A94', C: 'Q62' });
  const balanced20 = make({ S: 'AKQ4', H: 'AQ8', D: 'KJ5', C: 'J72' });
  const balanced22 = make({ S: 'AKQ4', H: 'AK8', D: 'KJ5', C: 'Q72' });
  const unbalanced16 = make({ S: 'AQJ972', H: 'KJ6', D: 'A3', C: 'J4' });
  const balanced14NoMajor = make({ S: 'AJ84', H: 'KJ7', D: 'Q94', C: 'K62' });
  const openingCases: { board: ReturnType<typeof make>; call: Call;
    system: BiddingSystem; expectedRule: string; expectedText: string }[] = [
    { board: balanced16, call: '1NT', system: defaultBiddingSystem,
      expectedRule: 'open-1nt-balanced-15-17', expectedText: '15–17 HCP' },
    { board: balanced16, call: '1NT', system: { ...defaultBiddingSystem, oneNtOpening: '16-18' },
      expectedRule: 'open-1nt-balanced-16-18', expectedText: '16–18 HCP' },
    { board: balanced20, call: '2NT', system: defaultBiddingSystem,
      expectedRule: 'open-2nt-balanced-20-21', expectedText: '20–21 HCP' },
    { board: balanced22, call: '2C', system: defaultBiddingSystem,
      expectedRule: 'open-2c-strong-artificial', expectedText: 'at least 22 HCP' },
  ];
  for (const test of openingCases) {
    const result = evaluateUserCall(test.call, test.board, [], test.system);
    const rule = result.userCallMatchingRules.find(({ id }) => id === test.expectedRule);
    const text = rule === undefined ? null : getOpeningRequirementSupportLine(result, rule);
    const renamed = renameExplanationTestRule(result, test.expectedRule, 'renamed-opening-treatment');
    const renamedRule = renamed.userCallMatchingRules.find((item) => item.id === 'renamed-opening-treatment');
    checks++;
    if (text === null || renamedRule === undefined ||
        getOpeningRequirementSupportLine(renamed, renamedRule) !== text) {
      failures++;
      console.error(`FAIL basic opening explanation depends on rule ID: ${test.expectedRule}.`);
    }
    checks += 1;
    if (text === null || !text.includes(test.expectedText) ||
        getOpeningRequirementFailureLines(result).length !== 0) {
      failures += 1;
      console.error(`FAIL basic opening explanation: supported ${test.call} ${test.expectedRule}; ${text}`);
    }
  }

  const upgradeDeal = OPENING_BID_TEST_DEALS[0];
  if (upgradeDeal !== undefined) {
    const { board } = makeRuleTestBoard(upgradeDeal);
    const enabled = { ...defaultBiddingSystem, oneNtFiveCardLengthUpgrade: true };
    const disabled = { ...defaultBiddingSystem, oneNtFiveCardLengthUpgrade: false };
    const upgrade = evaluateUserCall('1NT', board, [], enabled);
    const upgradeRule = upgrade.userCallMatchingRules.find(({ id }) =>
      id === 'open-1nt-five-card-length-upgrade');
    const positive = upgradeRule === undefined ? null :
      getOpeningRequirementSupportLine(upgrade, upgradeRule);
    const rejected = evaluateUserCall('1NT', board, [], disabled);
    const negative = getOpeningRequirementFailureLines(rejected).join(' ');
    checks += 2;
    if (positive === null || !positive.includes('14 HCP') ||
        !positive.includes('five-card major')) {
      failures += 1;
      console.error('FAIL optional 1NT upgrade explanation did not include the actual hand facts.');
    }
    if (rejected.userCallMatchingRules.length !== 0 ||
        !negative.includes('15–17 HCP') || !negative.includes('14 HCP') ||
        negative.includes('upgrade')) {
      failures += 1;
      console.error(`FAIL disabled 1NT upgrade explanation: ${negative}`);
    }
  }

  const noMajorUpgrade = evaluateUserCall('1NT', balanced14NoMajor, [],
    { ...defaultBiddingSystem, oneNtFiveCardLengthUpgrade: true });
  const noMajorText = getOpeningRequirementFailureLines(noMajorUpgrade).join(' ');
  checks += 1;
  if (noMajorUpgrade.userCallMatchingRules.length !== 0 ||
      !noMajorText.includes('without a five-card major') ||
      !noMajorText.includes('open-1nt-five-card-length-upgrade')) {
    failures += 1;
    console.error(`FAIL 1NT upgrade excluded by missing five-card major: ${noMajorText}`);
  }
  const shapeResult = evaluateUserCall('1NT', unbalanced16, [], defaultBiddingSystem);
  const shapeText = getOpeningRequirementFailureLines(shapeResult).join(' ');
  checks += 1;
  if (shapeResult.userCallMatchingRules.length !== 0 ||
      !shapeText.includes('not balanced') || !shapeText.includes('16 HCP')) {
    failures += 1;
    console.error(`FAIL unbalanced 1NT explanation: ${shapeText}`);
  }
  const strong2CResult = evaluateUserCall('2C', balanced20, [], defaultBiddingSystem);
  const strong2CText = getOpeningRequirementFailureLines(strong2CResult).join(' ');
  checks += 1;
  if (!strong2CText.includes('at least 22 HCP') || !strong2CText.includes('20 HCP')) {
    failures += 1;
    console.error(`FAIL strong 2C opening explanation: ${strong2CText}`);
  }
  const renamedStrong2C = renameExplanationTestRule(strong2CResult,
    'open-2c-strong-artificial', 'renamed-opening-treatment');
  checks++;
  if (getOpeningRequirementFailureLines(renamedStrong2C).join(' ') !==
      strong2CText.replace('[open-2c-strong-artificial]', '[renamed-opening-treatment]')) {
    failures++;
    console.error('FAIL strong 2C opening failure explanation depends on rule ID.');
  }
  const overcall = evaluateUserCall('1NT', balanced16, ['1D'], defaultBiddingSystem);
  checks += 1;
  if (getOpeningRequirementFailureLines(overcall).length !== 0) {
    failures += 1;
    console.error('FAIL basic opening feedback leaked into overcalling.');
  }
  console.log(`${failures} ***FAILURES***. Basic opening evidence: ${checks} checks.\n`);
  return failures;
}
/// Rename a rule consistently in an isolated evaluation fixture to verify that its explanation
/// depends on the evaluated treatment rather than on the spelling of its ID.
function renameExplanationTestRule (result: ReturnType<typeof evaluateUserCall>, id: string,
    newId: string): ReturnType<typeof evaluateUserCall> {
  const rename = (rule: BidRule): BidRule => rule.id === id ? { ...rule, id: newId } : rule;
  return { ...result, applicableRules: result.applicableRules.map(rename),
    userCallMatchingRules: result.userCallMatchingRules.map(rename),
    ruleDiagnostics: result.ruleDiagnostics.map((diagnostic) => ({ ...diagnostic,
      rule: rename(diagnostic.rule), candidates: diagnostic.candidates.map((candidate) =>
        ({ ...candidate, rule: rename(candidate.rule) })) })) };
}

/// Regression: an optional 2D waiting response must not strand a strong 4-4-4-1 opener.
/// A similar hand with a five-card suit must retain the existing natural suit rebid instead.
function runStrongTwoCFourFourFourOneBoundaryTests (): number {
  const south = { S: '976', H: 'QT9', D: 'KJT98', C: 'K6' };
  const auction: Call[] = ['2C', 'Pass', '2D', 'Pass'];
  const cases = [
    { name: 'strong 2C waiting: 4-4-4-1 guidance',
      north: { S: 'AKQ4', H: 'AKJ7', D: 'AQ76', C: '5' },
      expectedBoundary: true },
    { name: 'strong 2C waiting: five-card spade rebid unaffected',
      north: { S: 'AKQ4T', H: 'AKJ', D: 'AQ76', C: '5' },
      expectedBoundary: false },
  ];
  let failures = 0;
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name, north: test.north,
      south, practiceAuction: auction });
    const result = evaluateUserCall('2S', board, auction, defaultBiddingSystem);
    const boundary = result.applicableRules.some(({ id }) =>
      id === 'opener-rebid-boundary-strong-2c-waiting-4441');
    const naturalRebid = getApplicableCandidateCalls(result).some(({ call, rule }) =>
      call === '2S' && rule.id === 'opener-rebid-longest-suit-after-2c-2d');
    const status = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
    if (boundary !== test.expectedBoundary || naturalRebid === test.expectedBoundary ||
        status.kind !== (test.expectedBoundary ? 'scopeBoundary' : 'supported')) {
      failures++;
      console.error(`FAIL R1 ${test.name}: boundary=${boundary}, 2S=${naturalRebid}, ` +
                    `status=${status.kind}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Strong 2C 4-4-4-1 boundary: 2 focused cases.\n`);
  return failures;
}

/// Check positive strong-2C suit honors and genuine positive-2NT overlaps.
/// These use existing practice hands and check generated evidence and delivery, not wording.
function runStrongTwoCPositiveSuitEvidenceTests (): number {
  let checks = 0;
  let failures = 0;
  const suitCases: { needle: string; call: Call;
    standard: 'twoTopThree' | 'threeTopFive'; positiveNt: boolean }[] = [
    { needle: 'with 10 HCP and a good five-card heart suit', call: '2H',
      standard: 'threeTopFive', positiveNt: false },
    { needle: '12 HCP and a good five-card club suit', call: '3C',
      standard: 'twoTopThree', positiveNt: false },
    { needle: 'without heart support, the unbalanced opener', call: '2H',
      standard: 'twoTopThree', positiveNt: true },
    { needle: '23 balanced HCP and only two hearts', call: '2H',
      standard: 'twoTopThree', positiveNt: true },
    { needle: 'an unbalanced opener with four diamonds', call: '3D',
      standard: 'threeTopFive', positiveNt: true },
  ];
  for (const example of suitCases) {
    checks++;
    const deal = RESPONSE_TO_STRONG_2C_TEST_DEALS.find((item) =>
      item.description.includes(example.needle));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing positive 2C response hand: ${example.needle}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.call, board, auction, system);
    const ruleId = 'respond-to-2c-w/-positive-suit';
    const rule = result.userCallMatchingRules.find((item) => item.id === ruleId);
    const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === ruleId);
    const suit = diagnostic?.callEvidence?.strongTwoCPositiveSuit?.considered.find((item) =>
      item.call === example.call);
    const actualHonors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
      board.deal.S.cards.some((card) => card.suit === example.call.slice(-1) &&
        card.rank === rank));
    const topThree = actualHonors.filter((rank) =>
      rank === 'A' || rank === 'K' || rank === 'Q').length;
    const actualStandard = topThree >= 2 ? 'twoTopThree' :
      actualHonors.length >= 3 ? 'threeTopFive' : null;
    const ntQualified = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'respond-to-2c-w/-2nt-positive-balanced')
      ?.candidates.some((item) => item.call === '2NT' && item.ruleApplies) === true;
    const generated = rule === undefined ? [] : getStrongTwoCResponseLines(result, rule);
    const handFacts = getHandFacts(board.deal.S);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, handFacts, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || suit === undefined || !suit.quality ||
        suit.qualityStandard !== example.standard || actualStandard !== example.standard ||
        suit.honors.join(',') !== actualHonors.join(',') ||
        suit.length !== handFacts.lengths[example.call.slice(-1) as 'C' | 'D' | 'H' | 'S'] ||
        ntQualified !== example.positiveNt || generated.length === 0 ||
        generated.some((line) => !matched.includes(line) || !delivered.includes(line)) ||
        (example.positiveNt && !generated.some((line) => line.includes('2NT')))) {
      failures++;
      console.error(`FAIL strong 2C positive suit evidence/delivery: ${example.needle}.`);
    }
  }
  const ntCases = [
    { needle: 'without heart support, the unbalanced opener', suit: '2H' },
    { needle: '23 balanced HCP and only two hearts', suit: '2H' },
    { needle: 'an unbalanced opener with four diamonds', suit: '3D' },
    { needle: 'an 11-HCP 4-3-3-3 responder', suit: null },
  ];
  for (const example of ntCases) {
    checks++;
    const deal = RESPONSE_TO_STRONG_2C_TEST_DEALS.find((item) =>
      item.description.includes(example.needle));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing balanced 2C response hand: ${example.needle}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('2NT', board, auction, system);
    const ruleId = 'respond-to-2c-w/-2nt-positive-balanced';
    const rule = result.userCallMatchingRules.find((item) => item.id === ruleId);
    const suitCandidates = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'respond-to-2c-w/-positive-suit')?.candidates ?? [];
    const supportedSuit = suitCandidates.some((item) =>
      item.call === example.suit && item.ruleApplies);
    const generated = rule === undefined ? [] : getStrongTwoCResponseLines(result, rule);
    const handFacts = getHandFacts(board.deal.S);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, handFacts, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: '2NT', result,
      status: getBiddingTurnStatus(board, auction, system), handFacts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || supportedSuit !== (example.suit !== null) ||
        generated.length !== (example.suit === null ? 1 : 2) ||
        generated.some((line) => !matched.includes(line) || !delivered.includes(line)) ||
        (example.suit !== null && !generated.some((line) => line.includes(example.suit!)))) {
      failures++;
      console.error(`FAIL strong 2C balanced/suit alternative delivery: ${example.needle}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Strong 2C positive-suit evidence: ${checks} checks.\n`);
  return failures;
}

//// Direct defense, overcalls, and balancing

/// Competitive smoke checks cover the newly shared stage and call-availability boundaries.
/// The eight-point responder hand has a negative double and natural 1NT available when
/// a spade overcall removes its four-card heart response, but not a natural 2H.
function runCompetitionBoundaryTests (): number {
  const openingHand = { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' };
  const responderHand = { S: 'Q53', H: 'KQJ87', D: '82', C: 'T94' };
  const { board } = makeRuleTestBoard({
    description: 'Responder with eight HCP and five hearts after 1D-1S.',
    practiceAuction: ['1D', '1S', 'Pass'],
    north: openingHand, south: responderHand,
  });
  let checks = 0;
  let failures = 0;
  const stages: { auction: Call[]; expected: ReturnType<typeof getNextBiddingRuleStage> }[] = [
    { auction: ['1D'], expected: 'overcalling' },
    { auction: ['1D', 'Pass'], expected: 'responding' },
    { auction: ['1D', '1S'], expected: 'responding' },
    { auction: ['1D', '1S', 'Pass'], expected: 'advancing' },
    { auction: ['1D', '1S', '2D'], expected: 'advancing' },
    { auction: ['1D', 'Double'], expected: 'responding' },
    { auction: ['1D', 'Double', 'Pass'], expected: 'advancing' },
    { auction: ['1D', 'Double', '2D'], expected: 'advancing' },
    { auction: ['1D', 'Double', 'Pass', 'Pass'], expected: 'openerRebid' },
    { auction: ['1D', '1S', 'Double', 'Pass'], expected: 'openerRebid' },
    { auction: ['1D', '1S', '1H', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '1S', 'Pass'], expected: 'openerRebid' },
    { auction: ['1D', 'Double', 'Redouble', 'Pass'], expected: 'openerRebid' },
    { auction: ['1NT', '2H', '2NT', 'Pass'], expected: 'openerRebid' },
    { auction: ['1NT', '2H', '3NT', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', '1S', '2C', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', '1S', '2S', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', '2D', '2H', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '2H', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '1NT', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '2D', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '3H', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '2NT', 'Pass'], expected: 'openerRebid' },
    { auction: ['1H', 'Double', '1S', '2C'], expected: 'openerRebid' },
    { auction: ['1NT', '2H', '3C', 'Pass'], expected: 'openerRebid' },
    { auction: ['1D', '2S', 'Double', 'Pass'], expected: 'openerRebid' },
    { auction: ['1D', 'Pass', '1H', 'Pass'], expected: 'openerRebid' },
  ];
  for (const testCase of stages) {
    checks += 1;
    if (getNextBiddingRuleStage(board.dealer, testCase.auction, defaultBiddingSystem) !== testCase.expected) {
      failures += 1;
      console.error(`FAIL competitive stage for ${testCase.auction.join(' ')}.`);
    }
  }
  checks += 1;
  if (isLegalCall('1H', ['1D', '1S']) ||
      ! isLegalCall('2H', ['1D', '1S'])) {
    failures += 1;
    console.error('FAIL contract call availability after 1D-1S.');
  }
  const result = evaluateUserCall('Pass', board, ['1D', '1S'], defaultBiddingSystem);
  const candidates = getApplicableCandidateCalls(result);
  checks += 1;
  if (candidates.some(({ call }) => call === '1H' || call === '2H') ||
      ! candidates.some(({ call, rule }) => call === 'Double' &&
        rule.id === 'respond-over-suit-negative-double') ||
      ! candidates.some(({ call, rule }) => call === '1NT' &&
        rule.id === 'respond-over-suit-natural-notrump')) {
    failures += 1;
    console.error('FAIL 8-HCP response after 1S: Double and stopped 1NT should survive.');
    console.error(`  Surviving: ${formatCandidates(candidates)}`);
  }
  // A balanced 18-HCP hand without a diamond stopper cannot overcall natural 1NT.
  const { board: noStopperBoard } = makeRuleTestBoard({
    description: '18 balanced HCP, but no diamond stopper for an overcall of 1D.',
    dealer: 'W', practiceAuction: ['1D', 'Double', 'Pass'],
    west: openingHand,
    north: { S: 'AQ9', H: 'KQ8', D: '965', C: 'AKT6' },
    south: { S: 'T864', H: 'JT7', D: 'K83', C: 'QJ9' },
  });
  const noStopperCandidates = getApplicableCandidateCalls(
    evaluateUserCall('1NT', noStopperBoard, ['1D'], defaultBiddingSystem));
  checks += 1;
  if (noStopperCandidates.some(({ call }) => call === '1NT')) {
    failures += 1;
    console.error('FAIL natural 1NT overcall should require an opening-suit stopper.');
  }
  // The same six-club, 10-HCP hand may not use the preemptive 2C rule after 1D:
  // 2C is the cheapest club overcall, not a jump.
  const { board: nonJumpBoard } = makeRuleTestBoard({
    description: 'Six good clubs, but 2C over 1D does not jump.',
    dealer: 'W', practiceAuction: ['1D', 'Pass', 'Pass'],
    west: openingHand,
    north: { S: 'A8', H: 'T72', D: '65', C: 'KQJ965' },
    south: { S: 'T964', H: 'KQ8', D: 'K83', C: 'A72' },
  });
  const nonJumpCandidates = getApplicableCandidateCalls(
    evaluateUserCall('2C', nonJumpBoard, ['1D'], defaultBiddingSystem));
  checks += 1;
  if (nonJumpCandidates.some(({ call, rule }) =>
      call === '2C' && rule.id === 'overcall-preemptive-jump-at-two-level')) {
    failures += 1;
    console.error('FAIL 2C over 1D is not a preemptive jump overcall.');
  }
  // Direct 1NT and jump overcalls still count as intervention when deriving responder's stage.
  checks += 1;
  if (getNextBiddingRuleStage('W', ['1D', '1NT'], defaultBiddingSystem) !== 'responding' ||
      getNextBiddingRuleStage('W', ['1D', '3C'], defaultBiddingSystem) !== 'responding') {
    failures += 1;
    console.error('FAIL responder stage after direct 1NT or jump overcall.');
  }
  // A non-jump 2C over 1D is distinct from a jump 2H over 1D.  A later responder
  // patch must not expose uncontested treatments after either intervention by accident.
  const interferenceCases: { auction: Call[]; expected: ReturnType<typeof getDirectInterference> }[] = [
    { auction: ['1D', 'Pass'], expected: 'none' },
    { auction: ['1C', '1D'], expected: 'suitOvercall' },
    { auction: ['1D', '2C'], expected: 'suitOvercall' },
    { auction: ['1H', '2D'], expected: 'suitOvercall' },
    { auction: ['1H', '2S'], expected: 'jumpSuitOvercall' },
    { auction: ['1C', '2H'], expected: 'jumpSuitOvercall' },
    { auction: ['1D', 'Double'], expected: 'takeoutDouble' },
    { auction: ['1D', '1NT'], expected: 'notrumpOvercall' },
  ];
  for (const testCase of interferenceCases) {
    checks += 1;
    if (getDirectInterference('N', testCase.auction) !== testCase.expected) {
      failures += 1;
      console.error(`FAIL intervention classification: ${testCase.auction.join(' ')}.`);
    }
  }
  // A strong raise cuebid is never simultaneously a natural jump shift, even under the
  // configurable classic-strong jump-shift treatment.
  const { board: cueBoard } = makeRuleTestBoard({
    description: 'Strong heart support after 1H-(1S): 2S is only an artificial cuebid.',
    practiceAuction: ['1H', '1S', '2S'],
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    north: { S: 'K72', H: 'AKT94', D: 'QJ3', C: '83' },
    south: { S: 'T93', H: 'QJ85', D: 'AT97', C: 'AQ' },
  });
  const cueCandidates = getApplicableCandidateCalls(
    evaluateUserCall('2S', cueBoard, ['1H', '1S'], defaultBiddingSystem));
  checks += 1;
  if (! cueCandidates.some(({call, rule}) => call === '2S' &&
      rule.id === 'respond-over-suit-support-cuebid') ||
      cueCandidates.some(({call, rule}) => call === '2S' &&
        rule.id !== 'respond-over-suit-support-cuebid')) {
    failures += 1;
    console.error('FAIL opponent-suit 2S must be a support cuebid, never a natural jump shift.');
  }
  // A stopper is mandatory for a natural responder NT bid, even with balanced 6-10 HCP.
  const { board: noResponseStopper } = makeRuleTestBoard({
    description: 'Balanced 6 HCP without stopper after 1D-(1S) may not bid 1NT.',
    practiceAuction: ['1D', '1S', 'Pass'],
    north: { S: '872', H: 'A43', D: 'AKJ74', C: 'Q3' },
    east: { S: 'AQJ96', H: '762', D: '8', C: 'K964' },
    south: { S: 'T54', H: 'QJ8', D: 'Q95', C: 'JT85' },
  });
  const ntCandidates = getApplicableCandidateCalls(
    evaluateUserCall('1NT', noResponseStopper, ['1D', '1S'], defaultBiddingSystem));
  checks += 1;
  if (ntCandidates.some(({ call }) => call === '1NT')) {
    failures += 1;
    console.error('FAIL competitive natural 1NT requires a stopper in spades.');
  }
  // A three-level economical raise after a preemptive overcall requires 8-10 support points.
  // The old 11-12-point uncontested limit-raise meaning must not leak into this auction.
  const { board: jumpedBoard } = makeRuleTestBoard({
    description: 'Responder after a preemptive 2S jump over 1H.',
    practiceAuction: ['1H', '2S', '3H'],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    east: { S: 'AQJ965', H: '43', D: '84', C: 'T96' },
    south: { S: 'T843', H: 'J82', D: 'AK6', C: 'A72' },
  });
  const jumpedCandidates = getApplicableCandidateCalls(
    evaluateUserCall('3H', jumpedBoard, ['1H', '2S'], defaultBiddingSystem));
  checks += 1;
  if (jumpedCandidates.some(({ call }) => call === '3H')) {
    failures += 1;
    console.error('FAIL three-level raise after a 2S jump must not be the old limit raise.');
  }
  // A four-level jump removes the newly modeled responder options and must not inherit the
  // shared weak major game-raise rule merely because four of the major is still legal.
  const { board: fourLevelJumpBoard } = makeRuleTestBoard({
    description: 'A four-level preempt blocks the shared weak game raise.',
    practiceAuction: ['1S', '4H', 'Pass'],
    north: { S: 'AKJ74', H: '82', D: 'AQ3', C: '965' },
    east: { S: '83', H: 'KQJT9765', D: '87', C: 'T' },
    south: { S: 'QT965', H: 'A3', D: 'T964', C: 'J2' },
  });
  const fourLevelCandidates = getApplicableCandidateCalls(
    evaluateUserCall('4S', fourLevelJumpBoard, ['1S', '4H'], defaultBiddingSystem));
  checks += 1;
  if (fourLevelCandidates.some(({ call }) => call === '4S')) {
    failures += 1;
    console.error('FAIL four-level jump-overcall response must not inherit a weak 4S raise.');
  }
  const doubleCases: { auction: Call[]; expected: boolean }[] = [
    { auction: ['1H'], expected: true },
    { auction: ['1H', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', 'Pass'], expected: true },
    { auction: ['1H', 'Double'], expected: false },
    { auction: ['1H', 'Double', 'Redouble'], expected: false },
  ];
  for (const testCase of doubleCases) {
    checks += 1;
    if (isLegalCall('Double', testCase.auction) !== testCase.expected) {
      failures += 1;
      console.error(`FAIL Double availability after ${testCase.auction.join(' ')}.`);
    }
  }
  const redoubleCases: { auction: Call[]; expected: boolean }[] = [
    { auction: ['1H', 'Double'], expected: true },
    { auction: ['1H', 'Double', 'Pass'], expected: false },
    { auction: ['1H', 'Double', 'Pass', 'Pass'], expected: true },
    { auction: ['1H', 'Double', '1S'], expected: false },
    { auction: ['1H', 'Pass'], expected: false },
  ];
  for (const testCase of redoubleCases) {
    checks += 1;
    if (isLegalCall('Redouble', testCase.auction) !== testCase.expected) {
      failures += 1;
      console.error(`FAIL Redouble availability after ${testCase.auction.join(' ')}.`);
    }
  }
  // Weak-two defenses retain the core suit-quality/length and stopper boundaries rather than
  // treating every legal higher call as a modeled overcall.
  const { board: weakTwoNoStopperBoard } = makeRuleTestBoard({
    description: 'Balanced 15 HCP without a diamond stopper after weak 2D.',
    dealer: 'W',
    practiceAuction: ['2D', '2NT', 'Pass'],
    north: { S: 'AKJ4', H: 'AQ6', D: '954', C: 'J83' },
    south: { S: '9763', H: '542', D: '632', C: '742' },
    west: { S: '852', H: '73', D: 'KQJT87', C: '65' },
  });
  const weakTwoNtCandidates = getApplicableCandidateCalls(
    evaluateUserCall('2NT', weakTwoNoStopperBoard, ['2D'], defaultBiddingSystem));
  checks += 1;
  if (weakTwoNtCandidates.some(({ call }) => call === '2NT')) {
    failures += 1;
    console.error('FAIL natural 2NT over a weak two requires a stopper in opener\'s suit.');
  }
  const { board: weakTwoShortSuitBoard } = makeRuleTestBoard({
    description: 'Only five hearts are insufficient for a three-level overcall of weak 2S.',
    dealer: 'W',
    practiceAuction: ['2S', '3H', 'Pass'],
    north: { S: 'A4', H: 'AQJT9', D: 'K65', C: 'J83' },
    south: { S: '6532', H: '653', D: '842', C: '642' },
    west: { S: 'KQJ987', H: '842', D: '73', C: 'T5' },
  });
  const weakTwoShortSuitCandidates = getApplicableCandidateCalls(
    evaluateUserCall('3H', weakTwoShortSuitBoard, ['2S'], defaultBiddingSystem));
  checks += 1;
  if (weakTwoShortSuitCandidates.some(({ call }) => call === '3H')) {
    failures += 1;
    console.error('FAIL three-level natural weak-two defense requires a good 6+ card suit.');
  }
  // Systems-on 2NT continuations require both opponents to pass through the modeled convention.
  const weakTwoTwoNtDeal = WEAK_TWO_2NT_CONTINUATION_TEST_DEALS[0];
  if (weakTwoTwoNtDeal !== undefined) {
    const { board: weakTwoTwoNtBoard } = makeRuleTestBoard(weakTwoTwoNtDeal);
    const responderCompetes = getApplicableCandidateCalls(evaluateUserCall(
      '3C', weakTwoTwoNtBoard, ['2D', '2NT', '2H'], defaultBiddingSystem));
    checks += 1;
    if (responderCompetes.some(({ rule }) => rule.id.startsWith('advance-weak-two-2nt-'))) {
      failures += 1;
      console.error('FAIL weak-two 2NT systems survived responder competition.');
    }
    const openerCompetes = getApplicableCandidateCalls(evaluateUserCall(
      '3H', weakTwoTwoNtBoard, ['2D', '2NT', 'Pass', '3C', '3D'], defaultBiddingSystem));
    checks += 1;
    if (openerCompetes.some(({ rule }) => rule.id.startsWith('overcaller-rebid-weak-two-2nt-'))) {
      failures += 1;
      console.error('FAIL weak-two 2NT convention reply survived opener competition.');
    }
  }
  // Recorded competitive setups must themselves be plausible with the supplied hands;
  // neither the opening nor the opponent's overcall/takeout double is an arbitrary script.
  for (const deal of [...ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS,
                      ...ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
                      ...WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
                      ...WEAK_TWO_DEFENSE_TEST_DEALS,
                      ...RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS,
                      ...RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
                      ...RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS]) {
    const { board: practiceBoard } = makeRuleTestBoard(deal);
    for (const index of [0, 1]) {
      const call = deal.practiceAuction[index];
      if (call === undefined) {
        failures += 1;
        console.error(`FAIL missing setup call: ${deal.description}`);
        continue;
      }
      checks += 1;
      const candidates = getApplicableCandidateCalls(
        evaluateUserCall(call, practiceBoard, deal.practiceAuction.slice(0, index),
                         defaultBiddingSystem));
      if (! candidates.some((candidate) => candidate.call === call)) {
        failures += 1;
        console.error(`FAIL physical setup call ${call}: ${deal.description}`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Competition boundaries: ${checks} checks.`);
  console.log('  Checks bidding stages, legal calls, interference classifications, and');
  console.log('  eligibility of competitive bids, including calls pre-set in test deals.\n');
  return failures;
}
/// The same 1NT response rules must switch the meaning of natural interference
/// without changing DONT-on 2H or responses to a natural 1NT overcall of a suit.
function runDontOffNaturalResponderTests (): number {
  const off = { ...dontOnSystem, dont: false };
  let checks = 0;
  let failures = 0;

  for (const suit of ['C', 'D', 'H', 'S'] as const) {
    const auction: Call[] = ['1NT', `2${suit}` as Call];
    const natural = getPartnerOneNtSuitInterference('N', auction, off);
    const conventional = getPartnerOneNtSuitInterference('N', auction, dontOnSystem);
    checks++;
    if (natural?.interference.strain !== suit || natural.opponentOpening !== null ||
        (conventional !== null) !== (suit === 'S')) {
      failures++;
      console.error(`FAIL DONT-off natural 1NT responder interference: 2${suit}.`);
    }
  }

  const openOvercall: Call[] = ['1H', '1NT', '2S'];
  checks++;
  const oldMeaning = getPartnerOneNtSuitInterference('N', openOvercall, dontOnSystem);
  const newMeaning = getPartnerOneNtSuitInterference('N', openOvercall, off);
  if (oldMeaning?.interference.strain !== 'S' ||
      oldMeaning.opponentOpening?.strain !== 'H' ||
      newMeaning?.interference.strain !== 'S' ||
      newMeaning.opponentOpening?.strain !== 'H') {
    failures++;
    console.error('FAIL natural 1NT overcall response changed with DONT setting.');
  }

  const opening = { S: 'AKQJ', H: 'J98', D: 'JT9', C: 'A84' };
  const overcaller = { S: '84', H: '73', D: 'A52', C: 'KQJT96' };
  const qualifying = makeRuleTestBoard({
    description: 'Both majors and short clubs over natural 2C',
    dealer: 'N', practiceAuction: ['1NT', '2C', 'Double'],
    north: opening, east: overcaller,
    south: { S: 'T753', H: 'AKT5', D: 'K43', C: '35' },
  }).board;
  const heldThreeClubs = makeRuleTestBoard({
    description: 'Both majors but three clubs over natural 2C',
    dealer: 'N', practiceAuction: ['1NT', '2C', 'Double'],
    north: opening, east: overcaller,
    south: { S: 'T753', H: 'AKT5', D: 'K3', C: '357' },
  }).board;

  const selected = evaluateUserCall('Double', qualifying, ['1NT', '2C'], off);
  const acceptedRule = selected.userCallMatchingRules.find((item) =>
    item.id === 'partner-of-1nt-after-interference-negative-double');
  const positive = selected.ruleDiagnostics.find((item) => item.rule.id === acceptedRule?.id)
    ?.candidates.find((item) => item.call === 'Double');
  checks++;
  const checksForSuits = positive?.callEvidence?.requirements?.filter((item) =>
    item.kind === 'suitLength') ?? [];
  if (acceptedRule === undefined || checksForSuits.length !== 3 ||
      !checksForSuits.some((item) => item.suit === 'C' && item.max === 2 && item.passed) ||
      getNotrumpPartnerResponseLines(selected, acceptedRule).length === 0) {
    failures++;
    console.error('FAIL DONT-off negative Double over 2C needs two majors and short clubs.');
  }

  checks++;
  const rejected = evaluateUserCall('Double', heldThreeClubs, ['1NT', '2C'], off);
  const rejection = getNotrumpPartnerResponseFailureLines(rejected);
  if (rejected.userCallMatchingRules.some((item) =>
        item.id === 'partner-of-1nt-after-interference-negative-double') ||
      !rejection.some((line) => line.includes('at most 2 clubs'))) {
    failures++;
    console.error('FAIL DONT-off negative Double accepted three cards in opponents suit.');
  }

  const majorInterference = makeRuleTestBoard({
    description: 'Four spades, zero hearts, eight HCP after natural 2H',
    dealer: 'N', practiceAuction: ['1NT', '2H', 'Double'],
    north: { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'J98' },
    east: { S: '84', H: 'KQJT96', D: 'A52', C: '73' },
    south: { S: '632T', H: '', D: 'K763', C: 'KQ42T' },
  }).board;
  checks++;
  const hearts = evaluateUserCall('Double', majorInterference, ['1NT', '2H'], off);
  const heartsOn = evaluateUserCall('Double', majorInterference, ['1NT', '2H'],
    dontOnSystem);
  if (!hearts.userCallMatchingRules.some((item) =>
        item.id === 'partner-of-1nt-after-interference-negative-double') ||
      heartsOn.ruleDiagnostics.some((item) =>
        item.rule.id === 'partner-of-1nt-after-interference-negative-double')) {
    failures++;
    console.error('FAIL DONT-off major interference inherited artificial DONT 2H meaning.');
  }

  checks++;
  const shifted = evaluateUserCall('Double', qualifying, ['1NT', '2C'],
    { ...off, oneNtOpening: '16-18' });
  const shiftedHcp = shifted.ruleDiagnostics.find((item) =>
    item.rule.id === 'partner-of-1nt-after-interference-negative-double')
    ?.candidates.find((item) => item.call === 'Double')
    ?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
  if (shiftedHcp?.kind !== 'hcp' || shiftedHcp.min !== 7) {
    failures++;
    console.error('FAIL DONT-off negative Double did not honor configured 1NT HCP shift.');
  }

  console.log(`${failures} ***FAILURES***. DONT-off natural 1NT responses: ${checks} checks.`);
  return failures;
}

/// Selected DONT-off overcaller continuations use advancer's public bidding promise.
/// Keep these as temporary teaching checks; longer practice deals follow in final integration.
function runDontOffNaturalOvercallerRebidTests (): number {
  const off = { ...dontOnSystem, dont: false };
  const quietRaise = makeRuleTestBoard({
    description: 'Natural 2H competitive raise, opponents Pass', dealer: 'N',
    practiceAuction: ['1NT', '2H', 'Pass', '3H', 'Pass'],
    north: { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'Q98' },
    east: { S: '84', H: 'KQJT96', D: 'A52', C: '73' },
    south: { S: '632T', H: '', D: 'K763', C: 'KJ42T' },
    west: { S: '975', H: '7532', D: 'Q84', C: 'A65' },
  }).board;
  const quietNewSuit = makeRuleTestBoard({
    description: 'Independent 2S offer after natural 2C, overcaller spade void',
    dealer: 'N', practiceAuction: ['1NT', '2C', 'Pass', '2S', 'Pass'],
    north: { S: 'KQ4', H: 'QJ83', D: 'KJ9', C: 'AJ3' },
    east: { S: '', H: '764', D: 'AT75', C: 'KQ4T96' },
    south: { S: '382', H: 'AK529', D: '64', C: '782' },
    west: { S: 'AJT9765', H: 'T', D: 'Q823', C: '5' },
  }).board;
  const afterDouble = makeRuleTestBoard({
    description: 'Advancer competitive 3H after negative Double',
    dealer: 'N', practiceAuction: ['1NT', '2H', 'Double', '3H', 'Pass'],
    north: { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'J98' },
    east: { S: '84', H: 'KQJT96', D: 'A52', C: '73' },
    south: { S: '632T', H: '', D: 'K763', C: 'KQ42T' },
    west: { S: '975', H: '7532', D: 'Q84', C: 'A65' },
  }).board;
  const afterNaturalSuit = makeRuleTestBoard({
    description: 'Advancer independent 2S after responder natural 2H',
    dealer: 'N', practiceAuction: ['1NT', '2C', '2H', '2S', 'Pass'],
    north: { S: 'KQ4', H: 'QJ83', D: 'KJ9', C: 'A83' },
    east: { S: '82', H: '764', D: 'A5', C: 'KQ4T96' },
    south: { S: '3', H: 'AK529', D: 'T764', C: '7J2' },
    west: { S: 'AJT9765', H: 'T', D: 'Q823', C: '5' },
  }).board;
  const examples = [
    { name: 'quiet competitive raise', board: quietRaise,
      auction: ['1NT', '2H', 'Pass', '3H', 'Pass'] as Call[],
      rule: 'overcaller-rebid-natural-1nt-defense-raise-pass', kind: 'competitiveRaise',
      responder: 'pass' },
    { name: 'quiet independent new suit, no spade support', board: quietNewSuit,
      auction: ['1NT', '2C', 'Pass', '2S', 'Pass'] as Call[],
      rule: 'overcaller-rebid-natural-1nt-defense-new-suit-pass', kind: 'independentNewSuit',
      responder: 'pass' },
    { name: 'raise after negative Double', board: afterDouble,
      auction: ['1NT', '2H', 'Double', '3H', 'Pass'] as Call[],
      rule: 'overcaller-rebid-natural-1nt-defense-raise-pass', kind: 'competitiveRaise',
      responder: 'negativeDouble' },
    { name: 'new suit after natural responder action', board: afterNaturalSuit,
      auction: ['1NT', '2C', '2H', '2S', 'Pass'] as Call[],
      rule: 'overcaller-rebid-natural-1nt-defense-new-suit-pass', kind: 'independentNewSuit',
      responder: 'naturalSuit' },
  ] as const;
  let checks = 0;
  let failures = 0;
  for (const item of examples) {
    const result = evaluateUserCall('Pass', item.board, [...item.auction], off);
    const match = result.userCallMatchingRules.find((rule) => rule.id === item.rule);
    const evidence = result.ruleDiagnostics.find(({ rule }) => rule.id === item.rule)
      ?.candidates.find(({ call }) => call === 'Pass')?.callEvidence?.naturalOneNtDefenseRebid;
    checks++;
    if (match === undefined || evidence?.advanceKind !== item.kind ||
        evidence.responderAction !== item.responder ||
        getNaturalOneNtDefenseRebidLines(result, match).length === 0 ||
        getApplicableCandidateCalls(result).some(({ call }) => call !== 'Pass')) {
      failures++;
      console.error(`FAIL DONT-off overcaller rebid: ${item.name}.`);
    }
  }

  // An earlier negative Double followed by advancer Pass is not a nonforcing
  // positive advance; a further Pass could leave overcaller's contract doubled.
  checks++;
  const doubled = getBiddingTurnStatus(afterDouble,
    ['1NT', '2H', 'Double', 'Pass', 'Pass'], off);
  if (doubled.kind !== 'scopeBoundary' ||
      doubled.rule.id !== 'overcaller-rebid-natural-1nt-defense-judgment-boundary') {
    failures++;
    console.error('FAIL DONT-off doubled-overcall Pass needs judgment boundary.');
  }

  // Opener competing after an independent offer is not the quiet landing auction.
  checks++;
  const competitive = getBiddingTurnStatus(quietNewSuit,
    ['1NT', '2C', 'Pass', '2S', 'Double'], off);
  if (competitive.kind !== 'scopeBoundary' ||
      competitive.rule.id !== 'overcaller-rebid-natural-1nt-defense-judgment-boundary') {
    failures++;
    console.error('FAIL DONT-off opener competition needs judgment boundary.');
  }

  // A DONT relay on the same physical auction must not inherit a natural Pass meaning.
  checks++;
  const conventional = evaluateUserCall('Pass', quietNewSuit,
    ['1NT', '2C', 'Pass', '2S', 'Pass'], dontOnSystem);
  if (conventional.ruleDiagnostics.some(({ rule }) =>
    rule.id.startsWith('overcaller-rebid-natural-1nt-defense-'))) {
    failures++;
    console.error('FAIL DONT-on overcaller inherited DONT-off rebid meanings.');
  }

  console.log(`${failures} ***FAILURES***. DONT-off natural overcaller rebids: ${checks} checks.`);
  return failures;
}

/// Verify selected intervening responder calls with complete temporary hands. These are
/// not permanent practice deals: longer natural-defense exercises follow after rebids.
function runDontOffResponderInterferenceAdvanceTests (): number {
  const off = { ...dontOnSystem, dont: false };
  const north = { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'J98' };
  const east = { S: '84', H: 'KQJT96', D: 'A52', C: '73' };
  const raised = makeRuleTestBoard({ description: 'DONT-off raise after negative Double',
    dealer: 'N', practiceAuction: ['1NT', '2H', 'Double'],
    north, east,
    south: { S: '632T', H: '', D: 'K763', C: 'KQ42T' },
    west: { S: '975', H: '7532', D: 'Q84', C: 'A65' } }).board;
  const passed = makeRuleTestBoard({ description: 'DONT-off Pass after negative Double',
    dealer: 'N', practiceAuction: ['1NT', '2H', 'Double'],
    north, east,
    south: { S: '632T', H: '32', D: 'K763', C: 'KQ2' },
    west: { S: '975', H: '75', D: 'Q84', C: 'AT654' } }).board;
  const natural = makeRuleTestBoard({ description: 'DONT-off independent suit after natural response',
    dealer: 'N', practiceAuction: ['1NT', '2C', '2H'],
    north: { S: 'KQ4', H: 'QJ83', D: 'KJ9', C: 'A83' },
    east: { S: '82', H: '764', D: 'A5', C: 'KQ4T96' },
    south: { S: '3', H: 'AK529', D: 'T764', C: '7J2' },
    west: { S: 'AJT9765', H: 'T', D: 'Q823', C: '5' } }).board;
  const cases: { name: string; board: ReturnType<typeof makeRuleTestBoard>['board'];
    auction: Call[]; call: Call; ruleId: string }[] = [
    { name: 'negative Double with four-trump competitive raise', board: raised,
      auction: ['1NT', '2H', 'Double'], call: '3H',
      ruleId: 'advance-natural-vs-1nt-competitive-raise' },
    { name: 'negative Double with poor-fit Pass', board: passed,
      auction: ['1NT', '2H', 'Double'], call: 'Pass',
      ruleId: 'advance-natural-vs-1nt-pass' },
    { name: 'natural responder suit with independent economical new suit', board: natural,
      auction: ['1NT', '2C', '2H'], call: '2S',
      ruleId: 'advance-natural-vs-1nt-independent-new-suit' },
  ];
  let checks = 0;
  let failures = 0;
  for (const item of cases) {
    const result = evaluateUserCall(item.call, item.board, item.auction, off);
    const matching = result.userCallMatchingRules.find((rule) => rule.id === item.ruleId);
    checks++;
    if (matching === undefined || getNaturalOneNtAdvanceLines(result, matching).length === 0 ||
        (item.call !== 'Pass' && getApplicableCandidateCalls(result)
          .some((candidate) => candidate.call === 'Pass'))) {
      failures++;
      console.error(`FAIL DONT-off responder interference: ${item.name}.`);
    }
  }

  // Responder's 2H consumes the space needed for 2D; no three-level new-suit
  // offer is inferred merely because the original two-level option is gone.
  checks++;
  const restricted = getApplicableCandidateCalls(
    evaluateUserCall('2S', natural, ['1NT', '2C', '2H'], off));
  if (restricted.some((item) => item.call === '2D' || item.call === '3D' ||
      item.call === 'Double' || item.call === 'Redouble')) {
    failures++;
    console.error('FAIL DONT-off new suit used the wrong bidding space or invented Double.');
  }

  // Natural 2NT responder actions await separate analysis, not quiet-auction Pass.
  checks++;
  const unsupportedStatus = getBiddingTurnStatus(natural, ['1NT', '2C', '2NT'], off);
  if (unsupportedStatus.kind !== 'scopeBoundary' ||
      unsupportedStatus.rule.id !== 'advance-natural-vs-1nt-unsupported-responder-boundary') {
    failures++;
    console.error('FAIL DONT-off unreviewed responder action lacked a scope boundary.');
  }

  // Under conventional DONT, these new natural-advance meanings must be inactive.
  checks++;
  const conventional = evaluateUserCall('3H', raised, ['1NT', '2H', 'Double'],
    dontOnSystem);
  if (conventional.applicableRules.some((rule) => rule.id.startsWith('advance-natural-vs-1nt-'))) {
    failures++;
    console.error('FAIL natural DONT-off advances leaked into DONT-on mode.');
  }
  console.log(`${failures} ***FAILURES***. DONT-off intervened advances: ${checks} checks.`);
  return failures;
}

/// Focused direct rule tests, not new practice-deal fixtures. Construct complete
/// four-hand auctions at the advancing stage; longer practice will be added after rebids.
function runDontOffQuietAdvanceTests (): number {
  const off = { ...defaultBiddingSystem, dont: false };
  const north = { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'J98' };
  const east = { S: '84', H: 'KQJT96', D: 'A52', C: '73' };
  const independentNorth = { S: 'KQ4', H: 'A83', D: 'KJ9', C: 'QJ83' };
  const independentEast = { S: '82', H: 'KQJT96', D: 'A5', C: '764' };
  const cases = [
    { name: 'three-card raise', south: { S: '63', H: '2', D: 'K763', C: 'KQ42T5' },
      west: { S: 'T9752', H: '753', D: 'Q84', C: 'A6' }, call: '3H' as Call,
      rule: 'advance-natural-vs-1nt-competitive-raise' },
    { name: 'four-card competitive raise', south: { S: '632', H: '', D: 'K763', C: 'KQ42T5' },
      west: { S: 'T975', H: '7532', D: 'Q84', C: 'A6' }, call: '3H' as Call,
      rule: 'advance-natural-vs-1nt-competitive-raise' },
    { name: '12-HCP misfit Pass', south: { S: '632', H: '32', D: '8763', C: 'QT42' },
      west: { S: 'T975', H: '75', D: 'KQ4', C: 'AK65' }, call: 'Pass' as Call,
      rule: 'advance-natural-vs-1nt-pass' },
    { name: 'strong support boundary', south: { S: '639', H: '2', D: '8763', C: 'Q42T5' },
      west: { S: 'T752', H: '753', D: 'KQ4', C: 'AK6' }, call: 'Pass' as Call,
      rule: 'advance-natural-vs-1nt-strong-support-boundary' },
    { name: 'strong misfit boundary', south: { S: '632', H: '32', D: '8763', C: 'T642' },
      west: { S: 'T975', H: '75', D: 'KQ4', C: 'AKQ5' }, call: 'Pass' as Call,
      rule: 'advance-natural-vs-1nt-strong-misfit-boundary' },
    { name: 'independent seven-card spade offer',
      north: independentNorth, east: independentEast,
      south: { S: '3', H: '742', D: 'T7643', C: 'AK52' },
      west: { S: 'AJT9765', H: '5', D: 'Q82', C: 'T9' }, call: '2S' as Call,
      rule: 'advance-natural-vs-1nt-independent-new-suit' },
    { name: 'six-card suit fails Klinger score',
      north: independentNorth, east: independentEast,
      south: { S: '53', H: '742', D: 'T7643', C: 'AK2' },
      west: { S: 'AJT976', H: '5', D: 'Q82', C: 'T95' }, call: 'Pass' as Call,
      rule: 'advance-natural-vs-1nt-pass' },
  ];
  let failures = 0;
  let checks = 0;
  for (const item of cases) {
    const board = makeRuleTestBoard({ description: item.name, dealer: 'N',
      practiceAuction: ['1NT', '2H', 'Pass'], north: item.north ?? north,
      east: item.east ?? east, south: item.south, west: item.west }).board;
    const auction: Call[] = ['1NT', '2H', 'Pass'];
    const status = getBiddingTurnStatus(board, auction, off);
    const result = evaluateUserCall(item.call, board, auction, off);
    const matches = status.kind === 'scopeBoundary' ? status.rule.id === item.rule :
      result.userCallMatchingRules.some((rule) => rule.id === item.rule);
    checks++;
    if (!matches || getApplicableCandidateCalls(result).some((candidate) =>
        candidate.call === 'Pass' && status.kind === 'scopeBoundary')) {
      failures++;
      console.error(`FAIL DONT-off quiet advance: ${item.name}.`);
    }
    // The independent suit's exact score must be delivered as hand-specific guidance.
    if (item.name === 'independent seven-card spade offer') {
      const lines = getBidExplanationLines({ title: 'Review', call: item.call,
        status, result, handFacts: getHandFacts(board.deal.W), auctionLength: auction.length,
        previewLines: [], seatLabel: 'West', recordedUnjudged: false });
      checks++;
      if (!lines.some((line) => line.includes('suit-quality score 10') &&
                                   line.includes('nonforcing'))) {
        failures++;
        console.error('FAIL DONT-off independent-suit explanation delivery.');
      }
    }
    if (item.name === 'six-card suit fails Klinger score') {
      checks++;
      if (getApplicableCandidateCalls(evaluateUserCall('2S', board, auction, off))
        .some((candidate) => candidate.call === '2S')) {
        failures++;
        console.error('FAIL DONT-off weak independent suit was accepted.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. DONT-off quiet advances: ${checks} checks.`);
  return failures;
}

/// A few natural-defense checks complement the complete practice hands; later-round
/// advances and responder continuations are tested in their own families.
function runDontOffNaturalOvercallTests (): number {
  const off = { ...defaultBiddingSystem, dont: false };
  let checks = 0;
  let failures = 0;

  // Practice selection must never mix DONT and its natural alternative.
  checks++;
  if (getRulesBucketTestDeals('overcall-natural-1nt', off).length !==
        NATURAL_1NT_DEFENSE_TEST_DEALS.length ||
      getRulesBucketTestDeals('overcall-natural-1nt',
        { ...defaultBiddingSystem, dont: true }).length !== 1) {
    failures++;
    console.error('FAIL DONT-off natural-defense practice agreement gating.');
  }

  // A hand with a natural long-suit action may not also qualify for fallback Pass.
  const heartDeal = NATURAL_1NT_DEFENSE_TEST_DEALS[2];
  if (heartDeal === undefined) throw new Error('Missing natural 2H practice hand.');
  const heartBoard = makeRuleTestBoard(heartDeal).board;
  const heart = evaluateUserCall('2H', heartBoard, ['1NT'], off);
  checks++;
  if (!heart.userCallMatchingRules.some((rule) => rule.id === 'overcall-natural-suit-vs-1nt') ||
      getApplicableCandidateCalls(heart).some((item) => item.call === 'Pass') ||
      heart.ruleDiagnostics.some((item) => item.rule.id.startsWith('overcall-dont-'))) {
    failures++;
    console.error('FAIL natural 2H was not preferred over fallback Pass with DONT off.');
  }
  // The active rule must also deliver its own hand evidence and rejected-call reasons.
  checks++;
  const heartRule = heart.userCallMatchingRules.find((rule) =>
    rule.id === 'overcall-natural-suit-vs-1nt');
  const rejectedClub = evaluateUserCall('2C', heartBoard, ['1NT'], off);
  if (heartRule === undefined || getNaturalOvercallSupportLine(heart, heartRule) === null ||
      getNaturalOvercallFailureLines(rejectedClub).length === 0) {
    failures++;
    console.error('FAIL DONT-off natural defense explanation evidence.');
  }
  checks++;
  const pass = evaluateUserCall('Pass', heartBoard, ['1NT'], off);
  if (pass.userCallMatchingRules.length > 0) {
    failures++;
    console.error('FAIL qualifying natural 2H also accepted fallback Pass.');
  }

  // A 5-4 two-suit DONT hand has no executable natural call, but can compare agreements.
  const misfitDeal = NATURAL_1NT_DEFENSE_TEST_DEALS[4];
  if (misfitDeal === undefined) throw new Error('Missing natural Pass practice hand.');
  const misfitBoard = makeRuleTestBoard(misfitDeal).board;
  const misfit = evaluateUserCall('Pass', misfitBoard, ['1NT'], off);
  checks++;
  const passCandidate = misfit.ruleDiagnostics.find((item) =>
    item.rule.id === 'overcall-pass-natural-vs-1nt')?.candidates[0];
  if (!misfit.userCallMatchingRules.some((rule) => rule.id === 'overcall-pass-natural-vs-1nt') ||
      passCandidate?.callEvidence?.dontComparison?.call !== '2H') {
    failures++;
    console.error('FAIL natural Pass or its actual DONT comparison.');
  }

  // A sound six-card suit is not enough when the entire hand has fewer than 7 HCP.
  const { board: weakBoard } = makeRuleTestBoard({
    description: 'Six good hearts but only six HCP with DONT disabled.',
    dealer: 'W', practiceAuction: ['1NT', 'Pass'],
    north: { S: '84', H: 'KJT986', D: 'Q52', C: '73' },
    south: { S: 'T975', H: '753', D: '864', C: 'T65' },
  });
  checks++;
  if (evaluateUserCall('2H', weakBoard, ['1NT'], off).userCallMatchingRules.some(
      (rule) => rule.id === 'overcall-natural-suit-vs-1nt')) {
    failures++;
    console.error('FAIL DONT-off natural defense accepted only six HCP.');
  }

  // A strong balanced 19-HCP defender has no automatic Pass or penalty Double.
  const { board: strongBoard } = makeRuleTestBoard({
    description: 'Strong DONT-off defender with no six-card suit.',
    dealer: 'W', practiceAuction: ['1NT', 'Pass'],
    north: { S: 'AKQ4', H: 'AJ94', D: 'K83', C: 'Q5' },
    south: { S: '876', H: '876', D: '765', C: '8764' },
  });
  const strong = getBiddingTurnStatus(strongBoard, ['1NT'], off);
  checks++;
  if (strong.kind !== 'scopeBoundary' ||
      strong.rule.id !== 'overcall-boundary-strong-natural-vs-1nt' ||
      getApplicableCandidateCalls(evaluateUserCall('Pass', strongBoard, ['1NT'], off))
        .some((item) => item.call === 'Pass')) {
    failures++;
    console.error('FAIL strong DONT-off hand without a natural suit should reach a boundary.');
  }

  console.log(`${failures} ***FAILURES***. Natural DONT-off direct defense: ${checks} checks.`);
  return failures;
}

/// DONT checks protect the family boundary rather than duplicating every practice deal.
/// The convention is direct-seat only here, requires the modeled shape/strength, and stops when
/// responder or opener competes instead of passing through the basic relay.
function runDontBoundaryTests (): number {
  const seed = DONT_1NT_DEFENSE_TEST_DEALS[0];
  if (seed === undefined) {
    console.error('FAIL DONT boundaries need a practice deal.');
    return 1;
  }
  const { board } = makeRuleTestBoard(seed);
  let checks = 0;
  let failures = 0;

  checks += 1;
  if (getNextBiddingRuleStage(board.dealer, ['1NT', 'Double', 'Pass', '2C', 'Pass'], defaultBiddingSystem) !==
      'overcallerRebid') {
    failures += 1;
    console.error('FAIL DONT relay should reach the overcaller-rebid stage.');
  }

  checks += 1;
  const suitOpeningCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', board, ['1D'], dontOnSystem));
  if (suitOpeningCandidates.some(({ rule }) => rule.id.startsWith('overcall-dont-'))) {
    failures += 1;
    console.error('FAIL DONT direct rules leaked into a suit opening.');
  }

  const { board: weakBoard } = makeRuleTestBoard({
    description: 'Six-card DONT suit below the app strength floor.',
    dealer: 'W', practiceAuction: ['1NT', 'Pass'],
    north: { S: '84', H: 'KJT986', D: 'Q52', C: '73' },
    south: { S: 'T975', H: '753', D: '864', C: 'T65' },
  });
  checks += 1;
  const weakCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', weakBoard, ['1NT'], dontOnSystem));
  if (weakCandidates.some(({ rule }) => rule.id === 'overcall-dont-single-suit-double')) {
    failures += 1;
    console.error('FAIL DONT one-suit Double survived below 7 HCP.');
  }

  const { board: fourFourBoard } = makeRuleTestBoard({
    description: 'Four-four shape is below the modeled DONT two-suit minimum.',
    dealer: 'W', practiceAuction: ['1NT', 'Pass'],
    north: { S: '82', H: 'KQJ9', D: '752', C: 'AT98' },
    south: { S: 'T975', H: '753', D: 'Q84', C: 'K65' },
  });
  checks += 1;
  const fourFourCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2C', fourFourBoard, ['1NT'], dontOnSystem));
  if (fourFourCandidates.some(({ rule }) => rule.id === 'overcall-dont-clubs-plus-higher')) {
    failures += 1;
    console.error('FAIL DONT 2C survived with only 4-4 shape.');
  }

  checks += 1;
  const interferenceCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2C', board, ['1NT', 'Double', '2C'], dontOnSystem));
  if (interferenceCandidates.some(({ rule }) => rule.id === 'advance-dont-pass-or-correct')) {
    failures += 1;
    console.error('FAIL DONT advance survived responder interference.');
  }

  checks += 1;
  const openerCompetes = getApplicableCandidateCalls(evaluateUserCall(
    '2H', board, ['1NT', 'Double', 'Pass', '2C', '2D'], dontOnSystem));
  if (openerCompetes.some(({ rule }) => rule.id === 'overcaller-rebid-dont-pass-or-correct')) {
    failures += 1;
    console.error('FAIL DONT relay correction survived opener competition.');
  }

  // Agreement gating must remove conventional DONT candidates and their practice deals
  // without changing the default-on DONT rule matches.
  const dontOff = { ...dontOnSystem, dont: false };
  const majorsDeal = DONT_1NT_DEFENSE_TEST_DEALS[5];
  checks++;
  if (majorsDeal === undefined) {
    failures++;
    console.error('FAIL missing DONT two-major practice deal.');
  } else {
    const majorsBoard = makeRuleTestBoard(majorsDeal).board;
    const enabled = evaluateUserCall('2H', majorsBoard, ['1NT'], dontOnSystem);
    const disabled = evaluateUserCall('2H', majorsBoard, ['1NT'], dontOff);
    if (!enabled.userCallMatchingRules.some((rule) => rule.id === 'overcall-dont-majors') ||
        disabled.applicableRules.some((rule) => rule.id.startsWith('overcall-dont-'))) {
      failures++;
      console.error('FAIL DONT direct overcalls were not gated by the active agreement.');
    }
  }

  checks++;
  const on = { ...dontOnSystem, dont: true };
  const routedDontDeals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) =>
    bucket.deals.filter((deal) => DONT_1NT_DEFENSE_TEST_DEALS.includes(deal)));
  if (routedDontDeals.length !== DONT_1NT_DEFENSE_TEST_DEALS.length ||
      !routedDontDeals.every((deal) => isPracticeDealCompatible(deal, on) &&
                                      !isPracticeDealCompatible(deal, dontOff)) ||
      RULE_TEST_DEAL_BUCKETS.some((bucket) => bucket.id.includes('dont'))) {
    failures++;
    console.error('FAIL DONT practice deals did not follow the selected agreement.');
  }

  const dontResponderDeal = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.find((deal) =>
    deal.expectedResponseCalls?.some((item) => item.ruleIds.includes(
      'respond-after-dont-majors-natural-minor')) === true);
  checks++;
  if (dontResponderDeal === undefined ||
      isPracticeDealCompatible(dontResponderDeal, dontOff) ||
      !isPracticeDealCompatible(dontResponderDeal, dontOnSystem)) {
    failures++;
    console.error('FAIL DONT-only responder practice was not agreement gated.');
  }

  console.log(`${failures} ***FAILURES***. DONT boundaries: ${checks} checks.`);
  console.log('  Keeps compact DONT in the direct strong-1NT auction, enforces the modeled');
  console.log('  shape/strength floor, and stops the pass-or-correct path after interference.\n');
  return failures;
}
/// Test initial DONT instructional evidence for each supported treatment and representative
/// near misses. Use the saved hands without changing the original practice-deal corpus.
function runDontInitialExplanationTests (): number {
  let checks = 0;
  let failures = 0;
  const deals = DONT_1NT_DEFENSE_TEST_DEALS;
  for (const deal of deals) {
    const expected = deal.expectedOvercallCalls?.[0];
    if (expected === undefined || expected.call === 'Pass') continue;
    const board = makeRuleTestBoard(deal).board;
    const result = evaluateUserCall(expected.call, board, ['1NT'], dontOnSystem);
    const rule = result.userCallMatchingRules.find((item) => expected.ruleIds.includes(item.id));
    const candidate = result.ruleDiagnostics.find(({ rule: item }) => item.id === rule?.id)
      ?.candidates.find(({ call }) => call === expected.call);
    const positive = rule === undefined ? null : getDontInitialSupportLine(result, rule);
    checks += 1;
    if (positive === null || candidate?.callEvidence?.dontInitial === undefined ||
        getDontInitialFailureLines(result).length !== 0) {
      failures += 1;
      console.error(`FAIL initial DONT qualifying explanation: ${deal.description}`);
    }
  }

  const mistaken: { dealIndex: number; call: Call }[] = [
    { dealIndex: 1, call: '2H' },
    { dealIndex: 2, call: 'Double' },
    { dealIndex: 4, call: '2C' },
    { dealIndex: 5, call: '2D' },
    { dealIndex: 6, call: 'Double' },
  ];
  for (const test of mistaken) {
    const deal = deals[test.dealIndex];
    if (deal === undefined) continue;
    const board = makeRuleTestBoard(deal).board;
    const result = evaluateUserCall(test.call, board, ['1NT'], dontOnSystem);
    const negative = getDontInitialFailureLines(result);
    checks += 1;
    if (result.userCallMatchingRules.length > 0 || negative.length === 0) {
      failures += 1;
      console.error(`FAIL initial DONT mistaken ${test.call} with ${deal.description}`);
    }
  }

  const synthetic: { name: string; north: RuleTestDeal['north']; call: Call }[] = [
    { name: '6 HCP but good six-card hearts', call: 'Double',
      north: { S: '84', H: 'KQJT96', D: '852', C: '73' } },
    { name: '4-4 two-suit shape', call: '2C',
      north: { S: '82', H: 'KQJ9', D: '752', C: 'AT98' } },
    { name: 'Six hearts with inadequate honor quality', call: 'Double',
      north: { S: '84', H: '976432', D: 'AKQ', C: '73' } },
    { name: 'Five clubs and four hearts, weak club honors', call: '2C',
      north: { S: '84', H: 'A765', D: 'KQ', C: 'J9876' } },
  ];
  for (const test of synthetic) {
    // Construct a separate, non-overlapping second hand; these are synthetic tests,
    // not additional saved practice deals.
    const unused = (suit: 'S' | 'H' | 'D' | 'C', count: number): string =>
      'AKQJT98765432'.split('').filter((rank) => !test.north[suit].includes(rank))
        .slice(0, count).join('');
    const board = makeRuleTestBoard({
      description: test.name, dealer: 'W', practiceAuction: ['1NT', 'Pass'],
      north: test.north,
      south: { S: unused('S', 4), H: unused('H', 3),
               D: unused('D', 3), C: unused('C', 3) },
    }).board;
    const result = evaluateUserCall(test.call, board, ['1NT'], dontOnSystem);
    const lines = getDontInitialFailureLines(result);
    checks += 1;
    if (result.userCallMatchingRules.length !== 0 || lines.length === 0) {
      failures += 1;
      console.error(`FAIL DONT initial explanation boundary: ${test.name}`);
    }
  }

  const sample = deals[1];
  if (sample !== undefined) {
    const board = makeRuleTestBoard(sample).board;
    const unrelated = evaluateUserCall('2H', board, ['1D'], dontOnSystem);
    checks += 1;
    if (getDontInitialFailureLines(unrelated).length !== 0 ||
        unrelated.userCallMatchingRules.some((rule) =>
          getDontInitialSupportLine(unrelated, rule) !== null)) {
      failures += 1;
      console.error('FAIL initial DONT explanation leaked into natural suit defense.');
    }
  }
  console.log(`${failures} ***FAILURES***. DONT initial explanations: ${checks} checks.\n`);
  return failures;
}
/// Verify the checked suit honors reach direct-overcall explanations without
/// inventing an honor requirement for a six-card one-level suit overcall.
function runStage7ASuitHonorEvidenceTests (): number {
  const cases: { bucket: string; index: number; ruleId: string;
    kind: 'natural' | 'weakTwo' | 'jump' | 'dont'; lengthOnly?: boolean }[] = [
    { bucket: 'overcall-simple', index: 1, ruleId: 'overcall-simple-suit-at-one-level', kind: 'natural' },
    { bucket: 'overcall-simple', index: 3, ruleId: 'overcall-simple-suit-at-two-level', kind: 'natural' },
    { bucket: 'opener-after-interference', index: 24,
      ruleId: 'overcall-simple-suit-at-one-level', kind: 'natural', lengthOnly: true },
    { bucket: 'overcall-weak-two-defense', index: 1,
      ruleId: 'overcall-weak-two-natural-suit-at-two-level', kind: 'weakTwo' },
    { bucket: 'overcall-weak-two-defense', index: 3,
      ruleId: 'overcall-weak-two-natural-suit-at-three-level', kind: 'weakTwo' },
    { bucket: 'overcall-preemptive-jump', index: 0,
      ruleId: 'overcall-preemptive-jump-at-two-level', kind: 'jump' },
    { bucket: 'overcall-preemptive-jump', index: 2,
      ruleId: 'overcall-preemptive-jump-at-three-level', kind: 'jump' },
    { bucket: 'overcall-preemptive-jump', index: 3,
      ruleId: 'overcall-preemptive-jump-at-four-level', kind: 'jump' },
    { bucket: 'dont-source', index: 1,
      ruleId: 'overcall-dont-single-suit-double', kind: 'dont' },
    { bucket: 'dont-source', index: 2,
      ruleId: 'overcall-dont-clubs-plus-higher', kind: 'dont' },
    { bucket: 'dont-source', index: 4,
      ruleId: 'overcall-dont-diamonds-plus-major', kind: 'dont' },
    { bucket: 'dont-source', index: 5,
      ruleId: 'overcall-dont-majors', kind: 'dont' },
    { bucket: 'dont-source', index: 6,
      ruleId: 'overcall-dont-natural-spades', kind: 'dont' },
  ];
  let failures = 0;
  for (const example of cases) {
    const deal = example.bucket === 'dont-source' ? DONT_1NT_DEFENSE_TEST_DEALS[example.index] :
      RULE_TEST_DEAL_BUCKETS.find((item) => item.id === example.bucket)?.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 1);
    const call = deal.practiceAuction[1];
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(call, board, auction, system);
    const rule = result.userCallMatchingRules.find(({ id }) => id === example.ruleId);
    const diagnostic = result.ruleDiagnostics.find(({ rule: item }) =>
      item.id === example.ruleId);
    const info = diagnostic?.candidates.find((item) => item.call === call)
      ?.callEvidence?.dontInitial;
    const examined = example.kind === 'natural'
      ? diagnostic?.callEvidence?.naturalOvercallSuit?.find((item) => item.call === call)
      : example.kind === 'weakTwo'
        ? diagnostic?.callEvidence?.weakTwoSuit?.find((item) => item.call === call)
        : example.kind === 'jump'
          ? diagnostic?.callEvidence?.jumpOvercallSuit?.find((item) => item.call === call)
          : info?.qualityHonors.find((item) => item.suit ===
              (info.singleSuit ?? info.twoSuits?.find((suit) =>
                info.qualitySuits.includes(suit))));
    const seat = getSeatAtOffset(board.dealer, 1);
    const suit = example.kind === 'dont'
      ? info?.singleSuit ?? info?.twoSuits?.find((item) => info.qualitySuits.includes(item))
      : call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    const actualHonors = suit === undefined ? [] :
      (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
        board.deal[seat].cards.some((card) => card.suit === suit && card.rank === rank));
    const topThree = actualHonors.filter((rank) =>
      rank === 'A' || rank === 'K' || rank === 'Q').length;
    const expectedStandard = example.lengthOnly ? null :
      topThree >= 2 ? 'twoTopThree' : 'threeTopFive';
    const supportedLine = rule === undefined ? null : example.kind === 'natural'
      ? getNaturalOvercallSupportLine(result, rule)
      : example.kind === 'weakTwo'
        ? getWeakTwoOvercallSupportLine(result, rule)
        : example.kind === 'jump'
          ? getJumpOvercallSupportLine(result, rule)
          : getDontInitialSupportLine(result, rule);
    const panel = getBidExplanationLines({
      title: 'Review', call, result, status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (rule === undefined || examined === undefined ||
        examined.honors.join(',') !== actualHonors.join(',') ||
        examined.qualityStandard !== expectedStandard ||
        supportedLine === null || !panel.includes(supportedLine)) {
      failures++;
      console.error(`FAIL Stage 7A honor evidence/delivery: ${example.bucket}/${example.index} ${call}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Stage 7A suit honors: ${cases.length} checks.\n`);
  return failures;
}

/// Protect the hand-specific explanations for natural suit and 2NT defenses to weak twos.
/// What-if hands are separate from saved practice deals and have no duplicate cards.
function runWeakTwoOvercallExplanationTests (): number {
  let checks = 0;
  let failures = 0;
  const expected = WEAK_TWO_DEFENSE_TEST_DEALS;
  for (const index of [1, 2, 3, 6]) {
    const deal = expected[index];
    if (deal === undefined) continue;
    const recorded = deal.expectedOvercallCalls?.[0];
    if (recorded === undefined) continue;
    const result = evaluateUserCall(recorded.call, makeRuleTestBoard(deal).board,
      deal.practiceAuction.slice(0, 1), defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find(({ id }) => recorded.ruleIds.includes(id));
    const line = rule === undefined ? null : getWeakTwoOvercallSupportLine(result, rule);
    checks += 1;
    if (line === null || line.length === 0 ||
        getWeakTwoOvercallFailureLines(result).length !== 0) {
      failures += 1;
      console.error(`FAIL weak-two overcall positive explanation: ${deal.description}`);
    }
  }

  const original = expected[1];
  const weakPass = expected[0];
  if (original !== undefined && weakPass !== undefined) {
    const hand = makeRuleTestBoard(original).board;
    const jump = evaluateUserCall('3H', hand, ['2D'], defaultBiddingSystem);
    const jumpLines = getWeakTwoOvercallFailureLines(jump);
    checks += 1;
    const economical = evaluateUserCall('2H', hand, ['2D'], defaultBiddingSystem);
    if (jumpLines.length === 0 || jump.userCallMatchingRules.length !== 0 ||
        !economical.userCallMatchingRules.some(({ id }) =>
          id === 'overcall-weak-two-natural-suit-at-two-level')) {
      failures++;
      console.error('FAIL weak-two jump explanation must mention qualified non-jump 2H.');
    }
    const missed = evaluateUserCall('2H', makeRuleTestBoard(weakPass).board,
      ['2D'], defaultBiddingSystem);
    checks += 1;
    if (missed.userCallMatchingRules.length !== 0 ||
        getWeakTwoOvercallFailureLines(missed).length === 0) {
      failures++;
      console.error('FAIL weak-two deficient-length explanation.');
    }
  }

  // Construct a valid complete board without introducing practice-deal edits.
  const build = (name: string, hand: { S: string; H: string; D: string; C: string }) => {
    const ranks = 'AKQJT98765432';
    const unused = (suit: 'S' | 'H' | 'D' | 'C', count: number): string =>
      [...ranks].filter((rank) => !hand[suit].includes(rank)).slice(0, count).join('');
    return makeRuleTestBoard({
      description: name, dealer: 'W', practiceAuction: ['2D', 'Pass'],
      north: hand,
      south: { S: unused('S', 4), H: unused('H', 3),
               D: unused('D', 3), C: unused('C', 3) },
    }).board;
  };
  const cases: { name: string; hand: { S: string; H: string; D: string; C: string };
                 auction: Call[]; bid: Call }[] = [
    { name: 'good hearts below 13 points', bid: '2H', auction: ['2D'],
      hand: { S: 'A7', H: 'KQJ98', D: '63', C: 'T976' } },
    { name: 'strong overcaller should double', bid: '2H', auction: ['2D'],
      hand: { S: 'AK', H: 'AKQJT', D: 'Q7', C: 'T982' } },
    { name: 'weak suit honors', bid: '2H', auction: ['2D'],
      hand: { S: 'AQ', H: 'J9876', D: 'K74', C: 'T52' } },
    { name: 'three-level suit too short', bid: '3H', auction: ['2S'],
      hand: { S: 'A4', H: 'AKJT9', D: 'Q76', C: '982' } },
    { name: 'natural 2NT lacks stopper', bid: '2NT', auction: ['2D'],
      hand: { S: 'AKJ4', H: 'Q96', D: '754', C: 'AJ6' } },
    { name: 'natural 2NT needs balanced distribution', bid: '2NT', auction: ['2D'],
      hand: { S: 'AKJ84', H: 'Q976', D: 'A4', C: 'J7' } },
    { name: 'natural 2NT below range', bid: '2NT', auction: ['2D'],
      hand: { S: 'KJ84', H: 'Q96', D: 'A54', C: 'J76' } },
  ];
  for (const c of cases) {
    const result = evaluateUserCall(c.bid, build(c.name, c.hand), c.auction,
      defaultBiddingSystem);
    const lines = getWeakTwoOvercallFailureLines(result);
    checks++;
    if (result.userCallMatchingRules.length !== 0 || lines.length === 0) {
      failures++;
      console.error(`FAIL weak-two overcall explanation: ${c.name}: ${lines.join(' ')}`);
    }
  }
  const unrelated = evaluateUserCall('2H',
    makeRuleTestBoard(expected[1]!).board, ['1S'], defaultBiddingSystem);
  checks++;
  if (getWeakTwoOvercallFailureLines(unrelated).length !== 0 ||
      unrelated.userCallMatchingRules.some((rule) =>
        getWeakTwoOvercallSupportLine(unrelated, rule) !== null)) {
    failures++;
    console.error('FAIL weak-two explanation leaked into one-level opening defenses.');
  }
  console.log(`${failures} ***FAILURES***. Weak-two direct-overcall explanations: ${checks} checks.\n`);
  return failures;
}
/// C3: a missing direct-seat defense is an explicit explanatory boundary, not an
/// automatic Pass.  The ordinary fallback Pass and actual DONT/overcall actions retain priority.
function runUnmodeledDirectDefenseBoundaryTests (): number {
  const weak = { S: '987', H: 'J876', D: '963', C: '854' };
  const strongBalanced = { S: 'AK7', H: 'KQ4', D: 'AJ6', C: 'Q742' }; // 19 HCP
  const strongDont = { S: 'AK7', H: 'KQJ987', D: 'AJ', C: 'Q4' }; // 20 HCP, six good hearts
  const naturalOvercall = { S: 'AKQJ6', H: '84', D: 'J963', C: '85' };
  // Construct the other seats from the unused deck, so every diagnostic case has
  // a legal 52-card deal without asserting unrealistic prior bidding for the opponents.
  const makeBoard = (name: string, east: typeof weak, auction: Call[], dealer: 'N' | 'W' = 'N') => {
    const suits = ['S', 'H', 'D', 'C'] as const;
    const remaining = suits.flatMap((suit) => [...'AKQJT98765432'].map((rank) =>
      [suit, rank] as const).filter(([, rank]) => !east[suit].includes(rank)));
    const toHand = (cards: typeof remaining) => {
      const hand = { S: '', H: '', D: '', C: '' };
      for (const [suit, rank] of cards) hand[suit] += rank;
      return hand;
    };
    return makeRuleTestBoard({ description: name, dealer, practiceAuction: auction,
      east, north: toHand(remaining.slice(0, 13)), south: toHand(remaining.slice(13, 26)) });
  };
  const cases: {
    name: string;
    auction: Call[];
    east: typeof weak;
    expectedStatus: ReturnType<typeof getBiddingTurnStatus>['kind'];
    expectedBoundary?: string;
    expectedCall?: Call;
    expectedRule?: string;
    dealer?: 'N' | 'W';
  }[] = [
    { name: 'ordinary weak direct seat', auction: ['1D'], east: weak,
      expectedStatus: 'supported', expectedCall: 'Pass',
      expectedRule: 'overcall-pass-no-qualifying-action' },
    { name: 'ordinary constructive action suppresses Pass', auction: ['1D'],
      east: naturalOvercall, expectedStatus: 'supported', expectedCall: '1S',
      expectedRule: 'overcall-simple-suit-at-one-level' },
    { name: 'ordinary 1NT defense Pass', auction: ['1NT'], east: weak,
      expectedStatus: 'supported', expectedCall: 'Pass',
      expectedRule: 'overcall-pass-no-qualifying-action' },
    { name: '19 HCP balanced after opposing 1NT', auction: ['1NT'], east: strongBalanced,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-strong-hand-vs-1nt' },
    { name: '20 HCP strong DONT eligible', auction: ['1NT'], east: strongDont,
      expectedStatus: 'supported', expectedCall: 'Double',
      expectedRule: 'overcall-dont-single-suit-double' },
    { name: '19 HCP after 1NT with nondealer opening', auction: ['Pass', '1NT'],
      east: strongBalanced, expectedStatus: 'scopeBoundary',
      expectedBoundary: 'overcall-boundary-strong-hand-vs-1nt', dealer: 'W' },
    { name: 'strong artificial 2C defense', auction: ['2C'], east: weak,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-strong-2c-opening' },
    { name: 'strong 2NT defense', auction: ['2NT'], east: strongBalanced,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-strong-2nt-opening' },
    { name: 'three-level preempt 3C', auction: ['3C'], east: weak,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-three-level-preempt' },
    { name: 'three-level preempt 3S', auction: ['3S'], east: strongBalanced,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-three-level-preempt' },
    { name: 'high-level opening 3NT', auction: ['3NT'], east: weak,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-very-high-opening' },
    { name: 'high-level opening 4H', auction: ['4H'], east: weak,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-very-high-opening' },
    { name: 'high-level opening 5D', auction: ['5D'], east: strongBalanced,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-very-high-opening' },
    { name: 'high-level opening 7NT', auction: ['7NT'], east: weak,
      expectedStatus: 'scopeBoundary', expectedBoundary: 'overcall-boundary-very-high-opening' },
    { name: 'ordinary weak-two Pass remains', auction: ['2H'], east: weak,
      expectedStatus: 'supported', expectedCall: 'Pass',
      expectedRule: 'overcall-pass-no-qualifying-action' },
  ];
  let failures = 0;
  for (const test of cases) {
    const { board } = makeBoard(test.name, test.east, test.auction, test.dealer ?? 'N');
    const status = getBiddingTurnStatus(board, test.auction, dontOnSystem);
    const result = evaluateUserCall('Pass', board, test.auction, dontOnSystem);
    const candidates = getApplicableCandidateCalls(result);
    const boundary = status.kind === 'scopeBoundary' ? status.rule.id : null;
    const expectedAction = candidates.some(({ call, rule }) =>
      call === test.expectedCall && rule.id === test.expectedRule);
    const hasFallbackPass = candidates.some(({ rule }) =>
      rule.id === 'overcall-pass-no-qualifying-action');
    const fallback = result.ruleDiagnostics.find(({ rule }) =>
      rule.id === 'overcall-pass-no-qualifying-action')?.candidates.find(({ call }) => call === 'Pass');
    const suppression = test.name === 'ordinary constructive action suppresses Pass'
      ? 'constructiveCall' : undefined;
    const good = status.kind === test.expectedStatus &&
      fallback?.callEvidence?.fallbackPassSuppression === suppression &&
      (test.expectedBoundary === undefined
        ? expectedAction && (test.expectedCall === 'Pass' || !hasFallbackPass)
        : boundary === test.expectedBoundary && candidates.length === 0);
    if (suppression === 'constructiveCall') {
      const explanationInput = {
        title: 'Review', call: 'Pass' as const, result, status,
        handFacts: getHandFacts(board.deal.E), auctionLength: test.auction.length,
        previewLines: [], seatLabel: 'E' as const, recordedUnjudged: false,
      };
      const before = getBidExplanationLines(explanationInput);
      result.telemetryLines.length = 0;
      for (const diagnostic of result.ruleDiagnostics) {
        diagnostic.telemetryLines.length = 0;
        for (const candidate of diagnostic.candidates) candidate.telemetryLines.length = 0;
      }
      const after = getBidExplanationLines(explanationInput);
      if (!before.some((line) => line.includes('1S') &&
          line.includes('[overcall-pass-no-qualifying-action]')) ||
          JSON.stringify(before) !== JSON.stringify(after)) {
        failures++;
        console.error('FAIL C3: competitive Pass explanation missing or dependent on telemetry.');
      }
    }
    if (!good) {
      failures++;
      console.error(`FAIL C3 ${test.name}: status ${status.kind}, boundary ${boundary ?? '-'}, ` +
        `candidates ${candidates.map(({ call, rule }) => `${call}:${rule.id}`).join(', ')}.`);
    }
  }
  // A natural fourth-seat balancing decision must not be mistaken for a direct defense boundary.
  const { board: balancingBoard } = makeBoard('C3 balancing stays separate',
    strongBalanced, ['1H', 'Pass', 'Pass']);
  const balancing = getBiddingTurnStatus(balancingBoard,
    ['1H', 'Pass', 'Pass'], dontOnSystem);
  if (balancing.kind === 'scopeBoundary' &&
      balancing.rule.id.startsWith('overcall-boundary-')) {
    failures++;
    console.error('FAIL C3: direct-seat defense boundary leaked into fourth-seat balancing.');
  }
  console.log(`${failures} ***FAILURES***. C3 omitted direct defenses: ` +
    `${cases.length + 1} targeted checks.\n`);
  return failures;
}
/// Verify evaluated direct Pass, balancing honors, and rejected-suit feedback.
/// Check hand facts and panel delivery without asserting English wording.
function runStage7BOvercallAndBalancingExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  for (const example of [
    { bucket: 'dont-source', index: 0 },
    { bucket: 'overcall-simple', index: 0 },
    { bucket: 'overcall-weak-two-defense', index: 0 },
  ]) {
    checks++;
    const deal = example.bucket === 'dont-source' ? DONT_1NT_DEFENSE_TEST_DEALS[example.index] :
      RULE_TEST_DEAL_BUCKETS.find((item) => item.id === example.bucket)?.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 1);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('Pass', board, auction, system);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'overcall-pass-no-qualifying-action');
    const seat = getSeatAtOffset(board.dealer, 1);
    const hcp = result.ruleDiagnostics.find((item) => item.rule.id === rule?.id)
      ?.candidates.find((item) => item.call === 'Pass')
      ?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    const line = rule === undefined ? null : getDirectOvercallPassSupportLine(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Review', call: 'Pass', result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: 1,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (rule === undefined || hcp?.kind !== 'hcp' || !hcp.passed ||
        hcp.actual !== getHandFacts(board.deal[seat]).hcp ||
        line === null || !delivered.includes(line) ||
        getApplicableCandidateCalls(result).some((item) => item.call !== 'Pass')) {
      failures++;
      console.error('FAIL Stage 7B direct Pass: ' + example.bucket + '/' + example.index);
    }
  }
  for (const [index, ruleId] of [
    [0, 'balance-natural-one-level-suit'],
    [1, 'balance-natural-two-level-suit'],
  ] as const) {
    checks++;
    const deal = BALANCING_TEST_DEALS[index]!;
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 3);
    const call = deal.practiceAuction[3]!;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === ruleId);
    const evidence = result.ruleDiagnostics.find((item) => item.rule.id === ruleId)
      ?.callEvidence?.balancingSuit?.find((item) => item.call === call);
    const seat = getSeatAtOffset(board.dealer, 3);
    const hand = board.deal[seat];
    const suit = call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    const honors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
      hand.cards.some((card) => card.suit === suit && card.rank === rank));
    const line = rule === undefined ? null : getBalancingCallSupportLine(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Review', call, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(hand), auctionLength: 3,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (rule === undefined || evidence === undefined || !evidence.passed ||
        evidence.length !== getHandFacts(hand).lengths[suit] ||
        evidence.honors.join(',') !== honors.join(',') ||
        evidence.qualityStandard === null || line === null || !delivered.includes(line)) {
      failures++;
      console.error('FAIL Stage 7B balancing honors: ' + index);
    }
  }
  for (const example of [
    { index: 0, call: '1S' as Call, balancing: false },
    { index: 0, call: '2C' as Call, balancing: false },
    { index: 0, call: '1H' as Call, balancing: true },
    { index: 0, call: '2C' as Call, balancing: true },
  ]) {
    checks++;
    const deal = example.balancing ? BALANCING_TEST_DEALS[example.index] :
      RULE_TEST_DEAL_BUCKETS.find((item) => item.id === 'overcall-simple')
        ?.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, example.balancing ? 3 : 1);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.call, board, auction, system);
    const evidence = result.ruleDiagnostics.flatMap((item) => example.balancing
      ? item.callEvidence?.balancingSuit ?? [] : item.callEvidence?.naturalOvercallSuit ?? [])
      .find((item) => item.call === example.call);
    const seat = getSeatAtOffset(board.dealer, auction.length);
    const suit = example.call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    const lines = example.balancing ? getBalancingCallFailureLines(result) :
      getNaturalOvercallFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'Review', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 || evidence === undefined ||
        evidence.length !== getHandFacts(board.deal[seat]).lengths[suit] ||
        lines.length === 0 || lines.some((line) => !delivered.includes(line))) {
      failures++;
      console.error('FAIL Stage 7B rejected natural suit: ' + example.call);
    }
  }
  checks++;
  const strong = BALANCING_TEST_DEALS[4]!;
  const board = makeRuleTestBoard(strong).board;
  const auction = strong.practiceAuction.slice(0, 3);
  const result = evaluateUserCall('Double', board, auction,
    { ...defaultBiddingSystem, ...strong.requiredSystem });
  const rule = result.userCallMatchingRules.find((item) =>
    item.id === 'balance-strong-double');
  if (rule === undefined || getBalancingDoubleSupportLine(result, rule) === null) {
    failures++;
    console.error('FAIL Stage 7B strong balancing Double.');
  }
  console.log(failures + ' ***FAILURES***. Stage 7B evidence/delivery: ' + checks + ' checks.\n');
  return failures;
}

/// Keep fourth-seat practice honest: BOTH intervening Passes must be sound according
/// to the current rules, not merely preloaded calls to reach the balancing lesson.
function runBalancingAuctionAndDealTests (): number {
  let failures = 0;
  let checks = 0;
  for (const deal of BALANCING_TEST_DEALS) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const opening = deal.practiceAuction[0]!;
    const openingCandidates = getApplicableCandidateCalls(evaluateUserCall(opening, board,
      [], system));
    checks += 1;
    if (openingCandidates[0]?.call !== opening) {
      failures += 1;
      console.error(`FAIL balancing deal opening ${deal.description}: ` +
        `${formatCandidates(openingCandidates)}`);
    }
    for (const prefix of [[opening], [opening, 'Pass']] as Call[][]) {
      const candidates = getApplicableCandidateCalls(evaluateUserCall('Pass', board,
        prefix, system));
      checks += 1;
      if (candidates.length !== 1 || candidates[0]?.call !== 'Pass') {
        failures += 1;
        console.error(`FAIL balancing deal unsupported intervening Pass: ${deal.description}, ` +
          `${prefix.join(' ')} -> ${formatCandidates(candidates)}`);
      }
    }
    const decision = evaluateUserCall(deal.practiceAuction[3]!, board,
      deal.practiceAuction.slice(0, 3), system);
    const calls = getApplicableCandidateCalls(decision);
    checks += 1;
    if (getNextBiddingRuleStage(board.dealer, deal.practiceAuction.slice(0, 3), defaultBiddingSystem) !== 'balancing' ||
        !calls.some(({ call }) => call === deal.practiceAuction[3]) ||
        calls.some(({ rule }) => rule.id.startsWith('overcall-'))) {
      failures += 1;
      console.error(`FAIL balancing stage/direct-seat isolation: ${deal.description}, ` +
        `${formatCandidates(calls)}`);
    }
  }
  // Only an opposing one-level SUIT opening and exactly two intervening Passes qualify.
  const seatCases: { auction: Call[]; expected: ReturnType<typeof getNextBiddingRuleStage> }[] = [
    { auction: ['1H', 'Pass', 'Pass'], expected: 'balancing' },
    { auction: ['Pass', '1D', 'Pass', 'Pass'], expected: 'balancing' },
    { auction: ['1H'], expected: 'overcalling' },
    { auction: ['1H', 'Pass', '2H'], expected: 'sandwichOvercalling' },
    { auction: ['1NT', 'Pass', 'Pass'], expected: null },
    { auction: ['2H', 'Pass', 'Pass'], expected: null },
    { auction: ['1H', 'Pass', 'Pass', 'Pass'], expected: null },
    { auction: ['1H', 'Double', 'Pass'], expected: 'advancing' },
  ];
  for (const { auction, expected } of seatCases) {
    checks += 1;
    if (getNextBiddingRuleStage('W', auction, defaultBiddingSystem) !== expected) {
      failures += 1;
      console.error(`FAIL balancing stage for ${auction.join(' ')}: ` +
        `expected ${expected}, got ${getNextBiddingRuleStage('W', auction, defaultBiddingSystem)}.`);
    }
  }
  const ntDeal = BALANCING_TEST_DEALS.find((deal) => deal.practiceAuction[3] === '1NT')!;
  const ntCandidates = getApplicableCandidateCalls(evaluateUserCall('1NT',
    makeRuleTestBoard(ntDeal).board, ntDeal.practiceAuction.slice(0, 3), defaultBiddingSystem));
  checks += 1;
  if (!ntCandidates.some(({ call }) => call === 'Pass') ||
      !ntCandidates.some(({ call, rule }) => call === '1NT' &&
        rule.id === 'balance-natural-1nt')) {
    failures += 1;
    console.error('FAIL balancing 1NT and defensive Pass should coexist on a borderline hand.');
  }
  console.log(`${failures} ***FAILURES***. Balancing seat and complete deal plausibility: ` +
    `${checks} checks (including both intervening Passes in all six complete hands).\n`);
  return failures;
}
/// Exercise reciprocal direct-overcall and balancing comparisons on existing recorded hands.
/// Assert qualification and feedback delivery, not particular English wording.
function runDirectOvercallAlternativeTests (): number {
  let checks = 0;
  let failures = 0;
  const scenarios: { name: string; description: string; selected: Call;
    alternative: Call; ruleId: string; prefix: Call[]; seat: 'E' | 'W' }[] = [
    { name: 'natural spades versus takeout Double',
      description: 'Good five-card spades and 10 HCP:', selected: '1S',
      alternative: 'Double', ruleId: 'overcall-simple-suit-at-one-level',
      prefix: ['1D'], seat: 'E' },
    { name: 'takeout Double versus natural spades',
      description: 'Good five-card spades and 10 HCP:', selected: 'Double',
      alternative: '1S', ruleId: 'overcall-takeout-double-with-unbid-suit-support',
      prefix: ['1D'], seat: 'E' },
    { name: 'natural 1NT versus takeout Double',
      description: '15 HCP and K83 in diamonds:', selected: '1NT',
      alternative: 'Double', ruleId: 'overcall-natural-1nt-with-stopper',
      prefix: ['1D'], seat: 'E' },
    { name: 'takeout Double versus natural 1NT',
      description: '15 HCP and K83 in diamonds:', selected: 'Double',
      alternative: '1NT', ruleId: 'overcall-takeout-double-with-unbid-suit-support',
      prefix: ['1D'], seat: 'E' },
    { name: 'weak-two natural 2NT versus Double',
      description: 'Balanced 15 HCP with the diamond ace:', selected: '2NT',
      alternative: 'Double', ruleId: 'overcall-weak-two-natural-2nt-with-stopper',
      prefix: ['2D'], seat: 'E' },
    { name: 'weak-two Double versus natural 2NT',
      description: 'Balanced 15 HCP with the diamond ace:', selected: 'Double',
      alternative: '2NT', ruleId: 'overcall-weak-two-takeout-double-with-unbid-suit-support',
      prefix: ['2D'], seat: 'E' },
    { name: 'weak jump hearts versus natural hearts',
      description: 'Six good hearts, 10 HCP:', selected: '2H',
      alternative: '1H', ruleId: 'overcall-preemptive-jump-at-two-level',
      prefix: ['1D'], seat: 'E' },
    { name: 'natural hearts versus weak jump',
      description: 'Six good hearts, 10 HCP:', selected: '1H',
      alternative: '2H', ruleId: 'overcall-simple-suit-at-one-level',
      prefix: ['1D'], seat: 'E' },
    { name: 'four-level weak jump versus natural spades',
      description: 'Eight good spades, fewer than 10 HCP:', selected: '4S',
      alternative: '1S', ruleId: 'overcall-preemptive-jump-at-four-level',
      prefix: ['1C'], seat: 'E' },
    { name: 'natural spades versus four-level weak jump',
      description: 'Eight good spades, fewer than 10 HCP:', selected: '1S',
      alternative: '4S', ruleId: 'overcall-simple-suit-at-one-level',
      prefix: ['1C'], seat: 'E' },
    { name: 'balancing 1NT versus defensive Pass',
      description: 'Balanced 12 HCP with spade stopper:', selected: '1NT',
      alternative: 'Pass', ruleId: 'balance-natural-1nt',
      prefix: ['1S', 'Pass', 'Pass'], seat: 'W' },
    { name: 'balancing defensive Pass versus 1NT',
      description: 'Balanced 12 HCP with spade stopper:', selected: 'Pass',
      alternative: '1NT', ruleId: 'balance-pass-defend',
      prefix: ['1S', 'Pass', 'Pass'], seat: 'W' },
  ];
  const deals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  for (const scenario of scenarios) {
    checks++;
    const deal = deals.find((item) => item.description.startsWith(scenario.description) &&
      scenario.prefix.every((call, index) => item.practiceAuction[index] === call));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL direct/balancing practice deal missing: ${scenario.name}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(scenario.selected, board, scenario.prefix, system);
    const selectedRule = result.userCallMatchingRules.find((rule) =>
      rule.id === scenario.ruleId);
    const alternative = getApplicableCandidateCalls(result).some((candidate) =>
      candidate.call === scenario.alternative && candidate.ruleApplies);
    const handFacts = getHandFacts(board.deal[scenario.seat]);
    const generated = selectedRule === undefined ? [] :
      getMatchedCallExplanationLines(result, selectedRule, handFacts, scenario.prefix.length);
    const comparison = generated.filter((line) => line.includes(scenario.alternative) &&
      !line.startsWith('- ') && !line.startsWith('  '));
    const delivered = getBidExplanationLines({
      title: 'Direct and balancing calls', call: scenario.selected,
      status: getBiddingTurnStatus(board, scenario.prefix, system), result,
      handFacts, auctionLength: scenario.prefix.length, previewLines: [],
      seatLabel: scenario.seat === 'E' ? 'East' : 'West', recordedUnjudged: false,
    });
    if (selectedRule === undefined || !alternative || comparison.length === 0 ||
        !comparison.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL direct/balancing comparison or delivery: ${scenario.name}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Direct overcall and balancing alternatives: ${checks} checks.\n`);
  return failures;
}

//// Responses to opening bids and competitive responses

/// These opening families deliberately stop when responder faces interference.  Some ordinary
/// calls may still be reasonable bridge, but the trainer must not imply that it models a complete
/// competitive treatment merely because compact partnership-auction matching still sees the
/// opening.
/// Check hand-derived preempt response evidence, actual delivery, and genuine alternatives.
/// Do not snapshot English text: check that the evaluated facts reach the explanation panel.
function runPreemptResponseEvidenceTests (): number {
  let checks = 0;
  let failures = 0;
  const findDeal = (prefix: string) => RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((item) =>
    item.description.startsWith(prefix));
  const scenarios: { needle: string; call: Call; ruleId: string;
    kind: 'weakSuit' | 'weakNt' | 'threePass' | 'threeRaise' | 'threeSuit';
    other?: Call }[] = [
    { needle: '2D-2S-3S', call: '2S', kind: 'weakSuit',
      ruleId: 'respond-to-weak-two-w/-new-suit-forcing', other: '2NT' },
    { needle: '2D-2S-3S', call: '2NT', kind: 'weakNt',
      ruleId: 'respond-to-weak-two-w/-2nt-inquiry', other: '2S' },
    { needle: '3H-Pass', call: 'Pass', kind: 'threePass',
      ruleId: 'respond-to-three-level-preempt-w/-pass' },
    { needle: '3S-4S', call: '4S', kind: 'threeRaise',
      ruleId: 'respond-to-three-level-preempt-w/-raise-to-four' },
    { needle: '3H-3S', call: '3S', kind: 'threeSuit',
      ruleId: 'respond-to-three-level-preempt-w/-new-suit-forcing', other: 'Pass' },
    { needle: '3H-3S', call: 'Pass', kind: 'threePass',
      ruleId: 'respond-to-three-level-preempt-w/-pass', other: '3S' },
  ];
  for (const example of scenarios) {
    checks++;
    const deal = findDeal(example.needle);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL preempt-response evidence missing hand: ${example.needle}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const result = evaluateUserCall(example.call, board, auction, defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const entry = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId);
    const candidate = entry?.candidates.find((item) => item.call === example.call);
    const evidence = example.kind === 'weakSuit'
      ? entry?.callEvidence?.weakTwoNewSuit?.considered.find((item) => item.call === example.call)
      : entry?.callEvidence?.threeLevelPreemptNewSuit?.considered.find((item) => item.call === example.call);
    const fit = candidate?.callEvidence?.threeLevelPreemptResponse;
    const expectedHonors = example.call === 'Pass' || example.call === '2NT' ? [] :
      (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
        board.deal.S.cards.some((card) => card.suit === example.call.slice(-1) &&
          card.rank === rank));
    const hcp = getHandFacts(board.deal.S);
    const fromRule = rule === undefined ? [] : example.kind === 'weakSuit' ||
      example.kind === 'weakNt' ? getWeakTwoResponseLines(result, rule) :
      getThreeLevelPreemptResponseLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, hcp, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, defaultBiddingSystem), handFacts: hcp,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    const honorsMatch = evidence === undefined ||
      (evidence.quality && evidence.qualityStandard !== null &&
       evidence.honors.join(',') === expectedHonors.join(',') &&
       evidence.length === hcp.lengths[example.call.slice(-1) as 'C' | 'D' | 'H' | 'S']);
    const fitMatch = fit === undefined ||
      fit.support === hcp.lengths[fit.openingSuit];
    const otherQualified = example.other === undefined ||
      getApplicableCandidateCalls(result).some((item) => item.call === example.other);
    if (rule === undefined || fromRule.length === 0 ||
        fromRule.some((line) => !matched.includes(line) || !delivered.includes(line)) ||
        (example.other !== undefined && !fromRule.some((line) =>
          line.includes(example.other!))) || !otherQualified || !honorsMatch || !fitMatch ||
        ((example.kind === 'weakSuit' || example.kind === 'threeSuit') &&
          evidence === undefined) ||
        ((example.kind === 'threePass' || example.kind === 'threeRaise') &&
          fit === undefined)) {
      failures++;
      console.error(`FAIL preempt-response evidence/delivery: ${example.needle} ${example.call}.`);
    }
  }
  const rejected: { needle: string; call: Call; checked: 'support' | 'newSuit' }[] = [
    { needle: '3S-4S', call: 'Pass', checked: 'support' },
    { needle: '3H-Pass', call: '4H', checked: 'support' },
    { needle: '3H-Pass', call: '3S', checked: 'newSuit' },
  ];
  for (const item of rejected) {
    checks++;
    const deal = findDeal(item.needle);
    if (deal === undefined) {
      failures++;
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const result = evaluateUserCall(item.call, board, auction, defaultBiddingSystem);
    const evidence = result.ruleDiagnostics.find((entry) =>
      entry.rule.id === 'respond-to-three-level-preempt-w/-new-suit-forcing')
      ?.callEvidence?.threeLevelPreemptNewSuit?.considered.find((choice) =>
        choice.call === item.call);
    const reasons = getThreeLevelPreemptResponseFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: item.call, result,
      status: getBiddingTurnStatus(board, auction, defaultBiddingSystem),
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 || reasons.length === 0 ||
        reasons.some((line) => !delivered.includes(line)) ||
        (item.checked === 'newSuit' && evidence === undefined)) {
      failures++;
      console.error(`FAIL rejected preempt response: ${item.needle} ${item.call}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Preempt response evidence: ${checks} checks.\n`);
  return failures;
}

function runResponderInterferenceScopeBoundaryTests (): number {
  const twoNt = RESPONSE_AFTER_2NT_OPENING_TEST_DEALS[0];
  const strongTwoC = RESPONSE_TO_STRONG_2C_TEST_DEALS[0];
  const weakTwo = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((deal) =>
    deal.practiceAuction[0] === '2H');
  const weakThree = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((deal) =>
    deal.practiceAuction[0] === '3H');
  const weakMajorPass = RESPONSE_AFTER_MAJOR_OPENING_TEST_DEALS.find((deal) =>
    deal.expectedResponseCalls?.some(({ ruleIds }) =>
      ruleIds.includes('respond-to-major-w/-pass-0-5')));
  if (twoNt === undefined || strongTwoC === undefined || weakTwo === undefined ||
      weakThree === undefined || weakMajorPass === undefined) {
    console.error('FAIL responder interference scope checks need saved response fixtures.');
    return 1;
  }

  let checks = 0;
  let failures = 0;
  const omittedFamilies = [
    { name: '2NT', deal: twoNt, rulePrefix: 'respond-to-2nt-' },
    { name: 'strong 2C', deal: strongTwoC, rulePrefix: 'respond-to-2c-' },
    { name: 'weak two', deal: weakTwo, rulePrefix: 'respond-to-weak-two-' },
    { name: 'three-level preempt', deal: weakThree,
      rulePrefix: 'respond-to-three-level-preempt-' },
  ];
  for (const family of omittedFamilies) {
    const { board } = makeRuleTestBoard(family.deal);
    const opening = family.deal.practiceAuction[0]!;
    checks += 1;
    const results = evaluateRules(ResponseBidRules,
      makeRuleEvalContext(board, [opening, 'Double'], defaultBiddingSystem), defaultBiddingSystem);
    if (results.some(({ rule }) => rule.id.startsWith(family.rulePrefix))) {
      failures += 1;
      console.error(`FAIL ordinary ${family.name} responses survived direct interference.`);
    }
  }

  // The ordinary weak Pass remains intentionally shared in modeled one-level competition, but it
  // must not become an accidental treatment for arbitrary 2NT interference or a four-level jump.
  const { board: weakPassBoard } = makeRuleTestBoard(weakMajorPass);
  checks += 1;
  const modeledCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Pass', weakPassBoard, ['1S', '2H'], defaultBiddingSystem));
  if (! modeledCandidates.some(({ rule }) => rule.id === 'respond-to-major-w/-pass-0-5')) {
    failures += 1;
    console.error('FAIL ordinary weak Pass disappeared from modeled suit-overcall competition.');
  }
  for (const auction of [['1S', '2NT'], ['1S', '4H']] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', weakPassBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id === 'respond-to-major-w/-pass-0-5')) {
      failures += 1;
      console.error(`FAIL ordinary weak Pass leaked into ${auction.join(' ')}.`);
    }
  }

  console.log(`${failures} ***FAILURES***. Responder interference scope: ${checks} checks.`);
  console.log('  Keeps omitted opening families outside competitive responder evaluation while');
  console.log('  preserving the intentionally shared weak Pass in supported one-level auctions.\n');
  return failures;
}
/// Guard the two semantic fixes without testing explanation wording: the nonforcing 1NT
/// range follows Standard vs 2/1, and a passed responder cannot establish a 2/1 game force.
function runMajorNoSupportAgreementTests (): number {
  const opening = { S: 'AKQ96', H: 'A43', D: '972', C: '54' };
  const base = { S: '43', H: 'KQ87', D: 'AQ65', C: '762' };
  const hands = [
    { hcp: 11, south: base },
    { hcp: 12, south: { ...base, C: 'J62' } },
    { hcp: 13, south: { ...base, D: 'AKJ5' } },
  ];
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const,
    majorOneNtResponse: 'nonForcing' as const };
  const semiForcing = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' as const,
    majorOneNtResponse: 'nonForcing' as const };
  const forcing = { ...semiForcing, majorOneNtResponse: 'forcing' as const };
  const supports = (call: Call, board: ReturnType<typeof makeRuleTestBoard>['board'],
                    auction: Call[], system: BiddingSystem, ruleId: string): boolean =>
    evaluateUserCall(call, board, auction, system).userCallMatchingRules.some((rule) =>
      rule.id === ruleId);
  let failures = 0;
  let checks = 0;
  for (const { hcp, south } of hands) {
    const { board } = makeRuleTestBoard({ description: 'strength and prior Pass.',
      north: opening, south, practiceAuction: ['1S', 'Pass', '1NT'] });
    const actual = makeRuleEvalContext(board, ['1S', 'Pass'], defaultBiddingSystem).handFacts.hcp;
    if (actual !== hcp) {
      failures += 1;
      console.error(`FAIL responder HCP test hand: wanted ${hcp} HCP, got ${actual}.`);
    }
    const unpassed: Call[] = ['1S', 'Pass'];
    const passed: Call[] = ['Pass', 'Pass', '1S', 'Pass'];
    // Use South as dealer for the passed auction: South Passed, North then opened,
    // and South responds. This preserves the same tested responder's cards.
    const cases = [
      { call: '1NT' as Call, auction: unpassed, system: standard,
        rule: 'respond-to-major-w/o-support-1nt-standard', wanted: false },
      { call: '1NT' as Call, auction: unpassed, system: semiForcing,
        rule: 'respond-to-major-w/o-support-1nt-standard', wanted: hcp <= 12 },
      { call: '1NT' as Call, auction: unpassed, system: forcing,
        rule: 'respond-to-major-w/o-support-1nt-twooverone', wanted: hcp <= 12 },
      { call: '2D' as Call, auction: unpassed, system: standard,
        rule: 'respond-to-major-w/o-support-new-suit-two-level-standard', wanted: true },
      { call: '2D' as Call, auction: unpassed, system: semiForcing,
        rule: 'respond-to-major-w/o-support-new-suit-two-level-two-over-one', wanted: hcp >= 13 },
      { call: '2D' as Call, auction: passed, system: semiForcing,
        rule: 'respond-to-major-w/o-support-new-suit-two-level-two-over-one', wanted: false },
    ];
    for (const item of cases) {
      checks += 1;
      const actualBoard = item.auction === passed ? { ...board, dealer: 'S' as const } : board;
      if (supports(item.call, actualBoard, item.auction, item.system, item.rule) !== item.wanted) {
        failures += 1;
        console.error(`FAIL ${hcp}-HCP ${item.call} after ${item.auction.join(' ')} ` +
          `in ${item.rule}: expected ${item.wanted}.`);
      }
    }
  }
  const { board: spadesBoard } = makeRuleTestBoard({
    description: 'show four spades rather than fallback 1NT after a heart opening.',
    north: { S: 'A43', H: 'AKJT5', D: '972', C: '54' },
    south: { S: 'KQ87', H: '93', D: 'AQ65', C: '762' },
    practiceAuction: ['1H', 'Pass', '1S'],
  });
  const spades = ['1H', 'Pass'] as Call[];
  checks += 2;
  if (!supports('1S', spadesBoard, spades, forcing,
      'respond-to-major-w/o-support-new-suit-one-level')) {
    failures += 1;
    console.error('FAIL four-card spade response after 1H not supported.');
  }
  if (supports('1NT', spadesBoard, spades, forcing,
      'respond-to-major-w/o-support-1nt-twooverone')) {
    failures += 1;
    console.error('FAIL 1NT was not suppressed by available 1S.');
  }
  console.log(`${failures} ***FAILURES***. Major-no-support agreements: ${checks} behavioral checks.`);
  console.log('  Protects 11-12 HCP semi-forcing 1NT, passed-hand 2/1, and preferred 1S.\n');
  return failures;
}
/// Overlapping three- and four-card major-support routes must report a rejected
/// new-suit length once. Mention a different suit only when it actually qualifies
/// for the game-forcing route, including the 13-support-point requirement.
function runMajorSupportNewSuitRejectionTests (): number {
  const north = { S: 'AT652', H: 'QJ', D: 'K65', C: 'J94' };
  const cases = [
    { name: 'three-card support below game-force values',
      south: { S: 'K87', H: '9765', D: 'A8', C: 'AT82' }, alternative: false },
    { name: 'three-card support with game-force values',
      south: { S: 'K87', H: '9765', D: 'A8', C: 'AK82' }, alternative: true },
    { name: 'four-card support below game-force values',
      south: { S: 'K874', H: '9765', D: 'A8', C: 'AT8' }, alternative: false },
    { name: 'four-card support with game-force values and minor fallback',
      south: { S: 'K874', H: '9765', D: 'A8', C: 'AK8' }, alternative: true },
  ];
  let failures = 0;
  let checks = 0;
  for (const item of cases) {
    const { board } = makeRuleTestBoard({ description: item.name,
      practiceAuction: ['1S', 'Pass', '2H'], north, south: item.south });
    const auction: Call[] = ['1S', 'Pass'];
    const result = evaluateUserCall('2H', board, auction, defaultBiddingSystem);
    const lines = getMajorSupportFailureLines(result);
    const alternative = getApplicableCandidateCalls(result).some(({ rule, call }) =>
      call === '2C' && (rule.id === 'respond-to-major-w/-three-card-support-13plus-bid-new-suit-then-raise' ||
        rule.id === 'respond-to-major-w/-four-card-support-13plus-bid-new-suit-then-raise'));
    checks++;
    if (result.userCallMatchingRules.length > 0 || lines.length !== 1 ||
        alternative !== item.alternative ||
        lines[0]?.includes('(2C)') !== item.alternative) {
      failures++;
      console.error(`FAIL major-support rejection: ${item.name}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Major-support new-suit rejection: ${checks} checks.\n`);
  return failures;
}
/// Verify evaluated flat-hand facts and feedback delivery for the direct 3NT major response.
/// The rejected checks use existing hands that qualify for other support routes.
function runMajorDirectThreeNtEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  const ruleId = 'respond-to-major-w/-3nt-flat-13-15';
  const deals = [...new Set(RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals))];
  const positives = deals.filter((deal) =>
    (deal.practiceAuction[0] === '1H' || deal.practiceAuction[0] === '1S') &&
    deal.practiceAuction[1] === 'Pass' && deal.practiceAuction[2] === '3NT');
  checks++;
  if (positives.length !== 2) {
    failures++;
    console.error('FAIL expected two existing direct 3NT major-response practice hands.');
  }
  const nearMisses = [
    { text: '1S-2NT: 13 HCP plus one shortage point', failed: 'partnerSupport' },
    { text: '1S: 13 HCP with three spades, four hearts', failed: 'suitLength' },
  ];
  for (const deal of positives) {
    checks++;
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const hand = getHandFacts(board.deal.S);
    const result = evaluateUserCall('3NT', board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === ruleId);
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === ruleId)
      ?.candidates.find((item) => item.call === '3NT');
    const checksForCall = candidate?.callEvidence?.requirements ?? [];
    const strength = checksForCall.find((item) => item.kind === 'hcp');
    const support = checksForCall.find((item) => item.kind === 'partnerSupport');
    const otherMajor = checksForCall.find((item) => item.kind === 'suitLength');
    const shape = checksForCall.find((item) => item.kind === 'fourThreeThreeThree');
    const ownMajor = auction[0]?.slice(-1) as 'H' | 'S';
    const otherSuit = ownMajor === 'H' ? 'S' : 'H';
    const computedShape = Object.values(hand.lengths).sort((a, b) => b - a).join('-');
    const generated = rule === undefined ? [] : getMajorDirectThreeNtLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, hand, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: '3NT', result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: hand,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    const newSuitAlternative = getApplicableCandidateCalls(result).some((item) =>
      item.rule.id === 'respond-to-major-w/-three-card-support-13plus-bid-new-suit-then-raise');
    if (candidate?.ruleApplies !== true || strength?.kind !== 'hcp' ||
        strength.actual !== hand.hcp || !strength.passed ||
        support?.kind !== 'partnerSupport' || support.suit !== ownMajor ||
        support.actual !== hand.lengths[ownMajor] || !support.passed ||
        otherMajor?.kind !== 'suitLength' || otherMajor.suit !== otherSuit ||
        otherMajor.actual !== hand.lengths[otherSuit] || !otherMajor.passed ||
        shape?.kind !== 'fourThreeThreeThree' || !shape.passed ||
        shape.distribution !== computedShape || !newSuitAlternative ||
        generated.length === 0 ||
        generated.some((line) => !matched.includes(line) || !delivered.includes(line))) {
      failures++;
      console.error(`FAIL direct 3NT evidence/delivery: ${deal.description}.`);
    }
  }
  for (const example of nearMisses) {
    checks++;
    const deal = deals.find((item) => item.description.includes(example.text));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing direct 3NT near miss: ${example.text}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const hand = getHandFacts(board.deal.S);
    const result = evaluateUserCall('3NT', board, auction, system);
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === ruleId)
      ?.candidates.find((item) => item.call === '3NT');
    const firstFailed = candidate?.callEvidence?.requirements?.find((item) => !item.passed);
    const reasons = getMajorDirectThreeNtFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: '3NT', result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: hand,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length !== 0 || candidate?.ruleApplies !== false ||
        firstFailed?.kind !== example.failed || reasons.length === 0 ||
        reasons.some((line) => !delivered.includes(line))) {
      failures++;
      console.error(`FAIL direct 3NT rejected evidence/delivery: ${example.text}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Direct 3NT major-response evidence: ${checks} checks.\n`);
  return failures;
}

/// Check actual evaluator facts and the shared explanation delivery for initial responses.
function runInitialResponseEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  // An unbalanced weak hand can Pass partner's 1NT when no preferred response qualifies.
  // Use the actual four-hand report example to guard against reintroducing a shape requirement.
  const { board: weakOneNtBoard } = makeRuleTestBoard({
    description: 'Four-HCP 4-4-1-4 responder may Pass natural 1NT.',
    practiceAuction: ['1NT', 'Pass', 'Pass'],
    north: { S: 'AKT3', H: 'J82', D: 'T2', C: 'AQJ9' },
    east: { S: 'Q642', H: 'QT', D: 'AQJ3', C: '854' },
    south: { S: 'J985', H: '9654', D: '7', C: 'K763' },
    west: { S: '7', H: 'AK73', D: 'K98654', C: 'T2' },
  });
  const weakAuction: Call[] = ['1NT', 'Pass'];
  const weakPassResult = evaluateUserCall('Pass', weakOneNtBoard, weakAuction,
    defaultBiddingSystem);
  const weakPassCalls = getApplicableCandidateCalls(weakPassResult);
  checks++;
  if (getHandFacts(weakOneNtBoard.deal.S).hcp !== 4 ||
      getBiddingTurnStatus(weakOneNtBoard, weakAuction, defaultBiddingSystem).kind !== 'supported' ||
      !weakPassResult.userCallMatchingRules.some((rule) => rule.id === 'respond-to-1nt-w/-pass-0-7-weak') ||
      weakPassCalls.length !== 1 || weakPassCalls[0]?.call !== 'Pass') {
    failures++;
    console.error('FAIL weak unbalanced 1NT response should support Pass.');
  }
  // Expanding Pass eligibility must not hide weak five-card-major transfers or natural signoffs.
  for (const example of [
    { needle: '6 HCP and five cards in each major', preferredCall: '2D' as Call },
    { needle: 'without Stayman or transfers, 2 HCP and five spades',
      preferredCall: '2S' as Call },
  ]) {
    checks++;
    const deal = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.find((item) =>
      item.description.includes(example.needle));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing weak 1NT suit-response hand: ${example.needle}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const choices = getApplicableCandidateCalls(evaluateUserCall('Pass', board,
      deal.practiceAuction.slice(0, 2), system));
    if (!choices.some(({ call }) => call === example.preferredCall) ||
        choices.some(({ call }) => call === 'Pass')) {
      failures++;
      console.error(`FAIL weak 1NT Pass displaced ${example.preferredCall}.`);
    }
  }
  const selected = [
    { needle: '9 HCP and five cards in each major', call: '2D' as Call },
    { needle: '11 HCP and five cards in each major', call: '2H' as Call },
  ];
  for (const scenario of selected) {
    checks++;
    const deal = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.find((item) =>
      item.description.includes(scenario.needle));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing transfer hand: ${scenario.needle}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(scenario.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) =>
      item.calls?.includes(scenario.call) === true);
    const otherSelection = result.ruleDiagnostics.flatMap(({ candidates }) => candidates)
      .find(({ callEvidence }) =>
        callEvidence?.responseSelection?.reason === 'fiveFiveTransferOrder' &&
        callEvidence.responseSelection.preferredCall === scenario.call);
    const support = rule === undefined ? [] : getResponseSelectionSupportLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Response', call: scenario.call,
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || otherSelection === undefined || support.length === 0 ||
        !support.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL preferred transfer feedback: ${scenario.needle}.`);
    }
  }
  checks++;
  const shifted = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.find((item) =>
    item.description.includes('16-18: 7 HCP and four hearts qualify for Stayman'));
  if (shifted === undefined) {
    failures++;
    console.error('FAIL missing shifted 1NT Pass example.');
  } else {
    const board = makeRuleTestBoard(shifted).board;
    const system = { ...defaultBiddingSystem, ...shifted.requiredSystem };
    const result = evaluateUserCall('Pass', board, shifted.practiceAuction.slice(0, 2), system);
    const rejected = result.ruleDiagnostics.find(({ rule }) =>
      rule.id === 'respond-to-1nt-w/-pass-0-7-weak')
      ?.candidates.find(({ call }) => call === 'Pass');
    const hcp = rejected?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    if (hcp?.kind !== 'hcp' || hcp.min !== 0 || hcp.max !== 6 || hcp.actual !== 7 ||
        hcp.passed || result.userCallMatchingRules.length !== 0) {
      failures++;
      console.error('FAIL adjusted 1NT response HCP boundary.');
    }
  }
  checks++;
  const waiting = RESPONSE_TO_STRONG_2C_TEST_DEALS.find((item) =>
    item.description.includes('10-HCP 4-4-4-1 responder'));
  if (waiting === undefined) {
    failures++;
    console.error('FAIL missing strong 2C waiting hand.');
  } else {
    const board = makeRuleTestBoard(waiting).board;
    const auction = waiting.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...waiting.requiredSystem };
    const result = evaluateUserCall('2D', board, auction, system);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'respond-to-2c-w/-2d-waiting');
    const support = rule === undefined ? [] : getStrongTwoCResponseLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Response', call: '2D',
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || support.length === 0 ||
        !support.every((line) => delivered.includes(line))) {
      failures++;
      console.error('FAIL strong 2C waiting evidence delivery.');
    }
  }
  checks++;
  const opening = OPENING_BID_TEST_DEALS.find((item) =>
    item.description.includes('Seven hearts with 9 HCP'));
  if (opening === undefined) {
    failures++;
    console.error('FAIL missing opening comparison hand.');
  } else {
    const board = makeRuleTestBoard(opening).board;
    const result = evaluateUserCall('3H', board, [], defaultBiddingSystem);
    const preempt = result.ruleDiagnostics.find(({ rule }) => rule.id === 'open-weak-three')
      ?.candidates.find(({ call }) => call === '3H');
    const strength = preempt?.callEvidence?.requirements?.find((item) =>
      item.kind === 'totalPoints');
    if (strength?.kind !== 'totalPoints' || strength.actual !== 12 || strength.max !== 11 ||
        strength.passed || !getApplicableCandidateCalls(result).some(({ call }) => call === '1H')) {
      failures++;
      console.error('FAIL strength and qualifying opening comparison.');
    }
  }
  console.log(`${failures} ***FAILURES***. Initial-response evidence: ${checks} checks.\n`);
  return failures;
}
/// Validate facts and delivery for the natural 3NT and convention-off minor responses to 2NT.
/// Also verify near-miss reasons come from evaluated requirements, not rewritten hand tests.
function runTwoNtNaturalResponseEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  const cases: { description: string; call: Call; ruleId: string }[] = [
    { description: '2NT: 4 balanced HCP bid 3NT', call: '3NT',
      ruleId: 'respond-to-2nt-w/-3nt-4-10' },
    { description: '2NT: with conventions off, a 5-HCP unbalanced six-club hand', call: '3NT',
      ruleId: 'respond-to-2nt-w/-3nt-4-10' },
    { description: '2NT-3C with Stayman off:', call: '3C',
      ruleId: 'respond-to-2nt-w/-3c-natural-forcing' },
    { description: '2NT-3D with Jacoby off:', call: '3D',
      ruleId: 'respond-to-2nt-w/-3d-natural-forcing' },
  ];
  for (const example of cases) {
    checks++;
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === 'nt-2nt')
      ?.deals.find((item) => item.description.startsWith(example.description));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing 2NT natural-response example: ${example.description}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction: Call[] = ['2NT', 'Pass'];
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const facts = getHandFacts(board.deal.S);
    const result = evaluateUserCall(example.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId)
      ?.candidates.find((item) => item.call === example.call);
    const minor = candidate?.callEvidence?.naturalTwoNtMinor;
    const hcp = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    const evidenceFits = example.call === '3NT'
      ? hcp?.kind === 'hcp' && hcp.passed && hcp.actual === facts.hcp
      : minor !== undefined && minor.hcp === facts.hcp && minor.hcp >= minor.minHcp &&
        minor.length === facts.lengths[minor.suit] && minor.length >= minor.minLength &&
        minor.unbalanced === !facts.balanced && minor.unbalanced && !minor.hasPreferredMajor;
    const lines = rule === undefined ? [] : getNotrumpPartnerResponseLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, facts, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: facts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || candidate?.ruleApplies !== true || !evidenceFits ||
        lines.length === 0 || lines.some((line) =>
          !matched.includes(line) || !delivered.includes(line))) {
      failures++;
      console.error(`FAIL 2NT natural-response evidence/delivery: ${example.description}.`);
    }
  }
  const rejections: { description: string; call: Call; system: Partial<BiddingSystem>;
    problem: 'hcp' | 'length' }[] = [
    { description: '2NT: with conventions off, a 5-HCP unbalanced six-club hand',
      call: '3C', system: { stayman: false }, problem: 'hcp' },
    { description: '2NT-3D with Jacoby off:',
      call: '3C', system: { stayman: false }, problem: 'length' },
    { description: '2NT-3C with Stayman off:',
      call: '3D', system: { jacobyTransfers: false }, problem: 'length' },
  ];
  for (const example of rejections) {
    checks++;
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === 'nt-2nt')
      ?.deals.find((item) => item.description.startsWith(example.description));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing 2NT natural-minor rejection: ${example.description}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction: Call[] = ['2NT', 'Pass'];
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem, ...example.system };
    const facts = getHandFacts(board.deal.S);
    const result = evaluateUserCall(example.call, board, auction, system);
    const id = example.call === '3C' ? 'respond-to-2nt-w/-3c-natural-forcing' :
      'respond-to-2nt-w/-3d-natural-forcing';
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === id)
      ?.candidates.find((item) => item.call === example.call);
    const minor = candidate?.callEvidence?.naturalTwoNtMinor;
    const testedFailure = minor !== undefined &&
      (example.problem === 'hcp' ? minor.hcp < minor.minHcp :
        minor.length < minor.minLength);
    const lines = getNotrumpPartnerResponseFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: facts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (candidate?.ruleApplies !== false || result.userCallMatchingRules.length !== 0 ||
        !testedFailure || lines.length === 0 ||
        lines.some((line) => !delivered.includes(line))) {
      failures++;
      console.error(`FAIL 2NT natural-minor rejection: ${example.description}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Natural 2NT-response explanation evidence: ${checks} checks.\n`);
  return failures;
}

/// Rename the participating rules in isolated fixtures, leaving only the deliberate Gerber
/// naming dependency intact.  Comparisons must still identify the same qualifying alternatives.
function runNotrumpExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const buckets = RULE_TEST_DEAL_BUCKETS.filter(({ id }) =>
    ['response-1nt-opening', 'response-2nt-opening', 'overcall-1nt', 'overcall-weak-two-2nt'].includes(id));
  for (const { deals } of buckets) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      if (index === 0) continue;
      const auction = deal.practiceAuction.slice(0, index);
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) =>
        rule.auctionContext?.partnerNaturalOneNt === true ||
        rule.auctionContext?.partnerNaturalOneNtAfterSuitInterference === true ||
        rule.auctionContext?.partnerNaturalTwoNtOverWeakTwo === true ||
        (rule.kind === 'responseBid' && rule.auctionContext?.auction?.length === 1 &&
          rule.auctionContext.auction[0] === '2NT'));
      if (relevant.length === 0) continue;
      const renames = relevant.filter(({ rule }) => !rule.id.endsWith('-4c-gerber'))
        .map(({ rule }, i) => ({ id: rule.id, replacement: `renamed-notrump-treatment-${i}` }));
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const calls = new Set([recorded, ...relevant.flatMap(({ candidates }) =>
        candidates.map(({ call }) => call))]);
      for (const call of calls) {
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const failureLines = getNotrumpPartnerResponseFailureLines(result);
        if (failureLines.length > 0) {
          checks++;
          if (JSON.stringify(normalize(failureLines)) !==
              JSON.stringify(getNotrumpPartnerResponseFailureLines(renamed))) {
            failures++;
            console.error(`FAIL notrump failure depends on rule ID: ${deal.description}, ${call}.`);
          }
        }
        for (const rule of result.userCallMatchingRules) {
          const replacement = renames.find(({ id }) => id === rule.id)?.replacement;
          if (replacement === undefined) continue;
          const renamedRule = renamed.userCallMatchingRules.find(({ id }) => id === replacement);
          const lines = getNotrumpPartnerResponseLines(result, rule);
          const alternatives = getWeakTwoTwoNtAdvanceAlternativeLines(result, rule);
          if (lines.length === 0 && alternatives.length === 0) continue;
          checks++;
          if (renamedRule === undefined || JSON.stringify(normalize(lines)) !==
              JSON.stringify(getNotrumpPartnerResponseLines(renamed, renamedRule)) ||
              JSON.stringify(normalize(alternatives)) !==
              JSON.stringify(getWeakTwoTwoNtAdvanceAlternativeLines(renamed, renamedRule))) {
            failures++;
            console.error(`FAIL notrump explanation depends on rule ID: ${rule.id}, ${call}.`);
          }
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Notrump explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Initial overcall explanations use actual auction context, candidate calls and evaluated evidence.
/// Rename the rules whose identities are not part of the deliberate takeout or shared Pass
/// relationships, and compare delivered feedback for qualifying and rejected calls.
function runInitialOvercallExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const retainedIds = new Set([
    'overcall-takeout-double-with-unbid-suit-support', 'overcall-takeout-double-strong-hand',
    'overcall-weak-two-takeout-double-with-unbid-suit-support', 'overcall-weak-two-takeout-double-strong-hand',
    'balance-takeout-double', 'balance-strong-double', 'overcall-pass-no-qualifying-action',
  ]);
  for (const { group, deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      if (index === 0) continue;
      const auction = deal.practiceAuction.slice(0, index);
      const stage = getNextBiddingRuleStage(board.dealer, auction, system);
      if (stage !== 'sandwichOvercalling' &&
          (group !== 'Overcalling' || (stage !== 'overcalling' && stage !== 'balancing'))) continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) => rule.kind === 'overcall');
      const renames = relevant.filter(({ rule }) => !retainedIds.has(rule.id))
        .map(({ rule }, i) => ({ id: rule.id, replacement: `renamed-initial-competition-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: 'Initial competition', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        const lines = getBidExplanationLines(request);
        const renamedLines = getBidExplanationLines({ ...request, result: renamed });
        checks++;
        if (JSON.stringify(normalize(lines)) !== JSON.stringify(renamedLines)) {
          failures++;
          console.error(`FAIL initial overcall explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Initial overcall explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Initial response explanations use actual auction contexts, call categories and evaluated evidence.
/// Rename the rules that no longer have semantic ID dependencies and check the delivered feedback,
/// including failures and comparisons with other qualifying treatments.
function runInitialResponseExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const independentIds = new Set([
    'respond-to-minor-w/-new-suit-one-level-priority',
    'respond-to-1d-w/-2c-standard',
    'respond-to-1d-w/-2c-two-over-one',
    'respond-to-1c-w/-short-1d',
    'respond-to-1d-w/-short-2c-standard',
    'respond-to-1d-w/-short-2c-two-over-one',
    'respond-to-minor-w/-1nt',
    'respond-to-minor-w/-2nt',
    'respond-to-minor-w/-3nt',
    'respond-to-minor-w/-raise-to-two',
    'respond-to-minor-w/-limit-raise',
    'respond-to-minor-w/-13plus-start-new-suit',
    'respond-to-minor-w/-weak-jump-shift-modern',
    'respond-to-minor-w/-strong-jump-shift-classic',
    'respond-to-major-w-weak-jump-shift-modern',
    'respond-to-major-w/-strong-jump-shift-classic',
    'respond-to-2c-w/-positive-suit',
    'respond-to-2c-w/-2nt-positive-balanced',
    'respond-to-weak-two-w/-pass',
    'respond-to-weak-two-w/-raise-to-three',
    'respond-to-weak-two-w/-raise-to-four',
    'respond-to-weak-two-w/-2nt-inquiry',
    'respond-to-weak-two-w/-new-suit-forcing',
    'respond-to-three-level-preempt-w/-pass',
    'respond-to-three-level-preempt-w/-raise-to-four',
    'respond-to-three-level-preempt-w/-new-suit-forcing',
    'respond-over-suit-new-suit-three-level',
    'respond-over-jump-raise-cheapest-to-three',
    'respond-over-jump-new-suit-two-level',
    'respond-over-jump-negative-double',
    'respond-over-jump-natural-notrump',
  ]);
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      if (getNextBiddingRuleStage(board.dealer, auction, system) !== 'responding') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) => independentIds.has(rule.id));
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id, replacement: `renamed-initial-response-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, ...current.ruleDiagnostics.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: 'Initial response', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL initial response explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Initial response explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Evidence and explicit context identify these initial advances without parsing rule IDs.
/// Exercise delivered explanations for qualifying and rejected calls, including the jump-game
/// comparison and the compulsory or optional nature of sandwich takeout advances.
function runInitialAdvanceExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const independentIds = new Set([
    'advance-dont-pass-or-correct',
    'advance-natural-vs-1nt-pass', 'advance-natural-vs-1nt-competitive-raise',
    'advance-natural-vs-1nt-independent-new-suit',
    'advance-jump-overcall-pass', 'advance-two-level-jump-overcall-raise',
    'advance-three-level-jump-overcall-minor-raise', 'advance-jump-overcall-major-game',
    'advance-jump-overcall-forcing-new-suit',
    'advance-sandwich-takeout-minimum-suit', 'advance-sandwich-takeout-invitational-jump',
    'advance-sandwich-takeout-free-suit', 'advance-sandwich-takeout-free-pass',
  ]);
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      const stage = getNextBiddingRuleStage(board.dealer, auction, system);
      if (stage !== 'advancing' && stage !== 'sandwichAdvancing') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) => independentIds.has(rule.id));
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id, replacement: `renamed-initial-advance-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, 'Pass' as Call, ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: 'Initial advance', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL initial advance explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Initial advance explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Preserve the family prefix but rename each treatment suffix.  The competitive
/// advance explanations use the actual call and requirements within each family.
/// The redoubled escape needs no ID recognition at all.
function runCompetitiveAdvanceExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const familyPrefix = /^advance-(?:suit-overcall|one-level-suit-overcall|two-level-suit-overcall|takeout-double)-after-(?:responder-raise|responder-natural-action|negative-double)-/;
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      if (getNextBiddingRuleStage(board.dealer, auction, system) !== 'advancing') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) => familyPrefix.test(rule.id) ||
        rule.id === 'advance-takeout-double-after-responder-redouble-weak-suit-escape');
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id,
        replacement: `${rule.id.match(familyPrefix)?.[0] ?? ''}renamed-treatment-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, 'Pass' as Call, ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: 'Competitive advance', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL competitive advance explanation depends on treatment suffix: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Competitive advance explanation treatment identity: ${checks} checks.\n`);
  return failures;
}

/// The rebid evidence and convention agreements identify treatments independently of IDs.
/// Preserve the two weak-two forcing boundary IDs and the documented jump-reply prefix.
function runOvercallerRebidExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  const jumpReplyPrefix = 'overcaller-rebid-jump-new-suit-';
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      const stage = getNextBiddingRuleStage(board.dealer, auction, system);
      if (stage !== 'overcallerRebid' && stage !== 'sandwichOvercallerRebid') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) => rule.kind === 'overcallerRebid');
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id,
        replacement: `${rule.id.startsWith(jumpReplyPrefix) ? jumpReplyPrefix : ''}renamed-rebid-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, 'Pass' as Call, ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: 'Overcaller rebid', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL overcaller rebid explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Overcaller rebid explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Ordinary and sandwich-specific opener rebids after responder's 1NT must both retain
/// their own explanations when executable rule IDs are replaced.
function runOpenerOneNtRebidExplanationRuleIdentityTests (): number {
  return runOpenerRebidExplanationRuleIdentityTests('openerOneNtRebid', '1NT');
}

/// A one-level new-suit response also has a rejected fallback refiner with rule-level evidence.
function runOpenerOneLevelNewSuitRebidExplanationRuleIdentityTests (): number {
  return runOpenerRebidExplanationRuleIdentityTests('openerOneLevelNewSuitRebid', 'one-level new suit');
}

/// Standard and 2/1 rebids use distinct agreement metadata, including refined-out fallback rules.
function runOpenerTwoLevelNewSuitRebidExplanationRuleIdentityTests (): number {
  return runOpenerRebidExplanationRuleIdentityTests('openerTwoLevelNewSuitRebid', 'two-level new suit');
}

/// Exercise the same explanation identity checks for both ordinary and competitive rebids.
function runOpenerRebidExplanationRuleIdentityTests (
    evidence: 'openerOneNtRebid' | 'openerOneLevelNewSuitRebid' | 'openerTwoLevelNewSuitRebid',
    response: string): number {
  return runSelectedOpenerRebidExplanationRuleIdentityTests(response, ({ rule, candidates, callEvidence }) =>
    rule.kind === 'openerRebid' && (candidates.some((candidate) =>
          candidate.callEvidence?.[evidence] !== undefined) ||
          (evidence === 'openerOneLevelNewSuitRebid' &&
           callEvidence?.openerFiveCardMinorFallback !== undefined) ||
          (evidence === 'openerTwoLevelNewSuitRebid' &&
           callEvidence?.openerFiveCardMajorFallback !== undefined)));
}

/// The frozen identities select the specific treatments whose semantic dependencies were removed.
/// The rename changes the evaluated identities, not the actual bidding rules or their selection.
function runSpecializedOpenerRebidExplanationRuleIdentityTests (): number {
  const ids = new Set([
    'opener-rebid-2nt-after-2c-2d',
    'opener-rebid-3nt-after-2c-2d',
    'opener-rebid-4nt-after-2c-2d',
    'opener-rebid-longest-suit-after-2c-2d',
    'opener-rebid-support-positive-major-after-2c',
    'opener-rebid-support-positive-minor-after-2c',
    'opener-rebid-longest-suit-after-2c-positive',
    'opener-rebid-natural-nt-after-2c-positive',
    'opener-rebid-repeat-after-weak-two-2nt-inquiry',
    'opener-rebid-feature-after-weak-two-2nt-inquiry',
    'opener-rebid-3nt-after-weak-two-2nt-inquiry',
    'opener-rebid-raise-after-preempt-new-suit',
    'opener-rebid-repeat-after-preempt-new-suit',
    'opener-rebid-pass-after-minor-3nt',
    'opener-rebid-pass-after-major-3nt',
    'opener-rebid-game-in-opening-major-after-major-3nt',
    'opener-rebid-4nt-quantitative-after-suit-3nt',
    'opener-rebid-pass-after-major-preemptive-game-raise',
    'opener-rebid-after-jump-overcall-nonforcing-pass',
    'opener-rebid-after-jump-overcall-major-game',
    'opener-rebid-after-jump-overcall-natural-suit',
    'opener-rebid-after-jump-overcall-natural-nt',
  ]);
  return runSelectedOpenerRebidExplanationRuleIdentityTests('specialized response',
    ({ rule }) => ids.has(rule.id));
}

/// The original identities select the rules whose explanation dependencies were removed.
function runOpenerRaiseAndConventionalRebidExplanationRuleIdentityTests (): number {
  const ids = new Set([
    'opener-rebid-pass-after-minor-simple-raise',
    'opener-rebid-raise-to-three-after-minor-simple-raise',
    'opener-rebid-3nt-after-minor-simple-raise',
    'opener-rebid-game-minor-after-minor-simple-raise',
    'opener-rebid-pass-after-minor-limit-raise',
    'opener-rebid-3nt-after-minor-limit-raise',
    'opener-rebid-game-minor-after-minor-limit-raise',
    'opener-rebid-pass-after-major-limit-raise',
    'opener-rebid-game-raise-after-major-limit-raise',
    'opener-rebid-pass-after-major-simple-raise',
    'opener-rebid-invite-three-after-major-simple-raise',
    'opener-rebid-competitive-three-after-major-simple-raise',
    'opener-rebid-competitive-three-after-major-simple-raise-double',
    'opener-rebid-help-suit-game-try-after-major-simple-raise',
    'opener-rebid-2nt-game-try-after-major-simple-raise',
    'opener-rebid-game-raise-after-major-simple-raise',
    'opener-rebid-splinter-after-major-simple-raise',
    'opener-rebid-shortness-after-major-jacoby-2nt',
    'opener-rebid-side-suit-after-major-jacoby-2nt',
    'opener-rebid-game-in-opening-major-after-major-jacoby-2nt',
    'opener-rebid-3nt-after-major-jacoby-2nt',
    'opener-rebid-strong-3-major-after-major-jacoby-2nt',
    'opener-rebid-game-in-opening-major-after-major-splinter',
    'opener-rebid-control-after-major-splinter',
    'opener-rebid-pass-after-weak-jump-shift',
    'opener-rebid-raise-after-strong-jump-shift',
    'opener-rebid-repeat-opening-suit-after-strong-jump-shift',
    'opener-rebid-new-suit-after-strong-jump-shift',
    'opener-rebid-notrump-after-strong-jump-shift',
    'opener-rebid-fit-after-1nt-interference-double',
    'opener-rebid-dont-off-fit-after-1nt-interference-double',
  ]);
  return runSelectedOpenerRebidExplanationRuleIdentityTests('raise and conventional responses',
    ({ rule }) => ids.has(rule.id));
}

/// Rename the specialized competitive rebids and their two forcing judgment boundaries.
function runOpenerCompetitiveRebidExplanationRuleIdentityTests (): number {
  const ids = new Set([
    'opener-rebid-2nt-after-overcall-natural-1nt',
    'opener-rebid-2nt-after-overcall-two-level-new-suit',
    'opener-rebid-3nt-after-overcall-natural-1nt',
    'opener-rebid-3nt-after-overcall-natural-2nt',
    'opener-rebid-3nt-after-overcall-three-level-forcing-response',
    'opener-rebid-3nt-after-overcall-two-level-new-suit',
    'opener-rebid-game-after-advancer-support-cuebid',
    'opener-rebid-game-implied-major-after-negative-double-medium',
    'opener-rebid-game-major-after-jordan-2nt',
    'opener-rebid-game-major-after-negative-double-maximum',
    'opener-rebid-game-major-after-overcall-three-level-forcing-response',
    'opener-rebid-game-major-after-support-cuebid',
    'opener-rebid-game-major-raise-after-overcall-two-level-new-suit-medium',
    'opener-rebid-game-raise-after-forcing-response-advancer-competition',
    'opener-rebid-game-raise-after-overcall-two-level-new-suit',
    'opener-rebid-implied-suit-after-negative-double-competition-medium',
    'opener-rebid-implied-suit-after-negative-double-competition-minimum',
    'opener-rebid-implied-suit-after-negative-double-minimum',
    'opener-rebid-jump-implied-minor-after-negative-double-maximum',
    'opener-rebid-jump-implied-suit-after-negative-double-medium',
    'opener-rebid-jump-raise-after-overcall-two-level-new-suit',
    'opener-rebid-natural-nt-after-negative-double',
    'opener-rebid-nt-after-forcing-response-advancer-competition',
    'opener-rebid-own-major-game-after-overcall-three-level-forcing-competition',
    'opener-rebid-pass-after-advancer-support-cuebid',
    'opener-rebid-pass-after-double-natural-1nt-minimum',
    'opener-rebid-pass-after-double-weak-jump-raise',
    'opener-rebid-pass-after-double-weak-three-level-new-suit',
    'opener-rebid-pass-after-double-weak-two-level-new-suit',
    'opener-rebid-pass-after-forcing-response-advancer-competition-minimum',
    'opener-rebid-pass-after-negative-double-competition-minimum',
    'opener-rebid-pass-after-opponent-1nt-preemptive-raise',
    'opener-rebid-pass-after-opponent-1nt-weak-new-suit',
    'opener-rebid-pass-after-overcall-natural-1nt-minimum',
    'opener-rebid-pass-after-overcall-natural-2nt',
    'opener-rebid-pass-after-overcall-natural-3nt',
    'opener-rebid-pass-after-overcall-preemptive-three-level-raise',
    'opener-rebid-raise-after-overcall-two-level-new-suit-minimum',
    'opener-rebid-repeat-after-forcing-response-advancer-competition',
    'opener-rebid-repeat-after-overcall-two-level-new-suit-minimum',
    'opener-rebid-repeat-opening-suit-after-negative-double',
    'opener-rebid-repeat-suit-after-overcall-natural-1nt',
    'opener-rebid-reverse-after-forcing-response-advancer-competition',
    'opener-rebid-reverse-after-overcall-two-level-new-suit',
    'opener-rebid-scope-boundary-after-negative-double-advancer-pass',
    'opener-rebid-scope-boundary-after-overcall-three-level-forcing-response',
    'opener-rebid-second-suit-after-forcing-response-advancer-competition',
    'opener-rebid-second-suit-after-overcall-two-level-new-suit',
    'opener-rebid-support-after-forcing-response-advancer-competition',
    'opener-rebid-three-of-suit-after-jordan-2nt-minimum',
    'opener-rebid-three-of-suit-after-support-cuebid-minimum',
  ]);
  return runSelectedOpenerRebidExplanationRuleIdentityTests('specialized competitive responses',
    ({ rule }) => ids.has(rule.id));
}

/// Shared check for selected opener-rebid explanation families.
function runSelectedOpenerRebidExplanationRuleIdentityTests (response: string,
    selectRelevant: (diagnostic: RuleEvalResult) => boolean): number {
  let failures = 0;
  let checks = 0;
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      const stage = getNextBiddingRuleStage(board.dealer, auction, system);
      if (stage !== 'openerRebid') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(selectRelevant);
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id,
        replacement: `renamed-opener-rebid-${i}` }));
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const calls = new Set([recorded, 'Pass' as Call, ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = renames.reduce((value, { id, replacement }) =>
          renameExplanationTestRule(value, id, replacement), result);
        const request = { title: `Opener rebid after ${response}`, call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL opener rebid after ${response} explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Opener rebid after ${response} explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Rename the responder rebid rules, including declarative continuations and judgment boundaries.
/// Check assembled feedback and recorded-call substitutions, allowing only attribution changes.
function runResponderRebidExplanationRuleIdentityTests (): number {
  let failures = 0;
  let checks = 0;
  for (const { deals } of RULE_TEST_DEAL_BUCKETS) for (const deal of deals) {
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    for (const [index, recorded] of deal.practiceAuction.entries()) {
      const auction = deal.practiceAuction.slice(0, index);
      if (getNextBiddingRuleStage(board.dealer, auction, system) !== 'responderRebid') continue;
      const current = evaluateCurrentContextRules(board, auction, system);
      const relevant = current.ruleDiagnostics.filter(({ rule }) =>
        rule.auctionContext?.stage === 'responderRebid');
      const renames = relevant.map(({ rule }, i) => ({ id: rule.id,
        replacement: `renamed-responder-rebid-${i}` })).sort((a, b) => b.id.length - a.id.length);
      if (renames.length === 0) continue;
      const normalize = (lines: string[]): string[] => lines.map((line) =>
        renames.reduce((text, { id, replacement }) => text.replaceAll(id, replacement), line));
      const rename = (result: ReturnType<typeof evaluateUserCall>) => renames.reduce((value, { id, replacement }) =>
        renameExplanationTestRule(value, id, replacement), result);
      const status = getBiddingTurnStatus(board, auction, system);
      const seat = getNextSeat(board.dealer, auction);
      const handFacts = getHandFacts(board.deal[seat]);
      const recordedResult = evaluateUserCall(recorded, board, auction, system);
      const renamedRecorded = rename(recordedResult);
      const calls = new Set([recorded, 'Pass' as Call, 'Double' as Call,
        ...relevant.flatMap(({ rule }) => rule.calls ?? [])]);
      for (const call of calls) {
        if (!isLegalCall(call, auction)) continue;
        const result = evaluateUserCall(call, board, auction, system);
        const renamed = rename(result);
        const request = { title: 'Responder rebid', call, status, result, handFacts,
          auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false };
        checks++;
        if (JSON.stringify(normalize(getBidExplanationLines(request))) !==
            JSON.stringify(getBidExplanationLines({ ...request, result: renamed }))) {
          failures++;
          console.error(`FAIL responder rebid explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
        checks++;
        if (JSON.stringify(normalize(getRecordedCallExplanationLines(result, recordedResult,
              status, handFacts, auction.length))) !==
            JSON.stringify(getRecordedCallExplanationLines(renamed, renamedRecorded,
              status, handFacts, auction.length))) {
          failures++;
          console.error(`FAIL recorded responder rebid explanation depends on rule ID: ${deal.description}, ${auction.join(' ')}, ${call}.`);
        }
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Responder rebid explanation rule identity: ${checks} checks.\n`);
  return failures;
}

/// Selected, meaningful convention-completion checks, not a new practice-deal bucket.
/// Exercise the physical three-bid pattern, denomination, agreement shifts, and
/// the important Texas distinction when a Jacoby transfer is followed by a jump.
function runResponderNtConventionTests (): number {
  const oneNt = { S: 'AK72', H: 'QJ65', D: 'K97', C: 'Q5' }; // 15 HCP, both majors
  const oneNtSpades = { S: 'AK72', H: 'QJ6', D: 'K974', C: 'Q5' }; // 15 HCP, spades only
  const oneNtNoMajor = { S: 'AK7', H: 'QJ6', D: 'K974', C: 'A63' }; // 17 HCP, no major
  const twoNt = { S: 'AKQ2', H: 'KJ65', D: 'AQ7', C: 'J5' }; // 20 HCP
  const twoNtSpades = { S: 'AKQ2', H: 'K65', D: 'AQ73', C: 'K5' }; // 21 HCP, spades only
  const make = (north: typeof oneNt, south: typeof oneNt) =>
    makeRuleTestBoard({ description: 'NT convention rebid rule test',
      north, south, practiceAuction: ['1NT'] }).board;
  const cases: { name: string; board: ReturnType<typeof make>; auction: Call[];
    expected: Call | null; ruleId?: string; config?: Partial<BiddingSystem>;
    boundary?: 'stayman' | 'jacoby' }[] = [
    { name: '1NT Stayman major invitation', board: make(oneNtSpades,
      { S: 'J865', H: 'A43', D: 'Q85', C: 'J84' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2S', 'Pass'], expected: '3S',
      ruleId: 'responder-rebid-1nt-stayman-invite-major' },
    { name: '1NT Stayman major game', board: make(oneNt,
      { S: 'J85', H: 'AT43', D: 'Q85', C: 'KJ4' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2H', 'Pass'], expected: '4H',
      ruleId: 'responder-rebid-1nt-stayman-game-major' },
    { name: '1NT Stayman no-major invitation', board: make(oneNtNoMajor,
      { S: 'J85', H: 'A843', D: 'Q85', C: 'J84' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2D', 'Pass'], expected: '2NT',
      ruleId: 'responder-rebid-1nt-stayman-invite-2nt' },
    { name: '1NT Stayman other-major no fit', board: make(oneNtSpades,
      { S: 'J85', H: 'A843', D: 'Q85', C: 'J84' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2S', 'Pass'], expected: '2NT',
      ruleId: 'responder-rebid-1nt-stayman-invite-2nt' },
    { name: '1NT Stayman 3NT', board: make(oneNtNoMajor,
      { S: 'J85', H: 'AT43', D: 'Q85', C: 'KJ4' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2D', 'Pass'], expected: '3NT',
      ruleId: 'responder-rebid-1nt-stayman-game-3nt' },
    { name: '1NT Stayman HCP shift', board: make(oneNtNoMajor,
      { S: 'J85', H: 'A843', D: 'Q85', C: '984' }),
      auction: ['1NT', 'Pass', '2C', 'Pass', '2D', 'Pass'], expected: '2NT',
      config: { oneNtOpening: '16-18' }, ruleId: 'responder-rebid-1nt-stayman-invite-2nt' },
    { name: '1NT weak spade transfer signoff', board: make(oneNt,
      { S: 'J9864', H: 'T74', D: 'J85', C: '83' }),
      auction: ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: 'Pass',
      ruleId: 'responder-rebid-nt-transfer-pass-weak' },
    { name: '1NT five-spade invitation', board: make(oneNt,
      { S: 'QJ864', H: 'A74', D: 'Q85', C: '83' }),
      auction: ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: '2NT',
      ruleId: 'responder-rebid-1nt-transfer-invite-2nt' },
    { name: '1NT six-heart invitation', board: make(oneNt,
      { S: 'T3', H: 'AT9874', D: 'QJ5', C: 'J8' }),
      auction: ['1NT', 'Pass', '2D', 'Pass', '2H', 'Pass'], expected: '3H',
      ruleId: 'responder-rebid-1nt-transfer-invite-major' },
    { name: '1NT transferred spades to 3NT', board: make(oneNt,
      { S: 'QJ864', H: 'A74', D: 'Q85', C: 'K3' }),
      auction: ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: '3NT',
      ruleId: 'responder-rebid-nt-transfer-game-3nt' },
    { name: '1NT six spades game without Texas', board: make(oneNt,
      { S: 'QJT986', H: 'A43', D: 'Q8', C: 'K8' }),
      auction: ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: '4S',
      config: { texasTransfers: false }, ruleId: 'responder-rebid-nt-transfer-game-major-no-texas' },
    { name: '1NT six spades Texas boundary', board: make(oneNt,
      { S: 'QJT986', H: 'A43', D: 'Q8', C: 'K8' }),
      auction: ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: null,
      boundary: 'jacoby' },
    { name: '2NT Stayman spade game', board: make(twoNtSpades,
      { S: 'JT86', H: 'A843', D: 'T85', C: '64' }),
      auction: ['2NT', 'Pass', '3C', 'Pass', '3S', 'Pass'], expected: '4S',
      ruleId: 'responder-rebid-2nt-stayman-game-major' },
    { name: '2NT Stayman other-major 3NT', board: make(twoNtSpades,
      { S: 'T86', H: 'AT84', D: 'T865', C: '64' }),
      auction: ['2NT', 'Pass', '3C', 'Pass', '3S', 'Pass'], expected: '3NT',
      ruleId: 'responder-rebid-2nt-stayman-game-3nt' },
    { name: '2NT weak heart transfer', board: make(twoNt,
      { S: 'J86', H: 'T9874', D: 'T85', C: '64' }),
      auction: ['2NT', 'Pass', '3D', 'Pass', '3H', 'Pass'], expected: 'Pass',
      ruleId: 'responder-rebid-nt-transfer-pass-weak' },
    { name: '2NT five-spade transfer to 3NT', board: make(twoNt,
      { S: 'JT986', H: 'A84', D: 'T85', C: '64' }),
      auction: ['2NT', 'Pass', '3H', 'Pass', '3S', 'Pass'], expected: '3NT',
      ruleId: 'responder-rebid-nt-transfer-game-3nt' },
    { name: '2NT six-spade game without Texas', board: make(twoNt,
      { S: 'JT9864', H: 'A84', D: 'T8', C: '64' }),
      auction: ['2NT', 'Pass', '3H', 'Pass', '3S', 'Pass'], expected: '4S',
      config: { texasTransfers: false }, ruleId: 'responder-rebid-nt-transfer-game-major-no-texas' },
    { name: '2NT six-spade Texas boundary', board: make(twoNt,
      { S: 'JT9864', H: 'A84', D: 'T8', C: '64' }),
      auction: ['2NT', 'Pass', '3H', 'Pass', '3S', 'Pass'], expected: null,
      boundary: 'jacoby' },
  ];
  let failures = 0;
  for (const test of cases) {
    const system = { ...defaultBiddingSystem, ...test.config };
    const result = evaluateUserCall(test.expected ?? 'Pass', test.board, test.auction, system);
    const calls = getApplicableCandidateCalls(result);
    const chosen = test.expected === null ? null : calls.find(({ call, rule }) =>
      call === test.expected && rule.id === test.ruleId);
    const wrongMajor = calls.some(({ call }) =>
      (call === '3H' || call === '3S' || call === '4H' || call === '4S') &&
      (test.expected === null || call !== test.expected));
    const boundaryId = test.boundary === 'stayman'
      ? 'responder-rebid-boundary-after-nt-stayman'
      : 'responder-rebid-boundary-after-nt-transfer';
    const hasBoundary = result.applicableRules.some(({ id }) => id === boundaryId);
    if ((test.expected !== null && chosen === undefined) || wrongMajor ||
        (test.expected === null && (calls.length > 0 || !hasBoundary))) {
      failures += 1;
      console.error(`FAIL NT convention ${test.name}: candidates ${formatCandidates(calls)}, ` +
                    `boundary ${hasBoundary}.`);
    }
  }
  // Convention-off variants must not silently reinterpret a natural responder call.
  const offBoard = make(oneNt, { S: 'J85', H: 'A843', D: 'Q85', C: 'J84' });
  for (const [auction, config, forbidden] of [
    [['1NT', 'Pass', '2C', 'Pass', '2D', 'Pass'], { stayman: false }, 'stayman'],
    [['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'], { jacobyTransfers: false }, 'transfer'],
  ] as const) {
    const result = evaluateUserCall('Pass', offBoard, [...auction],
      { ...defaultBiddingSystem, ...config });
    if (getApplicableCandidateCalls(result).some(({ rule }) => rule.id.includes('nt-' + forbidden)) ||
        result.applicableRules.some(({ id }) => id.includes('nt-' + forbidden))) {
      failures += 1;
      console.error(`FAIL ${forbidden} rules available with convention off.`);
    }
  }
  // A natural one-level-suit opener's 1NT rebid is not a completed transfer or Stayman.
  const unrelated = evaluateUserCall('Pass', offBoard,
    ['1C', 'Pass', '1H', 'Pass', '1NT', 'Pass'], defaultBiddingSystem);
  if (getApplicableCandidateCalls(unrelated).some(({ rule }) =>
      rule.id.startsWith('responder-rebid-nt-transfer') || rule.id.includes('nt-stayman'))) {
    failures += 1;
    console.error('FAIL NT convention rules leaked into a natural suit-opening sequence.');
  }
  console.log(`${failures} ***FAILURES***. Responder NT conventions: ${cases.length} ` +
              'representative continuations, two convention-off guards, and one stage guard.\n');
  return failures;
}
/// Hand-level checks for a small number of significant conventional continuations.
/// These verify forcing boundaries and real contract placement without creating
/// artificial four-hand practice deals simply to exercise the evaluator.
function runResponderStrongAndSupportConventionTests (): number {
  type Test = { name: string; north: Record<'S' | 'H' | 'D' | 'C', string>;
    south: Record<'S' | 'H' | 'D' | 'C', string>; auction: Call[];
    expectedCall?: Call; expectedRule?: string; boundary?: string;
    config?: Partial<BiddingSystem>; forbidden?: string[] };
  const strong = { S: 'AKQ4', H: 'KJ3', D: 'AQ2', C: 'K87' }; // 22 balanced HCP
  const oneNt = { S: 'AK72', H: 'QJ65', D: 'K97', C: 'Q5' };
  const minS = { S: 'AKT74', H: 'QJ3', D: 'A52', C: '98' }; // 14 HCP
  const minH = { S: 'QJ3', H: 'AKT74', D: 'A52', C: '98' }; // 14 HCP
  const gameS = { S: 'AKT74', H: 'KJ3', D: '852', C: 'Q8' }; // 13 HCP
  const gameH = { S: 'KJ3', H: 'AKT74', D: '852', C: 'Q8' }; // 13 HCP
  const fitS = { S: 'QJ86', H: 'A74', D: 'K6', C: 'K532' }; // 14 support points
  const fitH = { S: 'A74', H: 'QJ86', D: 'K6', C: 'K532' }; // 14 support points
  const splS = { S: 'QJ86', H: 'Q74', D: 'AK963', C: '3' }; // 15 support points
  const splH = { S: '2', H: 'QJ86', D: 'A9634', C: 'K74' }; // 13 support points
  const cases: Test[] = [
    { name: '2C waiting to 2NT: weak Pass', north: strong,
      south: { S: 'T865', H: '976', D: '843', C: 'T62' },
      auction: ['2C', 'Pass', '2D', 'Pass', '2NT', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-strong-2c-waiting-pass-2nt' },
    { name: '2C waiting to 2NT: 3NT game', north: strong,
      south: { S: 'J865', H: 'A76', D: '843', C: 'T62' },
      auction: ['2C', 'Pass', '2D', 'Pass', '2NT', 'Pass'], expectedCall: '3NT',
      expectedRule: 'responder-rebid-strong-2c-waiting-game-3nt' },
    { name: '2C waiting to 2NT: borderline 3 HCP guidance', north: strong,
      south: { S: 'T865', H: 'T76', D: 'K43', C: 'T62' },
      auction: ['2C', 'Pass', '2D', 'Pass', '2NT', 'Pass'],
      boundary: 'responder-rebid-boundary-after-strong-2c', forbidden: ['Pass', '3NT'] },
    { name: '2C waiting to 3NT: Pass reached game', north: strong,
      south: { S: 'J865', H: 'A76', D: '843', C: 'T62' },
      auction: ['2C', 'Pass', '2D', 'Pass', '3NT', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-strong-2c-waiting-pass-3nt' },
    { name: '2C waiting to 2H: forcing boundary', north: strong,
      south: { S: 'T865', H: '976', D: '843', C: 'T62' },
      auction: ['2C', 'Pass', '2D', 'Pass', '2H', 'Pass'],
      boundary: 'responder-rebid-boundary-after-strong-2c', forbidden: ['Pass'] },
    { name: '2C positive heart and raise: major game', north: strong,
      south: { S: 'J8', H: 'AQ987', D: 'J73', C: 'T64' },
      auction: ['2C', 'Pass', '2H', 'Pass', '3H', 'Pass'], expectedCall: '4H',
      expectedRule: 'responder-rebid-strong-2c-positive-major-game' },
    { name: '2C positive spade and raise: major game', north: strong,
      south: { S: 'JT987', H: 'A8', D: 'K73', C: 'T64' },
      auction: ['2C', 'Pass', '2S', 'Pass', '3S', 'Pass'], expectedCall: '4S',
      expectedRule: 'responder-rebid-strong-2c-positive-major-game' },
    { name: '2C balanced positive and 3NT: Pass', north: strong,
      south: { S: 'JT65', H: 'A76', D: 'K43', C: 'T62' },
      auction: ['2C', 'Pass', '2NT', 'Pass', '3NT', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-strong-2c-positive-pass-3nt' },
    { name: '2C positive suit to 2NT: game force boundary', north: strong,
      south: { S: 'J8', H: 'AQ987', D: 'J73', C: 'T64' },
      auction: ['2C', 'Pass', '2H', 'Pass', '2NT', 'Pass'],
      boundary: 'responder-rebid-boundary-after-strong-2c', forbidden: ['Pass'] },
    { name: '1S Jacoby 2NT medium 3NT: 4S not Pass', north: minS, south: fitS,
      auction: ['1S', 'Pass', '2NT', 'Pass', '3NT', 'Pass'], expectedCall: '4S',
      expectedRule: 'responder-rebid-jacoby-2nt-major-game', forbidden: ['Pass', '3NT'] },
    { name: '1H Jacoby 2NT medium 3NT: 4H', north: minH, south: fitH,
      auction: ['1H', 'Pass', '2NT', 'Pass', '3NT', 'Pass'], expectedCall: '4H',
      expectedRule: 'responder-rebid-jacoby-2nt-major-game' },
    { name: '1S Jacoby 2NT to 4S: Pass', north: gameS, south: fitS,
      auction: ['1S', 'Pass', '2NT', 'Pass', '4S', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-jacoby-2nt-pass-major-game' },
    { name: '1H Jacoby 2NT to 4H: Pass', north: gameH, south: fitH,
      auction: ['1H', 'Pass', '2NT', 'Pass', '4H', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-jacoby-2nt-pass-major-game' },
    { name: '1S Jacoby 2NT side-suit show: 4S', north: minS, south: fitS,
      auction: ['1S', 'Pass', '2NT', 'Pass', '3H', 'Pass'], expectedCall: '4S',
      expectedRule: 'responder-rebid-jacoby-2nt-major-game' },
    { name: '1H Jacoby 2NT side-suit above 4H: boundary', north: minH, south: fitH,
      auction: ['1H', 'Pass', '2NT', 'Pass', '4S', 'Pass'],
      boundary: 'responder-rebid-boundary-after-jacoby-2nt', forbidden: ['4H', 'Pass'] },
    { name: 'Jacoby 2NT agreement off: no Jacoby rules', north: minS, south: fitS,
      auction: ['1S', 'Pass', '2NT', 'Pass', '3NT', 'Pass'],
      config: { majorGameForceWithSupport: 'newSuitThenRaise' },
      forbidden: ['4S', 'Pass', '3NT'] },
    { name: '1S splinter to 4S: Pass', north: gameS, south: splS,
      auction: ['1S', 'Pass', '4C', 'Pass', '4S', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-splinter-pass-major-game' },
    { name: '1H splinter to 4H: Pass', north: gameH, south: splH,
      auction: ['1H', 'Pass', '3S', 'Pass', '4H', 'Pass'], expectedCall: 'Pass',
      expectedRule: 'responder-rebid-splinter-pass-major-game' },
    { name: '1S splinter to 4D control: 4S', north: gameS, south: splS,
      auction: ['1S', 'Pass', '4C', 'Pass', '4D', 'Pass'], expectedCall: '4S',
      expectedRule: 'responder-rebid-splinter-major-game' },
    { name: '1H splinter to 4C control: 4H', north: gameH, south: splH,
      auction: ['1H', 'Pass', '3S', 'Pass', '4C', 'Pass'], expectedCall: '4H',
      expectedRule: 'responder-rebid-splinter-major-game' },
    { name: 'splinter agreement off: no splinter rules', north: gameS, south: splS,
      auction: ['1S', 'Pass', '4C', 'Pass', '4S', 'Pass'],
      config: { splinters: false }, forbidden: ['Pass'] },
  ];
  let failures = 0;
  let checks = 0;
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name, north: test.north,
      south: test.south, practiceAuction: test.auction });
    const result = evaluateUserCall(test.expectedCall ?? 'Pass', board, test.auction,
      { ...defaultBiddingSystem, ...(test.name.includes('Jacoby 2NT') ?
        { majorGameForceWithSupport: 'jacoby2NT' as const } : {}), ...test.config });
    const calls = getApplicableCandidateCalls(result);
    const matched = test.expectedCall !== undefined && calls.some(({ call, rule }) =>
      call === test.expectedCall && rule.id === test.expectedRule);
    const boundary = test.boundary !== undefined && result.applicableRules.some(({ id }) =>
      id === test.boundary);
    checks++;
    if (test.expectedCall !== undefined ? !matched : test.boundary !== undefined && !boundary) {
      failures++;
      console.error(`FAIL ${test.name}: expected ${test.expectedRule ?? test.boundary}; ` +
                    `candidates ${formatCandidates(calls)}; boundaries ${result.applicableRules.filter(({kind})=>kind==='scopeBoundary').map(({id})=>id).join(',')}`);
    }
    for (const forbidden of test.forbidden ?? []) {
      checks++;
      if (calls.some(({ call }) => call === forbidden)) {
        failures++;
        console.error(`FAIL ${test.name}: forbidden ${forbidden}, candidates ${formatCandidates(calls)}`);
      }
    }
    if (test.config?.majorGameForceWithSupport === 'newSuitThenRaise' ||
        test.config?.splinters === false) {
      checks++;
      if (result.applicableRules.some(({ id }) =>
        (test.config?.splinters === false ? id.includes('-splinter-') : id.includes('-jacoby-2nt-')))) {
        failures++;
        console.error(`FAIL ${test.name}: convention rules active with agreement off.`);
      }
    }
  }
  // These are explanatory boundaries only; never present an invented ace reply or Pass.
  const slamCases: { name: string; opener: Call; response: Call; boundary?: string }[] = [
    { name: 'Gerber over 1NT', opener: '1NT', response: '4C',
      boundary: 'opener-rebid-boundary-after-direct-gerber' },
    { name: 'Gerber over 2NT', opener: '2NT', response: '4C',
      boundary: 'opener-rebid-boundary-after-direct-gerber' },
    { name: 'Blackwood after 1H', opener: '1H', response: '4NT',
      boundary: 'opener-rebid-boundary-after-direct-blackwood' },
    { name: 'Blackwood after 1D', opener: '1D', response: '4NT',
      boundary: 'opener-rebid-boundary-after-direct-blackwood' },
    { name: 'Quantitative NT is not Gerber or Blackwood', opener: '1NT', response: '4NT' },
  ];
  for (const test of slamCases) {
    const { board } = makeRuleTestBoard({ description: test.name,
      north: oneNt, south: { S: 'QJ86', H: 'A74', D: 'A53', C: 'K42' }, practiceAuction: [test.opener] });
    const auction = [test.opener, 'Pass', test.response, 'Pass'] as Call[];
    const result = evaluateUserCall('Pass', board, auction, defaultBiddingSystem);
    const calls = getApplicableCandidateCalls(result);
    const boundaries = result.applicableRules.filter(({ kind }) => kind === 'scopeBoundary');
    checks++;
    if ((test.boundary !== undefined && calls.length > 0) || (test.boundary !== undefined
        ? !boundaries.some(({ id }) => id === test.boundary)
        : boundaries.some(({ id }) => id.includes('gerber') || id.includes('blackwood')))) {
      failures++;
      console.error(`FAIL ${test.name}: candidates ${formatCandidates(calls)}, ` +
                    `boundaries ${boundaries.map(({ id }) => id).join(', ')}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Strong 2C, Jacoby 2NT, splinters and slam boundaries: ` +
              `${checks} focused checks.\n`);
  return failures;
}
/// Exercise checked Stage 6B alternatives and constructive-game evidence through panel delivery.
/// Test delivered evidence rather than matching student-facing English wording.
function runStage6BCompetitiveResponseTests (): number {
  let failures = 0;
  let checks = 0;
  const examples: { deals: RuleTestDeal[]; auction: string; call: Call; ruleId: string;
    alternate: Call }[] = [
    { deals: RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS, auction: '1C 1D 2D',
      call: '2D', ruleId: 'respond-over-suit-support-cuebid', alternate: '1H' },
    { deals: RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS, auction: '1C 1D 2D',
      call: '1H', ruleId: 'respond-over-suit-new-suit-one-level', alternate: '2D' },
    { deals: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, auction: '1H Double 1S',
      call: '1S', ruleId: 'respond-after-double-new-suit-one-level', alternate: '2NT' },
    { deals: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, auction: '1H Double 1S',
      call: '2NT', ruleId: 'respond-after-double-jordan-2nt-support', alternate: '1S' },
    { deals: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, auction: '1H Double 1NT',
      call: '1NT', ruleId: 'respond-after-double-natural-1nt', alternate: '2H' },
    { deals: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, auction: '1H Double 1NT',
      call: '2H', ruleId: 'respond-to-major-w/-support-simple-raise', alternate: '1NT' },
  ];
  for (const example of examples) {
    checks++;
    const deal = example.deals.find((item) => item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) { failures++; continue; }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const alternativeFits = getApplicableCandidateCalls(result).some((item) =>
      item.call === example.alternate && item.ruleApplies);
    const added = rule === undefined ? [] : getStage6BCompetitiveAlternativeLines(result, rule);
    const earlier = rule === undefined ? [] : getCompetitiveResponseAlternativeLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    const shouldRetainEarlier = example.auction === '1H Double 1S' && example.call === '1S' ||
      example.auction === '1H Double 1NT' && example.call === '1NT';
    if (rule === undefined || !alternativeFits || added.length === 0 ||
        added.some((line) => !delivered.includes(line) || !line.includes(example.alternate)) ||
        shouldRetainEarlier && (earlier.length === 0 ||
          earlier.some((line) => !delivered.includes(line)))) {
      failures++;
      console.error('FAIL Stage 6B competitive alternative: ' + example.auction + ' ' + example.call);
    }
  }
  // Check that the limited Pass and economical raise agree on these existing minimum hands.
  for (const { auctionText, passApplies } of [
    { auctionText: '1H 2S Pass', passApplies: true },
    { auctionText: '1H 2S 3H', passApplies: false },
  ]) {
    const deal = RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === auctionText);
    checks++;
    if (deal === undefined) { failures++; continue; }
    const diagnostics = evaluateCurrentContextRules(makeRuleTestBoard(deal).board,
      deal.practiceAuction.slice(0, 2), defaultBiddingSystem).ruleDiagnostics;
    const passResult = diagnostics.find(({ rule }) => rule.id === 'respond-over-jump-pass-limited');
    const raiseResult = diagnostics.find(({ rule }) => rule.id === 'respond-over-jump-raise-cheapest-to-three');
    if (passResult?.ruleApplies !== passApplies || raiseResult?.ruleApplies !== ! passApplies) {
      failures++;
      console.error(`FAIL paired jump-overcall Pass/raise: ${auctionText}`);
    }
  }
  for (const auctionText of ['1H 3S 4H', '1H 2S 3C']) {
    checks++;
    const deal = RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === auctionText);
    if (deal === undefined) { failures++; continue; }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('4H', board, auction, system);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'respond-over-jump-major-game-constructive');
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === rule?.id)
      ?.candidates.find((item) => item.call === '4H');
    const facts = getHandFacts(board.deal.S);
    const points = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'totalPoints');
    const trumps = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'partnerSupport');
    const generated = rule === undefined ? [] : getJumpResponseLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: '4H', result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: facts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South',
      recordedUnjudged: false,
    });
    if (rule === undefined || points?.kind !== 'totalPoints' || !points.passed ||
        points.actual !== facts.totalPointsWShortage || trumps?.kind !== 'partnerSupport' ||
        !trumps.passed || trumps.actual !== facts.lengths.H ||
        generated.length === 0 || generated.some((line) => !delivered.includes(line))) {
      failures++;
      console.error('FAIL Stage 6B constructive-game evidence: ' + auctionText);
    }
  }
  checks++;
  const rejected = RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '1H 2S 3H');
  if (rejected === undefined) { failures++; } else {
    const board = makeRuleTestBoard(rejected).board;
    const auction = rejected.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...rejected.requiredSystem };
    const result = evaluateUserCall('4H', board, auction, system);
    const corrective = getJumpResponseFailureLines(result);
    const previous = getMajorSupportFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: '4H', result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 || corrective.length === 0 ||
        corrective.some((line) => !delivered.includes(line)) ||
        previous.some((line) => line.includes('support-preemptive-game-raise'))) {
      failures++;
      console.error('FAIL Stage 6B constructive-game rejection.');
    }
  }
  console.log(failures + ' ***FAILURES***. Stage 6B competitive responses: ' +
    checks + ' checks.\n');
  return failures;
}

/// Check qualified competitive alternatives, including reciprocal directions,
/// from the evaluator through the same explanation assembly used by the panel.
function runCompetitiveResponseAlternativesTests (): number {
  let checks = 0;
  let failures = 0;
  const scenarios: {
    deal: RuleTestDeal;
    chosen: Call;
    selectedRule: string;
    alternatives: { call: Call; ruleId: string }[];
  }[] = [];
  const naturalMajors = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1C 1D 1H');
  if (naturalMajors !== undefined) {
    const alternative = [
      { call: 'Double' as Call, ruleId: 'respond-over-suit-negative-double' },
      { call: '1H' as Call, ruleId: 'respond-over-suit-new-suit-one-level' },
      { call: '1S' as Call, ruleId: 'respond-over-suit-new-suit-one-level' },
    ];
    for (const selected of alternative) scenarios.push({
      deal: naturalMajors, chosen: selected.call, selectedRule: selected.ruleId,
      alternatives: alternative.filter((item) => item.call !== selected.call),
    });
  }
  const afterDouble = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1H Double Redouble' &&
    deal.expectedResponseCalls?.some((item) => item.call === '1S'));
  if (afterDouble !== undefined) {
    scenarios.push({ deal: afterDouble, chosen: '1S',
      selectedRule: 'respond-after-double-new-suit-one-level',
      alternatives: [{ call: 'Redouble', ruleId: 'respond-after-double-redouble-values' }] });
    scenarios.push({ deal: afterDouble, chosen: 'Redouble',
      selectedRule: 'respond-after-double-redouble-values',
      alternatives: [{ call: '1S', ruleId: 'respond-after-double-new-suit-one-level' }] });
  }
  const jump = RESPONDER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1H 2S 3C' &&
    deal.expectedResponseCalls?.length === 3);
  if (jump !== undefined) {
    const options = [
      { call: '3C' as Call, ruleId: 'respond-over-jump-new-suit-three-level' },
      { call: '3S' as Call, ruleId: 'respond-over-jump-support-cuebid-major' },
      { call: '4H' as Call, ruleId: 'respond-over-jump-major-game-constructive' },
    ];
    for (const selected of options) scenarios.push({
      deal: jump, chosen: selected.call, selectedRule: selected.ruleId,
      alternatives: options.filter((item) => item.call !== selected.call),
    });
  }
  checks++;
  if (scenarios.length !== 8) {
    failures++;
    console.error('FAIL competitive alternatives did not find the three existing hands.');
  }
  for (const scenario of scenarios) {
    checks++;
    const { deal, chosen, alternatives } = scenario;
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(chosen, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === scenario.selectedRule);
    const qualified = getApplicableCandidateCalls(result);
    const allSupported = alternatives.every((item) =>
      qualified.some((candidate) => candidate.call === item.call &&
        candidate.rule.id === item.ruleId && candidate.ruleApplies));
    const generated = rule === undefined ? [] : getCompetitiveResponseAlternativeLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Competitive response', call: chosen,
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || !allSupported || generated.length === 0 ||
        !generated.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL competitive comparison not qualified or delivered for ${deal.practiceAuction.join(' ')} as ${chosen}.`);
    }
  }
  // A negative Double by itself is not grounds to mention an unavailable
  // one-level natural response. Only real evaluated overlaps yield comparisons.
  const noOverlap = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1D 1S Double');
  checks++;
  if (noOverlap === undefined) {
    failures++;
    console.error('FAIL negative-Double no-overlap fixture missing.');
  } else {
    const board = makeRuleTestBoard(noOverlap).board;
    const auction: Call[] = ['1D', '1S'];
    const result = evaluateUserCall('Double', board, auction, defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'respond-over-suit-negative-double');
    if (rule === undefined || getCompetitiveResponseAlternativeLines(result, rule).length !== 0) {
      failures++;
      console.error('FAIL negative-Double comparison invented a natural one-level alternative.');
    }
  }
  console.log(`${failures} ***FAILURES***. Competitive response alternatives: ${checks} checks.\n`);
  return failures;
}
/// Shared 1NT-interference rules must recognize both bidding roles without re-enabling the
/// uncontested convention rules or expanding beyond the supported two-level interference.
function runOneNtInterferencePartnerBoundaryTests (): number {
  const responseDeal = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.at(-1);
  const advanceDeal = ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS.at(-1);
  if (responseDeal === undefined || advanceDeal === undefined) {
    console.error('FAIL 1NT-interference boundaries require the new shared-rule fixtures.');
    return 1;
  }
  let checks = 0;
  let failures = 0;

  const { board: responseBoard } = makeRuleTestBoard(responseDeal);
  const responseResult = evaluateUserCall('2S', responseBoard, ['1NT', '2H'], dontOnSystem);
  const responseCandidates = getApplicableCandidateCalls(responseResult);
  checks += 1;
  if (responseCandidates.some((candidate) =>
      candidate.rule.id === 'partner-of-1nt-after-interference-natural-suit-two-level')) {
    failures += 1;
    console.error('FAIL natural 2S response leaked into artificial DONT 2H showing both majors.');
  }
  // DONT 2H shows both majors, so neither 2S nor a natural-heart takeout
  // Double may inherit the rules for a one-suited natural 2H overcall.
  const doubleAfterDont = getApplicableCandidateCalls(evaluateUserCall(
    'Double', responseBoard, ['1NT', '2H'], dontOnSystem));
  checks += 1;
  if (doubleAfterDont.some(({ rule }) =>
      rule.id === 'partner-of-1nt-after-interference-negative-double')) {
    failures += 1;
    console.error('FAIL natural-heart takeout Double was admitted over artificial DONT 2H.');
  }
  const naturalMinorAfterDont = getApplicableCandidateCalls(evaluateUserCall(
    '3D', responseBoard, ['1NT', '2H'], dontOnSystem));
  checks += 1;
  if (! naturalMinorAfterDont.some(({ rule }) =>
      rule.id === 'respond-after-dont-majors-natural-minor')) {
    failures += 1;
    console.error('FAIL natural 3D was lost over DONT 2H showing both majors.');
  }
  const { board: noSpadeStopperBoard } = makeRuleTestBoard({
    ...responseDeal, east: undefined, west: undefined,
    south: { S: 'T94', H: 'JT98', D: 'K98', C: 'KJ7' },
  });
  const noSpadeStopperCalls = getApplicableCandidateCalls(evaluateUserCall(
    '2NT', noSpadeStopperBoard, ['1NT', '2H'], dontOnSystem));
  checks += 1;
  if (noSpadeStopperCalls.some(({ rule }) => rule.id === 'respond-after-dont-majors-2nt')) {
    failures += 1;
    console.error('FAIL natural 2NT over DONT 2H without stoppers in both majors.');
  }
  checks += 1;
  if (responseResult.ruleDiagnostics.some((result) =>
      result.rule.auctionContext?.partnerNaturalOneNt === true)) {
    failures += 1;
    console.error('FAIL uncontested Stayman/transfer rules remained active after 1NT-(2H).');
  }

  // These boundary hands are independent of the practice deal's explicitly constructed East.
  // Preserve their original North/West setting when testing alternate South holdings.
  const boundaryDeal = {
    ...advanceDeal,
    dealer: 'W' as const,
    west: { S: 'K72', H: 'A43', D: 'QJ974', C: 'K8' },
    north: { S: 'A96', H: 'KJ8', D: 'K65', C: 'AT76' },
    east: undefined,
  };
  const { board: advanceBoard } = makeRuleTestBoard({
    ...boundaryDeal,
    south: { S: 'Q85', H: 'T72', D: 'A83', C: 'Q542' },
  });
  const noStopperCandidates = getApplicableCandidateCalls(
    evaluateUserCall('2NT', advanceBoard, ['1D', '1NT', '2H'], dontOnSystem));
  checks += 1;
  if (noStopperCandidates.some((candidate) =>
      candidate.rule.id === 'partner-of-1nt-after-interference-2nt')) {
    failures += 1;
    console.error('FAIL natural 2NT survived without a stopper in the interference suit.');
  }

  const unsupportedResult = evaluateUserCall('Pass', responseBoard, ['1NT', '3H'], dontOnSystem);
  checks += 1;
  if (unsupportedResult.ruleDiagnostics.some((result) =>
      result.rule.auctionContext?.partnerNaturalOneNtAfterSuitInterference === true)) {
    failures += 1;
    console.error('FAIL shared 1NT-interference rules leaked into three-level interference.');
  }

  const { board: doubleBoard } = makeRuleTestBoard({
    ...boundaryDeal,
    south: { S: 'QJ85', H: 'T72', D: 'A32', C: 'Q43' },
  });
  const doubleCandidates = getApplicableCandidateCalls(
    evaluateUserCall('Double', doubleBoard, ['1D', '1NT', '2H'], dontOnSystem));
  checks += 1;
  if (! doubleCandidates.some((candidate) =>
      candidate.rule.id === 'partner-of-1nt-after-interference-negative-double')) {
    failures += 1;
    console.error('FAIL negative Double did not work in the advancer 1NT-overcall context.');
  }

  console.log(`${failures} ***FAILURES***. 1NT-interference partner boundaries: ${checks} checks.`);
  console.log('  Verifies shared responder/advancer context, convention shutoff, stopper');
  console.log('  enforcement, negative Double, and the current two-level interference boundary.\n');
  return failures;
}
/// Natural 1NT interference explanations must use the evaluated strength, shape,
/// suit quality, stopper, and requested suits without changing the shared bidding rules.
function runOneNtInterferenceExplanationTests (): number {
  let failures = 0;
  const prefix = 'partner-of-1nt-after-interference-';
  // These focused hands test the current decision, not the preceding players' calls.
  // The other fixed hand keeps all boards legal without defining another practice deal.
  const make = (north: { S: string; H: string; D: string; C: string }) =>
    makeRuleTestBoard({ description: 'Natural 1NT interference explanation', dealer: 'E', north,
      south: { S: '654', H: '654', D: '654', C: '6543' },
      practiceAuction: ['1D', '1NT', '2H'] }).board;
  const invitation = { S: 'QJ87', H: 'K98', D: 'J92', C: 'Q92' };
  const seven = { S: 'QJ87', H: 'K98', D: 'J92', C: 'T92' };
  const cases: {
    name: string; hand: typeof invitation; call: Call; suffix: string;
    auction?: Call[]; range?: '15-17' | '16-18';
    failed?: 'hcp' | 'balanced' | 'suitLength' | 'topThreeHonors' | 'stopper';
    requestedSuits?: string[];
  }[] = [
    { name: 'weak Pass', hand: seven, call: 'Pass', suffix: 'pass' },
    { name: 'natural invitation', hand: invitation, call: '2NT', suffix: '2nt' },
    { name: 'natural game', hand: { S: 'KQ98', H: 'K98', D: 'A92', C: 'QJ2' },
      call: '3NT', suffix: '3nt' },
    { name: 'nonforcing natural suit', hand: { S: 'KQJ87', H: 'T98', D: 'A92', C: 'J2' },
      call: '2S', suffix: 'natural-suit-two-level' },
    { name: 'natural suit at three', hand: { S: 'J8', H: 'T98', D: 'A92', C: 'AKQJ2' },
      call: '3C', suffix: 'natural-suit-three-level' },
    { name: 'takeout Double requests spades', hand: { S: 'QJ87', H: 'T98', D: 'A92', C: 'KJ2' },
      call: 'Double', suffix: 'negative-double', requestedSuits: ['S'] },
    { name: 'takeout Double requests both majors',
      hand: { S: 'QJ87', H: 'KJ98', D: 'T92', C: 'Q2' },
      call: 'Double', suffix: 'negative-double', auction: ['1D', '1NT', '2C'],
      requestedSuits: ['S', 'H'] },
    { name: 'takeout Double requests both minors',
      hand: { S: 'T9', H: 'J98', D: 'AQ92', C: 'KJ82' },
      call: 'Double', suffix: 'negative-double', auction: ['1H', '1NT', '2S'],
      requestedSuits: ['D', 'C'] },
    { name: 'invitation needs a stopper', hand: { S: 'QJ87', H: 'T98', D: 'K92', C: 'QJ2' },
      call: '2NT', suffix: '2nt', failed: 'stopper' },
    { name: 'invitation needs balanced shape', hand: { S: 'QJ872', H: 'K9', D: 'J9', C: 'QT82' },
      call: '2NT', suffix: '2nt', failed: 'balanced' },
    { name: 'natural suit needs five cards', hand: { S: 'KQJ8', H: 'T98', D: 'A92', C: 'J92' },
      call: '2S', suffix: 'natural-suit-two-level', failed: 'suitLength' },
    { name: 'natural suit needs two of A/K/Q', hand: { S: 'KJ987', H: 'T98', D: 'A92', C: 'Q2' },
      call: '2S', suffix: 'natural-suit-two-level', failed: 'topThreeHonors' },
    { name: 'takeout Double needs four spades', hand: { S: 'QJ8', H: 'T987', D: 'A92', C: 'KJ2' },
      call: 'Double', suffix: 'negative-double', failed: 'suitLength' },
    { name: 'seven HCP does not invite under 15-17', hand: seven,
      call: '2NT', suffix: '2nt', failed: 'hcp' },
    { name: 'seven HCP invites under 16-18', hand: seven,
      call: '2NT', suffix: '2nt', range: '16-18' },
    { name: 'seven HCP exceeds weak Pass under 16-18', hand: seven,
      call: 'Pass', suffix: 'pass', range: '16-18', failed: 'hcp' },
  ];
  for (const test of cases) {
    const board = make(test.hand);
    const system = { ...dontOnSystem, oneNtOpening: test.range ?? '15-17' };
    const result = evaluateUserCall(test.call, board, test.auction ?? ['1D', '1NT', '2H'], system);
    const id = prefix + test.suffix;
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === id)
      ?.candidates.find((item) => item.call === test.call);
    const requirements = candidate?.callEvidence?.requirements ?? [];
    const rule = result.userCallMatchingRules.find((item) => item.id === id);
    const positive = rule === undefined ? [] : getNotrumpPartnerResponseLines(result, rule);
    const negative = getNotrumpPartnerResponseFailureLines(result);
    const requested = requirements.flatMap((item) => item.kind === 'suitLength' ? [item.suit] : []);
    if (candidate?.ruleApplies !== (test.failed === undefined) ||
        (test.failed === undefined
          ? positive.length === 0 || !positive.some((line) => line.includes(`[${id}]`)) ||
            negative.length !== 0
          : !requirements.some((item) => item.kind === test.failed && !item.passed) ||
            negative.length === 0 || !negative.some((line) => line.includes(`[${id}]`))) ||
        (test.requestedSuits !== undefined && requested.join(',') !== test.requestedSuits.join(','))) {
      failures += 1;
      console.error(`FAIL natural 1NT interference explanation: ${test.name}.`);
    }
  }
  // The shared response path receives the same instruction after a natural DONT 2S,
  // while artificial DONT 2H and higher interference must not inherit these explanations.
  const responseBoard = { ...make(invitation), dealer: 'S' as const };
  const response = evaluateUserCall('2NT', responseBoard, ['1NT', '2S'], dontOnSystem);
  const responseRule = response.userCallMatchingRules.find((rule) => rule.id === prefix + '2nt');
  if (responseRule === undefined || getNotrumpPartnerResponseLines(response, responseRule).length === 0) {
    failures += 1;
    console.error('FAIL shared natural 1NT interference response explanation.');
  }
  for (const auction of [['1NT', '2H'], ['1NT', '3S']] as Call[][]) {
    const result = evaluateUserCall('2NT', responseBoard, auction, dontOnSystem);
    if (getNotrumpPartnerResponseFailureLines(result).length !== 0 ||
        result.applicableRules.some((rule) => getNotrumpPartnerResponseLines(result, rule).length > 0)) {
      failures += 1;
      console.error(`FAIL natural interference explanation leaked into ${auction.join(' ')}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Natural 1NT interference explanations: ${cases.length + 3} checks.\n`);
  return failures;
}
/// Focused physical-auction tests for DONT-off opener replies to responder's
/// negative Double. Construct temporary hands instead of permanent practice deals.
function runDontOffOpenerNegativeDoubleTests (): number {
  const off = { ...dontOnSystem, dont: false };
  const doubleFit = {
    north: { S: 'AKQJ', H: 'AQ76', D: 'J97', C: '84' },
    east: { S: '82', H: 'T3', D: 'A52', C: 'KQJT96' },
    south: { S: 'T975', H: 'KJ85', D: 'KQ8', C: '75' },
  };
  const swapMinors = (hand: { S: string; H: string; D: string; C: string }) =>
    ({ S: hand.S, H: hand.H, D: hand.C, C: hand.D });
  const diamondFit = {
    north: swapMinors(doubleFit.north),
    east: swapMinors(doubleFit.east),
    south: swapMinors(doubleFit.south),
  };
  const heartFit = {
    north: { S: 'AKQJ', H: 'A84', D: 'JT9', C: 'J98' },
    east: { S: '84', H: 'KQJT96', D: 'A52', C: '73' },
    south: { S: 'T975', H: '32', D: 'KQ8', C: 'KQ42' },
  };
  const spadeFit = {
    north: { S: 'K84', H: 'AQ76', D: 'AJ9', C: 'Q85' },
    east: { S: 'AQJT96', H: 'T3', D: '752', C: '96' },
    south: { S: '75', H: 'KJ85', D: 'KQ8', C: 'KJ42' },
  };
  const stoppedMin = {
    north: { S: 'AK4', H: 'Q87', D: 'QJ9', C: 'K854' },
    east: { S: '82', H: 'T3', D: 'A52', C: 'AQJT96' },
    south: { S: 'QJ97', H: 'KJ96', D: 'KT8', C: '73' },
  };
  const stoppedMax = {
    north: { S: 'AK4', H: 'Q87', D: 'AJ9', C: 'K854' },
    east: { S: '82', H: 'T3', D: '752', C: 'AQJT96' },
    south: { S: 'QJ97', H: 'KJ96', D: 'KQ8', C: '73' },
  };
  const noClubStopper = {
    north: { S: 'AK4', H: 'Q87', D: 'AK9', C: 'T854' },
    east: { S: '82', H: 'T3', D: '752', C: 'AKQJ96' },
    south: { S: 'QJ97', H: 'KJ96', D: 'QT8', C: '73' },
  };
  const cases = [
    { name: '2C Double shows hearts up the line', hands: doubleFit,
      overcall: '2C' as Call, call: '2H' as Call,
      id: 'opener-rebid-dont-off-fit-after-1nt-interference-double' },
    { name: '2D Double shows hearts before spades', hands: diamondFit,
      overcall: '2D' as Call, call: '2H' as Call,
      id: 'opener-rebid-dont-off-fit-after-1nt-interference-double' },
    { name: '2H Double shows spades', hands: heartFit,
      overcall: '2H' as Call, call: '2S' as Call,
      id: 'opener-rebid-dont-off-fit-after-1nt-interference-double' },
    { name: '2S Double shows hearts', hands: spadeFit,
      overcall: '2S' as Call, call: '3H' as Call,
      id: 'opener-rebid-dont-off-fit-after-1nt-interference-double' },
    { name: 'no major fit, stopped minimum', hands: stoppedMin,
      overcall: '2C' as Call, call: '2NT' as Call,
      id: 'opener-rebid-dont-off-2nt-after-1nt-interference-double' },
    { name: 'no major fit, stopped maximum', hands: stoppedMax,
      overcall: '2C' as Call, call: '3NT' as Call,
      id: 'opener-rebid-dont-off-3nt-after-1nt-interference-double' },
  ];
  let checks = 0;
  let failures = 0;
  for (const item of cases) {
    const auction: Call[] = ['1NT', item.overcall, 'Double', 'Pass'];
    const { board } = makeRuleTestBoard({ description: item.name, dealer: 'N',
      practiceAuction: [...auction, item.call], ...item.hands });
    const result = evaluateUserCall(item.call, board, auction, off);
    const rule = result.userCallMatchingRules.find((entry) => entry.id === item.id);
    const diagnostic = result.ruleDiagnostics.find((entry) => entry.rule.id === item.id);
    const selected = diagnostic?.candidates.find((entry) => entry.call === item.call);
    const evidence = (selected?.callEvidence ?? diagnostic?.callEvidence)?.openerOneNtInterference;
    const explanation = rule === undefined ? [] : getOpenerOneNtInterferenceLines(result, rule);
    checks++;
    if (rule === undefined || evidence?.dontDefense !== false ||
        explanation.length === 0 || explanation.some((line) => line.includes('DONT 2H shows')) ||
        getBiddingTurnStatus(board, auction, off).kind !== 'supported') {
      failures++;
      console.error(`FAIL DONT-off opener negative Double: ${item.name}.`);
    }
    if (item.call === '2H' && item.overcall === '2C') {
      checks++;
      const spades = evaluateUserCall('2S', board, auction, off);
      if (spades.userCallMatchingRules.some((entry) => entry.id === item.id) ||
          getOpenerOneNtInterferenceFailureLines(
            evaluateUserCall('Pass', board, auction, off)).length === 0) {
        failures++;
        console.error('FAIL hearts must be selected before spades; Pass is not a fit reply.');
      }
    }
  }

  const unstoppedAuction: Call[] = ['1NT', '2C', 'Double', 'Pass'];
  const unstoppedBoard = makeRuleTestBoard({ description: 'No major fit or club stopper',
    dealer: 'N', practiceAuction: [...unstoppedAuction, 'Pass'],
    ...noClubStopper }).board;
  checks++;
  const unstopped = getBiddingTurnStatus(unstoppedBoard, unstoppedAuction, off);
  if (unstopped.kind !== 'scopeBoundary' ||
      unstopped.rule.id !== 'opener-rebid-scope-boundary-after-1nt-interference') {
    failures++;
    console.error('FAIL DONT-off missing natural-suit stopper should reach judgment boundary.');
  }

  const raisedAuction: Call[] = ['1NT', '2S', 'Double', '3S'];
  const raisedBoard = makeRuleTestBoard({ description: 'Advancer raises after negative Double',
    dealer: 'N', practiceAuction: [...raisedAuction, 'Pass'],
    ...spadeFit }).board;
  checks++;
  const raised = getBiddingTurnStatus(raisedBoard, raisedAuction, off);
  if (raised.kind !== 'scopeBoundary' ||
      raised.rule.id !== 'opener-rebid-dont-off-boundary-after-1nt-double-raise') {
    failures++;
    console.error('FAIL DONT-off opposing raise must not automatically force game.');
  }

  // A six-heart natural overcall, negative Double showing spades and 3H
  // competitive raise still leave room for opener to show a known 4-4 fit at 3S.
  const cheapFitAuction: Call[] = ['1NT', '2H', 'Double', '3H'];
  const cheapFitBoard = makeRuleTestBoard({
    description: 'Known spade fit remains economical after a natural 3H raise',
    dealer: 'N', practiceAuction: [...cheapFitAuction, '3S'],
    north: { S: 'AK63', H: '73', D: 'A43', C: 'A975' },
    east: { S: '94', H: 'KQJT96', D: 'KT6', C: '82' },
    south: { S: 'QJ52', H: 'A5', D: 'Q752', C: 'T43' },
    west: { S: 'T87', H: '842', D: 'J98', C: 'KQJ6' },
  }).board;
  const cheapFit = evaluateUserCall('3S', cheapFitBoard, cheapFitAuction, off);
  const cheapFitRule = cheapFit.userCallMatchingRules.find((rule) =>
    rule.id === 'opener-rebid-dont-off-fit-after-1nt-interference-double');
  const cheapFitLines = cheapFitRule === undefined ? [] :
    getOpenerOneNtInterferenceLines(cheapFit, cheapFitRule);
  checks++;
  if (cheapFitRule === undefined || cheapFitLines.length === 0 ||
      getBiddingTurnStatus(cheapFitBoard, cheapFitAuction, off).kind !== 'supported' ||
      cheapFit.applicableRules.some((rule) => rule.kind === 'scopeBoundary')) {
    failures++;
    console.error('FAIL cheap natural 3S fit must take precedence over opposing-raise boundary.');
  }
  const cheapFitOn = evaluateUserCall('3S', cheapFitBoard, cheapFitAuction,
    { ...dontOnSystem, dont: true });
  checks++;
  if (cheapFitOn.userCallMatchingRules.some((rule) => rule.id ===
      'opener-rebid-dont-off-fit-after-1nt-interference-double')) {
    failures++;
    console.error('FAIL competitive DONT-off fit rule must not apply with DONT enabled.');
  }

  checks++;
  const conventional = evaluateUserCall('2H',
    makeRuleTestBoard({ description: 'DONT-on artificial 2C', dealer: 'N',
      practiceAuction: ['1NT', '2C', 'Double', 'Pass', '2H'], ...doubleFit }).board,
    ['1NT', '2C', 'Double', 'Pass'], dontOnSystem);
  if (conventional.ruleDiagnostics.some((entry) =>
      entry.rule.id.startsWith('opener-rebid-dont-off-'))) {
    failures++;
    console.error('FAIL DONT-off opener rules leaked into DONT-on.');
  }
  console.log(`${failures} ***FAILURES***. DONT-off opener negative Double: ${checks} checks.`);
  return failures;
}

/// Focused DONT-off opener continuations after nonforcing natural responses.
/// These temporary hands test the physical auction; permanent exercises are deferred.
function runDontOffOpenerNaturalResponseTests (): number {
  const off = { ...dontOnSystem, dont: false };
  const cases = [
    {
      name: 'Minimum opener Passes a two-level natural heart response',
      north: { S: 'AKQJ', H: 'T98', D: 'JT9', C: 'A84' },
      east: { S: '84', H: '73', D: 'A52', C: 'KQJT96' },
      south: { S: '632', H: 'KQ642', D: 'K76', C: '32' },
      auction: ['1NT', '2C', '2H', 'Pass'] as Call[],
      call: 'Pass' as Call,
      ruleId: 'opener-rebid-pass-after-1nt-interference-natural-suit',
    },
    {
      name: 'Middle opener invites with three-card major support',
      north: { S: 'AKQJ', H: 'J98', D: 'JT9', C: 'A84' },
      east: { S: '84', H: '73', D: 'A52', C: 'KQJT96' },
      south: { S: '632', H: 'KQ642', D: 'K76', C: '32' },
      auction: ['1NT', '2C', '2H', 'Pass'] as Call[],
      call: '3H' as Call,
      ruleId: 'opener-rebid-raise-major-after-1nt-interference-natural-suit',
    },
    {
      name: 'Maximum opener bids major game with four-card support',
      north: { S: 'AQ73', H: 'AJ98', D: 'Q94', C: 'A8' },
      east: { S: '82', H: '74', D: 'A52', C: 'KQJT96' },
      south: { S: '965', H: 'KQ652', D: 'KJ73', C: '3' },
      auction: ['1NT', '2C', '2H', 'Pass'] as Call[],
      call: '4H' as Call,
      ruleId: 'opener-rebid-raise-major-after-1nt-interference-natural-suit',
    },
    {
      name: 'Minimum opener may Pass a nonforcing natural three-level minor',
      north: { S: '75', H: 'AKQ7', D: 'J94', C: 'KQ83' },
      east: { S: 'AQJT96', H: 'T3', D: '752', C: '96' },
      south: { S: '82', H: 'J986', D: 'AKQ63', C: '74' },
      auction: ['1NT', '2S', '3D', 'Pass'] as Call[],
      call: 'Pass' as Call,
      ruleId: 'opener-rebid-pass-after-1nt-interference-natural-suit',
    },
    {
      name: 'Stopped three-level natural minor response reaches 3NT',
      north: { S: 'K5', H: 'AK75', D: 'J94', C: 'KQ83' },
      east: { S: 'AQJT96', H: 'T3', D: '752', C: '96' },
      south: { S: '82', H: 'J986', D: 'AKQ63', C: '74' },
      auction: ['1NT', '2S', '3D', 'Pass'] as Call[],
      call: '3NT' as Call,
      ruleId: 'opener-rebid-3nt-after-1nt-interference-natural-suit',
    },
  ];
  let checks = 0;
  let failures = 0;
  for (const item of cases) {
    const board = makeRuleTestBoard({ description: item.name, dealer: 'N',
      practiceAuction: [...item.auction, item.call],
      north: item.north, east: item.east, south: item.south }).board;
    const result = evaluateUserCall(item.call, board, item.auction, off);
    const rule = result.userCallMatchingRules.find((entry) => entry.id === item.ruleId);
    const lines = rule === undefined ? [] : getOpenerOneNtInterferenceLines(result, rule);
    const status = getBiddingTurnStatus(board, item.auction, off);
    checks++;
    if (rule === undefined || status.kind !== 'supported' || lines.length === 0 ||
        lines.some((line) => line.includes('DONT 2H shows both majors'))) {
      failures++;
      console.error('FAIL DONT-off opener natural response: ' + item.name + '.');
    }
  }

  // Responder's natural 2H and advancer's competitive 3C are distinct from a
  // DONT-on 2C relay. The DONT-off turn is recognized but no bid is invented.
  const raised = {
    north: { S: 'AQ73', H: 'AJ98', D: 'Q94', C: 'A8' },
    east: { S: '82', H: '74', D: 'A52', C: 'KQJT96' },
    south: { S: '965', H: 'KQ652', D: 'KJ73', C: '3' },
  };
  const auction: Call[] = ['1NT', '2C', '2H', '3C'];
  const board = makeRuleTestBoard({ description: 'Advancer raised after natural response',
    dealer: 'N', practiceAuction: [...auction, 'Pass'], ...raised }).board;
  const boundary = getBiddingTurnStatus(board, auction, off);
  const conventional = getBiddingTurnStatus(board, auction, dontOnSystem);
  checks++;
  if (boundary.kind !== 'scopeBoundary' ||
      boundary.rule.id !==
        'opener-rebid-dont-off-boundary-after-1nt-natural-response-raise' ||
      conventional.kind !== 'noModeledStage') {
    failures++;
    console.error('FAIL DONT-off natural response followed by advancer raise boundary.');
  }

  console.log(failures + ' ***FAILURES***. DONT-off opener natural responses: ' +
    checks + ' checks.');
  return failures;
}

/// Test the partnership promise across 1NT interference, opener's next call,
/// and the delivered explanation. Construct hands, not new practice selections.
function runOneNtInterferenceDoubleContinuityTests (): number {
  let failures = 0;
  let checks = 0;
  const prefix: Call[] = ['1NT', '2S', 'Double', 'Pass'];
  const east = { S: 'KQJT96', H: 'A52', D: '86', C: '94' };
  const south = { S: '85', H: '9763', D: 'KQJ5', C: 'AJT' };
  const cases = [
    { north: { S: 'A74', H: 'KJ84', D: 'A92', C: 'KQ7' },
      call: '3H' as Call, ruleId: 'opener-rebid-fit-after-1nt-interference-double' },
    { north: { S: 'A74', H: 'KJ8', D: 'A92', C: 'KQ72' },
      call: '3NT' as Call, ruleId: 'opener-rebid-3nt-after-1nt-interference-double' },
    { north: { S: 'A74', H: 'KJ8', D: 'A92', C: 'K872' },
      call: '2NT' as Call, ruleId: 'opener-rebid-2nt-after-1nt-interference-double' },
  ];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({
      description: 'DONT natural spades and four-heart takeout Double',
      practiceAuction: [...prefix, test.call], north: test.north, south, east,
    });
    const opening = evaluateUserCall('1NT', board, [], dontOnSystem);
    const overcall = evaluateUserCall('2S', board, prefix.slice(0, 1), dontOnSystem);
    const response = evaluateUserCall('Double', board, prefix.slice(0, 2), dontOnSystem);
    const doubleEvidence = response.ruleDiagnostics.find(({ rule }) =>
      rule.id === 'partner-of-1nt-after-interference-negative-double')
      ?.candidates.find(({ call }) => call === 'Double')?.callEvidence?.requirements;
    checks++;
    if (opening.userCallMatchingRules.length === 0 ||
        !overcall.userCallMatchingRules.some(({ id }) => id === 'overcall-dont-natural-spades') ||
        !response.userCallMatchingRules.some(({ id }) =>
          id === 'partner-of-1nt-after-interference-negative-double') ||
        !doubleEvidence?.some((item) => item.kind === 'suitLength' &&
          item.suit === 'H' && item.min === 4 && item.passed) ||
        doubleEvidence.some((item) => item.kind === 'suitLength' && item.suit === 'C')) {
      failures++;
      console.error('FAIL responder Double must promise four hearts after DONT 2S.');
    }
    const result = evaluateUserCall(test.call, board, prefix, dontOnSystem);
    const selected = result.userCallMatchingRules.find(({ id }) => id === test.ruleId);
    const lines = selected === undefined ? [] : getOpenerOneNtInterferenceLines(result, selected);
    const delivered = getBidExplanationLines({
      title: 'Opener rebid', call: test.call,
      status: getBiddingTurnStatus(board, prefix, dontOnSystem), result,
      handFacts: getHandFacts(board.deal.N), auctionLength: prefix.length,
      previewLines: [], seatLabel: 'North', recordedUnjudged: false,
    });
    checks++;
    if (selected === undefined || lines.length === 0 ||
        !lines.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL evaluated ${test.call} and its explanation after takeout Double.`);
    }
    checks++;
    const wrongFitCall: Call = test.call === '3H' ? '3C' : '3H';
    if (evaluateUserCall(wrongFitCall, board, prefix, dontOnSystem)
          .userCallMatchingRules.some(({ id }) =>
            id === 'opener-rebid-fit-after-1nt-interference-double') ||
        (test.call === '3H' && evaluateUserCall('3NT', board, prefix, dontOnSystem)
          .userCallMatchingRules.some(({ id }) =>
            id === 'opener-rebid-3nt-after-1nt-interference-double'))) {
      failures++;
      console.error('FAIL unsupported strain or NT displaces the evaluated heart fit.');
    }
  }
  checks++;
  const raisedBoard = makeRuleTestBoard({
    description: 'Opponent raises DONT spades',
    practiceAuction: ['1NT', '2S', 'Double', '3S'],
    north: cases[0]!.north, south, east,
  }).board;
  const raised: Call[] = ['1NT', '2S', 'Double', '3S'];
  const raisedResult = evaluateUserCall('4H', raisedBoard, raised, dontOnSystem);
  if (getBiddingTurnStatus(raisedBoard, raised, dontOnSystem).kind === 'supported' ||
      getApplicableCandidateCalls(raisedResult).length > 0) {
    failures++;
    console.error('FAIL opposing 3S raise must remain outside selected continuations.');
  }
  checks++;
  const stayman = RULE_TEST_DEAL_BUCKETS.find(({ id }) => id === 'nt-2nt')?.deals[8];
  if (stayman === undefined) {
    failures++;
    console.error('FAIL missing 2NT Stayman no-fit example.');
  } else {
    const { board } = makeRuleTestBoard(stayman);
    const auction: Call[] = stayman.practiceAuction.slice(0, 6);
    const system = { ...dontOnSystem, ...stayman.requiredSystem };
    const result = evaluateUserCall('3NT', board, auction, system);
    const rule = result.userCallMatchingRules.find(({ id }) =>
      id === 'responder-rebid-2nt-stayman-game-3nt');
    const diagnostic = result.ruleDiagnostics.flatMap(({ candidates }) => candidates)
      .find(({ call, ruleApplies }) => call === '3NT' && ruleApplies);
    const evidence = diagnostic?.callEvidence?.conventionalResponderRebid;
    const lines = rule === undefined ? [] : getConventionalResponderRebidLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Responder rebid', call: '3NT',
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || evidence?.kind !== 'ntConvention' ||
        evidence.fitFound || lines.length === 0 ||
        !lines.every((line) => delivered.includes(line))) {
      failures++;
      console.error('FAIL 2NT Stayman no-fit explanation and evidence delivery.');
    }
  }
  console.log(`${failures} ***FAILURES***. DONT Double continuity and Stayman: ` +
    `${checks} checks.\n`);
  return failures;
}

//// Advancing after overcalls and Doubles

/// This first advancer family must not leak into interfering or higher-level auctions.
/// The stopper boundary tests the hand rather than merely omitting an NT expectation.
function runAdvancingBoundaryTests (): number {
  const deal = ADVANCER_AFTER_ONE_LEVEL_SUIT_OVERCALL_TEST_DEALS[4];
  if (deal === undefined) {
    console.error('FAIL advancing boundaries require the 1NT advance fixture.');
    return 1;
  }
  const { board } = makeRuleTestBoard(deal);
  const excluded: Call[][] = [
    ['1D', '1S', '2S'], // An artificial responder cuebid is not a natural advance context.
    ['1D', '2H', 'Pass'], // A preemptive jump overcall.
  ];
  let checks = 0;
  let failures = 0;
  for (const auction of excluded) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(
      evaluateUserCall('Pass', board, auction, defaultBiddingSystem));
    if (candidates.length !== 0) {
      failures += 1;
      console.error(`FAIL advancing rules leaked into ${auction.join(' ')}: ` +
                    formatCandidates(candidates));
    }
  }
  // The ordinary two-level family must stay inactive after an unsupported responder action
  // or a jump overcall.
  for (const auction of [
    ['1D', '2C', '3D'], ['1D', '3C', 'Pass'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(
      evaluateUserCall('Pass', board, auction, defaultBiddingSystem));
    if (candidates.length !== 0) {
      failures += 1;
      console.error(`FAIL two-level advancing rules leaked into ${auction.join(' ')}: ` +
                    formatCandidates(candidates));
    }
  }
  // Reuse the opener and overcaller holdings in separately constructed West-dealt tests.
  const twoLevelNtDeal = ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS[2];
  if (twoLevelNtDeal === undefined) {
    failures += 1;
    console.error('FAIL advancing boundaries require the two-level 2NT fixture.');
  } else {
    const { board: noTwoLevelStopperBoard } = makeRuleTestBoard({
      description: twoLevelNtDeal.description, dealer: 'W',
      practiceAuction: twoLevelNtDeal.practiceAuction,
      north: twoLevelNtDeal.east!,
      west: twoLevelNtDeal.north,
      // East receives the remaining cards after this constructed South holding.
      south: { S: 'JT98', H: 'KQJ', D: 'T983', C: 'A4' }, // 11 HCP; no diamond stopper.
    });
    checks += 1;
    const ntCandidates = getApplicableCandidateCalls(evaluateUserCall(
      '2NT', noTwoLevelStopperBoard, ['1D', '2C', 'Pass'], defaultBiddingSystem));
    if (ntCandidates.some(({ call }) => call === '2NT')) {
      failures += 1;
      console.error('FAIL advancing 2NT requires a stopper in opener’s suit.');
    }
  }
  const threeLevelDeal = ADVANCER_AFTER_TWO_LEVEL_SUIT_OVERCALL_TEST_DEALS[7];
  if (threeLevelDeal === undefined) {
    failures += 1;
    console.error('FAIL advancing boundaries require the 3D fixture.');
  } else {
    const { board: insufficientHcpBoard } = makeRuleTestBoard({
      description: threeLevelDeal.description, dealer: 'W',
      practiceAuction: threeLevelDeal.practiceAuction,
      north: threeLevelDeal.east!,
      west: threeLevelDeal.north,
      // East receives the remaining cards after this constructed South holding.
      south: { S: 'T9', H: 'T7', D: 'AJT54', C: 'KQJ9' }, // 11 HCP, despite good diamonds.
    });
    checks += 1;
    const newSuitCandidates = getApplicableCandidateCalls(evaluateUserCall(
      '3D', insufficientHcpBoard, ['1S', '2H', 'Pass'], defaultBiddingSystem));
    if (newSuitCandidates.some(({ call }) => call === '3D')) {
      failures += 1;
      console.error('FAIL three-level new-suit advance requires at least 12 HCP.');
    }
  }
  // Holding 12 HCP is not sufficient if an economical three-level new suit lacks quality.
  const { board: weakSuitBoard } = makeRuleTestBoard({
    description: '3D suit-quality rejection after a genuine 2H overcall.',
    dealer: 'W', practiceAuction: ['1S', '2H', 'Pass', '3D'],
    west: { S: 'KQJ74', H: 'K82', D: 'A93', C: '65' },
    north: { S: '3', H: 'AQJT96', D: 'K86', C: 'Q72' },
    south: { S: 'AT', H: '75', D: 'T7542', C: 'AKJ9' },
  });
  checks += 1;
  const weakSuitCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3D', weakSuitBoard, ['1S', '2H', 'Pass'], defaultBiddingSystem));
  if (weakSuitCandidates.some(({ call }) => call === '3D')) {
    failures += 1;
    console.error('FAIL three-level new-suit advance requires concentrated suit honors.');
  }
  const { board: noStopperBoard } = makeRuleTestBoard({
    description: deal.description, dealer: 'W',
    practiceAuction: deal.practiceAuction,
    north: deal.east!,
    west: deal.north,
    // East receives the remaining cards after this constructed South holding.
    south: { ...deal.west!, D: 'T953' }, // Swap K for T: 8 HCP and no diamond stopper.
  });
  checks += 1;
  const candidates = getApplicableCandidateCalls(evaluateUserCall(
    '1NT', noStopperBoard, ['1D', '1S', 'Pass'], defaultBiddingSystem));
  if (candidates.some((candidate) => candidate.call === '1NT')) {
    failures += 1;
    console.error('FAIL advancing 1NT requires a stopper in opener’s suit.');
  }
  console.log(`${failures} ***FAILURES***. Advancing boundaries: ${checks} checks.`);
  console.log('  Prevents ordinary suit-overcall advances from appearing in unsupported');
  console.log('  auctions; checks stoppers, suit quality, and strength requirements.\n');
  return failures;
}
/// The obligatory response to a takeout Double applies only when responder Passes.
/// A raise, natural response or Redouble must not inherit the doubled-contract claim.
function runTakeoutAdvancePassContextTests (): number {
  const cases: { deals: RuleTestDeal[]; index: number; opponentPassed: boolean }[] = [
    { deals: ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, index: 0, opponentPassed: true },
    { deals: ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS, index: 11, opponentPassed: true },
    { deals: ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS,
      index: 1, opponentPassed: false },
    { deals: ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_TAKEOUT_DOUBLE_TEST_DEALS,
      index: 2, opponentPassed: false },
    { deals: ADVANCER_AFTER_TAKEOUT_REDOUBLE_TEST_DEALS,
      index: 0, opponentPassed: false },
  ];
  let failures = 0;
  for (const example of cases) {
    const deal = example.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 3);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('Pass', board, auction, system);
    const minimum = result.ruleDiagnostics.find(({ rule }) =>
      rule.id === 'advance-takeout-double-minimum-suit');
    const hasMinimumSelection = minimum?.callEvidence?.takeoutSuitSelection?.jump === 0;
    const specificReasons = getTakeoutAdvanceFailureLines(result);
    const seat = getSeatAtOffset(board.dealer, auction.length);
    const feedback = getBidExplanationLines({
      title: 'Review', call: 'Pass', result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 ||
        hasMinimumSelection !== example.opponentPassed ||
        (specificReasons.length > 0) !== example.opponentPassed ||
        specificReasons.some((line) => !feedback.includes(line)) ||
        (!example.opponentPassed && feedback.length === 0)) {
      failures++;
      console.error('FAIL takeout Double Pass context: ' + auction.join(' ') + '.');
    }
  }
  console.log(failures + ' ***FAILURES***. Takeout Double Pass context: ' +
    cases.length + ' checks.\n');
  return failures;
}

/// Verify that an alternative comparison is delivered only when both specific
/// advancing rule candidates qualify, including the agreement-dependent 2NT choices.
function runStage8CAlternativeAdvanceTests (): number {
  let failures = 0;
  let checks = 0;
  const examples: { bucket: string; index: number; call: Call; ruleId: string;
    alternative: Call; alternativeRuleId: string; texas?: boolean; jacoby?: boolean;
    comparison: 'jump' | 'twoNt' }[] = [
    { bucket: 'advance-jump-overcall', index: 8, call: 'Pass',
      ruleId: 'advance-jump-overcall-pass', alternative: '4H',
      alternativeRuleId: 'advance-jump-overcall-major-game', comparison: 'jump' },
    { bucket: 'advance-jump-overcall', index: 8, call: '4H',
      ruleId: 'advance-jump-overcall-major-game', alternative: 'Pass',
      alternativeRuleId: 'advance-jump-overcall-pass', comparison: 'jump' },
    { bucket: 'overcall-weak-two-2nt', index: 2, call: '4H',
      ruleId: 'advance-weak-two-2nt-texas-to-spades', alternative: '3H',
      alternativeRuleId: 'advance-weak-two-2nt-transfer-to-spades', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 2, call: '3H',
      ruleId: 'advance-weak-two-2nt-transfer-to-spades', alternative: '4H',
      alternativeRuleId: 'advance-weak-two-2nt-texas-to-spades', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 5, call: '4H',
      ruleId: 'advance-weak-two-2nt-natural-major-game', alternative: '3D',
      alternativeRuleId: 'advance-weak-two-2nt-transfer-to-hearts', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 5, call: '3D',
      ruleId: 'advance-weak-two-2nt-transfer-to-hearts', alternative: '4H',
      alternativeRuleId: 'advance-weak-two-2nt-natural-major-game', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 2, call: '4S', texas: false,
      ruleId: 'advance-weak-two-2nt-natural-major-game', alternative: '3H',
      alternativeRuleId: 'advance-weak-two-2nt-transfer-to-spades', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 2, call: '3H', texas: false,
      ruleId: 'advance-weak-two-2nt-transfer-to-spades', alternative: '4S',
      alternativeRuleId: 'advance-weak-two-2nt-natural-major-game', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 5, call: '4D', texas: true,
      ruleId: 'advance-weak-two-2nt-texas-to-hearts', alternative: '3D',
      alternativeRuleId: 'advance-weak-two-2nt-transfer-to-hearts', comparison: 'twoNt' },
    { bucket: 'overcall-weak-two-2nt', index: 5, call: '3D', texas: true,
      ruleId: 'advance-weak-two-2nt-transfer-to-hearts', alternative: '4D',
      alternativeRuleId: 'advance-weak-two-2nt-texas-to-hearts', comparison: 'twoNt' },
  ];
  for (const example of examples) {
    checks++;
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === example.bucket)
      ?.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 3);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem,
      ...(example.texas === undefined ? {} : { texasTransfers: example.texas }),
      ...(example.jacoby === undefined ? {} : { jacobyTransfers: example.jacoby }) };
    const result = evaluateUserCall(example.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const qualified = getApplicableCandidateCalls(result);
    const confirmed = qualified.some((item) => item.call === example.alternative &&
      item.rule.id === example.alternativeRuleId);
    const lines = rule === undefined ? [] : example.comparison === 'jump'
      ? getJumpAdvanceAlternativeLines(result, rule) :
        getWeakTwoTwoNtAdvanceAlternativeLines(result, rule);
    const original = rule === undefined ? [] : example.comparison === 'jump'
      ? getJumpAdvanceLines(result, rule) : getNotrumpPartnerResponseLines(result, rule);
    const seat = getSeatAtOffset(board.dealer, auction.length);
    const delivered = getBidExplanationLines({
      title: 'Advancer', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    if (rule === undefined || !confirmed || lines.length === 0 || original.length === 0 ||
        lines.some((line) => !delivered.includes(line) ||
          !line.includes(example.alternativeRuleId)) ||
        original.some((line) => !delivered.includes(line))) {
      failures++;
      console.error('FAIL Stage 8C qualifying alternatives: ' + example.bucket +
        '/' + example.index + ' ' + example.call);
    }
  }
  for (const example of [
    { bucket: 'advance-jump-overcall', index: 9, call: 'Pass' as Call,
      ruleId: 'advance-jump-overcall-pass', comparison: 'jump' as const },
    { bucket: 'overcall-weak-two-2nt', index: 4, call: '3S' as Call,
      ruleId: 'advance-weak-two-2nt-natural-major-signoff', comparison: 'twoNt' as const },
    { bucket: 'overcall-weak-two-2nt', index: 2, call: '4H' as Call,
      ruleId: 'advance-weak-two-2nt-texas-to-spades', jacoby: false,
      comparison: 'twoNt' as const },
  ]) {
    checks++;
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === example.bucket)
      ?.deals[example.index];
    if (deal === undefined) { failures++; continue; }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 3);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem,
      ...('jacoby' in example ? { jacobyTransfers: example.jacoby } : {}) };
    const result = evaluateUserCall(example.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const lines = rule === undefined ? [] : example.comparison === 'jump'
      ? getJumpAdvanceAlternativeLines(result, rule) :
        getWeakTwoTwoNtAdvanceAlternativeLines(result, rule);
    if (rule === undefined || lines.length > 0) {
      failures++;
      console.error('FAIL Stage 8C unsupported alternative: ' + example.bucket +
        '/' + example.index + ' ' + example.call);
    }
  }
  console.log(failures + ' ***FAILURES***. Stage 8C checked alternatives: ' +
    checks + ' checks.\n');
  return failures;
}

/// Verify that advancing honors come from evaluated evidence and reach the explanation panel.
/// Preserve ordinary two-level new suits without a required honor standard.
function runAdvancingSuitHonorEvidenceTests (): number {
  const positive: { bucket: string; index: number; ruleId: string;
    kind: 'natural' | 'raise' | 'response' | 'jump'; noHonorRequirement?: boolean }[] = [
    { bucket: 'advance-two-level-suit-overcall', index: 6,
      ruleId: 'advance-two-level-suit-overcall-new-suit-at-three-level', kind: 'natural' },
    { bucket: 'advance-two-level-suit-overcall', index: 7,
      ruleId: 'advance-two-level-suit-overcall-new-suit-at-three-level', kind: 'natural' },
    { bucket: 'advance-after-responder-raise-overcall', index: 5,
      ruleId: 'advance-one-level-suit-overcall-after-responder-raise-new-suit-three-level', kind: 'raise' },
    { bucket: 'advance-after-responder-raise-double', index: 2,
      ruleId: 'advance-takeout-double-after-responder-raise-new-suit-three-level', kind: 'raise' },
    { bucket: 'advance-after-responder-action-overcall', index: 8,
      ruleId: 'advance-suit-overcall-after-responder-natural-action-new-suit-three-level', kind: 'response' },
    { bucket: 'advance-after-responder-action-double', index: 4,
      ruleId: 'advance-takeout-double-after-responder-natural-action-new-suit-three-level', kind: 'response' },
    { bucket: 'advance-jump-overcall', index: 12,
      ruleId: 'advance-jump-overcall-forcing-new-suit', kind: 'jump' },
    { bucket: 'advance-jump-overcall', index: 13,
      ruleId: 'advance-jump-overcall-forcing-new-suit', kind: 'jump' },
    { bucket: 'advance-after-responder-raise-overcall', index: 4,
      ruleId: 'advance-one-level-suit-overcall-after-responder-raise-new-suit-two-level',
      kind: 'raise', noHonorRequirement: true },
  ];
  let failures = 0;
  for (const item of positive) {
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === item.bucket)
      ?.deals[item.index];
    if (deal === undefined) { failures++; continue; }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 3);
    const call = deal.practiceAuction[3]!;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(call, board, auction, system);
    const rule = result.userCallMatchingRules.find((rule) => rule.id === item.ruleId);
    const diagnostic = result.ruleDiagnostics.find(({ rule }) => rule.id === item.ruleId);
    const evidence = item.kind === 'natural' ? diagnostic?.callEvidence?.advanceNewSuitQuality
      ?.considered.find((x) => x.call === call) : item.kind === 'raise' ?
      diagnostic?.callEvidence?.competitiveRaiseNewSuit?.considered.find((x) => x.call === call) :
      item.kind === 'response' ? diagnostic?.callEvidence?.competitiveNaturalNewSuit
        ?.considered.find((x) => x.call === call) :
        diagnostic?.callEvidence?.jumpAdvance?.considered?.find((x) => x.call === call);
    const seat = getSeatAtOffset(board.dealer, 3);
    const hand = board.deal[seat];
    const suit = call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    const honors = (['A', 'K', 'Q', 'J', 'T'] as const).filter((rank) =>
      hand.cards.some((card) => card.suit === suit && card.rank === rank));
    const top = honors.filter((rank) => rank === 'A' || rank === 'K' || rank === 'Q').length;
    const standard = item.noHonorRequirement ? null : top >= 2 ? 'twoTopThree' : 'threeTopFive';
    const messages = rule === undefined ? [] : item.kind === 'natural'
      ? getNaturalAdvanceLines(result, rule) : item.kind === 'raise'
        ? getCompetitiveRaiseAdvanceLines(result, rule) : item.kind === 'response'
          ? getCompetitiveNaturalAdvanceLines(result, rule) : getJumpAdvanceLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'Advancer', call, result, status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(hand), auctionLength: 3, previewLines: [],
      seatLabel: seat, recordedUnjudged: false,
    });
    if (rule === undefined || !evidence?.qualityPassed ||
        evidence.length !== getHandFacts(hand).lengths[suit] ||
        evidence.honors?.join(',') !== honors.join(',') ||
        evidence.qualityStandard !== standard || messages.length === 0 ||
        messages.some((message) => !delivered.includes(message))) {
      failures++;
      console.error('FAIL advancing honor evidence: ' + item.bucket + '/' + item.index);
    }
  }
  for (const item of [
    { bucket: 'advance-after-responder-raise-overcall', index: 0, call: '3C' as Call },
    { bucket: 'advance-jump-overcall', index: 0, call: '2S' as Call },
  ]) {
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === item.bucket)
      ?.deals[item.index];
    if (deal === undefined) { failures++; continue; }
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 3);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(item.call, board, auction, system);
    const isJump = item.bucket === 'advance-jump-overcall';
    const ruleId = isJump ? 'advance-jump-overcall-forcing-new-suit' :
      'advance-one-level-suit-overcall-after-responder-raise-new-suit-three-level';
    const diagnostic = result.ruleDiagnostics.find(({ rule }) => rule.id === ruleId);
    const choice = isJump ? diagnostic?.callEvidence?.jumpAdvance?.considered
      ?.find((x) => x.call === item.call) : diagnostic?.callEvidence?.competitiveRaiseNewSuit
        ?.considered.find((x) => x.call === item.call);
    const messages = isJump ? getJumpAdvanceFailureLines(result) :
      getCompetitiveRaiseAdvanceFailureLines(result);
    const seat = getSeatAtOffset(board.dealer, 3);
    const delivered = getBidExplanationLines({
      title: 'Advancer', call: item.call, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal[seat]), auctionLength: 3, previewLines: [],
      seatLabel: seat, recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 || choice === undefined || choice.qualityPassed ||
        choice.honors === undefined || messages.length === 0 ||
        messages.some((message) => !delivered.includes(message))) {
      failures++;
      console.error('FAIL rejected advancing suit honors: ' + item.bucket);
    }
  }
  console.log(failures + ' ***FAILURES***. Advancing new-suit honors: ' +
    (positive.length + 2) + ' checks.\n');
  return failures;
}

/// Guard takeout-double advances against unsupported auctions and check suit-length
/// fallback behavior independently from the representative practice deals.
function runTakeoutAdvanceBoundaryTests (): number {
  const zeroDeal = ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[1];
  const jumpDeal = ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[3];
  const notrumpDeal = ADVANCER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[6];
  if (zeroDeal === undefined || jumpDeal === undefined || notrumpDeal === undefined) {
    console.error('FAIL takeout-double boundaries require saved advancing fixtures.');
    return 1;
  }
  const { board } = makeRuleTestBoard(zeroDeal);
  let checks = 0;
  let failures = 0;
  for (const auction of [
    ['1NT', 'Double', 'Pass'], // No agreed takeout-double meaning over natural 1NT.
    ['3D', 'Double', 'Pass'], // Three-level preempt defenses are intentionally omitted.
    ['1D', '1S', 'Pass'], // A suit overcall is not a takeout double.
    ['1D', 'Pass', 'Pass'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', board, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.startsWith('advance-takeout-double-'))) {
      failures += 1;
      console.error(`FAIL takeout advances leaked into ${auction.join(' ')}.`);
    }
  }
  // Zero HCP and no four-card unbid suit must allow a three-card suit.
  checks += 1;
  const rescue = getApplicableCandidateCalls(evaluateUserCall(
    '1H', board, ['1D', 'Double', 'Pass'], defaultBiddingSystem));
  if (! rescue.some(({ call, rule }) => call === '1H' &&
      rule.id === 'advance-takeout-double-minimum-suit')) {
    failures += 1;
    console.error('FAIL takeout double needs a weak three-card suit escape.');
  }
  // In contrast, a three-card unbid suit is not offered if a four-card option exists.
  const { board: fourCardBoard } = makeRuleTestBoard({
    description: jumpDeal.description, dealer: 'W',
    practiceAuction: jumpDeal.practiceAuction,
    north: jumpDeal.east!,
    west: jumpDeal.north,
    // East receives the remaining cards after this constructed South holding.
    south: { S: 'QJ5', H: '762', D: 'T95', C: 'JT42' }, // 4 points and four clubs.
  });
  checks += 1;
  const fourCardChoices = getApplicableCandidateCalls(evaluateUserCall(
    '1H', fourCardBoard, ['1D', 'Double', 'Pass'], defaultBiddingSystem));
  if (fourCardChoices.some(({ call, rule }) => call === '1H' &&
      rule.id === 'advance-takeout-double-minimum-suit')) {
    failures += 1;
    console.error('FAIL three-card fallback activated when another unbid suit has four cards.');
  }
  const { board: notrumpBoard } = makeRuleTestBoard({
    description: notrumpDeal.description, dealer: 'W',
    practiceAuction: notrumpDeal.practiceAuction,
    north: notrumpDeal.east!,
    west: notrumpDeal.north,
    // East receives the remaining cards after this constructed South holding.
    south: { S: 'QJ5', H: 'T762', D: '83', C: 'AJ42' }, // 8 HCP, balanced, no D stopper.
  });
  checks += 1;
  const ntCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '1NT', notrumpBoard, ['1D', 'Double', 'Pass'], defaultBiddingSystem));
  if (ntCandidates.some(({ call }) => call === '1NT')) {
    failures += 1;
    console.error('FAIL takeout double 1NT needs a stopper.');
  }
  console.log(`${failures} ***FAILURES***. Takeout advancing boundaries: ${checks} checks.`);
  console.log('  Checks takeout-double auction eligibility, the exceptional three-card');
  console.log('  suit response, and stopper requirements for notrump advances.\n');
  return failures;
}
/// Check that shared 1NT declarations respect actual bidding roles and both range settings.
function runSharedOneNtAdvanceBoundaryTests (): number {
  const seed = ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS[1];
  if (seed === undefined) {
    console.error('FAIL natural 1NT advancing boundaries need a practice deal.');
    return 1;
  }
  const { board } = makeRuleTestBoard(seed);
  let checks = 0;
  let failures = 0;
  const cases: { auction: Call[]; shouldMatch: boolean }[] = [
    { auction: ['1D', '1NT', 'Pass'], shouldMatch: true },
    { auction: ['1D', '1NT', '2D'], shouldMatch: false },
    { auction: ['1NT', 'Double', 'Pass'], shouldMatch: false },
    { auction: ['2D', '2NT', 'Pass'], shouldMatch: false },
    { auction: ['1D', 'Double', 'Pass'], shouldMatch: false },
    { auction: ['1D', '1S', 'Pass'], shouldMatch: false },
    { auction: ['1D', 'Pass'], shouldMatch: false },
    { auction: ['Pass', '1D', '1NT', 'Pass'], shouldMatch: true },
  ];
  for (const testCase of cases) {
    checks += 1;
    const results = evaluateUserCall('2NT', board, testCase.auction, defaultBiddingSystem);
    const contextMatches = results.ruleDiagnostics.some(({ rule }) =>
      rule.id === 'respond-to-1nt-w/-2nt-8-9-invitational');
    if (contextMatches !== testCase.shouldMatch) {
      failures += 1;
      console.error(`FAIL shared 1NT context for ${testCase.auction.join(' ')}.`);
    }
  }
  // The same rule IDs and setting-dependent HCP ranges apply after an opening and an overcall.
  const sevenPointDeal = ADVANCER_AFTER_NATURAL_1NT_OVERCALL_TEST_DEALS[8];
  if (sevenPointDeal === undefined) {
    return failures + 1;
  }
  const { board: sevenPointBoard } = makeRuleTestBoard(sevenPointDeal);
  for (const range of ['15-17', '16-18'] as const) {
    const system = { ...defaultBiddingSystem, oneNtOpening: range };
    checks += 1;
    const bids = getApplicableCandidateCalls(evaluateUserCall(
      '2NT', sevenPointBoard, ['1D', '1NT', 'Pass'], system));
    const invites = bids.some(({ call, rule }) =>
      call === '2NT' && rule.id === 'respond-to-1nt-w/-2nt-8-9-invitational');
    if (invites !== (range === '16-18')) {
      failures += 1;
      console.error(`FAIL 1NT advance invitation under ${range} agreement.`);
    }
  }
  // Complete direct-overcall setups exercise both sides of the transfer preference.
  // The two rules are individually eligible before selection; weak hands keep both choices.
  const transferDeals = [
    {
      description: 'Direct 1NT advance, eight HCP and five-five majors',
      dealer: 'N', practiceAuction: ['1D', '1NT', 'Pass'],
      north: { S: 'A32', H: 'A', D: 'KJT96', C: '7653' },
      east: { S: 'JT9', H: 'KT6', D: 'A74', C: 'AKJ8' },
      south: { S: 'Q4', H: '9752', D: 'Q53', C: 'T942' },
      west: { S: 'K8765', H: 'QJ843', D: '82', C: 'Q' },
    },
    {
      description: 'Direct 1NT advance, ten HCP and five-five majors',
      dealer: 'N', practiceAuction: ['1D', '1NT', 'Pass'],
      north: { S: 'T9', H: 'T9', D: 'AKJ973', C: 'KT4' },
      east: { S: 'AJ4', H: 'AK2', D: 'Q65', C: 'J865' },
      south: { S: 'Q32', H: '765', D: 'T4', C: 'Q9732' },
      west: { S: 'K8765', H: 'QJ843', D: '82', C: 'A' },
    },
  ] satisfies RuleTestDeal[];
  // Exchange only the singleton club to cover both ranges' boundaries with valid hands.
  const eight = transferDeals[0]!;
  const transferCases: { deal: RuleTestDeal; expected: [Call[], Call[]] }[] = [
    { deal: { ...eight, east: { ...eight.east, C: 'AKJQ' }, west: { ...eight.west, C: '8' } },
      expected: [['2D', '2H'], ['2D', '2H']] },
    { deal: { ...eight, east: { ...eight.east, C: 'AKQ8' }, west: { ...eight.west, C: 'J' } },
      expected: [['2D', '2H'], ['2D']] },
    { deal: eight, expected: [['2D'], ['2D']] },
    { deal: { ...eight, east: { ...eight.east, C: 'AQJ8' }, west: { ...eight.west, C: 'K' } },
      expected: [['2D'], ['2H']] },
    { deal: transferDeals[1]!, expected: [['2H'], ['2H']] },
  ];
  for (const { deal, expected } of transferCases) {
    const { board: transferBoard } = makeRuleTestBoard(deal);
    for (const range of ['15-17', '16-18'] as const) {
      const system = { ...defaultBiddingSystem, oneNtOpening: range, jacobyTransfers: true };
      const hcp = getHandFacts(transferBoard.deal.W).hcp;
      const wanted = expected[range === '15-17' ? 0 : 1];
      const result = evaluateUserCall('2D', transferBoard, deal.practiceAuction, system);
      const calls = getApplicableCandidateCalls(result).map(({ call }) => call);
      const suppressed = result.ruleDiagnostics.flatMap(({ candidates }) => candidates).filter(
        (candidate) => !candidate.ruleApplies &&
          candidate.callEvidence?.responseSelection?.reason === 'fiveFiveTransferOrder');
      checks++;
      const validSetup = deal.practiceAuction.every((call, index) =>
        getApplicableCandidateCalls(evaluateCurrentContextRules(transferBoard,
          deal.practiceAuction.slice(0, index), system)).some((candidate) => candidate.call === call));
      if (!validSetup || JSON.stringify([...calls].sort()) !== JSON.stringify(wanted) ||
          suppressed.length !== 2 - wanted.length || suppressed.some((candidate) => {
            const selection = candidate.callEvidence?.responseSelection;
            return wanted.includes(candidate.call) || selection?.reason !== 'fiveFiveTransferOrder' ||
              selection.preferredCall !== wanted[0];
          })) {
        failures++;
        console.error(`FAIL direct natural 1NT transfer preference at ${hcp} HCP under ${range}.`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Shared 1NT advancing boundaries: ${checks} checks.`);
  console.log('  Verifies that shared 1NT rules work after openings and overcalls,');
  console.log('  respect partnership range settings, and exclude unrelated auctions.\n');
  return failures;
}
/// A strong, long minor can leave an unbalanced game-going hand without a definite
/// response to 1NT. Check the explanatory boundary without inventing a new bid.
function runOneNtLongMinorBoundaryTests (): number {
  // The exact deal that exposed the missing explanation; this is a test hand, not a practice deal.
  const { board } = makeRuleTestBoard({
    description: 'Game-going long minor after 1NT',
    dealer: 'N', practiceAuction: ['1NT', 'Pass'],
    north: { S: 'J84', H: 'AKQ43', D: 'A93', C: 'J3' },
    east: { S: 'T75', H: 'T9762', D: '76', C: 'Q96' },
    south: { S: 'KQ6', H: '5', D: '852', C: 'AKT854' },
    west: { S: 'A932', H: 'J8', D: 'KQJT4', C: '72' },
  });
  const auction: Call[] = ['1NT', 'Pass'];
  let checks = 0;
  let failures = 0;
  for (const range of ['15-17', '16-18'] as const) {
    const system = { ...defaultBiddingSystem, oneNtOpening: range };
    const status = getBiddingTurnStatus(board, auction, system);
    const result = evaluateUserCall('3NT', board, auction, system);
    checks++;
    if (status.kind !== 'scopeBoundary' ||
        status.rule.id !== 'respond-to-1nt-boundary-game-going-long-minor' ||
        getApplicableCandidateCalls(result).length !== 0 ||
        result.userCallMatchingRules.length !== 0) {
      failures++;
      console.error(`FAIL game-going long-minor 1NT boundary with ${range}: ` +
        `${status.kind}, ${formatCandidates(getApplicableCandidateCalls(result))}.`);
    }
  }
  const overcall = evaluateUserCall('3NT', board, ['1H', '1NT', 'Pass'], defaultBiddingSystem);
  checks++;
  if (overcall.applicableRules.some((rule) =>
      rule.id === 'respond-to-1nt-boundary-game-going-long-minor')) {
    failures++;
    console.error('FAIL opening-1NT long-minor boundary applied to a 1NT overcall.');
  }
  console.log(`${failures} ***FAILURES***. 1NT long-minor boundary: ${checks} checks.\n`);
  return failures;
}
/// Responder-raise advances apply only to a simple raise of opener's suit.  These checks
/// also keep responsive Double behind an obvious fit or a five-card natural suit.
function runResponderRaiseAdvanceBoundaryTests (): number {
  const overcallDoubleDeal = ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[6];
  const twoLevelDoubleDeal = ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[11];
  const takeoutDoubleDeal = ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS[3];
  if (overcallDoubleDeal === undefined || twoLevelDoubleDeal === undefined ||
      takeoutDoubleDeal === undefined) {
    console.error('FAIL responder-raise advancing boundaries need responsive-double fixtures.');
    return 1;
  }
  const { board: overcallBoard } = makeRuleTestBoard(overcallDoubleDeal);
  const { board: twoLevelBoard } = makeRuleTestBoard(twoLevelDoubleDeal);
  const { board: takeoutBoard } = makeRuleTestBoard(takeoutDoubleDeal);
  let checks = 0;
  let failures = 0;

  for (const auction of [
    ['1D', '1S', 'Pass'],
    ['1D', '1S', '1NT'],
    ['1D', '1S', '2C'],
    ['1D', '1S', '3D'],
    ['1D', '2H', '2D'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Double', overcallBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) =>
      rule.id.startsWith('advance-one-level-suit-overcall-after-responder-raise-'))) {
      failures += 1;
      console.error(`FAIL overcall responder-raise rules leaked into ${auction.join(' ')}.`);
    }
  }

  for (const auction of [
    ['1S', '2H', 'Pass'],
    ['1S', '2H', '3S'],
    ['1S', '3H', '3S'],
    ['1S', '1H', '2S'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Double', twoLevelBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) =>
      rule.id.startsWith('advance-two-level-suit-overcall-after-responder-raise-'))) {
      failures += 1;
      console.error(`FAIL two-level responder-raise rules leaked into ${auction.join(' ')}.`);
    }
  }

  for (const auction of [
    ['1H', 'Double', 'Pass'],
    ['1H', 'Double', '1NT'],
    ['1H', 'Double', '2C'],
    ['1H', 'Double', '3H'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Double', takeoutBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) =>
      rule.id.startsWith('advance-takeout-double-after-responder-raise-'))) {
      failures += 1;
      console.error(`FAIL takeout responder-raise rules leaked into ${auction.join(' ')}.`);
    }
  }

  const fitBoard = makeRuleTestBoard({
    description: 'Responsive Double is suppressed by three-card support.',
    dealer: 'W', practiceAuction: ['1D', '1S', '2D', 'Double'],
    north: overcallDoubleDeal.east!,
    south: { S: 'T95', H: 'KQJT', D: 'KT9', C: 'JT7' },
  }).board;
  checks += 1;
  const fitCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', fitBoard, ['1D', '1S', '2D'], defaultBiddingSystem));
  if (fitCandidates.some(({ rule }) =>
    rule.id === 'advance-one-level-suit-overcall-after-responder-raise-responsive-double')) {
    failures += 1;
    console.error('FAIL responsive Double survived with three-card support for partner.');
  }

  const longSuitBoard = makeRuleTestBoard({
    description: 'Responsive Double is suppressed by a five-card natural suit.',
    dealer: 'W', practiceAuction: ['1H', 'Double', '2H', 'Double'],
    north: takeoutDoubleDeal.east!,
    south: { S: 'QJT65', H: 'QJ', D: 'AT9', C: 'T83' },
  }).board;
  checks += 1;
  const longSuitCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', longSuitBoard, ['1H', 'Double', '2H'], defaultBiddingSystem));
  if (longSuitCandidates.some(({ rule }) =>
    rule.id === 'advance-takeout-double-after-responder-raise-responsive-double')) {
    failures += 1;
    console.error('FAIL responsive Double survived with a clear five-card natural suit.');
  }

  const { board: lowTwoLevelDoubleBoard } = makeRuleTestBoard({
    description: 'Higher-level responsive Double needs nine length points.',
    dealer: 'W', practiceAuction: ['1S', '2H', '2S', 'Double'],
    west: twoLevelDoubleDeal.north,
    north: twoLevelDoubleDeal.east!,
    east: { S: '852', H: '43', D: 'JT2', C: 'AKJT4' },
    south: { S: 'T96', H: 'T7', D: 'A754', C: 'Q983' },
  });
  checks += 1;
  const lowTwoLevelDoubleCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', lowTwoLevelDoubleBoard, ['1S', '2H', '2S'], defaultBiddingSystem));
  if (lowTwoLevelDoubleCandidates.some(({ rule }) =>
    rule.id === 'advance-two-level-suit-overcall-after-responder-raise-responsive-double')) {
    failures += 1;
    console.error('FAIL higher-level responsive Double survived below nine length points.');
  }

  const strongBoard = makeRuleTestBoard({
    description: 'Responsive Double gives way to the strong-hand cuebid.',
    dealer: 'W', practiceAuction: ['1H', 'Double', '2H', 'Double'],
    north: takeoutDoubleDeal.east!,
    south: { S: 'QJT6', H: 'QJ', D: 'AT9', C: 'QT83' },
  }).board;
  checks += 1;
  const strongCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', strongBoard, ['1H', 'Double', '2H'], defaultBiddingSystem));
  if (strongCandidates.some(({ rule }) =>
    rule.id === 'advance-takeout-double-after-responder-raise-responsive-double')) {
    failures += 1;
    console.error('FAIL responsive Double exceeded the modeled 11-point maximum.');
  }

  // Assert the responsive Double qualification and the competing Pass decision together.
  for (const { deal, prefix, doubleApplies } of [
    { deal: ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[0]!,
      prefix: 'advance-one-level-suit-overcall-after-responder-raise', doubleApplies: false },
    { deal: overcallDoubleDeal,
      prefix: 'advance-one-level-suit-overcall-after-responder-raise', doubleApplies: true },
    { deal: ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[7]!,
      prefix: 'advance-two-level-suit-overcall-after-responder-raise', doubleApplies: false },
    { deal: twoLevelDoubleDeal,
      prefix: 'advance-two-level-suit-overcall-after-responder-raise', doubleApplies: true },
    { deal: ADVANCER_AFTER_RESPONDER_RAISE_TAKEOUT_DOUBLE_TEST_DEALS[0]!,
      prefix: 'advance-takeout-double-after-responder-raise', doubleApplies: false },
    { deal: takeoutDoubleDeal,
      prefix: 'advance-takeout-double-after-responder-raise', doubleApplies: true },
  ]) {
    const diagnostics = evaluateCurrentContextRules(makeRuleTestBoard(deal).board,
      deal.practiceAuction.slice(0, 3), defaultBiddingSystem).ruleDiagnostics;
    const doubleResult = diagnostics.find(({ rule }) => rule.id === `${prefix}-responsive-double`);
    const passResult = diagnostics.find(({ rule }) => rule.id === `${prefix}-pass`);
    const passCandidate = passResult?.candidates.find(({ call }) => call === 'Pass');
    checks++;
    if (doubleResult?.ruleApplies !== doubleApplies || passResult?.ruleApplies !== ! doubleApplies ||
        passCandidate?.ruleApplies !== ! doubleApplies ||
        passCandidate.callEvidence?.competitiveRaisePass?.hasResponsiveDouble !== doubleApplies) {
      failures++;
      console.error(`FAIL paired responsive Double/Pass: ${deal.description}`);
    }
  }

  console.log(`${failures} ***FAILURES***. Responder-raise advancing boundaries: ${checks} checks.`);
  console.log('  Restricts the new rules to simple raises and keeps responsive Double behind');
  console.log('  a clear fit, a five-card natural suit, or the modeled strong-hand cuebid.\n');
  return failures;
}
/// Natural responder actions after a suit overcall or takeout double have their own
/// advancing family.  Keep those rules out of Pass, raise, artificial, and jump-response auctions.
function runResponderNaturalActionAdvanceBoundaryTests (): number {
  const overcallDeal = ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_OVERCALL_TEST_DEALS[0];
  const takeoutDeal = ADVANCER_AFTER_RESPONDER_NATURAL_ACTION_TAKEOUT_DOUBLE_TEST_DEALS[0];
  if (overcallDeal === undefined || takeoutDeal === undefined) {
    console.error('FAIL responder-action advancing boundaries need saved practice fixtures.');
    return 1;
  }
  const { board: overcallBoard } = makeRuleTestBoard(overcallDeal);
  const { board: takeoutBoard } = makeRuleTestBoard(takeoutDeal);
  let checks = 0;
  let failures = 0;

  for (const auction of [
    ['1D', '1S', 'Pass'],
    ['1D', '1S', '2D'],
    ['1D', '1S', '2S'],
    ['1D', '1S', 'Double'],
    ['1H', '2D', '2NT'],
    ['1D', '2H', '2S'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', overcallBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.includes('responder-natural-action'))) {
      failures += 1;
      console.error(`FAIL suit-overcall responder-action rules leaked into ${auction.join(' ')}.`);
    }
  }

  for (const auction of [
    ['1H', 'Double', 'Pass'],
    ['1H', 'Double', '2H'],
    ['1H', 'Double', 'Redouble'],
    ['1H', 'Double', '2S'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', takeoutBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.includes('responder-natural-action'))) {
      failures += 1;
      console.error(`FAIL takeout responder-action rules leaked into ${auction.join(' ')}.`);
    }
  }

  checks += 1;
  const responderSuitCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2S', takeoutBoard, ['1H', 'Double', '1S'], defaultBiddingSystem));
  if (responderSuitCandidates.some(({ rule }) =>
    rule.id.includes('responder-natural-action-new-suit'))) {
    failures += 1;
    console.error('FAIL advancer treated responder’s newly bid suit as a natural new suit.');
  }

  checks += 1;
  const doubleCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Double', overcallBoard, ['1D', '1S', '1NT'], defaultBiddingSystem));
  if (doubleCandidates.some(({ call, rule }) =>
    call === 'Double' && rule.id.includes('responder-natural-action'))) {
    failures += 1;
    console.error('FAIL natural responder-action family introduced an unagreed Double.');
  }

  console.log(`${failures} ***FAILURES***. Responder-action advancing boundaries: ${checks} checks.`);
  console.log('  Limits these advances to natural new-suit or 1NT responses and keeps');
  console.log('  artificial responder calls, jumps, and unrelated actions outside this family.\n');
  return failures;
}
/// A natural 1NT advance cannot suppress Pass after responder has already bid 1NT.
/// The rule predicate must use real auction legality, not just HCP, shape and stoppers.
function runNaturalActionPassLegalityTests (): number {
  const responder = { S: '76', H: 'K984', D: 'Q75', C: 'A643' };
  const cases: { name: string; auction: Call[]; north: typeof responder; passRule: string }[] = [
    {
      name: 'natural overcall followed by responder 1NT',
      auction: ['1D', '1S', '1NT'],
      north: { S: 'AKQJ9', H: '72', D: '83', C: 'KJT2' },
      passRule: 'advance-suit-overcall-after-responder-natural-action-pass',
    },
    {
      name: 'takeout Double followed by responder 1NT',
      auction: ['1H', 'Double', '1NT'],
      north: { S: 'AKQJ', H: '7', D: '8326', C: 'KJT9' },
      passRule: 'advance-takeout-double-after-responder-natural-action-pass',
    },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const { board } = makeRuleTestBoard({
      description: `Natural responder action / legal Pass: ${testCase.name}.`,
      dealer: 'W', practiceAuction: [...testCase.auction, 'Pass'],
      north: testCase.north, south: responder,
    });
    const result = evaluateUserCall('Pass', board, testCase.auction, defaultBiddingSystem);
    const supported = getApplicableCandidateCalls(result);
    if (!supported.some((item) => item.call === 'Pass' && item.rule.id === testCase.passRule)) {
      failures += 1;
      console.error(`FAIL ${testCase.name}: legal Pass was rejected because of a phantom 1NT.`);
    }
    if (supported.some((item) => item.call === '1NT')) {
      failures += 1;
      console.error(`FAIL ${testCase.name}: 1NT was offered after responder already bid 1NT.`);
    }
  }
  console.log(`${failures} ***FAILURES***. responder-1NT Pass legality: ` +
    `${cases.length * 2} checks.`);
  console.log('  An illegal natural 1NT advance cannot remove a valid Pass.\n');
  return failures;
}
/// Artificial responder actions have deliberately narrow advancing meanings.  Negative-Double
/// rules must not leak into other responder actions, and a Redoubled takeout Double supports only
/// the weak economical escape modeled here.
function runResponderArtificialActionAdvanceBoundaryTests (): number {
  const negativeDoubleDeal = ADVANCER_AFTER_NEGATIVE_DOUBLE_TEST_DEALS[5];
  const takeoutRedoubleDeal = ADVANCER_AFTER_TAKEOUT_REDOUBLE_TEST_DEALS[0];
  if (negativeDoubleDeal === undefined || takeoutRedoubleDeal === undefined) {
    console.error('FAIL artificial-action advancing boundaries need saved practice fixtures.');
    return 1;
  }
  const { board: negativeDoubleBoard } = makeRuleTestBoard(negativeDoubleDeal);
  const { board: takeoutRedoubleBoard } = makeRuleTestBoard(takeoutRedoubleDeal);
  let checks = 0;
  let failures = 0;

  for (const auction of [
    ['1D', '1S', 'Pass'],
    ['1D', '1S', '2D'],
    ['1D', '1S', '1NT'],
    ['1D', '1S', '2C'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Redouble', negativeDoubleBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.includes('after-negative-double'))) {
      failures += 1;
      console.error(`FAIL negative-Double advancing rules leaked into ${auction.join(' ')}.`);
    }
  }

  const sideSuitDeal = ADVANCER_AFTER_NEGATIVE_DOUBLE_TEST_DEALS[4];
  if (sideSuitDeal === undefined) {
    console.error('FAIL negative-Double boundaries need the side-suit fixture.');
    return failures + 1;
  }
  const { board: sideSuitBoard } = makeRuleTestBoard(sideSuitDeal);
  checks += 1;
  const impliedSuitCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2H', sideSuitBoard, ['1D', '1S', 'Double'], defaultBiddingSystem));
  if (impliedSuitCandidates.some(({ call, rule }) => call === '2H' &&
      rule.id === 'advance-suit-overcall-after-negative-double-new-suit-two-level')) {
    failures += 1;
    console.error('FAIL negative-Double side-suit rule admitted the major implied by Double.');
  }

  const weakRedoubleBoard = makeRuleTestBoard({
    description: 'Strength Redouble boundary at nine HCP.',
    dealer: 'W', practiceAuction: ['1D', '1S', 'Double', 'Redouble'],
    west: { S: 'KJ53', H: 'Q4', D: 'AQT3', C: 'Q97' },
    north: { S: 'AT9764', H: '32', D: '64', C: 'K85' },
    east: { S: 'Q', H: 'AT8765', D: '', C: 'AT6432' },
    south: { S: '82', H: 'KJ9', D: 'KJ98752', C: 'J' },
  }).board;
  checks += 1;
  const weakRedoubleCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Redouble', weakRedoubleBoard, ['1D', '1S', 'Double'], defaultBiddingSystem));
  if (weakRedoubleCandidates.some(({ rule }) =>
    rule.id === 'advance-suit-overcall-after-negative-double-redouble-values')) {
    failures += 1;
    console.error('FAIL strength-showing Redouble admitted fewer than 10 HCP.');
  }

  for (const auction of [
    ['1H', 'Double', 'Pass'],
    ['1H', 'Double', '2H'],
    ['1H', 'Double', '1NT'],
  ] as Call[][]) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      '2C', takeoutRedoubleBoard, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.includes('responder-redouble'))) {
      failures += 1;
      console.error(`FAIL takeout-Redouble escape leaked into ${auction.join(' ')}.`);
    }
  }

  checks += 1;
  const jumpCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3C', takeoutRedoubleBoard, ['1H', 'Double', 'Redouble'], defaultBiddingSystem));
  if (jumpCandidates.some(({ call, rule }) =>
    call === '3C' && rule.id.includes('responder-redouble'))) {
    failures += 1;
    console.error('FAIL Redoubled takeout escape admitted an invitational or preemptive jump.');
  }

  const strongEscapeBoard = makeRuleTestBoard({
    description: 'Redoubled takeout escape boundary above eight length points.',
    dealer: 'W', practiceAuction: ['1H', 'Double', 'Redouble', '2C'],
    west: { S: 'J', H: 'K98642', D: 'Q52', C: 'A74' },
    north: { S: 'AQ53', H: 'T3', D: 'KJ93', C: 'Q63' },
    east: { S: 'KT86', H: '', D: 'AT8764', C: 'K98' },
    south: { S: '9742', H: 'AQJ75', D: '', C: 'JT52' },
  }).board;
  checks += 1;
  const strongEscapeCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2C', strongEscapeBoard, ['1H', 'Double', 'Redouble'], defaultBiddingSystem));
  if (strongEscapeCandidates.some(({ rule }) =>
    rule.id === 'advance-takeout-double-after-responder-redouble-weak-suit-escape')) {
    failures += 1;
    console.error('FAIL weak Redouble escape exceeded the modeled eight-point maximum.');
  }

  console.log(`${failures} ***FAILURES***. Artificial responder-action advancing boundaries: ${checks} checks.`);
  console.log('  Keeps strength-showing Redouble and weak takeout-Double escapes in their');
  console.log('  exact auctions, excluding implied suits, jumps, and stronger runout decisions.\n');
  return failures;
}
/// Jump-overcall advances must require a real jump and responder's Pass. The
/// boundary fixtures separately exercise suit quality and the 12-HCP new-suit minimum.
function runJumpOvercallAdvanceBoundaryTests (): number {
  const weakJump = ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS[0];
  const strongNewSuit = ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((deal) =>
    deal.practiceAuction[3] === '3D');
  if (weakJump === undefined || strongNewSuit === undefined) {
    console.error('FAIL jump-overcall advances require saved practice fixtures.');
    return 1;
  }
  const { board } = makeRuleTestBoard(weakJump);
  let checks = 0;
  let failures = 0;
  const unsupportedAuctions: Call[][] = [
    ['1D', '1H', 'Pass'], // Natural one-level overcall, not a jump.
    ['1S', '2H', 'Pass'], // Natural non-jump two-level overcall.
    ['1D', '2H', '2S'],   // Opponents' responder did not pass.
    ['1NT', '2H', 'Pass'], // Defense to 1NT is not yet supported.
    ['2D', '3H', 'Pass'], // Two-level opening is outside this family.
  ];
  for (const auction of unsupportedAuctions) {
    checks += 1;
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', board, auction, defaultBiddingSystem));
    if (candidates.some(({ rule }) => rule.id.startsWith('advance-jump-overcall-') ||
        rule.id.startsWith('advance-two-level-jump-overcall-') ||
        rule.id.startsWith('advance-three-level-jump-overcall-'))) {
      failures += 1;
      console.error(`FAIL weak-jump advancing rules leaked into ${auction.join(' ')}.`);
    }
  }
  // 2NT inquiries and five-level raises are intentionally unsupported here.
  for (const call of ['2NT', '5H'] as Call[]) {
    checks += 1;
    const bids = getApplicableCandidateCalls(evaluateUserCall(
      call, board, ['1D', '2H', 'Pass'], defaultBiddingSystem));
    if (bids.some(({ call: candidateCall }) => candidateCall === call)) {
      failures += 1;
      console.error(`FAIL jump overcall unexpectedly admits ${call}.`);
    }
  }
  const weakSuitBoard = makeRuleTestBoard({
    description: strongNewSuit.description, dealer: 'W',
    practiceAuction: strongNewSuit.practiceAuction,
    north: strongNewSuit.east!,
    west: strongNewSuit.north,
    south: { S: 'T8', H: 'QJ8', D: 'JT976', C: 'AKQ' },
  }).board;
  checks += 1;
  const qualityCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3D', weakSuitBoard, ['1H', '2S', 'Pass'], defaultBiddingSystem));
  if (qualityCandidates.some(({ call, rule }) =>
    call === '3D' && rule.id === 'advance-jump-overcall-forcing-new-suit')) {
    failures += 1;
    console.error('FAIL jump-overcall new suit needs concentrated honor quality.');
  }
  const clubNewSuit = ADVANCER_AFTER_JUMP_OVERCALL_TEST_DEALS.find((deal) =>
    deal.practiceAuction[3] === '3C')!;
  const weakHandBoard = makeRuleTestBoard({
    description: clubNewSuit.description, dealer: 'W',
    practiceAuction: clubNewSuit.practiceAuction,
    north: clubNewSuit.east!,
    west: clubNewSuit.north,
    south: { S: 'QJ6', H: 'T8', D: '932', C: 'AKJ76' }, // Good clubs, but only 11 HCP.
  }).board;
  checks += 1;
  const strengthCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3C', weakHandBoard, ['1D', '2H', 'Pass'], defaultBiddingSystem));
  if (strengthCandidates.some(({ call, rule }) =>
    call === '3C' && rule.id === 'advance-jump-overcall-forcing-new-suit')) {
    failures += 1;
    console.error('FAIL jump-overcall new suit requires at least 12 HCP.');
  }
  console.log(`${failures} ***FAILURES***. Jump-overcall advancing boundaries: ${checks} checks.`);
  console.log('  Checks genuine jump overcalls, unsupported auctions and calls, and');
  console.log('  the strength and suit quality required for forcing new-suit advances.\n');
  return failures;
}
/// An economical forcing new-suit advance after a preemptive jump overcall
/// requires one overcaller reply.  Test both levels, suit-fit quality, and leakage
/// into nearby non-jump or competitively interrupted auction contexts.
function runJumpOvercallForcingAdvanceRebidTests (): number {
  const repeatId = 'overcaller-rebid-jump-new-suit-repeat';
  const supportId = 'overcaller-rebid-jump-new-suit-support';
  const boundaryId = 'overcaller-rebid-jump-new-suit-boundary';
  type HandShape = { S: string; H: string; D: string; C: string };
  const cases: { name: string; auction: Call[]; north: HandShape; south: HandShape;
    call?: Call; id?: string; boundary?: boolean }[] = [
    {
      name: '2H over 1D; three low clubs need 3H return, not 4C',
      auction: ['1D', '2H', 'Pass', '3C', 'Pass'],
      north: { S: 'A8', H: 'KQJ976', D: '65', C: 'T95' },
      south: { S: 'Q64', H: 'T5', D: 'T98', C: 'AKQJ2' },
      call: '3H', id: repeatId,
    },
    {
      name: '2H over 1D; a three-card spade raise at three',
      auction: ['1D', '2H', 'Pass', '2S', 'Pass'],
      north: { S: 'K82', H: 'KQJ976', D: '65', C: '74' },
      south: { S: 'AQJ76', H: 'T5', D: 'A84', C: 'K63' },
      call: '3S', id: supportId,
    },
    {
      name: '2H over 1D; Kxx permits four-level support',
      auction: ['1D', '2H', 'Pass', '3C', 'Pass'],
      north: { S: 'T8', H: 'KQJ976', D: '65', C: 'K95' },
      south: { S: 'AQ6', H: 'T5', D: 'A84', C: 'AQJ62' },
      call: '4C', id: supportId,
    },
    {
      name: '2H over 1D; four small clubs provide playing strength for four',
      auction: ['1D', '2H', 'Pass', '3C', 'Pass'],
      north: { S: '8', H: 'KQJ976', D: '65', C: 'T952' },
      south: { S: 'AQ6', H: 'T5', D: 'A84', C: 'AKQJ6' },
      call: '4C', id: supportId,
    },
    {
      name: '3C over 1D; return to seven-card clubs at four',
      auction: ['1D', '3C', 'Pass', '3H', 'Pass'],
      north: { S: 'T4', H: '86', D: '52', C: 'KQJT976' },
      south: { S: 'A963', H: 'AKQJ9', D: 'K83', C: 'A' },
      call: '4C', id: repeatId,
    },
    {
      name: '3C over 1D; three-card Axx hearts permit 4H',
      auction: ['1D', '3C', 'Pass', '3H', 'Pass'],
      north: { S: '4', H: 'A86', D: '52', C: 'KQT9876' },
      south: { S: 'K963', H: 'KQJT9', D: 'K83', C: 'A' },
      call: '4H', id: supportId,
    },
    {
      name: '2H over 1D; too few hearts for the described preempt',
      auction: ['1D', '2H', 'Pass', '3C', 'Pass'],
      north: { S: 'AQ8', H: 'KQJ97', D: '65', C: 'T95' },
      south: { S: 'T64', H: 'T5', D: 'T98', C: 'AKQJ2' },
      boundary: true,
    },
    {
      name: 'not a jump: 2H over 1S',
      auction: ['1S', '2H', 'Pass', '3C', 'Pass'],
      north: { S: 'A8', H: 'KQJ976', D: '65', C: 'T95' },
      south: { S: 'Q64', H: 'T5', D: 'T98', C: 'AKQJ2' },
    },
    {
      name: 'responder interfered instead of passing',
      auction: ['1D', '2H', '2S', '3C', 'Pass'],
      north: { S: 'A8', H: 'KQJ976', D: '65', C: 'T95' },
      south: { S: 'Q64', H: 'T5', D: 'T98', C: 'AKQJ2' },
    },
    {
      name: 'advancer jumped beyond the economical new suit',
      auction: ['1D', '2H', 'Pass', '4C', 'Pass'],
      north: { S: 'A8', H: 'KQJ976', D: '65', C: 'T95' },
      south: { S: 'Q64', H: 'T5', D: 'T98', C: 'AKQJ2' },
    },
    {
      name: 'advancer cuebid opener suit rather than a natural new suit',
      auction: ['1D', '2H', 'Pass', '3D', 'Pass'],
      north: { S: 'A8', H: 'KQJ976', D: '65', C: 'T95' },
      south: { S: 'Q64', H: 'T5', D: 'T98', C: 'AKQJ2' },
    },
    {
      name: 'four-level jump overcall not included in this family',
      auction: ['1C', '4S', 'Pass', '5D', 'Pass'],
      north: { S: 'KQJT9876', H: '86', D: '52', C: '4' },
      south: { S: 'A', H: 'AKQJ9', D: 'KQJ98', C: 'A7' },
    },
  ];
  let failures = 0;
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name, dealer: 'W',
      practiceAuction: test.auction, north: test.north, south: test.south });
    // The positive rebid examples must begin with an advance supported by the
    // original forcing-new-suit rule, not merely a syntactically plausible auction.
    if (test.call !== undefined) {
      const firstAdvance = test.auction[3];
      const advance = getApplicableCandidateCalls(evaluateUserCall(firstAdvance, board,
        test.auction.slice(0, 3), defaultBiddingSystem));
      if (!advance.some(({ call, rule }) => call === firstAdvance &&
          rule.id === 'advance-jump-overcall-forcing-new-suit')) {
        failures += 1;
        console.error(`FAIL ${test.name}: forcing new-suit advance did not qualify.`);
      }
    }
    const result = evaluateUserCall(test.call ?? 'Pass', board, test.auction, defaultBiddingSystem);
    const matches = getApplicableCandidateCalls(result).filter(({ rule }) =>
      rule.id === repeatId || rule.id === supportId);
    const boundary = result.applicableRules.some(({ id }) => id === boundaryId);
    const correct = test.call === undefined ? matches.length === 0 :
      matches.length === 1 && matches[0]?.call === test.call && matches[0]?.rule.id === test.id;
    if (!correct || boundary !== (test.boundary === true)) {
      failures += 1;
      console.error(`FAIL ${test.name}: expected ${test.call ?? '-'} (${test.id ?? '-'}), ` +
        `got ${formatCandidates(matches)}, boundary ${boundary}.`);
    }
    if (test.call !== undefined || test.boundary) {
      const status = getBiddingTurnStatus(board, test.auction, defaultBiddingSystem);
      const kind = test.boundary ? 'scopeBoundary' : 'supported';
      if (status.kind !== kind) {
        failures += 1;
        console.error(`FAIL ${test.name}: expected status ${kind}, got ${status.kind}.`);
      }
      if (getApplicableCandidateCalls(result).some(({ call }) => call === 'Pass')) {
        failures += 1;
        console.error(`FAIL ${test.name}: Pass cannot satisfy advancer's force.`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. jump overcaller forcing-advance replies: ` +
              `${cases.length} constructed-hand and auction-context checks.\n`);
  return failures;
}

//// Opener rebids and follow-ups

/// Competitive opener-rebid boundaries protect the supported advancer-Pass auctions.
/// Natural descriptive rules may apply when their bidding meanings survive interference.  Calls
/// such as a support cuebid or Jordan 2NT have separate competitive meanings.
function runCompetitiveOpenerRebidBoundaryTests (): number {
  let checks = 0;
  let failures = 0;

  // A 4m raise is below game, but 4M already reaches game. The split must not
  // change the medium-hand strength range or the required three-card support.
  const mediumMinor = OpenerRebidRules.find((rule) =>
    rule.id === 'opener-rebid-jump-raise-after-overcall-two-level-new-suit');
  const mediumMajor = OpenerRebidRules.find((rule) =>
    rule.id === 'opener-rebid-game-major-raise-after-overcall-two-level-new-suit-medium');
  const mediumRaiseCases: { rule: BidRule | undefined; calls: Call[];
      category: 'invitational' | 'signoff'; label: string }[] = [
    { rule: mediumMinor, calls: ['4C', '4D'], category: 'invitational', label: 'four-minor' },
    { rule: mediumMajor, calls: ['4H', '4S'], category: 'signoff', label: 'four-major' },
  ];
  for (const { rule, calls, category, label } of mediumRaiseCases) {
    checks += 1;
    const points = rule?.appliesWhen;
    const rangeCorrect = points !== undefined && typeof points !== 'function' &&
      points.totalPoints?.min === 17 && points.totalPoints?.max === 18 &&
      points.totalPoints?.valuation === 'shortage' && points.supportLength?.min === 3;
    if (rule === undefined || rule.calls?.join(',') !== calls.join(',') ||
        !rule.callCategory?.includes(category) || !rangeCorrect) {
      failures += 1;
      console.error(`FAIL competitive ${label} medium raise category or hand requirements.`);
    }
  }

  const { board: redoubleBoard } = makeRuleTestBoard(RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[0]!);
  const redoubleCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Pass', redoubleBoard, ['1H', 'Double', 'Redouble', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! redoubleCandidates.some(({ call, rule }) =>
      call === 'Pass' && rule.id === 'opener-rebid-pass-after-takeout-redouble')) {
    failures += 1;
    console.error('FAIL opener Pass did not survive after strength Redouble and advancer Pass.');
    console.error(`  Surviving: ${formatCandidates(redoubleCandidates)}`);
  }

  // A natural opener rebid rule applicable after an overcall must not treat the opponent's suit
  // as a natural second suit.  In this hand diamonds are opener's only four-card side suit.
  const { board: cueBoard } = makeRuleTestBoard({
    description: 'Opponent-suit exclusion for a natural opener rebid in competition.',
    practiceAuction: ['1C', '1D', '1H', 'Pass', 'Pass'],
    north: { S: 'A64', H: '2', D: 'KJ63', C: 'AQ972' },
    south: { S: 'QJT8', H: 'KQJ9', D: '854', C: '86' },
  });
  const cueCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2D', cueBoard, ['1C', '1D', '1H', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (cueCandidates.some(({ call, rule }) =>
      call === '2D' && rule.id === 'opener-rebid-second-suit-after-minor-one-level-new-suit')) {
    failures += 1;
    console.error('FAIL opener rule treated opponent diamonds as a natural second suit.');
  }

  // A natural notrump rebid after a suit overcall needs a basic stopper in the overcalled suit.
  // These hands differ only in the diamond holding that
  // supplies or denies a stopper.
  const noStopperDeal: RuleTestDeal = {
    description: 'Natural opener 1NT requires a stopper in the overcalled suit.',
    practiceAuction: ['1C', '1D', '1H', 'Pass', '1NT'],
    north: { S: 'A64', H: 'K2', D: '9863', C: 'AQT7' },
    south: { S: 'QJ8', H: 'AQ74', D: 'T52', C: 'K86' },
  };
  const { board: noStopperBoard } = makeRuleTestBoard(noStopperDeal);
  const noStopperAuction: Call[] = ['1C', '1D', '1H', 'Pass'];
  const noStopperResult = evaluateUserCall('1NT', noStopperBoard, noStopperAuction, defaultBiddingSystem);
  const noStopperRule = noStopperResult.ruleDiagnostics.find(({ rule }) =>
    rule.id === 'opener-rebid-1nt-after-minor-one-level-new-suit');
  checks += 1;
  if (noStopperRule === undefined || noStopperRule.candidates.some(({ call }) => call === '1NT')) {
    failures += 1;
    console.error('FAIL opener 1NT was not excluded before candidate evaluation without a stopper.');
  }

  const stopperDeal: RuleTestDeal = {
    ...noStopperDeal,
    description: 'Natural opener 1NT remains available with a stopper in the overcalled suit.',
    north: { S: 'A64', H: 'K2', D: 'J963', C: 'AQT7' },
    south: { S: 'QJ8', H: 'AQ74', D: 'T52', C: 'K86' },
  };
  const { board: stopperBoard } = makeRuleTestBoard(stopperDeal);
  const stopperCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '1NT', stopperBoard, ['1C', '1D', '1H', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! stopperCandidates.some(({ call, rule }) =>
      call === '1NT' && rule.id === 'opener-rebid-1nt-after-minor-one-level-new-suit')) {
    failures += 1;
    console.error('FAIL natural opener 1NT disappeared despite a stopper in the overcalled suit.');
    console.error(`  Surviving: ${formatCandidates(stopperCandidates)}`);
  }

  // A competitive two-level natural response keeps its one-round force but must not acquire
  // the partnership's uncontested 2/1 game-force meaning.  The opponent-suit discriminator also
  // keeps that family separate from the artificial support cuebid.
  const naturalTwoLevelDeal = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS[7]!;
  const { board: naturalTwoLevelBoard } = makeRuleTestBoard(naturalTwoLevelDeal);
  const naturalTwoLevelCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '2NT', naturalTwoLevelBoard, ['1H', '1S', '2C', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! naturalTwoLevelCandidates.some(({ call, rule }) =>
      call === '2NT' && rule.id === 'opener-rebid-2nt-after-overcall-two-level-new-suit') ||
      naturalTwoLevelCandidates.some(({ rule }) =>
        rule.id.includes('standard-two-level-new-suit') ||
        rule.id.includes('two-over-one-new-suit'))) {
    failures += 1;
    console.error('FAIL competitive two-level response did not keep its separate forcing family.');
    console.error(`  Surviving: ${formatCandidates(naturalTwoLevelCandidates)}`);
  }

  // Every competitive two-level response promises five or more cards.  Three-card opener support
  // is therefore enough even where the same-looking uncontested response would need four cards.
  const { board: threeCardSupportBoard } = makeRuleTestBoard({
    description: 'Three-card opener support after a forcing competitive 2C response.',
    practiceAuction: ['1H', '1S', '2C', 'Pass', '3C'],
    north: { S: 'K72', H: 'AKT94', D: 'QJ', C: '873' },
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    south: { S: 'T9', H: 'QJ', D: 'AT97', C: 'AQJT5' },
  });
  const threeCardSupportCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3C', threeCardSupportBoard, ['1H', '1S', '2C', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! threeCardSupportCandidates.some(({ call, rule }) =>
      call === '3C' &&
      rule.id === 'opener-rebid-raise-after-overcall-two-level-new-suit-minimum')) {
    failures += 1;
    console.error("FAIL three-card support did not raise responder's promised five-card suit.");
    console.error(`  Surviving: ${formatCandidates(threeCardSupportCandidates)}`);
  }

  const supportCuebidDeal = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS[1]!;
  const { board: supportCuebidBoard } = makeRuleTestBoard(supportCuebidDeal);
  const supportCuebidResult = evaluateUserCall(
    '4H', supportCuebidBoard, ['1H', '1S', '2S', 'Pass'], defaultBiddingSystem);
  const supportCuebidCandidates = getApplicableCandidateCalls(supportCuebidResult);
  checks += 1;
  if (! supportCuebidCandidates.some(({ call, rule }) =>
      call === '4H' && rule.id === 'opener-rebid-game-major-after-support-cuebid') ||
      supportCuebidCandidates.some(({ rule }) =>
        rule.id.includes('overcall-two-level-new-suit'))) {
    failures += 1;
    console.error('FAIL support cuebid did not stay separate from natural two-level responses.');
    console.error(`  Surviving: ${formatCandidates(supportCuebidCandidates)}`);
  }
  const supportCuebidRule = supportCuebidResult.userCallMatchingRules.find((rule) =>
    rule.id === 'opener-rebid-game-major-after-support-cuebid');
  checks += 1;
  if (supportCuebidRule === undefined ||
      !getOpenerArtificialSupportRebidLines(supportCuebidResult,
        supportCuebidRule, getHandFacts(supportCuebidBoard.deal.N))
        .some((line) => line.includes('11+') && line.includes('cuebid'))) {
    failures += 1;
    console.error('FAIL support cuebid game lacked the 11+ artificial-support explanation.');
  }

  const { board: minimumCuebidBoard } = makeRuleTestBoard({
    description: 'Minimum opener after a limit-or-better support cuebid.',
    practiceAuction: ['1H', '1S', '2S', 'Pass', '3H'],
    north: { S: 'K72', H: 'AKT94', D: 'Q53', C: '83' },
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    south: { S: 'T93', H: 'QJ85', D: 'AT97', C: 'AQ' },
  });
  const minimumCuebidCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3H', minimumCuebidBoard, ['1H', '1S', '2S', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! minimumCuebidCandidates.some(({ call, rule }) =>
      call === '3H' &&
      rule.id === 'opener-rebid-three-of-suit-after-support-cuebid-minimum')) {
    failures += 1;
    console.error('FAIL minimum opener did not sign off below game after support cuebid.');
    console.error(`  Surviving: ${formatCandidates(minimumCuebidCandidates)}`);
  }
  const minimumCuebidGameResult = evaluateUserCall(
    '4H', minimumCuebidBoard, ['1H', '1S', '2S', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (!getOpenerArtificialSupportRebidFailureLines(
      minimumCuebidGameResult, getHandFacts(minimumCuebidBoard.deal.N))
      .some((line) => line.includes('at least 14 support points'))) {
    failures += 1;
    console.error('FAIL unsupported cuebid game lacked its opener-strength reason.');
  }
  const cuebidPassResult = evaluateUserCall(
    'Pass', minimumCuebidBoard, ['1H', '1S', '2S', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (!getOpenerArtificialSupportRebidFailureLines(
      cuebidPassResult, getHandFacts(minimumCuebidBoard.deal.N))
      .some((line) => line.includes('artificial forcing raise'))) {
    failures += 1;
    console.error('FAIL Pass after a forcing support cuebid lacked its forcing explanation.');
  }

  const jordanDeal = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[0]!;
  const { board: jordanBoard } = makeRuleTestBoard(jordanDeal);
  const jordanResult = evaluateUserCall(
    '3H', jordanBoard, ['1H', 'Double', '2NT', 'Pass'], defaultBiddingSystem);
  const jordanCandidates = getApplicableCandidateCalls(jordanResult);
  checks += 1;
  if (! jordanCandidates.some(({ call, rule }) =>
      call === '3H' && rule.id === 'opener-rebid-three-of-suit-after-jordan-2nt-minimum') ||
      jordanCandidates.some(({ rule }) => rule.id.includes('jacoby'))) {
    failures += 1;
    console.error('FAIL Jordan 2NT continuation leaked into the Jacoby family.');
    console.error(`  Surviving: ${formatCandidates(jordanCandidates)}`);
  }
  const jordanRule = jordanResult.userCallMatchingRules.find((rule) =>
    rule.id === 'opener-rebid-three-of-suit-after-jordan-2nt-minimum');
  checks += 1;
  if (jordanRule === undefined ||
      !getOpenerArtificialSupportRebidLines(jordanResult, jordanRule,
        getHandFacts(jordanBoard.deal.N))
        .some((line) => line.includes('10+') && line.includes('Jordan'))) {
    failures += 1;
    console.error('FAIL Jordan minimum lacked its 10+ artificial-support explanation.');
  }

  const { board: jordanGameBoard } = makeRuleTestBoard({
    description: 'Game values opposite Jordan 2NT after a takeout Double.',
    practiceAuction: ['1H', 'Double', '2NT', 'Pass', '4H'],
    north: { S: 'K72', H: 'AKQ96', D: 'Q53', C: '54' },
    east: { S: 'AQJ4', H: '2', D: 'K874', C: 'QJ86' },
    south: { S: 'T98', H: 'J75', D: 'AJ6', C: 'AK73' },
  });
  const jordanGameCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '4H', jordanGameBoard, ['1H', 'Double', '2NT', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! jordanGameCandidates.some(({ call, rule }) =>
      call === '4H' && rule.id === 'opener-rebid-game-major-after-jordan-2nt')) {
    failures += 1;
    console.error('FAIL opener did not bid game with sufficient values opposite Jordan 2NT.');
    console.error(`  Surviving: ${formatCandidates(jordanGameCandidates)}`);
  }

  const weakTwoDeal = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[3]!;
  const { board: weakTwoBoard } = makeRuleTestBoard(weakTwoDeal);
  const weakTwoCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Pass', weakTwoBoard, ['1H', 'Double', '2D', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! weakTwoCandidates.some(({ call, rule }) =>
      call === 'Pass' && rule.id === 'opener-rebid-pass-after-double-weak-two-level-new-suit')) {
    failures += 1;
    console.error("FAIL minimum opener could not Pass responder's weak nonforcing 2D.");
  }

  const weakRaiseDeal = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS[2]!;
  const { board: weakRaiseBoard } = makeRuleTestBoard(weakRaiseDeal);
  const weakRaiseCandidates = getApplicableCandidateCalls(evaluateUserCall(
    'Pass', weakRaiseBoard, ['1H', 'Double', '3H', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! weakRaiseCandidates.some(({ call, rule }) =>
      call === 'Pass' && rule.id === 'opener-rebid-pass-after-double-weak-jump-raise')) {
    failures += 1;
    console.error("FAIL minimum opener could not Pass responder's weak preemptive jump raise.");
  }

  // Minimum Passes after a Double recognize the same legitimate light one-level
  // openings as the opening evaluator; natural 1NT still requires suitable shape.
  const weakLight = { S: 'Q7', H: 'AKJ842', D: '853', C: '82' };
  const weakStrong = { S: 'Q72', H: 'AKJ85', D: 'J53', C: 'A7' };
  const weakUnbalanced = { S: 'Q7', H: 'AKJ8542', D: '853', C: '8' };
  const weakNtResponse = { S: 'KT5', H: 'T76', D: 'A96', C: 'Q964' };
  const weakDiamondResponse = { S: 'T95', H: '7', D: 'AQT964', C: 'QJ3' };
  const weakClubJumpResponse = { S: 'T9', H: '7', D: 'A964', C: 'QJT653' };
  const weakHeartRaise = { S: 'T95', H: 'Q973', D: '964', C: 'QJ3' };
  const weakPassCases: { label: string; response: Call; north: typeof weakLight;
    south: typeof weakLight; ruleId: string; expected: string }[] = [
    { label: 'natural 1NT', response: '1NT', north: weakLight,
      south: weakNtResponse, ruleId: 'opener-rebid-pass-after-double-natural-1nt-minimum',
      expected: '10 HCP + 2 length points = 12 opening points' },
    { label: 'weak two-level natural suit', response: '2D', north: weakLight,
      south: weakDiamondResponse, ruleId: 'opener-rebid-pass-after-double-weak-two-level-new-suit',
      expected: '5–9 HCP' },
    { label: 'weak three-level jump shift', response: '3C', north: weakLight,
      south: weakClubJumpResponse,
      ruleId: 'opener-rebid-pass-after-double-weak-three-level-new-suit',
      expected: '4–7 HCP' },
    { label: 'weak three-level raise', response: '3H', north: weakLight,
      south: weakHeartRaise, ruleId: 'opener-rebid-pass-after-double-weak-jump-raise',
      expected: 'preemptive raise' },
  ];
  for (const test of weakPassCases) {
    const { board } = makeRuleTestBoard({
      description: 'Light opener after takeout Double and ' + test.label,
      practiceAuction: ['1H', 'Double', test.response, 'Pass', 'Pass'],
      north: test.north, south: test.south,
    });
    const opening = getApplicableCandidateCalls(evaluateUserCall(
      '1H', board, [], defaultBiddingSystem));
    const result = evaluateUserCall('Pass', board,
      ['1H', 'Double', test.response, 'Pass'], defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find((entry) => entry.id === test.ruleId);
    const reason = rule === undefined ? [] :
      getOpenerWeakCompetitiveRebidLines(result, rule, getHandFacts(board.deal.N));
    checks += 1;
    if (!opening.some(({ rule: candidateRule, call }) =>
        call === '1H' && candidateRule.id === 'open-five-card-major') ||
        rule === undefined || !reason.some((line) => line.includes(test.expected))) {
      failures += 1;
      console.error(`FAIL weak competitive light opening ${test.label}: ${reason.join(' | ')}.`);
    }
  }
  // A distributional light opener is not automatically left in responder's natural 1NT.
  const { board: weakUnbalancedBoard } = makeRuleTestBoard({
    description: 'Seven-card suit opener does not automatically Pass natural 1NT after Double',
    practiceAuction: ['1H', 'Double', '1NT', 'Pass'],
    north: weakUnbalanced, south: weakNtResponse,
  });
  const unbalancedStatus = getBiddingTurnStatus(weakUnbalancedBoard,
    ['1H', 'Double', '1NT', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (unbalancedStatus.kind !== 'scopeBoundary' ||
      unbalancedStatus.rule.id !== 'opener-rebid-scope-boundary-after-double-natural-1nt') {
    failures += 1;
    console.error('FAIL distributional light opener did not reach 1NT shape boundary.');
  }
  const strongWeakCases: { response: Call; south: typeof weakNtResponse;
    boundary: string }[] = [
    { response: '1NT', south: weakNtResponse,
      boundary: 'opener-rebid-scope-boundary-after-double-natural-1nt' },
    { response: '2D', south: weakDiamondResponse,
      boundary: 'opener-rebid-scope-boundary-after-double-weak-two-level-new-suit' },
    { response: '3C', south: weakClubJumpResponse,
      boundary: 'opener-rebid-scope-boundary-after-double-weak-three-level-new-suit' },
    { response: '3H', south: weakHeartRaise,
      boundary: 'opener-rebid-scope-boundary-after-double-weak-jump-raise' },
  ];
  for (const test of strongWeakCases) {
    const { board } = makeRuleTestBoard({
      description: 'Extra value opener after Double weak ' + test.response,
      practiceAuction: ['1H', 'Double', test.response, 'Pass'],
      north: weakStrong, south: test.south,
    });
    const auction: Call[] = ['1H', 'Double', test.response, 'Pass'];
    const status = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
    const rejected = evaluateUserCall('Pass', board, auction, defaultBiddingSystem);
    checks += 1;
    if (status.kind !== 'scopeBoundary' || status.rule.id !== test.boundary ||
        !getOpenerWeakCompetitiveRebidFailureLines(
          rejected, getHandFacts(board.deal.N)).some((line) => line.includes('15 HCP'))) {
      failures += 1;
      console.error(`FAIL strong opener weak-response judgment after ${test.response}.`);
    }
  }

  // Advancer semantics are part of opener's context: the same contract text can be a natural
  // suit, raise, or cuebid depending on the earlier calls.  Keep these classifications explicit.
  const advancerKinds: [Call[], string][] = [
    [['1H', '1S', '2H', '3S'], 'preemptiveRaise'],
    [['1H', '1S', '2H', '3C'], 'newSuit'],
    [['1D', '1S', '2D', 'Double'], 'responsiveDouble'],
    [['1S', '2H', '2S', '3S'], 'cuebid'],
    [['1C', '1S', '2H', '3H'], 'cuebid'],
    [['1H', 'Double', '1S', '2S'], 'cuebid'],
  ];
  for (const [auction, expectedKind] of advancerKinds) {
    checks += 1;
    const actualKind = getAdvancerCallKindForOpenerRebid('N', auction);
    if (actualKind !== expectedKind) {
      failures += 1;
      console.error(`FAIL advancer call kind ${actualKind ?? 'null'} != ${expectedKind} for ` +
                    auction.join(' '));
    }
  }

  // A hand-specific scope boundary explains the judgment-heavy middle without inventing a fake
  // candidate bid.  If a concrete bid applies instead, the boundary must disappear.
  const boundaryDeal = ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[2]!;
  // The practice fixture is now 18 HCP, so reconstruct the original 17-HCP
  // medium-opener scenario for this existing scope-boundary test.
  const { board: boundaryBoard } = makeRuleTestBoard({
    ...boundaryDeal,
    north: { ...boundaryDeal.north, C: 'T3' },
    west: { ...boundaryDeal.west!, C: 'J8' },
  });
  const boundaryResult = evaluateUserCall(
    'Pass', boundaryBoard, ['1D', '1S', '2D', '3S'], defaultBiddingSystem);
  checks += 1;
  if (! boundaryResult.applicableRules.some((rule) => rule.kind === 'scopeBoundary') ||
      getApplicableCandidateCalls(boundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL medium opener did not stop at a no-candidate scope boundary.');
  }

  const concreteDeal = ADVANCER_AFTER_RESPONDER_RAISE_OVERCALL_TEST_DEALS[6]!;
  const { board: concreteBoard } = makeRuleTestBoard(concreteDeal);
  const concreteResult = evaluateUserCall(
    'Pass', concreteBoard, ['1H', '1S', '2H', '3C'], defaultBiddingSystem);
  checks += 1;
  if (! getApplicableCandidateCalls(concreteResult).some(({ call, rule }) =>
      call === 'Pass' && rule.id === 'opener-rebid-pass-after-major-simple-raise') ||
      concreteResult.applicableRules.some((rule) => rule.kind === 'scopeBoundary')) {
    failures += 1;
    console.error('FAIL concrete minimum Pass did not suppress the scope boundary.');
  }

  const { board: forcingBoundaryBoard } = makeRuleTestBoard({
    description: 'Extra-value opener after a forcing 2C response and advancer raise.',
    practiceAuction: ['1H', '1S', '2C', '2S'],
    north: { S: 'K7', H: 'KQJ94', D: 'AQJ3', C: 'J8' },
    south: { S: 'AQT98', H: 'A76', D: 'K85', C: 'Q9' },
  });
  const forcingBoundaryResult = evaluateUserCall(
    'Pass', forcingBoundaryBoard, ['1H', '1S', '2C', '2S'], defaultBiddingSystem);
  checks += 1;
  if (! forcingBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-overcall-two-level-forcing-response') ||
      getApplicableCandidateCalls(forcingBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL forcing-response competition did not stop at its scope boundary.');
  }

  const { board: negativeDoubleBoundaryBoard } = makeRuleTestBoard({
    description: 'Extra-value opener after a negative Double and preemptive advancer raise.',
    practiceAuction: ['1D', '1S', 'Double', '3S'],
    north: { S: '74', H: 'KQ3', D: 'AKJ86', C: 'A82' },
    south: { S: 'Q3', H: 'AJT8', D: 'Q93', C: 'KT74' },
  });
  const negativeDoubleBoundaryResult = evaluateUserCall(
    'Pass', negativeDoubleBoundaryBoard, ['1D', '1S', 'Double', '3S'], defaultBiddingSystem);
  checks += 1;
  if (! negativeDoubleBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-negative-double-advancer-action') ||
      getApplicableCandidateCalls(negativeDoubleBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL negative-Double competition did not stop at its scope boundary.');
  }

  const { board: naturalTwoNtBoard } = makeRuleTestBoard({
    description: 'Natural 2NT response after a suit overcall reaches game with 14 HCP opener.',
    practiceAuction: ['1H', '1S', '2NT', 'Pass'],
    north: { S: 'K7', H: 'AQJ84', D: 'KJ3', C: '842' },
    south: { S: 'AQ4', H: 'K3', D: 'Q965', C: 'J753' },
  });
  const naturalTwoNtCandidates = getApplicableCandidateCalls(evaluateUserCall(
    '3NT', naturalTwoNtBoard, ['1H', '1S', '2NT', 'Pass'], defaultBiddingSystem));
  checks += 1;
  if (! naturalTwoNtCandidates.some(({ call, rule }) =>
      call === '3NT' && rule.id === 'opener-rebid-3nt-after-overcall-natural-2nt')) {
    failures += 1;
    console.error('FAIL opener did not accept the natural competitive 2NT invitation.');
  }

  // The competitive natural-NT family is distinct from Jordan, and a light opening
  // with length-adjusted 12+ opening points remains a valid minimum at every Pass level.
  const light = { S: 'Q72', H: 'AKJ84', D: 'J53', C: '82' };
  const lightSix = { S: 'Q7', H: 'AKJ842', D: '853', C: '82' };
  const normalThirteen = { S: 'Q72', H: 'AKJ84', D: 'K53', C: '82' };
  const normalFourteen = { S: 'J72', H: 'AKJ84', D: 'K53', C: 'Q2' };
  const inviteEighteen = { S: 'A7', H: 'AKJ84', D: 'KQ3', C: 'J82' };
  const gameTwenty = { S: 'A7', H: 'AKQJ84', D: 'K53', C: 'K2' };
  const gameSeventeen = { S: 'A72', H: 'AKJ84', D: 'K53', C: 'Q2' };
  const slamEighteen = { S: 'A72', H: 'AKJ84', D: 'K53', C: 'K2' };
  const oneNtResponder = { S: 'KT5', H: 'T76', D: 'A96', C: 'Q964' };
  const twoNtResponder = { S: 'KT5', H: 'T76', D: 'AQ9', C: 'K964' };
  const threeNtResponder = { S: 'KT5', H: 'T76', D: 'AQ9', C: 'AJ64' };
  const naturalNtCases: { name: string; auction: Call[]; north: typeof light;
    south: typeof light; call: Call; ruleId: string; expectedLine: string }[] = [
    { name: 'Light opening Pass after 1NT', auction: ['1H', '1S', '1NT', 'Pass'],
      north: light, south: oneNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-1nt-minimum',
      expectedLine: '11 HCP + 1 length points = 12 opening points' },
    { name: 'After the opponents raise, Pass declines to compete',
      auction: ['1H', '1S', '1NT', '2S'], north: light, south: oneNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-1nt-minimum',
      expectedLine: 'it does not leave partner playing 1NT' },
    { name: 'Ten HCP plus six-card length points repeat hearts',
      auction: ['1H', '1S', '1NT', 'Pass'], north: lightSix, south: oneNtResponder, call: '2H',
      ruleId: 'opener-rebid-repeat-suit-after-overcall-natural-1nt',
      expectedLine: '10 HCP + 2 length points = 12 total points' },
    { name: 'Eighteen HCP invite after natural 1NT',
      auction: ['1H', '1S', '1NT', 'Pass'], north: inviteEighteen,
      south: oneNtResponder, call: '2NT',
      ruleId: 'opener-rebid-2nt-after-overcall-natural-1nt',
      expectedLine: '18–19-HCP' },
    { name: 'Twenty HCP semi-balanced opener bids 3NT',
      auction: ['1H', '1S', '1NT', 'Pass'], north: gameTwenty,
      south: oneNtResponder, call: '3NT',
      ruleId: 'opener-rebid-3nt-after-overcall-natural-1nt',
      expectedLine: '20–21 HCP' },
    { name: 'Light opening declines natural 2NT invitation',
      auction: ['1H', '1S', '2NT', 'Pass'], north: light,
      south: twoNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-2nt',
      expectedLine: 'not Jordan 2NT (an artificial limit-or-better raise' },
    { name: 'Thirteen HCP declines 2NT invitation',
      auction: ['1H', '1S', '2NT', 'Pass'], north: normalThirteen,
      south: twoNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-2nt',
      expectedLine: 'acceptance starts at 14 HCP' },
    { name: 'Fourteen HCP accepts 2NT invitation',
      auction: ['1H', '1S', '2NT', 'Pass'], north: normalFourteen,
      south: twoNtResponder, call: '3NT',
      ruleId: 'opener-rebid-3nt-after-overcall-natural-2nt',
      expectedLine: '14–18 HCP' },
    { name: 'Light opening Passes natural 3NT game',
      auction: ['1H', '1S', '3NT', 'Pass'], north: light,
      south: threeNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-3nt',
      expectedLine: '11 HCP + 1 length points = 12 opening points' },
    { name: 'Seventeen HCP passes natural 3NT game',
      auction: ['1H', '1S', '3NT', 'Pass'], north: gameSeventeen,
      south: threeNtResponder, call: 'Pass',
      ruleId: 'opener-rebid-pass-after-overcall-natural-3nt',
      expectedLine: '17 HCP' },
  ];
  for (const test of naturalNtCases) {
    const { board } = makeRuleTestBoard({
      description: test.name, practiceAuction: [...test.auction, test.call],
      north: test.north, south: test.south,
    });
    const result = evaluateUserCall(test.call, board, test.auction, defaultBiddingSystem);
    const matching = result.userCallMatchingRules.find((rule) => rule.id === test.ruleId);
    const lines = matching === undefined ? [] :
      getOpenerCompetitiveNaturalNtRebidLines(result, matching, getHandFacts(board.deal.N));
    checks += 1;
    if (matching === undefined || !lines.some((line) => line.includes(test.expectedLine))) {
      failures += 1;
      console.error(`FAIL competitive natural NT: ${test.name}; ${lines.join(' | ')}`);
    }
    if (test.north === light || test.north === lightSix) {
      checks += 1;
      const opening = getApplicableCandidateCalls(evaluateUserCall(
        '1H', board, [], defaultBiddingSystem));
      if (!opening.some(({ call, rule }) => call === '1H' &&
          rule.id === 'open-five-card-major')) {
        failures += 1;
        console.error(`FAIL light opening does not actually qualify: ${test.name}.`);
      }
    }
  }
  const { board: rejectedInvitationBoard } = makeRuleTestBoard({
    description: 'Thirteen HCP cannot automatically accept natural 2NT invitation.',
    practiceAuction: ['1H', '1S', '2NT', 'Pass', '3NT'],
    north: normalThirteen, south: twoNtResponder,
  });
  const rejectedInvitation = evaluateUserCall('3NT', rejectedInvitationBoard,
    ['1H', '1S', '2NT', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (!getOpenerCompetitiveNaturalNtRebidFailureLines(rejectedInvitation,
      getHandFacts(rejectedInvitationBoard.deal.N)).some((line) =>
        line.includes('14–18 HCP') && line.includes('13'))) {
    failures += 1;
    console.error('FAIL rejected natural 2NT invitation acceptance lacks HCP reason.');
  }
  const { board: strongGameBoard } = makeRuleTestBoard({
    description: 'Eighteen HCP after natural 3NT reaches slam judgment, not 3NT Pass.',
    practiceAuction: ['1H', '1S', '3NT', 'Pass'],
    north: slamEighteen, south: threeNtResponder,
  });
  const strongGameStatus = getBiddingTurnStatus(strongGameBoard,
    ['1H', '1S', '3NT', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (strongGameStatus.kind !== 'scopeBoundary' ||
      strongGameStatus.rule.id !== 'opener-rebid-scope-boundary-after-overcall-natural-3nt') {
    failures += 1;
    console.error('FAIL 18-HCP 3NT responder sequence did not reach slam boundary.');
  }

  // Game-going three-level natural response: 3NT needs the actual stopper and
  // shape; a further opposing raise can instead make the long opener major game
  // available. The high-level boundary does not invent a penalty decision.
  const forcingNtOpener = { S: 'K83', H: 'AJ874', D: 'AT4', C: '95' };
  const forcingNoStopper = { S: 'AK3', H: 'AQ874', D: 'T94', C: '95' };
  const forcingLongMajor = { S: 'A8', H: 'AKQ874', D: 'T94', C: '95' };
  const forcingClubResponder = { S: 'J97', H: 'KT', D: '632', C: 'AKQ84' };
  const forcingOtherResponder = { S: 'QJ7', H: '62', D: 'J32', C: 'AKQ84' };
  const forcingAuction: Call[] = ['1H', '2D', '3C', 'Pass'];
  const { board: forcingNtBoard } = makeRuleTestBoard({
    description: 'Three-level game force: natural 3NT requires a diamond stopper.',
    practiceAuction: [...forcingAuction, '3NT'],
    north: forcingNtOpener, south: forcingClubResponder,
  });
  const forcingNtResult = evaluateUserCall('3NT', forcingNtBoard,
    forcingAuction, defaultBiddingSystem);
  const forcingNtRule = forcingNtResult.userCallMatchingRules.find((rule) =>
    rule.id === 'opener-rebid-3nt-after-overcall-three-level-forcing-response');
  const forcingNtLines = forcingNtRule === undefined ? [] :
    getOpenerThreeLevelGameForceRebidLines(forcingNtResult,
      forcingNtRule, getHandFacts(forcingNtBoard.deal.N));
  checks += 1;
  if (forcingNtRule === undefined || !forcingNtLines.some((line) =>
      line.includes('13+ HCP') && line.includes('stopper'))) {
    failures += 1;
    console.error('FAIL stopped 3NT game-force explanation after natural 3C.');
  }
  const { board: noStopperForceBoard } = makeRuleTestBoard({
    description: 'Three-level game force: opener lacks a basic diamond stopper.',
    practiceAuction: [...forcingAuction, '3NT'],
    north: forcingNoStopper, south: forcingClubResponder,
  });
  const deniedThreeNt = evaluateUserCall('3NT', noStopperForceBoard,
    forcingAuction, defaultBiddingSystem);
  checks += 1;
  if (deniedThreeNt.userCallMatchingRules.some((rule) =>
      rule.id === 'opener-rebid-3nt-after-overcall-three-level-forcing-response') ||
      !getOpenerThreeLevelGameForceRebidFailureLines(deniedThreeNt).some((line) =>
        line.includes('basic stopper') && line.includes('diamonds'))) {
    failures += 1;
    console.error('FAIL missing diamond stopper did not explain rejected 3NT.');
  }
  const noStopBoundary = getBiddingTurnStatus(noStopperForceBoard,
    forcingAuction, defaultBiddingSystem);
  checks += 1;
  if (noStopBoundary.kind !== 'scopeBoundary' ||
      noStopBoundary.rule.id !== 'opener-rebid-scope-boundary-after-overcall-three-level-forcing-response') {
    failures += 1;
    console.error('FAIL unresolved three-level game force lacks judgment boundary.');
  }
  const forcingPass = evaluateUserCall('Pass', noStopperForceBoard,
    forcingAuction, defaultBiddingSystem);
  checks += 1;
  if (!getOpenerThreeLevelGameForceRebidFailureLines(forcingPass).some((line) =>
      line.includes('game forcing') && line.includes('advancer Passing'))) {
    failures += 1;
    console.error('FAIL Pass without further competition ignored the game force.');
  }
  const majorAuction: Call[] = ['1H', '2D', '3C', '3D'];
  const { board: forcingMajorBoard } = makeRuleTestBoard({
    description: 'Three-level game force: opener has six hearts after advancer raises.',
    practiceAuction: [...majorAuction, '4H'],
    north: forcingLongMajor, south: forcingOtherResponder,
  });
  const forcingMajorResult = evaluateUserCall('4H', forcingMajorBoard,
    majorAuction, defaultBiddingSystem);
  const forcingMajorRule = forcingMajorResult.userCallMatchingRules.find((rule) =>
    rule.id === 'opener-rebid-own-major-game-after-overcall-three-level-forcing-competition');
  const forcingMajorLines = forcingMajorRule === undefined ? [] :
    getOpenerThreeLevelGameForceRebidLines(forcingMajorResult,
      forcingMajorRule, getHandFacts(forcingMajorBoard.deal.N));
  checks += 1;
  if (forcingMajorRule === undefined || !forcingMajorLines.some((line) =>
      line.includes('15') && line.includes('six-card'))) {
    failures += 1;
    console.error('FAIL long opening-major game lacks 15-point explanation.');
  }
  const highCompetition: Call[] = ['1H', '2D', '3C', '4D'];
  const highForceStatus = getBiddingTurnStatus(noStopperForceBoard,
    highCompetition, defaultBiddingSystem);
  checks += 1;
  if (highForceStatus.kind !== 'scopeBoundary' ||
      highForceStatus.rule.id !== 'opener-rebid-scope-boundary-after-overcall-three-level-forcing-response') {
    failures += 1;
    console.error('FAIL game-force judgment boundary after high diamond raise.');
  }
  // These auctions are only meaningful if South's 3C itself qualifies for
  // the documented natural game-forcing response before opener decides.
  for (const board of [forcingNtBoard, noStopperForceBoard, forcingMajorBoard]) {
    checks += 1;
    const responseCandidates = getApplicableCandidateCalls(evaluateUserCall(
      '3C', board, ['1H', '2D'], defaultBiddingSystem));
    if (!responseCandidates.some(({ call, rule }) => call === '3C' &&
        rule.id === 'respond-over-suit-new-suit-three-level')) {
      failures += 1;
      console.error('FAIL natural 3C game-force test lacks a qualifying responder bid.');
    }
  }
  // Check source hands before deriving opponent hands: the three pairs must be disjoint
  // full 13-card hands so evaluation actually reaches the intended rule assertion.
  for (const [opener, responder] of [
    [forcingNtOpener, forcingClubResponder],
    [forcingNoStopper, forcingClubResponder],
    [forcingLongMajor, forcingOtherResponder],
  ]) {
    checks += 1;
    const suits: (keyof typeof forcingNtOpener)[] = ['S', 'H', 'D', 'C'];
    const overlap = suits.some((suit) =>
      [...opener[suit]].some((rank) => responder[suit].includes(rank)));
    if (overlap || suits.reduce((total, suit) => total + opener[suit].length, 0) !== 13 ||
        suits.reduce((total, suit) => total + responder[suit].length, 0) !== 13) {
      failures += 1;
      console.error('FAIL invalid North/South cards in three-level game-force test.');
    }
  }

  const { board: redoubleRunoutBoard } = makeRuleTestBoard({
    description: 'Responder Redoubles a takeout Double and weak advancer escapes to 1S.',
    practiceAuction: ['1H', 'Double', 'Redouble', '1S'],
    north: { S: '72', H: 'AKT96', D: 'QJ3', C: 'A54' },
    south: { S: 'T98', H: 'QJ5', D: 'AK6', C: 'KQ73' },
  });
  const redoubleRunoutResult = evaluateUserCall(
    'Pass', redoubleRunoutBoard, ['1H', 'Double', 'Redouble', '1S'], defaultBiddingSystem);
  checks += 1;
  if (! redoubleRunoutResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-strength-redouble-runout') ||
      getApplicableCandidateCalls(redoubleRunoutResult).length !== 0) {
    failures += 1;
    console.error('FAIL strength-Redouble runout did not stop at its penalty scope boundary.');
  }

  const { board: oneNtOvercallBoundaryBoard } = makeRuleTestBoard({
    description: 'Extra-value opener after opponent 1NT and responder weak natural 2D.',
    practiceAuction: ['1H', '1NT', '2D', 'Pass'],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: 'A4' },
    south: { S: 'T83', H: '73', D: 'AJT962', C: 'T3' },
  });
  const oneNtOvercallBoundaryResult = evaluateUserCall(
    'Pass', oneNtOvercallBoundaryBoard, ['1H', '1NT', '2D', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (! oneNtOvercallBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-opponent-1nt-weak-new-suit') ||
      getApplicableCandidateCalls(oneNtOvercallBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL weak suit over opposing 1NT did not reach its extra-value boundary.');
  }

  const { board: preemptiveRaiseBoundaryBoard } = makeRuleTestBoard({
    description: 'Extra-value opener after responder makes a weak competitive jump raise.',
    practiceAuction: ['1S', '2H', '3S', 'Pass'],
    north: { S: 'AKJ74', H: 'K2', D: 'AQ3', C: '762' },
    south: { S: 'T986', H: 'T74', D: 'JT5', C: 'A83' },
  });
  const preemptiveRaiseBoundaryResult = evaluateUserCall(
    'Pass', preemptiveRaiseBoundaryBoard, ['1S', '2H', '3S', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (! preemptiveRaiseBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-overcall-preemptive-three-level-raise') ||
      getApplicableCandidateCalls(preemptiveRaiseBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL competitive preemptive raise did not reach its extra-value boundary.');
  }

  const { board: minorCuebidBoundaryBoard } = makeRuleTestBoard({
    description: 'Extra-value minor opener after responder makes a support cuebid.',
    practiceAuction: ['1C', '1D', '2D', 'Pass'],
    north: { S: 'AK6', H: 'Q3', D: '832', C: 'KQJ74' },
    south: { S: 'QJ8', H: 'AJ85', D: '54', C: 'AT86' },
  });
  const minorCuebidBoundaryResult = evaluateUserCall(
    'Pass', minorCuebidBoundaryBoard, ['1C', '1D', '2D', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (! minorCuebidBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-minor-support-cuebid-extras') ||
      getApplicableCandidateCalls(minorCuebidBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL minor support cuebid extras did not reach the strain-placement boundary.');
  }

  const { board: doubledPassBoundaryBoard } = makeRuleTestBoard({
    description: 'Responder and advancer both Pass after an opponent takeout Double.',
    practiceAuction: ['1H', 'Double', 'Pass', 'Pass'],
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    south: { S: 'T98', H: 'QJ5', D: 'A96', C: '9732' },
  });
  const doubledPassBoundaryResult = evaluateUserCall(
    'Pass', doubledPassBoundaryBoard, ['1H', 'Double', 'Pass', 'Pass'], defaultBiddingSystem);
  checks += 1;
  if (! doubledPassBoundaryResult.applicableRules.some((rule) =>
      rule.id === 'opener-rebid-scope-boundary-after-takeout-double-pass-pass') ||
      getApplicableCandidateCalls(doubledPassBoundaryResult).length !== 0) {
    failures += 1;
    console.error('FAIL doubled-contract runout decision did not reach its scope boundary.');
  }

  const unsupported: Call[][] = [
    ['1NT', '2H', '3H', 'Pass'],      // Opponent-suit cuebid is not a modeled natural response.
    ['1C', '1S', '2H', '3H'],         // Advancer cuebids responder's natural suit.
    ['1H', 'Double', '1S', '2S'],     // Advancer cuebids responder's natural suit.
    ['1C', '1S', 'Double', '3D'],     // Negative-Double side suit is modeled only at level two.
    ['1D', '1S', 'Double', '4NT'],    // Higher NT is not the selected negative-Double advance.
  ];
  for (const auction of unsupported) {
    checks += 1;
    if (getNextBiddingRuleStage('N', auction, defaultBiddingSystem) !== null) {
      failures += 1;
      console.error(
        `FAIL unsupported competitive opener turn reached a stage: ${auction.join(' ')}.`);
    }
  }

  console.log(`${failures} ***FAILURES***. Competitive opener-rebid boundaries: ${checks} checks.`);
  console.log('  Allows the selected advancer-Pass continuations while keeping changed');
  console.log('  responder meanings and advancer competition outside this selected family.\n');
  return failures;
}
/// Regression: a major opener stronger than the old 21-support-point ceiling must still
/// be able to bid game, with a short-suit splinter available only under that agreement.
function runStrongOpenerAfterMajorSimpleRaiseTests (): number {
  const auction: Call[] = ['1H', 'Pass', '2H', 'Pass'];
  const { board } = makeRuleTestBoard({
    description: '19 HCP, 23 support points after a simple heart raise',
    practiceAuction: auction,
    north: { S: '2', H: 'AKQ87', D: 'K3', C: 'AQJ64' },
    south: { S: 'KJ94', H: 'T62', D: 'Q876', C: 'K8' },
  });
  let failures = 0;
  for (const splinters of [false, true]) {
    const system = { ...defaultBiddingSystem, splinters };
    const candidates = getApplicableCandidateCalls(
      evaluateUserCall('4H', board, auction, system));
    const game = candidates.some(({ call, rule }) =>
      call === '4H' && rule.id === 'opener-rebid-game-raise-after-major-simple-raise');
    const splinter = candidates.some(({ call, rule }) =>
      call === '3S' && rule.id === 'opener-rebid-splinter-after-major-simple-raise');
    if (!game || splinter !== splinters) {
      failures++;
      console.error(`FAIL R2 high-strength major raise (splinters=${splinters}): ` +
        `game=${game}, 3S splinter=${splinter}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Strong opener after simple major raise: ` +
              '2 agreement contexts on one boundary hand.\n');
  return failures;
}
/// Regression: opener normally Passes a nonforcing raise of the original weak preempt.
/// Reuse the existing response fixtures, and guard against leaking into a forcing 2NT inquiry.
function runOpenerPassAfterPreemptRaiseTests (): number {
  const cases: { auction: Call[]; label: string }[] = [
    { auction: ['2S', 'Pass', '3S'], label: 'weak-two three-level raise' },
    { auction: ['3S', 'Pass', '4S'], label: 'three-level preempt raised to four' },
  ];
  let failures = 0;
  for (const test of cases) {
    const deal = RESPONSE_TO_WEAK_PREEMPT_TEST_DEALS.find((candidate) =>
      candidate.practiceAuction.join(' ') === test.auction.join(' '));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL R3: no recorded fixture for ${test.label}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const auction: Call[] = [...test.auction, 'Pass'];
    const pass = getApplicableCandidateCalls(
      evaluateUserCall('Pass', board, auction, defaultBiddingSystem)).some(({ call, rule }) =>
      call === 'Pass' && rule.id === 'opener-rebid-pass-after-preempt-raise');
    if (!pass) {
      failures++;
      console.error(`FAIL R3: opener Pass not supported after ${test.label}.`);
    }
    if (test.auction[0] === '2S') {
      const inquiry: Call[] = ['2S', 'Pass', '2NT', 'Pass'];
      const falsePass = getApplicableCandidateCalls(
        evaluateUserCall('Pass', board, inquiry, defaultBiddingSystem)).some(({ rule }) =>
        rule.id === 'opener-rebid-pass-after-preempt-raise');
      if (falsePass) {
        failures++;
        console.error('FAIL R3: Pass rule leaked into forcing weak-two 2NT inquiry.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Opener after preempt raise: 2 focused fixtures.\n`);
  return failures;
}
/// Turn status is derived independently of recorded practice length; an unjudged intervening
/// call is not mistaken for the end of modeled bidding.
/// Stronger minor-opening hands after artificial Jordan 2NT or a support cuebid
/// require a truthful boundary rather than an invented 3NT/minor game.  Confirm that the
/// underlying response was itself a qualifying artificial support bid, and that a minimum
/// opener still has the existing concrete 3m continuation.
function runStrongMinorArtificialSupportTests (): number {
  type HandShape = { S: string; H: string; D: string; C: string };
  const minD: HandShape = { S: 'K72', H: 'A43', D: 'ATJ74', C: '83' }; // 13 support points
  const middleD: HandShape = { S: 'K72', H: 'A43', D: 'AQT74', C: '83' }; // 14 support points
  const extraD: HandShape = { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' }; // 15 support points
  const minC: HandShape = { S: 'K72', H: 'A43', D: '83', C: 'ATJ74' };
  const middleC: HandShape = { S: 'K72', H: 'A43', D: '83', C: 'AQT74' };
  const extraC: HandShape = { S: 'K72', H: 'A43', D: '83', C: 'AQJ74' };
  const southD: HandShape = { S: 'T98', H: 'QJ5', D: 'K986', C: 'AKT' };
  const southC: HandShape = { S: 'AJ8', H: 'KJ5', D: '96', C: 'K9865' };
  const cases: { name: string; auction: Call[]; north: HandShape; south: HandShape;
    firstResponse: Call; responseRuleId: string; minCall?: Call; expectedBoundary?: string }[] = [
    { name: 'Jordan diamond minimum rebids 3D', auction: ['1D', 'Double', '2NT', 'Pass'],
      north: minD, south: southD, firstResponse: '2NT',
      responseRuleId: 'respond-after-double-jordan-2nt-support', minCall: '3D' },
    { name: 'Jordan diamond extras stop with scope guidance',
      auction: ['1D', 'Double', '2NT', 'Pass'], north: extraD, south: southD,
      firstResponse: '2NT', responseRuleId: 'respond-after-double-jordan-2nt-support',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-jordan-2nt-extras' },
    { name: 'Jordan diamond 14-point hand still rebids 3D',
      auction: ['1D', 'Double', '2NT', 'Pass'], north: middleD, south: southD,
      firstResponse: '2NT', responseRuleId: 'respond-after-double-jordan-2nt-support',
      minCall: '3D' },
    { name: 'Jordan club minimum rebids 3C', auction: ['1C', 'Double', '2NT', 'Pass'],
      north: minC, south: southC, firstResponse: '2NT',
      responseRuleId: 'respond-after-double-jordan-2nt-support', minCall: '3C' },
    { name: 'Jordan club extras stop with scope guidance',
      auction: ['1C', 'Double', '2NT', 'Pass'], north: extraC, south: southC,
      firstResponse: '2NT', responseRuleId: 'respond-after-double-jordan-2nt-support',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-jordan-2nt-extras' },
    { name: 'Cuebid diamond minimum rebids 3D', auction: ['1D', '1H', '2H', 'Pass'],
      north: minD, south: southD, firstResponse: '2H',
      responseRuleId: 'respond-over-suit-support-cuebid', minCall: '3D' },
    { name: 'Cuebid diamond extras retain existing scope guidance',
      auction: ['1D', '1H', '2H', 'Pass'], north: extraD, south: southD,
      firstResponse: '2H', responseRuleId: 'respond-over-suit-support-cuebid',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-support-cuebid-extras' },
    { name: 'Cuebid diamond 14-point hand reaches boundary',
      auction: ['1D', '1H', '2H', 'Pass'], north: middleD, south: southD,
      firstResponse: '2H', responseRuleId: 'respond-over-suit-support-cuebid',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-support-cuebid-extras' },
    { name: 'Cuebid club minimum rebids 3C', auction: ['1C', '1H', '2H', 'Pass'],
      north: minC, south: southC, firstResponse: '2H',
      responseRuleId: 'respond-over-suit-support-cuebid', minCall: '3C' },
    { name: 'Cuebid club 14-point hand reaches boundary',
      auction: ['1C', '1H', '2H', 'Pass'], north: middleC, south: southC,
      firstResponse: '2H', responseRuleId: 'respond-over-suit-support-cuebid',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-support-cuebid-extras' },
    { name: 'Cuebid club extras retain existing scope guidance',
      auction: ['1C', '1H', '2H', 'Pass'], north: extraC, south: southC,
      firstResponse: '2H', responseRuleId: 'respond-over-suit-support-cuebid',
      expectedBoundary: 'opener-rebid-scope-boundary-after-minor-support-cuebid-extras' },
  ];
  let failures = 0;
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name, practiceAuction: test.auction,
      north: test.north, south: test.south });
    const response = getApplicableCandidateCalls(evaluateUserCall(test.firstResponse, board,
      test.auction.slice(0, 2), defaultBiddingSystem));
    if (!response.some(({ rule, call }) => call === test.firstResponse &&
        rule.id === test.responseRuleId)) {
      failures++;
      console.error(`FAIL ${test.name}: responder's artificial support bid did not qualify.`);
    }
    const result = evaluateUserCall(test.minCall ?? 'Pass', board, test.auction,
      defaultBiddingSystem);
    const options = getApplicableCandidateCalls(result);
    const status = getBiddingTurnStatus(board, test.auction, defaultBiddingSystem);
    if (test.minCall !== undefined) {
      const ruleId = test.firstResponse === '2NT'
        ? 'opener-rebid-three-of-suit-after-jordan-2nt-minimum'
        : 'opener-rebid-three-of-suit-after-support-cuebid-minimum';
      if (!options.some(({ call, rule }) => call === test.minCall && rule.id === ruleId) ||
          status.kind !== 'supported') {
        failures++;
        console.error(`FAIL ${test.name}: expected ${test.minCall} and supported status, ` +
          `got ${formatCandidates(options)} / ${status.kind}.`);
      }
    } else if (status.kind !== 'scopeBoundary' ||
               status.rule.id !== test.expectedBoundary || options.length > 0) {
      failures++;
      console.error(`FAIL ${test.name}: expected boundary ${test.expectedBoundary}, got ` +
        `${status.kind}, ${status.kind === 'scopeBoundary' ? status.rule.id : '-'}, ` +
        `${formatCandidates(options)}.`);
    }
  }
  // Similar-looking auctions must not pick up the artificial minor support boundary.
  const { board: nonJordanBoard } = makeRuleTestBoard({
    description: 'Natural 2NT is not Jordan without a takeout Double',
    practiceAuction: ['1D', 'Pass', '2NT', 'Pass'], north: extraD, south: southD,
  });
  const notJordan = evaluateUserCall('Pass', nonJordanBoard,
    ['1D', 'Pass', '2NT', 'Pass'], defaultBiddingSystem);
  if (notJordan.applicableRules.some(({ id }) =>
      id === 'opener-rebid-scope-boundary-after-minor-jordan-2nt-extras')) {
    failures++;
    console.error('FAIL uncontested 2NT acquired the artificial Jordan boundary.');
  }
  const { board: majorBoard } = makeRuleTestBoard({
    description: 'Jordan major game still has concrete rebid',
    practiceAuction: ['1H', 'Double', '2NT', 'Pass'],
    north: { S: 'K72', H: 'AKQ96', D: 'Q53', C: '54' },
    south: { S: 'T98', H: 'J75', D: 'K986', C: 'AKT' },
  });
  const majorResult = evaluateUserCall('4H', majorBoard,
    ['1H', 'Double', '2NT', 'Pass'], defaultBiddingSystem);
  if (majorResult.applicableRules.some(({ id }) =>
      id === 'opener-rebid-scope-boundary-after-minor-jordan-2nt-extras')) {
    failures++;
    console.error('FAIL major-suit Jordan acquired minor-suit scope boundary.');
  }
  console.log(`${failures} ***FAILURES***. strong minor artificial-support continuations: ` +
              `${cases.length + 2} targeted checks.\n`);
  return failures;
}
/// Validate evaluated point evidence and delivery on existing natural opener-rebid hands.
/// The teaching uses the same candidate requirements for both successful and rejected bids.
function runNaturalOpenerRebidEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  const deals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  const cases: { auction: string; ruleId: string; call: Call; points: number }[] = [
    { auction: '1C Pass 1H Pass 2H',
      ruleId: 'opener-rebid-simple-raise-after-minor-one-level-new-suit',
      call: '2H', points: 12 },
    { auction: '1C Pass 1H Pass 3H',
      ruleId: 'opener-rebid-jump-raise-after-minor-one-level-new-suit',
      call: '3H', points: 17 },
    { auction: '1C Pass 1H Pass 4H',
      ruleId: 'opener-rebid-game-raise-after-minor-one-level-new-suit',
      call: '4H', points: 19 },
    { auction: '1C Pass 1H Pass 2D',
      ruleId: 'opener-rebid-reverse-after-minor-one-level-new-suit',
      call: '2D', points: 18 },
  ];
  for (const testCase of cases) {
    checks++;
    const deal = deals.find((item) => item.practiceAuction.join(' ') === testCase.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL natural opener-rebid deal missing: ${testCase.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 4);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(testCase.call, board, auction, system);
    const candidate = getApplicableCandidateCalls(result).find((item) =>
      item.call === testCase.call && item.rule.id === testCase.ruleId);
    const points = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'totalPoints');
    const hand = getHandFacts(board.deal.N);
    const usesShortage = testCase.ruleId.includes('-raise-');
    const actual = usesShortage ? hand.totalPointsWShortage : hand.totalPointsWLength;
    const lines = candidate === undefined ? [] :
      getOpenerOneLevelNewSuitRebidLines(result, candidate.rule);
    const delivered = candidate === undefined ? [] :
      getMatchedCallExplanationLines(result, candidate.rule, hand, auction.length);
    if (points?.kind !== 'totalPoints' || !points.passed ||
        points.actual !== testCase.points || actual !== points.actual ||
        lines.length === 0 || !lines.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL natural opener-rebid evaluated evidence or feedback: ${testCase.auction}.`);
    }
  }

  // The minimum hand has enough heart support but fails the actual strength test
  // for 3H; its rejection must reach the student without inventing a different bid.
  const minimum = deals.find((item) =>
    item.practiceAuction.join(' ') === '1C Pass 1H Pass 2H');
  checks++;
  if (minimum === undefined) {
    failures++;
    console.error('FAIL natural opener minimum support hand missing.');
  } else {
    const board = makeRuleTestBoard(minimum).board;
    const auction = minimum.practiceAuction.slice(0, 4);
    const system = { ...defaultBiddingSystem, ...minimum.requiredSystem };
    const rejected = evaluateUserCall('3H', board, auction, system);
    const candidate = rejected.ruleDiagnostics.find((item) =>
      item.rule.id === 'opener-rebid-jump-raise-after-minor-one-level-new-suit')
      ?.candidates.find((item) => item.call === '3H');
    const pointCheck = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'totalPoints');
    const hand = getHandFacts(board.deal.N);
    const reasons = getOpenerOneLevelNewSuitRebidFailureLines(rejected);
    const delivered = getBidExplanationLines({
      title: 'North bids 3H', call: '3H',
      status: getBiddingTurnStatus(board, auction, system), result: rejected,
      handFacts: hand, auctionLength: auction.length, previewLines: [],
      seatLabel: 'North', recordedUnjudged: false,
    });
    if (rejected.userCallMatchingRules.length > 0 || pointCheck?.kind !== 'totalPoints' ||
        pointCheck.passed || pointCheck.actual !== hand.totalPointsWShortage ||
        pointCheck.min !== 17 || pointCheck.max !== 18 ||
        reasons.length === 0 || !reasons.every((line) => delivered.includes(line))) {
      failures++;
      console.error('FAIL rejected opener jump raise lost tested shortage-point evidence.');
    }
  }
  console.log(`${failures} ***FAILURES***. Natural opener rebid explanations: ${checks} checks.\n`);
  return failures;
}
/// Check reciprocal rebid explanations on existing hands through evaluator and feedback.
/// No exact English is asserted; only qualification, generated teaching and delivery.
function runRebidAlternativeFeedbackTests (): number {
  let checks = 0;
  let failures = 0;
  const deals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  const scenarios: { name: string; auction: string; system: Partial<BiddingSystem>;
    selected: Call; alternative: Call; stage: 'oneLevel' | 'twoLevel' | 'responder' }[] = [
    { name: 'diamond repeat versus clubs', auction: '1D Pass 1H Pass 2C',
      system: {}, selected: '2D', alternative: '2C', stage: 'oneLevel' },
    { name: 'clubs versus diamond repeat', auction: '1D Pass 1H Pass 2C',
      system: {}, selected: '2C', alternative: '2D', stage: 'oneLevel' },
    { name: 'heart repeat versus diamonds', auction: '1H Pass 1S Pass 2D',
      system: {}, selected: '2H', alternative: '2D', stage: 'oneLevel' },
    { name: 'diamonds versus heart repeat', auction: '1H Pass 1S Pass 2D',
      system: {}, selected: '2D', alternative: '2H', stage: 'oneLevel' },
    { name: 'Standard spades versus heart fit', auction: '1S Pass 2H Pass 3H',
      system: { twoLevelNewSuitResponse: 'standard' },
      selected: '2S', alternative: '3H', stage: 'twoLevel' },
    { name: 'Standard heart fit versus spades', auction: '1S Pass 2H Pass 3H',
      system: { twoLevelNewSuitResponse: 'standard' },
      selected: '3H', alternative: '2S', stage: 'twoLevel' },
    { name: '2/1 spades versus heart fit', auction: '1S Pass 2H Pass 3H',
      system: { twoLevelNewSuitResponse: 'twoOverOne' },
      selected: '2S', alternative: '3H', stage: 'twoLevel' },
    { name: '2/1 heart fit versus spades', auction: '1S Pass 2H Pass 3H',
      system: { twoLevelNewSuitResponse: 'twoOverOne' },
      selected: '3H', alternative: '2S', stage: 'twoLevel' },
    { name: '2/1 notrump versus club fit', auction: '1D Pass 2C Pass 2NT',
      system: { twoLevelNewSuitResponse: 'twoOverOne' },
      selected: '2NT', alternative: '3C', stage: 'twoLevel' },
    { name: '2/1 club fit versus notrump', auction: '1D Pass 2C Pass 2NT',
      system: { twoLevelNewSuitResponse: 'twoOverOne' },
      selected: '3C', alternative: '2NT', stage: 'twoLevel' },
    { name: 'heart invitation versus 2NT', auction: '1H Pass 1S Pass 2H Pass 2NT',
      system: {}, selected: '3H', alternative: '2NT', stage: 'responder' },
    { name: '2NT versus heart invitation', auction: '1H Pass 1S Pass 2H Pass 2NT',
      system: {}, selected: '2NT', alternative: '3H', stage: 'responder' },
    { name: 'spade invitation versus hearts', auction: '1H Pass 1S Pass 2H Pass 3S',
      system: {}, selected: '3S', alternative: '3H', stage: 'responder' },
    { name: 'heart invitation versus spades', auction: '1H Pass 1S Pass 2H Pass 3S',
      system: {}, selected: '3H', alternative: '3S', stage: 'responder' },
    { name: 'notrump game versus heart game', auction: '1H Pass 1S Pass 2H Pass 3NT',
      system: {}, selected: '3NT', alternative: '4H', stage: 'responder' },
    { name: 'heart game versus notrump game', auction: '1H Pass 1S Pass 2H Pass 3NT',
      system: {}, selected: '4H', alternative: '3NT', stage: 'responder' },
  ];
  for (const scenario of scenarios) {
    checks++;
    const deal = deals.find((item) => item.practiceAuction.join(' ') === scenario.auction &&
      Object.entries(scenario.system).every(([key, value]) =>
        item.requiredSystem?.[key as keyof BiddingSystem] === value));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL rebid practice deal missing: ${scenario.name}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const prefix = deal.practiceAuction.slice(0, scenario.stage === 'responder' ? 6 : 4);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem, ...scenario.system };
    const result = evaluateUserCall(scenario.selected, board, prefix, system);
    const qualifiedAlternative = getApplicableCandidateCalls(result).some((item) =>
      item.call === scenario.alternative && item.ruleApplies);
    const matched = result.userCallMatchingRules.find((item) =>
      scenario.stage === 'responder' ? item.id.startsWith('responder-rebid-') :
      scenario.stage === 'oneLevel' ? item.id.includes('-one-level-new-suit') :
        item.id.includes('-standard-two-level-new-suit') ||
        item.id.includes('-two-over-one-new-suit'));
    const handFacts = getHandFacts(board.deal[scenario.stage === 'responder' ? 'S' : 'N']);
    const generated = matched === undefined ? [] :
      scenario.stage === 'responder' ? getNaturalResponderRebidLines(result, matched, handFacts) :
      scenario.stage === 'oneLevel' ? getOpenerOneLevelNewSuitRebidLines(result, matched) :
        getOpenerTwoLevelNewSuitRebidLines(result, matched);
    const delivered = getBidExplanationLines({
      title: 'Rebid', call: scenario.selected,
      status: getBiddingTurnStatus(board, prefix, system), result, handFacts,
      auctionLength: prefix.length, previewLines: [],
      seatLabel: scenario.stage === 'responder' ? 'South' : 'North',
      recordedUnjudged: false,
    });
    if (!qualifiedAlternative || matched === undefined || generated.length === 0 ||
        !generated.some((line) => line.includes(scenario.alternative)) ||
        !generated.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL rebid comparison or delivery: ${scenario.name}.`);
    }
  }
  // The matching major game is not invented for a responder who lacks game values.
  const minimum = deals.find((deal) =>
    deal.practiceAuction.join(' ') === '1H Pass 1S Pass 2H Pass 2S');
  checks++;
  if (minimum === undefined) {
    failures++;
    console.error('FAIL missing minimum responder practice hand.');
  } else {
    const board = makeRuleTestBoard(minimum).board;
    const prefix: Call[] = ['1H', 'Pass', '1S', 'Pass', '2H', 'Pass'];
    const result = evaluateUserCall('2S', board, prefix, defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'responder-rebid-two-original-suit-after-minimum-repeat');
    if (rule === undefined || getApplicableCandidateCalls(result).some((item) =>
        item.call === '4H' && item.ruleApplies) ||
        getNaturalResponderRebidLines(result, rule, getHandFacts(board.deal.S))
          .some((line) => line.includes('4H'))) {
      failures++;
      console.error('FAIL invented a game alternative for minimum responder.');
    }
  }
  console.log(`${failures} ***FAILURES***. Rebid alternatives: ${checks} checks.\n`);
  return failures;
}
/// Conventional opener explanations must use the evaluated facts and reach the student.
/// No wording assertions: verify actual rule qualifications, evidence and feedback delivery.
function runConventionalOpenerEvidenceTests (): number {
  let checks = 0;
  let failures = 0;
  const deals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  const scenarios: { auction: string; call: Call; family: 'positiveForce' |
    'jacobyShortness' | 'jacobySideSuit' | 'splinterLow' | 'splinterCheapest' |
    'strongTwoCLongSuit' | 'strongTwoCNt' | 'weakJumpShift' }[] = [
    { auction: '1S Pass 2NT Pass 3D', call: '3C', family: 'jacobyShortness' },
    { auction: '1S Pass 2NT Pass 3NT', call: '4D', family: 'jacobySideSuit' },
    { auction: '1H Pass 3S Pass 4H', call: '4D', family: 'splinterLow' },
    { auction: '1S Pass 4C Pass 4D', call: '4H', family: 'splinterCheapest' },
    { auction: '2C Pass 2H Pass 3H', call: 'Pass', family: 'positiveForce' },
    { auction: '2C Pass 3C Pass 3NT', call: 'Pass', family: 'positiveForce' },
    { auction: '2C Pass 2D Pass 3C', call: '3C', family: 'strongTwoCLongSuit' },
    { auction: '2C Pass 2D Pass 3NT', call: '3NT', family: 'strongTwoCNt' },
    { auction: '1C Pass 2H Pass Pass', call: 'Pass', family: 'weakJumpShift' },
  ];
  for (const scenario of scenarios) {
    checks++;
    const deal = deals.find((item) => item.practiceAuction.join(' ') === scenario.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL conventional deal not found: ${scenario.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 4);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const evaluated = evaluateUserCall(scenario.call, board, auction, system);
    const hand = getHandFacts(board.deal.N);
    const status = getBiddingTurnStatus(board, auction, system);
    const delivered = getBidExplanationLines({
      title: 'North bids ' + scenario.call, call: scenario.call,
      status, result: evaluated, handFacts: hand, auctionLength: auction.length,
      previewLines: [], seatLabel: 'North', recordedUnjudged: false,
    });
    const reasons = scenario.family === 'positiveForce' ?
      getOpenerForcingRebidPassFailureLines(evaluated) :
      getOpenerConventionalRebidFailureLines(evaluated);
    const available = getApplicableCandidateCalls(evaluated);
    const jacoby = evaluated.ruleDiagnostics.find((item) =>
      item.rule.id === 'opener-rebid-shortness-after-major-jacoby-2nt');
    const side = evaluated.ruleDiagnostics.find((item) =>
      item.rule.id === 'opener-rebid-side-suit-after-major-jacoby-2nt');
    const control = evaluated.ruleDiagnostics.find((item) =>
      item.rule.id === 'opener-rebid-control-after-major-splinter')
      ?.callEvidence?.openerSplinterControl;
    let valid = false;
    switch (scenario.family) {
      case 'positiveForce':
        valid = evaluated.userCallMatchingRules.length === 0 &&
          available.some((item) => item.rule.id.includes('-after-2c')) &&
          reasons.length > 0;
        break;
      case 'jacobyShortness': {
        const attempted = jacoby?.candidates.find((item) => item.call === scenario.call);
        valid = attempted?.ruleApplies === false &&
          attempted.callEvidence?.openerConventionalRebid?.bidSuitLength === 4 &&
          available.some((item) => item.call === '3D') && reasons.length > 0;
        break;
      }
      case 'jacobySideSuit': {
        const attempted = side?.candidates.find((item) => item.call === scenario.call);
        const facts = attempted?.callEvidence?.openerJacobySideSuit;
        valid = attempted?.ruleApplies === false && facts?.length === 3 &&
          facts.topFourHonors === 1 && reasons.length > 0;
        break;
      }
      case 'splinterLow':
        valid = control?.workingHcp === 12 && control.wastedHcp === 6 &&
          control.cheapestCall === null && reasons.length > 0 &&
          available.some((item) => item.call === '4H');
        break;
      case 'splinterCheapest':
        valid = control?.workingHcp === 15 && control.cheapestCall === '4D' &&
          control.qualifyingControls.includes('4H') && reasons.length > 0 &&
          available.some((item) => item.call === '4S');
        break;
      case 'strongTwoCLongSuit':
      case 'strongTwoCNt': {
        const rule = evaluated.userCallMatchingRules.find((item) =>
          item.id.endsWith('-after-2c-2d'));
        const matched = rule === undefined ? [] :
          getMatchedCallExplanationLines(evaluated, rule, hand, auction.length);
        valid = rule !== undefined && matched.length > 0 &&
          matched.every((line) => delivered.includes(line));
        break;
      }
      case 'weakJumpShift':
        valid = evaluated.userCallMatchingRules.some((rule) =>
          rule.id === 'opener-rebid-pass-after-weak-jump-shift') &&
          getOpenerForcingRebidPassFailureLines(evaluated).length === 0;
        break;
    }
    if (!valid || (reasons.length > 0 &&
        !reasons.every((line) => delivered.includes(line)))) {
      failures++;
      console.error(`FAIL conventional opener evidence or delivery: ${scenario.auction} / ${scenario.call}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Conventional opener evidence: ${checks} checks.\n`);
  return failures;
}
/// Verify the remaining opener interference teaching without changing any bid thresholds.
function runOpenerInterferenceTeachingTests (): number {
  let failures = 0;
  let checks = 0;
  // Check both the minimum Pass and the preferred descriptive continuation, not merely the
  // recommended call.  The two fixtures exercise a blocked rebid and an available support raise.
  for (const { auctionText, passApplies } of [
    { auctionText: '1C 1D 1H 1S Pass', passApplies: true },
    { auctionText: '1H 1S 2C 2D 3C', passApplies: false },
  ]) {
    const deal = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === auctionText);
    checks++;
    if (deal === undefined) { failures++; continue; }
    const diagnostics = evaluateCurrentContextRules(makeRuleTestBoard(deal).board,
      deal.practiceAuction.slice(0, 4), defaultBiddingSystem).ruleDiagnostics;
    const passResult = diagnostics.find(({ rule }) =>
      rule.id === 'opener-rebid-pass-after-forcing-response-advancer-competition-minimum');
    const supportResult = diagnostics.find(({ rule }) =>
      rule.id === 'opener-rebid-support-after-forcing-response-advancer-competition');
    if (passResult?.ruleApplies !== passApplies || supportResult?.ruleApplies !== ! passApplies) {
      failures++;
      console.error(`FAIL paired competitive opener Pass/support: ${auctionText}`);
    }
  }
  // A DONT 2H shows both majors, so a heart stopper alone is not enough.
  const { board } = makeRuleTestBoard({
    description: 'DONT two-major stopper: hearts stopped but spades unstopped',
    practiceAuction: ['1NT', '2H', '3C', 'Pass', '3NT'],
    north: { S: 'T74', H: 'AK4', D: 'AQ7', C: 'K983' },
    south: { S: 'Q85', H: 'T72', D: 'K8', C: 'AQJ74' },
  });
  const auction: Call[] = ['1NT', '2H', '3C', 'Pass'];
  const failed = evaluateUserCall('3NT', board, auction, dontOnSystem);
  const status = getBiddingTurnStatus(board, auction, dontOnSystem);
  checks++;
  if (failed.userCallMatchingRules.some(({ id }) =>
        id === 'opener-rebid-3nt-after-1nt-interference-natural-suit') ||
      status.kind !== 'scopeBoundary' ||
      (status.kind === 'scopeBoundary' &&
        status.rule.id !== 'opener-rebid-scope-boundary-after-1nt-interference') ||
      !getOpenerOneNtInterferenceFailureLines(failed).some((line) =>
        line.includes('spades'))) {
    failures++;
    console.error('FAIL DONT two-major stopper gap and judgment boundary.');
  }
  const goodNt = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1NT 2H 3C Pass 3NT');
  checks++;
  if (goodNt === undefined) {
    failures++;
    console.error('FAIL no existing DONT natural 3C to 3NT practice example.');
  } else {
    const accepted = evaluateUserCall('3NT', makeRuleTestBoard(goodNt).board,
      goodNt.practiceAuction.slice(0, 4), dontOnSystem);
    const rule = accepted.userCallMatchingRules.find(({ id }) =>
      id === 'opener-rebid-3nt-after-1nt-interference-natural-suit');
    if (rule === undefined ||
        !getOpenerOneNtInterferenceLines(accepted, rule).some((line) =>
          line.includes('hearts and spades'))) {
      failures++;
      console.error('FAIL qualifying DONT continuation lacks two-major explanation.');
    }
  }
  // The competing suit and actual holding travel as evaluated evidence to the
  // explanation path; tests verify evidence/delivery without freezing English wording.
  const forcingNtDeal = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1H 1S 2C Pass 2NT');
  checks++;
  if (forcingNtDeal === undefined) {
    failures++;
    console.error('FAIL missing competitive forcing-response 2NT example.');
  } else {
    const { board: forcingNtBoard } = makeRuleTestBoard(forcingNtDeal);
    const ntAuction: Call[] = ['1H', '1S', '2C', 'Pass'];
    const evaluated = evaluateUserCall('2NT', forcingNtBoard, ntAuction, dontOnSystem);
    const match = evaluated.ruleDiagnostics.find((entry) =>
      entry.rule.id === 'opener-rebid-2nt-after-overcall-two-level-new-suit')
      ?.candidates.find((item) => item.call === '2NT' && item.ruleApplies);
    const stopper = match?.callEvidence?.openerCompetitiveForcingRebid?.opponentStoppers
      .find((item) => item.suit === 'S');
    checks++;
    if (stopper?.holding !== 'K72' || stopper.passed !== true ||
        evaluated.userCallMatchingRules.every((rule) =>
          rule.id !== 'opener-rebid-2nt-after-overcall-two-level-new-suit')) {
      failures++;
      console.error('FAIL competitive opener NT stopper evidence is not qualified.');
    }
    const seat = getSeatAtOffset(forcingNtBoard.dealer, ntAuction.length);
    const delivered = getBidExplanationLines({
      title: 'Recorded', call: '2NT',
      status: getBiddingTurnStatus(forcingNtBoard, ntAuction, dontOnSystem),
      result: evaluated, handFacts: getHandFacts(forcingNtBoard.deal[seat]),
      auctionLength: ntAuction.length, previewLines: [], seatLabel: seat,
      recordedUnjudged: false,
    });
    checks++;
    if (! delivered.some((line) =>
        line.includes('[opener-rebid-2nt-after-overcall-two-level-new-suit]'))) {
      failures++;
      console.error('FAIL evaluated competitive stopper explanation not delivered.');
    }
  }
  const auctions: { sequence: string; ruleId: string; rejected?: Call }[] = [
    { sequence: '1H 2S 3H Pass Pass',
      ruleId: 'opener-rebid-after-jump-overcall-nonforcing-pass' },
    { sequence: '1C 2D 2S Pass 3S',
      ruleId: 'opener-rebid-after-jump-overcall-natural-suit', rejected: 'Pass' },
    { sequence: '1H 2S 3S Pass 4H',
      ruleId: 'opener-rebid-after-jump-overcall-major-game', rejected: 'Pass' },
    { sequence: '1H 2S 3C Pass 3NT',
      ruleId: 'opener-rebid-after-jump-overcall-natural-nt', rejected: 'Pass' },
    { sequence: '1S 3H Double Pass 3S',
      ruleId: 'opener-rebid-after-jump-overcall-natural-suit', rejected: 'Pass' },
  ];
  for (const test of auctions) {
    const deal = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === test.sequence);
    checks++;
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing jump-overcall practice ${test.sequence}.`);
      continue;
    }
    const { board: jumpBoard } = makeRuleTestBoard(deal);
    const prefix = deal.practiceAuction.slice(0, 4);
    const call = deal.practiceAuction[4]!;
    const accepted = evaluateUserCall(call, jumpBoard, prefix, dontOnSystem);
    const rule = accepted.userCallMatchingRules.find(({ id }) => id === test.ruleId);
    if (rule === undefined || getOpenerJumpOvercallRebidLines(accepted, rule).length === 0) {
      failures++;
      console.error(`FAIL jump-overcall explanation ${test.sequence}.`);
    }
    if (test.rejected !== undefined) {
      const rejection = evaluateUserCall(test.rejected, jumpBoard, prefix, dontOnSystem);
      checks++;
      if (rejection.userCallMatchingRules.length > 0 ||
          getOpenerJumpOvercallRebidFailureLines(rejection).length === 0) {
        failures++;
        console.error(`FAIL forcing rejection after ${test.sequence}.`);
      }
    }
  }
  // Check the three rejected-call contexts through their actual evaluated evidence.
  // The test also checks delivery without asserting learner-facing English wording.
  const rejectionCases: { sequence: string; attempt: Call; selected: Call;
    kind: 'negativeDouble' | 'supportCuebid' | 'notrumpTwo' }[] = [
    { sequence: '1D 1S Double Pass 3H', attempt: 'Pass', selected: '3H',
      kind: 'negativeDouble' },
    { sequence: '1H 2S 3S Pass 4H', attempt: '3NT', selected: '4H',
      kind: 'supportCuebid' },
    { sequence: '1H 2S 2NT Pass Pass', attempt: '3NT', selected: 'Pass',
      kind: 'notrumpTwo' },
  ];
  for (const scenario of rejectionCases) {
    checks++;
    const deal = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === scenario.sequence);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing competitive opener rejection ${scenario.sequence}.`);
      continue;
    }
    const { board: caseBoard } = makeRuleTestBoard(deal);
    const prefix = deal.practiceAuction.slice(0, -1);
    const rejected = evaluateUserCall(scenario.attempt, caseBoard, prefix, dontOnSystem);
    const selected = getApplicableCandidateCalls(rejected).some((item) =>
      item.call === scenario.selected);
    const seat = getSeatAtOffset(caseBoard.dealer, prefix.length);
    const handFacts = getHandFacts(caseBoard.deal[seat]);
    const jumpEvidence = rejected.ruleDiagnostics.find((entry) =>
      entry.callEvidence?.openerJumpOvercallRebid?.kind === scenario.kind)
      ?.callEvidence?.openerJumpOvercallRebid;
    const evidenceFits = scenario.kind === 'negativeDouble' ? selected :
      jumpEvidence?.selectedCall === scenario.selected &&
      (scenario.kind === 'supportCuebid' ? jumpEvidence.stopped === false :
        jumpEvidence.hcp === 13);
    const reasons = scenario.kind === 'negativeDouble'
      ? getOpenerNegativeDoubleRebidFailureLines(rejected, handFacts)
      : getOpenerJumpOvercallRebidFailureLines(rejected);
    const delivered = getBidExplanationLines({
      title: 'Attempt', call: scenario.attempt,
      status: getBiddingTurnStatus(caseBoard, prefix, dontOnSystem),
      result: rejected, handFacts, auctionLength: prefix.length, previewLines: [],
      seatLabel: seat, recordedUnjudged: false,
    });
    checks++;
    if (rejected.userCallMatchingRules.length !== 0 || !selected || !evidenceFits ||
        reasons.length === 0 || !reasons.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL competitive opener rejection evidence or delivery: ${scenario.sequence}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Opener interference teaching: ${checks} checks.\n`);
  return failures;
}
/// Cross-family rebid edge treatments: protect the new general meanings rather than
/// constructing a large set of one-off practice deals.
function runMixedRebidRegressionTests (): number {
  let failures = 0;
  const supports = (board: ReturnType<typeof makeRuleTestBoard>['board'],
                    auction: Call[], call: Call, ruleId: string,
                    system: BiddingSystem = defaultBiddingSystem) =>
    getApplicableCandidateCalls(evaluateUserCall(call, board, auction, system))
      .some(({ call: candidate, rule }) => candidate === call && rule.id === ruleId);

  // A forcing 1NT over a 5-4-2-2 heart opener needs the general two-card club
  // fallback, not a reverse to spades or a false six-card heart repeat.
  const { board: heartBoard } = makeRuleTestBoard({
    description: 'Third audit: forcing 1NT manufactured two-card club rebid',
    north: { S: 'QJ76', H: 'AK982', D: '43', C: 'J5' },
    south: { S: '83', H: 'Q5', D: 'T92', C: 'AK9748' },
    practiceAuction: ['1H', 'Pass', '1NT', 'Pass'],
  });
  const forcing = { ...defaultBiddingSystem, majorOneNtResponse: 'forcing' as const };
  const nonForcing = { ...defaultBiddingSystem, majorOneNtResponse: 'nonForcing' as const };
  const majorNtAuction: Call[] = ['1H', 'Pass', '1NT', 'Pass'];
  if (! supports(heartBoard, majorNtAuction, '2C',
                 'opener-rebid-minor-fallback-after-major-1nt-forcing', forcing) ||
      supports(heartBoard, majorNtAuction, '2C',
               'opener-rebid-minor-fallback-after-major-1nt-forcing', nonForcing) ||
      getApplicableCandidateCalls(evaluateUserCall('Pass', heartBoard, majorNtAuction, forcing))
        .some(({ call }) => call === 'Pass')) {
    failures++;
    console.error('FAIL third audit: forcing 1NT two-club fallback and agreement isolation.');
  }
  const clubRebidAuction: Call[] = [...majorNtAuction, '2C', 'Pass'];
  const { board: fiveClubBoard } = makeRuleTestBoard({
    description: 'Third audit: five clubs do not guarantee a fit with two-card 2C',
    north: { S: 'QJ76', H: 'AK982', D: '43', C: 'J5' },
    south: { S: '843', H: 'Q5', D: 'T92', C: 'AK974' },
    practiceAuction: clubRebidAuction,
  });
  if (! supports(heartBoard, clubRebidAuction, 'Pass',
                 'responder-rebid-pass-second-suit-after-major-1nt', forcing) ||
      supports(fiveClubBoard, clubRebidAuction, 'Pass',
               'responder-rebid-pass-second-suit-after-major-1nt', forcing)) {
    failures++;
    console.error('FAIL third audit: six versus five clubs after forcing-1NT manufactured 2C.');
  }

  // Strong six-card minor: preserve the forcing obligation and explain judgment;
  // do not expand a 17-18-point invitational jump repeat to cover 21 HCP.
  const strongMinorAuction: Call[] = ['1C', 'Pass', '1H', 'Pass'];
  const { board: strongMinorBoard } = makeRuleTestBoard({
    description: 'Third audit: exceptional strong six-card minor without a descriptive rebid',
    north: { S: '42', H: 'AK', D: 'A76', C: 'AKQJ98' },
    south: { S: 'QJ87', H: 'Q987', D: 'K42', C: 'T5' },
    practiceAuction: strongMinorAuction,
  });
  const strongStatus = getBiddingTurnStatus(strongMinorBoard, strongMinorAuction,
    defaultBiddingSystem);
  if (strongStatus.kind !== 'scopeBoundary' ||
      strongStatus.rule.id !== 'opener-rebid-boundary-exceptional-strong-minor-after-one-level-new-suit' ||
      supports(strongMinorBoard, strongMinorAuction, '3C',
               'opener-rebid-jump-repeat-minor-after-minor-one-level-new-suit')) {
    failures++;
    console.error('FAIL third audit: exceptional strong-minor guidance versus invitational 3C.');
  }

  // Eleven HCP plus one club-length point does not open a balanced convenient
  // minor; a 12-HCP balanced hand and an 11-HCP distributional club hand still do.
  const south = { S: 'K876', H: 'AQ82', D: 'AT6', C: 'Q6' };
  const openingCases = [
    { north: { S: '32', H: 'J95', D: 'Q84', C: 'AKJ87' }, expectsClub: false },
    { north: { S: '32', H: 'J95', D: 'K84', C: 'AKJ87' }, expectsClub: true },
    { north: { S: 'Q3', H: 'J976', D: '2', C: 'AKJ985' }, expectsClub: true },
  ];
  for (const testCase of openingCases) {
    const { board } = makeRuleTestBoard({ description: 'Third audit: marginal club opening',
      north: testCase.north, south, practiceAuction: [] });
    if (supports(board, [], '1C', 'open-convenient-minor') !== testCase.expectsClub) {
      failures++;
      console.error(`FAIL third audit: marginal convenient minor (expected ${testCase.expectsClub}).`);
    }
  }

  // The five-card minor repeat must be a last resort after a one-round force;
  // preserve the ordinary six-card rule and do not promise six on a fallback.
  const minorAuction: Call[] = ['1C', 'Pass', '1S', 'Pass'];
  const { board: awkwardMinorBoard } = makeRuleTestBoard({
    description: 'Third audit: awkward five-card club minimum',
    north: { S: 'KJ2', H: 'KQ76', D: '4', C: 'KJ962' },
    south: { S: 'A9876', H: '43', D: 'QJ2', C: 'T75' },
    practiceAuction: minorAuction,
  });
  const { board: sixMinorBoard } = makeRuleTestBoard({
    description: 'Third audit: ordinary six-card club minimum',
    north: { S: 'KJ2', H: 'KQ7', D: '4', C: 'KJ9628' },
    south: { S: 'A9876', H: '43', D: 'QJ2', C: 'T75' },
    practiceAuction: minorAuction,
  });
  if (! supports(awkwardMinorBoard, minorAuction, '2C',
                 'opener-rebid-five-card-minor-fallback-after-minor-one-level-new-suit') ||
      supports(sixMinorBoard, minorAuction, '2C',
               'opener-rebid-five-card-minor-fallback-after-minor-one-level-new-suit') ||
      ! supports(sixMinorBoard, minorAuction, '2C',
                  'opener-rebid-repeat-minor-after-minor-one-level-new-suit') ||
      supports(awkwardMinorBoard, ['1C', 'Pass', '1H', 'Pass'], '2C',
               'opener-rebid-five-card-minor-fallback-after-minor-one-level-new-suit')) {
    failures++;
    console.error('FAIL third audit: five-card minor fallback displaces a better rebid.');
  }
  const { board: twoClubBoard } = makeRuleTestBoard({
    description: 'Third audit: two clubs do not establish fit with five-card minor repeat',
    north: { S: 'KJ2', H: 'KQ76', D: '4', C: 'KJ962' },
    south: { S: 'A9876', H: '43', D: 'QJ72', C: 'T7' },
    practiceAuction: [...minorAuction, '2C', 'Pass'],
  });
  const repeatedAuction: Call[] = [...minorAuction, '2C', 'Pass'];
  if (! supports(awkwardMinorBoard, repeatedAuction, 'Pass',
                 'responder-rebid-pass-after-minimum-suit-repeat') ||
      supports(twoClubBoard, repeatedAuction, 'Pass',
               'responder-rebid-pass-after-minimum-suit-repeat')) {
    failures++;
    console.error('FAIL third audit: support length after possible five-card minor repeat.');
  }
  console.log(`${failures} ***FAILURES***. Mixed rebid regressions: forcing 1NT, strong minor guidance, ` +
              'marginal openings, and five-card minor repeats.\n');
  return failures;
}

//// Responder rebids and convention continuations

/// Guard against future auction-matching changes leaking the natural 1NT responder-rebid rules
/// into minor responses, suit rebids, or artificial Stayman continuations.
function runResponderRebidContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === 'responder-rebid-after-1nt')
    ?.deals[0];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; shouldOfferPass: boolean }[] = [
    { auction: ['1C', 'Pass', '1H', 'Pass', '1NT', 'Pass'], shouldOfferPass: true },
    { auction: ['1C', 'Pass', '1D', 'Pass', '1NT', 'Pass'], shouldOfferPass: false },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2C', 'Pass'], shouldOfferPass: false },
    { auction: ['1NT', 'Pass', '2C', 'Pass', '2D', 'Pass'], shouldOfferPass: false },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', board, testCase.auction, defaultBiddingSystem));
    const offered = candidates.some(({call, rule}) =>
      call === 'Pass' && rule.id === 'responder-rebid-pass-after-minimum-1nt');
    if (offered !== testCase.shouldOfferPass ||
        (! testCase.shouldOfferPass && candidates.some(({rule}) =>
          rule.id.includes('after-minimum-1nt')))) {
      failures += 1;
      console.error(`FAIL responder rebid context: ${testCase.auction.join(' ')}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder rebid context: ${cases.length} checks.`);
  console.log('  Keeps the natural 1NT-rebid rules out of minor responses,');
  console.log('  opener suit rebids, and artificial Stayman auctions.\n');
  return failures;
}
/// Ensure a student's different call follows the recorded lesson, not a divergent auction,
/// while matching calls need no correction and practice completion waits for the final call.
/// A natural raise must match responder's original one-level major, not merely be a bid at
/// the right level.  In particular, opener's new suit must not look like a raise.
function runResponderMajorRaiseContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id ===
    'responder-rebid-after-major-raise')?.deals[0];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; expected: boolean }[] = [
    { auction: ['1C', 'Pass', '1H', 'Pass', '2H', 'Pass'], expected: true },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2S', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1S', 'Pass', '2H', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1H', 'Pass', '3H', 'Pass'], expected: false },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      'Pass', board, testCase.auction, defaultBiddingSystem));
    const pass = candidates.some(({ call, rule }) => call === 'Pass' &&
      rule.id === 'responder-rebid-pass-after-simple-major-raise');
    if (pass !== testCase.expected) {
      failures += 1;
      console.error(`FAIL responder major raise context: ${testCase.auction.join(' ')}.`);
    }
  }
  // Avoid an automatic game or Pass when responder has enough strength to investigate slam.
  const slamInterestCases: { description: string; auction: Call[]; rejected: Call;
                             north: RuleTestDeal['north']; south: RuleTestDeal['south'] }[] = [
    {
      description: 'Fifteen support points after an invitational spade raise need slam guidance.',
      auction: ['1H', 'Pass', '1S', 'Pass', '3S', 'Pass'], rejected: '4S',
      north: { S: 'AJ84', H: 'QJ875', D: 'KJ', C: 'A3' },
      south: { S: 'KQ62', H: 'AK3', D: 'Q82', C: 'J94' },
    },
    {
      description: 'Thirteen support points after a direct heart game raise must not auto-Pass.',
      auction: ['1D', 'Pass', '1H', 'Pass', '4H', 'Pass'], rejected: 'Pass',
      north: { S: 'AQ3', H: 'AK84', D: 'AJ73', C: 'Q5' },
      south: { S: 'KJ9', H: 'QJ76', D: 'K82', C: 'K93' },
    },
  ];
  for (const testCase of slamInterestCases) {
    const { board: strongBoard } = makeRuleTestBoard({
      description: testCase.description, practiceAuction: testCase.auction,
      north: testCase.north, south: testCase.south,
    });
    const result = evaluateUserCall(testCase.rejected, strongBoard, testCase.auction,
                                    defaultBiddingSystem);
    if (getApplicableCandidateCalls(result).some(({ call }) => call === testCase.rejected) ||
        ! result.applicableRules.some((rule) => rule.kind === 'scopeBoundary')) {
      failures += 1;
      console.error(`FAIL responder major-raise slam guidance: ${testCase.description}`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder major-raise context: ${cases.length} context and ` +
              `${slamInterestCases.length} strong-hand checks.`);
  console.log('  Requires opener to raise responder\'s original major, not a new suit;');
  console.log('  keeps slam-oriented hands out of automatic game or Pass recommendations.\n');
  return failures;
}
/// A minimum repeated opening suit may follow a one-level natural new-suit response,
/// but not 1NT, a two-level forcing response, a new opener suit, or a jump rebid.
/// The original heart/spade example must still retain its ranked invitational alternatives.
function runResponderRepeatedSuitContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id ===
    'responder-rebid-after-repeated-hearts')?.deals[3];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; expected: boolean; heartAlternative?: boolean }[] = [
    { auction: ['1H', 'Pass', '1S', 'Pass', '2H', 'Pass'], expected: true,
      heartAlternative: true },
    { auction: ['1C', 'Pass', '1S', 'Pass', '2C', 'Pass'], expected: true },
    { auction: ['1D', 'Pass', '1S', 'Pass', '2D', 'Pass'], expected: true },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2C', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', '1S', 'Pass', '3H', 'Pass'], expected: false },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2S', 'Pass'], expected: false },
    { auction: ['1S', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2H', 'Double'], expected: false },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const candidates = getApplicableCandidateCalls(evaluateUserCall(
      '3S', board, testCase.auction, defaultBiddingSystem));
    const invitation = candidates.some(({ call, rule }) => call === '3S' &&
      rule.id === 'responder-rebid-three-original-suit-after-minimum-repeat');
    if (invitation !== testCase.expected) {
      failures += 1;
      console.error(`FAIL responder repeated suit context: ${testCase.auction.join(' ')}.`);
    }
    if (testCase.heartAlternative) {
      const spadeIndex = candidates.findIndex(({ call }) => call === '3S');
      const heartIndex = candidates.findIndex(({ call }) => call === '3H');
      if (spadeIndex < 0 || heartIndex < 0 || spadeIndex >= heartIndex) {
        failures += 1;
        console.error('FAIL repeated-heart invitations must retain the heart alternative.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Responder repeated suit: ${cases.length} context checks and one ` +
              `alternative-order check.`);
  console.log('  Shares natural minimum suit repetitions across the one-level new-suit auctions,');
  console.log('  without admitting forcing responses, other rebids, or opponent interference.\n');
  return failures;
}
/// The same economical second-suit treatment must work for more than one printed auction,
/// but never after a reverse, jump, forcing response, suit repetition, or active interference.
function runResponderSecondSuitContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id ===
    'responder-rebid-after-economical-second-suit')?.deals[0];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; expected: boolean }[] = [
    { auction: ['1C', 'Pass', '1H', 'Pass', '1S', 'Pass'], expected: true },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2C', 'Pass'], expected: true },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2D', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2S', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2H', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', '1NT', 'Pass', '2C', 'Pass'], expected: false },
    { auction: ['1H', 'Pass', '2C', 'Pass', '2D', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1H', 'Double', '1S', 'Pass'], expected: true },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const result = evaluateUserCall('Pass', board, testCase.auction, defaultBiddingSystem);
    const recognized = result.applicableRules.some((rule) =>
      rule.id === 'responder-rebid-boundary-after-economical-second-suit');
    const actual = recognized || getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id.startsWith('responder-rebid-economical-'));
    if (actual !== testCase.expected) {
      failures += 1;
      console.error(`FAIL economical second-suit context: ${testCase.auction.join(' ')}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder economical second suit: ${cases.length} context checks.`);
  console.log('  Shares genuine natural economical second suits while excluding reverses,');
  console.log('  jumps, forcing responses, repeated suits, and opponent competition.\n');
  return failures;
}
/// Strong opener second suits must remain separate from ordinary economical actions. A reverse
/// requires a response without promising game; a strong natural jump shift forces game.
function runResponderStrongSecondSuitContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id ===
    'responder-rebid-after-strong-second-suit')?.deals[0];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; expected: 'reverse' | 'jumpShift' | null }[] = [
    { auction: ['1C', 'Pass', '1S', 'Pass', '2H', 'Pass'], expected: 'reverse' },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2S', 'Pass'], expected: 'jumpShift' },
    { auction: ['1H', 'Pass', '1S', 'Pass', '3C', 'Pass'], expected: 'jumpShift' },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2C', 'Pass'], expected: null },
    { auction: ['1C', 'Pass', '1S', 'Pass', '3H', 'Pass'], expected: null },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2H', 'Pass'], expected: null },
    { auction: ['1S', 'Pass', '2C', 'Pass', '2H', 'Pass'], expected: null },
    { auction: ['1H', 'Pass', '1S', 'Pass', '2H', 'Pass'], expected: null },
    { auction: ['1C', 'Pass', '1S', 'Double', '2H', 'Pass'], expected: 'reverse' },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const context = makeRuleEvalContext(board, testCase.auction, defaultBiddingSystem);
    const family = getResponderStrongSecondSuit(context)?.kind ?? null;
    const result = evaluateUserCall('Pass', board, testCase.auction, defaultBiddingSystem);
    const boundaries = result.applicableRules.filter((rule) =>
      rule.id === 'responder-rebid-boundary-after-reverse' ||
      rule.id === 'responder-rebid-sandwich-boundary-reverse' ||
      rule.id === 'responder-rebid-boundary-after-strong-opener-jump-shift');
    const hasConcreteStrongCall = getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id === 'responder-rebid-strong-second-suit-major-game' ||
      rule.id === 'responder-rebid-strong-second-suit-3nt');
    const expectedBoundary = hasConcreteStrongCall ? null :
      testCase.expected === 'reverse' ? (testCase.auction[3] === 'Pass' ?
        'responder-rebid-boundary-after-reverse' : 'responder-rebid-sandwich-boundary-reverse') :
      testCase.expected === 'jumpShift' ?
      'responder-rebid-boundary-after-strong-opener-jump-shift' : null;
    const passOffered = getApplicableCandidateCalls(result).some(({ call }) => call === 'Pass');
    if (family !== testCase.expected || (testCase.expected !== null && passOffered) ||
        (expectedBoundary === null ? boundaries.length !== 0 :
         boundaries.length !== 1 || boundaries[0].id !== expectedBoundary)) {
      failures += 1;
      console.error(`FAIL strong second suit context: ${testCase.auction.join(' ')}` +
                    ` family ${family} expected ${testCase.expected} pass ${passOffered} ` +
                    `boundaries ${boundaries.map((rule) => rule.id).join(',')}.`);
    }
  }
  // With no reliable game choice, retain the force and explain it instead of offering Pass.
  const weakHands: { auction: Call[]; expectedBoundary: string;
                     north: RuleTestDeal['north']; south: RuleTestDeal['south'] }[] = [
    { auction: ['1C', 'Pass', '1S', 'Pass', '2H', 'Pass'],
      expectedBoundary: 'responder-rebid-boundary-after-reverse',
      north: seed.north, south: { S: 'KJ74', H: '85', D: 'Q652', C: '985' } },
    { auction: ['1C', 'Pass', '1H', 'Pass', '2S', 'Pass'],
      expectedBoundary: 'responder-rebid-boundary-after-strong-opener-jump-shift',
      north: { S: 'AKJ7', H: '85', D: 'K9', C: 'AQJ64' },
      south: { S: '8', H: 'KQT76', D: 'Q632', C: '975' } },
  ];
  for (const testCase of weakHands) {
    const { board: weakBoard } = makeRuleTestBoard({
      description: 'Weak forcing-continuation context check', practiceAuction: testCase.auction,
      north: testCase.north, south: testCase.south,
    });
    const result = evaluateUserCall('Pass', weakBoard, testCase.auction, defaultBiddingSystem);
    if (getApplicableCandidateCalls(result).some(({ call }) => call === 'Pass') ||
        ! result.applicableRules.some(({ id }) => id === testCase.expectedBoundary)) {
      failures += 1;
      console.error(`FAIL weak forcing-continuation guidance: ${testCase.auction.join(' ')}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder strong second suit: ` +
              `${cases.length} context and ${weakHands.length} guidance checks.`);
  console.log('  Separates a one-round-forcing reverse from a game-forcing jump shift,');
  console.log('  excludes unrelated auctions, and never invents a Pass after either force.\n');
  return failures;
}
/// Strong 2NT continuations belong only after a natural one-level new-suit response.
/// A different initial response or active interference must not inherit these natural
/// signoffs; exceptional responder strength needs guidance rather than an automatic game.
function runResponderStrongTwoNtContextTests (): number {
  const seed = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id ===
    'responder-rebid-after-strong-2nt')?.deals[1];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; expected: boolean }[] = [
    { auction: ['1C', 'Pass', '1H', 'Pass', '2NT', 'Pass'], expected: true },
    { auction: ['1C', 'Pass', '1D', 'Pass', '2NT', 'Pass'], expected: true },
    { auction: ['1C', 'Pass', '1NT', 'Pass', '2NT', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '2D', 'Pass', '2NT', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1H', 'Pass', '1NT', 'Pass'], expected: false },
    { auction: ['1C', 'Pass', '1H', 'Double', '2NT', 'Pass'], expected: true },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const result = evaluateUserCall('3NT', board, testCase.auction, defaultBiddingSystem);
    const recognized = getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id === 'responder-rebid-3nt-after-strong-2nt');
    if (recognized !== testCase.expected) {
      failures += 1;
      console.error(`FAIL responder strong 2NT context: ${testCase.auction.join(' ')}.`);
    }
  }
  const { board: strongBoard } = makeRuleTestBoard({
    description: 'Exceptional responder strength after opener rebids 2NT',
    practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2NT', 'Pass'],
    north: seed.north,
    south: { S: 'KJ8', H: 'AQJT9', D: 'A72', C: 'K6' },
  });
  const strongAuction: Call[] = ['1C', 'Pass', '1H', 'Pass', '2NT', 'Pass'];
  const result = evaluateUserCall('3H', strongBoard, strongAuction, defaultBiddingSystem);
  const actualCandidates = getApplicableCandidateCalls(result).filter(({ rule }) =>
    rule.id.startsWith('responder-rebid-') && rule.id.endsWith('-strong-2nt'));
  const boundary = result.applicableRules.some(({ id }) =>
    id === 'responder-rebid-boundary-after-strong-2nt');
  if (actualCandidates.length !== 0 || ! boundary) {
    failures += 1;
    console.error('FAIL responder strong 2NT slam-oriented guidance and signoff exclusion.');
  }
  console.log(`${failures} ***FAILURES***. Responder strong 2NT: ${cases.length} context checks ` +
              'and one strong-hand guidance check.');
  console.log('  Distinguishes a natural one-level new-suit response from 1NT or a two-level');
  console.log('  response, excludes interference, and avoids automatic slam-interest signoffs.\n');
  return failures;
}
/// The new major-1NT family must not leak into unrelated responder rebids, and
/// forcing 1NT must not turn a three-card minor fallback into a guaranteed fit.
function runResponderMajorOneNtContextTests (): number {
  const bucket = RULE_TEST_DEAL_BUCKETS.find((item) => item.id === 'responder-rebid-after-major-1nt');
  const seed = bucket?.deals[2];
  const limitSeed = bucket?.deals[6];
  if (seed === undefined || limitSeed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; recognized: boolean }[] = [
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2C', 'Pass'], recognized: true },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2S', 'Pass'], recognized: true },
    { auction: ['1H', 'Pass', '1NT', 'Pass', '2S', 'Pass'], recognized: true },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '3S', 'Pass'], recognized: true },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2NT', 'Pass'], recognized: true },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '3C', 'Pass'], recognized: true },
    { auction: ['1D', 'Pass', '1NT', 'Pass', '2C', 'Pass'], recognized: false },
    { auction: ['1S', 'Pass', '2C', 'Pass', '2D', 'Pass'], recognized: false },
    { auction: ['1S', 'Pass', '1NT', 'Double', '2C', 'Pass'], recognized: true },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const result = evaluateUserCall('Pass', board, testCase.auction, defaultBiddingSystem);
    const concrete = getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id.includes('major-1nt'));
    const boundary = result.applicableRules.some(({ id }) =>
      id === 'responder-rebid-boundary-after-major-1nt-natural' ||
      id === 'responder-rebid-boundary-after-major-1nt-strong-forcing' ||
      id === 'responder-rebid-boundary-after-major-1nt-invitation');
    if ((concrete || boundary) !== testCase.recognized) {
      failures += 1;
      console.error(`FAIL major-1NT responder context: ${testCase.auction.join(' ')}.`);
    }
  }
  const { board: fourClubsBoard } = makeRuleTestBoard({
    description: 'Four clubs do not guarantee fit opposite a manufactured minor',
    practiceAuction: ['1S', 'Pass', '1NT', 'Pass', '2C', 'Pass'],
    north: seed.north,
    south: { S: 'Q2', H: 'J87', D: 'Q985', C: 'K842' },
  });
  const auction: Call[] = ['1S', 'Pass', '1NT', 'Pass', '2C', 'Pass'];
  const forcing = evaluateUserCall('Pass', fourClubsBoard, auction,
    { ...defaultBiddingSystem, majorOneNtResponse: 'forcing' });
  const nonForcing = evaluateUserCall('Pass', fourClubsBoard, auction,
    { ...defaultBiddingSystem, majorOneNtResponse: 'nonForcing' });
  const hasSecondSuitPass = (result: ReturnType<typeof evaluateUserCall>) =>
    getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id === 'responder-rebid-pass-second-suit-after-major-1nt');
  if (hasSecondSuitPass(forcing) || ! hasSecondSuitPass(nonForcing)) {
    failures += 1;
    console.error('FAIL manufactured-minor four-card support distinction.');
  }
  // The same natural preference remains valid under either 1NT agreement, but
  // only a forcing response can make the minor a manufactured fallback.
  const preferenceDeal = bucket?.deals.find((item) =>
    item.practiceAuction.join(' ') === '1S Pass 1NT Pass 2C Pass 2S');
  if (preferenceDeal === undefined) {
    failures++;
    console.error('FAIL missing forcing-1NT preference practice hand.');
  } else {
    const preferenceBoard = makeRuleTestBoard(preferenceDeal).board;
    for (const setting of ['forcing', 'nonForcing'] as const) {
      const choice = evaluateUserCall('2S', preferenceBoard,
        preferenceDeal.practiceAuction.slice(0, 6),
        { ...defaultBiddingSystem, majorOneNtResponse: setting });
      const candidate = getApplicableCandidateCalls(choice).find((item) =>
        item.rule.id === 'responder-rebid-prefer-major-after-major-1nt');
      if (candidate?.callEvidence?.naturalResponderRebid?.forcingOneNt !==
          (setting === 'forcing')) {
        failures++;
        console.error(`FAIL missing ${setting} 1NT responder preference agreement evidence.`);
      }
    }
  }
  const { board: limitBoard } = makeRuleTestBoard(limitSeed);
  for (const majorOneNtResponse of ['forcing', 'nonForcing'] as const) {
    const result = evaluateUserCall('3S', limitBoard, limitSeed.practiceAuction.slice(0, 6),
      { ...defaultBiddingSystem, majorOneNtResponse });
    if (! getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id === 'responder-rebid-delayed-limit-after-major-1nt')) {
      failures += 1;
      console.error(`FAIL delayed three-card limit raise with ${majorOneNtResponse} 1NT.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder after major 1NT: ${cases.length} context ` +
              'checks, one manufactured-minor comparison, and two limit-raise checks.');
  console.log('  Keeps the nonforcing decisions out of reverses and other auction families;');
  console.log('  protects the fallback-minor length promise and both limit-raise routes.\n');
  return failures;
}
/// The minor-1NT rebids must stay out of other response families and forcing auctions.
/// Previously passed responder 1NT is nonforcing even with forcing-1NT configured.
/// Keep opener's stronger rebids after a major-opening 1NT response distinct from
/// economical two-level suit rebids. Use both major suits and both 1NT agreements.
function runResponderMajorOneNtStrongTests (): number {
  const make = (north: { S: string; H: string; D: string; C: string },
                south: { S: string; H: string; D: string; C: string }) =>
    makeRuleTestBoard({ description: 'Major-opening 1NT strong rebid continuation',
      practiceAuction: ['1S', 'Pass', '1NT', 'Pass', '2NT', 'Pass'], north, south }).board;
  const spadeNtOpener = { S: 'AKJ84', H: 'Q65', D: 'AQ3', C: 'K4' }; // 19 balanced HCP
  const spadeJumpOpener = { S: 'AKJ843', H: 'Q65', D: 'K73', C: 'K' }; // 18 with length points
  const lowSpade = { S: 'Q5', H: 'K87', D: 'J864', C: '9732' }; // 6 HCP
  const highSpade = { S: 'Q5', H: 'KJ7', D: 'J864', C: 'Q932' }; // 9 HCP
  const limitSpade = { S: 'Q65', H: 'KJ7', D: 'J864', C: 'A93' }; // 11 HCP, three spades
  const heartJumpOpener = { S: 'Q65', H: 'AKJ843', D: 'K73', C: 'K' };
  const lowHeart = { S: 'K87', H: 'Q5', D: 'J864', C: '9732' };
  const highHeart = { S: 'KJ7', H: 'Q5', D: 'J864', C: 'Q932' };
  const checks: { name: string; board: ReturnType<typeof make>; auction: Call[];
                  include: string; exclude?: string }[] = [
    { name: 'decline 2NT with six', board: make(spadeNtOpener, lowSpade),
      auction: ['1S', 'Pass', '1NT', 'Pass', '2NT', 'Pass'],
      include: 'responder-rebid-pass-after-major-1nt-2nt-invite',
      exclude: 'responder-rebid-3nt-after-major-1nt-2nt-invite' },
    { name: 'accept 2NT with nine', board: make(spadeNtOpener, highSpade),
      auction: ['1S', 'Pass', '1NT', 'Pass', '2NT', 'Pass'],
      include: 'responder-rebid-3nt-after-major-1nt-2nt-invite',
      exclude: 'responder-rebid-pass-after-major-1nt-2nt-invite' },
    { name: 'concealed limit raise after 2NT', board: make(spadeNtOpener, limitSpade),
      auction: ['1S', 'Pass', '1NT', 'Pass', '2NT', 'Pass'],
      include: 'responder-rebid-major-game-after-major-1nt-2nt-invite',
      exclude: 'responder-rebid-3nt-after-major-1nt-2nt-invite' },
    { name: 'decline spade jump', board: make(spadeJumpOpener, lowSpade),
      auction: ['1S', 'Pass', '1NT', 'Pass', '3S', 'Pass'],
      include: 'responder-rebid-pass-after-major-1nt-jump-repeat',
      exclude: 'responder-rebid-major-game-after-major-1nt-jump-repeat' },
    { name: 'accept spade jump', board: make(spadeJumpOpener, highSpade),
      auction: ['1S', 'Pass', '1NT', 'Pass', '3S', 'Pass'],
      include: 'responder-rebid-major-game-after-major-1nt-jump-repeat',
      exclude: 'responder-rebid-pass-after-major-1nt-jump-repeat' },
    { name: 'decline heart jump', board: make(heartJumpOpener, lowHeart),
      auction: ['1H', 'Pass', '1NT', 'Pass', '3H', 'Pass'],
      include: 'responder-rebid-pass-after-major-1nt-jump-repeat',
      exclude: 'responder-rebid-major-game-after-major-1nt-jump-repeat' },
    { name: 'accept heart jump', board: make(heartJumpOpener, highHeart),
      auction: ['1H', 'Pass', '1NT', 'Pass', '3H', 'Pass'],
      include: 'responder-rebid-major-game-after-major-1nt-jump-repeat',
      exclude: 'responder-rebid-pass-after-major-1nt-jump-repeat' },
  ];
  let failures = 0;
  for (const agreement of ['forcing', 'nonForcing'] as const) {
    const system = { ...defaultBiddingSystem, majorOneNtResponse: agreement };
    for (const check of checks) {
      const result = evaluateUserCall('Pass', check.board, check.auction, system);
      const ids = getApplicableCandidateCalls(result).map(({ rule }) => rule.id);
      if (! ids.includes(check.include) || (check.exclude !== undefined && ids.includes(check.exclude))) {
        failures += 1;
        console.error(`FAIL major-1NT ${check.name} (${agreement}): ${ids.join(', ')}.`);
      }
      // The ordinary economical-family boundary should never describe an invitation.
      if (result.applicableRules.some(({ id }) =>
        id === 'responder-rebid-boundary-after-major-1nt-natural')) {
        failures += 1;
        console.error(`FAIL economical major-1NT boundary leaked into ${check.name}.`);
      }
    }
  }
  const reverseBoard = make({ S: 'KQ65', H: 'AKJ84', D: 'A73', C: 'K' },
                            { S: 'A87', H: 'Q5', D: 'J864', C: '9732' });
  for (const finalCall of ['2S', '3C'] as Call[]) {
    const openerBid = finalCall === '2S' ? '1H' : '1S';
    const board = finalCall === '2S' ? reverseBoard : make(spadeNtOpener, lowSpade);
    const auction: Call[] = [openerBid, 'Pass', '1NT', 'Pass', finalCall, 'Pass'];
    const result = evaluateUserCall('Pass', board, auction, defaultBiddingSystem);
    if (! result.applicableRules.some(({ id }) =>
      id === 'responder-rebid-boundary-after-major-1nt-strong-forcing') ||
      getApplicableCandidateCalls(result).some(({ call }) => call === 'Pass')) {
      failures += 1;
      console.error(`FAIL strong major-1NT ${finalCall} must remain forcing with guidance.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Major-1NT strong continuations: ` +
              `${checks.length * 2} agreement cases, two forcing boundaries.`);
  console.log('  Tests 2NT and six-card-major invitations, concealed fit, reverse/jump-shift obligations.\n');
  return failures;
}
function runResponderMinorOneNtAndPassedHandTests (): number {
  let failures = 0;
  const seed = RULE_TEST_DEAL_BUCKETS.find((item) => item.id === 'responder-rebid-after-minor-1nt')
    ?.deals[0];
  if (seed === undefined) return 1;
  const { board } = makeRuleTestBoard(seed);
  const cases: { auction: Call[]; applicable: boolean }[] = [
    { auction: ['1D', 'Pass', '1NT', 'Pass', '2D', 'Pass'], applicable: true },
    { auction: ['1D', 'Pass', '1NT', 'Pass', '2H', 'Pass'], applicable: false },
    { auction: ['1D', 'Pass', '1H', 'Pass', '2D', 'Pass'], applicable: false },
    { auction: ['1S', 'Pass', '1NT', 'Pass', '2S', 'Pass'], applicable: false },
    { auction: ['1D', 'Pass', '1NT', 'Double', '2D', 'Pass'], applicable: true },
  ];
  for (const testCase of cases) {
    const result = evaluateUserCall('Pass', board, testCase.auction, defaultBiddingSystem);
    const active = getApplicableCandidateCalls(result).some(({ rule }) =>
      rule.id === 'responder-rebid-pass-after-minor-1nt-repeat');
    if (active !== testCase.applicable) {
      failures += 1;
      console.error(`FAIL minor-1NT responder context: ${testCase.auction.join(' ')}.`);
    }
  }
  const { board: passedBoard } = makeRuleTestBoard({
    description: 'The responder Passed before partner opened, making 1NT nonforcing',
    dealer: 'N', practiceAuction: ['Pass', 'Pass', '1S', 'Pass', '1NT', 'Pass', 'Pass'],
    north: { S: 'Q2', H: 'J872', D: 'K985', C: 'T84' },
    south: { S: 'AKJ74', H: 'Q63', D: 'Q4', C: 'J63' },
  });
  const forcing = { ...defaultBiddingSystem, majorOneNtResponse: 'forcing' as const };
  const priorResponse = evaluateUserCall('1NT', passedBoard,
    ['Pass', 'Pass', '1S', 'Pass'], forcing);
  const responseRules = getApplicableCandidateCalls(priorResponse).map(({ rule }) => rule.id);
  if (!responseRules.includes('respond-to-major-w/o-support-1nt-passed-hand') ||
      responseRules.includes('respond-to-major-w/o-support-1nt-twooverone')) {
    failures += 1;
    console.error('FAIL previously passed responder still treated as forcing 1NT.');
  }
  const openerRebid = evaluateUserCall('Pass', passedBoard,
    ['Pass', 'Pass', '1S', 'Pass', '1NT', 'Pass'], forcing);
  const openerRules = getApplicableCandidateCalls(openerRebid).map(({ rule }) => rule.id);
  if (!openerRules.includes('opener-rebid-pass-after-major-1nt-passed-hand') ||
      openerRules.includes('opener-rebid-minor-fallback-after-major-1nt-forcing')) {
    failures += 1;
    console.error('FAIL passed-hand 1NT did not allow opener Pass or suppress forced fallback.');
  }
  const seedMajor = RULE_TEST_DEAL_BUCKETS.find((item) =>
    item.id === 'responder-rebid-after-major-1nt')?.deals[2];
  if (seedMajor === undefined) return failures + 1;
  const { board: unpassedBoard } = makeRuleTestBoard(seedMajor);
  const unpassedResponse = getApplicableCandidateCalls(evaluateUserCall('1NT', unpassedBoard,
    ['1S', 'Pass'], forcing));
  if (!unpassedResponse.some(({rule}) => rule.id === 'respond-to-major-w/o-support-1nt-twooverone')) {
    failures += 1;
    console.error('FAIL ordinary unpassed forcing 1NT was lost.');
  }
  console.log(`${failures} ***FAILURES***. Minor-1NT responder and passed-hand: ` +
              `${cases.length} context checks and 3 forcing-1NT checks.`);
  console.log('  Excludes reverse and competitive cases; keeps 1NT forcing only for unpassed');
  console.log('  responder and does not manufacture a minor after the passed-hand response.\n');
  return failures;
}
/// These checks protect the Standard/2-over-1 distinction on an identical printed auction:
/// Standard may stop after opener answers the one-round force, while 2/1 may not.
function runResponderStandardTwoLevelContextTests (): number {
  const bucket = RULE_TEST_DEAL_BUCKETS.find((item) =>
    item.id === 'responder-rebid-after-standard-two-level');
  if (bucket === undefined || bucket.deals.length === 0) return 1;
  const { board } = makeRuleTestBoard(bucket.deals[1]);
  const prefix: Call[] = ['1D', 'Pass', '2C', 'Pass', '3C', 'Pass'];
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const relevant = (system: BiddingSystem, auction: Call[]) =>
    getApplicableCandidateCalls(evaluateUserCall('Pass', board, auction, system))
      .filter(({ rule }) => rule.id.startsWith('responder-rebid-standard-two-level-'));
  let failures = 0;
  if (! relevant(standard, prefix).some(({ call, rule }) =>
    call === 'Pass' && rule.id === 'responder-rebid-standard-two-level-pass-raise')) {
    failures += 1;
    console.error('FAIL Standard one-round force did not permit the natural Pass after a raise.');
  }
  if (relevant(twoOverOne, prefix).length !== 0) {
    failures += 1;
    console.error('FAIL Standard Pass leaked into the 2/1 game-forcing auction.');
  }
  const boundary = (system: BiddingSystem) => {
    const evaluation = evaluateUserCall('Pass', board, prefix, system);
    return evaluation.applicableRules.some((rule) =>
      rule.id === 'responder-rebid-boundary-after-standard-two-level');
  };
  if (!boundary(standard) && relevant(standard, prefix).length === 0) {
    failures += 1;
    console.error('FAIL Standard response neither supplies a bid nor explanatory guidance.');
  }
  if (boundary(twoOverOne)) {
    failures += 1;
    console.error('FAIL Standard explanatory boundary leaked into 2/1.');
  }
  if (relevant(standard, ['1D', 'Pass', '2C', 'Pass', '2H', 'Pass']).length !== 0) {
    failures += 1;
    console.error('FAIL minimum Standard signoff appeared after an opener reverse.');
  }
  // The Standard 2NT continuation permits a balanced 12-count to decline game, while 2/1
  // cannot Pass below game. This is a single constructed hand, not an extra practice deal.
  const seedNt = bucket.deals[3];
  const { board: twelveHcpBoard } = makeRuleTestBoard({
    ...seedNt,
    south: { ...seedNt.south!, C: 'QJ653' }, // South's club nine becomes the jack: 11 -> 12 HCP.
    west: { ...seedNt.west!, C: '97' }, // Return the nine to West to preserve the complete fixed deal.
  });
  const ntPrefix: Call[] = ['1D', 'Pass', '2C', 'Pass', '2NT', 'Pass'];
  const twelveHcp = makeRuleEvalContext(twelveHcpBoard, ntPrefix, defaultBiddingSystem).handFacts.hcp;
  const ntPassCandidates = (system: BiddingSystem) =>
    getApplicableCandidateCalls(evaluateUserCall('Pass', twelveHcpBoard, ntPrefix, system));
  if (twelveHcp !== 12 || ! ntPassCandidates(standard).some(({ call, rule }) =>
    call === 'Pass' && rule.id === 'responder-rebid-standard-two-level-pass-2nt')) {
    failures += 1;
    console.error('FAIL a balanced 12-HCP Standard responder must be able to Pass 2NT.');
  }
  if (ntPassCandidates(twoOverOne).some(({ call }) => call === 'Pass')) {
    failures += 1;
    console.error('FAIL the Standard 12-HCP Pass leaked into 2/1 below game.');
  }
  console.log(`${failures} ***FAILURES***. Standard two-level responder rebids: 7 checks.`);
  console.log('  Protects the one-round-force versus game-force distinction, including 12-HCP Pass.');
  console.log('  Also excludes minimum signoffs immediately after an opener reverse.\n');
  return failures;
}
/// Descriptive 2/1 bids do not limit strength; Standard NT game placement uses the
/// public maximum of opener's selected minimum range instead of hidden partner cards.
function runStrongNaturalResponderContinuationTests (): number {
  let failures = 0;
  let checks = 0;
  const check = (pass: boolean, message: string) => {
    checks++;
    if (!pass) {
      failures++;
      console.error(`FAIL strong natural responder: ${message}.`);
    }
  };
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const alternate = { ...standard, oneNtOpening: '16-18' as const };
  const twoOverOne = { ...standard, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const standardPrefix: Call[] = ['1D', 'Pass', '2C', 'Pass', '2NT', 'Pass'];
  const forcingPrefix: Call[] = ['1D', 'Pass', '2C', 'Pass', '2S', 'Pass'];
  const north = { S: 'J875', H: 'KJ9', D: 'KQJ7', C: 'QJ' };
  const original = { S: 'T63', H: 'AQ7', D: 'AT6', C: 'AK83' };
  const cases = [
    { hcp: 13, south: { ...original, D: 'T63' } },
    { hcp: 16, south: { ...original, S: 'Q63', C: 'A483' } },
    { hcp: 17, south: original },
    { hcp: 18, south: { ...original, S: 'A63', C: 'A483' } },
    { hcp: 19, south: { ...original, S: 'Q63' } },
    { hcp: 21, south: { ...original, S: 'A63' } },
  ];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: 'Strong balanced responder after natural 2C',
      practiceAuction: [...standardPrefix, '3NT'], north, south: test.south });
    check(getHandFacts(board.deal.S).hcp === test.hcp, `fixture ${test.hcp} HCP`);
    for (const system of [standard, alternate]) {
      const max = system.oneNtOpening === '16-18' ? 15 : 14;
      const slam = test.hcp + max >= 33;
      const result = evaluateUserCall('3NT', board, standardPrefix, system);
      const rule = result.userCallMatchingRules.find(({ id }) =>
        id === 'responder-rebid-standard-two-level-game-3nt');
      check((rule !== undefined) === !slam, `Standard ${test.hcp} opposite 12–${max}`);
      check(result.applicableRules.some(({ id }) =>
        id === 'responder-rebid-boundary-standard-two-level-nt-slam') === slam,
        `Standard slam boundary ${test.hcp} opposite 12–${max}`);
      const candidate = result.ruleDiagnostics.flatMap((item) => item.candidates).find((item) =>
        item.rule.id === 'responder-rebid-standard-two-level-game-3nt' && item.call === '3NT');
      const range = candidate?.callEvidence?.naturalResponderRebid?.minimumNtStrength;
      check(range?.openerMin === 12 && range.openerMax === max &&
        range.combinedMin === test.hcp + 12 && range.combinedMax === test.hcp + max &&
        range.slamPossible === slam, `public NT strength evidence ${test.hcp}/${max}`);
      if (rule !== undefined) {
        check(getNaturalResponderRebidLines(result, rule, getHandFacts(board.deal.S)).some((line) =>
          line.includes(`${test.hcp + 12}–${test.hcp + max} HCP`)), 'delivered combined strength');
      }
      if (slam) {
        const entered = evaluateUserCall('4NT', board, standardPrefix, system);
        const lines = getBidExplanationLines({
          title: 'Entered', call: '4NT', status: getBiddingTurnStatus(board, standardPrefix, system),
          result: entered, handFacts: getHandFacts(board.deal.S), auctionLength: standardPrefix.length,
          previewLines: [], seatLabel: 'S', recordedUnjudged: false,
        });
        check(lines.some((line) => line.includes(`${test.hcp + 12}–${test.hcp + max} HCP`)) &&
          lines.some((line) => line.includes('quantitative 4NT')), 'slam judgment guidance');
      }
      const publicMeaning = getCallPublicMeaning('3NT',
        makeAuctionPublicContext(board.dealer, standardPrefix, system), system);
      check(publicMeaning.status === 'known' && publicMeaning.categories.includes('natural') &&
        publicMeaning.categories.includes('signoff'), 'quiet Standard 3NT public meaning');
    }
    const forcing = evaluateUserCall('2NT', board, forcingPrefix, twoOverOne);
    check(forcing.userCallMatchingRules.some(({ id }) =>
      id === 'responder-rebid-two-over-one-forcing-2nt'), `forcing 2NT at ${test.hcp} HCP`);
    const game = evaluateUserCall('3NT', board, forcingPrefix, twoOverOne);
    check(game.userCallMatchingRules.some(({ id }) =>
      id === 'responder-rebid-two-over-one-game-3nt') === (test.hcp <= 16),
      `unchanged 2/1 direct game ceiling at ${test.hcp} HCP`);
    check(!getApplicableCandidateCalls(forcing).some(({ call }) => call === 'Pass'),
      'no below-game Pass');
  }

  // The original deal and physical auction, including North's first Pass.
  const unrotated: Call[] = ['Pass', '1D', 'Pass', '2C', 'Pass', '2S', 'Pass'];
  const { board: originalBoard } = makeRuleTestBoard({
    description: 'Original strong responder deal with North passing first',
    practiceAuction: [...unrotated, '2NT'],
    north: { S: '94', H: 'T543', D: '84', C: 'T9654' },
    east: north, south: { S: 'AKQ2', H: '862', D: '9532', C: '72' }, west: original,
  });
  check(evaluateUserCall('2NT', originalBoard, unrotated, twoOverOne).userCallMatchingRules.some(({ id }) =>
    id === 'responder-rebid-two-over-one-forcing-2nt'), 'unrotated 2/1 original auction');
  const unrotatedStandard: Call[] = ['Pass', '1D', 'Pass', '2C', 'Pass', '2NT', 'Pass'];
  check(evaluateUserCall('3NT', originalBoard, unrotatedStandard, standard).userCallMatchingRules.some(({ id }) =>
    id === 'responder-rebid-standard-two-level-game-3nt'), 'unrotated Standard original auction');
  check(getOutstandingForce('N', [...unrotated, '2NT', 'Pass'], twoOverOne)?.kind === 'gameForce',
    'economical 2NT retains the game force');
  check(getOutstandingForce('N', [...unrotatedStandard, '3NT', 'Pass'], standard) === null,
    'Standard 3NT has no continuing force');

  // A six-card natural repetition keeps the game force even with extras; a five-card
  // holding does not become sufficient simply because responder is strong.
  const longPrefix: Call[] = ['1S', 'Pass', '2C', 'Pass', '2S', 'Pass'];
  const longNorth = { S: 'AKQ986', H: 'K74', D: 'Q5', C: 'T2' };
  const longSouth = { S: '4', H: 'AQ5', D: 'K32', C: 'AKQJ87' };
  for (const south of [longSouth, { ...longSouth, D: 'K326', C: 'AKQJ8' }]) {
    const { board } = makeRuleTestBoard({ description: 'Strong natural club repetition',
      practiceAuction: [...longPrefix, '3C'], north: longNorth, south });
    check(getHandFacts(board.deal.S).hcp === 19, 'strong repeat fixture');
    check(evaluateUserCall('3C', board, longPrefix, twoOverOne).userCallMatchingRules.some(({ id }) =>
      id === 'responder-rebid-two-over-one-repeat-long-suit') === (south.C.length === 6),
      `forcing repeat with ${south.C.length} clubs`);
    check(!evaluateUserCall('3C', board, longPrefix, standard).userCallMatchingRules.some(({ id }) =>
      id === 'responder-rebid-standard-two-level-repeat-response'), 'Standard nonforcing repeat stays limited');
  }
  const slowPrefix: Call[] = ['1S', 'Pass', '2D', 'Pass', '2H', 'Pass'];
  const { board: slow } = makeRuleTestBoard({ description: 'Strong slow major raise',
    practiceAuction: [...slowPrefix, '3S'],
    north: { S: 'KQJ98', H: 'AQ72', D: '62', C: 'K9' },
    south: { S: 'A75', H: '4', D: 'AKQJ5', C: 'AQ85' },
  });
  check(getHandFacts(slow.deal.S).totalPointsWShortage >= 22, 'slow raise fixture has extras');
  check(evaluateUserCall('3S', slow, slowPrefix, twoOverOne).userCallMatchingRules.some(({ id }) =>
    id === 'responder-rebid-two-over-one-slow-major-raise'), 'slow raise still qualifies with 22+ support points');
  check(!evaluateUserCall('4S', slow, slowPrefix, twoOverOne).userCallMatchingRules.some(({ id }) =>
    id === 'responder-rebid-two-over-one-opening-major-game'), 'no widened direct major signoff');
  // Change the hidden opener's holdings without changing the acting hand or auction.
  const { board: otherPartner } = makeRuleTestBoard({ description: 'Hidden opener strength changes',
    practiceAuction: [...standardPrefix, '3NT'],
    north: { ...north, S: '9875' }, south: original });
  const { board: firstPartner } = makeRuleTestBoard({ description: 'Original opener',
    practiceAuction: [...standardPrefix, '3NT'], north, south: original });
  const candidateIds = (board: Board) => getApplicableCandidateCalls(
    evaluateUserCall('3NT', board, standardPrefix, standard)).map(({ call, rule }) => [call, rule.id]);
  check(JSON.stringify(candidateIds(otherPartner)) === JSON.stringify(candidateIds(firstPartner)),
    'hidden opener strength does not affect qualification');
  console.log(`${failures} ***FAILURES***. Strong natural responder continuations: ${checks} checks.\n`);
  return failures;
}

/// 2/1 continuations must retain the game force, but the same natural auction in
/// Standard may have completed a one-round force. The support check also distinguishes
/// three-card heart support from an insufficient three-card minor fit.
function runResponderTwoOverOneContextTests (): number {
  const bucket = RULE_TEST_DEAL_BUCKETS.find((item) =>
    item.id === 'responder-rebid-after-two-over-one');
  if (bucket === undefined || bucket.deals.length < 6) return 1;
  const standard = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
  const twoOverOne = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' as const };
  let failures = 0;
  const selected = (dealIndex: number, call: Call, system: BiddingSystem) => {
    const deal = bucket.deals[dealIndex];
    const { board } = makeRuleTestBoard(deal);
    return getApplicableCandidateCalls(evaluateUserCall(call, board,
      deal.practiceAuction.slice(0, 6), system));
  };
  if (!selected(0, '4S', twoOverOne).some(({ rule, call }) =>
    rule.id === 'responder-rebid-two-over-one-opening-major-game' && call === '4S')) {
    failures += 1;
    console.error('FAIL 2/1 direct major game with two cards opposite six.');
  }
  if (!selected(1, '3S', twoOverOne).some(({ rule, call }) =>
    rule.id === 'responder-rebid-two-over-one-slow-major-raise' && call === '3S')) {
    failures += 1;
    console.error('FAIL 2/1 slower three-card major raise.');
  }
  if (selected(0, '4S', standard).some(({ rule }) =>
      rule.id.startsWith('responder-rebid-two-over-one-')) ||
      selected(1, '3S', standard).some(({ rule }) =>
        rule.id.startsWith('responder-rebid-two-over-one-'))) {
    failures += 1;
    console.error('FAIL 2/1 responder rules leaked into Standard agreement.');
  }
  const { board } = makeRuleTestBoard(bucket.deals[3]);
  const prefix: Call[] = ['1S', 'Pass', '2C', 'Pass', '3C', 'Pass'];
  const forcingResult = evaluateUserCall('Pass', board, prefix, twoOverOne);
  if (getApplicableCandidateCalls(forcingResult).some(({ call }) => call === 'Pass')) {
    failures += 1;
    console.error('FAIL a below-game Pass was recommended in the 2/1 game force.');
  }
  if (!forcingResult.applicableRules.some(({ id }) =>
    id === 'responder-rebid-boundary-after-two-over-one')) {
    failures += 1;
    console.error('FAIL unresolved 2/1 game force had no explanatory boundary.');
  }
  const { board: supportBoard } = makeRuleTestBoard({
    description: 'Five hearts need only three-card support but a minor normally needs four',
    practiceAuction: ['1S', 'Pass', '2H', 'Pass', '3H'],
    north: { S: 'AKJ74', H: 'K83', D: 'QT4', C: 'Q6' },
    south: { S: 'Q5', H: 'AQJ92', D: 'A86', C: 'KJ4' },
  });
  const openerCandidates = (response: Call, candidate: Call, system: BiddingSystem) =>
    getApplicableCandidateCalls(evaluateUserCall(candidate, supportBoard,
      ['1S', 'Pass', response, 'Pass'], system));
  if (!openerCandidates('2H', '3H', standard).some(({ rule }) =>
    rule.id === 'opener-rebid-simple-raise-after-major-standard-two-level-new-suit')) {
    failures += 1;
    console.error('FAIL Standard 1S-2H correctly raising hearts with three-card support.');
  }
  if (!openerCandidates('2H', '3H', twoOverOne).some(({ rule }) =>
    rule.id === 'opener-rebid-simple-raise-after-major-two-over-one-new-suit')) {
    failures += 1;
    console.error('FAIL 2/1 1S-2H correctly raising hearts with three-card support.');
  }
  if (openerCandidates('2C', '3C', standard).some(({ rule }) =>
      rule.id === 'opener-rebid-simple-raise-after-major-standard-two-level-new-suit') ||
      openerCandidates('2C', '3C', twoOverOne).some(({ rule }) =>
        rule.id === 'opener-rebid-simple-raise-after-major-two-over-one-new-suit')) {
    failures += 1;
    console.error('FAIL opener raised a minor with only three-card support.');
  }
  // A game force expires at game. Test the ordinary 3NT, 4M and 5m placements without
  // extending the practice corpus or modeling opener's later decisions.
  const { board: ntGameBoard } = makeRuleTestBoard(bucket.deals[2]);
  const { board: spadeGameBoard } = makeRuleTestBoard(bucket.deals[0]);
  const { board: heartFitGameBoard } = makeRuleTestBoard({
    description: 'Responder accepts opener raising the two-level heart response to game.',
    practiceAuction: ['1S', 'Pass', '2H', 'Pass', '4H', 'Pass'],
    north: { S: 'AKJ74', H: 'K83', D: 'QT4', C: 'Q6' },
    south: { S: 'Q5', H: 'AQJ92', D: 'J86', C: 'K74' },
  });
  const { board: minorGameBoard } = makeRuleTestBoard({
    description: "Responder accepts opener's natural five-club game after 2/1.",
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '5C', 'Pass'],
    north: { S: 'A3', H: 'K84', D: 'AQ86', C: 'K972' },
    south: { S: 'KQ8', H: 'Q76', D: 'K5', C: 'AJT83' },
  });
  const gameCases: { name: string; auction: Call[]; board: typeof board }[] = [
    { name: '3NT game', auction: ['1H', 'Pass', '2C', 'Pass', '3NT', 'Pass'], board: ntGameBoard },
    { name: '4H game in opening suit', auction: ['1H', 'Pass', '2C', 'Pass', '4H', 'Pass'], board: ntGameBoard },
    { name: '4H game in response suit', auction: ['1S', 'Pass', '2H', 'Pass', '4H', 'Pass'], board: heartFitGameBoard },
    { name: '4S game', auction: ['1S', 'Pass', '2C', 'Pass', '4S', 'Pass'], board: spadeGameBoard },
    { name: '5C game', auction: ['1D', 'Pass', '2C', 'Pass', '5C', 'Pass'], board: minorGameBoard },
  ];
  for (const game of gameCases) {
    const accepted = getApplicableCandidateCalls(evaluateUserCall('Pass', game.board,
      game.auction, twoOverOne));
    if (! accepted.some(({ call, rule }) => call === 'Pass' &&
        rule.id === 'responder-rebid-two-over-one-pass-reached-game')) {
      failures += 1;
      console.error(`FAIL 2/1 responder could not accept ${game.name} with Pass.`);
    }
    // Verify the same public game placement before and after the opponent's Pass,
    // then through auction-end feedback. None of these checks depends on responder's hand.
    const dealer = game.board.dealer;
    if (getOutstandingForce(dealer, game.auction.slice(0, 4), twoOverOne)?.kind !== 'gameForce' ||
        getOutstandingForce(dealer, game.auction.slice(0, -1), twoOverOne) !== null ||
        getOutstandingForce(dealer, game.auction, twoOverOne) !== null ||
        getOutstandingForce(dealer, game.auction, twoOverOne, true) !== null ||
        getUnfulfilledForceAtAuctionEnd(dealer, [...game.auction, 'Pass', 'Pass'], twoOverOne) !== null) {
      failures += 1;
      console.error(`FAIL historical 2/1 force disagrees with ${game.name} placement.`);
    }
  }
  for (const lastRebid of ['2NT', '3H', '4S', '4NT'] as Call[]) {
    const auction: Call[] = ['1H', 'Pass', '2C', 'Pass', lastRebid, 'Pass'];
    const candidates = getApplicableCandidateCalls(evaluateUserCall('Pass', ntGameBoard,
      auction, twoOverOne));
    if (candidates.some(({ call }) => call === 'Pass')) {
      failures += 1;
      console.error(`FAIL 2/1 Pass appeared after ${lastRebid}, before an established natural game.`);
    }
    const dealer = ntGameBoard.dealer;
    // The unsupported game-level bids satisfy the game force without creating a Pass rule.
    const expectedForce = lastRebid === '2NT' || lastRebid === '3H' ? 'gameForce' : null;
    if ((getOutstandingForce(dealer, auction.slice(0, -1), twoOverOne)?.kind ?? null) !== expectedForce ||
        (getOutstandingForce(dealer, auction, twoOverOne)?.kind ?? null) !== expectedForce ||
        (getOutstandingForce(dealer, auction, twoOverOne, true)?.kind ?? null) !== expectedForce ||
        (getUnfulfilledForceAtAuctionEnd(dealer, [...auction, 'Pass', 'Pass'], twoOverOne)?.kind ?? null) !==
          expectedForce) {
      failures += 1;
      console.error(`FAIL historical 2/1 force after ${lastRebid}: expected ${expectedForce ?? 'none'}.`);
    }
  }
  const standardGameCandidates = getApplicableCandidateCalls(evaluateUserCall('Pass',
    ntGameBoard, ['1H', 'Pass', '2C', 'Pass', '3NT', 'Pass'], standard));
  if (standardGameCandidates.some(({ rule }) =>
    rule.id === 'responder-rebid-two-over-one-pass-reached-game')) {
    failures += 1;
    console.error('FAIL 2/1 reached-game Pass leaked into Standard.');
  }
  console.log(`${failures} ***FAILURES***. 2/1 responder and opener support: 27 checks.`);
  console.log('  Preserves game forcing below game, allows natural game Pass, and protects agreements.\n');
  return failures;
}
/// After responder's simple major raise, answer opener's natural help-suit or balanced
/// game try.  Check the actual context and alternative bids, not just a recorded practice call.
function runResponderAfterMajorGameTryTests (): number {
  const spadeOpener = { S: 'AQJ85', H: 'K74', D: 'A72', C: 'K8' };
  const heartOpener = { S: 'K74', H: 'AQJ85', D: 'A72', C: 'K8' };
  const cases: {
    name: string; north: typeof spadeOpener; south: typeof spadeOpener;
    auction: Call[]; expected: Call[]; boundary?: boolean;
  }[] = [
    { name: 'Six points decline 3D help-suit try in spades', north: spadeOpener,
      south: { S: 'K63', H: 'Q85', D: 'J64', C: 'T942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'], expected: ['3S'] },
    { name: 'Eight points with diamond king accept the help-suit try', north: spadeOpener,
      south: { S: 'K63', H: 'Q85', D: 'K64', C: 'T942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'], expected: ['4S'] },
    { name: 'Eight points without diamond help decline the help-suit try', north: spadeOpener,
      south: { S: 'K63', H: 'Q85', D: 'J64', C: 'Q942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'], expected: ['3S'] },
    { name: 'Nine support points accept regardless of diamond help', north: spadeOpener,
      south: { S: 'K63', H: 'A85', D: 'Q64', C: 'T942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'], expected: ['4S'] },
    { name: 'Balanced 2NT try admits two decisions at eight points', north: spadeOpener,
      south: { S: 'K63', H: 'Q85', D: 'J64', C: 'Q942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '2NT', 'Pass'], expected: ['3S', '4S'] },
    { name: 'Heart opener help-suit spade try declines at minimum', north: heartOpener,
      south: { S: 'Q85', H: 'K63', D: 'J64', C: 'T942' },
      auction: ['1H', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: ['3H'] },
    { name: 'Heart opener spade try accepts with ace in spades', north: heartOpener,
      south: { S: 'A85', H: 'K63', D: 'J64', C: 'T942' },
      auction: ['1H', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: ['4H'] },
    { name: 'Heart opener spade try declines without help', north: heartOpener,
      south: { S: 'J85', H: 'K63', D: 'Q64', C: 'Q942' },
      auction: ['1H', 'Pass', '2H', 'Pass', '2S', 'Pass'], expected: ['3H'] },
    { name: 'Unusually strong simple raiser receives explanation, not a forced signoff', north: spadeOpener,
      south: { S: 'K63', H: 'A85', D: 'K64', C: 'J942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'], expected: [], boundary: true },
    { name: 'Opener 3S raise is NOT a new-suit game try', north: spadeOpener,
      south: { S: 'K63', H: 'Q85', D: 'J64', C: 'T942' },
      auction: ['1S', 'Pass', '2S', 'Pass', '3S', 'Pass'], expected: [] },
    { name: 'A jump 3S over a heart fit is NOT the cheapest side-suit game try', north: heartOpener,
      south: { S: 'Q85', H: 'K63', D: 'J64', C: 'T942' },
      auction: ['1H', 'Pass', '2H', 'Pass', '3S', 'Pass'], expected: [] },
  ];
  let failures = 0;
  const gameTryIds = [
    'responder-rebid-decline-game-try-after-major-simple-raise',
    'responder-rebid-accept-game-try-after-major-simple-raise',
  ];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name,
      north: test.north, south: test.south, practiceAuction: test.auction });
    const evaluation = evaluateUserCall('Pass', board, test.auction, defaultBiddingSystem);
    const found = getApplicableCandidateCalls(evaluation)
      .filter(({ rule }) => gameTryIds.includes(rule.id)).map(({ call }) => call);
    const boundaryFound = evaluation.applicableRules.some(({ id }) =>
      id === 'responder-rebid-boundary-after-major-simple-raise-game-try');
    if (found.length !== test.expected.length ||
        test.expected.some((call) => ! found.includes(call)) ||
        boundaryFound !== (test.boundary === true)) {
      failures += 1;
      console.error(`FAIL ${test.name}: expected ${test.expected.join(', ') || '-'}, ` +
        `found ${found.join(', ') || '-'}, boundary=${boundaryFound}.`);
    }
    // A supported candidate should be available before input; unusual strength should stop
    // at a scope boundary.  No invented Pass is acceptable after opener's forcing game try.
    if (test.expected.length && getBiddingTurnStatus(board, test.auction, defaultBiddingSystem).kind !== 'supported') {
      failures += 1;
      console.error(`FAIL ${test.name}: correct reply should have supported turn status.`);
    }
    if (test.expected.length && getApplicableCandidateCalls(evaluation)
        .some(({ call }) => call === 'Pass')) {
      failures += 1;
      console.error(`FAIL ${test.name}: Pass must not satisfy a game-try reply rule.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder answers to major game tries: ` +
    `${cases.length} targeted auction/hand checks.\n`);
  return failures;
}
/// Opener's optional splinter shows a fit and forces to game.  Responder must
/// distinguish it from an ordinary jump shift and from responder's *own* earlier
/// splinter.  Check both 1m/1M–1new-suit and 1M–2M auctions, including the minor fit.
function runResponderAfterOpenerSplinterTests (): number {
  const majorAfterHeart = { S: 'AQ52', H: 'AKJ85', D: 'K74', C: '6' };
  const minorOpener = { S: 'A74', H: 'KQ85', D: '6', C: 'AKJ52' };
  const simpleSpadeOpener = { S: 'AQJ85', H: '6', D: 'AK74', C: 'K82' };
  const simpleHeartOpener = { S: '6', H: 'AQJ85', D: 'AK74', C: 'K82' };
  const minorSupportOpener = { S: 'A74', H: '6', D: 'KQ85', C: 'AKJ52' };
  const cases: { name: string; north: { S: string; H: string; D: string; C: string };
    south: { S: string; H: string; D: string; C: string }; auction: Call[];
    expected: Call[]; boundary?: boolean; splinters?: boolean }[] = [
    { name: 'Heart opener splinters clubs for spades, minimum responder bids 4S',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'Q85', C: 'T942' },
      auction: ['1H', 'Pass', '1S', 'Pass', '4C', 'Pass'], expected: ['4S'] },
    { name: 'Heart opener splinters clubs for spades, stronger responder needs slam judgment',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'AQ5', C: 'KQ42' },
      auction: ['1H', 'Pass', '1S', 'Pass', '4C', 'Pass'], expected: [], boundary: true },
    { name: 'Minor opener splinters diamonds for hearts, responder bids 4H',
      north: minorOpener, south: { S: 'K63', H: 'AJ74', D: '985', C: 'T43' },
      auction: ['1C', 'Pass', '1H', 'Pass', '4D', 'Pass'], expected: ['4H'] },
    { name: 'Spade opener splinters hearts after 2S support raise',
      north: simpleSpadeOpener, south: { S: 'K63', H: 'K85', D: 'Q65', C: 'T943' },
      auction: ['1S', 'Pass', '2S', 'Pass', '4H', 'Pass'], expected: ['4S'] },
    { name: 'Heart opener splinters spades after 2H support raise',
      north: simpleHeartOpener, south: { S: 'K85', H: 'K63', D: 'Q65', C: 'T943' },
      auction: ['1H', 'Pass', '2H', 'Pass', '3S', 'Pass'], expected: ['4H'] },
    { name: 'Minor responder fit receives guidance rather than invented notrump game',
      north: minorSupportOpener, south: { S: 'K63', H: '985', D: 'AJ74', C: 'T43' },
      auction: ['1C', 'Pass', '1D', 'Pass', '3H', 'Pass'], expected: [], boundary: true },
    { name: 'Splinters disabled: opener new-suit jump is not treated as a splinter',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'Q85', C: 'T942' },
      auction: ['1H', 'Pass', '1S', 'Pass', '4C', 'Pass'], expected: [], splinters: false },
    { name: 'Natural second suit is not a splinter',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'Q85', C: 'T942' },
      auction: ['1H', 'Pass', '1S', 'Pass', '2C', 'Pass'], expected: [] },
    { name: 'Single jump shift is not a double-jump splinter',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'Q85', C: 'T942' },
      auction: ['1H', 'Pass', '1S', 'Pass', '3C', 'Pass'], expected: [] },
    { name: 'Uncontested game placement does not bleed into competition',
      north: majorAfterHeart, south: { S: 'KJ83', H: '63', D: 'Q85', C: 'T942' },
      auction: ['1H', 'Pass', '1S', '2D', '4C', 'Pass'], expected: [] },
  ];
  let failures = 0;
  const gameId = 'responder-rebid-game-after-opener-splinter';
  const boundaryIds = ['responder-rebid-boundary-after-opener-major-splinter',
    'responder-rebid-boundary-after-opener-minor-splinter'];
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name,
      north: test.north, south: test.south, practiceAuction: test.auction });
    const system = { ...defaultBiddingSystem, splinters: test.splinters ?? true };
    const evaluation = evaluateUserCall('Pass', board, test.auction, system);
    const actual = getApplicableCandidateCalls(evaluation)
      .filter(({ rule }) => rule.id === gameId).map(({ call }) => call);
    const boundary = evaluation.applicableRules.some(({ id }) => boundaryIds.includes(id));
    if (actual.length !== test.expected.length ||
        test.expected.some((call) => ! actual.includes(call)) || boundary !== (test.boundary === true)) {
      failures += 1;
      console.error(`FAIL ${test.name}: expected ${test.expected.join(', ') || '-'}, ` +
        `got ${actual.join(', ') || '-'}, boundary=${boundary}.`);
    }
    // Any qualified response to the splinter must be 4M, never Pass or the short suit.
    const status = getBiddingTurnStatus(board, test.auction, system);
    if ((test.expected.length > 0 && status.kind !== 'supported') ||
        (test.boundary && status.kind !== 'scopeBoundary')) {
      failures += 1;
      console.error(`FAIL ${test.name}: expected supported/scopeBoundary, got ${status.kind}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder after opener splinter: ` +
              `${cases.length} targeted auction/hand checks.\n`);
  return failures;
}
/// Responder's original classic strong jump shift (17+ HCP) is game forcing.
/// Distinguish it from opener's strong second suit, permit Pass only at game,
/// allow a known major game or economical fit confirmation even with additional values,
/// and leave uncertain strain and slam decisions to judgment.
function runResponderAfterStrongJumpShiftTests (): number {
  const clubOpener = { S: 'KT76', H: 'Q42', D: 'AJ5', C: 'K83' };
  const strongHearts = { S: 'AQ5', H: 'AKJ98', D: 'K74', C: 'T6' };
  const heartOpener = { S: 'Q42', H: 'KT764', D: 'AJ5', C: 'K8' };
  const heartRepeatOpener = { S: 'Q42', H: 'KT9764', D: 'AJ', C: 'K8' };
  const strongSpades = { S: 'AKJ98', H: 'AQ5', D: 'K74', C: 'T6' };
  const spadeOpener = { S: 'KT976', H: 'Q42', D: 'AJ5', C: 'K8' };
  const strongSpadeNtOpener = { S: 'KT976', H: 'Q2', D: 'AJ5', C: 'K83' };
  const strongHeartNtResponder = { S: 'AQ', H: 'AKJ98', D: 'K74', C: 'T96' };
  const extraStrongHearts = { S: 'AQ5', H: 'AKQ98', D: 'K74', C: 'J6' };
  const extraStrongClubOpener = { S: 'KJT6', H: 'T42', D: 'AJ5', C: 'K83' };
  const reportedAuction: Call[] = ['1S', 'Pass', '3C', 'Pass', '3H', 'Pass'];
  const reportedNorth = { S: 'AQ976', H: 'KQJ7', D: 'J3', C: '82' };
  const reportedSouth = { S: 'J84', H: 'AT', D: 'AT', C: 'AKQJT7' };
  const cases: { name: string; north: typeof clubOpener; south: typeof clubOpener;
    east?: typeof clubOpener; west?: typeof clubOpener;
    auction: Call[]; expected: Call[]; boundary?: boolean; weak?: boolean;
    fit?: { call: Call; minimum: number; own: number }; hcp?: number }[] = [
    { name: 'Reported five-three opening spade fit after second suit, 19 HCP',
      north: reportedNorth, south: reportedSouth,
      east: { S: 'K', H: '865', D: 'Q98762', C: '543' },
      west: { S: 'T532', H: '9432', D: 'K54', C: '96' },
      auction: reportedAuction, expected: ['3S', '4S'], fit: { call: '4S', minimum: 5, own: 3 }, hcp: 19 },
    { name: 'Eighteen HCP may confirm the opening-major fit economically',
      north: reportedNorth, south: { ...reportedSouth, C: 'AKQT97' },
      auction: reportedAuction, expected: ['3S', '4S'], fit: { call: '4S', minimum: 5, own: 3 }, hcp: 18 },
    { name: 'Sixteen HCP does not qualify for either fit continuation',
      north: reportedNorth, south: { ...reportedSouth, C: 'AKT976' },
      auction: reportedAuction, expected: [], boundary: true, hcp: 16 },
    { name: 'Raise responder hearts: 4H reaches game', north: clubOpener,
      south: strongHearts, auction: ['1C', 'Pass', '2H', 'Pass', '3H', 'Pass'],
      expected: ['4H'] },
    { name: 'Both majors have known fits: both games qualify', north: heartOpener,
      south: strongSpades, auction: ['1H', 'Pass', '2S', 'Pass', '3S', 'Pass'],
      expected: ['4H', '4S'], fit: { call: '4S', minimum: 3, own: 5 } },
    { name: 'Opener repeats six hearts, responder raises 4H with a fit',
      north: heartRepeatOpener, south: { ...strongSpades, H: 'AQ', C: 'T76' },
      auction: ['1H', 'Pass', '2S', 'Pass', '3H', 'Pass'], expected: ['4H'],
      fit: { call: '4H', minimum: 6, own: 2 } },
    { name: 'Opener natural 2NT, balanced responder raises 3NT',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '2H', 'Pass', '2NT', 'Pass'], expected: ['3NT'] },
    { name: 'Opener raises directly to 4H: Pass is now permitted',
      north: spadeOpener, south: strongHearts,
      auction: ['1S', 'Pass', '3H', 'Pass', '4H', 'Pass'], expected: ['Pass'] },
    { name: 'Opener 3NT already reaches game: balanced responder may Pass',
      north: strongSpadeNtOpener, south: strongHeartNtResponder,
      auction: ['1S', 'Pass', '3H', 'Pass', '3NT', 'Pass'], expected: ['Pass'] },
    { name: 'Second-suit rebid without an established fit gets forcing guidance',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '2H', 'Pass', '2S', 'Pass'],
      expected: [], boundary: true },
    { name: 'Nineteen HCP still permits natural game after a major raise',
      north: extraStrongClubOpener, south: extraStrongHearts,
      auction: ['1C', 'Pass', '2H', 'Pass', '3H', 'Pass'],
      expected: ['4H'], hcp: 19 },
    { name: 'Eighteen HCP still permits natural game after a major raise',
      north: extraStrongClubOpener, south: { ...extraStrongHearts, C: 'T6' },
      auction: ['1C', 'Pass', '2H', 'Pass', '3H', 'Pass'],
      expected: ['4H'], hcp: 18 },
    { name: 'Sixteen HCP misses the original strong jump-shift minimum',
      north: clubOpener, south: { ...strongHearts, H: 'AKT98' },
      auction: ['1C', 'Pass', '2H', 'Pass', '3H', 'Pass'],
      expected: [], boundary: true, hcp: 16 },
    { name: 'Four-four second-major fit',
      north: { S: 'KJ76', H: 'Q4', D: 'AJ5', C: 'K843' },
      south: { S: 'AQ52', H: 'AKJ98', D: 'K7', C: 'T6' },
      auction: ['1C', 'Pass', '2H', 'Pass', '2S', 'Pass'],
      expected: ['3S', '4S'], fit: { call: '4S', minimum: 4, own: 4 }, hcp: 17 },
    { name: 'Only seven guaranteed opening-major trumps do not qualify',
      north: reportedNorth, south: { ...reportedSouth, S: 'J8', C: 'AKQJT76' },
      auction: reportedAuction, expected: [], boundary: true },
    { name: 'Opening-major fit takes precedence over balanced NT placement',
      north: heartOpener, south: strongSpades,
      auction: ['1H', 'Pass', '2S', 'Pass', '2NT', 'Pass'],
      expected: ['3H', '4H'], fit: { call: '4H', minimum: 5, own: 3 } },
    { name: 'Opening-major fit survives a minor raise',
      north: { S: 'AK976', H: 'KQ2', D: 'Q8', C: '982' },
      south: { S: 'J84', H: 'AJ3', D: 'AK', C: 'AQJT7' },
      auction: ['1S', 'Pass', '3C', 'Pass', '4C', 'Pass'],
      expected: ['4S'], fit: { call: '4S', minimum: 5, own: 3 } },
    { name: 'Opening-major fit justifies correction from 3NT',
      north: { S: 'AK976', H: 'KQ2', D: 'Q84', C: '92' },
      south: { S: 'J84', H: 'AJ3', D: 'AK', C: 'AQJT7' },
      auction: ['1S', 'Pass', '3C', 'Pass', '3NT', 'Pass'],
      expected: ['4S'], fit: { call: '4S', minimum: 5, own: 3 } },
    { name: 'Six-card response major opposite balanced or semi-balanced opener',
      north: { S: 'KT76', H: 'Q4', D: 'AJ', C: 'K8432' },
      south: { S: 'AQ5', H: 'AKJ987', D: 'K7', C: 'T6' },
      auction: ['1C', 'Pass', '2H', 'Pass', '2NT', 'Pass'],
      expected: ['4H'], fit: { call: '4H', minimum: 2, own: 6 } },
    { name: 'Nineteen HCP balanced responder may place 3NT',
      north: extraStrongClubOpener, south: extraStrongHearts,
      auction: ['1C', 'Pass', '2H', 'Pass', '2NT', 'Pass'],
      expected: ['3NT'], hcp: 19 },
    { name: 'Extra values after opener reached major game require judgment',
      north: { S: 'KJT76', H: 'T42', D: 'AJ5', C: 'K8' }, south: extraStrongHearts,
      auction: ['1S', 'Pass', '3H', 'Pass', '4H', 'Pass'],
      expected: [], boundary: true, hcp: 19 },
    { name: 'Extra values after opener reached NT game require judgment',
      north: { S: 'KJT76', H: 'T2', D: 'AJ5', C: 'K83' },
      south: { S: 'AQ', H: 'AKQ98', D: 'K74', C: 'JT6' },
      auction: ['1S', 'Pass', '3H', 'Pass', '3NT', 'Pass'],
      expected: [], boundary: true, hcp: 19 },
    { name: 'Weak jump-shift agreement excludes strong continuations',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '2H', 'Pass', '3H', 'Pass'],
      expected: [], weak: true },
    { name: 'Ordinary one-level response is not a strong jump shift',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '1H', 'Pass', '2H', 'Pass'], expected: [] },
    { name: 'Opener strong jump shift after 1H response is a different family',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '1H', 'Pass', '2S', 'Pass'], expected: [] },
    { name: 'Double jump is not a classic single strong jump shift',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '3H', 'Pass', '4H', 'Pass'], expected: [] },
    { name: 'Reviewed natural strong-shift raise after interference retains game force',
      north: clubOpener, south: strongHearts,
      auction: ['1C', 'Pass', '2H', 'Double', '3H', 'Pass'], expected: ['4H'] },
    { name: 'Economical confirmed opening-major fit after reviewed sandwich interference',
      north: reportedNorth, south: reportedSouth,
      auction: ['1S', 'Pass', '3C', 'Double', '3H', 'Pass'],
      expected: ['3S', '4S'], fit: { call: '4S', minimum: 5, own: 3 } },
    { name: 'Further advancer interference is outside the reviewed fit continuations',
      north: reportedNorth, south: reportedSouth,
      auction: ['1S', 'Pass', '3C', 'Double', '3H', 'Double'], expected: [] },
    { name: 'Weak jump shift does not permit the game-forcing fit confirmation',
      north: reportedNorth, south: reportedSouth,
      auction: reportedAuction, expected: [], weak: true },
  ];
  const gameId = 'responder-rebid-game-after-strong-responder-jump-shift';
  const fitId = 'responder-rebid-confirm-major-fit-after-strong-responder-jump-shift';
  const boundaryId = 'responder-rebid-boundary-after-strong-responder-jump-shift';
  let failures = 0;
  for (const test of cases) {
    const { board } = makeRuleTestBoard({ description: test.name, north: test.north,
      south: test.south, ...(test.east === undefined ? {} : { east: test.east }),
      ...(test.west === undefined ? {} : { west: test.west }), practiceAuction: test.auction });
    const system = { ...defaultBiddingSystem, jumpShift: test.weak ? 'weak' as const : 'strong' as const };
    const result = evaluateUserCall('Pass', board, test.auction, system);
    const familyCandidates = getApplicableCandidateCalls(result)
      .filter(({ rule }) => rule.id === gameId || rule.id === fitId);
    const actual = familyCandidates.map(({ call }) => call);
    const boundary = result.applicableRules.some(({ id }) => id === boundaryId);
    if (actual.length !== test.expected.length ||
        test.expected.some((call) => !actual.includes(call)) ||
        boundary !== (test.boundary === true)) {
      failures += 1;
      console.error(`FAIL ${test.name}: expected ${test.expected.join(', ') || '-'}, ` +
        `got ${actual.join(', ') || '-'}, boundary ${boundary}.`);
    }
    if (test.hcp !== undefined && getHandFacts(board.deal.S).hcp !== test.hcp) {
      failures++;
      console.error(`FAIL ${test.name}: incorrect fixture HCP.`);
    }
    const expectedFit = test.fit;
    if (expectedFit !== undefined) {
      for (const call of test.expected.filter((call) =>
        call === expectedFit.call || call === `3${expectedFit.call[1]}`)) {
        const fit = familyCandidates.find((candidate) => candidate.call === call)
          ?.callEvidence?.requirements?.find((check) => check.kind === 'guaranteedFit');
        if (fit?.kind !== 'guaranteedFit' || fit.partnerMinimum !== expectedFit.minimum ||
            fit.ownLength !== expectedFit.own || !fit.passed) {
          failures++;
          console.error(`FAIL ${test.name}: incorrect guaranteed-fit evidence for ${call}.`);
        }
      }
    }
    for (const call of test.expected) {
      const meaning = getCallPublicMeaning(call, makeAuctionPublicContext(board.dealer, test.auction, system), system);
      const confirmation = call === '3H' || call === '3S';
      const next = [...test.auction, call];
      const force = getOutstandingForce(board.dealer, next, system);
      if (meaning.status !== 'known' || !meaning.categories.includes('natural') ||
          !meaning.categories.includes(confirmation ? 'gameForcing' : 'signoff') ||
          (confirmation ? meaning.categories.includes('signoff') || force?.kind !== 'gameForce' :
            call !== 'Pass' && force !== null)) {
        failures++;
        console.error(`FAIL ${test.name}: public meaning or outstanding game force for ${call}.`);
      }
      if (confirmation) {
        const reply: Call[] = [...next, 'Pass', `4${call[1]}` as Call];
        if (getBiddingTurnStatus(board, next, system).kind === 'supported' ||
            getNextBiddingRuleStage(board.dealer, [...next, 'Pass'], system) !== null ||
            getUnfulfilledForceAtAuctionEnd(board.dealer, [...next, 'Pass', 'Pass', 'Pass'], system)?.kind !== 'gameForce' ||
            getOutstandingForce(board.dealer, reply, system) !== null ||
            getUnfulfilledForceAtAuctionEnd(board.dealer, [...reply, 'Pass', 'Pass', 'Pass'], system) !== null) {
          failures++;
          console.error(`FAIL ${test.name}: downstream scope or force after ${call}.`);
        }
      }
      if (confirmation || call === '4H' || call === '4S') {
        const entered = evaluateUserCall(call, board, test.auction, system);
        const lines = getBidExplanationLines({ title: 'Responder rebid', call,
          status: getBiddingTurnStatus(board, test.auction, system), result: entered,
          handFacts: getHandFacts(board.deal.S), auctionLength: test.auction.length,
          previewLines: [], seatLabel: 'South', recordedUnjudged: false });
        const economical = `3${call[1]}`;
        if (confirmation ? !lines.some((line) => line.includes('confirms the fit economically') &&
            line.includes('opener must continue')) :
            lines.some((line) => line.includes(`An economical ${economical} would also show the fit`)) !==
              test.expected.includes(economical as Call)) {
          failures++;
          console.error(`FAIL ${test.name}: delivered fit-continuation feedback for ${call}.`);
        }
      }
    }
    if (test.expected.length || test.boundary) {
      const status = getBiddingTurnStatus(board, test.auction, system);
      const expectedKind = test.expected.length ? 'supported' : 'scopeBoundary';
      if (status.kind !== expectedKind) {
        failures += 1;
        console.error(`FAIL ${test.name}: expected ${expectedKind} status, got ${status.kind}.`);
      }
      const passIsAllowed = getApplicableCandidateCalls(result).some(({ call }) => call === 'Pass');
      const reachedGame = ['3NT', '4H', '4S'].includes(test.auction[4]!);
      if (!reachedGame && (passIsAllowed || result.forceViolatedByPass?.kind !== 'gameForce') ||
          reachedGame && result.forceViolatedByPass !== null) {
        failures += 1;
        console.error(`FAIL ${test.name}: incorrect Pass/force status.`);
      }
    }
  }
  // Identical public auction and acting hand must give identical results even if opener's
  // actual spade holding differs from the promise established by the opening bid.
  const reported = makeRuleTestBoard({ description: 'Reported public fit', north: reportedNorth,
    south: reportedSouth, practiceAuction: reportedAuction }).board;
  const changed = makeRuleTestBoard({ description: 'Earlier bidder did not have promised length',
    north: { ...reportedNorth, S: 'AQ97', C: '832' }, south: reportedSouth,
    practiceAuction: reportedAuction }).board;
  const system = { ...defaultBiddingSystem, jumpShift: 'strong' as const };
  const first = evaluateUserCall('4S', reported, reportedAuction, system);
  const second = evaluateUserCall('4S', changed, reportedAuction, system);
  const firstFit = evaluateUserCall('3S', reported, reportedAuction, system);
  const secondFit = evaluateUserCall('3S', changed, reportedAuction, system);
  const insufficient = makeRuleTestBoard({ description: 'Only seven guaranteed spades', north: reportedNorth,
    south: { ...reportedSouth, S: 'J8', C: 'AKQJT76' }, practiceAuction: reportedAuction }).board;
  const rejectedFit = evaluateUserCall('3S', insufficient, reportedAuction, system);
  const rejectionLines = getBidExplanationLines({ title: 'Responder rebid', call: '3S',
    status: getBiddingTurnStatus(insufficient, reportedAuction, system), result: rejectedFit,
    handFacts: getHandFacts(insufficient.deal.S), auctionLength: reportedAuction.length,
    previewLines: [], seatLabel: 'South', recordedUnjudged: false });
  const incorrectStrain = evaluateUserCall('4H', reported, reportedAuction, system);
  const incorrectMeaning = getCallPublicMeaning('4H',
    makeAuctionPublicContext(reported.dealer, reportedAuction, system), system);
  if (JSON.stringify(first) !== JSON.stringify(second) || JSON.stringify(firstFit) !== JSON.stringify(secondFit) ||
      rejectedFit.userCallMatchingRules.length !== 0 ||
      !rejectionLines.some((line) => line.includes('only 7 cards') && line.includes('three-level fit confirmation')) ||
      !evaluateUserCall('3C', reported, reportedAuction.slice(0, 2), system).userCallMatchingRules
        .some(({ id }) => id === 'respond-to-major-w/-strong-jump-shift-classic') ||
      !evaluateUserCall('3H', reported, reportedAuction.slice(0, 4), system).userCallMatchingRules
        .some(({ id }) => id === 'opener-rebid-new-suit-after-strong-jump-shift') ||
      incorrectStrain.userCallMatchingRules.length !== 0 || incorrectMeaning.status !== 'known' ||
      getOutstandingForce(reported.dealer, [...reportedAuction, '4H'], system) !== null ||
      getOutstandingForce(reported.dealer, [...reportedAuction, '3S'], system)?.kind !== 'gameForce' ||
      getUnfulfilledForceAtAuctionEnd(reported.dealer,
        [...reportedAuction, '4S', 'Pass', 'Pass', 'Pass'], system) !== null) {
    failures++;
    console.error('FAIL strong jump-shift fit uses public promises or force/meaning incorrectly.');
  }
  console.log(`${failures} ***FAILURES***. responder after strong jump shift: ` +
              `${cases.length} constructed auction/hand checks.\n`);
  return failures;
}
/// Regression: a nonforcing 3m jump repeat after 1m–1M needs a minimum signoff,
/// a carefully stopped 3NT option, and judgment guidance without leaking into other rebids.
function runResponderAfterMinorJumpRepeatTests (): number {
  const minAuction: Call[] = ['1C', 'Pass', '1H', 'Pass', '3C', 'Pass'];
  const { board: minimumBoard } = makeRuleTestBoard({
    description: 'R4: minimum responder after an invitational club jump repeat',
    practiceAuction: minAuction,
    north: { S: 'AQ2', H: 'Q4', D: 'K2', C: 'AJT852' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
  });
  const minResult = evaluateUserCall('Pass', minimumBoard, minAuction, defaultBiddingSystem);
  const pass = getApplicableCandidateCalls(minResult).some(({ call, rule }) =>
    call === 'Pass' && rule.id === 'responder-rebid-pass-after-minor-jump-repeat');

  const gameAuction: Call[] = ['1D', 'Pass', '1S', 'Pass', '3D', 'Pass'];
  const opener = { S: 'AQ2', H: 'K4', D: 'AQJ965', C: '84' };
  const gameResponder = { S: 'KJ87', H: 'Q83', D: 'K72', C: 'Q93' };
  const { board: gameBoard } = makeRuleTestBoard({
    description: 'R4: balanced 11 HCP responder with both unbid suits stopped',
    practiceAuction: gameAuction, north: opener, south: gameResponder,
  });
  const gameResult = evaluateUserCall('3NT', gameBoard, gameAuction, defaultBiddingSystem);
  const game = getApplicableCandidateCalls(gameResult).some(({ call, rule }) =>
    call === '3NT' && rule.id === 'responder-rebid-3nt-after-minor-jump-repeat');
  const originalResponse = getApplicableCandidateCalls(evaluateUserCall('1S', gameBoard,
    gameAuction.slice(0, 2), defaultBiddingSystem)).some(({ call }) => call === '1S');
  const openerJump = getApplicableCandidateCalls(evaluateUserCall('3D', gameBoard,
    gameAuction.slice(0, 4), defaultBiddingSystem)).some(({ call, rule }) =>
    call === '3D' && rule.id === 'opener-rebid-jump-repeat-minor-after-minor-one-level-new-suit');

  // Removing the heart stopper and reducing strength to 10 HCP means neither
  // the minimum Pass nor the conservative 3NT rule can decide this auction.
  const { board: borderlineBoard } = makeRuleTestBoard({
    description: 'R4: borderline responder with an unprotected outside suit',
    practiceAuction: gameAuction, north: opener,
    south: { S: 'KJ87', H: 'J83', D: 'K72', C: 'Q93' },
  });
  const borderlineResult = evaluateUserCall('3NT', borderlineBoard, gameAuction, defaultBiddingSystem);
  const boundary = borderlineResult.applicableRules.some(({ id }) =>
    id === 'responder-rebid-boundary-after-minor-jump-repeat');
  const noGame = !getApplicableCandidateCalls(borderlineResult).some(({ rule }) =>
    rule.id === 'responder-rebid-3nt-after-minor-jump-repeat');

  // A simple 2m repeat or a strong responder jump shift has a different meaning.
  const unrelatedAuctions: Call[][] = [
    ['1C', 'Pass', '1H', 'Pass', '2C', 'Pass'],
    ['1C', 'Pass', '2H', 'Pass', '3C', 'Pass'],
  ];
  const excluded = unrelatedAuctions.every((auction) => {
    const result = evaluateUserCall('Pass', minimumBoard, auction, defaultBiddingSystem);
    return !result.applicableRules.some(({ id }) => id.includes('after-minor-jump-repeat'));
  });
  const failures = Number(!pass) + Number(!game || !originalResponse || !openerJump) +
    Number(!boundary || !noGame) + Number(!excluded);
  if (!pass) console.error('FAIL R4: minimum Pass missing after 1C-1H-3C.');
  if (!game || !originalResponse || !openerJump)
    console.error('FAIL R4: 3NT or its prerequisite 1S/3D bids do not qualify.');
  if (!boundary || !noGame) console.error('FAIL R4: borderline auction lacks scope guidance or incorrectly recommends 3NT.');
  if (!excluded) console.error('FAIL R4: jump-repeat rules leaked into a different responder auction.');
  console.log(`${failures} ***FAILURES***. Responder after minor jump repeat: four distinct regression conditions.\n`);
  return failures;
}
/// Ensure the 2/1 forcing 2NT treatment does not invent an unbid-suit stopper
/// requirement, while 3NT retains that requirement. These are synthetic what-if
/// hands; no stored practice deal is changed.
function runNaturalResponderRebidTeachingTests (): number {
  let failures = 0;
  let checks = 0;
  const system: BiddingSystem = { ...defaultBiddingSystem,
    twoLevelNewSuitResponse: 'twoOverOne' };
  const board = makeRuleTestBoard({
    description: 'Balanced 2/1 responder with 14 HCP but no heart stopper',
    dealer: 'N', practiceAuction: ['1S', 'Pass', '2C', 'Pass', '2D', 'Pass', '2NT'],
    north: { S: 'AKJ74', H: 'Q64', D: 'QJ93', C: '2' },
    south: { S: '83', H: 'J85', D: 'K65', C: 'AKQJ9' },
  }).board;
  const auction: Call[] = ['1S', 'Pass', '2C', 'Pass', '2D', 'Pass'];
  const invite = evaluateUserCall('2NT', board, auction, system);
  const rule = invite.userCallMatchingRules.find(({ id }) =>
    id === 'responder-rebid-two-over-one-forcing-2nt');
  checks++;
  if (rule === undefined || getNaturalResponderRebidLines(invite, rule,
      getHandFacts(board.deal.S)).length === 0 ||
      getNaturalResponderRebidFailureLines(invite).length > 0) {
    failures++;
    console.error('FAIL 2/1 forcing 2NT should not require an unbid-suit stopper.');
  }
  const threeNt = evaluateUserCall('3NT', board, auction, system);
  const reason = getNaturalResponderRebidFailureLines(threeNt);
  checks++;
  if (threeNt.userCallMatchingRules.some(({ id }) =>
        id === 'responder-rebid-two-over-one-game-3nt') || reason.length === 0) {
    failures++;
    console.error('FAIL 2/1 3NT should still require the missing heart stopper.');
  }
  // A rejected natural NT call after a six-card major repeat must report
  // the evaluated two-card fit and the genuinely qualifying game alternative.
  const knownFitDeal = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals)
    .find((item) => item.practiceAuction.join(' ') ===
      '1S Pass 2C Pass 2S Pass 4S');
  checks++;
  if (knownFitDeal === undefined) {
    failures++;
    console.error('FAIL missing known-major-fit 2/1 rebid example.');
  } else {
    const knownFitBoard = makeRuleTestBoard(knownFitDeal).board;
    const fitAuction: Call[] = knownFitDeal.practiceAuction.slice(0, -1);
    const fitSystem = { ...defaultBiddingSystem, ...knownFitDeal.requiredSystem };
    for (const attempted of ['2NT', '3NT'] as Call[]) {
      const rejected = evaluateUserCall(attempted, knownFitBoard, fitAuction, fitSystem);
      const ruleId = attempted === '2NT' ?
        'responder-rebid-two-over-one-forcing-2nt' :
        'responder-rebid-two-over-one-game-3nt';
      const evidence = rejected.ruleDiagnostics.find((entry) => entry.rule.id === ruleId)
        ?.candidates.find((candidate) => candidate.call === attempted)
        ?.callEvidence?.naturalResponderRebid;
      const supported = getApplicableCandidateCalls(rejected).some((item) =>
        item.call === '4S' && item.rule.id ===
          'responder-rebid-two-over-one-opening-major-game');
      const reason = getNaturalResponderRebidFailureLines(rejected);
      const status = getBiddingTurnStatus(knownFitBoard, fitAuction, fitSystem);
      const lines = getBidExplanationLines({ title: 'Responder rebid', call: attempted,
        status, result: rejected, handFacts: getHandFacts(knownFitBoard.deal.S),
        auctionLength: fitAuction.length, previewLines: [], seatLabel: 'South',
        recordedUnjudged: false,
      });
      checks++;
      if (rejected.userCallMatchingRules.length > 0 || !supported ||
          evidence?.kind !== 'twoOverOne' || evidence.openingSuit !== 'S' ||
          evidence.openingLength !== 2 || evidence.openerRebid !== '2S' ||
          evidence.success || reason.length === 0 ||
          !reason.every((line) => lines.includes(line)) ||
          (attempted === '3NT' && lines.some((line) => line.includes('game force remains')))) {
        failures++;
        console.error(`FAIL rejected ${attempted} after the known 2/1 major fit.`);
      }
    }
  }
  const checkback = makeRuleTestBoard({
    description: 'Five-card heart major after opener rebids natural 1NT',
    dealer: 'N', practiceAuction: ['1D', 'Pass', '1H', 'Pass', '1NT', 'Pass', '2NT'],
    north: { S: 'A94', H: 'Q76', D: 'QJ84', C: 'Q83' },
    south: { S: 'Q73', H: 'KJ984', D: 'K65', C: 'K2' },
  }).board;
  const afterOneNt: Call[] = ['1D', 'Pass', '1H', 'Pass', '1NT', 'Pass'];
  const result = evaluateUserCall('2NT', checkback, afterOneNt, defaultBiddingSystem);
  const natural = result.userCallMatchingRules.find(({ id }) =>
    id === 'responder-rebid-2nt-after-minimum-1nt');
  checks++;
  if (natural === undefined || !getNaturalResponderRebidLines(result, natural,
      getHandFacts(checkback.deal.S)).some((line) => line.includes('New Minor Forcing'))) {
    failures++;
    console.error('FAIL missing explanatory New Minor Forcing alternative after a five-card major.');
  }
  // A Standard club repeat stops after one round, unlike the identical 2/1 auction.
  const standardDeal = makeRuleTestBoard({
    description: 'Standard six-card club repeat', dealer: 'N',
    practiceAuction: ['1D', 'Pass', '2C', 'Pass', '2D', 'Pass', '3C'],
    north: { S: 'A4', H: 'KJ42', D: 'KQJ92', C: '82' },
    south: { S: 'K72', H: 'Q8', D: 'A5', C: 'QJ9653' },
  }).board;
  const standardAuction: Call[] = ['1D', 'Pass', '2C', 'Pass', '2D', 'Pass'];
  const standardResult = evaluateUserCall('3C', standardDeal, standardAuction,
    { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' });
  const standardRule = standardResult.userCallMatchingRules.find(({ id }) =>
    id === 'responder-rebid-standard-two-level-repeat-response');
  checks++;
  if (standardRule === undefined || !getNaturalResponderRebidLines(standardResult, standardRule,
      getHandFacts(standardDeal.deal.S)).some((line) => line.includes('nonforcing'))) {
    failures++;
    console.error('FAIL Standard three-level club repeat should explain its nonforcing meaning.');
  }
  const forcingDeal = makeRuleTestBoard({
    description: '2/1 six-card club repeat', dealer: 'N',
    practiceAuction: ['1S', 'Pass', '2C', 'Pass', '2S', 'Pass', '3C'],
    north: { S: 'AKQ986', H: 'K74', D: 'Q5', C: 'T2' },
    south: { S: '4', H: 'AQ5', D: 'K32', C: 'KQJ987' },
  }).board;
  const forcingAuction: Call[] = ['1S', 'Pass', '2C', 'Pass', '2S', 'Pass'];
  const standardAsTwoOverOne = evaluateUserCall('3C', forcingDeal, forcingAuction, system);
  const twoOverOneRule = standardAsTwoOverOne.userCallMatchingRules.find(({ id }) =>
    id === 'responder-rebid-two-over-one-repeat-long-suit');
  checks++;
  if (twoOverOneRule === undefined || !getNaturalResponderRebidLines(standardAsTwoOverOne,
      twoOverOneRule, getHandFacts(forcingDeal.deal.S)).some((line) =>
        line.includes('game forcing'))) {
    failures++;
    console.error('FAIL 2/1 six-card repeat should retain and explain game force.');
  }
  // A previously passed responder cannot retrospectively establish a 2/1 game force.
  const passedAuction: Call[] = [
    'Pass', 'Pass', 'Pass', '1D', 'Pass', '2C', 'Pass', '2D', 'Pass',
  ];
  const previouslyPassed = makeRuleTestBoard({
    description: 'Responder passed before the opening', dealer: 'E',
    practiceAuction: [...passedAuction, '3C'],
    north: { S: 'A4', H: 'KJ42', D: 'KQJ92', C: '82' },
    south: { S: 'K72', H: 'Q8', D: 'A5', C: 'QJ9653' },
  }).board;
  const passedResult = evaluateUserCall('3C', previouslyPassed, passedAuction, system);
  checks++;
  if (passedResult.userCallMatchingRules.some(({ id }) =>
      id === 'responder-rebid-two-over-one-repeat-long-suit') ||
      passedResult.applicableRules.some(({ id }) => id === 'responder-rebid-boundary-after-two-over-one')) {
    failures++;
    console.error('FAIL a previously passed responder was treated as establishing a 2/1 game force.');
  }
  console.log(`${failures} ***FAILURES***. Natural responder rebid teaching: ${checks} checks.\n`);
  return failures;
}
/// Check moved practice exercises and selected evidence through the production evaluator.
function runConventionalResponderTeachingTests (): number {
  let failures = 0;
  let checks = 0;
  const cases = [
    { bucket: 'responder-rebid-after-nt-conventions', auction: '1NT Pass 2H Pass 2S Pass Pass' },
    { bucket: 'responder-rebid-after-strong-2c-and-jacoby-2nt', auction: '2C Pass 2D Pass 2NT Pass Pass' },
    { bucket: 'responder-rebid-after-strong-2c-and-jacoby-2nt', auction: '1H Pass 2NT Pass 4H Pass Pass' },
    { bucket: 'responder-rebid-after-major-game-try', auction: '1S Pass 2S Pass 2NT Pass 3S' },
    { bucket: 'responder-rebid-after-splinters', auction: '1S Pass 4D Pass 4H Pass 4S' },
    { bucket: 'responder-rebid-after-splinters', auction: '1C Pass 1H Pass 4D Pass 4H' },
  ];
  for (const test of cases) {
    const buckets = RULE_TEST_DEAL_BUCKETS.filter((bucket) =>
      bucket.deals.some((deal) => deal.practiceAuction.join(' ') === test.auction));
    checks++;
    if (buckets.length !== 1 || buckets[0]?.id !== test.bucket) {
      failures++;
      console.error(`FAIL R3 moved practice auction bucket: ${test.auction}, ` +
        `found ${buckets.map((bucket) => bucket.id).join(', ')}.`);
    }
    const deal = buckets[0]?.deals.find((item) =>
      item.practiceAuction.join(' ') === test.auction);
    if (deal === undefined) continue;
    const { board } = makeRuleTestBoard(deal);
    const auction = deal.practiceAuction.slice(0, 6);
    const call = deal.practiceAuction[6]!;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const evaluation = evaluateUserCall(call, board, auction, system);
    const rule = evaluation.userCallMatchingRules.find(({ id }) =>
      deal.expectedResponderRebidCalls?.some((expected) =>
        expected.call === call && expected.ruleIds.includes(id)));
    checks++;
    if (rule === undefined || getConventionalResponderRebidLines(evaluation, rule).length === 0) {
      failures++;
      console.error(`FAIL R3 accepted responder decision lacks teaching evidence: ${test.auction}.`);
    }
  }
  const jacoby = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).find((deal) =>
    deal.practiceAuction.join(' ') === '1S Pass 2NT Pass 3NT Pass 4S');
  if (jacoby !== undefined) {
    const rejection = evaluateUserCall('Pass', makeRuleTestBoard(jacoby).board,
      jacoby.practiceAuction.slice(0, 6),
      { ...defaultBiddingSystem, ...jacoby.requiredSystem });
    checks++;
    if (rejection.userCallMatchingRules.length > 0 ||
        getConventionalResponderRebidFailureLines(rejection).length === 0) {
      failures++;
      console.error('FAIL R3 Jacoby artificial 3NT Pass should receive forcing guidance.');
    }
  }
  // A rejected Pass after a completed convention is explained only when a
  // stronger continuation actually qualified. An ordinary weak transfer Pass remains valid.
  const responderPassCases: { auction: string; shouldQualify: boolean }[] = [
    { auction: '1NT Pass 2C Pass 2H Pass 3H', shouldQualify: false },
    { auction: '1NT Pass 2D Pass 2H Pass 2NT', shouldQualify: false },
    { auction: '1NT Pass 2H Pass 2S Pass Pass', shouldQualify: true },
  ];
  for (const testCase of responderPassCases) {
    const deal = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).find((item) =>
      item.practiceAuction.join(' ') === testCase.auction);
    checks++;
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing responder convention practice ${testCase.auction}.`);
      continue;
    }
    const auction = deal.practiceAuction.slice(0, 6);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const evaluated = evaluateUserCall('Pass', makeRuleTestBoard(deal).board, auction, system);
    const passQualifies = evaluated.userCallMatchingRules.length > 0;
    const feedback = getConventionalResponderRebidFailureLines(evaluated);
    checks++;
    if (passQualifies !== testCase.shouldQualify ||
        (testCase.shouldQualify ? feedback.length > 0 : feedback.length === 0)) {
      failures++;
      console.error(`FAIL unsupported convention Pass teaching for ${testCase.auction}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Conventional responder teaching: ${checks} checks.\n`);
  return failures;
}
/// Verify hand-aware invitation feedback using the same evaluated facts that
/// determine the selected call; no recorded practice deal is added or modified.
function runResponderInvitationExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  const openerNt = { S: 'AKJ84', H: 'Q65', D: 'AQ3', C: 'K4' };
  const openerJump = { S: 'AKJ843', H: 'Q65', D: 'K73', C: 'K' };
  const weak = { S: 'Q5', H: 'K87', D: 'J864', C: '9732' };
  const strong = { S: 'Q5', H: 'KJ7', D: 'J864', C: 'Q932' };
  const concealedRaise = { S: 'Q65', H: 'KJ7', D: 'J864', C: 'A93' };
  const cases: { name: string; north: typeof openerNt; south: typeof weak;
    rebid: Call; call: Call; ruleId: string; applies: boolean }[] = [
    { name: 'decline 2NT with 6 HCP', north: openerNt, south: weak,
      rebid: '2NT', call: 'Pass', ruleId: 'responder-rebid-pass-after-major-1nt-2nt-invite',
      applies: true },
    { name: 'reject 3NT with 6 HCP', north: openerNt, south: weak,
      rebid: '2NT', call: '3NT', ruleId: 'responder-rebid-3nt-after-major-1nt-2nt-invite',
      applies: false },
    { name: 'accept 2NT with 9 HCP', north: openerNt, south: strong,
      rebid: '2NT', call: '3NT', ruleId: 'responder-rebid-3nt-after-major-1nt-2nt-invite',
      applies: true },
    { name: 'reject Pass with 9 HCP', north: openerNt, south: strong,
      rebid: '2NT', call: 'Pass', ruleId: 'responder-rebid-pass-after-major-1nt-2nt-invite',
      applies: false },
    { name: 'three-card limit raise after 2NT', north: openerNt, south: concealedRaise,
      rebid: '2NT', call: '4S', ruleId: 'responder-rebid-major-game-after-major-1nt-2nt-invite',
      applies: true },
    { name: 'reject 4S with two-card support', north: openerNt, south: strong,
      rebid: '2NT', call: '4S', ruleId: 'responder-rebid-major-game-after-major-1nt-2nt-invite',
      applies: false },
    { name: 'decline 3S invitation', north: openerJump, south: weak,
      rebid: '3S', call: 'Pass', ruleId: 'responder-rebid-pass-after-major-1nt-jump-repeat',
      applies: true },
    { name: 'reject 4S after minimum jump invitation', north: openerJump, south: weak,
      rebid: '3S', call: '4S', ruleId: 'responder-rebid-major-game-after-major-1nt-jump-repeat',
      applies: false },
    { name: 'accept 3S invitation', north: openerJump, south: strong,
      rebid: '3S', call: '4S', ruleId: 'responder-rebid-major-game-after-major-1nt-jump-repeat',
      applies: true },
    { name: 'reject Pass after constructive 3S', north: openerJump, south: strong,
      rebid: '3S', call: 'Pass', ruleId: 'responder-rebid-pass-after-major-1nt-jump-repeat',
      applies: false },
  ];
  for (const item of cases) {
    const prefix: Call[] = ['1S', 'Pass', '1NT', 'Pass', item.rebid, 'Pass'];
    const { board } = makeRuleTestBoard({ description: item.name,
      practiceAuction: prefix, north: item.north, south: item.south });
    const result = evaluateUserCall(item.call, board, prefix, defaultBiddingSystem);
    const diag = result.ruleDiagnostics.find(({ rule }) => rule.id === item.ruleId);
    const candidate = diag?.candidates.find(({ call }) => call === item.call);
    const evidence = candidate?.callEvidence?.naturalResponderRebid;
    const requirements = candidate?.callEvidence?.requirements;
    const facts = getHandFacts(board.deal.S);
    const status = getBiddingTurnStatus(board, prefix, defaultBiddingSystem);
    const delivered = getBidExplanationLines({ title: 'Responder rebid', call: item.call,
      status, result, handFacts: facts, auctionLength: prefix.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false });
    checks++;
    if (candidate?.ruleApplies !== item.applies || evidence === undefined ||
        evidence.hcp !== facts.hcp || evidence.openingLength !== facts.lengths.S ||
        evidence.supportPoints !== facts.totalPointsWShortage ||
        requirements === undefined || requirements.length === 0) {
      failures++;
      console.error(`FAIL invitation evidence: ${item.name}.`);
      continue;
    }
    const specialized = item.applies ?
      getNaturalResponderRebidLines(result, diag!.rule, facts) :
      getNaturalResponderRebidFailureLines(result);
    checks++;
    if (specialized.length === 0 || !specialized.every((line) => delivered.includes(line)) ||
        (item.applies && requirements.some((check) => !check.passed)) ||
        (!item.applies && requirements.every((check) => check.passed))) {
      failures++;
      console.error(`FAIL invitation explanation delivery: ${item.name}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Responder invitation evidence: ${checks} checks.\n`);
  return failures;
}

//// Overcaller and takeout Doubler rebids

/// Protect hand-specific natural overcaller-rebid explanations without freezing their prose.
/// Check that the existing recorded cases produce evidence for the matching decision, and
/// that rejected bids and other overcaller families do not borrow the wrong explanation.
function runNaturalSuitOvercallerRebidExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  for (const deal of NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS) {
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, -1);
    const expected = deal.expectedOvercallerRebidCalls?.[0];
    if (expected === undefined) continue;
    const result = evaluateUserCall(expected.call, board, auction, defaultBiddingSystem);
    const matching = result.userCallMatchingRules.find((rule) =>
      expected.ruleIds.includes(rule.id));
    const lines = matching === undefined ? [] : getNaturalSuitOvercallerRebidLines(result, matching);
    const candidate = result.ruleDiagnostics.find(({ rule }) => rule.id === matching?.id)
      ?.candidates.find(({ call }) => call === expected.call);
    checks += 1;
    if (lines.length !== 1 || candidate?.callEvidence?.naturalSuitOvercallerRebid === undefined ||
        getNaturalSuitOvercallerRebidFailureLines(result).length !== 0) {
      failures += 1;
      console.error(`FAIL natural overcaller-rebid explanation: ${deal.description}`);
    }
  }
  const minimum = NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS[0];
  if (minimum !== undefined) {
    const board = makeRuleTestBoard(minimum).board;
    const auction = minimum.practiceAuction.slice(0, -1);
    const weakGame = evaluateUserCall('4S', board, auction, defaultBiddingSystem);
    const failureLines = getNaturalSuitOvercallerRebidFailureLines(weakGame);
    checks += 1;
    if (failureLines.length !== 1 ||
        getNaturalSuitOvercallerRebidFailureLines(
          evaluateUserCall('Pass', board, auction, defaultBiddingSystem)).length !== 0) {
      failures += 1;
      console.error('FAIL natural overcaller-rebid game-strength rejection evidence.');
    }
  }
  const forcing = NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS.find((deal) =>
    deal.expectedOvercallerRebidCalls?.[0]?.ruleIds.includes('overcaller-rebid-new-suit-support'));
  if (forcing !== undefined) {
    const board = makeRuleTestBoard(forcing).board;
    const auction = forcing.practiceAuction.slice(0, -1);
    const repeat = evaluateUserCall('2S', board, auction, defaultBiddingSystem);
    const negative = getNaturalSuitOvercallerRebidFailureLines(repeat);
    checks += 1;
    if (negative.length !== 1) {
      failures += 1;
      console.error('FAIL natural overcaller-rebid six-card repeat rejection evidence.');
    }
  }
  // What-if auctions on existing complete boards cover additional qualifying branches,
  // without modifying any saved practice hand or its recorded auction.
  const fifteen = makeRuleTestBoard(NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS[10]).board;
  const sixteenSixSpades = makeRuleTestBoard(NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS[1]).board;
  const otherPaths: { board: typeof fifteen; auction: Call[]; call: Call; ruleId: string }[] = [
    { board: fifteen, auction: ['1D', '1S', 'Pass', '2S', 'Pass'], call: '3S',
      ruleId: 'overcaller-rebid-suit-raise-invite' },
    { board: fifteen, auction: ['1D', '1S', 'Pass', '2D', 'Pass'], call: '3S',
      ruleId: 'overcaller-rebid-cuebid-invite' },
    { board: sixteenSixSpades, auction: ['1D', '1S', 'Pass', '2D', 'Pass'], call: '4S',
      ruleId: 'overcaller-rebid-cuebid-game' },
    { board: fifteen, auction: ['1D', '1S', 'Pass', '1NT', 'Pass'], call: '2NT',
      ruleId: 'overcaller-rebid-nt-invite' },
  ];
  const syntheticNorth = { S: 'K72', H: 'A43', D: 'AQJ74', C: '83' };
  const syntheticSouth = { S: 'T95', H: 'JT986', D: '632', C: 'T2' };
  const rebidAuction: Call[] = ['1D', '1S', 'Pass', '2H', 'Pass'];
  const notrumpHand = makeRuleTestBoard({
    description: 'What-if natural overcaller notrump rebid', dealer: 'N',
    practiceAuction: [...rebidAuction, '2NT'], north: syntheticNorth, south: syntheticSouth,
    east: { S: 'AQJ86', H: 'K7', D: 'K85', C: 'Q74' },
  }).board;
  const secondSuitHand = makeRuleTestBoard({
    description: 'What-if natural overcaller second suit', dealer: 'N',
    practiceAuction: [...rebidAuction, '3C'], north: syntheticNorth, south: syntheticSouth,
    east: { S: 'AQJ86', H: 'K7', D: '8', C: 'KQJ96' },
  }).board;
  otherPaths.push(
    { board: notrumpHand, auction: rebidAuction, call: '2NT',
      ruleId: 'overcaller-rebid-new-suit-nt' },
    { board: secondSuitHand, auction: rebidAuction, call: '3C',
      ruleId: 'overcaller-rebid-new-suit-second' },
  );
  for (const item of otherPaths) {
    const result = evaluateUserCall(item.call, item.board, item.auction, defaultBiddingSystem);
    const matching = result.userCallMatchingRules.find((rule) => rule.id === item.ruleId);
    checks += 1;
    if (matching === undefined || getNaturalSuitOvercallerRebidLines(result, matching).length !== 1) {
      failures += 1;
      console.error(`FAIL natural overcaller-rebid what-if explanation: ${item.ruleId}.`);
    }
  }
  const unrelated = makeRuleTestBoard(NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS[0]);
  const firstOvercall = evaluateUserCall('1S', unrelated.board, ['1D'], defaultBiddingSystem);
  checks += 1;
  if (getNaturalSuitOvercallerRebidFailureLines(firstOvercall).length !== 0 ||
      firstOvercall.userCallMatchingRules.some((rule) =>
        getNaturalSuitOvercallerRebidLines(firstOvercall, rule).length !== 0)) {
    failures += 1;
    console.error('FAIL natural overcaller-rebid explanations leaked to initial overcall.');
  }
  console.log(`${failures} ***FAILURES***. Natural suit overcaller-rebid explanations: ${checks} checks.\n`);
  return failures;
}
/// Verify the actual maximum-raise distinction without freezing any explanation wording.
function runTakeoutDoublerRebidExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  const invitations = TAKEOUT_DOUBLER_REBID_TEST_DEALS.filter((deal) =>
    deal.expectedOvercallerRebidCalls?.some(({ call, ruleIds }) =>
      call === '3S' && ruleIds.includes('overcaller-rebid-takeout-maximum-raise')));
  for (const deal of invitations) {
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, -1);
    const accepted = evaluateUserCall('3S', board, auction, defaultBiddingSystem);
    const match = accepted.userCallMatchingRules.find(({ id }) =>
      id === 'overcaller-rebid-takeout-maximum-raise');
    const positive = match === undefined ? [] : getTakeoutDoublerRebidLines(accepted, match);
    const evidence = accepted.ruleDiagnostics.find(({ rule }) => rule.id === match?.id)
      ?.candidates.find(({ call }) => call === '3S')?.callEvidence?.takeoutDoublerRebid;
    checks++;
    if (match === undefined || evidence === undefined || evidence.support < 4 ||
        evidence.supportPoints < 19 || positive.length === 0 ||
        getTakeoutDoublerRebidFailureLines(accepted).length !== 0) {
      failures++;
      console.error(`FAIL takeout-Doubler strong invitation: ${deal.description}`);
    }
    const prematureGame = evaluateUserCall('4S', board, auction, defaultBiddingSystem);
    const negative = getTakeoutDoublerRebidFailureLines(prematureGame);
    checks++;
    if (prematureGame.userCallMatchingRules.length !== 0 || negative.length === 0) {
      failures++;
      console.error(`FAIL takeout-Doubler premature game should not qualify: ${deal.description}`);
    }
  }
  if (invitations.length < 2) {
    failures++;
    console.error('FAIL missing ordinary and strong takeout-Doubler invitation practice deals.');
  }
  console.log(`${failures} ***FAILURES***. Takeout-Doubler rebid teaching: ${checks} checks.\n`);
  return failures;
}
/// Validate overcaller-rebid teaching from real evaluated evidence, not English wording.
function runOvercallerRebidEvidenceTests (): number {
  let failures = 0;
  let checks = 0;
  const strongAuctions = [
    '1H Double Pass 2D Pass 2S',
    '1H Double Pass 1S Pass 1NT',
    '2S Double Pass 3C Pass 3H',
  ];
  for (const name of strongAuctions) {
    checks++;
    const weakTwo = name.startsWith('2');
    const deals = weakTwo ? WEAK_TWO_REBID_TEST_DEALS : TAKEOUT_DOUBLER_REBID_TEST_DEALS;
    const deal = deals.find((item) => item.practiceAuction.join(' ') === name);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing strong-Double hand: ${name}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, -1);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const attempted = evaluateUserCall('Pass', board, auction, system);
    const options = getApplicableCandidateCalls(attempted).filter((item) =>
      item.call !== 'Pass' && (weakTwo ?
        item.callEvidence?.weakTwoDefenseRebid?.strong === true :
        item.callEvidence?.takeoutDoublerRebid?.strong === true));
    const reasons = weakTwo ? getWeakTwoDefenseRebidFailureLines(attempted) :
      getTakeoutDoublerRebidFailureLines(attempted);
    const delivered = getBidExplanationLines({
      title: 'East bids Pass', call: 'Pass', result: attempted,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal.E), auctionLength: auction.length,
      previewLines: [], seatLabel: 'East', recordedUnjudged: false,
    });
    if (attempted.userCallMatchingRules.length > 0 || options.length === 0 ||
        reasons.length === 0 || !reasons.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL strong-Double Pass teaching: ${name}.`);
    }
  }
  checks++;
  const ordinary = WEAK_TWO_REBID_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '2H Double Pass 2S Pass Pass');
  if (ordinary === undefined) {
    failures++;
    console.error('FAIL missing ordinary weak-two Double example.');
  } else {
    const result = evaluateUserCall('Pass', makeRuleTestBoard(ordinary).board,
      ordinary.practiceAuction.slice(0, -1), defaultBiddingSystem);
    if (!result.userCallMatchingRules.some((item) =>
        item.id === 'overcaller-rebid-weak-two-double-minimum-pass')) {
      failures++;
      console.error('FAIL ordinary Doubler minimum Pass was lost.');
    }
  }
  for (const name of ['1D 1S Pass 2D Pass 2S', '1D 1S Pass 2H Pass 3H']) {
    checks++;
    const deal = NATURAL_SUIT_OVERCALL_REBID_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === name);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing forced overcaller example: ${name}.`);
      continue;
    }
    const result = evaluateUserCall('Pass', makeRuleTestBoard(deal).board,
      deal.practiceAuction.slice(0, -1), defaultBiddingSystem);
    if (getOvercallerForcingAdvancePassFailureLines(result).length === 0 ||
        getNaturalSuitOvercallerRebidFailureLines(result).length > 0) {
      failures++;
      console.error(`FAIL forcing-Pass explanations overlap: ${name}.`);
    }
  }
  const stayman = [...NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
    ...WEAK_TWO_2NT_CONTINUATION_TEST_DEALS].filter((deal) =>
      deal.expectedOvercallerRebidCalls?.some((item) => item.ruleIds.some((id) =>
        id === 'overcaller-rebid-1nt-stayman' ||
        id === 'overcaller-rebid-weak-two-2nt-stayman')));
  for (const deal of stayman) {
    checks++;
    const board = makeRuleTestBoard(deal).board;
    const recorded = deal.expectedOvercallerRebidCalls?.find((item) =>
      item.ruleIds.some((id) => id.endsWith('-stayman')));
    if (recorded === undefined) continue;
    const auction = deal.practiceAuction.slice(0, -1);
    const result = evaluateUserCall(recorded.call, board, auction,
      { ...defaultBiddingSystem, ...deal.requiredSystem });
    const rule = result.userCallMatchingRules.find((item) =>
      recorded.ruleIds.includes(item.id));
    const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === rule?.id);
    const facts = diagnostic?.callEvidence?.overcallerStaymanReply ??
      diagnostic?.candidates.find((item) => item.call === recorded.call)
        ?.callEvidence?.overcallerStaymanReply;
    const explained = rule === undefined ? [] : getOvercallerStaymanRebidLines(result, rule);
    const delivered = rule === undefined ? [] : getMatchedCallExplanationLines(result, rule,
      getHandFacts(board.deal.E), auction.length);
    const hand = getHandFacts(board.deal.E);
    if (rule === undefined || facts?.selectedReply !== recorded.call ||
        facts.heartsLength !== hand.lengths.H || facts.spadesLength !== hand.lengths.S ||
        explained.length === 0 || !explained.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL Stayman reply evidence and delivery: ${deal.description}.`);
    }
  }
  if (stayman.length < 3) {
    failures++;
    console.error('FAIL insufficient Stayman practice coverage.');
  }
  console.log(`${failures} ***FAILURES***. Overcaller rebid evidence: ${checks} checks.\n`);
  return failures;
}
/// Verify the selected competitive overcaller rebids and their explanations,
/// including the up-the-line response to a responsive Double and five-card cuebid game.
function runContestedSuitOvercallerRebidExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  for (const deal of CONTESTED_OVERCALL_REBID_TEST_DEALS) {
    const expected = deal.expectedOvercallerRebidCalls?.[0];
    if (expected === undefined || !expected.ruleIds[0]?.startsWith('overcaller-rebid-contested-suit-')) {
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const result = evaluateUserCall(expected.call, board,
      deal.practiceAuction.slice(0, -1), defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find(({ id }) => expected.ruleIds.includes(id));
    const evidence = result.ruleDiagnostics.find(({ rule: item }) => item.id === rule?.id)
      ?.candidates.find(({ call }) => call === expected.call)?.callEvidence
      ?.contestedSuitOvercallerRebid;
    checks++;
    if (rule === undefined || evidence === undefined ||
        getContestedSuitOvercallerRebidLines(result, rule).length === 0 ||
        getContestedSuitOvercallerRebidFailureLines(result).length !== 0) {
      failures++;
      console.error(`FAIL contested overcaller rebid explanation: ${deal.description}`);
    }
  }
  // Synthetic what-if boards fix the relevant three hands and fill the fourth.
  // Do not corrupt any saved four-hand practice deal to test the equal-suit decision.
  const responsive = makeRuleTestBoard({
    description: 'Equal four-card minors after responsive Double', dealer: 'N',
    practiceAuction: ['1H', '1S', '2H', 'Double', 'Pass', '3C'],
    east: { S: 'AQJ86', H: '', D: 'K765', C: 'AT93' },
    north: { S: 'K72', H: 'AKT96', D: 'Q32', C: '54' },
    south: { S: 'T95', H: 'QJ875', D: 'AJ8', C: 'QJ' },
  }).board;
  const afterResponsive: Call[] = ['1H', '1S', '2H', 'Double', 'Pass'];
  const clubs = evaluateUserCall('3C', responsive, afterResponsive, defaultBiddingSystem);
  const diamonds = evaluateUserCall('3D', responsive, afterResponsive, defaultBiddingSystem);
  const clubsRule = clubs.userCallMatchingRules.find(({ id }) =>
    id === 'overcaller-rebid-contested-suit-responsive-suit');
  checks += 2;
  if (clubsRule === undefined ||
      getContestedSuitOvercallerRebidLines(clubs, clubsRule).length === 0) {
    failures++;
    console.error('FAIL responsive Double should permit 3C first with both four-card minors.');
  }
  if (diamonds.userCallMatchingRules.some(({ id }) =>
        id === 'overcaller-rebid-contested-suit-responsive-suit') ||
      getContestedSuitOvercallerRebidFailureLines(diamonds).length === 0) {
    failures++;
    console.error('FAIL responsive Double should prefer 3C over 3D with equal four-card minors.');
  }
  const strongFive = makeRuleTestBoard({
    description: 'Strong five-card spade overcall opposite support cuebid', dealer: 'N',
    practiceAuction: ['1D', '1S', '2D', '3D', 'Pass', '4S'],
    east: { S: 'AKQJ9', H: 'A76', D: '8', C: 'K964' },
    north: { S: 'T72', H: 'Q53', D: 'AKQJ7', C: '82' },
    south: { S: '864', H: 'KJ82', D: 'T965', C: 'A5' },
  }).board;
  const auctions: Call[][] = [
    ['1D', '1S', 'Pass', '2D', 'Pass'],
    ['1D', '1S', '2D', '3D', 'Pass'],
  ];
  const gameRules = ['overcaller-rebid-cuebid-game', 'overcaller-rebid-contested-suit-cue-game'];
  for (const [index, auction] of auctions.entries()) {
    const result = evaluateUserCall('4S', strongFive, auction, defaultBiddingSystem);
    const rule = result.userCallMatchingRules.find(({ id }) => id === gameRules[index]);
    checks++;
    if (rule === undefined || (index === 0 ?
      getNaturalSuitOvercallerRebidLines(result, rule) :
      getContestedSuitOvercallerRebidLines(result, rule)).length === 0) {
      failures++;
      console.error(`FAIL five-card strong cuebid major game: ${gameRules[index]}`);
    }
  }
  const weakFive = makeRuleTestBoard({
    description: 'Five-card suit without enough strength for game after support cuebid',
    dealer: 'N', practiceAuction: ['1D', '1S', '2D', '3D', 'Pass', '4S'],
    east: { S: 'AQJ86', H: '762', D: '8', C: 'K964' },
    north: { S: 'T72', H: 'Q53', D: 'AKQJ7', C: '82' },
    south: { S: 'K43', H: 'AJT8', D: 'T965', C: 'A5' },
  }).board;
  const weakGame = evaluateUserCall('4S', weakFive, auctions[1]!, defaultBiddingSystem);
  checks++;
  if (weakGame.userCallMatchingRules.some(({ id }) => id === gameRules[1]) ||
      getContestedSuitOvercallerRebidFailureLines(weakGame).length === 0) {
    failures++;
    console.error('FAIL competitive support cuebid game must still meet the HCP threshold.');
  }
  console.log(`${failures} ***FAILURES***. Competitive overcaller rebid teaching: ${checks} checks.\n`);
  return failures;
}
/// Verify the revised 1NT-overcaller Pass and weak-two five-card major game
/// alongside selected existing practice-deal rebid explanation families.
function runOneNtAndWeakTwoRebidExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  for (const deal of [...NATURAL_1NT_OVERCALL_REBID_TEST_DEALS, ...WEAK_TWO_REBID_TEST_DEALS]) {
    const expected = deal.expectedOvercallerRebidCalls?.[0];
    if (expected === undefined) continue;
    const board = makeRuleTestBoard(deal).board;
    const result = evaluateUserCall(expected.call, board,
      deal.practiceAuction.slice(0, -1),
      { ...defaultBiddingSystem, ...deal.requiredSystem });
    const rule = result.userCallMatchingRules.find(({ id }) => expected.ruleIds.includes(id));
    const conventional = expected.ruleIds.some((id) =>
      id.includes('stayman') || id.includes('jacoby') || id.includes('texas') ||
      id.includes('natural-signoff'));
    const lines = rule === undefined ? [] :
      [...getOneNtOvercallerRebidLines(result, rule), ...getWeakTwoDefenseRebidLines(result, rule)];
    checks++;
    if (rule === undefined || (!conventional && lines.length === 0)) {
      failures++;
      console.error(`FAIL 1NT/weak-two rebid explanation: ${deal.description}`);
    }
  }
  const strongNt = makeRuleTestBoard({
    description: '18-HCP 1NT overcaller may Pass when responder interferes and advancer Passes',
    dealer: 'N', practiceAuction: ['1D', '1NT', '2H', 'Pass', 'Pass', 'Pass'],
    east: { S: 'AKJ6', H: 'K8', D: 'K65', C: 'AT76' },
    north: { S: 'Q72', H: 'AQJ76', D: 'AQJ94', C: '' },
    south: { S: 'T985', H: 'T954', D: 'T32', C: 'QJ' },
  }).board;
  const competition: Call[] = ['1D', '1NT', '2H', 'Pass', 'Pass'];
  for (const system of [defaultBiddingSystem,
    { ...defaultBiddingSystem, oneNtOpening: '16-18' as const }]) {
    const result = evaluateUserCall('Pass', strongNt, competition, system);
    const rule = result.userCallMatchingRules.find(({ id }) =>
      id === 'overcaller-rebid-interfered-1nt-pass');
    checks++;
    if (rule === undefined || getOneNtOvercallerRebidLines(result, rule).length === 0) {
      failures++;
      console.error('FAIL maximum 1NT overcaller should Pass noninviting competition.');
    }
  }
  const knownHands = {
    north: { S: '852', H: '73', D: 'KQJ987', C: 'T4' },
    south: { S: 'T963', H: 'T854', D: 'T65', C: 'J8' },
  };
  const afterCue: Call[] = ['2D', '2H', 'Pass', '3D', 'Pass'];
  const strong = makeRuleTestBoard({
    description: '16-HCP good five-card major after strong weak-two support cuebid',
    dealer: 'N', practiceAuction: [...afterCue, '4H'],
    ...knownHands,
    east: { S: 'A4', H: 'AKQJ9', D: '32', C: 'Q976' },
  }).board;
  const accepted = evaluateUserCall('4H', strong, afterCue, defaultBiddingSystem);
  const game = accepted.userCallMatchingRules.find(({ id }) =>
    id === 'overcaller-rebid-weak-two-suit-cue-game');
  checks++;
  if (game === undefined || getWeakTwoDefenseRebidLines(accepted, game).length === 0) {
    failures++;
    console.error('FAIL strong five-card major should accept cuebid with 4H.');
  }
  const weaker = makeRuleTestBoard({
    description: '14-HCP five-card major does not accept weak-two support cuebid at game',
    dealer: 'N', practiceAuction: [...afterCue, '4H'],
    north: { S: '852', H: '73', D: 'KQJ987', C: 'Q4' },
    south: knownHands.south,
    east: { S: 'A4', H: 'AKQJ9', D: '32', C: 'T976' },
  }).board;
  const rejected = evaluateUserCall('4H', weaker, afterCue, defaultBiddingSystem);
  checks++;
  if (rejected.userCallMatchingRules.some(({ id }) =>
        id === 'overcaller-rebid-weak-two-suit-cue-game') ||
      getWeakTwoDefenseRebidFailureLines(rejected).length === 0) {
    failures++;
    console.error('FAIL minimum five-card weak-two overcall must not bid game.');
  }
  console.log(`${failures} ***FAILURES***. 1NT and weak-two rebid explanations: ${checks} checks.\n`);
  return failures;
}

/// Rejected weak-two defensive rebids use the exact qualification thresholds;
/// even when no selected continuation qualifies, partner's force remains in place.
function runWeakTwoDefenseRebidRejectionEvidenceTests (): number {
  let checks = 0;
  let failures = 0;
  const scenarios: { description: string; call: Call; ruleId: string;
    rejection: 'strength' | 'support' | 'length'; minimum: number }[] = [
    { description: 'Ordinary two-level natural weak-two overcaller Passes',
      call: '4H', ruleId: 'overcaller-rebid-weak-two-suit-raise-game',
      rejection: 'strength', minimum: 16 },
    { description: 'Natural new-suit advance is forcing',
      call: '3NT', ruleId: 'overcaller-rebid-weak-two-suit-new-nt',
      rejection: 'strength', minimum: 15 },
    { description: 'Strong 19-HCP weak-two takeout Doubler',
      call: '3NT', ruleId: 'overcaller-rebid-weak-two-double-strong-nt',
      rejection: 'strength', minimum: 21 },
  ];
  for (const scenario of scenarios) {
    checks++;
    const deal = WEAK_TWO_REBID_TEST_DEALS.find((item) =>
      item.description.startsWith(scenario.description));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing weak-two rejection hand: ${scenario.description}`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, -1);
    const result = evaluateUserCall(scenario.call, board, auction, defaultBiddingSystem);
    const evidence = result.ruleDiagnostics.find((item) => item.rule.id === scenario.ruleId)
      ?.candidates.find((candidate) => candidate.call === scenario.call)
      ?.callEvidence?.weakTwoDefenseRebid;
    const minimum = scenario.rejection === 'strength' ? evidence?.minHcp :
      scenario.rejection === 'support' ? evidence?.minSupport : evidence?.minOwnLength;
    const reasons = getWeakTwoDefenseRebidFailureLines(result);
    const seat = getSeatAtOffset(board.dealer, auction.length);
    const lines = getBidExplanationLines({
      title: 'Attempt', call: scenario.call,
      status: getBiddingTurnStatus(board, auction, defaultBiddingSystem),
      result, handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    checks++;
    if (result.userCallMatchingRules.length > 0 ||
        evidence?.rejection !== scenario.rejection || minimum !== scenario.minimum ||
        reasons.length === 0 || !reasons.every((reason) => lines.includes(reason))) {
      failures++;
      console.error(`FAIL weak-two rejection evidence/delivery: ${scenario.ruleId}`);
    }
  }
  // Exchange one East spade honor for a West club so partner's forcing 2S
  // has no three-card fit, six-card heart repeat, or qualifying notrump rebid.
  const source = WEAK_TWO_REBID_TEST_DEALS.find((item) =>
    item.description.startsWith('Natural new-suit advance is forcing'));
  checks++;
  if (source === undefined) {
    failures++;
    console.error('FAIL missing weak-two forcing-new-suit hand.');
  } else {
    const board = makeRuleTestBoard({ ...source,
      east: { S: 'A6', H: 'AKT96', D: '4', C: 'J8763' },
      west: { S: 'KQJ973', H: 'QJ2', D: 'A65', C: '5' },
    }).board;
    const auction: Call[] = ['2D', '2H', 'Pass', '2S', 'Pass'];
    for (const rejected of [
      { call: '3S' as Call, rule: 'overcaller-rebid-weak-two-suit-new-support',
        rejection: 'support', minimum: 3 },
      { call: '3H' as Call, rule: 'overcaller-rebid-weak-two-suit-new-repeat',
        rejection: 'length', minimum: 6 },
      { call: 'Pass' as Call, rule: 'overcaller-rebid-weak-two-suit-forcing-boundary',
        rejection: null, minimum: null },
    ]) {
      const result = evaluateUserCall(rejected.call, board, auction, defaultBiddingSystem);
      const evidence = result.ruleDiagnostics.find((item) => item.rule.id === rejected.rule)
        ?.candidates.find((item) => item.call === rejected.call)
        ?.callEvidence?.weakTwoDefenseRebid;
      const minimum = rejected.rejection === 'support' ? evidence?.minSupport :
        rejected.rejection === 'length' ? evidence?.minOwnLength : null;
      const status = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
      const reasons = getWeakTwoDefenseRebidFailureLines(result);
      const seat = getSeatAtOffset(board.dealer, auction.length);
      const lines = getBidExplanationLines({
        title: 'Attempt', call: rejected.call, status, result,
        handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
        previewLines: [], seatLabel: seat, recordedUnjudged: false,
      });
      checks++;
      if (result.userCallMatchingRules.length > 0 ||
          getApplicableCandidateCalls(result).length > 0 || reasons.length === 0 ||
          !reasons.every((line) => lines.includes(line)) ||
          (rejected.rejection === null
            ? !result.applicableRules.some((item) => item.id === rejected.rule)
            : evidence?.rejection !== rejected.rejection || minimum !== rejected.minimum)) {
        failures++;
        console.error(`FAIL weak-two forcing boundary/rejection: ${rejected.call}`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Weak-two rebid rejection evidence: ${checks} checks.\n`);
  return failures;
}

//// Explanation delivery and rejection evidence

/// The explanation assembler must display the actual helper-generated reasons,
/// not merely make those helpers available to an independent unit test. Tests
/// compare current output and structured bidding evidence, never fixed English.
function runBidExplanationDeliveryTests (): number {
  let failures = 0;
  let checks = 0;
  const system = dontOnSystem;
  const board = makeRuleTestBoard({
    description: 'DONT two-major stopper explanation reaches the student',
    practiceAuction: ['1NT', '2H', '3C', 'Pass', '3NT'],
    north: { S: 'T74', H: 'AK4', D: 'AQ7', C: 'K983' },
    south: { S: 'Q85', H: 'T72', D: 'K8', C: 'AQJ74' },
  }).board;
  const auction: Call[] = ['1NT', '2H', '3C', 'Pass'];
  const rejected = evaluateUserCall('3NT', board, auction, system);
  const failedRule = rejected.ruleDiagnostics.find((item) =>
    item.rule.id === 'opener-rebid-3nt-after-1nt-interference-natural-suit');
  const evidence = failedRule?.candidates.find((candidate) =>
    candidate.call === '3NT')?.callEvidence?.openerOneNtInterference;
  const generated = getOpenerOneNtInterferenceFailureLines(rejected);
  const delivered = getBidExplanationLines({
    title: 'Opener rebid', call: '3NT',
    status: getBiddingTurnStatus(board, auction, system), result: rejected,
    handFacts: getHandFacts(board.deal.N), auctionLength: auction.length,
    previewLines: [], seatLabel: 'North', recordedUnjudged: false,
  });
  checks++;
  if (evidence?.missingStoppers.includes('S') !== true || generated.length === 0 ||
      !generated.every((line) => delivered.includes(line))) {
    failures++;
    console.error('FAIL missing-stopper feedback was absent from assembled explanation.');
  }
  const game = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1NT 2H 3C Pass 3NT');
  checks++;
  if (game === undefined) {
    failures++;
    console.error('FAIL no qualifying DONT game deal for feedback delivery.');
  } else {
    const gameBoard = makeRuleTestBoard(game).board;
    const gameAuction = game.practiceAuction.slice(0, 4);
    const accepted = evaluateUserCall('3NT', gameBoard, gameAuction, system);
    const qualified = accepted.userCallMatchingRules.find((rule) =>
      rule.id === 'opener-rebid-3nt-after-1nt-interference-natural-suit');
    const support = qualified === undefined ? [] :
      getOpenerOneNtInterferenceLines(accepted, qualified);
    const output = getBidExplanationLines({
      title: 'Opener rebid', call: '3NT',
      status: getBiddingTurnStatus(gameBoard, gameAuction, system), result: accepted,
      handFacts: getHandFacts(gameBoard.deal.N), auctionLength: gameAuction.length,
      previewLines: [], seatLabel: 'North', recordedUnjudged: false,
    });
    if (qualified === undefined || support.length === 0 ||
        !support.every((line) => output.includes(line))) {
      failures++;
      console.error('FAIL accepted-hand teaching was absent from assembled explanation.');
    }
  }
  const forcing = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1C 2D 2S Pass 3S');
  checks++;
  if (forcing === undefined) {
    failures++;
    console.error('FAIL no forcing jump-overcall deal for feedback delivery.');
  } else {
    const forcingBoard = makeRuleTestBoard(forcing).board;
    const forcingAuction = forcing.practiceAuction.slice(0, 4);
    const declined = evaluateUserCall('Pass', forcingBoard, forcingAuction, system);
    const specific = getOpenerJumpOvercallRebidFailureLines(declined);
    const output = getBidExplanationLines({
      title: 'Opener rebid', call: 'Pass',
      status: getBiddingTurnStatus(forcingBoard, forcingAuction, system),
      result: declined, handFacts: getHandFacts(forcingBoard.deal.N),
      auctionLength: forcingAuction.length, previewLines: [],
      seatLabel: 'North', recordedUnjudged: false,
    });
    if (specific.length === 0 || !specific.every((line) => output.includes(line))) {
      failures++;
      console.error('FAIL forcing-Pass feedback was absent from assembled explanation.');
    }
  }
  // An unjudged call still produces a neutral transcript without invoking
  // hand-specific reasons or treating Pass as an evaluator-supported choice.
  const unjudged = getBidExplanationLines({
    title: 'Unjudged turn', call: 'Pass', status: { kind: 'noModeledStage' },
    result: null, handFacts: getHandFacts(board.deal.N),
    auctionLength: auction.length, previewLines: [], seatLabel: 'North',
    recordedUnjudged: false,
  });
  checks++;
  if (unjudged.length === 0 || unjudged[0] !== 'Unjudged turn') {
    failures++;
    console.error('FAIL genuinely unjudged call did not produce neutral feedback.');
  }
  console.log(`${failures} ***FAILURES***. Explanation delivery: ${checks} checks.\n`);
  return failures;
}
/// A practice substitution must not repeat evidence for an already explained call and rule,
/// or shared guidance for an already explained rule. Other evidence remains available.
function runRecordedCallFeedbackTests (): number {
  let failures = 0;
  let checks = 0;
  const deal = RESPONSE_AFTER_1NT_OPENING_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '1NT Pass 2D' &&
    item.description.includes('five cards in each major'));
  if (deal === undefined) {
    console.error('FAIL recorded-call feedback: missing two-transfer practice deal.');
    return 1;
  }
  const board = makeRuleTestBoard(deal).board;
  const auction = deal.practiceAuction.slice(0, 2);
  const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
  const status = getBiddingTurnStatus(board, auction, system);
  const handFacts = getHandFacts(board.deal.S);
  const attempted = evaluateUserCall('2C', board, auction, system);
  const recorded = evaluateUserCall('2D', board, auction, system);
  const candidates = getApplicableCandidateCalls(attempted);
  const recordedRule = recorded.userCallMatchingRules.find((rule) =>
    rule.id === 'respond-to-1nt-w/-transfer-to-hearts');
  const highestRank = Math.max(...candidates.map((candidate) =>
    candidate.rule.priority?.rank ?? 0));
  checks++;
  if (status.kind !== 'supported' || candidates.length < 2 ||
      recordedRule === undefined ||
      !candidates.some((candidate) => candidate.rule.id === recordedRule.id) ||
      attempted.userCallMatchingRules.length > 0) {
    failures++;
    console.error('FAIL recorded-call feedback: two-transfer qualification.');
  } else {
    const rejectedLines = getBidExplanationLines({
      title: 'Rejected response', call: '2C', status, result: attempted,
      handFacts, auctionLength: auction.length, previewLines: [],
      seatLabel: 'South', recordedUnjudged: false,
    });
    const correctionLines = getRecordedCallExplanationLines(attempted, recorded,
      status, handFacts, auction.length);
    const ruleLines = getRuleExplanationLines(recordedRule, handFacts, auction.length);
    // Diagnostic ID placement differs when a hand-specific line already names the rule.
    // Compare the generated teaching lines rather than their optional ID suffix.
    const withoutRuleId = (line: string): string =>
      line.replace(` [${recordedRule.id}]`, '');
    const teachingLines = ruleLines.map(withoutRuleId);
    const includesTeaching = (lines: string[], line: string): boolean =>
      lines.some((item) => withoutRuleId(item) === line);
    const fullMatchedLines = getMatchedCallExplanationLines(recorded, recordedRule,
      handFacts, auction.length);
    const handEvidence = fullMatchedLines.slice(0, -ruleLines.length);
    checks++;
    const recordedRuleWasCompared = candidates.some((candidate) =>
      candidate.rule.id === recordedRule.id && candidate.call === '2D' &&
      (candidate.rule.priority?.rank ?? 0) === highestRank);
    if ((recordedRuleWasCompared &&
         teachingLines.some((line) => !includesTeaching(rejectedLines, line))) ||
        (recordedRuleWasCompared
          ? correctionLines.some((line) => teachingLines.includes(withoutRuleId(line)))
          : teachingLines.some((line) => !includesTeaching(correctionLines, line))) ||
        handEvidence.length === 0 ||
        (recordedRuleWasCompared
          ? handEvidence.some((line) => !rejectedLines.includes(line) || correctionLines.includes(line))
          : handEvidence.some((line) => !correctionLines.includes(line))) ||
        getApplicableCandidateCalls(recorded).length !== candidates.length) {
      failures++;
      console.error('FAIL recorded-call feedback: duplicate rule guidance or missing recorded-call evidence.');
    }
    const anotherSupported = evaluateUserCall('2H', board, auction, system);
    const anotherCorrection = getRecordedCallExplanationLines(anotherSupported,
      recorded, status, handFacts, auction.length);
    checks++;
    if (anotherSupported.userCallMatchingRules.length === 0 ||
        teachingLines.some((line) => !includesTeaching(anotherCorrection, line))) {
      failures++;
      console.error('FAIL recorded-call feedback: distinct rules lost recorded-call teaching.');
    }
    const newDealLines = getBidExplanationLines({
      title: 'New Deal response', call: '2D', status, result: recorded,
      handFacts, auctionLength: auction.length, previewLines: [],
      seatLabel: 'South', recordedUnjudged: false,
    });
    checks++;
    if (teachingLines.some((line) => !includesTeaching(newDealLines, line))) {
      failures++;
      console.error('FAIL recorded-call feedback: shared rule guidance missing outside practice correction.');
    }
  }
  // A single rule can qualify two calls with different suit evidence. Both are compared,
  // but practice substitution for a different call retains only its own evidence.
  const twoSuits = OPENER_REBID_AFTER_INTERFERENCE_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '1D 1S Double 2S 3D' && item.east?.S === 'KQJ52');
  if (twoSuits === undefined) {
    failures++;
    console.error('FAIL recorded-call feedback: missing two-suit overcall deal.');
  } else {
    const { board } = makeRuleTestBoard(twoSuits);
    const auction: Call[] = ['1D'];
    const system = { ...defaultBiddingSystem, ...twoSuits.requiredSystem };
    const status = getBiddingTurnStatus(board, auction, system);
    const facts = getHandFacts(board.deal.E);
    const pass = evaluateUserCall('Pass', board, auction, system);
    const hearts = evaluateUserCall('1H', board, auction, system);
    const spades = evaluateUserCall('1S', board, auction, system);
    const rule = spades.userCallMatchingRules.find((item) => item.id === 'overcall-simple-suit-at-one-level');
    checks++;
    if (rule === undefined || !hearts.userCallMatchingRules.some((item) => item.id === rule.id) ||
        pass.userCallMatchingRules.length !== 0 || status.kind !== 'supported') {
      failures++;
      console.error('FAIL recorded-call feedback: expected two supported calls under one rule.');
    } else {
      const before = JSON.stringify(pass);
      const compared = getBidExplanationLines({ title: 'Rejected overcall', call: 'Pass', status,
        result: pass, handFacts: facts, auctionLength: auction.length,
        previewLines: [], seatLabel: 'East', recordedUnjudged: false });
      const heartEvidence = getNaturalOvercallSupportLine(hearts, rule);
      const spadeEvidence = getNaturalOvercallSupportLine(spades, rule);
      const general = getRuleExplanationLines(rule, facts, auction.length)
        .filter((line) => line !== '').map((line) => line.replace(` [${rule.id}]`, ''));
      const normalized = compared.map((line) => line.replace(` [${rule.id}]`, ''));
      const correctionAfterPass = getRecordedCallExplanationLines(pass, spades, status, facts, auction.length);
      const correctionAfterHearts = getRecordedCallExplanationLines(hearts, spades, status, facts, auction.length);
      checks++;
      if (JSON.stringify(pass) !== before || heartEvidence === null || spadeEvidence === null ||
          heartEvidence === spadeEvidence || !compared.includes(heartEvidence) || !compared.includes(spadeEvidence) ||
          general.some((line) => normalized.filter((item) => item === line).length !== 1) ||
          correctionAfterPass.includes(spadeEvidence) || !correctionAfterHearts.includes(spadeEvidence) ||
          general.some((line) => correctionAfterHearts.some((item) => item.replace(` [${rule.id}]`, '') === line))) {
        failures++;
        console.error('FAIL recorded-call feedback: comparison evidence, shared guidance or substitution delivery.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Recorded-call feedback: ${checks} checks.\n`);
  return failures;
}
/// A less-preferred bid is still legitimate; the explanation should acknowledge
/// the higher-priority *qualifying* choice. Use generated lines, not English snapshots.
function runPositiveAlternativeDeliveryTests (): number {
  let checks = 0;
  let failures = 0;
  const deals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  const tests: { name: string; auction: string; system: Partial<BiddingSystem>;
    chosen: Call; preferred: Call; ruleId: string; seat: 'S' | 'W';
    explain: (result: ReturnType<typeof evaluateUserCall>, rule: BidRule) => string[] }[] = [
    { name: 'minor weak jump shift', auction: '1C Pass 2H',
      system: { jumpShift: 'weak' }, chosen: '1H', preferred: '2H', seat: 'S',
      ruleId: 'respond-to-minor-w/-new-suit-one-level-priority',
      explain: getMinorResponseSupportLines },
    { name: 'minor strong jump shift', auction: '1C Pass 2H',
      system: { jumpShift: 'strong' }, chosen: '1H', preferred: '2H', seat: 'S',
      ruleId: 'respond-to-minor-w/-new-suit-one-level-priority',
      explain: getMinorResponseSupportLines },
    { name: 'major weak jump shift', auction: '1H Pass 2S',
      system: { jumpShift: 'weak' }, chosen: '1S', preferred: '2S', seat: 'S',
      ruleId: 'respond-to-major-w/o-support-new-suit-one-level',
      explain: getMajorNoSupportLines },
    { name: 'preemptive versus simple overcall raise', auction: '1D 1S Pass 3S',
      system: {}, chosen: '2S', preferred: '3S', seat: 'W',
      ruleId: 'advance-one-level-suit-overcall-simple-raise',
      explain: getNaturalAdvanceLines },
    { name: 'strong 2C waiting versus suit response', auction: '2C Pass 2H Pass 3H',
      system: {}, chosen: '2D', preferred: '2H', seat: 'S',
      ruleId: 'respond-to-2c-w/-2d-waiting',
      explain: getStrongTwoCResponseLines },
    { name: 'strong 2C waiting versus balanced response', auction: '2C Pass 2NT Pass 3NT',
      system: {}, chosen: '2D', preferred: '2NT', seat: 'S',
      ruleId: 'respond-to-2c-w/-2d-waiting',
      explain: getStrongTwoCResponseLines },
  ];
  for (const test of tests) {
    const deal = deals.find((candidate) =>
      candidate.practiceAuction.join(' ') === test.auction &&
      Object.entries(test.system).every(([key, value]) =>
        candidate.requiredSystem?.[key as keyof BiddingSystem] === value));
    checks++;
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing existing practice deal: ${test.name}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem, ...test.system };
    const prefix = deal.practiceAuction.slice(0, 2 + (test.seat === 'W' ? 1 : 0));
    const result = evaluateUserCall(test.chosen, board, prefix, system);
    const preferredResult = evaluateUserCall(test.preferred, board, prefix, system);
    const supported = result.userCallMatchingRules.find((rule) => rule.id === test.ruleId);
    const preferred = getApplicableCandidateCalls(preferredResult)
      .find((candidate) => candidate.call === test.preferred && candidate.ruleApplies);
    const generated = supported === undefined ? [] : test.explain(result, supported);
    const comparison = generated.filter((line) => line.includes(test.preferred));
    const delivered = getBidExplanationLines({
      title: test.name, call: test.chosen,
      status: getBiddingTurnStatus(board, prefix, system), result,
      handFacts: getHandFacts(board.deal[test.seat]), auctionLength: prefix.length,
      previewLines: [], seatLabel: test.seat === 'S' ? 'South' : 'West',
      recordedUnjudged: false,
    });
    if (supported === undefined || preferred === undefined ||
        (preferred.rule.priority?.rank ?? 0) <= (supported.priority?.rank ?? 0) ||
        comparison.length === 0 ||
        !comparison.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL supported alternative teaching was not delivered: ${test.name}.`);
    }
  }
  // Ordinary, without an actually qualifying jump, must not imply that the
  // higher-level bid was supported just because the convention is enabled.
  const ordinaryDeal = deals.find((deal) =>
    deal.practiceAuction.join(' ') === '1C Pass 1H' &&
    deal.description.includes('four hearts and four spades'));
  checks++;
  if (ordinaryDeal === undefined) {
    failures++;
    console.error('FAIL ordinary no-jump comparison fixture missing.');
  } else {
    const board = makeRuleTestBoard(ordinaryDeal).board;
    const result = evaluateUserCall('1H', board, ['1C', 'Pass'],
      { ...defaultBiddingSystem, jumpShift: 'weak' });
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'respond-to-minor-w/-new-suit-one-level-priority');
    if (rule === undefined || getMinorResponseSupportLines(result, rule)
      .some((line) => line.includes('2H'))) {
      failures++;
      console.error('FAIL unqualified jump shift was presented as a supported alternative.');
    }
  }
  console.log(`${failures} ***FAILURES***. Positive bidding alternatives: ${checks} checks.\n`);
  return failures;
}
/// Verify the selected weak competitive response's hand evidence reaches the panel,
/// and that rejected calls receive their evaluated failure reasons.
function runWeakCompetitiveResponseEvidenceTests (): number {
  let checks = 0;
  let failures = 0;
  const families = {
    suit: RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS,
    dbl: RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS,
    nt: RESPONDER_AFTER_1NT_OVERCALL_TEST_DEALS,
  };
  const successful: { family: keyof typeof families; auction: string; call?: Call; ruleId: string;
    kind: 'weakSuit' | 'jumpShift' | 'weakRaise' }[] = [
    { family: 'suit', auction: '1S 2H 3S',
      ruleId: 'respond-over-suit-preemptive-jump-raise', kind: 'weakRaise' },
    { family: 'dbl', auction: '1H Double 3H',
      ruleId: 'respond-after-double-weak-jump-raise', kind: 'weakRaise' },
    { family: 'dbl', auction: '1H Double 2S',
      ruleId: 'respond-after-double-weak-jump-shift', kind: 'jumpShift' },
    { family: 'dbl', auction: '1H Double 2D', call: '3D',
      ruleId: 'respond-after-double-weak-jump-shift', kind: 'jumpShift' },
    { family: 'nt', auction: '1H 1NT 2D',
      ruleId: 'respond-over-1nt-new-suit-two-level', kind: 'weakSuit' },
    { family: 'nt', auction: '1S 1NT 3S',
      ruleId: 'respond-over-1nt-preemptive-jump-raise', kind: 'weakRaise' },
  ];
  for (const example of successful) {
    checks++;
    const deal = families[example.family].find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing weak competitive hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const call = example.call ?? deal.practiceAuction[2];
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId);
    const candidate = diagnostic?.candidates.find((item) => item.call === call && item.ruleApplies);
    const handFacts = getHandFacts(board.deal.S);
    const weakSuit = candidate?.callEvidence?.competitiveTwoLevelNewSuit;
    const weakRaise = candidate?.callEvidence?.competitiveResponse;
    const jumpShift = diagnostic?.callEvidence?.jumpShift;
    const suit = call.slice(-1) as 'C' | 'D' | 'H' | 'S';
    const support = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'partnerSupport');
    const points = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'totalPoints');
    const verified = example.kind === 'weakSuit'
      ? weakSuit !== undefined && weakSuit.quality &&
        weakSuit.qualityStandard !== null && weakSuit.hcp === handFacts.hcp &&
        weakSuit.length === handFacts.lengths[suit] &&
        weakSuit.honors.every((rank) => board.deal.S.cards.some((card) =>
          card.suit === suit && card.rank === rank))
      : example.kind === 'jumpShift'
        ? jumpShift?.selectedCall === call && jumpShift.hcp === handFacts.hcp &&
          jumpShift.considered.some((item) => item.call === call &&
            item.length === handFacts.lengths[suit] && item.length >= 6)
        : weakRaise !== undefined
          ? weakRaise.partnerSuit !== undefined &&
            weakRaise.partnerSupport === handFacts.lengths[weakRaise.partnerSuit] &&
            weakRaise.supportPoints === handFacts.totalPointsWShortage &&
            weakRaise.hcp === handFacts.hcp
          : support?.kind === 'partnerSupport' && support.passed &&
            support.actual === handFacts.lengths[suit] &&
            points?.kind === 'totalPoints' && points.passed &&
            points.actual === handFacts.totalPointsWShortage;
    const generated = rule === undefined ? [] : getCompetitiveResponseLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, handFacts, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South responds', call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || candidate === undefined || !verified || generated.length === 0 ||
        generated.some((line) => !matched.includes(line) || !delivered.includes(line))) {
      failures++;
      console.error(`FAIL weak competitive positive evidence/delivery: ${example.auction}.`);
    }
  }
  const rejected: { family: keyof typeof families; auction: string; entered: Call;
    ruleId: string; evidence: 'newSuit' | 'jumpShift' | 'raise' }[] = [
    { family: 'suit', auction: '1D 1S Double', entered: '3D',
      ruleId: 'respond-over-suit-preemptive-jump-raise', evidence: 'raise' },
    { family: 'dbl', auction: '1H Double 2D', entered: '2C',
      ruleId: 'respond-after-double-new-suit-two-level', evidence: 'newSuit' },
    { family: 'dbl', auction: '1H Double 2S', entered: '3D',
      ruleId: 'respond-after-double-weak-jump-shift', evidence: 'jumpShift' },
    { family: 'dbl', auction: '1H Double Redouble', entered: '3H',
      ruleId: 'respond-after-double-weak-jump-raise', evidence: 'raise' },
    { family: 'nt', auction: '1H 1NT 2D', entered: '2C',
      ruleId: 'respond-over-1nt-new-suit-two-level', evidence: 'newSuit' },
    { family: 'nt', auction: '1H 1NT 2D', entered: '3H',
      ruleId: 'respond-over-1nt-preemptive-jump-raise', evidence: 'raise' },
  ];
  for (const example of rejected) {
    checks++;
    const deal = families[example.family].find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing rejected weak response hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.entered, board, auction, system);
    const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId);
    const candidate = diagnostic?.candidates.find((item) => item.call === example.entered);
    const evidence = example.evidence === 'newSuit'
      ? candidate?.callEvidence?.competitiveTwoLevelNewSuit !== undefined
      : example.evidence === 'raise'
        ? candidate?.callEvidence?.competitiveResponse !== undefined ||
          candidate?.callEvidence?.requirements?.some((item) => !item.passed) === true
        : diagnostic?.callEvidence?.jumpShift?.considered.some((item) =>
          item.call === example.entered) === true;
    const generated = getCompetitiveResponseFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'South responds', call: example.entered, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length > 0 || !evidence || generated.length === 0 ||
        generated.some((line) => !delivered.includes(line))) {
      failures++;
      console.error(`FAIL weak competitive rejection/delivery: ${example.auction} ${example.entered}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Weak competitive response evidence: ${checks} checks.\n`);
  return failures;
}

/// Competitive explanations: verify hand-specific promises and reciprocal alternatives.
/// Use existing deals and inspect evaluated evidence plus assembled feedback, not prose snapshots.
function runCompetitiveBidExplanationTests (): number {
  let failures = 0;
  let checks = 0;
  const doubleHands: { auction: string; promised: string[] }[] = [
    { auction: '1D 1S Double', promised: ['H'] },
    { auction: '1H 1S 2C', promised: ['C', 'D'] },
  ];
  for (const example of doubleHands) {
    checks++;
    const deal = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing negative-Double hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('Double', board, auction, system);
    const rule = result.userCallMatchingRules.find((item) =>
      item.id === 'respond-over-suit-negative-double');
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === rule?.id)
      ?.candidates.find((item) => item.call === 'Double');
    const evidence = candidate?.callEvidence?.competitiveResponse?.unbidSuits;
    const actual = evidence?.map((item) => item.suit).sort();
    const expected = [...example.promised].sort();
    const hand = getHandFacts(board.deal.S);
    const handEvidence = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, hand, auction.length);
    if (rule === undefined || actual?.join(',') !== expected.join(',') ||
        evidence?.some((item) => item.length !== hand.lengths[item.suit] ||
          item.length < item.min) || handEvidence.length === 0) {
      failures++;
      console.error(`FAIL negative-Double promised-suit evidence: ${example.auction}.`);
    }
  }
  // Qualified natural new-suit responses should carry the actual HCP and suit
  // length through to the final explanation, including the four-card exception.
  const naturalExamples: { auction: string; ruleId: string; minLength: number }[] = [
    { auction: '1C 1D 1H', ruleId: 'respond-over-suit-new-suit-one-level', minLength: 4 },
    { auction: '1H 1S 2C', ruleId: 'respond-over-suit-new-suit-two-level', minLength: 5 },
    { auction: '1H 2D 3C', ruleId: 'respond-over-suit-new-suit-three-level', minLength: 5 },
  ];
  for (const example of naturalExamples) {
    checks++;
    const deal = RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing natural response hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const call = deal.practiceAuction[2];
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(call, board, auction, system);
    const hand = getHandFacts(board.deal.S);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const diagnostic = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId);
    const candidate = diagnostic?.candidates.find((item) => item.call === call);
    const hcp = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    const considered = diagnostic?.callEvidence?.competitiveNewSuit?.considered.find((item) =>
      item.call === call);
    const handSpecific = rule === undefined ? [] : getNaturalNewSuitOvercallLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, hand, auction.length);
    const assembled = getBidExplanationLines({
      title: 'South bids', call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: hand,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || hcp?.kind !== 'hcp' || !hcp.passed ||
        hcp.actual !== hand.hcp || hcp.min === undefined ||
        considered === undefined || considered.length !== hand.lengths[considered.suit] ||
        considered.minimum !== example.minLength || considered.length < considered.minimum ||
        handSpecific.length === 0 ||
        handSpecific.some((line) => !matched.includes(line) || !assembled.includes(line))) {
      failures++;
      console.error(`FAIL natural response evidence/delivery: ${example.auction}.`);
    }
  }
  // Natural responses after takeout Double: use the rule's checked HCP, shape,
  // suit length, and suit quality in positive and rejected-call feedback.
  const takeoutCases: { auction: string; ruleId: string; call: Call }[] = [
    { auction: '1H Double 1NT', ruleId: 'respond-after-double-natural-1nt', call: '1NT' },
    { auction: '1H Double 1S', ruleId: 'respond-after-double-new-suit-one-level', call: '1S' },
    { auction: '1H Double 2D', ruleId: 'respond-after-double-new-suit-two-level', call: '2D' },
  ];
  for (const example of takeoutCases) {
    checks++;
    const deal = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing takeout-Double response: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.call, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === example.ruleId)
      ?.candidates.find((item) => item.call === example.call && item.ruleApplies);
    const hand = getHandFacts(board.deal.S);
    const hcp = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'hcp');
    const balanced = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'balanced');
    const length = candidate?.callEvidence?.requirements?.find((item) => item.kind === 'suitLength');
    const quality = candidate?.callEvidence?.competitiveTwoLevelNewSuit;
    const passed = rule !== undefined && candidate !== undefined &&
      (example.call === '1NT' ? hcp?.kind === 'hcp' && hcp.passed &&
        hcp.actual === hand.hcp && balanced?.kind === 'balanced' && balanced.passed &&
        balanced.actual === hand.balanced : example.call === '1S' ?
        hcp?.kind === 'hcp' && hcp.passed && hcp.actual === hand.hcp &&
        length?.kind === 'suitLength' && length.passed && length.actual === hand.lengths.S :
        quality !== undefined && quality.hcp === hand.hcp &&
        quality.length === hand.lengths.D && quality.quality &&
        quality.honors.every((rank) => board.deal.S.cards.some((card) =>
          card.suit === quality.suit && card.rank === rank)));
    const generated = rule === undefined ? [] : getCompetitiveResponseLines(result, rule);
    const matched = rule === undefined ? [] :
      getMatchedCallExplanationLines(result, rule, hand, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South bids', call: example.call, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: hand,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    const alt = rule === undefined || example.call !== '1NT' ? [] :
      getCompetitiveResponseAlternativeLines(result, rule);
    if (!passed || generated.length === 0 ||
        generated.some((line) => !matched.includes(line) || !delivered.includes(line)) ||
        (example.call === '1NT' && (alt.length === 0 ||
          alt.some((line) => !delivered.includes(line))))) {
      failures++;
      console.error(`FAIL takeout-Double positive evidence/delivery: ${example.auction}.`);
    }
  }
  const takeoutFailures: { auction: string; entered: Call; kind: 'hcp' | 'balanced' | 'suitLength' }[] = [
    { auction: '1H Double Redouble', entered: '1NT', kind: 'hcp' },
    { auction: '1H Double 2D', entered: '1NT', kind: 'balanced' },
    { auction: '1H Double Redouble', entered: '1S', kind: 'suitLength' },
  ];
  for (const example of takeoutFailures) {
    checks++;
    const deal = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS.find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing rejected takeout-Double response: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.entered, board, auction, system);
    const id = example.entered === '1NT' ? 'respond-after-double-natural-1nt' :
      'respond-after-double-new-suit-one-level';
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === id)
      ?.candidates.find((item) => item.call === example.entered);
    const failed = candidate?.callEvidence?.requirements?.find((item) => !item.passed);
    const generated = getCompetitiveResponseFailureLines(result);
    const handFacts = getHandFacts(board.deal.S);
    const delivered = getBidExplanationLines({
      title: 'South bids', call: example.entered, result,
      status: getBiddingTurnStatus(board, auction, system), handFacts,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (candidate?.ruleApplies !== false || failed?.kind !== example.kind ||
        result.userCallMatchingRules.length !== 0 || generated.length === 0 ||
        generated.some((line) => !delivered.includes(line))) {
      failures++;
      console.error(`FAIL rejected takeout-Double evidence/delivery: ${example.auction} as ${example.entered}.`);
    }
  }
  const comparisons: { auction: string; selected: Call; ruleId: string;
    alternative: Call }[] = [
    { auction: '1H 1S 2C', selected: '2C',
      ruleId: 'respond-over-suit-new-suit-two-level', alternative: 'Double' },
    { auction: '1H 1S 2C', selected: 'Double',
      ruleId: 'respond-over-suit-negative-double', alternative: '2C' },
    { auction: '1H Double 2D', selected: '2D',
      ruleId: 'respond-after-double-new-suit-two-level', alternative: '3D' },
    { auction: '1H Double 2D', selected: '3D',
      ruleId: 'respond-after-double-weak-jump-shift', alternative: '2D' },
    { auction: '1S 2H 3S', selected: '3S',
      ruleId: 'respond-over-suit-preemptive-jump-raise', alternative: 'Pass' },
  ];
  for (const example of comparisons) {
    checks++;
    const collection = example.auction.includes('Double') ?
      RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS : RESPONDER_AFTER_SUIT_OVERCALL_TEST_DEALS;
    const deal = collection.find((item) => item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing competitive comparison hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(example.selected, board, auction, system);
    const rule = result.userCallMatchingRules.find((item) => item.id === example.ruleId);
    const supported = getApplicableCandidateCalls(result);
    const alternative = supported.find((item) => item.call === example.alternative);
    const explanation = rule === undefined ? [] :
      getCompetitiveResponseAlternativeLines(result, rule);
    const delivered = getBidExplanationLines({
      title: 'South bids', call: example.selected, result,
      status: getBiddingTurnStatus(board, auction, system),
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (rule === undefined || alternative === undefined || explanation.length === 0 ||
        !explanation.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL competitive alternative: ${example.selected} after ${auction.join(' ')}.`);
    }
  }
  // Jordan's explicit shortage valuation must agree with the scored hand.
  checks++;
  const jordan = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '1D Double 2NT');
  if (jordan === undefined) {
    failures++;
    console.error('FAIL missing Jordan example.');
  } else {
    const board = makeRuleTestBoard(jordan).board;
    const result = evaluateUserCall('2NT', board, jordan.practiceAuction.slice(0, 2),
      defaultBiddingSystem);
    const evidence = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'respond-after-double-jordan-2nt-support')
      ?.candidates.find((item) => item.call === '2NT')
      ?.callEvidence?.competitiveResponse;
    if (!result.userCallMatchingRules.some((item) =>
        item.id === 'respond-after-double-jordan-2nt-support') ||
        evidence?.supportPoints !== getHandFacts(board.deal.S).totalPointsWShortage) {
      failures++;
      console.error('FAIL Jordan total-points-with-shortage evidence mismatch.');
    }
  }
  // Natural notrump after a suit overcall must teach the evaluated HCP, shape,
  // and stopper facts, including the decisive failure of an attempted 1NT.
  const notrumpCases: { auction: string; expectedFailure: 'hcp' | 'balanced' | 'stopper' | null }[] = [
    { auction: '1D 1S 1NT', expectedFailure: null },
    { auction: '1H 1S 2H 3C Pass', expectedFailure: 'hcp' },
    { auction: '1D 1S Double 2S 3D', expectedFailure: 'balanced' },
    { auction: '1D 1S Double', expectedFailure: 'stopper' },
  ];
  const allDeals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  for (const example of notrumpCases) {
    checks++;
    const deal = allDeals.find((item) =>
      item.practiceAuction.join(' ') === example.auction);
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing suit-overcall notrump hand: ${example.auction}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const auction = deal.practiceAuction.slice(0, 2);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const hand = getHandFacts(board.deal.S);
    const result = evaluateUserCall('1NT', board, auction, system);
    const ruleId = 'respond-over-suit-natural-notrump';
    const candidate = result.ruleDiagnostics.find((item) => item.rule.id === ruleId)
      ?.candidates.find((item) => item.call === '1NT');
    const requirements = candidate?.callEvidence?.requirements ?? [];
    const hcp = requirements.find((item) => item.kind === 'hcp');
    const balanced = requirements.find((item) => item.kind === 'balanced');
    const stopper = requirements.find((item) => item.kind === 'stopper');
    const requiredSuit = auction[1]?.slice(-1);
    const failedKind = requirements.find((item) => !item.passed)?.kind ?? null;
    const matchingRule = result.userCallMatchingRules.find((rule) => rule.id === ruleId);
    const generated = matchingRule === undefined ?
      getCompetitiveResponseFailureLines(result) :
      getMatchedCallExplanationLines(result, matchingRule, hand, auction.length);
    const delivered = getBidExplanationLines({
      title: 'South bids', call: '1NT', result,
      status: getBiddingTurnStatus(board, auction, system), handFacts: hand,
      auctionLength: auction.length, previewLines: [], seatLabel: 'South',
      recordedUnjudged: false,
    });
    if (hcp?.kind !== 'hcp' || hcp.actual !== hand.hcp ||
        balanced?.kind !== 'balanced' || balanced.actual !== hand.balanced ||
        stopper?.kind !== 'stopper' || stopper.suit !== requiredSuit ||
        failedKind !== example.expectedFailure ||
        (matchingRule !== undefined) !== (example.expectedFailure === null) ||
        generated.length === 0 || generated.some((line) => !delivered.includes(line))) {
      failures++;
      console.error(`FAIL suit-overcall notrump evidence or delivery: ${example.auction}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Competitive bidding explanations: ${checks} checks.\n`);
  return failures;
}
/// Confirm rejected calls retain actual selection or tested-failure evidence,
/// and that these generated explanations reach the ordinary displayed feedback.
function runConventionalRejectionFeedbackTests (): number {
  let failures = 0;
  let checks = 0;
  const ntResponses = [
    ...RESPONSE_AFTER_1NT_OPENING_TEST_DEALS,
    ...RESPONSE_AFTER_2NT_OPENING_TEST_DEALS,
    ...OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS,
  ];
  const selections: { description: string; rejected: Call;
    reason: NonNullable<NonNullable<CandidateCallMatch['callEvidence']>['responseSelection']>['reason'];
    prefixLength: number }[] = [
    { description: '8-HCP responder with five hearts and four spades', rejected: '2D',
      reason: 'staymanOverJacoby', prefixLength: 2 },
    { description: '9 HCP and five cards in each major', rejected: '2H',
      reason: 'fiveFiveTransferOrder', prefixLength: 2 },
    { description: '11 HCP and five cards in each major', rejected: '2D',
      reason: 'fiveFiveTransferOrder', prefixLength: 2 },
    { description: '14 HCP, six hearts', rejected: '2D',
      reason: 'majorGameOverJacoby', prefixLength: 2 },
    { description: '16 HCP and six hearts', rejected: '2D',
      reason: 'majorSlamOverJacoby', prefixLength: 2 },
    { description: '12 HCP and six spades, with Texas off', rejected: '2H',
      reason: 'majorGameOverJacoby', prefixLength: 2 },
    { description: 'with six hearts and four spades', rejected: '3D',
      reason: 'staymanOverJacoby', prefixLength: 2 },
    { description: '16-18: 7 HCP and four hearts qualify for Stayman', rejected: '2NT',
      reason: 'suitBeforeNaturalNt', prefixLength: 2 },
    { description: '2NT: with 3 HCP and two five-card majors', rejected: 'Pass',
      reason: 'suitBeforeNaturalNt', prefixLength: 2 },
  ];
  for (const scenario of selections) {
    checks++;
    const deal = ntResponses.find((item) => item.description.includes(scenario.description));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing convention deal: ${scenario.description}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const auction = deal.practiceAuction.slice(0, scenario.prefixLength);
    const result = evaluateUserCall(scenario.rejected, board, auction, system);
    const selected = result.ruleDiagnostics.flatMap((item) => item.candidates)
      .find((candidate) => candidate.call === scenario.rejected &&
        candidate.callEvidence?.responseSelection?.reason === scenario.reason);
    const selection = selected?.callEvidence?.responseSelection;
    const preferredCalls = selection === undefined ? [] :
      selection.reason === 'suitBeforeNaturalNt' ? selection.preferredCalls :
      [selection.preferredCall];
    const generated = getResponseSelectionFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'Response', call: scenario.rejected,
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length !== 0 || preferredCalls.length === 0 ||
        !preferredCalls.every((call) =>
          getApplicableCandidateCalls(result).some((candidate) => candidate.call === call)) ||
        generated.length === 0 || !generated.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL convention suppression evidence/delivery: ${scenario.description}.`);
    }
  }
  const forcing: { description: string; source: RuleTestDeal[]; prefixLength: number }[] = [
    { description: '12-HCP responder with four hearts asks',
      source: OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS, prefixLength: 4 },
    { description: '6-HCP responder with five hearts transfers',
      source: OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS, prefixLength: 4 },
    { description: '14 HCP, six hearts, no four-card spade suit',
      source: OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS, prefixLength: 4 },
    { description: '2C-2D-3NT: a 26-HCP balanced opener',
      source: RESPONSE_TO_STRONG_2C_TEST_DEALS, prefixLength: 2 },
  ];
  for (const scenario of forcing) {
    checks++;
    const deal = scenario.source.find((item) => item.description.includes(scenario.description));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing forcing Pass deal: ${scenario.description}.`);
      continue;
    }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const auction = deal.practiceAuction.slice(0, scenario.prefixLength);
    const result = evaluateUserCall('Pass', board, auction, system);
    const generated = getConventionalForcingPassFailureLines(result);
    const seat = scenario.prefixLength === 2 ? 'S' : 'N';
    const delivered = getBidExplanationLines({
      title: 'Forcing continuation', call: 'Pass',
      status: getBiddingTurnStatus(board, auction, system), result,
      handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat === 'N' ? 'North' : 'South', recordedUnjudged: false,
    });
    if (result.userCallMatchingRules.length !== 0 || generated.length === 0 ||
        !generated.every((line) => delivered.includes(line))) {
      failures++;
      console.error(`FAIL forcing Pass explanation/delivery: ${scenario.description}.`);
    }
  }
  const strong = RESPONSE_TO_STRONG_2C_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '2C Pass 2D Pass 3NT');
  checks++;
  if (strong === undefined) {
    failures++;
    console.error('FAIL missing weak responder to strong 2C.');
  } else {
    const board = makeRuleTestBoard(strong).board;
    const auction: Call[] = ['2C', 'Pass'];
    const result = evaluateUserCall('2NT', board, auction, defaultBiddingSystem);
    const candidate = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'respond-to-2c-w/-2nt-positive-balanced')
      ?.candidates.find((item) => item.call === '2NT');
    const check = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'hcp' && !item.passed);
    const generated = getStrongTwoCResponseFailureLines(result);
    const delivered = getBidExplanationLines({
      title: 'Strong 2C response', call: '2NT',
      status: getBiddingTurnStatus(board, auction, defaultBiddingSystem), result,
      handFacts: getHandFacts(board.deal.S), auctionLength: auction.length,
      previewLines: [], seatLabel: 'South', recordedUnjudged: false,
    });
    const unrelated = evaluateUserCall('3H', board, auction, defaultBiddingSystem);
    if (check?.kind !== 'hcp' || check.actual >= 8 || generated.length === 0 ||
        !generated.every((line) => delivered.includes(line)) ||
        getStrongTwoCResponseFailureLines(unrelated).some((line) =>
          line.includes('positive 2NT response'))) {
      failures++;
      console.error('FAIL strong 2C positive 2NT evidence or unrelated-call safety.');
    }
  }
  // A legitimate natural signoff is not an outstanding conventional force.
  const signoff = OPENER_REBID_AFTER_1NT_OPENING_TEST_DEALS.find((item) =>
    item.practiceAuction.join(' ') === '1NT Pass 3NT Pass Pass');
  checks++;
  if (signoff === undefined) {
    failures++;
    console.error('FAIL missing natural notrump signoff.');
  } else {
    const board = makeRuleTestBoard(signoff).board;
    const result = evaluateUserCall('Pass', board, ['1NT', 'Pass', '3NT', 'Pass'],
      defaultBiddingSystem);
    if (result.userCallMatchingRules.length === 0 ||
        getConventionalForcingPassFailureLines(result).length > 0) {
      failures++;
      console.error('FAIL treated a natural notrump signoff as forcing.');
    }
  }
  console.log(`${failures} ***FAILURES***. Conventional and forcing rejection: ${checks} checks.\n`);
  return failures;
}
/// Verify near-miss reasons against existing practice hands, with the same
/// evaluated feedback assembly used for normal student input.
function runNaturalCompetitiveRejectionFeedbackTests (): number {
  let failures = 0;
  let checks = 0;
  const all = [...new Set(RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals))];
  const delivered = (deal: RuleTestDeal, auction: Call[], call: Call,
      system: BiddingSystem, reason: string[]): string[] => {
    const board = makeRuleTestBoard(deal).board;
    const result = evaluateUserCall(call, board, auction, system);
    const seat = makeRuleEvalContext(board, auction, defaultBiddingSystem).seat;
    const lines = getBidExplanationLines({
      title: 'Bid feedback', call, status: getBiddingTurnStatus(board, auction, system),
      result, handFacts: getHandFacts(board.deal[seat]), auctionLength: auction.length,
      previewLines: [], seatLabel: seat, recordedUnjudged: false,
    });
    return reason.filter((item) => !lines.includes(item));
  };
  const forceCases: { prefix: Call[]; kind: 'gameForce' | 'oneRoundForce';
    system?: Partial<BiddingSystem> }[] = [
    { prefix: ['1S', 'Pass', '2C', 'Pass', '2S', 'Pass'], kind: 'gameForce',
      system: { twoLevelNewSuitResponse: 'twoOverOne' } },
    { prefix: ['1S', 'Pass', '2D', 'Pass', '2H', 'Pass'], kind: 'gameForce',
      system: { twoLevelNewSuitResponse: 'twoOverOne' } },
    { prefix: ['1C', 'Pass', '1S', 'Pass', '2H', 'Pass'], kind: 'oneRoundForce' },
  ];
  for (const scenario of forceCases) {
    checks++;
    const deal = all.find((item) =>
      item.practiceAuction.slice(0, scenario.prefix.length).join(' ') ===
      scenario.prefix.join(' '));
    if (deal === undefined) { failures++; console.error(`FAIL forcing deal ${scenario.prefix.join(' ')}`); continue; }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem, ...scenario.system };
    const result = evaluateUserCall('Pass', board, scenario.prefix, system);
    const generated = getResponderForcingPassFailureLines(result, 'responderRebid');
    if (result.userCallMatchingRules.length > 0 || result.forceViolatedByPass?.kind !== scenario.kind ||
        generated.length === 0 || delivered(deal, scenario.prefix, 'Pass', system, generated).length > 0) {
      failures++; console.error(`FAIL responder force ${scenario.prefix.join(' ')}.`);
    }
  }
  // The completed Standard one-round force does not become a game force.
  checks++;
  const standard = all.find((item) =>
    item.practiceAuction.slice(0, 6).join(' ') === '1S Pass 2C Pass 2S Pass');
  if (standard === undefined) { failures++; console.error('FAIL missing Standard control.'); }
  else {
    const board = makeRuleTestBoard(standard).board;
    const system = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'standard' as const };
    const result = evaluateUserCall('Pass', board, ['1S','Pass','2C','Pass','2S','Pass'], system);
    if (result.forceViolatedByPass !== null || getResponderForcingPassFailureLines(result, 'responderRebid').length > 0) {
      failures++; console.error('FAIL invented Standard game force.');
    }
  }
  // Natural game-forcing replies to notrump need a Pass reason even if the existing
  // explanations only describe which game continuation qualifies.
  const naturalGameCases: Call[][] = [
    ['1NT', 'Pass', '3H', 'Pass'],
    ['2NT', 'Pass', '3C', 'Pass'],
    ['2NT', 'Pass', '3D', 'Pass'],
    ['2NT', 'Pass', '3S', 'Pass'],
    ['1D', '1NT', 'Pass', '3S', 'Pass'],
    ['1H', 'Pass', '1S', '1NT', 'Pass', '3S', 'Pass'],
  ];
  const naturalForceReason = "Partner's natural bid establishes a game force. Pass does not satisfy that obligation.";
  for (const prefix of naturalGameCases) {
    checks++;
    const deal = all.find((item) => item.practiceAuction.slice(0, prefix.length).join(' ') === prefix.join(' ') &&
      (item.requiredSystem?.stayman === false || item.requiredSystem?.jacobyTransfers === false));
    if (deal === undefined) { failures++; console.error(`FAIL natural force deal ${prefix.join(' ')}.`); continue; }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall('Pass', board, prefix, system);
    const status = getBiddingTurnStatus(board, prefix, system);
    const opponentTurn = prefix.slice(0, -1);
    if (status.kind !== 'supported' || result.userCallMatchingRules.length !== 0 ||
        result.forceViolatedByPass?.kind !== 'gameForce' ||
        delivered(deal, prefix, 'Pass', system, [naturalForceReason]).length !== 0 ||
        getResponderForcingPassFailureLines(result, status.stage).length !== 0 ||
        evaluateUserCall(deal.practiceAuction[prefix.length]!, board, prefix, system).forceViolatedByPass !== null ||
        evaluateUserCall('Pass', board, opponentTurn, system).forceViolatedByPass !== null) {
      failures++; console.error(`FAIL natural game-forcing Pass feedback ${prefix.join(' ')}.`);
    }
  }
  // A specialized explanation takes precedence even when the general assessment finds a force.
  checks++;
  const specific = all.find((item) => item.practiceAuction.slice(0, 4).join(' ') === '2C Pass 2H Pass');
  if (specific === undefined) { failures++; console.error('FAIL missing strong 2C force control.'); }
  else {
    const board = makeRuleTestBoard(specific).board;
    const system = { ...defaultBiddingSystem, ...specific.requiredSystem };
    const prefix: Call[] = ['2C', 'Pass', '2H', 'Pass'];
    const result = evaluateUserCall('Pass', board, prefix, system);
    const generated = getOpenerForcingRebidPassFailureLines(result);
    if (result.forceViolatedByPass?.kind !== 'gameForce' || generated.length === 0 ||
        delivered(specific, prefix, 'Pass', system, generated).length !== 0 ||
        delivered(specific, prefix, 'Pass', system, [naturalForceReason]).length !== 1) {
      failures++; console.error('FAIL generic force displaced specific strong 2C feedback.');
    }
  }
  // A takeout Double is publicly forcing but penalty conversion remains a judgment decision.
  checks++;
  const takeout = all.find((item) => item.practiceAuction.slice(0, 3).join(' ') === '1H Double Pass');
  if (takeout === undefined) { failures++; console.error('FAIL missing takeout force control.'); }
  else {
    const board = makeRuleTestBoard(takeout).board;
    const system = { ...defaultBiddingSystem, ...takeout.requiredSystem };
    const prefix: Call[] = ['1H', 'Double', 'Pass'];
    if (getOutstandingForce(board.dealer, prefix, system)?.kind !== 'oneRoundForce' ||
        evaluateUserCall('Pass', board, prefix, system).forceViolatedByPass !== null ||
        delivered(takeout, prefix, 'Pass', system, [naturalForceReason]).length !== 1) {
      failures++; console.error('FAIL categorical Pass feedback after takeout Double.');
    }
  }
  const conventionCases: { source: RuleTestDeal[]; prefix: Call[]; rejected: Call;
    preferred: Call; ruleId: string }[] = [
    { source: NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
      prefix: ['1D','1NT','Pass','2C','Pass'], rejected: '2H', preferred: '2D',
      ruleId: 'overcaller-rebid-1nt-stayman' },
    { source: NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
      prefix: ['1D','1NT','Pass','2D','Pass'], rejected: 'Pass', preferred: '2H',
      ruleId: 'overcaller-rebid-1nt-jacoby' },
    { source: NATURAL_1NT_OVERCALL_REBID_TEST_DEALS,
      prefix: ['1D','1NT','Pass','4D','Pass'], rejected: 'Pass', preferred: '4H',
      ruleId: 'overcaller-rebid-1nt-texas' },
    { source: WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
      prefix: ['2D','2NT','Pass','3C','Pass'], rejected: 'Pass', preferred: '3H',
      ruleId: 'overcaller-rebid-weak-two-2nt-stayman' },
    { source: WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
      prefix: ['2S','2NT','Pass','3D','Pass'], rejected: 'Pass', preferred: '3H',
      ruleId: 'overcaller-rebid-weak-two-2nt-jacoby' },
    { source: WEAK_TWO_2NT_CONTINUATION_TEST_DEALS,
      prefix: ['2H','2NT','Pass','4H','Pass'], rejected: 'Pass', preferred: '4S',
      ruleId: 'overcaller-rebid-weak-two-2nt-texas' },
  ];
  for (const scenario of conventionCases) {
    checks++;
    const deal = scenario.source.find((item) =>
      item.practiceAuction.slice(0, scenario.prefix.length).join(' ') ===
      scenario.prefix.join(' '));
    if (deal === undefined) { failures++; console.error(`FAIL convention deal ${scenario.ruleId}`); continue; }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(scenario.rejected, board, scenario.prefix, system);
    const generated = getOvercallerConventionFailureLines(result);
    if (result.userCallMatchingRules.length > 0 ||
        !getApplicableCandidateCalls(result).some((item) =>
          item.call === scenario.preferred && item.rule.id === scenario.ruleId) ||
        generated.length === 0 || generated.some((line) => !line.includes(scenario.preferred)) ||
        delivered(deal, scenario.prefix, scenario.rejected, system, generated).length > 0) {
      failures++; console.error(`FAIL overcaller convention ${scenario.ruleId}.`);
    }
  }
  // Transfer-disabled natural signoffs must remain eligible, with no forcing warning.
  checks++;
  const signoff = NATURAL_1NT_OVERCALL_REBID_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1D 1NT Pass 2S Pass Pass');
  if (signoff === undefined) { failures++; console.error('FAIL natural signoff missing.'); }
  else {
    const board = makeRuleTestBoard(signoff).board;
    const system = { ...defaultBiddingSystem, ...signoff.requiredSystem };
    const result = evaluateUserCall('Pass', board, signoff.practiceAuction.slice(0, 5), system);
    if (result.userCallMatchingRules.length === 0 || result.forceViolatedByPass !== null ||
        getOvercallerConventionFailureLines(result).length !== 0) {
      failures++; console.error('FAIL natural signoff mislabeled as transfer.');
    }
  }
  // A two-level natural heart response was eliminated for four-card length;
  // a negative Double actually qualified with those same four hearts.
  checks++;
  const competitive = all.find((deal) =>
    deal.practiceAuction.join(' ') === '1D 1S Double Pass 2H');
  if (competitive === undefined) { failures++; console.error('FAIL competitive example missing.'); }
  else {
    const board = makeRuleTestBoard(competitive).board;
    const auction: Call[] = ['1D','1S'];
    const system = { ...defaultBiddingSystem, ...competitive.requiredSystem };
    const result = evaluateUserCall('2H', board, auction, system);
    const check = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'respond-over-suit-new-suit-two-level')
      ?.callEvidence?.competitiveNewSuit?.considered.find((item) => item.call === '2H');
    const generated = getCompetitiveResponseFailureLines(result);
    const unrelated = evaluateUserCall('3NT', board, auction, system);
    if (check?.length !== 4 || check.minimum !== 5 ||
        !getApplicableCandidateCalls(result).some((item) =>
          item.call === 'Double' && item.rule.id === 'respond-over-suit-negative-double') ||
        result.userCallMatchingRules.length !== 0 || generated.length === 0 ||
        delivered(competitive, auction, '2H', system, generated).length > 0 ||
        getCompetitiveResponseFailureLines(unrelated).some((line) =>
          line.includes('[respond-over-suit-new-suit-two-level]'))) {
      failures++; console.error('FAIL competitive length/refiner evidence.');
    }
  }
  // Three-card invitational support justifies the spade-first explanation, but
  // a long spade suit with game strength does not imply a future heart raise.
  checks += 2;
  const threeSupport = all.find((deal) =>
    deal.description.includes('11 HCP plus one shortage point gives 12 support points'));
  const longSpades = all.find((deal) =>
    deal.description.includes('A six-card spade suit and game strength favor 4S'));
  if (threeSupport === undefined || longSpades === undefined) {
    failures++; console.error('FAIL support examples missing.');
  } else {
    for (const [deal, expected] of [[threeSupport, true], [longSpades, false]] as const) {
      const board = makeRuleTestBoard(deal).board;
      const auction: Call[] = ['1H','Pass'];
      const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
      const result = evaluateUserCall('1NT', board, auction, system);
      const available = getApplicableCandidateCalls(result).some((item) =>
        item.call === '1S' && item.rule.id ===
        'respond-to-major-w/-support-limit-raise-three-card-new-suit-first');
      const generated = getMajorSupportFailureLines(result);
      const selectedRoute = generated.some((line) =>
        line.includes('[respond-to-major-w/-support-limit-raise-three-card-nonforcing-1nt-fallback]'));
      if (available !== expected || selectedRoute !== expected ||
          (expected && delivered(deal, auction, '1NT', system, generated).length > 0)) {
        failures++; console.error(`FAIL spades-first support route ${deal.description}.`);
      }
    }
  }
  // Opener's actual singleton and strength tests distinguish the artificial
  // Jacoby 3NT description from shortness and minimum fast arrival.
  const jacobyCases: { prefix: Call[]; chosen: Call; outcome: 'shortness' | 'hcp';
    expectedHcp?: number; match: string }[] = [
    { prefix: ['1S','Pass','2NT','Pass'], chosen: '3NT', outcome: 'shortness',
      match: 'diamond singleton before generic strength' },
    { prefix: ['1H','Pass','2NT','Pass'], chosen: '3NT', outcome: 'hcp', expectedHcp: 12,
      match: "opener's minimum fast-arrival" },
    { prefix: ['1H','Pass','2NT','Pass'], chosen: '3NT', outcome: 'hcp', expectedHcp: 17,
      match: '17-HCP 5-4-2-2 major opener' },
  ];
  for (const scenario of jacobyCases) {
    checks++;
    const deal = all.find((item) => item.description.includes(scenario.match));
    if (deal === undefined) { failures++; console.error(`FAIL Jacoby example ${scenario.match}`); continue; }
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const result = evaluateUserCall(scenario.chosen, board, scenario.prefix, system);
    const candidate = result.ruleDiagnostics.find((item) =>
      item.rule.id === 'opener-rebid-3nt-after-major-jacoby-2nt')?.candidates
      .find((item) => item.call === scenario.chosen);
    const facts = candidate?.callEvidence?.openerConventionalRebid;
    const failedHcp = candidate?.callEvidence?.requirements?.find((item) =>
      item.kind === 'hcp' && !item.passed);
    const generated = getOpenerConventionalRebidFailureLines(result);
    if (candidate?.ruleApplies !== false || result.userCallMatchingRules.length > 0 ||
        facts === undefined ||
        (scenario.outcome === 'shortness' ? facts.shortSuits.length === 0 :
          failedHcp?.kind !== 'hcp' || failedHcp.actual !== scenario.expectedHcp) ||
        generated.length === 0 ||
        delivered(deal, scenario.prefix, scenario.chosen, system, generated).length > 0) {
      failures++; console.error(`FAIL Jacoby rebid ${scenario.match}.`);
    }
  }
  console.log(`${failures} ***FAILURES***. Natural and competitive rejections: ${checks} checks.\n`);
  return failures;
}

//// Auction continuation, forcing, and scope boundaries

function runPracticeContinuationTests (): number {
  const recorded: Call[] = ['1C', 'Pass', '1H', 'Pass', '1NT', 'Pass', '2NT'];
  const prefix = recorded.slice(0, 6);
  let failures = 0;
  if (getRecordedPracticeCorrection(prefix, 'Pass', recorded) !== '2NT') failures += 1;
  if (getRecordedPracticeCorrection(prefix, '2NT', recorded) !== null) failures += 1;
  if (getRecordedPracticeCorrection(['1C', '1S'], 'Pass', recorded) !== null) failures += 1;
  if (getRecordedPracticeCorrection([], 'Double', recorded) !== null) failures += 1;
  if (isPracticeSequenceComplete(prefix, recorded) ||
      ! isPracticeSequenceComplete(recorded, recorded)) failures += 1;
  // A practice exercise progresses exactly one recorded call for each entered legal
  // action, including opponent Passes, regardless of which seat is the dealer.
  const allSeatRecorded: Call[] = ['1C', 'Pass', '1H', 'Pass', '1NT'];
  const allSeatEntered: Call[] = ['1D', '2C', '2H', 'Pass', '2NT'];
  const allSeatOrder = ['W', 'N', 'E', 'S', 'W'];
  const progressed: Call[] = [];
  for (let index = 0; index < allSeatRecorded.length; index += 1) {
    const entered = allSeatEntered[index]!;
    const expected = allSeatRecorded[index]!;
    if (getNextSeat('W', progressed) !== allSeatOrder[index] ||
        ! isLegalCall(entered, progressed) ||
        isPracticeSequenceComplete(progressed, allSeatRecorded)) {
      failures += 1;
      break;
    }
    progressed.push(getRecordedPracticeCorrection(progressed, entered, allSeatRecorded) ?? entered);
    if (progressed[index] !== expected) {
      failures += 1;
      break;
    }
  }
  if (! isPracticeSequenceComplete(progressed, allSeatRecorded)) failures += 1;
  // Active lessons obey the very same agreement requirements as the bucket selector.
  // Changing the setting can clear an incompatible exercise instead of allowing it
  // to continue with recorded bids that no longer match its convention.
  // Find a Stayman exercise compatible with the defaults, independent of bucket order.
  const stayman = getRulesBucketTestDeals('response-1nt-opening', defaultBiddingSystem)
    .find((deal) => deal.requiredSystem?.stayman === true);
  const noStayman = { ...defaultBiddingSystem, stayman: false };
  if (stayman === undefined || ! isPracticeDealCompatible(stayman, defaultBiddingSystem) ||
      isPracticeDealCompatible(stayman, noStayman) ||
      getRulesBucketTestDeals('response-1nt-opening', noStayman).includes(stayman)) failures += 1;
  console.log(`${failures} ***FAILURES***. Practice continuation and settings compatibility: 12 checks.`);
  console.log('  Preserves the recorded exercise after a different bid, but never corrects');
  console.log('  matching calls or diverged auctions; stops only at the recorded endpoint.\n');
  return failures;
}
/// Slam-control replies require explicit stopping guidance, while an accepted
/// forcing responder rebid (or balancing Double) must not appear to end real bidding.
/// Check the preceding actual call against the production evaluator before inferring a force.
function runLaterStageTerminationGuidanceTests (): number {
  let failures = 0;
  let checks = 0;
  const ntCases = [
    { name: '1NT-3H slam try followed by 3S control',
      auction: ['1NT', 'Pass', '3H', 'Pass', '3S', 'Pass'] as Call[],
      north: { S: 'KQ4', H: 'A74', D: 'A96', C: 'KJ82' },
      south: { S: 'AJ6', H: 'KQJT96', D: 'KQ5', C: '7' } },
    { name: '1NT-3S slam try followed by 4C control',
      auction: ['1NT', 'Pass', '3S', 'Pass', '4C', 'Pass'] as Call[],
      north: { S: 'A64', H: 'KJ7', D: 'A96', C: 'KQ82' },
      south: { S: 'KQJT95', H: 'AQ4', D: 'KJ5', C: '7' } },
  ];
  const boundaryId = 'responder-rebid-boundary-after-1nt-direct-major-slam-control';
  for (const test of ntCases) {
    const { board } = makeRuleTestBoard({ description: test.name, north: test.north,
      south: test.south, practiceAuction: test.auction });
    checks++;
    const response = test.auction[2]!;
    const openerControl = test.auction[4]!;
    const responderMatches = evaluateUserCall(response, board,
      test.auction.slice(0, 2), defaultBiddingSystem).userCallMatchingRules;
    const openerMatches = evaluateUserCall(openerControl, board,
      test.auction.slice(0, 4), defaultBiddingSystem).userCallMatchingRules;
    const status = getBiddingTurnStatus(board, test.auction, defaultBiddingSystem);
    if (! responderMatches.some(({ id }) => id === 'respond-to-1nt-w/-3h-3s-slam-interest') ||
        ! openerMatches.some(({ id }) =>
          id === 'opener-rebid-control-after-1nt-direct-3-major-slam-interest') ||
        status.kind !== 'scopeBoundary' ||
        (status.kind === 'scopeBoundary' && status.rule.id !== boundaryId)) {
      failures++;
      console.error(`FAIL ${test.name}: response ${responderMatches.map(r=>r.id)}, ` +
        `control ${openerMatches.map(r=>r.id)}, status ${status.kind}.`);
    }
    checks++;
    const noTransfer = { ...defaultBiddingSystem, jacobyTransfers: false };
    if (getBiddingTurnStatus(board, test.auction, noTransfer).kind === 'scopeBoundary' &&
        evaluateUserCall('Pass', board, test.auction, noTransfer).applicableRules
          .some(({ id }) => id === boundaryId)) {
      failures++;
      console.error(`FAIL ${test.name}: direct slam-control boundary leaked with Jacoby off.`);
    }
  }
  const { board: ntBoard } = makeRuleTestBoard({ description: 'unrelated NT rebid',
    north: ntCases[0]!.north, south: ntCases[0]!.south,
    practiceAuction: ['1NT', 'Pass', '3H', 'Pass', '4H', 'Pass'] });
  for (const auction of [
    ['1NT', 'Pass', '3H', 'Pass', '4H', 'Pass'],
    ['1NT', 'Pass', '3H', 'Double', '3S', 'Pass'],
    ['2NT', 'Pass', '3H', 'Pass', '3S', 'Pass'],
  ] as Call[][]) {
    checks++;
    if (evaluateUserCall('Pass', ntBoard, auction, defaultBiddingSystem).applicableRules
      .some(({ id }) => id === boundaryId)) {
      failures++;
      console.error(`FAIL scope boundary leaked after ${auction.join(' ')}.`);
    }
  }
  const forceCases = [
    { name: '2/1 slow major raise game force',
      auction: ['1S','Pass','2D','Pass','2H','Pass','3S'] as Call[],
      north: { S: 'AQJ85', H: 'K74', D: 'A72', C: 'K8' },
      south: { S: 'KT6', H: 'Q852', D: 'KQJ64', C: 'A' },
      system: { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' as const },
      expected: 'gameForce' as const },
    { name: 'five-card responder major after strong 2NT',
      auction: ['1C','Pass','1H','Pass','2NT','Pass','3H'] as Call[],
      north: { S: 'KQ4', H: 'A73', D: 'KJ7', C: 'AQ82' },
      south: { S: 'T65', H: 'KQJ98', D: 'QT4', C: '54' },
      system: defaultBiddingSystem, expected: 'gameForce' as const },
    { name: 'nonforcing game signoff must not carry game force',
      auction: ['1C','Pass','1H','Pass','2NT','Pass','3NT'] as Call[],
      north: { S: 'KQ4', H: 'A73', D: 'KJ7', C: 'AQ82' },
      south: { S: 'T65', H: 'KQ98', D: 'QT4', C: '654' },
      system: defaultBiddingSystem, expected: null },
  ];
  for (const test of forceCases) {
    checks++;
    const { board } = makeRuleTestBoard({ description: test.name, north: test.north,
      south: test.south, practiceAuction: test.auction });
    const last = test.auction[test.auction.length - 1]!;
    const previous = test.auction.slice(0,-1);
    const matches = evaluateUserCall(last, board, previous, test.system).userCallMatchingRules;
    const status = getBiddingTurnStatus(board, test.auction, test.system);
    const obligation = getOutstandingForce(board.dealer, test.auction, test.system);
    if (matches.length === 0 || status.kind !== 'noModeledStage' ||
        (obligation?.kind ?? null) !== test.expected) {
      failures++;
      console.error(`FAIL ${test.name}: matches ${matches.map(r=>r.id)}, ` +
        `status ${status.kind}, obligation ${obligation?.kind ?? '-'} expected ${test.expected}.`);
    }
  }
  // Cover forcing endpoints from each partnership role, not only responder's rebid.
  // Each auction is taken from an existing fully specified practice fixture.
  const endpointExamples: { auction: Call[]; stage: string; kind: string }[] = [
    { auction: ['1D', 'Pass', '1NT', 'Pass', '2H'],
      stage: 'openerRebid', kind: 'oneRoundForce' },
    { auction: ['1D', 'Pass', '1NT', 'Pass', '3C'],
      stage: 'openerRebid', kind: 'gameForce' },
    { auction: ['1D', '1S', '2D', '3D', 'Pass'],
      stage: 'advancing', kind: 'oneRoundForce' },
    { auction: ['1H', 'Double'],
      stage: 'overcalling', kind: 'oneRoundForce' },
    { auction: ['1S', 'Pass', '2H'],
      stage: 'responding', kind: 'oneRoundForce' },
  ];
  const allDeals = [...new Set(RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals))];
  for (const test of endpointExamples) {
    checks++;
    const example = allDeals.find((deal) =>
      deal.practiceAuction.join(' ') === test.auction.join(' '));
    if (example === undefined) {
      failures++;
      console.error(`FAIL forcing endpoint fixture absent: ${test.auction.join(' ')}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(example);
    const force = getOutstandingForce(board.dealer, test.auction,
      { ...defaultBiddingSystem, ...example.requiredSystem });
    if (force?.kind !== test.kind || force.lastStage !== test.stage) {
      failures++;
      console.error(`FAIL forcing ${test.auction.join(' ')}: ` +
        `${force?.lastStage ?? '-'} ${force?.kind ?? '-'} versus ${test.stage} ${test.kind}.`);
    }
  }
  // The 2/1 game force persists through opener's nonforcing descriptive rebid, but
  // not after the partnership has reached game or the opponents have intervened.
  const original = forceCases[0]!;
  const { board: gameBoard } = makeRuleTestBoard({ description: 'Persistent 2/1 force',
    north: original.north, south: original.south, practiceAuction: original.auction });
  const gameSystem = original.system;
  const prefixes: { auction: Call[]; expected: string | null }[] = [
    { auction: ['1S','Pass','2D','Pass','2H'], expected: 'gameForce' },
    { auction: ['1S','Pass','2D','Pass','2H','Pass'], expected: 'gameForce' },
    { auction: ['1S','Pass','2D','Pass','2H','Double'], expected: null },
    { auction: ['1S','Pass','2D','Pass','2H','Pass','4S'], expected: null },
  ];
  for (const test of prefixes) {
    checks++;
    const kind = getOutstandingForce(gameBoard.dealer, test.auction, gameSystem)?.kind ?? null;
    if (kind !== test.expected) {
      failures++;
      console.error(`FAIL continuing 2/1 game force after ${test.auction.join(' ')}: ` +
        `${kind ?? '-'}, expected ${test.expected ?? '-'}.`);
    }
  }
  const balancing = BALANCING_TEST_DEALS.find((deal) =>
    deal.expectedBalancingCalls?.some((expected) => expected.ruleIds.includes('balance-takeout-double')))!;
  const { board: balancingBoard } = makeRuleTestBoard(balancing);
  checks++;
  const balancingForce = getOutstandingForce(balancingBoard.dealer,
    balancing.practiceAuction, defaultBiddingSystem);
  if (balancingForce?.kind !== 'oneRoundForce' || balancingForce.lastStage !== 'balancing') {
    failures++;
    console.error(`FAIL balancing Double: ${JSON.stringify(balancingForce)}.`);
  }
  console.log(`${failures} ***FAILURES***. further-slam and forcing-endpoint checks: ` +
    `${checks} targeted cases.\n`);
  return failures;
}
function runBiddingTurnStatusTests (): number {
  const { board } = makeRuleTestBoard({ description: 'Bidding-turn status smoke checks',
    north: { S: 'AQJ85', H: 'K74', D: 'A72', C: 'K8' },
    south: { S: 'K63', H: 'Q85', D: 'J64', C: 'T942' },
    practiceAuction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'] });
  let failures = 0;
  const examples: { auction: Call[]; kind: ReturnType<typeof getBiddingTurnStatus>['kind'] }[] = [
    { auction: [], kind: 'supported' },
    { auction: ['1S', 'Pass', '5D'], kind: 'noApplicableRule' },
    { auction: ['1S', 'Pass', '2S', 'Pass'], kind: 'supported' },
    { auction: ['1S', 'Pass', '2S', 'Pass', '4S', 'Pass', 'Pass'], kind: 'noModeledStage' },
    { auction: ['1S', 'Pass', '2S', 'Pass', '4S', 'Pass', 'Pass', 'Pass'], kind: 'auctionComplete' },
  ];
  for (const { auction, kind } of examples) {
    const actual = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
    if (actual.kind !== kind) {
      failures += 1;
      console.error(`FAIL coverage ${auction.join(' ')} expected ${kind}, got ${actual.kind}.`);
    }
  }
  const { board: boundaryBoard } = makeRuleTestBoard({
    description: 'Scope boundary at opener return after takeout Double',
    north: { S: 'K72', H: 'AKT96', D: 'Q53', C: '54' },
    south: { S: 'T98', H: 'QJ5', D: 'A96', C: '9732' },
    practiceAuction: ['1H', 'Double', 'Pass', 'Pass'] });
  // These have no modeled rule stage; auction entry no longer needs an intervening-turn exception.
  // Any legal call may be recorded, and stage selection uses the resulting actual auction.
  const intervening: { auction: Call[]; kind: ReturnType<typeof getBiddingTurnStatus>['kind'] }[] = [
    { auction: ['Pass', '1S', 'Pass', '5D'], kind: 'noApplicableRule' },
    { auction: ['1S', 'Pass', '2S', 'Pass', '3C'], kind: 'noModeledStage' },
    { auction: ['1S', 'Pass', '2S', '2D'], kind: 'noModeledStage' },
    { auction: ['1S', 'Pass', '2S', 'Pass', '3C', '2D'], kind: 'noModeledStage' },
  ];
  for (const { auction, kind } of intervening) {
    const status = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
    if (status.kind !== kind) {
      failures += 1;
      console.error(`FAIL unjudged turn ${auction.join(' ')}: expected ${kind}, got ${status.kind}.`);
    }
  }
  const boundary = getBiddingTurnStatus(boundaryBoard,
    ['1H', 'Double', 'Pass', 'Pass'], defaultBiddingSystem);
  if (boundary.kind !== 'scopeBoundary' ||
      boundary.rule.id !== 'opener-rebid-scope-boundary-after-takeout-double-pass-pass') {
    failures += 1;
    console.error(`FAIL existing scope boundary was not recognized: ${boundary.kind}.`);
  }
  console.log(`${failures} ***FAILURES***. Bidding-turn statuses: ${examples.length + intervening.length + 1} checks.\n`);
  return failures;
}
/// Regression for the former premature-termination bug: unsupported turns and explicit
/// boundaries do not prevent a legal physical auction from reaching later modeled decisions.
/// These check the evaluator/state path and auction legality; BidPanel is separately
/// responsible for disabling entry only when the auction or recorded practice is complete.
function runContinuousAuctionFeedbackTests (): number {
  const { board } = makeRuleTestBoard({
    description: 'Unjudged intermediate call progression',
    north: { S: 'AQJ85', H: 'K74', D: 'A72', C: 'K8' },
    south: { S: 'K63', H: 'Q85', D: 'J64', C: 'T942' },
    practiceAuction: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'],
  });
  const sequences: { name: string; calls: Call[] }[] = [
    { name: 'DONT Double asking sequence', calls: ['1NT', 'Double', 'Pass', '2C', 'Pass', '2H'] },
    { name: 'DONT two-suited sequence', calls: ['1NT', '2C', 'Pass', '2D', 'Pass', '2H'] },
    { name: 'strong 2NT Stayman', calls: ['2NT', 'Pass', '3C', 'Pass', '3S'] },
    { name: 'strong 2C waiting', calls: ['2C', 'Pass', '2D', 'Pass', '2H'] },
    { name: 'weak two natural defense', calls: ['2D', '2H', 'Pass', 'Pass'] },
    { name: 'competitive opener rebid', calls: ['1NT', '2H', 'Double', 'Pass', '2S'] },
    { name: 'unexpected fourth-seat competition', calls: ['1S', 'Pass', '2S', '3D', 'Pass'] },
    { name: 'uncontested raiser game try', calls: ['1S', 'Pass', '2S', 'Pass', '3D', 'Pass'] },
    { name: 'boundary does not end auction', calls: ['2NT', 'Pass', '3C', 'Pass', '3H', 'Pass', 'Pass', 'Pass'] },
  ];
  let failures = 0;
  let checked = 0;
  for (const test of sequences) {
    const auction: Call[] = [];
    for (const call of test.calls) {
      const status = getBiddingTurnStatus(board, auction, dontOnSystem);
      checked++;
      if (status.kind === 'auctionComplete' || !isLegalCall(call, auction)) {
        failures++;
        console.error(`FAIL continuous ${test.name}: ${call} unavailable after ${auction.join(' ')}.`);
        break;
      }
      auction.push(call);
    }
    if (test.name === 'boundary does not end auction' && !auctionIsComplete(auction)) {
      failures++;
      console.error('FAIL continuous: legal Passes did not complete the auction.');
    }
  }
  // Use the actual DONT and 2NT-Stayman fixture hands to verify feedback resumes after
  // intervening Passes, including a turn with no rule and one with an explicit scope boundary.
  const dontDeal = DONT_1NT_DEFENSE_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '1NT Double Pass 2C Pass 2H');
  const ntDeal = RESPONSE_AFTER_2NT_OPENING_TEST_DEALS.find((deal) =>
    deal.practiceAuction.join(' ') === '2NT Pass 3C');
  const expected: { deal: RuleTestDeal | undefined; stages: ReturnType<typeof getBiddingTurnStatus>['kind'][] }[] = [
    { deal: dontDeal,
      stages: ['supported', 'supported', 'noApplicableRule', 'supported',
        'noModeledStage', 'supported'] },
    { deal: ntDeal, stages: ['supported', 'scopeBoundary', 'supported'] },
  ];
  for (const test of expected) {
    if (test.deal === undefined) { failures++; continue; }
    const { board: fixtureBoard } = makeRuleTestBoard(test.deal);
    const auction: Call[] = [];
    for (const kind of test.stages) {
      const status = getBiddingTurnStatus(fixtureBoard, auction, dontOnSystem);
      checked++;
      if (status.kind !== kind) {
        failures++;
        console.error(`FAIL continuous fixture ${test.deal.description}: ` +
          `${auction.join(' ')} expected ${kind}, got ${status.kind}.`);
      }
      const call = test.deal.practiceAuction[auction.length];
      if (call === undefined || !isLegalCall(call, auction)) {
        failures++;
        console.error(`FAIL continuous fixture: call ${call} illegal after ${auction.join(' ')}.`);
        break;
      }
      auction.push(call);
    }
  }
  // Non-dealer opening and a scope boundary retain their status but cannot block Pass.
  for (const auction of [['Pass', '1S', 'Pass', '2S'], ['2NT'], ['1NT', 'Double']] as Call[][]) {
    checked++;
    const status = getBiddingTurnStatus(board, auction, dontOnSystem);
    if (status.kind === 'auctionComplete' || !isLegalCall('Pass', auction)) {
      failures++;
      console.error(`FAIL continuous: Pass blocked after ${auction.join(' ')}.`);
    }
  }
  // Continuing freely does not waive ordinary bridge legality or the 7NT maximum.
  for (const { input, auction } of [
    { input: '20H', auction: [] as Call[] },
    { input: '120NT', auction: [] as Call[] },
    { input: '1C', auction: ['1S'] as Call[] },
    { input: 'Double', auction: [] as Call[] },
  ]) {
    checked++;
    const call = normalizeCallInput(input);
    if (call !== null && isLegalCall(call, auction)) {
      failures++;
      console.error(`FAIL continuous: illegal input ${input} accepted after ${auction.join(' ')}.`);
    }
  }
  // Forcing source should still be identified with one opponent Pass after it, but not after
  // another call has been made by the forced bidder.
  const forceAuction: Call[] = ['1S','Pass','2D','Pass','2H','Pass','3S'];
  const { board: forcingBoard } = makeRuleTestBoard({
    description: 'Forcing rebid across opponent Pass',
    north: { S: 'AQJ85', H: 'K74', D: 'A72', C: 'K8' },
    south: { S: 'KT6', H: 'Q852', D: 'KQJ64', C: 'A' },
    practiceAuction: forceAuction,
  });
  const system = { ...dontOnSystem, twoLevelNewSuitResponse: 'twoOverOne' as const };
  const forceNow = getOutstandingForce(forcingBoard.dealer, forceAuction, system);
  const forceAfterPass = getOutstandingForce(forcingBoard.dealer, [...forceAuction, 'Pass'], system);
  const forceAfterReply = getOutstandingForce(forcingBoard.dealer, [...forceAuction, 'Pass', '4S'], system);
  checked += 3;
  if (forceNow?.kind !== 'gameForce' || forceAfterPass?.kind !== 'gameForce' ||
      forceAfterReply !== null) {
    failures++;
    console.error(`FAIL continuous forcing: ${forceNow?.kind}, ${forceAfterPass?.kind}, ${forceAfterReply?.kind}.`);
  }
  console.log(`${failures} ***FAILURES***. Continuous legal auctions: ${checked} checks.\n`);
  return failures;
}
/// Use recorded auction positions to verify a forcing obligation,
/// the hand's actual supported continuation, and delivery of the rejected-Pass reason.
/// Ordinary nonforcing advances, raises, and defensive Passes must not be flagged.
function runForcingContinuationPassTests (): number {
  let failures = 0;
  let checks = 0;
  const all = [...new Set(RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals))];
  const cases: { auction: Call[]; call: Call; ruleId: string;
    stage: 'openerRebid' | 'overcallerRebid' }[] = [
    { auction: ['2C','Pass','2D','Pass'], call: '2NT',
      ruleId: 'opener-rebid-2nt-after-2c-2d', stage: 'openerRebid' },
    { auction: ['2C','Pass','2D','Pass'], call: '2S',
      ruleId: 'opener-rebid-longest-suit-after-2c-2d', stage: 'openerRebid' },
    { auction: ['2S','Pass','2NT','Pass'], call: '3C',
      ruleId: 'opener-rebid-feature-after-weak-two-2nt-inquiry', stage: 'openerRebid' },
    { auction: ['2D','Pass','2NT','Pass'], call: '3NT',
      ruleId: 'opener-rebid-3nt-after-weak-two-2nt-inquiry', stage: 'openerRebid' },
    { auction: ['2D','Pass','2S','Pass'], call: '3S',
      ruleId: 'opener-rebid-raise-after-preempt-new-suit', stage: 'openerRebid' },
    { auction: ['3H','Pass','3S','Pass'], call: '4H',
      ruleId: 'opener-rebid-repeat-after-preempt-new-suit', stage: 'openerRebid' },
    { auction: ['1D','1S','Pass','2D','Pass'], call: '2S',
      ruleId: 'overcaller-rebid-cuebid-return', stage: 'overcallerRebid' },
    { auction: ['1D','1S','Pass','2H','Pass'], call: '3H',
      ruleId: 'overcaller-rebid-new-suit-support', stage: 'overcallerRebid' },
    { auction: ['1D','1S','2D','3D','Pass'], call: '3S',
      ruleId: 'overcaller-rebid-contested-suit-cue-return', stage: 'overcallerRebid' },
    { auction: ['1D','1S','2D','2H','Pass'], call: '3H',
      ruleId: 'overcaller-rebid-contested-suit-new-support', stage: 'overcallerRebid' },
    { auction: ['1D','1S','2D','Double','Pass'], call: '3C',
      ruleId: 'overcaller-rebid-contested-suit-responsive-suit', stage: 'overcallerRebid' },
    { auction: ['1D','Double','Pass','2D','Pass'], call: '2H',
      ruleId: 'overcaller-rebid-takeout-cue-suit', stage: 'overcallerRebid' },
    { auction: ['1H','Double','2H','Double','Pass'], call: '2S',
      ruleId: 'overcaller-rebid-takeout-responsive-suit', stage: 'overcallerRebid' },
    { auction: ['2H','Double','Pass','3H','Pass'], call: '3S',
      ruleId: 'overcaller-rebid-weak-two-double-cue-suit', stage: 'overcallerRebid' },
    { auction: ['2D','2H','Pass','2S','Pass'], call: '3S',
      ruleId: 'overcaller-rebid-weak-two-suit-new-support', stage: 'overcallerRebid' },
    { auction: ['2D','2H','Pass','3D','Pass'], call: '3H',
      ruleId: 'overcaller-rebid-weak-two-suit-cue-return', stage: 'overcallerRebid' },
  ];
  for (const item of cases) {
    checks++;
    const example = all.find((deal) => {
      if (deal.practiceAuction.slice(0, item.auction.length).join(' ') !==
          item.auction.join(' ')) return false;
      const board = makeRuleTestBoard(deal).board;
      const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
      return getApplicableCandidateCalls(evaluateUserCall('Pass', board,
        item.auction, system)).some((candidate) =>
          candidate.call === item.call && candidate.rule.id === item.ruleId);
    });
    if (example === undefined) {
      failures++;
      console.error(`FAIL missing forced-rebid case ${item.ruleId}.`);
      continue;
    }
    const board = makeRuleTestBoard(example).board;
    const system = { ...defaultBiddingSystem, ...example.requiredSystem };
    const rejected = evaluateUserCall('Pass', board, item.auction, system);
    const selected = getApplicableCandidateCalls(rejected);
    const reason = item.stage === 'openerRebid' ?
      getOpenerForcingRebidPassFailureLines(rejected) :
      getOvercallerForcingAdvancePassFailureLines(rejected);
    const seat = makeRuleEvalContext(board, item.auction, defaultBiddingSystem).seat;
    const displayed = getBidExplanationLines({
      title: 'Bid feedback', call: 'Pass', status: getBiddingTurnStatus(board, item.auction, system),
      result: rejected, handFacts: getHandFacts(board.deal[seat]),
      auctionLength: item.auction.length, previewLines: [], seatLabel: seat,
      recordedUnjudged: false,
    });
    if (rejected.userCallMatchingRules.length !== 0 ||
        !selected.some((candidate) => candidate.rule.id === item.ruleId &&
          candidate.call === item.call) || reason.length === 0 ||
        !reason.some((line) => line.includes(item.call) && line.includes(`[${item.ruleId}]`)) ||
        reason.some((line) => !displayed.includes(line))) {
      failures++;
      console.error(`FAIL forced-rebid explanation ${item.ruleId}.`);
    }
  }
  const controls: Call[][] = [
    ['1H','Pass','4H','Pass'],
    ['1C','Pass','1NT','Pass'],
    ['1D','1H','Pass','1S','Pass'],
    ['1D','1S','2D','Double'],
    ['2D','2H','Pass','3H','Pass'],
    ['2H','Double','Pass','2S','Pass'],
  ];
  for (const auction of controls) {
    checks++;
    const example = all.find((deal) => {
      if (deal.practiceAuction.slice(0, auction.length).join(' ') !== auction.join(' ')) {
        return false;
      }
      const board = makeRuleTestBoard(deal).board;
      const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
      return getApplicableCandidateCalls(evaluateUserCall('Pass', board, auction, system))
        .some((candidate) => candidate.call === 'Pass');
    });
    if (example === undefined) {
      failures++;
      console.error(`FAIL missing nonforcing control ${auction.join(' ')}.`);
      continue;
    }
    const board = makeRuleTestBoard(example).board;
    const system = { ...defaultBiddingSystem, ...example.requiredSystem };
    const result = evaluateUserCall('Pass', board, auction, system);
    if (result.userCallMatchingRules.length === 0 ||
        getOpenerForcingRebidPassFailureLines(result).length > 0 ||
        getOvercallerForcingAdvancePassFailureLines(result).length > 0) {
      failures++;
      console.error(`FAIL nonforcing Pass mislabeled ${auction.join(' ')}.`);
    }
  }
  // A forcing advance can legitimately reach a judgment boundary with no
  // qualifying concrete rebid. Explain that boundary, not an invented call.
  checks++;
  const boundary = all.find((deal) =>
    deal.practiceAuction.join(' ') === '1H 1S 2H 3C Pass');
  if (boundary === undefined) {
    failures++;
    console.error('FAIL missing forcing competitive judgment boundary.');
  } else {
    const board = makeRuleTestBoard(boundary).board;
    const auction = boundary.practiceAuction;
    const system = { ...defaultBiddingSystem, ...boundary.requiredSystem };
    const result = evaluateUserCall('Pass', board, auction, system);
    const status = getBiddingTurnStatus(board, auction, system);
    if (status.kind !== 'scopeBoundary' ||
        status.rule.id !== 'overcaller-rebid-contested-forcing-boundary' ||
        getApplicableCandidateCalls(result).length !== 0 ||
        getOvercallerForcingAdvancePassFailureLines(result).length !== 0) {
      failures++;
      console.error('FAIL invented a forced reply at judgment boundary.');
    }
  }
  console.log(`${failures} ***FAILURES***. Forcing continuation Pass: ` +
    `${checks} recorded-position checks.\n`);
  return failures;
}
/// Distinguish game placement from artificial game-level calls using the
/// existing, fully specified convention deals. Natural game must still discharge
/// a game force, including when the next turn has no dedicated evaluation rule.
/// An unmodeled preview can be shown during an opponent's turn; preserve the
/// evaluated forcing partnership and deliver correctly attributed guidance.
/// Unsupported-call descriptions are unjudged, not rejection decisions.
function runCrossStageExplanationIntegrationTests (): number {
  let checks = 0;
  let failures = 0;
  const deal = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals).find((item) =>
    item.practiceAuction.join(' ') === '1S Pass 2C Pass 2S Pass 4S');
  checks++;
  if (deal === undefined) {
    failures++;
    console.error('FAIL missing cross-stage 2/1 game-force deal.');
  } else {
    const board = makeRuleTestBoard(deal).board;
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const opponentTurn: Call[] = ['1S', 'Pass', '2C'];
    const partnerTurn: Call[] = [...opponentTurn, 'Pass'];
    const opposing = getOutstandingForce(board.dealer, opponentTurn, system);
    const own = getOutstandingForce(board.dealer, partnerTurn, system);
    const opposingGuidance = opposing === null ? [] :
      getOutstandingForceGuidance(opposing, 'W');
    const ownGuidance = own === null ? [] : getOutstandingForceGuidance(own, 'N');
    checks++;
    const opponentStatus = getBiddingTurnStatus(board, opponentTurn, system).kind;
    if ((opponentStatus !== 'supported' && opponentStatus !== 'scopeBoundary') ||
        opposing?.kind !== 'gameForce' || opposing.forcingSeat !== 'S' ||
        own?.kind !== 'gameForce' || own.forcingSeat !== 'S' ||
        opposingGuidance.length < 3 || ownGuidance.length < 3 ||
        opposingGuidance[1] === ownGuidance[1]) {
      failures++;
      console.error("FAIL cross-stage force attribution at the opponents' turn.");
    }
    // Normal entry and a practice substitution use the same unjudged-call builder
    // when no previous explanation preview was available.
    const otherStatuses: ReturnType<typeof getBiddingTurnStatus>[] = [
      getBiddingTurnStatus(board, [...opponentTurn, '3D'], system),
      { kind: 'noApplicableRule', stage: 'responding', hasAuctionTreatment: false },
      { kind: 'noApplicableRule', stage: 'responding', hasAuctionTreatment: true },
    ];
    for (const status of otherStatuses) {
      const delivered = getBidExplanationLines({ title: 'Unjudged call', call: 'Pass',
        status, result: null, handFacts: getHandFacts(board.deal.W),
        auctionLength: opponentTurn.length, previewLines: [],
        seatLabel: 'West', recordedUnjudged: false,
      });
      checks++;
      if (delivered[0] !== 'Unjudged call' || delivered.length < 2) {
        failures++;
        console.error(`FAIL unjudged-call delivery at ${status.kind}.`);
      }
    }
    const scope = getBiddingTurnStatus(board, ['2NT'], system);
    checks++;
    if (scope.kind !== 'scopeBoundary') {
      failures++;
      console.error('FAIL missing scope boundary for unjudged-call delivery.');
    } else {
      const delivered = getBidExplanationLines({ title: 'Boundary call', call: 'Pass',
        status: scope, result: null, handFacts: getHandFacts(board.deal.E),
        auctionLength: 1, previewLines: [], seatLabel: 'East', recordedUnjudged: false,
      });
      const specific = getRuleExplanationLines(scope.rule);
      checks++;
      if (delivered.length < 3 || specific.length === 0 ||
          !specific.every((line) => delivered.includes(line))) {
        failures++;
        console.error('FAIL cross-stage scope boundary explanation delivery.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Cross-stage explanation integration: ${checks} checks.\n`);
  return failures;
}
function runCrossStageForceTests (): number {
  let failures = 0;
  let checks = 0;
  const allDeals = RULE_TEST_DEAL_BUCKETS.flatMap((bucket) => bucket.deals);
  const cases: { name: string; auction: Call[]; before: number; after: number;
    kind: 'gameForce' | 'oneRoundForce' }[] = [
    { name: '1NT Texas spade transfer',
      auction: ['1NT', 'Pass', '4H', 'Pass', '4S'], before: 3, after: 5, kind: 'oneRoundForce' },
    { name: 'Jacoby 2NT artificial 3NT',
      auction: ['1S', 'Pass', '2NT', 'Pass', '3NT', 'Pass', '4S'], before: 6, after: 7, kind: 'oneRoundForce' },
    { name: 'splinter side-suit control',
      auction: ['1S', 'Pass', '4D', 'Pass', '4H', 'Pass', '4S'], before: 6, after: 7, kind: 'oneRoundForce' },
    { name: 'natural 1NT overcall Texas completion',
      auction: ['1D', '1NT', 'Pass', '4D', 'Pass', '4H'], before: 5, after: 6, kind: 'gameForce' },
  ];
  for (const test of cases) {
    checks++;
    const deal = allDeals.find((item) =>
      item.practiceAuction.join(' ') === test.auction.join(' '));
    if (deal === undefined) {
      failures++;
      console.error(`FAIL missing deal for ${test.name}.`);
      continue;
    }
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    const before = getOutstandingForce(board.dealer,
      test.auction.slice(0, test.before), system);
    const after = getOutstandingForce(board.dealer,
      test.auction.slice(0, test.after), system);
    const unanswered = test.auction.slice(0, test.before);
    const lastCall = unanswered.findLastIndex((call) => call !== 'Pass');
    const ended: Call[] = [...unanswered.slice(0, lastCall + 1), 'Pass', 'Pass', 'Pass'];
    const warning = getUnfulfilledForceAtAuctionEnd(board.dealer, ended, system);
    if (before?.kind !== test.kind || after !== null || warning?.kind !== test.kind ||
        warning.interveningCompetition) {
      failures++;
      console.error(`FAIL ${test.name}: before ${before?.kind ?? '-'}, ` +
        `after ${after?.kind ?? '-'}, ending ${warning?.kind ?? '-'}; expected ${test.kind} before reply.`);
    }
    if (test.kind === 'oneRoundForce' && test.before === 6) {
      // The actual delivered responder-Pass explanation must preserve the conventional
      // response obligation without claiming that game level has not been reached.
      checks++;
      const result = evaluateUserCall('Pass', board, unanswered, system);
      const lines = getBidExplanationLines({ title: 'Responder rebid', call: 'Pass',
        status: getBiddingTurnStatus(board, unanswered, system), result,
        handFacts: getHandFacts(board.deal[getNextSeat(board.dealer, unanswered)]),
        auctionLength: unanswered.length, previewLines: [], seatLabel: 'South', recordedUnjudged: false });
      if (result.forceViolatedByPass?.kind !== 'oneRoundForce' ||
          !lines.some((line) => line.includes('one-round force')) ||
          lines.some((line) => /game force (still applies|is not satisfied|remains)|has not yet bid at game/.test(line))) {
        failures++;
        console.error(`FAIL ${test.name}: misleading delivered Pass feedback.`);
      }
    }
  }
  checks++;
  const natural = allDeals.find((deal) =>
    deal.practiceAuction.join(' ') === '1S Pass 2D Pass 2H Pass 3S');
  if (natural === undefined) {
    failures++;
    console.error('FAIL missing 2/1 natural major continuation.');
  } else {
    const { board } = makeRuleTestBoard(natural);
    const system = { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' as const };
    const continued = [...natural.practiceAuction, 'Pass', '4S'] as Call[];
    if (getOutstandingForce(board.dealer, continued.slice(0, 7), system)?.kind !==
          'gameForce' || getOutstandingForce(board.dealer, continued, system) !== null) {
      failures++;
      console.error('FAIL natural game after unsupported continuation.');
    }
  }
  checks++;
  const completeDeal = allDeals.find((deal) =>
    deal.practiceAuction.join(' ') === '1H Pass Pass Pass');
  if (completeDeal === undefined) {
    failures++;
    console.error('FAIL missing completed bridge auction.');
  } else {
    const { board } = makeRuleTestBoard(completeDeal);
    if (getBiddingTurnStatus(board, completeDeal.practiceAuction,
          defaultBiddingSystem).kind !== 'auctionComplete' ||
        getBiddingTurnStatus(board, completeDeal.practiceAuction.slice(0, 3),
          defaultBiddingSystem).kind === 'auctionComplete') {
      failures++;
      console.error('FAIL practice ending versus real auction completion.');
    }
  }
  console.log(`${failures} ***FAILURES***. Cross-stage forces and endings: ` +
    `${checks} checks.\n`);
  return failures;
}
/// Reaching game is independent of whether the call is a supported bidding treatment.
/// Known conventional calls can still require a response after the game level is reached.
function runGameForceSatisfactionTests (): number {
  let failures = 0;
  let checks = 0;
  const check = (ok: boolean, description: string) => {
    checks++;
    if (! ok) {
      failures++;
      console.error(`FAIL game-force satisfaction: ${description}.`);
    }
  };
  const system = { ...defaultBiddingSystem, jumpShift: 'strong' as const };
  const prefix: Call[] = ['1S', 'Pass', '3C', 'Pass', '3H', 'Pass'];
  const { board } = makeRuleTestBoard({
    description: 'Reported strong jump shift with an unsupported game continuation',
    north: { S: 'AQ976', H: 'KQJ7', D: 'J3', C: '82' },
    east: { S: 'K', H: '865', D: 'Q98762', C: '543' },
    south: { S: 'J84', H: 'AT', D: 'AT', C: 'AKQJT7' },
    west: { S: 'T532', H: '9432', D: 'K54', C: '96' },
    practiceAuction: [...prefix, '4S'],
  });
  check(getOutstandingForce(board.dealer, prefix, system)?.kind === 'gameForce',
    'reported auction establishes a game force');
  // Include the game threshold for each denomination, both unsupported and known
  // game bids, and several higher game/slam bids.  No new bidding rules are implied.
  const cases: { call: Call; kind: 'gameForce' | null; known: boolean }[] = [
    { call: '3S', kind: 'gameForce', known: true },
    { call: '3NT', kind: null, known: false },
    { call: '4C', kind: 'gameForce', known: false },
    { call: '4D', kind: 'gameForce', known: false },
    { call: '4H', kind: null, known: true },
    { call: '4S', kind: null, known: true },
    { call: '4NT', kind: null, known: false },
    { call: '5C', kind: null, known: false },
    { call: '5D', kind: null, known: false },
    { call: '5H', kind: null, known: false },
    { call: '5NT', kind: null, known: false },
    { call: '6C', kind: null, known: false },
    { call: '7NT', kind: null, known: false },
  ];
  for (const test of cases) {
    const auction: Call[] = [...prefix, test.call];
    const meaning = getCallPublicMeaning(test.call,
      makeAuctionPublicContext(board.dealer, prefix, system), system);
    const result = evaluateUserCall(test.call, board, prefix, system);
    check(isLegalCall(test.call, prefix) && meaning.status === (test.known ? 'known' : 'unknown') &&
      (result.userCallMatchingRules.length > 0) === (test.call === '3S' || test.call === '4S'),
      `${test.call}: legality, public meaning and rule qualification`);
    for (const dealer of ['N', 'E'] as const) {
      for (const calls of [auction, [...auction, 'Pass'] as Call[]]) {
        check((getOutstandingForce(dealer, calls, system)?.kind ?? null) === test.kind &&
          (getOutstandingForce(dealer, calls, system, true)?.kind ?? null) === test.kind,
          `${dealer} dealer, ${calls.join(' ')}: immediate and historical force`);
      }
      check((getUnfulfilledForceAtAuctionEnd(dealer, [...auction, 'Pass', 'Pass', 'Pass'],
        system)?.kind ?? null) === test.kind, `${dealer} dealer, ${test.call}: auction-end force`);
    }
  }
  // Opposing game cannot satisfy our commitment; one's own subsequent game can,
  // despite the interference.  Do not recommend a mandatory competitive action.
  const competed: Call[] = ['1S', 'Pass', '3C', '3NT'];
  for (const dealer of ['N', 'E'] as const) {
    const historical = getOutstandingForce(dealer, competed, system, true);
    check(getOutstandingForce(dealer, competed, system) === null &&
      historical?.kind === 'gameForce' && historical.forcingSeat === getSeatAtOffset(dealer, 2),
      `${dealer} dealer: opposing game suspends immediate guidance but does not satisfy our force`);
    check(getUnfulfilledForceAtAuctionEnd(dealer, [...competed, 'Pass', 'Pass', 'Pass'],
      system) === null, `${dealer} dealer: no warning on defending opposing game`);
    const ownGame: Call[] = [...competed, '4S'];
    check(getOutstandingForce(dealer, ownGame, system, true) === null &&
      getUnfulfilledForceAtAuctionEnd(dealer, [...ownGame, 'Pass', 'Pass', 'Pass'], system) === null,
      `${dealer} dealer: our later game satisfies the prior force after competition`);
  }
  // Once the established commitment was satisfied, a higher-ranking call in a minor
  // is not a reason to report the old game force again, whether made by us or opponents.
  for (const auction of [
    [...prefix, '3NT', '4D'],
    [...prefix, '3NT', 'Pass', '4C'],
  ] as Call[][]) {
    check(getOutstandingForce('N', auction, system, true) === null &&
      getUnfulfilledForceAtAuctionEnd('N', [...auction, 'Pass', 'Pass', 'Pass'], system) === null,
      `${auction.join(' ')}: do not resurrect earlier game force`);
  }
  // An artificial game-level bid can make a known request even when it was the
  // first game-forcing call of the auction.  With the convention disabled a natural
  // game bid does not create that one-round force.
  const conventions: { auction: Call[]; settings?: Partial<BiddingSystem>;
    reply: Call; category: CallCategory }[] = [
    { auction: ['1NT', 'Pass', '4H'], reply: '4S', category: 'gameForcing',
      settings: { texasTransfers: true } },
    { auction: ['1S', 'Pass', '4H'], reply: '4S', category: 'gameForcing',
      settings: { splinters: true } },
    { auction: ['1S', 'Pass', '4NT'], reply: '5C', category: 'forcing' },
  ];
  for (const test of conventions) {
    const agreements = { ...system, ...test.settings };
    const meaning = getCallPublicMeaning(test.auction.at(-1)!,
      makeAuctionPublicContext('N', test.auction.slice(0, -1), agreements), agreements);
    const force = getOutstandingForce('N', [...test.auction, 'Pass'], agreements);
    check(meaning.status === 'known' && meaning.categories.includes('conventional') &&
      meaning.categories.includes(test.category) && force?.kind === 'oneRoundForce' &&
      force.forcingSeat === 'S' &&
      getOutstandingForceGuidance(force, 'N').some((line) => line.includes('one round')) &&
      getUnfulfilledForceAtAuctionEnd('N', [...test.auction, 'Pass', 'Pass', 'Pass'],
        agreements)?.kind === 'oneRoundForce',
      `${test.auction.join(' ')}: game level reached, known response obligation remains`);
    check(getOutstandingForce('N', [...test.auction, 'Pass', test.reply], agreements) === null,
      `${test.auction.join(' ')}: reply satisfies one-round force without modeling its meaning`);
  }
  const natural: Call[] = ['1NT', 'Pass', '4H'];
  const texasOff = { ...system, texasTransfers: false };
  check(getOutstandingForce('N', natural, texasOff) === null &&
    getUnfulfilledForceAtAuctionEnd('N', [...natural, 'Pass', 'Pass', 'Pass'], texasOff) === null,
    'natural 4H with Texas off does not require a response');
  console.log(`${failures} ***FAILURES***. Game-force satisfaction independent of public bid meaning: ` +
    `${checks} checks.\n`);
  return failures;
}

/// Keep the acting hand fixed while changing the earlier bidder's hand. A public force and
/// current feedback must be identical, but retrospective assessment of that earlier bid need not be.
function runPublicForceIsolationTests (): number {
  let failures = 0;
  let checks = 0;
  // Both responders have 11 HCP, but only the first privately intends to raise to game.
  const support: RuleTestDeal = {
    description: 'Private game-going support route', practiceAuction: ['1H', 'Pass', '1S', 'Pass'],
    north: { S: 'K8', H: 'AQJ72', D: 'AJ92', C: 'T8' },
    east: { S: 'Q753', H: '53', D: '54', C: 'KQJ96' },
    south: { S: 'J962', H: 'K986', D: 'K763', C: 'A' },
    west: { S: 'AT4', H: 'T4', D: 'QT8', C: '75432' },
  };
  const limit: RuleTestDeal = {
    ...support, description: 'Private limit-raise route instead',
    east: { S: 'Q753', H: '53', D: '754', C: 'KQJ6' },
    south: { S: 'J9642', H: 'K98', D: 'K63', C: 'A9' },
    west: { S: 'AT', H: 'T64', D: 'QT8', C: '75432' },
  };
  // A 13-HCP natural 2/1 response qualifies, while the 11-HCP response does not.
  const twoOverOne: RuleTestDeal = {
    description: 'Qualifying 2/1 response', practiceAuction: ['1S', 'Pass', '2C', 'Pass'],
    north: { S: 'AKJ85', H: '72', D: 'KQ94', C: '63' },
    east: { S: 'Q7', H: 'J964', D: '832', C: 'T954' },
    south: { S: '63', H: 'AQT3', D: 'A75', C: 'QJ82' },
    west: { S: 'T942', H: 'K85', D: 'JT6', C: 'AK7' },
  };
  const understrength: RuleTestDeal = {
    ...twoOverOne, description: 'Understrength 2/1 response',
    east: { S: '7', H: 'AJ964', D: 'A83', C: '9854' },
    south: { S: 'Q', H: 'QT3', D: 'T752', C: 'AQTJ2' },
    west: { S: 'T96432', H: 'K85', D: 'J6', C: 'K7' },
  };
  // Reverse with 17 HCP versus 14 HCP, holding the responder's entire hand fixed.
  const reverse: RuleTestDeal = {
    description: 'Qualifying reverse', practiceAuction: ['1C', 'Pass', '1H', 'Pass', '2D', 'Pass'],
    north: { S: 'AK', H: 'Q2', D: 'AKJ2', C: 'T8752' },
    east: { S: 'QJ76', H: 'AT3', D: '973', C: 'KJ4' },
    south: { S: '83', H: 'KJ76', D: 'Q854', C: '963' },
    west: { S: 'T9542', H: '9854', D: 'T6', C: 'AQ' },
  };
  const weakReverse: RuleTestDeal = {
    ...reverse, description: 'Understrength reverse',
    north: { ...reverse.north, S: 'A6' },
    east: { ...reverse.east!, S: 'KQJ7' },
  };
  const cases: { first: RuleTestDeal; second: RuleTestDeal; system: BiddingSystem;
    kind: 'gameForce' | 'oneRoundForce'; firstRule: string; secondRule: string | null }[] = [
    { first: support, second: limit, system: defaultBiddingSystem, kind: 'oneRoundForce',
      firstRule: 'respond-to-major-w/-four-card-support-13plus-bid-new-suit-then-raise',
      secondRule: 'respond-to-major-w/-support-limit-raise-three-card-new-suit-first' },
    { first: twoOverOne, second: understrength,
      system: { ...defaultBiddingSystem, twoLevelNewSuitResponse: 'twoOverOne' }, kind: 'gameForce',
      firstRule: 'respond-to-major-w/o-support-new-suit-two-level-two-over-one', secondRule: null },
    { first: reverse, second: weakReverse, system: defaultBiddingSystem, kind: 'oneRoundForce',
      firstRule: 'opener-rebid-reverse-after-minor-one-level-new-suit', secondRule: null },
  ];
  for (const test of cases) {
    const first = makeRuleTestBoard(test.first).board;
    const second = makeRuleTestBoard(test.second).board;
    const auction = test.first.practiceAuction;
    const seat = getNextSeat(first.dealer, auction);
    const system = test.system;
    const prefix = auction.slice(0, -2);
    const priorCall = auction[auction.length - 2]!;
    const firstPrior = evaluateUserCall(priorCall, first, prefix, system).userCallMatchingRules;
    const secondPrior = evaluateUserCall(priorCall, second, prefix, system).userCallMatchingRules;
    checks++;
    if (!firstPrior.some((rule) => rule.id === test.firstRule) ||
        (test.secondRule === null ? secondPrior.length !== 0 :
          !secondPrior.some((rule) => rule.id === test.secondRule)) ||
        secondPrior.some((rule) => rule.id === test.firstRule)) {
      failures++;
      console.error(`FAIL retrospective qualification contrast: ${test.first.description}.`);
    }
    const firstPass = evaluateUserCall('Pass', first, auction, system);
    const secondPass = evaluateUserCall('Pass', second, auction, system);
    const firstStatus = getBiddingTurnStatus(first, auction, system);
    const secondStatus = getBiddingTurnStatus(second, auction, system);
    checks++;
    if (JSON.stringify(first.deal[seat]) !== JSON.stringify(second.deal[seat]) ||
        JSON.stringify(firstPass) !== JSON.stringify(secondPass) ||
        JSON.stringify(firstStatus) !== JSON.stringify(secondStatus)) {
      failures++;
      console.error(`FAIL current assessment depends on earlier bidder's hand: ${test.first.description}.`);
    }
    const firstForce = getOutstandingForce(first.dealer, auction, system);
    const secondForce = getOutstandingForce(second.dealer, auction, system);
    checks++;
    if (firstForce === null || secondForce === null || firstForce.kind !== test.kind ||
        secondForce.kind !== test.kind ||
        JSON.stringify(getOutstandingForceGuidance(firstForce, seat)) !==
          JSON.stringify(getOutstandingForceGuidance(secondForce, seat))) {
      failures++;
      console.error(`FAIL public force or current guidance: ${test.first.description}.`);
    }
    const ended: Call[] = [...auction, 'Pass', 'Pass'];
    const firstEnd = getUnfulfilledForceAtAuctionEnd(first.dealer, ended, system);
    const secondEnd = getUnfulfilledForceAtAuctionEnd(second.dealer, ended, system);
    checks++;
    if (firstEnd?.kind !== test.kind || secondEnd?.kind !== test.kind ||
        firstEnd.interveningCompetition || secondEnd.interveningCompetition) {
      failures++;
      console.error(`FAIL public auction-end force: ${test.first.description}.`);
    }
    if (test.first === reverse) {
      const firstLines = getResponderForcingPassFailureLines(firstPass, 'responderRebid');
      const secondLines = getResponderForcingPassFailureLines(secondPass, 'responderRebid');
      checks++;
      if (firstPass.forceViolatedByPass?.kind !== test.kind || firstLines.length === 0 ||
          JSON.stringify(firstLines) !== JSON.stringify(secondLines)) {
        failures++;
        console.error('FAIL responder Pass feedback depends on opener qualifying for the reverse.');
      }
    }
    // The exercise can substitute a recorded call even when the bidder did not qualify for it.
    const recorded = getRecordedPracticeCorrection(prefix, 'Pass', auction);
    checks++;
    if (recorded !== priorCall ||
        getOutstandingForce(second.dealer, [...prefix, recorded, 'Pass'], system)?.kind !== test.kind) {
      failures++;
      console.error(`FAIL public force after recorded call substitution: ${test.first.description}.`);
    }
  }
  // The same printed response establishes different obligations only when agreements or actual
  // auction history change, not because earlier private qualification changes.
  const publicCases: { auction: Call[]; settings?: Partial<BiddingSystem>;
    kind: 'gameForce' | 'oneRoundForce' | null }[] = [
    { auction: ['1S', 'Pass', '2C', 'Pass'], kind: 'oneRoundForce' },
    { auction: ['Pass', 'Pass', '1S', 'Pass', '2C', 'Pass'],
      settings: { twoLevelNewSuitResponse: 'twoOverOne' }, kind: null },
    { auction: ['1S', 'Pass', '1NT', 'Pass'], settings: { majorOneNtResponse: 'forcing' },
      kind: 'oneRoundForce' },
    { auction: ['Pass', 'Pass', '1S', 'Pass', '1NT', 'Pass'], settings: { majorOneNtResponse: 'forcing' },
      kind: null },
    { auction: ['1C', 'Pass', '2H', 'Pass'], settings: { jumpShift: 'weak' }, kind: null },
    { auction: ['1C', 'Pass', '2H', 'Pass'], settings: { jumpShift: 'strong' }, kind: 'gameForce' },
    { auction: ['1H', '1S', 'Double', 'Pass', '3C', 'Pass'], kind: null },
    { auction: ['1NT', 'Pass', '4D', 'Pass'], settings: { texasTransfers: false }, kind: null },
    { auction: ['2H', '2NT', 'Pass', '4H', 'Pass'], kind: 'oneRoundForce' },
    { auction: ['2H', '2NT', 'Pass', '4H', 'Pass', '4S'], kind: null },
    { auction: ['2H', '2NT', 'Pass', '4H', 'Pass', '4S'], settings: { texasTransfers: false }, kind: null },
    { auction: ['1D', 'Double', 'Pass', 'Pass', 'Pass'], kind: null },
  ];
  for (const test of publicCases) {
    const system = { ...defaultBiddingSystem, ...test.settings };
    checks++;
    if ((getOutstandingForce('N', test.auction, system)?.kind ?? null) !== test.kind) {
      failures++;
      console.error(`FAIL public force agreement/context ${test.auction.join(' ')}.`);
    }
  }
  checks++;
  if (getUnfulfilledForceAtAuctionEnd('N', ['1D', 'Double', 'Pass', 'Pass', 'Pass'],
      defaultBiddingSystem) !== null) {
    failures++;
    console.error('FAIL doubled contract left for penalties is not an unmet one-round force.');
  }
  console.log(`${failures} ***FAILURES***. Public historical force isolation: ${checks} checks.\n`);
  return failures;
}

/// Verify actual auction context, not rendered sentence wording, for force endings
/// and for the distinction between unhandled auctions and unqualified hands.
function runEndingAndScopeStatusTests (): number {
  let failures = 0;
  let checks = 0;
  const lookup = (bucketId: string, oneBased: number) => {
    const deal = RULE_TEST_DEAL_BUCKETS.find((bucket) => bucket.id === bucketId)?.deals[oneBased - 1];
    if (deal === undefined) throw new Error(`Missing practice deal ${bucketId} #${oneBased}.`);
    const { board } = makeRuleTestBoard(deal);
    const system = { ...defaultBiddingSystem, ...deal.requiredSystem };
    return { board, system, deal };
  };
  {
    checks++;
    const { board, system, deal } = lookup('responder-rebid-after-two-over-one', 6);
    const naturalNt = [...deal.practiceAuction, 'Pass', '3NT'] as Call[];
    if (getOutstandingForce(board.dealer, deal.practiceAuction, system)?.kind !==
          'gameForce' || getOutstandingForce(board.dealer, naturalNt, system) !== null) {
      failures++;
      console.error('FAIL natural 3NT after 2/1 natural 2NT should reach game.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...naturalNt, 'Pass', 'Pass', 'Pass'], system)?.kind === 'gameForce') {
      failures++;
      console.error('FAIL natural 3NT completed auction must honor game force.');
    }
  }
  {
    const { board, system, deal } = lookup('responder-rebid-after-two-over-one', 2);
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...deal.practiceAuction, 'Pass', 'Pass', 'Pass'], system)?.kind !== 'gameForce') {
      failures++;
      console.error('FAIL game force ended below game must remain visible.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...deal.practiceAuction, 'Pass', '4S', 'Pass', 'Pass', 'Pass'], system)?.kind === 'gameForce') {
      failures++;
      console.error('FAIL natural four-spade game must satisfy game force.');
    }
  }
  {
    checks++;
    const { board, system } = lookup('major-jacoby-2nt', 1);
    const artificial = ['1S', 'Pass', '2NT', 'Pass', '3NT', 'Pass', 'Pass', 'Pass'] as Call[];
    if (getUnfulfilledForceAtAuctionEnd(board.dealer, artificial, system)?.kind !== 'oneRoundForce') {
      failures++;
      console.error('FAIL artificial Jacoby 3NT reached game but still requires a response.');
    }
  }
  {
    checks++;
    const { board, system } = lookup('overcall-weak-two-defense', 1);
    const status = getBiddingTurnStatus(board, ['2H', 'Double'], system);
    if (status.kind !== 'noApplicableRule' || status.hasAuctionTreatment) {
      failures++;
      console.error('FAIL weak-two interference should be an untreated response auction.');
    }
  }
  {
    checks++;
    const { board, system, deal } = lookup('opener-after-interference', 6);
    const status = getBiddingTurnStatus(board, deal.practiceAuction, system);
    if (status.kind !== 'noApplicableRule' || !status.hasAuctionTreatment) {
      failures++;
      console.error('FAIL hand with tested but unqualified calls must be distinct.');
    }
  }
  // An established 2/1 game force remains historical evidence after competition,
  // but the app must not infer whether to bid, Double, or defend.
  {
    const { board, system } = lookup('responder-rebid-after-two-over-one', 6);
    const starting: Call[] = ['1S', 'Pass', '2C'];
    checks++;
    const source = evaluateUserCall('2C', board, starting.slice(0, 2), system);
    if (!source.userCallMatchingRules.some((rule) =>
        rule.callCategory?.includes('gameForcing') === true)) {
      failures++;
      console.error('FAIL missing evaluated 2/1 game-force source.');
    }
    const competed: Call[] = [...starting, '2H', 'Pass', 'Pass', 'Pass'];
    checks++;
    const warning = getUnfulfilledForceAtAuctionEnd(board.dealer, competed, system);
    if (warning?.kind !== 'gameForce' || !warning.interveningCompetition) {
      failures++;
      console.error('FAIL historical 2/1 force lost after opposing 2H.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...starting, '2H', 'Double', 'Pass', 'Pass', 'Pass'], system) !== null) {
      failures++;
      console.error('FAIL doubled competitive partscore needs judgment, not a game warning.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...starting, '4H', 'Pass', 'Pass', 'Pass'], system) !== null) {
      failures++;
      console.error('FAIL opposing game should not be labeled an unmet game force.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...starting, 'Pass', '4S', 'Pass', 'Pass', 'Pass'], system) !== null) {
      failures++;
      console.error('FAIL natural major game satisfies the prior 2/1 force.');
    }
    checks++;
    if (getUnfulfilledForceAtAuctionEnd(board.dealer,
          [...starting, '2H', 'Pass', 'Pass'], system) !== null) {
      failures++;
      console.error('FAIL do not report an auction-end violation before completion.');
    }
  }
  // Jordan 2NT is forcing for one round, but not automatically game forcing.
  // Its partner's Pass after an opponent Pass can end the auction legally
  // without satisfying the partnership's commitment.
  {
    const jordan = RESPONDER_AFTER_TAKEOUT_DOUBLE_TEST_DEALS.find((deal) =>
      deal.practiceAuction.join(' ') === '1D Double 2NT');
    checks++;
    if (jordan === undefined) {
      failures++;
      console.error('FAIL missing evaluated Jordan 2NT source.');
    } else {
      const { board } = makeRuleTestBoard(jordan);
      const forcing = evaluateUserCall('2NT', board, ['1D', 'Double'],
        defaultBiddingSystem).userCallMatchingRules;
      if (!forcing.some((rule) => rule.callCategory?.includes('forcing') === true)) {
        failures++;
        console.error('FAIL Jordan 2NT should establish a one-round force.');
      }
      checks++;
      const ended: Call[] = ['1D', 'Double', '2NT', 'Pass', 'Pass', 'Pass'];
      const warning = getUnfulfilledForceAtAuctionEnd(board.dealer, ended, defaultBiddingSystem);
      if (warning?.kind !== 'oneRoundForce' || warning.interveningCompetition) {
        failures++;
        console.error('FAIL one-round Jordan force was dropped on auction completion.');
      }
      checks++;
      const answered: Call[] = ['1D', 'Double', '2NT', 'Pass',
        '3D', 'Pass', 'Pass', 'Pass'];
      if (getUnfulfilledForceAtAuctionEnd(board.dealer, answered, defaultBiddingSystem) !== null) {
        failures++;
        console.error('FAIL a Jordan force already answered by opener must not warn.');
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Ending and unsupported-stage guidance: ${checks} checks.\n`);
  return failures;
}

//// Game placement after natural minor raises

/// Synthetic hands isolate the revised placement requirements from the prior bids.
/// The two added practice deals separately validate the complete setup auctions.
function runMinorRaisePlacementTests (): number {
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = (['N', 'E', 'S', 'W'] as const).flatMap((seat) => source.deal[seat].cards);
  const cases: { hand: Record<Suit, string>; auction: Call[]; calls: Call[] }[] = [
    { hand: { S: 'K97', H: '', D: 'AJT65', C: 'AQ654' }, auction: ['1D', 'Pass', '3D', 'Pass'], calls: ['5D'] },
    { hand: { S: 'K97', H: '', D: 'AJT65', C: 'AQ654' }, auction: ['1D', 'Pass', '2D', 'Pass'], calls: ['Pass'] },
    { hand: { S: 'K84', H: 'A72', D: 'QJ92', C: 'A85' }, auction: ['1D', 'Pass', '3D', 'Pass'], calls: ['3NT'] },
    { hand: { S: 'K84', H: 'A72', D: 'AQJ92', C: '82' }, auction: ['1D', 'Pass', '3D', 'Pass'], calls: [] },
    { hand: { S: '842', H: 'AQ2', D: 'KJ98', C: 'A43' }, auction: ['1D', 'Pass', '3D', 'Pass'], calls: ['3NT'] },
    { hand: { S: 'A', H: 'K7', D: 'Q82', C: 'AKQJ864' }, auction: ['1C', 'Pass', '2C', 'Pass'], calls: ['3NT', '5C'] },
    { hand: { S: 'A', H: 'K7', D: 'Q82', C: 'AKJ9864' }, auction: ['1C', 'Pass', '2C', 'Pass'], calls: ['5C'] },
    { hand: { S: '', H: 'KQ7', D: 'A82', C: 'AKQJ864' }, auction: ['1C', 'Pass', '2C', 'Pass'], calls: ['5C'] },
    { hand: { S: 'AQ84', H: 'KJ72', D: 'KQ92', C: '5' }, auction: ['1D', 'Pass', '3D', 'Pass'], calls: [] },
    { hand: { S: 'K7', H: 'A2', D: 'K8', C: 'AKQJ864' }, auction: ['1C', 'Pass', '2C', 'Pass'], calls: ['3NT'] },
    { hand: { S: 'A', H: 'K7', D: 'Q82', C: 'AKQJ864' }, auction: ['1C', 'Pass', '2C', '2H'], calls: ['5C'] },
  ];
  let failures = 0;
  for (const test of cases) for (const prefix of [[], ['Pass']] as Call[][]) {
    const auction = [...prefix, ...test.auction];
    const cards = deck.filter((card) => test.hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !test.hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid minor placement test hand');
    const seat = getNextSeat('N', auction);
    for (const reverse of [false, true]) {
      const rest = reverse ? remaining.slice().reverse() : remaining;
      const deal = {} as Board['deal'];
      let offset = 0;
      for (const player of ['N', 'E', 'S', 'W'] as const) {
        if (player === seat) deal[player] = { cards };
        else { deal[player] = { cards: rest.slice(offset, offset + 13) }; offset += 13; }
      }
      const board: Board = { dealer: 'N', deal };
      const result = evaluateCurrentContextRules(board, auction, defaultBiddingSystem);
      const calls = [...new Set(getApplicableCandidateCalls(result).map((candidate) => candidate.call))].sort();
      const status = getBiddingTurnStatus(board, auction, defaultBiddingSystem);
      const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', auction, defaultBiddingSystem), defaultBiddingSystem);
      if (JSON.stringify(calls) !== JSON.stringify([...test.calls].sort()) ||
          status.kind !== (test.calls.length === 0 ? 'scopeBoundary' : 'supported') ||
          meaning.status !== 'known' || !meaning.categories.includes('natural')) {
        failures++;
        console.error(`FAIL minor placement: ${auction.join(' ')} ${JSON.stringify(test.hand)}; expected ${test.calls.join(', ')}, got ${calls.join(', ')} (${status.kind}).`);
      }
    }
  }
  console.log(`${failures} ***FAILURES***. Minor-raise game placement: ${cases.length * 4} checks (shape, stoppers, solid suit, fit, interference and private-hand isolation).`);
  return failures;
}

//// Opener acceptance of natural 2NT invitations

/// Isolate current-hand suitability, promised stoppers, and historical call meanings.
function runOpenerNaturalTwoNtAcceptanceTests (): number {
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = (['N', 'E', 'S', 'W'] as const).flatMap((seat) => source.deal[seat].cards);
  const quiet: Call[] = ['1C', 'Pass', '2NT', 'Pass'];
  const direct: Call[] = ['1D', '1H', '2NT', 'Pass'];
  const sandwich: Call[] = ['1C', 'Pass', '2NT', '3S'];
  const cases: { hand: Record<Suit, string>; auction: Call[]; accepts: boolean;
    promised: Suit[]; excluded: Suit | null; boundary?: boolean; longMinor?: boolean }[] = [
    { hand: { S: 'K97', H: '', D: 'AJT65', C: 'AQ654' }, auction: ['1D', 'Pass', '2NT', 'Pass'], accepts: false, promised: [], excluded: 'D', boundary: true },
    { hand: { S: 'AK3', H: 'Q7', D: 'A9', C: 'QJ9864' }, auction: quiet, accepts: true, promised: [], excluded: 'C' },
    { hand: { S: 'AK3', H: 'J7', D: 'A9', C: 'QJ9864' }, auction: quiet, accepts: false, promised: [], excluded: 'C', boundary: true },
    { hand: { S: 'AQJ', H: 'AK84', D: '862', C: '753' }, auction: quiet, accepts: false, promised: [], excluded: null, boundary: true },
    { hand: { S: 'A', H: 'K7', D: 'Q82', C: 'AKQJ864' }, auction: quiet, accepts: true, promised: [], excluded: 'C', longMinor: true },
    { hand: { S: 'A', H: 'K7', D: 'Q82', C: 'AKJ9864' }, auction: quiet, accepts: false, promised: [], excluded: 'C', boundary: true },
    { hand: { S: 'KJ5', H: '2', D: 'AQJ965', C: 'K73' }, auction: direct, accepts: true, promised: ['H'], excluded: 'D' },
    { hand: { S: '2', H: 'KJ5', D: 'AQJ965', C: 'K73' }, auction: direct, accepts: false, promised: ['H'], excluded: 'D', boundary: true },
    { hand: { S: 'KJ5', H: '', D: 'AQJ965', C: 'K873' }, auction: direct, accepts: true, promised: ['H'], excluded: 'D' },
    { hand: { S: '', H: 'KJ5', D: 'AQJ965', C: 'K873' }, auction: direct, accepts: false, promised: ['H'], excluded: 'D', boundary: true },
    { hand: { S: 'K65', H: 'QT8', D: 'K6', C: 'AQ964' }, auction: sandwich, accepts: true, promised: [], excluded: 'C' },
    { hand: { S: '765', H: 'AQ8', D: 'K6', C: 'AKQ94' }, auction: sandwich, accepts: false, promised: [], excluded: 'C', boundary: true },
  ];
  let failures = 0;
  for (const test of cases) for (const prefix of [[], ['Pass']] as Call[][]) {
    const auction = [...prefix, ...test.auction];
    const cards = deck.filter((card) => test.hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !test.hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid NT acceptance test hand');
    const seat = getNextSeat('N', auction);
    let previousEvidence: string | undefined;
    for (const reverse of [false, true]) {
      const rest = reverse ? remaining.slice().reverse() : remaining;
      const deal = {} as Board['deal'];
      let offset = 0;
      for (const player of ['N', 'E', 'S', 'W'] as const) {
        if (player === seat) deal[player] = { cards };
        else { deal[player] = { cards: rest.slice(offset, offset + 13) }; offset += 13; }
      }
      const board: Board = { dealer: 'N', deal };
      const system = defaultBiddingSystem;
      const result = evaluateUserCall('3NT', board, auction, system);
      const candidate = result.ruleDiagnostics.flatMap((entry) => entry.candidates).find((item) =>
        item.call === '3NT' && item.callEvidence?.openerNtInvitation !== undefined);
      const protection = candidate?.callEvidence?.ntProtection;
      const evidence = JSON.stringify(candidate?.callEvidence);
      const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', auction, system), system);
      const finalAuction: Call[] = [...auction, '3NT', 'Pass', 'Pass', 'Pass'];
      const status = getBiddingTurnStatus(board, auction, system);
      if (candidate?.ruleApplies !== test.accepts || protection === undefined ||
          protection.excludedSuit !== test.excluded ||
          JSON.stringify(protection.holdings.filter((holding) => holding.partnerStopper).map((holding) => holding.suit)) !== JSON.stringify(test.promised) ||
          (test.longMinor === true && candidate.callEvidence?.openerNtInvitation?.longMinor !== true) ||
          (test.boundary === true && status.kind !== 'scopeBoundary') ||
          (previousEvidence !== undefined && evidence !== previousEvidence) ||
          meaning.status !== 'known' || !meaning.categories.includes('natural') || !meaning.categories.includes('signoff') ||
          getOutstandingForce('N', [...auction, '3NT'], system) !== null ||
          !auctionIsComplete(finalAuction) || getUnfulfilledForceAtAuctionEnd('N', finalAuction, system) !== null) {
        failures++;
        console.error(`FAIL NT acceptance: ${auction.join(' ')} ${JSON.stringify(test.hand)} (${status.kind}).`);
      }
      previousEvidence = evidence;
    }
  }
  console.log(`${failures} ***FAILURES***. Opener natural 2NT acceptance: ${cases.length * 4} checks (protection, public promises, evidence, force and ending).`);
  return failures;
}

//// Defensive natural NT continuations after a natural NT advance

/// Synthetic histories isolate the acting hand. The public advance, not partner's
/// hidden cards, supplies the stopper promises; earlier hands need not qualify.
function runDefensiveNtProtectionTests (): number {
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = (['N', 'E', 'S', 'W'] as const).flatMap((seat) => source.deal[seat].cards);
  const cases: { ruleId: string; hand: Record<Suit, string>; auction: Call[]; call: Call;
    qualifies: boolean; promised: Suit[]; excluded: Suit | null }[] = [
    { ruleId: 'overcaller-rebid-nt-invite',
      hand: { S: 'AQJ86', H: 'K72', D: '8', C: 'KQ64' },
      auction: ['1D', '1S', 'Pass', '1NT', 'Pass'], call: '2NT', qualifies: true,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-invite',
      hand: { S: 'AQJ86', H: '8', D: 'K72', C: 'KQ64' },
      auction: ['1D', '1S', 'Pass', '1NT', 'Pass'], call: '2NT', qualifies: false,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-game',
      hand: { S: 'AQJ86', H: 'K72', D: '8', C: 'KQ64' },
      auction: ['1D', '1S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-game',
      hand: { S: 'AQJ86', H: '8', D: 'K72', C: 'KQ64' },
      auction: ['1D', '1S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-game',
      hand: { S: 'AKQJ86', H: 'KQ7', D: '98', C: 'Q7' },
      auction: ['1D', '1S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-game',
      hand: { S: 'AKQJ86', H: 'KQ7', D: '98', C: 'J7' },
      auction: ['1D', '1S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-nt-game',
      hand: { S: 'AKQJ8', H: '874', D: 'AK', C: '963' },
      auction: ['1D', '1S', 'Pass', '1NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['D'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-contested-suit-nt-invite',
      hand: { S: 'KJ8', H: '', D: 'AKQJ86', C: 'J974' },
      auction: ['1C', '1D', '1H', '1NT', 'Pass'], call: '2NT', qualifies: true,
      promised: ['C', 'H'], excluded: 'D' },
    { ruleId: 'overcaller-rebid-contested-suit-nt-invite',
      hand: { S: 'KJ8', H: '', D: 'AKQJ86', C: 'J974' },
      auction: ['1C', '1D', 'Double', '1NT', 'Pass'], call: '2NT', qualifies: false,
      promised: ['C'], excluded: 'D' },
    { ruleId: 'overcaller-rebid-contested-suit-nt-game',
      hand: { S: 'KJ8', H: '', D: 'AKQJ86', C: 'J974' },
      auction: ['1C', '1D', '1H', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['C', 'H'], excluded: 'D' },
    { ruleId: 'overcaller-rebid-contested-suit-nt-game',
      hand: { S: 'KJ8', H: '', D: 'AKQJ86', C: 'J974' },
      auction: ['1C', '1D', 'Double', '2NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['C'], excluded: 'D' },
    { ruleId: 'overcaller-rebid-takeout-nt-invite',
      hand: { S: 'AQJ65', H: '', D: 'K864', C: 'KQJ8' },
      auction: ['1H', 'Double', 'Pass', '1NT', 'Pass'], call: '2NT', qualifies: true,
      promised: ['H'], excluded: null },
    { ruleId: 'overcaller-rebid-takeout-nt-game',
      hand: { S: 'AQJ65', H: '', D: 'K864', C: 'KQJ8' },
      auction: ['1H', 'Double', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['H'], excluded: null },
    { ruleId: 'overcaller-rebid-takeout-nt-game',
      hand: { S: 'AQJ65', H: 'KQJ8', D: 'AK84', C: '' },
      auction: ['1H', 'Double', 'Pass', '1NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['H'], excluded: null },
    { ruleId: 'overcaller-rebid-weak-two-double-nt-game',
      hand: { S: 'AQJ65', H: '', D: 'K864', C: 'KQJ8' },
      auction: ['2H', 'Double', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['H'], excluded: null },
    { ruleId: 'overcaller-rebid-weak-two-double-nt-game',
      hand: { S: 'AQJ65', H: 'KQJ8', D: 'AK84', C: '' },
      auction: ['2H', 'Double', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['H'], excluded: null },
    { ruleId: 'overcaller-rebid-weak-two-suit-nt-game',
      hand: { S: 'AQJ876', H: '', D: 'K72', C: 'KQ64' },
      auction: ['2H', '2S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: true,
      promised: ['H'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-weak-two-suit-nt-game',
      hand: { S: 'AQJ876', H: 'K72', D: '', C: 'KQ64' },
      auction: ['2H', '2S', 'Pass', '2NT', 'Pass'], call: '3NT', qualifies: false,
      promised: ['H'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-sandwich-invite-nt',
      hand: { S: 'AKQJ97', H: '9743', D: 'AJ', C: '4' },
      auction: ['1C', 'Pass', '1H', '1S', 'Pass', '1NT', 'Pass'], call: '2NT', qualifies: true,
      promised: ['C', 'H'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-sandwich-invite-nt',
      hand: { S: 'AKQJ97', H: 'AJ43', D: '7', C: '94' },
      auction: ['1C', 'Pass', '1H', '1S', 'Pass', '1NT', 'Pass'], call: '2NT', qualifies: false,
      promised: ['C', 'H'], excluded: 'S' },
    { ruleId: 'overcaller-rebid-sandwich-invite-nt',
      hand: { S: '2', H: 'AKQJ97', D: 'A974', C: 'J8' },
      auction: ['1C', 'Pass', '1D', '1H', '1S', '1NT', 'Pass'], call: '2NT', qualifies: true,
      promised: ['C', 'D', 'S'], excluded: 'H' },
  ];
  let failures = 0;
  for (const test of cases) for (const prefix of [[], ['Pass']] as Call[][]) {
    const auction = [...prefix, ...test.auction];
    const cards = deck.filter((card) => test.hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !test.hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid defensive NT test hand');
    const seat = getNextSeat('N', auction);
    let previousEvidence: string | undefined;
    for (const reverse of [false, true]) {
      const rest = reverse ? remaining.slice().reverse() : remaining;
      const deal = {} as Board['deal'];
      let offset = 0;
      for (const player of ['N', 'E', 'S', 'W'] as const) {
        if (player === seat) deal[player] = { cards };
        else { deal[player] = { cards: rest.slice(offset, offset + 13) }; offset += 13; }
      }
      const board: Board = { dealer: 'N', deal };
      const system = defaultBiddingSystem;
      const result = evaluateUserCall(test.call, board, auction, system);
      const candidate = result.ruleDiagnostics.find(({ rule }) => rule.id === test.ruleId)
        ?.candidates.find((item) => item.call === test.call);
      const protection = candidate?.callEvidence?.ntProtection;
      const evidence = JSON.stringify(candidate?.callEvidence);
      const meaning = getCallPublicMeaning(test.call, makeAuctionPublicContext('N', auction, system), system);
      const status = getBiddingTurnStatus(board, auction, system);
      const finalAuction: Call[] = [...auction, test.call, 'Pass', 'Pass', 'Pass'];
      // Preserve the older direct public-meaning behavior; sandwich invitations are known.
      const sandwich = test.ruleId === 'overcaller-rebid-sandwich-invite-nt';
      const calls = getApplicableCandidateCalls(result).map((item) => item.call);
      if (candidate?.ruleApplies !== test.qualifies || protection === undefined ||
          protection.passed !== test.qualifies || protection.excludedSuit !== test.excluded ||
          JSON.stringify(protection.holdings.filter((holding) => holding.partnerStopper)
            .map((holding) => holding.suit).sort()) !== JSON.stringify([...test.promised].sort()) ||
          (previousEvidence !== undefined && evidence !== previousEvidence) ||
          status.kind !== (test.qualifies ? 'supported' : 'scopeBoundary') ||
          calls.includes('Pass') || meaning.status !== (sandwich ? 'known' : 'unknown') ||
          (meaning.status === 'known' && !meaning.categories.includes('invitational')) ||
          getOutstandingForce('N', [...auction, test.call], system) !== null ||
          !auctionIsComplete(finalAuction) || getUnfulfilledForceAtAuctionEnd('N', finalAuction, system) !== null) {
        failures++;
        console.error(`FAIL defensive NT protection: ${test.ruleId}, ${auction.join(' ')}, ${JSON.stringify(test.hand)}.`);
      }
      previousEvidence = evidence;
    }
  }
  console.log(`${failures} ***FAILURES***. Defensive NT protection: ${cases.length * 4} checks across nine rules (public stoppers, qualification, evidence, scope and endings).`);
  return failures;
}

//// Natural game placement after a 2NT opening

/// Synthetic complete boards isolate responder's qualification and evidence from the other hands.
/// Physical histories also exercise public meanings even when a preceding call would not qualify.
function runTwoNtGamePlacementTests (): number {
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = (['N', 'E', 'S', 'W'] as const).flatMap((seat) => source.deal[seat].cards);
  const direct: Call[] = ['2NT', 'Pass'];
  const stayman: Call[] = ['2NT', 'Pass', '3C', 'Pass', '3D', 'Pass'];
  const transfer: Call[] = ['2NT', 'Pass', '3H', 'Pass', '3S', 'Pass'];
  const oneNtTransfer: Call[] = ['1NT', 'Pass', '2H', 'Pass', '2S', 'Pass'];
  const directId = 'respond-to-2nt-w/-3nt-4-10';
  const staymanId = 'responder-rebid-2nt-stayman-game-3nt';
  const transferId = 'responder-rebid-nt-transfer-game-3nt';
  const boundaryId = 'respond-to-2nt-boundary-void-game';
  const cases: { hand: Record<Suit, string>; auction: Call[]; id: string; qualifies: boolean;
    boundary?: string; alternative?: Call; config?: Partial<BiddingSystem> }[] = [
    { hand: { S: '85', H: 'T76', D: '52', C: 'KQT953' }, auction: direct, id: directId, qualifies: true },
    { hand: { S: '85', H: 'T76', D: '5', C: 'KQT9532' }, auction: direct, id: directId, qualifies: true },
    { hand: { S: '', H: 'T76', D: '852', C: 'KQT9532' }, auction: direct, id: directId,
      qualifies: false, boundary: boundaryId },
    { hand: { S: '', H: '976', D: 'T852', C: 'T95432' }, auction: direct, id: directId,
      qualifies: false, alternative: 'Pass' },
    { hand: { S: 'T985', H: '', D: '52', C: 'KQT9532' }, auction: direct, id: directId,
      qualifies: false, alternative: '3C' },
    { hand: { S: 'T9854', H: '', D: '52', C: 'KQT953' }, auction: direct, id: directId,
      qualifies: false, alternative: '3H' },
    { hand: { S: 'T98754', H: '', D: '52', C: 'KQT93' }, auction: direct, id: directId,
      qualifies: false, alternative: '4H' },
    { hand: { S: '', H: 'K8', D: 'Q852', C: 'KQT9532' }, auction: direct, id: directId,
      qualifies: false, alternative: '3C', config: { stayman: false } },
    { hand: { S: 'T985', H: '7', D: '852', C: 'KQT93' }, auction: stayman, id: staymanId, qualifies: true },
    { hand: { S: 'T985', H: '', D: '52', C: 'KQT9532' }, auction: stayman, id: staymanId,
      qualifies: false, boundary: 'responder-rebid-boundary-after-nt-stayman' },
    { hand: { S: 'T9854', H: 'KJ76', D: '52', C: 'T9' }, auction: stayman, id: staymanId,
      qualifies: false, boundary: 'responder-rebid-boundary-after-nt-stayman' },
    { hand: { S: 'T9854', H: 'KJ76', D: '52', C: 'T9' },
      auction: ['2NT', 'Pass', '3C', 'Pass', '3H', 'Pass'], id: staymanId,
      qualifies: false, alternative: '4H' },
    { hand: { S: 'T9854', H: '76', D: '52', C: 'KQT9' }, auction: transfer, id: transferId, qualifies: true },
    { hand: { S: 'T9854', H: 'T76', D: '52', C: 'KQT' }, auction: transfer, id: transferId, qualifies: true },
    { hand: { S: 'T9854', H: '7', D: '852', C: 'KQT9' }, auction: transfer, id: transferId,
      qualifies: false, boundary: 'responder-rebid-boundary-after-nt-transfer' },
    { hand: { S: 'T9854', H: 'KJ76', D: '52', C: 'T9' }, auction: transfer, id: transferId,
      qualifies: false, boundary: 'responder-rebid-boundary-after-nt-transfer' },
    { hand: { S: 'AQJ86', H: 'K7', D: '52', C: 'QJ93' }, auction: oneNtTransfer, id: transferId,
      qualifies: false, boundary: 'responder-rebid-boundary-after-nt-transfer' },
    { hand: { S: 'AQJ86', H: 'K73', D: '52', C: 'QJ9' }, auction: oneNtTransfer, id: transferId, qualifies: true },
  ];
  let failures = 0;
  for (const test of cases) for (const prefix of [[], ['Pass']] as Call[][]) {
    const auction = [...prefix, ...test.auction];
    const cards = deck.filter((card) => test.hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !test.hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid NT game test hand');
    const seat = getNextSeat('N', auction);
    const system = { ...defaultBiddingSystem, ...test.config };
    let previousEvidence: string | undefined;
    for (const reverse of [false, true]) {
      const rest = reverse ? remaining.slice().reverse() : remaining;
      const deal = {} as Board['deal'];
      let offset = 0;
      for (const player of ['N', 'E', 'S', 'W'] as const) {
        if (player === seat) deal[player] = { cards };
        else { deal[player] = { cards: rest.slice(offset, offset + 13) }; offset += 13; }
      }
      const board: Board = { dealer: 'N', deal };
      const result = evaluateUserCall('3NT', board, auction, system);
      const status = getBiddingTurnStatus(board, auction, system);
      const candidate = result.ruleDiagnostics.find(({ rule }) => rule.id === test.id)
        ?.candidates.find(({ call }) => call === '3NT');
      const evidence = JSON.stringify(candidate?.callEvidence);
      const facts = getHandFacts(board.deal[seat]);
      const conventional = candidate?.callEvidence?.conventionalResponderRebid;
      const noVoid = candidate?.callEvidence?.requirements?.find((item) =>
        item.kind === 'shapeProperty' && item.property === 'noVoid');
      const actualChecks = test.id === directId
        ? noVoid?.passed === (facts.voidCount === 0)
        : test.id === staymanId
          ? conventional?.noVoid === (facts.voidCount === 0) &&
            conventional?.noFiveCardMajor === !facts.hasFiveCardMajor
          : test.auction[0] === '2NT'
            ? conventional?.balancedOrSemiBalanced === facts.balancedOrSemiBalanced &&
              conventional?.noOtherFour === (facts.lengths.H < 4)
            : conventional?.balancedOrSemiBalanced === undefined;
      const calls = getApplicableCandidateCalls(result).map(({ call }) => call);
      const meaning = getCallPublicMeaning('3NT', makeAuctionPublicContext('N', auction, system), system);
      const finalAuction: Call[] = [...auction, '3NT', 'Pass', 'Pass', 'Pass'];
      const rule = result.userCallMatchingRules.find(({ id }) => id === test.id);
      const lines = rule !== undefined
        ? (test.id === directId ? getNotrumpPartnerResponseLines : getConventionalResponderRebidLines)(result, rule)
        : (test.id === directId ? getNotrumpPartnerResponseFailureLines : getConventionalResponderRebidFailureLines)(result);
      const delivered = getBidExplanationLines({ title: 'NT game placement', call: '3NT', status, result,
        handFacts: facts, auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false });
      const checkExplanation = test.qualifies || test.boundary !== undefined && test.auction[0] === '2NT';
      if (candidate?.ruleApplies !== test.qualifies || !actualChecks ||
          (previousEvidence !== undefined && previousEvidence !== evidence) ||
          (test.boundary !== undefined && (status.kind !== 'scopeBoundary' ||
            status.rule.id !== test.boundary || calls.length !== 0)) ||
          (test.alternative !== undefined && (!calls.includes(test.alternative) ||
            status.kind !== 'supported')) ||
          (test.qualifies && status.kind !== 'supported') ||
          (test.id === directId ? meaning.status !== 'known' || !meaning.categories.includes('signoff') :
            meaning.status !== 'unknown') ||
          getOutstandingForce('N', [...auction, '3NT'], system) !== null ||
          !auctionIsComplete(finalAuction) || getUnfulfilledForceAtAuctionEnd('N', finalAuction, system) !== null ||
          (checkExplanation && (lines.length === 0 || lines.some((line) => !delivered.includes(line))))) {
        failures++;
        console.error(`FAIL NT game placement: ${test.id}, ${auction.join(' ')}, ${JSON.stringify(test.hand)}.`);
      }
      previousEvidence = evidence;
    }
  }
  console.log(`${failures} ***FAILURES***. NT game placement: ${cases.length * 4} checks (shape, qualification, evidence, public meaning, scope and endings).`);
  return failures;
}

//// Strong opener NT game placement after a natural 1NT response

/// Isolate the bidder's actual protection from the public stopper promises. Synthetic
/// histories intentionally need not have qualified on the redistributed other hands.
function runOpenerNaturalOneNtGameTests (): number {
  const source = makeRuleTestBoard(OPENING_BID_TEST_DEALS[0]!).board;
  const deck = (['N', 'E', 'S', 'W'] as const).flatMap((seat) => source.deal[seat].cards);
  const quiet: Call[] = ['1D', 'Pass', '1NT', 'Pass'];
  const direct: Call[] = ['1D', '1S', '1NT', 'Pass'];
  const raised: Call[] = ['1D', '1S', '1NT', '2S'];
  const sandwich: Call[] = ['1D', 'Pass', '1NT', '2S'];
  const quietId = 'opener-rebid-3nt-after-minor-1nt';
  const directId = 'opener-rebid-3nt-after-overcall-natural-1nt';
  const sandwichId = 'opener-rebid-3nt-after-sandwich-minor-1nt';
  const quietBoundary = 'opener-rebid-boundary-after-minor-1nt-strong-nt';
  const cases: { hand: Record<Suit, string>; auction: Call[]; id: string; qualifies: boolean;
    call?: '2NT'; promised?: Suit[]; later?: boolean; excluded?: Suit | null;
    boundary?: string; alternative?: Call; protectionPass?: boolean }[] = [
    { hand: { S: 'J2', H: '32', D: 'AKQJ8', C: 'AKQ7' }, auction: quiet, id: quietId,
      qualifies: false, protectionPass: false, alternative: '3C' },
    { hand: { S: 'J2', H: '32', D: 'AKQJ98', C: 'AKQ' }, auction: quiet, id: quietId,
      qualifies: false, protectionPass: false, boundary: quietBoundary },
    { hand: { S: 'AK', H: 'KQ', D: 'AQJ982', C: 'J85' }, auction: quiet, id: quietId,
      qualifies: true, protectionPass: true },
    { hand: { S: 'Q2', H: 'AK', D: 'AQJ98', C: 'KQ74' }, auction: quiet, id: quietId,
      qualifies: true, protectionPass: true },
    { hand: { S: 'J2', H: 'AK', D: 'AQJ98', C: 'KQ74' }, auction: quiet, id: quietId,
      qualifies: false, protectionPass: false },
    { hand: { S: 'AK2', H: 'KQ2', D: 'AQJ8', C: 'J85' }, auction: quiet, id: quietId,
      qualifies: false, excluded: null },
    { hand: { S: 'AK', H: 'KQ', D: 'AKQJ98', C: 'J85' }, auction: quiet, id: quietId,
      qualifies: false, protectionPass: true },
    { hand: { S: '82', H: 'KQ', D: 'AKQJ8', C: 'KQJ7' }, auction: direct, id: directId,
      qualifies: true, promised: ['S'], protectionPass: true },
    { hand: { S: '82', H: 'KQ', D: 'AKQJ8', C: 'KQJ7' }, auction: raised, id: directId,
      qualifies: true, promised: ['S'], protectionPass: true },
    { hand: { S: '82', H: 'J2', D: 'AKQJ8', C: 'AKQ7' }, auction: direct, id: directId,
      qualifies: false, promised: ['S'], protectionPass: false,
      boundary: 'opener-rebid-scope-boundary-after-overcall-natural-1nt' },
    { hand: { S: 'K2', H: 'Q8', D: 'AQJ98', C: 'AKJ7' }, auction: sandwich, id: sandwichId,
      qualifies: true, later: true, protectionPass: true },
    { hand: { S: 'Q2', H: 'AK', D: 'AQJ98', C: 'KQ74' }, auction: sandwich, id: sandwichId,
      qualifies: false, later: false, protectionPass: true,
      boundary: 'opener-rebid-boundary-after-sandwich-1nt' },
    { hand: { S: 'K2', H: '82', D: 'AKJ98', C: 'AKQ7' }, auction: sandwich, id: sandwichId,
      qualifies: false, later: true, protectionPass: false,
      boundary: 'opener-rebid-boundary-after-sandwich-1nt' },
    { hand: { S: 'J2', H: '32', D: 'AKQJ8', C: 'AQJ7' }, auction: quiet,
      id: 'opener-rebid-2nt-after-minor-1nt', call: '2NT', qualifies: true },
    { hand: { S: 'J2', H: '32', D: 'AKQJ8', C: 'AQJ7' }, auction: direct,
      id: 'opener-rebid-2nt-after-overcall-natural-1nt', call: '2NT', qualifies: true },
    { hand: { S: 'K2', H: '82', D: 'AKJ98', C: 'AQJ7' }, auction: sandwich,
      id: 'opener-rebid-2nt-after-sandwich-1nt', call: '2NT', qualifies: true },
    { hand: { S: 'AKQJ8', H: 'AQ4', D: 'K72', C: '85' }, auction: ['1S', 'Pass', '1NT', 'Pass'],
      id: 'opener-rebid-2nt-after-major-1nt', call: '2NT', qualifies: true },
  ];
  let failures = 0;
  for (const test of cases) for (const prefix of [[], ['Pass']] as Call[][]) {
    const auction = [...prefix, ...test.auction];
    const cards = deck.filter((card) => test.hand[card.suit].includes(card.rank));
    const remaining = deck.filter((card) => !test.hand[card.suit].includes(card.rank));
    if (cards.length !== 13 || remaining.length !== 39) throw new Error('Invalid opener NT game test hand');
    const seat = getNextSeat('N', auction);
    const call = test.call ?? '3NT';
    let previousEvidence: string | undefined;
    for (const reverse of [false, true]) {
      const rest = reverse ? remaining.slice().reverse() : remaining;
      const deal = {} as Board['deal'];
      let offset = 0;
      for (const player of ['N', 'E', 'S', 'W'] as const) {
        if (player === seat) deal[player] = { cards };
        else { deal[player] = { cards: rest.slice(offset, offset + 13) }; offset += 13; }
      }
      const board: Board = { dealer: 'N', deal };
      const system = defaultBiddingSystem;
      const result = evaluateUserCall(call, board, auction, system);
      const candidate = result.ruleDiagnostics.find(({ rule }) => rule.id === test.id)
        ?.candidates.find((item) => item.call === call);
      const protection = candidate?.callEvidence?.ntProtection;
      const evidence = JSON.stringify(candidate?.callEvidence);
      const status = getBiddingTurnStatus(board, auction, system);
      const meaning = getCallPublicMeaning(call, makeAuctionPublicContext('N', auction, system), system);
      const calls = getApplicableCandidateCalls(result).map((item) => item.call);
      const finalAuction: Call[] = [...auction, call, 'Pass', 'Pass', 'Pass'];
      const stoppers = candidate?.callEvidence?.requirements?.filter((check) => check.kind === 'stopper') ?? [];
      const facts = getHandFacts(board.deal[seat]);
      const explanation = getBidExplanationLines({ title: 'NT game placement', call, status, result,
        handFacts: facts, auctionLength: auction.length, previewLines: [], seatLabel: seat, recordedUnjudged: false });
      const correctProtection = call === '2NT' ? protection === undefined : protection !== undefined &&
        protection.excludedSuit === (test.excluded === undefined ? 'D' : test.excluded) &&
        JSON.stringify(protection.holdings.filter((holding) => holding.partnerStopper)
          .map((holding) => holding.suit)) === JSON.stringify(test.promised ?? []) &&
        (test.protectionPass === undefined || protection.passed === test.protectionPass) &&
        (test.later === undefined ? stoppers.length === 0 : stoppers.length === 1 &&
          stoppers[0].kind === 'stopper' && stoppers[0].suit === 'S' && stoppers[0].passed === test.later);
      if (candidate?.ruleApplies !== test.qualifies || !correctProtection ||
          (previousEvidence !== undefined && evidence !== previousEvidence) ||
          (test.boundary !== undefined && (status.kind !== 'scopeBoundary' || status.rule.id !== test.boundary)) ||
          (test.alternative !== undefined && !calls.includes(test.alternative)) ||
          meaning.status !== 'known' || !meaning.categories.includes('natural') ||
          !meaning.categories.includes(call === '2NT' ? 'invitational' : 'signoff') ||
          getOutstandingForce('N', [...auction, call], system) !== null ||
          !auctionIsComplete(finalAuction) || getUnfulfilledForceAtAuctionEnd('N', finalAuction, system) !== null ||
          (call === '3NT' && explanation.some((line) => line.includes('Advancer\'s natural NT advance promised')))) {
        failures++;
        console.error(`FAIL opener natural 1NT game: ${test.id}, ${auction.join(' ')}, ${JSON.stringify(test.hand)}. ${status.kind}`);
      }
      previousEvidence = evidence;
    }
  }
  console.log(`${failures} ***FAILURES***. Opener natural 1NT game placement: ${cases.length * 4} checks (protection, unchanged invitations, public meanings, scope and endings).`);
  return failures;
}

runAllRuleTests();
