/// Responder's selected natural second decisions.
import type { BidRule } from './bidding-types';
import { refineSandwichResponderRebid, sandwichResponderRebidApplies, getSandwichResponderRebidInfo,
         sandwichResponderReverse, refineResponderOriginalOneLevelSuit, responderMinimumRepeatedSuitPassApplies,
         responderRepeatedSuitThreeNtApplies, responderSevenSpadeGameApplies,
         getResponderEconomicalSecondSuit, refineResponderEconomicalSuit,
         responderEconomicalDecisionApplies, getResponderStrongSecondSuit,
         responderStrongSecondSuitGameApplies, responderStrongSecondSuitGamePublicMeaning, responderStrongTwoNtThreeNtApplies,
         getResponderAfterMajorOneNt, refineResponderAfterMajorOneNt,
         responderAfterMajorOneNtApplies, getResponderAfterMajorOneNtStrong,
         responderAfterMajorOneNtStrongApplies, refineResponderAfterMajorOneNtStrongGame,
         responderAfterMinorOneNtApplies, getResponderAfterMinorOneNt, getResponderAfterMinorJumpRepeat,
         responderAfterMinorJumpRepeatApplies, getResponderStandardTwoLevel,
         refineResponderStandardTwoLevel, responderStandardTwoLevelApplies, responderStandardTwoLevelSlamInterest,
         getResponderTwoOverOne,
         refineResponderTwoOverOneSuit, responderTwoOverOneApplies, responderTwoOverOneGamePublicMeaning,
         responderTwoOverOneReachedGame, getResponderNtConvention,
         refineResponderNtConventionalMajor, responderNtConventionApplies, getResponderStrongTwoC,
         responderStrongTwoCDecisionApplies, refineResponderStrongTwoCMajorGame,
         getResponderMajorSupportConvention, responderMajorSupportConventionApplies,
         refineResponderSupportMajorGame, getResponderAfterMajorGameTry,
         refineResponderMajorGameTry, responderMajorGameTryApplies,
         getResponderAfterOpenerSplinter, refineResponderOpenerSplinterMajorGame,
         responderOpenerSplinterMajorGameApplies, getResponderAfterStrongJumpShift,
         responderMinorNewSuitGameNtApplies, negativeDoubleResponderNtPublicMeaning, responderNegativeDoubleGameNtApplies,
         responderAfterStrongJumpShiftApplies, responderStrongJumpShiftGamePublicMeaning,
         responderStrongJumpShiftMajorFitPublicMeaning, responderAfterOneNtMajorSlamControl } from './responder-rebidding-functions';

export const ResponderRebidRules: BidRule[] = [
  {
    id: 'responder-rebid-game-3nt-after-negative-double',
    kind: 'responderRebid',
    title: 'Place notrump game after a reviewed minimum negative-Double rebid',
    auctionContext: { stage: 'responderRebid', interference: 'suitOvercall', sandwichInterference: 'none',
                      openerLevel: 1, openerStrain: 'suit', responderCall: { kind: 'double' } },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    callRefinement: (calls, context) => ({ ...negativeDoubleResponderNtPublicMeaning(calls, context),
      telemetryLines: ['Select only a reviewed minimum NT or implied-minor continuation.'] }),
    deriveCallPublicMeaning: negativeDoubleResponderNtPublicMeaning,
    appliesWhen: responderNegativeDoubleGameNtApplies,
    meaning: 'Natural game placement with sufficient balanced values and suitable protection after opener’s reviewed minimum rebid.',
    guidance: ['A minimum 1NT rebid promises 12–14 HCP and an opposing stopper.  A cheapest implied-minor rebid instead shows a fit; the selected NT game window is 13–16 HCP with basic outside stoppers.',
               'Prefer exploring a known major fit; stronger hands may require slam judgment.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-negative-double-minimum',
    kind: 'scopeBoundary',
    title: 'Further judgment after a minimum negative-Double rebid',
    auctionContext: { stage: 'responderRebid', interference: 'suitOvercall', sandwichInterference: 'none',
                      openerLevel: 1, openerStrain: 'suit', responderCall: { kind: 'double' } },
    scopeBoundaryWhen: (context) => ({
      success: negativeDoubleResponderNtPublicMeaning(['3NT'], context).calls.length > 0,
      telemetryLines: ['Reviewed minimum rebid after negative Double; no selected game placement.'],
    }),
    meaning: 'The original negative Double has been answered.  Responder now decides whether to stop, invite, choose game or investigate slam.',
    guidance: ['Use the public strength or fit shown by opener, your actual support and outside stoppers.  A negative Double itself does not limit strength.',
               'Further partscore, invitation, major-fit and slam decisions in this competitive family require judgment.'],
  },
  //
  //// Selected strong 2C responder continuations (no slam bidding system)
  {
    id: 'responder-rebid-strong-2c-waiting-pass-2nt', kind: 'responderRebid',
    title: 'Pass a minimum balanced 2NT rebid after strong 2C waiting',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    calls: ['Pass'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => responderStrongTwoCDecisionApplies(call, context, 'passMinimumNt'),
    meaning: 'After 2C–2D–2NT, opener has shown 22–24 balanced HCP; with 0–2 HCP, 2NT may be the practical contract.',
    guidance: ['Unlike an unbalanced suit rebid by the strong opener, this 2NT rebid is nonforcing.'],
  },
  {
    id: 'responder-rebid-strong-2c-waiting-game-3nt', kind: 'responderRebid',
    title: 'Raise a balanced 22–24 HCP rebid to 3NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => responderStrongTwoCDecisionApplies(call, context, 'gameMinimumNt'),
    meaning: 'After 2C–2D–2NT, balanced 4–9 HCP ordinarily supplies enough for notrump game.',
    guidance: ['With exactly three HCP, a long suit or exceptional distribution, the game choice is borderline; ' +
               'do not treat the point threshold as a guarantee of nine tricks.'],
  },
  {
    id: 'responder-rebid-strong-2c-waiting-pass-3nt', kind: 'responderRebid',
    title: 'Pass a 25–27 HCP balanced 3NT game rebid after waiting',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    calls: ['Pass'], callCategory: ['signoff'],
    appliesWhen: (call, context) => responderStrongTwoCDecisionApplies(call, context, 'passGameNt'),
    meaning: 'Opener has placed the partnership in 3NT with 25–27 balanced HCP.',
    guidance: ['With substantial additional responder strength, do not assume game is the final contract.'],
  },
  {
    id: 'responder-rebid-strong-2c-positive-pass-3nt', kind: 'responderRebid',
    title: 'Accept a natural 3NT game after a positive strong 2C response',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    calls: ['Pass'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => responderStrongTwoCDecisionApplies(call, context, 'positiveGameNt'),
    meaning: 'A natural 3NT rebid has reached game after an 8+ HCP positive response.',
    guidance: ['This rule is limited to balanced minimum-positive hands; evaluate stronger ' +
               'hands and special suit fits individually for slam interest.'],
  },
  {
    id: 'responder-rebid-strong-2c-positive-major-game', kind: 'responderRebid',
    title: 'Raise opener’s fit for a positive major to game',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    calls: ['4H', '4S'], callRefinement: refineResponderStrongTwoCMajorGame,
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => responderStrongTwoCDecisionApplies(call, context, 'positiveMajorGame'),
    meaning: 'Opener raised responder’s positive five-card major with three-card support; game is forced.',
    guidance: ['The major fit is established. Larger positive holdings may justify further slam judgment.'],
  },
  {
    id: 'responder-rebid-boundary-after-strong-2c', kind: 'scopeBoundary',
    title: 'Strong 2C: forcing suit continuations and further slam judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2C'] },
    scopeBoundaryWhen: (context) => ({
      success: getResponderStrongTwoC(context) !== null,
      telemetryLines: ['Recognize the strong 2C response and opener’s first rebid.'],
    }),
    meaning: 'After 2C–2D, opener’s natural suit rebid remains forcing even with a weak responder. ' +
             'An immediate positive response makes the partnership game forcing.',
    guidance: ['Do not Pass a forcing suit rebid below game. Continue describing support, ' +
               'your longest suit or stoppers, without assuming an artificial waiting bid.',
               'The 28–30 HCP 4NT rebid after a waiting 2D is natural and quantitative, not Blackwood. ' +
               'Special distribution, a borderline 2NT game decision or slam interest requires judgment.'],
  },
  //// Jacoby 2NT and responder splinter: terminate in agreed major when appropriate.
  // Opener 3NT following Jacoby 2NT is an artificial medium-strength rebid, NOT a
  // proposed 3NT contract. The agreed major must remain trump.
  {
    id: 'responder-rebid-jacoby-2nt-major-game', kind: 'responderRebid',
    title: 'Return to major game after a descriptive Jacoby 2NT rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'majorGameForceWithSupport', value: 'jacoby2NT' },
    calls: ['4H', '4S'], callRefinement: refineResponderSupportMajorGame,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context, system) =>
      getResponderMajorSupportConvention(context, system)?.kind === 'jacoby2NT' ?
        refineResponderSupportMajorGame(calls, context, system) : { calls: [] },
    appliesWhen: (call, context, system) =>
      responderMajorSupportConventionApplies(call, context, system, 'returnToGame', 'jacoby2NT'),
    meaning: 'Choose game in the agreed major with an ordinary minimum game-force raise.',
    guidance: ['Opener’s 3NT shows medium strength by convention: it is not a natural 3NT signoff.',
               'After a strong 3M, descriptive shortness, or a side suit, slam prospects depend on ' +
               'working honors; a 4M game choice remains available if the level permits.'],
  },
  {
    id: 'responder-rebid-jacoby-2nt-pass-major-game', kind: 'responderRebid',
    title: 'Pass opener’s major game after Jacoby 2NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'majorGameForceWithSupport', value: 'jacoby2NT' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context, system) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderMajorSupportConvention(context, system)?.kind === 'jacoby2NT' && getSandwichResponderRebidInfo(context)?.rebid === `4${getSandwichResponderRebidInfo(context)?.openingSuit}` ? calls : []) }),
    appliesWhen: (call, context, system) =>
      responderMajorSupportConventionApplies(call, context, system, 'passGame', 'jacoby2NT'),
    meaning: 'Opener’s 4M has already fulfilled the Jacoby 2NT game force.',
    guidance: ['Higher values or working controls may make slam worth investigating.'],
  },
  {
    id: 'responder-rebid-boundary-after-jacoby-2nt', kind: 'scopeBoundary',
    title: 'Further game-force or slam judgment after Jacoby 2NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'majorGameForceWithSupport', value: 'jacoby2NT' },
    scopeBoundaryWhen: (context, system) => ({
      success: getResponderMajorSupportConvention(context, system)?.kind === 'jacoby2NT',
      telemetryLines: ['Check the artificial Jacoby 2NT game-force sequence.'],
    }),
    meaning: 'The four-card major fit is agreed and the auction is game forcing.',
    guidance: ['Opener’s 3NT is a medium-strength conventional message, not a notrump signoff.',
               'If opener has bid a side suit above four of the agreed major, returning to ' +
               'the major may require the five level. Do not invent an illegal 4M call.',
               'Further control bidding and slam decisions are outside executable coverage.'],
  },
  {
    id: 'responder-rebid-splinter-major-game', kind: 'responderRebid',
    title: 'Settle in agreed major game after a splinter continuation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'splinters', value: true },
    calls: ['4H', '4S'], callRefinement: refineResponderSupportMajorGame,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context, system) =>
      getResponderMajorSupportConvention(context, system)?.kind === 'splinter' ?
        refineResponderSupportMajorGame(calls, context, system) : { calls: [] },
    appliesWhen: (call, context, system) =>
      responderMajorSupportConventionApplies(call, context, system, 'returnToGame', 'splinter'),
    meaning: 'Responder’s splinter established the fit and game force; returning to 4M declines further slam exploration.',
    guidance: ['Consider how opener’s side-suit control works opposite responder’s shortness.'],
  },
  {
    id: 'responder-rebid-splinter-pass-major-game', kind: 'responderRebid',
    title: 'Pass agreed major game after opener declines a splinter slam try',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'splinters', value: true },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context, system) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderMajorSupportConvention(context, system)?.kind === 'splinter' && getSandwichResponderRebidInfo(context)?.rebid === `4${getSandwichResponderRebidInfo(context)?.openingSuit}` ? calls : []) }),
    appliesWhen: (call, context, system) =>
      responderMajorSupportConventionApplies(call, context, system, 'passGame', 'splinter'),
    meaning: 'Opener bid the agreed major game after the splinter. The partnership has reached game.',
  },
  {
    id: 'responder-rebid-boundary-after-splinter', kind: 'scopeBoundary',
    title: 'Further slam judgment after responder’s splinter',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major' },
    agreement: { setting: 'splinters', value: true },
    scopeBoundaryWhen: (context, system) => ({
      success: getResponderMajorSupportConvention(context, system)?.kind === 'splinter',
      telemetryLines: ['Check the natural major opening and responder double-jump splinter.'],
    }),
    meaning: 'The splinter established a game force, major support and shortness in the bid side suit.',
    guidance: ['Partner’s below-game control bid shows slam interest; do not Pass it.',
               'High-card values opposite responder’s short suit may be wasted. Where slam remains ' +
               'plausible, further control decisions are outside the chosen teaching scope.'],
  },
  //// After opener splinters in support of responder's suit
  // These are opener's artificial short-suit rebids, NOT responder's initial splinter
  // in support of opener's major (the preceding rules).  Either original opening suit
  // can qualify; the agreed major is responder's natural one-level suit or opener's
  // original major after a 2M simple raise.  Splinters are game-forcing.
  {
    id: 'responder-rebid-game-after-opener-splinter', kind: 'responderRebid',
    title: "Return to responder's agreed major game after opener's splinter",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit' },
    agreement: { setting: 'splinters', value: true },
    calls: ['4H', '4S'], callRefinement: refineResponderOpenerSplinterMajorGame,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOpenerSplinterMajorGame,
    appliesWhen: responderOpenerSplinterMajorGameApplies,
    meaning: "Opener's splinter shows a strong game-forcing raise of responder's major " +
             'and shortness in the side suit.  Ordinary responder values place game in the agreed major.',
    guidance: ["High cards in opener's short suit can be wasted opposite a singleton or void.",
               'Responder with unusually strong values may need slam investigation instead of an automatic game signoff.'],
  },
  {
    id: 'responder-rebid-boundary-after-opener-major-splinter', kind: 'scopeBoundary',
    title: "Additional slam judgment after opener's splinter agreeing responder's major",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit' },
    agreement: { setting: 'splinters', value: true },
    scopeBoundaryWhen: (context) => {
      const info = getResponderAfterOpenerSplinter(context);
      return { success: info !== null && (info.agreedSuit === 'H' || info.agreedSuit === 'S'),
        telemetryLines: ["Check for opener's uncontested splinter agreeing responder's major."] };
    },
    meaning: "Opener's splinter has established a game force and shown a short suit. " +
             'Responder with extra strength may need to explore slam rather than automatically stop in game.',
    guidance: ['Do not Pass a forcing splinter below game.  Slam evaluation depends on controls, ' +
               'working honors opposite the short suit, trump quality and distribution.'],
  },
  {
    id: 'responder-rebid-boundary-after-opener-minor-splinter', kind: 'scopeBoundary',
    title: "Judgment-dependent decisions after opener's splinter agreeing a minor",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'minor' },
    agreement: { setting: 'splinters', value: true },
    scopeBoundaryWhen: (context) => {
      const info = getResponderAfterOpenerSplinter(context);
      return { success: info !== null && (info.agreedSuit === 'C' || info.agreedSuit === 'D'),
        telemetryLines: ["Check for opener's splinter agreeing responder's one-level minor."] };
    },
    meaning: "Opener's splinter establishes a game force and a fit in responder's minor. " +
             'Choosing notrump, five of the minor or slam requires further judgment.',
    guidance: ['Do not Pass below game.  Minor-suit fits leave more room for notrump ' +
               'and slam decisions than a simple major-game return.'],
  },
  //// Responder after Stayman over a natural 1NT or 2NT opening
  // Keep these at the responder-rebid stage; they do not initiate a further auction stage.
  // The initial Stayman response already promises at least one four-card major and the
  // initial strength floor. Here the shown major must *actually* fit responder's hand.
  {
    id: 'responder-rebid-1nt-stayman-invite-2nt',
    kind: 'responderRebid', title: 'Invite 3NT when Stayman finds no major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['2NT'], callCategory: ['natural', 'invitational'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'staymanInviteNt'),
    meaning: 'No four-four major fit; invite game with 8–9 HCP opposite 15–17 (7–8 opposite 16–18).',
    guidance: ['Opener may accept with suitable maximum values.'],
  },
  {
    id: 'responder-rebid-1nt-stayman-game-3nt',
    kind: 'responderRebid', title: 'Choose 3NT after Stayman without a major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'staymanGameNt'),
    meaning: 'No discovered four-four major fit; choose notrump game with ordinary game-going values.',
  },
  {
    id: 'responder-rebid-1nt-stayman-invite-major',
    kind: 'responderRebid', title: 'Invite game in the Stayman major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['3H', '3S'],
    callRefinement: (calls, context) => refineResponderNtConventionalMajor(calls, context, 3),
    callCategory: ['natural', 'invitational'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'staymanInviteMajor'),
    meaning: 'Four-card support for the major opener showed; invite game with invitational strength.',
    guidance: ['Opener can Pass at three with a minimum or bid major game with suitable ' +
               'maximum values and a useful fit.'],
  },
  {
    id: 'responder-rebid-1nt-stayman-game-major',
    kind: 'responderRebid', title: 'Bid game in the Stayman major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderNtConventionalMajor(calls, context, 4),
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'staymanGameMajor'),
    meaning: 'Opener showed four of this major; responder has four or more, so choose major game.',
  },
  {
    id: 'responder-rebid-2nt-stayman-game-3nt',
    kind: 'responderRebid', title: 'Choose 3NT when 2NT Stayman finds no major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'stayman2NtGameNt'),
    meaning: 'With 4–10 HCP, no major fit, no void and no five-card major to explore, choose 3NT.',
  },
  {
    id: 'responder-rebid-2nt-stayman-game-major',
    kind: 'responderRebid', title: 'Choose major game after 2NT Stayman finds a fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['2NT'] },
    agreement: { setting: 'stayman', value: true },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderNtConventionalMajor(calls, context, 4),
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'stayman2NtGameMajor'),
    meaning: 'Bid four of the matched major opposite a 20–21 HCP 2NT opening.',
  },
  {
    id: 'responder-rebid-boundary-after-nt-stayman',
    kind: 'scopeBoundary', title: 'Further Stayman judgment or slam investigation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerStrain: 'NT' },
    agreement: { setting: 'stayman', value: true },
    scopeBoundaryWhen: (context) => ({
      success: getResponderNtConvention(context)?.convention === 'stayman',
      telemetryLines: ['Stayman response completed; check the selected natural continuations.'],
    }),
    meaning: 'Continue after Stayman according to the major fit and game strength.',
    guidance: ['With no matching major, consider a natural notrump invitation or game. With a ' +
               'matching four-card major, consider three of the major as an invitation after 1NT ' +
               'or four of the major to play with game values.',
               'After 2NT, a void or an unresolved five-card-or-longer major calls for further ' +
               'strain judgment when Stayman has not found a fit.',
               'Unusual distribution, alternative major-suit continuations, and slam ' +
               'investigation are outside these selected executable decisions.'],
  },
  //// Responder after opener completes a Jacoby major transfer
  {
    id: 'responder-rebid-nt-transfer-pass-weak',
    kind: 'responderRebid', title: 'Pass the completed major transfer with a weak hand',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerStrain: 'NT' },
    agreement: { setting: 'jacobyTransfers', value: true },
    calls: ['Pass'], callCategory: ['signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'transferPass'),
    meaning: 'Opener has completed the artificial transfer. With weak values, play the major partscore.',
  },
  {
    id: 'responder-rebid-1nt-transfer-invite-2nt',
    kind: 'responderRebid', title: 'Invite game in notrump after a five-card transfer',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'jacobyTransfers', value: true },
    calls: ['2NT'], callCategory: ['natural', 'invitational'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'transferInviteNt'),
    meaning: 'With a balanced five-card major and invitational values, offer opener a choice of games.',
    guidance: ['With three-card support opener may prefer the major; otherwise consider 2NT or 3NT.'],
  },
  {
    id: 'responder-rebid-1nt-transfer-invite-major',
    kind: 'responderRebid', title: 'Invite major game after transferring with six or more cards',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'jacobyTransfers', value: true },
    calls: ['3H', '3S'],
    callRefinement: (calls, context) => refineResponderNtConventionalMajor(calls, context, 3),
    callCategory: ['natural', 'invitational'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'transferInviteMajor'),
    meaning: 'A six-card major supports a natural invitation at the three level.',
    guidance: ['With the long major already known, opener decides whether to Pass or accept ' +
               'game according to the notrump range and the quality of the fit.'],
  },
  {
    id: 'responder-rebid-nt-transfer-game-3nt',
    kind: 'responderRebid', title: 'Offer 3NT after a five-card major transfer',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerStrain: 'NT' },
    agreement: { setting: 'jacobyTransfers', value: true },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'transferGameNt'),
    meaning: 'With game values, suitable notrump shape and only five in the transferred major, offer 3NT.',
    guidance: ['After 1NT, use balanced shape; after 2NT, balanced or semi-balanced shape ' +
               'is sufficient. The other major must have fewer than four cards.',
               'Opener can choose four of the major with three-card support.'],
  },
  {
    id: 'responder-rebid-nt-transfer-game-major-no-texas',
    kind: 'responderRebid', title: 'Bid major game after a completed transfer without Texas',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerStrain: 'NT' },
    agreement: { setting: 'jacobyTransfers', value: true },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderNtConventionalMajor(calls, context, 4),
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderNtConventionApplies(call, context, system, 'transferGameMajor'),
    meaning: 'With six or more cards and game strength, place the contract in the major.',
    guidance: ['With Texas enabled a direct Texas transfer is the fast game route; a Jacoby ' +
               'transfer followed by four of the major may convey additional slam interest.'],
  },
  {
    id: 'responder-rebid-boundary-after-nt-transfer',
    kind: 'scopeBoundary', title: 'Further Jacoby-transfer continuations',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerStrain: 'NT' },
    agreement: { setting: 'jacobyTransfers', value: true },
    scopeBoundaryWhen: (context) => ({
      success: getResponderNtConvention(context)?.convention === 'jacoby',
      telemetryLines: ['Completed Jacoby transfer; check selected continuations.'],
    }),
    meaning: 'A completed transfer establishes a natural major-suit option for responder.',
    guidance: ['Weak responder hands usually pass the completion; invitational hands with ' +
               'five majors may bid 2NT after 1NT, while six-card majors can invite at three.',
               'With Texas transfers enabled, the direct Texas route describes a routine ' +
               'six-card-major game signoff. A Jacoby transfer followed by four of that major ' +
               'can have a different, slam-interest meaning; this is not automatically recommended.',
               'Further slam-oriented, two-suited, and judgment-dependent continuations are ' +
               'outside the app’s teaching scope.'],
  },
  //// Responder after opener cooperates with direct 1NT-3M slam interest
  // The earlier 3M showed a long major and slam interest, not a Jacoby transfer.
  // Opener's cheapest side-suit control is a forcing descriptive bid.  No further
  // control-asking or slam-selection stage is implemented for responder here.
  {
    id: 'responder-rebid-boundary-after-1nt-direct-major-slam-control',
    kind: 'scopeBoundary',
    title: 'Further slam investigation after opener shows a side-suit control',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerCalls: ['1NT'] },
    agreement: { setting: 'jacobyTransfers', value: true },
    scopeBoundaryWhen: (context) => ({
      success: responderAfterOneNtMajorSlamControl(context),
      telemetryLines: ['Check an uncontested direct 1NT-3M slam try and side-control reply.'],
    }),
    meaning: 'Responder initiated a major-suit slam try and opener cooperated by showing ' +
             'an ace or king outside the agreed major.  The slam decision remains open.',
    guidance: ['Further control-showing, stopping in four of the agreed major, or choosing ' +
               'a slam requires judgment about controls, trump quality and overall playing strength.',
               'The app does not evaluate those further calls; do not treat opener\'s ' +
               'control bid as a signoff or an invitation to Pass.'],
  },
  //// Responder after a natural 2/1 game-forcing new-suit response
  // Opener's economical rebid has not released the game force.  These continuations
  // distinguish a selected game placement from a forcing, descriptive second bid.
  // On the descriptive bids, 'gameForcing' echoes the existing 2/1 commitment;
  // the rule does not create a separate obligation to reach game.
  {
    id: 'responder-rebid-two-over-one-opening-major-game',
    kind: 'responderRebid',
    title: "Choose game in opener's six-card major",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderTwoOverOneSuit(calls, context, 'openingGame'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => responderTwoOverOneGamePublicMeaning(calls, context, 'openingGame'),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'openingGame'),
    meaning: "With a known eight-card fit, choose game in opener's six-card major; the two-card preference is enough.",
  },
  //
  {
    id: 'responder-rebid-two-over-one-slow-major-raise',
    kind: 'responderRebid',
    title: "Show extra values and opener-major support without jumping to game",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['3H', '3S'],
    callRefinement: (calls, context) => refineResponderTwoOverOneSuit(calls, context, 'openingSlowRaise'),
    callCategory: ['natural', 'gameForcing'],
    deriveCallPublicMeaning: (calls, context) => getSandwichResponderRebidInfo(context) !== null &&
      !['repeatOpening', 'secondSuit', 'twoNt'].includes(getResponderTwoOverOne(context)?.kind ?? '')
        ? { calls: [] } : refineResponderTwoOverOneSuit(calls, context, 'openingSlowRaise'),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'openingSlowRaise'),
    meaning: "With three or more of opener's major and extras, a slow 3M raise remains forcing and leaves room to investigate slam.",
    guidance: ['Opener must continue toward game. With the fit established, assess working controls ' +
               'and playing strength before choosing game or exploring higher.'],
  },
  //
  {
    id: 'responder-rebid-two-over-one-discovered-major-game',
    kind: 'responderRebid',
    title: 'Choose major game after opener reveals a four-card major',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderTwoOverOneSuit(calls, context, 'secondMajorGame'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => responderTwoOverOneGamePublicMeaning(calls, context, 'secondMajorGame'),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'secondMajorGame'),
    meaning: 'After opener naturally shows four cards in a new major, four-card responder support establishes game.',
  },
  //
  {
    id: 'responder-rebid-two-over-one-repeat-long-suit',
    kind: 'responderRebid',
    title: 'Describe a six-card responder suit while preserving the game force',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['3C', '3D', '3H'],
    callRefinement: (calls, context) => refineResponderTwoOverOneSuit(calls, context, 'repeatResponse'),
    callCategory: ['natural', 'gameForcing'],
    deriveCallPublicMeaning: (calls, context) => getSandwichResponderRebidInfo(context) !== null &&
      !['repeatOpening', 'secondSuit', 'twoNt'].includes(getResponderTwoOverOne(context)?.kind ?? '')
        ? { calls: [] } : refineResponderTwoOverOneSuit(calls, context, 'repeatResponse'),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'repeatResponse'),
    meaning: 'Natural six-card suit without an upper strength limit; unlike Standard, a 3-level repetition is forcing to game.',
    guidance: ['Opener must not Pass below game. Support the long suit when suitable or ' +
               'continue describing shape and notrump suitability; the final strain is unresolved.'],
  },
  //
  {
    id: 'responder-rebid-two-over-one-raise-opening-diamonds',
    kind: 'responderRebid',
    title: 'Show diamond support economically in the 2/1 game force',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: ['none', 'other'],
                      responderRebidAfterSandwich: 'gameForcing', auction: ['1D', '2C', '2D'] },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['3D'], callCategory: ['natural', 'gameForcing'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getResponderTwoOverOne(context) === null ? [] : calls }),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'openingMinorRaise'),
    meaning: 'Confirm diamond support opposite five or more diamonds without limiting strength. The previously established game force remains active.',
    guidance: ['Keep room to investigate notrump, a minor game or slam rather than jumping to five diamonds.'],
  },
  //
  {
    id: 'responder-rebid-two-over-one-game-3nt',
    kind: 'responderRebid',
    title: 'Place the game in notrump with balance and unbid-suit stoppers',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getResponderTwoOverOne(context) === null ? [] : calls }),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'gameNt'),
    meaning: 'With suitable balanced game values, stoppers, and no known major fit, choose 3NT.',
  },
  //
  {
    id: 'responder-rebid-two-over-one-forcing-2nt',
    kind: 'responderRebid',
    title: 'Describe a balanced hand economically without releasing the game force',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['2NT'], callCategory: ['natural', 'gameForcing'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getResponderTwoOverOne(context) === null ? [] : calls }),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'forcingNt'),
    meaning: 'A natural 2NT rebid describes a balanced hand without limiting strength and remains game forcing; ' +
             'no unbid-suit stopper is promised and opener must continue.',
    guidance: ['Opener should further describe suit length, a fit, or notrump suitability. ' +
               'Neither partner may stop below game under this 2/1 agreement.'],
  },
  //
  {
    id: 'responder-rebid-two-over-one-pass-reached-game',
    kind: 'responderRebid',
    title: "Accept opener's natural game after a 2/1 game force",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (responderTwoOverOneReachedGame(context) ? calls : []) }),
    appliesWhen: (call, context) => responderTwoOverOneApplies(call, context, 'passReachedGame'),
    meaning: 'Opener has placed the partnership in a natural game. The 2/1 game force has ' +
             'been fulfilled, so responder may Pass without breaking the forcing agreement.',
    guidance: ['With ordinary game-going values and a suitable contract, accept opener\'s ' +
               'choice. Unusual extra playing strength or a poor fit may justify continuing; ' +
               'this rule does not attempt slam exploration.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-two-over-one',
    kind: 'scopeBoundary',
    title: 'Other 2/1 continuations retain the game force',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'twoOverOne' },
    scopeBoundaryWhen: (context, system) => ({
      success: system.twoLevelNewSuitResponse === 'twoOverOne' &&
        getResponderTwoOverOne(context) !== null,
      telemetryLines: [responderTwoOverOneReachedGame(context) ?
        'Opener has bid game; any further action is a judgment about strain or slam.' :
        '2/1 established a game force; opener has not yet reached game.'],
    }),
    meaning: 'A natural 2/1 commits the partnership to game, but not to bidding again ' +
             'after opener has already reached game.',
    guidance: ['Before a natural game is placed, responder must continue. A slower major raise, natural repeated ' +
               'suit, or economical notrump description preserves room to find the right game. ' +
               'After opener bids game, Pass is possible; further bidding with extra strength, ' +
               'an unsuitable strain, or slam interest requires judgment beyond these rules.'],
  },
  //
  //// Responder after a Standard two-level new-suit response
  // Standard forces opener to bid once, but does not commit the partnership to game.
  // These natural continuations must not appear with the configured 2/1 game force.
  {
    id: 'responder-rebid-standard-two-level-repeat-response',
    kind: 'responderRebid',
    title: 'Rebid a six-card responder suit naturally and nonforcing',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['3C', '3D', '3H'],
    callRefinement: (calls, context) => refineResponderStandardTwoLevel(calls, context, 'repeatResponse'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderStandardTwoLevel(context)?.kind === 'repeat' ? refineResponderStandardTwoLevel(calls, context, 'repeatResponse').calls : []) }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'repeatResponse'),
    meaning: 'With minimum values and six or more cards in the response suit, rebid it nonforcing ' +
             'after opener has satisfied the one-round force.',
  },
  //
  {
    id: 'responder-rebid-standard-two-level-pass-raise',
    kind: 'responderRebid',
    title: "Accept opener's minimum raise of responder's suit",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderStandardTwoLevel(context)?.kind === 'raise' ? calls : []) }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'passRaise'),
    meaning: "Opener has raised responder's natural suit, and minimum responder values can stop in partscore.",
  },
  //
  {
    id: 'responder-rebid-standard-two-level-prefer-diamonds',
    kind: 'responderRebid',
    title: "Prefer opener's diamonds after a minimum repetition",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', auction: ['1D', '2C', '2D'] },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['3D'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'preferDiamonds'),
    meaning: "With minimum values and three or more diamonds, prefer opener's five-card-or-longer suit.",
  },
  //
  {
    id: 'responder-rebid-standard-two-level-pass-2nt',
    kind: 'responderRebid',
    title: "Stop in opener's minimum balanced 2NT",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 }, openerRebidCall: '2NT' },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getResponderStandardTwoLevel(context)?.kind === 'minimumNt' ? calls : [] }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'passNt'),
    meaning: "A balanced 11-12 HCP responder may stop in 2NT opposite opener's minimum " +
             'balanced rebid; the Standard two-level response forced only one round.',
    guidance: ['At 12 HCP, game can be close. ' +
               'Passing is a reasonable minimum treatment; stoppers, honors and the quality ' +
               'of the long suit may instead favor 3NT. This is not an automatic game bid.'],
  },
  //
  {
    id: 'responder-rebid-standard-two-level-game-3nt',
    kind: 'responderRebid',
    title: "Choose 3NT opposite opener's minimum balanced rebid",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 }, openerRebidCall: '2NT' },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getResponderStandardTwoLevel(context)?.kind === 'minimumNt' ? calls : [] }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'gameNt'),
    meaning: 'Balanced game-going responder values justify 3NT opposite a minimum 2NT rebid when slam strength is not indicated.',
  },
  //
  {
    id: 'responder-rebid-standard-two-level-game-major-raise',
    kind: 'responderRebid',
    title: "Choose major game after opener supports the five-card response suit",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['4H'],
    callRefinement: (calls, context) => refineResponderStandardTwoLevel(calls, context, 'majorGame'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderStandardTwoLevel(context)?.kind === 'raise' ? refineResponderStandardTwoLevel(calls, context, 'majorGame').calls : []) }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'majorGame'),
    meaning: 'With game values and a known heart fit after opener raises, choose 4H.',
  },
  //
  {
    id: 'responder-rebid-standard-two-level-pass-game',
    kind: 'responderRebid',
    title: "Accept opener's natural 3NT game placement",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 }, openerRebidCall: '3NT' },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderStandardTwoLevel(context)?.kind === 'gameNt' ? calls : []) }),
    appliesWhen: (call, context, system) => responderStandardTwoLevelApplies(call, context, system, 'passGame'),
    meaning: "Opener has placed the contract in notrump game after a Standard natural response.",
  },
  //
  {
    id: 'responder-rebid-standard-two-level-game-3nt-after-diamond-repeat',
    kind: 'responderRebid',
    title: 'Choose notrump game after Standard 1D–2C–2D',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      auction: ['1D', '2C', '2D'] },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls) => ({ calls }),
    appliesWhen: responderMinorNewSuitGameNtApplies,
    meaning: 'Balanced 13–16 HCP and basic stoppers in both unbid majors support notrump game after the minimum diamond repeat.',
  },
  //
  {
    id: 'responder-rebid-standard-two-level-game-3nt-after-club-raise',
    kind: 'responderRebid',
    title: 'Choose notrump game after Standard 1D–2C–3C',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      auction: ['1D', '2C', '3C'] },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls) => ({ calls }),
    appliesWhen: responderMinorNewSuitGameNtApplies,
    meaning: 'Balanced 13–16 HCP and basic stoppers in both unbid majors support notrump game rather than committing to five clubs.',
  },
  //
  {
    id: 'responder-rebid-boundary-standard-two-level-nt-slam',
    kind: 'scopeBoundary',
    title: 'Possible notrump slam opposite a minimum balanced rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 }, openerRebidCall: '2NT' },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    scopeBoundaryWhen: (context, system) => ({
      success: responderStandardTwoLevelSlamInterest(context, system),
      telemetryLines: ['Check possible combined NT slam strength using opener’s public range.'],
    }),
    meaning: 'The partnership may have slam strength opposite opener’s minimum balanced rebid.',
    guidance: ['With no agreed trump suit, quantitative 4NT may be an appropriate slam invitation.  ' +
               'Honor quality and playing strength matter; neither slam nor a particular invitation ' +
               'is automatic.  The app does not judge this slam decision, including stopping in 3NT.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-standard-two-level',
    kind: 'scopeBoundary',
    title: 'Other Standard two-level continuations require further judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 2, jump: 0 } },
    agreement: { setting: 'twoLevelNewSuitResponse', value: 'standard' },
    scopeBoundaryWhen: (context, system) => ({
      success: system.twoLevelNewSuitResponse === 'standard' &&
        getResponderStandardTwoLevel(context) !== null && !responderStandardTwoLevelSlamInterest(context, system),
      telemetryLines: ['Check the natural Standard one-round-forcing response and opener rebid.'],
    }),
    meaning: 'The Standard two-level response forced opener to bid once, but did not ' +
             'necessarily force the partnership to game.',
    guidance: ['A reverse or stronger opener rebid may create a new forcing obligation. ' +
               'When the best suit or further invitation is unclear, those continuations ' +
               'rely on too many variables and judgment for this app to reliably provide practice.'],
  },
  //
  //// Responder after a natural 1NT response to a minor opening
  // Responder showed 6-10 balanced HCP without a four-card major. An ordinary suit
  // continuation is nonforcing, while opener's reverse or jump shift remains forcing.
  {
    id: 'responder-rebid-pass-after-minor-1nt-repeat',
    kind: 'responderRebid',
    title: 'Accept opener\'s six-card opening minor',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorOneNt(context)?.kind === 'repeat' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'passRepeat'),
    meaning: 'With minimum values and two or more cards in opener\'s six-card minor, Pass.',
  },
  //
  {
    id: 'responder-rebid-pass-second-minor-after-1nt',
    kind: 'responderRebid',
    title: 'Accept opener\'s natural four-card club suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorOneNt(context)?.kind === 'second' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'passSecond'),
    meaning: 'After 1D-1NT-2C, four clubs establish a suitable fit for partscore.',
  },
  //
  {
    id: 'responder-rebid-prefer-diamonds-after-minor-1nt',
    kind: 'responderRebid',
    title: 'Prefer opener\'s original diamonds after a club rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['2D'], callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'preferOpening'),
    meaning: 'With three diamonds but insufficient club fit, prefer opener\'s known five-card diamonds.',
  },
  //
  {
    id: 'responder-rebid-pass-after-minor-1nt-2nt',
    kind: 'responderRebid',
    title: 'Decline opener\'s natural 2NT invitation with six HCP',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 }, openerRebidCall: '2NT' },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorOneNt(context)?.kind === 'ntInvite' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'decline2Nt'),
    meaning: 'Six HCP opposite 18-19 HCP make game uncertain; Pass is a normal choice.',
  },
  //
  {
    id: 'responder-rebid-3nt-after-minor-1nt-2nt',
    kind: 'responderRebid',
    title: 'Accept opener\'s natural notrump invitation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 }, openerRebidCall: '2NT' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorOneNt(context)?.kind === 'ntInvite' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'accept2Nt'),
    meaning: 'Seven or more HCP opposite 18-19 balanced HCP normally justify 3NT.',
  },
  //
  {
    id: 'responder-rebid-pass-after-minor-1nt-jump-repeat',
    kind: 'responderRebid',
    title: 'Decline the jump-minor invitation with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorOneNt(context)?.kind === 'jumpRepeat' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'declineJump'),
    meaning: 'With 6-7 HCP and a minor fit, accept opener\'s invitational partscore.',
  },
  //
  {
    id: 'responder-rebid-pass-after-minor-1nt-game',
    kind: 'responderRebid',
    title: 'Accept opener\'s natural game placement',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (['gameNt', 'gameMinor'].includes(getResponderAfterMinorOneNt(context)?.kind ?? '') ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorOneNtApplies(call, context, 'passGame'),
    meaning: 'Opener has placed the contract in 3NT or a long-minor game.',
  },
  //
  {
    id: 'responder-rebid-boundary-after-minor-1nt',
    kind: 'scopeBoundary',
    title: 'Further natural minor-1NT continuations need judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'notrump', level: 1 } },
    meaning: 'Responder has shown a balanced 6-10 HCP hand without a four-card major.',
    guidance: ['A reverse is forcing for one round, and a strong jump shift is forcing to game: ' +
               'responder must not Pass below the level required by the partnership.',
               'For other hands, choosing between minor-suit game, 3NT, and further ' +
               'description relies on too many variables and judgment for this app ' +
               'to provide reliable practice.'],
  },
  //
  //// Responder after opener's invitational jump repeat of a minor
  // A one-level major response did not promise game values; 3m showed 17-18 length
  // points and a six-card minor.  The jump is invitational, not game forcing.
  {
    id: 'responder-rebid-pass-after-minor-jump-repeat', kind: 'responderRebid',
    title: "Decline game invitation and play opener's six-card minor",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorJumpRepeat(context) !== null ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorJumpRepeatApplies(call, context, 'pass'),
    meaning: "Opener's 3m is nonforcing and promises a good six-card minor.  With 6-9 HCP " +
             'and at least two cards in that suit, with no more than five cards in the ' +
             'originally bid major, responder may Pass and decline further progress toward game.',
    guidance: ['With a particularly useful nine-point hand, game may be worth considering.'],
  },
  {
    id: 'responder-rebid-3nt-after-minor-jump-repeat', kind: 'responderRebid',
    title: 'Place game in 3NT after a strong minor jump repeat',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' } },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMinorJumpRepeat(context) !== null ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMinorJumpRepeatApplies(call, context, 'threeNt'),
    meaning: 'A balanced 11-12 HCP hand with basic stoppers in both unbid suits can ' +
             "choose 3NT opposite opener's strong six-card minor.",
    guidance: ['A long responder major or uncertain outside stoppers makes the game choice ' +
               'more judgment-dependent than this rule can establish.'],
  },
  {
    id: 'responder-rebid-boundary-after-minor-jump-repeat', kind: 'scopeBoundary',
    title: 'Further judgment after opener jump-repeats a minor',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'minor',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' } },
    scopeBoundaryWhen: (context) => ({
      success: getResponderAfterMinorJumpRepeat(context) !== null,
      telemetryLines: ["Check opener's uncontested invitational 3m jump repeat."],
    }),
    meaning: "Opener's jump repeat shows a strong six-card minor and is invitational, not forcing.",
    guidance: ['With borderline values, a long major, weak minor support, or greater strength, ' +
               'the right choice among Pass, a major-suit continuation, 3NT, and further ' +
               'minor bidding depends on judgment the app does not reliably teach here.'],
  },
  //// Responder after an initial 1NT response to a major opening
  // The first 1NT may be forcing or nonforcing, and either agreement can carry a
  // three-card limit raise. An ordinary two-level rebid satisfies a one-round force.
  // When forcing 1NT produces a manufactured minor, 2C can contain only two cards.
  {
    id: 'responder-rebid-pass-after-major-1nt-repeat',
    kind: 'responderRebid',
    title: 'Accept opener\'s six-card major at the two level',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'],
    callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNt(context)?.kind === 'repeat' ? calls : []) }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'passMajor'),
    meaning: 'With minimum values, prefer opener\'s known six-card major to further bidding.',
  },
  //
  {
    id: 'responder-rebid-invite-after-major-1nt-repeat',
    kind: 'responderRebid',
    title: 'Invite game after opener repeats the major',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['3H', '3S'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNt(calls, context, 'threeMajor'),
    callCategory: ['natural', 'invitational'],
    priority: { rank: 10 },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNt(context)?.kind === 'repeat' ? refineResponderAfterMajorOneNt(calls, context, 'threeMajor').calls : []) }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'inviteMajor'),
    meaning: 'Invite major-suit game with constructive values and a known eight-card fit.',
    guidance: ['Opener may Pass or accept game according to the strength of the six-card major.'],
  },
  //
  {
    id: 'responder-rebid-prefer-major-after-major-1nt',
    kind: 'responderRebid',
    title: 'Return to opener\'s major after an economical second suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['2H', '2S'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNt(calls, context, 'twoMajor'),
    callCategory: ['natural', 'signoff'],
    priority: { rank: 10 },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) !== null &&
      getResponderAfterMajorOneNt(context)?.kind === 'second' ? refineResponderAfterMajorOneNt(calls, context, 'twoMajor').calls : [] }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'preferMajor'),
    meaning: 'With minimum values, prefer opener\'s five-card major with even two cards in support.',
    guidance: ['A two-card preference for opener\'s known five-card major can be safer than ' +
               'a weak fit in the newly shown minor.'],
  },
  //
  {
    id: 'responder-rebid-pass-second-suit-after-major-1nt',
    kind: 'responderRebid',
    title: 'Accept opener\'s economical second suit with a suitable fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'],
    callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) !== null &&
      getResponderAfterMajorOneNt(context)?.kind === 'second' ? calls : [] }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'passSecond'),
    meaning: 'Stop in opener\'s second suit when the known partnership fit makes partscore sensible.',
    guidance: ['With forcing 1NT, 2C can contain only two clubs (so six-card club support ' +
               'guarantees eight trumps), while 2D has at least three (five diamonds suffice). ' +
               'Without a forcing 1NT obligation, opener’s economical new suit normally shows four.'],
  },
  //
  {
    id: 'responder-rebid-long-minor-after-major-1nt',
    kind: 'responderRebid',
    title: 'Show a six-card minor that could not be bid initially',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['2C', '2D', '3C', '3D'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNt(calls, context, 'ownMinor'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) !== null &&
      getResponderAfterMajorOneNt(context)?.kind === 'second' ? refineResponderAfterMajorOneNt(calls, context, 'ownMinor').calls : [] }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'longMinor'),
    meaning: 'After showing a hand through 1NT, identify a long minor naturally and nonforcing.',
    guidance: ['Opener has already rebid, so this natural minor continuation is nonforcing ' +
               'under the selected 1NT-response agreement.'],
  },
  //
  {
    id: 'responder-rebid-delayed-limit-after-major-1nt',
    kind: 'responderRebid',
    title: 'Complete a three-card limit raise through 1NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['3H', '3S'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNt(calls, context, 'threeMajor'),
    callCategory: ['natural', 'invitational'],
    priority: { rank: 25 },
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'delayedLimitRaise'),
    meaning: 'Show exactly three-card major support and 11-12 support points, inviting game.',
    guidance: ['This finishes the planned limit raise concealed by the initial 1NT response.'],
  },
  //
  {
    id: 'responder-rebid-2nt-after-major-1nt-second-suit',
    kind: 'responderRebid',
    title: 'Invite notrump game after opener shows a lower second suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNt(context)?.kind === 'second' ? calls : []) }),
    appliesWhen: (call, context, system) => responderAfterMajorOneNtApplies(call, context, system, 'inviteNt'),
    meaning: 'Invite 3NT with a balanced constructive hand, without an established major fit.',
    guidance: ['Opener may accept with extra values and suitable notrump holdings.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-major-1nt-natural',
    kind: 'scopeBoundary',
    title: 'Further natural choices after a major-opening 1NT response',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    scopeBoundaryWhen: (context) => ({ success: getResponderAfterMajorOneNt(context) !== null,
      telemetryLines: ['Ordinary major-1NT continuation, with no sufficiently reliable bid.'] }),
    meaning: 'Opener has described either a six-card major or an economical second suit; ' +
             'a manufactured minor after forcing 1NT may be shorter. ' +
             'Responder can choose a suitable partscore or invite game where the hand is clear.',
    guidance: ['Other suit choices, unusual strength, and borderline fits need more information ' +
               'and judgment than this app can reliably evaluate.'],
  },
  //
  //// After a major-opening 1NT response: opener shows an invitational maximum
  // A natural 2NT shows 18-19 HCP; a 3M jump shows 17-18 total points and a
  // six-card major. Neither rebid releases responder from evaluating game.
  {
    id: 'responder-rebid-pass-after-major-1nt-2nt-invite',
    kind: 'responderRebid',
    title: "Decline opener's natural 2NT invitation with a balanced minimum",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNtStrong(context)?.kind === 'ntInvite' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMajorOneNtStrongApplies(call, context, 'declineNt'),
    meaning: 'With 6-7 balanced HCP and no major fit, accept 2NT as the final contract.',
    guidance: ['Opener has 18-19 HCP. The partnership may fall short of the values normally ' +
               'needed for 3NT; with a borderline seven-count, good intermediates can matter.'],
  },
  //
  {
    id: 'responder-rebid-3nt-after-major-1nt-2nt-invite',
    kind: 'responderRebid',
    title: "Accept opener's 2NT invitation with game values",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNtStrong(context)?.kind === 'ntInvite' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMajorOneNtStrongApplies(call, context, 'acceptNt'),
    meaning: 'With 8-12 balanced HCP and no known major fit, bid 3NT opposite 18-19 HCP.',
  },
  //
  {
    id: 'responder-rebid-major-game-after-major-1nt-2nt-invite',
    kind: 'responderRebid',
    title: 'Complete the concealed three-card major limit raise after 2NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNtStrongGame(calls, context, 'ntInvite'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => getSandwichResponderRebidInfo(context) === null
      ? { calls: [] } : refineResponderAfterMajorOneNtStrongGame(calls, context, 'ntInvite'),
    appliesWhen: (call, context) => responderAfterMajorOneNtStrongApplies(call, context, 'gameMajorAfterNt'),
    meaning: 'Three-card support and 11-12 support points make major game attractive opposite 18-19 HCP.',
    guidance: ['A three-card limit raise may have started with a 1NT response; opener has now ' +
               'shown enough strength to accept game.'],
  },
  //
  {
    id: 'responder-rebid-pass-after-major-1nt-jump-repeat',
    kind: 'responderRebid',
    title: "Decline opener's six-card major game invitation",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['Pass'], callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNtStrong(context)?.kind === 'jumpRepeat' ? calls : []) }),
    appliesWhen: (call, context) => responderAfterMajorOneNtStrongApplies(call, context, 'declineJumpMajor'),
    meaning: 'With minimum responder values and at least two-card support, Pass the invitational 3M rebid.',
    guidance: ['Opener showed extra strength and a six-card major, but has not forced game.'],
  },
  //
  {
    id: 'responder-rebid-major-game-after-major-1nt-jump-repeat',
    kind: 'responderRebid',
    title: "Accept opener's six-card major invitation",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    calls: ['4H', '4S'],
    callRefinement: (calls, context) => refineResponderAfterMajorOneNtStrongGame(calls, context, 'jumpRepeat'),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (getResponderAfterMajorOneNtStrong(context)?.kind === 'jumpRepeat' ? refineResponderAfterMajorOneNtStrongGame(calls, context, 'jumpRepeat').calls : []) }),
    appliesWhen: (call, context) => responderAfterMajorOneNtStrongApplies(call, context, 'acceptJumpMajor'),
    meaning: 'With constructive responder values and at least two cards in opener\'s six-card major, bid game.',
  },
  //
  {
    id: 'responder-rebid-boundary-after-major-1nt-strong-forcing',
    kind: 'scopeBoundary',
    title: "Opener's reverse or jump shift requires responder to continue",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    scopeBoundaryWhen: (context) => {
      const info = getResponderAfterMajorOneNtStrong(context);
      return { success: info?.kind === 'reverse' || info?.kind === 'jumpShift',
        telemetryLines: ['Strong natural second suit after a major-opening 1NT response.'] };
    },
    meaning: 'A strong reverse or jump shift shows extra opener strength and is forcing; ' +
             'responder must not Pass simply because the initial response was 1NT.',
    guidance: ['After 1H-1NT-2S, opener\'s reverse requires another bid even from a minimum. ' +
               'After a strong jump shift, look for an eight-card fit or suitable notrump ' +
               'contract. Selecting a further natural description requires judgment beyond ' +
               'the app’s guidance.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-major-1nt-invitation',
    kind: 'scopeBoundary',
    title: 'Other choices after a strong major-opening 1NT invitation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'notrump', level: 1 } },
    scopeBoundaryWhen: (context) => {
      const kind = getResponderAfterMajorOneNtStrong(context)?.kind;
      return { success: kind === 'ntInvite' || kind === 'jumpRepeat',
        telemetryLines: ['Natural opener invitation after the major-opening 1NT response.'] };
    },
    meaning: 'Opener has invited game, not demanded it. Responder weighs fit and strength ' +
             'before accepting or declining.',
    guidance: ['A balanced minimum may Pass 2NT; constructive values normally accept 3NT ' +
               'without a major fit. After a jump to 3M, two-card support gives an eight-card ' +
               'fit. Borderline points, poor fit, or unusual distribution call for judgment.'],
  },
  //
  //// After opener rebids a natural minimum 1NT
  // These cases follow an ordinary one-level major response to a one-level suit opening.
  // Opener has shown 12-14 balanced HCP and no normal four-card raise of the major.
  // The ordinary strength ladder is 6-10 to stop, 11-12 to invite, and 13-16 for game.
  {
    id: 'responder-rebid-pass-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Pass a minimum balanced 1NT rebid without invitation values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { hcp: { min: 6, max: 10 }, suitLengths: [{ suit: 'H', max: 5 },
                   { suit: 'S', max: 5 }, { suit: 'C', max: 5 }, { suit: 'D', max: 5 }] },
    meaning: 'Content to play 1NT opposite a balanced 12-14 HCP opener.',
    guidance: ['With six cards in the major you responded, consider playing in that suit instead.'],
  },
  //
  {
    id: 'responder-rebid-two-major-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Repeat a six-card major cheaply with weak values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['2H', '2S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { hcp: { min: 6, max: 10 }, suitLengths: [{ min: 6 }] },
    meaning: 'A nonforcing preference for the six-card major already shown.',
    guidance: ['Opener usually passes this signoff; it is not a new-suit force.'],
  },
  //
  {
    id: 'responder-rebid-2nt-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Invite 3NT with a balanced 11-12 HCP response',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    appliesWhen: { hcp: { min: 11, max: 12 }, shape: { balanced: true } },
    meaning: "Invite game opposite opener's 12-14 balanced rebid.",
    guidance: ['Opener normally Passes with a minimum and bids 3NT with a suitable maximum; ' +
               'the middle of the 12–14 range requires judgment.',
               'With five cards in the major first shown, many partnerships use New Minor ' +
               'Forcing to investigate opener’s three-card support. This trainer does not ' +
               'implement New Minor Forcing or its follow-up auction.'],
  },
  //
  {
    id: 'responder-rebid-three-major-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Invite major-suit game with six cards and constructive values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['3H', '3S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { hcp: { min: 11, max: 12 }, suitLengths: [{ min: 6 }] },
    meaning: "Invite game in responder's six-card major without forcing game.",
    guidance: ['Opener can pass or accept the invitation with sufficient strength and fit.'],
  },
  //
  {
    id: 'responder-rebid-3nt-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Bid 3NT with balanced game values opposite a 12-14 rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 13, max: 16 }, shape: { balanced: true } },
    meaning: 'Choose notrump game after opener has limited the hand to 12-14 HCP.',
    guidance: ['The partnership generally leaves the contract in 3NT; strong slam-oriented ' +
               'hands need further judgment and are not forced into this rule.'],
  },
  //
  {
    id: 'responder-rebid-four-major-after-minimum-1nt',
    kind: 'responderRebid',
    title: 'Choose game in a six-card major with game-going values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    calls: ['4H', '4S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { hcp: { min: 13, max: 16 }, suitLengths: [{ min: 6 }] },
    meaning: "Place the contract in responder's six-card major with enough values for game.",
    guidance: ['The balanced opener has at least two cards in the major. Further slam exploration ' +
               'with exceptional strength requires additional judgment.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-minimum-1nt',
    kind: 'scopeBoundary',
    title: 'Other second decisions after a minimum 1NT rebid need further judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '1NT' },
    meaning: 'With a five-card major after opener rebids 1NT, many partnerships ' +
             'use New Minor Forcing to look for three-card support. This trainer does ' +
             'not implement that convention or its continuations.',
    guidance: ['Those decisions depend on too many variables and judgment for this app to ' +
               'reliably recommend one bid, including Pass.'],
  },
  //
  //// After a natural diamond response to 1C, including a possible short response
  {
    id: 'responder-rebid-3nt-after-minor-one-level-minimum-1nt',
    kind: 'responderRebid',
    title: 'Choose notrump game after 1C–1D–1NT',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      auction: ['1C', '1D', '1NT'] },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls) => ({ calls }),
    appliesWhen: responderMinorNewSuitGameNtApplies,
    meaning: 'Place game in notrump with balanced values opposite opener’s minimum 12–14 HCP rebid, below the selected slam guideline.',
  },
  //
  {
    id: 'responder-rebid-3nt-after-minor-one-level-raise',
    kind: 'responderRebid',
    title: 'Choose notrump game after 1C–1D–2D',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      auction: ['1C', '1D', '2D'] },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls) => ({ calls }),
    appliesWhen: responderMinorNewSuitGameNtApplies,
    meaning: 'With ordinary balanced game values and stoppers in the unbid majors, choose notrump game.',
    guidance: ['A three-card diamond response does not guarantee an eight-card fit after the raise.  A natural NT contract may be preferable.'],
  },
  //
  {
    id: 'responder-rebid-3nt-after-minor-one-level-repeat',
    kind: 'responderRebid',
    title: 'Choose notrump game after 1C–1D–2C',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      auction: ['1C', '1D', '2C'] },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls) => ({ calls }),
    appliesWhen: responderMinorNewSuitGameNtApplies,
    meaning: 'Balanced 13–16 HCP and basic stoppers in both unbid majors support notrump game after opener repeats clubs.',
  },
  //
  {
    id: 'responder-rebid-boundary-after-minor-one-level-response',
    kind: 'scopeBoundary',
    title: 'Further judgment after a natural diamond response to 1C',
    auctionContext: { stage: 'responderRebid', interference: 'none', sandwichInterference: 'none',
                      openerCalls: ['1C'], responderCall: { kind: 'newSuit', level: 1, strain: 'D' } },
    scopeBoundaryWhen: (context) => ({
      success: context.handFacts.hcp >= 13,
      telemetryLines: ['Strong responder must choose a suitable game or further forcing exploration.'],
    }),
    meaning: 'The original natural 1D response forced one round; it need not establish diamonds as trumps.',
    guidance: ['If opener raises diamonds, remember your actual diamond length; a three-card response may leave only seven combined trumps.  Consider notrump with suitable stoppers, or returning to clubs with support. Further forcing minor-support and slam decisions require judgment.'],
  },
  //
  //// After opener's strong natural 2NT rebid
  // The initial response is a natural one-level new suit, not 1NT or a two-level force.
  // Opener's 18-19 balanced HCP is invitational, not itself a game force. A five-card
  // responder major asks about support; six cards provide an eight-card fit opposite a
  // balanced opener. Later opener decisions are described without another bidding stage.
  {
    id: 'responder-rebid-pass-after-strong-2nt',
    kind: 'responderRebid',
    title: 'Pass a strong balanced 2NT rebid with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRebidCall: '2NT' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { hcp: { min: 6, max: 6 }, shape: { balanced: true } },
    meaning: "With only six HCP, accept 2NT opposite opener's 18-19 HCP balanced hand.",
    guidance: ['This is a real, nonforcing Pass; opener has invited rather than forced game.'],
  },
  //
  {
    id: 'responder-rebid-3nt-after-strong-2nt',
    kind: 'responderRebid',
    title: 'Choose 3NT with game values after a strong 2NT rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRebidCall: '2NT' },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (calls) }),
    appliesWhen: responderStrongTwoNtThreeNtApplies,
    meaning: "Choose 3NT with a balanced 7-12 HCP hand opposite opener's 18-19 HCP.",
    guidance: ['With five cards in a major already shown, describing that suit first can ' +
               'help opener choose between 3NT and major-suit game.'],
  },
  //
  {
    id: 'responder-rebid-three-major-after-strong-2nt',
    kind: 'responderRebid',
    title: 'Show a five-card major forcing to game after opener rebids 2NT',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '2NT' },
    calls: ['3H', '3S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'gameForcing'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { hcp: { min: 7, max: 12 }, suitLengths: [{ min: 5, max: 5 }] },
    meaning: "Show exactly five cards in responder's major, asking opener to choose a game.",
    guidance: ['With three cards in the major, opener ordinarily bids 4M; with only two, ' +
               '3NT is usually preferred. The partnership is committed to game.'],
  },
  //
  {
    id: 'responder-rebid-four-major-after-strong-2nt',
    kind: 'responderRebid',
    title: 'Place game in a six-card major after a strong balanced 2NT rebid',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRebidCall: '2NT' },
    calls: ['4H', '4S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { hcp: { min: 7, max: 12 }, suitLengths: [{ min: 6 }] },
    meaning: "Six cards in responder's major ensure an eight-card fit opposite balanced opener.",
    guidance: ['The strength and known major fit favor bidding game directly.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-strong-2nt',
    kind: 'scopeBoundary',
    title: 'Other continuations after a strong 2NT rebid require further judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRebidCall: '2NT' },
    meaning: 'Opener has shown 18-19 balanced HCP. The partnership may need to investigate ' +
             'an unshown major, select another strain, or consider slam with exceptional strength.',
    guidance: ['These choices depend on additional partnership agreements, hand details, ' +
               'and judgment, so this app cannot reliably recommend a specific next bid.'],
  },
  //
  //// After responder's simple raise of opener's major, opener invites game
  // Do not confuse opener's help-suit or balanced 2NT game try with a direct
  // three-level competitive raise. Responder may decline at 3M or accept at 4M.
  // Judgment decisions at eight support points are intentionally not given false precision.
  {
    id: 'responder-rebid-decline-game-try-after-major-simple-raise',
    kind: 'responderRebid',
    title: "Decline opener's major-suit game try and stop at three",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'raise', level: 2, jump: 0 } },
    calls: ['3H', '3S'], callRefinement: refineResponderMajorGameTry,
    callCategory: ['natural', 'signoff'],
    appliesWhen: responderMajorGameTryApplies,
    meaning: 'Return to three of the agreed major when opener\'s game invitation is not accepted.',
    guidance: ['With 6–7 support points, ordinarily decline.  With eight points after a help-suit ' +
               'try, weak honors and no useful shortness in that suit favor stopping below game.',
               'After a balanced 2NT game try, eight support points are judgmental; ' +
               'both accepting and declining remain available.'],
  },
  //
  {
    id: 'responder-rebid-accept-game-try-after-major-simple-raise',
    kind: 'responderRebid',
    title: "Accept opener's major-suit game try",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'raise', level: 2, jump: 0 } },
    calls: ['4H', '4S'], callRefinement: refineResponderMajorGameTry,
    callCategory: ['natural', 'signoff'],
    appliesWhen: responderMajorGameTryApplies,
    meaning: 'Accept opener\'s game try in the known major fit, rather than bidding the help suit.',
    guidance: ['With 9–10 support points, ordinarily accept.  With eight support points, ' +
               'an ace, king, queen-jack combination, or shortness in opener\'s help suit ' +
               'can make game attractive.',
               'After a balanced 2NT game try, eight support points are judgmental; ' +
               'both accepting and declining remain available.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-major-simple-raise-game-try',
    kind: 'scopeBoundary',
    title: 'Unusual continuation after a major-suit game try',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'major',
                      responderCall: { kind: 'raise', level: 2, jump: 0 } },
    scopeBoundaryWhen: (context) => ({
      success: getResponderAfterMajorGameTry(context) !== null,
      telemetryLines: ['Check the uncontested major simple raise and opener game try.'],
    }),
    meaning: 'Opener has made an invitational help-suit or balanced game try after the agreed major raise.',
    guidance: ['Three or four of the major is the normal decision.  Very unusual responder ' +
               'strength, a different final strain, or slam exploration requires additional judgment.',
               'A game try is forcing for one round; do not Pass merely because opener bid a side suit.'],
  },
  //
  //// After opener naturally raises responder's one-level major
  // Opener shows four-card support.  Responder already showed four or more cards in the major,
  // so total points with shortage are appropriate after the fit is known.
  // Beyond ordinary game decisions, strong responder hands receive slam guidance.
  {
    id: 'responder-rebid-pass-after-simple-major-raise',
    kind: 'responderRebid',
    title: 'Stop in two of the agreed major with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 2 },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'shortage' } },
    meaning: 'Opener has raised with 12-16 support points. Responder has no invitation to offer.',
  },
  //
  {
    id: 'responder-rebid-invite-after-simple-major-raise',
    kind: 'responderRebid',
    title: 'Invite major-suit game after a simple raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 2 },
    calls: ['3H', '3S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { totalPoints: { min: 11, max: 12, valuation: 'shortage' } },
    meaning: 'Invite game with 11-12 support points opposite opener\'s minimum raise.',
    guidance: ['Opener may Pass with a minimum, or bid four of the major with a ' +
               'maximum and useful working honors in the agreed fit.'],
  },
  //
  {
    id: 'responder-rebid-game-after-simple-major-raise',
    kind: 'responderRebid',
    title: 'Bid major-suit game after a simple raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 2 },
    calls: ['4H', '4S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { totalPoints: { min: 13, max: 16, valuation: 'shortage' } },
    meaning: 'Choose game in the agreed major with ordinary game-going responder values.',
  },
  //
  {
    id: 'responder-rebid-pass-after-jump-major-raise',
    kind: 'responderRebid',
    title: 'Decline opener\'s major-suit game invitation with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 3 },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { totalPoints: { min: 6, max: 7, valuation: 'shortage' } },
    meaning: 'Opener has shown 17-18 support points and invited game; responder declines.',
  },
  //
  {
    id: 'responder-rebid-game-after-jump-major-raise',
    kind: 'responderRebid',
    title: 'Accept opener\'s major-suit game invitation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 3 },
    calls: ['4H', '4S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { totalPoints: { min: 8, max: 14, valuation: 'shortage' } },
    meaning: 'Accept game with enough support points opposite opener\'s stronger jump raise.',
  },
  //
  {
    id: 'responder-rebid-pass-after-game-major-raise',
    kind: 'responderRebid',
    title: 'Accept opener\'s major-suit game signoff',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 4 },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { totalPoints: { min: 6, max: 12, valuation: 'shortage' } },
    meaning: 'Opener has shown maximum values and placed the partnership in major-suit game.',
    guidance: ['With these values, opener\'s game bid ordinarily settles the contract.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-simple-major-raise',
    kind: 'scopeBoundary',
    title: 'Other decisions after a simple major raise require more judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 2 },
    meaning: 'The agreed major and opener\'s minimum strength are known, but very strong hands ' +
             'or side-suit game tries need further information about controls and distribution.',
    guidance: ['Those continuations rely on too many variables and judgment for this app to ' +
               'reliably provide practice. Pass is not automatically recommended.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-jump-major-raise',
    kind: 'scopeBoundary',
    title: 'Further decisions after a major jump raise require more judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 3 },
    meaning: 'Opener\'s invitational jump raise has found a major fit. With 15 or more ' +
             'support points, responder may want to investigate slam rather than sign off in game.',
    guidance: ['Those continuations rely on too many variables and judgment for this app to ' +
               'reliably provide practice.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-game-major-raise',
    kind: 'scopeBoundary',
    title: 'Slam exploration after a major game raise needs judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0, strain: 'major' },
                      openerRaiseResponderMajorTo: 4 },
    meaning: 'Opener has shown maximum values and already bid major-suit game. Responder ' +
             'with 13 or more support points should consider slam rather than automatically Pass.',
    guidance: ['Slam decisions rely on too many variables and judgment for this app to ' +
               'reliably provide practice.'],
  },
  //
  //// After a minimum repetition of opener's opening suit
  // Share natural partscore, invitation, and notrump decisions after a one-level new-suit
  // response.  The repeated suit must be the original opening suit, bid at the two level.
  // These decisions do not apply after 1NT responses or two-level game-forcing responses.
  // Major-fit game placement and an independently strong seven-card spade suit remain
  // specific to the natural 1H - 1S - 2H auction.
  {
    id: 'responder-rebid-pass-after-minimum-suit-repeat',
    kind: 'responderRebid',
    title: "Accept opener's repeated opening suit with minimum values",
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: (call, context) => responderMinimumRepeatedSuitPassApplies(call, context),
    meaning: 'Prefer opener\'s repeated suit with a safe fit. A repeated major promises six ' +
             'cards; a repeated minor normally does too but may be five with no suitable rebid.',
    guidance: ['Three cards in a repeated minor guarantee at least eight combined trumps ' +
               'when opener may have made a five-card fallback.'],
  },
  //
  {
    id: 'responder-rebid-two-original-suit-after-minimum-repeat',
    kind: 'responderRebid',
    title: "Sign off in responder's original six-card suit with minimum values",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    calls: ['2D', '2H', '2S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'length' },
                   suitLengths: [{ min: 6 }] },
    meaning: 'Prefer responder\'s six-card original suit without inviting game.',
    guidance: ['Opener ordinarily passes this nonforcing rebid.'],
  },
  //
  {
    id: 'responder-rebid-2nt-after-minimum-suit-repeat',
    kind: 'responderRebid',
    title: 'Invite notrump game after opener repeats an opening suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    appliesWhen: { hcp: { min: 11, max: 12 }, shape: { balanced: true } },
    meaning: 'Invite 3NT after opener has shown a minimum hand and normally six cards in the opening suit.',
    guidance: ['A suit invitation may be more attractive if an eight-card major fit is known.'],
  },
  //
  {
    id: 'responder-rebid-three-hearts-after-repeated-hearts',
    kind: 'responderRebid',
    title: 'Invite game with an eight-card heart fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing', auction: ['1H', '1S', '2H'] },
    calls: ['3H'],
    callCategory: ['natural', 'invitational'],
    priority: { rank: 4, note: 'A known major fit usually favors inviting in hearts.' },
    appliesWhen: { totalPoints: { min: 11, max: 12, valuation: 'shortage' },
                   suitLengths: [{ suit: 'H', min: 2 }] },
    meaning: 'Invite 4H with at least two hearts opposite opener\'s six or more.',
    guidance: ['Opener can accept the invitation or settle for 3H.'],
  },
  //
  {
    id: 'responder-rebid-three-original-suit-after-minimum-repeat',
    kind: 'responderRebid',
    title: "Invite game by repeating responder's six-card suit",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    calls: ['3D', '3H', '3S'],
    callRefinement: refineResponderOriginalOneLevelSuit,
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: refineResponderOriginalOneLevelSuit,
    priority: { rank: 5, note: 'An independent long responder suit can take priority over supporting opener.' },
    appliesWhen: { totalPoints: { min: 11, max: 12, valuation: 'length' },
                   suitLengths: [{ min: 6 }] },
    meaning: 'Invite in responder\'s original six-card suit with extra strength.',
    guidance: ['A known major fit may offer another invitation in opener\'s suit.'],
  },
  //
  {
    id: 'responder-rebid-3nt-after-minimum-suit-repeat',
    kind: 'responderRebid',
    title: 'Choose notrump game with a suitable balanced hand',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (calls) }),
    appliesWhen: responderRepeatedSuitThreeNtApplies,
    meaning: 'Place the contract in notrump with game values and balanced shape.',
    guidance: ['With a major fit, four of the major remains a reasonable alternative with ' +
               'sufficient support when the fit is attractive.'],
  },
  //
  {
    id: 'responder-rebid-four-hearts-after-repeated-hearts',
    kind: 'responderRebid',
    title: 'Bid game with at least two hearts opposite a six-card suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing', auction: ['1H', '1S', '2H'] },
    calls: ['4H'],
    callCategory: ['natural', 'signoff'],
    priority: { rank: 10, note: 'Prefer a known eight-card major fit over marginal notrump.' },
    appliesWhen: { totalPoints: { min: 13, max: 16, valuation: 'shortage' },
                   suitLengths: [{ suit: 'H', min: 2 }] },
    meaning: 'Choose the known eight-card heart fit and bid major-suit game.',
  },
  //
  {
    id: 'responder-rebid-four-spades-after-repeated-hearts',
    kind: 'responderRebid',
    title: 'Choose game in an exceptionally long, strong spade suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing', auction: ['1H', '1S', '2H'] },
    calls: ['4S'],
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20, note: 'Seven strong spades can be preferable despite opener\'s long hearts.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : (calls) }),
    appliesWhen: responderSevenSpadeGameApplies,
    meaning: 'Place game in seven-card spades with sufficient strength and suit quality.',
    guidance: ['Opener has not shown spade support; an independently strong suit matters here.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-minimum-suit-repeat',
    kind: 'scopeBoundary',
    title: 'Other choices after a minimum suit repetition need further judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 },
                      openerRepeatedOpeningSuitAtTwo: true },
    meaning: 'Opener has shown a minimum-strength suit repeat, normally six cards but occasionally ' +
             'five in a minor when a one-round force leaves no normal rebid. Responder ' +
             'may still need to investigate another suit, forcing action, or slam.',
    guidance: ['Those continuations depend on too many variables and judgment for this app ' +
               'to reliably provide practice; Pass is not automatically recommended.'],
  },
  //
  //// After opener shows an economical second natural suit
  // The first response is a one-level natural new suit.  Opener's cheapest non-reverse second
  // suit can show 12-18 total points, and does not automatically promise five opening-minor cards.
  {
    id: 'responder-rebid-economical-pass-second',
    kind: 'responderRebid',
    title: 'Accept opener\'s economical second suit with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['Pass'],
    callCategory: ['signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context) !== null) ? calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'passSecond'),
    meaning: 'Accept opener\'s natural second suit with at least four-card support and minimum values.',
  },
  //
  {
    id: 'responder-rebid-economical-prefer-opening',
    kind: 'responderRebid',
    title: 'Return to opener\'s opening suit with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'opening', 2),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context) !== null) ? refineResponderEconomicalSuit(calls, context, 'opening', 2).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'preferOpening'),
    meaning: 'Prefer opener\'s original suit with sufficient length to justify the fit.',
    guidance: ['A minor opening may be only three cards, so this preference requires more support.'],
  },
  //
  {
    id: 'responder-rebid-economical-repeat-response',
    kind: 'responderRebid',
    title: 'Sign off by repeating responder\'s six-card suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['2D', '2H', '2S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'response', 2),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context) !== null) ? refineResponderEconomicalSuit(calls, context, 'response', 2).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'repeatResponse'),
    meaning: 'Prefer the independently long suit responder originally showed.',
  },
  //
  {
    id: 'responder-rebid-economical-invite-notrump',
    kind: 'responderRebid',
    title: 'Invite notrump game after opener\'s economical second suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context) !== null) ? calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'inviteNt'),
    meaning: 'Invite 3NT with balanced values, knowing opener can still have up to 18 points.',
  },
  //
  {
    id: 'responder-rebid-economical-invite-opening',
    kind: 'responderRebid',
    title: 'Invite game with support for opener\'s first suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'opening', 3),
    callCategory: ['natural', 'invitational'],
    priority: { rank: 4, note: 'A supported long opening suit can be preferable to notrump.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context)?.secondLevel === 2) ? refineResponderEconomicalSuit(calls, context, 'opening', 3).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'inviteOpening'),
    meaning: 'Show constructive support for opener\'s first suit after a two-level second-suit rebid.',
  },
  //
  {
    id: 'responder-rebid-economical-invite-second',
    kind: 'responderRebid',
    title: 'Invite game by raising opener\'s second minor',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['3C', '3D'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'second', 3),
    callCategory: ['natural', 'invitational'],
    priority: { rank: 4, note: 'Fit-oriented invitations can be preferable to notrump.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context)?.second === 'C' || getResponderEconomicalSecondSuit(context)?.second === 'D') ? refineResponderEconomicalSuit(calls, context, 'second', 3).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'inviteSecond'),
    meaning: 'Raise opener\'s natural second minor with invitational fit and strength.',
  },
  //
  {
    id: 'responder-rebid-economical-delayed-major-partscore',
    kind: 'responderRebid',
    title: 'Choose a newly discovered spade fit at the two level',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['2S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'second', 2),
    callCategory: ['natural', 'signoff'],
    priority: { rank: 8, note: 'An established major fit is preferred to an uncertain minor preference.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context)?.second === 'S' && getResponderEconomicalSecondSuit(context)?.secondLevel === 1 && getResponderEconomicalSecondSuit(context)?.response === 'H') ? refineResponderEconomicalSuit(calls, context, 'second', 2).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'majorSecondPartscore'),
    meaning: 'Settle in spades after opener shows four and responder has four.',
  },
  //
  {
    id: 'responder-rebid-economical-delayed-major-invite',
    kind: 'responderRebid',
    title: 'Invite spade game after finding a delayed fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['3S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'second', 3),
    callCategory: ['natural', 'invitational'],
    priority: { rank: 8, note: 'An established major fit is preferred to an uncertain minor preference.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context)?.second === 'S' && getResponderEconomicalSecondSuit(context)?.secondLevel === 1 && getResponderEconomicalSecondSuit(context)?.response === 'H') ? refineResponderEconomicalSuit(calls, context, 'second', 3).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'majorSecondInvite'),
    meaning: 'Invite game in spades after the partnership discovers its eight-card fit.',
  },
  //
  {
    id: 'responder-rebid-economical-delayed-major-game',
    kind: 'responderRebid',
    title: 'Bid spade game after finding a delayed fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['4S'],
    callRefinement: (calls, context) => refineResponderEconomicalSuit(calls, context, 'second', 4),
    callCategory: ['natural', 'signoff'],
    priority: { rank: 8, note: 'An established major fit is preferred to an uncertain minor preference.' },
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context)?.second === 'S' && getResponderEconomicalSecondSuit(context)?.secondLevel === 1 && getResponderEconomicalSecondSuit(context)?.response === 'H') ? refineResponderEconomicalSuit(calls, context, 'second', 4).calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'majorSecondGame'),
    meaning: 'Place the contract in spades with game values and four-card support.',
  },
  //
  {
    id: 'responder-rebid-economical-game-notrump',
    kind: 'responderRebid',
    title: 'Choose notrump game with the remaining suit stopped',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => ({ calls: getSandwichResponderRebidInfo(context) === null ? [] : ((getResponderEconomicalSecondSuit(context) !== null) ? calls : []) }),
    appliesWhen: (call, context) => responderEconomicalDecisionApplies(call, context, 'gameNt'),
    meaning: 'Choose 3NT with balanced game strength and a basic stopper in the unbid suit.',
  },
  //
  {
    id: 'responder-rebid-boundary-after-economical-second-suit',
    kind: 'scopeBoundary',
    title: 'Further choices after opener shows two suits require hand judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    scopeBoundaryWhen: (context) => ({
      success: getResponderEconomicalSecondSuit(context) !== null,
      telemetryLines: ['Check the natural economical second-suit auction before showing guidance.'],
    }),
    meaning: 'Opener has described two natural suits and may have as many as 18 points. ' +
             'Further forcing inquiries, difficult strain choices, and slam interest depend ' +
             'on partnership agreements and details of both hands.',
    guidance: ['Those decisions rely on too many variables and judgment for this app to ' +
               'reliably provide practice; Pass is not automatically the right action.'],
  },
  //
  //// After responder makes a classic strong jump shift
  // The original single-jump response shows 17+ HCP and is game forcing.  These rules
  // handle clear game placements, economical major-fit confirmations, and stopping
  // at an already-bid game; other descriptive and slam-oriented continuations require judgment.
  {
    id: 'responder-rebid-game-after-strong-responder-jump-shift',
    kind: 'responderRebid',
    title: 'Choose a clear game after a classic strong jump-shift response',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing', interference: 'none',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', jump: 1 } },
    agreement: { setting: 'jumpShift', value: 'strong' },
    calls: ['Pass', '3NT', '4H', '4S'],
    callCategory: ['natural', 'signoff'],
    callRefinement: responderStrongJumpShiftGamePublicMeaning,
    deriveCallPublicMeaning: responderStrongJumpShiftGamePublicMeaning,
    appliesWhen: responderAfterStrongJumpShiftApplies,
    meaning: 'The original strong jump shift already forced game. Choose a known major fit ' +
             'or balanced notrump game; with minimum strong values, accept an appropriate game already bid.',
    guidance: ['A natural game placement does not settle whether the partnership could make slam. ' +
               'Further slam exploration requires judgment.'],
  },
  //
  {
    id: 'responder-rebid-confirm-major-fit-after-strong-responder-jump-shift',
    kind: 'responderRebid',
    title: 'Confirm a major fit economically after a classic strong jump shift',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall', 'other'], responderRebidAfterSandwich: 'gameForcing', interference: 'none',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', jump: 1 } },
    agreement: { setting: 'jumpShift', value: 'strong' },
    calls: ['3H', '3S'],
    // 'gameForcing' echoes the game force established by the original jump shift.
    // This fit-showing bid does not establish a separate obligation to reach game.
    callCategory: ['natural', 'gameForcing'],
    callRefinement: responderStrongJumpShiftMajorFitPublicMeaning,
    deriveCallPublicMeaning: responderStrongJumpShiftMajorFitPublicMeaning,
    appliesWhen: responderAfterStrongJumpShiftApplies,
    meaning: "Confirm an eight-card or longer fit in a major opener has shown while preserving bidding room.",
    guidance: ['Opener must continue toward game. Further slam exploration requires judgment.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-strong-responder-jump-shift',
    kind: 'scopeBoundary',
    title: 'Further game-forcing or slam choices after responder jump shifts strongly',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', interference: 'none',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', jump: 1 } },
    agreement: { setting: 'jumpShift', value: 'strong' },
    scopeBoundaryWhen: (context) => ({
      success: getResponderAfterStrongJumpShift(context) !== null,
      telemetryLines: ['Check the original responder strong jump shift and opener continuation.'],
    }),
    meaning: 'Responder has already forced the partnership to game and shown slam interest.',
    guidance: ['Descriptive rebids, uncertain game strain, and slam exploration may require ' +
               'further hand and partnership judgment.'],
  },
  //
  //// After opener reverses or makes a natural strong jump shift
  // Reverse: one-round forcing, but not necessarily to game. Jump shift: game forcing.
  // Model only contract choices justified by clear strain and strength; an unclear continuation
  // must not acquire an automatic Pass or a conventional waiting-bid meaning.
  {
    id: 'responder-rebid-strong-second-suit-major-game',
    kind: 'responderRebid',
    title: 'Choose a supported major game after opener shows a strong second suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble', 'ntOvercall'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['4H', '4S'],
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: responderStrongSecondSuitGamePublicMeaning,
    priority: { rank: 5, note: 'An established major fit generally favors the major-suit game.' },
    appliesWhen: responderStrongSecondSuitGameApplies,
    meaning: 'Place game in a major shown by opener when responder provides enough support. ' +
             'After a reverse, use sufficient game values; after a jump shift game is already forced.',
  },
  //
  {
    id: 'responder-rebid-strong-second-suit-3nt',
    kind: 'responderRebid',
    title: "Choose 3NT after opener's strong natural second suit",
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['none', 'suitOvercall', 'takeoutDouble'], responderRebidAfterSandwich: 'nonGameForcing',
                      openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: responderStrongSecondSuitGamePublicMeaning,
    appliesWhen: responderStrongSecondSuitGameApplies,
    meaning: 'Balanced values and a stopper in the unbid suit make notrump game a reasonable choice.',
    guidance: ['An eight-card major fit may be preferable when responder can support it.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-reverse',
    kind: 'scopeBoundary',
    title: 'A reverse requires responder to continue even with minimum strength',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    scopeBoundaryWhen: (context) => ({
      success: getResponderStrongSecondSuit(context)?.kind === 'reverse',
      telemetryLines: ['Check for a natural one-round-forcing reverse.'],
    }),
    meaning: 'Opener has shown extra strength with a reverse and responder must bid again. ' +
             'This is not necessarily a game force, so a minimum responder may need to ' +
             'make a discouraging but forcing continuation rather than jump to game.',
    guidance: ['The best lower-level response depends on the agreed treatment of weak ' +
               'continuations, suit fits and stoppers. Pass immediately after the reverse is not appropriate.'],
  },
  //
  {
    id: 'responder-rebid-boundary-after-strong-opener-jump-shift',
    kind: 'scopeBoundary',
    title: 'A strong opener jump shift commits the partnership to game',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'none', openerLevel: 1, openerStrain: 'suit',
                      responderCall: { kind: 'newSuit', level: 1, jump: 0 } },
    scopeBoundaryWhen: (context) => ({
      success: getResponderStrongSecondSuit(context)?.kind === 'jumpShift',
      telemetryLines: ['Check for a natural game-forcing jump shift.'],
    }),
    meaning: "Opener's strong jump shift commits the partnership to game. When the " +
             'best strain is still uncertain, responder should continue describing the hand.',
    guidance: ['Choosing the next descriptive call or investigating slam depends on ' +
               'partnership agreements and hand judgment; Pass below game is not appropriate.'],
  },

  //// Responder after reviewed sandwich interference
  {
    id: 'responder-rebid-sandwich-competitive-major-raise', kind: 'responderRebid',
    title: 'Compete to three in the established nine-card major fit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: ['naturalSuit', 'naturalNotrump'] },
    calls: ['3H', '3S'], callCategory: ['natural'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'competitiveMajor'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'competitiveMajor'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'competitiveMajor'),
    meaning: 'Opener raised with four-card support; five or more cards in responder’s major guarantee nine trumps. The cheapest three-level raise competes rather than invites game.',
    guidance: ['BiddyBop uses 8–12 total points with shortage and a guaranteed nine-card fit. Experienced players sometimes compete with eight trumps depending on working honors, vulnerability and the auction.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-diamond-pass', kind: 'responderRebid',
    title: 'Accept opener’s four-card diamond raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondPass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondPass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'diamondPass'),
    meaning: 'With minimum support values, play two diamonds.',
  },
  //
  {
    id: 'responder-rebid-sandwich-diamond-invite', kind: 'responderRebid',
    title: 'Invite game after opener raises diamonds',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['3D'], callCategory: ['natural', 'invitational'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondInvite'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondInvite'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'diamondInvite'),
    meaning: 'A genuine four-card diamond raise establishes a fit; 11–12 shortage points support a voluntary invitation.',
  },
  //
  {
    id: 'responder-rebid-sandwich-diamond-invite-nt', kind: 'responderRebid',
    title: 'Invite notrump game after a diamond raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['2NT'], callCategory: ['natural', 'invitational'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondInviteNt'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondInviteNt'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'diamondInviteNt'),
    meaning: 'Balanced 11–12 HCP and appropriate opposing stoppers support a natural notrump invitation.',
  },
  //
  {
    id: 'responder-rebid-sandwich-diamond-game-nt', kind: 'responderRebid',
    title: 'Choose notrump game after a diamond raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['3NT'], callCategory: ['natural', 'signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondGameNt'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'diamondGameNt'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'diamondGameNt'),
    meaning: 'Balanced 13–16 HCP and appropriate opposing stoppers support natural notrump game.',
  },
  //
  {
    id: 'responder-rebid-sandwich-pass-six-card-minor', kind: 'responderRebid',
    title: 'Accept opener’s known six-card minor with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatMinorPass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatMinorPass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'repeatMinorPass'),
    meaning: 'A reviewed competitive minor repeat promises six cards; a doubleton establishes an eight-card fit. With minimum values and no independently long response suit, Pass can accept the contract.',
    guidance: ['A known eight-card fit is not an automatic reason to raise a competitive three-level minor to four.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-pass-six-card-major', kind: 'responderRebid',
    title: 'Accept opener’s known six-card major with minimum values',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatMajorPass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatMajorPass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'repeatMajorPass'),
    meaning: 'With ordinary minimum values, prefer opener’s six-card major to an uncertain responder suit.',
  },
  //
  {
    id: 'responder-rebid-sandwich-repeat-after-opener-pass', kind: 'responderRebid',
    title: 'Compete economically in your own good six-card suit',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'pass', sandwichAdvancerCallKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['2D', '2H', '2S'], callCategory: ['natural'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatAfterPass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'repeatAfterPass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'repeatAfterPass'),
    meaning: 'Opener has not shown support. An economical repeat describes an independent good six-card or longer suit.',
    guidance: ['BiddyBop uses 8–12 total points with length and concentrated honors for this competitive action. Suit quality, vulnerability and the auction may justify a different choice.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-pass-after-opener-pass', kind: 'responderRebid',
    title: 'Minimum responder passes when further competition is not justified',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt', 'naturalSimpleRaise', 'naturalNonjumpTwoLevelNewSuit', 'naturalInvitation', 'naturalWeakJumpShift'], sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'pass', sandwichAdvancerCallKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    fallbackPass: 'Call',
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'passAfterPass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'passAfterPass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'passAfterPass'),
    meaning: 'Partner’s actual Pass made no additional fit or strength promise. With limited values and no independently qualifying competitive action, responder may Pass.',
    guidance: ['After a compulsory takeout advance the opponent may have zero HCP. Passing need not mean that both opponents have constructive values.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-delayed-major-support', kind: 'responderRebid',
    title: 'Show delayed three-card major support economically',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalOneNt', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'], sandwichAdvancerCallKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['2H', '2S', '3H', '3S'], callCategory: ['natural'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'delayedMajor'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'delayedMajor'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'delayedMajor'),
    meaning: 'The original natural 1NT response can conceal a three-card limit raise. With that actual support and 11–12 shortage points, show the major at the cheapest reviewed competitive level.',
    guidance: ['The natural competitive preference is not a voluntary jump invitation. The exact range is a selected teaching constraint; reassess working values and the auction.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-pass-competitive-major-raise', kind: 'responderRebid',
    title: 'Accept opener’s competitive major raise',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalSimpleRaise', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'simpleRaisePass'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'simpleRaisePass'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'simpleRaisePass'),
    meaning: 'Opener competed to three with six or more trumps rather than inviting game. Responder with ordinary minimum raise values accepts the competitive contract.',
  },
  //
  {
    id: 'responder-rebid-sandwich-compete-after-simple-major-raise', kind: 'responderRebid',
    title: 'Compete to three with additional major support',
    auctionContext: { stage: 'responderRebid', sandwichInterference: ['suitOvercall', 'takeoutDouble', 'ntOvercall'],
                      sandwichResponseKind: 'naturalSimpleRaise', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'pass', sandwichAdvancerCallKind: 'pass' },
    calls: ['3H', '3S'], callCategory: ['natural'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'simpleRaiseCompete'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'simpleRaiseCompete'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'simpleRaiseCompete'),
    meaning: 'Four or more cards opposite opener’s five-card major guarantee nine trumps; the cheapest three-level raise competes rather than invites.',
    guidance: ['BiddyBop uses 8–10 shortage points for this minimum competitive raise. With eight trumps or borderline values, vulnerability and hand judgment can change the decision.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-pass-invitation-game', kind: 'responderRebid',
    title: 'Accept opener’s natural game after a competitive invitation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'suitOvercall',
                      sandwichResponseKind: 'naturalInvitation', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: ['naturalSuit', 'naturalNotrump'], sandwichAdvancerCallKind: 'pass' },
    calls: ['Pass'], callCategory: ['signoff'],
    callRefinement: (calls, context) => refineSandwichResponderRebid(calls, context, 'acceptInvitationGame'),
    deriveCallPublicMeaning: (calls, context) => refineSandwichResponderRebid(calls, context, 'acceptInvitationGame'),
    appliesWhen: (call, context) => sandwichResponderRebidApplies(call, context, 'acceptInvitationGame'),
    meaning: 'Opener accepted the original natural invitation and placed game. Ordinary invitational values can Pass.',
  },
  //
  {
    id: 'responder-rebid-sandwich-boundary-penalty-conversion', kind: 'scopeBoundary',
    title: 'The opponent passed an outstanding takeout Double',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'takeoutDouble',
                      sandwichOpenerRebidKind: 'pass', sandwichAdvancerCallKind: 'pass' },
    meaning: 'The contract is still doubled. Advancer’s Pass can convert the takeout Double to penalties.',
    guidance: ['Whether to play the doubled contract, escape or Redouble requires defensive and playing-strength judgment outside this treatment.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-boundary-game-force', kind: 'scopeBoundary',
    title: 'Competitive continuations of an established game force',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'present', sandwichResponseGameForcing: true },
    meaning: 'The original response established a game force. Competition changes the available calls, but does not erase the prior game commitment.',
    guidance: ['Before our partnership places game, do not treat an ordinary below-game Pass as fulfilling the game force. Competitive penalty, strain and slam decisions require judgment.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-boundary-reverse', kind: 'scopeBoundary',
    title: 'A genuine reverse with no subsequent intervention requires a continuation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'present', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'naturalSuit', sandwichAdvancerCallKind: 'pass' },
    scopeBoundaryWhen: (context) => ({ success: sandwichResponderReverse(context),
      telemetryLines: ['Check the unchanged natural reverse and advancer’s physical Pass.'] }),
    meaning: 'Opener’s genuine reverse created a new one-round force. Advancer Passed, so responder must continue.',
    guidance: ['Further weak or forcing descriptions after the reverse depend on partnership agreements and hand judgment.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-boundary-unsupported-opener', kind: 'scopeBoundary',
    title: 'Unsupported or artificial opener continuation',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'present', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: 'other' },
    meaning: 'Opener’s second call does not have a reviewed natural meaning in this auction.',
    guidance: ['Do not infer natural length or strength from a printed strain. Further bidding requires partnership judgment.'],
  },
  //
  {
    id: 'responder-rebid-sandwich-boundary', kind: 'scopeBoundary',
    title: 'Further competitive responder decisions require judgment',
    auctionContext: { stage: 'responderRebid', sandwichInterference: 'present', sandwichResponseGameForcing: false,
                      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    scopeBoundaryWhen: (context) => {
      const info = getSandwichResponderRebidInfo(context);
      return { success: info !== null && !(info.overcall === 'Double' && info.rebid === 'Pass' && info.advance === 'Pass') &&
        !(info.advance === 'Pass' && sandwichResponderReverse(context)),
        telemetryLines: ['Check other physical sandwich responder continuations.'] };
    },
    meaning: 'The actual competition may interrupt a one-round force and change which natural descriptions are still economical.',
    guidance: ['Do not assume a blocked invitation can be promoted, an artificial suit is natural, or a compulsory takeout advance shows strength. Reopening Doubles, penalty decisions, stronger and displaced bids require further judgment.'],
  },
];
