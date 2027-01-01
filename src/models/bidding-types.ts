/// Core types and current bidding-system settings for the bridge trainer.
///

import type { Hand, HandFacts, Seat, Suit } from './cards';

///
//// Basic card, suit, bid types
///

/// A Strain is a suit or NT.
export type Strain = 'C' | 'D' | 'H' | 'S' | 'NT';
/// strainOrder helps with determining next lowest possible bid
export const STRAIN_ORDER: Strain[] = ['C', 'D', 'H', 'S', 'NT'];
/// A suit bid is a level plus denomination, such as 1C, 1H, or 3NT.
export type SuitBid = `${1 | 2 | 3 | 4 | 5 | 6 | 7}${Strain}`;
/// A call is anything a player can say on their turn in the auction.
export type Call =
  | SuitBid
  | 'Pass'
  | 'Double'
  | 'Redouble';
/// A modeled bidding-rule family for the next physical turn, not a seat number or bid count.
/// Each value selects a rule bucket; whether an individual rule qualifies is evaluated later.
export type BidStage =
  | 'opening'
  | 'responding'
  | 'openerRebid'
  | 'responderRebid'
  | 'overcalling'
  | 'balancing'
  | 'advancing'
  | 'overcallerRebid'
  | 'sandwichOvercalling'
  | 'sandwichAdvancing'
  | 'sandwichOvercallerRebid';

///
//// Bidding System conventions and agreements types
///

export type OneNtOpeningAgreement = '15-17' | '16-18';
export type JumpShiftAgreement = 'weak' | 'strong';
export type MajorOneNtResponseAgreement = 'forcing' | 'nonForcing';
export type TwoLevelNewSuitResponseAgreement = 'standard' | 'twoOverOne';
export type MajorGameForceWithSupportAgreement = 'newSuitThenRaise' | 'jacoby2NT';

/// BiddingSystem is the set of partnership agreements used for the current practice session.
/// It is intentionally a palette of independent choices, not a named-system preset.
///
export interface BiddingSystem {
  // Normal balanced 1NT opening range.
  oneNtOpening: OneNtOpeningAgreement;
  // If true, a balanced hand one HCP below the normal 1NT range can upgrade with a five-card major.
  oneNtFiveCardLengthUpgrade: boolean;
  // Weak versus classic strong jump shifts after a one-level suit opening.
  jumpShift: JumpShiftAgreement;
  // Standard two-level new-suit response versus the 2/1 game-force treatment.
  twoLevelNewSuitResponse: TwoLevelNewSuitResponseAgreement;
  // Whether 1NT over partner's major is completely forcing or may be passed.  With 2/1, the
  // nonForcing choice is the common semi-forcing combination.
  majorOneNtResponse: MajorOneNtResponseAgreement;
  // Game-forcing major support via a new suit then raise, or artificial Jacoby 2NT with 4+ support.
  majorGameForceWithSupport: MajorGameForceWithSupportAgreement;
  // Stayman asks the 1NT or 2NT bidder for a four-card major.
  stayman: boolean;
  // Jacoby transfers use 2D/2H over 1NT, or 3D/3H over 2NT, to show a major.
  jacobyTransfers: boolean;
  // Splinters are double-jump new-suit calls showing support and a singleton or void.
  splinters: boolean;
  // Texas transfers use 4D/4H to transfer to 4H/4S.
  texasTransfers: boolean;
  // DONT is the conventional defense to an opposing strong 1NT; off means natural overcalls.
  dont: boolean;
}

export const defaultBiddingSystem: BiddingSystem = {
  oneNtOpening: '15-17',
  oneNtFiveCardLengthUpgrade: false,
  jumpShift: 'strong',
  twoLevelNewSuitResponse: 'standard',
  majorOneNtResponse: 'nonForcing',
  majorGameForceWithSupport: 'newSuitThenRaise',
  stayman: true,
  jacobyTransfers: true,
  splinters: true,
  texasTransfers: true,
  dont: false,
};

/// BiddingAgreement is a convention agreement and a value for it, sometimes just a boolean yes/no.
/// Bidding rules declarations can tag a bid rule with an agreement value, and when selecting rules
/// the global defaultBiddingSystem needs to match the agreement setting.  note is a short
/// source-code reminder of the treatment, not evaluator input.
///
export type BiddingAgreement =
  | { setting: 'oneNtOpening'; value: OneNtOpeningAgreement; note?: string }
  | { setting: 'oneNtFiveCardLengthUpgrade'; value: boolean; note?: string }
  | { setting: 'jumpShift'; value: JumpShiftAgreement; note?: string }
  | { setting: 'twoLevelNewSuitResponse'; value: TwoLevelNewSuitResponseAgreement; note?: string }
  | { setting: 'majorOneNtResponse'; value: MajorOneNtResponseAgreement; note?: string }
  | { setting: 'majorGameForceWithSupport'; value: MajorGameForceWithSupportAgreement; note?: string }
  | { setting: 'stayman'; value: boolean; note?: string }
  | { setting: 'jacobyTransfers'; value: boolean; note?: string }
  | { setting: 'splinters'; value: boolean; note?: string }
  | { setting: 'texasTransfers'; value: boolean; note?: string }
  | { setting: 'dont'; value: boolean; note?: string };

/// oneNtResponseHcpShift returns a 1 if we're sandwich advancing a 1NT overcall or the bidding
/// system uses a 16-18 1NT opening.  Call only from the corresponding natural NT treatments.  Do
/// not include the opening hand's optional upgrade in the adjustment.
///
export function oneNtResponseHcpShift (system: BiddingSystem, context: AuctionEvalContext): number {
  return context.stage === 'sandwichAdvancing' || system.oneNtOpening === '16-18' ? 1 : 0;
}

/// biddingBaseline records fixed assumptions of the current practice system.  These are mostly
/// machine-readable comments; configurable choices belong in BiddingSystem instead.  If a fixed
/// assumption later becomes useful as a user-configurable agreement, move it to BiddingSystem.
///
// export const biddingBaseline = {
//   description: 'Standard American / SAYC-like system with selected modern adaptations',
//   // Opening fundamentals
//   fiveCardMajors: true,
//   openingMinPoints: 12,
//   convenientMinors: true,
//   convenientMinorsDetails:
//     'Open longer minor; four cards in both minors, open 1D; three cards in both minors open 1C',
//   strong2COpening: true,
//   strong2CMinHcp: 22,
//   weakTwos: true,
//   weakTwoSuitLength: 6,
//   weakTwoHcpRange: { min: 5, max: 11 },
//   weakThrees: true,
//   weakThreeSuitLength: 7,
//   // Three-level preempts stay below ordinary one-level opening values in this treatment.
//   weakThreeMaxTotalPoints: 11,
//   // Gerber is 4C after a notrump opening, asking for aces.
//   gerberAfterNotrump: true,
//   // 4NT after a notrump opening is quantitative, not Blackwood.
//   fourNtAfterNotrumpIsQuantitative: true,
//   // Blackwood 4NT asks for aces after a suit auction.
//   blackwoodAfterSuitBid: true,
//   // Basic responding principles
//   oneSuitMinResponsePoints: 6,
//   oneSuitMinResponseNewSuitLength: 4,
//   oneSuitNewSuitResponseForcing: true,
//   oneSuitMinResponseTwoLevelPoints: 11,
//   respondConvenientMinorMinCount : 4,
//   respondConvenientMinorDetails : "if equal lengths of 4, bid up the line, if 5+, down the line ",
//   responseToMinorFourCardMajorsUpTheLine: true,
//   // Basic suit lengths implications
//   rebidOpeningSuitTypicalMinLength: 6,
//   // Hand valuation assumptions
//   ordinaryTotalPointsUseLengthPoints: true,
//   supportTotalPointsUseShortagePoints: true,
// };

///
//// Types for declaring bidding rules
///

/// callEvidenceBuilder observes facts for explanations without deciding whether a call qualifies.
export type CallEvidenceBuilder = (
  call: Call,
  context: RuleEvalContext,
  system: BiddingSystem,
) => CallEvidence | undefined;

/// Most guidance is common prose.  A shared natural 1NT treatment may instead supply
/// different text for an opening and a natural sandwich overcall at the same line position.
export type RuleGuidanceLine = string | { general: string; sandwichOneNt: string };

export interface BidRule {
  id: string;
  kind: RuleKind;
  title: string;
  auctionContext?: AuctionContext;
  agreement?: BiddingAgreement;
  calls?: Call[];
  callRefinement?: CallRefinementFunction;
  // Suppress a qualifying Pass candidate when a non-Pass candidate qualifies.
  // CallOrScopeBoundary also allows an applicable scope boundary to suppress Pass.
  // Omit this property for intentional Pass calls.
  fallbackPass?: 'Call' | 'CallOrScopeBoundary';
  // Public bidding meaning, distinct from the actual bidder's private plan and qualification.
  callCategory?: CallCategory[];
  // For interpreting an actual earlier call under this rule's auction context and agreements.
  // Use only information knowable to everyone at the table, even if the bidder did not qualify.
  deriveCallPublicMeaning?: CallPublicMeaningFunction;
  priority?: {
    // Higher rank expresses greater preference among qualifying rules without suppressing
    // lower-ranked alternatives. Equal ranks (and unranked alternatives) imply no preference
    // based on their declaration or listing order.
    rank?: number;
    note?: string;
  };
  appliesWhen?: HandConstraint | AppliesWhenFunction;
  callEvidenceBuilder?: CallEvidenceBuilder;
  meaning?: string; // what bidder is conveying to partner
  guidance?: RuleGuidanceLine[]; // bid explanation info as well as how to refine and choose a bid
  // scopeBoundaryWhen qualifies a no-candidate stopping point without inventing a bid.
  // Omitted means the boundary applies whenever its auction context matches.
  scopeBoundaryWhen?: ScopeBoundaryWhenFunction;
}

export type CallCategory =
  | 'forcing' // partner needs to bid if there was no intervening bid
  | 'gameForcing' // must keep bidding until game; may echo an existing force rather than establish a new one
  | 'invitational' // partner can bid or pass
  | 'gamePlacement' // a conventional completion that places the contract at game
  | 'signoff' // asks partner to pass/stop bidding absent interference
  | 'conventional' // stayman, jacoby, etc., often forcing, but if so, 'forcing' will be explicit
  | 'natural'; // face value bid rather than an artificial convention meaning

export type RuleKind =
  | 'openingBid'
  | 'responseBid'
  | 'overcall'
  | 'overcallerRebid'
  | 'advance'
  | 'openerRebid'
  | 'responderRebid'
  | 'scopeBoundary';

export interface HandConstraint {
  hcp?: PointRange;
  // Shared partner-1NT thresholds shift down one for the fixed sandwich range or 16-18 opening agreement.
  hcpRelativeToOneNtOpening?: boolean;
  // computed with length bonuses or shortage bonuses depending on auction stage
  totalPoints?: TotalPointsRange;  
  suitLengths?: SuitLengthConstraint[]; // if no suit specified, it means the candidate call suit
  shape?: HandShapeConstraint;
  // Length in partner's relevant naturally bid suit for this stage.  While responding this is
  // opener's suit; on opener's rebid it is responder's suit; on advancing it is the overcaller's suit.
  supportLength?: PointRange;
}

export interface PointRange {
  min?: number;
  max?: number;
}

/// Ordinary total points use length points.  Support for partner's suit means using shortage
/// points for total points.
export interface TotalPointsRange extends PointRange {
  valuation?: 'length' | 'shortage';
}

export interface SuitLengthConstraint {
  suit?: Strain | 'major' | 'minor';
  min?: number; // inclusive
  max?: number; // inclusive
  exact?: number;
}

export interface HandShapeConstraint {
  balanced?: boolean; // true if distribution is 4-3-3-3, 4-4-3-2, or 5-3-3-2
  // Balanced has three hand shapes, and semibalanced is no fewer than two cards in every suit and
  // no more than two suits with doubletons.
  balancedOrSemiBalanced?: boolean; 
  noVoid?: boolean;
  noSingleton?: boolean;
  maxDoubletons?: number;
  noFourCardMajor?: boolean;
  noFourCardOtherMajor?: boolean;
  noFiveCardMajor?: boolean;
}

export type RuleBidLevel = 1 | 2 | 3 | 4;

export interface ResponderCallContext {
  // kind classifies responder's actual call relative to opener's opening bid.
  // newSuit means a different suit, raise means opener's suit, and notrump means NT.  Pass is
  // useful when a reviewed competitive family deliberately stops at opener's next decision.
  // Double and Redouble are explicit artificial competitive calls rather than contract bids.
  kind?: 'pass' | 'newSuit' | 'raise' | 'notrump' | 'double' | 'redouble';
  // level is the absolute bid level, not the size of a jump.
  level?: RuleBidLevel;
  // jump is the number of levels above the cheapest legal bid in responder's strain.  0 requires
  // a non-jump, 1 a single jump, 2 a double jump, and omitted means the rule does not care.
  jump?: 0 | 1 | 2;
  // Optional strain family of responder's actual bid, distinct from openerStrain.
  strain?: Strain | 'major' | 'minor';
  // opponentSuit distinguishes an artificial cuebid of a direct suit overcall from a natural
  // responder new-suit bid.  Omitted means the rule does not care about that relationship.
  opponentSuit?: boolean;
}

export type AdvancerCallKind = 'pass' | 'raise' | 'preemptiveRaise' | 'newSuit' | 'notrump' |
  'responsiveDouble' | 'cuebid' | 'redouble' | 'other';

export interface AdvancerCallContext {
  // Advancer's physical call is classified by its competitive meaning, not just its text.
  // An array means any listed meaning is accepted by the rule.
  kind?: AdvancerCallKind | AdvancerCallKind[];
  // level is useful for natural contract actions; omitted means the rule does not care.
  level?: RuleBidLevel;
}

/// First-opponent-call classification for responder rules.  An unmodeled intervention remains
/// distinct from no intervention, so uncontested treatments cannot silently leak into it.
export type DirectInterference = 'none' | 'suitOvercall' | 'jumpSuitOvercall' |
  'takeoutDouble' | 'notrumpOvercall' | 'other';

/// Actual fourth-seat interference or a rule's matching condition. Present includes other;
/// ignored is an unconstrained matcher, not an actual call classification.
export type SandwichInterference = 'none' | 'present' | 'ignored' | 'suitOvercall' |
  'ntOvercall' | 'takeoutDouble' | 'other';

/// Public response kinds after a one-level suit opening and an initial opposing Pass.
/// otherResponse covers known but unsupported meanings (currently direct Blackwood).
/// Unknown or ambiguous public meanings do not have a response kind.
export type SandwichResponseKind = 'naturalOneLevelNewSuit' | 'naturalNonjumpTwoLevelNewSuit' | 'naturalOneNt' |
  'naturalSimpleRaise' | 'naturalInvitation' | 'naturalWeakJumpShift' |
  'higherGameForcingResponse' | 'naturalGamePlacement' | 'otherResponse';

/// Opener's second call, classified for later sandwich decisions.
/// Other includes artificial, unknown and ambiguous public meanings.
export type SandwichOpenerRebidKind = 'pass' | 'naturalSuit' | 'naturalNotrump' | 'other';

/// Advancer's actual second call; printed convention strains are not natural suits.
export type SandwichAdvancerCallKind = 'pass' | 'naturalSuit' | 'naturalNotrump' | 'other';

/// Responder's second call, interpreted before the sandwich overcaller's rebid.
export type SandwichResponderRebidKind = 'pass' | 'naturalSuit' | 'naturalNotrump' | 'other';

/// AuctionContext decides whether a rule belongs to the current auction, not whether the hand qualifies or which call wins.
export interface AuctionContext {
  // stage selects the bidding phase in which the rule can apply.
  stage?: BidStage;
  // Shared natural 1NT calls apply after a natural opening, direct or sandwich overcall and intervening Pass.
  // When this is set, stage is deliberately omitted; matching uses the physical auction.
  partnerNaturalOneNt?: boolean;
  // Shared natural calls after two-level natural suit interference over partner's 1NT.
  // Matching uses the physical auction for either the responding or advancing role.
  partnerNaturalOneNtAfterSuitInterference?: boolean;
  // Advancer's systems-on calls after partner naturally overcalls a weak two with 2NT.
  // Matching requires the opening side's responder to pass.
  partnerNaturalTwoNtOverWeakTwo?: boolean;
  // Selected quiet replies by a natural 1NT overcaller, direct or sandwich.
  naturalOneNtOvercallerRebid?: boolean;
  // auction is an exact compact partnership call sequence; every listed call must match literally.
  auction?: Call[];
  // description is optional author-facing context and is not evaluator input.
  description?: string;
  // openerCalls restricts opener to one of these exact opening calls.
  openerCalls?: Call[];
  // openerLevel constrains the opening contract level without fixing its strain.
  openerLevel?: RuleBidLevel;
  // openerStrain constrains the opening strain; suit means non-NT, while minor/major match either suit in that family.
  openerStrain?: Strain | 'suit' | 'minor' | 'major';
  // interference restricts a rule to the direct opponent action after opener.  Omitted means any.
  interference?: DirectInterference;
  // Fourth physical call after a one-level suit opening and an initial opposing Pass.
  // Omitted or ignored is unconstrained; none excludes interference, present includes other.
  // An array accepts any listed classification or matching condition.
  sandwichInterference?: SandwichInterference | SandwichInterference[];
  // Requires one of the listed public response kinds, even before the sandwich overcaller acts.
  sandwichResponseKind?: SandwichResponseKind | SandwichResponseKind[];
  // Requires a known public response with (true) or without (false) an established game force.
  sandwichResponseGameForcing?: boolean;
  // At subsequent sandwich turns, constrain opener's actual second call.
  sandwichOpenerRebidKind?: SandwichOpenerRebidKind | SandwichOpenerRebidKind[];
  // At +6/+7, constrain advancer's actual second call.
  sandwichAdvancerCallKind?: SandwichAdvancerCallKind | SandwichAdvancerCallKind[];
  // At +7, constrain responder's actual second call.
  sandwichResponderRebidKind?: SandwichResponderRebidKind | SandwichResponderRebidKind[];
  // Allow this responder rebid rule to apply after sandwich interference when opener has rebid
  // naturally and advancer has passed.  Specify the game-force status of responder's original call.
  responderRebidAfterSandwich?: 'nonGameForcing' | 'gameForcing';
  // Allow this opener rebid rule to apply after opponent interference, subject to its other auction
  // constraints and additional competitive call filtering.  Rules specific to competitive auctions
  // may declare their interference context directly.
  openerRebidAfterInterference?: boolean;
  // At responder's rebid, require opener's actual third partnership call (not merely a 1NT opening).
  openerRebidCall?: Call;
  // At responder's rebid, require a simple two-level repetition of the original one-level
  // opening suit after responder's natural one-level new-suit response.
  openerRepeatedOpeningSuitAtTwo?: boolean;
  // At responder's rebid, require opener to have naturally raised the original one-level major
  // response to this level.  The original response and raise must name the same major.
  openerRaiseResponderMajorTo?: 2 | 3 | 4;
  // responderCall constrains responder's actual call by semantic properties derived from the auction.
  responderCall?: ResponderCallContext;
  // The initial responder's physical Pass before partner opened, not a later Pass.
  responderPreviouslyPassed?: boolean;
  // The effective forcing-1NT agreement for this responder (a passed hand is nonforcing).
  majorOneNtForcing?: boolean;
  // advancerCall constrains the fourth physical call by its competitive meaning.  This is separate
  // from responderCall because the same text can be a raise, cuebid, or natural new suit.
  advancerCall?: AdvancerCallContext;
}

export type ScopeBoundaryWhenFunction = (
  context: RuleEvalContext,
  system: BiddingSystem,
) => AppliesWhenResult;

/// appliesWhen decides whether the current hand qualifies for a rule or candidate after auction-context matching.
export type AppliesWhenFunction = (
  call: Call,
  context: RuleEvalContext,
  system: BiddingSystem,
) => AppliesWhenResult;

export interface AppliesWhenResult {
  success: boolean;
  telemetryLines: string[];
  callEvidence?: CallEvidence;
}

/// callRefinement narrows or orders a rule's declared calls for the actual auction; it does not decide rule context.
export type CallRefinementFunction = (
  calls: Call[],
  context: RuleEvalContext,
  system: BiddingSystem,
) => CallRefinementResult;

/// Select the declared calls that have this rule's public meaning in the actual auction.
/// Public-only refiners can supply this directly; private qualification is never run here.
export type CallPublicMeaningFunction = (
  calls: Call[],
  context: AuctionEvalContext,
  system: BiddingSystem,
) => { calls: Call[] };

export interface CallRefinementResult {
  // Candidate calls after auction and hand facts constraints applied.  Preserve meaningful
  // preference order when a rule defines one; the evaluator does not assume the first call is
  // uniquely correct.
  calls: Call[];
  telemetryLines: string[];
  callEvidence?: CallEvidence;
}

/// AuctionEvalContext contains model-derived information knowable to everyone at the table.
export interface AuctionEvalContext {
  dealer: Seat;
  seat: Seat;
  // Null when this physical turn has no modeled bidding-rule stage.  This alone does not
  // indicate that the bridge auction or recorded practice sequence has ended.
  stage: BidStage | null;
  auction: Call[];
}

/// RuleEvalContext adds the acting bidder's private hand information for rule evaluation.
export interface RuleEvalContext extends AuctionEvalContext {
  hand: Hand;
  handFacts: HandFacts;
}

///
//// Bidding Evaluation and Explanation Evidence
///

/// Chosen natural suit-overcaller replies after advancer's first uncontested action.
export type NaturalSuitRebidTreatment = 'raise-pass' | 'raise-invite' | 'raise-game' |
  'cue-return' | 'cue-invite' | 'cue-game' | 'new-pass' | 'new-support' | 'new-repeat' |
  'new-nt' | 'new-second-suit' | 'nt-pass' | 'nt-invite' | 'nt-game';

/// Selected natural actions and ordinary Pass after a reviewed sandwich advance.
export type SandwichOvercallerTreatment = 'pass' | 'competeMajor' | 'inviteMajor' | 'gameMajor' |
  'supportNewSuit' | 'repeatOwnSuit' | 'inviteNt';

/// The takeout cases distinguish the obligation before the advance, not its printed level.
export type SandwichOvercallerAdvanceKind = 'pass' | 'raise' | 'newSuit' | 'oneNt' | 'threeNt' |
  'minimumTakeout' | 'jumpTakeout' | 'freeTakeout' | 'other';

/// Evaluated natural new-suit choice shared by several advancing contexts.
/// Honor requirements are used at the three level, not for ordinary two-level suits.
interface AdvancingNewSuitChoice {
  call: Call;
  length: number;
  economical: boolean;
  qualityPassed: boolean;
  honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
  qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
}

/// Optional evaluation evidence used to explain a particular call. Add fields as rule
/// families need them; not every rule is required to produce evidence.
export interface CallEvidence {
  // Actual strength promise of a reviewed natural sandwich 1NT overcall.
  sandwichPartnerOneNt?: { minHcp: 16; maxHcp: 18 };
  // Shared evaluation evidence
  requirements?: (
    | { kind: 'hcp'; actual: number; min?: number; max?: number; passed: boolean }
    | { kind: 'balanced'; actual: boolean; passed: boolean }
    | { kind: 'rebidShape'; shape: 'balanced' | 'balancedOrSemiBalanced' | 'semiBalancedOnly';
        passed: boolean }
    | { kind: 'fiveCardMajor'; actual: boolean; passed: boolean }
    | { kind: 'fourThreeThreeThree'; actual: boolean; distribution: string; passed: boolean }
    | { kind: 'totalPoints'; actual: number; hcp?: number; min?: number; max?: number;
        valuation?: 'length' | 'shortage'; passed: boolean }
    // Suit and actual are absent for an unresolved target or a failed either-suit test.
    // For category tests, testedLengths retains both measured suits.
    | { kind: 'partnerSupport'; suit?: Suit; actual?: number; min?: number; max?: number; passed: boolean }
    // Guaranteed fit uses only the acting hand and partner's public minimum, not partner's actual cards.
    | { kind: 'guaranteedFit'; suit: Suit; ownLength: number; partnerMinimum: number;
        combinedMinimum: number; required: number; passed: boolean }
    | { kind: 'suitLength'; suit?: Suit; suitGroup?: 'major' | 'minor';
        testedLengths?: { suit: Suit; actual: number }[];
        actual?: number; exact?: number; min?: number; max?: number; passed: boolean }
    // A compound shape is evaluated one declared property at a time.
    | { kind: 'shapeProperty'; property: keyof HandShapeConstraint; actual: boolean | number;
        required: boolean | number; passed: boolean }
    | { kind: 'fourCardMajor'; passed: boolean }
    | { kind: 'topThreeHonors'; suit: Suit; passed: boolean }
    | { kind: 'goodSuitQuality'; suit: Suit; passed: boolean }
    // Tested lengths are retained when the public takeout promise is a specific set of suits.
    | { kind: 'unbidSuitSupport'; min: number; shortSuits: Suit[];
        testedLengths?: { suit: Suit; actual: number }[]; passed: boolean }
    | { kind: 'openerSuitLength'; actual: number; max: number; passed: boolean }
    | { kind: 'stopper'; suit?: Suit; passed: boolean }
    | { kind: 'minorSupport'; suit: 'C' | 'D'; actual: number; min: number; passed: boolean }
    | { kind: 'noFourCardMajor'; actual: boolean; passed: boolean }
    | { kind: 'responderPreviouslyPassed'; actual: boolean; required: boolean; passed: boolean }
  )[];
  suppressedBy?: Call;
  // A qualifying fallback Pass was displaced by another call or a scope boundary.
  fallbackPassSuppression?: 'constructiveCall' | 'scopeBoundary';

  // Contract placement after partner has described a balanced natural NT hand.
  // Public stopper promises are distinct from the acting hand's own holdings.
  ntProtection?: {
    excludedSuit: Suit | null;
    holdings: { suit: Suit; length: number; ownStopper: boolean; partnerStopper: boolean;
      partialQueen: boolean }[];
    passed: boolean;
  };
  // Opener's two alternative paths to accepting a natural 2NT invitation.
  openerNtInvitation?: {
    ordinaryShapeRequired: boolean; ordinaryShape: boolean; noVoid: boolean;
    longMinorAllowed: boolean; longMinor: boolean; openingSuit: Suit;
    openingLength: number; solid: boolean; ordinary: boolean;
  };

  // Game placement after a natural minor raise; the two NT paths are alternatives.
  minorRaisePlacement?: {
    kind: 'notrump'; suit: 'C' | 'D'; minorLength: number; solid: boolean;
    ordinaryShape: boolean; noVoid: boolean; longMinorAllowed: boolean;
    outside: { suit: Suit; length: number; stopped: boolean }[];
    ordinary: boolean; longMinor: boolean;
  } | { kind: 'minor'; shortness: boolean };

  // Opening bids
  openingSelection?: {
    call: Call;
    reason: 'only-major' | 'longer-major' | 'equal-majors' | 'longer-minor' |
      'equal-four-minors' | 'equal-three-minors' | 'equal-long-minors' | 'three-card-diamonds';
  };
  convenientMinor?: {
    hcp: number;
    totalPoints: number;
    balanced: boolean;
    hasFiveCardMajor: boolean;
  };
  preemptSuitQuality?: { call: Call; passed: boolean; honors: ('A' | 'K' | 'Q' | 'J' | 'T')[] }[];

  // Direct overcalls, defense, and balancing
  naturalOvercallSuit?: {
    call: Call; level: 1 | 2 | 3; length: number; good: boolean; passed: boolean;
    honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
    // True if the exceptional-five honor standard is met; actual length is checked separately.
    exceptionalFive?: boolean;
    // Minimum length for this treatment given the recorded honor quality.
    requiredLength?: number;
    // Additional honor requirement for a five-card sandwich overcall after a simple raise.
    needsAceOrKing?: boolean;
    // A six-card minimum has no exceptional-five alternative for this treatment.
    sixCardsRequired?: boolean;
  }[];
  // exceptionalSeven is specific to the direct one-level overcall policy.
  naturalOvercallStrength?: { hcp: number; passed: boolean; exceptionalSeven?: boolean; min: number };
  jumpOvercallSuit?: {
    call: Call; length: number; requiredLength: number; good: boolean; passed: boolean;
    honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
  }[];
  weakTwoSuit?: {
    call: Call;
    length: number;
    requiredLength: number;
    good: boolean;
    honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
    cheapestCall: Call | null;
    isCheapest: boolean;
    passed: boolean;
  }[];
  balancingSuit?: {
    call: Call; level: 1 | 2; length: number; good: boolean; passed: boolean;
    honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
  }[];
  balancingPass?: { hcp: number; openerSuitLength: number; reason: 'weak' | 'defend' | null };
  // Optional comparison with an actually qualifying conventional DONT call, never an active candidate.
  dontComparison?: { call: Call; suits: Suit[] };
  dontInitial?: {
    hcp: number;
    lengths: Record<Suit, number>;
    // Quality has already been evaluated with the shared honor test, for suits of 5+ cards.
    qualitySuits: Suit[];
    qualityHonors: {
      suit: Suit;
      honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
      qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
    }[];
    singleSuit: Suit | null;
    twoSuits: [Suit, Suit] | null;
  };

  // Responses to opening bids and interference
  // A candidate passed its hand checks but a specific response treatment took precedence.
  responseSelection?:
    | { preferredCall: Call;
        reason: 'staymanOverJacoby' | 'fiveFiveTransferOrder' | 'majorSlamOverJacoby' |
          'majorGameOverJacoby' }
    // Pass/NT fallbacks may have several qualifying suit alternatives, including ties.
    | { preferredCalls: Call[]; reason: 'suitBeforeNaturalNt' };
  shortMinorResponse?: { suit: 'C' | 'D'; length: number; hcp: number;
    balanced: boolean; noMajor: boolean; ordinaryNt: boolean; previouslyPassed: boolean };
  minorResponseSelection?: {
    preferredCall: Call | null;
    retainedCalls: Call[];
    considered: { call: Call; length: number }[];
    reason: 'no-four-card-suit' | 'major-first' | 'equal-four-majors' |
      'equal-long-majors' | 'longer-major' | 'longest-suit';
    longerDiamondAlternative: boolean;
  };
  majorSupportRoute?: { reason: 'spades-first' | 'one-nt-fallback'; spadeLength: number;
    responderPreviouslyPassed?: boolean };
  majorGameForceNewSuit?: {
    reason: 'normal' | 'three-card-minor-fallback' | 'unavailable';
    considered: { call: Call; length: number; requiredLength: number }[];
    retainedCalls: Call[];
  };
  longMajorLimitFallback?: {
    reason: 'shortness' | 'new-suit-available' | 'qualified';
    alternativeCalls: Call[];
    alternativeIsRareThreeCardMinor?: boolean;
  };
  majorNoSupportNewSuit?: {
    orderedCalls: Call[];
    considered: { call: Call; length: number }[];
  };
  jumpShift?: {
    treatment: JumpShiftAgreement;
    hcp: number;
    considered: { call: Call; length: number; suitHcp: number }[];
    selectedCall: Call | null;
    ordinaryCall?: Call;
    reason: 'qualified' | 'no-long-suit' | 'two-long-suits' | 'insufficient-suit-hcp';
    longNewSuits: Suit[];
  };
  strongTwoCPositiveSuit?: {
    considered: {
      call: Call;
      length: number;
      quality: boolean;
      honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
      qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
    }[];
  };
  weakTwoResponse?: {
    openingSuit: Suit;
    hcp: number;
    support: number;
    guideline: number;
  };
  // Facts checked when responding to partner's weak-two opening. A rejected
  // new suit can be absent from candidates, so keep the refiner's checks separately.
  weakTwoNewSuit?: {
    considered: { call: Call; length: number; quality: boolean; economical: boolean;
      honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
      qualityStandard: 'twoTopThree' | 'threeTopFive' | null }[];
    selected: Call | null;
  };
  threeLevelPreemptResponse?: { openingSuit: Suit; support: number };
  threeLevelPreemptNewSuit?: {
    considered: { call: Call; length: number; minLength: number; quality: boolean;
      economical: boolean; belowGame: boolean;
      honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
      qualityStandard: 'twoTopThree' | 'threeTopFive' | null }[];
    selected: Call | null;
  };
  // Evaluated strength, minor length, shape and major preference for a natural 3C/3D
  // reply to partner's 2NT when the corresponding artificial convention is off.
  naturalTwoNtMinor?: {
    hcp: number;
    minHcp: number;
    strengthQualified: boolean;
    suit: 'C' | 'D';
    length: number;
    minLength: number;
    lengthQualified: boolean;
    unbalanced: boolean;
    hasPreferredMajor: boolean;
  };
  // Natural notrump response over an opponent's preemptive jump overcall.
  jumpResponseNotrump?: {
    hcp: number;
    balanced: boolean;
    stopper: boolean;
    opponentSuit: Suit;
    minHcp: number;
    maxHcp: number;
  };
  // Refiner checks for natural new suits after a direct suit overcall, including removed calls.
  competitiveNewSuit?: {
    considered: { call: Call; suit: Suit; length: number; minimum: number }[];
  };
  // A natural, nonforcing two-level new suit after a takeout Double or 1NT overcall.
  // The same suit-quality test used for eligibility supplies these observations.
  competitiveTwoLevelNewSuit?: {
    hcp: number;
    minHcp: number;
    maxHcp: number;
    suit: Suit;
    length: number;
    minLength: number;
    quality: boolean;
    honors: ('A' | 'K' | 'Q' | 'J' | 'T')[];
    qualityStandard: 'twoTopThree' | 'threeTopFive' | null;
  };
  // Actual tested facts for responder's competitive Double or artificial support action.
  competitiveResponse?: {
    hcp: number;
    minHcp?: number;
    maxHcp?: number;
    supportPoints?: number;
    minSupportPoints?: number;
    maxSupportPoints?: number;
    partnerSuit?: Suit;
    partnerSupport?: number;
    minPartnerSupport?: number;
    unbidSuits?: { suit: Suit; length: number; min: number; exact?: number }[];
  };

  // Advancing after overcalls and Doubles
  takeoutSuitSelection?: {
    jump: 0 | 1;
    openingLevel: number;
    hasFourCardUnbidSuit: boolean;
    considered: { call: Call; length: number; cheapest: Call | null; eligible: boolean }[];
    retainedCalls: Call[];
    // Present only for sandwich advances; the actual doubled contract may be responder’s.
    sandwich?: { doubledContract: SuitBid; outstanding: boolean };
  };
  takeoutMajorGame?: {
    considered: { call: Call; length: number; eligible: boolean }[];
  };
  advancePass?: {
    level: 1 | 2;
    hcp: number;
    hasRaise: boolean;
    hasNotrump: boolean;
    hasNewSuit: boolean;
  };
  advanceNewSuitQuality?: {
    considered: AdvancingNewSuitChoice[];
  };
  naturalOneNtAdvance?: {
    kind: 'pass' | 'raise' | 'newSuit';
    partnerSuit: Suit;
    // The first responder action changes available calls, not the natural advance's meaning.
    responderAction: 'pass' | 'negativeDouble' | 'naturalSuit';
    responderSuit?: Suit;
    hcp: number;
    support: number;
    supportPoints: number;
    offeredSuit?: Suit;
    offeredLength?: number;
    suitQuality?: number;
    preemptQuality?: boolean;
  };
  dontAdvance?: {
    partnerCall: Call;
    selectedCall: Call;
    reason: 'single-suit-relay' | 'club-fit' | 'ask-higher-suit' |
      'diamond-fit' | 'ask-major' | 'heart-preference' | 'spade-preference' |
      'natural-spades';
    clubLength: number;
    diamondLength: number;
    heartLength: number;
    spadeLength: number;
  };
  jumpAdvance?: {
    overcallLevel: 2 | 3 | 4;
    trumpSuit: Suit;
    support: number;
    hcp: number;
    supportPoints: number;
    passReason?: 'four-level' | 'limited-no-fit' | null;
    considered?: {
      call: Call;
      length: number;
      requiredLength?: number;
      economical?: boolean;
      qualityPassed?: boolean;
      // Present for natural forcing new suits; not required by a trump raise.
      honors?: ('A' | 'K' | 'Q' | 'J' | 'T')[];
      qualityStandard?: 'twoTopThree' | 'threeTopFive' | null;
      eligible: boolean;
    }[];
  };
  competitiveRaisePass?: {
    partnerAction: 'overcall' | 'takeoutDouble';
    hcp: number;
    hasRaise: boolean;
    hasResponsiveDouble: boolean;
    hasNewSuit: boolean;
  };
  competitiveRaiseNewSuit?: {
    considered: AdvancingNewSuitChoice[];
  };
  responsiveDouble?: {
    partnerAction: 'overcall' | 'takeoutDouble';
    points: number;
    min: number;
    max?: number;
    partnerSupport?: number;
    unbidSuits: { suit: Suit; length: number }[];
    passed: boolean;
  };
  competitiveNaturalPass?: {
    partnerAction: 'overcall' | 'takeoutDouble';
    hcp: number;
    lengthPoints: number;
    hasRaise: boolean;
    hasNewSuit: boolean;
    hasNotrump: boolean;
  };
  competitiveNaturalNewSuit?: {
    considered: AdvancingNewSuitChoice[];
  };
  competitiveNotrump?: {
    levelAllowed: boolean;
  };
  negativeDoublePass?: {
    hcp: number;
    hasSupportAction: boolean;
    hasNaturalNotrump: boolean;
    hasNewSuit: boolean;
  };
  negativeDoubleNewSuit?: {
    impliedSuits: Suit[];
    considered: { call: Call; suit: Suit; length: number; economical: boolean;
                  impliedByDouble: boolean }[];
  };
  negativeDoubleRedouble?: {
    hcp: number;
    hasSupportCuebid: boolean;
    hasNaturalNotrump: boolean;
    hasNewSuit: boolean;
  };
  redoubledTakeoutEscape?: {
    openingSuit: Suit;
    hasFourCardUnbidSuit: boolean;
    considered: { call: Call; length: number; cheapest: Call | null; eligible: boolean }[];
    retainedCalls: Call[];
  };

  // Opener rebids
  // Opener's reply to a forcing 2NT inquiry after a weak two. The feature honor
  // is from the chosen side suit, after the refiner has selected the bid.
  weakTwoInquiryRebid?: {
    openingSuit: Suit;
    openingLength: number;
    hcp: number;
    minimum: boolean;
    maximum: boolean;
    solidOpeningSuit: boolean;
    hasSideFeature: boolean;
    featureSuit: Suit | null;
    featureHonor: 'A' | 'K' | null;
  };
  // Actual fourth-seat competition for the reviewed opener continuations after 1NT,
  // two-level responses and higher responses. Lengths and HCP are observations only.
  openerSandwichContinuation?: {
    action: Call;
    response: Call;
    openingSuit: Suit;
    lengths: HandFacts['lengths'];
    hcp: number;
  };
  // First rebid after a one-level suit opening and a 1NT response. The evaluator
  // records auction and hand facts; rule-specific tested thresholds remain in requirements.
  openerOneNtRebid?: {
    openingSuit: Suit;
    openingLength: number;
    rebidSuit: Suit | null;
    rebidLength: number;
    hcp: number;
    totalPoints: number;
    lengthPoints: number;
    balanced: boolean;
    balancedOrSemiBalanced: boolean;
    previouslyPassed: boolean;
    forcingOneNt: boolean;
  };
  // First rebid after a natural one-level new-suit response.
  // A substantive sandwich call interrupts the original one-round force.
  // The tested point and shape thresholds remain in requirements.
  openerOneLevelNewSuitRebid?: {
    sandwichCall?: Call; // Actual fourth-seat intervention, if any.
    openingSuit: Suit;
    responseSuit: Suit;
    rebidSuit: Suit | null;
    openingLength: number;
    responseSupport: number;
    rebidLength: number;
    hcp: number;
    lengthPoints: number;
    shortagePoints: number;
    totalLengthPoints: number;
    totalShortagePoints: number;
    balanced: boolean;
  };
  openerTwoLevelNewSuitRebid?: {
    agreement: 'standard' | 'twoOverOne';
    openingSuit: Suit;
    responseSuit: Suit;
    rebidSuit: Suit | null;
    openingLength: number;
    responseSupport: number;
    rebidLength: number;
    hcp: number;
    lengthPoints: number;
    shortagePoints: number;
    totalLengthPoints: number;
    totalShortagePoints: number;
    balanced: boolean;
    balancedOrSemiBalanced: boolean;
  };
  openerFiveCardMajorFallback?: 'eligible' | 'support-or-notrump' | 'economical-second-suit';
  openerFiveCardMinorFallback?: 'eligible' | 'support-or-notrump' | 'economical-second-suit';
  openerOneNtFallback?: 'three-card-minor' | 'two-card-club';
  openerMinorOneNtSecondSuitAvailable?: boolean;
  // Observations for opener's first rebid after Jacoby 2NT, a splinter, or a jump shift.
  // Eligibility remains exclusively with the corresponding bidding rule and refiner.
  openerConventionalRebid?: {
    openingSuit: Suit;
    shortSuits: Suit[];
    responseSuit: Suit | null;
    bidSuit: Suit | null;
    bidSuitLength: number;
    responseSupport: number;
    topFourHonors: number;
    splinterWastedHcp: number;
    splinterWorkingHcp: number;
    sideControl: 'ace' | 'king' | 'singleton' | 'void' | null;
  };
  // A rejected Jacoby side-suit rebid has these actually tested length/quality facts.
  openerJacobySideSuit?: {
    suit: Suit;
    length: number;
    topFourHonors: number;
  };
  // Splinter-control selection facts survive the refiner even when it selects no call.
  openerSplinterControl?: {
    splinterSuit: Suit;
    wastedHcp: number;
    workingHcp: number;
    requiredWorkingHcp: number;
    cheapestCall: Call | null;
    qualifyingControls: Call[];
  };
  // Opener's facts after responder's natural game-forcing three-level new suit.
  // The evaluated rules still decide fit, shape, stopper tests and call legality.
  openerThreeLevelGameForceRebid?: {
    openingSuit: Suit;
    openingLength: number;
    responderSuit: Suit;
    responseSupport: number;
    advancerCall: Call;
    opponentSuits: Suit[];
    unstoppedSuits: Suit[];
  };
  // Auction facts for the selected minimum Passes after weak competitive responses.
  openerWeakCompetitiveRebid?: {
    openingSuit: Suit;
    responseCall: Call;
    responseSuit: Suit | null;
  };
  // Auction facts for opener's natural notrump-response continuations after a suit overcall.
  // The rule declarations, not these facts, decide which call qualifies.
  openerCompetitiveNaturalNtRebid?: {
    openingSuit: Suit;
    openingLength: number;
    opponentSuit: Suit;
    responseCall: Call;
    currentContract: Call;
  };
  // Facts retained from the selected opener continuation after 1NT interference.
  // The applicability checks, not these observations, decide whether the call qualifies.
  openerOneNtInterference?: {
    treatment: 'doubleFit' | 'doubleNt' | 'naturalPass' | 'majorRaise' | 'naturalThreeNt';
    hcp: number;
    minimumHcp: number;
    response: Call;
    opponentSuits: Suit[];
    missingStoppers: Suit[];
    // Distinguish the old artificial DONT meanings from natural DONT-off interference.
    dontDefense: boolean;
    responseSuit: Suit | null;
    responseLevel: number | null;
    support: number;
    fitSuit: Suit | null;
    fitLength: number;
  };
  // After an opposing preemptive jump overcall, opener selects a descriptive
  // continuation; retain its evaluated facts even when another call is removed.
  openerJumpOvercallRebid?: {
    kind: 'raise' | 'newSuitTwo' | 'newSuitThree' | 'negativeDouble' |
      'supportCuebid' | 'notrumpTwo' | 'notrumpThree' | 'majorGame';
    openingSuit: Suit;
    opponentSuit: Suit;
    responseSuit: Suit | null;
    responseCall: Call;
    hcp: number;
    supportPoints: number;
    openingLength: number;
    responseSupport: number;
    stopped: boolean;
    selectedCall: Call | null;
    selectedSuit: Suit | null;
    selectedLength: number;
  };
  // Auction observations used to explain opener's response to artificial support bids.
  // Call eligibility and point ranges remain defined by the bidding rules.
  openerArtificialSupportRebid?: {
    openingSuit: Suit;
    openingLength: number;
    responderCall: Call;
    advancerCall: Call | null;
  };
  // Observations for opener's rebid after a competitive forcing new-suit response.
  // Rule declarations and refiners remain the authority for qualification.
  openerCompetitiveForcingRebid?: {
    openingSuit: Suit;
    responseSuit: Suit;
    responseLevel: number;
    responseMinLength: number;
    openingLength: number;
    responseSupport: number;
    requiredSupport: number;
    rebidSuit: Suit | null;
    rebidLength: number;
    afterAdvancerAction: boolean;
    // Evaluated against the shared natural-NT stopper standard, never from HCP alone.
    opponentStoppers: { suit: Suit; holding: string; passed: boolean }[];
  };

  // Responder rebids
  naturalResponderRebid?: {
    kind: 'economical' | 'majorOneNt' | 'minorOneNt' | 'twoOverOne' |
      'standardTwoLevel' | 'minorOneLevel' | 'strongSecondSuit' | 'strongJumpShift' | 'sandwich';
    decision: string;
    hcp: number;
    lengthPoints: number;
    supportPoints: number;
    balanced: boolean;
    openingSuit: Suit;
    responseSuit: Suit | null;
    rebidSuit: Suit | null;
    openingLength: number;
    responseLength: number;
    rebidLength: number;
    missingStoppers?: Suit[];
    // A previously shown five-card major may have a known fit even if the selected
    // notrump continuation does not treat that fit as overriding.
    knownMajorFit?: boolean;
    forceKind?: 'reverse' | 'jumpShift';
    // Responder's selected 1NT response created an actual one-round force.
    forcingOneNt?: boolean;
    openerRebid?: string;
    // Standard minimum 2NT: public opener range plus the acting responder's HCP.
    minimumNtStrength?: { openerMin: number; openerMax: number; combinedMin: number;
      combinedMax: number; slamPossible: boolean };
    // Actual opponents' actions, rather than the compact partnership auction.
    sandwichCall?: Call;
    sandwichAdvance?: Call;
    // A sound economical competitive action is unavailable at its reviewed level.
    displacedAction?: boolean;
    success: boolean;
  };
  conventionalResponderRebid?: {
    kind: 'ntConvention' | 'majorGameTry' | 'strongTwoC' | 'majorSupport' | 'openerSplinter';
    decision: string;
    hcp: number;
    supportPoints: number;
    balanced: boolean;
    opening: Call | null;
    openerRebid: Call | null;
    major: Suit | null;
    majorLength: number;
    shortSuit: Suit | null;
    helpSuit: Suit | null;
    usefulHelp: boolean;
    fitFound: boolean;
    success: boolean;
    // Additional shape checks for the 2NT Stayman and Jacoby 3NT decisions.
    noVoid?: boolean;
    noFiveCardMajor?: boolean;
    balancedOrSemiBalanced?: boolean;
    noOtherFour?: boolean;
  };

  // Overcaller and takeout Doubler rebids
  // The DONT-off continuation relies on the promised nonforcing advance,
  // not on the actual (unseen) cards in advancer's hand.
  naturalOneNtDefenseRebid?: {
    overcallSuit: Suit;
    advance: Call;
    advanceKind: 'competitiveRaise' | 'independentNewSuit';
    responderAction: 'pass' | 'negativeDouble' | 'naturalSuit';
  };
  // The Stayman refiner evaluated both major lengths before selecting its reply.
  overcallerStaymanReply?: {
    heartsLength: number;
    spadesLength: number;
    selectedReply: Call;
  };
  ntOvercallerRebid?: {
    kind: 'interfered' | 'invitation' | 'minor' | 'major';
    treatment: string;
    advance: Call | null | undefined;
    hcp: number;
    cutoff?: number;
    invitation?: '2NT' | '4NT';
    // The sandwich overcall promises the fixed 16–18 HCP range.
    sandwich?: true;
    minor?: Suit;
    topHonor?: boolean;
    major?: Suit;
    support?: number;
    originalSuit?: Suit;
    responderSuit?: Suit;
  };
  // Sandwich rebids retain their own public advance meaning, without direct strong-Double assumptions.
  sandwichOvercallerRebid?: {
    advanceKind: SandwichOvercallerAdvanceKind;
    advance: Call;
    responderRebid: Call;
    treatment: SandwichOvercallerTreatment;
    hcp: number;
    shortagePoints: number;
    passCeiling?: number;
    passValuation?: 'hcp' | 'shortage';
  };
  naturalSuitOvercallerRebid?: {
    treatment: NaturalSuitRebidTreatment;
    advanceKind: 'simpleRaise' | 'weakJumpRaise' | 'supportCuebid' |
      'nonforcingNewSuit' | 'forcingNewSuit' | 'oneNt' | 'twoNt' | 'threeNt';
    overcallSuit: Suit;
    overcallLevel: 1 | 2;
    openingSuit: Suit;
    advanceSuit: Suit | null;
    hcp: number;
    overcallLength: number;
    support: number;
    balanced: boolean;
    openerStopper: boolean;
    secondSuit: Suit | null;
    secondSuitLength: number;
    minHcp?: number;
    maxHcp?: number;
    minOvercallLength?: number;
    minSupport?: number;
    minSecondSuitLength?: number;
    rejection?: 'strength' | 'overcallLength' | 'support' | 'preferSupport' |
      'preferRepeat' | 'balanced' | 'stopper' | 'secondSuitLength' | 'forcingPass';
  };
  contestedSuitOvercallerRebid?: {
    treatment: string;
    responderKind: 'raise' | 'natural' | 'negativeDouble';
    advanceKind: string;
    overcallSuit: Suit;
    overcallLevel: 1 | 2;
    openingSuit: Suit;
    responderSuit: Suit | null;
    advanceSuit: Suit | null;
    hcp: number;
    overcallLength: number;
    support: number;
    balanced: boolean;
    stopped: boolean;
    stoppedSuits: { suit: Suit; stopped: boolean }[];
    secondSuit: Suit | null;
    secondSuitLength: number;
    preferredResponsiveCall: Call | null;
    selectedSuitLength: number;
    minHcp?: number;
    maxHcp?: number;
    minOvercallLength?: number;
    minSupport?: number;
    minSecondSuitLength?: number;
    rejection?: 'strength' | 'support' | 'length' | 'balanced' | 'stopper' |
      'preferFit' | 'preferRepeat' | 'upLine';
  };
  weakTwoDefenseRebid?: {
    defense: 'Double' | 'suit';
    action: string;
    advanceKind: string;
    openingSuit: Suit;
    advanceSuit: Suit | null;
    overcallSuit?: Suit;
    hcp: number;
    supportPoints: number;
    support: number;
    ownLength: number;
    ordinary: boolean;
    strong: boolean;
    balanced: boolean;
    stopped: boolean;
    minHcp?: number;
    minSupport?: number;
    minOwnLength?: number;
    rejection?: 'strength' | 'length' | 'support' | 'shape' | 'stopper';
  };
  takeoutDoublerRebid?: {
    treatment: string;
    advanceKind: string;
    openingSuit: Suit;
    partnerSuit: Suit | null;
    hcp: number;
    supportPoints: number;
    support: number;
    ordinary: boolean;
    strong: boolean;
    balanced: boolean;
    stopped: boolean;
    chosenFit: Suit | null;
    chosenFitLength: number;
    bidSuitLength: number;
    rejection?: 'strength' | 'support' | 'shape' | 'stopper' | 'forcing';
  };
}

