/// Advancing Overcalls and Competitive Bidding

import { type BidRule } from './bidding-types';
import { NaturalOneNtPartnerCallRules } from './natural-1nt-partner-calls';
import { NaturalOneNtInterferencePartnerCallRules } from './natural-1nt-interference-partner-calls';
import { declaredCallsPublicMeaning } from './common-rule-helpers';
import { refineSandwichSuitAdvanceRaise, sandwichSuitAdvanceRaiseApplies,
         refineSandwichSuitAdvanceNewSuit, sandwichSuitAdvanceNewSuitApplies,
         sandwichSuitAdvanceNtApplies, sandwichSuitAdvanceBoundary,
         naturalNotrumpAdvanceApplies, naturalNotrumpAfterResponderActionApplies,
         responderPreemptiveActionPassApplies, responderPreemptiveActionBoundaryApplies,
         unsupportedResponderActionAdvanceBoundary,
         naturalTakeoutDoubleNotrumpAdvanceApplies,
         naturalTwoLevelNotrumpAdvanceApplies, refineTakeoutDoubleSuitAdvance,
         takeoutDoubleMinimumSuitAdvanceApplies, refineSandwichTakeoutAdvancePublicMeaning,
         sandwichTakeoutFitAdvanceApplies, sandwichTakeoutAdvanceBoundary,
         refineTakeoutDoubleCuebid, refineTakeoutDoubleMajorGame,
         naturalSuitOvercallPassApplies,
         refineAdvancerCuebid, refineAdvancerNewSuit, refineAdvancerRaise,
         refineAdvancerTwoLevelCuebid, refineAdvancerTwoLevelNewSuit,
         refineAdvancerTwoLevelRaise, overcallResponderRaisePassApplies,
         refineAdvancerRaiseAfterResponderRaise, refineAdvancerCuebidAfterResponderRaise,
         refineAdvancerNewSuitAfterResponderRaise, responsiveDoubleAfterOvercallRaiseApplies,
         refineAdvancerTwoLevelRaiseAfterResponderRaise,
         refineAdvancerTwoLevelCuebidAfterResponderRaise,
         refineAdvancerTwoLevelNewSuitAfterResponderRaise,
         twoLevelOvercallResponderRaisePassApplies,
         responsiveDoubleAfterTwoLevelOvercallRaiseApplies,
         takeoutResponderRaisePassApplies, refineTakeoutNewSuitAfterResponderRaise,
         refineTakeoutCuebidAfterResponderRaise, responsiveDoubleAfterTakeoutRaiseApplies,
         overcallResponderNaturalActionPassApplies,
         refineAdvancerRaiseAfterResponderNaturalAction,
         refineAdvancerCuebidAfterResponderNaturalAction,
         refineAdvancerNewSuitAfterResponderNaturalAction,
         takeoutResponderNaturalActionPassApplies,
         refineTakeoutNewSuitAfterResponderNaturalAction,
         refineTakeoutCuebidAfterResponderNaturalAction, overcallNegativeDoublePassApplies,
         refineAdvancerRaiseAfterNegativeDouble, refineAdvancerCuebidAfterNegativeDouble,
         naturalNotrumpAfterNegativeDoubleApplies, refineSelectedNewSuitAfterNegativeDouble,
         strengthRedoubleAfterNegativeDoubleApplies, refineTakeoutEscapeAfterResponderRedouble,
         jumpOvercallPassApplies, refineDontAdvance, refineNaturalOneNtAdvance,
         naturalOneNtAdvanceApplies, naturalOneNtAdvanceBoundary,
         naturalOneNtAdvanceUnsupportedResponderBoundary, refineJumpOvercallRaise,
         refineJumpOvercallMajorGame, refineJumpOvercallNewSuit,
         twoLevelOvercallNewSuitPublicMeaning, advanceNewSuitAfterResponderRaisePublicMeaning,
         responsiveDoublePublicMeaning, advanceNewSuitAfterNaturalActionPublicMeaning,
         advanceNewSuitAfterNegativeDoublePublicMeaning, jumpOvercallNewSuitPublicMeaning } from './advancing-functions';


/// Direct and sandwich advancing share this collection; auction contexts isolate their treatments.
export const AdvanceRules: BidRule[] = [
  ...NaturalOneNtPartnerCallRules,
  ...NaturalOneNtInterferencePartnerCallRules,
  //// Natural sandwich 1NT -- Further opponent interference
  {
    id: 'advance-sandwich-1nt-interference-boundary', kind: 'scopeBoundary',
    title: 'Further competition after a natural sandwich 1NT',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'ntOvercall',
      sandwichOpenerRebidKind: ['naturalSuit', 'naturalNotrump', 'other'] },
    meaning: 'Opener has acted again after partner’s natural 16–18 HCP 1NT overcall. ' +
      'The ordinary Stayman and transfer treatments do not apply without an agreement for this interference.',
    guidance: ['The app does not teach a competitive convention or recommend an automatic Pass here.'],
  },
  //// Natural sandwich suit overcall -- Advances after opener's actual rebid
  {
    id: 'advance-sandwich-suit-simple-raise-to-two', kind: 'advance',
    title: 'Raise partner’s natural sandwich overcall economically to two',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['2C', '2D', '2H', '2S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceRaise, deriveCallPublicMeaning: refineSandwichSuitAdvanceRaise,
    appliesWhen: (call, context) => sandwichSuitAdvanceRaiseApplies(call, context, 3, 6),
    meaning: 'Economical nonforcing raise: 3+ trumps and 6–10 total points with shortage.',
  },
  {
    id: 'advance-sandwich-suit-simple-raise-to-three', kind: 'advance',
    title: 'Raise partner’s two-level sandwich overcall after opener Passes',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt'], sandwichOpenerRebidKind: 'pass' },
    calls: ['3C', '3D', '3H', '3S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceRaise, deriveCallPublicMeaning: refineSandwichSuitAdvanceRaise,
    appliesWhen: (call, context) => sandwichSuitAdvanceRaiseApplies(call, context, 3, 7),
    meaning: 'Ordinary nonforcing raise to three: 3+ trumps and 7–10 shortage points.',
  },
  {
    id: 'advance-sandwich-suit-competitive-raise-to-three', kind: 'advance',
    title: 'Raise partner economically to three after opener competes again',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt'], sandwichOpenerRebidKind: ['naturalSuit', 'naturalNotrump'] },
    calls: ['3C', '3D', '3H', '3S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceRaise, deriveCallPublicMeaning: refineSandwichSuitAdvanceRaise,
    appliesWhen: (call, context) => sandwichSuitAdvanceRaiseApplies(call, context, 3, 6, 8),
    meaning: 'Economical competitive nonforcing raise, not an invitation: 4+ trumps and 6–10 shortage points, or exactly three and 8–10.',
    guidance: ['Experienced players may compete with eight trumps depending on hand and auction judgment.'],
  },
  {
    id: 'advance-sandwich-suit-raise-after-two-level-or-higher-response', kind: 'advance',
    title: 'Give a sound economical fit raise after a two-level response or higher invitation/weak shift',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: ['naturalNonjumpTwoLevelNewSuit', 'naturalInvitation', 'naturalWeakJumpShift'],
      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['3C', '3D', '3H', '3S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceRaise, deriveCallPublicMeaning: refineSandwichSuitAdvanceRaise,
    appliesWhen: (call, context) => sandwichSuitAdvanceRaiseApplies(call, context,
      context.auction[context.auction.length - 1] === 'Pass' ? 3 : 4, 7),
    meaning: 'Natural economical nonforcing raise: 7–10 shortage points and 3+ trumps after opener Passes, 4+ after opener competes.',
  },
  {
    id: 'advance-sandwich-suit-raise-after-simple-raise', kind: 'advance',
    title: 'Compete with a guaranteed nine-card fit after the opponents raise',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: 'naturalSimpleRaise', sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['3C', '3D', '3H', '3S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceRaise, deriveCallPublicMeaning: refineSandwichSuitAdvanceRaise,
    appliesWhen: (call, context) => sandwichSuitAdvanceRaiseApplies(call, context, 4, 7),
    meaning: 'Economical nonforcing raise: 4+ trumps and 7–10 shortage points, guaranteeing at least nine trumps.',
    guidance: ['The opponents have announced a fit. A conservative competitive raise needs stronger support.'],
  },
  {
    id: 'advance-sandwich-suit-independent-new-suit', kind: 'advance',
    title: 'Show an independently playable natural suit economically',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt'],
      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['1C', '1D', '1H', '1S', '2C', '2D', '2H', '2S'], callCategory: ['natural'],
    callRefinement: refineSandwichSuitAdvanceNewSuit, deriveCallPublicMeaning: refineSandwichSuitAdvanceNewSuit,
    appliesWhen: sandwichSuitAdvanceNewSuitApplies,
    meaning: 'Natural nonforcing economical new suit at one or two: good six or more cards and 10+ HCP.',
    guidance: ['Partner may Pass; this is not the forcing direct two-level new-suit advance.'],
  },
  {
    id: 'advance-sandwich-suit-natural-1nt', kind: 'advance',
    title: 'Advance a one-level sandwich overcall with natural 1NT',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: 'naturalOneLevelNewSuit', sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['1NT'], callCategory: ['natural'], deriveCallPublicMeaning: declaredCallsPublicMeaning,
    appliesWhen: sandwichSuitAdvanceNtApplies,
    meaning: 'Natural nonforcing 1NT: balanced 8–11 HCP with all opposing naturally named suits stopped.',
    guidance: ['Prefer a suitable fit raise when both natural descriptions qualify.'],
  },
  {
    id: 'advance-sandwich-suit-natural-3nt', kind: 'advance',
    title: 'Bid a clear natural notrump game after a two-level sandwich overcall of 1NT',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichResponseKind: 'naturalOneNt', sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    calls: ['3NT'], callCategory: ['natural', 'signoff'], deriveCallPublicMeaning: declaredCallsPublicMeaning,
    appliesWhen: sandwichSuitAdvanceNtApplies,
    meaning: 'Natural 3NT game: balanced 14–17 HCP with all opposing naturally named suits stopped.',
  },
  {
    id: 'advance-sandwich-suit-pass', kind: 'advance',
    title: 'Pass a nonforcing natural sandwich overcall without a suitable advance',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    fallbackPass: 'CallOrScopeBoundary',
    calls: ['Pass'], callCategory: ['signoff'],
    meaning: 'Pass when no selected constructive action or exceptional judgment boundary qualifies.',
    guidance: ['Partner’s natural overcall is nonforcing. A cautious Pass may also be reasonable with a qualifying competitive hand.'],
  },
  {
    id: 'advance-sandwich-suit-judgment-boundary', kind: 'scopeBoundary',
    title: 'Substantial advance without a selected natural competitive treatment',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    scopeBoundaryWhen: sandwichSuitAdvanceBoundary,
    meaning: 'Strong support, displaced fit competition, a good long side suit or substantial stopped NT values may require further judgment.',
    guidance: ['No automatic raise to four, stronger cuebid, responsive Double, or higher-level independent suit is taught here.'],
  },
  {
    id: 'advance-sandwich-suit-unsupported-opener-action-boundary', kind: 'scopeBoundary',
    title: 'Unreviewed opener action after a natural sandwich overcall',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'suitOvercall',
      sandwichOpenerRebidKind: 'other' },
    meaning: 'Opener’s actual action has an unsupported, ambiguous or artificial meaning for this continuation.',
    guidance: ['The natural overcall itself was nonforcing; the selected natural advances do not cover this subsequent action.'],
  },
  //
  //// Sandwich takeout Double -- Advances after opener's actual rebid
  {
    // maybeSuppressMinimumTakeoutAdvance prefers the qualifying invitation to the minimum advance.
    id: 'advance-sandwich-takeout-minimum-suit', kind: 'advance',
    title: 'Choose a compulsory economical suit after the sandwich Double',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble',
      sandwichOpenerRebidKind: 'pass' },
    calls: ['1H', '1S', '2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callCategory: ['natural'],
    callRefinement: (calls, context) => refineTakeoutDoubleSuitAdvance(calls, context, 0),
    deriveCallPublicMeaning: (calls, context) => refineSandwichTakeoutAdvancePublicMeaning(calls, context, 0),
    appliesWhen: takeoutDoubleMinimumSuitAdvanceApplies,
    meaning: 'Natural compulsory economical suit advance, possibly with zero HCP.',
    guidance: ['Prefer a four-card or longer unbid suit; use a three-card fallback if necessary. ' +
      'The selected treatment allows up to 11 length points when no invitation qualifies. ' +
      'A cheapest three-level response is not a jump invitation. Stronger hands or penalty conversion require judgment.'],
  },
  {
    // maybeSuppressMinimumTakeoutAdvance prefers the qualifying invitation to the minimum advance.
    id: 'advance-sandwich-takeout-invitational-jump', kind: 'advance',
    title: 'Invite with a single jump after the sandwich Double',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble',
      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt'], sandwichOpenerRebidKind: 'pass' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callCategory: ['natural', 'invitational'],
    callRefinement: (calls, context) => refineTakeoutDoubleSuitAdvance(calls, context, 1),
    deriveCallPublicMeaning: (calls, context) => refineSandwichTakeoutAdvancePublicMeaning(calls, context, 1),
    appliesWhen: (call, context) => sandwichTakeoutFitAdvanceApplies(call, context, true),
    meaning: 'Natural nonforcing single jump: 9–11 length points, 8+ HCP and a guaranteed eight-card fit.',
    guidance: ['The familiar invitational jump is based on strength and fit. The exact length-point range, ' +
      'HCP floor and guaranteed eight-card requirement are BiddyBop teaching constraints; actual playing strength and suit quality matter.'],
  },
  {
    id: 'advance-sandwich-takeout-free-suit', kind: 'advance',
    title: 'Make an economical constructive free advance after the Double is displaced',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble',
      sandwichResponseKind: ['naturalOneLevelNewSuit', 'naturalOneNt', 'naturalSimpleRaise'],
      sandwichOpenerRebidKind: ['naturalSuit', 'naturalNotrump'] },
    calls: ['1H', '1S', '2C', '2D', '2H', '2S'], callCategory: ['natural'],
    callRefinement: (calls, context) => refineTakeoutDoubleSuitAdvance(calls, context, 0),
    deriveCallPublicMeaning: (calls, context) => refineSandwichTakeoutAdvancePublicMeaning(calls, context, 0),
    appliesWhen: (call, context) => sandwichTakeoutFitAdvanceApplies(call, context, false),
    meaning: 'Natural nonforcing free advance: 6–10 length points and a guaranteed eight-card fit.',
    guidance: ['Opener’s intervening bid removes the obligation to respond. BiddyBop selects economical ' +
      'one-/two-level competition with this strength and fit; vulnerability, suit quality and distribution can justify different choices.'],
  },
  {
    id: 'advance-sandwich-takeout-free-pass', kind: 'advance',
    title: 'Pass after opener displaces the sandwich Double',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble',
      sandwichOpenerRebidKind: ['naturalSuit', 'naturalNotrump'] },
    fallbackPass: 'CallOrScopeBoundary',
    calls: ['Pass'], callCategory: ['signoff'],
    meaning: 'Pass when no selected constructive free advance or judgment boundary qualifies.',
    guidance: ['The Double is no longer outstanding; you do not have to bid. A cautious Pass can also be reasonable with a constructive hand.'],
  },
  {
    id: 'advance-sandwich-takeout-judgment-boundary', kind: 'scopeBoundary',
    title: 'Exceptional or substantial sandwich takeout advance',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble',
      sandwichOpenerRebidKind: ['pass', 'naturalSuit', 'naturalNotrump'] },
    scopeBoundaryWhen: sandwichTakeoutAdvanceBoundary,
    meaning: 'Strong advances, exceptional shortage in all available suits or displaced fit competition require judgment.',
    guidance: ['No strong-doubler response system, penalty conversion, responsive Double or automatic higher-level free bid is taught here.'],
  },
  {
    id: 'advance-sandwich-takeout-unsupported-opener-action-boundary', kind: 'scopeBoundary',
    title: 'Unreviewed opener action after a sandwich Double',
    auctionContext: { stage: 'sandwichAdvancing', sandwichInterference: 'takeoutDouble', sandwichOpenerRebidKind: 'other' },
    meaning: 'Opener’s subsequent call is not a reviewed natural rebid or Pass for this continuation.',
  },
  //
  //// Natural 2NT overcall of a weak two -- Systems-on advances
  // Systems-on advances after a natural 2NT overcall of a weak two.  The convention mechanics
  // match ordinary 2NT methods, but these strength ranges reflect partner's 15-18 HCP overcall.
  {
    id: 'advance-weak-two-2nt-pass-0-7',
    kind: 'advance',
    title: 'Pass a natural 2NT overcall with weak values',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { hcp: { min: 0, max: 7 } },
    meaning: 'Sign off in 2NT with 0-7 HCP when no preferred major-suit convention applies.',
    guidance: ['A Jacoby transfer with a five-card major may still be preferable to Pass.'],
  },
  //
  {
    id: 'advance-weak-two-2nt-3nt-8-15',
    kind: 'advance',
    title: 'Bid 3NT over a natural 2NT overcall with game-going balanced values',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['3NT'],
    callCategory: ['signoff', 'natural'],
    appliesWhen: { hcp: { min: 8, max: 15 }, shape: { balanced: true } },
    meaning: 'Natural game in notrump opposite partner’s 15-18 HCP balanced overcall.',
    guidance: ['With 8-9 HCP there is no lower natural notrump invitation available after 2NT; ' +
               'this simplified treatment bids game.',
               'With slam-oriented values above this range, later slam exploration is outside ' +
               'this compact weak-two-defense family.'],
  },
  //
  {
    id: 'advance-weak-two-2nt-stayman',
    kind: 'advance',
    title: 'Use Stayman after a natural 2NT overcall',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['3C'],
    agreement: { setting: 'stayman', value: true,
                 note: '3C asks the 2NT overcaller for a four-card major.' },
    callCategory: ['forcing', 'conventional'],
    priority: { rank: 20 },
    appliesWhen: { hcp: { min: 8 }, suitLengths: [{ suit: 'major', exact: 4 }] },
    meaning: 'Stayman asks the natural 2NT overcaller for a four-card major.',
    guidance: ['Use the same Stayman convention as after a 2NT opening, but judge game strength ' +
               'against partner’s 15-18 HCP overcall.'],
  },
  //
  {
    id: 'advance-weak-two-2nt-transfer-to-hearts',
    kind: 'advance',
    title: 'Transfer to hearts after a natural 2NT overcall',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['3D'],
    agreement: { setting: 'jacobyTransfers', value: true,
                 note: '3D asks the 2NT overcaller to bid 3H.' },
    callCategory: ['forcing', 'conventional'],
    priority: { rank: 20 },
    appliesWhen: { hcp: { min: 0 }, suitLengths: [{ suit: 'H', min: 5 }] },
    meaning: 'Jacoby transfer asks the 2NT overcaller to bid 3H.',
  },
  //
  {
    id: 'advance-weak-two-2nt-transfer-to-spades',
    kind: 'advance',
    title: 'Transfer to spades after a natural 2NT overcall',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['3H'],
    agreement: { setting: 'jacobyTransfers', value: true,
                 note: '3H asks the 2NT overcaller to bid 3S.' },
    callCategory: ['forcing', 'conventional'],
    priority: { rank: 20 },
    appliesWhen: { hcp: { min: 0 }, suitLengths: [{ suit: 'S', min: 5 }] },
    meaning: 'Jacoby transfer asks the 2NT overcaller to bid 3S.',
  },
  //
  {
    id: 'advance-weak-two-2nt-natural-major-signoff',
    kind: 'advance',
    title: 'Bid a weak major naturally when transfers are off',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['3H', '3S'],
    agreement: { setting: 'jacobyTransfers', value: false,
                 note: 'Without transfers, 3H and 3S are natural weak signoffs.' },
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: { hcp: { min: 0, max: 7 }, suitLengths: [{ min: 5 }] },
    meaning: 'Natural weak signoff in a five-card or longer major.',
  },
  //
  {
    id: 'advance-weak-two-2nt-natural-major-game',
    kind: 'advance',
    title: 'Bid game naturally in a long major when Texas is off',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['4H', '4S'],
    agreement: { setting: 'texasTransfers', value: false,
                 note: 'Without Texas, bid the six-card major naturally at game.' },
    callCategory: ['natural', 'signoff'],
    priority: { rank: 30 },
    appliesWhen: { hcp: { min: 10, max: 15 }, suitLengths: [{ min: 6 }],
                   shape: { noFourCardOtherMajor: true } },
    meaning: 'Natural game signoff in a six-card or longer major.',
  },
  //
  {
    id: 'advance-weak-two-2nt-texas-to-hearts',
    kind: 'advance',
    title: 'Use Texas to transfer to hearts after a natural 2NT overcall',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['4D'],
    agreement: { setting: 'texasTransfers', value: true,
                 note: '4D asks the 2NT overcaller to bid 4H.' },
    callCategory: ['gameForcing', 'conventional'],
    priority: { rank: 30 },
    appliesWhen: { hcp: { min: 10, max: 15 },
                   suitLengths: [{ suit: 'H', min: 6 }, { suit: 'S', max: 3 }] },
    meaning: 'Texas transfer asks the 2NT overcaller to bid 4H.',
  },
  //
  {
    id: 'advance-weak-two-2nt-texas-to-spades',
    kind: 'advance',
    title: 'Use Texas to transfer to spades after a natural 2NT overcall',
    auctionContext: { partnerNaturalTwoNtOverWeakTwo: true },
    calls: ['4H'],
    agreement: { setting: 'texasTransfers', value: true,
                 note: '4H asks the 2NT overcaller to bid 4S.' },
    callCategory: ['gameForcing', 'conventional'],
    priority: { rank: 30 },
    appliesWhen: { hcp: { min: 10, max: 15 },
                   suitLengths: [{ suit: 'S', min: 6 }, { suit: 'H', max: 3 }] },
    meaning: 'Texas transfer asks the 2NT overcaller to bid 4S.',
  },
  //// DONT over a strong 1NT -- Basic pass-or-correct advances
  // DONT advances after an opposing strong 1NT are simple pass-or-correct decisions.
  // This first treatment stops if responder competes rather than passing.
  {
    id: 'advance-dont-pass-or-correct',
    kind: 'advance',
    title: 'Use the basic DONT pass-or-correct advance',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: true },
    calls: ['Pass', '2C', '2D', '2H', '2S'],
    callRefinement: refineDontAdvance,
    callCategory: ['conventional'],
    meaning: 'Accept partner’s shown suit when it fits, or make the cheapest DONT ' +
             'relay/correction.',
    guidance: ['After Double, relay to 2C. After 2C or 2D, pass with a fit or bid the next suit ' +
               'to ask partner to pass or correct. After 2H, choose the preferred major.',
               'Game inquiries and continuations after responder competes are outside the app’s teaching scope.'],
  },
  //// Natural defense of strong 1NT -- Selected advances
  // A natural two-level overcall shows six or more cards in the named suit.
  // The same nonforcing meanings apply after responder Pass, negative Double, or
  // a legal natural two-level suit; other actions remain a judgment boundary.
  {
    id: 'advance-natural-vs-1nt-pass',
    kind: 'advance',
    title: 'Pass without a suitable natural advance over 1NT',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: (call, context) => naturalOneNtAdvanceApplies(call, context, 'pass'),
    meaning: 'Pass partner’s nonforcing natural two-level overcall when no constructive ' +
             'advance qualifies and no strong-hand judgment boundary applies.',
    guidance: ['Poor fit alone does not impose a 10-HCP ceiling on Pass. ' +
               'A conservative Pass with a marginal constructive possibility can still ' +
               'be reasonable depending on vulnerability and other judgment.',
               'After responder’s negative Double, Pass may leave partner playing a ' +
               'doubled contract if opener also Passes.'],
  },
  //
  {
    id: 'advance-natural-vs-1nt-competitive-raise',
    kind: 'advance',
    title: 'Raise the natural overcall competitively to three',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineNaturalOneNtAdvance(calls, context, 'raise'),
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => naturalOneNtAdvanceApplies(call, context, 'raise'),
    meaning: 'A competitive nonforcing raise, not a routine game invitation.',
    guidance: ['With exactly three trumps, require 7–10 total points with shortage, ' +
               '6–9 actual HCP. With four or more trumps, require 4–10 total points ' +
               'with shortage, 4–9 actual HCP. Two-card support is insufficient.'],
  },
  //
  {
    id: 'advance-natural-vs-1nt-independent-new-suit',
    kind: 'advance',
    title: 'Offer an independently playable new suit at the two level',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    calls: ['2D', '2H', '2S'],
    callRefinement: (calls, context) => refineNaturalOneNtAdvance(calls, context, 'newSuit'),
    callCategory: ['natural', 'signoff'],
    appliesWhen: (call, context) => naturalOneNtAdvanceApplies(call, context, 'newSuit'),
    meaning: 'Natural, nonforcing offer to play in advancer’s independent six-card-or-longer suit.',
    guidance: ['Requires at least 7 actual HCP, six cards in the suit, Klinger suit-quality ' +
               'score of at least 10, the existing preempt-honor-quality test, and at most ' +
               'one card in partner’s overcalled suit. It is not a relay or a game try.'],
  },
  //
  {
    id: 'advance-natural-vs-1nt-strong-support-boundary',
    kind: 'scopeBoundary',
    title: 'Strong fit over a natural 1NT defense requires judgment',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    scopeBoundaryWhen: (context) => naturalOneNtAdvanceBoundary(context, 'strongSupport'),
    meaning: 'Three or more trumps with 11+ total points with shortage or 10+ actual ' +
             'HCP require judgment beyond the routine competitive three-level raise.',
    guidance: ['Game prospects depend on fit, playing strength, honor location and ' +
               'vulnerability. The app does not automatically recommend Pass or game.'],
  },
  //
  {
    id: 'advance-natural-vs-1nt-strong-misfit-boundary',
    kind: 'scopeBoundary',
    title: 'Strong misfit over a natural 1NT defense requires judgment',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    scopeBoundaryWhen: (context) => naturalOneNtAdvanceBoundary(context, 'strongMisfit'),
    meaning: 'With at least 13 HCP, little support, and no independently playable ' +
             'economical new suit, defending, competing or other action needs judgment.',
    guidance: ['Ordinary 11–12-HCP poor-fit hands can still Pass. The app does not ' +
               'infer a penalty Double or automatic Pass for a much stronger misfit.'],
  },
  //
  {
    id: 'advance-natural-vs-1nt-unsupported-responder-boundary',
    kind: 'scopeBoundary',
    title: 'Unreviewed responder action after a natural defense of 1NT',
    auctionContext: { stage: 'advancing', openerCalls: ['1NT'] },
    agreement: { setting: 'dont', value: false },
    scopeBoundaryWhen: naturalOneNtAdvanceUnsupportedResponderBoundary,
    meaning: 'Responder has taken an action beyond the selected Pass, negative Double, ' +
             'or natural two-level suit response to the opposing natural overcall.',
    guidance: ['The app does not assign an automatic Pass, Double, Redouble, or higher ' +
               'competitive bid here. The appropriate action depends on the actual ' +
               'auction, fit, playing strength, and partnership agreements.'],
  },
  //// Natural one-level suit overcall -- Advances after responder Pass
  // First family: advance partner's natural one-level suit overcall when responder passes.
  // The positive refiners require the actual auction shape and exclude other overcall levels.
  // Pass is a limited-strength fallback, not an extra candidate beside a constructive advance.
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-pass',
    kind: 'advance',
    title: 'Pass partner’s natural one-level suit overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: (call, context) => naturalSuitOvercallPassApplies(call, context, 1),
    meaning: 'With at most 10 HCP and no constructive action, Pass the natural overcall.',
    guidance: ['Unlike a takeout Double, partner’s natural overcall does not force an advance.',
               'Prefer a qualifying raise, new suit, or natural notrump action to this Pass.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-simple-raise',
    kind: 'advance',
    title: 'Give partner a simple raise after a one-level suit overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: refineAdvancerRaise,
    callCategory: ['natural'],
    deriveCallPublicMeaning: refineAdvancerRaise,
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'A constructive, nonforcing raise with 6-10 support points and 3+ trumps.',
    guidance: ['An overcall may be lighter than an opening bid. Value a known fit with ' +
               'shortage points, not ordinary length points.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-preemptive-raise',
    kind: 'advance',
    title: 'Make a weak jump raise with four trumps',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerRaise,
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: refineAdvancerRaise,
    priority: { rank: 15 },
    appliesWhen: { totalPoints: { max: 6, valuation: 'shortage' },
                   supportLength: { min: 4 } },
    meaning: 'A preemptive, nonforcing jump raise with 4+ trumps and at most 6 support points.',
    guidance: ['The jump consumes opponents’ bidding room; it is not a traditional limit raise.',
               'At exactly 6 support points, the simple raise may also qualify.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit to show a strong raise',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: refineAdvancerCuebid,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerCuebid,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'An artificial cuebid of opener’s suit: 11+ support points, ' +
             '3+ trumps, invitational or stronger, forcing one round.',
    guidance: ['This is not a natural bid of the opponents’ suit. ' +
               'The cuebid frees the direct jump raise to be preemptive.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-one-notrump',
    kind: 'advance',
    title: 'Advance 1NT with a stopper',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['1NT'],
    callCategory: ['natural'],
    appliesWhen: naturalNotrumpAdvanceApplies, // 8-11 HCP, balanced, opening-suit stopper
    meaning: 'Natural, nonforcing 1NT: 8-11 HCP, balanced, with a stopper in opener’s suit.',
    guidance: ['A one-level overcall can be light, so these NT ranges are not the same as ' +
               'responses to a full opening bid.'],
  },
  //
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-two-notrump',
    kind: 'advance',
    title: 'Invite with natural 2NT and a stopper',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    appliesWhen: naturalNotrumpAdvanceApplies, // 12-14 HCP, balanced, opening-suit stopper
    meaning: 'Natural, invitational 2NT: 12-14 HCP, balanced, with an opener-suit stopper.',
    guidance: ['Partner judges the invitation against the strength and quality of the overcall.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-new-suit-at-one-level',
    kind: 'advance',
    title: 'Show a five-card new suit at the one level',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['1D', '1H', '1S'],
    callRefinement: refineAdvancerNewSuit,
    callCategory: ['natural'],
    deriveCallPublicMeaning: refineAdvancerNewSuit,
    appliesWhen: { hcp: { min: 8, max: 13 }, suitLengths: [{ min: 5 }] },
    meaning: 'A constructive, nonforcing new-suit advance: 5+ cards and 8-13 HCP.',
    guidance: ['New suits by advancer are not automatically forcing as they would be ' +
               'when responding to partner’s opening bid.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-new-suit-at-two-level',
    kind: 'advance',
    title: 'Show a new suit at the cheapest two-level bid',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: refineAdvancerNewSuit,
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerNewSuit,
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'A non-jump, new-suit advance at the two level: 5+ cards, 10+ HCP, ' +
             'forcing one round.',
    guidance: ['Bid economically; a jump in a new suit would require a different, ' +
               'stronger agreement outside the app’s teaching scope.'],
  },
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-one-level-suit-overcall-three-notrump',
    kind: 'advance',
    title: 'Bid game in notrump after a one-level suit overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: naturalNotrumpAdvanceApplies,
    meaning: 'Natural 3NT: 15-18 HCP, balanced, and a stopper in opener’s suit.',
    guidance: ['Partner has made a one-level overcall, so game values must come substantially ' +
               'from advancer’s hand. Stronger slam investigations are outside this treatment.'],
  },
  //// Natural two-level suit overcall -- Advances after responder Pass
  // Second family: partner makes a natural, non-jump two-level suit overcall of a one-level
  // opening or weak two.  The refiners require responder's Pass and distinguish simple bids
  // from jumps.
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-pass',
    kind: 'advance',
    title: 'Pass partner’s natural two-level suit overcall',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: (call, context) => naturalSuitOvercallPassApplies(call, context, 2),
    meaning: 'With at most 10 HCP and no constructive action, Pass the natural overcall.',
    guidance: ['Partner’s two-level overcall is not forcing, even when the opening was a weak two.',
               'A suitable raise or economical forcing new suit takes precedence.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-simple-raise',
    kind: 'advance',
    title: 'Raise a two-level suit overcall to three',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerTwoLevelRaise,
    callCategory: ['natural'],
    deriveCallPublicMeaning: refineAdvancerTwoLevelRaise,
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 7, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'A nonforcing single raise to the three level: 7-10 support points and 3+ trumps.',
    guidance: ['This is not a preemptive jump raise: partner has already overcalled at two.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit after a two-level overcall',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['2D', '2H', '2S', '3D', '3H', '3S'],
    callRefinement: refineAdvancerTwoLevelCuebid,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerTwoLevelCuebid,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'An artificial cuebid: 11+ support points, 3+ trumps, and forcing one round.',
    guidance: ['Cuebid the opponents’ opening suit to show a strong raise, not a natural suit.'],
  },
  //
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-two-notrump',
    kind: 'advance',
    title: 'Invite with 2NT after a two-level suit overcall',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    appliesWhen: naturalTwoLevelNotrumpAdvanceApplies, // 11-13 HCP, balanced, opening-suit stopper
    meaning: 'Natural, invitational 2NT: 11-13 HCP, balanced, with an opener-suit stopper.',
    guidance: ['Partner’s two-level overcall is stronger than a typical one-level overcall.'],
  },
  //
  {
    // Review naturalSuitOvercallPassApplies when changing these alternative-action requirements.
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-new-suit-at-two-level',
    kind: 'advance',
    title: 'Show a new suit economically at the two level',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['2D', '2H', '2S'],
    callRefinement: refineAdvancerTwoLevelNewSuit,
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: twoLevelOvercallNewSuitPublicMeaning,
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'An economical new-suit advance: 5+ cards and 10+ HCP, forcing one round.',
    guidance: ['The suit must differ from both the opener’s suit and partner’s overcall.'],
  },
  //
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-new-suit-at-three-level',
    kind: 'advance',
    title: 'Show a good new suit economically at the three level',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerTwoLevelNewSuit,
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: twoLevelOvercallNewSuitPublicMeaning,
    appliesWhen: { hcp: { min: 12 }, suitLengths: [{ min: 5 }] },
    meaning: 'Non-jump three-level new suit: 12+ HCP, a good 5+ card suit, ' +
             'forcing one round.',
    guidance: ['Suit quality uses the shared test: two of A/K/Q or three of A/K/Q/J/T. ' +
               'The app does not teach jump advances in a new suit.'],
  },
  {
    // getNaturalAdvanceLines() and getNaturalAdvanceFailureLines() recognize this exact ID
    // as a quiet natural advance, distinct from treatments after responder competes.
    id: 'advance-two-level-suit-overcall-three-notrump',
    kind: 'advance',
    title: 'Bid natural 3NT after a two-level suit overcall',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'suitOvercall' },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: naturalTwoLevelNotrumpAdvanceApplies,
    meaning: 'Natural 3NT: 14-17 HCP, balanced, and a stopper in opener’s suit.',
    guidance: ['A non-jump two-level overcall suggests enough extra strength to lower the ' +
               'minimum advancer values needed for game.'],
  },
  //// Takeout Double -- Initial advances after responder Pass
  // Third family: Advancer responds to partner's takeout double of an opposing suit opening.
  // When opener's partner passes, advancer ordinarily must select a suit even with no points.
  // Weak-two doubles reuse the same basic structure with natural notrump advances.
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-minimum-suit',
    kind: 'advance',
    title: 'Select an unbid suit after partner’s takeout double',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'takeoutDouble' },
    calls: ['1H', '1S', '2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineTakeoutDoubleSuitAdvance(calls, context, 0),
    callCategory: ['natural'],
    appliesWhen: takeoutDoubleMinimumSuitAdvanceApplies,
    meaning: 'A nonforcing, cheapest-level suit advance, normally with 4+ cards.',
    guidance: ['Partner’s takeout double normally requests a bid even with no HCP.',
               'With no four-card unbid suit, a three-card unbid suit is a necessary fallback.',
               'A cheapest-level three-level response after a weak two can contain 9-11 points.',
               'An 18+ HCP doubler may have doubled without the usual unbid-suit support.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-invitational-jump',
    kind: 'advance',
    title: 'Invite with a jump in an unbid suit',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'takeoutDouble' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineTakeoutDoubleSuitAdvance(calls, context, 1),
    callCategory: ['natural', 'invitational'],
    appliesWhen: { totalPoints: { min: 9, max: 11, valuation: 'length' } },
    meaning: 'Invitational single jump in an unbid suit: 9-11 length-adjusted points ' +
             'and 4+ cards.',
    guidance: ['A jump is measured against the cheapest legal bid in that same suit, ' +
               'not merely by its numbered level.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-strong-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit after partner’s takeout double',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'takeoutDouble' },
    calls: ['2C', '2D', '2H', '2S', '3D', '3H', '3S'],
    callRefinement: refineTakeoutDoubleCuebid,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineTakeoutDoubleCuebid,
    priority: { rank: 15 },
    appliesWhen: { totalPoints: { min: 12, valuation: 'length' } },
    meaning: 'A strong, forcing cuebid with 12+ length-adjusted points; ' +
             'it does not promise support for a particular unbid suit.',
    guidance: ['Unlike a cuebid after partner’s suit overcall, this is not a raise. ' +
               'Partner should describe the doubled hand further.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-one-notrump',
    kind: 'advance',
    title: 'Bid natural 1NT after partner’s takeout double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['1NT'],
    callCategory: ['natural'],
    appliesWhen: naturalTakeoutDoubleNotrumpAdvanceApplies, // 8-11 HCP, balanced, stopper
    meaning: 'Natural 1NT: 8-11 HCP, balanced, and a stopper in opener’s suit.',
    guidance: ['This is not a suit preference. It offers to play notrump with protection ' +
               'against the opponents’ opening suit.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-two-notrump',
    kind: 'advance',
    title: 'Invite with natural 2NT after partner’s double',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'takeoutDouble' },
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    priority: { rank: 18 },
    // HCP range depends on the opening level; balanced shape and a stopper are also required.
    appliesWhen: naturalTakeoutDoubleNotrumpAdvanceApplies,
    meaning: 'Natural invitational 2NT with a balanced hand and a stopper in opener’s suit.',
    guidance: ['Use 12-13 HCP after a one-level opening and 11-12 after a weak two.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-three-notrump',
    kind: 'advance',
    title: 'Bid natural 3NT after partner’s double',
    auctionContext: { stage: 'advancing', openerStrain: 'suit', interference: 'takeoutDouble' },
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    // HCP range depends on the opening level; balanced shape and a stopper are also required.
    appliesWhen: naturalTakeoutDoubleNotrumpAdvanceApplies,
    meaning: 'Natural 3NT game with a balanced hand and a stopper in opener’s suit.',
    guidance: ['Use 14-16 HCP after a one-level opening and 13-15 after a weak two.'],
  },
  //
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-takeout-double-major-game',
    kind: 'advance',
    title: 'Bid game directly in an unbid major',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['4H', '4S'],
    callRefinement: refineTakeoutDoubleMajorGame,
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 12, valuation: 'length' } },
    meaning: 'Direct major-suit game with 12+ length-adjusted points and a 5+ card unbid major.',
    guidance: ['This game treatment assumes partner has an ordinary takeout double. ' +
               'It does not replace judgment about honor location or a strong off-shape double.'],
  },
  //
  // A direct major game after a weak-two Double needs a real five-card suit and
  // constructive values. It is a natural signoff, not a forcing request to rebid.
  {
    // getTakeoutAdvanceLines() and getTakeoutAdvanceFailureLines() recognize this exact ID
    // as a quiet direct takeout advance, distinct from advances after responder competes.
    id: 'advance-weak-two-double-direct-major-game',
    kind: 'advance',
    title: 'Bid game directly in an unbid major after a weak-two Double',
    auctionContext: { stage: 'advancing', openerCalls: ['2D', '2H', '2S'],
                      interference: 'takeoutDouble' },
    calls: ['4H', '4S'],
    callRefinement: refineTakeoutDoubleMajorGame,
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 13, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural major-suit game with 13+ length-adjusted points and five or more cards ' +
             'in the unbid major.',
    guidance: ['This is a selected common action, not a general high-level response system. ' +
               'Partner normally passes the game signoff.'],
  },
  //// After responder preempts -- Pass and scope boundaries
  // After responder makes a *modeled* preemptive jump raise or weak jump shift,
  // advancer is no longer obligated to act. This is deliberately not the simple-raise
  // family: the jump consumes more space and calls for a separate competitive judgment.
  {
    // getResponderPreemptiveAdvanceLines() uses this exact ID for the limited Pass after
    // responder's preemptive jump, rather than the other competitive Pass treatments.
    id: 'advance-after-responder-preemptive-jump-pass',
    kind: 'advance',
    title: 'Pass with limited values after responder’s preemptive jump',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: responderPreemptiveActionPassApplies,
    meaning: 'With at most 10 HCP, Pass after responder makes a weak jump raise or weak ' +
             'jump shift over partner’s natural overcall or takeout Double.',
    guidance: ['Responder’s jump uses extra bidding space. Competing or Doubling at these ' +
               'levels is a separate decision, not a forced response to partner.'],
  },
  {
    id: 'advance-after-responder-preemptive-jump-scope-boundary',
    kind: 'scopeBoundary',
    title: 'Competitive judgment with stronger values after responder’s jump',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit' },
    scopeBoundaryWhen: responderPreemptiveActionBoundaryApplies,
    meaning: 'Partner has overcalled or doubled, but responder’s preemptive jump makes ' +
             'the next competitive choice judgment-dependent.',
    guidance: ['With stronger values, Pass, Double, competing in partner’s suit, or naming ' +
               'a new suit may all warrant consideration. Their meanings and safety depend on ' +
               'shape, vulnerability, and partnership agreements beyond the app’s guidance.'],
  },
  // Other artificial responder actions and high-level raises are not handled by the
  // ordinary natural-raise or new-suit advancing rules.
  {
    id: 'advance-after-responder-special-action-scope-boundary',
    kind: 'scopeBoundary',
    title: 'Competitive choice after an artificial or high-level responder action',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit' },
    scopeBoundaryWhen: unsupportedResponderActionAdvanceBoundary,
    meaning: 'Responder has made an artificial support action, higher natural notrump ' +
             'response, or high-level raise not covered by the advancing treatment.',
    guidance: ['The app does not judge the next competitive Pass, Double, or bid in this auction. ' +
               'Fit, playing strength, vulnerability, and partnership agreements may influence ' +
               'the decision. An unsupported legal call is not necessarily bad bridge.',
               'Artificial support bids and high-level raises can change the meaning and ' +
               'safety of further competition; higher natural notrump responses also require ' +
               'auction-specific judgment beyond the selected treatment.'],
  },
  //// After responder acts -- Selected natural notrump advances
  // Selected natural NT advances after an ordinary responder raise, natural new suit,
  // or natural 1NT. Two naturally named opposing suits both need stoppers.
  {
    // getCompetitiveRaiseAdvanceLines() and getCompetitiveRaiseAdvanceFailureLines() use
    // this exact ID for the shared NT treatment, distinct from NT after a negative Double.
    id: 'advance-after-responder-action-natural-notrump',
    kind: 'advance',
    title: 'Bid natural notrump when the opponents have acted',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit' },
    calls: ['1NT', '2NT', '3NT'],
    callCategory: ['natural'],
    priority: { rank: 15 },
    appliesWhen: naturalNotrumpAfterResponderActionApplies,
    meaning: 'Natural competitive notrump with a balanced hand, adequate strength, ' +
             'and stoppers in the naturally bid opposing suits.',
    guidance: ['After a natural suit overcall use 8-11 HCP for 1NT, 12-14 for 2NT, ' +
               'and 15-18 for 3NT. After partner’s takeout Double use 8-11, 12-13, ' +
               'and 14-16 respectively.',
               'Responders’ jump bids, cuebids, and artificial notrump raises do not ' +
               'use this simple natural ladder.'],
  },
  //// One-level suit overcall -- After responder raises opener
  // Fourth family: opener's partner raises after a natural one-level suit overcall.
  // Pass is now normal; responsive Double is takeout-oriented and used only without a clearer bid.
  {
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-pass',
    kind: 'advance',
    title: 'Pass after responder raises without a competitive action',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: overcallResponderRaisePassApplies,
    meaning: 'Pass when responder’s raise removes any obligation to act and no clearer bid fits.',
    guidance: ['Unlike the auction after a takeout double and Pass, advancer is not forced to bid.',
               'This explicit Pass applies only to this simple-raise auction.'],
  },
  //
  {
    // Review overcallResponderRaisePassApplies when changing support requirements.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-simple-raise',
    kind: 'advance',
    title: 'Compete with a simple raise after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineAdvancerRaiseAfterResponderRaise(calls, context, 0),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) => refineAdvancerRaiseAfterResponderRaise(calls, context, 0),
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Competitive nonforcing raise with 6-10 support points and 3+ trumps.',
    guidance: ['Responder’s raise does not change the basic constructive support range.'],
  },
  //
  {
    // Review overcallResponderRaisePassApplies when changing support requirements.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-preemptive-raise',
    kind: 'advance',
    title: 'Make a weak jump raise after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S', '4C', '4D', '4H', '4S'],
    callRefinement: (calls, context) => refineAdvancerRaiseAfterResponderRaise(calls, context, 1),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) => refineAdvancerRaiseAfterResponderRaise(calls, context, 1),
    priority: { rank: 15 },
    appliesWhen: { totalPoints: { max: 6, valuation: 'shortage' },
                   supportLength: { min: 4 } },
    meaning: 'Weak competitive jump raise with 4+ trumps and at most 6 support points.',
    guidance: ['The jump consumes bidding room; it is not a limit raise.'],
  },
  //
  {
    // Review overcallResponderRaisePassApplies when changing support requirements.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit to show a strong raise after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerCuebidAfterResponderRaise,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerCuebidAfterResponderRaise,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Artificial cuebid showing 11+ support points and 3+ trumps, forcing one round.',
    guidance: ['The cuebid is the cheapest legal bid in opener’s suit after ' +
               'responder’s raise.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterOvercallRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-new-suit-two-level',
    kind: 'advance',
    title: 'Bid a constructive new suit at the two level after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) => refineAdvancerNewSuitAfterResponderRaise(calls, context, 2),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterResponderRaisePublicMeaning(calls, context, 2, 1),
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical new-suit advance: 5+ cards and 10+ HCP, forcing one round.',
    guidance: ['A clear five-card suit is bid naturally instead of using a responsive Double.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterOvercallRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-new-suit-three-level',
    kind: 'advance',
    title: 'Bid a good new suit at the three level after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineAdvancerNewSuitAfterResponderRaise(calls, context, 3),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterResponderRaisePublicMeaning(calls, context, 3, 1),
    appliesWhen: { hcp: { min: 12 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical three-level new suit: 12+ HCP and a good 5+ card suit, forcing one round.',
    guidance: ['At the three level, require concentrated suit honors as well as strength.'],
  },
  //
  {
    // overcallResponderRaisePassApplies uses this same qualification function.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-raise-responsive-double',
    kind: 'advance',
    title: 'Make a responsive Double after partner overcalls and responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Double'],
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => responsiveDoublePublicMeaning(calls, context, 1),
    appliesWhen: responsiveDoubleAfterOvercallRaiseApplies,
    priority: { rank: 20 },
    meaning: 'Takeout-oriented responsive Double with 7+ length points and both unbid suits.',
    guidance: ['This is not a penalty Double. This conservative treatment requires four cards in ' +
               'each unbid suit, no five-card natural suit, and fewer than three cards in ' +
               'partner’s suit.'],
  },
  //// Two-level suit overcall -- After responder raises opener
  // Companion to the preceding family: responder raises after a natural two-level suit overcall.
  // The auction is already high, so this subset omits game-level weak jump raises.
  {
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-pass',
    kind: 'advance',
    title: 'Pass after responder raises over a two-level suit overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: twoLevelOvercallResponderRaisePassApplies,
    meaning: 'Pass when no suitable competitive action is available after responder raises.',
    guidance: ['Partner’s two-level overcall has already shown meaningful strength and suit ' +
               'quality; do not compete higher without fit, shape, or values.'],
  },
  //
  {
    // Review twoLevelOvercallResponderRaisePassApplies when changing support requirements.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-simple-raise',
    kind: 'advance',
    title: 'Compete with a simple raise after a two-level suit overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerTwoLevelRaiseAfterResponderRaise,
    callCategory: ['natural'],
    deriveCallPublicMeaning: refineAdvancerTwoLevelRaiseAfterResponderRaise,
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 7, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Competitive nonforcing raise with 7-10 support points and 3+ trumps.',
    guidance: ['The cheapest raise is usually at the three level, so require a little more than ' +
               'for a low-level competitive raise.'],
  },
  //
  {
    // Review twoLevelOvercallResponderRaisePassApplies when changing support requirements.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit to show a strong raise after a two-level overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3D', '3H', '3S'],
    callRefinement: refineAdvancerTwoLevelCuebidAfterResponderRaise,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerTwoLevelCuebidAfterResponderRaise,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Artificial cuebid showing 11+ support points and 3+ trumps, forcing one round.',
    guidance: ['The cuebid is the cheapest legal bid in opener’s suit after responder’s raise.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterOvercallRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-new-suit-two-level',
    kind: 'advance',
    title: 'Bid an economical new suit at the two level after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2H', '2S'],
    callRefinement: (calls, context) =>
      refineAdvancerTwoLevelNewSuitAfterResponderRaise(calls, context, 2),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterResponderRaisePublicMeaning(calls, context, 2, 2),
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical new-suit advance: 5+ cards and 10+ HCP, forcing one round.',
    guidance: ['A clear five-card suit is more descriptive than a responsive Double.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterOvercallRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-new-suit-three-level',
    kind: 'advance',
    title: 'Bid a good new suit at the three level after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerTwoLevelNewSuitAfterResponderRaise(calls, context, 3),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterResponderRaisePublicMeaning(calls, context, 3, 2),
    appliesWhen: { hcp: { min: 12 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical three-level new suit: 12+ HCP and a good 5+ card suit, forcing one round.',
    guidance: ['At the three level, require concentrated suit honors as well as strength.'],
  },
  //
  {
    // twoLevelOvercallResponderRaisePassApplies uses this same qualification function.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-raise-responsive-double',
    kind: 'advance',
    title: 'Make a responsive Double after a two-level overcall and raise',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Double'],
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => responsiveDoublePublicMeaning(calls, context, 2),
    appliesWhen: responsiveDoubleAfterTwoLevelOvercallRaiseApplies,
    priority: { rank: 20 },
    meaning: 'Takeout-oriented responsive Double with 9+ length points and both unbid suits.',
    guidance: ['This conservative treatment requires four cards in each unbid suit, no five-card natural ' +
               'suit, and fewer than three cards in partner’s overcalled suit.'],
  },
  //// Takeout Double -- After responder raises opener
  // Fifth family: responder raises after partner's takeout double.
  // The raise removes the compulsory weak response; advancer may Pass or describe values and shape.
  {
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-takeout-double-after-responder-raise-pass',
    kind: 'advance',
    title: 'Pass after responder raises over partner’s takeout double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: takeoutResponderRaisePassApplies,
    meaning: 'Pass with no suitable descriptive action after responder raises opener’s suit.',
    guidance: ['Responder’s raise removes the obligation to choose a suit with a weak hand.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterTakeoutRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-takeout-double-after-responder-raise-new-suit-two-level',
    kind: 'advance',
    title: 'Bid a clear five-card suit at the two level',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) => refineTakeoutNewSuitAfterResponderRaise(calls, context, 2),
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { min: 6, max: 11, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural competitive suit: 5+ cards and 6-11 length-adjusted points.',
    guidance: ['With one clear long suit, bid it rather than make a responsive Double.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterTakeoutRaise, which checks alternatives to Pass.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-takeout-double-after-responder-raise-new-suit-three-level',
    kind: 'advance',
    title: 'Bid a good five-card suit at the three level',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) => refineTakeoutNewSuitAfterResponderRaise(calls, context, 3),
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { min: 9, max: 11, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural three-level suit: a good 5+ card suit and 9-11 length-adjusted points.',
    guidance: ['The higher level requires both extra values and concentrated suit honors.'],
  },
  //
  {
    // takeoutResponderRaisePassApplies uses this same qualification function.
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-takeout-double-after-responder-raise-responsive-double',
    kind: 'advance',
    title: 'Make a responsive Double after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['Double'],
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => responsiveDoublePublicMeaning(calls, context, null),
    appliesWhen: responsiveDoubleAfterTakeoutRaiseApplies,
    priority: { rank: 20 },
    meaning: 'Takeout-oriented responsive Double with 6-11 length points and multiple unbid suits.',
    guidance: ['This conservative treatment requires at least two four-card unbid suits and no five-card ' +
               'natural suit. Partner is asked to choose a fit; this is not a penalty Double.'],
  },
  //
  {
    // Keep the strength minimum coordinated with takeoutResponderRaisePassApplies().
    // competitiveRaiseRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing responder raise; preserve or coordinate changes to the prefix.
    id: 'advance-takeout-double-after-responder-raise-strong-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit with a strong hand after responder raises',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineTakeoutCuebidAfterResponderRaise,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineTakeoutCuebidAfterResponderRaise,
    priority: { rank: 25 },
    appliesWhen: { totalPoints: { min: 12, valuation: 'length' } },
    meaning: 'Strong artificial cuebid with 12+ length-adjusted points, forcing one round.',
    guidance: ['Unlike a cuebid after a natural suit overcall, this does not promise support ' +
               'for one particular suit.'],
  },
  //// Natural suit overcall -- After responder bids a suit or notrump
  // Responder-natural-action family: responder bids an economical new suit or natural 1NT
  // after advancer's partner makes a natural suit overcall.  Advancer may now Pass or act
  // naturally.
  {
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-suit-overcall-after-responder-natural-action-pass',
    kind: 'advance',
    title: 'Pass after responder acts without a natural competitive action',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: overcallResponderNaturalActionPassApplies,
    meaning: 'Pass with limited values when responder has acted and no suitable natural ' +
             'action fits.',
    guidance: ['Responder’s natural call removes any obligation for advancer to keep bidding.'],
  },
  //
  {
    // Review overcallResponderNaturalActionPassApplies when changing support requirements.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-natural-action-simple-raise',
    kind: 'advance',
    title: 'Raise partner’s one-level overcall after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 1, 0),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 1, 0),
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Competitive nonforcing raise with 6-10 support points and 3+ trumps.',
    guidance: ['Use the same constructive support range after responder bids a new suit or 1NT.'],
  },
  //
  {
    // Review overcallResponderNaturalActionPassApplies when changing support requirements.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-one-level-suit-overcall-after-responder-natural-action-preemptive-raise',
    kind: 'advance',
    title: 'Make a weak jump raise after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 1, 1),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 1, 1),
    priority: { rank: 15 },
    appliesWhen: { totalPoints: { max: 6, valuation: 'shortage' },
                   supportLength: { min: 4 } },
    meaning: 'Weak competitive jump raise with 4+ trumps and at most 6 support points.',
    guidance: ['The jump is preemptive rather than invitational.'],
  },
  //
  {
    // Review overcallResponderNaturalActionPassApplies when changing support requirements.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-two-level-suit-overcall-after-responder-natural-action-simple-raise',
    kind: 'advance',
    title: 'Raise partner’s two-level overcall after responder bids a new suit',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 2, 0),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterResponderNaturalAction(calls, context, 2, 0),
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 7, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Competitive nonforcing raise with 7-10 support points and 3+ trumps.',
    guidance: ['Partner’s natural two-level overcall starts from a stronger range.'],
  },
  //
  {
    // Review overcallResponderNaturalActionPassApplies when changing support requirements.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-suit-overcall-after-responder-natural-action-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit to show a strong raise after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerCuebidAfterResponderNaturalAction,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerCuebidAfterResponderNaturalAction,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Artificial cuebid showing 11+ support points and 3+ trumps, forcing one round.',
    guidance: ['The bid names opener’s original suit, not responder’s newly bid suit.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-suit-overcall-after-responder-natural-action-new-suit-one-level',
    kind: 'advance',
    title: 'Bid a five-card new suit at the one level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['1D', '1H', '1S'],
    callRefinement: (calls, context) =>
      refineAdvancerNewSuitAfterResponderNaturalAction(calls, context, 1),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterNaturalActionPublicMeaning(calls, context, 1),
    appliesWhen: { hcp: { min: 8 }, suitLengths: [{ min: 5 }] },
    meaning: 'Natural one-level new suit with 5+ cards and 8+ HCP.',
    guidance: ['Bid only a suit still unbid by either opponent or by partner.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-suit-overcall-after-responder-natural-action-new-suit-two-level',
    kind: 'advance',
    title: 'Bid a constructive new suit at the two level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) =>
      refineAdvancerNewSuitAfterResponderNaturalAction(calls, context, 2),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterNaturalActionPublicMeaning(calls, context, 2),
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical new-suit advance: 5+ cards and 10+ HCP, forcing one round.',
    guidance: ['The suit must remain unbid and the call must be economical in that strain.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-suit-overcall-after-responder-natural-action-new-suit-three-level',
    kind: 'advance',
    title: 'Bid a good new suit at the three level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerNewSuitAfterResponderNaturalAction(calls, context, 3),
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: (calls, context) => advanceNewSuitAfterNaturalActionPublicMeaning(calls, context, 3),
    appliesWhen: { hcp: { min: 12 }, suitLengths: [{ min: 5 }] },
    meaning: 'Economical three-level new suit: 12+ HCP and a good 5+ card suit, forcing one round.',
    guidance: ['At the three level, require concentrated suit honors as well as strength.'],
  },
  //// Takeout Double -- After responder bids a suit or notrump
  // After a takeout double, responder's economical natural suit or 1NT call removes the
  // compulsory weak advance.  Advancer may Pass, bid a clear suit, or cuebid with strength.
  {
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-takeout-double-after-responder-natural-action-pass',
    kind: 'advance',
    title: 'Pass after responder acts over partner’s takeout double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: takeoutResponderNaturalActionPassApplies,
    meaning: 'Pass with no suitable natural action after responder bids a new suit or 1NT.',
    guidance: ['Once responder bids, advancer no longer has to choose a suit with a weak hand.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterTakeoutResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-takeout-double-after-responder-natural-action-new-suit-one-level',
    kind: 'advance',
    title: 'Bid a clear five-card suit at the one level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['1D', '1H', '1S'],
    callRefinement: (calls, context) =>
      refineTakeoutNewSuitAfterResponderNaturalAction(calls, context, 1),
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { min: 6, max: 11, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural one-level suit: 5+ cards and 6-11 length-adjusted points.',
    guidance: ['Responder’s suit is not available as a natural advance in this treatment.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterTakeoutResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-takeout-double-after-responder-natural-action-new-suit-two-level',
    kind: 'advance',
    title: 'Bid a clear five-card suit at the two level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) =>
      refineTakeoutNewSuitAfterResponderNaturalAction(calls, context, 2),
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { min: 6, max: 11, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural two-level suit: 5+ cards and 6-11 length-adjusted points.',
    guidance: ['With a clear long suit, compete naturally after responder has acted.'],
  },
  //
  {
    // Review hasQualifyingNewSuitAfterTakeoutResponderNaturalAction, which checks alternatives to Pass.
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-takeout-double-after-responder-natural-action-new-suit-three-level',
    kind: 'advance',
    title: 'Bid a good five-card suit at the three level after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineTakeoutNewSuitAfterResponderNaturalAction(calls, context, 3),
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { min: 9, max: 11, valuation: 'length' },
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural three-level suit: a good 5+ card suit and 9-11 length-adjusted points.',
    guidance: ['The higher level requires extra values and concentrated suit honors.'],
  },
  //
  {
    // Keep the strength minimum coordinated with takeoutResponderNaturalActionPassApplies().
    // competitiveNaturalRule() in explanations.ts recognizes this ID prefix to select feedback
    // for an opposing natural new suit or NT action; preserve or coordinate the prefix.
    id: 'advance-takeout-double-after-responder-natural-action-strong-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit with a strong hand after responder acts',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: refineTakeoutCuebidAfterResponderNaturalAction,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineTakeoutCuebidAfterResponderNaturalAction,
    priority: { rank: 25 },
    appliesWhen: { totalPoints: { min: 12, valuation: 'length' } },
    meaning: 'Strong artificial cuebid with 12+ length-adjusted points, forcing one round.',
    guidance: ['Cuebid opener’s original suit rather than responder’s newly bid suit.'],
  },
  //// Natural suit overcall -- After responder makes a negative Double
  // Artificial responder actions: a negative Double after a natural suit overcall and a
  // strength-showing Redouble after partner's takeout Double.  Keep these meanings narrow.
  {
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-suit-overcall-after-negative-double-pass',
    kind: 'advance',
    title: 'Pass after responder’s negative Double without a constructive action',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: overcallNegativeDoublePassApplies,
    meaning: 'Pass when responder’s negative Double leaves no suitable constructive advance.',
    guidance: ['Responder’s Double is artificial; advancer is not required to keep bidding.'],
  },
  //
  {
    // Review overcallNegativeDoublePassApplies when changing support requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-one-level-suit-overcall-after-negative-double-simple-raise',
    kind: 'advance',
    title: 'Raise partner’s one-level overcall after a negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 1, 0),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 1, 0),
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 6, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Constructive nonforcing raise with 6-10 support points and 3+ trumps.',
  },
  //
  {
    // Review overcallNegativeDoublePassApplies when changing support requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-one-level-suit-overcall-after-negative-double-preemptive-raise',
    kind: 'advance',
    title: 'Make a weak jump raise after responder’s negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 1, 1),
    callCategory: ['natural', 'signoff'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 1, 1),
    priority: { rank: 15 },
    appliesWhen: { totalPoints: { max: 6, valuation: 'shortage' },
                   supportLength: { min: 4 } },
    meaning: 'Weak preemptive jump raise with 4+ trumps and at most 6 support points.',
  },
  //
  {
    // Review overcallNegativeDoublePassApplies when changing support requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-two-level-suit-overcall-after-negative-double-simple-raise',
    kind: 'advance',
    title: 'Raise partner’s two-level overcall after a negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 2, 0),
    callCategory: ['natural'],
    deriveCallPublicMeaning: (calls, context) =>
      refineAdvancerRaiseAfterNegativeDouble(calls, context, 2, 0),
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { min: 7, max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Constructive nonforcing raise with 7-10 support points and 3+ trumps.',
  },
  //
  {
    // Review hasStrongSupportCuebidAfterNegativeDouble and overcallNegativeDoublePassApplies when changing these requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-suit-overcall-after-negative-double-support-cuebid',
    kind: 'advance',
    title: 'Cuebid opener’s suit to show a strong raise after a negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: refineAdvancerCuebidAfterNegativeDouble,
    callCategory: ['conventional', 'forcing'],
    deriveCallPublicMeaning: refineAdvancerCuebidAfterNegativeDouble,
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 11, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'Artificial cuebid showing 11+ support points and 3+ trumps, forcing one round.',
    guidance: ['Use the strong support cuebid rather than a general strength-showing Redouble.'],
  },
  //
  {
    // Review hasNaturalNotrumpAfterNegativeDouble when changing these requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-suit-overcall-after-negative-double-natural-notrump',
    kind: 'advance',
    title: 'Bid natural notrump after responder’s negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['1NT', '2NT'],
    callCategory: ['natural'],
    priority: { rank: 20 },
    appliesWhen: naturalNotrumpAfterNegativeDoubleApplies,
    meaning: 'Natural balanced notrump with the appropriate strength and a stopper in opener’s suit.',
    guidance: ['A descriptive natural NT call is preferred to a general strength-showing ' +
               'Redouble.'],
  },
  //
  {
    // Review hasSelectedNewSuitAfterNegativeDouble when changing these requirements.
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-suit-overcall-after-negative-double-new-suit-two-level',
    kind: 'advance',
    title: 'Bid a clear side suit after responder’s negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['2C', '2D', '2H', '2S'],
    callRefinement: refineSelectedNewSuitAfterNegativeDouble,
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: advanceNewSuitAfterNegativeDoublePublicMeaning,
    priority: { rank: 20 },
    appliesWhen: { hcp: { min: 10 }, suitLengths: [{ min: 5 }] },
    meaning: 'Natural economical side suit with 5+ cards and 10+ HCP, forcing one round.',
    guidance: ['Do not bid a suit that responder’s negative Double normally advertises.'],
  },
  //
  {
    // negativeDoubleAdvanceRule() in explanations.ts recognizes the overcall prefix and
    // -after-negative-double- sentinel to select feedback after the opposing Double.
    id: 'advance-suit-overcall-after-negative-double-redouble-values',
    kind: 'advance',
    title: 'Redouble to show general strength after responder’s negative Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'suitOvercall' },
    calls: ['Redouble'],
    callCategory: ['conventional'],
    priority: { rank: 18 },
    appliesWhen: strengthRedoubleAfterNegativeDoubleApplies,
    meaning: 'Strength-showing Redouble with 10+ HCP when no clearer descriptive action applies.',
    guidance: ['This is a general values action, not a penalty-double system.',
               'Prefer a strong support cuebid, natural NT, or clear natural side suit when ' +
               'available.'],
  },
  //// Takeout Double -- After responder Redoubles
  // After responder Redoubles partner's takeout Double, this trainer models only the ordinary
  // weak escape: choose the best unbid suit economically, with the same three-card fallback used
  // after responder's Pass.  Stronger runout and penalty decisions remain outside scope.
  {
    id: 'advance-takeout-double-after-responder-redouble-weak-suit-escape',
    kind: 'advance',
    title: 'Escape economically after responder Redoubles the takeout Double',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'takeoutDouble' },
    calls: ['1C', '1D', '1H', '1S', '2C', '2D', '2H', '2S'],
    callRefinement: refineTakeoutEscapeAfterResponderRedouble,
    callCategory: ['natural'],
    appliesWhen: { totalPoints: { max: 8, valuation: 'length' } },
    meaning: 'Weak economical escape to the best available unbid suit after responder Redoubles.',
    guidance: ['Prefer a four-card-or-longer unbid suit; use a three-card suit only when no ' +
               'four-card unbid suit exists.',
               'Pass may be a good judgment in this situation, but the trainer cannot ' +
               'confirm it from the limited factors evaluated here.'],
  },
  //// Preemptive jump overcall -- Advances after responder Pass
  // Preemptive-jump family: partner makes a preemptive jump overcall and opener's partner passes.
  // The jump describes a limited hand with a long suit; advancer rarely needs to explore.
  {
    id: 'advance-jump-overcall-pass',
    kind: 'advance',
    title: 'Pass partner’s preemptive jump overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'jumpSuitOvercall' },
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: jumpOvercallPassApplies,
    meaning: 'Leave partner’s preempt in place without a worthwhile further action.',
    guidance: ['Unlike partner’s takeout double, a preempt does not require advancer to bid.',
               'Even with support, a four-level jump overcall usually ends the auction.'],
  },
  //
  {
    id: 'advance-two-level-jump-overcall-raise',
    kind: 'advance',
    title: 'Make a preemptive raise of partner’s weak jump overcall',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'jumpSuitOvercall' },
    calls: ['3C', '3D', '3H', '3S'],
    callRefinement: refineJumpOvercallRaise,
    callCategory: ['natural', 'signoff'],
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { max: 10, valuation: 'shortage' },
                   supportLength: { min: 3 } },
    meaning: 'A preemptive single raise with 3+ trumps and at most 10 support points.',
    guidance: ['Partner normally has six cards in the overcalled suit. ' +
               'Three-card support gives the partnership at least nine trumps.'],
  },
  //
  {
    id: 'advance-three-level-jump-overcall-minor-raise',
    kind: 'advance',
    title: 'Raise a seven-card minor-suit preempt to four',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'jumpSuitOvercall' },
    calls: ['4C', '4D'],
    callRefinement: refineJumpOvercallRaise,
    callCategory: ['natural', 'signoff'],
    priority: { rank: 10 },
    appliesWhen: { totalPoints: { max: 8, valuation: 'shortage' },
                   supportLength: { min: 4 } },
    meaning: 'A competitive, preemptive minor raise with 4+ trumps and up to 8 support points.',
    guidance: ['This conservative rule requires at least eleven combined trumps. ' +
               'No automatic five-level contract is suggested.'],
  },
  //
  {
    id: 'advance-jump-overcall-major-game',
    kind: 'advance',
    title: 'Bid game in partner’s preemptive major',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'jumpSuitOvercall' },
    calls: ['4H', '4S'],
    callRefinement: refineJumpOvercallMajorGame,
    callCategory: ['natural', 'signoff'],
    priority: { rank: 20 },
    appliesWhen: { totalPoints: { min: 9, valuation: 'shortage' } },
    meaning: 'A major-suit game with at least 9 support points and a substantial trump fit.',
    guidance: ['Require four-card support after a six-card two-level jump; ' +
               'three-card support after a seven-card three-level jump.',
               'Playing strength and vulnerability can override this simplified guideline.'],
  },
  //
  {
    id: 'advance-jump-overcall-forcing-new-suit',
    kind: 'advance',
    title: 'Introduce a good new suit after partner’s preempt',
    auctionContext: { stage: 'advancing', openerLevel: 1, openerStrain: 'suit',
                      interference: 'jumpSuitOvercall' },
    calls: ['2D', '2H', '2S', '3C', '3D', '3H', '3S'],
    callRefinement: refineJumpOvercallNewSuit,
    callCategory: ['natural', 'forcing'],
    deriveCallPublicMeaning: jumpOvercallNewSuitPublicMeaning,
    appliesWhen: { hcp: { min: 12 }, suitLengths: [{ min: 5 }] },
    meaning: 'A non-jump, forcing new suit with 12+ HCP and a good five-card-or-longer suit.',
    guidance: ['A new suit over a preempt is not a casual signoff. ' +
               'The suit must have two of A/K/Q or three of A/K/Q/J/T.',
               'Four-level new suits and jump-new-suit treatments are deferred.'],
  },

];
