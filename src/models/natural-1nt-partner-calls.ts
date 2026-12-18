/// Shared responses to partner's natural 1NT opening, direct overcall or sandwich overcall.
/// Opening-response ranges also govern direct advances; sandwich advances always use 16–18.
/// Historical rule IDs and responseBid kinds are retained for both bidding roles.
///
/// These declarations intentionally form a stacked response family.  Individual rules describe
/// locally valid meanings, so one hand can initially satisfy more than one rule.  The natural-NT
/// suppressors in biddingEvaluation.ts then remove fallback calls when a preferred suit route
/// applies.  With the standard 15-17 range, the main routing is:
///   weak + 5+ major                -> Jacoby transfer, or natural 2M with transfers off
///   weak without a preferred suit route -> Pass regardless of balanced shape
///   8-9 + four-card major          -> Stayman when enabled
///   8-9 otherwise                  -> 2NT invitation; a good six-card minor may be descriptive
///   5-4 / 6-4 majors               -> Stayman first when strength permits
///   invitational+ 5-5 majors       -> strength-dependent transfer ordering
///   weak 5-5 majors                -> both transfer choices remain visible
///   6+ major + game-only values    -> Texas, or natural 4M with Texas off
///   6+ major + slam interest       -> direct strong 3M treatment, not the game-only route
///
/// Reduce response HCP thresholds by one with the 16-18 agreement or sandwich overcall.
/// This is a routing map; declarations and local helpers remain authoritative.

import { oneNtResponseHcpShift, type AppliesWhenResult, type BidRule, type BiddingSystem,
         type Call, type RuleEvalContext, type CallEvidence } from './bidding-types';
import { hasTwoOfTopThreeHonors, type Suit } from './cards';
import { parseSuitBid } from './auction';
import { declaredCallsPublicMeaning } from './common-rule-helpers';


/// Both Jacoby transfers give the same advice about signing off with a weak hand.
const weakTransferSignoffGuidance = {
  general: 'With 0-7 HCP over a 15-17 1NT bid, or 0-6 over a 16-18 1NT bid, ' +
    'transfer with a five-card or longer major and then pass rather than ' +
    'automatically passing 1NT; the major-suit contract may play better.',
  sandwichOneNt: 'With 0-6 HCP over partner\'s 16-18 1NT overcall, ' +
    'transfer with a five-card or longer major and then pass rather than ' +
    'automatically passing 1NT; the major-suit contract may play better.',
};

export const NaturalOneNtPartnerCallRules: BidRule[] = [
  //
  {
    id: 'respond-to-1nt-w/-pass-0-7-weak',
    // Pass with a weak hand when no qualifying suit response takes precedence.
    kind: 'responseBid',
    title: 'Pass natural 1NT with weak values',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['Pass'],
    callCategory: ['signoff'],
    appliesWhen: { hcp: { min: 0, max: 7 }, hcpRelativeToOneNtOpening: true },
    guidance: [{ general: 'If 1NT is 15-17: pass your 0-7 HCP; 16-18 1NT: pass your 0-6 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, pass with 0-6 HCP unless a suit response takes precedence.' },
               'Balanced shape is not required to Pass. With a weak five-card-or-longer major, ' +
               'a qualifying transfer or natural signoff takes precedence.'],
    meaning: 'Sign off in 1NT; partner is expected to leave the contract there ' +
             'if there is no interference.',
  },
  //
  {
    id: 'respond-to-1nt-w/-2nt-8-9-invitational',
    // Raise 1NT to 2NT with 8-9 HCP to invite game.  Normally this is a balanced-hand bid;
    // without Stayman or Jacoby transfers, it is the basic natural invitation regardless of shape.
    // See the family comment above for how this invitation fits among the major-suit routes.
    kind: 'responseBid',
    title: 'Invite game over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['2NT'],
    callCategory: ['natural', 'invitational'],
    deriveCallPublicMeaning: declaredCallsPublicMeaning,
    appliesWhen: oneNtTwoNtInvitationApplies, // owns only local 2NT eligibility
    guidance: [{ general: 'If 1NT is 15-17: your hand 8-9 HCP; 16-18 1NT: your hand 7-8 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, invite game with 7-8 HCP.' }],
    meaning: 'Invitational raise to 2NT.',
  },
  //
  {
    id: 'respond-to-1nt-w/-3nt-10-15-balanced',
    // Raise 1NT directly to 3NT with 10-15 balanced HCP to place the contract in game.
    kind: 'responseBid',
    title: 'Bid game over 1NT with a balanced hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['3NT'],
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 10, max: 15 }, hcpRelativeToOneNtOpening: true,
                   shape: { balanced: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 10-15 HCP; 16-18 1NT: your hand 9-14 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, bid 3NT with 9-14 HCP and a balanced hand.' }],
    meaning: 'Place the contract in game.',
  },
  //
  {
    id: 'respond-to-1nt-w/-4nt-16-17-balanced',
    // Use quantitative 4NT with 16-17 balanced HCP to invite a small slam; this is not Blackwood.
    kind: 'responseBid',
    title: 'Invite small slam over 1NT with a balanced hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['4NT'],
    callCategory: ['natural', 'invitational'],
    appliesWhen: { hcp: { min: 16, max: 17 }, hcpRelativeToOneNtOpening: true,
                   shape: { balanced: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 16-17 HCP; 16-18 1NT: your hand 15-16 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, invite small slam with 15-16 HCP and a balanced hand.' }],
    meaning: 'Quantitative invitation to small slam.',
  },
  //
  {
    id: 'respond-to-1nt-w/-6nt-18-19-balanced',
    // Bid 6NT directly with 18-19 balanced HCP.
    kind: 'responseBid',
    title: 'Bid small slam over 1NT with a balanced hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['6NT'],
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 18, max: 19 }, hcpRelativeToOneNtOpening: true,
                   shape: { balanced: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 18-19 HCP; 16-18 1NT: your hand 17-18 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, bid small slam with 17-18 HCP and a balanced hand.' }],
    meaning: 'Place the contract in small slam.',
  },
  //
  {
    id: 'respond-to-1nt-w/-5nt-20-21-balanced',
    // Use forcing 5NT with 20-21 balanced HCP to invite a grand slam.
    kind: 'responseBid',
    title: 'Invite grand slam over 1NT with a balanced hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['5NT'],
    // A forcing grand-slam invitation is not game placement.
    callCategory: ['forcing'],
    appliesWhen: { hcp: { min: 20, max: 21 }, hcpRelativeToOneNtOpening: true,
                   shape: { balanced: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 20-21 HCP; 16-18 1NT: your hand 19-20 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, invite grand slam with 19-20 HCP and a balanced hand.' }],
    meaning: 'Forces at least a small slam while inviting the 1NT bidder to bid grand slam ' +
             'with extra values.',
  },
  //
  {
    id: 'respond-to-1nt-w/-7nt-22plus-balanced',
    // Bid 7NT directly with 22+ balanced HCP.
    kind: 'responseBid',
    title: 'Bid grand slam over 1NT with a balanced hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['7NT'],
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 22 }, hcpRelativeToOneNtOpening: true,
                   shape: { balanced: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 22+ HCP; 16-18 1NT: your hand 21+ HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, bid grand slam with 21+ HCP and a balanced hand.' }],
    meaning: 'Place the contract in grand slam.',
  },
  //
  {
    id: 'respond-to-1nt-w/-stayman',
    // Stayman 2C with four-card major to ask the 1NT bidder for a major.
    kind: 'responseBid',
    title: 'Stayman over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['2C'],
    agreement: { setting: 'stayman', value: true,
                 note: 'Stayman asks a 1NT bidder for a four-card major.' },
    callCategory: ['forcing', 'conventional'],
    appliesWhen: { hcp: { min: 8 }, hcpRelativeToOneNtOpening: true,
                   suitLengths: [{ suit: 'major', exact: 4 } ] },
    guidance: [{ general: 'If 1NT is 15-17: your hand 8+ HCP; 16-18 1NT: your hand 7+ HCP for ordinary Stayman.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, ordinary Stayman requires 7+ HCP.' },
               'Stayman is artificial and forcing without interference; the 1NT bidder ' +
               'must respond.',
               'Stayman asks the 1NT bidder for a four-card major.',
               'Can be used even if short in clubs.'],
  },
  //
  {
    id: 'respond-to-1nt-w/-transfer-to-hearts',
    // Use the 2D Jacoby transfer with a 5+ card heart suit, asking the 1NT bidder to bid 2H.
    kind: 'responseBid',
    title: 'Transfer to hearts over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['2D'],
    agreement: { setting: 'jacobyTransfers', value: true,
                 note: 'Jacoby transfer to the five-card major.' },
    callCategory: ['forcing', 'conventional'],
    appliesWhen: { hcp: { min: 0 }, suitLengths: [{ suit: 'H', min: 5 }] },
    guidance: ['The transfer is artificial and forcing without interference; ' +
               'the 1NT bidder normally ' +
               'completes the transfer.',
               'Use transfers to have the partner with the concealed points bid the contract.',
               weakTransferSignoffGuidance],
  },
  //
  {
    id: 'respond-to-1nt-w/-transfer-to-spades',
    // Use the 2H Jacoby transfer with a 5+ card spade suit, asking the 1NT bidder to bid 2S.
    kind: 'responseBid',
    title: 'Transfer to spades over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['2H'],
    agreement: { setting: 'jacobyTransfers', value: true,
                 note: 'Jacoby transfer to the five-card major.' },
    callCategory: ['forcing', 'conventional'],
    appliesWhen: { hcp: { min: 0 }, suitLengths: [{ suit: 'S', min: 5 }] },
    guidance: ['The transfer is artificial and forcing without interference; ' +
               'the 1NT bidder normally ' +
               'completes the transfer.',
               'Use transfers to have the partner with the concealed points bid the contract.',
               weakTransferSignoffGuidance],
  },
  //
  {
    id: 'respond-to-1nt-w/-2h-2s-natural-signoff',
    // Without Jacoby transfers, bid a five-card or longer major naturally at the two level to play.
    kind: 'responseBid',
    title: 'Bid two of a major naturally over 1NT with a weak hand',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['2H', '2S'],
    agreement: { setting: 'jacobyTransfers', value: false,
                 note: 'Without Jacoby transfers, 2H and 2S are natural weak signoffs.' },
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 0, max: 7 }, hcpRelativeToOneNtOpening: true,
                   suitLengths: [{ min: 5 }] },
    meaning: 'Natural weak signoff in a five-card or longer major.',
    guidance: [{ general: 'If 1NT is 15-17: your hand 0-7 HCP; 16-18 1NT: your hand 0-6 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, sign off in a long major with 0-6 HCP.' },
               'With a weak hand and a five-card or longer major, prefer the major-suit ' +
               'signoff to automatically passing 1NT.'],
  },
  //
  {
    id: 'respond-to-1nt-w/-3c-3d-natural-invitational',
    // Bid 3C or 3D naturally with invitational values and a good six-card minor.
    kind: 'responseBid',
    title: '3C or 3D over 1NT with a good six-card minor and invitational values',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['3C', '3D'],
    callCategory: ['invitational', 'natural'],
    priority: { rank: 20, note: 'Prefer the descriptive good minor to the generic 2NT invitation.' },
    deriveCallPublicMeaning: declaredCallsPublicMeaning,
    appliesWhen: oneNtNaturalMinorInvitationApplies,
    guidance: [{ general: 'If 1NT is 15-17: your hand 8-9 HCP; 16-18 1NT: your hand 7-8 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, invite game in notrump with 7-8 HCP and a good six-card or longer minor.' },
               'Good means six or more cards with at least two of A/K/Q.'],
    meaning: 'Invitational natural minor-suit bid asking whether the 1NT bidder has a ' +
             'fitting top honor.',
  },
  //
  {
    // maybeSuppressJacobyForMajorGame prefers this qualifying direct game route to Jacoby.
    id: 'respond-to-1nt-w/-4h-4s-natural-game',
    // Without Texas transfers, bid 4H or 4S directly with game values, a 6+ card major, and
    // no four-card other major.  With 6-4 majors, use Stayman first to look for the 4-4 fit.
    kind: 'responseBid',
    title: 'Bid four of a major naturally over 1NT with game values',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['4H', '4S'],
    agreement: { setting: 'texasTransfers', value: false,
                 note: 'Without Texas transfers, bid the long major naturally at game.' },
    callCategory: ['natural', 'signoff'],
    appliesWhen: { hcp: { min: 10, max: 15 }, hcpRelativeToOneNtOpening: true,
                   suitLengths: [{ min: 6 }],
                   shape: { noFourCardOtherMajor: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 10-15 HCP; 16-18 1NT: your hand 9-14 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, bid game in a long major with 9-14 HCP.' }],
    meaning: 'Natural game signoff with a six-card or longer major.',
  },
  //
  {
    // maybeSuppressJacobyForMajorGame prefers this qualifying direct game route to Jacoby.
    id: 'respond-to-1nt-w/-texas-transfer-to-hearts',
    // Texas is the fast game-only route with 6+ hearts when no other major needs exploration.
    // With 6-4 majors start with Stayman; with two 5+ majors use the lower-level transfer route.
    kind: 'responseBid',
    title: 'Texas transfer to hearts over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['4D'],
    callCategory: ['gameForcing', 'conventional'],
    agreement: { setting: 'texasTransfers', value: true,
                 note: '4D asks the 1NT bidder to bid 4H.' },
    appliesWhen: { hcp: { min: 10, max: 15 }, hcpRelativeToOneNtOpening: true,
                   // can't use noFourCardOtherMajor because 4D is not 4H which maps to four spades
                   suitLengths: [{ suit: 'H', min: 6 }, { suit: 'S', max: 3 }] },
    guidance: [{ general: 'If 1NT is 15-17: your hand 10-15 HCP; 16-18 1NT: your hand 9-14 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, Texas transfer to hearts requires 9-14 HCP.' }],
    meaning: 'Texas transfer asks the 1NT bidder to bid 4H.',
  },
  //
  {
    // maybeSuppressJacobyForMajorGame prefers this qualifying direct game route to Jacoby.
    id: 'respond-to-1nt-w/-texas-transfer-to-spades',
    // Texas is the fast game-only route with 6+ spades when no other major needs exploration.
    // With 6-4 majors start with Stayman; with two 5+ majors use the lower-level transfer route.
    kind: 'responseBid',
    title: 'Texas transfer to spades over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['4H'],
    callCategory: ['gameForcing', 'conventional'],
    agreement: { setting: 'texasTransfers', value: true,
                 note: '4H asks the 1NT bidder to bid 4S.' },
    appliesWhen: { hcp: { min: 10, max: 15 }, hcpRelativeToOneNtOpening: true,
                   // can't use noFourCardOtherMajor because artificial 4H would check spades
                   suitLengths: [{ suit: 'S', min: 6 }, { suit: 'H', max: 3 }] },
    guidance: [{ general: 'If 1NT is 15-17: your hand 10-15 HCP; 16-18 1NT: your hand 9-14 HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, Texas transfer to spades requires 9-14 HCP.' }],
    meaning: 'Texas transfer asks the 1NT bidder to bid 4S.',
  },
  //
  {
    id: 'respond-to-1nt-w/-3h-3s-natural-forcing',
    // Without Jacoby transfers, bid a five-card or longer major naturally at the three level
    // with game-forcing values.
    kind: 'responseBid',
    title: 'Bid three of a major naturally over 1NT with game-forcing values',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['3H', '3S'],
    agreement: { setting: 'jacobyTransfers', value: false,
                 note: 'Without Jacoby transfers, a direct 3H or 3S is natural and game forcing.' },
    callCategory: ['natural', 'gameForcing'],
    appliesWhen: { hcp: { min: 10 }, hcpRelativeToOneNtOpening: true,
                   suitLengths: [{ min: 5 }] },
    guidance: [{ general: 'If 1NT is 15-17: your hand 10+ HCP; 16-18 1NT: your hand 9+ HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, a game-forcing natural three-level major bid requires 9+ HCP.' }],
    meaning: 'Natural game-forcing major-suit response.',
  },
  //
  {
    id: 'respond-to-1nt-w/-3h-3s-slam-interest',
    // With Jacoby transfers available, reserve a direct 3H or 3S for slam interest with a
    // 6+ card major and no four-card other major.  With 6-4 majors, use Stayman first to
    // look for the possible 4-4 fit.
    kind: 'responseBid',
    title: '3H or 3S over 1NT with slam interest',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['3H', '3S'],
    agreement: { setting: 'jacobyTransfers', value: true,
                 note: 'With transfers available, direct 3H and 3S retain the strong treatment.' },
    callCategory: ['natural', 'gameForcing'],
    appliesWhen: { hcp: { min: 16 }, hcpRelativeToOneNtOpening: true,
                   suitLengths: [{ min: 6 }],
                   // important to leave open 4 card major, might be better than 6 card major
                   shape: { noFourCardOtherMajor: true } },
    guidance: [{ general: 'If 1NT is 15-17: your hand 16+ HCP; 16-18 1NT: your hand 15+ HCP.',
                 sandwichOneNt: 'Opposite a 16-18 HCP 1NT overcall, show slam interest in a long major with 15+ HCP.' }],
    meaning: 'Natural game-forcing major-suit bid with slam interest.',
  },
  //
  {
    // getNotrumpPartnerResponseLines() recognizes the -4c-gerber suffix to explain
    // this specific ace inquiry; preserve the suffix or update that recognition.
    id: 'respond-to-1nt-w/-4c-gerber',
    // Use 4C as Gerber after 1NT to ask the 1NT bidder for aces with slam-going values.
    kind: 'responseBid',
    title: 'Gerber over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    callEvidenceBuilder: sandwichPartnerOneNtEvidence,
    calls: ['4C'],
    callCategory: ['forcing', 'conventional'],
    priority: { rank: -100, note: 'Specialized ace asking; deliberately present last.' },
    appliesWhen: { hcp: { min: 18 } },
    guidance: ['18+ HCP remains a specialized indicative threshold under either 1NT range.',
               'Rare and specialized: Gerber is not a general slam try.',
               'Use it only when the partnership already has enough playing strength to consider ' +
               'slam and ace count is the specific remaining information needed to choose the ' +
               'final contract.'],
    meaning: 'Gerber is artificial and forcing, asking the 1NT bidder to show aces.',
  },
  //
  {
    id: 'respond-to-1nt-boundary-game-going-long-minor',
    kind: 'scopeBoundary',
    title: 'Game-going hand with a strong long minor over 1NT',
    auctionContext: { partnerNaturalOneNt: true },
    scopeBoundaryWhen: oneNtGameGoingLongMinorBoundaryApplies,
    meaning: 'Your values opposite partner\'s natural 1NT justify considering game. A strong ' +
             'six-card or longer minor can provide extra tricks in notrump even though your ' +
             'hand is unbalanced.',
    guidance: ['3NT may be practical when the long minor supplies tricks, but entries to the ' +
               'long suit and stoppers in the other suits also matter.',
               'The app does not decide whether 3NT or another game contract is best in ' +
               'this situation. This is not a recommendation to bid 3NT or to Pass.'],
  },
];

/// The public context has already matched a reviewed natural 1NT partner call.
function sandwichPartnerOneNtEvidence (_call: Call, context: RuleEvalContext): CallEvidence | undefined {
  return context.stage === 'sandwichAdvancing' ?
    { sandwichPartnerOneNt: { minHcp: 16, maxHcp: 18 } } : undefined;
}

/// oneNtGameGoingLongMinorBoundaryApplies identifies a narrow game-going 1NT response
/// that needs judgment about tricks, entries, and stoppers rather than a fixed bid.
/// Applies to opening responses and reviewed quiet sandwich advances, not direct advances.
function oneNtGameGoingLongMinorBoundaryApplies (context: RuleEvalContext,
                                                 system: BiddingSystem): AppliesWhenResult {
  const facts = context.handFacts;
  const shift = oneNtResponseHcpShift(system, context);
  const gameValues = facts.hcp >= 10 - shift && facts.hcp <= 15 - shift;
  const noFourCardMajor = facts.lengths.H < 4 && facts.lengths.S < 4;
  const strongMinor = (['C', 'D'] as Suit[]).some((suit) =>
    facts.lengths[suit] >= 6 && hasTwoOfTopThreeHonors(context.hand, suit));
  const success = (context.stage === 'responding' || context.stage === 'sandwichAdvancing') &&
    gameValues && !facts.balanced && noFourCardMajor && strongMinor;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: game-going unbalanced response with a strong 6+ minor, ` +
      'without a four-card major, needs long-suit and notrump judgment.',
  ] };
}

/// oneNtNaturalMinorInvitationApplies requires the candidate minor to be six cards or longer
/// with at least two of A/K/Q.  The response HCP range follows the actual partner-1NT treatment.
export function oneNtNaturalMinorInvitationApplies (call: Call, context: RuleEvalContext,
                                                     system: BiddingSystem): AppliesWhenResult {
  const candidate = parseSuitBid(call);
  if (candidate === null || candidate.level !== 3 ||
      (candidate.strain !== 'C' && candidate.strain !== 'D')) {
    return { success: false, telemetryLines: ['FAIL: natural 1NT minor invitation needs 3C or 3D.'] };
  }
  const shift = oneNtResponseHcpShift(system, context);
  const minHcp = 8 - shift;
  const maxHcp = 9 - shift;
  const suit = candidate.strain as Suit;
  const hcpApplies = context.handFacts.hcp >= minHcp && context.handFacts.hcp <= maxHcp;
  const lengthApplies = context.handFacts.lengths[suit] >= 6;
  const qualityApplies = hasTwoOfTopThreeHonors(context.hand, suit);
  const success = hcpApplies && lengthApplies && qualityApplies;
  return {
    success,
    callEvidence: { requirements: [
      { kind: 'hcp', actual: context.handFacts.hcp, min: minHcp, max: maxHcp, passed: hcpApplies },
      { kind: 'suitLength', suit, actual: context.handFacts.lengths[suit],
        min: 6, passed: lengthApplies },
      { kind: 'topThreeHonors', suit, passed: qualityApplies },
    ] },
    telemetryLines: [
      `${hcpApplies ? 'PASS' : 'FAIL'}: natural 3${suit} invitation needs ${minHcp}-${maxHcp} HCP.`,
      `${lengthApplies ? 'PASS' : 'FAIL'}: natural 3${suit} invitation needs 6+ ${suit}.`,
      `${qualityApplies ? 'PASS' : 'FAIL'}: natural 3${suit} invitation needs at least two of A/K/Q.`,
    ],
  };
}

/// oneNtTwoNtInvitationApplies owns only local eligibility for the natural 2NT invitation.
/// It requires the adjusted invitational HCP range and normally balanced shape.  When both Stayman
/// and Jacoby transfers are off, 2NT becomes the basic 8-9 HCP natural invitation regardless of
/// shape.  See the response-family comment above for how suit routes interact with this candidate.
///
export function oneNtTwoNtInvitationApplies (_call: Call, context: RuleEvalContext,
                                      system: BiddingSystem): AppliesWhenResult {
  const shift = oneNtResponseHcpShift(system, context);
  const hcpApplies = context.handFacts.hcp >= 8 - shift &&
                     context.handFacts.hcp <= 9 - shift;
  const shapeApplies = context.handFacts.balanced || (! system.stayman && ! system.jacobyTransfers);

  return {
    success: hcpApplies && shapeApplies,
    callEvidence: { requirements: [
      { kind: 'hcp', actual: context.handFacts.hcp, min: 8 - shift,
        max: 9 - shift, passed: hcpApplies },
      { kind: 'balanced', actual: context.handFacts.balanced, passed: shapeApplies },
    ] },
    telemetryLines: [
      `${hcpApplies ? 'PASS' : 'FAIL'}: 2NT invitation needs ${8 - shift}-${9 - shift} HCP.`,
      `${shapeApplies ? 'PASS' : 'FAIL'}: 2NT needs balanced shape unless Stayman and ` +
        'Jacoby transfers are both off.',
    ],
  };
}
